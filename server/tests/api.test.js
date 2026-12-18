// Tes API end-to-end (SUCCESS & FAIL). Hasilnya juga ditulis ke tests/test-results.md
// dalam format tabel test case untuk laporan.
//
// Cara pakai:  1) npm run db:setup   2) npm run dev (terminal lain)   3) npm test
// Catatan: tes mengubah data -> jalankan db:setup lagi sebelum mengulang.
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const jwt = require('jsonwebtoken');
const db = require('../lib/db');

const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 3000}/api/v1`;
const rows = [];

async function call(method, url, { token, body } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

// scenario, "METHOD /path", expectedStatus, expectedResult, run() -> {status,json}, verify?(r) -> bool
async function t(scenario, request, expStatus, expResult, run, verify = () => true) {
  let r;
  try { r = await run(); } catch (e) { r = { status: 0, json: { message: String(e.message) } }; }
  const passed = r.status === expStatus && Boolean(verify(r));
  const actual = `${r.status} - ${r.json?.message || r.json?.code || ''}`;
  rows.push({ no: rows.length + 1, scenario, request, expStatus, expResult, actual, passed });
  console.log(`${passed ? 'PASS' : 'FAIL'}  #${rows.length} ${scenario}  [${actual}]`);
  return r;
}

const login = async (identifier, password) => (await call('POST', '/auth/login', { body: { identifier, password } })).json?.data;

(async () => {
  const admin = (await login('admin', 'admin123')).token;
  const rani = await login('rani', 'password123');
  const dewi = await login('dewi', 'password123');
  // Rizky disuspend -> tidak bisa login; token dibuat langsung untuk menguji aturan di endpoint peminjaman
  const [[rz]] = await db.query("SELECT id FROM users WHERE username = 'rizky'");
  const rizky = { token: jwt.sign({ sub: String(rz.id), role: 'peminjam', name: 'Rizky' }, process.env.JWT_SECRET), user: { userId: rz.id } };
  const ayu = await login('ayu', 'password123');
  const nadia = await login('nadia', 'password123');
  const R = rani.token;

  const allLoans = async () => (await call('GET', '/loans?tab=all&limit=500', { token: admin })).json.data.items;
  const stock = async (id) => (await call('GET', `/books/${id}/availability`, { token: R })).json.data.availableQty;

  // ============ Auth
  await t('Login dengan kredensial benar', 'POST /auth/login', 200, 'Token JWT dikembalikan',
    () => call('POST', '/auth/login', { body: { identifier: 'rani', password: 'password123' } }), (r) => !!r.json.data.token);
  await t('Login dengan password salah', 'POST /auth/login', 401, 'Ditolak: INVALID_CREDENTIALS',
    () => call('POST', '/auth/login', { body: { identifier: 'rani', password: 'salah' } }));

  // ============ Katalog (pendukung)
  await t('Search + filter katalog', 'GET /books?q=atom&genre=Self-development&availability=available', 200, 'Hanya Atomic Habits',
    () => call('GET', '/books?q=atom&genre=Self-development&availability=available', { token: R }),
    (r) => r.json.data.items.every((b) => b.title === 'Atomic Habits') && r.json.data.total === 1);
  await t('Login akun suspended', 'POST /auth/login', 403, 'ACCOUNT_SUSPENDED',
    () => call('POST', '/auth/login', { body: { identifier: 'rizky', password: 'password123', role: 'peminjam' } }), (r) => r.json.code === 'ACCOUNT_SUSPENDED');
  await t('Login admin lewat halaman peminjam', 'POST /auth/login (role=peminjam)', 403, 'ROLE_MISMATCH',
    () => call('POST', '/auth/login', { body: { identifier: 'admin', password: 'admin123', role: 'peminjam' } }), (r) => r.json.code === 'ROLE_MISMATCH');
  await t('Login peminjam lewat halaman admin', 'POST /auth/login (role=admin)', 403, 'ROLE_MISMATCH',
    () => call('POST', '/auth/login', { body: { identifier: 'rani', password: 'password123', role: 'admin' } }), (r) => r.json.code === 'ROLE_MISMATCH');
  await t('Login admin lewat halaman admin', 'POST /auth/login (role=admin)', 200, 'Token admin',
    () => call('POST', '/auth/login', { body: { identifier: 'admin', password: 'admin123', role: 'admin' } }), (r) => r.json.data.user.role === 'admin');
  await t('Katalog tanpa token', 'GET /books', 401, 'Ditolak: UNAUTHORIZED', () => call('GET', '/books'));

  // ============ Use case: Melakukan Peminjaman Buku
  const stockBefore = await stock(6);
  const created = await t('Ajukan peminjaman buku valid (member, stok ada)', 'POST /loan-requests', 201, 'Ajuan tersimpan, status Pending',
    () => call('POST', '/loan-requests', { token: R, body: { bookId: 6, userId: rani.user.userId } }),
    (r) => r.json.data.status === 'Pending');
  const newLoanId = created.json?.data?.loanId;

  await t('Notifikasi admin tercatat untuk ajuan baru', 'GET /notifications', 200, 'Ajuan baru ada di daftar notifikasi',
    () => call('GET', '/notifications', { token: admin }), (r) => r.json.data.items.some((n) => n.loanId === newLoanId));
  await t('Stok tidak berkurang saat baru diajukan', 'GET /books/6/availability', 200, `Stok tetap ${stockBefore}`,
    () => call('GET', '/books/6/availability', { token: R }), (r) => r.json.data.availableQty === stockBefore);
  await t('Ajukan buku yang sama (duplikat aktif)', 'POST /loan-requests', 409, 'DUPLICATE_ACTIVE_LOAN',
    () => call('POST', '/loan-requests', { token: R, body: { bookId: 6 } }), (r) => r.json.code === 'DUPLICATE_ACTIVE_LOAN');
  await t('Ajukan buku dengan stok 0', 'POST /loan-requests', 409, 'BOOK_UNAVAILABLE',
    () => call('POST', '/loan-requests', { token: R, body: { bookId: 4 } }), (r) => r.json.code === 'BOOK_UNAVAILABLE');
  await t('Akun belum terverifikasi member', 'POST /loan-requests', 403, 'NOT_VERIFIED',
    () => call('POST', '/loan-requests', { token: dewi.token, body: { bookId: 6 } }), (r) => r.json.code === 'NOT_VERIFIED');
  await t('Akun suspended karena terlambat', 'POST /loan-requests', 403, 'ACCOUNT_SUSPENDED',
    () => call('POST', '/loan-requests', { token: rizky.token, body: { bookId: 6 } }), (r) => r.json.code === 'ACCOUNT_SUSPENDED');
  await t('Buku tidak ditemukan', 'POST /loan-requests', 404, 'BOOK_NOT_FOUND',
    () => call('POST', '/loan-requests', { token: R, body: { bookId: 799 } }), (r) => r.json.code === 'BOOK_NOT_FOUND');
  await t('bookId tidak dikirim', 'POST /loan-requests', 400, 'VALIDATION_ERROR',
    () => call('POST', '/loan-requests', { token: R, body: {} }));
  await t('Mengajukan atas nama pengguna lain', 'POST /loan-requests', 403, 'FORBIDDEN',
    () => call('POST', '/loan-requests', { token: R, body: { bookId: 7, userId: nadia.user.userId } }));
  await t('Tanpa login', 'POST /loan-requests', 401, 'UNAUTHORIZED',
    () => call('POST', '/loan-requests', { body: { bookId: 7, userId: 2 } }));
  await t('Cek kelayakan (untuk popup) - tidak layak', 'POST /loan-requests/eligibility', 200, 'eligible=false (stok 0)',
    () => call('POST', '/loan-requests/eligibility', { token: R, body: { bookId: 4 } }), (r) => r.json.data.eligible === false);

  // ============ Use case: Memverifikasi Ajuan
  await t('Peminjam mencoba memverifikasi ajuan', 'POST /loan-verifications', 403, 'FORBIDDEN',
    () => call('POST', '/loan-verifications', { token: R, body: { loanId: newLoanId } }));
  const approved = await t('Admin menyetujui ajuan', 'POST /loan-verifications', 200, 'Status Dipinjam, jatuh tempo +7 hari',
    () => call('POST', '/loan-verifications', { token: admin, body: { loanId: newLoanId } }),
    (r) => r.json.data.status === 'Dipinjam' && !!r.json.data.dueDate);
  await t('Stok berkurang 1 setelah disetujui', 'GET /books/6/availability', 200, `Stok ${stockBefore - 1}`,
    () => call('GET', '/books/6/availability', { token: R }), (r) => r.json.data.availableQty === stockBefore - 1);
  await t('Buku muncul di Library peminjam (Sedang dipinjam)', 'GET /loans?tab=active', 200, 'Ada loan Dipinjam B006',
    () => call('GET', '/loans?tab=active', { token: R }), (r) => r.json.data.items.some((l) => l.loanId === newLoanId && l.status === 'Dipinjam'));
  await t('Catatan LibraryService tersimpan', 'GET /borrower-libraries/:userId/loans', 200, 'Loan tercatat active',
    () => call('GET', `/borrower-libraries/${rani.user.userId}/loans`, { token: R }),
    (r) => r.json.data.items.some((l) => l.loanId === newLoanId && l.status === 'active'));
  await t('Verifikasi ulang ajuan yang sama', 'POST /loan-verifications', 409, 'ALREADY_PROCESSED',
    () => call('POST', '/loan-verifications', { token: admin, body: { loanId: newLoanId } }));
  await t('Verifikasi ajuan yang tidak ada', 'POST /loan-verifications', 404, 'LOAN_NOT_FOUND',
    () => call('POST', '/loan-verifications', { token: admin, body: { loanId: 99999 } }));

  const loans = await allLoans();
  const stuck = loans.find((l) => l.userName === 'Ayu Lestari' && l.bookId === 4 && l.status === 'Pending');
  await t('Setujui ajuan saat stok habis -> kompensasi', 'POST /loan-verifications', 409, 'OUT_OF_STOCK, status kembali Pending',
    () => call('POST', '/loan-verifications', { token: admin, body: { loanId: stuck.loanId } }), (r) => r.json.code === 'OUT_OF_STOCK');
  await t('Status kembali Pending setelah rollback', 'GET /loans/:id', 200, 'Status Pending, tanpa tanggal pinjam',
    () => call('GET', `/loans/${stuck.loanId}`, { token: admin }), (r) => r.json.data.status === 'Pending' && r.json.data.borrowDate === null);

  const ayuPending = loans.find((l) => l.userName === 'Ayu Lestari' && l.bookId === 3 && l.status === 'Pending');
  await t('Admin menolak ajuan', 'POST /loan-verifications', 200, 'Status Ditolak',
    () => call('POST', '/loan-verifications', { token: admin, body: { loanId: ayuPending.loanId, decision: 'reject' } }),
    (r) => r.json.data.status === 'Ditolak');

  // ============ Use case: Membatalkan Ajuan
  const cancelTarget = await call('POST', '/loan-requests', { token: R, body: { bookId: 8 } });
  await t('Peminjam membatalkan ajuan Pending', 'DELETE /loan-requests/:loanId', 200, 'Status Dibatalkan',
    () => call('DELETE', `/loan-requests/${cancelTarget.json.data.loanId}`, { token: R }), (r) => r.json.data.status === 'Dibatalkan');
  await t('Ajuan dibatalkan masuk tab Riwayat', 'GET /loans?tab=history', 200, 'Ada status Dibatalkan',
    () => call('GET', '/loans?tab=history', { token: R }), (r) => r.json.data.items.some((l) => l.loanId === cancelTarget.json.data.loanId));
  await t('Batalkan ajuan yang sudah disetujui', 'DELETE /loan-requests/:loanId', 409, 'CANCEL_NOT_ALLOWED',
    () => call('DELETE', `/loan-requests/${newLoanId}`, { token: R }));
  const nadiaPending = loans.find((l) => l.userName === 'Nadia Omara' && l.status === 'Pending');
  await t('Batalkan ajuan milik orang lain', 'DELETE /loan-requests/:loanId', 403, 'FORBIDDEN',
    () => call('DELETE', `/loan-requests/${nadiaPending.loanId}`, { token: R }));
  await t('Batalkan ajuan yang tidak ada', 'DELETE /loan-requests/:loanId', 404, 'LOAN_NOT_FOUND',
    () => call('DELETE', '/loan-requests/99999', { token: R }));

  // ============ Perpanjang (minimal)
  const ranis = loans.find((l) => l.userName === 'Rani' && l.bookId === 3 && l.status === 'Dipinjam');
  await t('Perpanjang peminjaman (pertama)', 'PUT /loans/:loanId/extension', 200, 'Status Diperpanjang, jatuh tempo +7 hari',
    () => call('PUT', `/loans/${ranis.loanId}/extension`, { token: R }),
    (r) => r.json.data.status === 'Diperpanjang' && r.json.data.extendCount === 1);
  await t('Perpanjang untuk kedua kalinya', 'PUT /loans/:loanId/extension', 409, 'EXTENSION_NOT_ALLOWED',
    () => call('PUT', `/loans/${ranis.loanId}/extension`, { token: R }));

  // ============ Monitoring & dashboard (admin)
  await t('Admin melihat tab Ajuan Peminjaman', 'GET /loans?tab=requests', 200, 'Hanya status Pending',
    () => call('GET', '/loans?tab=requests', { token: admin }), (r) => r.json.data.items.every((l) => l.status === 'Pending'));
  await t('Admin: filter + sort tabel monitoring', 'GET /loans?status=Dipinjam,Terlambat&sort=dueDate&order=asc', 200, 'Terurut jatuh tempo naik',
    () => call('GET', '/loans?status=Dipinjam,Terlambat&sort=dueDate&order=asc', { token: admin }),
    (r) => r.json.data.items.every((l, i, a) => i === 0 || a[i - 1].dueDate <= l.dueDate));
  await t('Peminjam hanya melihat data miliknya', 'GET /loans?tab=all', 200, 'Semua baris milik Rani',
    () => call('GET', '/loans?tab=all&userId=3', { token: R }), (r) => r.json.data.items.every((l) => l.userName === 'Rani'));
  await t('Peminjam mengakses halaman admin (dashboard)', 'GET /dashboard', 403, 'FORBIDDEN',
    () => call('GET', '/dashboard', { token: R }));
  await t('Admin membuka dashboard', 'GET /dashboard', 200, 'Ringkasan, status, top buku, transaksi terbaru',
    () => call('GET', '/dashboard', { token: admin }), (r) => r.json.data.topBooks.length > 0 && r.json.data.recentLoans.length > 0);

  // ============ Keterlambatan otomatis (FR-06)
  const nadias = loans.find((l) => l.userName === 'Nadia Omara' && l.bookId === 9);
  await db.query('UPDATE loans SET due_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY) WHERE id = ?', [nadias.loanId]);
  await t('Deteksi otomatis Terlambat saat daftar dimuat', 'GET /loans?tab=all', 200, 'Status Terlambat',
    () => call('GET', '/loans?tab=all&limit=500', { token: admin }),
    (r) => r.json.data.items.find((l) => l.loanId === nadias.loanId).status === 'Terlambat');
  await t('Akun peminjam otomatis suspended', 'GET /users/:id/membership', 200, 'accountStatus = suspended',
    () => call('GET', `/users/${nadia.user.userId}/membership`, { token: admin }), (r) => r.json.data.accountStatus === 'suspended');
  await t('Peminjam suspended tidak bisa mengajukan baru', 'POST /loan-requests', 403, 'ACCOUNT_SUSPENDED',
    () => call('POST', '/loan-requests', { token: nadia.token, body: { bookId: 7 } }), (r) => r.json.code === 'ACCOUNT_SUSPENDED');

  await t('Ajuan Pending milik akun yang di-suspend dibatalkan otomatis', 'GET /loans?userId=:nadia&status=Pending', 200, 'Tidak ada Pending tersisa',
    () => call('GET', `/loans?userId=${nadia.user.userId}&status=Pending`, { token: admin }), (r) => r.json.data.total === 0);

  // ============ Akun suspended (admin)
  const [ins] = await db.query(
    `INSERT INTO loans (book_id,user_id,status,submission_date) VALUES (6,?, 'Pending', NOW())`, [rizky.user.userId]);
  await t('Admin menyetujui ajuan milik akun suspended', 'POST /loan-verifications', 409, 'ACCOUNT_SUSPENDED',
    () => call('POST', '/loan-verifications', { token: admin, body: { loanId: ins.insertId } }), (r) => r.json.code === 'ACCOUNT_SUSPENDED');
  await t('Admin melihat daftar peminjam', 'GET /users', 200, 'Ada akun suspended dengan overdueCount >= 1',
    () => call('GET', '/users', { token: admin }),
    (r) => r.json.data.items.some((u) => u.accountStatus === 'suspended' && u.overdueCount >= 1));
  await t('Peminjam mengakses daftar pengguna', 'GET /users', 403, 'FORBIDDEN', () => call('GET', '/users', { token: R }));
  await t('Buka akun saat masih ada buku terlambat', 'POST /account-reactivations', 409, 'HAS_OVERDUE_LOAN',
    () => call('POST', '/account-reactivations', { token: admin, body: { userId: nadia.user.userId } }), (r) => r.json.code === 'HAS_OVERDUE_LOAN');
  await t('Peminjam membuka akunnya sendiri', 'POST /account-reactivations', 403, 'FORBIDDEN',
    () => call('POST', '/account-reactivations', { token: nadia.token, body: { userId: nadia.user.userId } }));
  await t('Admin menandai buku terlambat dikembalikan', 'POST /loan-returns', 200, 'remainingOverdue = 0, akun masih suspended',
    () => call('POST', '/loan-returns', { token: admin, body: { loanId: nadias.loanId } }),
    (r) => r.json.data.borrower.remainingOverdue === 0 && r.json.data.borrower.accountStatus === 'suspended');
  await t('Admin membuka kembali akun', 'POST /account-reactivations', 200, 'accountStatus = active',
    () => call('POST', '/account-reactivations', { token: admin, body: { userId: nadia.user.userId } }), (r) => r.json.data.accountStatus === 'active');
  await t('Akun yang sudah dibuka bisa login lagi', 'POST /auth/login', 200, 'Token dikembalikan',
    () => call('POST', '/auth/login', { body: { identifier: 'nadia', password: 'password123', role: 'peminjam' } }));
  await t('Akun aktif kembali bisa mengajukan peminjaman', 'POST /loan-requests', 201, 'Ajuan dibuat',
    () => call('POST', '/loan-requests', { token: nadia.token, body: { bookId: 7 } }));

  // ============ Idempotensi, audit log, notifikasi (FR tambahan)
  const burst = await Promise.all(Array.from({ length: 5 }, () => call('POST', '/loan-requests', { token: ayu.token, body: { bookId: 8 } })));
  const burstOk = burst.filter((r) => r.status === 201);
  await t('5 klik "Pinjam" bersamaan -> hanya 1 transaksi tercatat', 'POST /loan-requests x5 (paralel)', 201, '1 respons 201, sisanya 409 DUPLICATE_ACTIVE_LOAN',
    async () => burstOk[0] || burst[0],
    () => burstOk.length === 1 && burst.filter((r) => r.status === 409 && r.json.code === 'DUPLICATE_ACTIVE_LOAN').length === 4);
  await t('Respons ajuan memuat kode transaksi & batas pengembalian', 'POST /loan-requests', 201, 'trxCode TRX..., loanDays = 7',
    async () => burstOk[0], (r) => /^TRX\d{5}$/.test(r.json.data.trxCode) && r.json.data.loanDays === 7);
  const dupLoanId = burstOk[0].json.data.loanId;
  await t('Audit log mencatat ajuan (user, waktu, perangkat)', 'GET /logs/audit?loanId=', 200, 'Ada aksi REQUEST dengan device terisi',
    () => call('GET', `/logs/audit?loanId=${dupLoanId}`, { token: admin }),
    (r) => r.json.data.items.some((i) => i.action === 'REQUEST' && i.device && i.createdAt && i.userId === ayu.user.userId));
  await t('Peminjam tidak boleh membaca audit log', 'GET /logs/audit', 403, 'FORBIDDEN',
    () => call('GET', '/logs/audit', { token: ayu.token }));
  await t('Admin membaca log error', 'GET /logs/errors', 200, 'Daftar log (boleh kosong)',
    () => call('GET', '/logs/errors', { token: admin }), (r) => Array.isArray(r.json.data.items));
  await t('Notifikasi mencatat status pengiriman', 'GET /notifications', 200, 'Setiap item punya deliveryStatus = Terkirim',
    () => call('GET', '/notifications', { token: admin }), (r) => r.json.data.items.length > 0 && r.json.data.items.every((i) => i.deliveryStatus && i.attempts >= 1));
  await t('Ayu membatalkan ajuan uji', 'DELETE /loan-requests/:id', 200, 'Dibatalkan',
    () => call('DELETE', `/loan-requests/${dupLoanId}`, { token: ayu.token }));
  await t('Setelah dibatalkan, buku yang sama boleh diajukan lagi', 'POST /loan-requests', 201, 'Ajuan baru dibuat',
    () => call('POST', '/loan-requests', { token: ayu.token, body: { bookId: 8 } }));

  // ============ Laporan
  const failed = rows.filter((r) => !r.passed).length;
  const md = [
    '# Hasil Pengujian API Get The Book',
    '',
    `Dijalankan: ${new Date().toLocaleString('id-ID')} | Total: ${rows.length} | Lulus: ${rows.length - failed} | Gagal: ${failed}`,
    '',
    '| No | Skenario Uji | Request | Expected Status Code | Expected Result | Actual Result | Status |',
    '|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.no} | ${r.scenario} | ${r.request} | ${r.expStatus} | ${r.expResult} | ${r.actual} | ${r.passed ? 'PASS' : 'FAIL'} |`),
  ].join('\n');
  fs.writeFileSync(path.join(__dirname, 'test-results.md'), md + '\n');
  console.log(`\n${rows.length - failed}/${rows.length} lulus. Tabel hasil: tests/test-results.md`);
  await db.end();
  process.exit(failed ? 1 : 0);
})().catch(async (e) => {
  console.error('Tes berhenti karena error:', e);
  await db.end().catch(() => {});
  process.exit(1);
});
