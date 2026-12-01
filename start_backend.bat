@echo off
title PersonaUX AI - Backend Server
cd /d "%~dp0backend"
if not exist "venv\Scripts\activate.bat" (
    echo Creating Python virtual environment...
    python -m venv venv
)
call venv\Scripts\activate.bat
pip install -r requirements.txt --quiet
if not exist ".env" (
    if exist "..\.env.example" copy "..\.env.example" ".env" >nul
)
echo Starting PersonaUX AI Backend on http://localhost:8000 ...
python run.py
