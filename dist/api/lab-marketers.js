import { adminMobileViewerSql, testAccountSql } from './test-account-visibility.js';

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
        SELECT i.number,i.issued_at,i.id,i.marketer_id,i.source,i.rate,COALESCE(u.name,'عکاس') AS photographer,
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

export async function canUseLabMarketers(pool, actor) {
    if (actor?.labRole !== 'lab_admin' || actor.mustChangePassword || !actor.labId) return false;
    const { rows } = await pool.query(`
        WITH pilot AS (
            SELECT l.id FROM labs l WHERE l.active AND NOT COALESCE(l.suspended,false)
              AND ${testAccountSql('lab', 'l')} LIMIT 2
        )
        SELECT EXISTS(SELECT 1 FROM pilot WHERE id=$1)
           AND (SELECT count(*) FROM pilot)=1
           AND ${adminMobileViewerSql('$2')}
           AND EXISTS(SELECT 1 FROM lab_memberships WHERE lab_id=$1 AND user_id=$2 AND role='lab_admin' AND active) AS allowed`,
        [actor.labId, actor.userId]);
    return rows[0].allowed;
}

async function list(pool, labId) {
    const [marketers, photographers, assignments] = await Promise.all([
        pool.query(commissions + totals + ' ORDER BY m.name,m.id', [labId, null]),
        pool.query(`SELECT u.id,u.name,u.mobile FROM lab_memberships m
            JOIN users u ON u.id=m.user_id JOIN photographer_profiles p ON p.user_id=u.id
            WHERE m.lab_id=$1 AND m.role='customer' AND m.active AND u.active
            ORDER BY u.name,u.id`, [labId]),
        pool.query(`SELECT s.photographer_id,s.marketer_id,s.rate,u.name,u.mobile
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
    const result = id
        ? await pool.query(`UPDATE lab_marketers SET name=$2,mobile=$3,notes=$4,
            national_id=CASE WHEN $8 THEN $5 ELSE national_id END,address=CASE WHEN $9 THEN $6 ELSE address END
            WHERE lab_id=$1 AND id=$7 RETURNING id`,
            [...fields, id, Object.hasOwn(body, 'nationalId'), Object.hasOwn(body, 'address')])
        : await pool.query('INSERT INTO lab_marketers(lab_id,name,mobile,notes,national_id,address) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', fields);
    if (!result.rowCount) throw missing();
    return result.rows[0];
}

async function assign(pool, labId, photographerId, body) {
    const marketerId = body.marketerId;
    const rate = text(String(body.rate ?? '')).replace('٫', '.');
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
            closed AS (
                UPDATE lab_marketer_assignments s SET ends_at=b.stamp FROM boundary b
                WHERE s.lab_id=$1 AND s.photographer_id=$2 AND s.ends_at IS NULL
                  AND (s.marketer_id,s.rate) IS DISTINCT FROM ($3::uuid,$4::numeric)
                RETURNING 1
            )
            INSERT INTO lab_marketer_assignments(lab_id,photographer_id,marketer_id,rate,starts_at,photographer_mobile)
            SELECT $1,$2,$3,$4,b.stamp,$5 FROM boundary b WHERE $3 IS NOT NULL AND
                ((SELECT count(*) FROM closed)>0 OR NOT EXISTS (
                    SELECT 1 FROM lab_marketer_assignments WHERE lab_id=$1 AND photographer_id=$2 AND ends_at IS NULL))`,
            [labId, photographerId, marketerId, marketerId === null ? null : rate, uniqueMobile]);
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

async function statement(pool, labId, marketerId, page, paymentPage) {
    const result = await pool.query(commissions + `, account AS (${totals})
        SELECT account.*,(SELECT count(*)::int FROM amounts) AS count,
               COALESCE((SELECT json_agg(line ORDER BY line.issued_at DESC,line.id DESC)
                   FROM (SELECT id,number::text,issued_at,photographer,source,rate::text,invoice_total::text,commission::text
                         FROM amounts ORDER BY issued_at DESC,id DESC LIMIT 50 OFFSET $3) line),'[]'::json) AS lines,
               (SELECT count(*)::int FROM lab_marketer_payments WHERE lab_id=$1 AND marketer_id=$2) AS payment_count,
               COALESCE((SELECT json_agg(line ORDER BY line.paid_on DESC,line.created_at DESC,line.id DESC)
                   FROM (SELECT id,amount::text,method,reference,note,paid_on,created_at
                         FROM lab_marketer_payments WHERE lab_id=$1 AND marketer_id=$2
                         ORDER BY paid_on DESC,created_at DESC,id DESC LIMIT 50 OFFSET $4) line),'[]'::json) AS payments
        FROM account`, [labId, marketerId, (page - 1) * 50, (paymentPage - 1) * 50]);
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

export async function handleLabMarketers(req, res, url, actor, { pool, sendJson, bodyJson }) {
    if (url.pathname !== root && !url.pathname.startsWith(root + '/')) return false;
    const reply = (status, data) => { sendJson(res, status, data); return true; };
    res.setHeader('Cache-Control', 'no-store');
    if (!await canUseLabMarketers(pool, actor)) return reply(404, { error: 'not_found' });
    const path = url.pathname.slice(root.length).split('/').slice(1);
    const labId = actor.labId;
    const method = req.method;
    if (method !== 'GET' && !sameOrigin(req)) return reply(403, { error: 'origin_required' });
    try {
        if (path.length === 1 && path[0] === 'access' && method === 'GET') return reply(200, { available: true });
        if (!path.length && method === 'GET') return reply(200, await list(pool, labId));
        if ((!path.length && method === 'POST') || (path.length === 1 && uuid.test(path[0]) && method === 'PUT')) {
            return reply(method === 'POST' ? 201 : 200, await saveMarketer(pool, labId, path[0], await bodyJson(req, 8192) || {}));
        }
        if (path.length === 2 && path[0] === 'assignments' && uuid.test(path[1]) && method === 'PUT') {
            await assign(pool, labId, path[1], await bodyJson(req, 8192) || {});
            return reply(200, { ok: true });
        }
        if (path.length === 2 && uuid.test(path[0]) && path[1] === 'payments' && method === 'POST') {
            return reply(201, await recordPayment(pool, actor, path[0], await bodyJson(req, 8192) || {}));
        }
        if (path.length === 2 && uuid.test(path[0]) && path[1] === 'statement' && method === 'GET') {
            const page = Number(url.searchParams.get('page') ?? 1);
            const paymentPage = Number(url.searchParams.get('paymentPage') ?? 1);
            if (![page,paymentPage].every(value => Number.isSafeInteger(value) && value >= 1 && value <= 100000)) throw fail('invalid_page');
            const account = await statement(pool, labId, path[0], page, paymentPage);
            return account ? reply(200, account) : reply(404, { error: 'marketer_missing' });
        }
        return reply(404, { error: 'not_found' });
    } catch (error) {
        if (error.code === '23505') return reply(409, { error: 'duplicate_mobile' });
        if (error instanceof SyntaxError || error.message === 'payload_too_large') return reply(400, { error: 'invalid_request' });
        if (error.status) return reply(error.status, { error: error.message });
        throw error;
    }
}
