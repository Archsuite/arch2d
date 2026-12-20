@echo off
echo Starting Dedicated PWA / Desktop App Preview Server...
echo =========================================================
echo This server simulates the live Cloudflare production environment locally.
echo Use this to test the "Install Desktop App" PWA functionality.
echo.
echo NOTE: Code changes will NOT auto-refresh while using this server!
echo You must run "npx vite build" first if you changed code.
echo.
call npm run preview -- --host --open
pause
