export function patchPhotoTariffServer(source, once, region) {
    source = once(source, "from './lab-tariff-extras.js';", `from './lab-tariff-extras.js';
import { updateLabTariffPaper, fixedRetouchPrice, saveFixedRetouchPrice, photographerPaperRates, snapshotPhotoTariff } from './lab-tariff-extras.js';`);
    source = once(source, "return sendJson(res, 200, { papers: await listLabTariffPapers(pool, labId) });", `const [papers, lab] = await Promise.all([listLabTariffPapers(pool, labId), pool.query('SELECT ui_preferences FROM labs WHERE id=$1', [labId])]);
            return sendJson(res, 200, { papers, retouchPrice: fixedRetouchPrice(lab.rows[0]?.ui_preferences) });`);
    const anchor = "        if (req.method === 'POST' && url.pathname === '/api/lab/tariff-papers')";
    source = once(source, anchor, `        const paperManagement = url.pathname.match(/^\\/api\\/lab\\/tariff-papers\\/([0-9a-f-]{36})$/i);
        if (paperManagement && ['PATCH','DELETE'].includes(req.method)) {
            if (!pb1854Uuid(paperManagement[1])) return sendJson(res, 404, { error: 'not_found' });
            const body = req.method === 'PATCH' ? await bodyJson(req, 4096) : {};
            const { status, error, paper } = await updateLabTariffPaper(pool, labId, paperManagement[1], req.method, body?.name);
            if (error) return sendJson(res, status, { error });
            await audit(a.userId, labId, req.method === 'PATCH' ? 'tariff_paper.rename' : 'tariff_paper.archive', 'lab', labId, { paperId: paper.id, name: paper.name }).catch(() => {});
            return sendJson(res, status, { paper });
        }
        if (req.method === 'PUT' && url.pathname === '/api/lab/print-retouch-price') {
            const body = await bodyJson(req, 4096);
            const price = body?.price;
            if (!await saveFixedRetouchPrice(pool, labId, price)) return sendJson(res, 400, { error: 'invalid_tariff_value' });
            await audit(a.userId, labId, 'print_retouch_price.update', 'lab', labId, { price }).catch(() => {});
            return sendJson(res, 200, { price });
        }
${anchor}`);
    source = once(source, 'return sendJson(res,200,{catalog:{types:catalog.types,rates:catalog.rates,stocks:catalog.stocks}});', `const papers=await listLabTariffPapers(pool,labId);
 const paperRates=await photographerPaperRates(pool,labId,papers);
 return sendJson(res,200,{catalog:{types:catalog.types,rates:catalog.rates,stocks:catalog.stocks,papers,paperRates,retouchPrice:fixedRetouchPrice(q.rows[0]?.ui_preferences)}});`);
    source = region(source, 'function pb1854Identity(', 'async function pb1854ExistingFile', block =>
        once(block, '    const canonical =', "    if (body.retouch === true) fields.push('retouch');\n    const canonical ="));
    source = region(source, "if (req.method === 'POST' && url.pathname === '/api/customer/uploads/presign')", 'const localUpload =', block => {
        block = once(block, "const printType=withoutPrint?'none':['luster','silk','metallic'].includes(String(b.printType))?String(b.printType):null;", `const requestedPaper=String(b.printType || '');
            const customPaper=!albumMode&&requestedPaper.startsWith('paper:')&&pb1854Uuid(requestedPaper.slice(6));
            const printType=withoutPrint?'none':customPaper||['luster','silk','metallic'].includes(requestedPaper)?requestedPaper:null;`);
        return once(block, "try{pb1779AddonSelection=albumMode?{}:await pb1779Snapshot(labId,b,sizeId,'colleague');}", `try{
                pb1779AddonSelection=albumMode?{}:await pb1779Snapshot(labId,b,sizeId,'colleague');
                if (!albumMode) Object.assign(pb1779AddonSelection,await snapshotPhotoTariff(pool,labId,sizeId,printType,b.retouch===true));
            }`);
    });
    source = once(source, "          ELSE NULL\n        END base_price,", "          ELSE (f.addon_selection->'paper'->>'unitPrice')::bigint\n        END base_price,");
    source = once(source, "const basePaper=f.print_type==='none'?0:f[String(f.print_type||'')];", "const basePaper=f.print_type==='none'?0:addon.paper?.unitPrice ?? f[String(f.print_type||'')];");
    source = once(source, 'printTypeLabel: invoicePrintTypeLabel(f.print_type),', 'printTypeLabel: addon.paper?.name || invoicePrintTypeLabel(f.print_type),');
    source = once(source, '    const grouped = new Map();\n    for (const f of fq.rows)', '    const grouped = new Map();\n    const retouchItems = new Map();\n    for (const f of fq.rows)');
    source = once(source, '        grouped.set(key, current);\n    }\n    const items = pb1797InvoiceComponentRows([...grouped.values()]);', `        grouped.set(key, current);
        if (addon.retouch) {
            const price = addon.retouch.unitPrice;
            const retouchKey = [current.sizeId,price].join('|');
            const item = retouchItems.get(retouchKey) || {
                sizeId:current.sizeId,sizeLabel:current.sizeLabel,kind:'retouch',componentKind:'retouch',
                printType:'retouch',printTypeLabel:'روتوش',description:current.sizeLabel+' · روتوش',
                unitPrice:price,quantity:0,lineTotal:0
            };
            item.quantity++;
            item.lineTotal += price;
            retouchItems.set(retouchKey,item);
        }
    }
    const items = [...pb1797InvoiceComponentRows([...grouped.values()]),...retouchItems.values()];`);
    source = once(source, "item?.sizeLabel||'سایز',invoicePrintTypeLabel(item?.printType)", "item?.sizeLabel||'سایز',item?.printTypeLabel||invoicePrintTypeLabel(item?.printType)");
    source = once(source, "addon.frame?.colorId||'',unit,paper,chassis,frame", "addon.frame?.colorId||'',addon.paper?.name||'',unit,paper,chassis,frame");
    source = region(source, 'const quote=await c.query("SELECT f.print_type,f.chassis,f.frame', "await c.query('COMMIT');removed=row;", block => {
        block = once(block, 'f.print_type,f.chassis,f.frame,', 'f.print_type,f.chassis,f.frame,f.addon_selection,');
        block = once(block, "const paper=item[String(item.print_type||'')];", "const paper=item.print_type==='none'?0:item.addon_selection?.paper?.unitPrice ?? item[String(item.print_type||'')];");
        return once(block, '*Number(item.print_copies||1);', '*Number(item.print_copies||1)+Number(item.addon_selection?.retouch?.unitPrice??0);');
    });
    return source;
}
