require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const db = require('./lib/db');
const { ok, fail, ApiError } = require('./lib/respond');
const { authenticate } = require('./middleware/auth');
const { router: loanRouter, syncOverdue } = require('./services/loan.service');

for (const key of ['JWT_SECRET', 'INTERNAL_KEY']) {
  if (!process.env[key]) {
    console.error(`Variabel ${key} belum diisi di file .env (lihat .env.example)`);
    process.exit(1);
  }
}

const app = express();
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim());
// Origin client yang diizinkan: daftar CLIENT_ORIGIN + otomatis localhost / IP jaringan lokal (port dev Vite).
// Jadi client bisa dibuka lewat http://192.168.x.x:5173 tanpa mengubah .env.
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):(5173|4173)$/;
app.use(cors({ origin: (origin, cb) => cb(null, !origin || origins.includes(origin) || LOCAL_ORIGIN.test(origin)) }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  const tag = req.headers['x-internal-key'] ? '  [antar-service]' : '';
  console.log(`${new Date().toLocaleTimeString()} ${req.method} ${req.originalUrl}${tag}`);
  next();
});

const api = express.Router();

// ---- publik
api.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    ok(res, 200, 'Server dan database OK', { status: 'OK', timestamp: new Date().toISOString() });
  } catch (e) {
    console.error('Health check gagal:', e.code, e.message);
    throw new ApiError(500, 'DB_ERROR', 'Database tidak dapat dihubungi');
  }
});
api.use('/auth', require('./services/auth.service'));

// ---- butuh login (atau pemanggilan antar-service)
api.use(authenticate);

// Task service (orkestrasi)
api.use('/loan-requests', require('./services/requestLoan.task'));
api.use('/loan-requests', require('./services/cancelLoan.task'));
api.use('/loan-verifications', require('./services/verifyLoan.task'));
api.use('/loan-returns', require('./services/returnLoan.task'));
api.use('/account-reactivations', require('./services/reactivateAccount.task'));
api.use('/dashboard', require('./services/dashboard.service'));
// Microservice & entity/utility service
api.use('/eligibility-checks', require('./services/eligibility.service'));
api.use('/books', require('./services/book.service'));
api.use('/users', require('./services/user.service'));
api.use('/loans', loanRouter);
api.use('/borrower-libraries', require('./services/library.service'));
const notifRouter = require('./services/notification.service');
api.use('/notifications', notifRouter);
api.use('/logs', require('./services/log.service'));

app.use('/api/v1', api);

app.use((req, res) => fail(res, 404, 'NOT_FOUND', 'Endpoint tidak ditemukan'));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof ApiError) return fail(res, err.status, err.code, err.message);
  if (err.type === 'entity.parse.failed') return fail(res, 400, 'INVALID_JSON', 'Format JSON tidak valid');
  console.error(err);
  require('./lib/logger').error(`${req.method} ${req.path}`, err);
  fail(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Get The Book API berjalan di http://localhost:${PORT}/api/v1`);
  // Cek keterlambatan saat start, lalu tiap 10 menit
  const run = () => syncOverdue().then(() => notifRouter.resendMissing()).catch((e) => console.error('syncOverdue gagal:', e.message));
  setTimeout(run, 1000);
  setInterval(run, 10 * 60 * 1000).unref();
});
