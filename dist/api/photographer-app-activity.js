// Account-scoped usage observations, not proof of installation or uninstall.
const validVersion = /^[0-9]+(?:\.[0-9]+){1,3}$/;
export function activitySignal(body, userAgent) {
  const ua = String(userAgent || '');
  const winApp = /\bPhotoBridgePhotographerDesktop\/([0-9]+(?:\.[0-9]+){1,3})(?:\s|$)/i.exec(ua);
  const android = /\bAndroid\b/i.test(ua);
  const windows = /\bWindows\b/i.test(ua) || !!winApp;
  const platform = body?.platform;
  const event = body?.event;
  if (platform !== 'android' && platform !== 'windows') return null;
  if (event === 'download_requested') {
    if (platform === 'android' ? !android : !windows) return null;
    // The web link was selected; this does not assert a completed download.
    return { platform, event, version: null };
  }
  if (event !== 'used') return null;
  if (platform === 'windows') return winApp ? { platform, event, version: winApp[1] } : null;
  // Android's native bridge is detected by the site script in the app WebView.
  // This is a client-reported observation, not an attestation.
  if (!android || body?.nativeBridge !== true) return null;
  return { platform, event, version: null };
}
export async function recordAppActivity(pool, userId, signal) {
  const used = signal.event === 'used';
  const version = signal.version && validVersion.test(signal.version) ? signal.version : null;
  await pool.query(`
    INSERT INTO photographer_app_activity
      (user_id, platform, first_used_at, last_used_at, last_version, download_requested_at)
    SELECT u.id, $2, CASE WHEN $3::boolean THEN now() END, CASE WHEN $3::boolean THEN now() END,
      CASE WHEN $3::boolean THEN $4::text END, CASE WHEN NOT $3::boolean THEN now() END
    FROM users u JOIN photographer_profiles pp ON pp.user_id=u.id
    WHERE u.id=$1 AND u.active=true AND u.photographer_enabled=true AND u.account_deleted_at IS NULL
    ON CONFLICT (user_id, platform) DO UPDATE SET
      first_used_at=coalesce(photographer_app_activity.first_used_at, EXCLUDED.first_used_at),
      last_used_at=coalesce(EXCLUDED.last_used_at, photographer_app_activity.last_used_at),
      last_version=coalesce(EXCLUDED.last_version, photographer_app_activity.last_version),
      download_requested_at=coalesce(EXCLUDED.download_requested_at, photographer_app_activity.download_requested_at)
    WHERE ($3::boolean AND (photographer_app_activity.last_used_at IS NULL
      OR photographer_app_activity.last_used_at < now()-interval '15 minutes'
      OR ($4::text IS NOT NULL AND photographer_app_activity.last_version IS DISTINCT FROM $4::text)))
      OR (NOT $3::boolean AND (photographer_app_activity.download_requested_at IS NULL
      OR photographer_app_activity.download_requested_at < now()-interval '1 minute'))`,
    [userId, signal.platform, used, version]);
}
export const adminActivityQuery = `SELECT u.id,coalesce(nullif(pp.studio_name,''),u.name) name,u.mobile,
  u.photographer_enabled active,
  jsonb_build_object('first_used_at',an.first_used_at,'last_used_at',an.last_used_at,
    'last_version',an.last_version,'download_requested_at',an.download_requested_at) android,
  jsonb_build_object('first_used_at',wi.first_used_at,'last_used_at',wi.last_used_at,
    'last_version',wi.last_version,'download_requested_at',wi.download_requested_at) windows
  FROM users u JOIN photographer_profiles pp ON pp.user_id=u.id
  LEFT JOIN photographer_app_activity an ON an.user_id=u.id AND an.platform='android'
  LEFT JOIN photographer_app_activity wi ON wi.user_id=u.id AND wi.platform='windows'
  WHERE u.account_deleted_at IS NULL ORDER BY u.photographer_enabled DESC, name, u.mobile NULLS LAST, u.id`;
export async function handlePhotographerAppActivity({ req, res, url, a, pool, bodyJson, sendJson, portal, impersonating, requireRole }) {
  if (url.pathname === '/api/customer/app-activity' && req.method === 'POST') {
    if (!a || portal !== 'photographer' || a.labRole !== 'customer' || impersonating) {
      sendJson(res, 403, {error:'forbidden'}); return true;
    }
    let body;
    try { body = await bodyJson(req, 2048); } catch { sendJson(res,400,{error:'invalid_activity'}); return true; }
    const signal = activitySignal(body, req.headers['user-agent']);
    if (!signal) { sendJson(res,400,{error:'invalid_activity'}); return true; }
    try {
      await recordAppActivity(pool, a.userId, signal);
      sendJson(res,200,{ok:true});
    } catch { sendJson(res,503,{error:'app_activity_unavailable'}); }
    return true;
  }
  if (url.pathname === '/api/admin/photographer-app-activity' && req.method === 'GET') {
    if (portal !== 'admin' || !requireRole(a,'platform_admin') || impersonating) {
      sendJson(res,403,{error:'forbidden'}); return true;
    }
    try {
      const q = await pool.query(adminActivityQuery);
      sendJson(res,200,{photographers:q.rows});
    } catch { sendJson(res,503,{error:'app_activity_unavailable'}); }
    return true;
  }
  return false;
}
