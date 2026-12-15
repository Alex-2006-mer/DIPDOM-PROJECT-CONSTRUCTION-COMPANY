import { useState } from 'react';
import { formatDate } from '../../../lib/format';
import { useAction, useList } from '../useAdmin';
import { ApplicationsTable } from './ApplicationsPanel';
import ListState from './ListState';
import styles from '../admin.module.css';

function History({ client, close }) {
  const history = useList(`/api/admin/users/${client.id}/applications`);
  return (
    <>
      <div className={styles.actions}>
        <button type="button" className="button-outline" onClick={close}>К клиентам</button>
      </div>
      <h2>Заявки клиента «{client.name}»</h2>
      <ListState list={history} empty="У клиента пока нет заявок.">
        <ApplicationsTable rows={history.items} />
      </ListState>
    </>
  );
}

function Discount({ client, update }) {
  const [value, setValue] = useState(String(client.discount_percent));
  const action = useAction();
  const valid = /^\d{1,3}$/.test(value) && Number(value) <= 100;
  function submit(event) {
    event.preventDefault();
    if (!valid || Number(value) === client.discount_percent) return;
    action.run(async request => {
      const saved = await request(`/api/admin/users/${client.id}/discount`, {
        method: 'PATCH', json: { discount_percent: Number(value) },
      });
      update(saved);
      setValue(String(saved.discount_percent));
    });
  }
  return (
    <form className={styles.actions} onSubmit={submit}>
      <input aria-label={`Скидка в процентах для ${client.name}`} inputMode="numeric" size={4}
        value={value} disabled={action.busy} onChange={event => setValue(event.target.value)} />
      <button disabled={!valid || action.busy || Number(value) === client.discount_percent}>
        {action.busy ? 'Сохраняем…' : 'Сохранить'}
      </button>
      {!valid && <span role="alert">Введите целое число от 0 до 100.</span>}
      {action.error && <span role="alert">{action.error}</span>}
    </form>
  );
}

export default function ClientsPanel() {
  const list = useList('/api/admin/users');
  const [selected, setSelected] = useState(null);
  if (selected) return <History key={selected.id} client={selected} close={() => setSelected(null)} />;
  return (
    <ListState list={list} empty="Зарегистрированных клиентов пока нет.">
      <div className={styles.scroll} role="region" aria-label="Список клиентов" tabIndex={0}>
        <table>
          <thead><tr>
            <th>№ и клиент</th><th>Регистрация</th><th>Скидка</th><th>Новая скидка, %</th><th>Заявки</th>
          </tr></thead>
          <tbody>
            {list.items?.map(client => (
              <tr key={client.id}>
                <td>№ {client.id} · {client.name}<small>{client.email}</small></td>
                <td>{formatDate(client.created_at)}</td>
                <td>{client.discount_percent} %</td>
                <td><Discount client={client} update={list.update} /></td>
                <td><button className="button-outline" type="button"
                  onClick={() => setSelected(client)}>История</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ListState>
  );
}
