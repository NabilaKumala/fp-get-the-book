import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import PublicHeader from '../components/PublicHeader';
import Shelf from '../components/Shelf';

export default function Landing() {
  const { user } = useAuth();
  if (user) return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/katalog'} replace />;
  return (
    <div className="pub">
      <PublicHeader />
      <main className="landing">
        <section className="landing-copy">
          <h1>Get The Book</h1>
          <p className="landing-tag">Baca Lebih Banyak, Temukan Lebih Banyak.</p>
          <p className="muted">Platform peminjaman buku untuk mendukung kegiatan literasi dan pembelajaran.</p>
          <div className="landing-cta">
            <Link className="btn btn-lg" to="/pilih-role">Masuk</Link>
            <button type="button" className="btn btn-lg btn-ghost btn-soon" aria-disabled="true" onClick={(e) => e.preventDefault()}>
              Daftar
            </button>
          </div>
        </section>
        <section className="landing-art" aria-hidden="true">
          <Shelf />
        </section>
      </main>
    </div>
  );
}
