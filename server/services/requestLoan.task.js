// RequestLoanTaskService (task service): orkestrasi use case "Melakukan Peminjaman Buku".
// Memanggil service di bawahnya lewat REST:
//   BookCatalog.availability -> User.membership -> Loan.list(duplikat) -> LoanEligibility
//   -> Loan.create -> Notification.send
const express = require('express');
const svc = require('../lib/serviceClient');
const { ok, ApiError } = require('../lib/respond');
const { allow } = require('../middleware/auth');

const router = express.Router();

const STATUS_BY_CODE = {
  BOOK_UNAVAILABLE: 409,
  DUPLICATE_ACTIVE_LOAN: 409,
  NOT_VERIFIED: 403,
  ACCOUNT_SUSPENDED: 403,
};

// Menentukan userId: peminjam hanya boleh bertindak atas nama dirinya sendiri.
function resolveUser(req) {
  const bookId = Number(req.body?.bookId);
  let userId = req.body?.userId;
  if (!Number.isInteger(bookId) || bookId <= 0) throw new ApiError(400, 'VALIDATION_ERROR', 'bookId wajib diisi (angka)');
  if (!req.auth.internal) {
    if (userId === undefined || userId === null) userId = req.auth.userId;
    if (String(userId) !== String(req.auth.userId)) {
      throw new ApiError(403, 'FORBIDDEN', 'Anda hanya dapat mengajukan peminjaman atas nama sendiri');
    }
  }
  if (!userId) throw new ApiError(400, 'VALIDATION_ERROR', 'userId wajib diisi');
  return { bookId, userId };
}

async function evaluate(bookId, userId) {
  const book = await svc.get(`/books/${encodeURIComponent(bookId)}/availability`); // 404 bila tidak ada
  const user = await svc.get(`/users/${userId}/membership`); // 404 bila tidak ada
  const dup = await svc.get(`/loans?userId=${userId}&bookId=${encodeURIComponent(bookId)}&activeOnly=true`);
  const eligibility = await svc.post('/eligibility-checks', {
    availableQty: book.availableQty,
    verificationStatus: user.verificationStatus,
    accountStatus: user.accountStatus,
    hasActiveLoan: dup.total > 0,
  });
  return { book, user, eligibility };
}

// POST /loan-requests/eligibility  -> dipakai UI sebelum menampilkan popup konfirmasi (step 2-3 use case)
router.post('/eligibility', allow('peminjam'), async (req, res) => {
  const { bookId, userId } = resolveUser(req);
  const { book, eligibility } = await evaluate(bookId, userId);
  ok(res, 200, eligibility.reason, { ...eligibility, bookId, title: book.title });
});

// POST /loan-requests  { bookId, userId }
router.post('/', allow('peminjam'), async (req, res) => {
  const { bookId, userId } = resolveUser(req);
  const { book, user, eligibility } = await evaluate(bookId, userId); // validasi ulang di server

  if (!eligibility.eligible) {
    throw new ApiError(STATUS_BY_CODE[eligibility.code] || 409, eligibility.code, eligibility.reason);
  }

  let loan;
  try {
    loan = await svc.post('/loans', { bookId, userId });
  } catch (e) {
    console.error('Create loan gagal:', e.message);
    throw new ApiError(500, 'LOAN_SAVE_FAILED', 'Gagal mencatat transaksi peminjaman. Silakan coba lagi');
  }

  // Notifikasi bersifat best-effort: kegagalan notifikasi tidak membatalkan ajuan yang sudah tersimpan.
  try {
    await svc.post('/notifications', {
      loanId: loan.loanId,
      userName: user.userName,
      bookTitle: book.title,
      status: loan.status,
      submissionDate: loan.submissionDate,
    });
  } catch (e) {
    console.error('Kirim notifikasi gagal:', e.message);
  }

  ok(res, 201, 'Ajuan peminjaman berhasil dicatat. Silakan tunggu verifikasi admin', loan);
});

module.exports = router;
