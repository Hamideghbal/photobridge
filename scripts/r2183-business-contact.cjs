'use strict';

function once(source, anchor, replacement) {
    if (source.split(anchor).length !== 2) throw new Error('R2183 anchor changed: ' + anchor.slice(0, 100));
    return source.replace(anchor, () => replacement);
}

function region(source, start, end, patch) {
    const from = source.indexOf(start), to = source.indexOf(end, from + start.length);
    if (from < 0 || to < 0) throw new Error('R2183 region missing: ' + start);
    return source.slice(0, from) + patch(source.slice(from, to)) + source.slice(to);
}

function patchServer(source) {
    if (source.includes('import {normalizePublicLandlines}')) return source;
    const readList = `let publicLandlines=null;
            if(b.publicLandlines!==undefined){
                try{publicLandlines=normalizePublicLandlines(b.publicLandlines)}
                catch(error){return sendJson(res,400,{error:error.message})}
            }
            `;
    source = "import {normalizePublicLandlines} from './business-site-contact.js';\n" + source;
    source = once(source, 'const token = decryptSnappboxSecret(String(r.snappbox_api_token_encrypted',
        'const publicLandlines = r.public_landlines || [];\n    const token = decryptSnappboxSecret(String(r.snappbox_api_token_encrypted');
    source = once(source, 'return { labId, enabled: Boolean(r.snappbox_enabled)',
        'return { labId, publicLandlines, enabled: Boolean(r.snappbox_enabled)');
    source = once(source, 'pickupPhone: s.pickupPhone, defaultDeliveryCategory:',
        'pickupPhone: s.pickupPhone, publicLandlines: s.publicLandlines, defaultDeliveryCategory:');
    source = region(source, "if (req.method === 'PUT' && url.pathname === '/api/lab/snappbox/settings')",
        "if (req.method === 'POST' && url.pathname === '/api/lab/snappbox/test')", section => {
            section = once(section, 'const existing = await labDeliverySettings(labId);',
                readList + 'const existing = await labDeliverySettings(labId);');
            section = once(section, 'default_delivery_category,updated_at)\n        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now())',
                "default_delivery_category,public_landlines,updated_at)\n        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11::text[],'{}'::text[]),now())");
            section = once(section, 'default_delivery_category=EXCLUDED.default_delivery_category,updated_at=now()',
                'default_delivery_category=EXCLUDED.default_delivery_category,public_landlines=COALESCE($11::text[],lab_delivery_settings.public_landlines),updated_at=now()');
            return once(section, 'tokenEncrypted, category]);', 'tokenEncrypted, category, publicLandlines]);');
        });
    return region(source, "if (req.method === 'PATCH' && url.pathname === '/api/rental/shop')",
        "if (req.method === 'POST' && url.pathname === '/api/rental/item-image/presign')", section => {
            section = once(section, 'const locationAddress = b.locationAddress', readList + 'const locationAddress = b.locationAddress');
            section = once(section, 'customer_rental_stock_mode=$30,updated_at=now()',
                'customer_rental_stock_mode=$30,public_landlines=COALESCE($31::text[],public_landlines),updated_at=now()');
            return once(section, 'saleBirthdaySms,customerStockMode]);', 'saleBirthdaySms,customerStockMode,publicLandlines]);');
        });
}

function patchLabUi(source, fields) {
    if (source.includes('className:"pb2183LabLandlines"')) return source;
    const request = source.indexOf('Me("/api/lab/snappbox/settings")');
    const from = source.lastIndexOf('function ', request), to = source.indexOf('async function ', request);
    if (request < 0 || from < 0 || to < 0) throw new Error('R2183 lab address form missing');
    let panel = source.slice(from, to);
    panel = once(panel, 'pickupPhone:f.pickupPhone||""', 'pickupPhone:f.pickupPhone||"",publicLandlines:f.publicLandlines||[]');
    panel = once(panel, 'if(!Ra(s.pickupLat,s.pickupLng))',
        'if((s.pickupLat!=null||s.pickupLng!=null)&&(s.pickupLat==null||s.pickupLng==null||!Ra(s.pickupLat,s.pickupLng)))');
    panel = once(panel, 'g={lat:s.pickupLat,lng:s.pickupLng};',
        'g={lat:s.pickupLat??undefined,lng:s.pickupLng??undefined};');
    panel = once(panel, 'a(f),alert("موقعیت مبدأ لابراتوار ذخیره شد. از این به بعد در سفارش‌ها مستقیم برای انتقال به اسنپ آماده است.")',
        'a(f),r(current=>({...current,publicLandlines:f.settings?.publicLandlines||current.publicLandlines})),alert("اطلاعات تماس و نشانی ذخیره شد.")');
    panel = once(panel, ':"ذخیره موقعیت لابراتوار انجام نشد.")',
        ':p?.error==="invalid_public_landlines"?"تلفن ثابت را با کد شهر وارد کنید.":"ذخیره اطلاعات تماس و نشانی انجام نشد.")');
    panel = once(panel, 'placeholder:"آدرس کوتاه لابراتوار"})]})]}),',
        'placeholder:"آدرس کوتاه لابراتوار"})]}),'+fields.trim()+']}),');
    return source.slice(0, from) + panel + source.slice(to);
}

function patchPortal(source, fields, script) {
    if (source.includes('id="shopPublicLandlines"')) return source;
    source = once(source, 'placeholder="آدرس متنی فروشگاه"/></label>', 'placeholder="آدرس متنی فروشگاه"/></label>' + fields.trim());
    source = once(source, 'function fillShop(){const s=data.shop||{},f=$(\'#shopForm\');',
        script + '\nfunction fillShop(){const s=data.shop||{},f=$(\'#shopForm\');fillShopPublicLandlines(s.public_landlines);');
    source = region(source, "$('#shopForm').addEventListener('submit'", "\n(async()=>{setBookingPhotographerMode", section => {
        section = once(section, 'const body=Object.fromEntries(new FormData(f));',
            'const body=Object.fromEntries(new FormData(f));body.publicLandlines=[...f.querySelectorAll("[data-public-landline]")].map(input=>input.value);');
        return once(section, "x.error==='invalid_map_location'?",
            "x.error==='invalid_public_landlines'?'تلفن ثابت را با کد شهر وارد کنید.':x.error==='invalid_map_location'?");
    });
    return once(source, 'ok=validMapPoint(lat,lng);mapState.point=ok?',
        'ok=shop?.location_lat!=null&&shop?.location_lng!=null&&validMapPoint(lat,lng);mapState.point=ok?');
}

module.exports = {patchServer, patchLabUi, patchPortal};
