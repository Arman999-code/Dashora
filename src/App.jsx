import React from 'react';
import { Route, Routes } from 'react-router-dom';
import CartDrawer from './components/CartDrawer.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import AuthPage from './pages/AuthPage.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import Checkout from './pages/Checkout.jsx';
import Home from './pages/Home.jsx';
import OrderConfirmation from './pages/OrderConfirmation.jsx';
import ProfilePage from './pages/ProfilePage.jsx';

export default function App() {
  return <>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
      <Route path="/checkout" element={<Checkout />} />
      <Route path="/order-confirmation" element={<OrderConfirmation />} />
      <Route path="*" element={<Home />} />
    </Routes>
    <CartDrawer />
  </>;
}
