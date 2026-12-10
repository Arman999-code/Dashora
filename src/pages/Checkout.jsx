import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { useCart } from '../context/CartContext.jsx';
import { apiRequest } from '../api.js';

export default function Checkout() {
  const { items, subtotal, delivery } = useCart();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  if (!items.length) return <Navigate to="/" replace />;

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }
  async function placeOrder(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Please add your name.';
    if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\s/g, ''))) nextErrors.phone = 'Enter a valid 10-digit Indian mobile number.';
    if (form.address.trim().length < 10) nextErrors.address = 'Please enter a complete delivery address.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const { order } = await apiRequest('/api/orders', {
        method: 'POST',
        body: {
          customer: form.name.trim(),
          phone: form.phone,
          address: form.address.trim(),
          items: items.map(({ id, quantity }) => ({ id, quantity })),
        },
      });
      navigate('/order-confirmation', { state: { order } });
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  }
  return <div className="checkout-page">
    <header className="checkout-header"><Logo /><Link to="/" className="checkout-back"><ArrowLeft size={16} /> Back to shopping</Link></header>
    <main className="checkout-layout">
      <section className="checkout-form-column"><span className="section-kicker">ALMOST THE GOOD PART</span><h1>Make it yours.</h1><p className="checkout-intro">Just the details we need to bring your good stuff to you.</p>
        <form onSubmit={placeOrder} noValidate>
          <label className="form-label">Your name<input autoComplete="name" name="name" value={form.name} onChange={update} placeholder="What should we call you?" />{errors.name && <span className="field-error">{errors.name}</span>}</label>
          <label className="form-label">Mobile number<div className="phone-input"><span>🇮🇳 +91</span><input autoComplete="tel-national" inputMode="numeric" name="phone" value={form.phone} onChange={update} placeholder="98765 43210" maxLength={12} /></div>{errors.phone && <span className="field-error">{errors.phone}</span>}</label>
          <label className="form-label">Delivery address<textarea autoComplete="street-address" name="address" value={form.address} onChange={update} placeholder="Flat, building, street, landmark..." rows={3} />{errors.address && <span className="field-error">{errors.address}</span>}</label>
          <div className="demo-notice"><ShieldCheck size={18} /><span><b>Just so you know</b><small>This is a demo checkout. No payment is collected and nothing will actually be delivered.</small></span></div>
          {submitError && <p className="field-error" role="alert">{submitError}</p>}
          <button className="checkout-button place-order-button" type="submit" disabled={submitting}>{submitting ? 'Placing order…' : `Place demo order · ₹${subtotal + delivery}`} <ArrowRight size={18} /></button>
        </form>
      </section>
      <aside className="order-summary"><span className="section-kicker">YOUR GOOD STUFF</span><h2>Order summary</h2>
        <div className="summary-items">{items.map((item) => <div className="summary-item" key={item.id}><img src={item.image} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} /><span><b>{item.name}</b><small>{item.quantity} × ₹{item.price}</small></span><strong>₹{item.quantity * item.price}</strong></div>)}</div>
        <div className="summary-bill"><div><span>Subtotal</span><b>₹{subtotal}</b></div><div><span>Delivery</span><b>{delivery ? `₹${delivery}` : 'FREE'}</b></div><div className="summary-total"><span>Total</span><b>₹{subtotal + delivery}</b></div></div>
        <p className="summary-delivery"><CheckCircle2 size={16} /> Estimated delivery in 10 minutes</p>
      </aside>
    </main>
    <footer className="checkout-footer">A little more good, right around the corner. · DASHORA DEMO</footer>
  </div>;
}
