// Data dummy (use case poin 13: "Data tidak tersedia, buat dummy data").
// Tanggal memakai ekspresi relatif (hari ini +/- n) agar demo selalu valid.
const bcrypt = require('bcryptjs');

const hash = (p) => bcrypt.hashSync(p, 8);

module.exports = async function seed(conn) {
  // ---- users (id berurutan: 1 admin, 2 Rani, 3 Nadia, 4 Rizky, 5 Ayu, 6 Dewi)
  await conn.query(
    `INSERT INTO users (name,email,username,password_hash,role,membership_status,account_status) VALUES ?`,
    [[
      ['Admin Perpustakaan', 'admin@getthebook.test', 'admin', hash('admin123'), 'admin', 'verified', 'active'],
      ['Rani', 'rani@getthebook.test', 'rani', hash('password123'), 'peminjam', 'verified', 'active'],
      ['Nadia Omara', 'nadia@getthebook.test', 'nadia', hash('password123'), 'peminjam', 'verified', 'active'],
      ['Rizky Ananda', 'rizky@getthebook.test', 'rizky', hash('password123'), 'peminjam', 'verified', 'suspended'],
      ['Ayu Lestari', 'ayu@getthebook.test', 'ayu', hash('password123'), 'peminjam', 'verified', 'active'],
      ['Dewi Kartika', 'dewi@getthebook.test', 'dewi', hash('password123'), 'peminjam', 'unverified', 'active'],
    ]]
  );

  // ---- books (1 judul + bahasa = 1 ID; stok = jumlah eksemplar tersedia saat ini)
  const lorem = (t) => `Sinopsis dummy untuk buku "${t}". Ringkasan singkat isi buku ditampilkan di halaman detail.`;
  const books = [
    [1, '978-979-3062-79-2', 'Laskar Pelangi', 'Andrea Hirata', 'Bentang Pustaka', 2005, 'Novel', 'Bahasa Indonesia', 0],
    [2, '978-0-7352-1129-2', 'Atomic Habits', 'James Clear', 'Avery', 2018, 'Self-development', 'Bahasa Inggris', 15],
    [3, '978-602-424-694-5', 'Laut Bercerita', 'Leila S. Chudori', 'KPG', 2017, 'Fiksi Sejarah', 'Bahasa Indonesia', 4],
    [4, '978-0-06-198489-0', 'Wicked: The Life and Times of the Wicked Witch of the West', 'Gregory Maguire', 'Regan Books', 1995, 'Novel', 'Bahasa Inggris', 0],
    [5, '978-979-97312-3-4', 'Bumi Manusia', 'Pramoedya Ananta Toer', 'Hasta Mitra', 1980, 'Fiksi Sejarah', 'Bahasa Indonesia', 3],
    [6, '978-602-412-518-9', 'Filosofi Teras', 'Henry Manampiring', 'Kompas', 2018, 'Filsafat', 'Bahasa Indonesia', 6],
    [7, '978-1-59327-378-9', 'Hello, World!', 'Warren Sande', 'Manning', 2009, 'Teknologi', 'Bahasa Inggris', 3],
    [8, '978-0-14-143951-8', 'Pride and Prejudice', 'Jane Austen', 'Penguin Classics', 1813, 'Novel', 'Bahasa Inggris', 5],
    [9, '978-602-000-014-1', 'Cantik Itu Luka', 'Eka Kurniawan', 'Gramedia', 2002, 'Fiksi Sejarah', 'Bahasa Indonesia', 3],
  ].map((b) => [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], lorem(b[2]), b[8]]);
  books[1][8] = 'Panduan praktis untuk membangun kebiasaan baik dan menghilangkan kebiasaan buruk melalui perubahan-perubahan kecil yang dilakukan secara konsisten';
  await conn.query(
    `INSERT INTO books (id,isbn,title,author,publisher,publish_year,genre,language,synopsis,stock) VALUES ?`,
    [books]
  );

  // ---- loans (id berurutan 1..12; lihat komentar status)
  await conn.query(`
    INSERT INTO loans (book_id,user_id,status,submission_date,borrow_date,due_date,return_date,verified_at,extend_count) VALUES
    (1,3,'Dipinjam',   DATE_SUB(NOW(),INTERVAL 2 DAY),  DATE_SUB(CURDATE(),INTERVAL 2 DAY),  DATE_ADD(CURDATE(),INTERVAL 5 DAY),  NULL, DATE_SUB(NOW(),INTERVAL 2 DAY), 0),
    (8,4,'Terlambat',  DATE_SUB(NOW(),INTERVAL 15 DAY), DATE_SUB(CURDATE(),INTERVAL 14 DAY), DATE_SUB(CURDATE(),INTERVAL 7 DAY),  NULL, DATE_SUB(NOW(),INTERVAL 14 DAY), 0),
    (9,5,'Dikembalikan',DATE_SUB(NOW(),INTERVAL 20 DAY),DATE_SUB(CURDATE(),INTERVAL 19 DAY), DATE_SUB(CURDATE(),INTERVAL 12 DAY), DATE_SUB(CURDATE(),INTERVAL 13 DAY), DATE_SUB(NOW(),INTERVAL 19 DAY), 0),
    (2,2,'Pending',    DATE_SUB(NOW(),INTERVAL 1 HOUR), NULL, NULL, NULL, NULL, 0),
    (3,2,'Dipinjam',   DATE_SUB(NOW(),INTERVAL 3 DAY),  DATE_SUB(CURDATE(),INTERVAL 3 DAY),  DATE_ADD(CURDATE(),INTERVAL 4 DAY),  NULL, DATE_SUB(NOW(),INTERVAL 3 DAY), 0),
    (6,2,'Dikembalikan',DATE_SUB(NOW(),INTERVAL 31 DAY),DATE_SUB(CURDATE(),INTERVAL 30 DAY), DATE_SUB(CURDATE(),INTERVAL 23 DAY), DATE_SUB(CURDATE(),INTERVAL 25 DAY), DATE_SUB(NOW(),INTERVAL 30 DAY), 0),
    (5,2,'Dibatalkan', DATE_SUB(NOW(),INTERVAL 10 DAY), NULL, NULL, NULL, NULL, 0),
    (5,3,'Pending',    DATE_SUB(NOW(),INTERVAL 3 HOUR), NULL, NULL, NULL, NULL, 0),
    (3,5,'Pending',    DATE_SUB(NOW(),INTERVAL 2 HOUR), NULL, NULL, NULL, NULL, 0),
    (8,5,'Ditolak',    DATE_SUB(NOW(),INTERVAL 8 DAY),  NULL, NULL, NULL, DATE_SUB(NOW(),INTERVAL 7 DAY), 0),
    (9,3,'Dipinjam',   DATE_SUB(NOW(),INTERVAL 6 DAY),  DATE_SUB(CURDATE(),INTERVAL 6 DAY),  DATE_ADD(CURDATE(),INTERVAL 1 DAY),  NULL, DATE_SUB(NOW(),INTERVAL 6 DAY), 0),
    (4,5,'Pending',    DATE_SUB(NOW(),INTERVAL 30 MINUTE), NULL, NULL, NULL, NULL, 0)
  `);

  // ---- library (catatan peminjaman aktif/selesai yang sudah disetujui)
  await conn.query(`
    INSERT INTO library_loans (user_id,book_id,loan_id,status) VALUES
    (3,1,1,'active'),(4,8,2,'active'),(5,9,3,'returned'),
    (2,3,5,'active'),(2,6,6,'returned'),(3,9,11,'active')
  `);

  // ---- notifikasi untuk ajuan Pending (loan 4, 8, 9, 12)
  await conn.query(`
    INSERT INTO notifications (loan_id,user_name,book_title,status,submission_date) VALUES
    (4,'Rani','Atomic Habits','Pending',DATE_SUB(NOW(),INTERVAL 1 HOUR)),
    (8,'Nadia Omara','Bumi Manusia','Pending',DATE_SUB(NOW(),INTERVAL 3 HOUR)),
    (9,'Ayu Lestari','Laut Bercerita','Pending',DATE_SUB(NOW(),INTERVAL 2 HOUR)),
    (12,'Ayu Lestari','Wicked: The Life and Times of the Wicked Witch of the West','Pending',DATE_SUB(NOW(),INTERVAL 30 MINUTE))
  `);

  // ---- review (hanya tampil)
  await conn.query(
    `INSERT INTO reviews (book_id,user_id,rating,comment,created_at) VALUES ?`,
    [[
      [2, 5, 5, 'Buku ini sangat membantu membangun kebiasaan kecil yang konsisten. Penjelasannya praktis dan mudah diterapkan sehari-hari.', '2024-09-12 10:00:00'],
      [2, 3, 5, 'Saya mulai membaca buku ini setelah mendapat ragam saran brilian dari teman-teman. Buku ini bagai penawar rasa hampa yang saya alami.', '2024-09-16 19:30:00'],
      [2, 2, 4, 'Ringkas dan jelas, contoh-contohnya relevan.', '2024-10-02 08:15:00'],
      [2, 4, 5, 'Rekomendasi untuk siapa pun yang ingin berubah pelan-pelan.', '2024-10-20 21:00:00'],
      [3, 2, 5, 'Mengharukan dan sulit dilepaskan sampai halaman terakhir.', '2024-08-01 12:00:00'],
      [3, 5, 4, 'Ceritanya kuat, latar sejarahnya terasa nyata.', '2024-08-19 15:45:00'],
      [1, 3, 5, 'Klasik yang tak lekang oleh waktu.', '2024-07-11 09:00:00'],
      [6, 2, 4, 'Pengantar stoikisme yang ringan dibaca.', '2024-06-05 18:20:00'],
    ]]
  );
};
