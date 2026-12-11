@echo off
setlocal
cd /d "%~dp0"

echo ==========================================
echo    Tabletop Hermit v2 - Solo VTT Launcher
echo ==========================================

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Error: Node.js (v20+) is required to launch Tabletop Hermit.
  echo Download it from https://nodejs.org/ and run this launcher again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo.
  echo [1/2] Installing dependencies ^(first run only^)...
  call npm install
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

if "%~1"=="--dev" (
  echo.
  echo Starting development server and opening browser...
  call npm run dev
  exit /b %errorlevel%
)

if not exist "dist" (
  set NEED_BUILD=1
)
if "%~1"=="--rebuild" (
  set NEED_BUILD=1
)

if defined NEED_BUILD (
  echo.
  echo [2/2] Building offline PWA bundle...
  call npm run build
  if errorlevel 1 (
    echo Build failed.
    pause
    exit /b 1
  )
)

echo.
echo Launching Tabletop Hermit v2 in your browser...
echo Tip: Click the "Install" icon in Edge/Chrome's address bar to pin it as a permanent offline desktop app!
echo Close this window ^(or press Ctrl+C^) when you are done.
echo.
call npm start
