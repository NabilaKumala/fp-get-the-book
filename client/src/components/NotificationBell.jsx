import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../toast';
import { fmtDateTime } from '../format';

const POLL_MS = 10000;

// Lonceng notifikasi admin. Polling tiap 10 detik; ajuan BARU (id lebih besar dari yang terakhir dilihat)
// memunculkan toast, badge menampilkan jumlah yang belum dibaca.
export default function NotificationBell() {
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const lastSeen = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    let stop = false;
    async function poll() {
      try {
        const d = await api(`/notifications?afterId=${lastSeen.current ?? 0}`);
        if (stop) return;
        setUnread(d.unreadCount);
        if (lastSeen.current !== null) {
          // polling berikutnya: item di sini adalah notifikasi baru
          [...d.items].reverse().forEach((n) =>
            toast(`Ajuan baru: ${n.userName} meminjam "${n.bookTitle}"`, 'info')
          );
        }
        lastSeen.current = d.latestId;
      } catch { /* abaikan, coba lagi pada polling berikutnya */ }
    }
    poll();
    const t = setInterval(poll, POLL_MS);
    return () => { stop = true; clearInterval(t); };
  }, [toast]);

  useEffect(() => {
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next) return;
    try {
      const d = await api('/notifications');
      setItems(d.items);
      if (d.unreadCount > 0) {
        await api('/notifications/read', { method: 'PUT' });
        setUnread(0);
      }
    } catch { /* abaikan */ }
  }

  return (
    <div className="bell" ref={box}>
      <button className="bell-btn" onClick={toggle} aria-label={`Notifikasi, ${unread} belum dibaca`} aria-expanded={open}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && <span className="bell-badge">{unread}</span>}
      </button>
      {open && (
        <div className="bell-panel">
          <h3>Notifikasi</h3>
          {items.length === 0 ? (
            <p className="muted">Belum ada pesan notifikasi untukmu.</p>
          ) : (
            <ul>
              {items.map((n) => (
                <li key={n.notificationId}>
                  <button onClick={() => { setOpen(false); navigate('/admin/monitoring?tab=requests'); }}>
                    <strong>{n.userName}</strong> mengajukan peminjaman <em>{n.bookTitle}</em>
                    <span className="muted">{fmtDateTime(n.submissionDate)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
