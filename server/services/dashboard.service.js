// DashboardService (reporting): menggabungkan statistik dari entity service.
const express = require('express');
const svc = require('../lib/serviceClient');
const { ok, ApiError } = require('../lib/respond');
const { allow } = require('../middleware/auth');

const router = express.Router();

// GET /dashboard
router.get('/', allow('admin'), async (req, res) => {
  let loans, books, users, recent;
  try {
    [loans, books, users, recent] = await Promise.all([
      svc.get('/loans/stats'),
      svc.get('/books/stats'),
      svc.get('/users/stats'),
      svc.get('/loans?tab=all&sort=submissionDate&order=desc&limit=5'),
    ]);
  } catch (e) {
    console.error('Dashboard gagal:', e.message);
    throw new ApiError(500, 'DASHBOARD_FAILED', 'Gagal menarik data');
  }
  const s = loans.byStatus;
  ok(res, 200, 'Data dashboard', {
    summary: {
      totalBooks: books.totalBooks,
      registeredUsers: users.totalBorrowers,
      activeLoans: s.Dipinjam + s.Diperpanjang,
      overdueLoans: s.Terlambat,
      newRequests: s.Pending,
    },
    statusBreakdown: {
      Pending: s.Pending,
      Dipinjam: s.Dipinjam + s.Diperpanjang,
      AkanJatuhTempo: loans.dueSoon,
      Dikembalikan: s.Dikembalikan,
      Terlambat: s.Terlambat,
    },
    topBooks: loans.topBooks.map((b, i) => ({ rank: i + 1, ...b })),
    recentLoans: recent.items,
  });
});

module.exports = router;
