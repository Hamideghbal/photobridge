'use strict';

function once(source, anchor, replacement) {
    if (source.split(anchor).length !== 2) throw new Error('R2184 anchor changed: ' + anchor.slice(0, 100));
    return source.replace(anchor, () => replacement);
}

function region(source, start, end, patch) {
    const from = source.indexOf(start), to = source.indexOf(end, from + start.length);
    if (from < 0 || to < 0) throw new Error('R2184 region missing: ' + start);
    return source.slice(0, from) + patch(source.slice(from, to)) + source.slice(to);
}

function patchPublicPrintUi(source, helpers) {
    if (source.includes('function PB2184WalkinDetails(')) return source;
    const start = source.indexOf('function sw({slug:t})');
    if (start < 0) throw new Error('R2184 public print component missing');
    const end = source.indexOf('function ', start + 12);
    let panel = source.slice(start, end);
    panel = once(panel, '[pb1781Picker,pb1781SetPicker]=x.useState(null);',
        '[pb1781Picker,pb1781SetPicker]=x.useState(null),[pb2184Contact,pb2184SetContact]=x.useState(true),[pb2184SizeFile,pb2184SetSizeFile]=x.useState(null);const pb2184Brand={name:a?.branding?.name||a?.lab?.name,logo:a?.branding?.logo};');
    panel = once(panel, 'e.jsx(ca,{className:"walkinBrandIcon"}),e.jsx("h1",{children:"ارسال مشتری آزاد"})',
        'e.jsx(PB2184WalkinHeader,{brand:pb2184Brand,title:"ارسال مشتری آزاد"})');
    panel = once(panel, 'e.jsx("div",{className:"successMark",children:"✓"}),e.jsx("h1",{children:"فایل‌ها ارسال شد"})',
        'e.jsx(PB2184WalkinHeader,{brand:pb2184Brand,title:"فایل‌ها ارسال شد"})');
    panel = once(panel, 'const pb1781Rate=(model,file)=>{',
        'if(pb2184Contact)return e.jsx(PB2184WalkinDetails,{brand:pb2184Brand,customer:m,onChange:g,onNext:customer=>{g(customer);pb2184SetContact(false)}});const pb2184PaperOptions=file=>file.sizeId==="__custom__"?Kr(a):js(Nc(file,a));const pb2184CustomFile=l.find(file=>file.id===pb2184SizeFile);const pb1781Rate=(model,file)=>{');
    panel = once(panel, 'C=(me,ae)=>c(v=>v.map($=>$.id===me?Ul({...$,sizeConfirmed:!0,cropHandling:"none"},a,ae):$))',
        'C=(me,ae)=>{if(ae==="__custom__"){pb2184SetSizeFile(me);return}c(v=>v.map($=>$.id===me?Ul({...$,customSize:null,sizeConfirmed:!0,cropHandling:"none"},a,ae):$))}');
    panel = once(panel, '(ae.withoutPrint&&(ae.chassis||ae.frame)?0:Number(v[ae.printType]||0))', 'Number(v[ae.printType]||0)');
    panel = once(panel, 'me.sizeId&&(me.withoutPrint&&(me.chassis||me.frame)||me.printType&&js(a.prices.find(ae=>ae.id===me.sizeId)).includes(me.printType))',
        'me.sizeId&&(me.sizeId!=="__custom__"||me.customSize&&me.sizeConfirmed)&&pb2184PaperOptions(me).includes(me.printType)');
    panel = once(panel, 'printSizeId:Z.sizeId,printType:Z.printType',
        'printSizeId:Z.sizeId==="__custom__"?null:Z.sizeId,customSize:Z.sizeId==="__custom__"?Z.customSize:undefined,printType:Z.printType');
    panel = once(panel, 'withoutPrint:!!(Z.withoutPrint&&(Z.chassis||Z.frame)),', '');
    panel = region(panel, 'e.jsxs("header",{className:"walkinPublicHead"', 'e.jsx("button",{className:"walkinPickButton primary"', () =>
        'e.jsx(PB2184WalkinHeader,{brand:pb2184Brand,title:"انتخاب عکس‌ها"}),e.jsxs("div",{className:"pb2184WalkinActions",children:[e.jsx("button",{type:"button",className:"secondary pb2184WalkinEdit",disabled:p,onClick:()=>pb2184SetContact(true),children:"ویرایش نام و موبایل"}),');
    panel = once(panel, 'children:"＋ انتخاب عکس"}),e.jsx("input",{ref:T', 'children:"＋ انتخاب عکس"})]}),e.jsx("input",{ref:T');
    panel = once(panel, 'v=js(ae),$=me.state', 'v=pb2184PaperOptions(me),$=me.state');
    panel = once(panel, '...a.prices.map(re=>({value:re.id,label:re.label}))],onChange:re=>C(me.id,re)',
        '...a.prices.map(re=>({value:re.id,label:re.label})),{value:"__custom__",label:me.customSize?"سایز دلخواه · "+me.customSize.label:"سایز دلخواه"}],disabled:p,onChange:re=>C(me.id,re)');
    panel = once(panel, ',e.jsxs("label",{className:"pb1781WithoutPrint",children:[e.jsx("input",{type:"checkbox",checked:!!(me.withoutPrint&&(me.chassis||me.frame)),disabled:!(me.chassis||me.frame),onChange:ev=>w(me.id,{withoutPrint:ev.target.checked})}),"فقط قاب / شاسی، بدون چاپ عکس"]})', '');
    panel = once(panel, 'a.showPrices&&e.jsxs("b",{children:["مبلغ تقریبی: ",V(M)]})',
        'a.showPrices&&e.jsxs("b",{children:[l.some(file=>file.sizeId==="__custom__")?"مبلغ سایزهای تعرفه‌دار: ":"مبلغ تقریبی: ",V(M)]}),l.some(file=>file.sizeId==="__custom__")&&e.jsx("small",{children:"قیمت سایز دلخواه را لابراتوار اعلام می‌کند."})');
    panel = once(panel, 'y&&e.jsx(rb,{item:y,d:a,',
        'pb2184CustomFile&&e.jsx(sb,{initial:pb2184CustomFile.customSize,onClose:()=>pb2184SetSizeFile(null),onSave:customSize=>c(files=>files.map(file=>file.id===pb2184CustomFile.id?Ul({...file,customSize,sizeConfirmed:true,cropHandling:"none"},a,"__custom__"):file))}),y&&e.jsx(rb,{item:y,d:a,');
    source = source.slice(0, start) + panel + source.slice(end);
    source = once(source, 'g=Number(ii(o).replace(",",".")),p=Number(ii(c).replace(",",".")),f=Number.isFinite(g)&&Number.isFinite(p)&&g>0&&p>0&&g<=500&&p<=500',
        'g=Number(ii(o).replace(/[,٫]/,".")),p=Number(ii(c).replace(/[,٫]/,".")),f=Number.isFinite(g)&&Number.isFinite(p)&&g>=.05&&p>=.05&&g<=500&&p<=500');
    return source + '\n' + helpers;
}

function patchPublicPrintServer(source) {
    if (source.includes('const pb2184WalkinBranding=')) return source;
    source = once(source, "import {renderLabPage} from './lab-site-content.js';",
        "import {renderLabPage,mergeLabSite} from './lab-site-content.js';\nimport {MOSBAT_DOMAIN_SQL} from './lab-site-mosbat-one.js';");
    source = region(source, 'async function createAdhocOrderPrintSize(', 'async function ensureFinanceAccounts(', helper => {
        helper = once(helper, 'db, labId, raw)', 'db, labId, raw, orderId)');
        helper = once(helper, 'width <= 0 || height <= 0', 'width < .05 || height < .05');
        helper = once(helper, 'const id = `adhoc-${crypto.randomUUID()}`;',
            'const dimensions = [Math.round(w * 10), Math.round(h * 10)].sort((a,b)=>a-b);\n    const id = orderId ? `adhoc-${orderId}-${dimensions.join("-")}` : `adhoc-${crypto.randomUUID()}`;');
        return once(helper, '$5,NULL,now())`, [id, label, w, h, labId]',
            '$5,NULL,now()) ON CONFLICT(id) DO NOTHING`, [id, label, orderId?dimensions[0]/10:w, orderId?dimensions[1]/10:h, labId]');
    });
    source = region(source, 'const publicWalkinInfo =', 'const publicWalkinCreate =', section => {
        section = once(section, "const addonQ=await pool.query('SELECT ui_preferences FROM labs WHERE id=$1',[lab.id]);",
            `const addonQ=await pool.query(\`SELECT ui_preferences,\${MOSBAT_DOMAIN_SQL},content.config->>'displayName' AS site_name,
            content.config->>'themeRevision' AS site_theme,content.config->'images'->>'logo' AS site_logo
            FROM labs LEFT JOIN lab_public_site_content content ON content.lab_id=labs.id WHERE labs.id=$1\`,[lab.id]);
        const site=addonQ.rows[0]||{};
        const pb2184WalkinBranding=mergeLabSite({...lab,mosbat_one_domain:site.mosbat_one_domain},{displayName:site.site_name,themeRevision:site.site_theme,images:{logo:site.site_logo}});`);
        return once(section, 'return sendJson(res, 200, { addonCatalog:', 'return sendJson(res, 200, { branding:{name:pb2184WalkinBranding.displayName,logo:pb2184WalkinBranding.images.logo}, addonCatalog:');
    });
    return region(source, 'const publicWalkinPresign =', 'const publicWalkinLocal =', section => {
        section = once(section, 'if (!sizeId || !printType)', 'const pb2184Custom=b.customSize!=null;\n        if ((!sizeId && !pb2184Custom) || !printType)');
        section = once(section, 'let pb1779AddonSelection;',
            `if(pb2184Custom&&(sizeId||b.chassis||b.frame||withoutPrint||typeof b.customSize.widthCm!=='number'||typeof b.customSize.heightCm!=='number'))
            return sendJson(res,400,{error:'invalid_custom_print_size'});
        let pb1779AddonSelection={};
        if(!pb2184Custom){`);
        section = once(section, 'const bytes = b.bytes ? Number(b.bytes) : null;', '}\n        const bytes = b.bytes ? Number(b.bytes) : null;');
        section = once(section, 'await pool.query(`INSERT INTO order_files', 'const saveFile=(db,selectedSize)=>db.query(`INSERT INTO order_files');
        section = once(section, 'b.dpi ? Number(b.dpi) : null, sizeId, printType,', 'b.dpi ? Number(b.dpi) : null, selectedSize, printType,');
        return once(section, 'return sendJson(res, 201, { fileId: id, uploadUrl,',
            `if(pb2184Custom){
            const client=await pool.connect();
            try{
                await client.query('BEGIN');
                const custom=await createAdhocOrderPrintSize(client,order.lab_id,{widthCm:b.customSize.widthCm,heightCm:b.customSize.heightCm},order.id);
                await saveFile(client,custom.id);
                await client.query('COMMIT');
            }catch(error){
                await client.query('ROLLBACK').catch(()=>{});
                if(error.status)return sendJson(res,error.status,{error:error.message});
                throw error;
            }finally{client.release()}
        }else await saveFile(pool,sizeId);
        return sendJson(res, 201, { fileId: id, uploadUrl,`);
    });
}

module.exports = {patchPublicPrintUi, patchPublicPrintServer};
