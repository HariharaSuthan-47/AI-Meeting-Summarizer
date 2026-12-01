import json
import logging
from typing import List, Dict, Any
from google import genai
from google.genai import types
from app.config import settings

logger = logging.getLogger(__name__)


class GeminiIntelligenceService:
    """
    Modules 06, 07, 08, 09:
    - AI Summarization (short, detailed, key points)
    - Smart Action Items extraction
    - Grounded Meeting Chatbot (RAG)
    - Bidirectional Tamil <-> English Translation
    """

    def __init__(self):
        self._client = None

    @property
    def client(self) -> genai.Client:
        if self._client is None:
            self._client = genai.Client(api_key=settings.GEMINI_API_KEY)
        return self._client

    def _format_transcript(self, segments: List[Dict[str, Any]]) -> str:
        lines = []
        for s in segments:
            speaker = s.get("speaker_name") or s.get("speaker_label", "Speaker")
            lines.append(f"[{s['start_time']}s - {s['end_time']}s] {speaker}: {s['text']}")
        return "\n".join(lines)

    def summarize_and_extract(self, segments: List[Dict[str, Any]], title: str = "Meeting") -> Dict[str, Any]:
        transcript_text = self._format_transcript(segments)
        if not transcript_text.strip():
            return {
                "short_summary": "No speech content detected in this recording.",
                "detailed_summary": "The audio recording did not contain transcribable speech.",
                "key_points": [],
                "action_items": [],
            }

        prompt = f"""
You are MeetMind AI, an executive meeting analyst fluent in English and Tamil.
Analyze the following diarized transcript for the meeting titled "{title}".
Return ONLY valid JSON matching this exact schema:
{{
  "short_summary": "2-3 sentence executive TL;DR summary",
  "detailed_summary": "Comprehensive structured summary covering context, discussion flow, and decisions",
  "key_points": ["Key takeaway 1", "Key takeaway 2", "Key takeaway 3"],
  "action_items": [
    {{
      "task": "Specific actionable task",
      "assignee": "Speaker name or person mentioned (default 'Team')",
      "deadline": "Mentioned deadline or 'Next Sync'",
      "priority": "High | Medium | Low"
    }}
  ]
}}

Transcript:
{transcript_text}
"""
        response = self.client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )
        try:
            return json.loads(response.text)
        except Exception as exc:
            logger.error(f"Failed to parse Gemini JSON: {exc}")
            return {
                "short_summary": response.text[:400],
                "detailed_summary": response.text,
                "key_points": ["Review full transcript for details."],
                "action_items": [],
            }

    def chat_with_meeting(
        self,
        question: str,
        segments: List[Dict[str, Any]],
        summary: str,
        history: List[Dict[str, str]],
    ) -> str:
        transcript_text = self._format_transcript(segments)
        conversation_context = "\n".join(
            f"{m['role'].upper()}: {m['content']}" for m in history[-6:]
        )

        prompt = f"""
You are MeetMind AI Assistant. Answer the user's question strictly using the provided meeting summary and timestamped transcript.
Cite speaker names and timestamps (e.g., [42.5s]) whenever referencing facts. Respond in the same language as the user's question (English or Tamil).

MEETING SUMMARY:
{summary}

TRANSCRIPT:
{transcript_text}

RECENT CHAT HISTORY:
{conversation_context}

USER QUESTION:
{question}
"""
        response = self.client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(temperature=0.3),
        )
        return response.text

    def translate_meeting(
        self, summary: str, segments: List[Dict[str, Any]], target_language: str
    ) -> Dict[str, Any]:
        lang_name = "Tamil" if target_language == "ta" else "English"
        payload = {
            "summary": summary,
            "segments": [s["text"] for s in segments],
        }
        prompt = f"""
Translate the following meeting summary and transcript segments naturally into {lang_name}.
Preserve technical terms and speaker intent. Return ONLY valid JSON with keys:
"translated_summary" (string) and "translated_segments" (array of strings matching exact input length).

Input:
{json.dumps(payload, ensure_ascii=False)}
"""
        response = self.client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )
        return json.loads(response.text)


gemini_service = GeminiIntelligenceService()
