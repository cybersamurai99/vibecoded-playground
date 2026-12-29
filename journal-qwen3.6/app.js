const express = require('express');
const path = require('path');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const createAuthMiddleware = require('./middleware/auth');
const { COOKIE_NAME, createSessionToken, verifySessionToken } = require('./middleware/auth');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

// Normalize SUBPATH: ensure leading slash, no trailing slash, or empty string
const rawSubpath = (process.env.SUBPATH || '').trim();
const subpath = rawSubpath
  ? (rawSubpath.startsWith('/') ? rawSubpath : '/' + rawSubpath).replace(/\/+$/, '')
  : '';

const authMiddleware = createAuthMiddleware(subpath);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.locals.subpath = subpath;

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(subpath || '/', express.static(path.join(__dirname, 'public')));

// Lightweight health endpoint for container healthchecks (outside SUBPATH)
app.get('/healthz', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Simple in-memory rate limiter for login attempts (no extra dependencies).
// Single-user app on a LAN, so a small sliding window is enough.
const loginAttempts = new Map(); // ip -> { count, resetAt }
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

function loginRateLimited(req) {
  const now = Date.now();
  const entry = loginAttempts.get(req.ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(req.ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > LOGIN_MAX_ATTEMPTS;
}

function clearLoginAttempts(req) {
  loginAttempts.delete(req.ip);
}

// Constant-time string comparison for the password check.
function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    // Compare against itself to keep timing roughly constant, then fail.
    crypto.timingSafeEqual(bufB, bufB);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

app.get((subpath || '/') + '/login', (req, res) => {
  if (verifySessionToken(req.cookies[COOKIE_NAME])) {
    return res.redirect(subpath || '/');
  }
  res.render('login', { error: null });
});

app.post((subpath || '/') + '/login', (req, res) => {
  const { password } = req.body;
  const appPassword = process.env.APP_PASSWORD;

  if (!appPassword) {
    return res.status(500).render('login', { error: 'Server configuration error. APP_PASSWORD not set.' });
  }

  if (loginRateLimited(req)) {
    return res.status(429).render('login', { error: 'Too many attempts. Please wait a few minutes and try again.' });
  }

  if (safeEqual(password || '', appPassword)) {
    clearLoginAttempts(req);
    res.cookie(COOKIE_NAME, createSessionToken(), {
      httpOnly: true,
      maxAge: 365 * 24 * 60 * 60 * 1000,
      sameSite: 'lax',
    });
    return res.redirect(subpath || '/');
  }

  res.status(401).render('login', { error: 'Incorrect password.' });
});

app.get(subpath || '/', authMiddleware, (req, res) => {
  res.render('index');
});

app.use((subpath || '/') + '/api', authMiddleware, apiRoutes);

// 404 for anything unmatched (JSON for API paths, plain text otherwise)
app.use((req, res) => {
  if (req.originalUrl.startsWith((subpath || '') + '/api')) {
    return res.status(404).json({ error: 'Not found' });
  }
  res.status(404).send('Not found');
});

// Central error handler: never leak stack traces to clients
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status === 400 ? 400 : 500;
  if (status === 500) {
    console.error(`[journal] Unhandled error on ${req.method} ${req.originalUrl}:`, err.message);
  }
  if (res.headersSent) return next(err);
  if (req.originalUrl.startsWith((subpath || '') + '/api')) {
    return res.status(status).json({ error: status === 400 ? err.message : 'Internal server error' });
  }
  res.status(status).send(status === 400 ? err.message : 'Internal server error');
});

app.listen(PORT, () => {
  console.log(`Journal app running on port ${PORT}${subpath ? ` at ${subpath}` : ''}`);
});