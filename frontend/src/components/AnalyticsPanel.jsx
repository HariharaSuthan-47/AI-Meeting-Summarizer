import React from 'react';
import { BarChart3, Clock, Users, CheckCircle2 } from 'lucide-react';

export default function AnalyticsPanel({ meetings }) {
  const totalMeetings = meetings.length;
  const totalSeconds = meetings.reduce((acc, m) => acc + (m.duration_seconds || 0), 0);
  const avgProductivity = totalMeetings
    ? Math.round(
        meetings.reduce((acc, m) => acc + (m.analytics?.productivity_score || 75), 0) / totalMeetings
      )
    : 0;

  const latestParticipation = meetings[0]?.analytics?.speaker_participation || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="grid-3">
        <div className="glass-panel" style={{ padding: '1.4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>Total Meetings</span>
            <BarChart3 size={18} color="#818cf8" />
          </div>
          <h2 style={{ fontSize: '2rem', marginTop: '0.5rem' }}>{totalMeetings}</h2>
        </div>

        <div className="glass-panel" style={{ padding: '1.4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>Recorded Duration</span>
            <Clock size={18} color="#10b981" />
          </div>
          <h2 style={{ fontSize: '2rem', marginTop: '0.5rem' }}>{Math.round(totalSeconds / 60)} min</h2>
        </div>

        <div className="glass-panel" style={{ padding: '1.4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>Avg Productivity Score</span>
            <CheckCircle2 size={18} color="#ec4899" />
          </div>
          <h2 style={{ fontSize: '2rem', marginTop: '0.5rem' }}>{avgProductivity}%</h2>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Users size={18} color="#818cf8" /> Latest Meeting Speaker Participation
        </h3>
        {latestParticipation.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>Record or upload a meeting to visualize speaker talk-time ratios.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {latestParticipation.map((p, idx) => (
              <div key={idx}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.3rem' }}>
                  <span>{p.speaker}</span>
                  <span>{p.seconds}s ({p.percentage}%)</span>
                </div>
                <div style={{ height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${p.percentage}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #6366f1, #ec4899)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
