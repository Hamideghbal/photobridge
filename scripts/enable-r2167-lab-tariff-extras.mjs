import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';
import { patchIndependentTariffUi, suppressLegacyTariff, versionIndependentTariff } from './r2177-independent-tariff-header.mjs';
import { legacyHeaderName, patchLegacyTariffHeader, versionLegacyHeader } from './r2174-tariff-single-toolbar.mjs';
import { patchTariffHeader } from './r2173-tariff-header.mjs';
import { ensureTariffCss, tariffCssName } from './r2172-tariff-css-delivery.mjs';
import { patchProductOrderThumbnails, productImageFiles } from './r2169-product-order-thumbnails.mjs';
import { patchPhotoTariffServer } from './r2168-photo-tariff-server.mjs';
import { patchPhotoTariffManagement, patchPhotographerTariffs, patchPhotoTicketLabels } from './r2168-photo-tariff-ui.mjs';

const read = file => fs.readFileSync(file, 'utf8');
const write = (file, source) => fs.writeFileSync(file, source);

function replaceOnce(source, anchor, replacement) {
    if (source.split(anchor).length !== 2)
        throw new Error(`R2167 expected one anchor: ${anchor}`);
    return source.replace(anchor, () => replacement);
}

function patchRegion(source, start, end, patch) {
    const from = source.indexOf(start);
    const until = source.indexOf(end, from + start.length);
    if (from < 0 || until < 0)
        throw new Error(`R2167 source region missing: ${start}`);
    return source.slice(0, from) + patch(source.slice(from, until)) + source.slice(until);
}

function patchSave(route, audience) {
    const partner = audience === 'colleague';
    const upsert = route.split('\n').find(line =>
        line.includes(`await c.query(\`INSERT INTO ${partner ? 'lab_prices' : 'walkin_prices'}(`));
    if (!upsert) throw new Error(`R2167 tariff upsert missing: ${audience}`);
    const validate = partner
        ? `const prev = beforeMap.get(sizeId) || {};
                    const extras = parseLabTariffExtraPrices(r.extraTariffPrices, extraFields);
                    recordLabTariffExtraChanges(changes, extras, prev, extraFields, sizeId);`
        : `const extras = parseLabTariffExtraPrices(r.extraTariffPrices, extraFields);`;
    if (partner) {
        route = replaceOnce(route, 'p.chassis,p.frame FROM', 'p.chassis,p.frame,p.extra_tariff_prices FROM');
        route = replaceOnce(route, 'const prev = beforeMap.get(sizeId) || {};', validate);
    }
    route = replaceOnce(route, "await c.query('BEGIN');",
        "await c.query('BEGIN');\n                const extraFields = await labTariffExtraFields(c, labId, rows);");
    route = replaceOnce(route, upsert, [
        ...(partner ? [] : ['                    ' + validate]),
        upsert,
        `                    await saveLabTariffExtraPrices(c, '${audience}', labId, ${partner ? 'sizeId' : 'r.sizeId'}, extras);`
    ].join('\n'));
    const rollback = "await c.query('ROLLBACK').catch(() => { });";
    return replaceOnce(route, rollback, rollback + "\n                if (e?.message === 'invalid_tariff_value') return sendJson(res, 400, { error: e.message });");
}

const serverFile = 'dist/api/server.js';
let server = read(serverFile);
if (!server.includes("from './lab-tariff-extras.js'")) {
    const walkinGet = "if (req.method === 'GET' && url.pathname === '/api/lab/walkin')";
    const walkinPut = "if (req.method === 'PUT' && url.pathname === '/api/lab/walkin/prices')";
    const partnerPut = "if (req.method === 'PUT' && url.pathname === '/api/lab/prices')";
    server = patchRegion(server, walkinGet, walkinPut, section =>
        replaceOnce(section, 'w.luster,w.silk,w.metallic,', 'w.luster,w.silk,w.metallic,w.extra_tariff_prices,'));
    server = patchRegion(server, walkinPut, partnerPut, section => patchSave(section, 'walkin'));
    server = patchRegion(server, partnerPut, "if (req.method === 'PUT' && url.pathname === '/api/lab/hours')",
        section => patchSave(section, 'colleague'));
    const partnerSelect = /s\.owner_lab_id,p\.luster,p\.silk,p\.metallic,p\.album_binding_price,p\.chassis,p\.chassis_stock,p\.frame,p\.frame_stock FROM print_sizes s LEFT JOIN lab_prices p ON/g;
    if (!partnerSelect.test(server)) throw new Error('R2167 colleague tariff select missing');
    server = server.replace(partnerSelect, value => value.replace(' FROM', ',p.extra_tariff_prices FROM'));
    const sizeCopy = "await c.query(\`INSERT INTO lab_hidden_print_sizes(lab_id,size_id) VALUES($1,$2) ON CONFLICT DO NOTHING\`, [labId, sizeId]);";
    server = patchRegion(server, "if (labPrintSizeRoute && req.method === 'PATCH')", "if (labPrintSizeRoute && req.method === 'DELETE')",
        section => replaceOnce(section, sizeCopy, `for (const table of ['lab_prices','walkin_prices']) {
                        await c.query(\`UPDATE \${table} target SET extra_tariff_prices=source.extra_tariff_prices
                            FROM \${table} source WHERE target.lab_id=$1 AND target.size_id=$3
                            AND source.lab_id=$1 AND source.size_id=$2\`, [labId,sizeId,newId]);
                    }
                    ${sizeCopy}`));
    server = replaceOnce(server, walkinGet, `if (req.method === 'GET' && url.pathname === '/api/lab/tariff-papers') {
            return sendJson(res, 200, { papers: await listLabTariffPapers(pool, labId) });
        }
        if (req.method === 'POST' && url.pathname === '/api/lab/tariff-papers') {
            const { name } = await bodyJson(req, 4096);
            const { status, error, paper } = await createLabTariffPaper(pool, labId, name);
            if (error) return sendJson(res, status, { error });
            await audit(a.userId, labId, 'tariff_paper.create', 'lab', labId, { paperId: paper.id, name: paper.name }).catch(() => {});
            return sendJson(res, status, { paper });
        }
        ${walkinGet}`);
    server = `import {
    createLabTariffPaper, listLabTariffPapers, labTariffExtraFields,
    parseLabTariffExtraPrices, saveLabTariffExtraPrices, recordLabTariffExtraChanges
} from './lab-tariff-extras.js';\n${server}`;
}
if (!server.includes('const paperManagement ='))
    write(serverFile, patchPhotoTariffServer(server, replaceOnce, patchRegion));

const bundle = 'assets/index-UIRefine-v655-r84.js';
const marker = 'function pb2167UseTariffPapers()';
const button = 'e.jsx("button",{type:"button",className:"pbActionButton secondary",onClick:pb2167Papers.addPaper,children:"+ افزودن نوع کاغذ"}),';

function addPaperControls(section, printAction) {
    const { 0: signature } = section.match(/^function .*?\)\{/);
    section = replaceOnce(section, signature, signature + 'const pb2167Papers=pb2167UseTariffPapers();');
    const printButton = `e.jsx("button",{className:"pbActionButton secondary",onClick:${printAction},children:"چاپ تعرفه"}),`;
    return replaceOnce(section, printButton, button + printButton);
}

function patchColleague(section) {
    section = addPaperControls(section, 'T');
    section = replaceOnce(section, 'const h=pb', 'const h=pb2167TariffColumns(pb');
    section = replaceOnce(section, ',pb1539),S=async()=>', ',pb1539),pb2167Papers.papers),S=async()=>');
    section = replaceOnce(section, 'sizeId:F.id,luster:', 'sizeId:F.id,extraTariffPrices:pb2167TariffChanges(F),luster:');
    section = replaceOnce(section, 'Bn(C.startsWith("pb1539_")', 'pb2167IsExtraTariff(C)?pb2167TariffInput(pb2167TariffValue(k,C)):Bn(C.startsWith("pb1539_")');
    section = replaceOnce(section, 'w=(B,L)=>{', 'w=(B,L)=>{if(pb2167IsExtraTariff(L))return pb2167PrintTariffValue(pb2167TariffValue(B,L));');
    return replaceOnce(section, 'String(Mn(F.target.value)||"")),placeholder:C.includes("stock")',
        'pb2167IsExtraTariff(C)?pb2167ReadTariffInput(F.target.value):String(Mn(F.target.value)||"")),placeholder:C.includes("stock")');
}

function patchWalkin(section) {
    section = addPaperControls(section, 'h');
    section = replaceOnce(section, 'pb1777Fields=pb1810BindingFields(', 'pb1777Fields=pb2167TariffColumns(pb1810BindingFields(');
    section = replaceOnce(section, ',pb1777Catalog),pb1777Value=', ',pb1777Catalog),pb2167Papers.papers),pb1777Value=');
    section = replaceOnce(section, 'pb1777Value=(row,key)=>', 'pb1777Value=(row,key)=>pb2167IsExtraTariff(key)?pb2167TariffValue(row,key):');
    section = replaceOnce(section, 'sizeId:I.id,luster:', 'sizeId:I.id,extraTariffPrices:pb2167TariffChanges(I),luster:');
    return replaceOnce(section, 'const value=pb1777Value(F,M);return ',
        'const value=pb1777Value(F,M);if(pb2167IsExtraTariff(M))return pb2167PrintTariffValue(value);return ');
}

function refreshCompressedFiles(file) {
    const bytes = fs.readFileSync(file);
    const encodings = [
        ['.br', data => zlib.brotliCompressSync(data, {
            params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 }
        }), zlib.brotliDecompressSync],
        ['.gz', zlib.gzipSync, zlib.gunzipSync]
    ];
    return encodings.filter(([suffix]) => fs.existsSync(file + suffix)).map(([suffix, encode, decode]) => {
        const path = file + suffix;
        fs.writeFileSync(path, encode(bytes));
        if (!decode(fs.readFileSync(path)).equals(bytes))
            throw new Error('R2167 stale compressed asset: ' + path);
        return path;
    });
}

const hash = data => createHash('sha256').update(data).digest('hex');
for (const root of ['dist/web', 'dist/web/lab-desktop-ui']) {
    const uiFile = root + '/' + bundle;
    const htmlFile = root + '/index.html';
    let ui = read(uiFile);
    if (!ui.includes(marker)) {
        ui = patchRegion(ui, 'function tw(', 'function Na(', patchColleague);
        ui = patchRegion(ui, 'function Qj(', 'function Zj(', patchWalkin);
        ui = patchRegion(ui, 'function PB1797WalkinTable(', '\n}', section => {
            section = replaceOnce(section, 'Bn(value(row,key))', 'pb2167IsExtraTariff(key)?pb2167TariffInput(value(row,key)):Bn(value(row,key))');
            return replaceOnce(section, "String(Mn(event.target.value)||'')",
                "pb2167IsExtraTariff(key)?pb2167ReadTariffInput(event.target.value):String(Mn(event.target.value)||'')");
        });
        ui += '\n' + read('scripts/r2167-lab-tariff-extras-ui.js.txt');
    }
    if (!ui.includes('const pb2168Retouch=')) {
        ui = patchPhotoTariffManagement(ui, replaceOnce, patchRegion);
        ui = patchPhotographerTariffs(ui, replaceOnce, patchRegion);
        ui = patchPhotoTicketLabels(ui);
    }
    if (!ui.includes('pb2173TariffActions')) ui = patchTariffHeader(ui, replaceOnce, patchRegion);
    ui = patchIndependentTariffUi(ui, replaceOnce, patchRegion, read('scripts/r2177-tariff-header-react.js.txt'));
    if (!ui.includes('function PB2169ProductImages(')) {
        ui = patchProductOrderThumbnails(ui, replaceOnce);
        write(uiFile, ui + '\n' + read('scripts/r2169-product-order-thumbnails.js.txt'));
        const html = read(htmlFile);
        const bundleUrl = /assets\/index-UIRefine-v655-r84\.js[^"'\s>]*/;
        if (!bundleUrl.test(html)) throw new Error('R2167 tariff bundle is missing from ' + htmlFile);
        write(htmlFile, html.replace(bundleUrl, url => url + (url.includes('?') ? '&' : '?') + 'tariffExtras=r2177'));
    }

    const tariffCssFile = root + '/' + tariffCssName;
    if (root.endsWith('/lab-desktop-ui')) fs.copyFileSync('dist/web/' + tariffCssName, tariffCssFile);
    const html = read(htmlFile);
    const nextHtml = ensureTariffCss(html, read(tariffCssFile), name => {
        const bootFile = root + '/assets/' + name;
        return fs.existsSync(bootFile) ? read(bootFile) : '';
    });
    const legacyHeaderFile = root + '/' + legacyHeaderName;
    const headerFiles = [];
    if (fs.existsSync(legacyHeaderFile)) {
        write(legacyHeaderFile, suppressLegacyTariff(patchLegacyTariffHeader(read(legacyHeaderFile))));
        execFileSync(process.execPath, ['--check', legacyHeaderFile], { stdio: 'inherit' });
        headerFiles.push(legacyHeaderFile, ...refreshCompressedFiles(legacyHeaderFile));
    } else if (nextHtml.includes(legacyHeaderName)) {
        throw new Error('R2174 legacy header referenced but missing: ' + root);
    }
    write(htmlFile, versionIndependentTariff(versionLegacyHeader(nextHtml)));
    const changed = [uiFile, htmlFile, tariffCssFile, ...headerFiles, ...refreshCompressedFiles(uiFile), ...refreshCompressedFiles(htmlFile), ...refreshCompressedFiles(tariffCssFile)];
    execFileSync(process.execPath, ['--check', uiFile], { stdio: 'inherit' });
    if (root.endsWith('/lab-desktop-ui')) {
        const manifestFile = root + '/manifest.json';
        const manifest = JSON.parse(read(manifestFile));
        for (const name of productImageFiles) {
            const file = root + '/' + name;
            fs.copyFileSync('dist/web/' + name, file);
            const sha256 = hash(fs.readFileSync(file));
            const entry = manifest.files.find(file => file.name === name);
            if (entry) entry.sha256 = sha256;
            else manifest.files.push({ name, url: '/lab-desktop-ui/' + name, sha256 });
        }
        manifest.files.sort((a,b) => a.name.localeCompare(b.name, 'en'));
        for (const path of changed) {
            const name = path.slice(root.length + 1);
            const file = manifest.files.find(file => file.name === name);
            if (file) file.sha256 = hash(fs.readFileSync(path));
            else if (name === tariffCssName || name === legacyHeaderName) manifest.files.push({ name, url: '/lab-desktop-ui/' + name, sha256: hash(fs.readFileSync(path)) });
            else if (!/\.(br|gz)$/.test(name)) throw new Error('R2167 Lab manifest entry is missing: ' + name);
        }
        manifest.files.sort((a,b) => a.name.localeCompare(b.name, 'en'));
        manifest.build = hash(JSON.stringify(manifest.files));
        manifest.generatedAt = new Date().toISOString();
        write(manifestFile, JSON.stringify(manifest));
    }
}
execFileSync(process.execPath, ['--check', serverFile], { stdio: 'inherit' });
