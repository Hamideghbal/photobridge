'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {patchNativeFinance,patchManual,pb2148ManualRow,pb2145ConfirmedCorrection,pb2145MergeConfirmed,pb2145InjectCorrectionState,pb2145CacheUrl,pb2145PatchPhotographerPrompt}=require('./r2145-native-finance.cjs');
test('confirmed correction uses server identity, signed amount and source customer; stale read cannot remove it',()=>{
 const target={id:'i',number:'25',customer_id:'customer',customer_name:'Studio',lab_name:'Lab'};
 const correction={id:'c',target_id:'i',target_type:'invoice',document_number:'COR-1',amount:250,created_at:'2026-12-01T10:00:00Z',correction_kind:'invoice_decrease',note:'reason'};
 assert.equal(pb2145ConfirmedCorrection({queued:true},target),null);
 assert.equal(pb2145ConfirmedCorrection({correction:{...correction,target_id:'wrong'}},target),null);
 const row=pb2145ConfirmedCorrection({correction},target);
 assert.equal(row.total,-250);assert.equal(row.customer_id,'customer');assert.equal(row.source_invoice_number,'25');
 assert.equal(pb2145ConfirmedCorrection({correction:{...correction,correction_kind:'invoice_increase'}},target).total,250);
 const pending=new Map([['c',row]]);
 assert.deepEqual(pb2145MergeConfirmed([{id:'i'}],pending).map(x=>x.id),['c','i']);
 assert.equal(pending.size,1);
 const canonical={...row,external_accounting_recorded:true};
 assert.deepEqual(pb2145MergeConfirmed([canonical,{id:'i'}],pending),[canonical,{id:'i'}]);assert.equal(pending.size,0);
});
test('R2146 state anchor survives the actual R2051 then R2060 hook declarations',()=>{
 const source2051=fs.readFileSync('scripts/r2051-finance-first-load.js.txt','utf8');
 const source2060=fs.readFileSync('scripts/r2060-finance-toolbar.cjs','utf8');
 const initial='[r,o]=x.useState([])';
 // Read the real replacements rather than retyping a stale fixture.
 function replacement(source){const line=source.split('\n').find(line=>line.includes("once('[r,o]=x.useState([])',"));assert(line);let result;new Function('once',line.trim())((from,to)=>{assert.equal(from,initial);result=to});return result;}
 const after2051=replacement(source2051);
 const after2060=after2051.replace(initial,replacement(source2060));
 const input='function Finance(){const'+after2060+';return r;}';
 assert(!input.includes('const[r,o]'));
 const out=pb2145InjectCorrectionState(input);
 assert(out.includes('pb2060StatementRequest=x.useRef(null),pb2145PendingCorrections=x.useRef(new Map()),[r,o]=x.useState([]),[pb2051InvoicesReady'));
 new Function(out);
 assert.throws(()=>pb2145InjectCorrectionState('function Finance(){}'),/confirmed correction state anchor count 0/);
});
test('R2146 keeps archive, finance and album cache chains adjacent',()=>{
 const tail='&labPrintFinance=r2047&labStatement=r2048&labFinanceCache=r2049&albumSizes=r1960&labStage=r1956';
 const url='index-UIRefine-v655-r84.js?v=r1159&coverColors=180&archiveSelection=r2091&archiveReprint=r2085'+tail;
 const out=pb2145CacheUrl(url);
 assert(out.includes('&nativeFinanceForms=r2145&coverColors=180&archiveSelection=r2091&archiveReprint=r2085'));
 assert(out.endsWith(tail));assert.equal(pb2145CacheUrl(out),out);
});
test('R2147 composes the actual R1489 prompt rewrite and R2056 picker',()=>{
 const original=fs.readFileSync('scripts/r1437-finance-helpers.js','utf8');
 const r1489=fs.readFileSync('scripts/enable-r1489-unified-phone-picker.mjs','utf8');
 const r2050=fs.readFileSync('scripts/r2050-native-finance-speed.js.txt','utf8');
 const a=r1489.indexOf(' const dialog='),b=r1489.indexOf(';ui=ui.slice(0,begin)+part+ui.slice(end)',a);
 assert(a>=0&&b>a);
 let prompt=new Function('part',r1489.slice(a,b)+';return part;')(original);
 assert(prompt.includes("dialogClassName:pb1487PhonePicker()?'pb1489CustomerPrompt':'',children:"));
 const pickerLine=r2050.split('\n').find(line=>line.includes('const promptOld='));
 const applyLine=r2050.split('\n').find(line=>line.includes('const prompt=once('));
 const pickerOld=new Function(pickerLine+';return promptOld;')();
 let next;
 new Function('once','s','promptStart','promptEnd','promptOld',applyLine)((v,old,to)=>{assert.equal(old,pickerOld);assert(v.includes(old));next=v.replace(old,()=>to);return next},prompt,0,prompt.length,pickerOld);
 prompt=next+'\n/* PB1438 photographer controls */';
 const patched=pb2145PatchPhotographerPrompt(prompt);
 assert(patched.includes("return e.jsxs(PB2145FinanceDialog,{title:'انتخاب عکاسی',onClose,dialogClassName:"));
 assert(patched.includes('pb2050CustomerPicker,{statement:true,prompt:true,value:id'));
 assert.equal(pb2145PatchPhotographerPrompt(patched),patched);
 new Function(patched);
});
test('final native financial shell, portal and manual confirmation are installed and integrity checked',()=>{
 const root='dist/web/lab-desktop-ui/',asset='assets/index-UIRefine-v655-r84.js',manual='photobridge-r1176-lab-finance.js';
 const ui=fs.readFileSync(root+asset,'utf8'),m=fs.readFileSync(root+manual,'utf8'),html=fs.readFileSync(root+'index.html','utf8');
 assert.equal(patchNativeFinance(ui),ui);assert.equal(patchManual(m),m);
 assert.match(ui,/B&&e\.jsxs\(PB2145FinanceDialog/);assert.match(ui,/ae&&e\.jsxs\(PB2145FinanceDialog/);
 assert(ui.includes("A.current?.closest('dialog.pb2145FinanceDialog')||document.body"));
 assert(ui.includes('pb2145PendingCorrections.current.set'));assert(ui.includes("return e.jsxs(PB2145FinanceDialog,{title:'انتخاب عکاسی',onClose,dialogClassName:"));
 assert(m.includes('confirmation!==fingerprint'));assert(m.includes('if(saving)return;'));
 const region=m.slice(m.indexOf('function manual('),m.indexOf('const escape='));
 assert(!/\b(?:alert|confirm)\(/.test(region));
 assert(html.includes('nativeFinanceForms=r2145'));assert.match(html,/labPrintFinance=r2047&labStatement=r2048&labFinanceCache=r2049&albumSizes=r1960&labStage=r1956/);assert(html.includes('photobridge-r1176-lab-finance.js?v=r2145'));
 const manifest=JSON.parse(fs.readFileSync(root+'manifest.json','utf8'));
 for(const name of [asset,manual,'index.html']){
  const row=manifest.files.find(x=>x.name===name);
  assert(row);assert.equal(row.sha256,crypto.createHash('sha256').update(fs.readFileSync(root+name)).digest('hex'));
 }
});

test('R2148 manual invoice is reconciled from the committed server response, never from a queued placeholder',()=>{
 const invoice={id:'i',number:25,customer_id:'studio',customer_name:'Studio',issued_at:'2026-12-01T10:00:00Z',order_id:'order',total:300};
 assert.equal(pb2148ManualRow({queued:true,invoice}),null);
 assert.equal(pb2148ManualRow({operationId:'pending',invoice}),null);
 assert.equal(pb2148ManualRow({invoice:{...invoice,id:null}}),null);
 const row=pb2148ManualRow({invoice,payment:{amount:50}});
 assert.equal(row.document_type,'invoice');assert.equal(row.paid_total,50);assert.equal(row.balance,250);
 const pending=new Map([[row.id,row]]);
 assert.equal(pb2145MergeConfirmed([],pending)[0].id,'i');
 const canonical={...row,balance:230,paid_total:70};
 assert.deepEqual(pb2145MergeConfirmed([canonical],pending),[canonical]);
});
test('R2148 installed Windows finance uses confirmed callbacks, real selects and bounded lists',()=>{
 const root='dist/web/lab-desktop-ui/';
 const ui=fs.readFileSync(root+'assets/index-UIRefine-v655-r84.js','utf8');
 const manual=fs.readFileSync(root+'photobridge-r1176-lab-finance.js','utf8');
 const html=fs.readFileSync(root+'index.html','utf8');
 assert(ui.includes('onConfirmed:result=>pb2148RevealInvoice(pb2148ManualRow(result))'));
 assert(ui.includes('if(pb2145Row){pb2148RevealInvoice(pb2145Row);}'));
 assert(ui.includes('pb2148AllReceipts.slice((pb2148CurrentPage-1)*20,pb2148CurrentPage*20)'));
 assert(ui.includes('history[Ot?"replaceState":"pushState"](null,"",path)'));
 assert(ui.includes('return e.jsx(PB2148FinanceSelect,'));
 assert(manual.indexOf('onConfirmed?.(out)')>=0);
 assert(manual.indexOf('onConfirmed?.(out)')<manual.indexOf('dialog.close();void Promise.resolve().then(refresh)'));
 assert(html.includes('financeRepair=r2148')&&html.includes('pb2148FinanceStyle'));
 assert(html.includes('photobridge-r1176-lab-finance.js?v=r2145&repair=r2148'));
 const code=fs.readFileSync('scripts/r2145-native-finance.cjs','utf8');
 const a=code.indexOf('function PB2148FinanceSelect('),b=code.indexOf('function pb2145MergeConfirmed(',a);
 const e={jsx:(type,props,key)=>({type,props,key})};const make=new Function('e',code.slice(a,b)+';return PB2148FinanceSelect')(e);
 let selected;const tree=make({value:'studio',options:[{value:'',label:'همه'},{value:'studio',label:'استودیو'}],onChange:v=>selected=v});
 assert.equal(tree.type,'select');assert.equal(tree.props.children[1].type,'option');assert.equal(tree.props.value,'studio');
 tree.props.onChange({target:{value:''}});assert.equal(selected,'');
});
