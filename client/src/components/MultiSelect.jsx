import { useEffect, useRef, useState } from 'react';

// Dropdown filter dengan satu bentuk untuk semua filter katalog:
// tombol "Label  Nilai" + panel daftar. multiple = true -> checkbox (boleh banyak), false -> pilih satu.
export default function MultiSelect({ label, options, selected, onChange, multiple = true, allLabel = 'Semua' }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const list = multiple ? selected : selected ? [selected] : [];

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const text = list.length === 0 ? allLabel : list.length === 1 ? options.find((o) => (o.value ?? o) === list[0])?.label ?? list[0] : `${list.length} dipilih`;
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const visibleText = list.length === 1 ? opts.find((o) => o.value === list[0])?.label ?? list[0] : text;

  function pick(v) {
    if (multiple) onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
    else { onChange(v); setOpen(false); }
  }

  return (
    <div className="ms" ref={box}>
      <button type="button" className={`ms-btn ${list.length && allLabel ? 'has' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="ms-label">{label}</span>
        <span className="ms-value">{visibleText}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className="ms-panel" role="listbox" aria-multiselectable={multiple} aria-label={label}>
          {!multiple && allLabel && (
            <li>
              <button type="button" role="option" aria-selected={!selected} className={`ms-opt ${!selected ? 'on' : ''}`} onClick={() => pick('')}>{allLabel}</button>
            </li>
          )}
          {opts.length === 0 && <li className="muted ms-empty">Belum ada pilihan</li>}
          {opts.map((o) => (
            <li key={o.value}>
              {multiple ? (
                <label className="check">
                  <input type="checkbox" checked={selected.includes(o.value)} onChange={() => pick(o.value)} />
                  {o.label}
                </label>
              ) : (
                <button type="button" role="option" aria-selected={selected === o.value} className={`ms-opt ${selected === o.value ? 'on' : ''}`} onClick={() => pick(o.value)}>{o.label}</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
