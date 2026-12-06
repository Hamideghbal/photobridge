import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const root = '/api/lab/marketers';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digits = value => value.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10));
const text = value => typeof value === 'string' ? digits(value.trim()) : '';
const fail = (error, status = 400) => Object.assign(new Error(error), { status });
const missing = () => fail('marketer_missing', 404);
const phoneSql = value => `right(regexp_replace(translate(COALESCE(${value},''),'۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789'),'[^0-9]','','g'),10)`;
const methods = new Set(['transfer', 'cash', 'card', 'cheque', 'other']);

function validNationalId(id) {
    if (!/^[0-9]{10}$/.test(id) || /^(.)\1{9}$/.test(id)) return false;
    const remainder = [...id.slice(0, 9)].reduce((sum, digit, index) => sum + Number(digit) * (10 - index), 0) % 11;
    return Number(id[9]) === (remainder < 2 ? remainder : 11 - remainder);
}

// A manual invoice can carry a local customer identity instead of the photographer's
// account. Use its saved mobile only for a unique match within this lab. An actual
// photographer identity always takes precedence over the mobile fallback.
const commissions = `
    WITH selected_assignments AS (
        SELECT * FROM lab_marketer_assignments WHERE lab_id=$1 AND ($2::uuid IS NULL OR marketer_id=$2)
    ), attributed AS (
        SELECT i.*,s.marketer_id,s.photographer_id,s.rate,o.source
        FROM selected_assignments s JOIN invoices i ON i.lab_id=s.lab_id AND i.customer_id=s.photographer_id
          AND i.created_at>=s.starts_at AND (s.ends_at IS NULL OR i.created_at<s.ends_at)
        JOIN orders o ON o.id=i.order_id AND o.source IS DISTINCT FROM 'walkin'
        UNION ALL
        SELECT i.*,s.marketer_id,s.photographer_id,s.rate,o.source
        FROM orders o JOIN invoices i ON i.order_id=o.id AND i.lab_id=o.lab_id
        JOIN selected_assignments s ON s.lab_id=i.lab_id
          AND s.photographer_mobile=${phoneSql('o.walkin_customer_mobile')}
          AND i.created_at>=s.starts_at AND (s.ends_at IS NULL OR i.created_at<s.ends_at)
        WHERE o.lab_id=$1 AND o.source='manual_invoice'
          AND NOT EXISTS (SELECT 1 FROM photographer_profiles p WHERE p.user_id=i.customer_id)
          AND NOT EXISTS (SELECT 1 FROM lab_marketer_assignments competing
                          WHERE competing.lab_id=i.lab_id AND competing.photographer_mobile=s.photographer_mobile
                            AND competing.photographer_id<>s.photographer_id
                            AND i.created_at>=competing.starts_at AND (competing.ends_at IS NULL OR i.created_at<competing.ends_at))
          AND NOT EXISTS (SELECT 1 FROM lab_marketer_assignments a
                          WHERE a.lab_id=i.lab_id AND a.photographer_id=i.customer_id
                            AND i.created_at>=a.starts_at AND (a.ends_at IS NULL OR i.created_at<a.ends_at))
    ), earned AS (
        SELECT i.number,i.issued_at,i.id,i.marketer_id,i.source,i.rate,i.items,COALESCE(u.name,'عکاس') AS photographer,
          GREATEST(0,i.total+COALESCE(c.adjustment,0)) AS invoice_total
        FROM attributed i LEFT JOIN users u ON u.id=i.photographer_id
        LEFT JOIN LATERAL (
            SELECT sum(CASE correction_kind WHEN 'invoice_increase' THEN amount WHEN 'invoice_decrease' THEN -amount END) AS adjustment
            FROM finance_corrections WHERE lab_id=i.lab_id AND target_type='invoice' AND target_id=i.id
        ) c ON true
    ), amounts AS (
        SELECT *,round(invoice_total*rate/100) AS commission FROM earned
    )`;

const totals = `
    SELECT m.id,m.name,m.mobile,m.national_id,m.address,m.notes,
           COALESCE(e.total,0)::text AS total,COALESCE(p.paid,0)::text AS paid,
           (COALESCE(e.total,0)-COALESCE(p.paid,0))::text AS balance
    FROM lab_marketers m
    LEFT JOIN (SELECT marketer_id,sum(commission) AS total FROM amounts GROUP BY marketer_id) e ON e.marketer_id=m.id
    LEFT JOIN (SELECT marketer_id,sum(amount) AS paid FROM lab_marketer_payments
               WHERE lab_id=$1 AND ($2::uuid IS NULL OR marketer_id=$2) GROUP BY marketer_id) p ON p.marketer_id=m.id
    WHERE m.lab_id=$1 AND ($2::uuid IS NULL OR m.id=$2)`;
const sameOrigin = req => {
    try { return new URL(req.headers.origin).host === req.headers.host; }
    catch { return false; }
};

const activeLab = `l.active AND NOT COALESCE(l.suspended,false)
    AND NOT COALESCE(l.service_only,false)
    AND (l.active_from IS NULL OR l.active_from<=now())
    AND (l.active_until IS NULL OR l.active_until>=now())`;
const eligibleLab = `l.marketers_enabled AND ${activeLab}`;
const portalPath = '/lab/marketer';
const portalApi = '/api/lab/marketer-portal';
const sessionCookie = 'photobridge_marketer_session';
const sessionSeconds = 30 * 86400;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const newToken = () => randomBytes(32).toString('base64url');
const digest = token => createHash('sha256').update(token).digest('hex');
const derivePassword = promisify(scrypt);
const validPassword = password => typeof password === 'string' && password.length >= 10 && password.length <= 128;
async function hashPassword(password) {
    const salt = randomBytes(16).toString('hex');
    return salt + ':' + (await derivePassword(password, salt, 64)).toString('hex');
}
async function matchesPassword(password, hash) {
    const [salt, saved] = hash.split(':');
    if (!/^[0-9a-f]{32}$/.test(salt) || !/^[0-9a-f]{128}$/.test(saved)) return false;
    return timingSafeEqual(await derivePassword(password, salt, 64), Buffer.from(saved, 'hex'));
}

async function marketerSettings(pool, actor) {
    if (actor?.labRole !== 'lab_admin' || actor.mustChangePassword || !actor.labId) return null;
    const { rows } = await pool.query(`
        SELECT l.marketers_enabled AS enabled, (${activeLab}) AS manageable
        FROM labs l JOIN lab_memberships m ON m.lab_id=l.id
        WHERE l.id=$1 AND m.user_id=$2 AND m.role='lab_admin' AND m.active`,
        [actor.labId, actor.userId]);
    return rows[0] ?? null;
}

export async function canUseLabMarketers(pool, actor) {
    const settings = await marketerSettings(pool, actor);
    return Boolean(settings?.enabled && settings.manageable);
}

async function setEnabled(pool, labId, enabled) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await client.query(`
            UPDATE labs l SET marketers_enabled=$2 WHERE l.id=$1 AND ${activeLab} RETURNING id`,
            [labId, enabled]);
        if (!result.rowCount) throw fail('lab_inactive', 403);
        if (!enabled) await client.query('DELETE FROM lab_marketer_access WHERE lab_id=$1', [labId]);
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

async function sendInvitation({ pool, sendSms, publicUrl }, actor, id) {
    const token = newToken();
    const hash = digest(token);
    const client = await pool.connect();
    let recipient;
    try {
        await client.query('BEGIN');
        const lab = (await client.query(`SELECT l.name,l.slug FROM labs l WHERE l.id=$1 AND ${eligibleLab} FOR SHARE`,
            [actor.labId])).rows[0];
        if (!lab) throw fail('not_found', 404);
        const marketer = (await client.query('SELECT mobile FROM lab_marketers WHERE lab_id=$1 AND id=$2 FOR SHARE',
            [actor.labId, id])).rows[0];
        if (!marketer) throw missing();
        const result = await client.query(`
            INSERT INTO lab_marketer_access(lab_id,marketer_id,mobile,invite_hash,invite_expires_at,invite_sent_at)
            VALUES($1,$2,$3,$4,'infinity',now())
            ON CONFLICT(lab_id,marketer_id) DO UPDATE SET
                mobile=EXCLUDED.mobile,invite_hash=EXCLUDED.invite_hash,
                invite_expires_at=EXCLUDED.invite_expires_at,invite_sent_at=EXCLUDED.invite_sent_at,
                password_hash=CASE WHEN lab_marketer_access.mobile=EXCLUDED.mobile THEN lab_marketer_access.password_hash END,
                session_hash=CASE WHEN lab_marketer_access.mobile=EXCLUDED.mobile THEN lab_marketer_access.session_hash END,
                session_expires_at=CASE WHEN lab_marketer_access.mobile=EXCLUDED.mobile THEN lab_marketer_access.session_expires_at END
            WHERE lab_marketer_access.invite_sent_at IS NULL OR lab_marketer_access.invite_sent_at<=now()-interval '1 minute'
            RETURNING mobile`, [actor.labId, id, marketer.mobile, hash]);
        if (!result.rowCount) throw fail('invite_cooldown', 429);
        recipient = { mobile: result.rows[0].mobile, labName: lab.name, slug: lab.slug };
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
    const link = new URL(portalPath, publicUrl);
    link.searchParams.set('lab', recipient.slug);
    link.hash = 'invite=' + token;
    try {
        await sendSms({
            mobile: recipient.mobile,
            message: `PhotoBridge\nدعوت ورود به پنل بازاریاب لابراتوار «${recipient.labName}»\nبرای ساخت حساب یا تعیین دوباره رمز، این پیوند را باز کنید.\n${link}`,
            purpose: 'lab_marketer_invite', eventKey: 'lab_marketer_invite',
            labId: actor.labId, chargeLabId: actor.labId, serviceKey: 'sms_customer_notification',
            userId: actor.userId, metadata: { marketerId: id }
        });
    } catch (error) {
        await pool.query(`UPDATE lab_marketer_access SET invite_hash=NULL,invite_expires_at=now(),invite_sent_at=NULL
            WHERE lab_id=$1 AND marketer_id=$2 AND invite_hash=$3`, [actor.labId, id, hash]);
        const code = error?.message;
        const status = { service_wallet_insufficient: 402, sms_not_configured: 503, service_disabled: 409 }[code];
        throw fail(status ? code : 'invite_sms_failed', status || 502);
    }
}

function setMarketerCookie(res, token = '') {
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    res.setHeader('Set-Cookie', `${sessionCookie}=${token}; HttpOnly; SameSite=Strict; Path=${portalApi}; Max-Age=${token ? sessionSeconds : 0}${secure}`);
}

async function loginMarketer(pool, body) {
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    const mobile = text(body.mobile).replace(/^(?:\+98|0098)/, '0');
    if (!slug || slug.length > 150 || !/^09[0-9]{9}$/.test(mobile) || !validPassword(body.password)) {
        throw fail('invalid_credentials', 401);
    }
    const { rows: [account] } = await pool.query(`
        UPDATE lab_marketer_access x SET
            login_attempts=CASE WHEN login_window_at>now()-interval '15 minutes' THEN login_attempts+1 ELSE 1 END,
            login_window_at=CASE WHEN login_window_at>now()-interval '15 minutes' THEN login_window_at ELSE now() END
        FROM labs l, lab_marketers m
        WHERE l.slug=$1 AND l.id=x.lab_id AND ${eligibleLab} AND m.lab_id=x.lab_id AND m.id=x.marketer_id
            AND x.mobile=$2 AND m.mobile=x.mobile AND x.password_hash IS NOT NULL
            AND (x.login_attempts<8 OR x.login_window_at<=now()-interval '15 minutes')
        RETURNING x.lab_id,x.marketer_id,x.password_hash`, [slug, mobile]);
    if (!account || !await matchesPassword(body.password, account.password_hash)) throw fail('invalid_credentials', 401);
    const token = newToken();
    const update = await pool.query(`
        UPDATE lab_marketer_access x SET session_hash=$4,session_expires_at=now()+interval '30 days',
            login_attempts=0,login_window_at=NULL
        FROM labs l WHERE l.id=x.lab_id AND ${eligibleLab} AND x.lab_id=$1 AND x.marketer_id=$2 AND x.password_hash=$3`,
        [account.lab_id, account.marketer_id, account.password_hash, digest(token)]);
    if (!update.rowCount) throw fail('invalid_credentials', 401);
    return token;
}

const pickupOrders = `
    FROM lab_marketer_assignments s
    JOIN lab_memberships m ON m.lab_id=s.lab_id AND m.user_id=s.photographer_id AND m.role='customer' AND m.active
    JOIN users u ON u.id=s.photographer_id AND u.active
    JOIN orders o ON o.lab_id=s.lab_id AND o.customer_id=s.photographer_id
    JOIN labs l ON l.id=s.lab_id
    JOIN lab_marketers marketing ON marketing.lab_id=s.lab_id AND marketing.id=s.marketer_id
    LEFT JOIN lab_marketer_pickup_requests r ON r.lab_id=s.lab_id AND r.marketer_id=s.marketer_id AND r.order_id=o.id
    WHERE s.lab_id=$1 AND ($2::uuid IS NULL OR s.marketer_id=$2) AND s.ends_at IS NULL AND s.handles_pickup
        AND o.mode='print' AND o.delivery='pickup' AND o.status IN ('sent','received','downloaded','printing','reviewing','ready_print','printed','ready','completed')
        AND (o.status<>'completed' OR o.updated_at>now()-interval '30 days')`;

async function listPickupOrders(pool, labId, marketerId, page) {
    const { rows } = await pool.query(`SELECT o.id,o.number::text,o.status,o.updated_at,u.name AS photographer,
        s.marketer_id,r.requested_at,r.accepted_at,r.handover_confirmed_at,marketing.name AS marketer_name,(r.sms_sent_at IS NOT NULL) AS sms_sent ${pickupOrders}
        ORDER BY (o.status='ready') DESC,r.requested_at DESC NULLS LAST,o.updated_at DESC,o.id
        LIMIT 51 OFFSET $3`, [labId, marketerId, (page - 1) * 50]);
    return { orders: rows.slice(0, 50), hasMore: rows.length > 50 };
}

// The recipient's session, not a supplied query parameter, controls every request.
async function listPendingPickups(pool,labId,marketerId,page) {
    const {rows:[result]}=await pool.query(`
      WITH pending AS (
        SELECT o.id,o.number::text,o.status,o.updated_at,u.name AS photographer,u.mobile AS photographer_mobile,
            r.requested_at,r.accepted_at,o.priority ${pickupOrders}
        AND o.status='ready' AND r.requested_at IS NOT NULL AND r.handover_confirmed_at IS NULL
      ), paged AS (
        SELECT * FROM pending ORDER BY (accepted_at IS NULL) DESC,requested_at DESC,id LIMIT 50 OFFSET $3
      )
      SELECT (SELECT count(*)::int FROM pending) AS count,
        (SELECT count(*)::int FROM pending WHERE accepted_at IS NULL) AS unconfirmed_count,
        COALESCE((SELECT json_agg(json_build_object(
            'id',p.id,'number',p.number,'photographer',p.photographer,'mobile',p.photographer_mobile,
            'status',p.status,'priority',p.priority,'requested_at',p.requested_at,'accepted_at',p.accepted_at,
            'files',COALESCE(f.files,0),'copies',COALESCE(f.copies,0),
            'items',COALESCE(f.items,'[]'::json)
        ) ORDER BY (p.accepted_at IS NULL) DESC,p.requested_at DESC,p.id)
        FROM paged p LEFT JOIN LATERAL (
          SELECT sum(g.files)::int AS files,sum(g.copies)::int AS copies,
             json_agg(g ORDER BY g.size,g.paper,g.chassis) AS items
          FROM (
             SELECT COALESCE(NULLIF(ofi.print_size_id,''),'—') AS size,
                    COALESCE(NULLIF(ofi.print_type,''),'—') AS paper,ofi.chassis,
                    count(*)::int AS files,sum(GREATEST(COALESCE(ofi.print_copies,1),1))::int AS copies
             FROM order_files ofi WHERE ofi.lab_id=$1 AND ofi.order_id=p.id
             GROUP BY 1,2,3
          ) g
        ) f ON true),'[]'::json) AS requests
    `,[labId,marketerId,(page-1)*50]);
    return result;
}

// Both operations are idempotent, scoped to a current eligible assignment and a ready order.
async function acknowledgePickup(pool,labId,marketerId,orderId) {
    const {rows:[row]}=await pool.query(`
      WITH allowed AS (SELECT o.id,s.marketer_id ${pickupOrders}
        AND o.id=$3 AND o.status='ready' AND r.requested_at IS NOT NULL)
      UPDATE lab_marketer_pickup_requests r SET accepted_at=COALESCE(r.accepted_at,now())
      FROM allowed a WHERE r.lab_id=$1 AND r.marketer_id=$2 AND r.order_id=a.id
      RETURNING r.accepted_at,r.handover_confirmed_at
    `,[labId,marketerId,orderId]);
    if(!row)throw fail('pickup_unavailable',409);
    return row;
}
async function confirmPickupHandover(pool,actor,orderId) {
    const {rows:[row]}=await pool.query(`
      WITH allowed AS (SELECT o.id,s.marketer_id ${pickupOrders}
        AND o.id=$3 AND o.status='ready' AND r.accepted_at IS NOT NULL)
      UPDATE lab_marketer_pickup_requests r
      SET handover_confirmed_at=COALESCE(r.handover_confirmed_at,now()),
          handover_confirmed_by=COALESCE(r.handover_confirmed_by,$4)
      FROM allowed a WHERE r.lab_id=$1 AND r.marketer_id=a.marketer_id AND r.order_id=a.id
        AND r.accepted_at IS NOT NULL
      RETURNING r.accepted_at,r.handover_confirmed_at
    `,[actor.labId,null,orderId,actor.userId]);
    if(!row)throw fail('pickup_confirmation_required',409);
    return row;
}

async function requestPickup({ pool, sendSms, publicUrl }, actor, orderId) {
    const params = [actor.labId, null, orderId];
    await pool.query(`
        INSERT INTO lab_marketer_pickup_requests(lab_id,marketer_id,order_id)
        SELECT s.lab_id,s.marketer_id,o.id ${pickupOrders} AND o.id=$3 AND o.status='ready'
        ON CONFLICT(lab_id,marketer_id,order_id) DO NOTHING`, params);
    const { rows: [order] } = await pool.query(`
        SELECT s.marketer_id,l.name AS lab_name,l.slug,marketing.mobile,o.number,r.sms_sent_at
        ${pickupOrders}
        AND o.id=$3 AND o.status='ready' AND r.requested_at IS NOT NULL AND r.handover_confirmed_at IS NULL`, params);
    if (!order) throw fail('pickup_unavailable', 409);
    if (order.sms_sent_at) return { smsSent: true };
    const key = [actor.labId, order.marketer_id, orderId];
    const { rowCount } = await pool.query(`
        UPDATE lab_marketer_pickup_requests SET sms_attempted_at=now()
        WHERE lab_id=$1 AND marketer_id=$2 AND order_id=$3 AND sms_sent_at IS NULL
            AND (sms_attempted_at IS NULL OR sms_attempted_at<now()-interval '2 minutes')`, key);
    if (!rowCount) return { smsSent: false };
    const link = new URL(portalPath, publicUrl);
    link.searchParams.set('lab', order.slug);
    link.hash = 'requests';
    try {
        await sendSms({
            mobile: order.mobile,
            message: `PhotoBridge\nلابراتوار «${order.lab_name}» سفارش چاپ ${order.number} را برای دریافت آماده کرده است. لطفاً برای تحویل گرفتن مراجعه کنید.\n${link}`,
            purpose: 'lab_marketer_pickup', eventKey: 'lab_marketer_pickup',
            labId: actor.labId, chargeLabId: actor.labId, serviceKey: 'sms_customer_notification',
            userId: actor.userId, metadata: { marketerId: order.marketer_id, orderId }
        });
    } catch {
        return { smsSent: false };
    }
    await pool.query(`
        UPDATE lab_marketer_pickup_requests SET sms_sent_at=now()
        WHERE lab_id=$1 AND marketer_id=$2 AND order_id=$3`, key);
    return { smsSent: true };
}

export async function handleMarketerPortal(req, res, url, { pool, bodyJson, sendJson }) {
    if (url.pathname !== portalApi && !url.pathname.startsWith(portalApi + '/')) return false;
    const reply = (status, data) => { sendJson(res, status, data); return true; };
    res.setHeader('Cache-Control', 'private, no-store');
    const action = url.pathname.slice(portalApi.length);
    const method = req.method;
    try {
        if (method === 'POST' && !sameOrigin(req)) return reply(403, { error: 'origin_required' });
        if (method === 'POST' && action === '/login') {
            setMarketerCookie(res, await loginMarketer(pool, await bodyJson(req, 2048) || {}));
            return reply(200, { ok: true });
        }
        if (method === 'POST' && action === '/accept') {
            const { token, password } = await bodyJson(req, 2048) || {};
            if (typeof token !== 'string' || !tokenPattern.test(token)) throw fail('invite_invalid', 400);
            if (!validPassword(password)) throw fail('invalid_password', 400);
            const hash = digest(token);
            const valid = await pool.query(`SELECT 1 FROM lab_marketer_access WHERE invite_hash=$1 AND invite_expires_at>now()`, [hash]);
            if (!valid.rowCount) throw fail('invite_invalid', 404);
            const session = newToken();
            const { rows } = await pool.query(`
                UPDATE lab_marketer_access x SET invite_hash=NULL, session_hash=$2,password_hash=$3,
                    login_attempts=0,login_window_at=NULL,session_expires_at=now()+interval '30 days'
                FROM labs l, lab_marketers m
                WHERE x.invite_hash=$1 AND x.invite_expires_at>now() AND l.id=x.lab_id AND ${eligibleLab}
                    AND m.lab_id=x.lab_id AND m.id=x.marketer_id AND m.mobile=x.mobile RETURNING l.slug`,
                [hash, digest(session), await hashPassword(password)]);
            if (!rows.length) throw fail('invite_invalid', 404);
            setMarketerCookie(res, session);
            return reply(200, { ok: true, slug: rows[0].slug });
        }
        const token = req.headers.cookie?.split(';').map(part => part.trim())
            .find(part => part.startsWith(sessionCookie + '='))?.slice(sessionCookie.length + 1);
        if (method === 'POST' && action === '/logout') {
            if (token && tokenPattern.test(token)) await pool.query(
                'UPDATE lab_marketer_access SET session_hash=NULL,session_expires_at=NULL WHERE session_hash=$1', [digest(token)]);
            setMarketerCookie(res);
            return reply(200, { ok: true });
        }
        const acknowledgment = method==='POST' ? action.match(/^\/requests\/([0-9a-f-]{36})\/accept$/i) : null;
        if (!(acknowledgment&&uuid.test(acknowledgment[1])) && (method !== 'GET' || !['', '/statement', '/orders', '/requests'].includes(action))) return reply(404, { error: 'not_found' });
        if (!token || !tokenPattern.test(token)) throw fail('marketer_login_required', 401);
        const { rows: [scope] } = await pool.query(`
            SELECT x.lab_id,x.marketer_id,l.name AS lab_name,l.slug,m.name,m.mobile,m.address
            FROM lab_marketer_access x JOIN labs l ON l.id=x.lab_id
            JOIN lab_marketers m ON m.lab_id=x.lab_id AND m.id=x.marketer_id AND m.mobile=x.mobile
            WHERE x.session_hash=$1 AND x.session_expires_at>now() AND ${eligibleLab}`, [digest(token)]);
        if (!scope) throw fail('marketer_login_required', 401);
        const { lab_id: labId, marketer_id: marketerId, lab_name: labName, name, mobile, address } = scope;
        if (acknowledgment) return reply(200,await acknowledgePickup(pool,labId,marketerId,acknowledgment[1]));
        if (action === '/requests') return reply(200, await listPendingPickups(pool,labId,marketerId,statementPages(url)[0]));
        if (action === '/orders') {
            const { orders, hasMore } = await listPickupOrders(pool, labId, marketerId, statementPages(url)[0]);
            return reply(200, {
                hasMore,
                orders: orders.map(({ number, status, updated_at, photographer, requested_at, accepted_at, handover_confirmed_at }) =>
                    ({ number, status, updated_at, photographer, requested_at, accepted_at, handover_confirmed_at }))
            });
        }
        if (action === '/statement') {
            const account = await statement(pool, labId, marketerId, ...statementPages(url));
            if (!account) throw missing();
            const { total, paid, balance, count, lines, payment_count, payments } = account;
            return reply(200, {
                total, paid, balance, count, payment_count,
                lines: lines.map(({ number, issued_at, photographer, source, rate, invoice_total, commission }) =>
                    ({ number, issued_at, photographer, source, rate, invoice_total, commission })),
                payments: payments.map(({ amount, method, reference, paid_on }) => ({ amount, method, reference, paid_on }))
            });
        }
        const photographers = await pool.query(`
            SELECT u.name,u.mobile,s.rate FROM lab_marketer_assignments s
            JOIN lab_memberships m ON m.lab_id=s.lab_id AND m.user_id=s.photographer_id AND m.role='customer' AND m.active
            JOIN users u ON u.id=s.photographer_id AND u.active
            WHERE s.lab_id=$1 AND s.marketer_id=$2 AND s.ends_at IS NULL ORDER BY u.name,u.id`, [labId, marketerId]);
        return reply(200, { labName, slug: scope.slug, profile: { name, mobile, address }, photographers: photographers.rows });
    } catch (error) {
        if (error instanceof SyntaxError || error.message === 'payload_too_large') return reply(400, { error: 'invalid_request' });
        if (error.status) return reply(error.status, { error: error.message });
        throw error;
    }
}

async function list(pool, labId) {
    const [marketers, photographers, assignments] = await Promise.all([
        pool.query(commissions + `, accounts AS (${totals})
            SELECT accounts.*, CASE WHEN x.mobile IS DISTINCT FROM accounts.mobile THEN 'none'
                WHEN x.invite_hash IS NOT NULL AND x.invite_expires_at>now() THEN 'invited'
                WHEN x.password_hash IS NOT NULL OR x.session_hash IS NOT NULL AND x.session_expires_at>now() THEN 'connected'
                ELSE 'none' END AS access_status
            FROM accounts LEFT JOIN lab_marketer_access x ON x.lab_id=$1 AND x.marketer_id=accounts.id
            ORDER BY accounts.name,accounts.id`, [labId, null]),
        pool.query(`SELECT u.id,u.name,u.mobile FROM lab_memberships m
            JOIN users u ON u.id=m.user_id JOIN photographer_profiles p ON p.user_id=u.id
            WHERE m.lab_id=$1 AND m.role='customer' AND m.active AND u.active
            ORDER BY u.name,u.id`, [labId]),
        pool.query(`SELECT s.photographer_id,s.marketer_id,s.rate,s.handles_pickup,u.name,u.mobile
            FROM lab_marketer_assignments s LEFT JOIN users u ON u.id=s.photographer_id
            WHERE s.lab_id=$1 AND s.ends_at IS NULL ORDER BY u.name,s.photographer_id`, [labId])
    ]);
    return { marketers: marketers.rows, photographers: photographers.rows, assignments: assignments.rows };
}

async function saveMarketer(pool, labId, id, body) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const mobile = text(body.mobile).replace(/[\s-]/g, '').replace(/^(?:\+98|0098)/, '0');
    const nationalId = text(body.nationalId);
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    if (!name || name.length > 120 || !/^09\d{9}$/.test(mobile) || notes.length > 500 || address.length > 500) throw fail('invalid_profile');
    if (nationalId && !validNationalId(nationalId)) throw fail('invalid_national_id');
    const fields = [labId, name, mobile, notes, nationalId || null, address];
    if (!id) {
        const { rows } = await pool.query(
            'INSERT INTO lab_marketers(lab_id,name,mobile,notes,national_id,address) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', fields);
        return rows[0];
    }
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await client.query(`UPDATE lab_marketers SET name=$2,mobile=$3,notes=$4,
            national_id=CASE WHEN $8 THEN $5 ELSE national_id END,address=CASE WHEN $9 THEN $6 ELSE address END
            WHERE lab_id=$1 AND id=$7 RETURNING id`,
            [...fields, id, Object.hasOwn(body, 'nationalId'), Object.hasOwn(body, 'address')]);
        if (!result.rowCount) throw missing();
        await client.query('DELETE FROM lab_marketer_access WHERE lab_id=$1 AND marketer_id=$2 AND mobile<>$3', [labId, id, mobile]);
        await client.query('COMMIT');
        return result.rows[0];
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

async function assign(pool, labId, photographerId, body) {
    const marketerId = body.marketerId;
    const rate = text(String(body.rate ?? '')).replace('٫', '.');
    if (body.handlesPickup !== undefined && typeof body.handlesPickup !== 'boolean') throw fail('invalid_assignment');
    if (marketerId !== null && (!uuid.test(String(marketerId)) || !/^\d{1,3}(?:\.\d{1,2})?$/.test(rate) || Number(rate) > 100)) throw fail('invalid_assignment');
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        // Serialize only edits to this pilot's assignments. Invoice creation takes no new locks.
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))', ['lab_marketer_assignments', labId]);
        if (body.expectedMarketerId !== undefined) {
            const current = await client.query(`SELECT marketer_id FROM lab_marketer_assignments
                WHERE lab_id=$1 AND photographer_id=$2 AND ends_at IS NULL`, [labId, photographerId]);
            if ((current.rows[0]?.marketer_id ?? null) !== body.expectedMarketerId) throw fail('assignment_changed', 409);
        }
        let uniqueMobile = null;
        if (marketerId !== null) {
            const valid = await client.query(`SELECT ${phoneSql('u.mobile')} AS mobile FROM lab_memberships m
                JOIN users u ON u.id=m.user_id JOIN photographer_profiles p ON p.user_id=u.id
                JOIN lab_marketers s ON s.lab_id=m.lab_id AND s.id=$3
                WHERE m.lab_id=$1 AND m.user_id=$2 AND m.role='customer' AND m.active AND u.active`, [labId, photographerId, marketerId]);
            if (!valid.rowCount) throw fail('invalid_assignment');
            const mobile = valid.rows[0].mobile;
            if (/^9[0-9]{9}$/.test(mobile)) {
                const duplicate = await client.query(`SELECT 1 FROM users u JOIN photographer_profiles p ON p.user_id=u.id
                    WHERE u.id<>$2 AND ${phoneSql('u.mobile')}=$3 AND (
                        EXISTS(SELECT 1 FROM lab_memberships m WHERE m.lab_id=$1 AND m.user_id=u.id AND m.role='customer')
                        OR EXISTS(SELECT 1 FROM lab_marketer_assignments a WHERE a.lab_id=$1 AND a.photographer_id=u.id)
                    ) LIMIT 1`, [labId, photographerId, mobile]);
                if (!duplicate.rowCount) uniqueMobile = mobile;
            }
        }
        await client.query(`
            WITH boundary AS MATERIALIZED (SELECT clock_timestamp() AS stamp),
            prior AS MATERIALIZED (
                SELECT marketer_id,handles_pickup FROM lab_marketer_assignments
                WHERE lab_id=$1 AND photographer_id=$2 AND ends_at IS NULL
            ),
            pickup AS (
                SELECT COALESCE($6::boolean,(SELECT handles_pickup FROM prior WHERE marketer_id=$3),false) AS enabled
            ),
            closed AS (
                UPDATE lab_marketer_assignments s SET ends_at=b.stamp FROM boundary b,pickup p
                WHERE s.lab_id=$1 AND s.photographer_id=$2 AND s.ends_at IS NULL
                  AND (s.marketer_id,s.rate,s.handles_pickup) IS DISTINCT FROM ($3::uuid,$4::numeric,p.enabled)
                RETURNING 1
            )
            INSERT INTO lab_marketer_assignments(lab_id,photographer_id,marketer_id,rate,starts_at,photographer_mobile,handles_pickup)
            SELECT $1,$2,$3,$4,b.stamp,$5,p.enabled FROM boundary b,pickup p WHERE $3 IS NOT NULL AND
                ((SELECT count(*) FROM closed)>0 OR NOT EXISTS (
                    SELECT 1 FROM lab_marketer_assignments WHERE lab_id=$1 AND photographer_id=$2 AND ends_at IS NULL))`,
            [labId, photographerId, marketerId, marketerId === null ? null : rate, uniqueMobile, body.handlesPickup ?? null]);
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

function statementPages(url) {
    const pages = ['page', 'paymentPage'].map(key => Number(url.searchParams.get(key) ?? 1));
    if (!pages.every(value => Number.isSafeInteger(value) && value >= 1 && value <= 100000)) throw fail('invalid_page');
    return pages;
}

// R2222: manager-only date filters, before pagination, using Tehran invoice dates.
export function marketerStatementRange(url) {
    const from = url.searchParams.get('from') || null, to = url.searchParams.get('to') || null;
    const valid = value => {
        if (!value) return true;
        if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
        const d = new Date(value + 'T00:00:00Z');
        return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value;
    };
    if (!valid(from) || !valid(to) || (!!from !== !!to) || (from && from > to)) throw fail('invalid_range');
    return [from,to];
}

async function statement(pool, labId, marketerId, page, paymentPage, from = null, to = null) {
    const result = await pool.query(commissions + `, account AS (${totals}),
        filtered_amounts AS (
            SELECT * FROM amounts WHERE ($5::date IS NULL OR (issued_at AT TIME ZONE 'Asia/Tehran')::date >= $5::date)
              AND ($6::date IS NULL OR (issued_at AT TIME ZONE 'Asia/Tehran')::date <= $6::date)
        ), filtered_payments AS (
            SELECT * FROM lab_marketer_payments WHERE lab_id=$1 AND marketer_id=$2
              AND ($5::date IS NULL OR paid_on >= $5::date) AND ($6::date IS NULL OR paid_on <= $6::date)
        )
        SELECT account.*,
               COALESCE((SELECT sum(commission) FROM filtered_amounts),0)::text AS range_total,
               COALESCE((SELECT sum(amount) FROM filtered_payments),0)::text AS range_paid,
               (COALESCE((SELECT sum(commission) FROM filtered_amounts),0)-COALESCE((SELECT sum(amount) FROM filtered_payments),0))::text AS range_net,
               (SELECT count(*)::int FROM filtered_amounts) AS count,
               COALESCE((SELECT json_agg(line ORDER BY line.issued_at DESC,line.id DESC)
                   FROM (SELECT id,number::text,issued_at,photographer,source,rate::text,invoice_total::text,commission::text,items
                         FROM filtered_amounts ORDER BY issued_at DESC,id DESC LIMIT 50 OFFSET $3) line),'[]'::json) AS lines,
               (SELECT count(*)::int FROM filtered_payments) AS payment_count,
               COALESCE((SELECT json_agg(line ORDER BY line.paid_on DESC,line.created_at DESC,line.id DESC)
                   FROM (SELECT id,amount::text,method,reference,note,paid_on::text AS paid_on,created_at
                         FROM filtered_payments
                         ORDER BY paid_on DESC,created_at DESC,id DESC LIMIT 50 OFFSET $4) line),'[]'::json) AS payments
        FROM account`, [labId, marketerId, (page - 1) * 50, (paymentPage - 1) * 50, from, to]);
    return result.rows[0];
}

async function recordPayment(pool, actor, marketerId, body) {
    const id = text(body.id);
    const amount = text(body.amount).replace(/[٬,\s]/g, '');
    const paidOn = text(body.paidOn);
    const method = body.method;
    const reference = typeof body.reference === 'string' ? body.reference.trim() : '';
    const note = typeof body.note === 'string' ? body.note.trim() : '';
    const parsed = new Date(paidOn + 'T00:00:00Z');
    const validDate = /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(paidOn) &&
        !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === paidOn;
    if (!uuid.test(id) || !/^[1-9][0-9]{0,14}$/.test(amount) || !methods.has(method) || !validDate ||
        reference.length > 120 || note.length > 500) throw fail('invalid_payment');

    const fields = [actor.labId, id, marketerId, amount, method, reference, note, paidOn, actor.userId];
    const result = await pool.query(`
        INSERT INTO lab_marketer_payments(lab_id,id,marketer_id,amount,method,reference,note,paid_on,created_by)
        SELECT m.lab_id,$2,m.id,$4,$5,$6,$7,$8,$9 FROM lab_marketers m WHERE m.lab_id=$1 AND m.id=$3
        ON CONFLICT(lab_id,id) DO NOTHING RETURNING id`, fields);
    if (result.rowCount) return { id };
    const prior = (await pool.query(`SELECT marketer_id,amount::text,method,reference,note,paid_on::text
        FROM lab_marketer_payments WHERE lab_id=$1 AND id=$2`, [actor.labId, id])).rows[0];
    if (!prior) throw missing();
    if (prior.marketer_id !== marketerId || prior.amount !== amount || prior.method !== method ||
        prior.reference !== reference || prior.note !== note || prior.paid_on !== paidOn) throw fail('payment_already_recorded', 409);
    return { id };
}

export async function handleLabMarketers(req, res, url, actor, dependencies) {
    const { pool, sendJson, bodyJson, audit } = dependencies;
    if (url.pathname !== root && !url.pathname.startsWith(root + '/')) return false;
    const nativeUpload = url.pathname === root + '/upload' && req.method === 'POST';
    const reply = (status, data) => { sendJson(res, status, nativeUpload && status >= 200 && status < 300 ? {...data,nativeConfirmed:true} : data); return true; };
    res.setHeader('Cache-Control', 'no-store');
    let path = url.pathname.slice(root.length).split('/').slice(1);
    let method = req.method;
    let nativePayload;
    const readPayload = limit => nativeUpload ? nativePayload : bodyJson(req,limit);
    // Installed Lab hosts forward /upload live, without entering the offline outbox.
    // Origin-less Electron main-process requests must carry existing non-form
    // device and portal headers. A supplied foreign Origin is never accepted.
    const nativeOrigin = nativeUpload && !req.headers.origin && req.headers['x-photobridge-portal'] === 'lab'
        && /^pblab-[a-zA-Z0-9_-]{1,128}$/.test(String(req.headers['x-photobridge-device-id'] || ''))
        && /^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))
        && !['cross-site','same-site'].includes(req.headers['sec-fetch-site']);
    if (method !== 'GET' && !sameOrigin(req) && !nativeOrigin) return reply(403, { error: 'origin_required' });
    try {
        const settings = await marketerSettings(pool, actor);
        if (!settings) return reply(404, { error: 'not_found' });
        const labId = actor.labId;
        const available = settings.enabled && settings.manageable;
        if (nativeUpload) {
            const envelope = await bodyJson(req, 12288) || {};
            const target = typeof envelope.path === 'string' ? envelope.path : null;
            const pieces = target ? target.slice(1).split('/') : [];
            const verb = envelope.method;
            const valid = target === '' ? verb === 'POST' : !!target && target.startsWith('/') && (
                (pieces.length === 1 && (pieces[0] === 'access' || uuid.test(pieces[0])) && verb === 'PUT')
                || (pieces.length === 2 && pieces[0] === 'assignments' && uuid.test(pieces[1]) && verb === 'PUT')
                || (pieces.length === 2 && uuid.test(pieces[0]) && pieces[1] === 'payments' && verb === 'POST')
                || (pieces.length === 2 && uuid.test(pieces[0]) && pieces[1] === 'invitation' && ['POST','DELETE'].includes(verb))
                || (pieces.length === 3 && pieces[0] === 'orders' && uuid.test(pieces[1]) && ['pickup','handover'].includes(pieces[2]) && verb === 'POST')
            );
            if (!valid || (envelope.body != null && (typeof envelope.body !== 'object' || Array.isArray(envelope.body))))
                return reply(400,{error:'invalid_request'});
            path = pieces; method = verb; nativePayload = envelope.body || {};
        }
        if (path.length === 1 && path[0] === 'access') {
            if (method === 'GET') return reply(200, { ...settings, available });
            if (method === 'PUT') {
                const { enabled } = await readPayload(1024) || {};
                if (typeof enabled !== 'boolean') throw fail('invalid_request');
                await setEnabled(pool, labId, enabled);
                await audit(actor.userId, labId, 'lab.marketers_enabled', 'lab', labId, { enabled }).catch(() => {});
                return reply(200, { enabled, available: enabled, manageable: true });
            }
        }
        if (!available) return reply(404, { error: 'not_found' });
        if (path.length === 2 && uuid.test(path[0]) && path[1] === 'invitation') {
            if (method === 'POST') {
                await sendInvitation(dependencies, actor, path[0]);
                await audit(actor.userId, labId, 'lab.marketer_invited', 'lab_marketer', path[0], {}).catch(() => {});
                return reply(200, { sent: true });
            }
            if (method === 'DELETE') {
                await pool.query('DELETE FROM lab_marketer_access WHERE lab_id=$1 AND marketer_id=$2', [labId, path[0]]);
                await audit(actor.userId, labId, 'lab.marketer_access_revoked', 'lab_marketer', path[0], {}).catch(() => {});
                return reply(200, { ok: true });
            }
        }
        if (path[0] === 'orders') {
            if (path.length === 1 && method === 'GET') {
                const marketerId = url.searchParams.get('marketerId');
                if (marketerId && !uuid.test(marketerId)) throw fail('invalid_request');
                return reply(200, await listPickupOrders(pool, labId, marketerId || null, statementPages(url)[0]));
            }
            if (path.length===3&&path[2]==='handover'&&uuid.test(path[1])&&method==='POST') {
                const result=await confirmPickupHandover(pool,actor,path[1]);
                await audit(actor.userId,labId,'lab.marketer_pickup_handover','order',path[1],{}).catch(()=>{});
                return reply(200,result);
            }
            if (path.length === 3 && path[2] === 'pickup' && uuid.test(path[1]) && method === 'POST') {
                return reply(200, await requestPickup(dependencies, actor, path[1]));
            }
        }
        if (!path.length && method === 'GET') return reply(200, await list(pool, labId));
        if ((!path.length && method === 'POST') || (path.length === 1 && uuid.test(path[0]) && method === 'PUT')) {
            return reply(method === 'POST' ? 201 : 200, await saveMarketer(pool, labId, path[0], await readPayload(8192) || {}));
        }
        if (path.length === 2 && path[0] === 'assignments' && uuid.test(path[1]) && method === 'PUT') {
            await assign(pool, labId, path[1], await readPayload(8192) || {});
            return reply(200, { ok: true });
        }
        if (path.length === 2 && uuid.test(path[0]) && path[1] === 'payments' && method === 'POST') {
            return reply(201, await recordPayment(pool, actor, path[0], await readPayload(8192) || {}));
        }
        if (path.length === 2 && uuid.test(path[0]) && path[1] === 'statement' && method === 'GET') {
            const account = await statement(pool, labId, path[0], ...statementPages(url), ...marketerStatementRange(url));
            if (!account) return reply(404, { error: 'marketer_missing' });
            // Expose only saved invoice display fields to the authorized Lab manager.
            account.lines = account.lines.map(({items, ...line}) => ({...line, items: (Array.isArray(items) ? items : []).map(item => {
                const value = item && typeof item === 'object' ? item : {};
                return Object.fromEntries(['description','sizeLabel','printTypeLabel','printType','componentKind','name','quantity','unitPrice','lineTotal'].filter(key => ['string','number'].includes(typeof value[key])).map(key => [key,value[key]]));
            })}));
            return reply(200, account);
        }
        return reply(404, { error: 'not_found' });
    } catch (error) {
        if (error.code === '23505') return reply(409, { error: 'duplicate_mobile' });
        if (error instanceof SyntaxError || error.message === 'payload_too_large') return reply(400, { error: 'invalid_request' });
        if (error.status) return reply(error.status, { error: error.message });
        throw error;
    }
}
