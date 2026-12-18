// VerifyLoanTaskService (task service): orkestrasi use case "Memverifikasi Ajuan Peminjaman Buku".
//   Loan.updateStatus -> Book.updateStock(-1) -> Library.recordActiveLoan
// Karena tiap service punya datanya sendiri (tidak ada satu transaksi DB lintas service),
// kegagalan di langkah berikutnya dibatalkan dengan LANGKAH KOMPENSASI (saga sederhana).
const express = require('express');
const svc = require('../lib/serviceClient');
const { ok, ApiError } = require('../lib/respond');
const { allow } = require('../middleware/auth');
const logger = require('../lib/logger');

const router = express.Router();

const SAVE_FAILED = () => { logger.error('loan.verify', 'Gagal menyimpan perubahan data'); return new ApiError(500, 'SAVE_FAILED', 'Gagal menyimpan perubahan data'); };
const quiet = (label) => (e) => console.error(`Kompensasi gagal (${label}):`, e.message);

const resolveNotification = (loanId) =>
  svc.put('/notifications/resolve', { loanId }).catch((e) => console.error('Resolve notifikasi gagal:', e.message));

// POST /loan-verifications  { loanId, decision?: 'approve' | 'reject' }
router.post('/', allow('admin'), async (req, res) => {
  const { loanId, decision = 'approve' } = req.body || {};
  if (!loanId) throw new ApiError(400, 'VALIDATION_ERROR', 'loanId wajib diisi');
  if (!['approve', 'reject'].includes(decision)) {
    throw new ApiError(400, 'VALIDATION_ERROR', "decision harus 'approve' atau 'reject'");
  }

  const loan = await svc.get(`/loans/${loanId}`); // 404 bila tidak ada
  if (loan.status !== 'Pending') {
    throw new ApiError(409, 'ALREADY_PROCESSED', `Ajuan sudah diproses (status: ${loan.status})`);
  }

  // ---- tolak: hanya ubah status, stok tidak berubah
  if (decision === 'reject') {
    let r;
    try { r = await svc.put(`/loans/${loan.loanId}/status`, { status: 'Ditolak' }); }
    catch (e) { if (e.status === 409) throw e; throw SAVE_FAILED(); }
    await resolveNotification(loan.loanId);
    return ok(res, 200, 'Ajuan peminjaman ditolak', {
      loanId: r.loanId, status: r.status, verificationDate: r.verificationDate,
    });
  }

  // ---- setujui
  // Akun suspended (terlambat) tidak boleh mendapat pinjaman baru sampai dibuka admin.
  const member = await svc.get(`/users/${loan.userId}/membership`);
  if (member.accountStatus === 'suspended') {
    throw new ApiError(409, 'ACCOUNT_SUSPENDED', 'Peminjam sedang di-suspend karena terlambat, ajuan tidak dapat disetujui');
  }
  // 1) ubah status menjadi Dipinjam (set tanggal pinjam & jatuh tempo)
  let updated;
  try {
    updated = await svc.put(`/loans/${loan.loanId}/status`, { status: 'Dipinjam' });
  } catch (e) {
    if (e.status === 409) throw e; // sudah diproses admin lain
    throw SAVE_FAILED();
  }

  const rollbackStatus = () => svc.put(`/loans/${loan.loanId}/status`, { status: 'Pending', force: true }).catch(quiet('status'));

  // 2) kurangi stok (atomik di BookCatalogService; 409 bila stok habis)
  try {
    await svc.post(`/books/${encodeURIComponent(loan.bookId)}/stock-adjustments`, { quantityChange: -1 });
  } catch (e) {
    await rollbackStatus();
    if (e.status === 409) throw new ApiError(409, 'OUT_OF_STOCK', 'Stok buku habis, ajuan belum dapat disetujui');
    throw SAVE_FAILED();
  }

  // 3) catat peminjaman aktif ke library peminjam
  try {
    await svc.post(`/borrower-libraries/${loan.userId}/loans`, {
      bookId: loan.bookId, loanId: loan.loanId, status: 'active',
    });
  } catch (e) {
    await svc.post(`/books/${encodeURIComponent(loan.bookId)}/stock-adjustments`, { quantityChange: 1 }).catch(quiet('stok'));
    await rollbackStatus();
    throw SAVE_FAILED();
  }

  await resolveNotification(loan.loanId);
  ok(res, 200, 'Peminjaman buku berhasil diverifikasi', {
    loanId: updated.loanId,
    status: updated.status,
    borrowDate: updated.borrowDate,
    dueDate: updated.dueDate,
    verificationDate: updated.verificationDate,
  });
});

module.exports = router;
