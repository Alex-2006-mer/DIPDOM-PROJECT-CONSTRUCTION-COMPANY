import EntryList from './EntryList';
import ProjectForm from './ProjectForm';
import styles from '../admin.module.css';

export default function ProjectsPanel() {
  return (
    <EntryList path="/api/admin/projects" Form={ProjectForm}
      addLabel="Добавить проект" empty="Проектов пока нет.">
      {(project, patch, busy) => (
        <>
          <div>{project.location} · {project.area_sqm.toLocaleString('ru-RU')} м²</div>
          <div className={styles.actions}>
            <strong>{project.is_published ? 'Опубликован' : 'Черновик'}</strong>
            <button type="button" className="button-outline" disabled={busy}
              onClick={() => patch(project.id, { is_published: !project.is_published })}>
              {project.is_published ? 'Снять с публикации' : 'Опубликовать'}
            </button>
          </div>
        </>
      )}
    </EntryList>
  );
}
