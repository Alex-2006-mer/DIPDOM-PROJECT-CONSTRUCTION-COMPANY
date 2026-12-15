import { publicApiUrl } from './api.js';

export function imageUrl(value) {
  const path = value?.trim();
  if (!path || path.includes('\\')) return null;
  if (/^https?:\/\//i.test(path)) return path;
  if (/^\/?uploads\//.test(path)) return publicApiUrl + '/' + path.replace(/^\//, '');
  return /^\/(?!\/)/.test(path) ? path : null;
}
