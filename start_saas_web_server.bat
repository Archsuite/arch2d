@echo off
echo Starting Dedicated ZyneCAD Web SaaS Server...
echo =========================================================
echo This server auto-refreshes your browser instantly whenever code is updated.
echo It will open directly to your original Landing Page with HD video showcase.
echo.
call npx vite --host --open /index.html --port 8080
pause


