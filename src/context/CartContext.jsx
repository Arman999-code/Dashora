import React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const STORAGE_KEY = 'dashora-cart';

function readCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);
  const [isCartOpen, setCartOpen] = useState(false);
  const clearCart = useCallback(() => setItems([]), []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const value = useMemo(() => {
    const itemCount = items.reduce((total, item) => total + item.quantity, 0);
    const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);
    return {
      items,
      itemCount,
      subtotal,
      delivery: subtotal === 0 || subtotal >= 399 ? 0 : 25,
      isCartOpen,
      setCartOpen,
      addItem(product) {
        setItems((current) => {
          const found = current.find((item) => item.id === product.id);
          return found
            ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
            : [...current, { ...product, quantity: 1 }];
        });
      },
      updateQuantity(id, amount) {
        setItems((current) => current
          .map((item) => item.id === id ? { ...item, quantity: Math.max(0, item.quantity + amount) } : item)
          .filter((item) => item.quantity > 0));
      },
      removeItem(id) {
        setItems((current) => current.filter((item) => item.id !== id));
      },
      clearCart,
    };
  }, [items, isCartOpen, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
