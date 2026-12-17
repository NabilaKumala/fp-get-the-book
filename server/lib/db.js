require('dotenv').config({ quiet: true });
const mysql = require('mysql2/promise');

// Pool koneksi bersama. dateStrings: tanggal dikembalikan sebagai string
// ('YYYY-MM-DD' / 'YYYY-MM-DD HH:mm:ss') agar tidak bergeser zona waktu.
module.exports = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  dateStrings: true,
  connectionLimit: 10,
});
