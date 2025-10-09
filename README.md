# 🚀 MatchWise - AI-Powered Invoice-PO Smart Matcher & Validator

An intelligent document processing system that automatically matches invoices with purchase orders using AI-powered OCR and smart validation algorithms.

![MatchWise Demo](https://via.placeholder.com/800x400/8b5cf6/ffffff?text=MatchWise+AI+Invoice+Matcher)

## 🌟 Features

- **🤖 AI-Powered OCR**: Dual extraction modes (Gemini OCR + PyPDF2 fallback)
- **⚡ Smart Matching**: Intelligent document pairing with confidence scoring
- **✅ Automated Validation**: Vendor, amount, and item-level verification
- **📊 Professional Reports**: Export validation results as clean PDFs
- **🔄 Real-time Toggle**: Switch between OCR methods on-the-fly
- **💾 Intelligent Caching**: Optimized performance with TTL-based caching
- **🎨 Modern UI**: Beautiful dark theme with glass morphism effects

## 🛠️ Tech Stack

https://www.loom.com/share/61177a613f42404b96dd2470c5062545?sid=580c88c8-b57d-4118-ae57-a6986921e2e4

### Backend

- **Framework**: FastAPI 0.104.1
- **Server**: Uvicorn with ASGI support
- **AI/OCR**: Google Gemini 2.5-flash API
- **PDF Processing**: PyPDF2 + Gemini OCR (dual mode)
- **Image Processing**: Pillow (PIL)
- **Data Validation**: Pydantic v2
- **Async Processing**: Python asyncio

### Frontend

- **Framework**: React 18+ with Hooks
- **Build Tool**: Vite
- **Icons**: Lucide React
- **PDF Export**: jsPDF + jspdf-autotable
- **Styling**: Inline styles with CSS-in-JS
- **HTTP Client**: Fetch API

### Infrastructure

- **Language**: Python 3.8+, JavaScript ES6+
- **Package Managers**: pip (Python), pnpm (Node.js)
- **CORS**: Enabled for cross-origin requests
- **File Uploads**: Multipart form data support

## 📁 Project Structure

```
invoice/
├── backend/                 # FastAPI backend server
│   ├── app.py              # Main application file
│   ├── requirements.txt    # Python dependencies
│   └── venv/              # Virtual environment (create this)
├── frontend/               # React frontend application
│   ├── src/
│   │   ├── InvoiceMatcher.jsx    # Main component
│   │   ├── main.jsx             # Entry point
│   │   └── index.css            # Global styles
│   ├── package.json        # Node.js dependencies
│   ├── vite.config.js      # Vite configuration
│   └── index.html          # HTML template
└── README.md              # This file
```

## 🚀 Quick Start

### Prerequisites

- **Python 3.8+** installed
- **Node.js 16+** installed
- **Google Gemini API Key** (get one from [Google AI Studio](https://makersuite.google.com/app/apikey))

### 1. 🔧 Backend Setup

#### Step 1: Navigate to Backend Directory

```bash
cd backend
```

#### Step 2: Create Python Virtual Environment

```bash
# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows PowerShell:
.\venv\Scripts\activate
# Windows CMD:
venv\Scripts\activate.bat
# Linux/Mac:
source venv/bin/activate
```

#### Step 3: Install Dependencies

```bash
pip install -r requirements.txt
```

#### Step 4: Set Environment Variables

```bash
# Option A: Set temporarily (current session only)
# Windows PowerShell:
$env:GEMINI_API_KEY="your-gemini-api-key-here"
# Windows CMD:
set GEMINI_API_KEY=your-gemini-api-key-here
# Linux/Mac:
export GEMINI_API_KEY="your-gemini-api-key-here"

# Option B: Create .env file (recommended)
echo GEMINI_API_KEY=your-gemini-api-key-here > .env
```

#### Step 5: Run Backend Server

```bash
# Development mode with auto-reload
python app.py

# OR using uvicorn directly
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

**✅ Backend will be running at:** `http://localhost:8000`

### 2. 🎨 Frontend Setup

#### Step 1: Navigate to Frontend Directory

```bash
cd ../frontend
```

#### Step 2: Install Dependencies

```bash
# Install using pnpm (recommended)
pnpm install

# OR using npm
npm install
```

#### Step 3: Run Development Server

```bash
# Start development server
pnpm run dev

# OR using npm
npm run dev
```

**✅ Frontend will be running at:** `http://localhost:5173`

## 📖 Usage Guide

### 1. **Upload Documents**

- Drag & drop or click to upload invoice files (PDF, JPG, PNG)
- Add corresponding purchase order files
- Supports multiple files simultaneously

### 2. **Configure OCR Method**

- Toggle between **Gemini OCR** (better for scanned PDFs) and **PyPDF2** (faster for text-based PDFs)
- Settings persist across sessions

### 3. **Process & Match**

- Click "Smart Match & Validate All" to start processing
- AI will extract data, match documents, and validate differences

### 4. **Review Results**

- View match confidence scores and validation status
- See detailed breakdowns of matched/mismatched items
- Review vendor similarity and amount differences

### 5. **Export Reports**

- Generate professional PDF reports with validation results
- Each match gets a separate page with complete details

## 🔧 Configuration

### Backend Configuration

```python
# Toggle PDF extraction method (in app.py)
USE_GEMINI_OCR_FOR_PDF = True  # Set to False for PyPDF2 mode

# Cache TTL settings
text_cache = FastCache(ttl_minutes=120)   # Text extraction cache
data_cache = FastCache(ttl_minutes=60)    # Structured data cache
compare_cache = FastCache(ttl_minutes=30) # Comparison cache

# Validation thresholds
PERCENTAGE_TOLERANCE = 0.5    # 0.5% amount tolerance
ABSOLUTE_TOLERANCE = 100.0    # $100 absolute tolerance
```

### API Endpoints

| Endpoint                       | Method | Description                     |
| ------------------------------ | ------ | ------------------------------- |
| `/api/health`                  | GET    | Health check and service info   |
| `/api/smart-match-and-compare` | POST   | Main processing endpoint        |
| `/api/validate-single-pair`    | POST   | Single document pair validation |
| `/api/toggle-pdf-method`       | POST   | Switch OCR method               |
| `/api/pdf-method`              | GET    | Get current OCR method          |
| `/api/cache-stats`             | GET    | View cache statistics           |
| `/api/clear-cache`             | POST   | Clear all caches                |

## 🧪 Testing

### Test Backend Health

```bash
curl http://localhost:8000/api/health
```

### Test OCR Method Toggle

```bash
curl -X POST http://localhost:8000/api/toggle-pdf-method
```

### Test Single Document Validation

```bash
curl -X POST http://localhost:8000/api/validate-single-pair \
  -F "invoice=@sample-invoice.pdf" \
  -F "po=@sample-po.pdf"
```

## 🔍 Troubleshooting

### Common Issues

**1. ModuleNotFoundError**

```bash
# Ensure virtual environment is activated
.\venv\Scripts\activate
pip install -r requirements.txt
```

**2. Port 8000 already in use**

```bash
# Use different port
uvicorn app:app --reload --port 8001
```

**3. Gemini API errors**

```bash
# Verify API key is set
echo $env:GEMINI_API_KEY  # PowerShell
```

**4. CORS errors in browser**

- Ensure backend is running on `localhost:8000`
- Check that CORS is enabled in FastAPI (already configured)

### Performance Tips

1. **Use PyPDF2 for text-based PDFs** - Toggle to PyPDF2 mode for faster processing
2. **Batch processing** - Upload multiple files simultaneously for parallel processing
3. **Monitor cache usage** - Check `/api/cache-stats` for optimization opportunities
4. **Clear cache periodically** - Use `/api/clear-cache` after method changes

## 📊 Validation Logic

### Match Scoring Algorithm

1. **Vendor Matching** (40% weight) - String similarity analysis
2. **Amount Matching** (35% weight) - Percentage and absolute tolerance
3. **Document Number** (15% weight) - Similarity scoring
4. **Date Proximity** (10% weight) - Date comparison

### Item Matching Criteria

1. **Model Number Match** - Exact model number matching (highest priority)
2. **Name Similarity** - 85%+ similarity threshold
3. **Supporting Evidence** - Quantity and price matching for confidence boost

### Validation Status

- **✅ Approved** - 85%+ confidence, all critical matches pass
- **⚠️ Needs Review** - 60-84% confidence, minor discrepancies
- **❌ Rejected** - <60% confidence, major mismatches

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Google Gemini AI](https://ai.google.dev/) for OCR capabilities
- [FastAPI](https://fastapi.tiangolo.com/) for the excellent web framework
- [React](https://reactjs.org/) for the UI framework
- [Lucide Icons](https://lucide.dev/) for beautiful icons
- [jsPDF](https://github.com/parallax/jsPDF) for PDF generation

---

## 🚨 Important Notes

- **API Key Security**: Never commit API keys to version control
- **File Limits**: Backend processes up to 10 files per request
- **Supported Formats**: PDF, JPG, JPEG, PNG files
- **Cache Management**: Caches automatically expire based on TTL settings

---

**Made with ❤️ for intelligent document processing**

_For support or questions, please open an issue on GitHub._
