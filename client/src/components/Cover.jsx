import { useState } from 'react';
// Sampul buku bergaya cloth-bound: warna kain per buku, bingkai emas, judul foil.
// (Data dummy belum punya gambar sampul; jika ada coverUrl, gambar dipakai.)
const BINDINGS = [
  ['#7B2D26', '#EBD9A8'], // merah marun
  ['#29433A', '#EBD9A8'], // hijau perpustakaan
  ['#2C3E57', '#EBD9A8'], // biru tinta
  ['#B58A3C', '#2A2018'], // kuningan
  ['#5A3548', '#EBD9A8'], // plum
  ['#6B4A2E', '#EBD9A8'], // cokelat walnut
];

export default function Cover({ id = 0, title, author, coverUrl, size = 'md' }) {
  const [failed, setFailed] = useState(false);
  // Gambar dari Open Library; jika gagal dimuat (offline / tidak ada), pakai sampul kain.
  if (coverUrl && !failed) {
    return <img className={`cover cover-${size}`} src={coverUrl} alt={`Sampul ${title}`} loading="lazy" onError={() => setFailed(true)} />;
  }
  const [bg, fg] = BINDINGS[Number(id) % BINDINGS.length];
  return (
    <div className={`cover cover-${size}`} style={{ '--bg': bg, '--fg': fg }} aria-hidden="true">
      <span className="cover-title">{title}</span>
      <span className="cover-author">{author}</span>
    </div>
  );
}
