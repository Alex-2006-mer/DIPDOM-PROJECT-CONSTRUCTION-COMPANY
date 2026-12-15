import { createContext, useContext, useEffect, useRef, useState } from 'react';

export const AdminApi = createContext(null);

export function errorText(error) {
  const messages = {
    401: 'Сессия завершена. Войдите снова.',
    403: 'Недостаточно прав доступа.',
    404: 'Запись не найдена. Обновите список.',
    413: 'Файл больше 5 МБ или разрешение превышает 20 мегапикселей.',
    415: 'Выберите корректное изображение JPEG, PNG или WebP.',
    422: 'Проверьте значения полей.',
    429: 'Слишком много запросов. Попробуйте ещё раз через минуту.',
  };
  if (error.status !== 429 && typeof error.detail === 'string') return error.detail;
  return messages[error.status] || (error.status ? error.message : 'Нет ответа от сервера. Проверьте подключение.');
}

export function useList(path) {
  const request = useContext(AdminApi);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setItems(null);
    request(path, { signal: controller.signal }).then(data => {
      if (!Array.isArray(data)) throw new Error('Некорректный ответ');
      if (!controller.signal.aborted) setItems(data);
    }).catch(err => {
      if (!controller.signal.aborted) setError(errorText(err));
    });
    return () => controller.abort();
  }, [request, path, attempt]);

  function update(item) {
    setItems(rows => rows.some(row => row.id === item.id)
      ? rows.map(row => row.id === item.id ? item : row)
      : [item, ...rows]);
  }
  return { items, error, update, reload: () => setAttempt(n => n + 1),
    remove: id => setItems(rows => rows.filter(row => row.id !== id)) };
}

export function useAction() {
  const request = useContext(AdminApi);
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(task) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    try {
      await task((path, options) => request(path, { ...options, signal: controller.signal }));
    } catch (err) {
      if (!controller.signal.aborted) setError(errorText(err));
    } finally {
      setBusy(false);
      active.current = null;
    }
  }
  return { busy, error, run, clear: () => setError('') };
}
