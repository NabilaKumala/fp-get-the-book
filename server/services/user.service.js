// UserService (entity service): data akun dan status membership peminjam.
const express = require('express');
const db = require('../lib/db');
const { ok, ApiError } = require('../lib/respond');
const svc = require('../lib/serviceClient');
const { allow, internalOnly, selfOrAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /users/stats  (untuk dashboard)
router.get('/stats', allow('admin'), async (req, res) => {
  const [[row]] = await db.query(
    `SELECT COUNT(*) AS totalBorrowers, COALESCE(SUM(account_status='suspended'),0) AS suspended
     FROM users WHERE role = 'peminjam'`
  );
  ok(res, 200, 'Statistik pengguna', { totalBorrowers: Number(row.totalBorrowers), suspended: Number(row.suspended) });
});

// GET /users  (admin: daftar peminjam + jumlah buku terlambat)
router.get('/', allow('admin'), async (req, res) => {
  const q = String(req.query.q || '').trim();
  const [rows] = await db.query(
    `SELECT id, name, email, username, membership_status, account_status FROM users
     WHERE role = 'peminjam' AND (? = '' OR name LIKE ? OR email LIKE ? OR username LIKE ?)
     ORDER BY name ASC`,
    [q, `%${q}%`, `%${q}%`, `%${q}%`]
  );
  const late = await svc.get('/loans?status=Terlambat&limit=1000');
  const lateBy = {};
  late.items.forEach((l) => { lateBy[l.userId] = (lateBy[l.userId] || 0) + 1; });
  ok(res, 200, 'Daftar peminjam', {
    items: rows.map((u) => ({
      userId: u.id, name: u.name, email: u.email, username: u.username,
      verificationStatus: u.membership_status, accountStatus: u.account_status,
      overdueCount: lateBy[u.id] || 0,
    })),
  });
});

// GET /users/:userId/membership
router.get('/:userId/membership', selfOrAdmin((r) => r.params.userId), async (req, res) => {
  const [rows] = await db.query(
    'SELECT id, name, membership_status, account_status FROM users WHERE id = ?',
    [req.params.userId]
  );
  const u = rows[0];
  if (!u) throw new ApiError(404, 'USER_NOT_FOUND', 'Peminjam tidak ditemukan');
  ok(res, 200, 'Status membership', {
    userId: u.id,
    userName: u.name,
    verificationStatus: u.membership_status,
    accountStatus: u.account_status,
  });
});

// PUT /users/:userId/account-status  { accountStatus: 'active' | 'suspended' }  (antar-service)
router.put('/:userId/account-status', internalOnly, async (req, res) => {
  const { accountStatus } = req.body || {};
  if (!['active', 'suspended'].includes(accountStatus)) {
    throw new ApiError(400, 'VALIDATION_ERROR', "accountStatus harus 'active' atau 'suspended'");
  }
  const [r] = await db.query('UPDATE users SET account_status = ? WHERE id = ?', [accountStatus, req.params.userId]);
  if (r.affectedRows === 0) throw new ApiError(404, 'USER_NOT_FOUND', 'Peminjam tidak ditemukan');
  ok(res, 200, 'Status akun diperbarui', { userId: Number(req.params.userId), accountStatus });
});

module.exports = router;
