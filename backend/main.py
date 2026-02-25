from fastapi import FastAPI, File, UploadFile, Form, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel
from typing import Optional, List
import whisper
import os
import uuid
import json
import httpx
from datetime import datetime
import asyncio

app = FastAPI(title="Audio Script Proofreader API", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Config
UPLOAD_DIR = "/app/uploads"
RESULTS_DIR = "/app/results"
KIMI_API_KEY = os.getenv("KIMI_API_KEY", "")
KIMI_API_URL = "https://api.moonshot.cn/v1/chat/completions"
WHISPER_MODEL = os.getenv("WHISPER_MODEL", "base")

# Ensure directories exist
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(RESULTS_DIR, exist_ok=True)

# Load Whisper model
print(f"Loading Whisper model: {WHISPER_MODEL}")
model = whisper.load_model(WHISPER_MODEL)
print("Whisper model loaded")

# In-memory storage (use Redis in production)
jobs = {}

class CompareRequest(BaseModel):
    script: str
    job_id: str

class ReportResponse(BaseModel):
    job_id: str
    status: str
    report: Optional[dict] = None
    message: Optional[str] = None

@app.get("/")
async def root():
    return {"message": "Audio Script Proofreader API", "version": "1.0.0"}

@app.get("/health")
async def health():
    return {"status": "healthy", "model": WHISPER_MODEL}

@app.post("/api/upload")
async def upload_audio(file: UploadFile = File(...)):
    """Upload audio file"""
    job_id = str(uuid.uuid4())
    file_ext = os.path.splitext(file.filename)[1]
    file_path = os.path.join(UPLOAD_DIR, f"{job_id}{file_ext}")
    
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
    
    jobs[job_id] = {
        "id": job_id,
        "filename": file.filename,
        "file_path": file_path,
        "status": "uploaded",
        "created_at": datetime.now().isoformat()
    }
    
    return {"job_id": job_id, "status": "uploaded", "filename": file.filename}

@app.post("/api/transcribe")
async def transcribe_audio(job_id: str = Form(...), background_tasks: BackgroundTasks = None):
    """Transcribe uploaded audio"""
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = jobs[job_id]
    
    if job["status"] in ["transcribing", "completed"]:
        return {"job_id": job_id, "status": job["status"]}
    
    # Run transcription in background
    background_tasks.add_task(process_transcription, job_id)
    job["status"] = "transcribing"
    
    return {"job_id": job_id, "status": "transcribing"}

async def process_transcription(job_id: str):
    """Process audio transcription"""
    job = jobs[job_id]
    file_path = job["file_path"]
    
    try:
        # Run whisper in thread pool (it's CPU intensive)
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(None, lambda: model.transcribe(file_path, language="zh"))
        
        job["transcription"] = result["text"]
        job["segments"] = result["segments"]
        job["status"] = "transcribed"
        
        # Save to file
        transcript_path = os.path.join(RESULTS_DIR, f"{job_id}_transcript.json")
        with open(transcript_path, "w", encoding="utf-8") as f:
            json.dump({
                "text": result["text"],
                "segments": [{"start": s["start"], "end": s["end"], "text": s["text"]} for s in result["segments"]]
            }, f, ensure_ascii=False, indent=2)
        
    except Exception as e:
        job["status"] = "error"
        job["error"] = str(e)

@app.get("/api/transcription/{job_id}")
async def get_transcription(job_id: str):
    """Get transcription result"""
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = jobs[job_id]
    return {
        "job_id": job_id,
        "status": job["status"],
        "transcription": job.get("transcription"),
        "segments": job.get("segments")
    }

@app.post("/api/compare")
async def compare_script(request: CompareRequest, background_tasks: BackgroundTasks = None):
    """Compare script with transcription and generate report"""
    job_id = request.job_id
    script = request.script
    
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = jobs[job_id]
    
    if job["status"] != "transcribed":
        raise HTTPException(status_code=400, detail="Audio not transcribed yet")
    
    transcription = job.get("transcription", "")
    
    # Run comparison in background
    background_tasks.add_task(process_comparison, job_id, script, transcription)
    job["status"] = "comparing"
    
    return {"job_id": job_id, "status": "comparing"}

async def process_comparison(job_id: str, script: str, transcription: str):
    """Process script comparison using Kimi API"""
    job = jobs[job_id]
    
    try:
        prompt = f"""你是一位专业的音频节目校对专家。请仔细比对以下文稿和音频转录文本，生成详细的勘误报告。

## 文稿原文：
{script}

## 音频转录文本：
{transcription}

## 请完成以下任务：

1. **专有名词准确性核查**：检查人名、职位、公司名、地名、行业术语、产品名等是否准确
2. **文稿与音频比对**：找出两者不一致的地方
3. **错误分类**：区分关键错误（必须修正）和可接受的口语化差异

## 输出格式要求：

请按以下 JSON 格式输出：

```json
{{
  "summary": {{
    "critical_count": 严重错误数量,
    "major_count": 明显口误数量,
    "minor_count": 轻微差异数量,
    "total_count": 总计问题数量
  }},
  "proper_nouns": [
    {{
      "category": "类别（人名/公司/地名/术语）",
      "script": "文稿表述",
      "audio": "音频表述",
      "assessment": "准确性判断",
      "severity": "critical/major/minor"
    }}
  ],
  "discrepancies": [
    {{
      "location": "位置描述",
      "script_text": "文稿原文",
      "audio_text": "音频内容",
      "issue_type": "错误类型",
      "severity": "critical/major/minor",
      "description": "问题描述"
    }}
  ],
  "recommendations": {{
    "critical": ["需立即修正的严重错误列表"],
    "major": ["建议修正的明显口误列表"],
    "minor": ["可接受的口语化处理列表"]
  }},
  "full_report": "完整的 Markdown 格式报告"
}}
```

请确保输出是有效的 JSON 格式。"""

        async with httpx.AsyncClient() as client:
            response = await client.post(
                KIMI_API_URL,
                headers={"Authorization": f"Bearer {KIMI_API_KEY}"},
                json={
                    "model": "kimi-k2.5",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.3
                },
                timeout=120.0
            )
            
            if response.status_code == 200:
                result = response.json()
                content = result["choices"][0]["message"]["content"]
                
                # Extract JSON from response
                try:
                    # Try to find JSON in markdown code block
                    if "```json" in content:
                        json_str = content.split("```json")[1].split("```")[0].strip()
                    elif "```" in content:
                        json_str = content.split("```")[1].split("```")[0].strip()
                    else:
                        json_str = content.strip()
                    
                    report = json.loads(json_str)
                    job["report"] = report
                    job["status"] = "completed"
                    
                    # Save report
                    report_path = os.path.join(RESULTS_DIR, f"{job_id}_report.json")
                    with open(report_path, "w", encoding="utf-8") as f:
                        json.dump(report, f, ensure_ascii=False, indent=2)
                    
                    # Save markdown report
                    md_path = os.path.join(RESULTS_DIR, f"{job_id}_report.md")
                    with open(md_path, "w", encoding="utf-8") as f:
                        f.write(report.get("full_report", ""))
                    
                except json.JSONDecodeError as e:
                    job["status"] = "error"
                    job["error"] = f"Failed to parse report: {str(e)}"
            else:
                job["status"] = "error"
                job["error"] = f"Kimi API error: {response.status_code}"
                
    except Exception as e:
        job["status"] = "error"
        job["error"] = str(e)

@app.get("/api/report/{job_id}", response_model=ReportResponse)
async def get_report(job_id: str):
    """Get comparison report"""
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = jobs[job_id]
    
    return ReportResponse(
        job_id=job_id,
        status=job["status"],
        report=job.get("report"),
        message=job.get("error")
    )

@app.get("/api/download/{job_id}")
async def download_report(job_id: str):
    """Download report as markdown"""
    md_path = os.path.join(RESULTS_DIR, f"{job_id}_report.md")
    
    if not os.path.exists(md_path):
        raise HTTPException(status_code=404, detail="Report not found")
    
    return FileResponse(
        md_path,
        media_type="text/markdown",
        filename=f"proofread_report_{job_id[:8]}.md"
    )

@app.get("/api/jobs")
async def list_jobs():
    """List all jobs (for debugging)"""
    return {
        "jobs": [
            {
                "id": job["id"],
                "status": job["status"],
                "filename": job["filename"],
                "created_at": job["created_at"]
            }
            for job in jobs.values()
        ]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
