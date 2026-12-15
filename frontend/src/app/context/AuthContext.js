'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { requestApi } from '../../lib/api';

const AuthContext = createContext(null);
const storageKey = 'access_token';

function profile(token, signal) {
  return requestApi('/api/auth/me', { token, signal });
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ user: null, token: null, revision: 0 });
  const [loading, setLoading] = useState(true);
  const [restoreError, setRestoreError] = useState(false);
  const [notice, setNotice] = useState('');
  const attempt = useRef(0);
  const [retry, setRetry] = useState(0);

  const replaceSession = useCallback((user, token) => {
    setSession(previous => ({ user, token, revision: previous.revision + 1 }));
    setRestoreError(false);
    setNotice('');
    setLoading(false);
  }, []);

  const logout = useCallback(() => {
    attempt.current++;
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // Доступ к хранилищу может быть отключён в браузере.
    }
    replaceSession(null, null);
  }, [replaceSession]);

  const expireSession = useCallback(token => {
    if (token && session.token === token) {
      logout();
      setNotice('Сессия завершена. Войдите снова для расчёта с персональной скидкой.');
    }
  }, [logout, session.token]);

  useEffect(() => {
    const id = ++attempt.current;
    const controller = new AbortController();
    async function restoreSession() {
      try {
        const token = sessionStorage.getItem(storageKey);
        if (!token) return;
        const user = await profile(token, AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]));
        if (id === attempt.current) replaceSession(user, token);
      } catch (error) {
        if (id !== attempt.current) return;
        if (error.status === 401) {
          logout();
          setNotice('Сессия завершена. Войдите снова для расчёта с персональной скидкой.');
        } else setRestoreError(true);
      } finally {
        if (id === attempt.current) setLoading(false);
      }
    }
    restoreSession();
    return () => { attempt.current++; controller.abort(); };
  }, [logout, retry, replaceSession]);

  async function login(email, password, signal) {
    const id = ++attempt.current;
    const data = await requestApi('/api/auth/login', {
      method: 'POST', json: { email, password }, signal,
    });
    const user = await profile(data.access_token, signal);
    if (id !== attempt.current || signal?.aborted) throw new DOMException('Вход отменён', 'AbortError');
    sessionStorage.setItem(storageKey, data.access_token);
    replaceSession(user, data.access_token);
  }

  return (
    <AuthContext.Provider value={{ ...session, loading, restoreError, login, logout, expireSession }}>
      {restoreError && (
        <div className="container card" role="alert">
          <p>Не удалось проверить сессию. Расчёт и отправка заявок приостановлены.</p>
          <button type="button" onClick={() => { setLoading(true); setRestoreError(false); setRetry(n => n + 1); }}>Повторить</button>{' '}
          <button type="button" className="button-outline" onClick={logout}>Выйти из аккаунта</button>
        </div>
      )}
      {notice && <p className="container" role="status">{notice}</p>}
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('Для авторизации требуется AuthProvider');
  return context;
}
