// Membuat koleksi Postman (juga bisa di-import ke Thunder Client): node postman/build-collection.js
// Tiap request punya tes: nama diawali "SUCCESS" (status 2xx) atau "FAIL" (kegagalan yang memang diharapkan).
const fs = require('fs');
const path = require('path');

const j = (o) => JSON.stringify(o, null, 2);
const req = (name, method, url, { token, body, tests = [], pre } = {}) => ({
  name,
  event: [
    ...(pre ? [{ listen: 'prerequest', script: { type: 'text/javascript', exec: pre } }] : []),
    { listen: 'test', script: { type: 'text/javascript', exec: tests } },
  ],
  request: {
    method,
    header: [
      ...(body ? [{ key: 'Content-Type', value: 'application/json' }] : []),
      ...(token ? [{ key: 'Authorization', value: `Bearer {{${token}}}` }] : []),
    ],
    ...(body ? { body: { mode: 'raw', raw: j(body) } } : {}),
    url: { raw: `{{baseUrl}}${url}`, host: ['{{baseUrl}}'], path: url.split('?')[0].split('/').filter(Boolean), ...(url.includes('?') ? { query: url.split('?')[1].split('&').map((p) => ({ key: p.split('=')[0], value: decodeURIComponent(p.split('=')[1]) })) } : {}) },
  },
});

const expect = (status, extra = []) => [
  `pm.test("${status < 300 ? 'SUCCESS' : 'FAIL'} - status ${status}", function () { pm.response.to.have.status(${status}); });`,
  ...extra,
];
const setVar = (k, expr) => `{ const body = pm.response.json(); pm.collectionVariables.set("${k}", ${expr}); }`;
const code = (c) => `pm.test("kode galat ${c}", function () { pm.expect(pm.response.json().code).to.eql("${c}"); });`;

const login = (name, id, pw, tokenVar, idVar, status = 200, role) =>
  req(name, 'POST', '/auth/login', {
    body: { identifier: id, password: pw, ...(role ? { role } : {}) },
    tests: status === 200
      ? expect(200, [setVar(tokenVar, 'body.data.token'), ...(idVar ? [setVar(idVar, 'body.data.user.userId')] : [])])
      : expect(status),
  });

const folders = [
  ['0. Persiapan (jalankan npm run db:setup sebelum collection ini)', [
    req('Health check - SUCCESS', 'GET', '/health', { tests: expect(200) }),
  ]],
  ['1. Login', [
    login('Login admin - SUCCESS', 'admin', 'admin123', 'adminToken', null, 200, 'admin'),
    login('Login peminjam member (rani) - SUCCESS', 'rani', 'password123', 'raniToken', 'raniId', 200, 'peminjam'),
    login('Login peminjam belum member (dewi) - SUCCESS', 'dewi', 'password123', 'dewiToken', null, 200, 'peminjam'),
    login('Login password salah - FAIL', 'rani', 'salah', null, null, 401),
    login('Login akun suspended (rizky) - FAIL', 'rizky', 'password123', null, null, 403),
    login('Login admin lewat halaman peminjam - FAIL', 'admin', 'admin123', null, null, 403, 'peminjam'),
  ]],
  ['2. Katalog (search, filter, detail)', [
    req('Daftar buku - SUCCESS', 'GET', '/books', { token: 'raniToken', tests: expect(200, [`{ const body = pm.response.json(); pm.test("ada buku", function () { pm.expect(body.data.items.length).to.be.above(0); }); }`]) }),
    req('Search "bumi" - SUCCESS', 'GET', '/books?q=bumi', { token: 'raniToken', tests: expect(200, [`{ const body = pm.response.json(); pm.test("hanya 1 hasil", function () { pm.expect(body.data.items.length).to.eql(1); }); }`]) }),
    req('Filter genre + bahasa - SUCCESS', 'GET', '/books?genre=Novel&language=Bahasa Inggris', { token: 'raniToken', tests: expect(200) }),
    req('Detail buku - SUCCESS', 'GET', '/books/6', { token: 'raniToken', tests: expect(200) }),
    req('Detail buku tidak ada - FAIL', 'GET', '/books/9999', { token: 'raniToken', tests: expect(404) }),
    req('Katalog tanpa token - FAIL', 'GET', '/books', { tests: expect(401) }),
  ]],
  ['3. Ajukan peminjaman (RequestLoan)', [
    req('Cek kelayakan - SUCCESS', 'POST', '/loan-requests/eligibility', { token: 'raniToken', body: { bookId: 6 }, tests: expect(200, [`{ const body = pm.response.json(); pm.test("eligible", function () { pm.expect(body.data.eligible).to.eql(true); }); }`]) }),
    req('Ajukan pinjam buku 6 - SUCCESS', 'POST', '/loan-requests', { token: 'raniToken', body: { bookId: 6 }, tests: expect(201, [setVar('loanId', 'body.data.loanId'), `{ const body = pm.response.json(); pm.test("status Pending", function () { pm.expect(body.data.status).to.eql("Pending"); }); }`]) }),
    req('Ajukan buku yang sama lagi (duplikat) - FAIL', 'POST', '/loan-requests', { token: 'raniToken', body: { bookId: 6 }, tests: expect(409, [code('DUPLICATE_ACTIVE_LOAN')]) }),
    req('Ajukan buku stok 0 - FAIL', 'POST', '/loan-requests', { token: 'raniToken', body: { bookId: 1 }, tests: expect(409, [code('BOOK_UNAVAILABLE')]) }),
    req('Ajukan oleh non-member (dewi) - FAIL', 'POST', '/loan-requests', { token: 'dewiToken', body: { bookId: 6 }, tests: expect(403, [code('NOT_VERIFIED')]) }),
    req('Ajukan buku tidak ada - FAIL', 'POST', '/loan-requests', { token: 'raniToken', body: { bookId: 9999 }, tests: expect(404) }),
    req('Ajukan tanpa token - FAIL', 'POST', '/loan-requests', { body: { bookId: 6 }, tests: expect(401) }),
  ]],
  ['4. Batalkan ajuan (CancelLoan)', [
    req('Batalkan ajuan Pending - SUCCESS', 'DELETE', '/loan-requests/{{loanId}}', { token: 'raniToken', tests: expect(200) }),
    req('Batalkan ajuan yang sudah dibatalkan - FAIL', 'DELETE', '/loan-requests/{{loanId}}', { token: 'raniToken', tests: expect(409, [code('CANCEL_NOT_ALLOWED')]) }),
    req('Batalkan ajuan milik orang lain - FAIL', 'DELETE', '/loan-requests/9', { token: 'raniToken', tests: expect(403) }),
    req('Ajukan lagi buku 6 untuk diverifikasi - SUCCESS', 'POST', '/loan-requests', { token: 'raniToken', body: { bookId: 6 }, tests: expect(201, [setVar('loanId', 'body.data.loanId')]) }),
  ]],
  ['5. Verifikasi admin (VerifyLoan)', [
    req('Cek stok sebelum disetujui - SUCCESS', 'GET', '/books/6/availability', { token: 'raniToken', tests: expect(200, [setVar('stokAwal', 'body.data.availableQty')]) }),
    req('Peminjam mencoba menyetujui - FAIL', 'POST', '/loan-verifications', { token: 'raniToken', body: { loanId: '{{loanId}}' }, pre: ['pm.request.body.raw = JSON.stringify({ loanId: Number(pm.collectionVariables.get("loanId")) });'], tests: expect(403) }),
    req('Admin menyetujui ajuan - SUCCESS', 'POST', '/loan-verifications', { token: 'adminToken', body: { loanId: '{{loanId}}', decision: 'approve' }, pre: ['pm.request.body.raw = JSON.stringify({ loanId: Number(pm.collectionVariables.get("loanId")), decision: "approve" });'], tests: expect(200, [`{ const body = pm.response.json(); pm.test("status Dipinjam", function () { pm.expect(body.data.status).to.eql("Dipinjam"); }); }`]) }),
    req('Stok berkurang 1 - SUCCESS', 'GET', '/books/6/availability', { token: 'raniToken', tests: expect(200, ['pm.test("stok turun 1", function () { pm.expect(pm.response.json().data.availableQty).to.eql(Number(pm.collectionVariables.get("stokAwal")) - 1); });']) }),
    req('Menyetujui ajuan yang sama lagi - FAIL', 'POST', '/loan-verifications', { token: 'adminToken', body: { loanId: '{{loanId}}' }, pre: ['pm.request.body.raw = JSON.stringify({ loanId: Number(pm.collectionVariables.get("loanId")) });'], tests: expect(409) }),
    req('Library peminjam memuat buku yang disetujui - SUCCESS', 'GET', '/borrower-libraries/{{raniId}}/loans', { token: 'raniToken', tests: expect(200, ['pm.test("ada loan baru", function () { pm.expect(pm.response.json().data.items.some(function (i) { return i.loanId == pm.collectionVariables.get("loanId"); })).to.eql(true); });']) }),
    req('Admin menolak ajuan (loan 9) - SUCCESS', 'POST', '/loan-verifications', { token: 'adminToken', body: { loanId: 9, decision: 'reject' }, tests: expect(200, [`{ const body = pm.response.json(); pm.test("status Ditolak", function () { pm.expect(body.data.status).to.eql("Ditolak"); }); }`]) }),
    req('Ajuan tidak ada - FAIL', 'POST', '/loan-verifications', { token: 'adminToken', body: { loanId: 99999 }, tests: expect(404) }),
  ]],
  ['6. Monitoring, dashboard, notifikasi (admin)', [
    req('Monitoring: filter status Terlambat - SUCCESS', 'GET', '/loans?status=Terlambat', { token: 'adminToken', tests: expect(200, [`{ const body = pm.response.json(); pm.test("hanya Terlambat", function () { pm.expect(body.data.items.every(function (i) { return i.status === "Terlambat"; })).to.eql(true); }); }`]) }),
    req('Monitoring: tab ajuan baru - SUCCESS', 'GET', '/loans?tab=requests', { token: 'adminToken', tests: expect(200) }),
    req('Dashboard - SUCCESS', 'GET', '/dashboard', { token: 'adminToken', tests: expect(200) }),
    req('Dashboard oleh peminjam - FAIL', 'GET', '/dashboard', { token: 'raniToken', tests: expect(403) }),
    req('Notifikasi baru - SUCCESS', 'GET', '/notifications?afterId=0', { token: 'adminToken', tests: expect(200) }),
  ]],
  ['7. Pengembalian dan akun suspended', [
    req('Daftar peminjam (admin) - SUCCESS', 'GET', '/users', { token: 'adminToken', tests: expect(200, [`{ const body = pm.response.json(); pm.test("ada akun suspended", function () { pm.expect(body.data.items.some(function (u) { return u.accountStatus === "suspended"; })).to.eql(true); }); }`]) }),
    req('Buka akun saat masih ada buku terlambat - FAIL', 'POST', '/account-reactivations', { token: 'adminToken', body: { userId: 4 }, tests: expect(409, [code('HAS_OVERDUE_LOAN')]) }),
    req('Tandai buku terlambat dikembalikan (loan 2) - SUCCESS', 'POST', '/loan-returns', { token: 'adminToken', body: { loanId: 2 }, tests: expect(200, ['pm.test("tidak ada buku terlambat tersisa", function () { pm.expect(pm.response.json().data.borrower.remainingOverdue).to.eql(0); });']) }),
    req('Admin membuka kembali akun - SUCCESS', 'POST', '/account-reactivations', { token: 'adminToken', body: { userId: 4 }, tests: expect(200) }),
    login('Akun yang dibuka bisa login lagi (rizky) - SUCCESS', 'rizky', 'password123', 'rizkyToken', null, 200, 'peminjam'),
  ]],
];

const collection = {
  info: {
    name: 'Get The Book - Peminjaman Buku (SOA)',
    description: 'Jalankan `npm run db:setup` lalu `npm run dev` sebelum menjalankan koleksi ini, dan jalankan folder berurutan dari atas.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item: folders.map(([name, item]) => ({ name, item })),
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000/api/v1' },
    ...['adminToken', 'raniToken', 'dewiToken', 'rizkyToken', 'raniId', 'loanId', 'stokAwal'].map((key) => ({ key, value: '' })),
  ],
};
fs.writeFileSync(path.join(__dirname, 'Get-The-Book.postman_collection.json'), j(collection));
console.log('Koleksi dibuat:', folders.reduce((n, f) => n + f[1].length, 0), 'request');
