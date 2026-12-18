-- Get The Book - skema database (MySQL / MariaDB)
-- Dijalankan oleh: npm run db:setup  (menghapus & membuat ulang semua tabel)

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS error_logs;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS library_loans;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS loans;
DROP TABLE IF EXISTS books;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- Milik UserService
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('peminjam','admin') NOT NULL DEFAULT 'peminjam',
  membership_status ENUM('verified','unverified') NOT NULL DEFAULT 'unverified',
  account_status ENUM('active','suspended') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Milik BookCatalogService. id = ID buku angka (BUKAN ISBN; kode tampil "B002" dibentuk di API); satu judul boleh punya beberapa ID.
CREATE TABLE books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  isbn VARCHAR(25),
  title VARCHAR(150) NOT NULL,
  author VARCHAR(100) NOT NULL,
  publisher VARCHAR(100),
  publish_year SMALLINT,
  genre VARCHAR(50) NOT NULL,
  language VARCHAR(30) NOT NULL,
  synopsis TEXT,
  stock INT NOT NULL DEFAULT 0,
  cover_url VARCHAR(255) NULL,
  CONSTRAINT chk_stock CHECK (stock >= 0),
  INDEX idx_books_title (title)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Milik LoanService
CREATE TABLE loans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL,
  user_id INT NOT NULL,
  status ENUM('Pending','Dipinjam','Ditolak','Dibatalkan','Dikembalikan','Terlambat','Diperpanjang')
    NOT NULL DEFAULT 'Pending',
  submission_date DATETIME NOT NULL,
  borrow_date DATE NULL,
  due_date DATE NULL,
  return_date DATE NULL,
  verified_at DATETIME NULL,
  extend_count TINYINT NOT NULL DEFAULT 0,
  -- Pagar idempotensi (UC Peminjaman FR-22): satu peminjam hanya boleh punya satu transaksi aktif per buku.
  -- Kolom ini NULL untuk transaksi selesai, sehingga UNIQUE hanya berlaku pada transaksi aktif.
  active_key VARCHAR(30) GENERATED ALWAYS AS (
    CASE WHEN status IN ('Pending','Dipinjam','Diperpanjang','Terlambat') THEN CONCAT(user_id, '-', book_id) END
  ) STORED,
  UNIQUE KEY uq_loans_active (active_key),
  FOREIGN KEY (book_id) REFERENCES books(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_loans_user_status (user_id, status),
  INDEX idx_loans_book_status (book_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Milik LibraryService: catatan peminjaman aktif per peminjam (ditulis saat ajuan disetujui)
CREATE TABLE library_loans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  book_id INT NOT NULL,
  loan_id INT NOT NULL UNIQUE,
  status ENUM('active','returned') NOT NULL DEFAULT 'active',
  recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (book_id) REFERENCES books(id),
  FOREIGN KEY (loan_id) REFERENCES loans(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Review dibaca BookCatalogService (hanya tampil, tulis review bukan bagian modul ini)
CREATE TABLE reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL,
  user_id INT NOT NULL,
  rating TINYINT NOT NULL,
  comment TEXT,
  status ENUM('Dipublikasikan','Dilaporkan','Disembunyikan') NOT NULL DEFAULT 'Dipublikasikan',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_id) REFERENCES books(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT chk_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Milik NotificationService (utility). resolved = ajuan sudah diproses/dibatalkan.
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  loan_id INT NOT NULL,
  user_name VARCHAR(100) NOT NULL,
  book_title VARCHAR(150) NOT NULL,
  status VARCHAR(20) NOT NULL,
  submission_date DATETIME NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  resolved TINYINT(1) NOT NULL DEFAULT 0,
  -- Status pengiriman per transaksi (UC Notifikasi FR-03) dan jumlah percobaan kirim (FR-04)
  delivery_status ENUM('Terkirim','Terkirim ulang') NOT NULL DEFAULT 'Terkirim',
  attempts TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_loan (loan_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Milik LogService (utility): jejak audit transaksi (siapa, kapan, dari perangkat apa)
CREATE TABLE audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  loan_id INT NULL,
  user_id INT NULL,
  action VARCHAR(30) NOT NULL,
  detail VARCHAR(200) NULL,
  source_ip VARCHAR(64) NULL,
  device VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_loan (loan_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Milik LogService (utility): kegagalan penyimpanan/pengambilan transaksi dan kegagalan lain di server
CREATE TABLE error_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  operation VARCHAR(60) NOT NULL,
  loan_id INT NULL,
  message VARCHAR(300) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
