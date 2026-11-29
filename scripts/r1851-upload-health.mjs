import {randomUUID} from 'node:crypto';
// R1851 upload health: limited, authenticated, idempotent diagnostic events.
// No filenames, object keys, signed URLs, image data, cookies or request bodies.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAGES=new Set(['session','create','presign','transfer','complete','derivative','submit','cleanup']);
const STATES=new Set(['started','progress','ok','failed','aborted','unknown']);
const CLIENTS=new Set(['web','mobile','windows']);
const MAX_BYTES=5368709120;
function bad(code,status=400){return Object.assign(new Error(code),{status});}
function uid(value,required=false){
  if(value==null||value===''){if(required)throw bad('missing_event_id');return null;}
  if(typeof value!=='string'||!UUID.test(value))throw bad('invalid_event_id');
  return value.toLowerCase();
}
function quantity(value,max){
  if(value===undefined||value===null)return null;
  if(!Number.isSafeInteger(value)||value<0||value>max)throw bad('invalid_upload_metric');
  return value;
}
export function classifyUploadHealth(e){
  if(e.state!=='failed')return 'none';
  if(e.online===false)return 'offline'; // browser-reported state, not proof of internet failure
  const code=String(e.errorCode||'').toLowerCase();
  if(/abort|cancel/.test(code))return 'cancelled';
  if(/timeout|timedout/.test(code)||[408,504].includes(e.httpStatus))return 'timeout';
  if(e.httpStatus===413||/too_large|limit|quota/.test(code))return 'size_or_quota';
  if((e.stage==='complete'&&e.httpStatus===422)||/heic|convert|jpeg|derivative/.test(code))return 'derivative';
  if(e.stage==='transfer')return 'storage_or_network';
  if(e.stage==='presign')return 'presign';
  if(e.stage==='submit')return 'order_submit';
  if(e.stage==='complete')return 'verify';
  return 'application';
}
export function normalizeUploadHealthEvent(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw bad('invalid_upload_event');
  const eventId=uid(raw.eventId,true),sessionId=uid(raw.sessionId,true);
  const fileId=uid(raw.fileId),attemptId=uid(raw.attemptId);
  const serverFileId=uid(raw.serverFileId),orderId=uid(raw.orderId);
  const stage=String(raw.stage||''),state=String(raw.state||'');
  if(!STAGES.has(stage)||!STATES.has(state))throw bad('invalid_upload_stage');
  if(serverFileId&&!fileId)throw bad('upload_file_required');
  const client=CLIENTS.has(raw.client)?raw.client:'web';
  const errorCode=String(raw.errorCode||'').replace(/[^A-Za-z0-9_.:-]/g,'_').slice(0,80)||null;
  const httpStatus=quantity(raw.httpStatus,599);
  const sentBytes=quantity(raw.sentBytes,MAX_BYTES);
  const totalBytes=quantity(raw.totalBytes,MAX_BYTES);
  const durationMs=quantity(raw.durationMs,86400000);
  if(sentBytes!==null&&totalBytes!==null&&sentBytes>totalBytes)throw bad('invalid_byte_progress');
  const online=typeof raw.online==='boolean'?raw.online:null;
  const observedAt=quantity(raw.observedAt,8640000000000000),lastProgressAt=quantity(raw.lastProgressAt,8640000000000000);
  const endEvent=['load','error','timeout','abort','fetch_resolved','fetch_rejected','server_response'].includes(raw.endEvent)?raw.endEvent:null;
  const providerCode=['ExpiredToken','RequestExpired','AccessDenied','SignatureDoesNotMatch','InvalidAccessKeyId','SlowDown','ServiceUnavailable','InternalError','RequestTimeout','NoSuchBucket','NoSuchKey','NotFound','InsufficientStorage','QuotaExceeded'].includes(raw.providerCode)?raw.providerCode:null;
  const providerRequestId=typeof raw.providerRequestId==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(raw.providerRequestId)?raw.providerRequestId:null;
  const event={eventId,sessionId,fileId,attemptId,serverFileId,orderId,stage,state,client,observedAt,lastProgressAt,endEvent,providerCode,providerRequestId,
    errorCode,httpStatus,sentBytes,totalBytes,durationMs,online};
  event.category=classifyUploadHealth(event);
  return event;
}
export async function recordUploadHealthEvents(pool,{photographerId,labId,events,source='browser'}){
  if(!Array.isArray(events)||events.length<1||events.length>16)throw bad('invalid_event_batch');
  const rows=events.map(normalizeUploadHealthEvent);
  const client=await pool.connect();
  let inserted=0;
  try{
    await client.query('BEGIN');
    const orders=new Set();
    const sorted=[...rows].sort((a,b)=>a.eventId.localeCompare(b.eventId));
    for(const e of sorted)await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[e.eventId]);
    for(const e of rows){
      const prior=await client.query('SELECT id FROM upload_health_timeline_events WHERE id=$1',[e.eventId]);
      if(prior.rowCount)continue;
      if(e.orderId&&!orders.has(e.orderId)){
        const result=await client.query('SELECT 1 FROM orders WHERE id=$1 AND customer_id=$2 AND lab_id=$3',[e.orderId,photographerId,labId]);
        // A failed upload can delete its draft before queued telemetry arrives.
        // Retain the event/session, but never accept an unowned operational ID.
        if(!result.rowCount)e.orderId=null;
        else orders.add(e.orderId);
      }
      if(e.serverFileId){
        const result=await client.query('SELECT 1 FROM order_files WHERE id=$1 AND customer_id=$2 AND lab_id=$3 AND ($4::uuid IS NULL OR order_id=$4)',[e.serverFileId,photographerId,labId,e.orderId]);
        // A deleted pending file must not erase the failure event.
        if(!result.rowCount)e.serverFileId=null;
        // The server file is checked against the actor, lab and order on every event.
      }
      const session=await client.query(
        `INSERT INTO upload_health_sessions(id,photographer_id,lab_id,order_id,client_kind)
         VALUES($1,$2,$3,$4,$5)
         ON CONFLICT(id) DO UPDATE SET
          order_id=COALESCE(EXCLUDED.order_id,upload_health_sessions.order_id),
          updated_at=now()
         WHERE upload_health_sessions.photographer_id=EXCLUDED.photographer_id
           AND upload_health_sessions.lab_id=EXCLUDED.lab_id
         RETURNING id`,
        [e.sessionId,photographerId,labId,e.orderId,e.client]);
      if(!session.rowCount)throw bad('upload_session_collision',409);
      if(e.fileId){
        const file=await client.query(
          `INSERT INTO upload_health_files(id,session_id,server_file_id,total_bytes)
           VALUES($1,$2,$3,$4)
           ON CONFLICT(id) DO UPDATE SET
            server_file_id=COALESCE(EXCLUDED.server_file_id,upload_health_files.server_file_id),
            total_bytes=COALESCE(EXCLUDED.total_bytes,upload_health_files.total_bytes),
            updated_at=now()
           WHERE upload_health_files.session_id=EXCLUDED.session_id
             -- Individual server file IDs remain attached to each timeline event.
           RETURNING id`,
          [e.fileId,e.sessionId,e.serverFileId,e.totalBytes]);
        if(!file.rowCount)throw bad('upload_file_collision',409);
      }
      if(e.attemptId){
        const attempt=await client.query(
          `INSERT INTO upload_health_attempts(id,session_id,file_id,stage,state,error_code,http_status)
           VALUES($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT(id) DO UPDATE SET
            file_id=COALESCE(upload_health_attempts.file_id,EXCLUDED.file_id),
            stage=EXCLUDED.stage,state=EXCLUDED.state,error_code=EXCLUDED.error_code,
            http_status=EXCLUDED.http_status,updated_at=now()
           WHERE upload_health_attempts.session_id=EXCLUDED.session_id
             AND (upload_health_attempts.file_id IS NULL OR
                  EXCLUDED.file_id IS NULL OR
                  upload_health_attempts.file_id=EXCLUDED.file_id)
           RETURNING id`,
          [e.attemptId,e.sessionId,e.fileId,e.stage,e.state,e.errorCode,e.httpStatus]);
        if(!attempt.rowCount)throw bad('upload_attempt_collision',409);
      }
      const result=await client.query(
        `INSERT INTO upload_health_timeline_events
          (id,session_id,file_id,attempt_id,stage,state,category,error_code,http_status,
           sent_bytes,total_bytes,duration_ms,online,order_id,server_file_id,source,observed_ms,last_progress_ms,end_event,provider_code,provider_request_id,verified_bytes,verification,provider_http_status)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
         ON CONFLICT(id) DO NOTHING RETURNING id`,
        [e.eventId,e.sessionId,e.fileId,e.attemptId,e.stage,e.state,e.category,e.errorCode,
          e.httpStatus,e.sentBytes,e.totalBytes,e.durationMs,e.online,e.orderId,e.serverFileId,source==='server'?'server':'browser',e.observedAt,e.lastProgressAt,e.endEvent,e.providerCode,e.providerRequestId,source==='server'?quantity(events[rows.indexOf(e)]?.verifiedBytes,MAX_BYTES):null,source==='server'&&['found','size_mismatch','missing','provider_error','local_received'].includes(events[rows.indexOf(e)]?.verification)?events[rows.indexOf(e)].verification:null,source==='server'?quantity(events[rows.indexOf(e)]?.providerHttpStatus,599):null]);
      inserted+=result.rowCount;
    }
    await client.query('COMMIT');
    return {accepted:inserted,duplicates:rows.length-inserted};
  }catch(error){
    await client.query('ROLLBACK').catch(()=>{});
    throw error;
  }finally{client.release();}
}
export const uploadHealthSummarySql=`
SELECT (e.received_at AT TIME ZONE 'Asia/Tehran')::date::text AS day,
       s.lab_id::text AS lab_id,COALESCE(l.name,'—') AS lab_name,
       count(DISTINCT e.session_id)::int AS sessions,
       count(DISTINCT e.file_id) FILTER(WHERE e.file_id IS NOT NULL)::int AS files,
       count(DISTINCT e.attempt_id) FILTER(WHERE e.stage='transfer')::int AS transfer_attempts,
       count(DISTINCT e.attempt_id) FILTER(WHERE e.stage='transfer' AND e.state='ok')::int AS successful_transfers,
       count(*) FILTER(WHERE e.state='failed')::int AS failures,
       round(percentile_cont(0.5) WITHIN GROUP(ORDER BY e.duration_ms)
         FILTER(WHERE e.stage='transfer' AND e.state='ok' AND e.duration_ms IS NOT NULL))::int AS p50_transfer_ms,
       round(percentile_cont(0.95) WITHIN GROUP(ORDER BY e.duration_ms)
         FILTER(WHERE e.stage='transfer' AND e.state='ok' AND e.duration_ms IS NOT NULL))::int AS p95_transfer_ms
FROM upload_health_timeline_events e
JOIN upload_health_sessions s ON s.id=e.session_id
LEFT JOIN labs l ON l.id=s.lab_id
WHERE e.received_at>=now()-interval '14 days'
GROUP BY 1,2,3 ORDER BY day DESC,lab_name LIMIT 500`;
export const uploadHealthFailureSql=`
SELECT e.category,e.stage,COALESCE(e.error_code,'unknown') AS error_code,
       COALESCE(e.http_status,0)::int AS http_status,
       count(*)::int AS events,max(e.received_at) AS last_at
FROM upload_health_timeline_events e
WHERE e.received_at>=now()-interval '14 days' AND e.state='failed'
GROUP BY 1,2,3,4 ORDER BY events DESC,last_at DESC LIMIT 50`;


// Observe only authenticated customer upload API responses with correlation headers.
// Never alter the response, read request bodies, or await telemetry in the upload path.
export function observeUploadRequest(req,res,url,pool,auth){
  try{
    const p=url.pathname;
    const stage=req.method==='PUT'&&/^\/api\/customer\/uploads\/local\/[0-9a-f-]+$/i.test(p)?'transfer':
      req.method==='POST'&&(p==='/api/customer/uploads/presign'||p==='/api/customer/uploads/recovery-presign'||/^\/api\/customer\/uploads\/[0-9a-f-]+\/retry$/i.test(p))?'presign':
      req.method==='POST'&&p==='/api/customer/uploads/complete'?'complete':
      req.method==='GET'&&/^\/api\/customer\/uploads\/status\/[0-9a-f-]+$/i.test(p)?'complete':
      req.method==='POST'&&/^\/api\/customer\/orders\/[0-9a-f-]+\/submit$/i.test(p)?'submit':null;
    if(!stage)return;
    const head=k=>{try{return uid(req.headers['x-pb-upload-'+k]);}catch{return null;}};
    const sessionId=head('session'),attemptId=head('attempt'),fileId=head('file'),orderId=head('order'),serverFileId=head('server-file');
    if(!sessionId||!attemptId||(!fileId&&stage!=='submit'))return;
    const originalEnd=res.end;
    let evidence={};
    const trace={};verificationByRequest.set(req,trace);
    res.end=function(chunk){
      try{
        if((typeof chunk==='string'||Buffer.isBuffer(chunk))&&Buffer.byteLength(chunk)<65536){
          const body=JSON.parse(chunk.toString());
          evidence={serverFileId:stage==='presign'?(uid(body.fileId)||serverFileId):serverFileId,
            ready:body.ok===true&&!body.processing,
            processing:body.processing===true,
            code:typeof body.error==='string'&&/^(upload_not_confirmed|upload_not_pending|file_not_found|forbidden|unauthorized|upload_request_timeout|print_jpeg_conversion_failed|invalid_file|storage_error|upload_missing|size_mismatch|storage_not_configured|upload_not_configured|invalid_order|not_found|file_too_large|internal_error|storage_access_denied|storage_capacity_exceeded|storage_temporarily_unavailable|recoverable_upload_not_found|invalid_recovery_file)$/.test(body.error)?body.error:null,
            verifiedBytes:stage==='transfer'&&Number.isSafeInteger(body.bytes)&&body.bytes>=0&&body.bytes<=MAX_BYTES?body.bytes:null};
        }
      }catch{}
      return originalEnd.apply(this,arguments);
    };
    res.once('finish',()=>{
      const at=Date.now(),status=res.statusCode;
      void (async()=>{
        const actor=await auth(req);
        if(!actor?.userId)return;
        const sf=evidence.serverFileId||serverFileId;
        const owned=await pool.query(
          'SELECT o.id AS order_id,o.lab_id FROM orders o WHERE o.customer_id=$1 AND ($2::uuid IS NULL OR o.id=$2) AND ($3::uuid IS NULL OR EXISTS(SELECT 1 FROM order_files f WHERE f.id=$3 AND f.order_id=o.id AND f.customer_id=o.customer_id AND f.lab_id=o.lab_id)) AND ($2::uuid IS NOT NULL OR $3::uuid IS NOT NULL) LIMIT 1',
          [actor.userId,orderId,sf]);
        if(!owned.rowCount)return;
        const row=owned.rows[0];
        await recordUploadHealthEvents(pool,{photographerId:actor.userId,labId:row.lab_id,source:'server',events:[{
          eventId:randomUUID(),sessionId,attemptId,fileId,serverFileId:sf,orderId:row.order_id,stage,
          state:status>=200&&status<300?(stage==='complete'&&!evidence.ready?'unknown':'ok'):'failed',
          httpStatus:status,errorCode:evidence.code||(status>=400?'http_'+status:null),observedAt:at,
          endEvent:'server_response',verifiedBytes:trace.verifiedBytes??evidence.verifiedBytes??null,verification:trace.verification||(stage==='transfer'&&evidence.verifiedBytes!=null?'local_received':null),providerCode:trace.providerCode,providerRequestId:trace.providerRequestId,providerHttpStatus:trace.providerHttpStatus
        }]});
      })().catch(()=>{}); // telemetry is strictly best effort; never rejects the upload
    });
  }catch{}
}

const verificationByRequest=new WeakMap();
export function noteUploadVerification(req,verifiedBytes,verification){
  try{const trace=verificationByRequest.get(req);if(!trace)return;
    if(Number.isSafeInteger(verifiedBytes)&&verifiedBytes>=0&&verifiedBytes<=MAX_BYTES)trace.verifiedBytes=verifiedBytes;
    trace.verification=verification;
  }catch{}
}
export function noteUploadProviderResponse(req,meta){
  try{const trace=verificationByRequest.get(req);if(!trace)return;
    if(Number.isInteger(meta?.httpStatusCode)&&meta.httpStatusCode>=100&&meta.httpStatusCode<=599)trace.providerHttpStatus=meta.httpStatusCode;
    if(typeof meta?.requestId==='string')trace.providerRequestId=meta.requestId;
  }catch{}
}
export function noteUploadProvider(req,error){
  try{
    const trace=verificationByRequest.get(req);if(!trace)return;
    const meta=error?.$metadata;
    if(Number.isInteger(meta?.httpStatusCode)&&meta.httpStatusCode>=100&&meta.httpStatusCode<=599){
      trace.providerHttpStatus=meta.httpStatusCode;
      trace.providerCode=String(error.name||error.Code||'');
      trace.providerRequestId=typeof meta.requestId==='string'?meta.requestId:null;
      trace.verification='provider_error';
    }
  }catch{}
}
