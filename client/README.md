# Get The Book - Client (React)

Aplikasi web peminjaman buku. Memanggil REST API di folder `server`.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:5173
```

Backend harus sudah jalan di port 3000 (lihat `server/README.md`).

## Konfigurasi

Salin `.env.example` menjadi `.env` bila perlu.

| Variabel | Fungsi |
|---|---|
| `VITE_API_URL` | Alamat API. Default: `http://<hostname saat ini>:3000/api/v1` |

Jika client dibuka lewat IP jaringan (mis. `http://192.168.1.5:5173` dari device lain),
tambahkan origin itu ke `CLIENT_ORIGIN` di `server/.env`, lalu restart server.

Font (Newsreader dan Instrument Sans) dimuat dari Google Fonts, jadi perlu internet.
Tanpa internet tampilan tetap jalan dengan font cadangan.

## Halaman

| Rute | Peran | Isi |
|---|---|---|
| `/` | publik | Landing page |
| `/pilih-role` | publik | Pilih Admin / Peminjam |
| `/login/admin`, `/login/peminjam` | publik | Login per role (role tidak cocok ditolak) |
| `/katalog` | semua | Katalog: search, filter (dropdown), sort |
| `/books/:bookId` | semua | Detail buku, tombol Pinjam (peminjam saja) |
| `/library` | peminjam | Sedang dipinjam / Riwayat, batalkan ajuan |
| `/profil` | semua | Profil, status member, tombol Daftar member (nonaktif), Keluar |
| `/admin/dashboard` | admin | Ringkasan peminjaman |
| `/admin/monitoring` | admin | Tabel monitoring, setujui / tolak / tandai kembali, ekspor CSV |
| `/admin/pengguna` | admin | Daftar peminjam, buka kembali akun suspended |

Menu samping bisa dibuka/ditutup (ikon di kiri atas).

## Build

```bash
npm run build      # hasil di dist/
```
