import React, { useState } from 'react';
import { ArrowDown, MapPin, Search, ShoppingBag, UserRound } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import Logo from './Logo.jsx';

export default function Header({ search, setSearch }) {
  const { itemCount, setCartOpen } = useCart();
  const [locationOpen, setLocationOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="header-inner">
        <Logo />
        <button className="location-button" onClick={() => setLocationOpen((open) => !open)} aria-expanded={locationOpen}>
          <MapPin size={17} />
          <span><small>Delivering to</small><strong>Indiranagar, Bengaluru</strong></span>
          <ArrowDown size={14} />
        </button>
        {locationOpen && <div className="location-popover"><MapPin size={17} /><span><b>Indiranagar, Bengaluru</b><small>Fast delivery available here</small></span></div>}
        <label className="search-field">
          <Search size={19} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search milk, fruits, snacks..." aria-label="Search products" />
          {search && <button className="clear-search" onClick={() => setSearch('')} aria-label="Clear search">×</button>}
        </label>
        <div className="header-actions">
          <span className="delivery-chip"><span className="live-dot" /> 10 min</span>
          <button className="icon-button profile-button" onClick={() => setProfileOpen((open) => !open)} aria-label="Guest profile" aria-expanded={profileOpen}><UserRound size={20} /></button>
          <button className="cart-button" onClick={() => setCartOpen(true)} aria-label={`Open cart, ${itemCount} items`}>
            <ShoppingBag size={19} /><span>My basket</span><b className="cart-count">{itemCount}</b>
          </button>
        </div>
        {profileOpen && <div className="profile-popover"><UserRound size={17} /><span><b>Shopping as a guest</b><small>Accounts aren’t part of this demo.</small></span></div>}
      </div>
    </header>
  );
}
