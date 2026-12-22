import { useState } from 'react';
import ContentImage from '../../components/ContentImage';
import { useAction, useList } from '../useAdmin';
import ListState from './ListState';
import styles from '../admin.module.css';

export default function EntryList({ path, source = path, Form, addLabel, empty, children, imageForEntry, toolbar, filter }) {
  const list = useList(source);
  const action = useAction();
  const [editing, setEditing] = useState(undefined);
  const [notice, setNotice] = useState('');

  function edit(entry) {
    action.clear();
    setNotice('');
    setEditing(entry);
  }

  function save(entry) {
    list.update(entry);
    setEditing(undefined);
    setNotice('Изменения сохранены.');
  }

  function remove(entry) {
    if (!window.confirm(`Удалить «${entry.title}»? Отменить удаление нельзя.`)) return;
    setNotice('');
    action.run(async request => {
      await request(`${path}/${entry.id}`, { method: 'DELETE' });
      list.remove(entry.id);
      setNotice('Запись удалена.');
    });
  }

  function patch(id, json) {
    setNotice('');
    action.run(async request => {
      save(await request(`${path}/${id}`, { method: 'PATCH', json }));
    });
  }

  if (editing !== undefined) return (
    <Form entry={editing} path={path} onSave={save} onCancel={() => edit(undefined)} />
  );

  const visibleItems = list.items?.filter(filter || (() => true));

  return (
    <>
      <div className={styles.actions}>
        <button type="button" disabled={!list.items || action.busy} onClick={() => edit(null)}>{addLabel}</button>
      </div>
      {notice && <div role="status">{notice}</div>}
      {action.error && <div role="alert">{action.error}</div>}
      {toolbar}
      <ListState list={list} empty={empty}>
        {visibleItems?.length ? visibleItems.map(entry => (
          <article key={entry.id} className={`card ${styles.entry}`}>
            <ContentImage src={imageForEntry ? imageForEntry(entry) : entry.image_url} alt={entry.title} />
            <div className={styles.details}>
              <h2>{entry.title}</h2>
              {children(entry, patch, action.busy, list.reload)}
              <div>{entry.description}</div>
              <div className={styles.actions}>
                <button type="button" disabled={action.busy} onClick={() => edit(entry)}>Изменить</button>
                <button type="button" className="button-outline" disabled={action.busy}
                  onClick={() => remove(entry)}>Удалить</button>
              </div>
            </div>
          </article>
        )) : list.items ? <p role="status">Проекты не найдены</p> : null}
      </ListState>
    </>
  );
}
