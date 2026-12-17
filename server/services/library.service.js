// LibraryService (entity service): catatan peminjaman aktif milik tiap peminjam.
// Ditulis saat ajuan disetujui (Record Active Loan), ditandai returned saat buku kembali.
const express = require('express');
const db = require('../lib/db');
const { ok, ApiError } = require('../lib/respond');
const { internalOnly, selfOrAdmin } = require('../middleware/auth');

const router = express.Router();

// POST /borrower-libraries/:userId/loans  { bookId, loanId, status }
router.post('/:userId/loans', internalOnly, async (req, res) => {
  const { bookId, loanId, status = 'active' } = req.body || {};
  if (!bookId || !loanId || !['active', 'returned'].includes(status)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'bookId, loanId, dan status (active/returned) wajib valid');
  }
  try {
    await db.query('INSERT INTO library_loans (user_id, book_id, loan_id, status) VALUES (?, ?, ?, ?)', [
      req.params.userId, bookId, loanId, status,
    ]);
  } catch (e) {
    if (e.code === 'ER_NO_REFERENCED_ROW_2') throw new ApiError(404, 'NOT_FOUND', 'Peminjam, buku, atau peminjaman tidak ditemukan');
    if (e.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'ALREADY_RECORDED', 'Peminjaman ini sudah tercatat di library');
    throw e;
  }
  ok(res, 201, 'Peminjaman aktif tercatat di library', { loanId: Number(loanId), status });
});

// PUT /borrower-libraries/:userId/loans/:loanId  { status: 'returned' }
router.put('/:userId/loans/:loanId', internalOnly, async (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'returned'].includes(status)) throw new ApiError(400, 'VALIDATION_ERROR', 'status tidak valid');
  const [r] = await db.query('UPDATE library_loans SET status = ? WHERE loan_id = ? AND user_id = ?', [
    status, req.params.loanId, req.params.userId,
  ]);
  if (r.affectedRows === 0) throw new ApiError(404, 'NOT_FOUND', 'Catatan library tidak ditemukan');
  ok(res, 200, 'Catatan library diperbarui', { loanId: Number(req.params.loanId), status });
});

// GET /borrower-libraries/:userId/loans
router.get('/:userId/loans', selfOrAdmin((r) => r.params.userId), async (req, res) => {
  const [rows] = await db.query(
    `SELECT ll.loan_id AS loanId, ll.book_id AS bookId, b.title AS bookTitle, ll.status, ll.recorded_at AS recordedAt
     FROM library_loans ll JOIN books b ON b.id = ll.book_id WHERE ll.user_id = ? ORDER BY ll.id DESC`,
    [req.params.userId]
  );
  ok(res, 200, 'Library peminjam', { items: rows, total: rows.length });
});

module.exports = router;
