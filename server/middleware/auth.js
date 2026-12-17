const jwt = require('jsonwebtoken');
const { ApiError } = require('../lib/respond');

// Menentukan siapa pemanggil: pemanggilan antar-service (x-internal-key)
// atau pengguna yang login (JWT Bearer token).
function authenticate(req, res, next) {
  const key = req.headers['x-internal-key'];
  if (key && key === process.env.INTERNAL_KEY) {
    req.auth = { internal: true };
    return next();
  }
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new ApiError(401, 'UNAUTHORIZED', 'Silakan login terlebih dahulu');
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET);
    req.auth = { userId: String(p.sub), role: p.role, name: p.name };
    next();
  } catch {
    throw new ApiError(401, 'TOKEN_INVALID', 'Sesi tidak valid atau telah berakhir, silakan login kembali');
  }
}

// Hanya role tertentu (pemanggilan internal selalu lolos).
const allow = (...roles) => (req, res, next) => {
  if (req.auth.internal || roles.includes(req.auth.role)) return next();
  throw new ApiError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke fitur ini');
};

// Endpoint khusus komunikasi antar-service (tidak boleh dipanggil browser).
const internalOnly = (req, res, next) => {
  if (req.auth.internal) return next();
  throw new ApiError(403, 'FORBIDDEN', 'Endpoint ini hanya untuk pemanggilan antar-service');
};

// Admin / internal, atau pemilik data itu sendiri.
const selfOrAdmin = (getUserId) => (req, res, next) => {
  if (req.auth.internal || req.auth.role === 'admin') return next();
  if (String(getUserId(req)) === String(req.auth.userId)) return next();
  throw new ApiError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke data pengguna lain');
};

module.exports = { authenticate, allow, internalOnly, selfOrAdmin };
