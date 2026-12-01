import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, ShieldCheck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';

export default function AuthModal({ onAuthenticated }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!isSupabaseConfigured) {
        onAuthenticated({
          id: 'demo-user',
          email: email || 'user@meetmind.ai',
          fullName: fullName || 'MeetMind User',
        });
        return;
      }

      if (isRegister) {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (signUpErr) throw signUpErr;
        onAuthenticated({
          id: data.user.id,
          email: data.user.email,
          fullName: fullName || email.split('@')[0],
        });
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) throw signInErr;
        onAuthenticated({
          id: data.user.id,
          email: data.user.email,
          fullName: data.user.user_metadata?.full_name || email.split('@')[0],
        });
      }
    } catch (err) {
      setError(err.message || 'Authentication error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem' }}>
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="glass-panel"
        style={{ width: '100%', maxWidth: '430px', padding: '2rem' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div className="brand-badge" style={{ margin: '0 auto 0.75rem', width: 52, height: 52 }}>
            MM
          </div>
          <h2>MeetMind AI</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.3rem' }}>
            {isRegister ? 'Create your encrypted workspace' : 'Sign in to your meeting intelligence hub'}
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {isRegister && (
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Full Name</label>
              <input
                className="glass-input"
                style={{ marginTop: '0.3rem' }}
                placeholder="Your Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}

          <div>
            <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Email Address</label>
            <input
              type="email"
              className="glass-input"
              style={{ marginTop: '0.3rem' }}
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Password</label>
            <input
              type="password"
              className="glass-input"
              style={{ marginTop: '0.3rem' }}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <p style={{ color: '#fca5a5', fontSize: '0.85rem' }}>{error}</p>}

          <button type="submit" className="btn-primary" style={{ justifyContent: 'center', marginTop: '0.4rem' }} disabled={loading}>
            <Lock size={16} />
            {loading ? 'Authenticating...' : isRegister ? 'Create Account' : 'Sign In'}
          </button>

          {!isSupabaseConfigured && (
            <button
              type="button"
              className="btn-glass"
              style={{ justifyContent: 'center' }}
              onClick={() =>
                onAuthenticated({ id: 'demo-user', email: 'demo@meetmind.ai', fullName: 'Demo Workspace' })
              }
            >
              <ShieldCheck size={16} /> Continue in Local Demo Mode
            </button>
          )}
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            onClick={() => setIsRegister(!isRegister)}
            style={{ background: 'none', border: 'none', color: '#818cf8', cursor: 'pointer', fontWeight: 600 }}
          >
            {isRegister ? 'Sign In' : 'Register'}
          </button>
        </p>
      </motion.div>
    </div>
  );
}
