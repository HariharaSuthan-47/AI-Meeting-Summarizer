import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  FileText,
  CheckSquare,
  MessageSquare,
  Languages,
  Download,
  Users,
  Send,
  Edit3,
  Trash2,
} from 'lucide-react';

export default function MeetingWorkspace({ api, meetingData, onRefresh, onDeleted }) {
  const { meeting, segments = [], action_items = [] } = meetingData;
  const [activeTab, setActiveTab] = useState('summary');
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([
    { role: 'assistant', content: `Hi! Ask me anything about "${meeting.title}"—decisions, deadlines, or what a specific speaker said.` },
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translatedData, setTranslatedData] = useState(null);
  const [renameTarget, setRenameTarget] = useState({ label: '', name: '' });
  const [deleting, setDeleting] = useState(false);

  const uniqueSpeakers = Array.from(
    new Map(segments.map((s) => [s.speaker_label, s.speaker_name || s.speaker_label])).entries()
  );

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = { role: 'user', content: chatInput };
    const nextHistory = [...chatHistory, userMsg];
    setChatHistory(nextHistory);
    setChatInput('');
    setChatLoading(true);
    try {
      const answer = await api.askChatbot(meeting.id, userMsg.content, nextHistory);
      setChatHistory([...nextHistory, { role: 'assistant', content: answer }]);
    } catch {
      setChatHistory([...nextHistory, { role: 'assistant', content: 'Could not reach Gemini chat endpoint.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleTranslate = async (targetLang) => {
    setTranslating(true);
    try {
      const res = await api.translateMeeting(meeting.id, targetLang);
      setTranslatedData(res);
    } finally {
      setTranslating(false);
    }
  };

  const handleRenameSpeaker = async (e) => {
    e.preventDefault();
    if (!renameTarget.label || !renameTarget.name.trim()) return;
    await api.renameSpeaker(meeting.id, renameTarget.label, renameTarget.name.trim());
    setRenameTarget({ label: '', name: '' });
    onRefresh(meeting.id);
  };

  const handleToggleTask = async (itemId) => {
    await api.toggleActionItem(itemId);
    onRefresh(meeting.id);
  };

  const handleDeleteMeeting = async () => {
    if (deleting) return;
    const confirmed = window.confirm(`Delete "${meeting.title}" permanently?`);
    if (!confirmed) return;

    setDeleting(true);
    try {
      if (typeof api.deleteMeeting === 'function') {
        await api.deleteMeeting(meeting.id);
      } else {
        const res = await fetch(`/api/meetings/${meeting.id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete meeting');
      }

      if (typeof onDeleted === 'function') {
        onDeleted(meeting.id);
      } else if (typeof onRefresh === 'function') {
        onRefresh(null);
      }
    } catch (err) {
      alert(err?.message || 'Could not delete meeting.');
    } finally {
      setDeleting(false);
    }
  };

  const displaySegments = translatedData?.segments || segments;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span className="pill">{meeting.language?.toUpperCase() || 'AUTO'}</span>
            <span className="pill green">{meeting.duration_seconds}s</span>
            <span className="pill pink">{uniqueSpeakers.length} Speakers</span>
          </div>
          <h2>{meeting.title}</h2>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <a className="btn-glass" href={api.getExportUrl(meeting.id, 'pdf')} target="_blank" rel="noreferrer">
            <Download size={15} /> PDF
          </a>
          <a className="btn-glass" href={api.getExportUrl(meeting.id, 'docx')} target="_blank" rel="noreferrer">
            <Download size={15} /> DOCX
          </a>
          <a className="btn-glass" href={api.getExportUrl(meeting.id, 'txt')} target="_blank" rel="noreferrer">
            <Download size={15} /> TXT
          </a>
          <button
            type="button"
            className="btn-glass"
            onClick={handleDeleteMeeting}
            disabled={deleting}
            style={{ borderColor: 'rgba(239, 68, 68, 0.45)', color: '#fca5a5' }}
          >
            <Trash2 size={15} /> {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <button className={`btn-glass ${activeTab === 'summary' ? 'active' : ''}`} onClick={() => setActiveTab('summary')}>
          <FileText size={15} /> AI Summary & Actions
        </button>
        <button className={`btn-glass ${activeTab === 'transcript' ? 'active' : ''}`} onClick={() => setActiveTab('transcript')}>
          <Users size={15} /> Diarized Transcript & Translation
        </button>
        <button className={`btn-glass ${activeTab === 'chat' ? 'active' : ''}`} onClick={() => setActiveTab('chat')}>
          <MessageSquare size={15} /> Meeting Chatbot
        </button>
      </div>

      {activeTab === 'summary' && (
        <div className="grid-2">
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <h3 style={{ marginBottom: '0.6rem' }}>Executive Short Summary</h3>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '1.25rem' }}>{meeting.short_summary}</p>

            <h3 style={{ marginBottom: '0.6rem' }}>Detailed Breakdown</h3>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '1.25rem' }}>{meeting.detailed_summary}</p>

            <h3 style={{ marginBottom: '0.6rem' }}>Key Points</h3>
            <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {(meeting.key_points || []).map((kp, idx) => (
                <li key={idx} style={{ color: '#e2e8f0', fontSize: '0.92rem' }}>{kp}</li>
              ))}
            </ul>
          </div>

          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckSquare size={18} color="#10b981" /> Smart Action Items
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {action_items.length === 0 && (
                <p style={{ color: 'var(--text-muted)' }}>No action items detected in this session.</p>
              )}
              {action_items.map((item) => (
                <div key={item.id} className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <label style={{ display: 'flex', gap: '0.65rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={() => handleToggleTask(item.id)}
                      style={{ marginTop: 4 }}
                    />
                    <div>
                      <p style={{ textDecoration: item.completed ? 'line-through' : 'none', fontWeight: 500 }}>
                        {item.task}
                      </p>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Owner: <strong>{item.assignee}</strong> • Due: {item.deadline}
                      </span>
                    </div>
                  </label>
                  <span className="pill">{item.priority}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'transcript' && (
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
            <form onSubmit={handleRenameSpeaker} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <select
                className="glass-select"
                style={{ width: 170 }}
                value={renameTarget.label}
                onChange={(e) => setRenameTarget({ ...renameTarget, label: e.target.value })}
              >
                <option value="">Select Speaker...</option>
                {uniqueSpeakers.map(([lbl, name]) => (
                  <option key={lbl} value={lbl}>{name} ({lbl})</option>
                ))}
              </select>
              <input
                className="glass-input"
                style={{ width: 180 }}
                placeholder="Real name (e.g. Arun)"
                value={renameTarget.name}
                onChange={(e) => setRenameTarget({ ...renameTarget, name: e.target.value })}
              />
              <button type="submit" className="btn-glass">
                <Edit3 size={14} /> Rename
              </button>
            </form>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn-glass" onClick={() => handleTranslate('ta')} disabled={translating}>
                <Languages size={15} /> {translating ? 'Translating...' : 'Translate to Tamil (தமிழ்)'}
              </button>
              <button className="btn-glass" onClick={() => handleTranslate('en')} disabled={translating}>
                <Languages size={15} /> Translate to English
              </button>
            </div>
          </div>

          {translatedData?.translated_summary && (
            <div className="glass-card" style={{ marginBottom: '1rem', borderColor: 'rgba(16, 185, 129, 0.4)' }}>
              <span className="pill green" style={{ marginBottom: '0.4rem' }}>Translated Summary</span>
              <p style={{ fontSize: '0.92rem', lineHeight: 1.6 }}>{translatedData.translated_summary}</p>
            </div>
          )}

          <div className="transcript-scroll">
            {displaySegments.map((seg, i) => (
              <div key={i} className="segment-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                  <strong style={{ color: '#a5b4fc', fontSize: '0.86rem' }}>
                    {seg.speaker_name || seg.speaker_label}
                  </strong>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    {seg.start_time}s – {seg.end_time}s
                  </span>
                </div>
                <p style={{ fontSize: '0.94rem', lineHeight: 1.5 }}>{seg.text}</p>
                {seg.translated_text && (
                  <p style={{ fontSize: '0.9rem', color: '#6ee7b7', marginTop: '0.35rem' }}>
                    ↳ {seg.translated_text}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'chat' && (
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <h3 style={{ marginBottom: '0.75rem' }}>Grounded Meeting Q&A Chatbot</h3>
          <div className="chat-box">
            <div className="chat-messages">
              {chatHistory.map((m, idx) => (
                <div key={idx} className={`chat-bubble ${m.role}`}>
                  {m.content}
                </div>
              ))}
              {chatLoading && <div className="chat-bubble assistant">Thinking...</div>}
            </div>
            <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.6rem', marginTop: '0.75rem' }}>
              <input
                className="glass-input"
                placeholder="Ask about decisions, blockers, or Tamil/English quotes..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button type="submit" className="btn-primary" disabled={chatLoading}>
                <Send size={16} />
              </button>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
}