import { randomBytes, randomUUID, scrypt as scryptCallback, createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import express from 'express';
import { rateLimit } from 'express-rate-limit';

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = 'dashora_session';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const PASSWORD_BYTES = 64;
const PASSWORD_SALT_BYTES = 16;
const DUMMY_SALT = Buffer.alloc(PASSWORD_SALT_BYTES, 0x5a);
const DEFAULT_DATABASE_PATH = fileURLToPath(new URL('./data/dashora.sqlite', import.meta.url));
const DEFAULT_ALLOWED_ORIGINS = (process.env.APP_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((part) => {
    const separator = part.indexOf('=');
    if (separator < 0) return ['', ''];
    return [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }).filter(([name]) => name));
}

function getSessionToken(request) {
  const token = parseCookies(request.headers.cookie)[SESSION_COOKIE];
  return token && /^[\w-]{43}$/.test(token) ? token : null;
}

function setSessionCookie(response, token, secureCookies) {
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: secureCookies,
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

function clearSessionCookie(response, secureCookies) {
  response.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'strict',
    secure: secureCookies,
    path: '/',
  });
}

async function derivePassword(password, salt) {
  return scrypt(password, salt, PASSWORD_BYTES, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
}

function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    createdAt: row.created_at,
  };
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isValidEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidName(value) {
  return typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 80;
}

function isValidPassword(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 128;
}

function normalizePhone(value) {
  if (typeof value !== 'string') return null;
  if (!value.trim()) return '';
  if (!/^[\d+()\s-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, '');
  const indianNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(indianNumber) ? indianNumber : null;
}

function createDatabase(databasePath) {
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      password_hash BLOB NOT NULL,
      password_salt BLOB NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user_id ON sessions(user_id);
  `);
  return database;
}

export function createAuthApp({
  databasePath = DEFAULT_DATABASE_PATH,
  secureCookies = process.env.NODE_ENV === 'production',
  allowedOrigins = DEFAULT_ALLOWED_ORIGINS,
  routeExtensions = [],
} = {}) {
  const database = createDatabase(databasePath);
  database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  const app = express();
  const allowedOriginSet = new Set(allowedOrigins);
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please wait a little before trying again.' },
  });
  const findUserByEmail = database.prepare('SELECT * FROM users WHERE email = ?');
  const findPublicUser = database.prepare('SELECT id, name, email, phone, address, created_at FROM users WHERE id = ?');
  const findSessionUser = database.prepare(`
    SELECT users.id, users.name, users.email, users.phone, users.address, users.created_at
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `);
  const deleteSession = database.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const insertSession = database.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)');

  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use('/api/auth', (request, response, next) => {
    response.set('Cache-Control', 'no-store');
    const origin = request.get('origin');
    const requestOrigin = `${request.protocol}://${request.get('host')}`;
    if (origin && origin !== requestOrigin && !allowedOriginSet.has(origin)) {
      return response.status(403).json({ error: 'This request origin is not allowed.' });
    }
    return next();
  });

  function revokeCurrentSession(request) {
    const token = getSessionToken(request);
    if (token) deleteSession.run(hashToken(token));
  }

  function createSession(userId, response) {
    const token = randomBytes(32).toString('base64url');
    insertSession.run(hashToken(token), userId, Date.now() + SESSION_TTL_MS);
    setSessionCookie(response, token, secureCookies);
  }

  function requireUser(request, response, next) {
    const token = getSessionToken(request);
    if (!token) return response.status(401).json({ error: 'Please sign in to continue.' });
    const row = findSessionUser.get(hashToken(token), Date.now());
    if (!row) {
      deleteSession.run(hashToken(token));
      clearSessionCookie(response, secureCookies);
      return response.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    }
    request.authUser = publicUser(row);
    return next();
  }

  app.get('/api/auth/me', (request, response) => {
    const token = getSessionToken(request);
    if (!token) return response.json({ user: null });
    const row = findSessionUser.get(hashToken(token), Date.now());
    if (!row) {
      deleteSession.run(hashToken(token));
      clearSessionCookie(response, secureCookies);
      return response.json({ user: null });
    }
    return response.json({ user: publicUser(row) });
  });

  app.post('/api/auth/register', authLimiter, async (request, response) => {
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : '';
    const email = normalizeEmail(request.body?.email);
    const password = request.body?.password;
    if (!isValidName(name)) return response.status(400).json({ error: 'Enter a name between 2 and 80 characters.' });
    if (!isValidEmail(email)) return response.status(400).json({ error: 'Enter a valid email address.' });
    if (!isValidPassword(password)) return response.status(400).json({ error: 'Use a password between 8 and 128 characters.' });
    if (findUserByEmail.get(email)) return response.status(409).json({ error: 'An account with this email already exists.' });

    const salt = randomBytes(PASSWORD_SALT_BYTES);
    const passwordHash = await derivePassword(password, salt);
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const inserted = database.prepare(`
      INSERT INTO users (id, name, email, password_hash, password_salt, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(email) DO NOTHING
    `).run(id, name, email, passwordHash, salt, createdAt);
    if (!inserted.changes) return response.status(409).json({ error: 'An account with this email already exists.' });

    revokeCurrentSession(request);
    createSession(id, response);
    return response.status(201).json({ user: publicUser(findPublicUser.get(id)) });
  });

  app.post('/api/auth/login', authLimiter, async (request, response) => {
    const email = normalizeEmail(request.body?.email);
    const password = request.body?.password;
    if (!isValidEmail(email) || typeof password !== 'string' || password.length > 128) {
      return response.status(400).json({ error: 'Enter a valid email and password.' });
    }
    const account = findUserByEmail.get(email);
    const salt = account ? account.password_salt : DUMMY_SALT;
    const submittedHash = await derivePassword(password, salt);
    const correctPassword = account
      && timingSafeEqual(submittedHash, account.password_hash);
    if (!correctPassword) return response.status(401).json({ error: 'Email or password is incorrect.' });

    revokeCurrentSession(request);
    createSession(account.id, response);
    return response.json({ user: publicUser(findPublicUser.get(account.id)) });
  });

  app.post('/api/auth/logout', (request, response) => {
    revokeCurrentSession(request);
    clearSessionCookie(response, secureCookies);
    return response.json({ success: true });
  });

  app.patch('/api/auth/profile', requireUser, (request, response) => {
    const input = request.body;
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return response.status(400).json({ error: 'Enter valid profile details.' });
    }
    const allowedFields = new Set(['name', 'phone', 'address']);
    if (Object.keys(input).some((key) => !allowedFields.has(key))) {
      return response.status(400).json({ error: 'Only name, mobile number, and delivery address can be updated.' });
    }

    const name = input.name === undefined
      ? request.authUser.name
      : typeof input.name === 'string' ? input.name.trim() : input.name;
    const phone = input.phone === undefined ? request.authUser.phone : normalizePhone(input.phone);
    const address = input.address === undefined
      ? request.authUser.address
      : typeof input.address === 'string' ? input.address.trim() : input.address;
    if (!isValidName(name)) return response.status(400).json({ error: 'Enter a name between 2 and 80 characters.' });
    if (phone === null) return response.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number or leave it blank.' });
    if (typeof address !== 'string' || address.length > 300) {
      return response.status(400).json({ error: 'Keep your delivery address under 300 characters.' });
    }

    database.prepare('UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?')
      .run(name, phone, address, request.authUser.id);
    return response.json({ user: publicUser(findPublicUser.get(request.authUser.id)) });
  });

  for (const registerRoutes of routeExtensions) registerRoutes(app, database);

  app.use('/api', (request, response) => response.status(404).json({ error: 'API route not found.' }));
  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'Request body must be valid JSON.' });
    if (error.type === 'entity.too.large') return response.status(413).json({ error: 'Request body is too large.' });
    console.error('Dashora API request failed:', error);
    return response.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  app.locals.database = database;
  return app;
}
