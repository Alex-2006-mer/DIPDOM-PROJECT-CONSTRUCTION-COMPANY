import ServiceCard from '../components/ServiceCard';
import DataState from '../components/DataState';
import CatalogSection from '../components/CatalogSection';
import styles from '../components/catalog.module.css';

function Services({ services, selected }) {
  const categories = [...new Set(services.map(service => service.category))]
    .sort((a, b) => a.localeCompare(b, 'ru'));
  const visible = selected
    ? services.filter(service => service.category === selected)
    : services;

  return (
    <>
      <nav aria-label="Категории услуг" className={styles.filters}>
        <a href="/services" aria-current={!selected ? 'page' : undefined}>Все категории</a>
        {categories.map(category => (
          <a key={category} href={`/services?category=${encodeURIComponent(category)}`}
            aria-current={selected === category ? 'page' : undefined}>
            {category}
          </a>
        ))}
      </nav>
      {visible.length ? (
        <div className={styles.grid}>
          {visible.map(service => <ServiceCard key={service.id} service={service} full />)}
        </div>
      ) : (
        <DataState>В этой категории нет услуг. Выберите другую категорию.</DataState>
      )}
    </>
  );
}

export default async function ServicesPage({ searchParams }) {
  const params = await searchParams;
  const selected = typeof params.category === 'string' ? params.category : '';
  return (
    <CatalogSection title="Наши услуги" path="/api/services"
      description="Выберите вид работ и перейдите к расчёту стоимости по тарифу за единицу."
      loading="Загружаем услуги…" empty="В каталоге пока нет услуг."
      failure="Не удалось загрузить услуги.">
      {services => <Services services={services} selected={selected} />}
    </CatalogSection>
  );
}
