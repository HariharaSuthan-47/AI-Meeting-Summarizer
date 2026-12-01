import React, { useState, useEffect } from 'react';
import { Search, Calendar as CalIcon, Plus } from 'lucide-react';

export function KnowledgeBasePanel({ api, onSelectMeeting }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    const data = await api.searchKnowledgeBase(query);
    setResults(data);
  };

  return (
    <div className="glass-panel" style={{ padding: '1.5rem' }}>
      <h2 style={{ marginBottom: '0.35rem' }}>Cross-Meeting Knowledge Base</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
        Search decisions, topics, and quotes across all historical meeting transcripts
      </p>

      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.25rem' }}>
        <input
          className="glass-input"
          placeholder="Search keyword (e.g. deployment, budget, Tamil phrase)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="btn-primary">
          <Search size={16} /> Search
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {results.map((r) => (
          <div
            key={r.meeting_id}
            className="glass-card"
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectMeeting(r.meeting_id)}
          >
            <h4>{r.title}</h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '0.35rem 0' }}>{r.short_summary}</p>
            {r.matching_segments?.map((seg, idx) => (
              <p key={idx} style={{ fontSize: '0.84rem', color: '#a5b4fc' }}>
                [{seg.start_time}s] {seg.speaker_name || seg.speaker_label}: “{seg.text}”
              </p>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CalendarPanel({ api }) {
  const [events, setEvents] = useState([]);
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [agenda, setAgenda] = useState('');

  const loadEvents = async () => {
    const data = await api.listCalendar();
    setEvents(data);
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title || !scheduledAt) return;
    await api.createCalendarEvent({ title, scheduled_at: scheduledAt, agenda, duration_minutes: 45 });
    setTitle('');
    setScheduledAt('');
    setAgenda('');
    loadEvents();
  };

  return (
    <div className="grid-2">
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>Schedule Meeting & Reminder</h3>
        <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <input className="glass-input" placeholder="Meeting Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <input type="datetime-local" className="glass-input" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required />
          <input className="glass-input" placeholder="Agenda / Notes" value={agenda} onChange={(e) => setAgenda(e.target.value)} />
          <button type="submit" className="btn-primary" style={{ justifyContent: 'center' }}>
            <Plus size={16} /> Add to Calendar
          </button>
        </form>
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CalIcon size={18} color="#10b981" /> Upcoming Scheduled Meetings
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {events.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No upcoming meetings scheduled.</p>}
          {events.map((ev) => (
            <div key={ev.id} className="glass-card">
              <h4>{ev.title}</h4>
              <p style={{ fontSize: '0.84rem', color: '#6ee7b7', marginTop: '0.2rem' }}>{ev.scheduled_at}</p>
              {ev.agenda && <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{ev.agenda}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
