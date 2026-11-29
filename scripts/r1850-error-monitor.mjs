import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';

const token = (v, n = 80) => String(v || '').replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, n);
const scopeUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value||'')) ? String(value).toLowerCase() : '';
// Never store request bodies, cookies, signed URLs, query strings or raw errors.
export function classifyIncident(data) {
  const code=String(data.code||'');
  if(data.dependency==='database'||/^(?:57P0[123]|08[0-9A-Z]{3}|53300|53400|53100|53200)$/.test(code))return {channel:'database',diagnosis:'خطای ارتباط یا منابع دیتابیس؛ علت دقیق در کد اصلی ثبت شده است'};
  if(data.source==='upload'&&code==='upload_network_error')return {channel:'network_path',diagnosis:'مرورگر پاسخ قابل‌خواندن نگرفت؛ منشأ اختلال مشخص نیست'};
  if(/^(?:InsufficientStorage|QuotaExceeded|StorageFull|DiskFull)$/.test(code))return {channel:'storage_capacity',diagnosis:'سرویس ذخیره‌سازی محدودیت ظرفیت گزارش کرده است'};
  if(data.source==='upload'||/^(?:SlowDown|ServiceUnavailable|NoSuchBucket|AccessDenied|RequestTimeout|ExpiredToken|SignatureDoesNotMatch)$/.test(code))return {channel:'object_storage',diagnosis:/^(?:SlowDown|ServiceUnavailable|NoSuchBucket|AccessDenied|RequestTimeout|ExpiredToken|SignatureDoesNotMatch)$/.test(code)?'کد ثبت‌شده فضای ذخیره‌سازی: '+code:'خطای مرحله ارسال ثبت شد؛ منشأ اختلال مشخص نیست'};
  if(data.code==='network_error')return {channel:'network_path',diagnosis:'ارتباط مرورگر با برنامه ناموفق بوده؛ علت قطع ارتباط مشخص نیست'};
  if(data.stage==='browser')return {channel:'browser',diagnosis:data.reason==='unexpected_html'?'پاسخ یا محتوای HTML به‌جای داده مورد انتظار؛ مسیر API و کش بررسی شود':data.reason==='unexpected_end'?'پاسخ یا کد ناقص؛ انتقال و نسخه فایل بررسی شود':data.reason==='invalid_json'?'پردازش JSON ناموفق؛ پاسخ API بررسی شود':'خطای اجرای کد در مرورگر'};
  return {channel:'application',diagnosis:'خطای برنامه یا وابستگی آن؛ برای تعیین علت به کد اصلی و زمان رخداد مراجعه کنید'};
}
export function cleanIncident(raw = {}) {
  const status = Number(raw.status);
  const route = String(raw.route || '/').split(/[?#]/)[0]
    .replace(/https?:\/\/[^/]+/g, '').replace(/[^a-zA-Z0-9_./:-]/g, '_')
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id').slice(0, 180);
  return { source: ['server', 'upload', 'browser', 'api'].includes(raw.source) ? raw.source : 'browser',
    stage: token(raw.stage), code: token(raw.code), route,
    status: Number.isInteger(status) && status >= 0 && status <= 599 ? status : 0,
    dependency: raw.dependency==='database'?'database':'', providerRequestId: token(raw.providerRequestId, 120), userId: token(raw.userId),
    labId:scopeUuid(raw.labId),photographerId:scopeUuid(raw.photographerId),
    fileId:scopeUuid(raw.fileId),
    reference: token(raw.reference, 40), revision: token(raw.revision, 100), clientRevision: token(raw.clientRevision,100),
    reason:['unexpected_html','unexpected_end','invalid_json','unexpected_token','invalid_character','syntax_unknown'].includes(raw.reason)?raw.reason:'',
    asset:/^(?:index-[A-Za-z0-9_.-]+|photobridge-[A-Za-z0-9_.-]+)\.js$/.test(String(raw.asset||''))?token(raw.asset,140):'',
    line:Number.isSafeInteger(raw.line)&&raw.line>=0&&raw.line<=10000000?raw.line:0,
    column:Number.isSafeInteger(raw.column)&&raw.column>=0&&raw.column<=10000000?raw.column:0,
    online:typeof raw.online==='boolean'?raw.online:null };
}
export function createErrorMonitor({ directory, alert, shouldAlert = () => true, now = Date.now, cooldown = 600000, maxAlerts = 6, persistExternal, log = console }) {
  const incidents = new Map(), rate = new Map();
  let writes = Promise.resolve(), ready, alertTimes = [], activeAlert = false, draining = false;
  const pending = new Map(), external = new Map();
  let syncing = false, localFailed = false, lastLocalFailureLog = -Infinity;
  directory=path.resolve(directory);
  const file = path.join(directory, 'incidents.jsonl');
  async function load() {
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });
    try {
      const lines = [];for(const name of [file+'.previous',file]){try{lines.push(...(await fs.readFile(name,'utf8')).split('\n').slice(-2001));}catch(e){if(e.code!=='ENOENT')throw e;}}
      for (const line of lines) { try { const row = JSON.parse(line); if (/^PB-[A-F0-9]{16}$/.test(row.id)) {incidents.set(row.fingerprint, row); external.set(row.id,row);} } catch {} }
      while (incidents.size > 500) incidents.delete(incidents.keys().next().value);
      while (external.size > 500)external.delete(external.keys().next().value);
      alertTimes = [...incidents.values()].map(r=>r.alertAttemptAt||0).filter(t=>now()-t<3600000);
    } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  ready = load().catch(e => { log.error('[error-monitor] storage unavailable', e.code || 'write_failed'); });
  function allow(key) {
    const at = now(), item = rate.get(key);
    if (!item || at - item.at > 60000) { rate.delete(key); rate.set(key, { at, count: 1 }); }
    else if (++item.count > 20) return false;
    while (rate.size > 2000) rate.delete(rate.keys().next().value);
    return true;
  }
  function persist(row) {
    if(row){
      pending.set(row.fingerprint, row);
      external.delete(row.id);external.set(row.id,row);
      while(external.size>500)external.delete(external.keys().next().value);
    }
    if (draining) return;
    draining = true;
    writes = writes.then(async () => {
      await ready;
      while (pending.size) {
        const rows = [...pending.entries()];
        await fs.mkdir(directory, { recursive: true, mode: 0o700 });
        let stat; try { stat = await fs.stat(file); } catch (e) { if(e.code!=='ENOENT') throw e; }
        if (stat?.size > 4 * 1024 * 1024) {
          await fs.rename(file, file + '.previous').catch(e => { if (e.code !== 'ENOENT') throw e; });
        }
        const payload=rows.map(([,row])=>JSON.stringify(row)).join('\n')+'\n';
        try { await fs.appendFile(file,payload,{mode:0o600}); }
        catch(e) { if(e.code!=='ENOENT')throw e;
          await fs.mkdir(directory,{recursive:true,mode:0o700});
          await fs.appendFile(file,payload,{mode:0o600});
        }
        localFailed=false;
        for(const [key,saved] of rows)if(pending.get(key)===saved)pending.delete(key);
      }
    }).catch(e => { localFailed=true; if(now()-lastLocalFailureLog>=60000){lastLocalFailureLog=now();log.error('[error-monitor] persistence failed',e.code||'write_failed');} }).finally(()=>{draining=false;});
  }
  function maybeAlert(row) {
    // Non-actionable client/network errors are still counted but never consume
    // the limited paid-SMS budget or block real download incidents.
    if(!shouldAlert(row)){
      if(row.alertState!=='suppressed'){
        row.alertState='suppressed'; row.alertError='not_actionable';
        persist({ ...row });
      }
      return;
    }
    const at = now(); alertTimes = alertTimes.filter(t => at - t < 3600000);
    // One SMS attempt per incident fingerprint in this runtime; the DB guard
    // blocks replays after process restarts or across Liara instances.
    if (['sent','suppressed','failed','pending'].includes(row.alertState) || activeAlert || (row.alertAttemptAt && at - row.alertAttemptAt < cooldown) || alertTimes.length >= maxAlerts) return;
    row.alertAttemptAt = at; row.alertState = 'pending'; activeAlert = true; alertTimes.push(at); persist({ ...row });
    Promise.resolve().then(() => alert({ ...row })).then(outcome => {
      row.alertState = outcome?.state === 'suppressed' ? 'suppressed' : 'sent';
      row.alertSentAt = now();
      if(outcome?.reason) row.alertError=token(outcome.reason);
    }, e => { row.alertState = 'failed'; row.alertError = token(e?.code || e?.message || 'sms_failed');
      log.error('[error-monitor] SMS failed', row.id, row.alertError);
    }).finally(() => { activeAlert = false; persist({ ...row }); });
  }
  async function record(raw) {
    await ready;
    const data = cleanIncident(raw), at = now();
    // Client supplied IDs cannot select or modify another user's incident.
    let fingerprint = createHash('sha256').update(JSON.stringify([data.source, data.stage, data.code, data.status, data.route, data.labId, data.photographerId, ...(data.stage==='browser'?[data.reason,data.asset,data.line,data.column]:[])])).digest('hex').slice(0, 24);
    const correlated=data.reference&&[...incidents.values()].find(r=>(r.references||[]).includes(data.reference)&&(!r.userId||!data.userId||r.userId===data.userId)&&(!r.labId||!data.labId||r.labId===data.labId));
    if(correlated)fingerprint=correlated.fingerprint;
    let row = incidents.get(fingerprint);
    if (!row) {
      row = { ...data, ...classifyIncident(data), id: 'PB-' + randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase(), fingerprint, firstAt: at, lastAt: at, count: 0, alertState: 'queued' };
      incidents.delete(fingerprint); incidents.set(fingerprint, row);
    }
    row.lastAt = at; if(!correlated)row.count++; if(data.online!==null)row.online=data.online;
    if(data.userId)row.userId=data.userId;
    if(data.labId)row.labId=data.labId;
    if(data.photographerId)row.photographerId=data.photographerId;
    if(data.fileId)row.fileId=data.fileId;
    row.references = [...new Set([...(row.references||[]),data.reference].filter(Boolean))].slice(-20);
    while (incidents.size > 500) incidents.delete(incidents.keys().next().value);
    persist({ ...row });
    log.error('[PhotoBridge incident]', JSON.stringify({ ...row }));
    maybeAlert(row);
    return row.id;
  }
  async function sync() {
    if (!persistExternal || syncing) return;
    syncing=true;
    try { await ready; for(const [id,row] of [...external]) {await persistExternal(row);if(external.get(id)===row)external.delete(id); if(localFailed&&pending.get(row.fingerprint)===row)pending.delete(row.fingerprint);} }
    catch(e) { log.error('[error-monitor] database mirror pending', token(e?.code||'database_unavailable')); }
    finally { syncing=false; }
  }
  const mirror=setInterval(()=>{if(pending.size&&!draining)persist();void sync();},15000);mirror.unref?.();
  const retry = setInterval(() => { for (const row of incidents.values()) if (row.alertState === 'queued' && now() - row.lastAt < 86400000) maybeAlert(row); }, 60000);
  retry.unref?.();
  return { record, allow, async list() { await ready; return [...incidents.values()].sort((a,b) => b.lastAt-a.lastAt).slice(0,200).map(r=>({...r})); },
    async flush() { await ready; await writes; }, sync, close() { clearInterval(retry); clearInterval(mirror); } };
}
