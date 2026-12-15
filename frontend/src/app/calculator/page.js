import { Suspense } from 'react';
import { requestApi } from '../../lib/api';
import DataState from '../components/DataState';
import Calculator from './Calculator';

async function ServiceSelection({ requested }) {
  let services;
  try {
    services = await requestApi('/api/services', { signal: AbortSignal.timeout(8000) });
    if (!Array.isArray(services)) throw new Error('Некорректный каталог');
  } catch {
    return <DataState error>Не удалось загрузить услуги. <a href="">Повторить запрос</a></DataState>;
  }
  if (!services.length) return <DataState>В каталоге пока нет услуг для расчёта.</DataState>;

  const selected = requested === undefined ? services[0]
    : services.find(service => String(service.id) === requested);
  return <Calculator key={JSON.stringify(requested)} services={services} initialId={selected?.id} />;
}

export default async function CalculatorPage({ searchParams }) {
  const params = await searchParams;
  return (
    <>
      <h1>Калькулятор стоимости работ</h1>
      <Suspense fallback={<DataState>Загружаем услуги…</DataState>}>
        <ServiceSelection requested={params.service_id} />
      </Suspense>
    </>
  );
}
