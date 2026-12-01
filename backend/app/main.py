from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.api.routes import router

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="MeetMind AI — Multilingual Meeting Transcription, Diarization & Gemini Knowledge Base API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api/v1")


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "whisper_model": settings.WHISPER_MODEL_SIZE,
        "gemini_model": settings.GEMINI_MODEL,
    }
