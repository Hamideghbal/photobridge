import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';

function once(source, before, after) {
    if (source.split(before).length !== 2) throw Error('R2230 missing or ambiguous anchor: ' + before.slice(0, 100));
    return source.replace(before, after);
}

function region(source, start, end, transform) {
    const first = source.indexOf(start);
    const last = first < 0 ? -1 : source.indexOf(end, first + start.length);
    if (last < 0) throw Error('R2230 missing region: ' + start);
    return source.slice(0, first) + transform(source.slice(first, last)) + source.slice(last);
}

const server = 'dist/api/server.js';
let api = fs.readFileSync(server, 'utf8');
if (!api.includes('/* R2230 album services */')) {
    api = '/* R2230 album services */\n' + api;
    api = region(api, 'async function albumCatalogForLabOriginal(', '\nasync function albumCatalogForLab(', block => {
        block = once(block, 'SELECT id,name,price,pricing_mode,active,sort_order FROM lab_album_extras', 'SELECT id,name,price,pricing_mode,active,required,sort_order FROM lab_album_extras');
        return once(block, "extras: (includeInactive||extrasEnabled?xq.rows:[]).map((r) => ({ id: r.id, name: r.name, price: Number(r.price || 0), pricingMode: r.pricing_mode === 'per_spread' ? 'per_spread' : 'flat', active: Boolean(r.active)",
            "extras: xq.rows.filter(r=>includeInactive||extrasEnabled||r.required).map((r) => ({ id: r.id, name: r.name, price: Number(r.price || 0), pricingMode: r.pricing_mode === 'per_spread' ? 'per_spread' : 'flat', required: r.required === true, active: Boolean(r.active)");
    });
    api = region(api, 'async function albumOrderSnapshot(', '\nasync function ', block => {
        const first = block.indexOf('    const requestedExtras =');
        const end = block.indexOf('    const packageId', first);
        if (first < 0 || end < 0) throw Error('R2230 album order services anchor missing');
        block = block.slice(0, first) + `    const requestedExtras = new Set((Array.isArray(input?.extraIds) ? input.extraIds : []).map(String));
    const extras = (catalog.extras || []).filter(service => service.active !== false &&
        (service.required === true || (catalog.extrasEnabled !== false && requestedExtras.has(String(service.id)))));
` + block.slice(end);
        return once(block, 'pricingMode: x.pricingMode, quantity:', 'pricingMode: x.pricingMode, required: x.required === true, quantity:');
    });
    api = once(api,
        "await c.query(`INSERT INTO lab_album_extras(lab_id,name,price,pricing_mode,active,sort_order) VALUES($1,$2,$3,$4,$5,$6)`, [labId, name, albumMoney(raw.price), raw.pricingMode === 'per_spread' ? 'per_spread' : 'flat', raw.active !== false, sort++]);",
        `const previous = albumBase.extras.find(item => (raw.id && String(item.id) === String(raw.id)) || item.name === name);
                    if (raw.required !== undefined && typeof raw.required !== 'boolean')
                        throw Object.assign(Error('album_extra_invalid'), { status: 400 });
                    const required = raw.required ?? previous?.required ?? false;
                    await c.query(\`INSERT INTO lab_album_extras(lab_id,name,price,pricing_mode,active,sort_order,required) VALUES($1,$2,$3,$4,$5,$6,$7)\`,
                        [labId, name, albumMoney(raw.price), !required && raw.pricingMode === 'per_spread' ? 'per_spread' : 'flat', raw.active !== false, sort++, required]);`);
    fs.writeFileSync(server, api);
}
execFileSync(process.execPath, ['--check', server]);

const bundle = 'assets/index-UIRefine-v655-r84.js';
const intake = 'photobridge-r1137-lab-local-intake.js';
const css = 'photobridge-r2229-cover-categories.css';
const pack = (root, files) => {
    for (const name of files) {
        const path = root + '/' + name;
        const bytes = fs.readFileSync(path);
        if (fs.existsSync(path + '.br')) fs.writeFileSync(path + '.br', brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }));
        if (fs.existsSync(path + '.gz')) fs.writeFileSync(path + '.gz', gzipSync(bytes));
    }
};
for (const root of ['dist/web', 'dist/web/lab-desktop-ui']) {
    const bundlePath = root + '/' + bundle;
    let ui = fs.readFileSync(bundlePath, 'utf8');
    if (!ui.includes('/* R2230 required album services */')) {
        ui = region(ui, 'function PB1380Extras(', '\nfunction PB1380AlbumEditor(', block => {
            block = once(block, "price:'',pricingMode:'flat',active:true", "price:'',pricingMode:'flat',active:true,required:false");
            block = once(block, "value:item.pricingMode||'flat',disabled:busy", "value:item.pricingMode||'flat',disabled:busy||item.required===true");
            return once(block, "e.jsx('input',{type:'checkbox','aria-label':'نمایش خدمت'", `e.jsxs('select',{'aria-label':'نوع انتخاب خدمت','data-album-service-required':'',value:item.required===true?'required':'optional',disabled:busy,
                onChange:v=>{const required=v.target.value==='required';onChange(items.map((it,i)=>i===index?{...it,required,pricingMode:required?'flat':it.pricingMode}:it))},
                children:[e.jsx('option',{value:'optional',children:'انتخابی عکاس'}),e.jsx('option',{value:'required',children:'اجباری برای آلبوم'})]}),e.jsx('input',{type:'checkbox','aria-label':'نمایش خدمت'`);
        });
        ui = once(ui, "pricingMode:r.pricingMode||'flat',active:r.active!==false", "pricingMode:r.pricingMode||'flat',required:r.required===true,active:r.active!==false");
        ui = region(ui, 'function PB1380AlbumEditor(', '\nfunction PB1381CatalogRow(', block =>
            once(block, "children:active?'✓ فعال':'غیرفعال'", "children:tab==='extras'?(active?'خدمات انتخابی فعال':'خدمات انتخابی غیرفعال'):active?'✓ فعال':'غیرفعال'"));

        ui = region(ui, 'function Kv(', 'function ', block => {
            // The component starts with declarations and has no nested named function before the album controls.
            block = once(block, '(l.extras||[]).filter($e=>Le.has(String($e.id)))', '(l.extras||[]).filter($e=>$e.required===true||Le.has(String($e.id)))');
            block = once(block, 'className:Le.has(String($e.id))?"selected":"",children:[e.jsx("input",{type:"checkbox",checked:Le.has(String($e.id)),',
                'className:$e.required===true||Le.has(String($e.id))?"selected":"",children:[e.jsx("input",{type:"checkbox",checked:$e.required===true||Le.has(String($e.id)),disabled:$e.required===true,');
            return once(block, '$e.pricingMode==="per_spread"?"برای هر صفحه":"برای کل آلبوم"',
                '$e.required===true?"اجباری برای کل آلبوم":$e.pricingMode==="per_spread"?"برای هر صفحه":"برای کل آلبوم"');
        });
        fs.writeFileSync(bundlePath, ui + '\n/* R2230 required album services */\n');
    }
    const intakePath = root + '/' + intake;
    let localIntake = fs.readFileSync(intakePath, 'utf8');
    if (!localIntake.includes('/* R2230 required services */')) {
        localIntake = region(localIntake, 'function pb1184AlbumConfigurator(', '\nasync function open(', block => {
            block = once(block, 'const extras=album.extrasEnabled===false?[]:Array.isArray(album.extras)?album.extras:[];',
                'const extras=(Array.isArray(album.extras)?album.extras:[]).filter(item=>item.required===true||album.extrasEnabled!==false);');
            return once(block, "box.value=String(item.id);choice.append(box,node('span',String(item.name)));",
                "box.value=String(item.id);box.checked=item.required===true;box.disabled=item.required===true;box.dataset.requiredAlbumService=String(item.required===true);choice.append(box,node('span',String(item.name)+(item.required===true?' · اجباری':'')));");
        });
        // The intake busy state restores enabled inputs after each submission attempt.
        localIntake = once(localIntake, "control.disabled=value||locked&&control!==submit&&control!==close",
            "control.disabled=control.dataset.requiredAlbumService==='true'||value||locked&&control!==submit&&control!==close");
        fs.writeFileSync(intakePath, localIntake + '\n/* R2230 required services */\n');
    }
    for (const path of [bundlePath, intakePath]) execFileSync(process.execPath, ['--check', path]);
    const entry = root + '/index.html';
    const page = fs.readFileSync(entry, 'utf8');
    fs.writeFileSync(entry, page.replace(/([?&]coverCategories=)r2229/g, '$1r2230')
        .replace('/' + css + '"', '/' + css + '?v=r2230"'));
    pack(root, [bundle, intake, css, 'index.html']);
}
const root = 'dist/web/lab-desktop-ui';
const manifestPath = root + '/manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const hash = value => createHash('sha256').update(value).digest('hex');
for (const name of [bundle, intake, css, 'index.html']) {
    const entry = manifest.files.find(file => file.name === name);
    if (!entry) throw Error('R2230 missing Windows asset: ' + name);
    entry.sha256 = hash(fs.readFileSync(root + '/' + name));
}
manifest.build = hash(JSON.stringify(manifest.files));
manifest.generatedAt = new Date().toISOString();
fs.writeFileSync(manifestPath, JSON.stringify(manifest));
