// Klien REST untuk komunikasi ANTAR-SERVICE.
// Task service memanggil entity/utility service lewat kontrak REST (URL, method,
// payload JSON), bukan lewat import kode service lain -> loose coupling.
const { ApiError } = require('./respond');

const base = () => `http://127.0.0.1:${process.env.PORT || 3000}/api/v1`;

async function call(method, path, body) {
  let res;
  try {
    res = await fetch(base() + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-internal-key': process.env.INTERNAL_KEY,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    throw new ApiError(502, 'SERVICE_UNAVAILABLE', 'Service tidak dapat dihubungi');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      json?.code || 'UPSTREAM_ERROR',
      json?.message || 'Terjadi kesalahan pada service'
    );
  }
  return json?.data;
}

module.exports = {
  get: (path) => call('GET', path),
  post: (path, body) => call('POST', path, body),
  put: (path, body) => call('PUT', path, body),
  del: (path) => call('DELETE', path),
};
