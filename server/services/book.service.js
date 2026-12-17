// BookCatalogService (entity service): katalog, detail, review, ketersediaan, stok.
// Bagian katalog/filter/search/detail/review bersifat pendukung (read-only).
const express = require('express');
const db = require('../lib/db');
const { ok, ApiError } = require('../lib/respond');
const { allow, internalOnly } = require('../middleware/auth');

const router = express.Router();

const RATING_JOIN = `LEFT JOIN (
  SELECT book_id, ROUND(AVG(rating),1) AS avg_rating, COUNT(*) AS review_count
  FROM reviews WHERE status = 'Dipublikasikan' GROUP BY book_id
) r ON r.book_id = b.id`;

const SORTS = {
  title_asc: 'b.title ASC, b.id ASC',
  title_desc: 'b.title DESC, b.id ASC',
  rating_desc: 'rating DESC, b.title ASC',
  newest: 'b.publish_year DESC, b.title ASC',
};

const csv = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

// ID buku disimpan sebagai angka; kode tampil "B002" dibentuk di sini (pola sama dengan TRX00001)
const bookCode = (id) => 'B' + String(id).padStart(3, '0');

const mapCard = (b) => ({
  bookId: Number(b.bookId),
  bookCode: bookCode(b.bookId),
  title: b.title,
  author: b.author,
  category: b.category,
  language: b.language,
  availableQty: Number(b.availableQty),
  isAvailable: Number(b.availableQty) > 0,
  coverUrl: b.coverUrl,
  rating: Number(b.rating || 0),
  reviewCount: Number(b.reviewCount || 0),
});

// GET /books?q=&genre=a,b&language=a,b&availability=available|unavailable&sort=
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const genres = csv(req.query.genre);
  const langs = csv(req.query.language);
  const where = [];
  const params = [];
  if (q) {
    where.push('(b.title LIKE ? OR b.author LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (genres.length) { where.push('b.genre IN (?)'); params.push(genres); }
  if (langs.length) { where.push('b.language IN (?)'); params.push(langs); }
  if (req.query.availability === 'available') where.push('b.stock > 0');
  if (req.query.availability === 'unavailable') where.push('b.stock = 0');

  const [rows] = await db.query(
    `SELECT b.id AS bookId, b.title, b.author, b.genre AS category, b.language,
            b.stock AS availableQty, b.cover_url AS coverUrl,
            COALESCE(r.avg_rating,0) AS rating, COALESCE(r.review_count,0) AS reviewCount
     FROM books b ${RATING_JOIN}
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY ${SORTS[req.query.sort] || SORTS.title_asc}`,
    params
  );
  ok(res, 200, 'Daftar buku', { items: rows.map(mapCard), total: rows.length });
});

// GET /books/filters  -> opsi dropdown filter
router.get('/filters', async (req, res) => {
  const [g] = await db.query('SELECT DISTINCT genre FROM books ORDER BY genre');
  const [l] = await db.query('SELECT DISTINCT language FROM books ORDER BY language');
  ok(res, 200, 'Opsi filter', { genres: g.map((x) => x.genre), languages: l.map((x) => x.language) });
});

// GET /books/stats  (dashboard)
router.get('/stats', allow('admin'), async (req, res) => {
  const [[row]] = await db.query('SELECT COUNT(*) AS totalBooks, COALESCE(SUM(stock),0) AS totalCopies FROM books');
  ok(res, 200, 'Statistik buku', { totalBooks: Number(row.totalBooks), totalCopies: Number(row.totalCopies) });
});

async function findBook(bookId) {
  if (!/^\d+$/.test(String(bookId))) throw new ApiError(404, 'BOOK_NOT_FOUND', 'Buku tidak ditemukan');
  const [rows] = await db.query(
    `SELECT b.id AS bookId, b.isbn, b.title, b.author, b.publisher, b.publish_year AS publishYear,
            b.genre AS category, b.language, b.synopsis, b.stock AS availableQty, b.cover_url AS coverUrl,
            COALESCE(r.avg_rating,0) AS rating, COALESCE(r.review_count,0) AS reviewCount
     FROM books b ${RATING_JOIN} WHERE b.id = ?`,
    [bookId]
  );
  if (!rows[0]) throw new ApiError(404, 'BOOK_NOT_FOUND', 'Buku tidak ditemukan');
  return rows[0];
}

// GET /books/:bookId
router.get('/:bookId', async (req, res) => {
  const b = await findBook(req.params.bookId);
  const [dist] = await db.query(
    `SELECT rating, COUNT(*) AS c FROM reviews WHERE book_id = ? AND status = 'Dipublikasikan' GROUP BY rating`,
    [b.bookId]
  );
  const total = Number(b.reviewCount);
  const ratingDistribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = Number(dist.find((d) => d.rating === stars)?.c || 0);
    return { stars, count, percent: total ? Math.round((count / total) * 100) : 0 };
  });
  ok(res, 200, 'Detail buku', {
    ...mapCard(b),
    isbn: b.isbn,
    publisher: b.publisher,
    publishYear: b.publishYear,
    synopsis: b.synopsis,
    ratingDistribution,
  });
});

// GET /books/:bookId/availability
router.get('/:bookId/availability', async (req, res) => {
  const b = await findBook(req.params.bookId);
  ok(res, 200, 'Ketersediaan buku', {
    bookId: Number(b.bookId),
    bookCode: bookCode(b.bookId),
    title: b.title,
    availableQty: Number(b.availableQty),
    isAvailable: Number(b.availableQty) > 0,
  });
});

// GET /books/:bookId/reviews
router.get('/:bookId/reviews', async (req, res) => {
  await findBook(req.params.bookId);
  const [rows] = await db.query(
    `SELECT rv.id AS reviewId, u.name AS userName, rv.rating, rv.comment, rv.created_at AS createdAt
     FROM reviews rv JOIN users u ON u.id = rv.user_id
     WHERE rv.book_id = ? AND rv.status = 'Dipublikasikan' ORDER BY rv.created_at DESC`,
    [req.params.bookId]
  );
  ok(res, 200, rows.length ? 'Review buku' : 'Belum terdapat review', { items: rows, total: rows.length });
});

// POST /books/:bookId/stock-adjustments  { quantityChange: -1 | +1 | ... }  (antar-service)
// UPDATE bersyarat bersifat atomik: stok tidak pernah menjadi negatif walau ada 2 permintaan bersamaan.
router.post('/:bookId/stock-adjustments', internalOnly, async (req, res) => {
  const qc = req.body?.quantityChange;
  if (!Number.isInteger(qc) || qc === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'quantityChange harus bilangan bulat bukan nol');
  }
  if (!/^\d+$/.test(req.params.bookId)) throw new ApiError(404, 'BOOK_NOT_FOUND', 'Buku tidak ditemukan');
  const [r] = await db.query('UPDATE books SET stock = stock + ? WHERE id = ? AND stock + ? >= 0', [qc, req.params.bookId, qc]);
  if (r.affectedRows === 0) {
    const [rows] = await db.query('SELECT id FROM books WHERE id = ?', [req.params.bookId]);
    if (!rows[0]) throw new ApiError(404, 'BOOK_NOT_FOUND', 'Buku tidak ditemukan');
    throw new ApiError(409, 'OUT_OF_STOCK', 'Stok buku tidak mencukupi');
  }
  const [[row]] = await db.query('SELECT stock FROM books WHERE id = ?', [req.params.bookId]);
  ok(res, 201, 'Stok diperbarui', { bookId: Number(req.params.bookId), availableQty: row.stock });
});

module.exports = router;
