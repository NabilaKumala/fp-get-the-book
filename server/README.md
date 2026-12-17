# Get The Book - Backend (modul Peminjaman Buku & Verifikasi Ajuan)

REST API Node.js + Express + MySQL/MariaDB dengan arsitektur SOA
(Task service -> Microservice -> Entity service -> Utility service).

## Menjalankan di komputer lain

Prasyarat: Node.js LTS, MySQL/MariaDB (mis. XAMPP, start MySQL).

```bash
cd server
npm install
cp .env.example .env        # Windows CMD: copy .env.example .env
# isi .env: JWT_SECRET & INTERNAL_KEY (string acak bebas), sesuaikan DB_PORT (3306 / 3307)
npm run db:setup            # buat database + tabel + data dummy (MENGHAPUS tabel proyek ini di DB_NAME!)
npm run dev                 # server di http://localhost:3000/api/v1
```

Cek: buka `http://localhost:3000/api/v1/health` -> `{"success":true,...}`.

## Akun demo

| Akun | Password | Keterangan |
|---|---|---|
| `admin` | `admin123` | Admin |
| `rani` | `password123` | Peminjam, member terverifikasi (punya 1 ajuan Pending & 1 pinjaman aktif) |
| `nadia`, `ayu` | `password123` | Peminjam, member terverifikasi |
| `rizky` | `password123` | Peminjam **suspended** (terlambat) |
| `dewi` | `password123` | Peminjam **belum terverifikasi** member |

Satu judul + bahasa = satu ID buku (stok = jumlah eksemplar). Buku ID 1 (B001, Laskar Pelangi) dan ID 4 (B004, Wicked) stoknya 0 -> skenario "buku tidak tersedia".

## Pengujian otomatis

```bash
npm run db:setup     # reset data (tes mengubah data)
npm run dev          # terminal 1
npm test             # terminal 2 -> hasil juga ditulis ke tests/test-results.md
```

## Endpoint (prefix `/api/v1`)

Format sukses `{success:true, message, data}`, gagal `{success:false, code, message}`.
Kecuali `/auth/login` dan `/health`, semua butuh header `Authorization: Bearer <token>`.

| Layer | Method | Endpoint | Role | Status code |
|---|---|---|---|---|
| - | POST | `/auth/login` | publik | 200, 400, 401 |
| Task: RequestLoan | POST | `/loan-requests/eligibility` | peminjam | 200, 400, 404 |
| Task: RequestLoan | POST | `/loan-requests` | peminjam | 201, 400, 403, 404, 409, 500 |
| Task: CancelLoan | DELETE | `/loan-requests/:loanId` | peminjam | 200, 403, 404, 409, 500 |
| Task: VerifyLoan | POST | `/loan-verifications` (`decision`: approve/reject) | admin | 200, 404, 409, 500 |
| Task: ReturnLoan (tambahan) | POST | `/loan-returns` | admin | 200, 404, 409 |
| Task: Dashboard | GET | `/dashboard` | admin | 200, 500 |
| Microservice | POST | `/eligibility-checks` | antar-service | 200, 400 |
| Entity: Book | GET | `/books?q=&genre=&language=&availability=&sort=` | login | 200 |
| Entity: Book | GET | `/books/filters`, `/books/:bookId`, `/books/:bookId/availability`, `/books/:bookId/reviews` | login | 200, 404 |
| Entity: Book | POST | `/books/:bookId/stock-adjustments` | antar-service | 201, 400, 404, 409 |
| Entity: User | GET | `/users/:userId/membership` | self/admin | 200, 404 |
| Entity: User | PUT | `/users/:userId/account-status` | antar-service | 200, 404 |
| Entity: Loan | GET | `/loans?tab=all\|requests\|active\|history&status=&q=&sort=&order=` | admin / peminjam (data sendiri) | 200 |
| Entity: Loan | GET | `/loans/:loanId`, `/loans/export` (CSV), `/loans/stats` | sesuai role | 200, 404 |
| Entity: Loan | POST | `/loans` | antar-service | 201, 400 |
| Entity: Loan | PUT | `/loans/:loanId/status` | antar-service | 200, 404, 409 |
| Entity: Loan | PUT | `/loans/:loanId/extension` (perpanjang) | peminjam | 200, 403, 404, 409 |
| Entity: Library | POST/PUT/GET | `/borrower-libraries/:userId/loans` | antar-service / self | 201, 200 |
| Utility: Notification | POST | `/notifications` | antar-service | 201, 400 |
| Utility: Notification | GET | `/notifications?afterId=` | admin | 200 |
| Utility: Notification | PUT | `/notifications/read`, `/notifications/resolve` | admin / antar-service | 200 |

"Antar-service" = hanya bisa dipanggil server sendiri (header `x-internal-key`), bukan oleh browser.

## Aturan bisnis yang diterapkan

- Status: Pending, Dipinjam, Ditolak, Dibatalkan, Dikembalikan, Terlambat, Diperpanjang.
- Durasi pinjam `LOAN_DAYS` (7 hari) dihitung saat admin menyetujui. Hari libur perpustakaan belum diperhitungkan.
- Stok berkurang saat **disetujui**, bukan saat diajukan. Pengurangan stok atomik (tidak bisa minus).
- Ajuan buku yang sama ditolak jika masih ada ajuan/peminjaman aktif untuk ID buku itu.
- Terlambat terdeteksi otomatis (saat server start, tiap 10 menit, dan setiap daftar peminjaman dimuat); akun peminjam otomatis `suspended`.
- Perpanjang: langsung oleh peminjam, hanya status Dipinjam, sebelum jatuh tempo, maksimal 1x, +`EXTEND_DAYS` (7) hari.
- Kegagalan di tengah verifikasi (stok habis / gagal catat library) dibatalkan dengan langkah kompensasi sehingga data tetap konsisten.

## Mengetes keterlambatan manual

```sql
UPDATE loans SET due_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY) WHERE id = 11;
```
lalu muat daftar peminjaman -> status menjadi Terlambat dan akun peminjam menjadi suspended.


## Data buku & sampul dari Open Library (opsional, perlu internet)

```bash
npm run db:setup:ol                       # db:setup + isi sampul/ISBN/penerbit/sinopsis dari openlibrary.org
npm run db:openlibrary                    # lengkapi buku yang sudah ada tanpa menghapus data
npm run db:openlibrary -- --add "fantasy" --genre Fantasi --limit 10   # tambah buku baru (stok 3)
```

Hanya URL sampul (`covers.openlibrary.org`) yang disimpan di kolom `cover_url`; gambar dimuat browser.
Jika sampul tidak ada / offline, client memakai sampul kain bawaan.

## Aturan akun suspended

- Terlambat -> akun otomatis `suspended`, ajuan Pending miliknya dibatalkan otomatis.
- Admin tidak bisa menyetujui ajuan milik akun suspended (409 `ACCOUNT_SUSPENDED`).
- Akun dibuka kembali admin lewat `POST /account-reactivations {userId}`, hanya jika semua buku terlambat sudah dikembalikan (409 `HAS_OVERDUE_LOAN`).
- `POST /auth/login` menerima `role` opsional (`admin` / `peminjam`); role tidak cocok -> 403 `ROLE_MISMATCH`.
- `GET /users` (admin): daftar peminjam + jumlah buku terlambat.

## Koleksi Postman

`postman/Get-The-Book.postman_collection.json` (42 request, 58 pengecekan; nama berakhiran SUCCESS atau FAIL = hasil yang diharapkan).
Dibuat oleh `node postman/build-collection.js`. Jalankan `npm run db:setup` sebelum tiap putaran.
