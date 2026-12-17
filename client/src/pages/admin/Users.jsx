import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useToast } from '../../toast';
import Modal from '../../components/Modal';

// Daftar peminjam (baca saja) + membuka kembali akun yang disuspend karena terlambat.
export default function Users() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = () =>
    api(`/users?q=${encodeURIComponent(debouncedQ.trim())}`)
      .then((d) => { setItems(d.items); setError(''); })
      .catch((e) => setError(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [debouncedQ]);

  async function reopen() {
    setBusy(true);
    try {
      await api('/account-reactivations', { method: 'POST', body: { userId: target.userId } });
      toast(`Akun ${target.name} dibuka kembali`, 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      setTarget(null);
      load();
    }
  }

  return (
    <>
      <h1 className="page-title">Kelola pengguna</h1>
      <input className="search" type="search" placeholder="Cari nama, username, atau email" aria-label="Cari pengguna" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <p className="form-error" role="alert">{error}</p>}
      {items === null && !error && <p className="page-note">Memuat pengguna...</p>}
      {items && items.length === 0 && <div className="empty"><h2>Pengguna tidak ditemukan</h2><p>Coba kata kunci lain.</p></div>}
      {items && items.length > 0 && (
        <div className="table-wrap users-table">
          <table>
            <thead>
              <tr><th>Nama</th><th>Status member</th><th>Status akun</th><th>Buku terlambat</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.userId}>
                  <td className="col-user"><div>{u.name}</div><div className="sub">{u.username} · {u.email}</div></td>
                  <td><span className={`pill ${u.verificationStatus === 'verified' ? 'pill-ok' : 'pill-warn'}`}>{u.verificationStatus === 'verified' ? 'Member' : 'Belum member'}</span></td>
                  <td><span className={`pill ${u.accountStatus === 'suspended' ? 'pill-bad' : 'pill-ok'}`}>{u.accountStatus === 'suspended' ? 'Disuspend' : 'Aktif'}</span></td>
                  <td>{u.overdueCount}</td>
                  <td>
                    {u.accountStatus === 'suspended' && (
                      <button className="btn btn-sm btn-ghost" disabled={u.overdueCount > 0}
                        title={u.overdueCount > 0 ? 'Buku terlambat harus dikembalikan dulu' : 'Buka kembali akun'}
                        onClick={() => setTarget(u)}>Buka akun</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {target && (
        <Modal title="Buka kembali akun peminjam?" onClose={() => setTarget(null)}
          actions={<>
            <button className="btn btn-ghost" onClick={() => setTarget(null)}>Batal</button>
            <button className="btn" onClick={reopen} disabled={busy}>{busy ? 'Memproses...' : 'Buka akun'}</button>
          </>}>
          <p>Akun <strong>{target.name}</strong> akan aktif lagi dan bisa mengajukan peminjaman baru.</p>
        </Modal>
      )}
    </>
  );
}
