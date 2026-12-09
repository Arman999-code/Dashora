import React from 'react';
import { ArrowRight, Clock3, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Hero({ onShop }) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-line" /> YOUR NEIGHBOURHOOD, IN A HURRY</div>
        <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
          Everything you need.<br /><span>Before you even wait.</span>
        </motion.h1>
        <p>Fresh groceries, little treats, everyday things — at your door in just 10 minutes.</p>
        <div className="hero-buttons">
          <button className="primary-button" onClick={onShop}>Shop now <ArrowRight size={17} /></button>
          <div className="delivery-proof"><span className="proof-icon"><Clock3 size={17} /></span><span><b>At your door in 10</b><small>That’s a real promise.</small></span></div>
        </div>
        <div className="hero-footnote"><Sparkles size={14} /> Fresh picks, picked just for you</div>
      </div>
      <div className="hero-visual">
        <div className="hero-sun" />
        <img className="hero-photo" src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1100&q=88" alt="A colorful selection of fresh market produce" />
        <div className="photo-shade" />
        <div className="fresh-stamp"><span>FRESH<br />& FAST</span><b>✳</b></div>
        <div className="floating-note"><span className="note-emoji">🥑</span><span><b>Good things</b><small>are closer than you think</small></span></div>
        <div className="hero-delivery-pill"><span>⚡</span> 10-minute delivery</div>
      </div>
      <div className="hero-index"><span>01</span><i /> FRESHNESS MEETS SPEED</div>
    </section>
  );
}
