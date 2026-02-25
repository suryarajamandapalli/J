import os
import io
import json
import re
import uuid
from typing import List, Optional

import fitz  # PyMuPDF
import pytesseract
from PIL import Image
from dotenv import load_dotenv

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import google.generativeai as genai
from serpapi import GoogleSearch

# -------------------------------------------------------------------
# ENV + BASIC SETUP
# -------------------------------------------------------------------

load_dotenv()

TESSERACT_PATH = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
if os.path.exists(TESSERACT_PATH):
    pytesseract.pytesseract.tesseract_cmd = TESSERACT_PATH

app = FastAPI(title="Justify – Legal Intelligence Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------------
# AI CONFIG (SAFE DEFAULT)
# -------------------------------------------------------------------

GEMINI_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_KEY:
    raise RuntimeError("GEMINI_API_KEY missing")

genai.configure(api_key=GEMINI_KEY)

# Stable + fast model (Gemma can be swapped later safely)
MODEL_NAME = os.getenv("MODEL_NAME", "models/gemini-1.5-flash")
model = genai.GenerativeModel(MODEL_NAME)

# -------------------------------------------------------------------
# IN-MEMORY SESSION STORE (PHASE-1)
# -------------------------------------------------------------------

SESSIONS = {
    # thread_id: {
    #   language: str,
    #   region: str,
    #   messages: []
    # }
}

# -------------------------------------------------------------------
# PROMPT
# -------------------------------------------------------------------

ANALYSIS_TEMPLATE = """
You are a Senior Legal Expert in Indian Law.

Rules:
- Be ethical, calm, and precise.
- Do NOT hallucinate laws.
- Use Indian legal context only.

Case Narrative:
{narrative}

Region:
{region}

Language:
{language}

Document Context:
{document_context}

Legal Context (Bare Acts):
{legal_context}

Return STRICT JSON with keys:
understanding
sections
legalRisks (exactly 3)
riskLevel
nextSteps
draftAuthority
draftNotice
processFlow (5 stages)
"""

# -------------------------------------------------------------------
# UTILS
# -------------------------------------------------------------------

def safe_json_extract(text: str) -> dict:
    try:
        match = re.search(r"\{[\s\S]*\}", text)
        if not match:
            return {}
        return json.loads(match.group())
    except Exception:
        return {}

def extract_documents(files: Optional[List[UploadFile]]) -> str:
    context = ""
    if not files:
        return context

    for file in files:
        content = file.file.read()

        if file.filename.lower().endswith(".pdf"):
            doc = fitz.open(stream=content, filetype="pdf")
            for page in doc:
                context += page.get_text()
            doc.close()

        elif file.filename.lower().endswith((".png", ".jpg", ".jpeg")):
            image = Image.open(io.BytesIO(content))
            context += pytesseract.image_to_string(image)

    return context[:12000]

def get_legal_context(narrative: str) -> str:
    base = os.path.join(os.getcwd(), "legal_data")
    if not os.path.exists(base):
        return ""

    mapping = {
        "ipc.txt": ["crime", "police", "fir", "harassment", "violence", "theft", "fraud"],
        "constitution.txt": ["right", "article", "equality", "freedom"],
        "contract_act.txt": ["agreement", "contract", "rent", "lease", "money"],
        "family_law.txt": ["marriage", "divorce", "maintenance", "custody"],
        "evidence_act.txt": ["evidence", "proof", "witness"],
        "posh.txt": ["workplace", "sexual", "harassment"],
        "pocso.txt": ["child", "minor"]
    }

    narrative = narrative.lower()
    context = ""

    for file, keys in mapping.items():
        if any(k in narrative for k in keys):
            path = os.path.join(base, file)
            if os.path.exists(path):
                with open(path, "r", encoding="utf-8") as f:
                    context += f"\n--- {file.upper()} ---\n{f.read()}"

    return context[:15000]

# -------------------------------------------------------------------
# MODELS
# -------------------------------------------------------------------

class AnalyzePayload(BaseModel):
    narrative: str
    region: str = "India"
    language: str = "English"
    thread_id: Optional[str] = None

# -------------------------------------------------------------------
# API ROUTES
# -------------------------------------------------------------------

@app.get("/")
def health():
    return {"status": "Justify backend running"}

@app.post("/api/analyze")
async def analyze_case(
    narrative: str = Form(...),
    region: str = Form("India"),
    language: str = Form("English"),
    thread_id: Optional[str] = Form(None),
    files: List[UploadFile] = File(None)
):
    # ---------------- THREAD ----------------
    if not thread_id or thread_id not in SESSIONS:
        thread_id = str(uuid.uuid4())
        SESSIONS[thread_id] = {
            "language": language,
            "region": region,
            "messages": []
        }

    SESSIONS[thread_id]["messages"].append({
        "role": "user",
        "text": narrative
    })

    # ---------------- GUARD ----------------
    clean = re.sub(r"[^a-zA-Z\s]", "", narrative.lower()).strip()
    if len(clean) < 5:
        return {
            "thread_id": thread_id,
            "understanding": "Please describe your legal issue in detail.",
            "sections": [],
            "legalRisks": [],
            "riskLevel": "N/A",
            "nextSteps": [],
            "draftAuthority": "N/A",
            "draftNotice": "",
            "processFlow": []
        }

    # ---------------- CONTEXT ----------------
    doc_context = extract_documents(files)
    legal_context = get_legal_context(narrative)

    prompt = ANALYSIS_TEMPLATE.format(
        narrative=narrative,
        region=region,
        language=language,
        document_context=doc_context,
        legal_context=legal_context
    )

    # ---------------- AI ----------------
    try:
        response = model.generate_content(prompt)
        parsed = safe_json_extract(response.text)

        if not parsed:
            raise ValueError("AI returned invalid JSON")

        SESSIONS[thread_id]["messages"].append({
            "role": "assistant",
            "text": parsed
        })

        parsed["thread_id"] = thread_id
        return parsed

    except Exception as e:
        print("AI ERROR:", e)
        raise HTTPException(status_code=500, detail="AI analysis failed")

@app.get("/api/threads")
def list_threads():
    return [{"thread_id": tid} for tid in SESSIONS.keys()]

@app.get("/api/thread/{thread_id}")
def get_thread(thread_id: str):
    if thread_id not in SESSIONS:
        raise HTTPException(status_code=404, detail="Thread not found")
    return SESSIONS[thread_id]

@app.get("/api/lawyers")
def get_lawyers(district: str = "", state: str = "", specialty: str = ""):
    key = os.getenv("SERP_API_KEY")
    if not key:
        return []

    query = f"{specialty} lawyers in {district} {state} India"
    search = GoogleSearch({
        "q": query,
        "engine": "google_maps",
        "api_key": key
    })

    try:
        results = search.get_dict()
        return results.get("local_results", [])[:5]
    except Exception:
        return []

@app.get("/api/judgments")
def get_judgments(query: str):
    key = os.getenv("SERP_API_KEY")
    if not key:
        return []

    search = GoogleSearch({
        "q": f"{query} Indian court judgment",
        "engine": "google",
        "api_key": key
    })

    try:
        results = search.get_dict()
        return results.get("organic_results", [])[:3]
    except Exception:
        return []

# -------------------------------------------------------------------
# ENTRY
# -------------------------------------------------------------------

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5000)