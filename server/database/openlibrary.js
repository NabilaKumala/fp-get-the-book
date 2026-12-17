// Mengambil data buku dari Open Library (https://openlibrary.org/dev/docs/api/search).
//
//   npm run db:setup:ol                          -> db:setup + langsung ambil sampul dari Open Library
//   npm run db:openlibrary                       -> lengkapi buku yang sudah ada (sampul, ISBN, penerbit, tahun, sinopsis)
//   npm run db:openlibrary -- --add "fantasy" --genre Fantasi --limit 10
//                                                -> tambah buku baru dari hasil pencarian (stok 3)
//
// Data lama TIDAK dihapus. Hanya kolom kosong / sinopsis dummy / sampul yang diisi.
// Perlu internet. Sampul tidak diunduh: yang disimpan hanya URL covers.openlibrary.org,
// browser memuatnya langsung.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const mysql = require('mysql2/promise');

const OL = process.env.OPENLIBRARY_URL || 'https://openlibrary.org';
const HEADERS = { 'User-Agent': 'GetTheBook-student-project (tugas kuliah)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FIELDS = 'key,title,author_name,cover_i,first_publish_year,isbn,publisher,language';

const coverUrl = (coverId) => `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;

async function getJson(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} dari ${url}`);
  return res.json();
}

async function search(params) {
  const qs = new URLSearchParams({ ...params, fields: FIELDS });
  const data = await getJson(`${OL}/search.json?${qs}`);
  return data.docs || [];
}

async function description(workKey) {
  try {
    const w = await getJson(`${OL}${workKey}.json`);
    const d = typeof w.description === 'string' ? w.description : w.description?.value;
    return d ? d.replace(/\r?\n+/g, ' ').replace(/\s*\(\[source\].*$/i, '').trim().slice(0, 1500) : null;
  } catch {
    return null;
  }
}

const pick = (arr, pred) => (arr || []).find(pred);
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};

async function enrich(conn) {
  const [books] = await conn.query('SELECT id,title,author,isbn,publisher,publish_year,synopsis,cover_url FROM books ORDER BY id');
  let found = 0;
  for (const b of books) {
    try {
      const title = b.title.split(':')[0];
      let docs = await search({ title, author: b.author, limit: 5 });
      if (!docs.length) docs = await search({ title, limit: 5 }); // penulis dummy -> cari judul saja
      const doc = docs.find((d) => d.cover_i) || docs[0];
      if (!doc) { console.log(`  -  [${b.id}] ${b.title}: tidak ditemukan`); await sleep(400); continue; }

      const sets = {};
      if (doc.cover_i) sets.cover_url = coverUrl(doc.cover_i);
      if (!b.isbn) { const isbn = pick(doc.isbn, (x) => x.length === 13); if (isbn) sets.isbn = isbn; }
      if (!b.publisher && doc.publisher?.[0]) sets.publisher = doc.publisher[0].slice(0, 100);
      if (!b.publish_year && doc.first_publish_year) sets.publish_year = doc.first_publish_year;
      if ((!b.synopsis || /dummy/i.test(b.synopsis)) && doc.key) {
        const d = await description(doc.key);
        if (d) sets.synopsis = d;
      }
      if (Object.keys(sets).length) {
        await conn.query('UPDATE books SET ? WHERE id = ?', [sets, b.id]);
        found++;
      }
      console.log(`  ok [${b.id}] ${b.title}: ${Object.keys(sets).join(', ') || 'tidak ada perubahan'}`);
    } catch (e) {
      console.log(`  !  [${b.id}] ${b.title}: ${e.message}`);
    }
    await sleep(400); // sopan ke server Open Library
  }
  console.log(`Selesai. ${found}/${books.length} buku diperbarui.`);
}

async function add(conn, query) {
  const genre = arg('genre') || 'Umum';
  const limit = Math.min(Number(arg('limit')) || 10, 30);
  const docs = (await search({ q: query, limit: limit * 3, language: 'eng' }))
    .filter((d) => d.cover_i && d.title && d.author_name?.[0]);
  let added = 0;
  for (const d of docs) {
    if (added >= limit) break;
    const [dup] = await conn.query('SELECT id FROM books WHERE title = ? AND author = ?', [d.title.slice(0, 150), d.author_name[0].slice(0, 100)]);
    if (dup.length) continue;
    const synopsis = (await description(d.key)) || `Buku "${d.title}" oleh ${d.author_name[0]}.`;
    await conn.query('INSERT INTO books SET ?', [{
      isbn: pick(d.isbn, (x) => x.length === 13) || null,
      title: d.title.slice(0, 150),
      author: d.author_name[0].slice(0, 100),
      publisher: d.publisher?.[0]?.slice(0, 100) || null,
      publish_year: d.first_publish_year || null,
      genre,
      language: 'Inggris',
      synopsis,
      stock: 3,
      cover_url: coverUrl(d.cover_i),
    }]);
    added++;
    console.log(`  +  ${d.title} - ${d.author_name[0]}`);
    await sleep(400);
  }
  console.log(`Selesai. ${added} buku baru ditambahkan (genre "${genre}", stok 3).`);
}

module.exports = { enrich, add };

if (require.main === module) {
  (async () => {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST, port: process.env.DB_PORT,
      user: process.env.DB_USER, password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || 'fp_db',
    });
    try {
      const q = arg('add');
      if (q) await add(conn, q); else await enrich(conn);
    } finally {
      await conn.end();
    }
  })().catch((e) => {
    console.error('Gagal mengambil data Open Library:', e.message);
    process.exit(1);
  });
}
