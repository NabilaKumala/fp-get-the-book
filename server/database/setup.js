// npm run db:setup  -> membuat database (jika belum ada), membuat ulang tabel, mengisi data dummy.
// PERINGATAN: semua data di tabel proyek ini akan dihapus & diganti data dummy.
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const mysql = require('mysql2/promise');
const seed = require('./seed');

(async () => {
  const name = process.env.DB_NAME || 'fp_db';
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error('DB_NAME hanya boleh huruf, angka, dan underscore');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.changeUser({ database: name });
  await conn.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  await seed(conn);
  if (process.argv.includes('--openlibrary')) {
    console.log('Mengambil sampul & data buku dari Open Library (butuh internet)...');
    try { await require('./openlibrary').enrich(conn); } catch (e) { console.log('Open Library dilewati:', e.message); }
  }
  await conn.end();
  console.log(`Database "${name}" siap (skema + data dummy).`);
  console.log('Akun demo -> admin / admin123 ; rani, nadia, ayu (member), rizky (suspended), dewi (belum verifikasi) / password123');
})().catch((e) => {
  console.error('Setup database gagal:', e.code || '', e.message);
  process.exit(1);
});
