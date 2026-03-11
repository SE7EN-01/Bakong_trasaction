@echo off
TITLE Bakong Project Runner
echo ==========================================
echo    STARTING BAKONG FRONTEND AND BACKEND
echo ==========================================

cd /d "%~dp0"

echo [1/2] Launching Backend Server (Port 5000)...
start "Bakong Backend" cmd /k "cd bakong-backend && python main.py"

echo [2/2] Launching Frontend Server (Vite)...
start "Bakong Frontend" cmd /k "cd bakong-frontend && npm run dev"

echo.
echo Both servers have been launched in separate windows!
echo ------------------------------------------
echo Frontend App: http://localhost:5173
echo Backend API:  http://127.0.0.1:5000
echo ------------------------------------------
echo Close this window or press any key to exit.
pause >nul
