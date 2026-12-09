import React from 'react';
import { Instagram, Mail, MapPin, Phone } from 'lucide-react';
import Logo from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-about"><Logo light /><p>Freshness meets speed.<br />Your neighbourhood, in a hurry.</p><span className="footer-social"><Instagram size={17} /> Made for good days in Bengaluru.</span></div>
        <div className="footer-column"><b>Good to know</b><a href="#popular">Shop groceries</a><a href="#categories">Our categories</a><a href="#about">About Dashora</a></div>
        <div className="footer-column"><b>Say hello</b><span><MapPin size={14} /> Indiranagar, Bengaluru</span><span><Phone size={14} /> +91 80 4567 1010</span><span><Mail size={14} /> hello@dashora.demo</span></div>
        <div className="footer-note"><span>✳</span><b>Good things.<br />Great timing.</b><small>Local favourites, delivered with a little more love.</small></div>
      </div>
      <div className="footer-bottom"><span>© 2026 Dashora. Made for demo days and good groceries.</span><span>Demo experience · No real orders or payments</span></div>
    </footer>
  );
}
