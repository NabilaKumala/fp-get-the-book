// NotificationService (utility service): dipakai lintas use case, bukan milik satu entitas bisnis.
const express = require('express');
const db = require('../lib/db');
const { ok, ApiError } = require('../lib/respond');
const { allow, internalOnly } = require('../middleware/auth');
const logger = require('../lib/logger');

const router = express.Router();

// POST /notifications  { loanId, userName, bookTitle, status, submissionDate }
router.post('/', internalOnly, async (req, res) => {
  const { loanId, userName, bookTitle, status, submissionDate } = req.body || {};
  const attempts = Math.min(Math.max(Number(req.body?.attempts) || 1, 1), 9);
  if (!loanId || !userName || !bookTitle || !status || !submissionDate) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'loanId, userName, bookTitle, status, submissionDate wajib diisi');
  }
  const [r] = await db.query(
    'INSERT INTO notifications (loan_id, user_name, book_title, status, submission_date, delivery_status, attempts) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [loanId, userName, bookTitle, status, submissionDate, attempts > 1 ? 'Terkirim ulang' : 'Terkirim', attempts]
  );
  ok(res, 201, 'Notifikasi terkirim', { notificationId: r.insertId, deliveryStatus: attempts > 1 ? 'Terkirim ulang' : 'Terkirim' });
});

// GET /notifications?afterId=   (hanya ajuan yang masih menunggu verifikasi)
// Client melakukan polling dengan afterId = id terbesar yang sudah dilihat -> item baru memicu toast.
router.get('/', allow('admin'), async (req, res) => {
  const afterId = Number(req.query.afterId) || 0;
  const [items] = await db.query(
    `SELECT id AS notificationId, loan_id AS loanId, user_name AS userName, book_title AS bookTitle,
            status, submission_date AS submissionDate, is_read AS isRead,
            delivery_status AS deliveryStatus, attempts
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

// Kirim ulang notifikasi untuk ajuan Pending yang belum punya catatan notifikasi (FR-04). Dipanggil job berkala.
router.resendMissing = async function resendMissing() {
  try {
    const [r] = await db.query(
      `INSERT INTO notifications (loan_id, user_name, book_title, status, submission_date, delivery_status, attempts)
       SELECT l.id, u.name, b.title, l.status, l.submission_date, 'Terkirim ulang', 4
       FROM loans l JOIN users u ON u.id = l.user_id JOIN books b ON b.id = l.book_id
       WHERE l.status = 'Pending' AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.loan_id = l.id)`
    );
    if (r.affectedRows) console.log(`Notifikasi dikirim ulang: ${r.affectedRows}`);
    return r.affectedRows;
  } catch (e) {
    await logger.error('notification.resend', e);
    return 0;
  }
};

module.exports = router;
