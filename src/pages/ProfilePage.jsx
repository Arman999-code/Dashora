import React, { useState } from 'react';
import { ArrowLeft, Check, MapPin, ShieldCheck, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfilePage() {
  const { user, updateProfile, logout } = useAuth();
  const [form, setForm] = useState({ name: user.name, phone: user.phone, address: user.address });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setMessage('');
    setError('');
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const updated = await updateProfile({
        name: form.name,
        phone: form.phone,
        address: form.address,
      });
      setForm({ name: updated.name, phone: updated.phone, address: updated.address });
      setMessage('Your details are all up to date.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    setError('');
    try {
      await logout();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return <div className="profile-page">
    <header className="checkout-header"><Logo /><Link to="/" className="checkout-back"><ArrowLeft size={16} /> Back to Dashora</Link></header>
    <main className="profile-layout">
      <div className="profile-intro">
        <span className="section-kicker">YOUR LITTLE CORNER</span>
        <h1>Make yourself <em>at home.</em></h1>
        <p>Keep your details just the way you like them. We’ll remember for next time.</p>
      </div>
      <section className="profile-card">
        <div className="profile-card-heading">
          <span className="profile-avatar"><UserRound size={23} /></span>
          <span><b>{user.name}</b><small>{user.email}</small></span>
        </div>
        {message && <p className="profile-success" role="status"><Check size={15} /> {message}</p>}
        {error && <p className="auth-alert" role="alert">{error}</p>}
        <form className="profile-form" onSubmit={saveProfile} noValidate>
          <label className="form-label">Full name
            <input name="name" autoComplete="name" value={form.name} onChange={update} maxLength={80} required />
          </label>
          <label className="form-label">Email address
            <input value={user.email} type="email" readOnly aria-describedby="email-note" />
            <small id="email-note" className="field-note">Email address can’t be changed in this version.</small>
          </label>
          <label className="form-label">Mobile number <span className="optional-label">OPTIONAL</span>
            <input name="phone" autoComplete="tel" inputMode="tel" value={form.phone} onChange={update} placeholder="98765 43210" maxLength={16} />
          </label>
          <label className="form-label">Delivery address <span className="optional-label">OPTIONAL</span>
            <textarea name="address" autoComplete="street-address" value={form.address} onChange={update} placeholder="Flat, building, street, landmark..." rows={3} maxLength={300} />
          </label>
          <div className="profile-form-actions">
            <button type="submit" className="checkout-button" disabled={saving}>{saving ? 'Saving…' : 'Save my details'}</button>
            <button type="button" className="sign-out-button" onClick={signOut}>Sign out</button>
          </div>
        </form>
        <div className="profile-safe-note"><MapPin size={15} /><span>Your delivery address stays with your account on this demo.</span><ShieldCheck size={15} /></div>
      </section>
    </main>
    <footer className="checkout-footer">Dashora demo · No real deliveries are placed from this page</footer>
  </div>;
}
