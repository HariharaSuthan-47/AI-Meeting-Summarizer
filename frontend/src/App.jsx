import React, { useState, useEffect, useMemo } from 'react';
import {
  Mic,
  FolderKanban,
  BarChart3,
  BookOpen,
  Calendar,
  LogOut,
  Shield,
} from 'lucide-react';
import { createApiClient } from './services/api';
import { supabase } from './services/supabaseClient';
import AuthModal from './components/AuthModal';
import RecorderStudio from './components/RecorderStudio';
import MeetingWorkspace from './components/MeetingWorkspace';
import AnalyticsPanel from './components/AnalyticsPanel';
import { KnowledgeBasePanel, CalendarPanel } from './components/KnowledgeCalendarPanel';

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('record');
  const [meetings, setMeetings] = useState([]);
  const [activeMeeting, setActiveMeeting] = useState(null);

  const api = useMemo(() => createApiClient(user?.id || 'demo-user'), [user]);

  const loadMeetings = async () => {
    if (!user) return;
    try {
      const list = await api.listMeetings();
      setMeetings(list);
    } catch {
      // Offline fallback
    }
  };

  useEffect(() => {
    loadMeetings();
  }, [user]);

  const openMeetingDetail = async (meetingId) => {
    const detail = await api.getMeetingDetail(meetingId);
    setActiveMeeting(detail);
    setView('workspace');
  };

  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setActiveMeeting(null);
  };

  if (!user) {
    return <AuthModal onAuthenticated={setUser} />;
  }

  return (
    <div className="app-shell">
      <aside className="glass-panel sidebar">
        <div>
          <div className="brand-logo">
            <div className="brand-badge">MM</div>
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>MeetMind AI</h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Multilingual Intelligence</span>
            </div>
          </div>

          <nav className="nav-list">
            <button className={`nav-btn ${view === 'record' ? 'active' : ''}`} onClick={() => setView('record')}>
              <Mic size={18} /> Record & Upload
            </button>
            <button className={`nav-btn ${view === 'meetings' ? 'active' : ''}`} onClick={() => setView('meetings')}>
              <FolderKanban size={18} /> My Meetings ({meetings.length})
            </button>
            <button className={`nav-btn ${view === 'analytics' ? 'active' : ''}`} onClick={() => setView('analytics')}>
              <BarChart3 size={18} /> Analytics
            </button>
            <button className={`nav-btn ${view === 'knowledge' ? 'active' : ''}`} onClick={() => setView('knowledge')}>
              <BookOpen size={18} /> Knowledge Base
            </button>
            <button className={`nav-btn ${view === 'calendar' ? 'active' : ''}`} onClick={() => setView('calendar')}>
              <Calendar size={18} /> Calendar
            </button>
          </nav>
        </div>

        <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: '#6ee7b7', marginBottom: '0.65rem' }}>
            <Shield size={14} /> RLS Private Storage
          </div>
          <p style={{ fontSize: '0.88rem', fontWeight: 600 }}>{user.fullName}</p>
          <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>{user.email}</p>
          <button className="btn-glass" style={{ width: '100%', justifyContent: 'center' }} onClick={handleLogout}>
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        {view === 'record' && (
          <RecorderStudio
            api={api}
            onMeetingProcessed={(result) => {
              setActiveMeeting(result);
              loadMeetings();
              setView('workspace');
            }}
          />
        )}

        {view === 'meetings' && (
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <h2 style={{ marginBottom: '1rem' }}>Recorded & Summarized Meetings</h2>
            {meetings.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No meetings yet. Start a recording or upload audio!</p>
            ) : (
              <div className="grid-2">
                {meetings.map((m) => (
                  <div
                    key={m.id}
                    className="glass-card"
                    style={{ cursor: 'pointer' }}
                    onClick={() => openMeetingDetail(m.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                      <span className="pill">{m.language?.toUpperCase()}</span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.duration_seconds}s</span>
                    </div>
                    <h4>{m.title}</h4>
                    <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '0.4rem' }}>
                      {m.short_summary}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {view === 'workspace' && activeMeeting && (
          <MeetingWorkspace
            api={api}
            meetingData={activeMeeting}
            onRefresh={openMeetingDetail}
            onDeleted={(meetingId) => {
              setMeetings((current) => current.filter((meeting) => meeting.id !== meetingId));
              setActiveMeeting(null);
              setView('meetings');
            }}
          />
        )}

        {view === 'analytics' && <AnalyticsPanel meetings={meetings} />}
        {view === 'knowledge' && <KnowledgeBasePanel api={api} onSelectMeeting={openMeetingDetail} />}
        {view === 'calendar' && <CalendarPanel api={api} />}
      </main>
    </div>
  );
}
