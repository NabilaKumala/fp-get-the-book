// LoanService (entity service): satu-satunya pemilik tabel loans.
const express = require('express');
const db = require('../lib/db');
const svc = require('../lib/serviceClient');
const { ok, ApiError } = require('../lib/respond');
const { allow, internalOnly } = require('../middleware/auth');
const logger = require('../lib/logger');

const router = express.Router();

const LOAN_DAYS = () => Number(process.env.LOAN_DAYS || 7);
const EXTEND_DAYS = () => Number(process.env.EXTEND_DAYS || 7);

const ALL_STATUS = ['Pending', 'Dipinjam', 'Ditolak', 'Dibatalkan', 'Dikembalikan', 'Terlambat', 'Diperpanjang'];
const TABS = {
  requests: ['Pending'],
  active: ['Pending', 'Dipinjam', 'Diperpanjang', 'Terlambat'], // tab "Sedang dipinjam" di Library
  history: ['Dikembalikan', 'Ditolak', 'Dibatalkan'], // tab "Riwayat"
};
// Transisi status yang sah
const TRANSITIONS = {
  Pending: ['Dipinjam', 'Ditolak', 'Dibatalkan'],
  Dipinjam: ['Dikembalikan', 'Diperpanjang', 'Terlambat'],
  Diperpanjang: ['Dikembalikan', 'Terlambat'],
  Terlambat: ['Dikembalikan'],
};

const SELECT = `
  SELECT l.id AS loanId, CONCAT('TRX', LPAD(l.id, 5, '0')) AS trxCode,
         l.book_id AS bookId, CONCAT('B', LPAD(l.book_id, 3, '0')) AS bookCode, b.title AS bookTitle, b.author AS bookAuthor,
         b.genre AS category, b.language, b.cover_url AS coverUrl,
         l.user_id AS userId, u.name AS userName, u.account_status AS accountStatus,
         l.status, l.submission_date AS submissionDate, l.borrow_date AS borrowDate,
         l.due_date AS dueDate, l.return_date AS returnDate, l.verified_at AS verificationDate,
         l.extend_count AS extendCount,
         CASE WHEN l.status IN ('Dipinjam','Diperpanjang','Terlambat')
              THEN DATEDIFF(l.due_date, CURDATE()) ELSE NULL END AS remainingDays
  FROM loans l
  JOIN books b ON b.id = l.book_id
  JOIN users u ON u.id = l.user_id`;

const SORTS = {
  loanId: 'l.id',
  submissionDate: 'l.submission_date',
  borrowDate: 'l.borrow_date',
  dueDate: 'l.due_date',
  remainingDays: 'l.due_date',
  status: 'l.status',
  bookTitle: 'b.title',
  userName: 'u.name',
};

const csv = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

const mapLoan = (r) => ({
  ...r,
  loanId: Number(r.loanId),
  bookId: Number(r.bookId),
  userId: Number(r.userId),
  extendCount: Number(r.extendCount),
  remainingDays: r.remainingDays === null ? null : Number(r.remainingDays),
});

async function getLoan(loanId) {
  if (!/^\d+$/.test(String(loanId))) throw new ApiError(404, 'LOAN_NOT_FOUND', 'Data peminjaman tidak ditemukan');
  const [rows] = await db.query(`${SELECT} WHERE l.id = ?`, [loanId]);
  if (!rows[0]) throw new ApiError(404, 'LOAN_NOT_FOUND', 'Data peminjaman tidak ditemukan');
  return mapLoan(rows[0]);
}

async function queryLoans(f) {
  const where = [];
  const params = [];

  let statuses = csv(f.status).filter((s) => ALL_STATUS.includes(s));
  if (!statuses.length && TABS[f.tab]) statuses = TABS[f.tab];
  if (!statuses.length && String(f.activeOnly) === 'true') statuses = TABS.active;
  if (statuses.length) { where.push('l.status IN (?)'); params.push(statuses); }
  if (f.userId) { where.push('l.user_id = ?'); params.push(f.userId); }
  if (f.bookId) { where.push('l.book_id = ?'); params.push(f.bookId); }
  const q = String(f.q || '').trim();
  if (q) {
    where.push(`(b.title LIKE ? OR u.name LIKE ? OR CONCAT('TRX', LPAD(l.id,5,'0')) LIKE ?)`);
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const dir = String(f.order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const limit = Math.min(Number(f.limit) || 0, 500);
  const [rows] = await db.query(
    `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY ${SORTS[f.sort] || SORTS.submissionDate} ${dir}, l.id DESC ${limit ? 'LIMIT ' + limit : ''}`,
    params
  );
  return rows.map(mapLoan);
}

// Deteksi otomatis keterlambatan: status -> "Terlambat" dan akun peminjam di-suspend.
async function syncOverdue() {
  const [late] = await db.query(
    `SELECT id, user_id FROM loans WHERE status IN ('Dipinjam','Diperpanjang') AND due_date < CURDATE()`
  );
  if (!late.length) return 0;
  await db.query(
    `UPDATE loans SET status = 'Terlambat' WHERE id IN (?) AND status IN ('Dipinjam','Diperpanjang')`,
    [late.map((l) => l.id)]
  );
  const userIds = [...new Set(late.map((l) => l.user_id))];
  for (const userId of userIds) {
    await svc.put(`/users/${userId}/account-status`, { accountStatus: 'suspended' }).catch((e) =>
      console.error('Gagal suspend akun', userId, e.message)
    );
  }
  // Akun suspended hanya boleh punya peminjaman Terlambat: ajuan Pending miliknya dibatalkan otomatis.
  const [pend] = await db.query(`SELECT id FROM loans WHERE user_id IN (?) AND status = 'Pending'`, [userIds]);
  if (pend.length) {
    await db.query(`UPDATE loans SET status = 'Dibatalkan' WHERE id IN (?) AND status = 'Pending'`, [pend.map((p) => p.id)]);
    for (const p of pend) {
      await svc.put('/notifications/resolve', { loanId: p.id }).catch((e) => console.error('Resolve notifikasi gagal:', e.message));
    }
  }
  return late.length;
}

// ---------------------------------------------------------------- statistik (dashboard)
router.get('/stats', allow('admin'), async (req, res) => {
  await syncOverdue();
  const [byStatus] = await db.query('SELECT status, COUNT(*) AS c FROM loans GROUP BY status');
  const counts = Object.fromEntries(ALL_STATUS.map((s) => [s, 0]));
  byStatus.forEach((r) => { counts[r.status] = Number(r.c); });
  const [[due]] = await db.query(
    `SELECT COUNT(*) AS c FROM loans WHERE status IN ('Dipinjam','Diperpanjang')
     AND due_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 2 DAY)`
  );
  const [top] = await db.query(
    `SELECT b.title, COUNT(*) AS total FROM loans l JOIN books b ON b.id = l.book_id
     WHERE l.status IN ('Dipinjam','Diperpanjang','Terlambat','Dikembalikan')
     GROUP BY b.title ORDER BY total DESC, b.title ASC LIMIT 5`
  );
  ok(res, 200, 'Statistik peminjaman', {
    byStatus: counts,
    dueSoon: Number(due.c),
    topBooks: top.map((t) => ({ title: t.title, total: Number(t.total) })),
  });
});

// ---------------------------------------------------------------- ekspor CSV (admin)
router.get('/export', allow('admin'), async (req, res) => {
  await syncOverdue();
  const items = await queryLoans(req.query);
  const cols = [
    ['ID Transaksi', 'trxCode'], ['Judul', 'bookTitle'], ['Peminjam', 'userName'],
    ['Tgl Ajuan', 'submissionDate'], ['Tgl Pinjam', 'borrowDate'], ['Jatuh Tempo', 'dueDate'],
    ['Sisa (hari)', 'remainingDays'], ['Status', 'status'], ['Status Akun', 'accountStatus'],
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.map((c) => esc(c[0])).join(',')];
  items.forEach((i) => lines.push(cols.map((c) => esc(i[c[1]])).join(',')));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="transaksi-peminjaman.csv"');
  res.send('﻿' + lines.join('\r\n'));
});

// ---------------------------------------------------------------- daftar (capability Get Loan List)
// GET /loans?tab=all|requests|active|history&status=a,b&userId=&bookId=&q=&sort=&order=&limit=
router.get('/', async (req, res) => {
  await syncOverdue();
  const f = { ...req.query };
  // Peminjam hanya boleh melihat data miliknya sendiri
  if (!req.auth.internal && req.auth.role === 'peminjam') f.userId = req.auth.userId;
  const items = await queryLoans(f);
  ok(res, 200, 'Daftar peminjaman', { items, total: items.length });
});

// GET /loans/:loanId
router.get('/:loanId', async (req, res) => {
  await syncOverdue();
  const loan = await getLoan(req.params.loanId);
  if (!req.auth.internal && req.auth.role === 'peminjam' && String(loan.userId) !== req.auth.userId) {
    throw new ApiError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke data peminjaman ini');
  }
  ok(res, 200, 'Detail peminjaman', loan);
});

// ---------------------------------------------------------------- Create Loan (antar-service)
router.post('/', internalOnly, async (req, res) => {
  const { bookId, userId, audit = {} } = req.body || {};
  if (!bookId || !userId) throw new ApiError(400, 'VALIDATION_ERROR', 'bookId dan userId wajib diisi');
  let insertId;
  try {
    const [r] = await db.query(
      `INSERT INTO loans (book_id, user_id, status, submission_date) VALUES (?, ?, 'Pending', NOW())`,
      [bookId, userId]
    );
    insertId = r.insertId;
  } catch (e) {
    if (e.code === 'ER_NO_REFERENCED_ROW_2') throw new ApiError(400, 'INVALID_REFERENCE', 'Buku atau peminjam tidak valid');
    // Pagar idempotensi di database: dua permintaan bersamaan untuk buku yang sama, hanya satu yang lolos
    if (e.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'DUPLICATE_ACTIVE_LOAN', 'Kamu sudah memiliki ajuan atau peminjaman aktif untuk buku ini');
    throw e;
  }
  const loan = await getLoan(insertId);
  await logger.audit({ loanId: insertId, userId, action: 'REQUEST', detail: 'Ajuan peminjaman dicatat', ip: audit.ip, device: audit.device });
  ok(res, 201, 'Peminjaman dicatat', { loanId: loan.loanId, status: loan.status, submissionDate: loan.submissionDate });
});

// ---------------------------------------------------------------- Update Loan Status (antar-service)
// { status, force? }  force=true dipakai hanya untuk rollback kompensasi (kembali ke Pending)
router.put('/:loanId/status', internalOnly, async (req, res) => {
  const { status, force } = req.body || {};
  if (!ALL_STATUS.includes(status)) throw new ApiError(400, 'VALIDATION_ERROR', 'Status tidak valid');
  const loan = await getLoan(req.params.loanId);
  if (!force && !(TRANSITIONS[loan.status] || []).includes(status)) {
    throw new ApiError(409, 'INVALID_TRANSITION', `Status ${loan.status} tidak dapat diubah menjadi ${status}`);
  }
  const sets = ['status = ?'];
  const params = [status];
  if (status === 'Dipinjam') {
    sets.push('borrow_date = CURDATE()', 'due_date = DATE_ADD(CURDATE(), INTERVAL ? DAY)', 'verified_at = NOW()');
    params.push(LOAN_DAYS());
  } else if (status === 'Ditolak') {
    sets.push('verified_at = NOW()');
  } else if (status === 'Dikembalikan') {
    sets.push('return_date = CURDATE()');
  } else if (status === 'Pending') {
    sets.push('borrow_date = NULL', 'due_date = NULL', 'verified_at = NULL');
  }
  // WHERE status = (status saat dibaca): bila admin lain sudah memproses lebih dulu -> 0 baris -> 409
  const [r] = await db.query(`UPDATE loans SET ${sets.join(', ')} WHERE id = ? AND status = ?`, [...params, loan.loanId, loan.status]);
  if (r.affectedRows === 0) {
    throw new ApiError(409, 'ALREADY_PROCESSED', 'Status peminjaman sudah berubah, muat ulang data');
  }
  const updated = await getLoan(loan.loanId);
  if (!force) await logger.audit({ loanId: loan.loanId, userId: loan.userId, action: `STATUS_${status.toUpperCase()}`, detail: `${loan.status} -> ${status}` });
  ok(res, 200, 'Status peminjaman diperbarui', {
    loanId: updated.loanId,
    status: updated.status,
    borrowDate: updated.borrowDate,
    dueDate: updated.dueDate,
    verificationDate: updated.verificationDate,
  });
});

// ---------------------------------------------------------------- Perpanjang (langsung oleh peminjam, tanpa persetujuan)
// Aturan: hanya status Dipinjam, sebelum jatuh tempo, maksimal 1 kali per ID peminjaman, +EXTEND_DAYS.
router.put('/:loanId/extension', allow('peminjam'), async (req, res) => {
  await syncOverdue();
  const loan = await getLoan(req.params.loanId);
  if (!req.auth.internal && String(loan.userId) !== req.auth.userId) {
    throw new ApiError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke data peminjaman ini');
  }
  const reasons = {
    Pending: 'Ajuan belum disetujui admin',
    Diperpanjang: 'Perpanjangan hanya dapat dilakukan satu kali untuk setiap peminjaman',
    Terlambat: 'Masa peminjaman sudah habis, perpanjangan tidak dapat dilakukan',
  };
  if (loan.status !== 'Dipinjam') {
    throw new ApiError(409, 'EXTENSION_NOT_ALLOWED', reasons[loan.status] || `Peminjaman berstatus ${loan.status} tidak dapat diperpanjang`);
  }
  const [r] = await db.query(
    `UPDATE loans SET due_date = DATE_ADD(due_date, INTERVAL ? DAY), extend_count = extend_count + 1, status = 'Diperpanjang'
     WHERE id = ? AND status = 'Dipinjam' AND extend_count = 0 AND due_date >= CURDATE()`,
    [EXTEND_DAYS(), loan.loanId]
  );
  if (r.affectedRows === 0) {
    throw new ApiError(409, 'EXTENSION_NOT_ALLOWED', 'Masa peminjaman sudah habis, perpanjangan tidak dapat dilakukan');
  }
  const updated = await getLoan(loan.loanId);
  ok(res, 200, 'Peminjaman berhasil diperpanjang', updated);
});

module.exports = { router, syncOverdue };
