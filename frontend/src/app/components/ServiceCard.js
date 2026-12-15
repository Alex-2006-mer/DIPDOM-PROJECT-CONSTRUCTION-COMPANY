import Link from 'next/link';
import { formatPrice } from '../../lib/format';
import ContentImage from './ContentImage';
import styles from './cards.module.css';

export default function ServiceCard({ service, full = false }) {
  const Heading = full ? 'h2' : 'h3';
  return (
    <article className={`card ${styles.item}`}>
      <ContentImage src={service.image_url} alt={service.title} />
      <div className={styles.body}>
        <span className={styles.category}>{service.category}</span>
        <Heading>{service.title}</Heading>
        <p className={full ? styles.description : styles.summary}>{service.description}</p>
        <strong>{formatPrice(service.price_per_unit)} за {service.unit}</strong>
        <Link className="button button-outline" href={`/calculator?service_id=${service.id}`}>
          Рассчитать стоимость
        </Link>
      </div>
    </article>
  );
}
