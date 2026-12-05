const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const helper=fs.readFileSync('scripts/r2082-equipment-reader.js.txt','utf8'),ctx={window:{}};vm.runInNewContext(helper,ctx);const {returnMatch,queue}=ctx.window.pb2082QrReader;
test('physical reader matches only assigned owned equipment; duplicate, unknown and ambiguous serial rejected',()=>{
 const slots=[{code:'CAM-1',serial:'S1',checked:false},{code:'CAM-2',serial:'S1',checked:false},{code:'EXT',serial:'S2',isExternal:true}];
 assert.equal(returnMatch(slots,'PB|CAM-1|S1').slot,slots[0]);
 assert.equal(returnMatch(slots,'S1').error,'ambiguous');assert.equal(returnMatch(slots,'PB|unknown|S1').error,'not_order');
 assert.equal(returnMatch(slots,'S2').error,'not_order');assert.equal(returnMatch(slots,'OTHER').error,'not_order');
 slots[0].checked=true;assert.equal(returnMatch(slots,'CAM-1').error,'duplicate');assert.equal(returnMatch(slots,'CAM-2').slot,slots[1]);
});
test('rapid physical scans serialize, pending state drains, closed dialog ignores scans',async()=>{
 const events=[],pending=[],q=queue(async code=>{events.push('start:'+code);await Promise.resolve();events.push('end:'+code);return true},n=>pending.push(n),()=>{});
 await Promise.all([q.push('A'),q.push('B'),q.push('C')]);assert.deepEqual(events,['start:A','end:A','start:B','end:B','start:C','end:C']);assert.equal(q.pending,0);assert.equal(pending.at(-1),0);
 q.close();assert.equal(await q.push('D'),false);
});
test('USB scanner focus is restored after the app window returns without stealing inline typing',async()=>{
 const nodes=new Map(),windowEvents={},documentEvents={},doc={body:{},activeElement:null,hidden:false,createElement:()=>panel,addEventListener:(name,fn)=>documentEvents[name]=fn,removeEventListener:name=>delete documentEvents[name]};
 const node=key=>{if(!nodes.has(key))nodes.set(key,{value:'',dataset:{},addEventListener(){},focus(){doc.activeElement=this},matches:()=>false});return nodes.get(key)};
 const panel={className:'',setAttribute(){},querySelector:node,remove(){}};
 const win={addEventListener:(name,fn)=>windowEvents[name]=fn,removeEventListener:name=>delete windowEvents[name]};
 const env={window:win,document:doc,navigator:{},localStorage:{getItem(){return null},setItem(){}},matchMedia:()=>({matches:false}),setTimeout,clearTimeout};vm.runInNewContext(helper,env);
 const reader=win.pb2082QrReader.mount({before:{before(){}},kind:'pickup',camera:true,onCode:async()=>true});
 const input=node('[data-scan]'),inline=node('inline-code');inline.matches=()=>true;assert.equal(doc.activeElement,input);
 doc.activeElement={matches:()=>false};windowEvents.focus();await new Promise(resolve=>setTimeout(resolve,150));assert.equal(doc.activeElement,input);
 doc.activeElement=inline;documentEvents.visibilitychange();await new Promise(resolve=>setTimeout(resolve,150));assert.equal(doc.activeElement,inline);
 reader.close();assert.equal(windowEvents.focus,undefined);assert.equal(documentEvents.visibilitychange,undefined);
});
test('Windows manual mode keeps the scanner test visible and restores USB scanner focus after returning to the app',async()=>{
 const nodes=new Map(),listeners=new Map(),windowEvents={},documentEvents={},doc={body:{},activeElement:null,hidden:false,createElement:()=>panel,addEventListener:(name,fn)=>documentEvents[name]=fn,removeEventListener:name=>delete documentEvents[name]};
 const node=key=>{if(!nodes.has(key))nodes.set(key,{value:'',hidden:false,textContent:'',dataset:{},addEventListener(name,fn){listeners.set(key+':'+name,fn)},focus(){doc.activeElement=this},matches:()=>false});return nodes.get(key)};
 const panel={className:'',setAttribute(){},querySelector:node,remove(){}};
 const win={addEventListener:(name,fn)=>windowEvents[name]=fn,removeEventListener:name=>delete windowEvents[name]};
 const env={window:win,document:doc,navigator:{},localStorage:{getItem(){return 'manual'},setItem(){}},matchMedia:()=>({matches:false}),setTimeout,clearTimeout};vm.runInNewContext(helper,env);
 const calls=[],reader=win.pb2082QrReader.mount({before:{before(){}},kind:'pickup',camera:true,onCode:async raw=>{calls.push(raw);return true}});
 const input=node('[data-scan]'),testButton=node('[data-test]');assert.equal(reader.mode(),'manual');assert.equal(testButton.hidden,false);
 testButton.onclick();assert.equal(doc.activeElement,input);assert.equal(testButton.textContent,'لغو آزمایش');
 input.value='TEST';listeners.get('[data-scan]:keydown')({key:'Enter',preventDefault(){},stopPropagation(){}});assert.deepEqual(calls,[]);assert.equal(testButton.textContent,'آزمایش دستگاه');
 doc.activeElement={matches:()=>false};windowEvents.focus();await new Promise(resolve=>setTimeout(resolve,150));assert.equal(doc.activeElement,input);
 const inline=node('inline-code');inline.matches=()=>true;doc.activeElement=inline;windowEvents.focus();await new Promise(resolve=>setTimeout(resolve,150));assert.equal(doc.activeElement,inline);
 reader.close();
});
test('scanned equipment uses calm green and desktop Store navigation has no lower shadow',()=>{
 const css=fs.readFileSync('scripts/r2082-equipment-reader.css.txt','utf8');
 assert.match(css,/\.pbR86OrderAsset\.scanned\{border:2px solid #27845f!important;background:#e8f4ec!important/);
 assert.match(css,/body\.rentalAppReady \.rentalDesktopPrimaryNav\{box-shadow:none!important\}/);
 assert.match(css,/@media\(min-width:701px\) and \(max-width:850px\)\{body\.rentalAppReady \.pbR86OrderAssets\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
});
test('both Store portals have isolated reader mode, cleanup, explicit return and matching snapshot hashes',()=>{
 const root='dist/web/desktop-ui/',name='photobridge-r100f73-staff-desktop-return.js',portal='equipment-rental-portal.html';
 for(const f of ['dist/api/'+portal,root+portal]){const s=fs.readFileSync(f,'utf8');assert.match(s,/pb2082QrReader\.mount/);assert.match(s,/staff-desktop-return\.js\?v=r2082/);assert.match(s,/reader\?\.close\(\);stopCamera\(\)/);assert.match(s,/token!==cameraEpoch/);const i=s.indexOf('<script id="pb2082ReaderRuntime">'),j=s.indexOf('</script>',i);new vm.Script(s.slice(s.indexOf('>',i)+1,j));}
 for(const f of ['dist/web/'+name,root+name]){const s=fs.readFileSync(f,'utf8');assert.match(s,/returnMatch\(slots,raw\)/);assert.match(s,/match\.slot\.checked=true/);assert.match(s,/missingConfirmed/);assert.match(s,/window\.confirm\(prompt\)/);}
 const m=JSON.parse(fs.readFileSync(root+'manifest.json','utf8'));for(const n of [name,portal])assert.equal(m.files.find(x=>x.name===n).sha256,crypto.createHash('sha256').update(fs.readFileSync(root+n)).digest('hex'));
});
test('physical input uses only the dedicated field and does not submit the order during test mode',()=>{
 assert.match(helper,/input\.addEventListener\('keydown'/);
 assert.match(helper,/\['Enter','Tab'\]\.includes\(e\.key\)/);
 assert.match(helper,/if\(testing\)\{testing=false/);
 assert.match(helper,/هیچ تجهیزی ثبت نشد/);
 assert.match(helper,/if\(work\.pending\)return;testing=!testing/);
 assert.match(helper,/navigator\.serial\.requestPort\(\)/);
 const s=fs.readFileSync('dist/api/equipment-rental-portal.html','utf8');
 assert.match(s,/await add\(raw,null,true\)/);assert.match(s,/if\(!hardware\)window\.storeNotice/);
});

test('R2138 desktop keyboard reader starts focused and accepts scans plus typed codes without switching mode',async()=>{
 const doc={body:{},activeElement:null},nodes=new Map(),events={};
 const node=key=>{if(!nodes.has(key))nodes.set(key,{value:'',dataset:{},addEventListener:(event,fn)=>{events[key+':'+event]=fn},focus(){doc.activeElement=this}});return nodes.get(key)};
 const panel={setAttribute(){},querySelector:node,remove(){}};
 doc.createElement=()=>panel;
 const env={window:{},document:doc,navigator:{serial:{requestPort(){throw Error('not needed')}}},localStorage:{getItem(){return null},setItem(){}},matchMedia:()=>({matches:false}),setTimeout,clearTimeout};
 vm.runInNewContext(helper,env);
 const calls=[],settled=[],reader=env.window.pb2082QrReader.mount({before:{before(){}},kind:'pickup',camera:true,onCode:async raw=>{calls.push(raw);return raw!=='BAD'},onSettled:(result,method)=>settled.push([result,method])});
 const input=node('[data-scan]'),selector=node('[data-mode]');
 assert.equal(reader.mode(),'keyboard');assert.equal(doc.activeElement,input);assert.equal(node('[data-keyboard]').hidden,false);
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 function scan(raw){input.value=raw;events['[data-scan]:keydown']({key:'Enter',preventDefault(){},stopPropagation(){}})}
 scan('PB|A|S1');scan('PB|B|S2');input.value='C';node('[data-enter]').onclick();
 await flush();assert.deepEqual(calls,['PB|A|S1','PB|B|S2','C']);assert.equal(reader.busy(),false);assert.equal(doc.activeElement,input);assert.equal(settled.length,3);
 node('[data-test]').onclick();scan('TEST');await flush();assert.equal(calls.length,3);assert.equal(settled.length,3);
 scan('BAD');await flush();assert.equal(settled.at(-1)[0],false);
 selector.value='serial';events['[data-mode]:change']();assert.equal(reader.mode(),'serial');assert.equal(node('[data-keyboard]').hidden,false);
 input.value='D';node('[data-enter]').onclick();await flush();assert.equal(calls.at(-1),'D');assert.equal(settled.at(-1)[1],'manual');
 reader.close();scan('CLOSED');await flush();assert.equal(calls.at(-1),'D');
});
test('R2138 completion reuses existing guarded pickup action and complete verified returns require only explicit finish',()=>{
 const patch=fs.readFileSync('scripts/r2082-equipment-reader-patch.mjs','utf8');
 assert.match(patch,/onSettled:\(result,method\)=>\{if\(result===true&&!closed&&mode==='pickup'/);
 assert.match(patch,/slots\.every\(s=>s\.scanned\)&&!reader\?\.busy\(\)&&!done\.disabled\)done\.click\(\)/);
 const r=fs.readFileSync('dist/web/photobridge-r100f73-staff-desktop-return.js','utf8');
 assert.match(r,/missing===0&&slots\.every\(s=>s\.readerVerified===true\)/);
 assert.match(r,/slots\[i\]\.readerVerified=false/);
 assert.match(r,/missing>0&&!missingConfirmed/);
 assert.match(r,/window\.confirm\(prompt\)/);
});

test('R2138 keyboard layout substitutes tilde for QR separator without changing the equipment identifier',()=>{
 const {normalizeCode}=ctx.window.pb2082QrReader;
 for(const raw of ['PB|10000147|','PB~10000147~','10000147','PB-10000147','PB~10000147~SERIAL'])assert.equal(normalizeCode(raw),'10000147');
 assert.equal(normalizeCode('A~B'),'A~B');
 const slot={code:'10000147',serial:'S1',checked:false};assert.equal(returnMatch([slot],'PB~10000147~').slot,slot);assert.equal(returnMatch([slot],'PB~999~').error,'not_order');
 for(const file of ['dist/api/equipment-rental-portal.html','dist/web/desktop-ui/equipment-rental-portal.html'])assert.match(fs.readFileSync(file,'utf8'),/const cleanCode=raw=>window\.pb2082QrReader\.normalizeCode\(raw\)/);
});

test('R2139 scanner punctuation and missing prefix recover only a complete system identifier',()=>{
 const {normalizeCode}=ctx.window.pb2082QrReader;
 const formats=['\\10000139||','\\10000139|||','|10000139|','PB\\10000139||','PB~10000139|','P~10000139~','B|10000139|','~۱۰۰۰۰۱۳۹~','١٠٠٠٠١٣٩','10000139','PB|10000139|S123'];
 const slot={code:'10000139',serial:'SONY-139',checked:false};
 for(const raw of formats){assert.equal(normalizeCode(raw),'10000139',raw);assert.equal(returnMatch([slot],raw).slot,slot,raw)}
 for(const raw of ['~1000013~','~100001390~','~10000139~10000140~','1000-0139','SN10000139','A~B']){
  assert.equal(normalizeCode(raw),raw);assert.equal(returnMatch([slot],raw).error,'not_order');
 }
 assert.equal(returnMatch([slot],'SONY-139').slot,slot);
 assert.equal(returnMatch([{code:'10000140',serial:'10000139'}],'\\10000139||').error,'not_order');
 slot.checked=true;assert.equal(returnMatch([slot],'\\10000139||').error,'duplicate');
});

test('R2196 strips known scanner framing and Persian keyboard corruption without accepting arbitrary digits',()=>{
 const {parseCode,returnMatch}=ctx.window.pb2082QrReader;
 const slot={code:'10000139',serial:'SONY-139',checked:false};
 for(const raw of [']Q3PB|10000139|',']Q1PB~10000139~SERIAL','\x02PB|10000139|\x03','*PB|10000139|*','حذژ۱۰۰۰۰۱۳۹ژ','حذ:10000139:','PB:10000139:SERIAL','\u200b]Q3|10000139|\u200c',']Q3'+'10000139','PB-10000139']){
  const parsed=parseCode(raw);assert.equal(parsed.value,'10000139',raw);assert.equal(parsed.systemOnly,true,raw);assert.equal(returnMatch([slot],raw).slot,slot,raw);
  assert.equal(returnMatch([{code:'10000140',serial:'10000139'}],raw).error,'not_order',raw);
 }
 for(const raw of ['SN10000139','ABC10000139XYZ','|10000139|10000140|','1000-0139','100001390','~1000013~']){
  assert.notEqual(parseCode(raw).value,'10000139',raw);assert.equal(returnMatch([slot],raw).error,'not_order',raw);
 }
 assert.equal(returnMatch([slot],'SONY-139').slot,slot);
 assert.equal(parseCode('A~B').value,'A~B');
});
