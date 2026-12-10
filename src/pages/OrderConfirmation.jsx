import React, { useEffect } from 'react';
import { ArrowRight, Check, Clock3, MapPin } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function OrderConfirmation() {
  const { state } = useLocation();
  const { clearCart } = useCart();
  const order = state?.order;
  useEffect(() => {
    if (order) clearCart();
  }, [order, clearCart]);
  if (!order) return <Navigate to="/" replace />;
  return <div className="confirmation-page">
    <header className="checkout-header"><Logo /><span className="demo-header-note">DEMO ORDER · NO REAL DELIVERY</span></header>
    <main className="confirmation-card">
      <div className="confirmation-check"><Check size={31} strokeWidth={2.2} /></div>
      <span className="section-kicker">A LITTLE SOMETHING TO LOOK FORWARD TO</span>
      <h1>Order <em>daydreamed.</em></h1>
      <p className="confirmation-subtitle">That was a lovely little shopping trip, {order.customer.split(' ')[0]}.</p>
      <div className="confirmation-timing"><Clock3 size={19} /><span><b>We’d be at your door in 10 minutes.</b><small>In the real Dashora world, anyway.</small></span></div>
      <div className="confirmation-order"><div className="confirmation-order-head"><span>DEMO ORDER</span><b>{order.orderNumber}</b></div>
        {order.items.map((item) => <div className="confirmation-line" key={item.productId}><span>{item.name} <small>× {item.quantity}</small></span><b>₹{item.price * item.quantity}</b></div>)}
        <div className="confirmation-total"><span>Total (demo)</span><b>₹{order.total}</b></div>
        <div className="confirmation-address"><MapPin size={16} /><span>Delivery address<small>{order.address}</small></span></div>
      </div>
      <div className="demo-disclaimer">No actual payment or delivery has been initiated. This order exists only in this demo.</div>
      <Link to="/" className="primary-button confirmation-cta">Back for more good stuff <ArrowRight size={17} /></Link>
    </main>
    <footer className="checkout-footer">Freshness meets speed. · DASHORA DEMO</footer>
  </div>;
}
