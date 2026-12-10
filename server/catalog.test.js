import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createAuthApp } from './auth.js';
import { registerCatalogRoutes } from './catalog.js';

test('manages the catalogue, stock, checkout orders, admin sessions, and order status', async (t) => {
  const app = createAuthApp({
    databasePath: ':memory:',
    secureCookies: false,
    routeExtensions: [(serverApp, database) => registerCatalogRoutes(serverApp, database, { adminPassword: 'TestAdminPass123' })],
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.database.close();
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  async function send(path, { method = 'GET', body, cookie } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { response, result: await response.json() };
  }

  const publicProducts = await send('/api/products');
  assert.equal(publicProducts.response.status, 200);
  assert.equal(publicProducts.result.products.length, 24);
  assert.equal(typeof publicProducts.result.products[0].stock, 'number');
  assert.equal((await send('/api/admin/orders')).response.status, 401);

  const login = await send('/api/admin/login', { method: 'POST', body: { password: 'TestAdminPass123' } });
  assert.equal(login.response.status, 200);
  const cookie = login.response.headers.get('set-cookie').match(/dashora_admin_session=[^;]+/)[0];

  const createdProduct = await send('/api/admin/products', {
    method: 'POST',
    cookie,
    body: {
      id: 'green-peas',
      name: 'Green Peas',
      unit: '500 g',
      category: 'Vegetables',
      price: 65,
      originalPrice: 75,
      image: 'https://example.test/peas.jpg',
      emoji: '🫛',
      stock: 12,
    },
  });
  assert.equal(createdProduct.response.status, 201);
  assert.equal(createdProduct.result.product.stock, 12);
  const duplicateProduct = await send('/api/admin/products', {
    method: 'POST',
    cookie,
    body: {
      id: 'green-peas',
      name: 'Another listing',
      unit: '500 g',
      category: 'Vegetables',
      price: 65,
      image: 'https://example.test/peas.jpg',
      emoji: '🫛',
      stock: 12,
    },
  });
  assert.equal(duplicateProduct.response.status, 409);

  const invalidProductUpdate = await send('/api/admin/products/green-peas', {
    method: 'PATCH',
    cookie,
    body: { stock: -1 },
  });
  assert.equal(invalidProductUpdate.response.status, 400);

  const stockUpdate = await send('/api/admin/inventory/bananas', {
    method: 'PATCH',
    cookie,
    body: { quantity: 3 },
  });
  assert.equal(stockUpdate.result.quantity, 3);

  const orderResponse = await send('/api/orders', {
    method: 'POST',
    body: {
      customer: 'Asha Demo',
      phone: '98765 43210',
      address: '22 Sample Street, Bengaluru',
      items: [{ id: 'bananas', quantity: 2, price: 1 }],
    },
  });
  assert.equal(orderResponse.response.status, 201);
  assert.equal(orderResponse.result.order.subtotal, 84);
  assert.equal(orderResponse.result.order.delivery, 25);
  assert.match(orderResponse.result.order.orderNumber, /^DASH-/);
  assert.equal((await send('/api/inventory/bananas')).result.quantity, 1);

  const invalidPhoneOrder = await send('/api/orders', {
    method: 'POST',
    body: {
      customer: 'Asha Demo',
      phone: 'text9876543210',
      address: '22 Sample Street, Bengaluru',
      items: [{ id: 'bananas', quantity: 1 }],
    },
  });
  assert.equal(invalidPhoneOrder.response.status, 400);

  const rejectedOrder = await send('/api/orders', {
    method: 'POST',
    body: {
      customer: 'Asha Demo',
      phone: '9876543210',
      address: '22 Sample Street, Bengaluru',
      items: [{ id: 'bananas', quantity: 2 }],
    },
  });
  assert.equal(rejectedOrder.response.status, 409);

  const orderId = orderResponse.result.order.id;
  for (const status of ['confirmed', 'preparing', 'cancelled']) {
    const update = await send(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      cookie,
      body: { status },
    });
    assert.equal(update.response.status, 200);
    assert.equal(update.result.order.status, status);
  }
  assert.equal((await send('/api/inventory/bananas')).result.quantity, 3);
  const invalidTransition = await send(`/api/admin/orders/${orderId}/status`, {
    method: 'PATCH',
    cookie,
    body: { status: 'confirmed' },
  });
  assert.equal(invalidTransition.response.status, 409);

  const logout = await send('/api/admin/logout', { method: 'POST', cookie });
  assert.equal(logout.response.status, 200);
  assert.equal((await send('/api/admin/orders', { cookie })).response.status, 401);
});
