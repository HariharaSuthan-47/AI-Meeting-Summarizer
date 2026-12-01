from pydantic import BaseModel, Field
from typing import List, Optional, Dict


class TranscriptSegment(BaseModel):
    id: Optional[str] = None
    speaker_label: str = "SPEAKER_00"
    speaker_name: Optional[str] = None
    start_time: float
    end_time: float
    text: str
    translated_text: Optional[str] = None
    language: str = "en"


class ActionItem(BaseModel):
    id: Optional[str] = None
    task: str
    assignee: str = "Unassigned"
    deadline: str = "TBD"
    priority: str = "Medium"
    completed: bool = False


class ChatRequest(BaseModel):
    meeting_id: str
    question: str
    history: List[Dict[str, str]] = Field(default_factory=list)


class TranslateRequest(BaseModel):
    meeting_id: str
    target_language: str = Field(..., description="'ta' for Tamil or 'en' for English")


class SpeakerRenameRequest(BaseModel):
    speaker_label: str
    new_name: str


class ScheduleCreateRequest(BaseModel):
    title: str
    agenda: Optional[str] = ""
    scheduled_at: str
    duration_minutes: int = 30
    participants: List[str] = Field(default_factory=list)


class KnowledgeSearchRequest(BaseModel):
    query: str
    limit: int = 10
