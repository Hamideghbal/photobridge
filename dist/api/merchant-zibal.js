import {randomUUID} from 'node:crypto';

const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const uuid=value=>typeof value==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
const settingKey=(kind,id)=>'merchant_zibal:'+kind+':'+id;
const paymentUrl=trackId=>'https://gateway.zibal.ir/start/'+trackId;

export async function merchantZibalSettings(db,kind,id){
 const {rows}=await db.query('SELECT value FROM platform_settings WHERE key=$1',[settingKey(kind,id)]);
 const value=rows[0]?.value;
 return {enabled:value?.enabled===true&&Boolean(value?.encryptedMerchant),encryptedMerchant:value?.encryptedMerchant||''};
}

export async function handleMerchantZibalSettings(req,res,url,actor,d){
 const match=url.pathname.match(/^\/api\/admin\/merchant-zibal\/(lab|shop)\/([\da-f-]+)$/i);
 const own=url.pathname.match(/^\/api\/(lab|rental)\/merchant-zibal$/);
 if(!match&&!own)return false;
 const reply=(status,body)=>{d.sendJson(res,status,body);return true;};
 const kind=match?match[1].toLowerCase():own[1]==='lab'?'lab':'shop';
 if(match&&!d.requireRole(actor,'platform_admin'))return reply(403,{error:'forbidden'});
 const id=match?match[2].toLowerCase():await d.resolveOwner(actor,kind);
 if(!id)return reply(403,{error:'forbidden'});
 if(!uuid(id))return reply(400,{error:'invalid_owner'});
 if(req.method!=='GET'&&req.headers.origin!==d.publicOrigin)return reply(403,{error:'invalid_origin'});
 const {rows}=await d.pool.query(kind==='lab'
  ?'SELECT id FROM labs WHERE id=$1 AND COALESCE(service_only,false)=false AND COALESCE(suspended,false)=false'
  :'SELECT id FROM equipment_rental_shops WHERE id=$1 AND deleted_at IS NULL',[id]);
 if(!rows.length)return reply(404,{error:'invalid_owner'});
 if(req.method==='GET'){
  const settings=await merchantZibalSettings(d.pool,kind,id);
  const reviews=!match?[]:(await d.pool.query(`SELECT id,target_id,amount,track_id,reference_number,verified_at FROM merchant_zibal_payments
   WHERE kind=$1 AND owner_id=$2 AND status='needs_review' ORDER BY verified_at DESC LIMIT 50`,[kind,id])).rows;
  return reply(200,{enabled:settings.enabled,configured:Boolean(settings.encryptedMerchant),reviews,canEnable:Boolean(match)});
 }
 if(req.method!=='PUT')return reply(405,{error:'method_not_allowed'});
 const body=await d.bodyJson(req,4000);
 const merchant=typeof body?.merchant==='string'?body.merchant.trim():'';
 if(own){
  if(!/^[A-Za-z0-9_-]{6,120}$/.test(merchant))return reply(400,{error:'merchant_required'});
  await d.pool.query(`INSERT INTO platform_settings(key,value,updated_at)
   VALUES($1,jsonb_build_object('enabled',false,'encryptedMerchant',$2::text),now())
   ON CONFLICT(key) DO UPDATE SET value=platform_settings.value||EXCLUDED.value,updated_at=now()`,
   [settingKey(kind,id),d.encrypt(merchant)]);
  await d.audit(actor.userId,kind==='lab'?id:undefined,'merchant_zibal.settings',kind,id,{credentialChanged:true});
  return reply(200,{configured:true});
 }

 if(typeof body?.enabled!=='boolean'||merchant&&!/^[A-Za-z0-9_-]{6,120}$/.test(merchant))return reply(400,{error:'invalid_merchant'});
 const encrypted=merchant?d.encrypt(merchant):'';
 const saved=(await d.pool.query(`INSERT INTO platform_settings(key,value,updated_at)
 SELECT $1,jsonb_build_object('enabled',$2::boolean,'encryptedMerchant',$3::text),now()
 WHERE NOT $2::boolean OR $3::text<>'' OR EXISTS(SELECT 1 FROM platform_settings WHERE key=$1 AND COALESCE(value->>'encryptedMerchant','')<>'')
 ON CONFLICT(key) DO UPDATE SET value=jsonb_build_object('enabled',$2::boolean,
  'encryptedMerchant',COALESCE(NULLIF($3::text,''),platform_settings.value->>'encryptedMerchant','')),updated_at=now()
 WHERE NOT $2::boolean OR $3::text<>'' OR COALESCE(platform_settings.value->>'encryptedMerchant','')<>''
 RETURNING value`,[settingKey(kind,id),body.enabled,encrypted])).rows[0]?.value;
 if(!saved||body.enabled&&!saved.encryptedMerchant){
  // An unconfigured setting is never returned by the public checkout as enabled.
  return reply(409,{error:'merchant_required'});
 }
 await d.audit(actor.userId,kind==='lab'?id:undefined,'merchant_zibal.settings',kind,id,{enabled:body.enabled,credentialChanged:Boolean(merchant)});
 return reply(200,{enabled:body.enabled,configured:Boolean(saved.encryptedMerchant)});
}

export async function beginMerchantZibal(db,{kind,ownerId,customerId,targetId,requestId=null,returnHost=null,amount,settings,gateway,decrypt,multiplier,publicOrigin}){
 const gatewayAmount=amount*multiplier;
 if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(gatewayAmount)||gatewayAmount<=0)fail('invalid_payment_amount',409);
 const merchant=settings.enabled&&decrypt(settings.encryptedMerchant);
 if(!merchant)fail('merchant_gateway_unavailable',503);
 const id=randomUUID();
 const result=await gateway('request',{
  merchant,amount:gatewayAmount,orderId:id,
  callbackUrl:publicOrigin+'/api/payments/zibal/merchant/callback?id='+id,
  description:kind==='shop'?'پرداخت آفیش تجهیزات فوتوبریج':'پرداخت فاکتور لابراتوار فوتوبریج'
 });
 const trackId=String(result?.trackId||'');
 if(Number(result?.result)!==100||!/^\d{1,32}$/.test(trackId))fail('merchant_gateway_unavailable',503);
 const payment=(await db.query(`INSERT INTO merchant_zibal_payments(id,kind,owner_id,customer_id,target_id,request_id,return_host,encrypted_merchant,amount,gateway_amount,track_id)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
 [id,kind,ownerId,customerId,targetId,requestId,returnHost,settings.encryptedMerchant,amount,gatewayAmount,trackId])).rows[0];
 return payment;
}
export function merchantZibalCheckout(payment){
 const active=payment.status==='pending'&&(payment.kind==='lab'||new Date(payment.expires_at).getTime()>Date.now());
 return {id:payment.target_id,paymentId:payment.id,totalAmount:Number(payment.amount),paymentStatus:payment.status,
  paymentUrl:active?paymentUrl(payment.track_id):null,expiresAt:payment.expires_at};
}

export async function verifyMerchantZibal({pool,id,trackId,gateway,decrypt,apply,onPaid,onCancelled}){
 if(!uuid(id)||!/^\d{1,32}$/.test(trackId))return 'unverified';
 const read=async (db,lock=false)=>(await db.query('SELECT * FROM merchant_zibal_payments WHERE id=$1 AND track_id=$2'+(lock?' FOR UPDATE':''),[id,trackId])).rows[0];
 const payment=await read(pool);
 if(!payment)return 'unverified';
 if(payment.status!=='pending')return payment.status;
 const merchant=decrypt(payment.encrypted_merchant);
 if(!merchant)return 'unverified';
 const verified=await gateway('verify',{merchant,trackId});
 if(Number(verified?.result)===202&&Number(verified.status)===3){
  const result=await pool.query("UPDATE merchant_zibal_payments SET status='cancelled' WHERE id=$1 AND status='pending' RETURNING id",[id]);
  if(result.rowCount)await onCancelled?.(payment);
  return result.rowCount?'cancelled':(await read(pool)).status;
 }
 if(![100,201].includes(Number(verified?.result)))return 'unverified';
 const proof=await gateway('inquiry',{merchant,trackId});
 if(Number(proof?.result)!==100||![1,2].includes(Number(proof.status)))return 'unverified';
 const amount=Number(proof.amount),orderId=String(proof.orderId||verified.orderId||'');
 const matches=Number.isSafeInteger(amount)&&amount===Number(payment.gateway_amount)&&orderId===payment.id
  &&(!verified.orderId||String(verified.orderId)===payment.id)
  &&(!verified.amount||Number(verified.amount)===amount);
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['merchant-zibal:'+payment.kind+':'+payment.target_id]);
  const current=await read(client,true);
  if(current.status!=='pending'){await client.query('COMMIT');return current.status;}
  const applied=matches&&await apply(client,current);
  const status=applied?'paid':'needs_review';
  await client.query('UPDATE merchant_zibal_payments SET status=$2,verified_at=now(),reference_number=$3 WHERE id=$1',
   [id,status,String(verified.refNumber||proof.refNumber||'').slice(0,120)]);
  await client.query('COMMIT');
  if(applied)Promise.resolve().then(()=>onPaid?.(current)).catch(()=>{});
  return status;
 }catch(error){await client.query('ROLLBACK');throw error;}
 finally{client.release();}
}

export async function reconcileMerchantZibal(options){
 const {pool}=options;
 const due=(await pool.query(`WITH selected AS (
  SELECT id FROM merchant_zibal_payments WHERE status='pending' AND next_check_at<=now()
   AND created_at>now()-interval '48 hours' ORDER BY next_check_at LIMIT 8 FOR UPDATE SKIP LOCKED
 )
 UPDATE merchant_zibal_payments p
 SET next_check_at=now()+CASE WHEN created_at>now()-interval '1 hour' THEN interval '5 minutes' ELSE interval '2 hours' END
 FROM selected WHERE selected.id=p.id RETURNING p.id,p.track_id`)).rows;
 await Promise.allSettled(due.map(payment=>verifyMerchantZibal({...options,id:payment.id,trackId:payment.track_id})));
}
