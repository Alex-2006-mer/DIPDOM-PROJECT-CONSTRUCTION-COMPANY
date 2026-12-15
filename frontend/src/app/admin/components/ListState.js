import DataState from '../../components/DataState';

export default function ListState({ list, empty, children }) {
  if (list.error) return <DataState error>{list.error}{' '}
    <button type="button" onClick={list.reload}>Обновить список</button>
  </DataState>;
  if (!list.items) return <DataState>Загрузка…</DataState>;
  return list.items.length ? children : <DataState>{empty}</DataState>;
}
