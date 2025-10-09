#!/bin/bash

echo "🚀 MatchWise Setup Script"
echo "========================="

# Check if Python is installed
if ! command -v python &> /dev/null; then
    echo "❌ Python is not installed. Please install Python 3.8+ first."
    exit 1
fi

# Check Python version
python_version=$(python --version 2>&1 | cut -d' ' -f2)
echo "✅ Python $python_version detected"

# Setup Backend
echo ""
echo "🔧 Setting up Backend..."
cd backend

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    echo "📦 Creating Python virtual environment..."
    python -m venv venv
else
    echo "📦 Virtual environment already exists"
fi

# Activate virtual environment
echo "🔌 Activating virtual environment..."
if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" ]]; then
    # Windows
    source venv/Scripts/activate
else
    # Linux/Mac
    source venv/bin/activate
fi

# Install dependencies
echo "📥 Installing Python dependencies..."
pip install --upgrade pip
pip install -r requirements.txt

echo ""
echo "✅ Backend setup complete!"
echo ""

# Setup Frontend
echo "🎨 Setting up Frontend..."
cd ../frontend

# Check if pnpm is installed, otherwise use npm
if command -v pnpm &> /dev/null; then
    echo "📦 Installing Node.js dependencies with pnpm..."
    pnpm install
else
    echo "📦 Installing Node.js dependencies with npm..."
    npm install
fi

echo ""
echo "✅ Frontend setup complete!"
echo ""

# Final instructions
echo "🎉 Setup Complete!"
echo "=================="
echo ""
echo "Next steps:"
echo "1. Set your Gemini API key:"
echo "   export GEMINI_API_KEY='your-api-key-here'"
echo ""
echo "2. Start the backend server:"
echo "   cd backend && python app.py"
echo ""
echo "3. Start the frontend (in a new terminal):"
echo "   cd frontend && pnpm run dev"
echo ""
echo "4. Open http://localhost:5173 in your browser"
echo ""
echo "Happy matching! 🚀"