// NotificationService (utility service): dipakai lintas use case, bukan milik satu entitas bisnis.
const express = require('express');
const db = require('../lib/db');
const { ok, ApiError } = require('../lib/respond');
const { allow, internalOnly } = require('../middleware/auth');

const router = express.Router();

// POST /notifications  { loanId, userName, bookTitle, status, submissionDate }
router.post('/', internalOnly, async (req, res) => {
  const { loanId, userName, bookTitle, status, submissionDate } = req.body || {};
  if (!loanId || !userName || !bookTitle || !status || !submissionDate) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'loanId, userName, bookTitle, status, submissionDate wajib diisi');
  }
  const [r] = await db.query(
    'INSERT INTO notifications (loan_id, user_name, book_title, status, submission_date) VALUES (?, ?, ?, ?, ?)',
    [loanId, userName, bookTitle, status, submissionDate]
  );
  ok(res, 201, 'Notifikasi terkirim', { notificationId: r.insertId });
});

// GET /notifications?afterId=   (hanya ajuan yang masih menunggu verifikasi)
// Client melakukan polling dengan afterId = id terbesar yang sudah dilihat -> item baru memicu toast.
router.get('/', allow('admin'), async (req, res) => {
  const afterId = Number(req.query.afterId) || 0;
  const [items] = await db.query(
    `SELECT id AS notificationId, loan_id AS loanId, user_name AS userName, book_title AS bookTitle,
            status, submission_date AS submissionDate, is_read AS isRead
     FROM notifications WHERE resolved = 0 AND id > ? ORDER BY id DESC LIMIT 50`,
    [afterId]
  );
  const [[c]] = await db.query('SELECT COUNT(*) AS n, COALESCE(MAX(id),0) AS latest FROM notifications WHERE resolved = 0 AND is_read = 0');
  const [[m]] = await db.query('SELECT COALESCE(MAX(id),0) AS latestId FROM notifications');
  ok(res, 200, items.length ? 'Daftar notifikasi' : 'Belum ada pesan notifikasi untukmu', {
    items: items.map((i) => ({ ...i, isRead: Boolean(i.isRead) })),
    unreadCount: Number(c.n),
    latestId: Number(m.latestId),
  });
});

// PUT /notifications/read  -> tandai semua sudah dibaca (saat lonceng dibuka)
router.put('/read', allow('admin'), async (req, res) => {
  await db.query('UPDATE notifications SET is_read = 1 WHERE is_read = 0');
  ok(res, 200, 'Notifikasi ditandai sudah dibaca', {});
});

// PUT /notifications/resolve  { loanId }  -> ajuan sudah diproses/dibatalkan, hilang dari daftar (antar-service)
router.put('/resolve', internalOnly, async (req, res) => {
  const { loanId } = req.body || {};
  if (!loanId) throw new ApiError(400, 'VALIDATION_ERROR', 'loanId wajib diisi');
  await db.query('UPDATE notifications SET resolved = 1, is_read = 1 WHERE loan_id = ?', [loanId]);
  ok(res, 200, 'Notifikasi diselesaikan', { loanId });
});

module.exports = router;
