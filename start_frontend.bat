@echo off
title PersonaUX AI - Frontend Dashboard
cd /d "%~dp0frontend"
if not exist "node_modules" (
    echo Installing frontend dependencies...
    npm install
)
echo Starting PersonaUX AI Frontend on http://localhost:5173 ...
npm run dev
