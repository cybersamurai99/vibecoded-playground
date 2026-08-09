module.exports = function createAuthMiddleware(subpath) {
  return function authMiddleware(req, res, next) {
    if (req.cookies.authenticated === 'true') {
      return next();
    }
    if (req.originalUrl.startsWith(subpath + '/api')) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    res.redirect(subpath + '/login');
  };
};
