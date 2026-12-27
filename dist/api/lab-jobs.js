import {randomUUID} from 'node:crypto';
import {storageDeviceAllowed} from './lab-storage-pair.js';

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const denied={ok:false};
const validLease="(value->>'until')::timestamptz > clock_timestamp()";
const expiry="jsonb_build_object('until',clock_timestamp()+interval '100 seconds')";

// All competing sessions share PostgreSQL, including separate app instances on one PC.
export async function labJob(db,lab,device,settings,body={}){
 if(!device||!body)return denied;
 const {action,token,kind}=body;
 const prefix='labspool:'+lab+':';
 if(action==='take'){
   const allowed=[];
   if(settings.autoPrintInvoice)allowed.push('invoice');
   if(settings.autoPrintMissingPriceTicket)allowed.push('ticket');
   const result=await db.query(`WITH next AS (
     SELECT key FROM platform_settings WHERE key LIKE $1 AND value->>'state'='queued'
       AND EXISTS (SELECT 1 FROM orders o WHERE o.lab_id=$4 AND o.id=(value->>'orderId')::uuid
         AND o.status NOT IN ('cancelled','uploading')
         AND ((value->>'kind'='ticket' AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.order_id=o.id))
           OR EXISTS (SELECT 1 FROM invoices i WHERE i.order_id=o.id AND i.id=(value->>'invoiceId')::uuid)))
       AND value->>'kind'=ANY($2::text[]) AND updated_at>now()-interval '1 day'
     ORDER BY updated_at,key LIMIT 1 FOR UPDATE SKIP LOCKED)
     UPDATE platform_settings s SET value=s.value||jsonb_build_object('state','review','device',$3::text),
       updated_at=now() FROM next WHERE s.key=next.key RETURNING s.value`,[prefix+'%',allowed,device,lab]);
   const job=result.rows[0]?.value;
   return {ok:true,job:job?{kind:job.kind,orderId:job.orderId,invoiceId:job.invoiceId}:null};
 }
 if(typeof body.orderId!=='string'||!uuid.test(body.orderId))return denied;
 const id=body.orderId.toLowerCase();
 if(action==='queue'||action==='printed'){
   if(!['invoice','ticket'].includes(kind))return denied;
   if(kind==='invoice'&&(typeof body.invoiceId!=='string'||!uuid.test(body.invoiceId)))return denied;
   const invoiceId=kind==='invoice'?body.invoiceId.toLowerCase():null;
   const key=prefix+kind+':'+(invoiceId||id);
   if(action==='printed'){
     const r=await db.query(`UPDATE platform_settings SET value=value||'{"state":"printed"}'::jsonb,updated_at=now()
       WHERE key=$1 AND value->>'device'=$2 AND value->>'state'='review'`,[key,device]);
     return {ok:!!r.rowCount};
   }
   if(!(invoiceId?settings.autoPrintInvoice:settings.autoPrintMissingPriceTicket))return denied;
   const order=await db.query(`SELECT 1 FROM orders o WHERE o.lab_id=$1 AND o.id=$2
     AND o.status NOT IN ('cancelled','uploading') AND
     (($3::uuid IS NULL AND o.downloaded_at IS NOT NULL) OR EXISTS
       (SELECT 1 FROM invoices i WHERE i.order_id=o.id AND i.lab_id=o.lab_id AND i.id=$3))`,[lab,id,invoiceId]);
   if(!order.rows.length)return denied;
   await db.query(`INSERT INTO platform_settings(key,value,updated_at) VALUES($1,$2::jsonb,now())
     ON CONFLICT(key) DO NOTHING`,[key,JSON.stringify({orderId:id,kind,invoiceId,state:'queued'})]);
   return {ok:true};
 }
 const key='lab_download:'+lab+':'+id;
 if(action==='release'||action==='renew'){
   if(!uuid.test(token))return denied;
   const command=action==='release'?'DELETE FROM platform_settings':
     'UPDATE platform_settings SET updated_at=now(),value=value||'+expiry;
   const r=await db.query(command+` WHERE key=$1 AND value->>'device'=$2 AND value->>'token'=$3 AND ${validLease}`,[key,device,token]);
   return {ok:!!r.rowCount};
 }
 if(action!=='acquire'||!settings.autoDownloadEnabled)return denied;
 const c=await db.connect();
 try{
   await c.query('BEGIN');
   const order=await c.query(`SELECT id FROM orders WHERE lab_id=$1 AND id=$2 AND downloaded_at IS NULL
      AND status IN ('sent','received') FOR UPDATE`,[lab,id]);
   const target=await c.query('SELECT ui_preferences,primary_download_device_id FROM labs WHERE id=$1 FOR SHARE',[lab]);
   let result=denied;
   if(order.rows.length&&storageDeviceAllowed(target.rows[0],device)){
     const token=randomUUID();
     const r=await c.query(`INSERT INTO platform_settings(key,value,updated_at)
       VALUES($1,$2::jsonb||${expiry},now()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()
       WHERE NOT ((platform_settings.value->>'until')::timestamptz>clock_timestamp())`,
       [key,JSON.stringify({device,token})]);
     if(r.rowCount)result={ok:true,token};
   }
   await c.query('COMMIT');
   return result;
 }catch(error){await c.query('ROLLBACK');throw error}
 finally{c.release()}
}
