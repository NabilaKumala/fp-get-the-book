import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, download } from '../../api';
import { fmtDate, fmtDateTime, remaining } from '../../format';
import { useToast } from '../../toast';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';

const STATUSES = ['Pending', 'Dipinjam', 'Diperpanjang', 'Terlambat', 'Dikembalikan', 'Ditolak', 'Dibatalkan'];
const COLUMNS = [
  ['loanId', 'ID transaksi'],
  ['bookTitle', 'Judul buku'],
  ['userName', 'Peminjam'],
  ['submissionDate', 'Waktu ajuan'],
  ['borrowDate', 'Tanggal pinjam', 'onlyAll'],
  ['dueDate', 'Jatuh tempo', 'onlyAll'],
  ['remainingDays', 'Sisa waktu', 'onlyAll'],
  ['status', 'Status'],
];

const ACTIONS = {
  approve: {
    title: 'Setujui peminjaman?',
    ok: 'Setujui',
    text: (l) => <>Stok <strong>{l.bookTitle}</strong> akan berkurang 1 dan jatuh tempo ditetapkan otomatis untuk <strong>{l.userName}</strong>.</>,
    run: (l) => api('/loan-verifications', { method: 'POST', body: { loanId: l.loanId, decision: 'approve' } }),
    done: 'Peminjaman buku berhasil diverifikasi',
  },
  reject: {
    title: 'Tolak ajuan peminjaman?',
    ok: 'Tolak ajuan',
    text: (l) => <>Ajuan <strong>{l.userName}</strong> untuk <strong>{l.bookTitle}</strong> akan ditolak. Stok tidak berubah.</>,
    run: (l) => api('/loan-verifications', { method: 'POST', body: { loanId: l.loanId, decision: 'reject' } }),
    done: 'Ajuan peminjaman ditolak',
  },
  return: {
    title: 'Tandai buku sudah dikembalikan?',
    ok: 'Tandai dikembalikan',
    text: (l) => <><strong>{l.bookTitle}</strong> dari <strong>{l.userName}</strong> dicatat sudah kembali dan stok bertambah 1.</>,
    run: (l) => api('/loan-returns', { method: 'POST', body: { loanId: l.loanId } }),
    done: 'Buku ditandai sudah dikembalikan',
  },
};

export default function Monitoring() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'requests' ? 'requests' : 'all';
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState({ key: 'submissionDate', order: 'desc' });
  const [items, setItems] = useState(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState('');
  const [action, setAction] = useState(null); // { kind, loan }
  const [busy, setBusy] = useState(false);
  const [reopen, setReopen] = useState(null); // peminjam yang akunnya bisa dibuka kembali

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const query = useCallback(() => {
    const p = new URLSearchParams({ tab, sort: sort.key, order: sort.order });
    if (debouncedQ.trim()) p.set('q', debouncedQ.trim());
    if (tab === 'all' && status) p.set('status', status);
    return p;
  }, [tab, sort, debouncedQ, status]);

  const load = useCallback(async () => {
    try {
      const [list, req] = await Promise.all([api(`/loans?${query()}`), api('/loans?tab=requests')]);
      setItems(list.items);
      setPending(req.total);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [query]);

  useEffect(() => { load(); }, [load]);

  const sortBy = (key) =>
    setSort((s) => (s.key === key ? { key, order: s.order === 'asc' ? 'desc' : 'asc' } : { key, order: 'asc' }));

  async function runAction() {
    const a = ACTIONS[action.kind];
    setBusy(true);
    try {
      const res = await a.run(action.loan);
      toast(a.done, 'ok');
      // Setelah buku dikembalikan: tawarkan membuka kembali akun yang di-suspend
      const b = action.kind === 'return' ? res?.borrower : null;
      if (b?.accountStatus === 'suspended') {
        if (b.remainingOverdue === 0) setReopen(b);
        else toast(`Akun ${b.name} masih disuspend: ${b.remainingOverdue} buku terlambat belum dikembalikan.`);
      }
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      setAction(null);
      load();
    }
  }

  async function reopenAccount() {
    setBusy(true);
    try {
      await api('/account-reactivations', { method: 'POST', body: { userId: reopen.userId } });
      toast(`Akun ${reopen.name} dibuka kembali`, 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      setReopen(null);
      load();
    }
  }

  async function exportCsv() {
    try {
      await download(`/loans/export?${query()}`, 'transaksi-peminjaman.csv');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <h1 className="page-title">Monitoring peminjaman</h1>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setParams({})}>Seluruh transaksi</button>
        <button role="tab" aria-selected={tab === 'requests'} className={tab === 'requests' ? 'on' : ''} onClick={() => setParams({ tab: 'requests' })}>
          Ajuan peminjaman{pending ? ` (${pending})` : ''}
        </button>
      </div>

      <div className="toolbar">
        <input type="search" placeholder="Cari judul, peminjam, atau ID transaksi" aria-label="Cari transaksi" value={q} onChange={(e) => setQ(e.target.value)} />
        {tab === 'all' && (
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        )}
        <button className="btn btn-ghost" onClick={exportCsv}>Ekspor CSV</button>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      {!items && !error && <p className="page-note">Memuat transaksi...</p>}
      {items && items.length === 0 && (
        <div className="empty">
          <h2>{tab === 'requests' ? 'Belum ada ajuan yang menunggu' : 'Transaksi tidak ditemukan'}</h2>
          <p>{tab === 'requests' ? 'Ajuan baru dari peminjam akan muncul di sini.' : 'Coba kata kunci atau status lain.'}</p>
        </div>
      )}
      {items && items.length > 0 && (
        <div className="table-wrap">
          <table className="sticky-last">
            <thead>
              <tr>
                {COLUMNS.filter((c) => tab === 'all' || !c[2]).map(([key, label]) => (
                  <th key={key} aria-sort={sort.key === key ? (sort.order === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button className="th-btn" onClick={() => sortBy(key)}>
                      {label}{sort.key === key ? (sort.order === 'asc' ? ' ▲' : ' ▼') : ''}
                    </button>
                  </th>
                ))}
                <th>Status akun</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((l) => {
                const rem = remaining(l);
                return (
                  <tr key={l.loanId}>
                    <td className="nowrap">{l.trxCode}</td>
                    <td className="col-title">{l.bookTitle}<span className="sub">{l.bookCode}</span></td>
                    <td className="col-user">{l.userName}<span className="sub">U{String(l.userId).padStart(3, '0')}</span></td>
                    <td className="nowrap">{fmtDateTime(l.submissionDate)}</td>
                    {tab === 'all' && (
                      <>
                        <td className="nowrap">{fmtDate(l.borrowDate)}</td>
                        <td className="nowrap">{fmtDate(l.dueDate)}</td>
                        <td className={`nowrap rem ${rem.tone}`}>{rem.text}</td>
                      </>
                    )}
                    <td><StatusBadge status={l.status} /></td>
                    <td>{l.accountStatus === 'suspended' ? <span className="tag tag-warn">Suspended</span> : 'Aktif'}</td>
                    <td>
                      <div className="actions">
                        {l.status === 'Pending' && (
                          <>
                            <button className="btn btn-sm" onClick={() => setAction({ kind: 'approve', loan: l })}>Setujui</button>
                            <button className="btn btn-sm btn-ghost" onClick={() => setAction({ kind: 'reject', loan: l })}>Tolak</button>
                          </>
                        )}
                        {['Dipinjam', 'Diperpanjang', 'Terlambat'].includes(l.status) && (
                          <button className="btn btn-sm btn-ghost" onClick={() => setAction({ kind: 'return', loan: l })}>Tandai kembali</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {action && (
        <Modal
          title={ACTIONS[action.kind].title}
          onClose={() => setAction(null)}
          actions={<>
            <button className="btn btn-ghost" onClick={() => setAction(null)}>Batal</button>
            <button className="btn" onClick={runAction} disabled={busy}>{busy ? 'Memproses...' : ACTIONS[action.kind].ok}</button>
          </>}
        >
          <p>{ACTIONS[action.kind].text(action.loan)}</p>
        </Modal>
      )}
      {reopen && (
        <Modal
          title="Buka kembali akun peminjam?"
          onClose={() => setReopen(null)}
          actions={<>
            <button className="btn btn-ghost" onClick={() => setReopen(null)}>Nanti saja</button>
            <button className="btn" onClick={reopenAccount} disabled={busy}>{busy ? 'Memproses...' : 'Buka akun'}</button>
          </>}
        >
          <p>Semua buku terlambat milik <strong>{reopen.name}</strong> sudah dikembalikan. Akunnya masih disuspend dan baru bisa meminjam lagi setelah dibuka.</p>
        </Modal>
      )}
    </>
  );
}
