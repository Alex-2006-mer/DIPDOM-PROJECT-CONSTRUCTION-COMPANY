import { Suspense } from 'react';
import { requestApi } from '../../lib/api';
import DataState from './DataState';
import styles from './catalog.module.css';

async function Results({ path, include, failure, empty, children }) {
  let items;
  try {
    items = await requestApi(path, { signal: AbortSignal.timeout(8000) });
    if (!Array.isArray(items)) throw new Error('Некорректный формат данных');
  } catch (error) {
    const message = error.status ? error.message : 'Сервер не ответил или вернул некорректные данные.';
    return (
      <DataState error>
        <div className={styles.failure}>
          <span>{failure} {message}</span>
          <a className="button button-outline" href="">Повторить запрос</a>
        </div>
      </DataState>
    );
  }

  const visible = include ? items.filter(include) : items;
  return visible.length ? children(visible) : <DataState>{empty}</DataState>;
}

export default function CatalogSection({ title, description, loading, ...props }) {
  return (
    <section>
      <h1>{title}</h1>
      <p className={styles.intro}>{description}</p>
      <Suspense fallback={<DataState>{loading}</DataState>}>
        <Results {...props} />
      </Suspense>
    </section>
  );
}
