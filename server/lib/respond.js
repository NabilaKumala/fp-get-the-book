// Format response seragam untuk seluruh service:
//   sukses : { success: true,  message, data }
//   gagal  : { success: false, code, message }

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const ok = (res, status, message, data) =>
  res.status(status).json({ success: true, message, data });

const fail = (res, status, code, message) =>
  res.status(status).json({ success: false, code, message });

module.exports = { ApiError, ok, fail };
