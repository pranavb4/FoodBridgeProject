const BASE = import.meta.env.VITE_API_URL || '';
export async function api(path, { method = 'GET', body, token } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), method === "GET" ? 15000 : 60000);
  let response;
  try {
    response = await fetch(BASE + '/api' + path, {
      method, signal: controller.signal, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new Error(method === 'GET' ? 'Cannot reach FoodBridge. Check your connection.' :
      'No confirmation received. Refresh and check before submitting again.');
  } finally { clearTimeout(timer); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(data.message || 'Request failed. Try again.'); error.status = response.status; throw error; }
  return data;
}
export const money = paise => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format((paise || 0) / 100);
export const dateTime = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
export function localInput(date) {
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16);
}

export async function fetchPhoto(id, kind, token, signal) {
  const response = await fetch(BASE + '/api/donations/' + id + '/photos/' + kind, {
    headers: { Authorization: 'Bearer ' + token }, signal, cache: 'no-store'
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/png')) {
    throw new Error('Photo unavailable.');
  }
  const image = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(image);
  });
}
