// Pembungkus fetch ke REST API. Alamat server: VITE_API_URL, atau otomatis host yang sedang dibuka + port 3000.
const BASE = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:3000/api/v1`;
const TOKEN_KEY = 'gtb_token';

// "Ingat saya" dicentang -> localStorage (bertahan setelah browser ditutup); tidak -> sessionStorage.
export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (t, remember = true) => {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    if (t) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
  } catch { /* abaikan */ }
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const token = getToken();
  try {
    return await fetch(BASE + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server. Pastikan server sedang berjalan.');
  }
}

// Mengembalikan isi `data` dari response sukses; melempar ApiError bila gagal.
export async function api(path, options) {
  const res = await request(path, options);
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') onUnauthorized();
    throw new ApiError(res.status, json?.code || 'ERROR', json?.message || 'Terjadi kesalahan pada server');
  }
  return json?.data;
}

// Unduh berkas (CSV) dengan token, lalu picu penyimpanan di browser.
export async function download(path, filename) {
  const res = await request(path);
  if (!res.ok) throw new ApiError(res.status, 'DOWNLOAD_FAILED', 'Gagal mengunduh data');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
