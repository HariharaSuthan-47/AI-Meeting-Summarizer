# MeetMind AI — Full-Stack Intelligent Meeting Summarizer & Knowledge Base

MeetMind AI is a full-stack, mobile-ready AI Meeting Summarizer and Conversational Knowledge Base built with **React + Vite**, **Framer Motion**, **Lottie**, **Glassmorphism CSS**, **Capacitor (Android)**, **Python + FastAPI**, **Faster-Whisper**, **Pyannote Audio**, **Google Gemini (`google-genai`)**, and **Supabase (PostgreSQL + Auth + Storage)**.

## All 15 Core Modules Included
1. **Authentication**: Supabase Auth (Register, Login, Logout, User Profiles).
2. **Meeting Recording**: Live browser/Android microphone capture + audio file upload.
3. **Live Transcription**: Real-time WebSocket streaming captions via Faster-Whisper.
4. **Multilingual AI**: Tamil (`ta`), English (`en`), and mixed-language (Tanglish) transcription.
5. **Speaker Identification**: Pyannote Audio diarization with speaker labels, renaming, and timestamps.
6. **AI Summarization**: Gemini short executive summary, detailed breakdown, and key takeaways.
7. **Smart Action Items**: Automated tasks, responsible owners, deadlines, and priority tracking.
8. **Meeting Chatbot**: Timestamp-grounded Q&A assistant powered by Gemini.
9. **Translation**: Bidirectional Tamil <-> English translation for summaries and transcripts.
10. **Analytics**: Duration, words-per-minute, speaker talk-time ratio, and productivity score.
11. **Reports**: Downloadable PDF (ReportLab), DOCX (python-docx), and TXT exports.
12. **Knowledge Base**: Cross-meeting search connecting discussions across past meetings.
13. **Calendar**: Meeting scheduler and reminder tracker.
14. **Audio Enhancement**: Spectral noise reduction, high-pass filtering, and 16kHz normalization.
15. **Security**: Row-Level Security (RLS) PostgreSQL policies and private Supabase Storage buckets.
