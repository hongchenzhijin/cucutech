@echo off
REM ------------------------------------------------------------------
REM  CucuTech tracker dashboard
REM  Builds dashboard\tracker-data.js from PLAN.md, opens the dashboard,
REM  then keeps watching PLAN.md so the open page updates by itself.
REM  Close this window to stop watching.
REM ------------------------------------------------------------------
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo Node.js was not found. Install it from https://nodejs.org and try again.
    pause
    exit /b 1
)

node tools\build-tracker.mjs
if errorlevel 1 (
    echo Could not build the tracker from PLAN.md.
    pause
    exit /b 1
)

start "" "%~dp0dashboard\index.html"
node tools\build-tracker.mjs --watch
endlocal
