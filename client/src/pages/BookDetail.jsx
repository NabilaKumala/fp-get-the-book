import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { fmtDate, trxCode } from '../format';
import Cover from '../components/Cover';
import Stars from '../components/Stars';
import Modal from '../components/Modal';

export default function BookDetail() {
  const { bookId } = useParams();
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [book, setBook] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  // null | {type:'confirm'} | {type:'blocked', code, message} | {type:'success', loan}
  const [dialog, setDialog] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let stale = false;
    setBook(null);
    setError('');
    Promise.all([api(`/books/${bookId}`), api(`/books/${bookId}/reviews`)])
      .then(([b, r]) => { if (!stale) { setBook(b); setReviews(r.items); } })
      .catch((e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [bookId]);

  // Langkah 2-3 use case: cek stok & membership dulu, baru tampilkan konfirmasi
  async function startBorrow() {
    setChecking(true);
    try {
      const r = await api('/loan-requests/eligibility', { method: 'POST', body: { bookId: Number(bookId) } });
      setDialog(r.eligible ? { type: 'confirm' } : { type: 'blocked', code: r.code, message: r.reason });
    } catch (e) {
      setDialog({ type: 'blocked', code: e.code, message: e.message });
    } finally {
      setChecking(false);
    }
  }

  const inFlight = useRef(false);
  async function confirmBorrow() {
    if (inFlight.current) return; // cegah klik ganda sebelum respons datang
    inFlight.current = true;
    setSubmitting(true);
    try {
      const loan = await api('/loan-requests', { method: 'POST', body: { bookId: Number(bookId) } });
      setDialog({ type: 'success', loan });
    } catch (e) {
      setDialog({ type: 'blocked', code: e.code, message: e.message });
    } finally {
      inFlight.current = false;
      setSubmitting(false);
      refresh();
    }
  }

  if (error) return <div className="empty"><h2>Buku tidak dapat dimuat</h2><p>{error}</p><Link className="btn" to="/katalog">Kembali ke katalog</Link></div>;
  if (!book) return <p className="page-note">Memuat detail buku...</p>;

  const close = () => setDialog(null);
  const isBorrower = user.role === 'peminjam';

  return (
    <>
      <Link to="/katalog" className="back">Kembali ke katalog</Link>
      <article className="detail">
        <div className="detail-cover"><Cover id={book.bookId} title={book.title} author={book.author} coverUrl={book.coverUrl} size="lg" /></div>
        <div className="detail-main">
          <h1>{book.title}</h1>
          <p className="by">{book.author}</p>
          <p className="tags">
            <span className="tag">{book.category}</span>
            <span className="tag">{book.language}</span>
          </p>
          <Stars value={book.rating} count={book.reviewCount} />

          <dl className="facts">
            <div><dt>ID buku</dt><dd>{book.bookCode}</dd></div>
            <div><dt>ISBN</dt><dd>{book.isbn || '-'}</dd></div>
            <div><dt>Penerbit</dt><dd>{book.publisher || '-'}</dd></div>
            <div><dt>Tahun terbit</dt><dd>{book.publishYear || '-'}</dd></div>
            <div><dt>Ketersediaan</dt><dd className={book.isAvailable ? 'avail yes' : 'avail no'}>{book.isAvailable ? `Tersedia, stok ${book.availableQty}` : 'Tidak tersedia'}</dd></div>
          </dl>

          {isBorrower ? (
            <button className="btn btn-lg" onClick={startBorrow} disabled={checking}>
              {checking ? 'Memeriksa...' : 'Pinjam buku'}
            </button>
          ) : (
            <p className="muted">Akun admin hanya melihat katalog. Masuk sebagai peminjam untuk mengajukan peminjaman.</p>
          )}
        </div>
      </article>

      <section className="block">
        <h2>Sinopsis</h2>
        <p className="prose">{book.synopsis || 'Sinopsis belum tersedia.'}</p>
      </section>

      <section className="block">
        <h2>Review pembaca</h2>
        {reviews.length === 0 ? (
          <p className="muted">Belum terdapat review untuk buku ini.</p>
        ) : (
          <div className="reviews">
            <div className="rating-summary">
              <p className="big-rating">{book.rating.toFixed(1)}</p>
              <Stars value={book.rating} />
              <p className="muted">{book.reviewCount} review</p>
              {book.ratingDistribution.map((d) => (
                <div className="dist" key={d.stars}>
                  <span>{d.stars}</span>
                  <span className="bar"><span style={{ width: `${d.percent}%` }} /></span>
                  <span className="muted">{d.count}</span>
                </div>
              ))}
            </div>
            <ul className="review-list">
              {reviews.map((r) => (
                <li key={r.reviewId}>
                  <div className="review-head"><strong>{r.userName}</strong><Stars value={r.rating} /></div>
                  <p>{r.comment}</p>
                  <p className="muted">{fmtDate(r.createdAt)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {dialog?.type === 'confirm' && (
        <Modal
          title="Ajukan peminjaman buku ini?"
          onClose={close}
          actions={<>
            <button className="btn btn-ghost" onClick={close}>Batal</button>
            <button className="btn" onClick={confirmBorrow} disabled={submitting}>{submitting ? 'Mengirim...' : 'Ajukan peminjaman'}</button>
          </>}
        >
          <p>Kamu akan mengajukan peminjaman <strong>{book.title}</strong>. Buku baru bisa diambil setelah ajuan diverifikasi admin.</p>
        </Modal>
      )}
      {dialog?.type === 'blocked' && (
        <Modal
          title="Belum bisa meminjam buku ini"
          tone="warn"
          onClose={close}
          actions={<>
            {dialog.code === 'NOT_VERIFIED' && <button className="btn" onClick={() => navigate('/profil')}>Lihat profil</button>}
            {dialog.code === 'DUPLICATE_ACTIVE_LOAN' && <button className="btn" onClick={() => navigate('/library')}>Lihat Library</button>}
            <button className="btn btn-ghost" onClick={close}>Tutup</button>
          </>}
        >
          <p>{dialog.message}</p>
        </Modal>
      )}
      {dialog?.type === 'success' && (
        <Modal
          title="Ajuan peminjaman terkirim"
          tone="ok"
          onClose={close}
          actions={<>
            <button className="btn" onClick={() => navigate('/library')}>Lihat Library</button>
            <button className="btn btn-ghost" onClick={close}>Tutup</button>
          </>}
        >
          <p>Ajuan <strong>{dialog.loan.trxCode || trxCode(dialog.loan.loanId)}</strong> untuk <strong>{book.title}</strong> berstatus Pending. Kamu bisa membatalkannya dari Library selama belum diverifikasi admin.</p>
          <p className="muted">Batas pengembalian: {dialog.loan.loanDays} hari sejak ajuan disetujui admin.</p>
        </Modal>
      )}
    </>
  );
}
