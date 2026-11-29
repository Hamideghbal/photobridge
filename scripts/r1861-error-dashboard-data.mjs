import {dailyBatchesSql} from './r1863-error-actions.mjs';
// R1861: read-only, administrator-only daily error report. No schema changes.
// Calendar boundaries use Asia/Tehran; incident fingerprints are NOT per-day counts.
const TEHRAN='Asia/Tehran';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_OFFSET=1000000, PAGE_SIZE=200;

function badDate(){throw Object.assign(new Error('invalid_report_date'),{status:400});}
export function reportDate(value,now=new Date()){
  if(value==null||value===''){
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:TEHRAN,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
    const get=kind=>parts.find(x=>x.type===kind)?.value;
    return [get('year'),get('month'),get('day')].join('-');
  }
  if(typeof value!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value))badDate();
  const time=Date.parse(value+'T00:00:00Z');
  if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==value)badDate();
  return value;
}
function uuidFilter(value,field){
  if(value==null||value===''||value==='all')return null;
  if(typeof value!=='string'||!UUID.test(value))throw Object.assign(new Error('invalid_'+field),{status:400});
  return value.toLowerCase();
}
function offset(value){
  if(value==null||value==='')return 0;
  if(typeof value!=='string'||!/^(0|[1-9][0-9]{0,6})$/.test(value)||Number(value)>MAX_OFFSET)
    throw Object.assign(new Error('invalid_report_offset'),{status:400});
  return Number(value);
}
export function normalizeDailyFilters(input={},now=new Date()){
  return {
    day:reportDate(input.day,now),
    labId:uuidFilter(input.labId,'lab_id'),
    photographerId:uuidFilter(input.photographerId,'photographer_id'),
    eventOffset:offset(input.eventOffset),
    incidentOffset:offset(input.incidentOffset),
    successOffset:offset(input.successOffset),
    pageSize:PAGE_SIZE
  };
}
const dayStart="($1::date::timestamp AT TIME ZONE 'Asia/Tehran')";
const dayEnd="(($1::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran')";
export const dailyStudiosSql=`
SELECT s.lab_id::text AS lab_id, COALESCE(NULLIF(l.name,''),'لابراتوار نامشخص') AS lab_name,
       s.photographer_id::text AS photographer_id,
       COALESCE(NULLIF(pp.studio_name,''),NULLIF(u.name,''),'عکاسی نامشخص') AS photographer_name,
       count(*)::int AS failures,
       count(DISTINCT COALESCE(orig.order_id::text,s.order_id::text,'session:'||s.id::text))::int AS batches,
       max(u.mobile) AS photographer_mobile,
       (SELECT lu.mobile FROM lab_memberships lm JOIN users lu ON lu.id=lm.user_id WHERE lm.lab_id=s.lab_id AND lm.role='lab_admin' AND lm.active=true AND lu.active=true AND lu.mobile IS NOT NULL AND lu.mobile<>'' ORDER BY lm.created_at,lu.id LIMIT 1) AS lab_mobile,
       count(DISTINCT e.session_id)::int AS sessions,
       count(DISTINCT e.file_id) FILTER(WHERE e.file_id IS NOT NULL)::int AS files,
       count(DISTINCT s.order_id) FILTER(WHERE s.order_id IS NOT NULL)::int AS orders,
       min(e.received_at) AS first_at,max(e.received_at) AS last_at,
       sum(COALESCE(e.sent_bytes,0))::text AS reported_sent_bytes
FROM upload_health_timeline_events e
JOIN upload_health_sessions s ON s.id=e.session_id
LEFT JOIN upload_health_files hf ON hf.id=e.file_id AND hf.session_id=s.id
LEFT JOIN order_files orig ON orig.id=hf.server_file_id AND orig.lab_id=s.lab_id AND orig.customer_id=s.photographer_id
LEFT JOIN labs l ON l.id=s.lab_id
LEFT JOIN users u ON u.id=s.photographer_id
LEFT JOIN photographer_profiles pp ON pp.user_id=u.id
WHERE e.state='failed' AND e.received_at>=${dayStart}
  AND e.received_at<${dayEnd}
GROUP BY s.lab_id,l.name,s.photographer_id,pp.studio_name,u.name
ORDER BY failures DESC,last_at DESC
LIMIT 3001`;
export const dailyEventsSql=`
SELECT e.id::text AS event_id,e.received_at,s.lab_id::text AS lab_id,
       COALESCE(NULLIF(l.name,''),'لابراتوار نامشخص') AS lab_name,
       s.photographer_id::text AS photographer_id,
       COALESCE(NULLIF(pp.studio_name,''),NULLIF(u.name,''),'عکاسی نامشخص') AS photographer_name,
       s.order_id::text AS order_id,o.number AS order_number,o.total AS order_total,
       e.file_id::text AS file_id, s.client_kind AS client,
       e.stage,e.state,e.category,e.error_code,e.http_status,
       e.sent_bytes::text AS sent_bytes,e.total_bytes::text AS total_bytes,
       e.duration_ms,e.online,
       count(*) OVER()::int AS total_rows
FROM upload_health_timeline_events e
JOIN upload_health_sessions s ON s.id=e.session_id
LEFT JOIN labs l ON l.id=s.lab_id
LEFT JOIN users u ON u.id=s.photographer_id
LEFT JOIN photographer_profiles pp ON pp.user_id=u.id
LEFT JOIN orders o ON o.id=s.order_id AND o.lab_id=s.lab_id
WHERE (e.state='failed' OR (e.state='unknown' AND e.error_code='no_progress_45s')) AND e.received_at>=${dayStart}
  AND e.received_at<${dayEnd}
  AND ($2::text IS NULL OR s.lab_id::text=$2)
  AND ($3::text IS NULL OR s.photographer_id::text=$3)
ORDER BY e.received_at DESC,e.id DESC
LIMIT $4 OFFSET $5`;
// Durable order success metrics are written exactly once when an order enters 'sent'.
// Legacy successful orders can survive order deletion, but their studio/amount will then be unknown.
export const dailySuccessSummarySql=`
SELECT m.lab_id::text AS lab_id,
       COALESCE(NULLIF(l.name,''),NULLIF(max(m.lab_name),''),'لابراتوار نامشخص') AS lab_name,
       o.customer_id::text AS photographer_id,
       COALESCE(NULLIF(pp.studio_name,''),NULLIF(u.name,''),'عکاسی نامشخص / سفارش قدیمی') AS photographer_name,
       count(*)::int AS successful_orders,
       sum(m.file_count)::text AS successful_files,
       sum(m.original_bytes)::text AS successful_bytes,
       sum(m.unknown_size_files)::text AS unknown_size_files,
       COALESCE(sum(o.total),0)::text AS order_total_amount,
       count(*) FILTER(WHERE o.total IS NOT NULL)::int AS orders_with_amount,
       count(*) FILTER(WHERE m.historical_snapshot)::int AS historical_orders,
       min(m.sent_at) AS first_at,max(m.sent_at) AS last_at
FROM upload_success_metrics m
LEFT JOIN labs l ON l.id=m.lab_id
LEFT JOIN orders o ON o.id=m.order_id AND o.lab_id=m.lab_id
LEFT JOIN users u ON u.id=o.customer_id
LEFT JOIN photographer_profiles pp ON pp.user_id=u.id
WHERE m.mode='print' AND m.sent_at>=${dayStart} AND m.sent_at<${dayEnd}
GROUP BY m.lab_id,l.name,o.customer_id,pp.studio_name,u.name
ORDER BY successful_orders DESC,last_at DESC LIMIT 3001`;
export const dailySuccessSql=`
SELECT m.order_id::text AS order_id,m.sent_at,
       m.lab_id::text AS lab_id,
       COALESCE(NULLIF(l.name,''),NULLIF(m.lab_name,''),'لابراتوار نامشخص') AS lab_name,
       o.customer_id::text AS photographer_id,
       COALESCE(NULLIF(pp.studio_name,''),NULLIF(u.name,''),'عکاسی نامشخص / سفارش قدیمی') AS photographer_name,
       o.number AS order_number,o.total AS order_total,
       m.file_count::text AS file_count,m.original_bytes::text AS original_bytes,
       m.unknown_size_files::text AS unknown_size_files,m.historical_snapshot,
       count(*) OVER()::int AS total_rows
FROM upload_success_metrics m
LEFT JOIN labs l ON l.id=m.lab_id
LEFT JOIN orders o ON o.id=m.order_id AND o.lab_id=m.lab_id
LEFT JOIN users u ON u.id=o.customer_id
LEFT JOIN photographer_profiles pp ON pp.user_id=u.id
WHERE m.mode='print' AND m.sent_at>=${dayStart} AND m.sent_at<${dayEnd}
  AND ($2::text IS NULL OR m.lab_id::text=$2)
  AND ($3::text IS NULL OR o.customer_id::text=$3)
ORDER BY m.sent_at DESC,m.order_id DESC LIMIT $4 OFFSET $5`;
export const dailyIncidentsSql=`
SELECT i.id,i.last_at,i.payload,l.id::text AS lab_id,u.id::text AS photographer_id,u.mobile AS photographer_mobile,
       (SELECT lu.mobile FROM lab_memberships lm JOIN users lu ON lu.id=lm.user_id WHERE lm.lab_id=l.id AND lm.role='lab_admin' AND lm.active=true AND lu.active=true AND lu.mobile IS NOT NULL AND lu.mobile<>'' ORDER BY lm.created_at,lu.id LIMIT 1) AS lab_mobile,
       COALESCE(NULLIF(l.name,''),'نامشخص') AS lab_name,
       COALESCE(NULLIF(pp.studio_name,''),NULLIF(u.name,''),'نامشخص') AS photographer_name,
       o.number AS order_number,o.total AS order_total,
       count(*) OVER()::int AS total_rows
FROM application_error_incidents i
LEFT JOIN order_files f ON f.id::text=i.payload->>'fileId'
  AND (NULLIF(i.payload->>'labId','') IS NULL OR f.lab_id::text=i.payload->>'labId')
LEFT JOIN orders o ON o.id=f.order_id
LEFT JOIN labs l ON l.id::text=COALESCE(NULLIF(i.payload->>'labId',''),f.lab_id::text)
LEFT JOIN users u ON u.id::text=COALESCE(NULLIF(i.payload->>'photographerId',''),f.customer_id::text)
LEFT JOIN photographer_profiles pp ON pp.user_id=u.id
WHERE i.last_at>=${dayStart} AND i.last_at<${dayEnd}
  AND ($2::text IS NULL OR COALESCE(NULLIF(i.payload->>'labId',''),f.lab_id::text)=$2)
  AND ($3::text IS NULL OR COALESCE(NULLIF(i.payload->>'photographerId',''),f.customer_id::text)=$3)
ORDER BY i.last_at DESC,i.id DESC
LIMIT $4 OFFSET $5`;
export async function getDailyErrorReport(pool,input={},now=new Date()){
  const filter=normalizeDailyFilters(input,now);
  // Only existing, server-recorded events and incident payloads are queried.
  // Never include file names, S3 object keys, signed URLs or request bodies.
  const [summaryQ,eventsQ,incidentsQ,successSummaryQ,successesQ,batchesQ]=await Promise.all([
    pool.query(dailyStudiosSql,[filter.day]),
    pool.query(dailyEventsSql,[filter.day,filter.labId,filter.photographerId,filter.pageSize,filter.eventOffset]),
    pool.query(dailyIncidentsSql,[filter.day,filter.labId,filter.photographerId,filter.pageSize,filter.incidentOffset]),
    pool.query(dailySuccessSummarySql,[filter.day]),
    pool.query(dailySuccessSql,[filter.day,filter.labId,filter.photographerId,filter.pageSize,filter.successOffset]),
    pool.query(dailyBatchesSql,[filter.day,filter.labId,filter.photographerId,filter.pageSize,filter.eventOffset])
  ]);
  const summary=summaryQ.rows.slice(0,3000),events=eventsQ.rows,incidents=incidentsQ.rows;
  const successSummary=successSummaryQ.rows.slice(0,3000),successes=successesQ.rows;
  return {
    day:filter.day,timezone:TEHRAN,
    batches:batchesQ.rows,batchesTotal:Number(batchesQ.rows[0]?.total_rows||0),
    labId:filter.labId,photographerId:filter.photographerId,
    summary,summaryTruncated:summaryQ.rows.length>3000,
    successSummary,successSummaryTruncated:successSummaryQ.rows.length>3000,
    successes,successesTotal:Number(successes[0]?.total_rows||0),successOffset:filter.successOffset,
    events,eventsTotal:Number(events[0]?.total_rows||0),
    eventOffset:filter.eventOffset,
    incidents,incidentsTotal:Number(incidents[0]?.total_rows||0),
    incidentOffset:filter.incidentOffset,
    pageSize:filter.pageSize,
    incidentCountNote:'Incident count is a lifetime fingerprint total, not the selected-day count; last_at falls in the selected day.'
  };
}

// Use stored order milestones and attributed events. A blank milestone remains unknown.
export async function getOrderTransferTimeline(pool, orderId) {
  orderId=String(orderId||'').trim().replace(/^[#＃]/,'').replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=1776?1776:1632)));
  if (!UUID.test(orderId)&&!/^[1-9][0-9]{0,17}$/.test(orderId)) {
    throw Object.assign(new Error('invalid_order_id'), { status: 400 });
  }
  const { rows } = await pool.query(`
    WITH target AS (
      SELECT id, number, lab_id, customer_id, created_at, downloaded_at
      FROM orders WHERE id::text=$1 OR number::text=$1
    ), files AS (
      SELECT f.id,f.original_name,f.original_state,f.bytes FROM order_files f JOIN target o
        ON o.id=f.order_id AND o.lab_id=f.lab_id AND o.customer_id=f.customer_id
    ), events AS (
      SELECT e.id::text AS id, e.received_at AS at, COALESCE(e.source,'legacy') AS source, e.stage, e.state,
             e.error_code AS code, e.http_status, e.sent_bytes::text AS sent_bytes, s.client_kind AS client,
             e.file_id::text AS file_id,e.attempt_id::text AS attempt_id,COALESCE(e.server_file_id,hf.server_file_id)::text AS server_file_id,
             f.original_name AS file_name,e.total_bytes::text AS total_bytes,e.verified_bytes::text AS verified_bytes,
             e.observed_ms,e.last_progress_ms,e.end_event,e.provider_code,e.provider_request_id,f.original_state AS current_file_state,e.verification,e.provider_http_status
      FROM target o
      JOIN upload_health_sessions s ON s.lab_id=o.lab_id AND s.photographer_id=o.customer_id
      JOIN upload_health_timeline_events e ON e.session_id=s.id
      LEFT JOIN upload_health_files hf ON hf.session_id=s.id AND hf.id=e.file_id
      LEFT JOIN files f ON f.id=COALESCE(e.server_file_id,hf.server_file_id)
      WHERE e.order_id=o.id OR (e.order_id IS NULL AND (f.id IS NOT NULL OR (s.order_id=o.id AND hf.server_file_id IS NULL)))
      UNION ALL
      SELECT i.id, i.last_at, 'server', 'download', 'failed', i.payload->>'code',
             NULL, NULL, NULL,
             NULL,NULL,f.id::text,f.original_name,NULL,NULL,NULL,NULL,NULL,NULL,NULL,f.original_state,NULL,NULL
      FROM target o
      JOIN application_error_incidents i ON i.last_at>=o.created_at
      JOIN files f ON f.id::text=i.payload->>'fileId'
      WHERE i.payload->>'source'='server'
        AND i.payload->>'labId'=o.lab_id::text
        AND i.payload->>'route'='/api/lab/order-files/:id/download'
    )
    SELECT o.number, o.created_at, COALESCE(
             (SELECT min(h.created_at) FROM order_status_events h WHERE h.order_id=o.id AND h.status='sent'),
             CASE WHEN NOT m.historical_snapshot THEN m.sent_at END
           ) AS sent_at, o.downloaded_at,
           (SELECT COALESCE(jsonb_agg(to_jsonb(recent) ORDER BY at DESC,id DESC),'[]'::jsonb)
            FROM (SELECT * FROM events ORDER BY at DESC,id DESC LIMIT 5001) recent) AS events
    FROM target o LEFT JOIN upload_success_metrics m ON m.order_id=o.id AND m.lab_id=o.lab_id
  `, [orderId]);
  const order = rows[0];
  if (!order) throw Object.assign(new Error('order_not_found'), { status: 404 });
  const events=order.events.slice(0,5000);return { ...order, events:events.map(e=>({...e,diagnosis:diagnoseTransferEvent(e)})),attempts:summarizeTransferAttempts(events), truncated:order.events.length>5000 };
}

export function diagnoseTransferEvent(e){
  if(e.source==='server'&&e.stage==='complete'&&e.state==='ok')return 'سرور تأیید دریافت را موفق اعلام کرد';
  if(e.state==='unknown')return e.code==='no_progress_45s'?'۴۵ ثانیه بدون پیشرفت گزارش‌شده؛ نتیجه نامشخص':'نتیجه نهایی هنوز تأیید نشده است';
  if(e.state==='aborted'||e.end_event==='abort')return 'رویداد لغو ثبت شد؛ علت لغو مشخص نیست';
  if(e.state!=='failed')return e.stage==='transfer'&&e.state==='ok'?'پاسخ موفق انتقال؛ تأیید مقصد جداگانه بررسی شود':'—';
  if(e.verification==='size_mismatch')return 'فایل در مقصد یافت شد، ولی اندازهٔ اندازه‌گیری‌شده با مقدار مورد انتظار یکسان نیست';
  if(e.verification==='missing')return 'سرور فایل را در مقصد محلی پیدا نکرد';
  if((e.stage==='complete'||e.verification==='provider_error')&&e.source==='server'&&e.provider_code)return 'فضای ذخیره‌سازی هنگام بررسی مقصد کد '+e.provider_code+' گزارش کرد';
  if(e.verification==='provider_error'&&e.provider_http_status!=null)return 'فضای ذخیره‌سازی هنگام بررسی مقصد HTTP '+e.provider_http_status+' گزارش کرد';
  if(e.provider_code==='ExpiredToken'||e.provider_code==='RequestExpired')return 'مجوز آپلود منقضی شد، طبق پاسخ قابل‌خواندن فضای ذخیره‌سازی';
  if(['AccessDenied','SignatureDoesNotMatch','InvalidAccessKeyId'].includes(e.provider_code))return 'مجوز انتقال رد شد، طبق کد فضای ذخیره‌سازی';
  if(e.provider_code)return 'فضای ذخیره‌سازی کد '+e.provider_code+' گزارش کرد';
  if(e.end_event==='timeout')return 'رویداد timeout همان انتقال ثبت شد؛ منشأ تأخیر مشخص نیست';
  if(Number(e.http_status)===0&&e.http_status!=null)return 'مرورگر پاسخ قابل‌خواندن نگرفت؛ منشأ اختلال مشخص نیست';
  if(e.stage==='presign')return 'درخواست مجوز ناموفق بود؛ مدرک: HTTP '+(e.http_status??'نامشخص');
  if(e.stage==='complete'&&e.verification==='found')return 'فایل در مقصد پیدا شد، اما تأیید دریافت ناموفق بود';
  if(e.stage==='complete')return 'تأیید دریافت ناموفق بود؛ رسیدن فایل به مقصد نیازمند شاهد مستقل است';
  return 'مرحله ناموفق؛ مدرک: '+(e.http_status==null?'کد ثبت‌شده':'HTTP '+e.http_status);
}

export function summarizeTransferAttempts(events){
  const files=new Map();
  const time=e=>Number(e.observed_ms)||Date.parse(e.at)||0;
  const serverReady=e=>e.source==='server'&&e.stage==='complete'&&e.state==='ok';
  for(const e of events){
    if(!e.file_id||!e.attempt_id||e.source==='legacy')continue;
    if(!files.has(e.file_id))files.set(e.file_id,new Map());
    const attempts=files.get(e.file_id);
    if(!attempts.has(e.attempt_id))attempts.set(e.attempt_id,[]);
    attempts.get(e.attempt_id).push(e);
  }
  const output=[];
  for(const [fileId,attempts] of files){
    const all=[...attempts.values()].flat();
    const name=all.find(e=>e.file_name)?.file_name||null;
    const items=[...attempts].map(([attemptId,rows])=>{
      const ordered=[...rows].sort((a,b)=>time(a)-time(b));
      const first=ordered.find(e=>e.source==='browser'&&e.state==='started')||ordered[0];
      const failed=ordered.filter(e=>e.state==='failed'||e.state==='aborted');
      const ready=ordered.find(serverReady);
      const failure=[...failed].reverse().sort((a,b)=>Number(!!(b.provider_code||b.verification||b.end_event==='timeout'))-Number(!!(a.provider_code||a.verification||a.end_event==='timeout')))[0];
      const rank={presign:1,transfer:2,complete:3};
      const confirmed=ordered.filter(e=>e.state==='ok').sort((a,b)=>(rank[b.stage]||0)-(rank[a.stage]||0))[0];
      const max=(key)=>{const values=rows.filter(e=>e[key]!=null).map(e=>Number(e[key]));return values.length?Math.max(...values):null;};
      return {fileId,attemptId,fileName:name,serverFileId:ordered.find(e=>e.server_file_id)?.server_file_id||null,
        startedAt:time(first),lastProgressAt:max('last_progress_ms'),browserBytes:max('sent_bytes'),
        verifiedBytes:ordered.filter(e=>e.source==='server'&&e.verified_bytes!=null).at(-1)?.verified_bytes??null,
        lastConfirmedStage:ready?'complete':confirmed?.stage||null,lastConfirmedSource:ready?'server':confirmed?.source||null,
        failureStage:failure?.stage||null,diagnosis:failure?diagnoseTransferEvent(failure):null,
        failureAt:failure?time(failure):null,readyAt:ready?time(ready):null,
        state:ready?'confirmed':failure?'failed':'unknown',laterAttemptId:null};
    }).sort((a,b)=>a.startedAt-b.startedAt);
    for(const item of items){
      if(item.state==='failed'){
        const later=items.find(x=>x.attemptId!==item.attemptId&&x.startedAt>item.startedAt&&x.state==='confirmed'&&x.readyAt>=item.startedAt);
        if(later)item.laterAttemptId=later.attemptId;
      }
      output.push(item);
    }
  }
  return output.sort((a,b)=>a.startedAt-b.startedAt);
}
