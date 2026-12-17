import { Link } from 'react-router-dom';

export function Logo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="#E8D5A3" />
      <path d="M9 8h11a3 3 0 0 1 3 3v13H12a3 3 0 0 1-3-3z" fill="#29433A" />
      <path d="M12 24a3 3 0 0 1-3-3" stroke="#E8D5A3" strokeWidth="2" fill="none" />
    </svg>
  );
}

export default function Brand({ to = '/', label = true }) {
  return (
    <Link to={to} className="brand" aria-label="Get The Book">
      <Logo />
      {label && <span>Get The Book</span>}
    </Link>
  );
}

// Ikon garis sederhana untuk menu samping
const PATHS = {
  dashboard: <><rect x="3" y="3" width="7" height="8" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="15" width="7" height="6" rx="1" /></>,
  catalog: <><path d="M4 4h4v16H4z" /><path d="M10 4h4v16h-4z" /><path d="M16.5 5.5l3.8-1 3 14.6-3.8 1z" transform="translate(-2 0)" /></>,
  monitoring: <><path d="M3 20h18" /><path d="M6 16V9" /><path d="M11 16V5" /><path d="M16 16v-5" /><path d="M21 16V8" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6" /><path d="M18 14.8c2 .6 3.2 2.3 3.5 5.2" /></>,
  profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5" /></>,
  library: <><path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z" /><path d="M4 20a2 2 0 0 0 2 2h13" /><path d="M9 7h6" /></>,
  logout: <><path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5" /><path d="M16 8l4 4-4 4" /><path d="M20 12H9" /></>,
  menu: <><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></>,
  shield: <><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><circle cx="12" cy="10" r="2.2" /><path d="M8.5 16c.7-1.8 2-2.6 3.5-2.6s2.8.8 3.5 2.6" /></>,
  book: <><path d="M12 6.5C10.3 5 7.8 4.4 4 4.5v13c3.800-.1 6.300.5 8 2 1.700-1.500 4.200-2.100 8-2v-13c-3.800-.1-6.300.5-8 2z" /><path d="M12 6.5v13" /></>,
};

export function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
