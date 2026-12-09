import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';

export default function CartDrawer() {
  const { items, itemCount, subtotal, delivery, isCartOpen, setCartOpen, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();
  return (
    <AnimatePresence>
      {isCartOpen && <>
        <motion.button className="drawer-backdrop" aria-label="Close basket" onClick={() => setCartOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
        <motion.aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Your basket" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 280 }}>
          <div className="drawer-heading"><div><span className="drawer-kicker">YOUR LITTLE HAUL</span><h2>Your basket <span>({itemCount})</span></h2></div><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close basket"><X size={20} /></button></div>
          <div className="drawer-delivery">⚡ You’re on the fast track — here in 10 min</div>
          <div className="cart-items">
            {items.length === 0 ? <div className="empty-cart"><span className="empty-bag"><ShoppingBag size={28} /></span><h3>Your basket’s taking a breather</h3><p>Good snacks and great produce are just a tap away.</p><button className="primary-button" onClick={() => { setCartOpen(false); navigate('/#categories'); }}>Explore the good stuff</button></div> :
              items.map((item) => <div className="cart-item" key={item.id}>
                <img src={item.image} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                <div className="cart-item-details"><h3>{item.name}</h3><span>{item.unit}</span><b>₹{item.price}</b></div>
                <div className="quantity-controls"><button onClick={() => updateQuantity(item.id, -1)} aria-label={`Decrease ${item.name} quantity`}><Minus size={13} /></button><b>{item.quantity}</b><button onClick={() => updateQuantity(item.id, 1)} aria-label={`Increase ${item.name} quantity`}><Plus size={13} /></button></div>
                <button className="remove-item" onClick={() => removeItem(item.id)} aria-label={`Remove ${item.name}`}><Trash2 size={15} /></button>
              </div>)
            }
          </div>
          {items.length > 0 && <div className="drawer-bottom">
            {subtotal < 399 && <div className="free-delivery-hint">Add ₹{399 - subtotal} more for free delivery</div>}
            <div className="bill-row"><span>Subtotal</span><b>₹{subtotal}</b></div>
            <div className="bill-row"><span>Delivery</span><b>{delivery === 0 ? <span className="free-label">FREE</span> : `₹${delivery}`}</b></div>
            <div className="bill-row bill-total"><span>Total</span><b>₹{subtotal + delivery}</b></div>
            <button className="checkout-button" onClick={() => { setCartOpen(false); navigate('/checkout'); }}>Continue to checkout <ArrowRight size={17} /></button>
            <Link to="/" className="keep-shopping" onClick={() => setCartOpen(false)}>Keep looking around</Link>
          </div>}
        </motion.aside>
      </>}
    </AnimatePresence>
  );
}
