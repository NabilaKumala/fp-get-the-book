// ReactivateAccountTaskService (task service): admin membuka kembali akun yang di-suspend
// karena terlambat, HANYA setelah semua buku terlambat dikembalikan.
//   Loan.list(Terlambat) -> User.updateAccountStatus(active)
const express = require('express');
const svc = require('../lib/serviceClient');
const { ok, ApiError } = require('../lib/respond');
const { allow } = require('../middleware/auth');

const router = express.Router();

// POST /account-reactivations  { userId }
router.post('/', allow('admin'), async (req, res) => {
  const userId = Number(req.body?.userId);
  if (!Number.isInteger(userId) || userId <= 0) throw new ApiError(400, 'VALIDATION_ERROR', 'userId wajib diisi');
  const m = await svc.get(`/users/${userId}/membership`); // 404 bila tidak ada
  if (m.accountStatus !== 'suspended') throw new ApiError(409, 'NOT_SUSPENDED', 'Akun ini tidak sedang di-suspend');
  const late = await svc.get(`/loans?userId=${userId}&status=Terlambat`);
  if (late.total > 0) {
    throw new ApiError(409, 'HAS_OVERDUE_LOAN',
      `Akun belum dapat dibuka: masih ada ${late.total} buku terlambat yang belum dikembalikan`);
  }
  await svc.put(`/users/${userId}/account-status`, { accountStatus: 'active' });
  ok(res, 200, 'Akun peminjam berhasil dibuka kembali', { userId, accountStatus: 'active' });
});

module.exports = router;
