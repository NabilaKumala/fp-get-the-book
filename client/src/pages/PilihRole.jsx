import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import PublicHeader from '../components/PublicHeader';
import { Icon } from '../components/Brand';

export default function PilihRole() {
  const { user } = useAuth();
  if (user) return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/katalog'} replace />;
  return (
    <div className="pub">
      <PublicHeader action={false} />
      <main className="role-page">
        <h1>Pilih role Anda</h1>
        <p className="muted">Masuk sebagai:</p>
        <div className="role-cards">
          <Link to="/login/admin" className="role-card">
            <Icon name="shield" size={44} />
            <h2>Admin</h2>
            <p>Kelola data buku, pengguna, dan peminjaman</p>
          </Link>
          <Link to="/login/peminjam" className="role-card">
            <Icon name="book" size={44} />
            <h2>Peminjam</h2>
            <p>Pinjam dan jelajahi koleksi buku</p>
          </Link>
        </div>
      </main>
    </div>
  );
}
