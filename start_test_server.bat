@echo off
echo Starting Dedicated DSA CAD Live Auto-Updating Server...
echo =========================================================
echo This server auto-refreshes your browser instantly whenever code is updated.
echo.
call npm run dev -- --host --open --port 8080
pause
