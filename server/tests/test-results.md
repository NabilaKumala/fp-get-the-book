# Hasil Pengujian API Get The Book

Dijalankan: 18/12/2026, 14.58.25 | Total: 63 | Lulus: 63 | Gagal: 0

| No | Skenario Uji | Request | Expected Status Code | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| 1 | Login dengan kredensial benar | POST /auth/login | 200 | Token JWT dikembalikan | 200 - Login berhasil | PASS |
| 2 | Login dengan password salah | POST /auth/login | 401 | Ditolak: INVALID_CREDENTIALS | 401 - Email/username atau password salah | PASS |
| 3 | Search + filter katalog | GET /books?q=atom&genre=Self-development&availability=available | 200 | Hanya Atomic Habits | 200 - Daftar buku | PASS |
| 4 | Login akun suspended | POST /auth/login | 403 | ACCOUNT_SUSPENDED | 403 - Akunmu disuspend karena ada buku yang terlambat dikembalikan. Kembalikan bukunya, lalu minta admin perpustakaan membuka akunmu. | PASS |
| 5 | Login admin lewat halaman peminjam | POST /auth/login (role=peminjam) | 403 | ROLE_MISMATCH | 403 - Akun ini adalah akun admin. Gunakan halaman login admin. | PASS |
| 6 | Login peminjam lewat halaman admin | POST /auth/login (role=admin) | 403 | ROLE_MISMATCH | 403 - Akun ini bukan akun admin. Gunakan halaman login peminjam. | PASS |
| 7 | Login admin lewat halaman admin | POST /auth/login (role=admin) | 200 | Token admin | 200 - Login berhasil | PASS |
| 8 | Katalog tanpa token | GET /books | 401 | Ditolak: UNAUTHORIZED | 401 - Silakan login terlebih dahulu | PASS |
| 9 | Ajukan peminjaman buku valid (member, stok ada) | POST /loan-requests | 201 | Ajuan tersimpan, status Pending | 201 - Ajuan peminjaman berhasil dicatat. Silakan tunggu verifikasi admin | PASS |
| 10 | Notifikasi admin tercatat untuk ajuan baru | GET /notifications | 200 | Ajuan baru ada di daftar notifikasi | 200 - Daftar notifikasi | PASS |
| 11 | Stok tidak berkurang saat baru diajukan | GET /books/6/availability | 200 | Stok tetap 6 | 200 - Ketersediaan buku | PASS |
| 12 | Ajukan buku yang sama (duplikat aktif) | POST /loan-requests | 409 | DUPLICATE_ACTIVE_LOAN | 409 - Kamu masih memiliki ajuan atau peminjaman aktif untuk buku ini | PASS |
| 13 | Ajukan buku dengan stok 0 | POST /loan-requests | 409 | BOOK_UNAVAILABLE | 409 - Buku tidak tersedia untuk dipinjam | PASS |
| 14 | Akun belum terverifikasi member | POST /loan-requests | 403 | NOT_VERIFIED | 403 - Akun belum terverifikasi sebagai member. Silakan mendaftar membership terlebih dahulu | PASS |
| 15 | Akun suspended karena terlambat | POST /loan-requests | 403 | ACCOUNT_SUSPENDED | 403 - Akun sedang disuspend karena keterlambatan. Silakan hubungi admin | PASS |
| 16 | Buku tidak ditemukan | POST /loan-requests | 404 | BOOK_NOT_FOUND | 404 - Buku tidak ditemukan | PASS |
| 17 | bookId tidak dikirim | POST /loan-requests | 400 | VALIDATION_ERROR | 400 - bookId wajib diisi (angka) | PASS |
| 18 | Mengajukan atas nama pengguna lain | POST /loan-requests | 403 | FORBIDDEN | 403 - Anda hanya dapat mengajukan peminjaman atas nama sendiri | PASS |
| 19 | Tanpa login | POST /loan-requests | 401 | UNAUTHORIZED | 401 - Silakan login terlebih dahulu | PASS |
| 20 | Cek kelayakan (untuk popup) - tidak layak | POST /loan-requests/eligibility | 200 | eligible=false (stok 0) | 200 - Buku tidak tersedia untuk dipinjam | PASS |
| 21 | Peminjam mencoba memverifikasi ajuan | POST /loan-verifications | 403 | FORBIDDEN | 403 - Anda tidak memiliki akses ke fitur ini | PASS |
| 22 | Admin menyetujui ajuan | POST /loan-verifications | 200 | Status Dipinjam, jatuh tempo +7 hari | 200 - Peminjaman buku berhasil diverifikasi | PASS |
| 23 | Stok berkurang 1 setelah disetujui | GET /books/6/availability | 200 | Stok 5 | 200 - Ketersediaan buku | PASS |
| 24 | Buku muncul di Library peminjam (Sedang dipinjam) | GET /loans?tab=active | 200 | Ada loan Dipinjam B006 | 200 - Daftar peminjaman | PASS |
| 25 | Catatan LibraryService tersimpan | GET /borrower-libraries/:userId/loans | 200 | Loan tercatat active | 200 - Library peminjam | PASS |
| 26 | Verifikasi ulang ajuan yang sama | POST /loan-verifications | 409 | ALREADY_PROCESSED | 409 - Ajuan sudah diproses (status: Dipinjam) | PASS |
| 27 | Verifikasi ajuan yang tidak ada | POST /loan-verifications | 404 | LOAN_NOT_FOUND | 404 - Data peminjaman tidak ditemukan | PASS |
| 28 | Setujui ajuan saat stok habis -> kompensasi | POST /loan-verifications | 409 | OUT_OF_STOCK, status kembali Pending | 409 - Stok buku habis, ajuan belum dapat disetujui | PASS |
| 29 | Status kembali Pending setelah rollback | GET /loans/:id | 200 | Status Pending, tanpa tanggal pinjam | 200 - Detail peminjaman | PASS |
| 30 | Admin menolak ajuan | POST /loan-verifications | 200 | Status Ditolak | 200 - Ajuan peminjaman ditolak | PASS |
| 31 | Peminjam membatalkan ajuan Pending | DELETE /loan-requests/:loanId | 200 | Status Dibatalkan | 200 - Ajuan peminjaman dibatalkan | PASS |
| 32 | Ajuan dibatalkan masuk tab Riwayat | GET /loans?tab=history | 200 | Ada status Dibatalkan | 200 - Daftar peminjaman | PASS |
| 33 | Batalkan ajuan yang sudah disetujui | DELETE /loan-requests/:loanId | 409 | CANCEL_NOT_ALLOWED | 409 - Ajuan tidak dapat dibatalkan karena sudah diproses admin | PASS |
| 34 | Batalkan ajuan milik orang lain | DELETE /loan-requests/:loanId | 403 | FORBIDDEN | 403 - Anda hanya dapat membatalkan ajuan milik sendiri | PASS |
| 35 | Batalkan ajuan yang tidak ada | DELETE /loan-requests/:loanId | 404 | LOAN_NOT_FOUND | 404 - Data peminjaman tidak ditemukan | PASS |
| 36 | Perpanjang peminjaman (pertama) | PUT /loans/:loanId/extension | 200 | Status Diperpanjang, jatuh tempo +7 hari | 200 - Peminjaman berhasil diperpanjang | PASS |
| 37 | Perpanjang untuk kedua kalinya | PUT /loans/:loanId/extension | 409 | EXTENSION_NOT_ALLOWED | 409 - Perpanjangan hanya dapat dilakukan satu kali untuk setiap peminjaman | PASS |
| 38 | Admin melihat tab Ajuan Peminjaman | GET /loans?tab=requests | 200 | Hanya status Pending | 200 - Daftar peminjaman | PASS |
| 39 | Admin: filter + sort tabel monitoring | GET /loans?status=Dipinjam,Terlambat&sort=dueDate&order=asc | 200 | Terurut jatuh tempo naik | 200 - Daftar peminjaman | PASS |
| 40 | Peminjam hanya melihat data miliknya | GET /loans?tab=all | 200 | Semua baris milik Rani | 200 - Daftar peminjaman | PASS |
| 41 | Peminjam mengakses halaman admin (dashboard) | GET /dashboard | 403 | FORBIDDEN | 403 - Anda tidak memiliki akses ke fitur ini | PASS |
| 42 | Admin membuka dashboard | GET /dashboard | 200 | Ringkasan, status, top buku, transaksi terbaru | 200 - Data dashboard | PASS |
| 43 | Deteksi otomatis Terlambat saat daftar dimuat | GET /loans?tab=all | 200 | Status Terlambat | 200 - Daftar peminjaman | PASS |
| 44 | Akun peminjam otomatis suspended | GET /users/:id/membership | 200 | accountStatus = suspended | 200 - Status membership | PASS |
| 45 | Peminjam suspended tidak bisa mengajukan baru | POST /loan-requests | 403 | ACCOUNT_SUSPENDED | 403 - Akun sedang disuspend karena keterlambatan. Silakan hubungi admin | PASS |
| 46 | Ajuan Pending milik akun yang di-suspend dibatalkan otomatis | GET /loans?userId=:nadia&status=Pending | 200 | Tidak ada Pending tersisa | 200 - Daftar peminjaman | PASS |
| 47 | Admin menyetujui ajuan milik akun suspended | POST /loan-verifications | 409 | ACCOUNT_SUSPENDED | 409 - Peminjam sedang di-suspend karena terlambat, ajuan tidak dapat disetujui | PASS |
| 48 | Admin melihat daftar peminjam | GET /users | 200 | Ada akun suspended dengan overdueCount >= 1 | 200 - Daftar peminjam | PASS |
| 49 | Peminjam mengakses daftar pengguna | GET /users | 403 | FORBIDDEN | 403 - Anda tidak memiliki akses ke fitur ini | PASS |
| 50 | Buka akun saat masih ada buku terlambat | POST /account-reactivations | 409 | HAS_OVERDUE_LOAN | 409 - Akun belum dapat dibuka: masih ada 1 buku terlambat yang belum dikembalikan | PASS |
| 51 | Peminjam membuka akunnya sendiri | POST /account-reactivations | 403 | FORBIDDEN | 403 - Anda tidak memiliki akses ke fitur ini | PASS |
| 52 | Admin menandai buku terlambat dikembalikan | POST /loan-returns | 200 | remainingOverdue = 0, akun masih suspended | 200 - Buku ditandai sudah dikembalikan | PASS |
| 53 | Admin membuka kembali akun | POST /account-reactivations | 200 | accountStatus = active | 200 - Akun peminjam berhasil dibuka kembali | PASS |
| 54 | Akun yang sudah dibuka bisa login lagi | POST /auth/login | 200 | Token dikembalikan | 200 - Login berhasil | PASS |
| 55 | Akun aktif kembali bisa mengajukan peminjaman | POST /loan-requests | 201 | Ajuan dibuat | 201 - Ajuan peminjaman berhasil dicatat. Silakan tunggu verifikasi admin | PASS |
| 56 | 5 klik "Pinjam" bersamaan -> hanya 1 transaksi tercatat | POST /loan-requests x5 (paralel) | 201 | 1 respons 201, sisanya 409 DUPLICATE_ACTIVE_LOAN | 201 - Ajuan peminjaman berhasil dicatat. Silakan tunggu verifikasi admin | PASS |
| 57 | Respons ajuan memuat kode transaksi & batas pengembalian | POST /loan-requests | 201 | trxCode TRX..., loanDays = 7 | 201 - Ajuan peminjaman berhasil dicatat. Silakan tunggu verifikasi admin | PASS |
| 58 | Audit log mencatat ajuan (user, waktu, perangkat) | GET /logs/audit?loanId= | 200 | Ada aksi REQUEST dengan device terisi | 200 - Audit log transaksi | PASS |
| 59 | Peminjam tidak boleh membaca audit log | GET /logs/audit | 403 | FORBIDDEN | 403 - Anda tidak memiliki akses ke fitur ini | PASS |
| 60 | Admin membaca log error | GET /logs/errors | 200 | Daftar log (boleh kosong) | 200 - Log error | PASS |
| 61 | Notifikasi mencatat status pengiriman | GET /notifications | 200 | Setiap item punya deliveryStatus = Terkirim | 200 - Daftar notifikasi | PASS |
| 62 | Ayu membatalkan ajuan uji | DELETE /loan-requests/:id | 200 | Dibatalkan | 200 - Ajuan peminjaman dibatalkan | PASS |
| 63 | Setelah dibatalkan, buku yang sama boleh diajukan lagi | POST /loan-requests | 201 | Ajuan baru dibuat | 201 - Ajuan peminjaman berhasil dicatat. Silakan tunggu verifikasi admin | PASS |
