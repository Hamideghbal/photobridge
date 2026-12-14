@echo off
setlocal
cd /d "%~dp0"
if exist "runtime\node.exe" set "PATH=%CD%\runtime;%PATH%"
if exist "%ProgramFiles%\nodejs\npm.cmd" if not exist "runtime\npm.cmd" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where npm.cmd >nul 2>nul || goto missing
where node.exe >nul 2>nul || goto missing
call npm.cmd ci || goto failed
call npm.cmd test || goto failed
call npm.cmd run build:signed || goto failed
start "" "%CD%\dist"
exit /b 0
:missing
echo Use the complete portable Builder ZIP or install Node.js 22 with npm.
echo To sign a prebuilt installer use the Offline Signer ZIP.
pause
exit /b 1
:failed
echo Build or signature verification failed. Do not upload unsigned files.
pause
exit /b 1
