@echo off
echo 🚀 MatchWise Setup Script (Windows)
echo ===================================

REM Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python is not installed. Please install Python 3.8+ first.
    pause
    exit /b 1
)

REM Get Python version
for /f "tokens=2" %%i in ('python --version') do set python_version=%%i
echo ✅ Python %python_version% detected

REM Setup Backend
echo.
echo 🔧 Setting up Backend...
cd backend

REM Create virtual environment if it doesn't exist
if not exist "venv" (
    echo 📦 Creating Python virtual environment...
    python -m venv venv
) else (
    echo 📦 Virtual environment already exists
)

REM Activate virtual environment
echo 🔌 Activating virtual environment...
call venv\Scripts\activate.bat

REM Install dependencies
echo 📥 Installing Python dependencies...
pip install --upgrade pip
pip install -r requirements.txt

echo.
echo ✅ Backend setup complete!
echo.

REM Setup Frontend
echo 🎨 Setting up Frontend...
cd ..\frontend

REM Check if pnpm is installed, otherwise use npm
where pnpm >nul 2>&1
if errorlevel 1 (
    echo 📦 Installing Node.js dependencies with npm...
    npm install
) else (
    echo 📦 Installing Node.js dependencies with pnpm...
    pnpm install
)

echo.
echo ✅ Frontend setup complete!
echo.

REM Final instructions
echo 🎉 Setup Complete!
echo ==================
echo.
echo Next steps:
echo 1. Set your Gemini API key:
echo    set GEMINI_API_KEY=your-api-key-here
echo.
echo 2. Start the backend server:
echo    cd backend ^&^& python app.py
echo.
echo 3. Start the frontend (in a new terminal):
echo    cd frontend ^&^& pnpm run dev
echo.
echo 4. Open http://localhost:5173 in your browser
echo.
echo Happy matching! 🚀
pause