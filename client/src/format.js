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
