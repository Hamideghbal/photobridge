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
s=s.slice(0,commit)+`const hideHistory=url.searchParams.get('hideHistory')==='1';
                const key='removed_customer:'+labId+':'+customerId;
                if(hideHistory)await c.query("INSERT INTO platform_settings(key,value,updated_at) VALUES($1,$2::jsonb,now()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()",[key,JSON.stringify({hidden:true})]);
                else await c.query("DELETE FROM platform_settings WHERE key=$1",[key]);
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
write(api,s)
for(const root of ['dist/web/','dist/web/lab-desktop-ui/']){
 const file=root+'assets/index-UIRefine-v655-r84.js'
 let w=fs.readFileSync(file,'utf8')
 const anchor=w.indexOf('active:!h.active',w.indexOf('/api/lab/customers/${h.id}'))
 const j=w.lastIndexOf('e.jsx("button"',anchor)
 if(j<0||anchor-j>1400||!w.slice(j,anchor).includes('/api/lab/customers/'))throw Error('R2380 suspend action '+root+' '+w.slice(w.indexOf('تعلیق حساب')-130,w.indexOf('تعلیق حساب')+350))
 const k=j
 const old=w.indexOf('e.jsx("button",{className:"customerDeleteIcon"',j)
 if(old>j&&old-j<1600)w=w.slice(0,old)+'false&&'+w.slice(old)
 w=w.slice(0,j)+`e.jsx("button",{type:"button",className:"secondary",style:{width:"auto",whiteSpace:"nowrap"},onClick:async()=>{
 const choice=prompt("حذف "+h.name+" از این لابراتوار\\n۱ — حذف از فهرست عکاس‌ها\\n۲ — حذف و پنهان کردن از فهرست‌های مالی تا عضویت دوباره\\nاسناد و مجموع مبالغ حفظ می‌شوند. برای انصراف لغو را بزنید.","1")
 if(!["1","2","۱","۲"].includes(choice))return
 const hide=["2","۲"].includes(choice)
 if(!confirm("حذف "+h.name+(hide?" و پنهان کردن از فهرست‌های مالی":" از فهرست لابراتوار")+"؟"))return
 try{await Me("/api/lab/customers/"+h.id+(hide?"?hideHistory=1":""),{method:"DELETE"});await o()}catch{alert("حذف یا به‌روزرسانی فهرست انجام نشد. صفحه را بررسی کنید.")}
 },children:"حذف از لیست"}),`+w.slice(k)
 write(file,w)
}

const visible=new Function('pool',s.slice(s.lastIndexOf('async function visibleLabHistory('),s.lastIndexOf('async function sendVisibleHistory('))+';return visibleLabHistory')({query:async(sql,[id])=>{
 if(!sql.includes('m.lab_id=$1')||!sql.includes('m.user_id::text'))throw Error('missing scope')
 return {rows:id==='lab1'?[{id:'hidden'}]:[]}
}})
for(const [rows,byId] of [[[ {id:'hidden'},{id:'shown'} ],true],[[{customer_id:'hidden'},{customer_id:'shown'}],false],[[{entries:[{customer_id:'hidden'}]},{entries:[]}],false]]){
 if((await visible('lab1',rows,byId))[0]!==rows[1]||(await visible('lab2',rows,byId)).length!==2)throw Error('financial row isolation')
}
