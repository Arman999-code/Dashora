import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage() {
  const { user, loading, serviceError, login, register } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get('mode') === 'register' ? 'register' : 'login');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={location.state?.from?.pathname || '/profile'} replace />;
  const isRegister = mode === 'register';

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (isRegister && form.password !== form.confirmPassword) {
      setError('Those passwords don’t match yet.');
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register({ name: form.name, email: form.email, password: form.password });
      } else {
        await login({ email: form.email, password: form.password });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return <div className="auth-page">
    <header className="checkout-header"><Logo /><Link to="/" className="checkout-back"><ArrowLeft size={16} /> Continue as a guest</Link></header>
    <main className="auth-layout">
      <section className="auth-story">
        <span className="auth-story-badge"><ShieldCheck size={15} /> YOUR DASHORA ACCOUNT</span>
        <h1>Good things,<br /><em>remembered.</em></h1>
        <p>Save your details once. Make the next good thing even quicker.</p>
        <div className="auth-benefits">
          <div><span><Check size={14} /></span><b>Your details, ready when you are</b></div>
          <div><span><Check size={14} /></span><b>A home for your delivery address</b></div>
          <div><span><Check size={14} /></span><b>Guest checkout still works, too</b></div>
        </div>
        <div className="auth-story-note"><span>✳</span> Freshness meets speed. And now, a little more personal.</div>
      </section>

      <section className="auth-panel">
        <div className="auth-tabs" role="tablist" aria-label="Account options">
          <button type="button" role="tab" aria-selected={!isRegister} className={!isRegister ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Sign in</button>
          <button type="button" role="tab" aria-selected={isRegister} className={isRegister ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>Create account</button>
        </div>
        <div className="auth-panel-heading">
          <span className="section-kicker">{isRegister ? 'A GOOD PLACE TO START' : 'WELCOME BACK, NEIGHBOUR'}</span>
          <h2>{isRegister ? 'Come on in.' : 'Lovely to see you.'}</h2>
          <p>{isRegister ? 'A few details and your account is ready.' : 'Sign in to pick up right where you left off.'}</p>
        </div>
        {serviceError && <p className="auth-alert" role="status">{serviceError}</p>}
        {error && <p className="auth-alert" role="alert">{error}</p>}
        <form className="auth-form" onSubmit={submit} noValidate>
          {isRegister && <label className="form-label">Your name
            <input name="name" autoComplete="name" value={form.name} onChange={update} placeholder="What should we call you?" required maxLength={80} />
          </label>}
          <label className="form-label">Email address
            <input name="email" type="email" autoComplete="email" value={form.email} onChange={update} placeholder="you@example.com" required maxLength={254} />
          </label>
          <label className="form-label">Password
            <input name="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={update} placeholder={isRegister ? 'At least 8 characters' : 'Your password'} required maxLength={128} minLength={8} />
          </label>
          {isRegister && <label className="form-label">Confirm password
            <input name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={update} placeholder="Type it one more time" required maxLength={128} />
          </label>}
          <button className="checkout-button auth-submit" type="submit" disabled={submitting || loading}>
            {submitting ? 'One moment…' : isRegister ? 'Create my account' : 'Sign in'} <ArrowRight size={17} />
          </button>
        </form>
        <p className="auth-privacy"><ShieldCheck size={14} /> Passwords are protected. Your account is only for this demo.</p>
        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'New around here?'}{' '}
          <button type="button" onClick={() => { setMode(isRegister ? 'login' : 'register'); setError(''); }}>
            {isRegister ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </section>
    </main>
    <footer className="checkout-footer">Dashora demo · Your account is stored locally on this server</footer>
  </div>;
}
