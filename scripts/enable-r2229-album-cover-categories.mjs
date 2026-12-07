import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';

function once(source, before, after) {
    if (source.split(before).length !== 2) throw Error('R2229 missing or ambiguous anchor: ' + before.slice(0, 100));
    return source.replace(before, after);
}

function region(source, start, end, transform) {
    const first = source.indexOf(start);
    const last = first < 0 ? -1 : source.indexOf(end, first + start.length);
    if (last < 0) throw Error('R2229 missing region: ' + start);
    return source.slice(0, first) + transform(source.slice(first, last)) + source.slice(last);
}

const server = 'dist/api/server.js';
let api = fs.readFileSync(server, 'utf8');
if (!api.includes('/* R2229 cover audiences */')) {
    api = "import { cleanCoverGroupPalette, coverAudienceAmounts, projectCoverAudience } from './album-cover-audiences.js';\n/* R2229 cover audiences */\n" + api;
    api = region(api, 'async function albumCoverCatalogV2ForLab(', '\nfunction pb1961CoversFromPricedVariants(', block => {
        block = once(block, 'SELECT id,name,active,sort_order FROM lab_album_cover_material_catalog', 'SELECT id,name,active,sort_order,group_palette FROM lab_album_cover_material_catalog');
        block = once(block, 'SELECT p.variant_id,p.color_id,p.size_id,p.price FROM', 'SELECT p.variant_id,p.color_id,p.size_id,p.price,p.walkin_price FROM');
        block = once(block, 'JOIN lab_album_cover_variants v ON v.id=p.variant_id WHERE v.lab_id=$1', 'JOIN lab_album_cover_variants v ON v.id=p.variant_id LEFT JOIN lab_album_cover_variant_colors vc ON vc.variant_id=p.variant_id AND vc.color_id=p.color_id WHERE v.lab_id=$1 ORDER BY v.sort_order,vc.sort_order,p.size_id');

        block = once(block, 'price: Number(r.price || 0)', 'price: r.price == null ? null : Number(r.price), walkinPrice: r.walkin_price == null ? null : Number(r.walkin_price)');
        return once(block, 'name: r.name, active: Boolean(r.active), sortOrder: Number(r.sort_order || 0) })),\n        types:', 'name: r.name, active: Boolean(r.active), sortOrder: Number(r.sort_order || 0), groupPalette: r.group_palette || [] })),\n        types:');
    });
    api = region(api, 'function pb1961CoversFromPricedVariants(', '\nasync function albumCatalogForLabOriginal(', block =>
        once(block, 'const chosen=new Set((v.colorIds||[]).map(String));', 'const chosen=new Set((v.colorIds||[]).map(String));\n    const colorOrder=new Map((v.attachedColorIds||[]).map((id,index)=>[String(id),index]));')
            .replace('sortOrder:Number(color.sortOrder||0)', 'sortOrder:colorOrder.get(String(color.id))??Number(color.sortOrder||0)'));
    api = region(api, 'async function albumCatalogForLabOriginal(', '\nasync function albumCatalogForLab(', block => {
        block = once(block, 'includeInactive = false)', "includeInactive = false, audience = 'colleague')");
        block = once(block, 'pkgcq, pkgq, coverCatalog]', 'pkgcq, pkgq, rawCoverCatalog]');
        block = once(block, '    const coverCatalogEnabled =', `    const coverCatalog = projectCoverAudience(rawCoverCatalog, audience === 'walkin' ? 'walkin' : 'colleague', includeInactive);
    const coverGroupsRevision = Number(labPreferences.albumCoverGroupsRevision || 0);
    const legacyForAudience = coverGroupsRevision ? [] : cq.rows;
    const coverCatalogEnabled =`);
        return once(block, 'covers: pb1961CoversFromPricedVariants(coverCatalog,sq.rows,cq.rows,includeInactive), coverCatalog,',
            "covers: pb1961CoversFromPricedVariants(coverCatalog,sq.rows,legacyForAudience,includeInactive), coverCatalog, ...(includeInactive ? { coverGroupsRevision, ...(!coverGroupsRevision ? { legacyCoverFallbacks: pb1961CoversFromPricedVariants(null,sq.rows,cq.rows,true) } : {}) } : {}), ...(audience === 'both' ? { walkinCovers: pb1961CoversFromPricedVariants(projectCoverAudience(rawCoverCatalog, 'walkin', false),sq.rows,legacyForAudience,false) } : {}),");
    });
    api = once(api, 'async function albumCatalogForLab(labId,includeInactive=false){\n const existing=await albumCatalogForLabOriginal(labId,includeInactive);',
        "async function albumCatalogForLab(labId,includeInactive=false,audience='colleague'){\n const existing=await albumCatalogForLabOriginal(labId,includeInactive,audience);");
    api = region(api, 'async function albumOrderSnapshot(', '\nasync function ', block => {
        block = once(block, 'existingPricingMode)', "existingPricingMode, coverAudience = 'colleague')");
        block = once(block, 'const catalog = await albumCatalogForLab(labId, false);', 'const catalog = await albumCatalogForLab(labId, false, coverAudience);');
        return once(block, 'bindingPrice, bindingTotal, coverPrice, packagePrice, extrasTotal, total', 'bindingPrice, bindingTotal, coverPrice, coverAudience, packagePrice, extrasTotal, total');
    });
    api = region(api, "url.pathname === '/api/lab/delegated-orders/bootstrap'", 'const ensureDelegatedCustomerInvite', block =>
        once(block, 'albumCatalogForLab(labId, false)', "albumCatalogForLab(labId, false, 'both')"));
    api = region(api, "['/api/lab/delegated-orders','/api/lab/delegated-orders/download'].includes(url.pathname)", 'const delegatedFiles', block =>
        once(block, 'albumOrderSnapshot(labId, b.albumData || {})', "albumOrderSnapshot(labId, b.albumData || {}, undefined, b.albumData?.coverAudience === 'walkin' ? 'walkin' : 'colleague')"));
    api = region(api, "req.method === 'PUT' && url.pathname === '/api/lab/album-settings')", "await audit(a.userId, labId, 'album.settings_update'", block => {
        block = once(block, '            const catalogMode = Boolean(rawCatalog);', `            const catalogMode = Boolean(rawCatalog);
            const coverColorPricing = b.coverColorPricing === true;
            const sizeSet = new Set(sizes.map(size => cleanText(size.label)));
            const groupPalettes = new Map();
            try {
                for (const material of materials) groupPalettes.set(String(material.id), cleanCoverGroupPalette(material.groupPalette, sizeSet));
            } catch (error) {
                if (error.status) return sendJson(res, error.status, { error: error.message });
                throw error;
            }`);
        block = once(block, `                        const n = Number(price.price);
                        if (!Number.isFinite(n) || n < 0)
                            return sendJson(res, 400, { error: 'album_cover_price_invalid' });`,
            `                        try { coverAudienceAmounts(price, coverColorPricing); }
                        catch (error) { return sendJson(res, 400, { error: error.message }); }`);
        block = once(block, '                const typeMaterials = new Map()', '                const seenModels = new Set();\n                const typeMaterials = new Map()');
        block = once(block, '                    const typeSet = typeMaterials.get(typeId)', `                    const modelKey = JSON.stringify([materialId, cleanText(typeByDraftId.get(typeId).name, 100).toLocaleLowerCase('fa-IR')]);
                    if (coverColorPricing && seenModels.has(modelKey)) return sendJson(res, 400, { error: 'album_cover_catalog_fields_required' });
                    seenModels.add(modelKey);
                    const typeSet = typeMaterials.get(typeId)`);
        block = once(block, "                await c.query('BEGIN');", `                await c.query('BEGIN');
                const locked = await c.query('SELECT ui_preferences FROM labs WHERE id=$1 FOR UPDATE', [labId]);
                const revision = Number(locked.rows[0]?.ui_preferences?.albumCoverGroupsRevision || 0);
                if ((!coverColorPricing && revision) || (coverColorPricing && b.coverGroupsRevision !== revision)) {
                    await c.query('ROLLBACK');
                    return sendJson(res, 409, { error: 'album_cover_catalog_changed', display: 'تنظیمات آلبوم تغییر کرده است. قبل از ذخیره دوباره، صفحه را بازخوانی کنید.' });
                }
                if (coverColorPricing) await c.query(
                    "UPDATE labs SET ui_preferences=jsonb_set(COALESCE(ui_preferences,'{}'::jsonb),'{albumCoverGroupsRevision}',to_jsonb($2::integer),true) WHERE id=$1",
                    [labId, revision + 1]
                );`);
        block = once(block, 'INSERT INTO lab_album_cover_material_catalog(lab_id,name,active,sort_order) VALUES($1,$2,$3,$4) RETURNING id`, [labId, cleanText(raw.name, 100), raw.active !== false, sort++]',
            'INSERT INTO lab_album_cover_material_catalog(lab_id,name,active,sort_order,group_palette) VALUES($1,$2,$3,$4,$5::jsonb) RETURNING id`, [labId, cleanText(raw.name, 100), raw.active !== false, sort++, JSON.stringify(groupPalettes.get(String(raw.id)) || [])]');
        block = once(block, 'await c.query(`INSERT INTO lab_album_cover_variant_prices(variant_id,color_id,size_id,price) VALUES($1,$2,$3,$4)`, [variantId, colorId, sizeId, albumMoney(pr.price)]);',
            'const { price, walkinPrice } = coverAudienceAmounts(pr, coverColorPricing);\n                            await c.query(`INSERT INTO lab_album_cover_variant_prices(variant_id,color_id,size_id,price,walkin_price) VALUES($1,$2,$3,$4,$5)`, [variantId, colorId, sizeId, price, walkinPrice]);');
        return once(block, 'return col ? { draftColorId, col, price: pr ? albumMoney(pr.price) : 0 }', 'return col && (!coverColorPricing || pr?.price != null) ? { draftColorId, col, price: pr ? albumMoney(pr.price) : 0 }');
    });
    fs.writeFileSync(server, api);
}
execFileSync(process.execPath, ['--check', server]);

const bundle = 'assets/index-UIRefine-v655-r84.js';
const intake = 'photobridge-r1137-lab-local-intake.js';
const css = 'photobridge-r2229-cover-categories.css';
const coverEditor = fs.readFileSync('scripts/r2229-album-cover-editor.js.txt', 'utf8');
const compressBrotli = bytes => brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } });
const integrity = (root, names) => {
    for (const name of names) {
        const path = root + '/' + name;
        const bytes = fs.readFileSync(path);
        for (const [suffix, compress] of [['.br', compressBrotli], ['.gz', gzipSync]]) {
            if (fs.existsSync(path + suffix)) fs.writeFileSync(path + suffix, compress(bytes));
        }
    }
};
fs.copyFileSync('dist/web/' + css, 'dist/web/lab-desktop-ui/' + css);
for (const root of ['dist/web', 'dist/web/lab-desktop-ui']) {
    const bundlePath = root + '/' + bundle;
    let ui = fs.readFileSync(bundlePath, 'utf8');
    if (!ui.includes('/* R2229 cover editor */')) {
        ui = once(ui, 'function PB1380Models(settings,kind){', `function PB1380Models(settings,kind){
 const rows=PB2229LegacyModels(settings,kind);
 return kind==='cover'?PB2229CoverRows(settings,rows):rows;
}
function PB2229LegacyModels(settings,kind){`);
        ui = once(ui, 'function PB1380Payload(settings,covers,packages){',
            'function PB1380Payload(settings,covers,packages){return PB2229CatalogPayload(settings,covers,packages)}\nfunction PB2229LegacyPayload(settings,covers,packages){');
        ui = once(ui, 'setCovers(draft.covers);', 'setCovers(PB2229UpgradeCoverDraft(r.settings,draft.covers));');
        ui = once(ui, 'if(draft){if(draft.dirty.catalog)', "if(draft&&(draft.coverGroupsRevision||0)!==(r.settings.coverGroupsRevision||0)){setNotice('تعرفه پس از ثبت پیش‌نویس قبلی تغییر کرده است. آخرین نسخهٔ ذخیره‌شده نمایش داده می‌شود.')}else if(draft){if(draft.dirty.catalog)");
        ui = once(ui, 'PB1385WriteDraft(draftKey,{covers,packages,extras,dirty})', 'PB1385WriteDraft(draftKey,{covers,packages,extras,dirty,coverGroupsRevision:settings.coverGroupsRevision||0})');

        ui = once(ui, "tab==='extras'?e.jsx(PB1380Extras,{items:extras,onChange:edit(setExtras),busy}):e.jsxs(e.Fragment",
            "tab==='extras'?e.jsx(PB1380Extras,{items:extras,onChange:edit(setExtras),busy}):tab==='cover'?e.jsx(PB2229CoverEditor,{rows:covers,sizes:settings.sizes||[],onChange:edit(setCovers),busy}):e.jsxs(e.Fragment");
        ui = once(ui, "function PB1385VerifyCatalog(covers,packages,settings){for(const[kind,expected]of [['cover',covers],['package',packages]])",
            "function PB1385VerifyCatalog(covers,packages,settings){PB2229VerifyCoverSave(covers,settings);for(const[kind,expected]of [['package',packages]])");
        // Gallery recovery uses the same legacy qualified names, excluding category-only rows.
        ui = once(ui, "for(const model of PB1380Models(settings,category)){", "for(const model of PB1380Models(settings,category).filter(row=>!row.categoryOnly)){");
        fs.writeFileSync(bundlePath, ui + '\n/* R2229 cover editor */\n' + coverEditor);
    }
    const intakePath = root + '/' + intake;
    let localIntake = fs.readFileSync(intakePath, 'utf8');
    if (!localIntake.includes('/* R2229 cover audiences */')) {
        localIntake = region(localIntake, 'function pb1184AlbumConfigurator(', '\nasync function open(', block => {
            block = once(block, ' const covers=Array.isArray(album.covers)?album.covers:[];', ` /* R2229 cover audiences */
 const colleagueCovers=Array.isArray(album.covers)?album.covers:[];
 const walkinCovers=Array.isArray(album.walkinCovers)?album.walkinCovers:colleagueCovers;
 const coverAudience=field(grid,'تعرفه جلد',select([['colleague','همکاران'],['walkin','مشتری آزاد']]));
 const currentCovers=()=>coverAudience.value==='walkin'?walkinCovers:colleagueCovers;`);
            block = once(block, '...covers.map(', '...currentCovers().map(');
            block = once(block, 'const active=covers.filter(', 'const active=currentCovers().filter(');
            block = block.replaceAll('picked=covers.find(', 'picked=currentCovers().find(');
            block = once(block, ' cover.onchange=showOptions;', ' cover.onchange=showOptions;\n coverAudience.onchange=showOptions;');
            return once(block, 'return{sizeId:size.id,spreads:', 'return{coverAudience:coverAudience.value,sizeId:size.id,spreads:');
        });
        fs.writeFileSync(intakePath, localIntake);
    }
    for (const path of [bundlePath, intakePath]) execFileSync(process.execPath, ['--check', path]);
    const entry = root + '/index.html';
    let page = fs.readFileSync(entry, 'utf8');
    if (!page.includes('/' + css)) {
        page = once(page, '</head>', '<link rel="stylesheet" href="/' + css + '"></head>');
        page = page.replace(/((?:index-UIRefine-v655-r84|photobridge-r1137-lab-local-intake)\.js\?[^"']+)/g,
            path => path + '&coverCategories=r2229');
        fs.writeFileSync(entry, page);
    }
    integrity(root, [bundle, intake, css, 'index.html']);
}
const native = 'dist/web/lab-desktop-ui';
const manifestPath = native + '/manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const hash = value => createHash('sha256').update(value).digest('hex');
for (const name of [bundle, intake, css, 'index.html']) {
    const sha256 = hash(fs.readFileSync(native + '/' + name));
    const entry = manifest.files.find(file => file.name === name);
    if (entry) entry.sha256 = sha256;
    else manifest.files.push({ name, url: '/lab-desktop-ui/' + name, sha256 });
}
manifest.files.sort((a, b) => a.name.localeCompare(b.name, 'en'));
manifest.build = hash(JSON.stringify(manifest.files));
manifest.generatedAt = new Date().toISOString();
fs.writeFileSync(manifestPath, JSON.stringify(manifest));
