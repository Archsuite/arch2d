@echo off
cls
echo =========================================================
echo   Starting ArchitectCAD Desktop Runner (SaaS-Derived)
echo =========================================================
echo   - 100%% Live Code Sync with SaaS Web Engine
echo   - Running on Dedicated Port 8080 (Matches SaaS Server)
echo   - Seamless Auto-Connect to Existing SaaS Server if Active
echo   - Instant Hot-Reloading on Code Updates
echo   - Clean Server Shutdown on Window Close
echo =========================================================
echo.
node scripts/run-desktop-from-saas.js
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [ERROR] Desktop runner exited with code %ERRORLEVEL%.
  pause
)
