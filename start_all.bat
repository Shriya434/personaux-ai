@echo off
title PersonaUX AI - Start All Services
echo.
echo ============================================================
echo   PersonaUX AI - Full Stack Startup
echo ============================================================
echo.
echo [1/3] Starting Backend (http://localhost:8000)...
start "PersonaUX Backend" cmd /k "%~dp0start_backend.bat"
timeout /t 3 /nobreak >nul

echo [2/3] Starting Demo Website (http://localhost:3001)...
start "ShopEasy Demo App" cmd /k "%~dp0start_demo.bat"
timeout /t 2 /nobreak >nul

echo [3/3] Starting Frontend Dashboard (http://localhost:5173)...
start "PersonaUX Frontend" cmd /k "%~dp0start_frontend.bat"

echo.
echo ============================================================
echo   All 3 services are starting in separate windows:
echo   - PersonaUX Dashboard : http://localhost:5173
echo   - Backend API         : http://localhost:8000
echo   - API Docs (Swagger)  : http://localhost:8000/api/docs
echo   - ShopEasy Demo App   : http://localhost:3001
echo ============================================================
echo.
pause
