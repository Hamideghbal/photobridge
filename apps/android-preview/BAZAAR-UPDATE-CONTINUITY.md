# Bazaar update continuity

The original 0.6.3 candidate is preserved on commit `65b67bd74d3dc31f0853421cf9bb69cbc11a9549` / run 49013381532. The owner's screenshot shows the package is ready to publish; verify in Bazaar's version panel that the reviewed file is indeed version 0.6.3 (code 13). The original ZIP and its APK were verified against SHA-256. No key change, app data migration, server change or Bazaar submission is made by this branch.

This 0.6.4 candidate is a minimal version-only runtime change (14); it intentionally uses the same pinned web source so an on-device upgrade can isolate signing and data continuity. The build is signed with the original certificate and fails closed if the certificate, package ID, version metadata, or distribution type differs. No debug or unsigned build should be uploaded.

## Release gate (owner/device tests)
1. Keep the original encrypted signing-key backup and its password separately, offline; never recreate the key or expose it in Git/chat.
2. On a spare Android device, use only the signed Bazaar 0.6.3 APK, confirm login/privacy and a synthetic order (not a customer order). Complete any active real uploads first.
3. Install 0.6.4 over 0.6.3 without uninstalling. Verify account/session, archived orders, draft/native upload queue and no duplicate processing. Test interrupted upload/restart on synthetic data. Ensure the original APK is not a debug build.
4. Verify privacy policy, support inbox/report reception, photo rights/access control and Bazaar payment rules; review live server routes, physical checkout and digital purchases with the correct channel. The Bazaar approval screenshot is not an end-to-end test.
5. If checks pass, publish the already-reviewed 0.6.3 through Bazaar. The 0.6.4 APK is a test-only future candidate until new review and explicit release approval; never upload it automatically.
6. For later releases, set versionCode strictly above the most recently approved build and versionName to the next release, update the baseline JSON only after approval with exact build metadata (retain original package and certificate), pin the selected web release SHA, run CI and repeat the real-device test. Never downgrade by reinstall/uninstall; ship fixes as higher versionCodes.
7. Save each exact approved APK and checksum somewhere durable; GitHub artifacts expire. Keep public app name unchanged and use the Marketplace for Android updates. Web and Windows remain separate.

Existing outstanding policy/device checklist: BAZAAR-REVIEW.md. Internal review-candidate metadata does not imply Marketplace publication authorization.
