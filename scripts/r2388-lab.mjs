import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const read=p=>fs.readFileSync(p,'utf8'),write=(p,s)=>fs.writeFileSync(p,s);
function once(s,a,b){
 if(s.split(a).length!==2)throw Error('R2388 changed anchor '+a.slice(0,80));
 return s.replace(a,()=>b);
}
function region(s,start,end,work){
 const i=s.indexOf(start),j=s.indexOf(end,i+start.length);
 if(i<0||j<=i)throw Error('R2388 missing '+start);
 return s.slice(0,i)+work(s.slice(i,j))+s.slice(j);
}
function editor(s){
 s=once(s,'item:ie.item,d:ie.editorD','item:{...ie.item,pbLabFit:true},d:ie.editorD');
 return region(s,'function rb({item:t,','function Vc(t)',c=>{
 c=once(c,'Ce>K&&(Ce=K,Z=Math.round(Ce*be))','(t.pbLabFit?Ce<K:Ce>K)&&(Ce=K,Z=Math.round(Ce*be))');
 c=once(c,'Le.save(),Le.filter=',"Le.save(),t.pbLabFit&&(Le.fillStyle='#fff',Le.fillRect(0,0,Se,Fe)),Le.filter=");
 c=once(c,'Le.scale(Ge,Ge)','Le.scale(Ge,t.pbLabFit?Fe/be.ch:Ge)');
 c=once(c,'L.current.px-K*1.7','L.current.px-K*(t.pbLabFit?ae().cw/(ae().rw-ae().cw||Infinity):1.7)');
 c=once(c,'L.current.py-fe*1.7','L.current.py-fe*(t.pbLabFit?ae().ch/(ae().rh-ae().ch||Infinity):1.7)');
 c=once(c,'className:"imageEditorOverlay"','className:t.pbLabFit?"imageEditorOverlay pb2388Lab":"imageEditorOverlay"');
 c=once(c,'e.jsxs("div",{className:"pbR1711FrameRotate"',`t.pbLabFit?e.jsxs("div",{className:"pb2388Frame",role:"group","aria-label":"جهت قاب چاپ",children:[
  e.jsx("b",{children:me===1?"قاب مربع":"جهت قاب چاپ"}),
  me!==1&&[true,false].map(horizontal=>e.jsxs("button",{type:"button","aria-pressed":G===horizontal,onClick:()=>{if(G!==horizontal){Q(horizontal);f(1);S(.5);I(.5)}},children:[e.jsx("i",{"aria-hidden":true}),horizontal?"افقی":"عمودی"]},String(horizontal)))
 ]}):e.jsxs("div",{className:"pbR1711FrameRotate"`);
 c=once(c,'className:"editorHint",children:J?', 'className:"editorHint",children:t.pbLabFit?"در ۱۰۰٪ کل عکس دیده می‌شود. حاشیه‌های سفید در چاپ باقی می‌مانند.":J?');
 return c;
 });
}
function tariff(block,name,native){
 const begin=block.indexOf('const '+name+'=window.open('),end=block.indexOf(';',block.indexOf('return alert(',begin));
 if(begin<0||end<=begin)throw Error('R2388 tariff print '+name);
 block=block.slice(0,begin)+block.slice(end+1);
 block=once(block,name+'.document.open(),'+name+'.document.write(','pb2388Print(');
 block=once(block,','+name+'.document.close()','');
 return native?block.replaceAll('alert(','pb2388Message('):block;
}
for(const root of ['dist/web','dist/web/lab-desktop-ui']){
 const native=root.endsWith('lab-desktop-ui'),asset='assets/index-UIRefine-v655-r84.js',css='assets/index-UIRefine-v586.css',file=root+'/'+asset;
 let s=read(file);
 if(s.includes('function pb2388Print('))continue;
 s=editor(s);
 if(native){
   s=once(s,'root:qs,permission:Vs,request:Me','root:pb2391IntakeRoot,permission:Vs,request:Me');
   s+='\nasync function pb2391IntakeRoot(){if(!window.pbNativeStorage)return qs();return pb1550DefaultRoot(false)}\n';
 }
 s=region(s,'function Qj(','function Zj(',b=>tariff(b,'I',native));
 s=region(s,'function tw(','function Na(',b=>tariff(b,'k',native));
 s=once(s,'function PB2177TariffActions({children}){','function PB2177TariffActions({children}){x.useEffect(pb2388FocusForms,[]);');
 s=region(s,'function pb2167TariffColumns(','function pb2167IsExtraTariff(',b=>once(b,"['design', 'طراحی']",''));
 s=region(s,'function Kj(','function wb(',b=>once(b,'onSaved:o}){','onSaved:o}){t=pb2389Directory(t);'));
 const style=JSON.stringify(read('scripts/r2388-lab.css'));
 // Some clients use a combined stylesheet instead of the original CSS entry.
 write(file,s+'\n'+read('scripts/r2388-lab-runtime.js.txt')+'\n'+
   'if(typeof document!=="undefined"&&!document.getElementById("pb2389Editor")){const style=document.createElement("style");style.id="pb2389Editor";style.textContent='+style+';document.head.append(style)}\n');
 execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
 write(root+'/'+css,read(root+'/'+css)+'\n'+read('scripts/r2388-lab.css'));
 write(root+'/index.html',read(root+'/index.html').replace(/index-UIRefine-v(?:655-r84\.js|586\.css)\?[^"'\s]*/g,v=>v+'&lab=r2389&intake=r2391'));
 if(native){
   const path=root+'/manifest.json',m=JSON.parse(read(path)),hash=b=>createHash('sha256').update(b).digest('hex');
   for(const name of [asset,css,'index.html'])m.files.find(f=>f.name===name).sha256=hash(fs.readFileSync(root+'/'+name));
   m.build=hash(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();write(path,JSON.stringify(m));
 }
}