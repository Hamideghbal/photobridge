@echo off
setlocal
cd /d "%~dp0"
if not defined PB_UPDATE_PRIVATE_KEY_PATH set /p "PB_UPDATE_PRIVATE_KEY_PATH=Full path to your PhotoBridge Ed25519 private PEM file: "
if not exist "%PB_UPDATE_PRIVATE_KEY_PATH%" goto failed
call npm ci || goto failed
call npm test || goto failed
call npm run build:signed || goto failed
start "" "%CD%\dist"
exit /b 0
:failed
echo Build or signature verification failed. Do not upload unsigned files.
pause
exit /b 1
