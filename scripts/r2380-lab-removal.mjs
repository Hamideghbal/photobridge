import fs from 'node:fs'
import {gzipSync,brotliCompressSync} from 'node:zlib'
function one(s,a,b){
 if(s.split(a).length!==2)throw Error('R2380 '+a.slice(0,70))
 return s.replace(a,()=>b)
}
function write(file,s){
 fs.writeFileSync(file,s)
 for(const [suffix,zip] of [['.gz',gzipSync],['.br',brotliCompressSync]])if(fs.existsSync(file+suffix))fs.writeFileSync(file+suffix,zip(s))
}
const api='dist/api/server.js'
let s=fs.readFileSync(api,'utf8')
const start=s.indexOf("if (cm && req.method === 'DELETE') {")
if(start<0)throw Error('missing lab removal')
const commit=s.indexOf("await c.query('COMMIT');",start)
if(commit<0||!s.slice(start,commit).includes('DELETE FROM lab_memberships'))throw Error('missing membership transaction')
s=s.slice(0,commit)+`const hideHistory=true;
                const key='removed_customer:'+labId+':'+customerId;
                await c.query("INSERT INTO platform_settings(key,value,updated_at) VALUES($1,$2::jsonb,now()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()",[key,JSON.stringify({hidden:true})]);
                `+s.slice(commit)
s=one(s,'previousRefs: Boolean(refs.rows[0]?.keep_user), membershipOnly: true });','previousRefs: Boolean(refs.rows[0]?.keep_user), membershipOnly: true, hideHistory });')
s+=`
async function visibleLabHistory(labId,rows,byId=false){
 const result=await pool.query(\x60SELECT split_part(p.key,':',3) AS id FROM platform_settings p
 WHERE p.key LIKE ('removed\\_customer:' || $1::text || ':%') AND p.value->>'hidden'='true'
 AND NOT EXISTS(SELECT 1 FROM lab_memberships m WHERE m.lab_id=$1::uuid AND m.role='customer' AND m.user_id::text=split_part(p.key,':',3))\x60,[labId]);
 const hidden=new Set(result.rows.map(r=>r.id))
 return rows.filter(r=>!hidden.has(String(byId?r.id:r.customer_id))&&!(Array.isArray(r.entries)&&r.entries.some(e=>hidden.has(String(e.customer_id)))))
}
`
s+=`
async function sendVisibleHistory(labId,key,res,status,data){
 if(status===200 && Array.isArray(data?.[key]))data={...data,[key]:await visibleLabHistory(labId,data[key],key==='customers')}
 return sendJson(res,status,data)
}
`
for(const [path,key,rows] of [['invoices','invoices','marked'],['finance/summary','customers','customers.rows'],['finance/payments','payments','q.rows'],['finance/ledger','transactions','q.rows']]){
 const route="'/api/lab/"+path+"'"
 let found=false
 for(let i=s.indexOf(route);i>=0;i=s.indexOf(route,i+route.length)){
  if(!s.slice(i-130,i).includes("'GET'"))continue
  const stop=s.indexOf("\n        }",i+route.length)
  const part=s.slice(i,stop)
  if(stop<0||part.length>30000||!part.includes(key))continue
  const next=part.replace(/return\s+sendJson\(res,\s*200\s*,/g,()=> "return sendVisibleHistory(labId,'"+key+"',res,200,")
  if(part===next)continue
  s=s.slice(0,i)+next+s.slice(stop)
  found=true
  break
 }
 if(!found)throw Error('missing history response '+path)
}
const cmStart=s.lastIndexOf('const cm =',start)
if(cmStart<0||start-cmStart>9000)throw Error('lab routes')
s=s.slice(0,cmStart)+fs.readFileSync('scripts/r2392-routes.txt','utf8')+fs.readFileSync('scripts/r2381-routes.txt','utf8')+s.slice(cmStart)
const union='SELECT i.customer_id id FROM invoices i WHERE i.lab_id=$1'
s=one(s,union,union+" UNION SELECT u.id FROM users u JOIN platform_settings p ON p.key='removed_customer:'||$1::text||':'||u.id::text WHERE p.value->>'hidden'='false' AND NOT EXISTS(SELECT 1 FROM lab_memberships m WHERE m.lab_id=$1 AND m.user_id=u.id AND m.role='customer')")
write(api,s)
for(const root of ['dist/web/','dist/web/lab-desktop-ui/']){
 const file=root+'assets/index-UIRefine-v655-r84.js'
 let w=fs.readFileSync(file,'utf8')
 const anchor="children:customer.active?'تعلیق':'فعال'})"
 const index=w.indexOf(anchor)
 if(index<0||!w.slice(index-350,index).includes("'/api/lab/customers/'+customer.id"))throw Error('missing R1586 customer action '+root)
 const button=w.lastIndexOf("e.jsx('button'",index)
 if(button<0||index-button>1200)throw Error('customer buttons')
 w=w.slice(0,button)+"e.jsx(PB2381Actions,{customer,onSaved})"+w.slice(index+anchor.length)
 w=one(w,'function PB1585PhotographersTable(','function PB2381Current(')
 const marker='const pb1572FinanceFirstLoad='
 w=one(w,marker,fs.readFileSync('scripts/r2381-hook.txt','utf8')+';'+marker)
 const stmt=w.indexOf('/api/lab/finance/customer-statement')
 const fn=w.lastIndexOf('const At=z;',stmt),assign=w.indexOf('A(dn)',stmt)
 if(fn<0||stmt-fn>3000||assign<0||assign-stmt>1200)throw Error('statement function '+w.slice(stmt-230,stmt+200))
 w=w.slice(0,assign)+'if(t==="lab"&&(pb2381Request!==pb2381Seq.current||pb2381Latest.current.z!==At))return null;'+w.slice(assign)
 w=w.slice(0,fn)+'const pb2381Request=++pb2381Seq.current;'+w.slice(fn)
 const me=/async function Me\s*\(/g
 if((w.match(me)||[]).length!==1)throw Error('Me signature '+w.slice(w.indexOf('function Me(')-20,w.indexOf('function Me(')+120))
 w=w.replace(me,'async function Me(...args){const result=await pb2382Request.apply(this,args);pb2382Notify(args[0],args[1]);return result}async function pb2382Request(')
 w+='\n;'+fs.readFileSync('scripts/r2381-ui.txt','utf8')
 const manual='t==="lab"&&e.jsx("button",{type:"button",className:"pb1176ManualOpen"'
 w=one(w,manual,'t==="lab"&&e.jsx("button",{type:"button",className:"pb2392Open",onClick:()=>pb2392Quotes(E),children:"پیش‌فاکتور"}),'+manual)
 w+='\n;'+fs.readFileSync('scripts/r2392-quotes.txt','utf8')
 if(root.includes('lab-desktop-ui'))w+="\n;if(typeof window!=='undefined'){window.pb2392LabGuides=signal=>Me('/api/lab/training-videos?pbNativeLiveStatus='+Date.now(),{cache:'no-store',signal});window.dispatchEvent(new Event('pb2392-guides-ready'))}\n"
 // R2395 Shared cover, bag and box menus: keep tab order identical to visual order.
 const startAdd=w.indexOf('e.jsxs("div",{className:"pb1381ModelMenuAdd pb2243MenuAdd"')
 const startRows=w.indexOf('...options.map(option=>',startAdd)
 const endRows=w.indexOf(']},option.row?.id||"all")),footer',startRows)
 if(startAdd<0||startRows<0||endRows<0||endRows-startAdd>2000)throw Error('Missing cover menu')
 const after=endRows+']},option.row?.id||"all")),footer'.length
 w=w.slice(0,startAdd)+w.slice(startRows,after)+',\n            '+w.slice(startAdd,startRows).trim().replace(/,$/,'')+w.slice(after)
 const gridStart=w.indexOf('e.jsx("div",{className:"invoiceOrderFilesGrid",children:h.map((T,k)=>')
 const cardStart=w.indexOf('e.jsxs("article",{className:"invoiceOrderFileCard"',gridStart)
 const cardEnd=w.indexOf('},T.id))})',cardStart)
 if(gridStart<0||cardStart<gridStart||cardEnd<cardStart||cardEnd-gridStart>3500)throw Error('R2397 file card')
 w=w.slice(0,gridStart)+'e.jsx(PB2397Groups,{detail:s,renderCard:(T,k)=>'+w.slice(cardStart,cardEnd+7)+'})'+w.slice(cardEnd+10)
 const sheetStart=w.indexOf('e.jsxs("article",{className:"invoicePaper",ref:g',w.indexOf('function Oc('))
 const sheetEnd=w.indexOf('})]})}),document.body)}function tj(',sheetStart)
 if(sheetStart<0||sheetEnd<sheetStart||sheetEnd-sheetStart>12000)throw Error('R2396 missing invoice sheet')
 const paper=w.slice(sheetStart,sheetEnd)
 w=one(w,'e.jsx(db,{role:t,invoice:Je})','e.jsx(db,{role:t,invoice:Je,labList:t==="lab"})')
 w=one(w,'function db({role:t,invoice:a})','function db({role:t,invoice:a,labList=false})')
 const view='e.jsx("button",{disabled:loading,onClick:openInvoice,children:loading?"در حال دریافت…":"مشاهده"})'
 w=one(w,view,'labList?e.jsx(PB2396Action,{invoice:a,disabled:loading,onClick:openInvoice,children:loading?"در حال دریافت…":"مشاهده"}):'+view+',labList&&a.order_id&&e.jsx(PB2396Action,{invoice:a,files:true,children:"فایل‌ها"})')
 w=one(w,'e.jsx("button",{className:"primaryInvoiceAction",onClick:()=>Qn(y.invoice.id','e.jsx(PB2396Action,{invoice:{...y.invoice,order_id:y.order.id,customer_name:y.order.customer_name,order_number:y.order.number,lab_name:t.name},className:"primaryInvoiceAction",onClick:()=>Qn(y.invoice.id')
 w+='\n;'+fs.readFileSync('scripts/r2396-preview.txt','utf8').replace('__PAPER__',()=>paper)
 const correctionGrid='e.jsxs("div",{className:"financeFormGrid",children:[K.targetType==="invoice"?'
 w=one(w,correctionGrid,'t==="lab"&&K.targetType==="invoice"&&e.jsx(PB2398Summary,{invoice:K.target},K.target.id),'+correctionGrid)
 w=one(w,'Pt.flatMap((Je,Ot)=>[e.jsxs("tr",{children:', 'Pt.flatMap((Je,Ot)=>[e.jsxs(t==="lab"&&Je.reference_type==="invoice"&&Je.reference_id?PB2398Row:"tr",{...(t==="lab"&&Je.reference_type==="invoice"&&Je.reference_id?{row:Je,invoices:r}:{}),children:')
 const discStart=w.indexOf('t==="lab"&&e.jsxs("section",{className:"card customerDiscountSettings"')
 const discEnd=w.indexOf('ذخیره تنظیم تخفیف"})]})',discStart)
 if(discStart<0||discEnd<discStart||discEnd-discStart>3000)throw Error('R2398 statement discount')
 w=w.slice(0,discStart)+'null'+w.slice(discEnd+'ذخیره تنظیم تخفیف"})]})'.length)
 if(root.includes('lab-desktop-ui')){
  const generalTab='["general","عمومی و اعلان‌ها"]'
  w=one(w,generalTab,generalTab+',["pb2400Backup","پشتیبان‌گیری"],["pb2400Marketer","بازاریاب"]')
  w=one(w,'B=ae=>{p(ae),Dn(py(ae))}',`B=ae=>{
   if(ae==="pb2400Backup"){location.assign("/desktop/backups");return}
   if(ae==="pb2400Marketer"){
    p("general");if(location.pathname!=="/lab/settings")Dn(py("general"))
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     const target=document.querySelector(".pb2399Marketing")
     if(!target)return
     target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:"center"})
     target.animate?.([{backgroundColor:"#dceaff"},{backgroundColor:"transparent"}],{duration:900})
    }))
    return
   }
   p(ae),Dn(py(ae))
  }`)
  w=one(w,"const host=document.querySelector('.labRoleWorkspace .pb1148SecondaryHeader')||document.querySelector('.labRoleWorkspace .settingsBody');","if(document.querySelector('.labRoleWorkspace .labSettingsSectionTabs')){button?.remove();return}const host=document.querySelector('.labRoleWorkspace .pb1148SecondaryHeader')||document.querySelector('.labRoleWorkspace .settingsBody');")
  const birthday='e.jsx("button",{type:"button",className:"pb1201BirthdaySettingsButton"'
  w=one(w,birthday,`e.jsxs("div",{className:"pb2399NativeTools",children:[e.jsxs("div",{className:"pb2399Backup",children:[e.jsx("strong",{children:"پشتیبان اطلاعات برنامه"}),e.jsx("a",{href:"/desktop/backups",onClick:ev=>{ev.preventDefault();location.assign("/desktop/backups")},children:"پشتیبان‌گیری و بازیابی"})]}),e.jsx("div",{className:"settingRows pb2399Marketing"})]}),`+birthday)
  const nav=root+'lab-marketers-nav-r2221.js'
  let controller=fs.readFileSync(nav,'utf8')
  controller=one(controller,'const native = !!(window.pbNativeStorage || window.__PB_LAB_DESKTOP_OVERLAY__);','if(window.pb2399Controller)return;window.pb2399Controller=true;const native=true;')
  controller=one(controller,'const liveWrite = native && enabled !== undefined;',`if(enabled===undefined&&window.pb2399ReadAccess){
    const data=await window.pb2399ReadAccess()
    if(typeof data?.enabled!=='boolean'||typeof data?.manageable!=='boolean')throw Error('marketer_status')
    return data
  }
  const liveWrite = native && enabled !== undefined;`)
  const start=controller.indexOf('const panel = workspace.querySelector(\'.settingsBody > section .settingRows\');')
  const end=controller.indexOf('settingRow(panel);',start)
  if(start<0||end<start)throw Error('R2399 marketer settings mount')
  controller=controller.slice(0,start)+`const panel=workspace.querySelector('.pb2399Marketing')
        if(panel){
          if(access && access!=='loading'){
            panel.querySelector('.pb2399Pending')?.remove()
            settingRow(panel)
          }else{
            let info=panel.querySelector('.pb2399Pending')
            if(!info){
              info=document.createElement('div');info.className='pb2399Pending'
              const title=document.createElement('b');title.textContent='بازاریاب'
              const retry=document.createElement('button');retry.type='button'
              retry.onclick=()=>{if(access===null)reset()}
              info.append(title,retry);panel.append(info)
            }
            const retry=info.querySelector('button'),loading=access==='loading'
            const label=loading?'در حال بررسی وضعیت…':'دریافت وضعیت انجام نشد · تلاش دوباره'
            if(retry.textContent!==label)retry.textContent=label
            retry.disabled=loading
          }
        }`+controller.slice(end+'settingRow(panel);'.length)
  controller=one(controller,'    schedule();\n})();',`    addEventListener('pb2399-access-ready',reset);
    addEventListener('online',()=>{if(access===null)reset()});
    schedule();
})();`)
  write(nav,controller)
  w+="\n;window.pb2399ReadAccess=()=>Me('/api/lab/marketers/access?pbNativeLiveStatus='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(8000)});window.dispatchEvent(new Event('pb2399-access-ready'));\n"
  w+=';'+controller.replaceAll('document.currentScript.src',"new URL('/lab-marketers-nav-r2221.js',location.href).href")
 }
 write(file,w)
 if(root.includes('lab-desktop-ui'))write(root+'assets/pb2382-local.js',w)
 const html=root+'index.html'
 let markup=fs.readFileSync(html,'utf8').replace(/index-UIRefine-v655-r84\.js\?[^"' <>]*/g,url=>url+'&liveFinance=r2382&proformas=r2394&filters=r2395&hover=r2397&summary=r2398')
 if(root.includes('lab-desktop-ui'))markup=markup.replace('<head>',()=>'<head><script>'+fs.readFileSync('scripts/r2382-boot.txt','utf8')+'</script>')
 if(root.includes('lab-desktop-ui'))markup=markup.replace('lab-marketers-nav-r2221.js?v=r2228','lab-marketers-nav-r2221.js?v=r2399').replace('summary=r2398','summary=r2398&tools=r2400').replace('</head>','<style>.pb2399NativeTools{display:grid;gap:8px;margin:10px 0}.pb2399NativeTools .pb2399Backup,.pb2399NativeTools .pb2399Marketing>div{display:flex!important;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#f7faff;border:1px solid #dfe7f4;padding:10px 14px;border-radius:12px;color:#213b60;font-size:13px}.pb2399NativeTools :is(a,button){border:1px solid #c8d8ff;border-radius:9px;color:#234fb8;background:#edf3ff;text-decoration:none;padding:7px 12px;font:inherit;cursor:pointer}.pb2399Marketing small{display:block;color:#546782;margin-top:3px}</style></head>')
 write(html,markup.replace('</head>',()=>fs.readFileSync('scripts/r2382-layout.txt','utf8')+'</head>'))
}
import {createHash} from 'node:crypto'
const root='dist/web/lab-desktop-ui/',manifest=root+'manifest.json',m=JSON.parse(fs.readFileSync(manifest))
const sha=b=>createHash('sha256').update(b).digest('hex')
const local='assets/pb2382-local.js'
m.files.push({name:local,url:'/lab-desktop-ui/'+local,sha256:sha(fs.readFileSync(root+local))})
for(const row of m.files)if(['assets/index-UIRefine-v655-r84.js','index.html','lab-marketers-nav-r2221.js'].includes(row.name)){
 const bytes=fs.readFileSync(root+row.name)
 row.sha256=sha(bytes)
 if('size' in row)row.size=bytes.length
}
m.build=sha(JSON.stringify(m.files));m.generatedAt=new Date().toISOString();write(manifest,JSON.stringify(m))
const visible=new Function('pool',s.slice(s.lastIndexOf('async function visibleLabHistory('),s.lastIndexOf('async function sendVisibleHistory('))+';return visibleLabHistory')({query:async(sql,[id])=>{
 if(!sql.includes('m.lab_id=$1')||!sql.includes('m.user_id::text'))throw Error('missing scope')
 return {rows:id==='lab1'?[{id:'hidden'}]:[]}
}})
for(const [rows,byId] of [[[ {id:'hidden'},{id:'shown'} ],true],[[{customer_id:'hidden'},{customer_id:'shown'}],false],[[{entries:[{customer_id:'hidden'}]},{entries:[]}],false]]){
 if((await visible('lab1',rows,byId))[0]!==rows[1]||(await visible('lab2',rows,byId)).length!==2)throw Error('financial row isolation')
}

console.log('R2382 action markup',safelyShow())
function safelyShow(){
 const source=fs.readFileSync(root+'assets/index-UIRefine-v655-r84.js','utf8'),i=source.indexOf('e.jsx(PB2381Actions')
 return source.slice(i-320,i+100)
}
for(const file of fs.readdirSync(root).filter(n=>/\.(js|html)$/.test(n)).concat(['assets/pb2382-local.js'])){
 const source=fs.readFileSync(root+file,'utf8'),i=source.indexOf('بارگذاری کامل نشده')
 if(i>=0)console.log('R2382 startup message',file,source.slice(i-250,i+260))
}
