import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createAuthApp } from './auth.js';

test('registers, signs in, updates the customer profile, and revokes sessions on logout', async (t) => {
  const app = createAuthApp({ databasePath: ':memory:', secureCookies: false });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.database.close();
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  async function send(path, { method = 'GET', body, cookie, origin } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    if (origin) headers.Origin = origin;
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const result = await response.json();
    return { response, result };
  }

  const invalid = await send('/api/auth/register', {
    method: 'POST',
    body: { name: 'A', email: 'not-an-email', password: 'short' },
  });
  assert.equal(invalid.response.status, 400);

  const registration = await send('/api/auth/register', {
    method: 'POST',
    body: { name: 'Asha Demo', email: 'Asha@Example.test', password: 'GoodPass123' },
  });
  assert.equal(registration.response.status, 201);
  assert.equal(registration.result.user.email, 'asha@example.test');
  assert.equal(registration.result.user.name, 'Asha Demo');
  assert.equal('password' in registration.result.user, false);

  const setCookie = registration.response.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const cookie = setCookie.match(/dashora_session=[^;]+/)[0];
  const storedPassword = app.locals.database.prepare('SELECT password_hash FROM users').get().password_hash;
  assert.notEqual(storedPassword.toString(), 'GoodPass123');

  const duplicate = await send('/api/auth/register', {
    method: 'POST',
    body: { name: 'Another Person', email: 'asha@example.test', password: 'GoodPass123' },
  });
  assert.equal(duplicate.response.status, 409);

  const blockedOrigin = await send('/api/auth/login', {
    method: 'POST',
    origin: 'https://other.example',
    body: { email: 'asha@example.test', password: 'GoodPass123' },
  });
  assert.equal(blockedOrigin.response.status, 403);

  const wrongPassword = await send('/api/auth/login', {
    method: 'POST',
    body: { email: 'asha@example.test', password: 'NotThePassword1' },
  });
  assert.equal(wrongPassword.response.status, 401);

  const profileUpdate = await send('/api/auth/profile', {
    method: 'PATCH',
    cookie,
    body: { name: 'Asha New', phone: '98765 43210', address: '22 Sample Street, Bengaluru' },
  });
  assert.equal(profileUpdate.response.status, 200);
  assert.equal(profileUpdate.result.user.name, 'Asha New');
  assert.equal(profileUpdate.result.user.phone, '9876543210');
  assert.equal(profileUpdate.result.user.address, '22 Sample Street, Bengaluru');
  assert.equal(profileUpdate.result.user.email, 'asha@example.test');

  const rejectedField = await send('/api/auth/profile', {
    method: 'PATCH',
    cookie,
    body: { email: 'changed@example.test' },
  });
  assert.equal(rejectedField.response.status, 400);

  const clearedOptionalPhone = await send('/api/auth/profile', {
    method: 'PATCH',
    cookie,
    body: { phone: '' },
  });
  assert.equal(clearedOptionalPhone.response.status, 200);
  assert.equal(clearedOptionalPhone.result.user.phone, '');

  const logout = await send('/api/auth/logout', { method: 'POST', cookie });
  assert.equal(logout.response.status, 200);
  const currentUser = await send('/api/auth/me', { cookie });
  assert.equal(currentUser.result.user, null);
  const protectedProfile = await send('/api/auth/profile', {
    method: 'PATCH',
    body: { name: 'Should Not Save' },
  });
  assert.equal(protectedProfile.response.status, 401);
});
