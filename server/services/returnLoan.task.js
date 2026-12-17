// ReturnLoanTaskService (tambahan minimal): admin menandai buku sudah dikembalikan.
//   Loan.updateStatus(Dikembalikan) -> Book.updateStock(+1) -> Library.update(returned)
// Hanya dibuat sederhana karena bukan inti modul ini (tombol aksi kedua di tabel monitoring).
const express = require('express');
const svc = require('../lib/serviceClient');
const { ok, ApiError } = require('../lib/respond');
const { allow } = require('../middleware/auth');

const router = express.Router();

// POST /loan-returns  { loanId }
router.post('/', allow('admin'), async (req, res) => {
  const { loanId } = req.body || {};
  if (!loanId) throw new ApiError(400, 'VALIDATION_ERROR', 'loanId wajib diisi');
  const loan = await svc.get(`/loans/${loanId}`);
  if (!['Dipinjam', 'Diperpanjang', 'Terlambat'].includes(loan.status)) {
    throw new ApiError(409, 'RETURN_NOT_ALLOWED', `Peminjaman berstatus ${loan.status} tidak dapat ditandai dikembalikan`);
  }
  const r = await svc.put(`/loans/${loan.loanId}/status`, { status: 'Dikembalikan' });
  await svc.post(`/books/${encodeURIComponent(loan.bookId)}/stock-adjustments`, { quantityChange: 1 });
  await svc.put(`/borrower-libraries/${loan.userId}/loans/${loan.loanId}`, { status: 'returned' }).catch((e) =>
    console.error('Update library gagal:', e.message)
  );
  // Info untuk admin: apakah akun peminjam sekarang boleh dibuka kembali?
  const m = await svc.get(`/users/${loan.userId}/membership`);
  const late = await svc.get(`/loans?userId=${loan.userId}&status=Terlambat`);
  ok(res, 200, 'Buku ditandai sudah dikembalikan', {
    loanId: r.loanId, status: r.status,
    borrower: { userId: loan.userId, name: m.userName, accountStatus: m.accountStatus, remainingOverdue: late.total },
  });
});

module.exports = router;
