import React, { useState, useEffect } from 'react';
import { Search, Calendar as CalIcon, Plus, ChevronLeft, ChevronRight, Clock, CalendarDays, RotateCw } from 'lucide-react';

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
  const [viewMonth, setViewMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadEvents = async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await api.listCalendar();
      setEvents(Array.isArray(data) ? data : []);
    } catch {
      setError('Calendar events could not be loaded. Check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim() || !scheduledAt) return;
    setIsSaving(true);
    setError('');
    setNotice('');
    try {
      await api.createCalendarEvent({ title: title.trim(), scheduled_at: scheduledAt, agenda: agenda.trim(), duration_minutes: 45 });
      setTitle('');
      setScheduledAt('');
      setAgenda('');
      setNotice('Meeting added to your calendar.');
      await loadEvents();
    } catch {
      setError('This meeting could not be saved. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const sameDay = (first, second) => first.getFullYear() === second.getFullYear()
    && first.getMonth() === second.getMonth()
    && first.getDate() === second.getDate();
  const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const formatEventDate = (value, options) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Time to be confirmed' : new Intl.DateTimeFormat(undefined, options).format(date);
  };

  const eventCounts = {};
  events.forEach((event) => {
    const date = new Date(event.scheduled_at);
    if (!Number.isNaN(date.getTime())) {
      const key = dayKey(date);
      eventCounts[key] = (eventCounts[key] || 0) + 1;
    }
  });

  const calendarStart = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1 - new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1).getDay());
  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(calendarStart);
    day.setDate(calendarStart.getDate() + index);
    return day;
  });
  const selectedEvents = events
    .filter((event) => {
      const date = new Date(event.scheduled_at);
      return !Number.isNaN(date.getTime()) && sameDay(date, selectedDay);
    })
    .sort((first, second) => new Date(first.scheduled_at) - new Date(second.scheduled_at));
  const upcomingCount = events.filter((event) => new Date(event.scheduled_at) >= new Date()).length;

  const changeMonth = (amount) => {
    const nextMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + amount, 1);
    setViewMonth(nextMonth);
    setSelectedDay(nextMonth);
  };

  const goToToday = () => {
    const today = new Date();
    setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDay(today);
  };

  return (
    <section className="calendar-page">
      <header className="calendar-heading">
        <div>
          <span className="calendar-eyebrow"><CalendarDays size={14} /> YOUR MEETING SCHEDULE</span>
          <h1>Calendar</h1>
          <p>Keep upcoming conversations and their agendas in one place.</p>
        </div>
        <div className="calendar-stats" aria-label="Calendar summary">
          <div><strong>{events.length}</strong><span>scheduled</span></div>
          <div><strong>{upcomingCount}</strong><span>upcoming</span></div>
        </div>
      </header>

      {error && <div className="calendar-message error" role="alert">{error}<button type="button" className="btn-glass" onClick={loadEvents}><RotateCw size={14} /> Retry</button></div>}
      {notice && <div className="calendar-message success" role="status">{notice}</div>}

      <div className="calendar-layout">
        <div className="calendar-main-column">
          <section className="glass-panel calendar-surface" aria-label="Monthly calendar">
            <div className="calendar-toolbar">
              <div>
                <h2>{new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(viewMonth)}</h2>
                <span>{isLoading ? 'Updating schedule...' : `${Object.keys(eventCounts).length} active ${Object.keys(eventCounts).length === 1 ? 'day' : 'days'}`}</span>
              </div>
              <div className="calendar-controls">
                <button type="button" className="btn-glass calendar-today" onClick={goToToday}>Today</button>
                <button type="button" className="btn-glass calendar-icon-button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={17} /></button>
                <button type="button" className="btn-glass calendar-icon-button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={17} /></button>
              </div>
            </div>

            <div className="calendar-grid" role="grid" aria-label={new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(viewMonth)}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div className="calendar-weekday" role="columnheader" key={day}>{day}</div>)}
              {calendarDays.map((day) => {
                const count = eventCounts[dayKey(day)] || 0;
                const isCurrentMonth = day.getMonth() === viewMonth.getMonth();
                const isToday = sameDay(day, new Date());
                const isSelected = sameDay(day, selectedDay);
                return (
                  <button
                    type="button"
                    role="gridcell"
                    aria-label={`${new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(day)}${count ? `, ${count} ${count === 1 ? 'meeting' : 'meetings'}` : ''}`}
                    aria-pressed={isSelected}
                    key={dayKey(day)}
                    className={`calendar-day${isCurrentMonth ? '' : ' outside'}${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}${count ? ' has-events' : ''}`}
                    onClick={() => setSelectedDay(day)}
                  >
                    <span className="calendar-day-number">{day.getDate()}</span>
                    {count > 0 && <span className="calendar-event-count">{count} {count === 1 ? 'meeting' : 'meetings'}</span>}
                  </button>
                );
              })}
            </div>

            <div className="calendar-agenda">
              <div className="calendar-agenda-heading">
                <div>
                  <span className="calendar-section-label">DAY AGENDA</span>
                  <h3>{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(selectedDay)}</h3>
                </div>
                <span className="calendar-agenda-count">{selectedEvents.length}</span>
              </div>
              {selectedEvents.length === 0 ? (
                <p className="calendar-empty">Nothing scheduled for this day.</p>
              ) : (
                <div className="calendar-event-list">
                  {selectedEvents.map((event) => (
                    <article className="calendar-event" key={event.id}>
                      <div className="calendar-event-time"><Clock size={14} />{formatEventDate(event.scheduled_at, { hour: 'numeric', minute: '2-digit' })}</div>
                      <div className="calendar-event-details"><h4>{event.title}</h4>{event.agenda && <p>{event.agenda}</p>}</div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="glass-panel calendar-schedule">
          <div className="calendar-form-heading">
            <span className="calendar-form-icon"><Plus size={17} /></span>
            <div><h2>Plan a meeting</h2><p>Add it to your schedule</p></div>
          </div>
          <form onSubmit={handleAdd} className="calendar-form">
            <label>Meeting title<input className="glass-input" placeholder="e.g. Product review" value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
            <label>Date and time<input type="datetime-local" className="glass-input" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required /></label>
            <label>Agenda <span className="calendar-optional">OPTIONAL</span><textarea className="glass-input calendar-agenda-input" placeholder="Topics, decisions, or prep notes" value={agenda} onChange={(e) => setAgenda(e.target.value)} rows="4" /></label>
            <button type="submit" className="btn-primary calendar-submit" disabled={isSaving}><Plus size={16} />{isSaving ? 'Adding meeting...' : 'Add meeting'}</button>
          </form>
          <div className="calendar-form-footnote"><CalIcon size={14} /> Meetings are set to 45 minutes</div>
        </aside>
      </div>
    </section>
  );
}
