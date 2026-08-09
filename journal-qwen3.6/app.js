const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const createAuthMiddleware = require('./middleware/auth');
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

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(subpath || '/', express.static(path.join(__dirname, 'public')));

app.get((subpath || '/') + '/login', (req, res) => {
  if (req.cookies.authenticated === 'true') {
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

  if (password === appPassword) {
    res.cookie('authenticated', 'true', {
      httpOnly: true,
      maxAge: 365 * 24 * 60 * 60 * 1000,
      sameSite: 'lax',
    });
    return res.redirect(subpath || '/');
  }

  res.render('login', { error: 'Incorrect password.' });
});

app.get(subpath || '/', authMiddleware, (req, res) => {
  res.render('index');
});

app.use((subpath || '/') + '/api', authMiddleware, apiRoutes);

app.listen(PORT, () => {
  console.log(`Journal app running on port ${PORT}${subpath ? ` at ${subpath}` : ''}`);
});
