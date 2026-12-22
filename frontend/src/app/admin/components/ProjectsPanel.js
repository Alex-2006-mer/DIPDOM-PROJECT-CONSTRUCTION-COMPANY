import { useContext, useState } from 'react';
import EntryList from './EntryList';
import ProjectForm from './ProjectForm';
import styles from '../admin.module.css';
import { AdminApi } from '../useAdmin';
import { imageUrl } from '../../../lib/images';

function ProjectImages({ project, busy, reload }) {
  const request = useContext(AdminApi);
  const [notice, setNotice] = useState('');
  async function call(path, options) {
    if (busy) return;
    try { await request(path, options); setNotice('Сохранено'); reload(); } catch (error) { setNotice(error.message); }
  }
  if (!project.images?.length) return <small>Фотографии ещё не добавлены.</small>;
  return <div className={styles.photoGrid}>{project.images.map(image => <div className={styles.photoTile} key={image.id}>
    <img src={imageUrl(image.image_url)} alt="Фотография проекта" />
    {image.is_cover && <span className={styles.coverBadge}>Главная</span>}
    <div className={styles.photoControls}>
      <button type="button" className={styles.iconButton} title="Сделать главной" aria-label="Сделать главной" disabled={busy || image.is_cover} onClick={() => call(`/api/admin/project-images/${image.id}/cover`, { method: 'PATCH' })}>★</button>
      <button type="button" className={styles.iconButton} title="Удалить фотографию" aria-label="Удалить фотографию" disabled={busy} onClick={() => call(`/api/admin/project-images/${image.id}`, { method: 'DELETE' })}>×</button>
    </div>
  </div>)}</div>;
}

export default function ProjectsPanel() {
  const [publicationStatus, setPublicationStatus] = useState('');
  const filter = project => !publicationStatus || (publicationStatus === 'published' ? project.is_published : !project.is_published);
  return (
    <EntryList path="/api/admin/projects" Form={ProjectForm}
      imageForEntry={project => project.images?.find(image => image.is_cover)?.image_url || project.image_url}
      filter={filter}
      toolbar={<div className={styles.actions}>
        <label className="field">Статус публикации
          <select value={publicationStatus} onChange={event => setPublicationStatus(event.target.value)}>
            <option value="">Все проекты</option>
            <option value="published">Опубликованные</option>
            <option value="unpublished">Неопубликованные</option>
          </select>
        </label>
      </div>}
      addLabel="Добавить проект" empty="Проектов пока нет.">
      {(project, patch, busy, reload) => (
        <>
          <div>{project.location || 'Адрес не указан'} · {project.area_sqm ? `${project.area_sqm.toLocaleString('ru-RU')} м²` : `${project.quantity || '—'} ${project.unit || ''}`}</div>
          <ProjectImages project={project} busy={busy} reload={reload} />
          <small>{project.application_id ? `Заявка №${project.application_id}` : ''}</small>
          <div className={styles.actions}>
            <strong>{project.is_published ? 'Опубликован' : 'Черновик'}</strong>
            <button type="button" className="button-outline" disabled={busy}
               onClick={() => {
                 if (project.is_published || window.confirm('Подтверждаю, что проверил публичное описание и адрес.')) {
                   patch(project.id, { is_published: !project.is_published, public_description_checked: true });
                 }
               }}>
              {project.is_published ? 'Снять с публикации' : 'Опубликовать'}
            </button>
          </div>
        </>
      )}
    </EntryList>
  );
}
