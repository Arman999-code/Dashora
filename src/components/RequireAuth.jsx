import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <main className="auth-loading" role="status">Checking your account…</main>;
  if (!user) return <Navigate to="/auth" replace state={{ from: location }} />;
  return children;
}
