// LogService (utility service): membaca jejak audit transaksi dan log error. Penulisan lewat lib/logger.js.
const express = require('express');
const db = require('../lib/db');
const { ok } = require('../lib/respond');
const { allow } = require('../middleware/auth');

const router = express.Router();

// GET /logs/audit?loanId=&limit=
router.get('/audit', allow('admin'), async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const where = req.query.loanId ? 'WHERE loan_id = ?' : '';
  const [items] = await db.query(
    `SELECT id AS logId, loan_id AS loanId, user_id AS userId, action, detail, source_ip AS sourceIp, device, created_at AS createdAt
     FROM audit_logs ${where} ORDER BY id DESC LIMIT ${limit}`,
    req.query.loanId ? [req.query.loanId] : []
  );
  ok(res, 200, 'Audit log transaksi', { items, total: items.length });
});

// GET /logs/errors?limit=
router.get('/errors', allow('admin'), async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const [items] = await db.query(
    `SELECT id AS logId, operation, loan_id AS loanId, message, created_at AS createdAt FROM error_logs ORDER BY id DESC LIMIT ${limit}`
  );
  ok(res, 200, 'Log error', { items, total: items.length });
});

module.exports = router;
