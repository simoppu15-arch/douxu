@echo off
cd /d "%~dp0"
set "TEMP=%~dp0.cache\tmp"
set "TMP=%~dp0.cache\tmp"
if not exist "%TEMP%" mkdir "%TEMP%"
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24 LTS, then run this file again.
  pause
  exit /b 1
)
if not exist node_modules node scripts/install-dependencies.mjs
if errorlevel 1 (
  pause
  exit /b 1
)
start "" http://127.0.0.1:4380
call npm start
pause
