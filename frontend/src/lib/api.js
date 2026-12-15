const fallback = 'http://localhost:8000';
export const publicApiUrl = (process.env.NEXT_PUBLIC_API_URL || fallback).replace(/\/+$/, '');

export async function requestApi(path, { token, json, ...options } = {}) {
  if (!path.startsWith('/api/')) throw new Error('Некорректный путь API');
  const base = typeof window === 'undefined'
    ? (process.env.INTERNAL_API_URL || fallback).replace(/\/+$/, '')
    : publicApiUrl;
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json');
    options.body = JSON.stringify(json);
  }

  const response = await fetch(base + path, { cache: 'no-store', ...options, headers });
  if (response.ok) return response.status === 204 ? null : response.json();

  const data = await response.json().catch(() => null);
  const detail = data?.detail;
  const message = typeof detail === 'string' ? detail
    : response.status === 422 ? 'Проверьте значения полей'
    : response.status === 429 ? 'Слишком много запросов. Повторите попытку позже'
    : `Ошибка запроса (код ${response.status})`;
  throw Object.assign(new Error(message), { status: response.status, detail });
}
