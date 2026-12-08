import axios from 'axios';
const api = axios.create({ baseURL: '/api' });
api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('wh-token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
api.interceptors.response.use((r) => r, (err) => {
  if (err.response?.status === 401 && !err.config.url.includes('/auth/login')) {
    localStorage.removeItem('wh-token');
    if (!location.pathname.startsWith('/login')) location.href = '/login';
  }
  return Promise.reject(err);
});
export const errMsg = (e) => {
  if (e?.response?.status === 413) return 'Files are too large. Upload at most 4 MB at a time.';
  return e?.response?.data?.message || e?.message || 'Something went wrong';
};
export const toForm = (obj, files = []) => {
  const fd = new FormData();
  Object.entries(obj).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') fd.append(k, v); });
  files.forEach((f) => fd.append('files', f));
  return fd;
};
export async function fetchFileBlob(id, inline = false) {
  const r = await api.get(`/attachments/${id}${inline ? '?inline=1' : ''}`, { responseType: 'blob' });
  return URL.createObjectURL(r.data);
}
export async function downloadFile(id, name) {
  const url = await fetchFileBlob(id);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function downloadUrl(path, name) {
  const r = await api.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(r.data);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export default api;
