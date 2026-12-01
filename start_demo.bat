@echo off
title ShopEasy Demo App
cd /d "%~dp0demo-app"
if not exist "node_modules" (
    echo Installing demo-app dependencies...
    npm install
)
echo Starting ShopEasy Demo App on http://localhost:3001 ...
npm run dev
