import { randomUUID } from 'node:crypto';

const services = new Map([
    ['design', 'طراحی'],
    ['retouch', 'روتوش']
]);
const reservedNames = [
    'لاستر', 'سیلک', 'متالیک', 'luster', 'lustre', 'silk', 'metallic',
    ...services.values()
].map(paperNameKey);

function paperNameKey(name) {
    return name.normalize('NFKC').toLocaleLowerCase('fa-IR')
        .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c\u200d]+/g, '');
}

export async function listLabTariffPapers(db, labId) {
    const { rows } = await db.query(
        'SELECT id, name FROM lab_tariff_papers WHERE lab_id=$1 AND archived_at IS NULL ORDER BY created_at,id',
        [labId]
    );
    return rows;
}

function validatePaperName(rawName) {
    const name = typeof rawName === 'string' ? rawName.trim().replace(/\s+/g, ' ') : '';
    const key = paperNameKey(name);
    if (!key || name.length > 70 || /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name))
        return { error: 'print_catalog_invalid_name', status: 400 };
    if (reservedNames.includes(key))
        return { error: 'print_catalog_duplicate_name', status: 409 };
    return { name, key };
}

export async function createLabTariffPaper(db, labId, rawName) {
    const { name, key, error, status } = validatePaperName(rawName);
    if (error) return { error, status };
    const { rows } = await db.query(`
        INSERT INTO lab_tariff_papers (id,lab_id,name,name_key) VALUES ($1,$2,$3,$4)
        ON CONFLICT (lab_id,name_key) WHERE archived_at IS NULL DO NOTHING RETURNING id,name
    `, [randomUUID(), labId, name, key]);
    return rows.length ? { paper: rows[0], status: 201 } : { error: 'print_catalog_duplicate_name', status: 409 };
}

export async function labTariffExtraFields(db, labId, rows) {
    if (!rows.some(row => Object.hasOwn(row, 'extraTariffPrices')))
        return services;
    const papers = await listLabTariffPapers(db, labId);
    return new Map([...services, ...papers.map(paper => [`paper:${paper.id}`, paper.name])]);
}

export function parseLabTariffExtraPrices(input, fields) {
    if (input === undefined)
        return null;
    const invalid = () => Object.assign(new Error('invalid_tariff_value'), { status: 400 });
    if (!input || typeof input !== 'object' || Array.isArray(input))
        throw invalid();
    for (const [key, value] of Object.entries(input)) {
        if (!fields.has(key) || (value !== null && (!Number.isSafeInteger(value) || value < 0)))
            throw invalid();
    }
    return input;
}

export async function saveLabTariffExtraPrices(db, audience, labId, sizeId, prices) {
    if (!prices || !Object.keys(prices).length)
        return;
    const table = audience === 'walkin' ? 'walkin_prices' : 'lab_prices';
    await db.query(`
        UPDATE ${table}
        SET extra_tariff_prices=extra_tariff_prices || $3::jsonb
        WHERE lab_id=$1 AND size_id=$2
    `, [labId, sizeId, JSON.stringify(prices)]);
}

export function recordLabTariffExtraChanges(changes, prices, previous, fields, sizeId) {
    for (const [field, newValue] of Object.entries(prices || {})) {
        const oldValue = previous.extra_tariff_prices?.[field] ?? null;
        if (oldValue !== newValue)
            changes.push({ sizeId, sizeLabel: String(previous.label || sizeId), field, fieldLabel: fields.get(field), oldValue, newValue });
    }
}

export async function updateLabTariffPaper(db, labId, id, action, rawName) {
    let result;
    if (action === 'DELETE') {
        result = await db.query(`
            UPDATE lab_tariff_papers SET archived_at=now()
            WHERE lab_id=$1 AND id=$2 AND archived_at IS NULL RETURNING id,name
        `, [labId, id]);
    } else {
        const { name, key, error, status } = validatePaperName(rawName);
        if (error) return { error, status };
        try {
            result = await db.query(`
                UPDATE lab_tariff_papers SET name=$3,name_key=$4
                WHERE lab_id=$1 AND id=$2 AND archived_at IS NULL RETURNING id,name
            `, [labId, id, name, key]);
        } catch (error) {
            if (error.code === '23505' && error.constraint === 'lab_tariff_papers_active_name')
                return { error: 'print_catalog_duplicate_name', status: 409 };
            throw error;
        }
    }
    const paper = result.rows[0];
    return paper ? { paper, status: 200 } : { error: 'not_found', status: 404 };
}

function validTariffPrice(value) {
    return Number.isSafeInteger(value) && value >= 0;
}

export function fixedRetouchPrice(preferences) {
    const value = preferences?.printRetouchPrice;
    return validTariffPrice(value) ? value : null;
}

export async function saveFixedRetouchPrice(db, labId, price) {
    if (price !== null && !validTariffPrice(price)) return false;
    await db.query(`
        UPDATE labs SET ui_preferences=jsonb_set(COALESCE(ui_preferences,'{}'::jsonb),
            '{printRetouchPrice}',$2::jsonb,true),updated_at=now() WHERE id=$1
    `, [labId, JSON.stringify(price)]);
    return true;
}

export async function photographerPaperRates(db, labId, papers) {
    if (!papers.length) return {};
    const keys = new Set(papers.map(paper => 'paper:' + paper.id));
    const { rows } = await db.query(`
        SELECT p.size_id,p.extra_tariff_prices FROM lab_prices p
        JOIN print_sizes s ON s.id=p.size_id AND s.active AND (s.owner_lab_id IS NULL OR s.owner_lab_id=$1)
        WHERE p.lab_id=$1 AND NOT EXISTS (
            SELECT 1 FROM lab_hidden_print_sizes h WHERE h.lab_id=$1 AND h.size_id=p.size_id
        )
    `, [labId]);
    return Object.fromEntries(rows.map(row => [row.size_id, Object.fromEntries(
        Object.entries(row.extra_tariff_prices).filter(([key, price]) => keys.has(key) && validTariffPrice(price))
    )]));
}

export async function snapshotPhotoTariff(db, labId, sizeId, printType, wantsRetouch) {
    const snapshot = {};
    if (printType.startsWith('paper:')) {
        const { rows } = await db.query(`
            SELECT t.name,p.extra_tariff_prices -> $3::text price
            FROM lab_tariff_papers t JOIN lab_prices p ON p.lab_id=t.lab_id AND p.size_id=$2
            WHERE t.lab_id=$1 AND t.id=$4 AND t.archived_at IS NULL
        `, [labId, sizeId, printType, printType.slice(6)]);
        if (!validTariffPrice(rows[0]?.price))
            throw Object.assign(new Error('print_selection_required'), { status: 400 });
        snapshot.paper = { name: rows[0].name, unitPrice: rows[0].price };
    }
    if (wantsRetouch) {
        const { rows } = await db.query('SELECT ui_preferences FROM labs WHERE id=$1', [labId]);
        const price = fixedRetouchPrice(rows[0]?.ui_preferences);
        if (price === null || printType === 'none')
            throw Object.assign(new Error('retouch_not_available'), { status: 400 });
        snapshot.retouch = { unitPrice: price };
    }
    return snapshot;
}
