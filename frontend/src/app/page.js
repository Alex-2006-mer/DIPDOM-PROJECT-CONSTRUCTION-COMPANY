import Link from 'next/link';
import { Suspense } from 'react';
import { requestApi } from '../lib/api';
import ApplicationForm from './components/ApplicationForm';
import ServiceCard from './components/ServiceCard';
import ProjectCard from './components/ProjectCard';
import DataState from './components/DataState';
import styles from './home.module.css';

export const dynamic = 'force-dynamic';

async function Preview({ projects = false }) {
  let items;
  try {
    items = await requestApi(projects ? '/api/projects' : '/api/services', {
      signal: AbortSignal.timeout(8000),
    });
    if (!Array.isArray(items)) throw new Error('Некорректный ответ сервера');
  } catch (error) {
    const reason = error.status ? error.message : 'Проверьте соединение или повторите попытку позже.';
    return <DataState error>Не удалось загрузить {projects ? 'проекты' : 'услуги'}. {reason}</DataState>;
  }

  const visible = projects ? items.filter(item => item.is_published === true) : items;
  if (!visible.length) {
    return <DataState>{projects ? 'Пока нет опубликованных проектов.' : 'В каталоге пока нет услуг.'}</DataState>;
  }

  return (
    <div className={styles.grid}>
      {visible.slice(0, 3).map(item => projects
        ? <ProjectCard key={item.id} project={item} />
        : <ServiceCard key={item.id} service={item} />
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className={styles.home}>
      <section className={styles.hero}>
        <div>
          <h1>Строительство и ремонт под ключ</h1>
          <p>Строим загородные дома, ремонтируем квартиры и выполняем отделочные работы в Москве и Московской области.</p>
          <div className={styles.actions}>
            <Link className="button" href="/calculator">Рассчитать стоимость</Link>
            <Link className="button button-outline" href="/services">Наши услуги</Link>
          </div>
        </div>
        <img src="/house.jpg" alt="" width="1200" height="796" />
      </section>

      <section>
        <div className={styles.heading}>
          <h2>Наши услуги</h2>
          <Link href="/services">Все услуги</Link>
        </div>
        <Suspense fallback={<DataState>Загружаем услуги…</DataState>}>
          <Preview />
        </Suspense>
      </section>

      <section>
        <div className={styles.heading}>
          <h2>Выполненные проекты</h2>
          <Link href="/portfolio">Все проекты</Link>
        </div>
        <Suspense fallback={<DataState>Загружаем проекты…</DataState>}>
          <Preview projects />
        </Suspense>
      </section>

      <div className={styles.contact}>
        <section>
          <h2>О компании</h2>
          <p>«СтройПрофи Москва» занимается строительством и ремонтом жилых и коммерческих помещений в Москве и Московской области.</p>
          <p>Выполняем демонтаж, внутреннюю отделку квартир и офисов, утепление и отделку фасадов.</p>
        </section>
        <ApplicationForm />
      </div>
    </div>
  );
}
