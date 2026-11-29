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
       COALESCE(e.order_id,s.order_id)::text AS order_id,o.number AS order_number,o.total AS order_total,
       e.file_id::text AS file_id,e.attempt_id::text AS attempt_id,e.server_file_id::text AS server_file_id,s.client_kind AS client,
       COALESCE(e.source,'legacy') AS source,e.observed_ms,e.last_progress_ms,e.end_event,e.verification,e.provider_code,e.provider_http_status,e.provider_request_id,e.verified_bytes::text AS verified_bytes,
       e.stage,e.state,e.category,e.error_code,e.http_status,
       e.sent_bytes::text AS sent_bytes,e.total_bytes::text AS total_bytes,
       e.duration_ms,e.online,
       count(*) OVER()::int AS total_rows
FROM upload_health_timeline_events e
JOIN upload_health_sessions s ON s.id=e.session_id
LEFT JOIN labs l ON l.id=s.lab_id
LEFT JOIN users u ON u.id=s.photographer_id
LEFT JOIN photographer_profiles pp ON pp.user_id=u.id
LEFT JOIN orders o ON o.id=COALESCE(e.order_id,s.order_id) AND o.lab_id=s.lab_id AND o.customer_id=s.photographer_id
WHERE (e.state IN ('failed','aborted') OR (e.state='unknown' AND e.error_code='no_progress_45s')) AND e.received_at>=${dayStart}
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
    batches:batchesQ.rows.map(b=>({...b,explanations:uniqueExplanations(b.error_evidence||[])})),batchesTotal:Number(batchesQ.rows[0]?.total_rows||0),
    labId:filter.labId,photographerId:filter.photographerId,
    summary,summaryTruncated:summaryQ.rows.length>3000,
    successSummary,successSummaryTruncated:successSummaryQ.rows.length>3000,
    successes,successesTotal:Number(successes[0]?.total_rows||0),successOffset:filter.successOffset,
    events:events.map(e=>({...e,...explainError(e)})),eventsTotal:Number(events[0]?.total_rows||0),
    eventOffset:filter.eventOffset,
    incidents:incidents.map(i=>({...i,...explainError(i.payload||{})})),incidentsTotal:Number(incidents[0]?.total_rows||0),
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
  const events=order.events.slice(0,5000);return { ...order, events:events.map(e=>({...e,...explainError(e)})),attempts:summarizeTransferAttempts(events), truncated:order.events.length>5000 };
}

export function diagnoseTransferEvent(e){
  const code=String(e.code??e.error_code??'');
  if(e.source==='server'&&e.stage==='complete'&&e.state==='ok')return 'سرور تأیید دریافت را موفق اعلام کرد';
  if(e.state==='unknown')return code==='no_progress_45s'?'۴۵ ثانیه بدون پیشرفت گزارش‌شده؛ نتیجه نامشخص':'نتیجه نهایی هنوز تأیید نشده است';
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
  if(e.stage==='complete'&&e.verification==='found')return 'فایل در مقصد پیدا شد، اما تأیید دریافت ناموفق بود';
  if(code==='upload_missing'&&e.source==='server')return 'سرور عدم وجود فایل را در مقصد گزارش کرد';
  if(code==='size_mismatch'&&e.source==='server')return 'سرور عدم تطابق اندازهٔ فایل را گزارش کرد';
  if(code==='print_jpeg_conversion_failed')return 'تبدیل فایل به JPEG ناموفق گزارش شد؛ علت داخلی مشخص نیست';
  if(code==='storage_access_denied'&&e.source==='server')return 'سرور رد دسترسی هنگام بررسی ذخیره‌سازی را گزارش کرد';
  if(code==='storage_capacity_exceeded'&&e.source==='server')return 'سرور محدودیت ظرفیت ذخیره‌سازی را گزارش کرد';
  if(code==='storage_temporarily_unavailable'&&e.source==='server')return 'سرور دسترسی ناموفق به ذخیره‌سازی را گزارش کرد؛ علت دقیق مشخص نیست';
  if(code==='file_too_large'||e.http_status===413)return 'درخواست به علت محدودیت حجم رد شده است؛ محل اعمال محدودیت مشخص نیست';
  if(code==='upload_not_confirmed')return 'دریافت فایل هنوز تأیید نشده است؛ وجود فایل در مقصد نامشخص';
  if(code==='upload_not_pending')return 'سرور وضعیت فایل را مناسب ادامهٔ ارسال اعلام نکرد';
  if(code==='upload_queue_incomplete')return 'ثبت سفارش به علت کامل نبودن صف فایل‌ها رد شد';
  if(e.http_status===401)return 'احراز هویت درخواست ناموفق بود؛ انقضای نشست ثابت نشده است';
  if(e.http_status===429)return 'درخواست با محدودیت تعداد درخواست‌ها مواجه شد';
  if(e.http_status===408||e.http_status===504)return 'پاسخ HTTP مرتبط با پایان مهلت دریافت شد؛ منشأ تأخیر مشخص نیست';
  if(code==='network_error'||code==='upload_network_error')return 'مرورگر پاسخ قابل‌خواندن نگرفت؛ منشأ اختلال مشخص نیست';
  if(Number(e.http_status)===0&&e.http_status!=null&&e.source!=='server')return 'مرورگر پاسخ قابل‌خواندن نگرفت؛ منشأ اختلال مشخص نیست';
  if(e.stage==='presign')return 'درخواست مجوز ناموفق بود؛ مدرک: HTTP '+(e.http_status??'نامشخص');
  if(e.stage==='complete'&&e.verification==='found')return 'فایل در مقصد پیدا شد، اما تأیید دریافت ناموفق بود';
  if(e.stage==='complete')return 'تأیید دریافت ناموفق بود؛ رسیدن فایل به مقصد نیازمند شاهد مستقل است';
  if(e.stage==='submit')return 'ثبت نهایی سفارش ناموفق گزارش شد؛ علت دقیق مشخص نیست';
  return 'خطا ثبت شده، اما علت دقیق از شواهد موجود قابل تعیین نیست';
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

export function explainError(raw={}){
 const e={...raw,code:String(raw.code??raw.error_code??''),http_status:raw.http_status??raw.status??null,
   provider_request_id:raw.provider_request_id??raw.providerRequestId,
   state:raw.state||'failed'};
 const code=e.code, status=e.http_status, provider=e.provider_code;
 let diagnosis=diagnoseTransferEvent(e),conditions='وقتی مرحله با خطا پایان یابد و گزارش فنی کافی برای تعیین منشأ وجود نداشته باشد؛ بررسی خط زمانی و لاگ همان درخواست لازم است.';
 const browserReasons={unexpected_html:'مرورگر به‌جای محتوای مورد انتظار، HTML دریافت یا تفسیر کرده است؛ ممکن است صفحه ورود، خطای درگاه یا فایل اشتباه تحویل شده باشد.',unexpected_end:'ورودی یا کد پیش از پایان ساختار مورد انتظار تمام شده است؛ پاسخ ناقص یا فایل معیوب می‌تواند این حالت را ایجاد کند.',invalid_json:'پاسخ قابل تجزیه به JSON نیست؛ محتوای غیر JSON یا پاسخ ناقص از شرایط احتمالی است.',unexpected_token:'مرورگر با نشانه‌ای خارج از دستور زبان مورد انتظار روبه‌رو شده است.',invalid_character:'کاراکتری نامعتبر برای ساختار مورد انتظار دریافت شده است.',syntax_unknown:'مرورگر خطای نحوی گزارش کرده ولی نوع دقیق آن ثبت نشده است.'};
 const codes={
  upload_missing:'وقتی سرور در محل مورد انتظار فایل را پیدا نکند؛ انتقال ناتمام، حذف فایل یا ناسازگاری مسیر از احتمال‌ها هستند.',
  size_mismatch:'وقتی اندازه اندازه‌گیری‌شده فایل با اندازه مورد انتظار برابر نباشد؛ انتقال ناقص یا فایل متفاوت ممکن است عامل باشد.',
  print_jpeg_conversion_failed:'وقتی پردازش یا تبدیل عکس به JPEG کامل نشود؛ فایل خراب، فرمت پشتیبانی‌نشده یا خطای منابع پردازش ممکن است دخیل باشد.',
  upload_not_confirmed:'وقتی مرحله تأیید به پایان نرسیده یا نتیجه آماده بودن فایل ثبت نشده باشد.',
  upload_not_pending:'وقتی وضعیت فایل دیگر pending نباشد؛ ممکن است قبلاً تأیید، حذف یا تغییر وضعیت شده باشد.',
  upload_queue_incomplete:'وقتی تعداد فایل‌های آماده با تعداد فایل‌های مورد انتظار سفارش برابر نباشد.',
  invalid_recovery_file:'وقتی شناسه فایل یا اطلاعات لازم برای بازیابی مطابق اعتبارسنجی نباشد.',
  upload_identity_conflict:'وقتی یک شناسه فایل دوباره با مشخصات متفاوت استفاده شود.',
  recoverable_upload_not_found:'وقتی فایل یا سفارش قابل بازیابی با شناسه و محدوده حساب درخواست‌کننده یافت نشود.',
  storage_access_denied:'وقتی بررسی ذخیره‌سازی با رد دسترسی مواجه شود؛ مجوز حساب یا سیاست مقصد ممکن است دخیل باشد.',
  storage_capacity_exceeded:'وقتی سرویس یا محیط ذخیره‌سازی محدودیت ظرفیت یا سهمیه گزارش کند.',
  storage_temporarily_unavailable:'وقتی بررسی مقصد موفق نشود؛ اختلال سرویس، مسیر اتصال سرور یا پاسخ موقت مقصد ممکن است عامل باشد.',
  storage_not_configured:'وقتی تنظیمات لازم ذخیره‌سازی در برنامه موجود یا فعال نباشد.',
  upload_not_configured:'وقتی سرویس ارسال فایل در برنامه آماده یا پیکربندی نشده باشد.',
  file_too_large:'وقتی اندازه درخواست از محدودیت مجاز برنامه، درگاه یا مقصد بیشتر باشد.',
  invalid_order:'وقتی سفارش با شناسه، وضعیت یا حساب درخواست‌کننده معتبر نباشد.',
  upload_request_timeout:'وقتی درخواست در مهلت تعیین‌شده پاسخ نگیرد؛ علت کندی هنوز نیاز به شاهد دارد.',
  needs_reselection:'وقتی فایل اصلی برای ادامه ارسال در حافظه مرورگر موجود یا قابل بازیابی نباشد یا با فایل قبلی مطابقت نداشته باشد.',
  file_read_failed:'وقتی مرورگر نتواند فایل انتخاب‌شده را بخواند؛ حذف فایل، دسترسی یا مشکل حافظه ممکن است دخیل باشد.',
  send_exception:'وقتی فراخوانی ارسال در مرورگر استثنا ایجاد کند؛ علت دقیق به خطای همان فراخوانی وابسته است.',
  no_progress_45s:'وقتی به مدت ۴۵ ثانیه رویداد پیشرفت جدید ثبت نشود؛ این نشانه توقف مشاهده‌شده است نه اثبات قطع انتقال.',
  upload_aborted:'وقتی ارسال لغو یا سیگنال abort فعال شود؛ لغو کاربر، تغییر صفحه یا لغو برنامه ممکن است عامل باشد.',
  forbidden:'وقتی سرور اجازه انجام درخواست را ندهد؛ نقش حساب، مالکیت یا مجوز ممکن است دخیل باشد.',
  unauthorized:'وقتی احراز هویت درخواست پذیرفته نشود؛ نشست نامعتبر یا اطلاعات ورود ناکافی از احتمال‌ها هستند.',
  internal_error:'وقتی برنامه با خطای داخلی مواجه شود؛ بدون کد وابستگی یا شواهد سرور علت دقیق مشخص نیست.'
 };
 if(e.dependency==='database'||/^(?:57P0[123]|08[0-9A-Z]{3}|53300|53400|53100|53200)$/.test(code)){
   diagnosis='خطای دیتابیس یا ارتباط با آن ثبت شده است';
   conditions='وقتی اتصال، وضعیت سرویس یا منابع پایگاه داده مانع تکمیل درخواست شوند؛ نوع دقیق به کد ثبت‌شده بستگی دارد.';
 }else if(e.source==='server'&&['ENOENT','EACCES','ENOSPC','EIO','EMFILE'].includes(code)){
   const fsErrors={ENOENT:['مسیر یا فایل مورد درخواست پیدا نشد','وقتی فایل یا یکی از پوشه‌های مسیر وجود نداشته باشد، حذف شده باشد یا مسیر موقت در دسترس نباشد. محل دقیق فقط از گزارش همان عملیات مشخص می‌شود.'],EACCES:['دسترسی فایل‌سیستم رد شد','وقتی فرایند مجوز خواندن، نوشتن یا دسترسی به مسیر مورد نظر را نداشته باشد.'],ENOSPC:['سیستم فضای کافی گزارش نکرد','وقتی فضای ذخیره‌سازی یا inodeهای فایل‌سیستم کافی نباشد.'],EIO:['خطای ورودی/خروجی فایل‌سیستم ثبت شد','وقتی عملیات خواندن یا نوشتن با خطای I/O روبه‌رو شود؛ منشأ سخت‌افزاری یا نرم‌افزاری نیاز به مدرک دارد.'],EMFILE:['محدودیت فایل‌های باز ثبت شد','وقتی تعداد فایل‌ها یا سوکت‌های باز فرایند به سقف مجاز برسد.']};
   [diagnosis,conditions]=fsErrors[code];
 }else if(e.stage==='browser'){
   diagnosis=browserReasons[e.reason]?.split('؛')[0]||'خطای اجرای برنامه در مرورگر ثبت شد؛ علت دقیق مشخص نیست';
   conditions=browserReasons[e.reason]||'وقتی اجرای جاوااسکریپت یا پردازش محتوای دریافتی با استثنا مواجه شود؛ فایل و خط کد باید بررسی شود.';
 }else if(provider==='ExpiredToken'||provider==='RequestExpired'){
   conditions='وقتی مقصد اعلام کند اعتبار زمانی مجوز یا توکن ارسال پایان یافته است؛ تأخیر پیش از انتقال یا ارسال طولانی می‌تواند دخیل باشد.';
 }else if(['AccessDenied','SignatureDoesNotMatch','InvalidAccessKeyId'].includes(provider)){
   conditions='وقتی مقصد درخواست را به دلیل مجوز، اعتبار یا امضای نپذیرفته‌شده رد کند؛ نوع دقیق از کد مقصد مشخص می‌شود.';
 }else if(provider==='SlowDown'||provider==='ServiceUnavailable'||provider==='InternalError'){
   conditions='وقتی سرویس مقصد درخواست را با خطای موقت، محدودیت بار یا خطای داخلی پاسخ دهد؛ دلیل داخلی سرویس از این کد به‌تنهایی مشخص نیست.';
 }else if(provider==='RequestTimeout'){
   conditions='وقتی خود سرویس مقصد پایان مهلت درخواست را گزارش کند؛ منشأ کندی لزوماً اینترنت عکاس نیست.';
 }else if(['NoSuchBucket','NoSuchKey','NotFound'].includes(provider)){
   conditions='وقتی مقصد منبع مورد درخواست را پیدا نکند؛ مسیر، نام منبع یا وجود فایل باید بررسی شود.';
 }else if(['QuotaExceeded','InsufficientStorage'].includes(provider)){
   conditions='وقتی مقصد ظرفیت یا سهمیه لازم برای عملیات را نپذیرد.';
 }else if(e.end_event==='timeout'){
   conditions='وقتی مهلت تعیین‌شده برای همان انتقال تمام شود و رویداد timeout ثبت گردد؛ کندی شبکه یا مقصد از احتمال‌ها هستند.';
 }else if(e.end_event==='abort'||e.state==='aborted'){
   conditions=codes.upload_aborted;
 }else if(code==='no_progress_45s'){
   conditions=codes.no_progress_45s;
 }else if((status===0&&e.source!=='server')||['network_error','upload_network_error'].includes(code)){
   diagnosis='مرورگر پاسخ قابل‌خواندن نگرفت؛ منشأ اختلال مشخص نیست';
   conditions='وقتی مرورگر هیچ پاسخ HTTP قابل‌خواندن دریافت نکند؛ قطع ارتباط، DNS، TLS، CORS، درگاه یا مقصد ممکن است عامل باشند. HTTP 0 به‌تنهایی علت را مشخص نمی‌کند.';
 }else if(codes[code]){
   conditions=codes[code];
   if(['storage_not_configured','upload_not_configured','invalid_order','upload_identity_conflict','recoverable_upload_not_found','needs_reselection','file_read_failed'].includes(code))diagnosis='خطای '+code+' در مرحله ثبت‌شده گزارش شد؛ جزئیات بیشتر باید با مدرک همان رخداد بررسی شود';
 }else if(status===401||status===403){
   conditions=status===401?codes.unauthorized:codes.forbidden;
 }else if(status===413){conditions=codes.file_too_large;}
 else if(status===429){conditions='وقتی تعداد درخواست‌ها از حد مجاز سرویس در بازه زمانی عبور کند.';}
 else if(status===408||status===504){conditions='وقتی سرور یا درگاه پاسخ پایان مهلت بدهد؛ سرویس کند یا ارتباط طولانی از احتمال‌ها هستند.';}
 else if(status===404){conditions='وقتی منبع یا مسیر درخواست‌شده پیدا نشود؛ وجود فایل یا اعتبار شناسه باید جدا بررسی شود.';}
 else if(status===409){conditions='وقتی وضعیت فعلی منبع با عملیات درخواست‌شده ناسازگار باشد؛ کد اصلی برای تعیین نوع تعارض لازم است.';}
 else if(status===422){conditions='وقتی سرور درخواست را دریافت کند اما نتواند پردازش یا اعتبارسنجی آن را کامل کند.';}
 else if(status>=500){conditions='وقتی سرور یا درگاه پاسخ خطای ۵xx بدهد؛ علت می‌تواند در برنامه یا یکی از وابستگی‌ها باشد و با HTTP به‌تنهایی قطعی نیست.';}
 const evidence=[];
 const add=(label,v)=>{if(v!==null&&v!==undefined&&v!=='')evidence.push(label+': '+v);};
 add('کد',code);add('HTTP',status);add('رویداد پایان',e.end_event);add('کد مقصد',provider);add('HTTP مقصد',e.provider_http_status);
 add('شناسه درخواست مقصد',e.provider_request_id);add('بررسی مقصد',e.verification);add('بایت مرورگر',e.sent_bytes);add('بایت مقصد',e.verified_bytes);
 add('وابستگی',e.dependency);add('فایل کد',e.asset);add('خط',e.line||null);add('نوع خطای مرورگر',e.reason);
 if(e.online===false)evidence.push('مرورگر وضعیت آفلاین گزارش کرد؛ نه اثبات قطع اینترنت');
 return {diagnosis,conditions,evidence:evidence.join(' · ')||'مدرک تکمیلی ثبت نشده است'};
}
function uniqueExplanations(events){
 const map=new Map();
 for(const e of events){const x=explainError(e),key=x.diagnosis+'|'+x.conditions;if(!map.has(key))map.set(key,x);}
 return [...map.values()];
}
