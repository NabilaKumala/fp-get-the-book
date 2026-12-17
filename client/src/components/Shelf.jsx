// Ilustrasi rak buku (dekorasi)
const COLORS = ['#7B2D26', '#C9A24D', '#2C3E57', '#B58A3C', '#5A3548', '#6B4A2E', '#8F5B3A', '#7B2D26', '#3F5F82', '#A5742F', '#5A3548', '#7B2D26', '#C9A24D', '#2C3E57'];

export default function Shelf() {
  return (
    <div className="shelf">
      {COLORS.map((c, i) => (
        <span key={i} className="spine" style={{ background: c, height: `${190 + ((i * 53) % 130)}px` }} />
      ))}
    </div>
  );
}
