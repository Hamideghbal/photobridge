import fs from 'node:fs';
import path from 'node:path';
import { deduplicateOnnxRuntime } from './deduplicate-onnx-runtime.mjs';


// Emit the exact stage name before execution so truncated Liara logs still
// identify the last attempted patch. Re-throw on failures; never hide exit codes.
let completedDeploySteps = 0;
async function deployStep(specifier, runExport = false) {
  const started = Date.now();
  console.log(`[PhotoBridge Docker build] START ${specifier}`);
  try {
    const stage = await import(specifier);
    // Some patch modules expose run() for direct execution and safe test imports.
    if (runExport) {
      if (typeof stage.run !== 'function') throw new Error(`Missing run() export: ${specifier}`);
      await stage.run();
    }
  } catch (error) {
    console.error(`[PhotoBridge Docker build] FAIL ${specifier} after ${Date.now() - started}ms`);
    console.error(error?.stack || error);
    throw error;
  }
  console.log(`[PhotoBridge Docker build] OK ${specifier} (${Date.now() - started}ms)`);
  // In the Liara worker, ESM modules and large patched assets accumulate over
  // 100+ stages. Opportunistic GC keeps peak memory lower without changing
  // file output or weakening any regression tests.
  if (global.gc && ++completedDeploySteps % 8 === 0) global.gc();
}

// R89: expose the npm jsQR browser bundle as a first-party static asset for mobile equipment scanning.
try {
  const jsqrSrc = path.join('node_modules','jsqr','dist','jsQR.js');
  const jsqrDst = path.join('dist','web','vendor-jsqr-1.4.0.js');
  if (fs.existsSync(jsqrSrc)) {
    fs.mkdirSync(path.dirname(jsqrDst), { recursive:true });
    fs.copyFileSync(jsqrSrc, jsqrDst);
    console.log('[PhotoBridge Liara Fast Build] local jsQR scanner asset prepared.');
  } else {
    console.warn('[PhotoBridge Liara Fast Build] jsQR package asset not present before build; npm install must provide jsqr@1.4.0.');
  }
} catch (e) {
  console.warn(`[PhotoBridge Liara Fast Build] jsQR vendor copy skipped: ${String(e?.message || e)}`);
}

const required = [
  'dist/web/storefront.html',
  'dist/web/storefront.js',
  'dist/web/storefront.css',
  'dist/web/photobridge-r1207-frame-catalog.js',
  'dist/web/assets/photobridge-handover-vazirmatn.woff2',
  'dist/api/server.js',
  'dist/api/faceDetectorWorker.js',
  'dist/api/stage4CompositeWorker.js',
  'dist/web/index.html',
  'dist/web/assets/index-UIRefine-v586.css',
  'scripts/migrate.mjs',
  'migrations/142_photographer_gallery_renewals.sql',
  'migrations/143_equipment_global_catalog_gallery.sql',
  'migrations/145_equipment_store_model_catalog.sql',
  'migrations/146_equipment_preset_image_bank.sql',
  'migrations/147_equipment_preset_image_bank_repair.sql',
  'migrations/148_equipment_preset_image_bank_v833.sql',
  'migrations/149_equipment_preset_image_bank_v835.sql',
  'migrations/150_equipment_lens_photo_bank_v836.sql',
  'migrations/151_equipment_complete_camera_photo_bank_v837.sql'
];
for (const file of required) {
  if (!fs.existsSync(file)) {
    console.error(`[PhotoBridge Liara Fast Build] missing ${file}`);
    process.exit(2);
  }
}
const html = fs.readFileSync('dist/web/index.html','utf8');
const moduleSrc = html.match(/<script[^>]*type=[\"']module[\"'][^>]*src=[\"']([^\"']+)[\"'][^>]*>/i)?.[1]
  || html.match(/<script[^>]*src=[\"']([^\"']*\/assets\/index-[^\"']+\.js[^\"']*)[\"'][^>]*type=[\"']module[\"'][^>]*>/i)?.[1];
if (!moduleSrc) {
  console.error('[PhotoBridge Liara Fast Build] main module script missing from dist/web/index.html');
  process.exit(3);
}
const modulePath = moduleSrc.split('?')[0].replace(/^\//, '');
const moduleFile = path.join('dist/web', modulePath);
if (!fs.existsSync(moduleFile)) {
  console.error(`[PhotoBridge Liara Fast Build] main module file missing: ${moduleFile}`);
  process.exit(3);
}
for (const marker of [
  '/assets/index-UIRefine-v586.css',
  '/photobridge-v795-runtime-fix.js?v=795',
  '/photobridge-v795-runtime-fix.css?v=795'
]) {
  if (!html.includes(marker)) {
    console.error(`[PhotoBridge Liara Fast Build] index marker missing: ${marker}`);
    process.exit(3);
  }
}
console.log(`[PhotoBridge Liara Fast Build] main bundle accepted: ${moduleSrc}`);

deduplicateOnnxRuntime();

console.log('[PhotoBridge Liara Fast Build] R100 prebuilt dist accepted; mobile blue chrome + lean desktop UI regeneration.');

// Fail fast if a regression test pins an obsolete release token; this guard
// used to fail much later after most UI patch stages had already run.
console.log('[PhotoBridge Docker build] START deployment revision compatibility tests');
const {execFileSync: checkRevisionCompat} = await import('node:child_process');
checkRevisionCompat(process.execPath, ['--test','scripts/test-r1350-deploy-revision-compat.cjs'], {stdio:'inherit'});
console.log('[PhotoBridge Docker build] OK deployment revision compatibility tests');



await deployStep("./enable-r1094-windows-print-handovers.mjs");
await deployStep("./enable-r1087-commitment-autoprint.mjs");
await deployStep("./remove-r1092-legacy-windows-alert-panel.mjs");
await deployStep("./fix-r1093-inventory-visibility.mjs");
await deployStep("./enable-r1095-customer-rental-stock-modes.mjs");
await deployStep("./enable-r1095-stock-mode-ui.mjs");
await deployStep("./enable-r1096-photographer-store-ui.mjs");
await deployStep("./enable-r1097-store-readability.mjs");
await deployStep("./enable-r1098-stock-privacy.mjs");
await deployStep("./enable-r1099-photographer-tabs.mjs");
await deployStep("./enable-r1105-lab-origin-release.mjs");
await deployStep("./enable-r1106-test-account-visibility.mjs");
await deployStep("./enable-r1106-mobile-store-panel.mjs");
await deployStep("./enable-r1108-gallery-trial.mjs");
await deployStep("./enable-r1109-gallery-lifetime.mjs");
await deployStep("./enable-r1112-gallery-single-form.mjs");
await deployStep("./enable-r1113-gallery-text-dialogs.mjs");
await deployStep("./enable-r1118-lab-finance.mjs");
await deployStep("./enable-r1119-mobile-chat.mjs");
await deployStep("./enable-r1120-gallery-controls.mjs");
await deployStep("./enable-r1121-print-orders.mjs");
await deployStep("./enable-r1124-photographer-desktop-header.mjs");
await deployStep("./enable-r1138-primary-lab-intake.mjs");
await deployStep("./enable-r1142-intake-copies-customer.mjs");
await deployStep("./enable-r1143-folder-storage.mjs");
await deployStep("./enable-r1148-lab-profile-image.mjs");
await deployStep("./enable-r1147-lab-admin-header.mjs");
await deployStep("./enable-r1151-lab-mobile-print-navigation.mjs");
await deployStep("./enable-r1152-gallery-layout-prices.mjs");
await deployStep("./enable-r1155-gallery-pinned-filters.mjs");
await deployStep("./enable-r1158-gallery-compact-cards.mjs");
await deployStep("./prepare-store-desktop-ui.mjs");
await deployStep("./prepare-lab-desktop-ui.mjs");
await deployStep("./reassemble-r1091-store-installer.mjs");
await deployStep("./create-r1092-windows-installer-zip.mjs");
await deployStep("./enable-r1132-final-assets.mjs");
await deployStep("./enable-r1159-gallery-intro-cards.mjs");
await deployStep("./enable-r1160-gallery-card-actions.mjs");
await deployStep("./enable-r1162-gallery-header-delete.mjs");
await deployStep("./enable-r1163-photographer-gallery-header.mjs");
await deployStep("./enable-r1164-gallery-tariff-photos.mjs");
await deployStep("./enable-r1176-lab-finance.mjs");
await deployStep("./enable-r1177-lab-settings-finance.mjs");
await deployStep("./enable-r1178-release.mjs");
await deployStep("./enable-r1179-lab-walkin-invoice-view.mjs");
await deployStep("./enable-r1180-lab-order-details.mjs");
await deployStep("./enable-r1181-server.mjs");
await deployStep("./enable-r1181-lab-photo-controls.mjs");
await deployStep("./enable-r1182-lab-file-availability.mjs");
await deployStep("./enable-r1182-lab-download-client.mjs");
await deployStep("./enable-r1183-lab-direct-stream.mjs");
await deployStep("./enable-r1183-lab-image-ui.mjs");
await deployStep("./enable-r1183-finalize.mjs");
await deployStep("./enable-r1184-lab-walkin-album.mjs");
await deployStep("./enable-r1184-finalize.mjs");
await deployStep("./enable-r1185-lab-desktop-statement-layout.mjs");
await deployStep("./enable-r1186-lab-walkin-button.mjs");
await deployStep("./enable-r1187-photo-tab-jitter.mjs");
await deployStep("./enable-r1188-lab-browser-tabs.mjs");
await deployStep("./enable-r1189-lab-queue-stability.mjs");
await deployStep("./enable-r1190-desktop-tab-speed.mjs");
await deployStep("./enable-r1192-mobile-pwa-tabs.mjs");
await deployStep("./enable-r1193-photographer-stable-tabs.mjs");
await deployStep("./enable-r1194-gallery-create-dialog.mjs");
await deployStep("./enable-r1195-gallery-create-compact.mjs");
await deployStep("./enable-r1196-gallery-field-align.mjs");
await deployStep("./enable-r1197-gallery-create-four-fields.mjs");
await deployStep("./enable-r1201-lab-controls.mjs");
await deployStep("./enable-r1202-lab-invoice-preview-counters.mjs");



await deployStep("./enable-r1208-frame-palette.mjs");
await deployStep("./generate-r1222-brand-icons.mjs");
await deployStep("./enable-r1250-store-order-sms.mjs");
await deployStep("./enable-r1252-frame-customer-layout.mjs");

await deployStep("./enable-r1267-lab-site.mjs");

await deployStep("./enable-r1268-equipment-site.mjs");

await deployStep("./enable-r1269-equipment-navigation.mjs");

await deployStep("./enable-r1270-equipment-pages.mjs");

await deployStep("./enable-r1271-equipment-collections.mjs");

await deployStep("./enable-r1272-site-typography.mjs");

await deployStep("./enable-r1273-text-editor.mjs");

await deployStep("./enable-r1274-equipment-layout.mjs");

await deployStep("./enable-r1275-site-position.mjs");

await deployStep("./enable-r1276-equipment-reviews.mjs");

await deployStep("./enable-r1284-original-launch.mjs");

await deployStep("./enable-r1291-lab-manual-customer-accounts.mjs");


await deployStep("./enable-r1296-lab-settings.mjs");

await deployStep("./enable-r1297-lab-settings-speed.mjs");

await deployStep("./enable-r1298-lab-header-navigation.mjs");

await deployStep("./enable-r1299-lab-initial-debt.mjs");

await deployStep("./enable-r1301-lab-site-general.mjs");
await deployStep("./enable-r1302-mobile-login.mjs");

// R1990: fail at an explicit preflight if the legacy R1307 writer cannot patch
// this version of the live desktop chrome. This test runs independently of Actions.
console.log('[PhotoBridge Docker build] START R1990 desktop model 2 / R1307 compatibility test');
const { execFileSync: runR1990 } = await import('node:child_process');
runR1990(process.execPath,['--test','scripts/test-r1990-r1307-model2-build-compat.cjs'],{stdio:'inherit'});
console.log('[PhotoBridge Docker build] OK R1990 preflight');

await deployStep("./enable-r1307-desktop-print-controls.mjs");

await deployStep("./enable-r1308-finance-and-entry.mjs");

await deployStep("./enable-r1309-single-desktop-header.mjs");

await deployStep("./enable-r1310-gallery-mobile-layout.mjs");


await deployStep("./enable-r1311-panel-session-refresh.mjs");

// R1314 runs after session reset; a failing regression test blocks the Docker image.
await deployStep("./enable-r1314-print-workspace.mjs");
console.log("[PhotoBridge Docker build] START R1314 regression tests");
const { execFileSync: runR1314 } = await import("node:child_process");
runR1314(process.execPath, ["--test", "scripts/test-r1314-print-workspace.cjs"], { stdio: "inherit" });
console.log("[PhotoBridge Docker build] OK R1314 regression tests");

// Keep the scroll/header fix after R1314 and block an invalid production payload.
await deployStep("./enable-r1315-print-scroll-and-lab-header.mjs");
console.log("[PhotoBridge Docker build] START R1315 regression tests");
runR1314(process.execPath, ["--test", "scripts/test-r1315-print-scroll-and-lab-header.cjs"], { stdio: "inherit" });
console.log("[PhotoBridge Docker build] OK R1315 regression tests");

// R1316: wait for both Print controls before revealing the second header row.
await deployStep("./enable-r1316-atomic-print-scroll.mjs");
console.log("[PhotoBridge Docker build] START R1316 regression tests");
runR1314(process.execPath, ["--test", "scripts/test-r1316-atomic-print-scroll.cjs"], { stdio: "inherit" });
console.log("[PhotoBridge Docker build] OK R1316 regression tests");

// R1317: use measured viewport bounds and settle Lab readiness on actual content.
await deployStep("./enable-r1317-print-viewport-fast-lab.mjs");
console.log("[PhotoBridge Docker build] START R1317 regression tests");
runR1314(process.execPath, ["--test", "scripts/test-r1317-print-viewport-fast-lab.cjs"], { stdio: "inherit" });
console.log("[PhotoBridge Docker build] OK R1317 regression tests");


// Safe rollback: Liara v1765-v1768 failed after this stage was introduced.
// Keep R1312 source untouched for isolated diagnosis; retain working R1311 output.
console.log('[PhotoBridge Docker build] R1312 temporarily disabled; retaining R1311 desktop panels.');

await deployStep("./enable-r1318-photographer-gallery.mjs");

await deployStep("./enable-r1322-mobile-print-cards.mjs");

await deployStep("./enable-r1325-desktop-avatar-print-grid.mjs");

await deployStep("./enable-r1326-archive-preview.mjs");

await deployStep("./refresh-r1328-lab-desktop-manifest.mjs");
console.log("[R1328] START gallery / invite regression tests");
runR1314(process.execPath, ["--test", "scripts/test-r1328-gallery-invite.cjs"], { stdio: "inherit" });
console.log("[R1328] OK gallery / invite regression tests");

await deployStep("./enable-r1330-home-gallery-polish.mjs");

await deployStep("./enable-r1331-gallery-retouch-sms.mjs");

await deployStep("./enable-r1332-gallery-cards-brand.mjs");

await deployStep("./enable-r1335-retouch-optional-note.mjs");

await deployStep("./enable-r1336-gallery-feedback.mjs");

await deployStep("./enable-r1337-retouch-refresh.mjs");

await deployStep("./enable-r1334-login-width.mjs");

await deployStep("./enable-r1337-gallery-retouch-refresh.mjs");
await deployStep("./enable-r1338-retouch-upload-progress.mjs");
await deployStep("./enable-r1340-retouch-correction-only.mjs");
console.log("[R1337] START gallery retouch upload regression tests");
runR1314(process.execPath, ["--test", "scripts/test-r1337-gallery-retouch-refresh.cjs"], { stdio: "inherit" });
console.log("[R1337] OK gallery retouch upload regression tests");
console.log("[R1338] START retouch progress regression tests");
runR1314(process.execPath, ["--test", "scripts/test-r1338-retouch-upload-progress.cjs"], { stdio: "inherit" });
console.log("[R1338] OK retouch progress regression tests");

console.log("[R1340] START correction-only retouch UI tests");
runR1314(process.execPath, ["--test", "scripts/test-r1340-retouch-correction-only.cjs"], { stdio: "inherit" });
console.log("[R1340] OK correction-only retouch UI tests");

await deployStep("./enable-r1341-compact-retouch-cards.mjs");

await deployStep("./enable-r1344-gallery-create-pricing.mjs");

// Generate fresh OS-owned PWA branding AFTER the last mobile UI patch,
// BEFORE the final Lab UI snapshot. No duplicate HTML splash and no changes
// to the desktop Electron icon.
await deployStep("./enable-r1359-mobile-blue-launch.mjs");
console.log("[R1359] START mobile PWA blue brand regression tests");
runR1314(process.execPath, ["--test", "scripts/test-r1359-mobile-blue-launch.cjs", "scripts/test-r1222-mobile-brand.cjs"], { stdio: "inherit", env: { ...process.env, PB_TEST_PWA_REVISION: "r1359" } });
console.log("[R1359] OK mobile PWA blue brand regression tests");
await deployStep("./enable-r1361-mobile-startup-caption.mjs");
console.log("[R1361] START readable mobile launch tests");
runR1314(process.execPath, ["--test", "scripts/test-r1361-mobile-startup-caption.cjs"], { stdio: "inherit" });
console.log("[R1361] OK readable mobile launch tests");

// Native Lab UI stays unobstructed. Run the minimal overlay regression
// BEFORE regenerating the final website UI package consumed by Windows.
console.log("[PhotoBridge Docker build] START R1356 quiet Lab overlay tests");
runR1314(process.execPath, ["--test", "scripts/test-r1356-lab-overlay-minimal.cjs"], { stdio: "inherit" });
console.log("[PhotoBridge Docker build] OK R1356 quiet Lab overlay tests");

// The R1328 manifest refresh runs BEFORE the late R1330–R1344 UI patches.
// Rebuild the LAB payload at the very end; otherwise Windows downloads
// a valid but OLD snapshot while the website shows the new layout.
// The same module was imported earlier in this Node process. ESM caches it by
// module URL, so importing the identical specifier a second time is a NO-OP.
// Use a distinct module URL to force regenerating the final, patched web UI.
// R1363 must run after older Lab CSS patches and before the final Windows UI snapshot.
await deployStep("./enable-r1363-lab-queue.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1363-single-order-alarm.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1364-lab-tabs.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1364-lab-tabs.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1365-lab-options.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1365-lab-options.cjs", "scripts/test-r1369-installer-upload.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1367-admin-grants.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1367-admin-grants.cjs", "scripts/test-r1368-menu-build.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1367-intake-invoice-sms.mjs");
await deployStep("./enable-r1370-installer-zip.mjs");
await deployStep("./enable-r1372-third-header.mjs");
await deployStep("./enable-r1373-installer-domains.mjs");
await deployStep("./enable-r1374-domain-payment.mjs");
await deployStep("./enable-r1376-invite-actions.mjs");
await deployStep("./enable-r1377-domain-gateway.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1377-domain-gateway.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1376-invite-actions.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1374-domain-orders.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1373-installer-domains.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1372-third-header.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1370-installer-zip.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1367-intake-invoice-sms.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1378-lab-fixes.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1378-lab-fixes.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1379-album-matrix.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1379-album-matrix.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1380-flat-album-editor.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1380-album-editor.cjs", "scripts/test-r1381-inline-menu.cjs", "scripts/test-r1382-compact-colors.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1383-album-images.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1383-album-images.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1384-album-galleries.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1384-album-galleries.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1385-album-save.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1385-album-save.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1386-storage-target.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1386-storage-target.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1389-storage-feedback.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1390-folder-picker.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1390-folder-picker.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1388-lab-expiry.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1388-lab-expiry.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1391-lab-existing-account.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1391-lab-existing-account.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1393-shared-account.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1393-shared-account.cjs", "scripts/test-r1393-reset-guard.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1394-collaboration-feedback.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1394-collaboration-feedback.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1395-storage-pair.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1395-storage-pair.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1396-alert-spacing.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1396-alert-spacing.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1397-notice-flow.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1397-notice-flow.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1398-cooperation-notifications.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1398-cooperation-alerts.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1399-cooperation-state.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1399-cooperation-state.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1400-print-chooser-refresh.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1400-print-chooser.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1400-quick-reply.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1402-chat-voice.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1402-chat-voice.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1403-independent-lab-roles.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1403-build.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1404-chat-style.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1405-chat-picker.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1405-chat-picker.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1406-lab-chat.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1406-lab-chat.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1407-chat-behavior.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1407-chat-behavior.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1409-active-lab-chat.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1409-active-lab-chat.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1410-invite-flow.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1410-invite-flow.cjs"], { stdio: "inherit" });
runR1314(process.execPath, ["--test", "scripts/test-r1411-existing-invite.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1418-finance-presentation.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1418-finance-presentation.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1419-finance-footer.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1419-finance-footer.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1420-payment-list.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1420-payment-list.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1421-finance-toolbar.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1421-finance-toolbar.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1423-finance-bars.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1423-finance-bars.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1425-finance-second-row.mjs");
await deployStep("./enable-r1427-invoice-customer.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1427-invoice-customer.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1428-finance-header.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1428-finance-header.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1429-header-order.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1429-header-order.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1430-finance-alignment.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1430-finance-alignment.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1431-finance-documents.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1431-finance-documents.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1433-header-settling.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1433-header-settling.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1434-album-guidance.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1434-album-guidance.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1435-finance-row-actions.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1435-finance-row-actions.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1436-settings-invites.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1436-settings-invites.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1437-finance-details.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1437-finance-details.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1438-photographer-controls.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1438-photographer-controls.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1439-finance-toolbar-parity.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1439-finance-toolbar-parity.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1440-storage-layout.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1440-storage-layout.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1441-photographer-cards.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1441-photographer-cards.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1442-store-finance.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1442-store-finance.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1443-lab-layout-polish.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1443-lab-layout-polish.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1444-order-labels-settlement.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1444-order-labels-settlement.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1445-lab-wallet-pending.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1445-lab-wallet-pending.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1446-lab-wallet-prereg-subscription.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1446-lab-wallet-prereg-subscription.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1445-download-repair.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1445-download-repair.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1450-download-workflow.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1450-download-workflow.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1451-retention-storage-archive.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1451-retention-storage-archive.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1452-retention-archive-ui.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1452-retention-archive-ui.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1453-browser-folder-help.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1453-browser-folder-help.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1454-admin-album-samples.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1454-admin-album-samples.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1455-visible-gallery-recovery.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1455-visible-gallery-recovery.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1457-contained-album-gallery.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1457-contained-album-gallery.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1458-photographer-print-toolbar.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1458-photographer-print-toolbar.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1459-print-lab-context.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1459-print-lab-context.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1460-photographer-third-header.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1460-photographer-third-header.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1461-print-navigation.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1461-print-navigation.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1462-print-actions.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1462-print-actions.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1463-photographer-header-finish.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1463-photographer-header-finish.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1464-photographer-album-layout.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1464-photographer-album-layout.cjs"], { stdio: "inherit" });
await deployStep("./enable-r1465-lab-manual-live.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1465-lab-manual-live.cjs"], {stdio:"inherit"});
await deployStep("./enable-r1466-intake-move.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1466-intake-move.cjs"], {stdio:"inherit"});
await deployStep("./enable-r1467-lab-switch-intake.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1467-lab-switch-intake.cjs"], {stdio:"inherit"});
await deployStep("./enable-r1468-intake-file-actions.mjs");
await deployStep("./enable-r1469-intake-native-errors.mjs");
await deployStep("./enable-r1470-native-intake.mjs");
await deployStep("./enable-r1471-app-updates.mjs");
await deployStep("./enable-r1472-live-finance.mjs");
await deployStep("./enable-r1498-manual-paper-identity.mjs");
runR1314(process.execPath,["--test","scripts/test-r1498-manual-paper-identity.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1473-debt-modal.mjs");
await deployStep("./enable-r1475-installed-download.mjs");
await deployStep("./enable-r1476-shared-alerts.mjs");
await deployStep("./enable-r1477-lab-notices.mjs");
await deployStep("./enable-r1478-entry-startup.mjs");
runR1314(process.execPath,["--test","scripts/test-r1478-entry-startup.cjs"],{stdio:"inherit"});
runR1314(process.execPath,["--test","scripts/test-r1477-lab-notices.cjs"],{stdio:"inherit"});
runR1314(process.execPath,["--test","scripts/test-r1476-shared-alerts.cjs"],{stdio:"inherit"});
runR1314(process.execPath,["--test","scripts/test-r1475-installed-download.cjs"],{stdio:"inherit"});
runR1314(process.execPath,["--test","scripts/test-r1473-debt-modal.cjs"],{stdio:"inherit"});
runR1314(process.execPath,["--test","scripts/test-r1472-live-finance.cjs"],{stdio:"inherit"});
runR1314(process.execPath,["--test","scripts/test-r1471-app-updates.cjs"],{stdio:"inherit"});
runR1314(process.execPath,["--test","scripts/test-r1470-intake-sources.cjs"],{stdio:"inherit"});
runR1314(process.execPath, ["--test", "scripts/test-r1468-intake-file-actions.cjs"], {stdio:"inherit"});
await deployStep("./enable-r1479-approved-launch.mjs");
runR1314(process.execPath,["--test","scripts/test-r1479-approved-launch.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1480-launch-icon.mjs");
runR1314(process.execPath,["--test","scripts/test-r1480-launch-icon.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1481-icon-insets.mjs");
runR1314(process.execPath,["--test","scripts/test-r1481-icon-insets.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1499-lab-desktop-invoice-errors.mjs");
runR1314(process.execPath,["--test","scripts/test-r1499-lab-desktop-invoice-errors.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1500-lab-intake-quantity-web.mjs");
runR1314(process.execPath,["--test","scripts/test-r1500-lab-intake-quantity-web.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1501-lab-intake-parity.mjs");
runR1314(process.execPath,["--test","scripts/test-r1501-lab-intake-parity.cjs"],{stdio:"inherit"});
// Per-photo copy/move controls are shared by the website and frozen desktop UI.
await deployStep("./enable-r1504-per-photo-copy-move.mjs");
runR1314(process.execPath,["--test","scripts/test-r1504-per-photo-copy-move.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1502-web-intake-card-layout.mjs");
runR1314(process.execPath,["--test","scripts/test-r1502-web-intake-card-layout.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1515-intake-retry-confirmation.mjs");
runR1314(process.execPath,["--test","scripts/test-r1515-intake-retry-confirmation.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1520-live-status.mjs");
runR1314(process.execPath,["--test","scripts/test-r1520-live-status.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1528-contained-intake.mjs");
await deployStep("./enable-r1468-offline-policy.mjs");
runR1314(process.execPath,["--test","scripts/test-r1468-offline-policy.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1529-document-tags.mjs");
// Bundle the font before publishing the verified Windows hot-update snapshot.
await deployStep("./enable-r1533-local-ui-font.mjs");
await deployStep("./prepare-lab-desktop-ui.mjs?final-after-r1344");
await deployStep("./verify-lab-desktop-ui-freshness.mjs");

// Admin preview layout is website-only and runs after the frozen Windows UI snapshot.
await deployStep("./enable-r1503-admin-preview-layout.mjs");
runR1314(process.execPath,["--test","scripts/test-r1503-admin-preview-layout.cjs"],{stdio:"inherit"});

// Serve the manifest's actual immutable-by-hash bytes, never SEO-mutated HTML
// or year-long cached fixed-name images. This patch is a build-time transform
// of the shipped server and does not touch data, sync state, or auth.
await deployStep("./enable-r1351-lab-ui-exact-byte-serving.mjs");
console.log("[PhotoBridge Docker build] START R1354 patch-on-import regression tests");
runR1314(process.execPath, ["--test", "scripts/test-r1354-lab-ui-patch-import.cjs"], { stdio: "inherit" });
console.log("[PhotoBridge Docker build] OK R1354 patch-on-import regression tests");
console.log("[PhotoBridge Docker build] START R1351 lab UI wire-byte integrity tests");
runR1314(process.execPath, ["--test", "scripts/test-r1351-lab-ui-exact-byte-serving.cjs"], { stdio: "inherit" });
console.log("[PhotoBridge Docker build] OK R1351 lab UI wire-byte integrity tests");
// Phone-only interface ships AFTER the Windows/Lab UI snapshot and byte-integrity checks.
// This ensures existing Electron/Windows layout and UI packages remain unchanged.
await deployStep("./enable-r1448-lab-phone-nav.mjs");
runR1314(process.execPath, ["--test", "scripts/test-r1448-lab-phone-nav.cjs"], { stdio: "inherit" });












// R1482 replaces the old phone dock after all immutable desktop snapshots.
await deployStep("./enable-r1482-lab-mobile.mjs");
runR1314(process.execPath,["--test","scripts/test-r1482-lab-mobile.cjs"],{stdio:"inherit"});

// Public phone refinements only; do not alter or rebuild the frozen Windows UI.
await deployStep("./enable-r1483-lab-mobile.mjs");
runR1314(process.execPath,["--test","scripts/test-r1483-lab-mobile.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1484-mobile-taps.mjs");
runR1314(process.execPath,["--test","scripts/test-r1484-mobile-taps.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1485-mobile-finance.mjs");
runR1314(process.execPath,["--test","scripts/test-r1485-mobile-finance.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1486-mobile-calendar.mjs");
runR1314(process.execPath,["--test","scripts/test-r1486-mobile-calendar.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1487-mobile-pickers.mjs");
runR1314(process.execPath,["--test","scripts/test-r1487-mobile-pickers.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1488-phone-finance.mjs");
runR1314(process.execPath,["--test","scripts/test-r1488-phone-finance.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1489-unified-phone-picker.mjs");
runR1314(process.execPath,["--test","scripts/test-r1489-unified-phone-picker.cjs"],{stdio:"inherit"});

// Additional lab-phone-only archive and tariff layout; Windows UI snapshots remain frozen.
await deployStep("./enable-r1490-mobile-archive-settings.mjs");
runR1314(process.execPath,["--test","scripts/test-r1490-mobile-archive-settings.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1491-mobile-archive-action-grid.mjs");
runR1314(process.execPath,["--test","scripts/test-r1491-mobile-archive-action-grid.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1492-lab-phone-readable-records.mjs");
runR1314(process.execPath,["--test","scripts/test-r1492-lab-phone-readable-records.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1493-mobile-session-resume.mjs");
runR1314(process.execPath,["--test","scripts/test-r1493-mobile-session-resume.cjs"],{stdio:"inherit"});

await deployStep("./enable-r1494-lab-phone-settings.mjs");
runR1314(process.execPath,["--test","scripts/test-r1494-lab-phone-settings.cjs"],{stdio:"inherit"});
 
// R1530: WEBSITE ONLY. Apply after the immutable Windows UI snapshot and all phone overlays.
// A verified download must advance from the receipt's current order revision, never the stale card.
await deployStep("./enable-r1530-site-download-transition.mjs");
runR1314(process.execPath,["--test","scripts/test-r1530-site-download-transition.cjs"],{stdio:"inherit"});

// R1531: website-only ready invoice preconditions; Windows UI snapshot remains unchanged.
await deployStep("./enable-r1531-site-ready-invoice.mjs");
runR1314(process.execPath,["--test","scripts/test-r1531-site-ready-invoice.cjs"],{stdio:"inherit"});

// R1532: website startup only; leave both desktop UI snapshots untouched.
await deployStep("./enable-r1532-lab-header-first-paint.mjs");
runR1314(process.execPath,["--test","scripts/test-r1532-lab-header-first-paint.cjs"],{stdio:"inherit"});

runR1314(process.execPath,["--test","scripts/test-r1533-local-ui-font.cjs"],{stdio:"inherit"});

// Login security is server-side; native clients use the same authenticated login API.
await deployStep("./enable-r1534-lab-login-security.mjs");
runR1314(process.execPath,["--test","scripts/test-r1534-lab-login-security.cjs"],{stdio:"inherit"});

// Mobile SMS autofill and browser-only expired-session navigation.
await deployStep("./enable-r1535-mobile-otp-session.mjs");
runR1314(process.execPath,["--test","scripts/test-r1535-mobile-otp-session.cjs"],{stdio:"inherit"});

// Browser signup/login/reset password eyes and authentic PhotoBridge logo fallback.
await deployStep("./enable-r1536-password-eye-brand.mjs");
runR1314(process.execPath,["--test","scripts/test-r1536-password-eye-brand.cjs"],{stdio:"inherit"});

// R1537: website-only conditional migration UX and one-password OTP security page.
// Runs after frozen Windows installer/UI snapshots and R1536 verification.
await deployStep("./enable-r1537-conditional-sync-security.mjs");
runR1314(process.execPath,["--test","scripts/test-r1537-conditional-sync-security.cjs","scripts/test-r1534-lab-login-security.cjs"],{stdio:"inherit"});

// R1538: single password visibility control plus targeted native lab login refresh.
await deployStep("./enable-r1538-one-toggle-native-login.mjs");
runR1314(process.execPath,["--test","scripts/test-r1538-one-toggle-native-login.cjs"],{stdio:"inherit"});

// R1539: lab tariff catalog types and per-size prices, after frozen native UI release.
await deployStep("./enable-r1539-paper-binding-catalog.mjs");
await deployStep("./enable-r1539-paper-binding-ui.mjs");
runR1314(process.execPath,["--test","scripts/test-r1539-paper-binding-catalog.cjs"],{stdio:"inherit"});

// R1539: order-safe binding model selected before album size and paper.
await deployStep("./enable-r1539-album-binding-server.mjs");
await deployStep("./enable-r1539-photographer-album-binding-ui.mjs");
await deployStep("./enable-r1539-album-binding-display.mjs");
runR1314(process.execPath,["--test","scripts/test-r1539-photographer-album-binding.cjs"],{stdio:"inherit"});

// R1540: Windows lab customer-free navigation, local cleanup, binding removal,
// scroll-aligned tariffs and visible opening-debt amount.
await deployStep("./enable-r1540-lab-fixes.mjs");
runR1314(process.execPath,["--test","scripts/test-r1540-lab-fixes.cjs"],{stdio:"inherit"});

// R1541: aligned catalog columns and compact binding controls for site and native hot updates.
await deployStep("./enable-r1541-tariff-columns.mjs");
runR1314(process.execPath,["--test","scripts/test-r1541-tariff-columns.cjs"],{stdio:"inherit"});

// R1542: override the complete desktop shell and avoid cached customer handlers.
await deployStep('./enable-r1542-native-tariffs.mjs');

// R1543: usable native catalog dialogs, archive confirmation and customer details.
await deployStep('./enable-r1543-lab-dialogs.mjs');

// R1544: keep native account projections from suppressing the opening-debt editor.
await deployStep('./enable-r1544-opening-debt-status.mjs');

// R1545: local photo verification belongs to print, not later invoice/delivery.
await deployStep('./enable-r1545-downloaded-order-delete.mjs');
await deployStep('./enable-r1545-print-only-verification.mjs');

// R1546: native shared orders retain local identities after server import.
await deployStep('./enable-r1546-mapped-order-invoice.mjs');

// R1547: confirmed ready orders switch immediately; PDF is a non-blocking follow-up.
// Delivered to browser and Windows Lab UI hot-update package with integrity checks.
await deployStep("./enable-r1547-invoice-download-fast-ready.mjs");
runR1314(process.execPath,["--test","scripts/test-r1547-invoice-download-fast-ready.cjs"],{stdio:"inherit"});

// R1548: Windows Lab only; do not change website navigation or authentication.
await deployStep("./enable-r1548-native-navigation.mjs");
runR1314(process.execPath,["--test","scripts/test-r1548-native-navigation.cjs"],{stdio:"inherit"});

// R1549: remove Lab login home link and enter browser editor through normal Lab sign-in.
await deployStep('./enable-r1549-lab-login-site-editor.mjs');
runR1314(process.execPath,['--test','scripts/test-r1549-lab-login-site-editor.cjs'],{stdio:'inherit'});

// R1550: bind local file access to each order, independently of the new default root.
await deployStep('./enable-r1550-order-storage.mjs');
runR1314(process.execPath,['--test','scripts/test-r1550-order-storage.cjs'],{stdio:'inherit'});

// R1551: expose the existing binding catalog in manual album intake too.
await deployStep('./enable-r1551-walkin-album-binding.mjs');

// R1552: archive day order follows registration time, newest at the top.
await deployStep('./enable-r1552-archive-newest-first.mjs');
runR1314(process.execPath,['--test','scripts/test-r1552-archive-newest-first.cjs'],{stdio:'inherit'});

// R1563: stable discount seal and live Windows intake preregistration/SMS.
await deployStep('./enable-r1563-intake-discount.mjs');

// R1564: selectable plans, order SMS accounting and browser archive recovery.
await deployStep('./enable-r1564-subscription-browser-recovery.mjs');


await deployStep('./enable-r1565-archive-sms-labels.mjs');

runR1314(process.execPath,['--test','scripts/test-r1564-core.cjs'],{stdio:'inherit'});

await deployStep('./enable-r1566-archive-revision.mjs');
runR1314(process.execPath,['--test','scripts/test-r1566-archive-revision.cjs'],{stdio:'inherit'});

// R1567: native-only feature menu and measured low-end UI work reduction.
await deployStep('./enable-r1567-native-performance.mjs');
runR1314(process.execPath,['--test','scripts/test-r1567-native-requests.cjs'],{stdio:'inherit'});

// R1568: guarded invoice-before-print and automatic verified downloads, OFF by default.
// A newer native host is required before any silent thermal print can be enabled.
await deployStep('./enable-r1568-auto-processing.mjs');
runR1314(process.execPath,['--test','scripts/test-r1568-auto-processing.cjs'],{stdio:'inherit'});

// R1569: reduce manual intake request fan-out and finance first-panel loading.
// Atomic batch file metadata (no photo upload), bounded hashing and aggregated balances.
await deployStep('./enable-r1569-lab-performance.mjs');
runR1314(process.execPath,['--test','scripts/test-r1569-lab-performance.mjs'],{stdio:'inherit'});

// R1570: make the R1568 Lab automation setting immediately discoverable.
await deployStep('./enable-r1570-automation-entry.mjs');
runR1314(process.execPath,['--test','scripts/test-r1570-automation-entry.cjs'],{stdio:'inherit'});

// R1571: Chrome 109 / Windows 7 conventional photo copy picker and safe Move guard.
await deployStep('./enable-r1571-win7-photo-picker.mjs');
runR1314(process.execPath,['--test','scripts/test-r1571-win7-photo-picker.cjs'],{stdio:'inherit'});

// R1572: stable finance refresh and General settings placement for automation/backup.
await deployStep('./enable-r1572-finance-general.mjs');
runR1314(process.execPath,['--test','scripts/test-r1572-finance-general.cjs'],{stdio:'inherit'});





await deployStep('./enable-r1573-native-backup.mjs');
runR1314(process.execPath,['--test','scripts/test-r1573-native-backup.cjs'],{stdio:'inherit'});

await deployStep('./enable-r1574-native-first-layout.mjs');
runR1314(process.execPath,['--test','scripts/test-r1574-native-first-layout.cjs'],{stdio:'inherit'});

await deployStep('./enable-r1575-download-invoice.mjs');

await deployStep('./enable-r1576-pricing-backup.mjs');

await deployStep('./enable-r1577-price-resume.mjs');
runR1314(process.execPath,['--test','scripts/test-r1577-price-resume.cjs'],{stdio:'inherit'});

await deployStep('./enable-r1578-queue-transfer.mjs');

await deployStep('./enable-r1580-stage-feedback.mjs');

await deployStep('./enable-r1581-download-feedback.mjs');

await deployStep('./enable-r1582-download-reason.mjs');

await deployStep('./enable-r1583-download-retry.mjs');

await deployStep('./enable-r1584-price-increase.mjs');

runR1314(process.execPath,['--test','scripts/test-r1584-price-increase.cjs'],{stdio:'inherit'});

await deployStep('./enable-r1585-preview-photographers.mjs');

await deployStep('./enable-r1586-opening-debt-history.mjs');

// R1587: print-only experimental upload pool. Strictly after latest R1586 changes.
// Benchmarks are synthetic; live storage performance remains to be measured.
await deployStep('./enable-r1587-print-upload-pool.mjs');
runR1314(process.execPath,['--test','scripts/test-r1587-print-pool.cjs'],{
  stdio:'inherit',env:{...process.env,PB1587_VERIFY_BUNDLE:'1'}
});

// R1588: retain three parallel PUTs; serialize and retry only safe JPEG
// confirmation requests on transient gateway failures.
await deployStep('./enable-r1588-print-completion.mjs');
runR1314(process.execPath,['--test','scripts/test-r1588-print-completion.cjs'],{
  stdio:'inherit',env:{...process.env,PB1588_VERIFY_BUNDLE:'1'}
});

// R1590: desktop photographer layout only; injected AFTER all existing CSS patches.
await deployStep('./enable-r1590-photographer-desktop-card-fit.mjs');
runR1314(process.execPath,['--test','scripts/test-r1590-photographer-desktop-card-fit.cjs'],{stdio:'inherit'});

// R1591: four separated desktop print-card zones; the title is hidden and the two
// central sections are centered between dividers. Mobile and album cards unchanged.
await deployStep('./enable-r1591-desktop-print-four-section.mjs');
runR1314(process.execPath,['--test','scripts/test-r1591-desktop-print-four-section.cjs'],{stdio:'inherit'});

// R1592: demonstrate status-based card-to-tab flight in the photographer desktop.
// Movement is presentation-only; the active tab does not change automatically.
await deployStep('./enable-r1592-photographer-order-fly.mjs');
runR1314(process.execPath,['--test','scripts/test-r1592-photographer-order-fly.cjs'],{stdio:'inherit'});


// R1592: visually fly orders to their next tab on real status updates.
// Never auto-switch the active photographer tab and never change server status.
await deployStep('./enable-r1592-photographer-order-fly.mjs');
runR1314(process.execPath,['--test','scripts/test-r1592-photographer-order-fly.cjs'],{stdio:'inherit'});







// R1596 hotfix: disable the experimental R1593-R1595 Lab card flight and
// its core-bundle stage overrides. Prioritize the last known usable Lab UI.
// Do not restore these patches until the Windows blank-screen fault is verified.
console.log('[R1596] Experimental Lab card-flight overlay/JS stage patches disabled');
runR1314(process.execPath,['--test','scripts/test-r1596-lab-startup-rollback.cjs'],{stdio:'inherit'});

// R1597: display the verified-download confirmation immediately after server
// receipt, BEFORE slow invoice continuation and queue refresh. Invoice timing
// and the successful R1596 Windows startup rollback remain unchanged.
await deployStep('./enable-r1597-early-download-notice.mjs');
runR1314(process.execPath,['--test','scripts/test-r1597-early-download-notice.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1596-lab-startup-rollback.cjs'],{stdio:'inherit'});
 
// R1598: PWA role restoration and the Photographer phone invoice dock ONLY.
// Do not modify the native Windows Lab bundle or restore the disabled card flight.
await deployStep('./enable-r1598-mobile-role-invoice-nav.mjs');
runR1314(process.execPath,['--test','scripts/test-r1598-mobile-role-invoice-nav.cjs'],{stdio:'inherit'});

// R1599: website/PWA role isolation and explicit crop confirmation only.
// The Windows Lab UI snapshot and retired Lab flight remain unchanged.
await deployStep('./enable-r1599-mobile-crop-nav.mjs');
runR1314(process.execPath,['--test','scripts/test-r1599-mobile-crop-nav.cjs'],{
 stdio:'inherit',env:{...process.env,PB1599_VERIFY_BUNDLE:'1'}
});


await deployStep('./enable-r1602-photographer-upload-orders.mjs');

await deployStep('./enable-r1603-lab-pricing-stage.mjs');

await deployStep('./enable-r1604-photo-editor.mjs');

await deployStep('./enable-r1605-photo-mobile-polish.mjs');

await deployStep('./enable-r1606-gallery-startup.mjs');

await deployStep('./enable-r1607-embedded-mobile-dock.mjs');

await deployStep('./enable-r1608-chassis-compact-orders.mjs');

// R1610: lab archive header cleanup, inline customer discount and status-circle loader.
// Apply last, after the R1585 table and all native hot-update stages are present.
await deployStep('./enable-r1610-lab-ux.mjs');
runR1314(process.execPath,['--test','scripts/test-r1610-lab-ux.cjs'],{stdio:'inherit'});

// R1612: timeline circle stays in its original position while the inner ring
// animates; customer finance discount editing opens a top-layer dialog.
await deployStep('./enable-r1612-lab-spinner-discount-modal.mjs');
runR1314(process.execPath,['--test','scripts/test-r1612-lab-spinner-discount-modal.cjs'],{stdio:'inherit'});

// R1613: restore after-print invoice issuance following manual price entry,
// prevent Windows auto-reopen of old invoices, and animate status circles.
await deployStep('./enable-r1613-lab-invoice-ui.mjs');
// R1615: prevent optimizer-specific pricing callback shape from blocking Docker.
runR1314(process.execPath,['--test','scripts/test-r1615-pricing-build-anchor.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1613-lab-invoice-ui.cjs'],{stdio:'inherit'});


// Additive laboratory referral program; separate from photographer invitations.
await deployStep('./enable-lab-referral-program.mjs');
runR1314(process.execPath,['--test','scripts/test-lab-referral-build.cjs'],{stdio:'inherit'});

// Existing business accounts add roles only after SMS proof, without password changes.
await deployStep('./enable-signup-sms-identity.mjs');
// R1624: photographer temporary names, SMS-only lab referrals and dismissible expiry.
runR1314(process.execPath,['--test','scripts/test-r1624-invitations.cjs'],{stdio:'inherit'});
// R1625: prevent already-registered laboratory invitations and keep the copy/link and form controls aligned.
runR1314(process.execPath,['--test','scripts/test-r1625-invitations.cjs'],{stdio:'inherit'});
// R1626: single-row invite actions and automatic joined-recipient status.
runR1314(process.execPath,['--test','scripts/test-r1626-referral-invites.cjs'],{stdio:'inherit'});

// One shared invitation row in both website and existing Windows UI updates.
await deployStep('./enable-r1628-invite-row.mjs');

// Preserve customer navigation layout; show insufficient SMS credit in the existing wallet badge.
await deployStep('./enable-r1629-header-wallet.mjs');

// Prepare the reusable photographer invitation once and keep its copy action inside the field.
await deployStep('./enable-r1630-photographer-link.mjs');

// Desktop photographer finance navigation and read-only statement grouping fix.
await deployStep('./enable-r1631-desktop-finance.mjs');

// Successful ready/delivered moves exit the current queue without switching tabs.
await deployStep('./enable-r1631-order-exit.mjs');

// Dedicated photographer finance third header and lab-parity desktop navigation.
await deployStep('./enable-r1632-three-header.mjs');

// Match the photographer's Windows header text to the lab and right-align new print/album order actions.
await deployStep('./enable-r1633-photographer-header-actions.mjs');
runR1314(process.execPath,['--test','scripts/test-r1633-photographer-header-actions.cjs'],{stdio:'inherit'});

await deployStep('./enable-r1635-photographer-inline-settings.mjs');
// R1636: catch hidden iframe settings and broken native UI payloads in Docker builds.
runR1314(process.execPath,['--test','scripts/test-r1636-photographer-inline-settings.cjs'],{stdio:'inherit'});

// R1638: hide legacy settings navigation and align eight photographer invoice columns.
await deployStep('./enable-r1638-photographer-inner-settings-finance.mjs');
runR1314(process.execPath,['--test','scripts/test-r1638-photographer-inner-settings-finance.cjs'],{stdio:'inherit'});

// R1641: manual order submit avoids redundant copy-only disk hashing.
// The native invoice-progress dialog only offers retry/cancel after a failure.
await deployStep('./enable-r1641-lab-manual-speed-dialog.mjs');
runR1314(process.execPath,['--test','scripts/test-r1641-lab-manual-speed-dialog.cjs'],{stdio:'inherit'});

// R1643: lab manager can convert one unpaid pre-print order to ledger.
// Keep the photographer's default settlement and the invoice/payment ledger unchanged.
await deployStep('./enable-r1643-order-ledger.mjs');
runR1314(process.execPath,['--test','scripts/test-r1643-order-ledger.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1645-ledger-card-update-dialog.cjs'],{stdio:'inherit'});

// R1646: convert the photographer's settlement relationship in THIS lab,
// from the receipt/approval order itself. Never zero their invoices or payments.
await deployStep('./enable-r1646-photographer-ledger.mjs');
runR1314(process.execPath,['--test','scripts/test-r1646-photographer-ledger.cjs'],{stdio:'inherit'});

// R1648: keep photographer desktop invoice visible above its native chrome and
// stabilize print/finance tabs without changing any financial operations.
await deployStep('./enable-r1648-photographer-invoice-preview.mjs');
runR1314(process.execPath,['--test','scripts/test-r1648-photographer-invoice.cjs'],{stdio:'inherit'});

// R1649: album photographer card only. Keep photo-print layout unchanged.
await deployStep('./enable-r1649-photographer-album-card.mjs');
runR1314(process.execPath,['--test','scripts/test-r1649-photographer-album-card.cjs'],{stdio:'inherit'});

// R1652: restore photographer standalone settings scrolling, and make the
// photographer archive calendar the same readable size as the Lab archive.
await deployStep('./enable-r1652-photographer-settings-archive.mjs');
runR1314(process.execPath,['--test','scripts/test-r1652-photographer-settings-archive.cjs'],{stdio:'inherit'});

// R1655 SAFETY ROLLBACK: R1653 rewrote desktop click state and cached another
// settings iframe, breaking the print/album/archive/tariff mappings. Do NOT
// invoke R1653 or R1654. R1648's unsafe index-based click override is disabled
// in its installer; its R1651 standalone invoice-frame fallback remains.
await deployStep('./enable-r1655-restore-photographer-navigation.mjs');
runR1314(process.execPath,['--test','scripts/test-r1655-restore-photographer-navigation.cjs'],{stdio:'inherit'});

// R1657: remove redundant embedded photographer finance heading and center an only mobile Print/Album mode.
await deployStep('./enable-r1657-photographer-finance-mobile-tab.mjs');
runR1314(process.execPath,['--test','scripts/test-r1657-photographer-finance-mobile-tab.cjs'],{stdio:'inherit'});

// R1658: new-album photo sheets, compact resume notice, and no moving price sidebar.
await deployStep('./enable-r1658-album-compact-three-up.mjs');
runR1314(process.execPath,['--test','scripts/test-r1658-album-compact-three-up.cjs'],{stdio:'inherit'});

// R1659: first-paint mobile dock deduplication and desktop settings selected-state correction.
await deployStep('./enable-r1659-single-mobile-dock-settings-active.mjs');
runR1314(process.execPath,['--test','scripts/test-r1659-single-mobile-dock-settings-active.cjs'],{stdio:'inherit'});

// R1660: mobile Lab order number and small tablet single-column card header.
await deployStep('./enable-r1660-mobile-lab-order-number.mjs');
runR1314(process.execPath,['--test','scripts/test-r1660-mobile-lab-order-number.cjs'],{stdio:'inherit'});

// R1661: open push invoice inside the current photographer page, on phone and desktop.
await deployStep('./enable-r1661-photographer-invoice-overlay.mjs');
runR1314(process.execPath,['--test','scripts/test-r1661-photographer-invoice-overlay.cjs'],{stdio:'inherit'});

// R1662: desktop photographer Settings overlay closes before printing or navigation.
await deployStep('./enable-r1662-photographer-settings-return.mjs');
runR1314(process.execPath,['--test','scripts/test-r1662-photographer-settings-return.cjs'],{stdio:'inherit'});

// R1664: customer vs photographer local order folders, old pinned storage unchanged.
runR1314(process.execPath,['--test','scripts/test-r1664-storage-separation.cjs'],{stdio:'inherit'});

// R1665: bold monochrome thermal invoices for coworker and customer with party telephone.
await deployStep('./enable-r1665-thermal-invoice.mjs');
runR1314(process.execPath,['--test','scripts/test-r1665-thermal-invoice.cjs'],{stdio:'inherit'});

// R1674: direct customers get distinct receipts, A4/PDF, preview and identity.
await deployStep('./enable-r1674-direct-customer-invoice.mjs');
runR1314(process.execPath,['--test','scripts/test-r1674-direct-customer-invoice.cjs'],{stdio:'inherit'});

// R1666: HEIC/HEIF iPhone conversion and safe photo filenames.
await deployStep('./enable-r1666-iphone-heic-upload.mjs');
runR1314(process.execPath,['--test','scripts/test-r1666-iphone-heic-upload.cjs'],{stdio:'inherit'});

// R1682: direct-customer invoices must issue independently of photographer ledger flags.
// Keep the photographer after-print flow intact, block direct-customer Ready without invoice,
// and trigger native auto-download on fresh order-list responses.
await deployStep('./enable-r1682-direct-customer-order-flow.mjs');
runR1314(process.execPath,['--test','scripts/test-r1682-direct-customer-order-flow.cjs'],{stdio:'inherit'});
// R1687: update customer-only invoice routing in the last generated Windows and site bundles.
await deployStep('./enable-r1687-direct-customer-thermal.mjs');
runR1314(process.execPath,['--test','scripts/test-r1687-direct-customer-thermal.cjs'],{stdio:'inherit'});

// R1698: activate approved compact thermal receipt layout on site + native UI snapshot.
await deployStep('./enable-r1698-approved-receipts.mjs');
runR1314(process.execPath,['--test','scripts/test-r1698-approved-receipts.cjs'],{stdio:'inherit'});
// R1700: receipts explicitly identify the photographer; worker wakes when prior download ends.
runR1314(process.execPath,['--test','scripts/test-r1700-receipt-wake.cjs'],{stdio:'inherit'});
// R1705: distinguish verified laboratory member roles for actual photographer uploads.
runR1314(process.execPath,['--test','scripts/test-r1705-verified-receipt-role.cjs'],{stdio:'inherit'});

// R1711: image rotation and print-size frame orientation are independent in Lab Edit Photo.
await deployStep('./enable-r1711-independent-print-frame.mjs');
runR1314(process.execPath,['--test','scripts/test-r1711-independent-print-frame.cjs'],{stdio:'inherit'});

// R1712: HEIC first decoder, verified JPEG and accurate upload error phases.
await deployStep('./enable-r1712-heic-verified-conversion.mjs');
runR1314(process.execPath,['--test','scripts/test-r1712-heic-verified-conversion.cjs'],{stdio:'inherit'});

// R1714: decouple HEIC conversion from HTTP upload completion to avoid gateway 502.
await deployStep('./enable-r1714-async-upload-completion.mjs');
runR1314(process.execPath,['--test','scripts/test-r1714-async-upload-completion.cjs'],{stdio:'inherit'});

// R1720: web-mobile-only Print chooser visibility, lower polling and initial invitation tab.
// Run after desktop snapshots and all legacy patch stages; leave Windows UI untouched.
await deployStep('./enable-r1720-mobile-print-chooser.mjs');
runR1314(process.execPath,['--test','scripts/test-r1720-mobile-print-chooser.cjs'],{stdio:'inherit'});

// R1721: mobile-only initial navigation must not show Gallery then restart the app.
// Keep this AFTER R1720 and all Windows UI snapshots.
await deployStep('./enable-r1721-mobile-first-entry.mjs');
runR1314(process.execPath,['--test','scripts/test-r1721-mobile-first-entry.cjs'],{stdio:'inherit'});

// R1722: group the existing photographer Lab chooser by city only when the
// authorized directory spans multiple registered cities (mobile + desktop web).
// Apply after all older UI mutators, without altering the native Windows UI snapshot.
await deployStep('./enable-r1722-lab-city-grouping.mjs');
runR1314(process.execPath,['--test','scripts/test-r1722-lab-city-grouping.cjs'],{stdio:'inherit'});

// R1723: enforce EXACT uppercase HAMKAR/MOSHTARI names in final web + Lab
// Windows hot-update bundles and refresh the Windows manifest checksum.
// Repeat the R1132 regression test here: its old defer/duplicate boot error
// must never be reintroduced by later builds. GitHub Actions not required.
await deployStep('./verify-r1723-uppercase-storage.mjs');
runR1314(process.execPath,['--test','scripts/test-r1723-storage-and-build.cjs'],{stdio:'inherit'});

// R1725: an explicitly reselected Lab folder may have lost its local identity JSON.
// Verify native and browser UI recovery, and regenerate Windows UI cache/manifest.
await deployStep('./verify-r1725-deleted-marker.mjs');
runR1314(process.execPath,['--test','scripts/test-r1725-marker-recovery.cjs'],{stdio:'inherit'});

// R1726: after all native/UI packaging stages, enhance SITE mobile login only.
// Correct the earlier R1451 test assertion at source before this build reaches it.
await deployStep('./enable-r1726-mobile-login.mjs');
runR1314(process.execPath,['--test','scripts/test-r1726-mobile-login.cjs'],{stdio:'inherit'});

// R1727: site-mobile login visual refinement only: logo -> PhotoBridge -> Persian title.
// Keep the existing keyboard-safe top anchor, login behavior and installed-app banner.
await deployStep('./enable-r1727-mobile-login-header.mjs');
runR1314(process.execPath,['--test','scripts/test-r1727-mobile-login-header.cjs'],{stdio:'inherit'});

// R1749 EXPERIMENTAL: Windows-only native intake button placement; no R1740 UI/SMS patch.
await deployStep('./enable-r1749-native-intake-header-safe.mjs');
runR1314(process.execPath,['--test','scripts/test-r1749-native-intake-header-safe.cjs'],{stdio:'inherit'});

// R1751: CSS-only selected-photographer/account layout. No JS, native header or SMS rewrite.
await deployStep('./enable-r1751-intake-css-only.mjs');
runR1314(process.execPath,['--test','scripts/test-r1751-intake-css-only.cjs'],{stdio:'inherit'});


// R1752: edit the lab-specific temporary name on pending photographer cards.
// This runs after all historical bundle mutations and the native snapshot checksum pass.
await deployStep('./enable-r1752-pending-photographer-name.mjs');
runR1314(process.execPath,['--test','scripts/test-r1752-pending-photographer-name.cjs'],{stdio:'inherit'});

// R1753: reconcile cancelled orders in the live Lab and installed Windows queues.
await deployStep('./enable-r1753-deleted-orders-native-sync.mjs');
runR1314(process.execPath,['--test','scripts/test-r1753-deleted-orders-native-sync.cjs'],{stdio:'inherit'});

// R1763: after Windows snapshots, CSS-only iPhone/compact phone Print toolbar.
await deployStep('./enable-r1763-mobile-print-rows.mjs');
runR1314(process.execPath,['--test','scripts/test-r1763-mobile-print-rows.cjs'],{stdio:'inherit'});

// R1764: protect per-photo chassis choices and photographer mobile cards without touching labs.
runR1314(process.execPath,['--test','scripts/test-r1764-chassis-order-mobile.cjs'],{stdio:'inherit'});

// R1766: isolated customers page redesign and consent/date regression.
runR1314(process.execPath,['--test','scripts/test-r1766-crm-unified.cjs'],{stdio:'inherit'});
// Customer calendar, reminder opt-in and existing wallet refund contracts.
runR1314(process.execPath,['--test','features/customer-crm/customer-appointments.test.mjs','features/customer-crm/customer-calendar-wallet.test.mjs'],{stdio:'inherit'});

// R1767: single Customers tab switch shared by Photographer + Lab; after all legacy rewrites.
await deployStep('./enable-r1767-shared-customers-tabs.mjs');
runR1314(process.execPath,['--test','scripts/test-r1099-tab-settings.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1767-shared-customers-tabs.cjs'],{stdio:'inherit'});

// R1768: preserve existing account identity; repair display-only studio names
// for lab orders and invoice/finance views after all historical server rewrites.
await deployStep('./enable-r1768-invited-photographer-display.mjs');
runR1314(process.execPath,['--test','scripts/test-r1768-invited-photographer-display.cjs'],{stdio:'inherit'});

// R1769: per-Lab editable Latin aliases, then numbered order folders on all web/Windows snapshots.
// Run after all historical UI and server rewrites; preserve old on-disk order paths.
await deployStep('./enable-r1769-folder-alias.mjs');
await deployStep('./enable-r1769-order-folders.mjs');
runR1314(process.execPath,['--test','scripts/test-r1769-folder-alias.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1769-order-folders.cjs'],{stdio:'inherit'});
// R1770: verify the FINAL (post-all-mutations) print handlers in site and
// installed Windows UI, and protect against a no-guard print PATCH.
await deployStep('./verify-r1770-final-print-stage-guard.mjs');
runR1314(process.execPath,['--test','scripts/test-r1770-final-print-stage-guard.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','--test-reporter=spec','scripts/test-r1450-download-workflow.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1772-download-thermal.cjs'],{stdio:'inherit'});
// R1773: actual photo chassis options respect unlimited/partial stock; thermal items show only selected chassis.
runR1314(process.execPath,['--test','scripts/test-r1773-chassis-thermal.cjs'],{stdio:'inherit'});
// R1774: native PB R1710 PDF label uses a printTypeLabel/description snapshot;
// decorate invoice items at API read-time for both historic and fresh invoices.
await deployStep('./enable-r1774-thermal-native-chassis-description.mjs');
runR1314(process.execPath,['--test','scripts/test-r1774-native-thermal-chassis.cjs'],{stdio:'inherit'});
// R1775: final post-build Windows-only order detail/editor fixes and
// shared admin Customers visibility, with native update-manifest integrity.
await deployStep('./enable-r1775-native-order-edit-customers-visibility.mjs');
runR1314(process.execPath,['--test','scripts/test-r1775-native-headers-editors-customers.cjs'],{stdio:'inherit'});

// R1776: login password clearance after all previous login styles.
await deployStep('./enable-r1776-login-password-clearance.mjs');
runR1314(process.execPath,['--test','scripts/test-r1776-login-password-clearance.cjs'],{stdio:'inherit'});

// R1777: chassis/frame model catalogs for colleague and walk-in pricing, after all legacy UI patches.
await deployStep('./enable-r1777-chassis-frame-model-pricing.mjs');
runR1314(process.execPath,['--test','scripts/test-r1777-chassis-frame-models.cjs'],{stdio:'inherit'});
// R1778: photo filename S/F tags after final model selectors; native and site manifest refreshed.
await deployStep('./enable-r1778-photo-addon-filename-markers.mjs');
runR1314(process.execPath,['--test','scripts/test-r1778-photo-filename-markers.cjs'],{stdio:'inherit'});
// R1779: capture immutable chassis/frame model and frame colour at upload-time.
await deployStep('./enable-r1779-addon-selection-snapshot.mjs');
runR1314(process.execPath,['--test','scripts/test-r1779-addon-selection-snapshot.cjs'],{stdio:'inherit'});

// R1780: catalogue availability, immutable price snapshots, custom model invoice and no-paper orders.
await deployStep('./enable-r1780-model-selection-billing.mjs');
runR1314(process.execPath,['--test','scripts/test-r1780-model-price-invoice.cjs'],{stdio:'inherit'});

// R1781: after R1777/R1778 UI, wire photo-level model selectors for photographer and public customer.
await deployStep('./enable-r1781-photo-model-ui.mjs');
runR1314(process.execPath,['--test','scripts/test-r1781-model-order-ui.cjs'],{stdio:'inherit'});

// R1787 remains withheld: receipt/credit changes stay disabled; R1795 independently adds binding pricing modes.

// R1788: carry new chassis/frame tariff columns to Windows and fix once-per-model header actions.
await deployStep('./enable-r1788-tariff-native-icons-labels.mjs');
runR1314(process.execPath,['--test','scripts/test-r1788-tariff-native-icons-labels.cjs'],{stdio:'inherit'});

// R1789: physical inventory per model/size and aligned walk-in pricing grid on both platforms.
await deployStep('./enable-r1789-walkin-header-model-stock.mjs');
runR1314(process.execPath,['--test','scripts/test-r1789-walkin-header-model-stock.cjs'],{stdio:'inherit'});

// R1791: original frame image, Latin model names in files, single circle and compact chooser.
await deployStep('./enable-r1791-frame-latin-picker-polish.mjs');
runR1314(process.execPath,['--test','scripts/test-r1791-frame-latin-picker.cjs'],{stdio:'inherit'});

// R1792: exact customer tariff tracks, responsive model tags and group-only no-paper setting.
await deployStep('./enable-r1792-tariff-photo-options.mjs');
runR1314(process.execPath,['--test','scripts/test-r1792-tariff-photo-options.cjs'],{stdio:'inherit'});

// R1793: replace split customer tariff grids with one CSS grid and add independent no-photo products.
await deployStep('./enable-r1793-single-grid-standalone-addon.mjs');
runR1314(process.execPath,['--test','scripts/test-r1793-single-grid-standalone-addon.cjs'],{stdio:'inherit'});

// R1794: maintain physical model stock isolation at final order submission.
await deployStep('./enable-r1794-model-stock-transaction.mjs');
runR1314(process.execPath,['--test','scripts/test-r1794-model-stock-transaction.cjs'],{stdio:'inherit'});

// R1795: selectable separate/combined album binding prices after all legacy UI changes.
await deployStep('./enable-r1795-binding-pricing-modes.mjs');
runR1314(process.execPath,['--test','scripts/test-r1795-binding-pricing-modes.cjs'],{stdio:'inherit'});

// R1796: test the composed checkout route so stock rewrites cannot remove settlement locks.
runR1314(process.execPath,['--test','scripts/test-r1796-print-submit-terms.cjs'],{stdio:'inherit'});

// R1797: separate invoice fees, physical customer tariff columns and grouped opening debt.
await deployStep('./enable-r1797-invoice-tariff-debt.mjs');
runR1314(process.execPath,['--test','scripts/test-r1797-invoice-tariff-debt.cjs'],{stdio:'inherit'});

// R1798: product-only orders use packing/delivery rather than photo-print stages.
await deployStep('./enable-r1798-no-print-workflow.mjs');
runR1314(process.execPath,['--test','scripts/test-r1798-no-print-workflow.cjs'],{stdio:'inherit'});

// R1799: goods invoice and receipt do not depend on photo downloading.
await deployStep('./enable-r1799-product-auto-invoice.mjs');
runR1314(process.execPath,['--test','scripts/test-r1799-product-auto-invoice.cjs'],{stdio:'inherit'});

// R1800: paired inventory columns, two-line model headings and compact album sheets.
await deployStep('./enable-r1800-tariff-stock-album-cards.mjs');
runR1314(process.execPath,['--test','scripts/test-r1800-tariff-stock-album.cjs'],{stdio:'inherit'});

// R1801: confirmed folder-alias settings outside Windows document mutation routing.
await deployStep('./enable-r1801-native-latin-folder-save.mjs');
runR1314(process.execPath,['--test','scripts/test-r1801-native-latin-folder-save.cjs'],{stdio:'inherit'});

// R1802: authoritative invoice rows, compact album choices and automatic album receipts.
await deployStep('./enable-r1802-product-invoice-album-flow.mjs');
runR1314(process.execPath,['--test','scripts/test-r1802-product-invoice-album-flow.cjs'],{stdio:'inherit'});

// R1803: recover priced album covers missing from the generated legacy display rows.
await deployStep('./enable-r1803-album-priced-cover-recovery.mjs');
runR1314(process.execPath,['--test','scripts/test-r1803-album-priced-cover-recovery.cjs'],{stdio:'inherit'});

// R1804: responsive RTL album arrangement, photo files full page-width, invoice below.
await deployStep('./enable-r1804-album-order-layout.mjs');
runR1314(process.execPath,['--test','scripts/test-r1804-album-order-layout.cjs'],{stdio:'inherit'});

// R1805: keep separate mode as default; in combined mode use exactly one binding and three paper prices.
await deployStep('./enable-r1805-album-combined-server.mjs');
await deployStep('./enable-r1805-album-combined-ui.mjs');
await deployStep('./enable-r1805-album-walkin.mjs');
runR1314(process.execPath,['--test','scripts/test-r1805-album-combined-paper-prices.cjs'],{stdio:'inherit'});

// R1810: normal print/chassis/frame prices remain in each audience's main tariff.
await deployStep('./enable-r1810-album-binding-api.mjs');
await deployStep('./enable-r1810-album-binding-ui.mjs');
runR1314(process.execPath,['--test','scripts/test-r1810-album-binding-pricing-modal.cjs'],{stdio:'inherit'});

// R1811: model-selectable paper-specific combined prices and below-header definition dialog.
await deployStep('./enable-r1811-album-binding-api.mjs');
await deployStep('./enable-r1811-album-binding-ui.mjs');
runR1314(process.execPath,['--test','scripts/test-r1811-album-binding-models.cjs'],{stdio:'inherit'});


// R1812: numbered album cards must not overlap; bundled printing/binding is one amount in preview.
await deployStep('./enable-r1812-album-steps-quote.mjs');
runR1314(process.execPath,['--test','scripts/test-r1812-album-steps-quote.cjs'],{stdio:'inherit'});


// R1815: restore the bounded album scroll, make model creation visible, and
// use only the selected model/size/paper's saved combined tariff throughout.
await deployStep('./enable-r1815-album-order-repair.mjs');
runR1314(process.execPath,['--test','scripts/test-r1815-album-order-repair.cjs'],{stdio:'inherit'});


// R1816: add thousand separators and preserve more visible price rows by
// moving model selection into the footer and pricing mode into the header.
await deployStep('./enable-r1816-album-pricing-compact.mjs');
runR1314(process.execPath,['--test','scripts/test-r1816-album-pricing-compact.cjs'],{stdio:'inherit'});


// R1817: album model/size/paper in one row, compact cover controls,
// photo model cards and short title field. No tariff or invoice changes.
await deployStep('./enable-r1817-album-submit-layout.mjs');
runR1314(process.execPath,['--test','scripts/test-r1817-album-submit-layout.cjs'],{stdio:'inherit'});


// R1818: replace the legacy grid2 album fields with real three-column JSX;
// organize cover material/color, selected-photo preview and clickable model gallery.
await deployStep('./enable-r1818-album-form-professional.mjs');
runR1314(process.execPath,['--test','scripts/test-r1818-album-form-professional.cjs'],{stdio:'inherit'});


// R1819: size-arrow inline layout, cover model directly in the material/color
// controls, and no redundant cover gallery or album-page bulk selection.
await deployStep('./enable-r1819-album-cover-controls.mjs');
runR1314(process.execPath,['--test','scripts/test-r1819-album-cover-controls.cjs'],{stdio:'inherit'});
// R1864: album submit must use the active binding visibly selected in the form.
await deployStep('./enable-r1864-album-binding-visible-selection.mjs');
runR1314(process.execPath,['--test','scripts/test-r1864-album-binding-visible-selection.cjs'],{stdio:'inherit'});
// R1865: album-only cancel, verified page statuses and consistent old draft/page counts.
await deployStep('./enable-r1865-album-safe-upload.mjs');
runR1314(process.execPath,['--test','scripts/test-r1865-album-safe-upload.cjs'],{stdio:'inherit'});
 // R1866: server-confirmed album resume, cleared draft isolation and one retry button.
 await deployStep('./enable-r1866-album-resume-new-order.mjs');
 runR1314(process.execPath,['--test','scripts/test-r1866-album-resume-new-order.cjs'],{stdio:'inherit'});


// R1821: lab-owned invoices show their actual laboratory issuer on preview,
// browser print and generated PDF; do not brand the lab's invoice PhotoBridge.
await deployStep('./enable-r1821-lab-invoice-issuer.mjs');
runR1314(process.execPath,['--test','scripts/test-r1821-lab-invoice-issuer.cjs'],{stdio:'inherit'});

// R1822: make invoices and combined receipts newest-first after final invoice patches.
// Do not change accounting order or ledger balances; sync Windows hot-update hashes.
await deployStep('./enable-r1822-finance-newest-first.mjs');
runR1314(process.execPath,['--test','scripts/test-r1822-finance-newest-first.cjs'],{stdio:'inherit'});

// R1824: CAMERA equipment stores only. Do not touch lab or frame/chassis behavior.
await deployStep('./enable-r1824-camera-store-only.mjs');
runR1314(process.execPath,['--test','scripts/test-r1824-camera-store-only.cjs'],{stdio:'inherit'});

// R1825: camera equipment shop staff rights only. Lab and frame/chassis behavior frozen.
await deployStep('./enable-r1825-camera-store-staff-access.mjs');
runR1314(process.execPath,['--test','scripts/test-r1825-camera-store-staff-access.cjs'],{stdio:'inherit'});

// R1829: avoid unnecessary redraw, restore real camera-store scroll and include photographer tab.
await deployStep('./enable-r1829-camera-scroll-refresh.mjs');

// R1830: selecting a daily booking highlights its inclusive rental days in site and Windows.
// Preserve invoice action and remove the blue header wash only in Windows camera shops.
await deployStep('./enable-r1830-camera-office-booking-selection.mjs');

// R1831: camera photographer's Sales/Office navigation; no laboratory or frame logic.
await deployStep('./enable-r1831-photographer-office-header.mjs');

// R1832: camera Store Office card and calendar selection layout only.
await deployStep('./enable-r1832-camera-office-card-polish.mjs');

// R1833: prevent lab settings chips in Store and keep filters off the store-switch header.
await deployStep('./enable-r1833-camera-store-header.mjs');

// R1834: direct navigation from photographer camera Store header to the live Store panels.
await deployStep('./enable-r1834-camera-store-navigation.mjs');
await deployStep('./enable-r1835-store-refresh.mjs');

// Store Windows uses a hash-pinned hot-update manifest; refresh AFTER every camera patch.
// The first preparation ran at R1158. An ESM import is cached, so do NOT call
// deployStep() again: execute in a fresh Node process to regenerate the snapshot
// after R1829/R1830, and fail the build if regeneration fails.
console.log('[PhotoBridge Docker build] START final Windows store desktop snapshot');
runR1314(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});
console.log('[PhotoBridge Docker build] OK final Windows store desktop snapshot');
runR1314(process.execPath,['--test','scripts/test-r1829-camera-scroll-refresh.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1830-camera-office-booking-selection.cjs'],{stdio:'inherit'});

runR1314(process.execPath,['--test','scripts/test-r1831-photographer-office-header.cjs'],{stdio:'inherit'});

runR1314(process.execPath,['--test','scripts/test-r1832-camera-office-card-polish.cjs'],{stdio:'inherit'});

runR1314(process.execPath,['--test','scripts/test-r1833-camera-store-header.cjs'],{stdio:'inherit'});

runR1314(process.execPath,['--test','scripts/test-r1834-camera-store-navigation.cjs'],{stdio:'inherit'});

runR1314(process.execPath,['--test','scripts/test-r1123-photographer-desktop-store.cjs'],{stdio:'inherit'});

await deployStep("./enable-r1836-mobile-startup.mjs");
runR1314(process.execPath,['--test','scripts/test-r1836-mobile-startup.cjs','scripts/test-r1721-mobile-first-entry.cjs'],{stdio:'inherit'});

await deployStep("./enable-r1837-store-chooser.mjs");

await deployStep("./enable-r1838-unified-launch.mjs");
runR1314(process.execPath,['--test','scripts/test-r1838-user-launch.cjs'],{stdio:'inherit'});

// R1839: remove three public services from HOME ONLY; preserve feature pages and all portal routes.
console.log('[PhotoBridge Docker build] START R1839 homepage service cleanup');
runR1314(process.execPath,['scripts/enable-r1839-home-service-trim.mjs'],{stdio:'inherit'});
console.log('[PhotoBridge Docker build] OK R1839 homepage service cleanup');

// R1841 — scope brand-blue palette to login and password recovery only.
console.log('[PhotoBridge Docker build] START blue login theme');
runR1314(process.execPath,['scripts/enable-r1841-login-blue.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1841-login-blue.cjs'],{stdio:'inherit'});
console.log('[PhotoBridge Docker build] OK blue login theme');

// R1844 — restore the original R1838 animated bridge/shutter launch.
// R1842/R1843 are intentionally not invoked: avoid replacing R1838 again.
// Preserve the R1841 blue LOGIN palette; this rollback affects only startup.
runR1314(process.execPath,['--test','scripts/test-r1844-restore-animated-launch.cjs'],{stdio:'inherit'});
 // R1867: force Android WebAPK to refresh its cached navy launch to the
 // already-approved cream animated splash palette. No second web overlay.
 await deployStep('./enable-r1867-mobile-splash-refresh.mjs');
 runR1314(process.execPath,['--test','scripts/test-r1867-mobile-splash-refresh.cjs'],{stdio:'inherit'});

await deployStep("./enable-r1850-error-alerts.mjs");
// R1851: additive upload health instrumentation, after R1850 and before HTML finalizers.
await deployStep("./enable-r1851-upload-health.mjs");
runR1314(process.execPath,['--test','scripts/test-r1851-upload-health.cjs'],{stdio:'inherit'});
// R1852: suppress duplicate administrator SMS before contacting the paid provider.
await deployStep("./enable-r1852-alert-sms-dedup.mjs");
runR1314(process.execPath,['--test','scripts/test-r1852-sms-alert-guard.cjs','scripts/test-r1850-error-monitor.mjs'],{stdio:'inherit'});
// R1861: daily administrator error breakdown, read-only and isolated from uploads.
await deployStep('./enable-r1861-error-monitor.mjs');
runR1314(process.execPath,['--test','scripts/test-r1861-error-dashboard.cjs','scripts/test-r1863-error-actions.cjs'],{stdio:'inherit'});
await deployStep("./enable-r1854-print-recovery.mjs");
await deployStep("./enable-storage-browser-host.mjs");
runR1314(process.execPath,["--test","scripts/test-storage-browser-host.mjs"],{stdio:"inherit"});
runR1314(process.execPath,["--test","scripts/test-r1854-print-recovery.cjs"],{stdio:"inherit"});
await deployStep("./enable-r1845-labs-prefetch.mjs");
await deployStep("./enable-r1845-html-compression.mjs");
// CRM HTML must never be pinned in a browser cache; apply after all old tab writers.
await deployStep('./enable-crm-delivery.mjs');
runR1314(process.execPath,['--test','scripts/test-crm-delivery.cjs'],{stdio:'inherit'});
// R1868: modern RTL service selectors and non-scrolling customer tabs.
await deployStep('./enable-r1868-crm-services.mjs');
runR1314(process.execPath,['--test','scripts/test-r1868-crm-services.cjs'],{stdio:'inherit'});
 // R1872: same selected blue for CRM and native tabs; preserve the portal's
 // existing mobile header above Customers/Calendar and every embedded CRM view.
 runR1314(process.execPath,['--test','scripts/test-r1872-mobile-crm-header.cjs'],{stdio:'inherit'});
 // R1873: use Gallery's account header in all photographer mobile routes and
 // keep embedded Customers/Calendar below that chrome (no duplicate headers).
 await deployStep('./enable-r1873-gallery-header-all-tabs.mjs');
 runR1314(process.execPath,['--test','scripts/test-r1873-gallery-header-all-tabs.cjs'],{stdio:'inherit'});
 // R1875: assert destination-owned mobile toolbar and Store/Lab stacking after HTML refresh.
 runR1314(process.execPath,['--test','scripts/test-r1875-mobile-headers.cjs'],{stdio:'inherit'});
 // R1876: Store/Lab chooser heading is supplied only by the second mobile header.
 runR1314(process.execPath,['--test','scripts/test-r1876-compact-mobile-choosers.cjs'],{stdio:'inherit'});
 // R1877: validate single reveal and fixed white + gradient mobile surfaces.
 runR1314(process.execPath,['--test','scripts/test-r1877-mobile-header-navigation.cjs'],{stdio:'inherit'});

// R1966: stable photographer Store chooser and separate desktop Calendar tab.
// Apply after CRM writers, before Store snapshot and the bundled boot stylesheet.
await deployStep('./enable-r1966-desktop-calendar-store-chooser.mjs');
runR1314(process.execPath,['--test','scripts/test-r1966-desktop-calendar-store-chooser.cjs'],{stdio:'inherit'});
// R1997: use one cached real Gallery document alongside Print and Store.
// Run AFTER every older desktop navigation writer (including R1966/R1978),
// BEFORE R1995 route checks and Store snapshot/performance bundling.
await deployStep('./enable-r1997-photographer-main-tabs.mjs');
runR1314(process.execPath,['--test','scripts/test-r1997-photographer-main-tabs.cjs'],{stdio:'inherit'});
// R1994: desktop Store chooser category strip must remain below the blue title, not overlap it.
runR1314(process.execPath,['--test','scripts/test-r1994-store-chooser-filter-flow.cjs'],{stdio:'inherit'});
// R1998: after all older Gallery/Store chooser writers, correct R1997 embedded
// Gallery geometry and hide the chooser-only Store filters (not shop controls).
await deployStep('./enable-r1998-gallery-store-chooser-layout.mjs');
runR1314(process.execPath,['--test','scripts/test-r1998-gallery-store-chooser-layout.cjs'],{stdio:'inherit'});
// R1999: after older Model-2 styles and photographer invite writers, remove
// only the enclosing toolbar outline and fix photographer-portal SMS delivery.
await deployStep('./enable-r1999-toolbar-invite-sms.mjs');
runR1314(process.execPath,['--test','scripts/test-r1999-toolbar-invite-sms.cjs'],{stdio:'inherit'});
// R2000: photographer-only financial presentation; run after legacy ledger and navigation writers.
await deployStep('./enable-r2000-photographer-finance.mjs');
runR1314(process.execPath,['--test','scripts/test-r2000-photographer-finance.cjs'],{stdio:'inherit'});
// R2001: keep photographer invoice controls in a fourth header, with working statement details.
await deployStep('./enable-r2001-photographer-fourth-header.mjs');
// R2039: include R2036 mobile composer after the R2038 desktop header patch.
await deployStep('./enable-r2036-mobile-photo-composer.mjs');
runR1314(process.execPath,['--test','scripts/test-r2036-mobile-photo-composer.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2001-photographer-fourth-header.cjs'],{stdio:'inherit'});
// R1978: direct Liara build must verify the two real video buttons and explicit Print chooser actions.
runR1314(process.execPath,['--test','scripts/test-r1978-print-video-guides.cjs'],{stdio:'inherit'});
// R1995: isolate gallery, store and Print/Lab routes in the actual desktop renderer.
runR1314(process.execPath,['--test','scripts/test-r1995-photographer-tab-routing.cjs'],{stdio:'inherit'});

// R2052 — camera inventory ordering and guarded removal before Windows snapshot.
await deployStep('./enable-r2052-camera-inventory.mjs');
runR1314(process.execPath,['--test','scripts/test-r2052-camera-inventory.mjs'],{stdio:'inherit'});
// R2054 — security alert for authenticated store login, independent of the lab.
await deployStep('./enable-r2054-store-login-security.mjs');
runR1314(process.execPath,['--test','scripts/test-r2054-store-login-security.mjs'],{stdio:'inherit'});
// Refresh hash-pinned Store bytes after every final HTML writer.
runR1314(process.execPath,['scripts/prepare-store-desktop-ui.mjs'],{stdio:'inherit'});

// PB_PERF_FIX_V1 — run after all release/UI writers so HTML and server are final.
console.log('[PhotoBridge Docker build] START first-load perf fix');
runR1314(process.execPath,['scripts/photobridge-perf-fix.mjs'],{stdio:'inherit'});
console.log('[PhotoBridge Docker build] OK first-load perf fix');
// R1992: the optimization above intentionally removes individual CSS links.
// Assert the approved model TWO is ACTUALLY inside the served boot stylesheet,
// not that its old <link> still exists; fail here rather than 8 minutes later.
runR1314(process.execPath,['scripts/verify-r1992-model2-css-delivery.cjs'],{stdio:'inherit'});

// R1884: native-only lab manual intake responsiveness runs last, after all
// Windows UI snapshot writers, header mutations and web performance bundlers.
await deployStep('./enable-r1884-native-intake-offline-responsive.mjs');
runR1314(process.execPath,['--test','scripts/test-r1884-native-intake-offline-responsive.cjs'],{stdio:'inherit'});
console.log('[PhotoBridge Docker build] OK R1884 native Lab intake offline responsiveness');

// R1887: preserve both native Lab header rows while Customers/Calendar is open.
// Run after final native UI writers and R1884, then verify the Windows manifest.
await deployStep('./enable-r1887-native-lab-crm-header.mjs');
runR1314(process.execPath,['--test','scripts/test-r1887-native-lab-crm-header.cjs'],{stdio:'inherit'});
console.log('[PhotoBridge Docker build] OK R1887 native Lab CRM navigation');

await deployStep('./enable-lab-offline-intake.mjs');
runR1314(process.execPath,['--test','scripts/test-lab-offline-intake.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1891-offline-storage-root.cjs'],{stdio:'inherit'});

// R1892: foreground the serialized native downloader after an order notice,
// including manifests that become visible shortly after the OS popup.
await deployStep('./enable-r1892-fast-notification-download.mjs');
runR1314(process.execPath,['--test','scripts/test-r1892-fast-notification-download.cjs'],{stdio:'inherit'});

// R1894: previously invoiced lab orders advance without any local-folder dependency.
await deployStep('./enable-r1894-lab-invoiced-stages.mjs');
runR1314(process.execPath,['--test','scripts/test-r1894-lab-invoiced-stages.cjs'],{stdio:'inherit'});

// R1936: native live order read bypasses cache for online cross-device stage updates.
// Run before R1897, which must regenerate compressed files and frozen manifest.
await deployStep('./enable-r1936-native-live-order-status.mjs');

// R1897: R1845/PB_PERF_FIX precompressed assets were generated before R1894.
// Always refresh the final .br/.gz bytes and bump the immutable JS URL *last*.
// R1944 — ten real server-paged lab orders with fixed search and page bar.
// Keep AFTER native UI patches and BEFORE Brotli/gzip + manifest finalization.
await deployStep('./enable-r1944-lab-order-pages.mjs');
// R1960: reconcile priced binding models with album cover sizes in both live UIs.
await deployStep('./enable-r1960-album-cover-priced-sizes.mjs');
// R1961: ensure cover tariff entries are saved for R1960 active sizes before shipping the API.
await deployStep('./enable-r1961-photographer-cover-size-map.mjs');
// R1963: suppress both website and stale role docks in PWA login before final HTML compression.
await deployStep('./enable-r1963-auth-only-app-login.mjs');
// R1962: manager mobile notifications from committed Windows/web order operations.
await deployStep('./enable-r1962-lab-manager-push-operations.mjs');
runR1314(process.execPath,['--test','scripts/test-r1962-lab-manager-push-operations.cjs'],{stdio:'inherit'});
// R1965: mobile-only manager push, without extra Windows Lab notifications.
await deployStep('./enable-r1965-manager-mobile-only.mjs');
runR1314(process.execPath,['--test','scripts/test-r1965-manager-mobile-only.cjs'],{stdio:'inherit'});
// R1967: read-only archive finance modal + compact mobile Lab status/manual controls.
// Run after all legacy Lab writers and before final native/web compressed assets.
await deployStep('./enable-r1967-lab-archive-mobile.mjs');
runR1314(process.execPath,['--test','scripts/test-r1967-lab-archive-mobile.cjs'],{stdio:'inherit'});
// R1969: complimentary manual subscription extension for frame/chassis stores only.
// R2067: this writer is after PB_PERF_FIX, so refresh its own compressed admin JS before tests.
await deployStep('./enable-r1969-frame-admin-renewal.mjs');
runR1314(process.execPath,['--test','scripts/test-r1969-frame-admin-renewal.cjs'],{stdio:'inherit'});
await deployStep('./enable-r1970-thermal-model-dialogs.mjs');
await deployStep('./enable-r2047-lab-print-finance.mjs');
await deployStep('./enable-r2057-finance-floating-picker.mjs');
await deployStep('./enable-r2060-finance-toolbar.mjs');
await deployStep('./enable-r2070-desktop-print-entry-guides.mjs');
await deployStep('./enable-r2075-admin-settings-header.mjs');
await deployStep('./enable-r2077-persian-sizes-admin-native-settings.mjs');
await deployStep('./enable-r2080-archive-reprint.mjs');
runR1314(process.execPath,['--test','scripts/test-r2080-archive-reprint.cjs'],{stdio:'inherit'});
// R2091: archive selection and invoice result before native asset refresh.
await deployStep('./enable-r2091-archive-selective-reprint.mjs');
await deployStep('./enable-r2145-native-finance.mjs');
await deployStep('./enable-r2149-credit-balance.mjs');
await deployStep('./enable-r2150-finance-progress.mjs');
await deployStep('./enable-r1897-final-lab-assets.mjs');
runR1314(process.execPath,['--test','scripts/test-r2145-native-finance.cjs','scripts/test-r2149-credit-balance.cjs','scripts/test-r2150-finance-progress.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2091-archive-selective-reprint.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2060-finance-toolbar.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1897-final-lab-assets.cjs','scripts/test-r2070-desktop-print-entry-guides.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2075-admin-settings-header.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2077-persian-sizes-admin-native-settings.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2047-lab-print-finance.cjs','scripts/test-r2057-finance-floating-picker.cjs'],{stdio:'inherit'});
// R2044: verify the actual React mobile composer and compressed web payload after the final asset refresh.
runR1314(process.execPath,['--test','scripts/test-r2044-native-mobile-photo.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1970-model-dialogs.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1960-album-cover-priced-sizes.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1961-photographer-cover-size-map.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1963-auth-only-app-login.cjs'],{stdio:'inherit'});

runR1314(process.execPath,['--test','scripts/test-r1936-lab-folder-recovery.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1943-native-missing-directory.cjs'],{stdio:'inherit'});
// R1951: block any subsequent installer kit that would silently pin a stale Lab UI.
runR1314(process.execPath,['--test','apps/lab-desktop/test/pinned-ui.test.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','apps/lab-desktop/test/ui-active-snapshot.test.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r1944-lab-order-pages.cjs'],{stdio:'inherit'});
// R1945: a missing SQL column must never blank the Lab; test working legacy fallback.
runR1314(process.execPath,['--test','scripts/test-r1945-lab-order-recovery.cjs'],{stdio:'inherit'});
// R1973: custom connected site text or QR-only poster; never print fallback profile URLs.
runR1314(process.execPath,['--test','test/r1969-walkin-poster.test.cjs','test/r1973-walkin-poster-site.test.cjs'],{stdio:'inherit'});
// R1976: ensure all four CRM/Calendar role switches, connected Print entry and guide buttons survive final build.
runR1314(process.execPath,['--test','scripts/test-r1976-print-entry-crm-guides.cjs'],{stdio:'inherit'});
// R1977: native order board must survive login; authenticated CRM flags hide tabs even after desktop rendering.
runR1314(process.execPath,['--test','scripts/test-r1977-photographer-order-board-crm.cjs'],{stdio:'inherit'});
// R1999: final compiled API and HTML must preserve the invite fix and CSS.
runR1314(process.execPath,['--test','scripts/test-r1999-toolbar-invite-sms.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2000-photographer-finance.cjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2001-photographer-fourth-header.cjs'],{stdio:'inherit'});
// R1998: verify the final page after HTML optimization retains the narrow
// Gallery card and hides Store chooser chips only on embedded desktop.
runR1314(process.execPath,['--test','scripts/test-r1998-gallery-store-chooser-layout.cjs'],{stdio:'inherit'});
// R1997: validate isolated main tabs and stable Store header after every asset finalizer.
runR1314(process.execPath,['--test','scripts/test-r1997-photographer-main-tabs.cjs'],{stdio:'inherit'});
// R1995: revalidate after all Docker mutation and optimization stages.
runR1314(process.execPath,['--test','scripts/test-r1995-photographer-tab-routing.cjs'],{stdio:'inherit'});
// R1988: retain contextual video player, including title separation and delegated clicks.
runR1314(process.execPath,['--test','scripts/test-r1988-original-model3.cjs'],{stdio:'inherit'});
// R1989: user-approved model TWO, one segmented four-button header with blue/white selection and no underline.
runR1314(process.execPath,['--test','scripts/test-r1989-model2-segmented.cjs'],{stdio:'inherit'});
// R1990: ensure R1307's live proxy has not stripped model-two click-state logic.
runR1314(process.execPath,['--test','scripts/test-r1990-r1307-model2-build-compat.cjs'],{stdio:'inherit'});

// R2068: server-side verified download escalation, after other server writers.
await deployStep('./enable-r2068-lab-download-overdue.mjs');
runR1314(process.execPath,['--test','scripts/test-r2068-lab-download-overdue.mjs'],{stdio:'inherit'});

// R2079: keep admin store preview and transfer isolated after every auth/portal writer.
await deployStep('./enable-r2079-store-admin-access.mjs');
runR1314(process.execPath,['--test','scripts/test-r2079-store-admin-access.cjs'],{stdio:'inherit'});

// R2082: only camera-equipment handover and return reader, after Store portal writers.
await deployStep('./enable-r2082-equipment-reader.mjs');
runR1314(process.execPath,['--test','scripts/test-r2082-equipment-reader.cjs'],{stdio:'inherit'});


// R2086: assert the final mobile-only chooser viewport after all asset writers.
runR1314(process.execPath,['--test','scripts/test-r2086-mobile-print-chooser-viewport.cjs'],{stdio:'inherit'});

// R2087: verified mobile account picker after final auth and web writers.
await deployStep('./enable-r2087-mobile-account-picker.mjs');
runR1314(process.execPath,['--test','scripts/test-r2087-mobile-account-picker.cjs'],{stdio:'inherit'});

// R2089: mobile Store scanner, after final web/account writers; keep Windows snapshot frozen.
await deployStep('./enable-r2089-mobile-equipment-camera.mjs');
runR1314(process.execPath,['--test','scripts/test-r2089-mobile-equipment-camera.cjs'],{stdio:'inherit'});

// R2098: mobile photographer successful booking returns to the selected store homepage.
// R2100 supersedes the earlier mobile-only home return with a confirmed booking receipt on both platforms.

// R2099 final mobile-only photographer navigation after account picker and older panel writers.
await deployStep('./enable-r2099-mobile-photographer-session-navigation.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2099-mobile-photographer-session-navigation.mjs'],{stdio:'inherit'});

// R2100: shared photographer booking calendar and receipt after the final mobile navigation writer.
await deployStep('./enable-r2100-photographer-booking-calendar.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2100-photographer-booking-calendar.mjs'],{stdio:'inherit'});
await deployStep('./enable-r2106-workspace-responsiveness.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2106-workspace-responsiveness.mjs'],{stdio:'inherit'});
// R2107: final scoped mobile login/logout and session performance.
await deployStep('./enable-r2107-mobile-role-logout-performance.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2107-mobile-role-logout-performance.mjs'],{stdio:'inherit'});
// R2108: verified Photographer mobile login/logout and lightweight account probes.
await deployStep('./enable-r2108-photographer-mobile-session.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2108-photographer-mobile-session.mjs'],{stdio:'inherit'});
// R2109: final mobile Photographer interaction latency fixes.
await deployStep('./enable-r2109-photographer-mobile-latency.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2109-photographer-mobile-latency.mjs'],{stdio:'inherit'});
// R2110: mobile equipment Store role-scoped confirmed logout.
await deployStep('./enable-r2110-mobile-equipment-logout.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2110-mobile-equipment-logout.mjs'],{stdio:'inherit'});

// R2111: preserve mobile account handoff and render confirmed Store logout immediately.
await deployStep('./enable-r2111-mobile-account-transition.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2111-mobile-account-transition.mjs'],{stdio:'inherit'});

// R2112: clean top-level mobile Photographer logout after all account and panel writers.
await deployStep('./enable-r2112-mobile-photographer-logout.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2112-mobile-photographer-logout.mjs'],{stdio:'inherit'});

// R2113: verified one-click Store selection and mobile login after all portal writers.
await deployStep('./enable-r2113-mobile-store-entry.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2113-mobile-store-entry.mjs'],{stdio:'inherit'});

// R2114: final mobile directory speed while retaining R2112/R2113.
await deployStep('./enable-r2114-mobile-directory-speed.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2114-mobile-directory-speed.mjs'],{stdio:'inherit'});

// R2116: unified mobile handoff and less expensive admin-number navigation.
await deployStep('./enable-r2116-mobile-role-handoff.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2116-mobile-role-handoff.mjs'],{stdio:'inherit'});

// R2117: prevent duplicate photographer selection after the first verified login.
await deployStep('./enable-r2117-photographer-single-entry.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2117-photographer-single-entry.mjs'],{stdio:'inherit'});
// R2118: single account selection and isolated Store logout transport.
await deployStep('./enable-r2118-mobile-session-transition.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2118-mobile-session-transition.mjs'],{stdio:'inherit'});
// R2119: persistent mobile Gallery content and dock.
await deployStep('./enable-r2119-mobile-gallery-dock.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2119-mobile-gallery-dock.mjs'],{stdio:'inherit'});

// R2126: retry timed-out photographer tab loads and align the desktop Gallery guide.
await deployStep('./enable-r2126-photographer-tab-readiness.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2126-photographer-tab-readiness.mjs'],{stdio:'inherit'});

// R2127: keep linked photographer sessions responsive during account checks and Gallery reads.
await deployStep('./enable-r2127-linked-photographer-responsiveness.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2127-linked-photographer-responsiveness.mjs'],{stdio:'inherit'});

// R2128: open Gallery in the existing mobile photographer app and bound its list reads.
await deployStep('./enable-r2128-photographer-gallery-navigation.mjs', true);

// R2129: mobile order invoice and photographer lab first paint after final writers.
await deployStep('./enable-r2129-mobile-order-invoice.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2129-mobile-order-invoice.mjs'],{stdio:'inherit'});

// R2130 final mobile Photographer responsiveness.
await deployStep('./enable-r2130-mobile-photographer-responsiveness.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2130-mobile-photographer-responsiveness.mjs'],{stdio:'inherit'});

// R2131: issue local photo invoices after verified storage and publish shared intake status.
await deployStep('./enable-r2131-walkin-invoice.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2131-walkin-invoice.mjs'],{stdio:'inherit'});

// R2132: recover paired storage identity without changing existing registrations.
await deployStep('./enable-r2132-storage-identity-recovery.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2132-storage-identity-recovery.cjs'],{stdio:'inherit'});

// R2140 dedicated lab editorial design preview.
await deployStep('./enable-r2140-mosbat-one-preview.mjs');
runR1314(process.execPath,['--test','scripts/test-r2140-mosbat-one.cjs'],{stdio:'inherit'});

// R2143 preserve account identity in visual site editor.
await deployStep('./enable-r2143-lab-site-editor-scope.mjs');
runR1314(process.execPath,['--test','scripts/test-r2143-lab-site-editor-scope.cjs'],{stdio:'inherit'});

// R2151: final confirmed finance display and storage lock on both clients.
await deployStep('./enable-r2151-finance-storage-lock.mjs');
runR1314(process.execPath,['--test','scripts/test-r2151-finance-storage-lock.cjs'],{stdio:'inherit'});

// R2152: same immediate confirmed workflow for invoice corrections.
await deployStep('./enable-r2152-invoice-correction.mjs');
runR1314(process.execPath,['--test','scripts/test-r2152-invoice-correction.cjs'],{stdio:'inherit'});

await deployStep('./enable-r2153-archive-inline.mjs');
runR1314(process.execPath,['--test','scripts/test-r2153-archive-inline.cjs'],{stdio:'inherit'});

await deployStep('./enable-r2154-archive-authoritative.mjs');
runR1314(process.execPath,['--test','scripts/test-r2154-archive-authoritative.cjs'],{stdio:'inherit'});

await deployStep('./enable-r2155-archive-manual-invoices.mjs');
runR1314(process.execPath,['--test','scripts/test-r2155-archive-manual-invoices.cjs'],{stdio:'inherit'});

// R2164: invoice-linked Store settlements, discounts, recorded payment methods and finance UI.
await deployStep('./enable-r2164-store-finance.mjs', true);

// R2167: tariff columns and persistence after the web and Lab Desktop payloads are finalized.
runR1314(process.execPath,['--test','scripts/test-r2172-tariff-css-delivery.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2173-tariff-header.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2174-tariff-single-toolbar.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2175-compact-tariff-header.mjs'],{stdio:'inherit'});
await deployStep('./enable-r2167-lab-tariff-extras.mjs');
runR1314(process.execPath,['--test','scripts/test-r2177-independent-tariff-header.mjs'],{stdio:'inherit'});
await deployStep('./enable-r2176-archive-live.mjs');
runR1314(process.execPath,['--test','scripts/test-r2176-archive-live.cjs'],{stdio:'inherit'});
await deployStep('./enable-r2178-mobile-archive.mjs');
runR1314(process.execPath,['--test','scripts/test-r2178-mobile-archive.cjs'],{stdio:'inherit'});
await deployStep('./enable-r2179-lab-guide-archive.mjs');
runR1314(process.execPath,['--test','scripts/test-r2179-lab-guide-archive.cjs'],{stdio:'inherit'});

// R2180 equipment invoice parity and atomic manual ledger after all portal writers.
await deployStep("./enable-r2180-equipment-invoice.mjs", true);
runR1314(process.execPath,["--test","scripts/test-r2180-equipment-invoice.mjs"],{stdio:"inherit"});

await deployStep('./enable-r2183-business-contact.mjs');
runR1314(process.execPath,['--test','scripts/test-r2183-business-contact.cjs'],{stdio:'inherit'});

await deployStep('./enable-r2184-public-print.mjs');
runR1314(process.execPath,['--test','scripts/test-r2184-public-print.cjs'],{stdio:'inherit'});

// R2186: final equipment receipt and statement layout after all store portal writers.
await deployStep('./enable-r2186-equipment-finance.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2186-equipment-finance.mjs'],{stdio:'inherit'});

// R2192 final signed Store admin release upload; keep independent of Lab.
await deployStep('./enable-r2192-store-release-upload.mjs', true);

// R2193: final Store header alignment and hash-pinned Windows hot-update snapshot.
await deployStep('./enable-r2193-store-secondary-center.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2193-store-secondary-center.mjs'],{stdio:'inherit'});

// R2194: one A4 QR label export for every physical equipment unit.
await deployStep('./enable-r2194-asset-labels.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2194-asset-labels.mjs'],{stdio:'inherit'});

// R2195: local scan index after all web and Windows portal writers.
await deployStep('./enable-r2195-instant-equipment-scan.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2195-instant-equipment-scan.mjs'],{stdio:'inherit'});

// R2197: final camera Store UI scroll and action/picker parity.
await deployStep('./enable-r2197-store-ui.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2197-store-ui.mjs'],{stdio:'inherit'});

// R2198: final Store expiry and installer release consistency.
await deployStep('./enable-r2198-store-expiry-release.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2198-store-expiry-release.mjs'],{stdio:'inherit'});

// R2205: final stable Windows Store equipment cards, and publish the exact UI payload.
await deployStep('./enable-r2205-store-stable-views.mjs', true);

// R2206: final native Store header responsiveness and stable filter nodes.
await deployStep('./enable-r2206-store-smooth-header.mjs', true);

// Guard existing Store installations through the hot-update portal.
await deployStep('./enable-r2208-store-write-guard.mjs', true);

// R2212: final Windows Store scroll and pending-booking reasons.
await deployStep('./enable-r2212-store-request-reasons.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2212-store-request-reasons.mjs'],{stdio:'inherit'});

// R2213: compose final Store UI and refresh the verified native snapshot once.
await deployStep('./enable-r2213-store-mobile-scan-invoice.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2213-store-mobile-scan-invoice.mjs'],{stdio:'inherit'});

// R2214: final finance grids, sticky heads and server-side receipts sorting.
await deployStep('./enable-r2214-store-finance-columns.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2214-store-finance-columns.mjs'],{stdio:'inherit'});

// R2215: last Store finance and invitation renderer; refresh exact Windows snapshot.
await deployStep('./enable-r2215-store-finance-invite.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2215-store-finance-invite.mjs'],{stdio:'inherit'});

// R2216: final viewport finance theme and confirmed Store SMS resend.
await deployStep('./enable-r2216-store-sms-finance-theme.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2216-store-sms-finance-theme.mjs'],{stdio:'inherit'});

// Integrate the browser marketer workspace after the existing header transforms.
await deployStep('./enable-r2221-lab-marketer-workspace.mjs');

// R2222: refresh marketer toolbar, modal and range-filter release assets.
await deployStep('./enable-r2222-lab-marketer-finance-ui.mjs');
runR1314(process.execPath,['--test','scripts/test-r2222-lab-marketer-finance-ui.mjs'],{stdio:'inherit'});

// R2224: refresh shared marketer controls in the independently patched Windows snapshot.
await deployStep('./enable-r2224-lab-marketer-native.mjs');
runR1314(process.execPath,['--test','scripts/test-r2224-lab-marketer-native.cjs'],{stdio:'inherit'});

// R2226 marketer installed-app entry and scoped pickup requests.
runR1314(process.execPath,['--test','scripts/test-r2226-marketer-app-pickup.cjs'],{stdio:'inherit'});

// R2227 final Store finance table design, independently of Lab and Store data.
runR1314(process.execPath,['scripts/enable-r2227-equipment-finance-tables.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2227-equipment-finance-tables.cjs'],{stdio:'inherit'});

// R2245: final equipment gallery and shared web/Windows performance; refresh native manifest.
runR1314(process.execPath,['scripts/enable-r2245-store-gallery-performance.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2245-store-gallery-performance.mjs'],{stdio:'inherit'});

// R2228 marketer app installation and two-party physical handover regression.
runR1314(process.execPath,['--test','scripts/test-r2228-marketer-pwa-handover.cjs'],{stdio:'inherit'});

// Keep the grouped cover editor and audience-specific pricing on the final web and Windows assets.
await deployStep('./enable-r2229-album-cover-categories.mjs');
runR1314(process.execPath,['--test','scripts/test-r2229-cover-categories.mjs'],{stdio:'inherit'});

// R2230 compact cover controls and mandatory album service charges.
await deployStep('./enable-r2230-album-cover-controls.mjs');

await deployStep('./enable-r2232-album-package-tariffs.mjs');
runR1314(process.execPath,['--test','scripts/test-r2232-album-package-tariffs.mjs'],{stdio:'inherit'});

// R2239: photographer model-first cover selector and lighter scrolling.
await deployStep('./enable-r2239-photographer-cover-model-scroll.mjs');
runR1314(process.execPath,['--test','scripts/test-r2239-photographer-cover-model-scroll.cjs'],{stdio:'inherit'});

// R2240: selected model/color cover gallery in the browser top layer.
await deployStep('./enable-r2240-photographer-cover-gallery.mjs');
runR1314(process.execPath,['--test','scripts/test-r2240-photographer-cover-gallery.cjs'],{stdio:'inherit'});

// R2241: public QR and website order paths, customer album tariff and upload.
await deployStep('./enable-r2241-public-walkin-album.mjs');
runR1314(process.execPath,['--test','scripts/test-r2241-public-walkin-album.cjs'],{stdio:'inherit'});

// R2243: fixed endpaper fee, cover model text inputs and group-photo confirmation.
await deployStep('./enable-r2243-album-endpaper-cover-delete.mjs');
runR1314(process.execPath,['--test','scripts/test-r2243-album-endpaper-cover-delete.cjs'],{stdio:'inherit'});

// R2244: pending invite placeholders must choose a new password before OTP.
await deployStep('./enable-r2244-invite-new-password.mjs');
runR1314(process.execPath,['--test','scripts/test-r2244-invite-new-password.cjs'],{stdio:'inherit'});

await deployStep('./enable-r2248-mobile-photographer-entry.mjs');
await deployStep('./enable-r2249-mobile-workspace-transitions.mjs');

// Deliver current album controls in the web and Windows Lab shells.
await deployStep('./enable-r2231-album-controls-freshness.mjs');
runR1314(process.execPath,['--test','scripts/test-r2231-album-controls.mjs'],{stdio:'inherit'});

// R2254 final mobile-only dock after all header writers.
await deployStep('./enable-r2254-mobile-order-dock.mjs');
runR1314(process.execPath,['--test','scripts/test-r2254-mobile-order-dock.mjs'],{stdio:'inherit'});

// R2267 admin-only approval of pending photographer signups.
await deployStep('./enable-r2267-admin-pending-signups.mjs');
runR1314(process.execPath,['--test','scripts/test-r2267-admin-pending-signups.mjs'],{stdio:'inherit'});

// R2272 final photographer notification routing, RTL and worker update.
await deployStep('./enable-r2272-photographer-notifications.mjs');
runR1314(process.execPath,['--test','scripts/test-r2272-photographer-notifications.cjs'],{stdio:'inherit'});

// R2273 final web password recovery uses the existing common OTP flow.
await deployStep('./enable-r2273-password-recovery.mjs');
runR1314(process.execPath,['--test','scripts/test-r2273-password-recovery.cjs'],{stdio:'inherit'});

// R2274: final rental inventory identity and filter visibility on web and Windows.
runR1314(process.execPath,['scripts/enable-r2274-rental-inventory-visibility.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2274-rental-inventory-visibility.mjs'],{stdio:'inherit'});

// R2275: final read-only equipment custody history and shared Windows UI.
runR1314(process.execPath,['scripts/enable-r2275-equipment-history.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2275-equipment-history.mjs'],{stdio:'inherit'});

// R2277: exact model identity, visible card verification, and read-only registration trace.
runR1314(process.execPath,['scripts/enable-r2277-rental-registration-trace.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2277-rental-registration-trace.mjs'],{stdio:'inherit'});

// Desktop photographer tabs and immediate lab selection feedback.
await deployStep('./enable-r2280-desktop-workspaces.mjs');

// R2281: preserve explicit desktop print chooser on reload and mask stale paint.
await deployStep('./enable-r2281-desktop-print-refresh.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2281-desktop-print-refresh.mjs'],{stdio:'inherit'});

// R2282: isolate the active desktop panel from the outer application's paint.
await deployStep('./enable-r2282-desktop-panel-isolation.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2282-desktop-panel-isolation.mjs'],{stdio:'inherit'});

// R2283: bind second-header visibility to the current desktop frame.
await deployStep('./enable-r2283-desktop-secondary-header.mjs', true);
runR1314(process.execPath,['--test','scripts/test-r2283-desktop-secondary-header.mjs'],{stdio:'inherit'});
await deployStep('./enable-r2284-stable-guides.mjs');

// R2293: final frame shop access policy and shared finance design, after all legacy writers.
runR1314(process.execPath,['scripts/enable-r2293-frame-finance-cooperation.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2293-frame-finance-cooperation.mjs'],{stdio:'inherit'});

// R2294: slow desktop tab loading and outer portal HTML regression.
runR1314(process.execPath,['--test','scripts/test-r2294-continuous-loader.mjs'],{stdio:'inherit'});

// R2296: final shared SMS recovery, live collaboration and frame invoice controls.
runR1314(process.execPath,['scripts/enable-r2295-password-invite-frame-toolbar.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2296-password-invite-frame-toolbar.mjs'],{stdio:'inherit'});

runR1314(process.execPath,["scripts/enable-r2298-photographer.mjs"],{stdio:"inherit"});
runR1314(process.execPath,["scripts/enable-r2299-site-billing.mjs"],{stdio:"inherit"});
runR1314(process.execPath,["scripts/enable-r2301-photographer.mjs"],{stdio:"inherit"});
runR1314(process.execPath,['--test','scripts/test-r2301-admin.mjs','scripts/test-r2356-photographer-dual-release.mjs'],{stdio:'inherit'});
// R2297: update final Lab web and frozen native recovery, after all UI writers.
runR1314(process.execPath,['scripts/enable-r2297-native-lab-recovery.mjs'],{stdio:'inherit'});

// R2318: final photographer Store feedback, after all portal writers.
runR1314(process.execPath,['scripts/enable-r2318-store-collaboration.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2318-store-collaboration.mjs'],{stdio:'inherit'});

// R2325: protect the final photographer session and initial home on weak connections.
runR1314(process.execPath,['scripts/enable-r2325-weak-network.mjs'],{stdio:'inherit'});

// R2326: final native photographer Store and loaded revision.
runR1314(process.execPath,['scripts/enable-r2326-photographer-store.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2326-photographer-store.mjs'],{stdio:'inherit'});

// R2326: verify identical bundled font across shared web and native photographer UI.
runR1314(process.execPath,['scripts/enable-r2326-font-parity.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2326-font-parity.mjs'],{stdio:'inherit'});

// R2327: final mobile photographer rental UI and catalog photo parity.
runR1314(process.execPath,['scripts/enable-r2327-mobile-rental-images.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2327-mobile-rental-images.mjs'],{stdio:'inherit'});

// R2328: final shared photographer rental cart controls.
runR1314(process.execPath,['scripts/enable-r2328-rental-cart-edit.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2328-rental-cart-edit.mjs'],{stdio:'inherit'});

// R2328: final walk-in tariff scroll for web and Lab native clients.
runR1314(process.execPath,['scripts/enable-r2328-walkin-tariff-scroll.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2328-walkin-tariff-scroll.mjs'],{stdio:'inherit'});

// R2328: connected domain does not override account publication gates.
runR1314(process.execPath,['--test','scripts/test-r2328-lab-site-publication.mjs'],{stdio:'inherit'});

// R2329: repair shared store controls after legacy UI patches.
runR1314(process.execPath,['scripts/enable-r2329-store-controls.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2329-store-controls.mjs'],{stdio:'inherit'});

// R2330: actual Store title, solid dates, project font and fixed consent footer.
runR1314(process.execPath,['scripts/enable-r2330-rental-calendar-dialog.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2330-rental-calendar-dialog.mjs'],{stdio:'inherit'});

// R2331: final photographer Store finance and Jalali header.
runR1314(process.execPath,['scripts/enable-r2331-photographer-finance.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2331-photographer-finance.mjs'],{stdio:'inherit'});

// R2332: final photographer chooser and project font recovery.
runR1314(process.execPath,['scripts/enable-r2332-portal-recovery.mjs'],{stdio:'inherit'});

runR1314(process.execPath,['--test','scripts/test-r2332-photographer-download.mjs'],{stdio:'inherit'});

runR1314(process.execPath,['--test','scripts/test-r2333-portal-recovery.mjs'],{stdio:'inherit'});

// R2335: final compact photographer rental header and confirmation note.
runR1314(process.execPath,['scripts/enable-r2335-rental-compact-header.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2335-rental-compact-header.mjs'],{stdio:'inherit'});

// R2336: verified photographer portal session and automatic UI-only update fallback.
runR1314(process.execPath,['--test','scripts/test-r2336-automatic-ui.mjs'],{stdio:'inherit'});

// R2337: photographer Store parity and encrypted offline rental outbox.
runR1314(process.execPath,['scripts/enable-r2337-photographer-store-parity.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2337-photographer-store-parity.mjs'],{stdio:'inherit'});

// R2338: verify crawlable tenant-specific public search pages, sitemap and publication policy.
runR1314(process.execPath,['--test','scripts/test-r2338-local-search.mjs'],{stdio:'inherit'});
// R2340: album search service/online pages, sitemap, public availability and direct domain contract.
// Restore album editor cache keys after legacy build stages rewrite its script URL.
const albumEditorPath = path.join('dist','web','lab-site-editor.html');
const albumEditorHtml = fs.readFileSync(albumEditorPath,'utf8');
let albumEditorMatches = 0;
const albumEditorUpdated = albumEditorHtml.replace(/(<script\b[^>]*\bsrc=")([^"]*\/lab-site-editor\.js)(\?[^"]*)?(")/g, (all,prefix,asset,query,suffix) => {
  albumEditorMatches++;
  const params = (query || '').slice(1).split('&').filter(p => p && !/^r2338=|^r2340=/.test(p));
  params.push('r2338=1','r2340=1');
  return prefix + asset + '?' + params.join('&') + suffix;
});
if (albumEditorMatches !== 1) throw new Error('Expected exactly one lab site editor script');
if (albumEditorUpdated !== albumEditorHtml) fs.writeFileSync(albumEditorPath,albumEditorUpdated);
runR1314(process.execPath,['--test','scripts/test-r2340-album-search.mjs'],{stdio:'inherit'});

// R2341: keep both rental confirmation dialogs inside the mobile viewport.
runR1314(process.execPath,['scripts/enable-r2341-rental-modal-viewport.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2341-rental-modal-viewport.cjs','scripts/test-r2341-rental-modal-patch.mjs'],{stdio:'inherit'});

// R2342: tenant-specific favicon and one primary local photo-printing URL.
runR1314(process.execPath,['--test','scripts/test-r2342-site-brand-and-local-print.mjs'],{stdio:'inherit'});

// R2343: minimal lab signup across SMS, legacy invitation and invitation code.
runR1314(process.execPath,['scripts/enable-r2343-quick-invites.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2343-quick-invites.mjs'],{stdio:'inherit'});

// R2346: Android browsers use the official Bazaar app, retain iOS and Windows flows.
runR1314(process.execPath,['scripts/enable-r2346-android-bazaar.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2346-android-bazaar.mjs'],{stdio:'inherit'});

// R2357: account-scoped photographer app activity and admin report.
runR1314(process.execPath,['scripts/enable-r2357-app-activity.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2357-app-activity.mjs'],{stdio:'inherit'});

// R2361: directory intake on the shared web/Windows photographer photo composer.
runR1314(process.execPath,['scripts/enable-r2361-photographer-folder-intake.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2361-photographer-folder-intake.mjs','scripts/test-r2366-photographer-preview.mjs'],{stdio:'inherit'});

// R2362: scope unique print filenames to the new order submit transaction.
runR1314(process.execPath,['scripts/enable-r2362-unique-print-names.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2362-unique-print-names.mjs','scripts/test-r1796-print-submit-terms.cjs'],{stdio:'inherit'});

// R2378: admin-configured signup test mobiles, after shared admin asset writers.
runR1314(process.execPath,['scripts/enable-r2378-signup-test.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2378-signup-test.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['scripts/r2380-lab-removal.mjs'],{stdio:'inherit'});
for(const file of ['dist/api/server.js','dist/web/assets/index-UIRefine-v655-r84.js','dist/web/lab-desktop-ui/assets/index-UIRefine-v655-r84.js'])runR1314(process.execPath,['--check',file],{stdio:'inherit'});

// R2344 last writer: freeze the complete public photographer UI after all previous patches.
runR1314(process.execPath,['scripts/enable-r2344-photographer-shell.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2344-photographer-shell.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2355-desktop-geometry.mjs'],{stdio:'inherit'});

// R2345: shared animated native startup, equal header type and pending cancellation dialog.
runR1314(process.execPath,['--test','scripts/test-r2345-photographer-polish.mjs','scripts/test-legacy-offline.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2353-legacy-stability.mjs'],{stdio:'inherit'});

// R2347: route native shell metadata and digest requests before generic static/tenant handling.
runR1314(process.execPath,['scripts/enable-r2347-photographer-ui-release.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2347-photographer-ui-release.mjs','apps/photographer-desktop/checks/test-r2347-ui-update.cjs'],{stdio:'inherit'});

runR1314(process.execPath,['scripts/r2402-desktop-chat.mjs'],{stdio:'inherit'});
// All Lab edits must precede browser fingerprinting.
runR1314(process.execPath,['scripts/r2388-lab.mjs'],{stdio:'inherit'});
// R2350: final Lab general service, in-app model naming and verified first storage selection.
runR1314(process.execPath,['scripts/enable-r2350-lab-settings.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2350-lab-settings.mjs'],{stdio:'inherit'});

runR1314(process.execPath,['scripts/r2389-delivery.mjs'],{stdio:'inherit'});
runR1314(process.execPath,['--test','scripts/test-r2388-lab.mjs','scripts/test-r2392-lab.mjs'],{stdio:'inherit'});
// R2354: rebuild Store hot-update payload after every late asset writer.
const finalStorePayloadScript='scripts/prepare-store-desktop-ui.mjs';
runR1314(process.execPath,[finalStorePayloadScript],{stdio:'inherit'});
// Assert final source parity, not merely internal manifest consistency.
{
  const {createHash}=await import('node:crypto');
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const manifest=JSON.parse(fs.readFileSync('dist/web/desktop-ui/manifest.json','utf8'));
  if(manifest.protocol!==1||manifest.channel!=='store'||hash(JSON.stringify(manifest.files))!==manifest.build)throw Error('R2354 invalid Store manifest');
  for(const [name,source] of [
    ['equipment-rental-portal.html','dist/api/equipment-rental-portal.html'],
    ['desktop-overlay.js','apps/store-desktop/desktop-overlay.js'],
    ['photobridge-r2186-equipment-finance.js','dist/web/photobridge-r2186-equipment-finance.js']
  ]){
    const digest=hash(fs.readFileSync(source));
    if(hash(fs.readFileSync('dist/web/desktop-ui/'+name))!==digest||manifest.files.find(file=>file.name===name)?.sha256!==digest)throw Error('R2354 stale Store payload: '+name);
  }
  const portal=fs.readFileSync('dist/web/desktop-ui/equipment-rental-portal.html','utf8');
  if(!portal.includes('id="pb2205StoreRevision"')||!portal.includes(fs.readFileSync('DEPLOY_REVISION.txt','utf8').trim())||!portal.includes('pb2205StableCards'))throw Error('R2354 Store revision markers missing');
}

// R2371: R2350 rewrites the shared JS after the first native snapshot.
// Regenerate after ALL asset writers and exercise the real digest route.
{
 const {generate}=await import('./enable-r2344-photographer-shell.mjs');
 const {makePhotographerUiRelease}=await import('../dist/api/photographer-ui-release.js');
 const {createHash}=await import('node:crypto');
 const web='dist/web',revision=fs.readFileSync('DEPLOY_REVISION.txt','utf8').trim();
 const m=generate(web,'dist/api',revision);
 const serve=makePhotographerUiRelease(web);
 if(!m.files.some(f=>f.path==='/assets/index-UIRefine-v655-r84.js'))throw Error('R2371 missing print bundle');
 for(const f of m.files){
  let status,bytes;
  const handled=serve({method:'GET'},{writeHead(code){status=code},end(data){bytes=data}},new URL(f.source+'?pbShell='+f.sha256,'https://photobridge.ir'));
  if(!handled||status!==200||bytes?.length!==f.size||createHash('sha256').update(bytes).digest('hex')!==f.sha256)
   throw Error('R2371 invalid final shell response '+f.source+' HTTP '+status);
 }
 console.log('[R2371] Verified final photographer download responses:',m.files.length,revision);
}
