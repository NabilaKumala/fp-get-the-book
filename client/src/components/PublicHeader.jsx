import { Link } from 'react-router-dom';
import Brand from './Brand';

export default function PublicHeader({ action = true }) {
  return (
    <header className="pub-head">
      <Brand />
      {action && <Link className="pub-login" to="/pilih-role">Login</Link>}
    </header>
  );
}
