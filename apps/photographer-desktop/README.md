# PhotoBridge Photographer

Build on Windows 10/11 x64 with Node 22 using `npm ci`, `npm test`, then `npm run build`.
The manual Windows candidate workflow also accepts the photographer target.
Windows 7 cannot run this Electron generation. A separate unsupported Chromium runtime
would expose accounts to unpatched browser defects.

The installed app opens the existing photographer panel at https://photobridge.ir/photographer.
The R2298 web and API changes must be deployed together before testing native uploads.
The regular web uploader remains in use for albums, impersonation and existing remote drafts.
Only new print orders use the native queue. Wait for the saved-on-device confirmation
before quitting or rebooting. Closing the window hides it in the tray. Enable startup
from the tray to resume at sign-in. If the session expires, sign back into the original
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

Before release, sign and verify the Windows installer and publish its latest.yml,
blockmap and installer together at the configured HTTPS feed. The CI artifact alone
does not publish an update. Test on Windows with a controlled account and two labs.
Interrupt a transfer, close the window, reboot and verify the original order and
file counts at the intended lab. Check prepaid orders separately for receipt requirements.

After the root build run `node --test scripts/test-r2298-photographer.mjs`.
With Playwright and Chromium available run
`PB_PHOTOGRAPHER_QUEUE=1 node scripts/test-r1854-print-recovery-browser.cjs` from the repository root.
