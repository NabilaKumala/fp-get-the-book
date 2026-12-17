// Login minimal (bukan tanggung jawab modul ini): email/username + password -> JWT.
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../lib/db');
const { ok, ApiError } = require('../lib/respond');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const publicUser = (u) => ({
  userId: u.id,
  name: u.name,
  email: u.email,
  username: u.username,
  role: u.role,
  verificationStatus: u.membership_status,
  accountStatus: u.account_status,
});

// Akun yang disuspend (terlambat) tidak boleh login sampai dibuka kembali oleh admin.
const ensureNotSuspended = (u) => {
  if (u.role === 'peminjam' && u.account_status === 'suspended') {
    throw new ApiError(403, 'ACCOUNT_SUSPENDED',
      'Akunmu disuspend karena ada buku yang terlambat dikembalikan. Kembalikan bukunya, lalu minta admin perpustakaan membuka akunmu.');
  }
};

// POST /api/v1/auth/login  { identifier, password, role? }
// role (opsional) = halaman login yang dipakai (Login Admin / Login Peminjam).
router.post('/login', async (req, res) => {
  const { identifier, password, role } = req.body || {};
  if (!identifier || !password) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Email/username dan password wajib diisi');
  }
  const [rows] = await db.query('SELECT * FROM users WHERE email = ? OR username = ? LIMIT 1', [identifier, identifier]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email/username atau password salah');
  }
  if (role && role !== user.role) {
    throw new ApiError(403, 'ROLE_MISMATCH', role === 'admin'
      ? 'Akun ini bukan akun admin. Gunakan halaman login peminjam.'
      : 'Akun ini adalah akun admin. Gunakan halaman login admin.');
  }
  ensureNotSuspended(user);
  const token = jwt.sign({ sub: String(user.id), role: user.role, name: user.name }, process.env.JWT_SECRET, {
    expiresIn: '8h',
  });
  ok(res, 200, 'Login berhasil', { token, user: publicUser(user) });
});

// GET /api/v1/auth/me  (membaca ulang profil, mis. setelah refresh halaman)
router.get('/me', authenticate, async (req, res) => {
  if (req.auth.internal) throw new ApiError(400, 'VALIDATION_ERROR', 'Hanya untuk pengguna yang login');
  const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.auth.userId]);
  if (!rows[0]) throw new ApiError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
  ensureNotSuspended(rows[0]);
  ok(res, 200, 'Profil pengguna', publicUser(rows[0]));
});

module.exports = router;
