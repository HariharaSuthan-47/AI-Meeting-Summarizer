import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import Lottie from 'lottie-react';
import { Mic, Square, Upload, Sparkles, Volume2, Languages } from 'lucide-react';
import { pulseWaveAnimation } from '../assets/pulseWaveLottie';

export default function RecorderStudio({ api, onMeetingProcessed }) {
  const [title, setTitle] = useState('Product & Sprint Review');
  const [language, setLanguage] = useState('auto');
  const [denoise, setDenoise] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [liveCaptions, setLiveCaptions] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const wsRef = useRef(null);

  const startLiveRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      setLiveCaptions([]);
      setStatusMsg('Recording live audio with real-time Faster-Whisper captions...');

      const wsBase = import.meta.env.VITE_WS_URL || 'ws://localhost:8000/api/v1';
      try {
        const ws = new WebSocket(`${wsBase}/ws/live-transcribe?language=${language}`);
        ws.onmessage = (event) => {
          const data = JSON.parse(event.data);
          if (data.text) {
            setLiveCaptions((prev) => [...prev, data.text]);
          }
        };
        wsRef.current = ws;
      } catch {
        // Offline fallback
      }

      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            e.data.arrayBuffer().then((buf) => wsRef.current.send(buf));
          }
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (wsRef.current) wsRef.current.close();
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], 'live_meeting.webm', { type: 'audio/webm' });
        await submitAudioFile(file);
      };

      recorder.start(3000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch (err) {
      setStatusMsg(`Microphone access denied: ${err.message}`);
    }
  };

  const stopLiveRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await submitAudioFile(file);
    }
  };

  const submitAudioFile = async (file) => {
    setProcessing(true);
    setStatusMsg('Enhancing audio → Running Faster-Whisper & Pyannote Diarization → Generating Gemini Summary...');
    try {
      const result = await api.processMeeting(file, { title, language, denoise });
      setStatusMsg('Meeting processed successfully!');
      onMeetingProcessed(result);
    } catch (err) {
      setStatusMsg(err.response?.data?.detail || 'Processing failed. Ensure FastAPI backend is running.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel"
      style={{ padding: '1.75rem' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <div>
          <h2>Meeting Capture & AI Pipeline</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Record live meetings with streaming captions or upload audio files (Tamil, English, Mixed)
          </p>
        </div>
        <span className="pill green">
          <Volume2 size={14} /> Noise Reduction Active
        </span>
      </div>

      <div className="grid-3" style={{ marginBottom: '1.25rem' }}>
        <div>
          <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Meeting Title</label>
          <input
            className="glass-input"
            style={{ marginTop: '0.35rem' }}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            <Languages size={13} style={{ display: 'inline', marginRight: 4 }} />
            Transcription Language
          </label>
          <select
            className="glass-select"
            style={{ marginTop: '0.35rem' }}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="auto">Auto-Detect (English + Tamil Mixed)</option>
            <option value="en">English (en)</option>
            <option value="ta">Tamil — தமிழ் (ta)</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <label className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', width: '100%', padding: '0.72rem 1rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={denoise} onChange={(e) => setDenoise(e.target.checked)} />
            <span style={{ fontSize: '0.88rem' }}>Spectral Audio Enhancement</span>
          </label>
        </div>
      </div>

      <div className="grid-2">
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', minHeight: 220 }}>
          <div style={{ width: 84, height: 84 }}>
            <Lottie animationData={pulseWaveAnimation} loop={isRecording || processing} />
          </div>

          {!isRecording ? (
            <button className="btn-primary" onClick={startLiveRecording} disabled={processing}>
              <Mic size={18} /> Start Live Recording
            </button>
          ) : (
            <button className="btn-danger" onClick={stopLiveRecording}>
              <Square size={18} /> Stop & Summarize
            </button>
          )}

          <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '0.75rem' }}>
            Streams 16kHz audio chunks to Faster-Whisper for live captions
          </p>
        </div>

        <label
          className="glass-card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            minHeight: 220,
            borderStyle: 'dashed',
            cursor: processing ? 'not-allowed' : 'pointer',
          }}
        >
          <Upload size={34} color="#818cf8" style={{ marginBottom: '0.75rem' }} />
          <h4>Upload Audio Recording</h4>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: '0.35rem' }}>
            Supports WAV, MP3, M4A, WEBM, OGG
          </p>
          <input
            type="file"
            accept="audio/*"
            onChange={handleFileUpload}
            disabled={processing || isRecording}
            style={{ display: 'none' }}
          />
        </label>
      </div>

      {statusMsg && (
        <div className="glass-card" style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.6rem', borderColor: 'rgba(99, 102, 241, 0.45)' }}>
          <Sparkles size={18} color="#818cf8" />
          <span style={{ fontSize: '0.9rem' }}>{statusMsg}</span>
        </div>
      )}

      {liveCaptions.length > 0 && (
        <div className="glass-card" style={{ marginTop: '1rem' }}>
          <span className="pill pink" style={{ marginBottom: '0.5rem' }}>Live Captions</span>
          <p style={{ fontSize: '0.92rem', lineHeight: 1.5 }}>{liveCaptions.join(' ')}</p>
        </div>
      )}
    </motion.div>
  );
}
