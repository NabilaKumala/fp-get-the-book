// Pencatat log (dipakai LogService): audit transaksi dan error.
// Kegagalan mencatat log tidak boleh menggagalkan proses utama, jadi semua error ditelan.
const db = require('./db');

async function audit({ loanId = null, userId = null, action, detail = null, ip = null, device = null }) {
  try {
    await db.query(
      'INSERT INTO audit_logs (loan_id, user_id, action, detail, source_ip, device) VALUES (?, ?, ?, ?, ?, ?)',
      [loanId, userId, action, detail, ip ? String(ip).slice(0, 64) : null, device ? String(device).slice(0, 255) : null]
    );
  } catch (e) { console.error('Gagal menulis audit log:', e.message); }
}

async function error(operation, err, loanId = null) {
  try {
    await db.query('INSERT INTO error_logs (operation, loan_id, message) VALUES (?, ?, ?)',
      [operation, loanId, String(err?.message || err).slice(0, 300)]);
  } catch (e) { console.error('Gagal menulis error log:', e.message); }
}

module.exports = { audit, error };
