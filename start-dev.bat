@echo off
title PersonaUX AI – Dev Server
color 0A
echo.
echo ============================================================
echo   PersonaUX AI ^| Development Startup
echo ============================================================
echo.

REM ── Backend ──────────────────────────────────────────────────
echo [1/4] Checking Python virtual environment...
if not exist "backend\venv\Scripts\activate.bat" (
    echo Creating virtual environment...
    cd backend
    python -m venv venv
    cd ..
)

echo [2/4] Installing backend dependencies...
cd backend
call venv\Scripts\activate.bat
pip install -r requirements.txt --quiet
if not exist ".env" (
    echo Creating .env from example...
    copy "..\\.env.example" ".env" >nul
)
echo Starting FastAPI backend on http://localhost:8000 ...
start "PersonaUX Backend" cmd /k "venv\Scripts\activate.bat && python run.py"
cd ..

REM ── Frontend ─────────────────────────────────────────────────
timeout /t 3 /nobreak >nul
echo [3/4] Installing frontend dependencies...
cd frontend
if not exist "node_modules" (
    npm install --silent
)
echo [4/4] Starting Vite frontend on http://localhost:5173 ...
start "PersonaUX Frontend" cmd /k "npm run dev"
cd ..

echo.
echo ============================================================
echo   Both servers are starting in separate windows.
echo   Frontend : http://localhost:5173
echo   Backend  : http://localhost:8000
echo   API Docs : http://localhost:8000/api/docs
echo ============================================================
echo.
echo Press any key to exit this window (servers keep running).
pause >nul
