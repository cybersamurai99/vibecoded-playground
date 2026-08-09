module.exports = function authMiddleware(req, res, next) {
  if (req.cookies.authenticated === 'true') {
    return next();
  }
  if (req.originalUrl.startsWith('/api')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.redirect('/login');
};
