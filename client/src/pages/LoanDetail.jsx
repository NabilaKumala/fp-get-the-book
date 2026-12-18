import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { fmtDate, fmtDateTime, loanNote, remaining } from '../format';
import { useToast } from '../toast';
import Cover from '../components/Cover';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

// Detail satu transaksi peminjaman milik peminjam (Library > Lihat detail)
export default function LoanDetail() {
  const { loanId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [loan, setLoan] = useState(null);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => api(`/loans/${loanId}`).then(setLoan).catch(() => setError('Detail informasi peminjaman tidak tersedia'));
  useEffect(() => { load(); }, [loanId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function cancel() {
    setBusy(true);
    try {
      await api(`/loan-requests/${loan.loanId}`, { method: 'DELETE' });
      toast('Ajuan peminjaman dibatalkan', 'ok');
      navigate('/library');
    } catch (e) {
      toast(e.message, 'error');
      setConfirm(false);
      load();
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="empty"><h2>{error}</h2><p>Data mungkin sudah dihapus atau bukan milikmu.</p><Link className="btn" to="/library">Kembali ke Library</Link></div>;
  if (!loan) return <p className="page-note">Memuat detail peminjaman...</p>;
  const rem = remaining(loan);
  const note = loanNote(loan);

  return (
    <>
      <Link to="/library" className="back">Kembali ke Library</Link>
      <article className="detail">
        <div className="detail-cover"><Cover id={loan.bookId} title={loan.bookTitle} author={loan.bookAuthor} coverUrl={loan.coverUrl} size="lg" /></div>
        <div className="detail-main">
          <h1>{loan.bookTitle}</h1>
          <p className="muted">{loan.bookAuthor}</p>
          <dl className="trx-dl">
            <dt>ID transaksi</dt><dd>{loan.trxCode}</dd>
            <dt>Status</dt><dd><StatusBadge status={loan.status} /></dd>
            <dt>Diajukan</dt><dd>{fmtDateTime(loan.submissionDate)}</dd>
            <dt>Tanggal pinjam</dt><dd>{fmtDate(loan.borrowDate)}</dd>
            <dt>Jatuh tempo</dt><dd>{fmtDate(loan.dueDate)}</dd>
            <dt>Sisa waktu</dt><dd className={`rem ${rem.tone}`}>{rem.text}</dd>
            <dt>Jumlah perpanjangan</dt><dd>{loan.extendCount}</dd>
          </dl>
          {note && <p className={`loan-note ${loan.status === 'Terlambat' ? 'late' : ''}`}>{note}</p>}
          <div className="loan-actions" style={{ justifyContent: 'flex-start', marginTop: 16 }}>
            <Link className="btn btn-ghost" to={`/books/${loan.bookId}`}>Lihat detail buku</Link>
            {loan.status === 'Pending' && <button className="btn btn-ghost" onClick={() => setConfirm(true)}>Batalkan ajuan</button>}
          </div>
        </div>
      </article>
      {confirm && (
        <Modal
          title="Batalkan ajuan peminjaman?"
          onClose={() => setConfirm(false)}
          actions={<>
            <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Tidak, kembali</button>
            <button className="btn" onClick={cancel} disabled={busy}>{busy ? 'Membatalkan...' : 'Ya, batalkan ajuan'}</button>
          </>}
        >
          <p>Ajuan <strong>{loan.trxCode}</strong> untuk <strong>{loan.bookTitle}</strong> akan dibatalkan dan dipindah ke riwayat.</p>
        </Modal>
      )}
    </>
  );
}
