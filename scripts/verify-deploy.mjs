// This repository ships a prebuilt deploy payload, not the original web sources.
// Historical version-specific source assertions are retained in verify-deploy-legacy.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function assert(ok, message) {
  if (!ok) throw new Error(`[PhotoBridge Deploy] ${message}`);
}
// Keep the original payload-presence guards; resolve the active bundle below.
const required = [
  'dist/web/index.html',
  'dist/web/assets/index-UIRefine-v586.css',
  'dist/web/photobridge-workflow-guides-v572.js',
  'dist/web/photobridge-public-design-v583.js',
  'dist/web/photobridge-public-design-v584.js',
  'dist/web/photobridge-public-design-v650.js',
  'dist/web/photobridge-public-nav-v581.js',
  'dist/web/photobridge-public-nav-v599.js',
  'dist/web/photobridge-public-nav-v625.js',
  'dist/web/photobridge-design-ratings-v657.js',
  'dist/web/photobridge-v662-fixes.css',
  'dist/web/photobridge-mobile-design-flow-v650.js',
  'dist/web/photobridge-public-nav-v599.js',
  'dist/api/server.js',
  'dist/api/faceDetectorWorker.js',
  'dist/api/stage4CompositeWorker.js',
  'scripts/migrate.mjs',
  'migrations/109_ai_retouch_durable_queue.sql',
  'migrations/110_kindergarten_general_wallet_bridge.sql',
  'migrations/111_public_design_orders.sql',
  'migrations/112_public_retouch_accounts_retention.sql',
  'migrations/122_platform_maintenance_mode.sql',
  'migrations/123_photographer_identity_relationship_isolation.sql',
  'migrations/124_equipment_store_sales.sql',
  'migrations/125_equipment_catalog_categories_models.sql',
  'migrations/126_album_design_template_ratings.sql',
  'migrations/128_equipment_sofia_demo_refresh.sql',
  'migrations/129_album_design_like_totals.sql',
  'migrations/131_equipment_sofia_demo_catalog_v2.sql',
  'scripts/ensure-sofia-demo.sql',
  'dist/web/photobridge-design-coming-soon-v664.js',
  'dist/web/photobridge-admin-maintenance-v636.js',
  'dist/web/photobridge-admin-maintenance-v640.js',
  'dist/web/photobridge-admin-album-v641.js',
  'dist/web/photobridge-admin-album-v645.js',
  'dist/web/photobridge-album-design-ui-v645.js',
  'dist/web/photobridge-admin-album-v646.js',
  'dist/web/photobridge-album-design-ui-v646.js',
  'dist/web/photobridge-maintenance-watch-v636.js',
  'dist/web/photobridge-retouch-v583.js',
  'dist/web/photobridge-retouch-v588.js',
  'dist/web/photobridge-retouch-v591.js',
  'dist/web/photobridge-retouch-v595.js',
  'dist/web/photobridge-retouch-v595.js',
  'dist/web/retouch-account.html',
  'dist/web/photobridge-runtime-v711.js',
  'dist/web/photobridge-mobile-header-v711.css',
  'dist/web/photobridge-push-v728.js',
  'migrations/134_web_push_notifications.sql'
];
for (const file of required) assert(fs.existsSync(file), `Required deployment payload missing: ${file}`);
const web = path.resolve('dist/web');
const html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
assert(pkg.name === 'photobridge-liara-deploy-lite', 'Unexpected deployment package');
assert(pkg.photobridgeDeployBuild, 'Deployment build identity missing');
const modules = [...html.matchAll(/<script\b[^>]*>/gi)]
  .map(m => m[0]).filter(tag => /\btype=["']module["']/i.test(tag));
assert(modules.length === 1, 'Expected exactly one main module');
const moduleSrc = modules[0].match(/\bsrc=["']([^"']+)["']/i)?.[1];
assert(moduleSrc?.startsWith('/assets/index-') && /[?&]v=[^&]+/.test(moduleSrc), 'Main module must use a versioned local asset');

const assets = new Set();
for (const match of html.matchAll(/<(script|link)\b[^>]*>/gi)) {
  const tag = match[0];
  const ref = tag.match(/\b(?:src|href)=["']([^"']+)["']/i)?.[1];
  if (!ref || !ref.startsWith('/') || ref.startsWith('//')) continue;
  const relative = decodeURIComponent(ref.split(/[?#]/)[0]).replace(/^\//, '');
  const file = path.resolve(web, relative);
  assert(file.startsWith(web + path.sep), `Asset escapes web root: ${ref}`);
  assert(fs.existsSync(file) && fs.statSync(file).isFile(), `Missing mounted asset: ${ref}`);
  assert(fs.statSync(file).size > 0, `Empty mounted asset: ${ref}`);
  assets.add(file);
}
assert(assets.has(path.resolve(web, moduleSrc.split('?')[0].slice(1))), 'Main module not verified');
assert([...assets].some(f => f.endsWith('.css')), 'No mounted stylesheet');

// Check shipped JavaScript syntax, including current overlays rather than an unused old bundle.
for (const file of [...assets].filter(f => f.endsWith('.js')).concat([
  'dist/api/server.js', 'dist/api/faceDetectorWorker.js', 'dist/api/stage4CompositeWorker.js',
  'scripts/migrate.mjs', 'scripts/prune-onnx-platforms.mjs'
])) {
  const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  assert(check.status === 0, `Invalid JavaScript ${file}: ${check.stderr || check.error || ''}`);
}
const server = fs.readFileSync('dist/api/server.js', 'utf8');
for (const route of ['/api/health', '/api/lab/desktop-ui-manifest', '/api/lab/desktop-installer']) {
  assert(server.includes(route), `Deployment route missing: ${route}`);
}
const inviteUi = fs.readFileSync('dist/web/photobridge-v904r98-invite-stable.js', 'utf8');
assert(html.includes('/photobridge-v904r98-invite-stable.js?v=r1417'), 'Rental invite UI must use the current cache-busted release');
assert(html.includes('pbInviteContextRetry') && !html.includes('remove(\'pbR100F7InviteBootPending\'),6500'), 'Invite registration must stay gated until account lookup completes');
for (const marker of ['contextReady:false', 'state.contextReady=true', 'acceptSignupContext(await res.json())', 'showContextRetry()', 'addEventListener(\'click\'', 'birthJalali']) {
  assert(inviteUi.includes(marker), `Rental invite registration guard missing: ${marker}`);
}
assert(inviteUi.includes('const legacyCards=') && inviteUi.includes('if(box)box.remove();'), 'Existing account invite must not show duplicate stored-profile cards');
assert(server.includes('photographer_rental_membership_exists') && server.includes("rm.role='photographer'"), 'Existing rental photographer memberships must resolve to existing accounts');
for (const marker of ['Entering a mobile while creating an آفیش is a pre-registration.', 'await equipmentRentalEnsurePhotographerLink(db, shopId, identity.id);', 'name:Boolean(x.pre_registered)&&!x.office_preregistration_name&&String(x.mobile||\'\').trim()?String(x.mobile):x.name']) {
  assert(server.includes(marker), `Rental office pre-registration missing: ${marker}`);
}
assert(server.includes('A store-side pre-registration alone is not a PhotoBridge') && server.includes('photographer_invite_redeemed') && server.includes('existing.photographer_invite_redeemed'), 'Existing invite members and mobile-only pre-registrations must use their respective forms');
for (const file of ['dist/api/equipment-rental-book.html', 'dist/api/equipment-rental-portal.html',
  'migrations/151_equipment_complete_camera_photo_bank_v837.sql', 'migrations/2210_store_office_preregistration.sql', 'scripts/ensure-sofia-demo.sql']) {
  assert(fs.existsSync(file), `Required deployment payload missing: ${file}`);
}
const docker = fs.readFileSync('Dockerfile', 'utf8');
// Verify isolated dependency preparation, deterministic installer packaging and final runtime assembly.
const stages = docker.split(/^FROM /m).slice(1);
assert(stages.length===4, 'Expected exactly four isolated Docker stages');
const [depsStage,installerStage,buildStage,runtimeStage]=stages;
assert(/ AS deps\n/.test(depsStage) && depsStage.includes('node scripts/prune-onnx-platforms.mjs'), 'Native runtime must be prepared in the cached dependency stage');
assert(!/^COPY (?:dist|DEPLOY_REVISION|\.)/m.test(depsStage), 'Application changes must not invalidate dependency preparation');
assert(/ AS store-installer\n/.test(installerStage) && !installerStage.includes('DEPLOY_REVISION.txt') && !/^COPY \. /m.test(installerStage), 'Fallback installer stage must be independent from application changes');
assert(buildStage.startsWith('deps AS build\n') && /^COPY \. \.\/$/m.test(buildStage) && buildStage.includes('node scripts/liara-build-supervisor.cjs') && buildStage.includes('node scripts/prepare-r2358-slim-runtime.mjs'), 'Disposable build stage must prepare and validate application assets');
assert(runtimeStage.startsWith('deps AS runtime\n'), 'Runtime must inherit verified dependency layers, not application build layers');
const copies=runtimeStage.split('\n').filter(line=>line.startsWith('COPY '));
assert(copies.length===2 && copies[0]==='COPY --from=store-installer /app/dist/web/downloads/store-desktop/ ./dist/web/downloads/store-desktop/' && copies[1]==='COPY --from=build /runtime/ ./', 'Runtime must copy immutable installers first, then only the verified clean runtime payload');
assert(docker.match(/^COPY \. \.\/$/gm)?.length===1 && !runtimeStage.includes('liara-build-supervisor'), 'Full application context must enter only the disposable build stage');
const dockerIgnore=fs.readFileSync('.dockerignore','utf8');
assert(dockerIgnore.split('\n').includes('**'), 'Whole-context COPY requires a default-deny build context');
for(const required of ['!package.json','!.npmrc','!DEPLOY_REVISION.txt','!dist/**','!migrations/**','!scripts/**','!apps/web/public/**','!apps/store-desktop/desktop-overlay.js','!apps/lab-desktop/desktop-overlay.js'])assert(dockerIgnore.split('\n').includes(required), `Required build context allowlist missing: ${required}`);
console.log(`[PhotoBridge Deploy] ${pkg.photobridgeDeployBuild}: ${assets.size} mounted assets, JavaScript syntax, runtime routes and deployment payload verified.`);
