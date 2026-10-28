@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 LTS first.& pause & exit /b 1)
if not exist node_modules\sharp\package.json (
  call npm install
  if errorlevel 1 (pause & exit /b 1)
)
call npm run seed:demo
if errorlevel 1 (pause & exit /b 1)
start "" http://localhost:3000
call npm start
pause
