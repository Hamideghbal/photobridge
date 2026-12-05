import { adminMobileViewerSql, testAccountSql } from './test-account-visibility.js';

const root = '/api/lab/marketers';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digits = value => value.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10));
const text = value => typeof value === 'string' ? digits(value.trim()) : '';
const bad = error => Object.assign(new Error(error), { status: 400 });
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
        pool.query('SELECT id,name,mobile,notes FROM lab_marketers WHERE lab_id=$1 ORDER BY name,id', [labId]),
        pool.query(`SELECT u.id,u.name,u.mobile FROM lab_memberships m
            JOIN users u ON u.id=m.user_id JOIN photographer_profiles p ON p.user_id=u.id
            WHERE m.lab_id=$1 AND m.role='customer' AND m.active AND u.active
            ORDER BY u.name,u.id`, [labId]),
        pool.query(`SELECT s.photographer_id,s.marketer_id,s.rate,u.name
            FROM lab_marketer_assignments s LEFT JOIN users u ON u.id=s.photographer_id
            WHERE s.lab_id=$1 AND s.ends_at IS NULL ORDER BY u.name,s.photographer_id`, [labId])
    ]);
    return { marketers: marketers.rows, photographers: photographers.rows, assignments: assignments.rows };
}

async function saveMarketer(pool, labId, id, body) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const mobile = text(body.mobile).replace(/[\s-]/g, '').replace(/^(?:\+98|0098)/, '0');
    if (!name || name.length > 120 || !/^09\d{9}$/.test(mobile) || notes.length > 500) throw bad('invalid_profile');
    const result = id
        ? await pool.query('UPDATE lab_marketers SET name=$2,mobile=$3,notes=$4 WHERE lab_id=$1 AND id=$5 RETURNING id', [labId, name, mobile, notes, id])
        : await pool.query('INSERT INTO lab_marketers(lab_id,name,mobile,notes) VALUES($1,$2,$3,$4) RETURNING id', [labId, name, mobile, notes]);
    if (!result.rowCount) throw Object.assign(new Error('marketer_missing'), { status: 404 });
    return result.rows[0];
}

async function assign(pool, labId, photographerId, body) {
    const marketerId = body.marketerId;
    const rate = text(String(body.rate ?? '')).replace('٫', '.');
    if (marketerId !== null && (!uuid.test(String(marketerId)) || !/^\d{1,3}(?:\.\d{1,2})?$/.test(rate) || Number(rate) > 100)) throw bad('invalid_assignment');
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        // Serialize only edits to this pilot's assignments. Invoice creation takes no new locks.
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))', ['lab_marketer_assignments', labId]);
        if (marketerId !== null) {
            const valid = await client.query(`SELECT 1 FROM lab_memberships m
                JOIN users u ON u.id=m.user_id JOIN photographer_profiles p ON p.user_id=u.id
                JOIN lab_marketers s ON s.lab_id=m.lab_id AND s.id=$3
                WHERE m.lab_id=$1 AND m.user_id=$2 AND m.role='customer' AND m.active AND u.active`, [labId, photographerId, marketerId]);
            if (!valid.rowCount) throw bad('invalid_assignment');
        }
        await client.query(`
            WITH boundary AS MATERIALIZED (SELECT clock_timestamp() AS stamp),
            closed AS (
                UPDATE lab_marketer_assignments s SET ends_at=b.stamp FROM boundary b
                WHERE s.lab_id=$1 AND s.photographer_id=$2 AND s.ends_at IS NULL
                  AND (s.marketer_id,s.rate) IS DISTINCT FROM ($3::uuid,$4::numeric)
                RETURNING 1
            )
            INSERT INTO lab_marketer_assignments(lab_id,photographer_id,marketer_id,rate,starts_at)
            SELECT $1,$2,$3,$4,b.stamp FROM boundary b WHERE $3 IS NOT NULL AND
                ((SELECT count(*) FROM closed)>0 OR NOT EXISTS (
                    SELECT 1 FROM lab_marketer_assignments WHERE lab_id=$1 AND photographer_id=$2 AND ends_at IS NULL))`,
            [labId, photographerId, marketerId, marketerId === null ? null : rate]);
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

async function statement(pool, labId, marketerId, page) {
    const result = await pool.query(`
        WITH earned AS (
            SELECT i.number,i.issued_at,i.id,COALESCE(u.name,'عکاس') AS photographer,s.rate,
              GREATEST(0,i.total+COALESCE(c.adjustment,0)) AS invoice_total
            FROM lab_marketer_assignments s JOIN invoices i
              ON i.lab_id=s.lab_id AND i.customer_id=s.photographer_id
              AND i.created_at>=s.starts_at AND (s.ends_at IS NULL OR i.created_at<s.ends_at)
            LEFT JOIN users u ON u.id=i.customer_id
            JOIN orders o ON o.id=i.order_id AND o.source IS DISTINCT FROM 'walkin'
            LEFT JOIN LATERAL (
                SELECT sum(CASE correction_kind WHEN 'invoice_increase' THEN amount WHEN 'invoice_decrease' THEN -amount END) AS adjustment
                FROM finance_corrections WHERE lab_id=i.lab_id AND target_type='invoice' AND target_id=i.id
            ) c ON true
            WHERE s.lab_id=$1 AND s.marketer_id=$2
        ), amounts AS (
            SELECT *,round(invoice_total*rate/100) AS commission FROM earned
        )
        SELECT (SELECT COALESCE(sum(commission),0)::text FROM amounts) AS total,
               (SELECT count(*)::int FROM amounts) AS count,
               COALESCE((SELECT json_agg(line ORDER BY line.issued_at DESC,line.id DESC)
                   FROM (SELECT id,number::text,issued_at,photographer,rate::text,invoice_total::text,commission::text
                         FROM amounts ORDER BY issued_at DESC,id DESC LIMIT 50 OFFSET $3) line),'[]'::json) AS lines
        FROM lab_marketers WHERE lab_id=$1 AND id=$2`, [labId, marketerId, (page - 1) * 50]);
    return result.rows[0];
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
        if (!path.length && method === 'GET') return reply(200, await list(pool, labId));
        if ((!path.length && method === 'POST') || (path.length === 1 && uuid.test(path[0]) && method === 'PUT')) {
            return reply(method === 'POST' ? 201 : 200, await saveMarketer(pool, labId, path[0], await bodyJson(req, 4096) || {}));
        }
        if (path.length === 2 && path[0] === 'assignments' && uuid.test(path[1]) && method === 'PUT') {
            await assign(pool, labId, path[1], await bodyJson(req, 4096) || {});
            return reply(200, { ok: true });
        }
        if (path.length === 2 && uuid.test(path[0]) && path[1] === 'statement' && method === 'GET') {
            const page = Number(url.searchParams.get('page') ?? 1);
            if (!Number.isSafeInteger(page) || page < 1 || page > 100000) throw bad('invalid_page');
            const account = await statement(pool, labId, path[0], page);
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
