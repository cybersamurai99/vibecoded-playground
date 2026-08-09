const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const authMiddleware = require('./middleware/auth');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/login', (req, res) => {
  if (req.cookies.authenticated === 'true') {
    return res.redirect('/');
  }
  res.render('login', { error: null });
});

app.post('/login', (req, res) => {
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
    return res.redirect('/');
  }

  res.render('login', { error: 'Incorrect password.' });
});

app.get('/', authMiddleware, (req, res) => {
  res.render('index');
});

app.use('/api', authMiddleware, apiRoutes);

app.listen(PORT, () => {
  console.log(`Journal app running on port ${PORT}`);
});
