const price = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' });

export function formatPrice(value) {
  if (value == null || !String(value).trim()) return '—';
  return Number.isFinite(Number(value)) ? price.format(value) : '—';
}

export function formatDate(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : date.format(parsed);
}
