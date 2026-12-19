# Photographer Legacy — isolated Windows compatibility candidate

**Test-only; do not upload to the existing signed photographer updater or publish to production.**
Electron 22.3.27 (Chromium 108, Node 16) is the last Windows 7/8/8.1 generation and no longer receives security fixes. Use a disposable test account and synthetic photographs. Do not rely on Windows 7 for sensitive customer work; upgrade to a supported OS for production use.

This candidate stages a copy of the exact current photographer application and targets Electron 22 for x86 and x64. The main package, current Electron 42 installer, signed production update feed, and deployment files are unchanged. Legacy has its own app ID, install name, profile, cookies, encrypted queue and startup identity. It never downloads the normal signed EXE. Legacy installers must be separately reviewed and signed; no installer is automatically published.

Compatibility: authenticated requests use Electron 22's Chromium net.request with explicit session cookies, HTTPS, no redirects and origin restrictions. External storage uses a separate transient session without photographer cookies or private headers. Native durable queue code and DPAPI remain intact. The UI uses the existing browser service-worker/cache path rather than the newer local UI snapshot interceptor; a first online visit is necessary, and full offline parity with the modern shell is not established.

## Build
On a supported Windows development machine with Node 22:
```powershell
cd apps/photographer-desktop
$env:ELECTRON_SKIP_BINARY_DOWNLOAD = '1'
npm ci
npm test
node --test legacy/test.cjs
node legacy/build-candidate.cjs x64
node legacy/build-candidate.cjs ia32
```
Artifacts appear separately in `legacy-build/<arch>/dist`. Remove that architecture's staging directory only when rebuilding; not the user's installed profile or queue.

## Required before any distribution
Test both actual Windows 7 SP1 (32 and 64 bit) and Windows 8.1 with the latest applicable OS updates and valid TLS. Install alongside the modern program on Windows 10/11 and verify separate shortcuts, profile and updater. Confirm login using a controlled test account, print/gallery/store navigation, fonts, tray, offline cache after online warm-up, interruption/restart/resume, verified single test submission, pause/cancel and manual reinstall. Never relax certificate validation or browser sandbox. Windows Server CI is only a packaging/launch smoke test, not real Windows 7 validation.
