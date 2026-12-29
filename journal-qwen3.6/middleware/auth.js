const crypto = require('crypto');

const COOKIE_NAME = 'authenticated';

// Derive a signing key from the app password so sessions survive restarts
// without extra storage. The key never leaves the server.
function getSigningKey() {
  return crypto
    .createHash('sha256')
    .update(`journal-session:${process.env.APP_PASSWORD || ''}`)
    .digest();
}

// Stateless signed token: issued-at timestamp + HMAC signature.
// The old plain "authenticated=true" cookie was trivially forgeable.
function createSessionToken() {
  const issuedAt = Date.now().toString(36);
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(issuedAt)
    .digest('base64url');
  return `${issuedAt}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string') return false;
  const [issuedAt, sig] = token.split('.');
  if (!issuedAt || !sig) return false;
  const expected = crypto
    .createHmac('sha256', getSigningKey())
    .update(issuedAt)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createAuthMiddleware(subpath) {
  return function authMiddleware(req, res, next) {
    if (verifySessionToken(req.cookies[COOKIE_NAME])) {
      return next();
    }
    if (req.originalUrl.startsWith(subpath + '/api')) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    res.redirect(subpath + '/login');
  };
}

module.exports = createAuthMiddleware;
module.exports.COOKIE_NAME = COOKIE_NAME;
module.exports.createSessionToken = createSessionToken;
module.exports.verifySessionToken = verifySessionToken;