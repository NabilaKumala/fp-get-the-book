import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Icon } from '../components/Brand';

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user.role === 'admin';
  const member = user.verificationStatus === 'verified';
  const suspended = user.accountStatus === 'suspended';

  return (
    <>
      <h1 className="page-title">Profil</h1>
      <section className="profile-card">
        <div className="avatar" aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</div>
        <div className="profile-main">
          <h2>{user.name}</h2>
          <p className="muted">{isAdmin ? 'Admin perpustakaan' : 'Peminjam'}</p>
          <dl className="facts profile-facts">
            <div><dt>Username</dt><dd>{user.username}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            {!isAdmin && (
              <>
                <div>
                  <dt>Status member</dt>
                  <dd><span className={`pill ${member ? 'pill-ok' : 'pill-warn'}`}>{member ? 'Member terverifikasi' : 'Belum menjadi member'}</span></dd>
                </div>
                <div>
                  <dt>Status akun</dt>
                  <dd><span className={`pill ${suspended ? 'pill-bad' : 'pill-ok'}`}>{suspended ? 'Disuspend' : 'Aktif'}</span></dd>
                </div>
              </>
            )}
          </dl>

          {!isAdmin && !member && (
            <div className="profile-cta">
              <p>Kamu perlu terdaftar sebagai member untuk bisa mengajukan peminjaman buku.</p>
              <button type="button" className="btn btn-soon" aria-disabled="true" onClick={(e) => e.preventDefault()}>
                Daftar member
              </button>
            </div>
          )}
          {!isAdmin && suspended && (
            <p className="profile-note">Akunmu disuspend karena ada buku yang terlambat dikembalikan. Kembalikan bukunya, lalu admin akan membuka akunmu kembali.</p>
          )}

          <div className="profile-actions">
            <button className="btn btn-logout" onClick={() => { navigate('/', { replace: true }); logout(); }}>
              <Icon name="logout" size={18} /> Keluar
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
