import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { fmtDate } from '../../format';
import StatusBadge from '../../components/StatusBadge';

const BARS = [
  ['Pending', 'Menunggu verifikasi', 'var(--brass)'],
  ['Dipinjam', 'Sedang dipinjam', 'var(--green)'],
  ['AkanJatuhTempo', 'Akan jatuh tempo', '#B8662F'],
  ['Dikembalikan', 'Dikembalikan', '#5B6B78'],
  ['Terlambat', 'Terlambat', 'var(--oxblood)'],
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api('/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) {
    return (
      <div className="empty">
        <h2>Gagal menarik data</h2>
        <p>{error}</p>
        <button className="btn" onClick={load}>Coba lagi</button>
      </div>
    );
  }
  if (!data) return <p className="page-note">Memuat dashboard...</p>;

  const { summary: s, statusBreakdown: sb, topBooks, recentLoans } = data;
  const maxBar = Math.max(1, ...BARS.map(([k]) => sb[k]));

  return (
    <>
      <h1 className="page-title">Dashboard</h1>

      <section className="ledger" aria-label="Ringkasan">
        <div><p className="fig">{s.totalBooks}</p><p>Total buku</p></div>
        <div><p className="fig">{s.registeredUsers}</p><p>Peminjam terdaftar</p></div>
        <div><p className="fig">{s.activeLoans}</p><p>Peminjaman aktif</p></div>
        <div className={s.overdueLoans ? 'alert' : ''}><p className="fig">{s.overdueLoans}</p><p>Terlambat</p></div>
        <div className="hot">
          <p className="fig">{s.newRequests}</p>
          <p>Ajuan baru</p>
          {s.newRequests > 0 && <Link to="/admin/monitoring?tab=requests">Verifikasi sekarang</Link>}
        </div>
      </section>

      <div className="dash-grid">
        <section className="panel">
          <h2>Status peminjaman</h2>
          <ul className="bars">
            {BARS.map(([k, label, color]) => (
              <li key={k}>
                <span>{label}</span>
                <span className="bar"><span style={{ width: `${(sb[k] / maxBar) * 100}%`, background: color }} /></span>
                <strong>{sb[k]}</strong>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Buku paling sering dipinjam</h2>
          {topBooks.length === 0 ? <p className="muted">Belum ada data peminjaman.</p> : (
            <ol className="top">
              {topBooks.map((b) => (
                <li key={b.title}><span className="rank">{b.rank}</span><span>{b.title}</span><strong>{b.total}x</strong></li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Transaksi terbaru</h2>
          <Link to="/admin/monitoring">Lihat semua transaksi</Link>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>ID transaksi</th><th>Judul buku</th><th>Peminjam</th><th>Tanggal ajuan</th><th>Status</th></tr></thead>
            <tbody>
              {recentLoans.map((l) => (
                <tr key={l.loanId}>
                  <td className="nowrap">{l.trxCode}</td>
                  <td>{l.bookTitle}</td>
                  <td>{l.userName}</td>
                  <td className="nowrap">{fmtDate(l.submissionDate)}</td>
                  <td><StatusBadge status={l.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
