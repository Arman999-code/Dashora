import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);

async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Could not reach the account service. Please try again in a moment.');
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The account service returned an invalid response.');
  }
  if (!response.ok) throw new Error(result.error || 'Your request could not be completed.');
  return result;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState('');

  useEffect(() => {
    let active = true;
    request('/api/auth/me')
      .then(({ user: currentUser }) => {
        if (active) {
          setUser(currentUser);
          setServiceError('');
        }
      })
      .catch((error) => {
        if (active) setServiceError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    serviceError,
    async register(details) {
      const result = await request('/api/auth/register', { method: 'POST', body: details });
      setUser(result.user);
      setServiceError('');
      return result.user;
    },
    async login(credentials) {
      const result = await request('/api/auth/login', { method: 'POST', body: credentials });
      setUser(result.user);
      setServiceError('');
      return result.user;
    },
    async logout() {
      await request('/api/auth/logout', { method: 'POST' });
      setUser(null);
    },
    async updateProfile(details) {
      const result = await request('/api/auth/profile', { method: 'PATCH', body: details });
      setUser(result.user);
      return result.user;
    },
  }), [user, loading, serviceError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
