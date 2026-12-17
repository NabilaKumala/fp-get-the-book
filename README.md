# Get The Book - Peminjaman Buku (SOA)

Modul: ajukan peminjaman, batalkan ajuan, verifikasi admin (setujui/tolak), Library peminjam,
monitoring admin, dashboard, notifikasi, deteksi keterlambatan + suspend akun.

- `server/` : layanan REST (Node.js + Express + MySQL/MariaDB), arsitektur SOA (task, microservice, entity, utility service)
- `client/` : aplikasi web (React + Vite)

## Menjalankan (± 5 menit)

Prasyarat: Node.js 18+ dan MySQL/MariaDB yang sedang berjalan (mis. XAMPP).

```bash
# 1. Backend
cd server
npm install
copy .env.example .env      # Windows (macOS/Linux: cp .env.example .env). Sesuaikan DB_PORT / DB_PASSWORD bila perlu
npm run db:setup            # membuat database fp_db + data contoh (MENGHAPUS tabel proyek ini jika ada)
npm run dev                 # http://localhost:3000

# 2. Client (terminal kedua)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Opsional (perlu internet): `npm run db:setup:ol` di `server` untuk mengisi sampul buku dari Open Library.

## Akun demo

| Peran | Username | Password | Keterangan |
|---|---|---|---|
| Admin | `admin` | `admin123` | |
| Peminjam | `rani`, `nadia`, `ayu` | `password123` | member terverifikasi |
| Peminjam | `dewi` | `password123` | belum member (tidak bisa meminjam) |
| Peminjam | `rizky` | `password123` | disuspend karena terlambat (tidak bisa login) |

## Pengujian

- `cd server && npm test` : 55 tes API otomatis (hasil: `server/tests/test-results.md`)
- Postman / Thunder Client: import `server/postman/Get-The-Book.postman_collection.json`
  (jalankan `npm run db:setup` dan backend dulu, lalu run folder berurutan dari atas).
  Via terminal: `npx newman run server/postman/Get-The-Book.postman_collection.json`

## Jika dijalankan di komputer / jaringan lain

- Semua alamat memakai `localhost`/`127.0.0.1`; tidak perlu pengaturan jaringan.
- Client otomatis memanggil API di `http://<alamat yang dipakai membuka client>:3000`.
  Membuka client lewat IP jaringan (mis. `http://192.168.1.7:5173`) juga diizinkan oleh server
  untuk alamat jaringan lokal. Untuk origin lain, isi `CLIENT_ORIGIN` di `server/.env`.
- Port MySQL beda (mis. 3307)? Ubah `DB_PORT` di `server/.env`.
- Firewall Windows dapat memblokir akses dari perangkat lain ke port 3000 dan 5173.
