const fs=require('node:fs/promises')
const path=require('node:path')
const {createHash}=require('node:crypto')
const labels={received:'دریافت شد',downloaded:'دانلود شد',printing:'در حال چاپ',printed:'چاپ شد',ready:'آماده',completed:'تکمیل شد',cancelled:'لغو شد',approved:'تأیید شد',rejected:'رد شد',confirmed:'تأیید شد',pending:'در انتظار',payment_pending:'در انتظار پرداخت',paid:'پرداخت شد',returned:'بازگردانده شد',delivered:'تحویل شد',needs_fix:'نیاز به اصلاح',reviewing:'در حال بررسی',ready_print:'آماده چاپ',sent:'ارسال شد'}
function collect(state,source,rows,title,labs={}) {
  const old=state.sources[source], next={}
  for(const row of rows.slice().reverse()){
    const current={status:row.status,receipt:row.receipt_status,download:!!row.downloaded_at}
    next[row.id]=current
    const prev=old?.[row.id]
    const meta=row.metadata||{},labId=meta.labId||meta.lab_id||row.lab_id
    const labName=row.lab_name||meta.labName||meta.lab_name||labs[labId]||(source.startsWith('orders?_lab=')?title:'')
    const prefix=(row.shop_name||labName||title)+' • '+(row.number||String(row.id).slice(0,8))
    const add=(body,fresh=!!old)=>state.items.unshift({title:prefix,labName,body,time:source==='notifications'?(Date.parse(row.created_at)||Date.now()):Date.now(),fresh,...(source==='notifications'?{eventId:String(row.id)}:{})})
    if(!prev) {
      if(source==='notifications' && !state.items.some(item=>item.eventId===String(row.id))) add(row.title+' • '+row.message,!!old&&!row.read_at)
      else if(old && current.download) add('دریافت عکس‌ها در لابراتوار تکمیل شد')
      continue
    }
    if(current.download&&!prev.download)add('دریافت عکس‌ها در لابراتوار تکمیل شد')
    if(current.status!==prev.status && !(current.download&&!prev.download&&current.status==='downloaded'))
      add('وضعیت سفارش تغییر کرد • '+(labels[current.status]||current.status))
    if(current.receipt && current.receipt!==prev.receipt)add('رسید پرداخت • '+(labels[current.receipt]||current.receipt))
  }
  state.sources[source]=next
}
function monitor({session,origin,vault,root,notify,render}) {
  const name='photobridge_photographer_session'
  let busy=false,epoch=0,timer
  session.cookies.on('changed',(_,cookie)=>{
    if(cookie.name===name){epoch++;render([]);clearTimeout(timer);timer=setTimeout(poll,1500)}
  })
  async function poll(){
    if(busy||!vault.isEncryptionAvailable())return
    busy=true
    const generation=epoch
    try{
      const [cookie]=await session.cookies.get({url:origin,name})
      if(!cookie){render([]);return}
      const file=path.join(root,'alerts-'+createHash('sha256').update(cookie.value).digest('hex')+'.bin')
      async function get(route){
        if(epoch!==generation)throw Error('session_changed')
        const res=await session.fetch(origin+'/api/customer/'+route,{credentials:'include',redirect:'error',cache:'no-store',
          headers:{'x-photobridge-portal':'photographer'},signal:AbortSignal.timeout(15000)})
        if(!res.ok)throw Object.assign(Error('request'),{status:res.status})
        return res.json()
      }
      let state={sources:{},items:[]}
      try{state=JSON.parse(vault.decryptString(await fs.readFile(file)))}catch{}
      if(epoch===generation)render(state.items)
      const labs=await get('labs')
      const names=Object.fromEntries(labs.memberships.map(m=>[m.id,m.name]))
      let failures=0
      for(const [route,key,title] of [
        ['notifications','notifications','اعلان'],
        ['equipment-rental/bookings','bookings','اجاره'],
        ['equipment-rental/sale-orders','orders','خرید'],
        ...labs.memberships.filter(m=>m.active&&!m.service_only).map(m=>['orders?_lab='+encodeURIComponent(m.id),'orders',m.name])
      ]){
        try{
          const result=await get(route)
          if(route.startsWith('orders?') && route!=='orders?_lab='+result.labId)continue
          collect(state,route,result[key],title,names)
        }catch(e){if(e.status===401||generation!==epoch)throw e
          if(++failures>=2)break}
      }
      if(epoch!==generation)return
      state.items=state.items.slice(0,80)
      const fresh=state.items.filter(x=>x.fresh)
      for(const item of fresh)delete item.fresh
      await fs.writeFile(file+'.tmp',vault.encryptString(JSON.stringify(state)))
      await fs.rename(file+'.tmp',file)
      if(epoch!==generation)return
      render(state.items)
      if(fresh.length)notify(fresh.length===1?fresh[0].body:fresh.length+' اعلان تازه برای سفارش‌ها')
    }catch(e){if(e.status===401||e.status===403)render([])}
    finally{busy=false}
  }
  return poll
}
module.exports={collect,monitor}
