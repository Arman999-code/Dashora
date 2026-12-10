import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Boxes, ClipboardList, LogOut, PackagePlus, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { apiRequest } from '../api.js';
import './admin.css';

const EMPTY_PRODUCT = {
  id: '',
  name: '',
  unit: '',
  category: 'Fruits',
  price: '',
  originalPrice: '',
  image: '',
  emoji: '🛍️',
  stock: '0',
};
const NEXT_STATUSES = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
};
const STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

function ProductEditor({ product, onClose, onSaved }) {
  const [values, setValues] = useState(product ? {
    ...product,
    price: String(product.price),
    originalPrice: product.originalPrice ? String(product.originalPrice) : '',
    stock: String(product.stock),
  } : EMPTY_PRODUCT);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const body = {
      ...values,
      price: Number(values.price),
      originalPrice: values.originalPrice === '' ? null : Number(values.originalPrice),
      stock: Number(values.stock),
    };
    try {
      await apiRequest(product ? `/api/admin/products/${product.id}` : '/api/admin/products', {
        method: product ? 'PATCH' : 'POST',
        body,
      });
      await onSaved();
      onClose();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return <form className="admin-editor" onSubmit={submit}>
    <div className="admin-editor-heading"><div><span className="admin-kicker">{product ? 'CATALOGUE ITEM' : 'NEW LISTING'}</span><h2>{product ? 'Edit product' : 'Add a product'}</h2></div><button type="button" className="admin-quiet-button" onClick={onClose}>Close</button></div>
    <div className="admin-form-grid">
      {!product && <label>Product ID<input name="id" value={values.id} onChange={update} placeholder="e.g. green-peas" required /></label>}
      <label>Product name<input name="name" value={values.name} onChange={update} required maxLength={120} /></label>
      <label>Category<input name="category" value={values.category} onChange={update} required maxLength={120} /></label>
      <label>Unit<input name="unit" value={values.unit} onChange={update} placeholder="500 g" required maxLength={120} /></label>
      <label>Price (₹)<input type="number" min="1" step="1" name="price" value={values.price} onChange={update} required /></label>
      <label>Original price (₹)<input type="number" min="1" step="1" name="originalPrice" value={values.originalPrice} onChange={update} /></label>
      <label>Stock quantity<input type="number" min="0" step="1" name="stock" value={values.stock} onChange={update} required /></label>
      <label>Emoji<input name="emoji" value={values.emoji} onChange={update} required maxLength={8} /></label>
      <label className="admin-form-wide">Image URL<input type="url" name="image" value={values.image} onChange={update} placeholder="https://…" required /></label>
    </div>
    {error && <p className="admin-alert" role="alert">{error}</p>}
    <button className="admin-primary-button" disabled={saving}>{saving ? 'Saving…' : product ? 'Save changes' : 'Create product'}</button>
  </form>;
}

export default function AdminDashboard() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [activeTab, setActiveTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [editorProduct, setEditorProduct] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const [stockDrafts, setStockDrafts] = useState({});
  const [savingProductId, setSavingProductId] = useState('');

  useEffect(() => {
    apiRequest('/api/admin/me')
      .then(() => setAuthenticated(true))
      .catch(() => setAuthenticated(false))
      .finally(() => setChecking(false));
  }, []);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    setDashboardError('');
    try {
      const [productResult, orderResult] = await Promise.all([
        apiRequest('/api/admin/products'),
        apiRequest('/api/admin/orders'),
      ]);
      setProducts(productResult.products);
      setOrders(orderResult.orders);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) loadData();
  }, [authenticated, loadData]);

  const lowStockCount = useMemo(() => products.filter((product) => product.active && product.stock <= 10).length, [products]);
  const openOrderCount = useMemo(() => orders.filter((order) => !['delivered', 'cancelled'].includes(order.status)).length, [orders]);

  async function signIn(event) {
    event.preventDefault();
    setLoginError('');
    try {
      await apiRequest('/api/admin/login', { method: 'POST', body: { password } });
      setAuthenticated(true);
      setPassword('');
    } catch (error) {
      setLoginError(error.message);
    }
  }

  async function signOut() {
    try {
      await apiRequest('/api/admin/logout', { method: 'POST' });
      setAuthenticated(false);
      setProducts([]);
      setOrders([]);
    } catch (error) {
      setDashboardError(error.message);
    }
  }

  async function updateStock(product) {
    const quantity = Number(stockDrafts[product.id] ?? product.stock);
    setSavingProductId(product.id);
    setDashboardError('');
    try {
      await apiRequest(`/api/admin/inventory/${product.id}`, { method: 'PATCH', body: { quantity } });
      await loadData();
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setSavingProductId('');
    }
  }

  async function toggleAvailability(product) {
    setSavingProductId(product.id);
    setDashboardError('');
    try {
      await apiRequest(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        body: { active: !product.active },
      });
      await loadData();
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setSavingProductId('');
    }
  }

  async function changeOrderStatus(order, status) {
    setDashboardError('');
    try {
      const { order: updatedOrder } = await apiRequest(`/api/admin/orders/${order.id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setOrders((current) => current.map((item) => item.id === updatedOrder.id ? updatedOrder : item));
    } catch (error) {
      setDashboardError(error.message);
    }
  }

  if (checking) return <main className="admin-checking">Opening the admin workspace…</main>;
  if (!authenticated) return <main className="admin-login-page">
    <div className="admin-login-card">
      <Logo />
      <span className="admin-kicker">DASHORA OPERATIONS</span>
      <h1>Welcome back.</h1>
      <p>Sign in to manage your catalogue, inventory, and demo orders.</p>
      <form onSubmit={signIn}>
        <label htmlFor="admin-password">Admin password</label>
        <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        {loginError && <p className="admin-alert" role="alert">{loginError}</p>}
        <button className="admin-primary-button">Sign in to dashboard</button>
      </form>
      <Link to="/" className="admin-back-link"><ArrowLeft size={15} /> Return to storefront</Link>
    </div>
  </main>;

  return <div className="admin-page">
    <header className="admin-topbar"><Logo /><div className="admin-topbar-actions"><Link to="/" className="admin-quiet-button"><ArrowLeft size={15} /> Storefront</Link><button className="admin-quiet-button" onClick={signOut}><LogOut size={15} /> Sign out</button></div></header>
    <main className="admin-main">
      <div className="admin-title-row"><div><span className="admin-kicker">DASHORA OPERATIONS</span><h1>Admin dashboard</h1><p>Keep the shelves fresh and every order moving.</p></div><button className="admin-refresh" onClick={loadData} disabled={loadingData}><RefreshCw size={15} /> Refresh</button></div>
      <section className="admin-stats">
        <div><span>Catalogue items</span><strong>{products.filter((product) => product.active).length}</strong><small>Active products</small></div>
        <div><span>Low stock</span><strong>{lowStockCount}</strong><small>10 units or fewer</small></div>
        <div><span>Open orders</span><strong>{openOrderCount}</strong><small>Awaiting completion</small></div>
      </section>
      {dashboardError && <p className="admin-alert" role="alert">{dashboardError}</p>}
      <div className="admin-workspace">
        <aside className="admin-sidebar">
          <button className={activeTab === 'products' ? 'selected' : ''} onClick={() => setActiveTab('products')}><Boxes size={17} /> Catalogue & inventory</button>
          <button className={activeTab === 'orders' ? 'selected' : ''} onClick={() => setActiveTab('orders')}><ClipboardList size={17} /> Order management <span>{openOrderCount}</span></button>
          <div className="admin-sidebar-note"><ShieldCheck size={17} /><span><b>Admin workspace</b><small>Changes are saved to your local Dashora database.</small></span></div>
        </aside>
        <section className="admin-content">
          {activeTab === 'products' ? <>
            <div className="admin-section-heading"><div><span className="admin-kicker">SELLING NEAR YOU</span><h2>Catalogue & inventory</h2></div><button className="admin-primary-button" onClick={() => { setEditorProduct(null); setShowEditor(true); }}><PackagePlus size={16} /> Add product</button></div>
            {showEditor && <ProductEditor product={editorProduct} onClose={() => setShowEditor(false)} onSaved={loadData} />}
            {loadingData && !products.length ? <p className="admin-empty">Loading catalogue…</p> : <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>{products.map((product) => <tr key={product.id}>
                  <td><div className="admin-product-cell"><img src={product.image} alt="" onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }} /><span><b>{product.name}</b><small>{product.category} · {product.unit}</small></span></div></td>
                  <td>₹{product.price}</td>
                  <td><div className="admin-stock-control"><input aria-label={`${product.name} stock`} type="number" min="0" max="1000000" value={stockDrafts[product.id] ?? product.stock} onChange={(event) => setStockDrafts((current) => ({ ...current, [product.id]: event.target.value }))} /><button onClick={() => updateStock(product)} disabled={savingProductId === product.id}>{savingProductId === product.id ? '…' : 'Save'}</button></div></td>
                  <td><span className={`admin-status ${product.active ? 'active' : 'inactive'}`}>{product.active ? 'Active' : 'Hidden'}</span></td>
                  <td><div className="admin-row-actions"><button onClick={() => { setEditorProduct(product); setShowEditor(true); }}>Edit</button><button onClick={() => toggleAvailability(product)} disabled={savingProductId === product.id}>{product.active ? 'Hide' : 'Publish'}</button></div></td>
                </tr>)}</tbody>
              </table>
            </div>}
          </> : <>
            <div className="admin-section-heading"><div><span className="admin-kicker">DEMO CHECKOUT ORDERS</span><h2>Order management</h2></div><span className="admin-order-total">{orders.length} total</span></div>
            {loadingData && !orders.length ? <p className="admin-empty">Loading orders…</p> : orders.length ? <div className="admin-order-list">
              {orders.map((order) => <article className="admin-order-card" key={order.id}>
                <div className="admin-order-heading"><div><span className="admin-kicker">{order.orderNumber}</span><h3>{order.customer}</h3><small>{new Date(order.createdAt).toLocaleString()}</small></div><span className={`admin-status status-${order.status}`}>{STATUS_LABELS[order.status]}</span></div>
                <div className="admin-order-contact"><span>{order.phone}</span><span>{order.address}</span></div>
                <div className="admin-order-lines">{order.items.map((item) => <span key={item.productId}>{item.name} × {item.quantity} <b>₹{item.price * item.quantity}</b></span>)}</div>
                <div className="admin-order-footer"><strong>Total · ₹{order.total}</strong><label>Update status<select value="" disabled={!NEXT_STATUSES[order.status].length} onChange={(event) => changeOrderStatus(order, event.target.value)}><option value="" disabled>{NEXT_STATUSES[order.status].length ? 'Choose next status' : 'Order complete'}</option>{NEXT_STATUSES[order.status].map((status) => <option value={status} key={status}>{STATUS_LABELS[status]}</option>)}</select></label></div>
              </article>)}
            </div> : <div className="admin-empty"><ClipboardList size={28} /><h3>No demo orders yet</h3><p>Orders placed from checkout will appear here.</p></div>}
          </>}
        </section>
      </div>
    </main>
  </div>;
}
