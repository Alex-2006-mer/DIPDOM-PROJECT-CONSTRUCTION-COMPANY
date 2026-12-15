import { useState } from 'react';
import { formatDate, formatPrice } from '../../../lib/format';
import { useAction, useList } from '../useAdmin';
import ListState from './ListState';
import styles from '../admin.module.css';

const statuses = ['Новая заявка', 'В работе', 'Завершена'];

export function ApplicationsTable({ rows, onStatus, busy }) {
  return (
    <div className={styles.scroll} tabIndex={0} role="region" aria-label="Список заявок">
      <table>
        <thead><tr>
          <th>№ и дата</th><th>Клиент и контакты</th><th>Работы</th><th>Стоимость</th><th>Статус</th>
        </tr></thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id}>
              <td>№ {row.id}<small>{formatDate(row.created_at)}</small></td>
              <td><strong>{row.client_name}</strong><div>{row.phone}</div><small>{row.email || 'Почта не указана'}</small></td>
              <td>{row.description}</td>
              <td>{formatPrice(row.estimated_cost)}</td>
              <td>{onStatus ? (
                <select aria-label={`Статус заявки № ${row.id}`} value={row.status} disabled={busy}
                  onChange={event => onStatus(row.id, event.target.value)}>
                  {statuses.map(status => <option key={status}>{status}</option>)}
                </select>
              ) : row.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ApplicationsPanel() {
  const list = useList('/api/admin/applications');
  const action = useAction();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const search = query.trim().toLowerCase();
  const digits = search.replace(/\D/g, '');
  const rows = list.items?.filter(row =>
    (!status || row.status === status) &&
    (row.client_name.toLowerCase().includes(search) ||
      (digits && row.phone.replace(/\D/g, '').includes(digits)))
  );

  function change(id, status) {
    action.run(async request => {
      const saved = await request(`/api/admin/applications/${id}`, { method: 'PATCH', json: { status } });
      list.update(saved);
    });
  }

  return (
    <ListState list={list} empty="Заявок пока нет.">
      <div className={styles.actions}>
        <label className="field">Имя или телефон
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <label className="field">Статус
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Все статусы</option>
            {statuses.map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {action.error && <div role="alert">{action.error}</div>}
      {rows?.length ? <ApplicationsTable rows={rows} onStatus={change} busy={action.busy} />
        : <p role="status">По этим условиям заявок нет.</p>}
    </ListState>
  );
}
