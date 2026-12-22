'use client';
import { useEffect, useState } from 'react';
import ContentImage from './ContentImage';
import { imageUrl } from '../../lib/images';
import styles from './cards.module.css';

export default function ProjectCard({ project, showDescription = false }) {
  const [open, setOpen] = useState(false);
  const photos = project.images?.length ? project.images : (project.image_url ? [{ image_url: project.image_url }] : []);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!open) return undefined;
    const key = event => { if (event.key === 'Escape') setOpen(false); if (event.key === 'ArrowRight') setIndex(i => (i + 1) % photos.length); if (event.key === 'ArrowLeft') setIndex(i => (i - 1 + photos.length) % photos.length); };
    document.body.style.overflow = 'hidden'; window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', key); };
  }, [open, photos.length]);
  const Heading = showDescription ? 'h2' : 'h3';
  return (
    <article className={`card ${styles.item}`}>
      <button type="button" className={styles.photoButton} onClick={() => setOpen(true)} aria-label={`Открыть фотографии: ${project.title}`}>
        <ContentImage src={photos[0]?.image_url} alt={project.title} />
      </button>
      <div className={styles.body}>
        <Heading>{project.title}</Heading>
        <p>{project.location} · {project.area_sqm ? `${project.area_sqm.toLocaleString('ru-RU')} м²` : `${project.quantity} ${project.unit || ''}`}</p>
        {showDescription && <p className={styles.description}>{project.description}</p>}
      </div>
      {open && photos.length > 0 && <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label="Галерея">
        <button className={styles.close} onClick={() => setOpen(false)} aria-label="Закрыть">×</button>
        {photos.length > 1 && <button className={styles.prev} onClick={() => setIndex(i => (i - 1 + photos.length) % photos.length)} aria-label="Назад">‹</button>}
        <img src={imageUrl(photos[index].image_url)} alt={`${project.title}, фото ${index + 1}`} />
        {photos.length > 1 && <button className={styles.next} onClick={() => setIndex(i => (i + 1) % photos.length)} aria-label="Вперёд">›</button>}
        <span className={styles.counter}>{index + 1} / {photos.length}</span>
      </div>}
    </article>
  );
}
