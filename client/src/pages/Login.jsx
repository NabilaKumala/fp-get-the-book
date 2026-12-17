import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import PublicHeader from '../components/PublicHeader';

const ROLES = {
  admin: {
    title: 'Login Admin',
    demo: [{ label: 'Admin', id: 'admin', pw: 'admin123' }],
    other: ['Bukan admin?', 'Masuk sebagai peminjam', '/login/peminjam'],
  },
  peminjam: {
    title: 'Login Peminjam',
    demo: [
      { label: 'Peminjam (member)', id: 'rani', pw: 'password123' },
      { label: 'Peminjam belum member', id: 'dewi', pw: 'password123' },
      { label: 'Peminjam suspended (ditolak)', id: 'rizky', pw: 'password123' },
    ],
    other: ['Admin perpustakaan?', 'Masuk sebagai admin', '/login/admin'],
  },
};

export default function Login() {
  const { role } = useParams();
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const cfg = ROLES[role];
  if (!cfg) return <Navigate to="/pilih-role" replace />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/katalog'} replace />;

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(identifier.trim(), password, role, remember);
      navigate(u.role === 'admin' ? '/admin/dashboard' : '/katalog', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pub">
      <PublicHeader action={false} />
      <main className="login-page">
        <form className="login-card" onSubmit={submit}>
          <h1>{cfg.title}</h1>
          <label>
            Email atau username
            <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          <div className="login-opts">
            <label className="check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Ingat saya
            </label>
            <button type="button" className="link-btn" onClick={() => toast('Fitur lupa password belum tersedia di versi demo.')}>Lupa password?</button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Memproses...' : 'Login'}</button>

          <div className="demo">
            <p className="muted">Akun demo (klik untuk mengisi)</p>
            <div className="chips">
              {cfg.demo.map((d) => (
                <button type="button" key={d.id} className="chip" onClick={() => { setIdentifier(d.id); setPassword(d.pw); setError(''); }}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <p className="login-switch muted">
            {cfg.other[0]} <Link to={cfg.other[2]}>{cfg.other[1]}</Link>
          </p>
        </form>
      </main>
    </div>
  );
}
