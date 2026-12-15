'use client';

import { useEffect, useRef, useState } from 'react';
import ApplicationForm from '../components/ApplicationForm';
import { useAuth } from '../context/AuthContext';
import { requestApi } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import styles from './calculator.module.css';

function Result({ result }) {
  const rows = result && [
    ['Услуга', result.service_title],
    ['Количество', Number(result.quantity).toLocaleString('ru-RU') + ' ' + result.unit],
    ['Тариф', formatPrice(result.price_per_unit) + ' за ' + result.unit],
    ['Стоимость до скидки', formatPrice(result.subtotal)],
    ['Персональная скидка', result.discount_percent + ' %'],
    ['Размер скидки', formatPrice(result.discount_amount)],
    ['Итого', formatPrice(result.total)],
  ];
  return (
    <section className={`card ${styles.result}`} aria-live="polite">
      <h2>Предварительная стоимость</h2>
      {rows ? (
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      ) : <p>Выберите услугу, укажите количество и нажмите «Рассчитать стоимость».</p>}
    </section>
  );
}

export default function Calculator(props) {
  const { revision } = useAuth();
  // Новая сессия сбрасывает и результат, и привязанную к нему заявку.
  return <Estimate key={revision} {...props} />;
}

function Estimate({ services, initialId }) {
  const { token, loading, restoreError, expireSession } = useAuth();
  const [selected, setSelected] = useState(String(initialId ?? ''));
  const [quantity, setQuantity] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef(null);
  const service = services.find(item => String(item.id) === selected);
  const blocked = loading || restoreError || !service;

  useEffect(() => () => active.current?.abort(), []);

  function reset() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setResult(null);
    setError('');
  }

  async function calculate(event) {
    event.preventDefault();
    if (blocked || active.current) return;
    const amount = quantity.trim().replace(',', '.');
    if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setError('Укажите количество от 0,01 до 99 999 999,99 с точностью до двух знаков после запятой.');
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const data = await requestApi('/api/calculator', {
        method: 'POST', token, signal: controller.signal,
        json: { service_id: service.id, quantity: amount },
      });
      if (controller.signal.aborted) return;
      if (data.service_id !== service.id || Number(data.quantity) !== Number(amount)) {
        setError('Параметры ответа изменились. Повторите расчёт.');
        return;
      }
      setResult(data);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err.status === 401 && token) expireSession(token);
      else if (err.status === 422) setError('Проверьте услугу и количество.');
      else if (err.status === 429) setError('Слишком много запросов. Повторите расчёт через минуту.');
      else if (err.status === 404) setError('Услуга больше недоступна. Обновите страницу.');
      else setError('Не удалось рассчитать стоимость. Проверьте подключение и повторите запрос.');
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <>
      <div className={styles.columns}>
        <form className="form card" onSubmit={calculate}>
          <h2>Параметры работ</h2>
          <label className="field">Услуга
            <select value={selected} required onChange={event => { reset(); setSelected(event.target.value); }}>
              {!initialId && <option disabled value="">Выберите услугу</option>}
              {services.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
            </select>
          </label>
          {!service && <div role="alert">Услуга из ссылки не найдена. Выберите услугу из списка.</div>}
          <label className="field">Количество{service && `, ${service.unit}`}
            <input inputMode="decimal" value={quantity} placeholder="Например, 12,5" required
              onChange={event => { reset(); setQuantity(event.target.value); }} />
          </label>
          {service && <div>Тариф — <strong>{formatPrice(result?.price_per_unit ?? service.price_per_unit)} за {result?.unit ?? service.unit}</strong></div>}
          {error && <div role="alert">{error}</div>}
          <button type="submit" disabled={busy || blocked}>
            {loading ? 'Проверяем сессию…' : busy ? 'Рассчитываем…' : 'Рассчитать стоимость'}
          </button>
        </form>
        <Result result={result} />
      </div>
      {result && !blocked && (
        <div className={styles.application}>
          <ApplicationForm serviceId={result.service_id} quantity={result.quantity}
            estimatedCost={result.total}
            initialDescription={`Расчёт из калькулятора: ${result.service_title}, ${result.quantity} ${result.unit}.`} />
        </div>
      )}
    </>
  );
}
