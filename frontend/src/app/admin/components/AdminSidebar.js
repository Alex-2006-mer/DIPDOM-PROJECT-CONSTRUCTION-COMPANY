import Link from 'next/link';
import styles from '../admin.module.css';

export default function AdminSidebar({ sections, current, select }) {
  return (
    <nav aria-label="Управление сайтом" className={styles.sidebar}>
      <strong>Администрирование</strong>
      {sections.map(section => (
        <button key={section} type="button" aria-current={section === current ? 'page' : undefined}
          onClick={() => select(section)}>{section}</button>
      ))}
      <Link href="/">На сайт</Link>
    </nav>
  );
}
