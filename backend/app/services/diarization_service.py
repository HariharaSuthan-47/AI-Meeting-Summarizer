import logging
from typing import List, Dict, Any
import torch
from app.config import settings

logger = logging.getLogger(__name__)


class SpeakerDiarizationService:
    """
    Module 05: Speaker Identification & Diarization using Pyannote Audio.
    Aligns speaker turns with Faster-Whisper transcript timestamps.
    """

    def __init__(self):
        self._pipeline = None

    def get_pipeline(self):
        if self._pipeline is None and settings.ENABLE_DIARIZATION and settings.HF_TOKEN:
            try:
                from pyannote.audio import Pipeline
                logger.info("Loading Pyannote speaker diarization pipeline...")
                self._pipeline = Pipeline.from_pretrained(
                    "pyannote/speaker-diarization-3.1",
                    use_auth_token=settings.HF_TOKEN,
                )
                device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
                self._pipeline.to(device)
            except Exception as exc:
                logger.warning(f"Pyannote pipeline unavailable ({exc}); falling back to turn heuristic.")
                self._pipeline = None
        return self._pipeline

    def diarize_and_align(
        self, audio_path: str, transcript_segments: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        pipeline = self.get_pipeline()

        if pipeline is None:
            for idx, seg in enumerate(transcript_segments):
                speaker_num = idx % 2
                seg["speaker_label"] = f"SPEAKER_0{speaker_num}"
                seg["speaker_name"] = f"Speaker {speaker_num + 1}"
            return transcript_segments

        diarization = pipeline(audio_path)
        speaker_turns = []
        for turn, _, speaker in diarization.itertracks(yield_label=True):
            speaker_turns.append({
                "start": float(turn.start),
                "end": float(turn.end),
                "speaker": speaker,
            })

        for seg in transcript_segments:
            s_start, s_end = seg["start_time"], seg["end_time"]
            best_speaker = "SPEAKER_00"
            max_overlap = 0.0

            for turn in speaker_turns:
                overlap_start = max(s_start, turn["start"])
                overlap_end = min(s_end, turn["end"])
                overlap = max(0.0, overlap_end - overlap_start)
                if overlap > max_overlap:
                    max_overlap = overlap
                    best_speaker = turn["speaker"]

            seg["speaker_label"] = best_speaker
            num = best_speaker.split("_")[-1] if "_" in best_speaker else "0"
            seg["speaker_name"] = f"Speaker {int(num) + 1}" if num.isdigit() else best_speaker

        return transcript_segments


diarization_service = SpeakerDiarizationService()
