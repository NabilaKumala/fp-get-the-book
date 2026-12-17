// LoanEligibilityService (microservice): aturan kelayakan pinjam.
// Stateless & tanpa akses database: semua data dikirim oleh pemanggil.
// Aturan baru (mis. batas jumlah pinjam) cukup ditambahkan di sini.
const express = require('express');
const { ok, ApiError } = require('../lib/respond');

const router = express.Router();

// POST /eligibility-checks
// { availableQty, verificationStatus, accountStatus?, hasActiveLoan? }
router.post('/', (req, res) => {
  const { availableQty, verificationStatus, accountStatus = 'active', hasActiveLoan = false } = req.body || {};
  if (typeof availableQty !== 'number' || typeof verificationStatus !== 'string') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'availableQty (angka) dan verificationStatus (teks) wajib diisi');
  }

  // Urutan sesuai use case: ketersediaan -> membership -> status akun -> duplikat
  let code = null;
  let reason = 'Memenuhi syarat untuk meminjam buku';
  if (availableQty <= 0) {
    code = 'BOOK_UNAVAILABLE';
    reason = 'Buku tidak tersedia untuk dipinjam';
  } else if (verificationStatus !== 'verified') {
    code = 'NOT_VERIFIED';
    reason = 'Akun belum terverifikasi sebagai member. Silakan mendaftar membership terlebih dahulu';
  } else if (accountStatus === 'suspended') {
    code = 'ACCOUNT_SUSPENDED';
    reason = 'Akun sedang disuspend karena keterlambatan. Silakan hubungi admin';
  } else if (hasActiveLoan) {
    code = 'DUPLICATE_ACTIVE_LOAN';
    reason = 'Kamu masih memiliki ajuan atau peminjaman aktif untuk buku ini';
  }
  ok(res, 200, 'Hasil pengecekan kelayakan', { eligible: code === null, code, reason });
});

module.exports = router;
