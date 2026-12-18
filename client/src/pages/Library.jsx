import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { fmtDate, loanNote, remaining } from '../format';
import { useToast } from '../toast';
import Cover from '../components/Cover';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';

const EMPTY = {
  active: ['Belum ada buku yang sedang dipinjam', 'Jelajahi katalog, pilih buku, lalu ajukan peminjaman.'],
  history: ['Riwayat peminjaman masih kosong', 'Buku yang sudah dikembalikan, ditolak, atau dibatalkan akan muncul di sini.'],
};

export default function Library() {
  const toast = useToast();
  const [tab, setTab] = useState('active');
  const [lists, setLists] = useState(null);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [active, history] = await Promise.all([api('/loans?tab=active'), api('/loans?tab=history')]);
      setLists({ active: active.items, history: history.items });
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function cancel() {
    setBusy(true);
    try {
      await api(`/loan-requests/${cancelTarget.loanId}`, { method: 'DELETE' });
      toast('Ajuan peminjaman dibatalkan', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      setCancelTarget(null);
      load();
    }
  }

  async function extend(loan) {
    try {
      await api(`/loans/${loan.loanId}/extension`, { method: 'PUT' });
      toast(`Peminjaman "${loan.bookTitle}" diperpanjang`, 'ok');
    } catch (e) {
      toast(e.message, 'error');
    }
    load();
  }

  const items = lists?.[tab] ?? [];

  return (
    <>
      <h1 className="page-title">Library</h1>
      <div className="tabs" role="tablist">
        {[['active', 'Sedang dipinjam'], ['history', 'Riwayat']].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {label}{lists ? ` (${lists[k].length})` : ''}
          </button>
        ))}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      {!lists && !error && <p className="page-note">Memuat library...</p>}
      {lists && items.length === 0 && (
        <div className="empty">
          <h2>{EMPTY[tab][0]}</h2>
          <p>{EMPTY[tab][1]}</p>
          {tab === 'active' && <Link className="btn" to="/katalog">Buka katalog</Link>}
        </div>
      )}

      <ul className="loan-list">
        {items.map((l) => {
          const rem = remaining(l);
          return (
            <li key={l.loanId} className="loan-card">
              <Cover id={l.bookId} title={l.bookTitle} author={l.bookAuthor} coverUrl={l.coverUrl} size="sm" />
              <div className="loan-info">
                <div className="loan-top">
                  <div>
                    <h3><Link to={`/books/${l.bookId}`}>{l.bookTitle}</Link></h3>
                    <p className="muted">{l.bookAuthor}</p>
                    <p className="muted">{l.trxCode}</p>
                  </div>
                  <StatusBadge status={l.status} />
                </div>
                <dl className="dates">
                  <div><dt>Diajukan</dt><dd>{fmtDate(l.submissionDate)}</dd></div>
                  {l.borrowDate && <div><dt>Dipinjam</dt><dd>{fmtDate(l.borrowDate)}</dd></div>}
                  {l.dueDate && <div><dt>Jatuh tempo</dt><dd>{fmtDate(l.dueDate)}</dd></div>}
                  {l.returnDate && <div><dt>Dikembalikan</dt><dd>{fmtDate(l.returnDate)}</dd></div>}
                </dl>
                {l.remainingDays !== null && <p className={`rem-line rem ${rem.tone}`}>{rem.text}</p>}
                {loanNote(l) && <p className={`loan-note ${l.status === 'Terlambat' ? 'late' : ''}`}>{loanNote(l)}</p>}
                <div className="loan-actions">
                  <Link className="btn btn-ghost" to={`/library/${l.loanId}`}>Lihat detail</Link>
                  {l.status === 'Pending' && <button className="btn btn-ghost" onClick={() => setCancelTarget(l)}>Batalkan ajuan</button>}
                  {l.status === 'Dipinjam' && <button className="btn btn-ghost" onClick={() => extend(l)}>Perpanjang</button>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {cancelTarget && (
        <Modal
          title="Batalkan ajuan peminjaman?"
          onClose={() => setCancelTarget(null)}
          actions={<>
            <button className="btn btn-ghost" onClick={() => setCancelTarget(null)}>Tidak, kembali</button>
            <button className="btn" onClick={cancel} disabled={busy}>{busy ? 'Membatalkan...' : 'Ya, batalkan ajuan'}</button>
          </>}
        >
          <p>Ajuan <strong>{cancelTarget.trxCode}</strong> untuk <strong>{cancelTarget.bookTitle}</strong> akan dibatalkan dan dipindah ke riwayat.</p>
        </Modal>
      )}
    </>
  );
}
