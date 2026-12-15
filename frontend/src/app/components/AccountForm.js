'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { requestApi } from '../../lib/api';
import styles from './account.module.css';

function accountError(error) {
  if (error.name === 'SecurityError') return 'Разрешите хранение данных сайта в браузере и повторите вход.';
  switch (error.status) {
    case 401: return 'Неверная почта или пароль.';
    case 403: return 'Доступ к аккаунту ограничен.';
    case 409: return 'Этот адрес уже зарегистрирован. Войдите в аккаунт.';
    case 422: return 'Проверьте адрес электронной почты и заполнение полей.';
    case 429: return 'Слишком много попыток. Повторите через минуту.';
    default: return error.status ? 'Ошибка сервера. Попробуйте позже.' : 'Нет ответа от сервера. Проверьте соединение.';
  }
}

export default function AccountForm({ register = false }) {
  const router = useRouter();
  const { login, loading } = useAuth();
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (loading || pending.current) return;
    const fields = new FormData(event.currentTarget);
    const email = fields.get('email').trim();
    const password = fields.get('password');
    const name = fields.get('name')?.trim();
    if (register && name.length < 2) return setError('Укажите имя длиной от 2 символов.');
    if (register && password !== fields.get('confirm')) return setError('Пароли не совпадают.');
    setError('');
    setBusy(true);
    const controller = new AbortController();
    pending.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    try {
      if (register) {
        await requestApi('/api/auth/register', {
          method: 'POST', json: { name, email, password }, signal,
        });
        router.replace('/login');
      } else {
        await login(email, password, signal);
        router.replace('/calculator');
      }
    } catch (err) {
      setError(accountError(err));
      pending.current = null;
      setBusy(false);
    }
  }

  return (
    <form className={`card form ${styles.account}`} onSubmit={submit}>
      <h1>{register ? 'Регистрация' : 'Вход в аккаунт'}</h1>
      {register && <label className="field">Имя
        <input name="name" autoComplete="name" minLength={2} maxLength={100} required />
      </label>}
      <label className="field">Электронная почта
        <input type="email" name="email" autoComplete="email" maxLength={100} required />
      </label>
      <label className="field">Пароль
        <input type="password" name="password" required
          autoComplete={register ? 'new-password' : 'current-password'}
          minLength={register ? 8 : undefined} maxLength={register ? 128 : undefined} />
        {register && <small>От 8 до 128 символов</small>}
      </label>
      {register && <label className="field">Повторите пароль
        <input type="password" name="confirm" autoComplete="new-password" maxLength={128} required />
      </label>}
      {error && <div role="alert">{error}</div>}
      <button disabled={busy || loading} type="submit">
        {busy ? 'Отправляем…' : register ? 'Зарегистрироваться' : 'Войти'}
      </button>
      <p>{register ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
        <Link href={register ? '/login' : '/register'}>{register ? 'Войти' : 'Зарегистрироваться'}</Link>
      </p>
    </form>
  );
}
