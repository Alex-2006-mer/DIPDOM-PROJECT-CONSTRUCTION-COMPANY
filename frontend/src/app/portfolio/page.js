import ProjectCard from '../components/ProjectCard';
import CatalogSection from '../components/CatalogSection';
import styles from '../components/catalog.module.css';

export default function PortfolioPage() {
  return (
    <CatalogSection title="Наши проекты" path="/api/projects"
      description="Выполненные строительные и отделочные работы в Москве и Московской области."
      loading="Загружаем проекты…" empty="Пока нет опубликованных проектов."
      failure="Не удалось загрузить проекты."
      include={project => project.is_published === true}>
      {projects => (
        <div className={styles.grid}>
          {projects.map(project => <ProjectCard key={project.id} project={project} showDescription />)}
        </div>
      )}
    </CatalogSection>
  );
}
