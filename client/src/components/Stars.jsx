export default function Stars({ value = 0, count }) {
  // Belum ada review: cukup teks, bintang kosong tidak memberi informasi
  if (count === 0) return <span className="stars stars-text">Belum ada rating</span>;
  const full = Math.round(value);
  return (
    <span className="stars" aria-label={`Rating ${value} dari 5`}>
      <span aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= full ? 'star on' : 'star'}>★</span>
        ))}
      </span>
      {count !== undefined && <span className="stars-text">{`${value.toFixed(1)} (${count})`}</span>}
    </span>
  );
}
