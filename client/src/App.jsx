import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import PilihRole from './pages/PilihRole';
import Login from './pages/Login';
import Catalog from './pages/Catalog';
import BookDetail from './pages/BookDetail';
import Library from './pages/Library';
import LoanDetail from './pages/LoanDetail';
import Profile from './pages/Profile';
import Dashboard from './pages/admin/Dashboard';
import Monitoring from './pages/admin/Monitoring';
import Users from './pages/admin/Users';

function Guard({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="page-note">Memuat...</p>;
  if (!user) return <Navigate to="/" replace />;
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/katalog'} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/pilih-role" element={<PilihRole />} />
      <Route path="/login/:role" element={<Login />} />
      <Route element={<Guard><Layout /></Guard>}>
        <Route path="/katalog" element={<Catalog />} />
        <Route path="/books/:bookId" element={<BookDetail />} />
        <Route path="/profil" element={<Profile />} />
        <Route path="/library" element={<Guard role="peminjam"><Library /></Guard>} />
        <Route path="/library/:loanId" element={<Guard role="peminjam"><LoanDetail /></Guard>} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={<Guard role="admin"><Dashboard /></Guard>} />
        <Route path="/admin/monitoring" element={<Guard role="admin"><Monitoring /></Guard>} />
        <Route path="/admin/pengguna" element={<Guard role="admin"><Users /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
