import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { products as starterProducts } from '../src/data/products.js';

const ADMIN_COOKIE = 'dashora_admin_session';
const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const ORDER_STATUSES = new Set(['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled']);
const STATUS_TRANSITIONS = {
  pending: new Set(['confirmed', 'cancelled']),
  confirmed: new Set(['preparing', 'cancelled']),
  preparing: new Set(['out_for_delivery', 'cancelled']),
  out_for_delivery: new Set(['delivered']),
  delivered: new Set(),
  cancelled: new Set(),
};

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function readCookies(header = '') {
  return Object.fromEntries(header.split(';').map((part) => {
    const separator = part.indexOf('=');
    return separator < 0 ? ['', ''] : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }).filter(([name]) => name));
}

function setAdminCookie(response, token, secureCookies) {
  response.cookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: secureCookies,
    path: '/',
    maxAge: ADMIN_SESSION_TTL_MS,
  });
}

function clearAdminCookie(response, secureCookies) {
  response.clearCookie(ADMIN_COOKIE, {
    httpOnly: true,
    sameSite: 'strict',
    secure: secureCookies,
    path: '/',
  });
}

function productFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    category: row.category,
    price: row.price,
    originalPrice: row.original_price,
    image: row.image,
    emoji: row.emoji,
    active: Boolean(row.active),
    stock: row.stock,
    updatedAt: row.updated_at,
  };
}

function orderFromRow(row, lines) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    customer: row.customer,
    phone: row.phone,
    address: row.address,
    status: row.status,
    subtotal: row.subtotal,
    delivery: row.delivery,
    total: row.total,
    createdAt: row.created_at,
    items: lines,
  };
}

function validObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function createSchema(database) {
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price > 0),
      original_price INTEGER CHECK (original_price IS NULL OR original_price > price),
      image TEXT NOT NULL,
      emoji TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inventory (
      product_id TEXT PRIMARY KEY REFERENCES products(id),
      quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      customer TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      status TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      delivery INTEGER NOT NULL,
      total INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL REFERENCES orders(id),
      product_id TEXT NOT NULL,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      price INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0)
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS orders_created_at ON orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS order_items_order_id ON order_items(order_id);
  `);
  database.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(Date.now());

  const productCount = database.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (productCount === 0) {
    const now = new Date().toISOString();
    const insertProduct = database.prepare(`
      INSERT INTO products (id, name, unit, category, price, original_price, image, emoji, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertInventory = database.prepare('INSERT INTO inventory (product_id, quantity, updated_at) VALUES (?, ?, ?)');
    for (const [index, product] of starterProducts.entries()) {
      insertProduct.run(product.id, product.name, product.unit, product.category, product.price, product.originalPrice ?? null, product.image, product.emoji, now);
      insertInventory.run(product.id, index % 8 === 0 ? 0 : 20 + (index * 7) % 70, now);
    }
  }
}

export function registerCatalogRoutes(app, database, {
  adminPassword = process.env.ADMIN_PASSWORD || (process.env.NODE_ENV === 'production' ? '' : 'admin123'),
  secureCookies = process.env.NODE_ENV === 'production',
  allowedOrigins = (process.env.APP_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',').map((origin) => origin.trim()).filter(Boolean),
} = {}) {
  createSchema(database);
  const allowedOriginSet = new Set(allowedOrigins);
  const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many admin sign-in attempts. Please wait before trying again.' },
  });
  const getProducts = database.prepare(`
    SELECT products.*, inventory.quantity AS stock
    FROM products JOIN inventory ON inventory.product_id = products.id
  `);
  const getActiveProducts = database.prepare(`
    SELECT products.*, inventory.quantity AS stock
    FROM products JOIN inventory ON inventory.product_id = products.id
    WHERE products.active = 1 ORDER BY products.name COLLATE NOCASE
  `);
  const getProduct = database.prepare(`
    SELECT products.*, inventory.quantity AS stock
    FROM products JOIN inventory ON inventory.product_id = products.id WHERE products.id = ?
  `);
  const findOrder = database.prepare('SELECT * FROM orders WHERE id = ?');
  const getOrderLines = database.prepare('SELECT product_id AS productId, name, unit, price, quantity FROM order_items WHERE order_id = ? ORDER BY id');
  const findAdminSession = database.prepare('SELECT expires_at FROM admin_sessions WHERE token_hash = ?');
  const deleteAdminSession = database.prepare('DELETE FROM admin_sessions WHERE token_hash = ?');

  app.use('/api/admin', (request, response, next) => {
    response.set('Cache-Control', 'no-store');
    return next();
  });

  function requireAdmin(request, response, next) {
    const token = readCookies(request.headers.cookie)[ADMIN_COOKIE];
    if (!token || !/^[\w-]{43}$/.test(token)) return response.status(401).json({ error: 'Admin sign-in is required.' });
    const tokenHash = hash(token);
    const session = findAdminSession.get(tokenHash);
    if (!session || session.expires_at <= Date.now()) {
      deleteAdminSession.run(tokenHash);
      clearAdminCookie(response, secureCookies);
      return response.status(401).json({ error: 'Your admin session has expired. Please sign in again.' });
    }
    return next();
  }

  function requireAllowedOrigin(request, response, next) {
    const origin = request.get('origin');
    const requestOrigin = `${request.protocol}://${request.get('host')}`;
    if (origin && origin !== requestOrigin && !allowedOriginSet.has(origin)) {
      return response.status(403).json({ error: 'This request origin is not allowed.' });
    }
    return next();
  }

  function listOrderRows() {
    return database.prepare('SELECT * FROM orders ORDER BY created_at DESC')
      .all().map((row) => orderFromRow(row, getOrderLines.all(row.id)));
  }

  app.get('/api/products', (request, response) => {
    response.set('Cache-Control', 'no-store');
    return response.json({ products: getActiveProducts.all().map(productFromRow) });
  });

  app.get('/api/inventory', (request, response) => {
    response.set('Cache-Control', 'no-store');
    return response.json({ inventory: getActiveProducts.all().map((row) => ({
      productId: row.id,
      productName: row.name,
      quantity: row.stock,
      updatedAt: row.updated_at,
    })) });
  });

  app.get('/api/inventory/:productId', (request, response) => {
    const product = getProduct.get(request.params.productId);
    if (!product || !product.active) return response.status(404).json({ error: 'Product not found.' });
    return response.json({ productId: product.id, quantity: product.stock, updatedAt: product.updated_at });
  });

  app.post('/api/admin/login', adminLoginLimiter, requireAllowedOrigin, (request, response) => {
    const submittedPassword = request.body?.password;
    const expectedPassword = typeof adminPassword === 'string' ? adminPassword : '';
    const submittedHash = createHash('sha256').update(typeof submittedPassword === 'string' ? submittedPassword : '').digest();
    const expectedHash = createHash('sha256').update(expectedPassword).digest();
    if (!expectedPassword || !timingSafeEqual(submittedHash, expectedHash)) {
      return response.status(401).json({ error: 'Admin password is incorrect.' });
    }
    const token = randomBytes(32).toString('base64url');
    database.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)')
      .run(hash(token), Date.now() + ADMIN_SESSION_TTL_MS);
    setAdminCookie(response, token, secureCookies);
    return response.json({ admin: { name: 'Dashora Admin' } });
  });

  app.get('/api/admin/me', requireAdmin, (request, response) => response.json({ admin: { name: 'Dashora Admin' } }));

  app.post('/api/admin/logout', requireAllowedOrigin, requireAdmin, (request, response) => {
    const token = readCookies(request.headers.cookie)[ADMIN_COOKIE];
    if (token) deleteAdminSession.run(hash(token));
    clearAdminCookie(response, secureCookies);
    return response.json({ success: true });
  });

  app.get('/api/admin/products', requireAdmin, (request, response) => {
    return response.json({ products: getProducts.all().map(productFromRow) });
  });

  app.post('/api/admin/products', requireAllowedOrigin, requireAdmin, (request, response) => {
    const input = request.body;
    const allowed = new Set(['id', 'name', 'unit', 'category', 'price', 'originalPrice', 'image', 'emoji', 'stock']);
    if (!validObject(input) || Object.keys(input).some((key) => !allowed.has(key))) {
      return response.status(400).json({ error: 'Enter valid product details.' });
    }
    const id = typeof input.id === 'string' ? input.id.trim().toLowerCase() : '';
    if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(id)) return response.status(400).json({ error: 'Use a 2–60 character product ID with lowercase letters, numbers, and hyphens.' });
    const validationError = validateProduct(input, true);
    if (validationError) return response.status(400).json({ error: validationError });
    const now = new Date().toISOString();
    database.exec('BEGIN IMMEDIATE');
    try {
      database.prepare(`
        INSERT INTO products (id, name, unit, category, price, original_price, image, emoji, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, input.name.trim(), input.unit.trim(), input.category.trim(), input.price, input.originalPrice ?? null, input.image.trim(), input.emoji.trim(), now);
      database.prepare('INSERT INTO inventory (product_id, quantity, updated_at) VALUES (?, ?, ?)')
        .run(id, input.stock, now);
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      if (error.code === 'ERR_SQLITE_CONSTRAINT_PRIMARYKEY' || error.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE' || /UNIQUE constraint failed/.test(error.message)) {
        return response.status(409).json({ error: 'A product with this ID already exists.' });
      }
      throw error;
    }
    return response.status(201).json({ product: productFromRow(getProduct.get(id)) });
  });

  app.patch('/api/admin/products/:productId', requireAllowedOrigin, requireAdmin, (request, response) => {
    const input = request.body;
    const allowed = new Set(['name', 'unit', 'category', 'price', 'originalPrice', 'image', 'emoji', 'stock', 'active']);
    if (!validObject(input) || !Object.keys(input).length || Object.keys(input).some((key) => !allowed.has(key))) {
      return response.status(400).json({ error: 'Enter valid product details.' });
    }
    const existing = getProduct.get(request.params.productId);
    if (!existing) return response.status(404).json({ error: 'Product not found.' });
    const merged = {
      name: input.name === undefined ? existing.name : input.name,
      unit: input.unit === undefined ? existing.unit : input.unit,
      category: input.category === undefined ? existing.category : input.category,
      price: input.price === undefined ? existing.price : input.price,
      originalPrice: input.originalPrice === undefined ? existing.original_price : input.originalPrice,
      image: input.image === undefined ? existing.image : input.image,
      emoji: input.emoji === undefined ? existing.emoji : input.emoji,
      stock: input.stock === undefined ? existing.stock : input.stock,
    };
    const validationError = validateProduct(merged, true);
    if (validationError) return response.status(400).json({ error: validationError });
    if (input.active !== undefined && typeof input.active !== 'boolean') return response.status(400).json({ error: 'Product availability must be true or false.' });
    const now = new Date().toISOString();
    database.exec('BEGIN IMMEDIATE');
    try {
      database.prepare(`
        UPDATE products
        SET name = ?, unit = ?, category = ?, price = ?, original_price = ?, image = ?, emoji = ?, active = ?, updated_at = ?
        WHERE id = ?
      `).run(merged.name.trim(), merged.unit.trim(), merged.category.trim(), merged.price, merged.originalPrice ?? null, merged.image.trim(), merged.emoji.trim(), input.active === undefined ? Number(existing.active) : Number(input.active), now, existing.id);
      database.prepare('UPDATE inventory SET quantity = ?, updated_at = ? WHERE product_id = ?')
        .run(merged.stock, now, existing.id);
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
    return response.json({ product: productFromRow(getProduct.get(existing.id)) });
  });

  app.delete('/api/admin/products/:productId', requireAllowedOrigin, requireAdmin, (request, response) => {
    const result = database.prepare('UPDATE products SET active = 0, updated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), request.params.productId);
    if (!result.changes) return response.status(404).json({ error: 'Product not found.' });
    return response.json({ success: true });
  });

  app.patch('/api/admin/inventory/:productId', requireAllowedOrigin, requireAdmin, (request, response) => {
    const quantity = request.body?.quantity;
    if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > 1000000) {
      return response.status(400).json({ error: 'Stock must be a whole number between 0 and 1,000,000.' });
    }
    const now = new Date().toISOString();
    const result = database.prepare('UPDATE inventory SET quantity = ?, updated_at = ? WHERE product_id = ?')
      .run(quantity, now, request.params.productId);
    if (!result.changes) return response.status(404).json({ error: 'Product not found.' });
    return response.json({ productId: request.params.productId, quantity, updatedAt: now });
  });

  app.post('/api/orders', requireAllowedOrigin, (request, response) => {
    const { customer, phone, address, items } = request.body || {};
    if (typeof customer !== 'string' || customer.trim().length < 2 || customer.trim().length > 80) {
      return response.status(400).json({ error: 'Enter a name between 2 and 80 characters.' });
    }
    const normalizedPhone = typeof phone === 'string' ? phone.replace(/\D/g, '') : '';
    if (typeof phone !== 'string' || !/^[\d+()\s-]+$/.test(phone) || !/^[6-9]\d{9}$/.test(normalizedPhone)) {
      return response.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
    }
    if (typeof address !== 'string' || address.trim().length < 10 || address.trim().length > 300) {
      return response.status(400).json({ error: 'Enter a delivery address between 10 and 300 characters.' });
    }
    if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
      return response.status(400).json({ error: 'Add between 1 and 50 products to your order.' });
    }
    const requestedItems = new Map();
    for (const item of items) {
      if (!validObject(item) || typeof item.id !== 'string' || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        return response.status(400).json({ error: 'Order items must include a product ID and quantity between 1 and 99.' });
      }
      requestedItems.set(item.id, (requestedItems.get(item.id) || 0) + item.quantity);
    }

    const id = randomUUID();
    const orderNumber = `DASH-${randomUUID().slice(0, 8).toUpperCase()}`;
    const createdAt = new Date().toISOString();
    database.exec('BEGIN IMMEDIATE');
    try {
      const orderItems = [];
      let subtotal = 0;
      for (const [productId, quantity] of requestedItems) {
        const product = getProduct.get(productId);
        if (!product || !product.active) {
          const error = new Error('One or more products are no longer available.');
          error.statusCode = 409;
          throw error;
        }
        if (product.stock < quantity) {
          const error = new Error(`${product.name} has only ${product.stock} left in stock.`);
          error.statusCode = 409;
          throw error;
        }
        orderItems.push({ productId, name: product.name, unit: product.unit, price: product.price, quantity });
        subtotal += product.price * quantity;
      }
      const delivery = subtotal === 0 || subtotal >= 399 ? 0 : 25;
      database.prepare(`
        INSERT INTO orders (id, order_number, customer, phone, address, status, subtotal, delivery, total, created_at)
        VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)
      `).run(id, orderNumber, customer.trim(), normalizedPhone, address.trim(), subtotal, delivery, subtotal + delivery, createdAt);
      const insertLine = database.prepare(`
        INSERT INTO order_items (order_id, product_id, name, unit, price, quantity) VALUES (?, ?, ?, ?, ?, ?)
      `);
      const decrementStock = database.prepare(`
        UPDATE inventory SET quantity = quantity - ?, updated_at = ?
        WHERE product_id = ? AND quantity >= ?
      `);
      for (const item of orderItems) {
        const updated = decrementStock.run(item.quantity, createdAt, item.productId, item.quantity);
        if (!updated.changes) {
          const error = new Error(`${item.name} does not have enough stock.`);
          error.statusCode = 409;
          throw error;
        }
        insertLine.run(id, item.productId, item.name, item.unit, item.price, item.quantity);
      }
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      if (error.statusCode) return response.status(error.statusCode).json({ error: error.message });
      throw error;
    }
    return response.status(201).json({ order: orderFromRow(findOrder.get(id), getOrderLines.all(id)) });
  });

  app.get('/api/admin/orders', requireAdmin, (request, response) => response.json({ orders: listOrderRows() }));

  app.patch('/api/admin/orders/:orderId/status', requireAllowedOrigin, requireAdmin, (request, response) => {
    const status = request.body?.status;
    if (!ORDER_STATUSES.has(status)) return response.status(400).json({ error: 'Choose a valid order status.' });
    const current = findOrder.get(request.params.orderId);
    if (!current) return response.status(404).json({ error: 'Order not found.' });
    if (!STATUS_TRANSITIONS[current.status].has(status)) {
      return response.status(409).json({ error: `An order cannot move from ${current.status.replaceAll('_', ' ')} to ${status.replaceAll('_', ' ')}.` });
    }
    database.exec('BEGIN IMMEDIATE');
    try {
      if (status === 'cancelled') {
        const lines = getOrderLines.all(current.id);
        const restoreStock = database.prepare('UPDATE inventory SET quantity = quantity + ?, updated_at = ? WHERE product_id = ?');
        const now = new Date().toISOString();
        for (const line of lines) restoreStock.run(line.quantity, now, line.productId);
      }
      database.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, current.id);
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
    const updated = findOrder.get(current.id);
    return response.json({ order: orderFromRow(updated, getOrderLines.all(updated.id)) });
  });
}

function validateProduct(product, requireStock) {
  for (const field of ['name', 'unit', 'category', 'image', 'emoji']) {
    if (typeof product[field] !== 'string' || !product[field].trim() || product[field].trim().length > (field === 'image' ? 1000 : 120)) {
      return `Enter a valid product ${field}.`;
    }
  }
  if (!Number.isSafeInteger(product.price) || product.price < 1 || product.price > 1000000) return 'Product price must be a whole number between 1 and 1,000,000.';
  if (product.originalPrice !== null && product.originalPrice !== undefined
    && (!Number.isSafeInteger(product.originalPrice) || product.originalPrice <= product.price || product.originalPrice > 1000000)) {
    return 'Original price must be a whole number greater than the current price.';
  }
  if (!/^https:\/\/\S+$/i.test(product.image.trim())) return 'Product images must use a secure HTTPS URL.';
  if (requireStock && (!Number.isSafeInteger(product.stock) || product.stock < 0 || product.stock > 1000000)) {
    return 'Stock must be a whole number between 0 and 1,000,000.';
  }
  return null;
}
