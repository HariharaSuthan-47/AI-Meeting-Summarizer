import os
import uuid
import shutil
from datetime import datetime
from typing import Dict, Any, List
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Header, WebSocket, WebSocketDisconnect
from fastapi.responses import Response

from app.models.schemas import (
    ChatRequest,
    TranslateRequest,
    SpeakerRenameRequest,
    ScheduleCreateRequest,
    KnowledgeSearchRequest,
)
from app.services.audio_processor import AudioEnhancementService
from app.services.whisper_service import whisper_service
from app.services.diarization_service import diarization_service
from app.services.gemini_service import gemini_service
from app.services.report_service import ReportExportService
from app.services.supabase_service import supabase_store

router = APIRouter()

LOCAL_DB: Dict[str, Any] = {
    "meetings": {},
    "segments": {},
    "actions": {},
    "schedules": [],
}


def _compute_analytics(segments: List[Dict[str, Any]], duration: float, actions: List[Dict[str, Any]]) -> Dict[str, Any]:
    speaker_time: Dict[str, float] = {}
    total_words = 0
    for s in segments:
        spk = s.get("speaker_name") or s.get("speaker_label", "Speaker 1")
        dur = max(0.2, float(s["end_time"]) - float(s["start_time"]))
        speaker_time[spk] = round(speaker_time.get(spk, 0.0) + dur, 2)
        total_words += len(s.get("text", "").split())

    total_talk = sum(speaker_time.values()) or 1.0
    participation = [
        {"speaker": k, "seconds": v, "percentage": round((v / total_talk) * 100, 1)}
        for k, v in speaker_time.items()
    ]
    wpm = round((total_words / (duration / 60.0)), 1) if duration > 0 else 0
    return {
        "duration_seconds": duration,
        "total_words": total_words,
        "words_per_minute": wpm,
        "speaker_participation": participation,
        "action_items_count": len(actions),
        "productivity_score": min(100, int(65 + len(actions) * 5 + (10 if wpm > 90 else 0))),
    }


@router.post("/meetings/process")
async def process_meeting_audio(
    file: UploadFile = File(...),
    title: str = Form("Team Sync Meeting"),
    language: str = Form("auto"),
    denoise: bool = Form(True),
    x_user_id: str = Header(default="demo-user"),
):
    """
    End-to-end pipeline:
    Audio Enhancement -> Faster-Whisper Multilingual ASR -> Pyannote Speaker Diarization
    -> Gemini Summarization & Action Items -> Supabase Private Storage & DB.
    """
    meeting_id = str(uuid.uuid4())
    temp_dir = os.path.join("temp_audio", meeting_id)
    os.makedirs(temp_dir, exist_ok=True)

    raw_ext = os.path.splitext(file.filename or "audio.webm")[1] or ".webm"
    raw_path = os.path.join(temp_dir, f"input{raw_ext}")
    clean_path = os.path.join(temp_dir, "enhanced.wav")

    try:
        with open(raw_path, "wb") as buf:
            shutil.copyfileobj(file.file, buf)

        audio_meta = AudioEnhancementService.preprocess_audio(raw_path, clean_path, apply_denoise=denoise)
        asr_result = whisper_service.transcribe_file(clean_path, language=language)
        diarized_segments = diarization_service.diarize_and_align(clean_path, asr_result["segments"])
        ai_insights = gemini_service.summarize_and_extract(diarized_segments, title=title)

        with open(clean_path, "rb") as f_clean:
            storage_path = supabase_store.upload_private_audio(x_user_id, meeting_id, f_clean.read(), "wav")

        actions = []
        for idx, item in enumerate(ai_insights.get("action_items", [])):
            actions.append({
                "id": f"{meeting_id}-act-{idx}",
                "meeting_id": meeting_id,
                "user_id": x_user_id,
                "task": item.get("task", ""),
                "assignee": item.get("assignee", "Team"),
                "deadline": item.get("deadline", "TBD"),
                "priority": item.get("priority", "Medium"),
                "completed": False,
            })

        analytics = _compute_analytics(diarized_segments, audio_meta["duration_seconds"], actions)

        meeting_record = {
            "id": meeting_id,
            "user_id": x_user_id,
            "title": title,
            "language": asr_result["detected_language"],
            "duration_seconds": audio_meta["duration_seconds"],
            "audio_storage_path": storage_path,
            "audio_enhanced": denoise,
            "status": "completed",
            "short_summary": ai_insights.get("short_summary", ""),
            "detailed_summary": ai_insights.get("detailed_summary", ""),
            "key_points": ai_insights.get("key_points", []),
            "analytics": analytics,
            "created_at": datetime.utcnow().isoformat(),
        }

        if supabase_store.client:
            supabase_store.client.table("meetings").insert(meeting_record).execute()
            if diarized_segments:
                seg_rows = [{**s, "meeting_id": meeting_id} for s in diarized_segments]
                supabase_store.client.table("transcript_segments").insert(seg_rows).execute()
            if actions:
                supabase_store.client.table("action_items").insert(actions).execute()

        LOCAL_DB["meetings"][meeting_id] = meeting_record
        LOCAL_DB["segments"][meeting_id] = diarized_segments
        LOCAL_DB["actions"][meeting_id] = actions

        return {
            "meeting": meeting_record,
            "segments": diarized_segments,
            "action_items": actions,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(exc)}")
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


@router.get("/meetings")
def list_meetings(x_user_id: str = Header(default="demo-user")):
    if supabase_store.client:
        res = (
            supabase_store.client.table("meetings")
            .select("*")
            .eq("user_id", x_user_id)
            .order("created_at", desc=True)
            .execute()
        )
        return {"meetings": res.data or []}
    user_meetings = [m for m in LOCAL_DB["meetings"].values() if m["user_id"] == x_user_id]
    return {"meetings": sorted(user_meetings, key=lambda x: x["created_at"], reverse=True)}


@router.get("/meetings/{meeting_id}")
def get_meeting_detail(meeting_id: str):
    if supabase_store.client:
        m = supabase_store.client.table("meetings").select("*").eq("id", meeting_id).single().execute().data
        segs = (
            supabase_store.client.table("transcript_segments")
            .select("*")
            .eq("meeting_id", meeting_id)
            .order("start_time")
            .execute()
            .data
        )
        acts = supabase_store.client.table("action_items").select("*").eq("meeting_id", meeting_id).execute().data
        if not m:
            raise HTTPException(status_code=404, detail="Meeting not found")
        signed_url = supabase_store.get_signed_audio_url(m.get("audio_storage_path", ""))
        return {"meeting": m, "segments": segs or [], "action_items": acts or [], "audio_url": signed_url}

    meeting = LOCAL_DB["meetings"].get(meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return {
        "meeting": meeting,
        "segments": LOCAL_DB["segments"].get(meeting_id, []),
        "action_items": LOCAL_DB["actions"].get(meeting_id, []),
        "audio_url": None,
    }


@router.delete("/meetings/{meeting_id}")
def delete_meeting(meeting_id: str, x_user_id: str = Header(default="demo-user")):
    if supabase_store.client:
        meeting_result = (
            supabase_store.client.table("meetings")
            .select("audio_storage_path")
            .eq("id", meeting_id)
            .eq("user_id", x_user_id)
            .execute()
        )
        if not meeting_result.data:
            raise HTTPException(status_code=404, detail="Meeting not found")

        audio_storage_path = meeting_result.data[0].get("audio_storage_path")
        supabase_store.client.table("action_items").delete().eq("meeting_id", meeting_id).execute()
        supabase_store.client.table("transcript_segments").delete().eq("meeting_id", meeting_id).execute()
        supabase_store.client.table("meetings").delete().eq("id", meeting_id).eq("user_id", x_user_id).execute()

        if audio_storage_path and not audio_storage_path.startswith("local://"):
            supabase_store.delete_private_audio(audio_storage_path)
    else:
        meeting = LOCAL_DB["meetings"].get(meeting_id)
        if not meeting or meeting.get("user_id") != x_user_id:
            raise HTTPException(status_code=404, detail="Meeting not found")
        LOCAL_DB["meetings"].pop(meeting_id, None)
        LOCAL_DB["segments"].pop(meeting_id, None)
        LOCAL_DB["actions"].pop(meeting_id, None)

    return {"status": "deleted", "meeting_id": meeting_id}


@router.patch("/meetings/{meeting_id}/speakers")
def rename_speaker(meeting_id: str, payload: SpeakerRenameRequest):
    """Module 05: Rename auto-detected SPEAKER_00 labels to real attendee names."""
    if supabase_store.client:
        supabase_store.client.table("transcript_segments").update({"speaker_name": payload.new_name}).eq(
            "meeting_id", meeting_id
        ).eq("speaker_label", payload.speaker_label).execute()

    for seg in LOCAL_DB["segments"].get(meeting_id, []):
        if seg.get("speaker_label") == payload.speaker_label:
            seg["speaker_name"] = payload.new_name
    return {"status": "updated", "speaker_label": payload.speaker_label, "new_name": payload.new_name}


@router.patch("/action-items/{item_id}/toggle")
def toggle_action_item(item_id: str):
    for acts in LOCAL_DB["actions"].values():
        for a in acts:
            if a["id"] == item_id:
                a["completed"] = not a["completed"]
                if supabase_store.client:
                    supabase_store.client.table("action_items").update({"completed": a["completed"]}).eq("id", item_id).execute()
                return a
    raise HTTPException(status_code=404, detail="Action item not found")


@router.post("/meetings/chat")
def meeting_chatbot(payload: ChatRequest):
    """Module 08: Meeting Chatbot grounded in transcript & summary."""
    detail = get_meeting_detail(payload.meeting_id)
    answer = gemini_service.chat_with_meeting(
        question=payload.question,
        segments=detail["segments"],
        summary=detail["meeting"].get("detailed_summary", ""),
        history=payload.history,
    )
    return {"answer": answer}


@router.post("/meetings/translate")
def translate_meeting_content(payload: TranslateRequest):
    """Module 09: Bidirectional Tamil <-> English translation."""
    detail = get_meeting_detail(payload.meeting_id)
    translated = gemini_service.translate_meeting(
        summary=detail["meeting"].get("detailed_summary", ""),
        segments=detail["segments"],
        target_language=payload.target_language,
    )
    t_segs = translated.get("translated_segments", [])
    for idx, seg in enumerate(detail["segments"]):
        if idx < len(t_segs):
            seg["translated_text"] = t_segs[idx]

    detail["meeting"]["translated_summary"] = translated.get("translated_summary", "")
    detail["meeting"]["translated_language"] = payload.target_language
    return {
        "translated_summary": detail["meeting"]["translated_summary"],
        "segments": detail["segments"],
    }


@router.get("/meetings/{meeting_id}/export/{fmt}")
def export_meeting_report(meeting_id: str, fmt: str):
    """Module 11: Export PDF, DOCX, or TXT report."""
    detail = get_meeting_detail(meeting_id)
    meeting = detail["meeting"]
    segments = detail["segments"]
    actions = detail["action_items"]
    safe_title = "".join(c if c.isalnum() else "_" for c in meeting.get("title", "meeting"))

    if fmt == "pdf":
        content = ReportExportService.generate_pdf(meeting, segments, actions)
        return Response(
            content=content,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{safe_title}.pdf"'},
        )
    elif fmt == "docx":
        content = ReportExportService.generate_docx(meeting, segments, actions)
        return Response(
            content=content,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{safe_title}.docx"'},
        )
    elif fmt == "txt":
        content = ReportExportService.generate_txt(meeting, segments, actions)
        return Response(
            content=content,
            media_type="text/plain; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{safe_title}.txt"'},
        )
    raise HTTPException(status_code=400, detail="Unsupported export format. Choose pdf, docx, or txt.")


@router.post("/knowledge-base/search")
def search_knowledge_base(payload: KnowledgeSearchRequest, x_user_id: str = Header(default="demo-user")):
    """Module 12: Cross-meeting knowledge base search."""
    q = payload.query.lower().strip()
    matches = []
    for mid, meeting in LOCAL_DB["meetings"].items():
        if meeting["user_id"] != x_user_id:
            continue
        segs = LOCAL_DB["segments"].get(mid, [])
        hit_segments = [s for s in segs if q in s.get("text", "").lower()]
        summary_hit = q in meeting.get("detailed_summary", "").lower() or q in meeting.get("title", "").lower()
        if hit_segments or summary_hit:
            matches.append({
                "meeting_id": mid,
                "title": meeting["title"],
                "created_at": meeting["created_at"],
                "short_summary": meeting["short_summary"],
                "matching_segments": hit_segments[:3],
            })
    return {"results": matches[: payload.limit]}


@router.get("/calendar")
def get_scheduled_meetings(x_user_id: str = Header(default="demo-user")):
    """Module 13: Calendar & Reminders."""
    items = [s for s in LOCAL_DB["schedules"] if s["user_id"] == x_user_id]
    return {"events": items}


@router.post("/calendar")
def create_scheduled_meeting(payload: ScheduleCreateRequest, x_user_id: str = Header(default="demo-user")):
    event = {
        "id": str(uuid.uuid4()),
        "user_id": x_user_id,
        "title": payload.title,
        "agenda": payload.agenda,
        "scheduled_at": payload.scheduled_at,
        "duration_minutes": payload.duration_minutes,
        "participants": payload.participants,
    }
    if supabase_store.client:
        supabase_store.client.table("scheduled_meetings").insert(event).execute()
    LOCAL_DB["schedules"].append(event)
    return event


@router.websocket("/ws/live-transcribe")
async def websocket_live_transcribe(websocket: WebSocket, language: str = "auto"):
    """Module 03: Real-time streaming audio chunk transcription over WebSocket."""
    await websocket.accept()
    session_dir = os.path.join("temp_audio", f"live_{uuid.uuid4()}")
    os.makedirs(session_dir, exist_ok=True)
    chunk_index = 0
    try:
        while True:
            audio_bytes = await websocket.receive_bytes()
            chunk_path = os.path.join(session_dir, f"chunk_{chunk_index}.webm")
            chunk_index += 1
            with open(chunk_path, "wb") as f:
                f.write(audio_bytes)
            text = whisper_service.transcribe_chunk(chunk_path, language=language)
            if text:
                await websocket.send_json({"chunk": chunk_index, "text": text})
    except WebSocketDisconnect:
        pass
    finally:
        shutil.rmtree(session_dir, ignore_errors=True)
