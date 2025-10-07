import io
import os
import re
import json
import asyncio
import hashlib
from typing import List, Dict, Optional, Tuple
from datetime import datetime, timedelta
import PyPDF2
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google.generativeai import configure, GenerativeModel
from PIL import Image
from pydantic import BaseModel
import time
from difflib import SequenceMatcher

# ---------------------------
# Configuration: Choose PDF extraction method
# ---------------------------
USE_GEMINI_OCR_FOR_PDF = True  # Set to False to use PyPDF2 instead

# ---------------------------
# FastAPI setup
# ---------------------------
app = FastAPI(title="Lightning-Fast Invoice-PO Smart Matcher & Validator")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------
# Gemini API setup
# ---------------------------
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "AIzaSyAmwBONGLBFfYp7J1Qp2dSgy7XKaAGFNo0")
configure(api_key=GEMINI_API_KEY)

# Create a single model instance for reuse with vision support
gemini_model = GenerativeModel('gemini-2.5-flash')

# ---------------------------
# Simple Cache
# ---------------------------
class FastCache:
    def __init__(self, ttl_minutes=60):
        self.cache = {}
        self.ttl = timedelta(minutes=ttl_minutes)
    
    def get(self, key: str):
        if key in self.cache:
            value, timestamp = self.cache[key]
            if datetime.now() - timestamp < self.ttl:
                return value
            del self.cache[key]
        return None
    
    def set(self, key: str, value):
        self.cache[key] = (value, datetime.now())
    
    def clear(self):
        self.cache.clear()

# Global caches
text_cache = FastCache(ttl_minutes=120)
data_cache = FastCache(ttl_minutes=60)
compare_cache = FastCache(ttl_minutes=30)

# ---------------------------
# Helpers
# ---------------------------
def hash_bytes(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()

def hash_text(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()

# ---------------------------
# PDF Text Extraction - Dual Method Support (Cached)
# ---------------------------
async def extract_pdf_text(file_bytes: bytes, file_hash: str) -> Optional[str]:
    """
    Extract text from PDF using either:
    1. Gemini OCR (USE_GEMINI_OCR_FOR_PDF = True) - Better for scanned/image PDFs
    2. PyPDF2 (USE_GEMINI_OCR_FOR_PDF = False) - Faster for text-based PDFs
    """
    cache_key = f"pdf_{file_hash}_{'gemini' if USE_GEMINI_OCR_FOR_PDF else 'pypdf'}"
    cached = text_cache.get(cache_key)
    if cached:
        print(f"✓ Cache hit: PDF {file_hash[:8]}")
        return cached
    
    try:
        if USE_GEMINI_OCR_FOR_PDF:
            # Method 1: Gemini OCR (better accuracy, handles scanned PDFs)
            prompt = "Extract all text from this PDF document. Return only the text content, preserving the structure and formatting as much as possible."
            
            response = await asyncio.to_thread(
                gemini_model.generate_content,
                [prompt, {"mime_type": "application/pdf", "data": file_bytes}]
            )
            
            result = response.text.strip()
            print(f"✓ PDF extracted via Gemini OCR: {file_hash[:8]}")
        else:
            # Method 2: PyPDF2 (faster, works for text-based PDFs)
            pdf_file = io.BytesIO(file_bytes)
            pdf_reader = PyPDF2.PdfReader(pdf_file)
            text = "\n".join([page.extract_text() or "" for page in pdf_reader.pages])
            result = text.strip()
            print(f"✓ PDF extracted via PyPDF2: {file_hash[:8]}")
        
        text_cache.set(cache_key, result)
        return result
    except Exception as e:
        print(f"✗ PDF extraction error: {e}")
        # Fallback: If Gemini OCR fails, try PyPDF2
        if USE_GEMINI_OCR_FOR_PDF:
            try:
                print(f"⚠️ Gemini OCR failed, falling back to PyPDF2...")
                pdf_file = io.BytesIO(file_bytes)
                pdf_reader = PyPDF2.PdfReader(pdf_file)
                text = "\n".join([page.extract_text() or "" for page in pdf_reader.pages])
                result = text.strip()
                text_cache.set(cache_key, result)
                print(f"✓ PDF extracted via PyPDF2 (fallback): {file_hash[:8]}")
                return result
            except Exception as fallback_error:
                print(f"✗ PyPDF2 fallback also failed: {fallback_error}")
                return None
        return None

# ---------------------------
# Image Text Extraction (Cached)
# ---------------------------
async def extract_image_text(file_bytes: bytes, file_hash: str) -> Optional[str]:
    cache_key = f"img_{file_hash}"
    cached = text_cache.get(cache_key)
    if cached:
        print(f"✓ Cache hit: Image {file_hash[:8]}")
        return cached
    
    try:
        image = Image.open(io.BytesIO(file_bytes))
        prompt = "Extract all text from this document. Return only the text."
        response = await asyncio.to_thread(
            gemini_model.generate_content,
            [prompt, image]
        )
        result = response.text.strip()
        text_cache.set(cache_key, result)
        return result
    except Exception as e:
        print(f"✗ Image extraction error: {e}")
        return None

# ---------------------------
# Extract Structured Data (Individual, Cached)
# ---------------------------
async def extract_structured_data(text: str, doc_type: str) -> Optional[Dict]:
    text_hash = hash_text(text[:2000])
    cache_key = f"struct_{doc_type}_{text_hash}"
    
    cached = data_cache.get(cache_key)
    if cached:
        print(f"✓ Cache hit: {doc_type} data")
        return cached
    
    limited_text = text[:3000]  # Increased for better extraction
    
    prompt = f"""Extract data from this {doc_type}. Return ONLY valid JSON:

{limited_text}

IMPORTANT: For items, extract the complete item name/description and model number if present.

{{
  "document_type": "{doc_type}",
  "document_number": "string",
  "date": "string",
  "vendor_name": "string",
  "vendor_email": "string or null",
  "items": [{{"name": "string", "model": "string or null", "quantity": 0, "unit_price": 0, "total_price": 0}}],
  "subtotal": 0,
  "tax": 0,
  "total": 0
}}"""

    try:
        response = await asyncio.to_thread(gemini_model.generate_content, prompt)
        result_text = response.text.strip()
        
        # Clean JSON
        result_text = re.sub(r'^```(?:json)?\s*', '', result_text)
        result_text = re.sub(r'\s*```$', '', result_text)
        
        parsed = json.loads(result_text)
        data_cache.set(cache_key, parsed)
        return parsed
    except Exception as e:
        print(f"✗ Structured data extraction error: {e}")
        return None

# ---------------------------
# IMPROVED Matching Algorithms
# ---------------------------
def normalize_string(s: str) -> str:
    """Normalize string for comparison"""
    if not s:
        return ""
    # Remove special characters but keep spaces and alphanumeric
    normalized = re.sub(r'[^\w\s]', '', s.lower().strip())
    # Normalize whitespace
    normalized = ' '.join(normalized.split())
    return normalized

def extract_model_number(text: str) -> Optional[str]:
    """Extract model number from item description"""
    if not text:
        return None
    
    # Common patterns: "Model: 10002", "Model 10002", "10002", etc.
    patterns = [
        r'model[:\s]+(\d+)',
        r'model[:\s]+([\w-]+)',
        r'\b(\d{5,6})\b',  # 5-6 digit numbers
        r'DN\d+',  # DN followed by numbers
    ]
    
    text_lower = text.lower()
    for pattern in patterns:
        match = re.search(pattern, text_lower)
        if match:
            return match.group(1) if match.lastindex else match.group(0)
    
    return None

def calculate_similarity(str1: str, str2: str) -> float:
    """Calculate string similarity using SequenceMatcher (better than character comparison)"""
    str1, str2 = normalize_string(str1), normalize_string(str2)
    if not str1 or not str2:
        return 0.0
    
    # Use Python's SequenceMatcher for better similarity scoring
    return SequenceMatcher(None, str1, str2).ratio()

def match_items(inv_item: Dict, po_item: Dict) -> Tuple[bool, float, str]:
    """
    Enhanced item matching with multiple criteria
    Returns: (is_match, confidence_score, match_reason)
    """
    inv_name = inv_item.get("name", "")
    po_name = po_item.get("name", "")
    
    # Extract model numbers
    inv_model = inv_item.get("model") or extract_model_number(inv_name)
    po_model = po_item.get("model") or extract_model_number(po_name)
    
    # Criterion 1: Exact model number match (highest priority)
    if inv_model and po_model:
        inv_model_clean = normalize_string(inv_model)
        po_model_clean = normalize_string(po_model)
        if inv_model_clean == po_model_clean:
            return True, 100.0, f"Exact model match: {inv_model}"
    
    # Criterion 2: Name similarity
    name_similarity = calculate_similarity(inv_name, po_name)
    
    # Criterion 3: Quantity and price match (supporting evidence)
    qty_match = inv_item.get("quantity") == po_item.get("quantity")
    price_match = abs(float(inv_item.get("unit_price", 0)) - float(po_item.get("unit_price", 0))) < 0.01
    
    # Calculate overall confidence
    confidence = name_similarity * 100
    
    # Adjust confidence based on additional matches
    if qty_match:
        confidence += 5
    if price_match:
        confidence += 5
    
    confidence = min(100, confidence)
    
    # Match threshold: 85% for name similarity OR high similarity with price/qty match
    if name_similarity >= 0.85:
        return True, confidence, f"High name similarity: {confidence:.0f}%"
    elif name_similarity >= 0.70 and (qty_match or price_match):
        return True, confidence, f"Good match with supporting data: {confidence:.0f}%"
    
    return False, confidence, f"Low similarity: {confidence:.0f}%"

def fast_compare_documents(inv_data: Dict, po_data: Dict) -> Dict:
    """Fast local comparison with FIXED item matching logic"""
    issues = []
    confidence = 100
    
    # Vendor matching
    inv_vendor = inv_data.get("vendor_name", "")
    po_vendor = po_data.get("vendor_name", "")
    vendor_similarity = calculate_similarity(inv_vendor, po_vendor)
    vendor_match = vendor_similarity > 0.85
    
    if not vendor_match:
        issues.append(f"Vendor mismatch: '{inv_vendor}' vs '{po_vendor}' ({vendor_similarity*100:.0f}% similar)")
        confidence -= 20
    
    # Amount matching with strict tolerance
    inv_total = float(inv_data.get("total", 0))
    po_total = float(po_data.get("total", 0))
    
    # Configuration: Adjust these values as needed
    PERCENTAGE_TOLERANCE = 0.5  # 0.5% tolerance
    ABSOLUTE_TOLERANCE = 100.0  # Flag any difference over $100
    
    if inv_total == 0 or po_total == 0:
        total_match = False
        total_difference = abs(inv_total - po_total)
        issues.append("Missing total amount in one document")
        confidence -= 25
    else:
        total_difference = abs(inv_total - po_total)
        percentage_diff = (total_difference / max(inv_total, po_total)) * 100
        
        # Match only if BOTH percentage AND absolute difference are within tolerance
        total_match = (percentage_diff <= PERCENTAGE_TOLERANCE and 
                      total_difference <= ABSOLUTE_TOLERANCE)
        
        if not total_match:
            issues.append(f"Amount difference: {total_difference:.2f} ({percentage_diff:.1f}%)")
            confidence -= min(30, int(percentage_diff * 2))
    
    # FIXED: Items matching with proper algorithm
    inv_items = inv_data.get("items", [])
    po_items = po_data.get("items", [])
    
    print(f"\n🔍 DETAILED ITEM MATCHING:")
    print(f"   Invoice has {len(inv_items)} items")
    print(f"   PO has {len(po_items)} items")
    
    matched_items = []
    mismatched_items = []
    po_items_used = set()  # Track which PO items have been matched
    
    if inv_items and po_items:
        # Match each invoice item to best PO item
        for idx, inv_item in enumerate(inv_items):
            print(f"\n   Matching invoice item #{idx+1}: {inv_item.get('name', 'N/A')[:50]}")
            
            best_match = None
            best_score = 0
            best_match_idx = -1
            best_reason = ""
            
            # Find best matching PO item that hasn't been used yet
            for po_idx, po_item in enumerate(po_items):
                if po_idx in po_items_used:
                    continue  # Skip already matched items
                
                is_match, score, reason = match_items(inv_item, po_item)
                
                if is_match and score > best_score:
                    best_score = score
                    best_match = po_item
                    best_match_idx = po_idx
                    best_reason = reason
            
            if best_match:
                po_items_used.add(best_match_idx)
                matched_items.append({
                    "invoice_item": inv_item,
                    "po_item": best_match,
                    "match_score": round(best_score, 1),
                    "match_reason": best_reason
                })
                print(f"   ✅ MATCHED to PO item #{best_match_idx+1}: {best_reason}")
            else:
                mismatched_items.append(inv_item)
                print(f"   ❌ NO MATCH FOUND")
        
        print(f"\n📊 MATCHING SUMMARY:")
        print(f"   ✅ Matched: {len(matched_items)} items")
        print(f"   ❌ Mismatched: {len(mismatched_items)} items")
        print(f"   📦 Unused PO items: {len(po_items) - len(po_items_used)}")
        
        match_percentage = (len(matched_items) / len(inv_items) * 100) if inv_items else 0
        items_match = match_percentage >= 90  # 90% of items must match
        
        if not items_match:
            issues.append(f"Item mismatch: {len(mismatched_items)} unmatched invoice items ({100-match_percentage:.0f}% mismatch)")
            confidence -= min(20, len(mismatched_items) * 3)
        
        # Check for extra items in invoice not in PO (potential fraud/error)
        if len(mismatched_items) > 0:
            total_mismatched_value = sum(float(item.get("total_price", 0)) for item in mismatched_items)
            if total_mismatched_value > 0:
                issues.append(f"Invoice contains {total_mismatched_value:.2f} in items not in PO")
    else:
        items_match = False
        issues.append("Missing item details in one or both documents")
        confidence -= 10
        print(f"   ⚠️ No items to compare")
    
    # Verify invoice total calculation
    if inv_items:
        calculated_subtotal = sum(float(item.get("total_price", 0)) for item in inv_items)
        inv_subtotal = float(inv_data.get("subtotal", 0))
        
        if inv_subtotal > 0 and abs(calculated_subtotal - inv_subtotal) > 0.01:
            issues.append(f"Invoice subtotal mismatch: calculated {calculated_subtotal:.2f} vs stated {inv_subtotal:.2f}")
            confidence -= 10
    
    # Overall status
    confidence = max(0, min(100, confidence))
    
    if confidence >= 85 and vendor_match and total_match and items_match:
        status = "approved"
        recommendation = "approve"
    elif confidence >= 60:
        status = "needs_review"
        recommendation = "review"
    else:
        status = "rejected"
        recommendation = "reject"
    
    return {
        "status": status,
        "confidence": confidence,
        "vendor_match": vendor_match,
        "vendor_similarity": round(vendor_similarity * 100, 1),
        "total_match": total_match,
        "total_difference": round(total_difference, 2),
        "items_match": items_match,
        "matched_items": matched_items,
        "mismatched_items": mismatched_items,
        "issues": issues,
        "recommendation": recommendation
    }

# ---------------------------
# Smart Matching Algorithm
# ---------------------------
def calculate_match_score(inv_data: Dict, po_data: Dict) -> float:
    """Calculate comprehensive match score between invoice and PO"""
    score = 0.0
    
    # Vendor matching (40% weight)
    vendor_sim = calculate_similarity(
        inv_data.get("vendor_name", ""),
        po_data.get("vendor_name", "")
    )
    score += vendor_sim * 40
    
    # Amount matching (35% weight)
    inv_total = float(inv_data.get("total", 0))
    po_total = float(po_data.get("total", 0))
    
    if inv_total > 0 and po_total > 0:
        amount_diff = abs(inv_total - po_total) / max(inv_total, po_total)
        amount_score = max(0, 1 - amount_diff)
        score += amount_score * 35
    
    # Document number similarity (15% weight)
    doc_sim = calculate_similarity(
        str(inv_data.get("document_number", "")),
        str(po_data.get("document_number", ""))
    )
    score += doc_sim * 15
    
    # Date proximity (10% weight)
    inv_date = inv_data.get("date", "")
    po_date = po_data.get("date", "")
    if inv_date and po_date:
        date_sim = calculate_similarity(inv_date, po_date)
        score += date_sim * 10
    else:
        score += 5
    
    return min(100, score)

# ---------------------------
# Process Single Document
# ---------------------------
async def process_document(file: UploadFile, doc_type: str) -> Dict:
    start = time.time()
    try:
        file_bytes = await file.read()
        file_hash = hash_bytes(file_bytes)
        
        # Extract text using Gemini OCR for both PDFs and images
        if file.filename.lower().endswith(".pdf"):
            text = await extract_pdf_text(file_bytes, file_hash)
        else:
            text = await extract_image_text(file_bytes, file_hash)
        
        if not text:
            return {"filename": file.filename, "success": False, "error": "Text extraction failed"}
        
        # Extract structured data
        data = await extract_structured_data(text, doc_type)
        
        if not data:
            return {"filename": file.filename, "success": False, "error": "Data parsing failed"}
        
        elapsed = time.time() - start
        print(f"✓ Processed {file.filename} in {elapsed:.2f}s")
        
        return {
            "filename": file.filename,
            "success": True,
            "data": data,
            "document_number": data.get("document_number", "N/A"),
            "vendor_name": data.get("vendor_name", "N/A"),
            "total": data.get("total", 0),
            "processing_time": elapsed
        }
    except Exception as e:
        return {"filename": file.filename, "success": False, "error": str(e)}

# ---------------------------
# API Routes
# ---------------------------

@app.post("/api/smart-match-and-compare")
async def smart_match_and_compare(
    invoices: List[UploadFile] = File(...),
    pos: List[UploadFile] = File(...)
):
    """Single endpoint: Extract, Match, and Compare documents with Gemini OCR"""
    start_time = time.time()
    
    try:
        # Process all documents in parallel
        invoice_tasks = [process_document(inv, "invoice") for inv in invoices[:10]]
        po_tasks = [process_document(po, "purchase order") for po in pos[:10]]
        
        results = await asyncio.gather(
            asyncio.gather(*invoice_tasks),
            asyncio.gather(*po_tasks)
        )
        
        invoice_results = [r for r in results[0] if r.get("success")]
        po_results = [r for r in results[1] if r.get("success")]
        
        if not invoice_results or not po_results:
            raise HTTPException(status_code=400, detail="No valid documents processed")
        
        # Smart matching
        matches = []
        unmatched_invoices = []
        
        for inv_result in invoice_results:
            inv_data = inv_result["data"]
            best_match = None
            best_score = 0
            best_po_result = None
            
            for po_result in po_results:
                po_data = po_result["data"]
                match_score = calculate_match_score(inv_data, po_data)
                
                if match_score > best_score:
                    best_score = match_score
                    best_match = po_data
                    best_po_result = po_result
            
            if best_score >= 30:
                comparison = fast_compare_documents(inv_data, best_match)
                
                matches.append({
                    "invoice": {
                        "filename": inv_result["filename"],
                        "document_number": inv_result["document_number"],
                        "vendor_name": inv_result["vendor_name"],
                        "total": inv_result["total"],
                        "data": inv_data
                    },
                    "matched_po": {
                        "filename": best_po_result["filename"],
                        "document_number": best_po_result["document_number"],
                        "vendor_name": best_po_result["vendor_name"],
                        "total": best_po_result["total"],
                        "data": best_match
                    },
                    "match_score": round(best_score, 1),
                    "validation": {
                        "status": comparison["status"],
                        "confidence": comparison["confidence"],
                        "vendor_match": comparison["vendor_match"],
                        "vendor_similarity": comparison["vendor_similarity"],
                        "total_match": comparison["total_match"],
                        "total_difference": comparison["total_difference"],
                        "amount_difference_percentage": round(
                            (comparison["total_difference"] / max(inv_result["total"], best_po_result["total"]) * 100) 
                            if max(inv_result["total"], best_po_result["total"]) > 0 else 0, 2
                        ),
                        "items_match": comparison["items_match"],
                        "matched_items_count": len(comparison["matched_items"]),
                        "mismatched_items_count": len(comparison["mismatched_items"]),
                        "matched_items": comparison["matched_items"],
                        "mismatched_items": comparison["mismatched_items"],
                        "issues": comparison["issues"],
                        "recommendation": comparison["recommendation"]
                    }
                })
            else:
                unmatched_invoices.append({
                    "filename": inv_result["filename"],
                    "document_number": inv_result["document_number"],
                    "vendor_name": inv_result["vendor_name"], 
                    "total": inv_result["total"],
                    "reason": f"No matching PO found (best score: {round(best_score, 1)}%)"
                })
        
        processing_time = time.time() - start_time
        approved_count = sum(1 for m in matches if m["validation"]["status"] == "approved")
        review_count = sum(1 for m in matches if m["validation"]["status"] == "needs_review")
        rejected_count = sum(1 for m in matches if m["validation"]["status"] == "rejected")
        
        return {
            "success": True,
            "processing_time_seconds": round(processing_time, 2),
            "summary": {
                "total_invoices_processed": len(invoice_results),
                "total_pos_processed": len(po_results),
                "successful_matches": len(matches),
                "unmatched_invoices": len(unmatched_invoices),
                "approved_matches": approved_count,
                "review_required": review_count,
                "rejected_matches": rejected_count,
                "average_match_score": round(sum(m["match_score"] for m in matches) / len(matches), 1) if matches else 0,
                "average_confidence": round(sum(m["validation"]["confidence"] for m in matches) / len(matches), 1) if matches else 0
            },
            "matches": matches,
            "unmatched_invoices": unmatched_invoices,
            "processed_invoices": [{
                "filename": r["filename"],
                "document_number": r["document_number"],
                "vendor_name": r["vendor_name"],
                "total": r["total"],
                "processing_time": r["processing_time"]
            } for r in invoice_results],
            "processed_pos": [{
                "filename": r["filename"],
                "document_number": r["document_number"],
                "vendor_name": r["vendor_name"],
                "total": r["total"],
                "processing_time": r["processing_time"]
            } for r in po_results]
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing error: {str(e)}")


@app.post("/api/validate-single-pair")
async def validate_single_pair(
    invoice: UploadFile = File(...),
    po: UploadFile = File(...)
):
    """Fast validation of single invoice-PO pair with Gemini OCR"""
    start_time = time.time()
    
    try:
        results = await asyncio.gather(
            process_document(invoice, "invoice"),
            process_document(po, "purchase order")
        )
        
        inv_result, po_result = results
        
        if not inv_result.get("success") or not po_result.get("success"):
            error_details = []
            if not inv_result.get("success"):
                error_details.append(f"Invoice: {inv_result.get('error', 'Unknown error')}")
            if not po_result.get("success"):
                error_details.append(f"PO: {po_result.get('error', 'Unknown error')}")
            raise HTTPException(status_code=400, detail="; ".join(error_details))
        
        inv_data = inv_result["data"]
        po_data = po_result["data"]
        
        match_score = calculate_match_score(inv_data, po_data)
        comparison = fast_compare_documents(inv_data, po_data)
        
        processing_time = time.time() - start_time
        
        return {
            "success": True,
            "processing_time_seconds": round(processing_time, 2),
            "match_score": round(match_score, 1),
            "validation": {
                "status": comparison["status"],
                "confidence": comparison["confidence"],
                "recommendation": comparison["recommendation"],
                "issues": comparison["issues"]
            },
            "invoice": {
                "filename": inv_result["filename"],
                "document_number": inv_data.get("document_number", "N/A"),
                "vendor_name": inv_data.get("vendor_name", "N/A"),
                "date": inv_data.get("date", "N/A"),
                "total": inv_data.get("total", 0),
                "subtotal": inv_data.get("subtotal", 0),
                "tax": inv_data.get("tax", 0),
                "items_count": len(inv_data.get("items", []))
            },
            "po": {
                "filename": po_result["filename"],
                "document_number": po_data.get("document_number", "N/A"),
                "vendor_name": po_data.get("vendor_name", "N/A"),
                "date": po_data.get("date", "N/A"),
                "total": po_data.get("total", 0),
                "subtotal": po_data.get("subtotal", 0),
                "tax": po_data.get("tax", 0),
                "items_count": len(po_data.get("items", []))
            },
            "comparison": {
                "vendor_match": comparison["vendor_match"],
                "vendor_similarity_percent": comparison["vendor_similarity"],
                "total_match": comparison["total_match"],
                "total_difference": comparison["total_difference"],
                "total_difference_percent": round(
                    (comparison["total_difference"] / max(inv_data.get("total", 1), po_data.get("total", 1)) * 100), 2
                ),
                "items_match": comparison["items_match"],
                "matched_items": comparison["matched_items"],
                "mismatched_items": comparison["mismatched_items"]
            },
            "raw_data": {
                "invoice": inv_data,
                "po": po_data
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Validation error: {str(e)}")


@app.get("/api/health")
async def health():
    return {
        "status": "healthy", 
        "service": "Invoice-PO Smart Matcher with Dual PDF Processing",
        "version": "3.1-DUAL-MODE",
        "pdf_extraction_method": "Gemini OCR" if USE_GEMINI_OCR_FOR_PDF else "PyPDF2",
        "features": [
            f"PDF: {'Gemini OCR (with PyPDF2 fallback)' if USE_GEMINI_OCR_FOR_PDF else 'PyPDF2 (fast)'}",
            "Images: Gemini OCR",
            "Improved item matching with model detection",
            "Fixed duplicate matching",
            "Better string similarity",
            "Invoice calculation verification"
        ]
    }

@app.get("/api/endpoints")
async def list_endpoints():
    return {
        "available_endpoints": {
            "/api/smart-match-and-compare": {
                "method": "POST",
                "description": "Main endpoint: Extract, match and compare multiple invoices with POs",
                "input": "Multiple invoice and PO files",
                "features": ["Parallel processing", f"PDF: {('Gemini OCR' if USE_GEMINI_OCR_FOR_PDF else 'PyPDF2')}", "Smart matching"]
            },
            "/api/validate-single-pair": {
                "method": "POST", 
                "description": "Validate single invoice-PO pair quickly",
                "input": "One invoice file and one PO file",
                "features": ["Fast validation", f"PDF: {('Gemini OCR' if USE_GEMINI_OCR_FOR_PDF else 'PyPDF2')}", "Detailed comparison"]
            },
            "/api/health": {
                "method": "GET",
                "description": "Service health check"
            },
            "/api/cache-stats": {
                "method": "GET", 
                "description": "View cache statistics"
            },
            "/api/clear-cache": {
                "method": "POST",
                "description": "Clear all caches"
            },
            "/api/toggle-pdf-method": {
                "method": "POST",
                "description": "Toggle between Gemini OCR and PyPDF2 for PDF extraction"
            }
        }
    }


@app.get("/api/cache-stats")
async def cache_stats():
    return {
        "text_cache": len(text_cache.cache),
        "data_cache": len(data_cache.cache),
        "compare_cache": len(compare_cache.cache),
        "total": len(text_cache.cache) + len(data_cache.cache) + len(compare_cache.cache)
    }


@app.post("/api/clear-cache")
async def clear_cache():
    text_cache.clear()
    data_cache.clear()
    compare_cache.clear()
    return {"status": "cleared"}


@app.post("/api/toggle-pdf-method")
async def toggle_pdf_method():
    """Toggle between Gemini OCR and PyPDF2 for PDF extraction"""
    global USE_GEMINI_OCR_FOR_PDF
    USE_GEMINI_OCR_FOR_PDF = not USE_GEMINI_OCR_FOR_PDF
    
    # Clear cache since extraction method changed
    text_cache.clear()
    
    return {
        "status": "toggled",
        "current_method": "Gemini OCR" if USE_GEMINI_OCR_FOR_PDF else "PyPDF2",
        "cache_cleared": True,
        "description": "Gemini OCR: Better for scanned/image PDFs, slower" if USE_GEMINI_OCR_FOR_PDF else "PyPDF2: Faster for text-based PDFs"
    }


@app.get("/api/pdf-method")
async def get_pdf_method():
    """Get the current PDF extraction method"""
    return {
        "current_method": "Gemini OCR" if USE_GEMINI_OCR_FOR_PDF else "PyPDF2",
        "use_gemini_ocr": USE_GEMINI_OCR_FOR_PDF,
        "description": "Gemini OCR: Better for scanned/image PDFs, slower" if USE_GEMINI_OCR_FOR_PDF else "PyPDF2: Faster for text-based PDFs"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)