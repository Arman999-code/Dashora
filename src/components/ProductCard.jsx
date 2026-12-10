import React, { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { useCart } from '../context/CartContext.jsx';

export default function ProductCard({ product, index = 0 }) {
  const { addItem, items } = useCart();
  const [imageFailed, setImageFailed] = useState(false);
  const quantity = items.find((item) => item.id === product.id)?.quantity || 0;
  const discount = product.originalPrice ? Math.round((1 - product.price / product.originalPrice) * 100) : null;
  const unavailable = Number.isFinite(product.stock) && product.stock <= quantity;
  return (
    <motion.article className="product-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.035, 0.22) }}>
      <div className="product-image-wrap">
        {discount && <span className="discount-tag">{discount}% off</span>}
        {imageFailed ? <div className="image-fallback">{product.emoji}</div> : <img src={product.image} alt={product.name} loading="lazy" onError={() => setImageFailed(true)} />}
        <button className={`add-button${quantity ? ' is-added' : ''}`} disabled={unavailable} onClick={() => addItem(product)} aria-label={`Add ${product.name} to basket`}>
          {unavailable && !quantity ? 'Out' : quantity ? <><Check size={15} /> {quantity}</> : <><Plus size={16} /> Add</>}
        </button>
      </div>
      <div className="product-info">
        <span className="product-category">{product.category}</span>
        <h3>{product.name}</h3>
        <span className="product-unit">{product.unit}</span>
        <div className="product-prices"><b>₹{product.price}</b>{product.originalPrice && <del>₹{product.originalPrice}</del>}</div>
      </div>
    </motion.article>
  );
}
