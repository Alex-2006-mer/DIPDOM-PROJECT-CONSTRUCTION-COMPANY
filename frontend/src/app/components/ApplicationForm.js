'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { requestApi } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import styles from './application.module.css';

function errorMessage(error) {
  if (error.status === 401) return 'Срок действия сессии истёк. Войдите снова и повторите отправку.';
  if (error.status === 429) return 'Слишком много заявок. Повторите попытку через минуту.';
  if (error.status === 422 && Array.isArray(error.detail)) {
    const field = error.detail[0]?.loc?.at(-1);
    const messages = {
      phone: 'Укажите телефон с 10–15 цифрами. Допустимы пробелы, скобки, дефисы и плюс в начале.',
      client_name: 'Укажите имя длиной от 2 до 100 символов.',
      description: 'Опишите работы подробнее, минимум 5 символов.',
      email: 'Проверьте адрес электронной почты.',
    };
    return messages[field] || 'Проверьте данные заявки и параметры расчёта.';
  }
  if (error.status) return error.message;
  return 'Не удалось получить ответ сервера. Проверьте подключение к интернету.';
}

export default function ApplicationForm(props) {
  const { revision } = useAuth();
  return <ApplicationFields key={revision} {...props} />;
}

function ApplicationFields({
  initialDescription = '', serviceId = null, quantity = null, estimatedCost = null,
}) {
  const { token, loading, restoreError, expireSession } = useAuth();
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading || restoreError || pending.current || sent) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const read = name => fields.get(name).trim();
    const controller = new AbortController();
    pending.current = controller;
    setSending(true);
    setError('');
    setSent(null);
    try {
      const saved = await requestApi('/api/applications', {
        method: 'POST',
        signal: controller.signal,
        token,
        json: {
          client_name: read('client_name'),
          phone: read('phone'),
          email: read('email') || null,
          description: read('description'),
          service_id: serviceId,
          quantity,
        },
      });
      form.reset();
      setSent(saved);
    } catch (err) {
      if (err.status === 401 && token) expireSession(token);
      setError(errorMessage(err));
    } finally {
      pending.current = null;
      setSending(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} onInput={() => setSent(null)}>
      <h2 className={styles.title}>Оставить заявку</h2>
      {!sent && estimatedCost !== null && <strong>Предварительная стоимость — {formatPrice(estimatedCost)}</strong>}
      <fieldset disabled={sending} className={styles.fields}>
        <label className="field">Имя
          <input name="client_name" autoComplete="name" required minLength={2} maxLength={100} />
        </label>
        <label className="field">Телефон
          <input name="phone" type="tel" autoComplete="tel" required maxLength={30}
            placeholder="+7 (999) 000-00-00" />
        </label>
        <label className="field">Электронная почта (необязательно)
          <input name="email" type="email" autoComplete="email" maxLength={100} />
        </label>
        <label className="field">Описание работ
          <textarea name="description" rows={4} required minLength={5}
            defaultValue={initialDescription} placeholder="Какие работы нужно выполнить и где?" />
        </label>
      </fieldset>
      <small>Нажимая кнопку, вы соглашаетесь на обработку персональных данных для обратной связи.</small>
      {error && <div role="alert">{error}</div>}
      {sent && <div role="status">
        Спасибо! Ваша заявка отправлена.
        {sent.estimated_cost != null && <p>Стоимость в заявке — {formatPrice(sent.estimated_cost)}</p>}
      </div>}
      <button type="submit" disabled={loading || restoreError || sending || Boolean(sent)}>
        {sending ? 'Отправляем…' : 'Отправить заявку'}
      </button>
    </form>
  );
}
