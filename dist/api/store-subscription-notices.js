const DAY=86400000;
export function expiryDate(input){
 const value=String(input??'').trim();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const n=Date.parse(value+'T00:00:00Z');
 if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==value)return null;
 return value;
}
export function storeNotice(shop,now=Date.now()){
 const end=Date.parse(shop?.active_until);
 if(!shop?.active||shop.suspended||shop.deleted_at||!Number.isFinite(end)||end-now>3*DAY||end<=now-DAY)return null;
 return {expiresAt:new Date(end).toISOString(),days:Math.max(0,Math.ceil((end-now)/DAY)),expired:end<=now};
}
export async function flushStoreNotices({pool,sendSms,normalizeMobile,publicUrl,now=()=>Date.now()}){
 const candidates=await pool.query("SELECT id FROM equipment_rental_shops WHERE deleted_at IS NULL AND active=true AND COALESCE(suspended,false)=false AND active_until<=now()+interval '3 days' AND active_until>now()-interval '1 day' ORDER BY active_until");
 for(const row of candidates.rows){
  const db=await pool.connect();let key,claimed=false;
  try{
   const q=await db.query('SELECT * FROM equipment_rental_shops WHERE id=$1',[row.id]),shop=q.rows[0],notice=storeNotice(shop,now());
   if(!notice)continue;
   const mobile=normalizeMobile(shop.manager_mobile);if(!/^09\d{9}$/.test(mobile))continue;
   key='store-subscription-notice:'+row.id+':'+notice.expiresAt+':'+notice.days;
   const claim=await db.query("INSERT INTO platform_settings(key,value,updated_at) VALUES($1,'{\"status\":\"dispatching\"}'::jsonb,now()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now() WHERE platform_settings.value->>'status'='retry' RETURNING key",[key]);
   if(!claim.rowCount)continue;claimed=true;
   await db.query('BEGIN');
   const fresh=(await db.query('SELECT * FROM equipment_rental_shops WHERE id=$1 FOR UPDATE',[row.id])).rows[0],current=storeNotice(fresh,now());
   if(!current||current.expiresAt!==notice.expiresAt||current.days!==notice.days||normalizeMobile(fresh.manager_mobile)!==mobile){
    await db.query('ROLLBACK');await db.query('UPDATE platform_settings SET value=$2::jsonb,updated_at=now() WHERE key=$1',[key,JSON.stringify({status:'cancelled'})]);continue;
   }
   const link=new URL('/equipment-rental/portal?tab=subscription',publicUrl).href;
   const message='PhotoBridge\nمدیر فروشگاه '+shop.name+'، '+(notice.expired?'اعتبار اشتراک پایان یافته است. برای تمدید اقدام کنید.':notice.days.toLocaleString('fa-IR')+' روز تا پایان اعتبار اشتراک باقی مانده است. برای جلوگیری از توقف فعالیت، اعتبار را تمدید کنید.')+'\n'+link;
   const result=await sendSms({mobile,message,purpose:'store_subscription_notice',eventKey:notice.expired?'store_subscription_expired':'store_subscription_expiring',metadata:{rentalShopId:row.id,...notice}});
   await db.query('COMMIT');await db.query('UPDATE platform_settings SET value=$2::jsonb,updated_at=now() WHERE key=$1',[key,JSON.stringify({status:'sent',reference:result?.reference||null})]);
  }catch(e){await db.query('ROLLBACK').catch(()=>{});if(claimed)await db.query('UPDATE platform_settings SET value=$2::jsonb,updated_at=now() WHERE key=$1',[key,JSON.stringify({status:['sms_not_configured','sms_provider_unsupported'].includes(e?.message)?'retry':'failed',error:String(e?.message||e).slice(0,200)})]).catch(()=>{});console.error('[store-subscription-notice]',String(e?.message||e))}
  finally{db.release()}
 }
}
export function startStoreNotices(deps){let busy=false;const tick=async()=>{if(busy)return;busy=true;try{await flushStoreNotices(deps)}catch(e){console.error('[store-subscription-notices]',String(e?.message||e))}finally{busy=false}};void tick();const timer=setInterval(()=>void tick(),15*60*1000);timer.unref?.();}
