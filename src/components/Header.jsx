import React, { useState } from 'react';
import { ArrowDown, MapPin, Search, ShoppingBag, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import Logo from './Logo.jsx';

export default function Header({ search, setSearch }) {
  const { itemCount, setCartOpen } = useCart();
  const { user, loading, serviceError, logout } = useAuth();
  const [locationOpen, setLocationOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileError, setProfileError] = useState('');

  async function signOut() {
    setProfileError('');
    try {
      await logout();
      setProfileOpen(false);
    } catch (error) {
      setProfileError(error.message);
    }
  }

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
          <button className="icon-button profile-button" onClick={() => setProfileOpen((open) => !open)} aria-label={user ? `Account menu for ${user.name}` : 'Guest account menu'} aria-expanded={profileOpen}><UserRound size={20} /></button>
          <button className="cart-button" onClick={() => setCartOpen(true)} aria-label={`Open cart, ${itemCount} items`}>
            <ShoppingBag size={19} /><span>My basket</span><b className="cart-count">{itemCount}</b>
          </button>
        </div>
        {profileOpen && <div className="profile-popover" role="dialog" aria-label="Account options">
          {loading ? <span><b>Checking your account…</b></span> : user ? <>
            <span className="account-menu-heading"><b>{user.name}</b><small>{user.email}</small></span>
            <Link className="profile-menu-link" to="/profile" onClick={() => setProfileOpen(false)}>My profile</Link>
            {profileError && <small className="profile-menu-error" role="alert">{profileError}</small>}
            <button type="button" className="profile-menu-action" onClick={signOut}>Sign out</button>
          </> : <>
            <span className="account-menu-heading"><b>{serviceError ? 'Account service unavailable' : 'Shopping as a guest'}</b><small>{serviceError || 'Sign in to save your customer details.'}</small></span>
            <Link className="profile-menu-link" to="/auth" onClick={() => setProfileOpen(false)}>Sign in</Link>
            <Link className="profile-menu-action" to="/auth?mode=register" onClick={() => setProfileOpen(false)}>Create an account</Link>
          </>}
        </div>}
      </div>
    </header>
  );
}
