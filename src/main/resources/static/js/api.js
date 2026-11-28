// Thin API client. The JWT lives in localStorage (web) under bf_token.
const KEY = 'bf_token';

export function getToken() { try { return localStorage.getItem(KEY); } catch (_) { return null; } }
export function setToken(t) { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (_) { /* ignore */ } }

export async function api(path, { method, body } = {}) {
  const token = getToken();
  const res = await fetch('/api' + path, {
    method: method || (body === undefined ? 'GET' : 'POST'),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.message || 'Request failed');
    e.status = res.status; e.code = data.error;
    if (res.status === 401 && token) { setToken(null); window.dispatchEvent(new Event('bf:logout')); }
    if (res.status === 403 && data.error === 'ACCOUNT_DISABLED' && token) {
      setToken(null); window.dispatchEvent(new CustomEvent('bf:logout', { detail: { message: data.message } }));
    }
    throw e;
  }
  return data;
}
