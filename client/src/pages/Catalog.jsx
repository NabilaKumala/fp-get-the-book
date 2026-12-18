import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Cover from '../components/Cover';
import Stars from '../components/Stars';
import MultiSelect from '../components/MultiSelect';
import { useAuth } from '../auth';

const AVAIL = [{ value: 'available', label: 'Tersedia' }, { value: 'unavailable', label: 'Tidak tersedia' }];
const SORTS = [
  ['title_asc', 'Judul A-Z'],
  ['title_desc', 'Judul Z-A'],
  ['rating_desc', 'Rating tertinggi'],
  ['newest', 'Terbit terbaru'],
];

const SORT_OPTS = SORTS.map(([value, label]) => ({ value, label }));

export default function Catalog() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [genres, setGenres] = useState([]);
  const [lang, setLang] = useState('');
  const [availability, setAvailability] = useState('');
  const [sort, setSort] = useState('title_asc');
  const [options, setOptions] = useState({ genres: [], languages: [] });
  const [books, setBooks] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/books/filters').then(setOptions).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const p = new URLSearchParams();
    if (debouncedQ.trim()) p.set('q', debouncedQ.trim());
    if (genres.length) p.set('genre', genres.join(','));
    if (lang) p.set('language', lang);
    if (availability) p.set('availability', availability);
    p.set('sort', sort);
    let stale = false;
    setError('');
    api(`/books?${p}`)
      .then((d) => !stale && setBooks(d.items))
      .catch((e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [debouncedQ, genres, lang, availability, sort]);

  const hasFilter = q || genres.length || lang || availability;
  const reset = () => { setQ(''); setGenres([]); setLang(''); setAvailability(''); };

  return (
    <>
      <section className="hero">
        <h1>{isAdmin ? 'Katalog buku' : 'Pinjam buku dari rak perpustakaan'}</h1>
        <p>
          {isAdmin
            ? 'Daftar koleksi buku beserta stok dan rating yang tampil bagi peminjam.'
            : 'Cari judul atau penulis, lalu ajukan peminjaman. Ajuanmu akan diverifikasi admin sebelum buku bisa diambil.'}
        </p>
      </section>

      <input
        className="search"
        type="search"
        placeholder="Cari berdasarkan judul atau penulis"
        aria-label="Cari buku"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <section className="filters" aria-label="Filter katalog">
        <div className="filter-row">
          <MultiSelect label="Genre" options={options.genres} selected={genres} onChange={setGenres} />
          <MultiSelect multiple={false} label="Bahasa" options={options.languages} selected={lang} onChange={setLang} />
          <MultiSelect multiple={false} label="Ketersediaan" options={AVAIL} selected={availability} onChange={setAvailability} />
          <MultiSelect multiple={false} label="Urutkan" options={SORT_OPTS} selected={sort} onChange={setSort} allLabel={null} />
        </div>
        {genres.length > 0 && (
          <div className="active-filters" aria-label="Filter aktif">
            {genres.map((g) => (
              <button key={`g-${g}`} className="chip on" onClick={() => setGenres(genres.filter((x) => x !== g))} aria-label={`Hapus filter genre ${g}`}>{g} <span aria-hidden="true">×</span></button>
            ))}
            <button className="link-btn" onClick={reset}>Reset Filter</button>
          </div>
        )}
      </section>

      {error && <p className="form-error" role="alert">{error}</p>}
      {books === null && !error && <p className="page-note">Memuat katalog...</p>}
      {books && books.length === 0 && (
        <div className="empty">
          <h2>Buku tidak ditemukan</h2>
          <p>Tidak ditemukan buku yang sesuai dengan kata kunci pencarian atau filter yang diaplikasikan. Coba kembali dengan kata kunci atau filter lainnya.</p>
          {hasFilter && <button className="btn" onClick={reset}>Reset Filter</button>}
        </div>
      )}
      {books && books.length > 0 && (
        <>
          <p className="result-count">{books.length} buku</p>
          <ul className="grid">
            {books.map((b) => (
              <li key={b.bookId}>
                <Link to={`/books/${b.bookId}`} className="book-card">
                  <Cover id={b.bookId} title={b.title} author={b.author} coverUrl={b.coverUrl} />
                  <h3>{b.title}</h3>
                  <p className="muted">{b.author}</p>
                  <p className="tags">
                    <span className="tag">{b.category}</span>
                    <span className="tag">{b.language}</span>
                  </p>
                  <p className={`avail ${b.isAvailable ? 'yes' : 'no'}`}>
                    {b.isAvailable ? `Tersedia, stok ${b.availableQty}` : 'Tidak tersedia'}
                  </p>
                  <Stars value={b.rating} count={b.reviewCount} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
