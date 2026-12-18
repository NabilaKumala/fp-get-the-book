// CancelLoanTaskService (task service): use case "Membatalkan Peminjaman Buku (Ajuan)".
// DELETE bersifat "soft": baris dipertahankan dengan status "Dibatalkan" agar muncul di Riwayat.
const express = require('express');
const svc = require('../lib/serviceClient');
const { ok, ApiError } = require('../lib/respond');
const { allow } = require('../middleware/auth');
const logger = require('../lib/logger');

const router = express.Router();

// DELETE /loan-requests/:loanId
router.delete('/:loanId', allow('peminjam'), async (req, res) => {
  const loan = await svc.get(`/loans/${req.params.loanId}`); // 404 bila tidak ada
  if (!req.auth.internal && String(loan.userId) !== req.auth.userId) {
    throw new ApiError(403, 'FORBIDDEN', 'Anda hanya dapat membatalkan ajuan milik sendiri');
  }
  if (loan.status !== 'Pending') {
    throw new ApiError(409, 'CANCEL_NOT_ALLOWED', 'Ajuan tidak dapat dibatalkan karena sudah diproses admin');
  }
  let r;
  try {
    r = await svc.put(`/loans/${loan.loanId}/status`, { status: 'Dibatalkan' });
  } catch (e) {
    if (e.status === 409) throw new ApiError(409, 'CANCEL_NOT_ALLOWED', 'Ajuan tidak dapat dibatalkan karena sudah diproses admin');
    await logger.error('loan.cancel', e, loan.loanId);
    throw new ApiError(500, 'CANCEL_FAILED', 'Gagal melakukan pembatalan. Silakan coba lagi');
  }
  await svc.put('/notifications/resolve', { loanId: loan.loanId }).catch((e) => console.error('Resolve notifikasi gagal:', e.message));
  ok(res, 200, 'Ajuan peminjaman dibatalkan', { loanId: r.loanId, status: r.status });
});

module.exports = router;
