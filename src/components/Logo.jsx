import React from 'react';
import { Link } from 'react-router-dom';

export default function Logo({ light = false }) {
  return (
    <Link className={`brand${light ? ' brand-light' : ''}`} to="/" aria-label="Dashora home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 42 42" fill="none">
          <path d="M22.8 3 8.5 22.1h9.4L16 39l17.5-21h-9.8L27 3h-4.2Z" fill="currentColor" />
        </svg>
      </span>
      <span className="brand-word">dashora<span>.</span></span>
    </Link>
  );
}
