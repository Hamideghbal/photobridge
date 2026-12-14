@echo off
setlocal
cd /d "%~dp0"
if not exist "runtime\node.exe" (
  echo Extract the entire PhotoBridge Offline Signer ZIP first.
  pause
  exit /b 1
)
"runtime\node.exe" sign.cjs --offline
if errorlevel 1 (
  echo No new signature was issued. Do not upload files.
  pause
  exit /b 1
)
start "" "%CD%\dist"
