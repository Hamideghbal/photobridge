function invalidExtra() {
    return Object.assign(Error('album_extra_invalid'), { status: 400, display: 'نام خدمت، مبلغ معتبر و روش محاسبه را کامل کنید.' });
}

export function validateAlbumExtras(input) {
    if (!Array.isArray(input) || input.length > 60) throw invalidExtra();
    const names = new Set();
    const ids = new Set();
    return input.map(row => {
        if (!row || typeof row !== 'object') throw invalidExtra();
        const name = String(row.name || '').trim();
        const raw = String(row.price ?? '').trim();
        const price = Number(raw);
        const id = String(row.id || '');
        const key = name.toLocaleLowerCase('fa-IR');
        if (!name || name.length > 90 || !raw || !Number.isSafeInteger(price) || price < 0 ||
            price > 9_000_000_000 || !['flat', 'per_spread'].includes(row.pricingMode) ||
            (row.required !== undefined && typeof row.required !== 'boolean') ||
            names.has(key) || (id && ids.has(id))) throw invalidExtra();
        names.add(key);
        if (id) ids.add(id);
        return { id, name, price, pricingMode: row.pricingMode, active: row.active !== false, required: row.required };
    });
}

const selection = 'SELECT id,name,price,pricing_mode,active,required,sort_order FROM lab_album_extras WHERE lab_id=$1';
const publicRow = row => ({
    id: String(row.id), name: row.name, price: Number(row.price), pricingMode: row.pricing_mode,
    active: row.active, required: row.required === true, sortOrder: row.sort_order
});

export function selectAlbumExtras(services, selectedIds) {
    const requested = new Set((Array.isArray(selectedIds) ? selectedIds : []).map(String));
    return services.filter(service => service.active !== false && (service.required === true || requested.has(String(service.id))));
}

export async function saveAlbumExtras({ pool, labId, extras, onChanged }) {
    const rows = validateAlbumExtras(extras);
    const client = await pool.connect();
    let before, after;
    try {
        await client.query('BEGIN');
        await client.query('SELECT id FROM labs WHERE id=$1 FOR UPDATE', [labId]);
        before = (await client.query(selection + ' FOR UPDATE', [labId])).rows.map(publicRow);
        const existing = new Map(before.map(row => [row.id, row]));
        const keep = [];
        for (const [index, row] of rows.entries()) {
            const prior = existing.get(row.id);
            const required = row.required ?? prior?.required ?? false;
            const pricingMode = required ? 'flat' : row.pricingMode;
            const fields = [labId, row.name, row.price, pricingMode, row.active, required, index];
            let saved;
            if (prior) {
                saved = await client.query(`UPDATE lab_album_extras SET name=$2,price=$3,pricing_mode=$4,active=$5,required=$6,sort_order=$7
                    WHERE lab_id=$1 AND id=$8 RETURNING id`, [...fields, row.id]);
            } else {
                if (/^[0-9a-f-]{36}$/i.test(row.id)) throw Object.assign(Error('album_extra_not_found'), { status: 409 });
                saved = await client.query(`INSERT INTO lab_album_extras(lab_id,name,price,pricing_mode,active,required,sort_order)
                    VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`, fields);
            }
            keep.push(String(saved.rows[0].id));
        }
        await client.query('DELETE FROM lab_album_extras WHERE lab_id=$1 AND NOT(id=ANY($2::uuid[]))', [labId, keep]);
        after = (await client.query(selection + ' ORDER BY sort_order', [labId])).rows.map(publicRow);
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
    if (onChanged) {
        try {
            await onChanged(before, after);
        } catch {
            console.warn('[album-extras] tariff notification failed after save');
        }
    }
    return after;
}
