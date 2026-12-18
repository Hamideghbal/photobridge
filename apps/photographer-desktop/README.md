# PhotoBridge Photographer

Build on Windows 10/11 x64 with Node 22 using `npm ci`, `npm test`, then `npm run build`.
The manual Windows candidate workflow also accepts the photographer target.
Windows 7 cannot run this Electron generation. A separate unsupported Chromium runtime
would expose accounts to unpatched browser defects.

The installed app opens the existing photographer panel at https://photobridge.ir/photographer.
The R2298 web and API changes must be deployed together before testing native uploads.
The regular web uploader remains in use for albums, impersonation and existing remote drafts.
Only new print orders use the native queue. Wait for the saved-on-device confirmation
before quitting or rebooting. Closing the window hides it in the tray. Startup is enabled on first launch. Toggle it
from the tray. The worker runs at sign-in before the page loads. If the session expires, sign back into the original
account. A different user cannot send the stored job under their account.

Each file is encrypted with AES-GCM in the per-user originals directory.
Electron safeStorage protects the batch key and metadata with Windows DPAPI.
Use a local NTFS volume with space for a full copy. There is no automatic deletion,
including partial staging directories. Do not remove the Windows profile or the queue.
The current server supports one PUT per original. A broken transfer retries the whole
missing file after the storage probe. Multipart resume would require server-owned upload
IDs, persisted part checksums/ETags, scoped renewals, completion and abort operations.
SHA256 protects the local copy and binds registration metadata. Remote probing checks
state and byte length, not an independently computed remote SHA256.

## Windows build and signing

Use a clean checkout on Windows 10 or 11 x64 with Node 22. Run Build-Signed.cmd
in this directory and enter the local path to the same Ed25519 PEM private key used
for Lab and Store. The key must stay outside the project. For encrypted keys use
PB_UPDATE_PASSPHRASE in the local process environment. The shell equivalent is

```powershell
npm ci
npm test
$env:PB_UPDATE_PRIVATE_KEY_PATH = 'D:\Keys\PhotoBridge.pem'
npm run build:signed
```

For the next release increment the package version and lockfile together before
building. Upload the EXE and its matching JSON from dist in the platform admin
guide panel under «برنامه ویندوز عکاسان». The public download appears at
/photographer after a verified upload. The app checks the signed site feed at
startup, every fifteen minutes, on return to the window or restored connectivity, or with Ctrl+Shift+U. This signature verifies the
PhotoBridge update manifest. Windows Authenticode requires a separate certificate.
The manual GitHub candidate is unsigned. Install the first site build manually
over the old GitHub-feed version to switch channels.

At sign-in the tray worker starts without loading a page. A single click shows
alerts, a double click opens the app. Ctrl+Shift+N opens alerts. Ctrl+Shift+R
refreshes web UI. Upload confirmations include work recovered during startup.
Order transitions are sampled every two minutes and may coalesce between polls.
Sign in again if credentials expire. Test on Windows with a controlled account,
network interruption and restart after the saved-on-device confirmation.

The Windows workflow supplies two standalone ZIPs. Extract the complete archive
before use. The Offline Signer includes a Windows Node runtime and a prebuilt
installer. Run Sign-Installer.cmd, select your PEM file locally, then upload only
the matching EXE and JSON from dist. It works without npm or a network connection.
The source Builder includes npm and requires internet for dependency downloads.
Build-Signed.cmd opens the same file picker after compilation.

## R2303 / 1.0.4 recovery candidate
Based on the R2300 (1.0.1) native transport and startup behavior; retains the signed installer channel and compatible encrypted queue files. Notification center is a local single-load window using the bundled project Vazirmatn font, open/close actions and verified-file progress (not byte progress). The worker runs independently of the notice window. No offline page/profile changes. Real Windows and live lab upload verification is still required. Install over the previous app without clearing its data. The native alert is suppressed only when the matching R2303 web change is deployed. Run Build-Signed.cmd as administrator if winCodeSign extraction requires symbolic link privilege.

## R2304 / 1.0.5
Persistent local completion history, immediate cold-start/network-reconnect retry from the encrypted queue, explicit waiting-for-auth/offline states, per-file durable checkpoint, and measured upload progress. Uses the existing Electron session; does not extend or bypass revoked login. A previously interrupted browser-only send that never reached the native queue is not automatically migrated. First deploy R2303+ web handoff; then test real Windows including reboot with the main window never opened. Progress includes a fraction of the current file, not aggregate bytes. No production delivery has been confirmed.

## R2305 / 1.0.7
Retains the 1.0.6 fetch transport. Durable local cancellation markers and scoped server cancellation require the matching web/API deployment. Startup stays in tray; notifications display lab names and cancellation actions. Local originals remain intact. Already submitted orders must use ordinary server cancellation. Real Windows and live lab validation still required.

## R2306 / 1.0.8
Native handoff uses a scoped browser checkpoint acknowledgement, SPA return instead of location.assign, one progress/control card per job, persistent manual pause, centered version and connectivity in photographer header, and a styled optional-profile modal. Requires the matching server/web deployment. Profile fields are existing supported fields only; no new identity-document schema. Real Windows and production verification remain required.

## R2307 / 1.0.9
Native title version/network, compact transfer panel, server order number, inline cancellation with local/server distinction, restart transfer popup and combined profile/map modal. Matching web/API deployment and Windows validation required.

## R2308 / 1.0.10
Compact upload layout without scroll, single-row confirmation, once-only completion popup even when progress was dismissed. Optional profile now uses existing settings/location page and existing map, not another modal. Native settings navigation is SPA-only, avoiding nested utility iframe; web and API deployment required. No changes to queue transport or database schema. Windows and live settings navigation require validation.

## R2309 / 1.0.11
Text-only top-row controls, confirmed deletion notice, expanding multi-job compact panel, request abort and queue wake on reconnect plus manual retry. Native-only routing for new print jobs, same-origin parent bridge for embedded documents. Existing browser drafts with separate server order IDs are not silently migrated or duplicated. A styled confirmation replaces raw order deletion dialogs. Fix previous asset cache token ordering so old build checks remain valid. Windows and server validation required.

## R2310 / 1.0.12
Install the matching web build and open the photographer portal online before disconnecting. A desktop-only service worker keeps the SPA and local JS, styles and fonts. The fetch wrapper encrypts JSON snapshots with a session-specific key. An expired or changed photographer session requires a fresh online visit. Snapshots are for reading only. Live actions such as deletion still require server confirmation. Photo submission uses the encrypted native queue and resumes with the same account. External media, maps and uncached data require connectivity.

Run node --test apps/photographer-desktop/test.cjs and python qa/photographer-offline.py. On Windows check offline startup, selecting a lab, adding photos, restarting the application and reconnecting, then verify a single order number and its deletion notice.

## R2312 / 1.0.14
The notice panel uses the Lab title bar and content sizing. While signed in, open each lab and gallery online so the photographer desktop can save the web shell, scoped data and displayed gallery previews. Offline lab selection only switches to a saved active membership with matching home data. The queue retains the target lab and validates it on reconnect. Restoring an unchanged print selection does not write another checkpoint. Expired sessions require a new online visit.

After a production build, run node qa/photographer-offline-print.cjs with Playwright, Chromium and sharp, plus python qa/photographer-offline.py and python qa/photographer-notices.py. The print test uses a loopback server and a test vault, checks the restored draft version and reopens the native queue with a simulated transport.

### Optional separate signing identity

For normal releases use Sign-Installer.cmd with the matching private key.
To prepare a future independent identity only, run the following in PowerShell
from the offline signer directory. This creates a separate encrypted PKCS#8
file and a public key in a new directory under the current Windows user.
Keep the private file and password offline. Only public.pem may be shared for
review and enrollment in the server and desktop trust configuration. Generating
this pair does not change installed trust or authorize it to sign existing builds.

```powershell
$secret = Read-Host "New password (minimum 16 characters)" -AsSecureString
try {
  $env:PB_UPDATE_PASSPHRASE = [System.Net.NetworkCredential]::new('', $secret).Password
  .\runtime\node.exe .\sign.cjs --new-key
} finally {
  Remove-Item Env:PB_UPDATE_PASSPHRASE -ErrorAction SilentlyContinue
  $secret.Dispose()
}
```

## R2317 / 1.0.17
Native update polling on startup, focus, resume and reconnect; keyboard shortcuts remain active with the menu bar hidden. Signed installer must be built and uploaded with its matching manifest; existing queue and offline data are retained. The web revision checker applies changes on a safe chooser/login screen and defers while editing or uploading. Real Windows verification is required.

## R2318 / 1.0.18 update verification candidate
Keep the previous installed executable open on a safe chooser screen while deploying the R2318 web release. The success notice confirms the actually loaded revision. The Store collaboration response uses the Lab-style nonblocking message. For the separate native update test build/sign 1.0.18, upload the matching EXE and JSON in the photographer Windows admin upload section, then check for updates from the older app tray menu. The native notification header displays its actual executable version. Never replace the public signing key merely to make a test pass.

## R2319 / 1.0.19
Native Windows tray context uses a local sandboxed RTL menu and a themed UI refresh confirmation. The server Store chooser uses encrypted account-scoped offline snapshots and retries transient failures. Reopen each Store chooser online once after deploying to warm its new service worker. Old executable 1.0.16 cannot acquire new native tray code until a matching signed installer is installed. On an older cached web revision, a one-time manual refresh may be necessary before testing subsequent automatic updates. Verify online to offline to online transitions and the 22px tariff prices on a real Windows device.

### R2344 — version 1.0.25: installed, versioned UI snapshot

- Run the final Liara build first, then build the signed Windows installer. With the full repo, the installer reads the generated `dist/web/pb-native-shell/manifest.json`. A standalone builder downloads that exact public production manifest before electron-builder runs; it refuses to package an incomplete snapshot or one older than R2344. Set `PB_PHOTO_UI_EXPECTED_REVISION` to the desired deployment revision for standalone release builds.
- Optional: set `PB_PHOTO_UI_SOURCE` to the final, generated `dist/web` directory to build without fetching UI files from production. The source must include the manifest and matching files.
- The resulting installer contains the public photographer SPA, rental and CRM entry HTML, scripts, styles, project font, and referenced static artwork. The first run reads these from disk; authentication and account-specific data remain separate and online unless already available through the existing encrypted per-session offline cache.
- New UI revisions download only changed SHA-256 blobs via HTTPS. The complete candidate is checked before activation; the previous local snapshot remains in use until the native idle/editing guard permits a reload. The original signed EXE updater and background order queue are unchanged.
- Windows release smoke test: fresh install, offline launch of shell, online login as a normal photographer, logout/login as admin with extra tabs, verify Store and project font on first load, open print/gallery/store, confirm an edited order remains intact during a UI update, verify sending queued photos after reconnect. Do not publish the EXE until this test passes.
