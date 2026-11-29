import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const intakeName = 'photobridge-r1137-lab-local-intake.js';
const revision = 'walkinInvoice=r2131';

function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) throw Error('R2131 expected one occurrence of '+before.slice(0, 100));
  return source.replace(before, () => after);
}

export function patchServer(source) {
  const start = source.indexOf('const submitDelegatedOrder =');
  const end = source.indexOf("url.pathname === '/api/lab/push/subscribe'", start);
  if (start < 0 || end < start) throw Error('R2131 delegated submit handler missing');
  let handler = source.slice(start, end);
  if (handler.includes('/* R2131 local photo invoice */')) return source;

  handler = replaceOnce(handler, 'let submitted, fileCount, customerName;', 'let submitted, fileCount, customerName, localPhotoInvoice;');
  handler = replaceOnce(handler, 'SELECT number,total FROM invoices', 'SELECT id,number,total FROM invoices');
  handler = replaceOnce(handler, `                    await c.query('COMMIT');
                    return sendJson(res, 200, { order, invoice: invoice.rows[0] || null, replay: true,invoiceSms:await intakeInvoiceSmsState(c,labId,orderId) });`, `                    const existingInvoice = invoice.rows[0] || null;
                    let retry = {};
                    if (!existingInvoice && order.status === 'downloaded' && order.downloaded_at && order.mode === 'print') {
                        const files = await c.query('SELECT object_key,original_state FROM order_files WHERE order_id=$1 AND lab_id=$2', [orderId,labId]);
                        if (files.rowCount && files.rows.every(file => file.original_state === 'active' && String(file.object_key || '').startsWith('client-local-recovery/'))) {
                            if (!await requireLocalIntakePrimary(c)) {
                                await c.query('ROLLBACK'); return;
                            }
                            retry = await invoiceAfterVerifiedDownload(c,labId,order,createOrGetInvoice);
                        }
                    }
                    await c.query('COMMIT');
                    return sendJson(res, 200, { order: retry.order || order, invoice: retry.invoice || existingInvoice,
                        invoiceError: retry.invoiceError || null, replay: true, invoiceSms:await intakeInvoiceSmsState(c,labId,orderId) });`);
  handler = replaceOnce(handler, `                // PB1178: this is a PRE-INVOICE. The normal 'ready' transition
                // is responsible for the only final invoice after printing.
                submitted._invoice = await pb1799ProductInvoice(c,labId,submitted);`, `                /* R2131 local photo invoice */
                if (localIntake && !albumMode) {
                    localPhotoInvoice = await invoiceAfterVerifiedDownload(c,labId,submitted,createOrGetInvoice);
                    submitted = localPhotoInvoice.order || submitted;
                    submitted._invoice = localPhotoInvoice.invoice || null;
                } else {
                    submitted._invoice = await pb1799ProductInvoice(c,labId,submitted);
                }`);
  handler = replaceOnce(handler, 'invoicePricingRequired: submitted._invoicePricingRequired, missingPricing: submitted._missingPricing', 'invoiceError: localPhotoInvoice?.invoiceError || null, invoicePricingRequired: submitted._invoicePricingRequired, missingPricing: submitted._missingPricing');
  return source.slice(0,start)+handler+source.slice(end);
}

export function patchIntake(source) {
  if (source.includes('/* R2131 local photo progress */')) return source;
  source = replaceOnce(source, 'let committed=false;const clientOrderId=crypto.randomUUID();', `/* R2131 local photo progress */
 let committed=false, verifiedTargets=null;
 const clientOrderId=crypto.randomUUID();
 const progress=node('section');
 progress.hidden=true;
 progress.setAttribute('aria-label','وضعیت ثبت سفارش عکس حضوری');
 progress.setAttribute('role','status');
 const photoTitle=node('h3','ثبت سفارش عکس حضوری');
 const filesStep=node('p','○ ذخیره و پوشه‌بندی عکس‌ها روی هارد');
 const orderStep=node('p','○ ثبت سفارش');
 const invoiceStep=node('p','○ صدور فاکتور');
 progress.append(photoTitle,filesStep,orderStep,invoiceStep);
 if(!albumMode)form.insertBefore(progress,submit);
 function showInvoice(result){
  invoiceStep.textContent=result.invoice?.number
   ? '✓ فاکتور شمارهٔ '+result.invoice.number+' صادر شد.'
   : result.invoiceError==='invoice_pricing_required'||result.invoicePricingRequired
    ? '○ فاکتور در انتظار تکمیل تعرفهٔ این سفارش است.'
    : result.invoiceError
     ? '! صدور فاکتور کامل نشد.'
     : '○ فاکتوری برای این سفارش صادر نشده است.';
 }`);
  source = replaceOnce(source, 'await window.pb1466IntakeMove.prepare(targets);', `if(!albumMode){
    progress.hidden=false;
    filesStep.textContent='… در حال ذخیره و پوشه‌بندی عکس‌ها روی هارد';
   }
   await window.pb1466IntakeMove.prepare(targets);`);
  const startSaving = "busy(true);error.textContent='در حال ذخیره روی هارد و ثبت سفارش…';\n  try{";
  // Initialize a single submission-scope targets array before native hooks.
  const targetDeclaration = 'const targets=[],names=new Set();';
  // The separate offline outbox replay has its own targets array; leave it alone.
  const submitStart=source.indexOf(startSaving);
  if(submitStart<0)throw Error('R2131 submit storage boundary missing');
  source=source.slice(0,submitStart)+replaceOnce(source.slice(submitStart),targetDeclaration,'');
  source = replaceOnce(source,startSaving,startSaving+"\n   const targets=[],names=new Set();\n   if(albumMode||!verifiedTargets){");
  source = replaceOnce(source, "completedIds:entries.map(x=>x.fileId),remaining:0,lastError:null,localComplete:true});",
    "completedIds:entries.map(x=>x.fileId),remaining:0,lastError:null,localComplete:true});\n   verifiedTargets=targets;\n   }else{\n    for(const target of verifiedTargets)targets.push(target);\n   }");
  // Keep the real installed-native finish(targets) and report hooks unchanged.
  // Only native intake has a local outbox. A previously saved order must retry its original submission.
  if(source.includes('await labOutboxSave(bootstrap,clientOrderId,')){
    source = replaceOnce(source, '  if(!device||device.queued||device.operationId){\n   try{', `  if(!device||device.queued||device.operationId){
   if(!albumMode&&verifiedTargets){busy(false);error.textContent='برای پیگیری همین سفارش دوباره به سرور وصل شوید.';return;}
   try{`);
  }
  source = replaceOnce(source, "'ثبت سفارش و ذخیره پیش‌فاکتور', 'pb1137Submit'",
    "albumMode?'ثبت سفارش و ذخیره پیش‌فاکتور':'ثبت سفارش و صدور فاکتور', 'pb1137Submit'");
  source = replaceOnce(source, "'صرفاً برآورد؛ فاکتور قطعی در آماده تحویل صادر می‌شود.'",
    "albumMode?'صرفاً برآورد؛ فاکتور قطعی در آماده تحویل صادر می‌شود.':'فاکتور پس از ذخیرهٔ عکس‌ها و تأیید تعرفه صادر می‌شود.'");
  const billStart = source.indexOf('  billNotice.textContent=missing?');
  const billEnd = source.indexOf('\n',billStart);
  if(billStart<0||billEnd<0)throw Error('R2131 photo estimate notice missing');
  const billNotice = source.slice(billStart,billEnd);
  source = replaceOnce(source,billNotice,billNotice+`\n  if(!albumMode)billNotice.textContent=missing?'برای بعضی ردیف‌ها هنوز تعرفه مشخص نشده است.':'این مبلغ برآورد سفارش است.';`);
  const submittingStatus = `
   if(!albumMode){
    filesStep.textContent='✓ عکس‌ها روی هارد ذخیره و پوشه‌بندی شدند.';
    orderStep.textContent='… در حال ثبت سفارش و بررسی تعرفه';
    invoiceStep.textContent='… در انتظار تأیید صدور فاکتور از سرور';
   }
   `;
  const resultAnchor = "const result=await api('/api/lab/delegated-orders/'+order.orderId+'/submit',{sendInvoiceSms:customers.sendInvoiceSms===true});committed=true;";
  source = replaceOnce(source, resultAnchor, submittingStatus+resultAnchor+`
   if(!albumMode){
    orderStep.textContent='✓ سفارش شمارهٔ '+order.orderNumber+' ثبت شد.';
    showInvoice(result);
   }`);
  const resultStart = source.indexOf("   form.replaceChildren(node('h3','سفارش شمارهٔ '");
  const resultEnd = source.indexOf('\n', resultStart);
  if (resultStart < 0 || resultEnd < resultStart) throw Error('R2131 intake confirmation missing');
  const confirmation = source.slice(resultStart,resultEnd);
  source = replaceOnce(source, confirmation, `   if(albumMode){
${confirmation}
   }else{
    form.replaceChildren(progress);
    if(result.invoiceError==='invoice_issuance_failed'){
     const retry=node('button','تلاش دوباره برای صدور فاکتور');
     retry.type='button';
     retry.onclick=async()=>{
      retry.disabled=true;
      invoiceStep.textContent='… در حال بررسی صدور فاکتور';
      try{
       const updated=await api('/api/lab/delegated-orders/'+order.orderId+'/submit',{});
       showInvoice(updated);
       if(updated.invoiceError!=='invoice_issuance_failed')retry.remove();
      }catch{
       invoiceStep.textContent='! وضعیت صدور فاکتور از سرور تأیید نشد.';
      }finally{retry.disabled=false;}
     };
     form.append(retry);
    }
   }`);
  source = replaceOnce(source, 'catch(e){if(!committed)locked=false;busy(false);const missing=', `catch(e){if(!committed&&(albumMode||!verifiedTargets))locked=false;busy(false);
   if(!albumMode&&progress.hidden===false){
    if(verifiedTargets){
     orderStep.textContent='! ثبت سفارش از سرور تأیید نشد.';
     invoiceStep.textContent='○ وضعیت صدور فاکتور هنوز مشخص نیست.';
     submit.textContent='پیگیری ثبت همین سفارش';
    }else{
     filesStep.textContent='! ذخیره و پوشه‌بندی عکس‌ها کامل نشد.';
    }
   }
   if(!albumMode&&(e.code==='workspace_in_background'||e.message==='workspace_in_background')){
    error.textContent='پنجرهٔ سفارش حضوری را باز نگه دارید و دوباره وضعیت همین سفارش را بررسی کنید.';
    return;
   }
   const missing=`);
  return source;
}

// Compatibility contract for the existing Windows offline-intake adapter.
export function assertNativeIntakeCompatibility(source) {
  if (!source.includes('await labOutboxSave(bootstrap,clientOrderId,'))
    throw Error('R2131 native offline order queue missing');
  const start=source.indexOf("busy(true);error.textContent='در حال ذخیره روی هارد و ثبت سفارش…';");
  if(start<0)throw Error('R2131 submit storage boundary missing');
  source=source.slice(start);
  for (const anchor of [
    'await window.pb1466IntakeMove.prepare(targets);',
    'await window.pb1466IntakeMove.verify(targets);',
    'const moveResult=await window.pb1466IntakeMove.finish(targets);',
    'window.pb1466IntakeMove.report(form,targets,moveResult);'
  ]) {
    if (source.split(anchor).length !== 2) throw Error('offline_intake_ui_incompatible: '+anchor);
  }
  const declaration = 'const targets=[],names=new Set();';
  const storageBranch = 'if(albumMode||!verifiedTargets){';
  const finish = 'const moveResult=await window.pb1466IntakeMove.finish(targets);';
  if (source.split(declaration).length !== 2 ||
      (source.match(/\b(?:const|let|var)\s+targets\s*=/g)||[]).length !== 1 ||
      !source.includes(declaration+'\n   '+storageBranch) ||
      source.indexOf(declaration) > source.indexOf('await window.pb1466IntakeMove.prepare(targets);') ||
      !source.includes('verifiedTargets=targets;\n   }else{\n    for(const target of verifiedTargets)targets.push(target);\n   }') ||
      source.indexOf('verifiedTargets=targets;') > source.indexOf(finish))
    throw Error('R2131 native targets must have a single initialized scope before storage and finalization');
}

function write(file, source) {
  fs.writeFileSync(file,source);
  for (const [ext,compress] of [['.gz',zlib.gzipSync],['.br',zlib.brotliCompressSync]]) {
    if (fs.existsSync(file+ext)) fs.writeFileSync(file+ext,compress(source));
  }
}

export function run() {
  const server = 'dist/api/server.js';
  write(server,patchServer(fs.readFileSync(server,'utf8')));
  for (const root of ['dist/web','dist/web/lab-desktop-ui']) {
    const intake = root+'/'+intakeName;
    const index = root+'/index.html';
    const source = patchIntake(fs.readFileSync(intake,'utf8'));
    new Function(source);
    if (root.endsWith('lab-desktop-ui')) assertNativeIntakeCompatibility(source);
    write(intake,source);
    const html = fs.readFileSync(index,'utf8').replace(/photobridge-r1137-lab-local-intake\.js\?[^"'\s]+/g,
      url => url.includes(revision) ? url : url+'&'+revision);
    if (!html.includes(revision)) throw Error('R2131 intake asset missing from '+index);
    write(index,html);
    if (root.endsWith('lab-desktop-ui')) {
      const manifest = root+'/manifest.json';
      const data = JSON.parse(fs.readFileSync(manifest,'utf8'));
      const hash = value => crypto.createHash('sha256').update(value).digest('hex');
      for (const name of [intakeName,'index.html']) {
        const entry = data.files.find(file => file.name===name);
        if (!entry) throw Error('R2131 missing Windows manifest entry '+name);
        entry.sha256 = hash(fs.readFileSync(root+'/'+name));
      }
      data.build = hash(JSON.stringify(data.files));
      data.generatedAt = new Date().toISOString();
      write(manifest,JSON.stringify(data));
    }
  }
}
if (process.argv[1]?.endsWith('enable-r2131-walkin-invoice.mjs')) run();
