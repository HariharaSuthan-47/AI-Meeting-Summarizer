import logging
from typing import List, Dict, Any, Optional
from faster_whisper import WhisperModel
from app.config import settings

logger = logging.getLogger(__name__)


class WhisperTranscriptionService:
    """
    Modules 03 & 04: Live & Batch Multilingual Speech Recognition
    Supports English ('en'), Tamil ('ta'), and automatic code-switched Tanglish ('auto').
    """

    def __init__(self):
        self._model: Optional[WhisperModel] = None

    def get_model(self) -> WhisperModel:
        if self._model is None:
            logger.info(f"Loading Faster-Whisper model: {settings.WHISPER_MODEL_SIZE}")
            self._model = WhisperModel(
                settings.WHISPER_MODEL_SIZE,
                device=settings.WHISPER_DEVICE,
                compute_type=settings.WHISPER_COMPUTE_TYPE,
            )
        return self._model

    def transcribe_file(self, audio_path: str, language: str = "auto") -> Dict[str, Any]:
        model = self.get_model()
        lang_arg = None if language in ("auto", "", None) else language

        initial_prompt = (
            "This is a professional business meeting in English and Tamil. "
            "Accurate punctuation, technical terms, and action items."
        )

        segments_iter, info = model.transcribe(
            audio_path,
            language=lang_arg,
            beam_size=5,
            vad_filter=True,
            vad_parameters=dict(min_silence_duration_ms=500),
            initial_prompt=initial_prompt,
        )

        segments: List[Dict[str, Any]] = []
        for seg in segments_iter:
            text = seg.text.strip()
            if text:
                segments.append({
                    "start_time": round(float(seg.start), 2),
                    "end_time": round(float(seg.end), 2),
                    "text": text,
                    "language": info.language or "en",
                })

        return {
            "detected_language": info.language,
            "language_probability": round(float(info.language_probability), 3),
            "segments": segments,
        }

    def transcribe_chunk(self, chunk_path: str, language: str = "auto") -> str:
        """Fast transcription for real-time WebSocket streaming audio chunks."""
        model = self.get_model()
        lang_arg = None if language in ("auto", "", None) else language
        segments_iter, _ = model.transcribe(
            chunk_path,
            language=lang_arg,
            beam_size=1,
            vad_filter=True,
        )
        return " ".join(seg.text.strip() for seg in segments_iter if seg.text.strip())


whisper_service = WhisperTranscriptionService()
