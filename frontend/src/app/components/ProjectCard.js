import ContentImage from './ContentImage';
import styles from './cards.module.css';

export default function ProjectCard({ project, showDescription = false }) {
  const Heading = showDescription ? 'h2' : 'h3';
  return (
    <article className={`card ${styles.item}`}>
      <ContentImage src={project.image_url} alt={project.title} />
      <div className={styles.body}>
        <Heading>{project.title}</Heading>
        <p>{project.location} · {project.area_sqm.toLocaleString('ru-RU')} м²</p>
        {showDescription && <p className={styles.description}>{project.description}</p>}
      </div>
    </article>
  );
}
