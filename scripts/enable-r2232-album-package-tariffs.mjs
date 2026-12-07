import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

function once(source, before, after) {
    if (source.split(before).length !== 2) throw Error('R2232 missing or ambiguous anchor: ' + before.slice(0, 100));
    return source.replace(before, after);
}

function region(source, start, end, transform) {
    const first = source.indexOf(start);
    const last = first < 0 ? -1 : source.indexOf(end, first + start.length);
    if (last < 0) throw Error('R2232 missing region: ' + start);
    return source.slice(0, first) + transform(source.slice(first, last)) + source.slice(last);
}

const server = 'dist/api/server.js';
let api = fs.readFileSync(server, 'utf8');
if (!api.includes('/* R2232 package tariffs */')) {
    api = "import { readPackageRates, projectPackageRates, cleanPackageGroups, packageDisplayName } from './album-package-tariffs.js';\n/* R2232 package tariffs */\n" + api;
    api = region(api, 'async function albumCatalogForLabOriginal(', '\nasync function albumCatalogForLab(', block => {
        block = once(block, "COALESCE(f.offline_metadata->>'size_label',s.label) size_label,COALESCE(t.preview_preset_key", 's.label size_label,COALESCE(t.preview_preset_key');
        block = once(block, "COALESCE(f.offline_metadata->>'size_label',s.label) size_label FROM lab_album_packages p",
            "s.label size_label,l.ui_preferences->'albumPackageTariffs'->'rates'->p.id::text audience_rates,pm.material_name FROM lab_album_packages p JOIN labs l ON l.id=p.lab_id");
        block = once(block, '    const packages = pkgq.rows.map', '    const storedPackages = pkgq.rows.map');
        block = once(block, '    const coverCatalog = projectCoverAudience', `    const packageTariffs = labPreferences.albumPackageTariffs;
    const ratesById = new Map(pkgq.rows.map(row => [String(row.id), row.audience_rates]));
    const materialsById = new Map(pkgq.rows.map(row => [String(row.id), row.material_name]));
    const project = rate => projectPackageRates(storedPackages, materialsById, ratesById, rate);
    const packages = project(audience === 'walkin' ? 'walkin' : 'colleague');
    const walkinPackages = audience === 'both' || includeInactive ? project('walkin') : undefined;
    if (ratesById.size) for (const model of packageModels) for (const color of model.colors) {
        const previous = color.prices;
        color.prices = Object.create(null);
        if (includeInactive) color.walkinPrices = Object.create(null);
        for (const [label, price] of Object.entries(previous)) {
            const size = sq.rows.find(row => row.label === label);
            const id = color.packageIds[String(size?.id)];
            const rates = ratesById.get(id);
            const index = audience === 'walkin' ? 1 : 0;
            if (!rates || rates[index] != null) color.prices[label] = rates?.[index] ?? price;
            if (includeInactive && (!rates || rates[1] != null)) color.walkinPrices[label] = rates?.[1] ?? price;
            if (rates && rates[index] == null && !includeInactive) delete color.packageIds[String(size?.id)];
        }
    }
    const coverCatalog = projectCoverAudience`);
        return once(block, 'packages, packageCatalog: { models: packageModels }',
            "packages, ...(walkinPackages ? { walkinPackages } : {}), packageCatalog: { models: packageModels, ...(includeInactive ? { groups: packageTariffs?.groups || [] } : {}) }");
    });
    api = once(api, ' const preferences=await pool.query(\'SELECT ui_preferences FROM labs WHERE id=$1\',[labId]);', ` if (!includeInactive) for (const list of [existing.covers, existing.walkinCovers]) {
     for (const cover of list || []) for (const color of cover.colors || [])
         color.imageData ||= existing.colorImages?.cover?.[packageDisplayName(cover.materialName, cover.modelName, true)]?.[String(color.colorValue).toUpperCase()] || cover.imageData || '';
 }
 const preferences=await pool.query('SELECT ui_preferences FROM labs WHERE id=$1',[labId]);`);
    api = region(api, "req.method === 'PUT' && url.pathname === '/api/lab/album-settings')", "await audit(a.userId, labId, 'album.settings_update'", block => {
        block = once(block, '            const packageModels = Array.isArray', `            const preservePackages = b.preservePackages === true;
            const packageModels = preservePackages ? [] : Array.isArray`);
        block = once(block, "albumPackageCatalogEnabled:b.packageCatalogEnabled??albumBase.packageCatalogEnabled??true",
            "albumPackageCatalogEnabled:preservePackages?(locked.rows[0]?.ui_preferences?.albumPackageCatalogEnabled??true):b.packageCatalogEnabled??albumBase.packageCatalogEnabled??true");
        block = once(block, "albumColorImages:b.colorImages??albumBase.colorImages??{},albumImageGalleries:b.imageGalleries??albumBase.imageGalleries??{}", `albumColorImages:preservePackages?{...(b.colorImages??albumBase.colorImages),package:locked.rows[0]?.ui_preferences?.albumColorImages?.package||{}}:b.colorImages??albumBase.colorImages??{},albumImageGalleries:preservePackages?{...(b.imageGalleries??albumBase.imageGalleries),package:locked.rows[0]?.ui_preferences?.albumImageGalleries?.package||{}}:b.imageGalleries??albumBase.imageGalleries??{}`);
        block = once(block, '                await c.query(`DELETE FROM lab_album_packages WHERE lab_id=$1`, [labId]);', '                if (!preservePackages) await c.query(`DELETE FROM lab_album_packages WHERE lab_id=$1`, [labId]);');
        block = once(block, '                await c.query(`DELETE FROM lab_album_package_models WHERE lab_id=$1`, [labId]);', '                if (!preservePackages) await c.query(`DELETE FROM lab_album_package_models WHERE lab_id=$1`, [labId]);');
        block = once(block, '            // Package catalogue editing', `            const packageTariffsEnabled = !preservePackages && Array.isArray(rawPackageCatalog?.groups);
            const packageRateRows = new Map();
            let packageGroups;
            if (packageTariffsEnabled) {
                try { packageGroups = cleanPackageGroups(rawPackageCatalog.groups, packageModels, packageSizeLabels); }
                catch (error) { return sendJson(res, 400, { error: error.message }); }
            }
            // Package catalogue editing`);
        block = once(block, "                    for (const [label, value] of Object.entries(rawPrices)) {",
            `                    if (packageTariffsEnabled) {
                        try { packageRateRows.set(color, readPackageRates(rawPrices, color.walkinPrices, packageSizeLabels)); }
                        catch (error) { return sendJson(res, 400, { error: error.message }); }
                    }
                    for (const [label, value] of Object.entries(rawPrices)) {`);
        block = once(block, '                const revision = Number(locked.rows[0]?.ui_preferences?.albumCoverGroupsRevision || 0);', `                const revision = Number(locked.rows[0]?.ui_preferences?.albumCoverGroupsRevision || 0);
                if (!preservePackages && locked.rows[0]?.ui_preferences?.albumPackageTariffs && !packageTariffsEnabled) {
                    await c.query('ROLLBACK');
                    return sendJson(res, 409, { error: 'album_package_catalog_changed', display: 'برای ذخیره تعرفه کیف و باکس، صفحه را بازخوانی کنید.' });
                }
                const packageRates = Object.create(null);`);
        block = once(block, '                        for (const [rawSizeLabel, rawPrice] of Object.entries(b.sharedAlbumPricing===true?Object.fromEntries([...sizeIdsByLabel.keys()].map(label=>[label,rawPrices[label]??0])):rawPrices)) {', `                        const legacyPrices = b.sharedAlbumPricing === true ? Object.fromEntries([...sizeIdsByLabel.keys()].map(label => [label, rawPrices[label] ?? 0])) : rawPrices;
                        const rates = packageRateRows.get(color) || Object.entries(legacyPrices).map(([label, price]) => [label, [price, price]]);
                        for (const [rawSizeLabel, [colleaguePrice, walkinPrice]] of rates) {
                            const rawPrice = colleaguePrice ?? walkinPrice;`);
        block = once(block, "                            await c.query(`INSERT INTO lab_album_packages(lab_id,size_id,kind,model_group_id,model_name,color_name,color_value,price,active,sort_order) VALUES($1,$2,'box',$3,$4,$5,$6,$7,$8,$9)`, [labId, sizeId, groupId, modelName, colorName, colorValue, albumMoney(rawPrice), modelActive && color.active !== false, sort * 10000 + colorSort * 100 + sizeSort++]);",
            `                            const savedRate = await c.query(\`INSERT INTO lab_album_packages(lab_id,size_id,kind,model_group_id,model_name,color_name,color_value,price,active,sort_order) VALUES($1,$2,'box',$3,$4,$5,$6,$7,$8,$9) RETURNING id\`, [labId, sizeId, groupId, modelName, colorName, colorValue, albumMoney(rawPrice), modelActive && color.active !== false, sort * 10000 + colorSort * 100 + sizeSort++]);
                            if (packageTariffsEnabled) packageRates[savedRate.rows[0].id] = [colleaguePrice, walkinPrice];`);
        return once(block, "                await c.query('COMMIT');", `                if (packageTariffsEnabled) await c.query(
                    "UPDATE labs SET ui_preferences=jsonb_set(COALESCE(ui_preferences,'{}'::jsonb),'{albumPackageTariffs}',$2::jsonb,true) WHERE id=$1",
                    [labId, JSON.stringify({ groups: packageGroups, rates: packageRates })]
                );
                await c.query('COMMIT');`);
    });
    fs.writeFileSync(server, api);
}
execFileSync(process.execPath, ['--check', server]);

const bundle = 'assets/index-UIRefine-v655-r84.js';
const intake = 'photobridge-r1137-lab-local-intake.js';
for (const root of ['dist/web', 'dist/web/lab-desktop-ui']) {
    const path = root + '/' + bundle;
    let ui = fs.readFileSync(path, 'utf8');
    if (!ui.includes('/* R2232 package editor */')) {
        ui = region(ui, 'function PB1380Extras(', '\nfunction PB1380AlbumEditor(', () => `function PB1380Extras({items,onChange,busy}){
    return e.jsxs('section',{className:'pb1383Services',children:[
        e.jsxs('div',{className:'pb1383ServicesHead',children:[
            e.jsx('h3',{children:'خدمات جانبی'}),
            e.jsx('button',{type:'button',className:'pb1383AddService',disabled:busy||items.length>=60,
                onClick:()=>onChange([...items,{id:PB1380Id(),name:'',price:'',pricingMode:'flat',active:true,required:false}]),
                children:'＋ افزودن خدمت'})
        ]}),
        !items.length&&e.jsx('p',{className:'pb1383ServicesEmpty',children:'هنوز خدمتی اضافه نشده است.'}),
        ...items.map((item,index)=>{
            const change = patch => onChange(items.map((row,i)=>i===index?{...row,...patch}:row));
            const automatic = item.required===true;
            const description = 'album-auto-service-'+item.id;
            return e.jsxs('div',{className:'pb1383ServiceRow pb2232ServiceRow','data-service-active':item.active!==false,children:[
                e.jsxs('div',{className:'pb2232ServiceFields',children:[
                    e.jsx('input',{'aria-label':'نام خدمت',placeholder:'نام خدمت',value:item.name,maxLength:90,disabled:busy,
                        onChange:event=>change({name:event.target.value})}),
                    e.jsxs('div',{className:'pb1383ServiceMoney',children:[
                        e.jsx('input',{'aria-label':'مبلغ خدمت به تومان',placeholder:'مبلغ',inputMode:'numeric',dir:'ltr',
                            value:PB1384Money(item.price),disabled:busy,onChange:event=>{
                                const price=PB2229PriceText(event.target.value);
                                if(/^\\d*$/.test(price))change({price});
                            }}),
                        e.jsx('span',{children:'تومان'})
                    ]}),
                    e.jsxs('select',{'aria-label':'روش محاسبه خدمت',value:item.pricingMode||'flat',disabled:busy||automatic,
                        children:[e.jsx('option',{value:'flat',children:'ثابت برای آلبوم'}),e.jsx('option',{value:'per_spread',children:'به‌ازای هر لت'})],
                        onChange:event=>change({pricingMode:event.target.value})}),
                    e.jsxs('label',{className:'pb2232ServiceCheck',children:[
                        e.jsx('input',{type:'checkbox',checked:item.active!==false,disabled:busy,
                            onChange:event=>change({active:event.target.checked})}),item.active!==false?'خدمت فعال':'خدمت غیرفعال'
                    ]}),
                    e.jsx('button',{type:'button',className:'pb1383BareRemove','aria-label':'حذف خدمت '+item.name,disabled:busy,
                        onClick:()=>onChange(items.filter((_,i)=>i!==index)),children:'×'})
                ]}),
                e.jsxs('div',{className:'pb2232AutomaticService','data-album-service-required':'',children:[
                    e.jsxs('label',{className:'pb2232ServiceCheck',children:[
                        e.jsx('input',{type:'checkbox',checked:automatic,disabled:busy,'aria-describedby':description,onChange:event=>{
                            const required=event.target.checked;
                            change({required,pricingMode:required?'flat':item.pricingMode});
                        }}),'افزودن خودکار به آلبوم'
                    ]}),
                    e.jsx('small',{id:description,children:'با فعال کردن این گزینه برای یک خدمت فعال، مبلغ آن به‌صورت خودکار به فاکتور همهٔ آلبوم‌ها اضافه می‌شود و عکاس امکان انتخاب یا حذف آن را ندارد.'})
                ]})
            ]},item.id);
        })
    ]});
}`);
        ui = once(ui, "return !b||b==='استاندارد'||a===b?a:", "return !b||b==='استاندارد'||a===b?(a||b):");
        ui = once(ui, "return kind==='cover'?PB2229CoverRows(settings,rows):rows;", "return kind==='cover'?PB2229CoverRows(settings,rows):PB2232PackageRows(settings,rows);");
        ui = once(ui, 'setPackages(draft.packages)', "setPackages(draft.packages.some(row=>row.categoryOnly)?draft.packages:PB2232PackageRows(r.settings,draft.packages))");
        ui = region(ui, "tab==='extras'?e.jsx(PB1380Extras", '\nfunction PB1381CatalogRow(', block => {
            const first = block.indexOf(":tab==='cover'?e.jsx(PB2229CoverEditor");
            const end = block.indexOf(']});', first);
            if (first < 0 || end < 0) throw Error('R2232 missing tariff editor');
            return block.slice(0, first) +
                ":e.jsx(PB2229CoverEditor,{key:tab,kind:tab,rows:tab==='cover'?covers:packages,sizes:settings.sizes||[],onChange:edit(tab==='cover'?setCovers:setPackages),busy})" +
                block.slice(end);
        });
        ui = once(ui, "setDirty]=x.useState({catalog:false,extras:false})",
            "setDirty]=x.useState({catalog:false,extras:false,package:false})");
        ui = once(ui, "setDirty(old=>({...old,[tab==='extras'?'extras':'catalog']:true}))",
            "setDirty(old=>({...old,[tab==='extras'?'extras':'catalog']:true,...(tab==='package'?{package:true}:tab==='cover'?{cover:true}:{})}))");
        ui = once(ui, "setNotice('تغییرات را ذخیره کنید.');setError('')",
            "setNotice('تغییرات هنوز ثبت نشده‌اند. برای ثبت، ذخیره تغییرات را بزنید.');setError('')");
        ui = once(ui, "const save=async()=>{if(!dirty.catalog&&!dirty.extras)return;",
            "const canSave = dirty.extras || dirty.catalog && (tab !== 'cover' || dirty.cover !== false);\n const save=async()=>{if(!canSave)return;");
        ui = once(ui, "disabled:busy||!dirty.catalog&&!dirty.extras,onClick:save", "disabled:busy||!canSave,onClick:save");
        ui = once(ui, "let done=0;try{await PB1385SaveAll({settings,covers,packages,extras,dirty,scope:draftKey,request:Me,onCatalog:s=>{setSettings(s);setCovers(PB1380Models(s,'cover'));setPackages(PB1380Models(s,'package'));setDirty(old=>({...old,catalog:false}));done++}",
            `let done=0;try{
        const pendingPackage = dirty.catalog && PB2234HasPackageDraft(settings,packages,dirty);
        const preservePackages = tab !== 'package' || !pendingPackage;
        const keepPackageDraft = preservePackages && pendingPackage;
        const savingDirty = {...dirty,catalog:dirty.catalog && (tab !== 'cover' || dirty.cover !== false)};
        await PB1385SaveAll({settings,covers,packages,extras,dirty:savingDirty,preservePackages,scope:draftKey,request:Me,onCatalog:s=>{
            setSettings(s);setCovers(PB1380Models(s,'cover'));
            if(!keepPackageDraft)setPackages(PB1380Models(s,'package'));
            setDirty(old=>({...old,catalog:keepPackageDraft,cover:false,package:keepPackageDraft}));done++;
        }`);
        ui = once(ui, "setNotice('همهٔ تغییرات ذخیره شد.')", "setNotice(keepPackageDraft?'تغییرات این بخش ذخیره شد. پیش‌نویس کیف و باکس را از تب خودش ذخیره کنید.':'همهٔ تغییرات ذخیره شد.')");
        ui = once(ui, "async function PB1385SaveAll({settings,covers,packages,extras,dirty,scope,request,onCatalog,onExtras})",
            "async function PB1385SaveAll({settings,covers,packages,extras,dirty,preservePackages,scope,request,onCatalog,onExtras})");
        ui = once(ui, "const payload=PB1380Payload(settings,covers,packages),r=await request",
            "const payload=PB2229CatalogPayload(settings,covers,packages,preservePackages),r=await request");
        ui = once(ui, "PB1385VerifyCatalog(covers,packages,r.settings);", "PB1385VerifyCatalog(covers,packages,r.settings,preservePackages);");
        ui = region(ui, 'function PB1385VerifyCatalog(', '\n', () =>
            `function PB1385VerifyCatalog(covers,packages,settings,preservePackages){
    PB2229VerifyCoverSave(covers,settings);
    if(preservePackages)return;
    const stamp = rows => JSON.stringify(PB2232PackagePayload(settings,rows), (key,value) => {
        if (key === 'imageData') return undefined;
        if (value && !Array.isArray(value) && typeof value === 'object')
            return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)));
        return value;
    });
    if(stamp(packages)!==stamp(PB1380Models(settings,'package')))
        throw Error('تعرفه‌های کیف و باکس کامل ذخیره نشدند؛ پیش‌نویس حفظ شد.');
}`);
        ui = once(ui, 'function PB1383ModelPhoto({model,busy,onChange})', 'function PB1383ModelPhoto({model,busy,onChange,label})');
        ui = once(ui, "title:'عکس‌های مدل '+model.title,images:", "title:'عکس‌های زیرمدل '+model.title,label,images:");
        ui = once(ui, 'function PB1384GalleryButton({title,images,busy,onChange})', 'function PB1384GalleryButton({title,images,busy,onChange,label})');
        ui = once(ui, "images.length>0&&e.jsx('small',{children:images.length})", "label&&e.jsx('span',{children:label}),images.length>0&&e.jsx('small',{children:images.length})");
        ui = once(ui, "className:'pb1384GalleryButton',disabled:busy", "className:label?'pb1384GalleryButton pb2232LabeledGallery':'pb1384GalleryButton',disabled:busy");
        fs.writeFileSync(path, ui + '\n/* R2232 package editor */\n');
    }
    const intakePath = root + '/' + intake;
    let localIntake = fs.readFileSync(intakePath, 'utf8');
    if (!localIntake.includes('/* R2232 package tariffs */')) {
        localIntake = region(localIntake, 'function pb1184AlbumConfigurator(', '\nasync function open(', block => {
            block = once(block, 'const packages=Array.isArray(album.packages)?album.packages:[];', `/* R2232 package tariffs */
 const packages=Array.isArray(album.packages)?album.packages:[];
 const walkinPackages=Array.isArray(album.walkinPackages)?album.walkinPackages:packages;
 const currentPackages=()=>coverAudience.value==='walkin'?walkinPackages:packages;`);
            return block.replaceAll('...packages.filter(', '...currentPackages().filter(').replaceAll('const pkg=packages.find(', 'const pkg=currentPackages().find(')
                .replace("'تعرفه جلد'", "'تعرفه جلد و کیف / باکس'");
        });
        fs.writeFileSync(intakePath, localIntake);
    }
    for (const name of [bundle, intake]) {
        const asset = root + '/' + name;
        execFileSync(process.execPath, ['--check', asset]);
        const bytes = fs.readFileSync(asset);
        if (fs.existsSync(asset + '.br')) fs.writeFileSync(asset + '.br', brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }));
        if (fs.existsSync(asset + '.gz')) fs.writeFileSync(asset + '.gz', gzipSync(bytes));
    }
}
const root = 'dist/web/lab-desktop-ui';
const manifestPath = root + '/manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const hash = value => createHash('sha256').update(value).digest('hex');
for (const name of [bundle, intake]) {
    const entry = manifest.files.find(file => file.name === name);
    if (!entry) throw Error('R2232 missing Windows asset: ' + name);
    entry.sha256 = hash(fs.readFileSync(root + '/' + name));
}
manifest.build = hash(JSON.stringify(manifest.files));
fs.writeFileSync(manifestPath, JSON.stringify(manifest));
