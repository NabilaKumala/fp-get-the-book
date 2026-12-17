import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import Brand, { Icon } from './Brand';
import NotificationBell from './NotificationBell';

const MENU_ADMIN = [
  ['/admin/dashboard', 'Dashboard', 'dashboard'],
  ['/katalog', 'Katalog Buku', 'catalog'],
  ['/admin/monitoring', 'Monitoring', 'monitoring'],
  ['/admin/pengguna', 'Kelola Pengguna', 'users'],
  ['/profil', 'Profil', 'profile'],
];
const MENU_PEMINJAM = [
  ['/katalog', 'Beranda', 'catalog'],
  ['/library', 'Library Saya', 'library'],
  ['/profil', 'Profil', 'profile'],
];

const KEY = 'gtb_sidebar';
const isMobile = () => window.matchMedia('(max-width: 860px)').matches;

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = user.role === 'admin';
  const menu = isAdmin ? MENU_ADMIN : MENU_PEMINJAM;

  // Desktop: menu terbuka (bisa diciutkan jadi ikon saja). Mobile: tertutup, tampil sebagai laci.
  const [open, setOpen] = useState(() => {
    if (isMobile()) return false;
    try { return localStorage.getItem(KEY) !== 'closed'; } catch { return true; }
  });
  const toggle = () => {
    setOpen((o) => {
      try { localStorage.setItem(KEY, o ? 'closed' : 'open'); } catch { /* abaikan */ }
      return !o;
    });
  };
  useEffect(() => { if (isMobile()) setOpen(false); }, [location.pathname]);

  const doLogout = () => { navigate('/', { replace: true }); logout(); };

  const notice =
    !isAdmin && user.accountStatus === 'suspended'
      ? 'Akunmu sedang disuspend karena keterlambatan, jadi belum bisa mengajukan peminjaman baru. Kembalikan buku yang terlambat, lalu hubungi admin perpustakaan.'
      : !isAdmin && user.verificationStatus !== 'verified'
        ? 'Akunmu belum terverifikasi sebagai member. Daftar sebagai member untuk bisa meminjam buku.'
        : null;

  return (
    <div className={`shell ${open ? 'is-open' : 'is-closed'}`}>
      <aside className="sidebar" aria-label="Menu utama">
        <div className="sidebar-head">
          <Brand to={isAdmin ? '/admin/dashboard' : '/katalog'} label={open} />
        </div>
        <nav>
          {menu.map(([to, label, icon]) => (
            <NavLink key={to} to={to} title={label} end>
              <Icon name={icon} />
              <span className="side-label">{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="side-logout" onClick={doLogout} title="Keluar">
          <Icon name="logout" />
          <span className="side-label">Keluar</span>
        </button>
      </aside>
      {open && <button className="scrim" aria-label="Tutup menu" onClick={toggle} />}

      <div className="shell-main">
        <header className="topbar">
          <button className="icon-btn" onClick={toggle} aria-label={open ? 'Tutup menu' : 'Buka menu'} aria-expanded={open}>
            <Icon name="menu" />
          </button>
          <div className="topbar-right">
            {isAdmin && <NotificationBell />}
            <span className="topbar-user">
              <strong>{user.name}</strong>
              <span className="muted">{isAdmin ? 'Admin' : 'Peminjam'}</span>
            </span>
          </div>
        </header>
        {notice && (
          <div className="notice" role="note">
            <span>{notice}</span>
            {user.verificationStatus !== 'verified' && (
              <button className="link-btn" onClick={() => navigate('/profil')}>Lihat profil</button>
            )}
          </div>
        )}
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
