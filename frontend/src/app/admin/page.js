'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import DataState from '../components/DataState';
import { requestApi } from '../../lib/api';
import AdminSidebar from './components/AdminSidebar';
import { AdminApi, errorText } from './useAdmin';
import styles from './admin.module.css';

import ApplicationsPanel from './components/ApplicationsPanel';
import ServicesPanel from './components/ServicesPanel';
import ClientsPanel from './components/ClientsPanel';
import ProjectsPanel from './components/ProjectsPanel';

const panels = {
  Заявки: ApplicationsPanel,
  Услуги: ServicesPanel,
  Клиенты: ClientsPanel,
  Портфолио: ProjectsPanel,
};

export default function AdminPage() {
  const { user, token, revision, loading, restoreError, expireSession } = useAuth();
  if (loading) return <DataState>Восстанавливаем сессию…</DataState>;
  if (restoreError) return null;
  if (!user || !token) return <DataState>Для доступа к панели <Link href="/login">войдите в аккаунт</Link>.</DataState>;
  if (user.role !== 'admin') return <DataState error>Недостаточно прав доступа.</DataState>;
  return <VerifiedPanel key={revision} token={token} expireSession={expireSession} />;
}

function VerifiedPanel({ token, expireSession }) {
  const [section, setSection] = useState('Заявки');
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const request = useCallback(async (path, options = {}) => {
    try {
      return await requestApi(path, { ...options, token });
    } catch (err) {
      if (err.status === 401) expireSession(token);
      if (err.status === 403) {
        setVerified(false);
        setError('Недостаточно прав доступа.');
      }
      throw err;
    }
  }, [token, expireSession]);

  useEffect(() => {
    const controller = new AbortController();
    request('/api/admin/check', { signal: controller.signal })
      .then(() => { if (!controller.signal.aborted) setVerified(true); })
      .catch(err => { if (!controller.signal.aborted) setError(errorText(err)); });
    return () => controller.abort();
  }, [attempt, request]);

  if (error) return <DataState error>{error}{' '}
    <button type="button" onClick={() => { setError(''); setAttempt(n => n + 1); }}>Проверить снова</button>
  </DataState>;
  if (!verified) return <DataState>Проверяем права администратора…</DataState>;
  const Panel = panels[section];
  return (
    <AdminApi.Provider value={request}>
      <div className={styles.layout}>
        <AdminSidebar sections={Object.keys(panels)} current={section} select={setSection} />
        <section className={styles.panel}>
          <h1>{section}</h1>
          <Panel />
        </section>
      </div>
    </AdminApi.Provider>
  );
}
