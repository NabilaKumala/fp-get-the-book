const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// Menerima 'YYYY-MM-DD' atau 'YYYY-MM-DD HH:mm:ss' (tanpa konversi zona waktu).
export function fmtDate(s) {
  if (!s) return '-';
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function fmtDateTime(s) {
  if (!s) return '-';
  return `${fmtDate(s)}, ${String(s).slice(11, 16)}`;
}

export const trxCode = (id) => 'TRX' + String(id).padStart(5, '0');

// Label sisa waktu pinjam + nada warna (late | warn | '')
export function remaining(loan) {
  const d = loan.remainingDays;
  if (d === null || d === undefined) return { text: '-', tone: '' };
  if (d < 0) return { text: `Terlambat ${-d} hari`, tone: 'late' };
  if (d === 0) return { text: 'Jatuh tempo hari ini', tone: 'warn' };
  return { text: `Sisa ${d} hari`, tone: d <= 2 ? 'warn' : '' };
}

export const ACTIVE_STATUSES = ['Pending', 'Dipinjam', 'Diperpanjang', 'Terlambat'];

// Catatan satu baris di kartu Library / halaman detail transaksi
export function loanNote(l) {
  const d = l.remainingDays;
  if (l.status === 'Pending') return 'Silakan tunggu admin memverifikasi ajuanmu.';
  if (l.status === 'Terlambat') return 'Buku sudah lewat jatuh tempo. Akunmu disuspend sampai buku dikembalikan dan admin membukanya kembali.';
  if (['Dipinjam', 'Diperpanjang'].includes(l.status) && d !== null && d !== undefined) {
    if (d === 0) return 'Hari ini batas peminjaman. Segera kembalikan agar akunmu tidak disuspend.';
    return d <= 2 ? `Batas peminjaman ${d} hari lagi. Segera kembalikan agar akunmu tidak disuspend.` : `Batas peminjaman ${d} hari lagi.`;
  }
  return null;
}
