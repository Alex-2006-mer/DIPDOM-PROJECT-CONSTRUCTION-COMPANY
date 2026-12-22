import { useState } from 'react';
import { useAction } from '../useAdmin';
import ImageUpload from './ImageUpload';
import styles from '../admin.module.css';

export default function EntryForm({ entry, path, heading, onSave, onCancel, children, project = false }) {
  const action = useAction();
  const [file, setFile] = useState(null);
  const [uploaded, setUploaded] = useState('');
  const [projectFiles, setProjectFiles] = useState([]);
  const [projectPreviews, setProjectPreviews] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [validation, setValidation] = useState('');

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(data)) {
      data[key] = data[key].trim();
      if (data[key].length < Math.max(1, form.elements.namedItem(key).minLength || 0)) {
        setValidation('Проверьте длину поля. Пробелы по краям не учитываются.');
        form.elements.namedItem(key).focus();
        return;
      }
    }
    if (project && !Number(data.area_sqm) && !Number(data.quantity)) {
      setValidation('Укажите площадь или количество выполненных работ.');
      return;
    }
    setValidation('');
    action.run(async request => {
      let photo = uploaded;
      if (file && !photo) {
        const body = new FormData();
        body.append('file', file);
        setUploading(true);
        try {
          const response = await request('/api/admin/upload', { method: 'POST', body });
          photo = response.image_url;
          if (!photo?.startsWith('/uploads/')) {
            setValidation('Сервер не вернул путь к фотографии.');
            return;
          }
          setUploaded(photo);
        } finally {
          setUploading(false);
        }
      }
      if (photo) data.image_url = photo;
      else if (!entry && !project) data.image_url = '';
      if (project) {
        if (data.area_sqm) data.area_sqm = Number(data.area_sqm); else delete data.area_sqm;
        if (data.quantity) data.quantity = Number(data.quantity); else delete data.quantity;
        delete data.public_description_checked;
        if (entry?.application_id) data.public_description_checked = form.elements.public_description_checked?.checked === true;
      }
      const saved = await request(entry ? `${path}/${entry.id}` : path, {
        method: entry ? 'PATCH' : 'POST', json: data,
      });
      for (const selected of projectFiles) {
        const body = new FormData(); body.append('file', selected);
        const uploadedImage = await request('/api/admin/upload', { method: 'POST', body });
        await request(`/api/admin/projects/${saved.id}/images?image_url=${encodeURIComponent(uploadedImage.image_url)}`, { method: 'POST' });
      }
      if (project && projectFiles.length) {
        const projects = await request('/api/admin/projects');
        onSave(projects.find(item => item.id === saved.id) || saved);
      } else onSave(saved);
    });
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>{heading}</h2>
      <fieldset disabled={action.busy} className={styles.fields}>
        <label className="field">Название
          <input name="title" defaultValue={entry?.title} required minLength={3} maxLength={150} />
        </label>
        {children}
        <label className="field">Описание
          <textarea name="description" rows={4} required minLength={project ? 5 : 1} defaultValue={entry?.description} />
        </label>
        {!project && <ImageUpload current={entry?.image_url} required={false} uploading={uploading}
          onChange={value => { setUploaded(''); setFile(value); }} />}
        {project && <label className="field">Фотографии проекта
          <input className={styles.hiddenFileInput} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event => {
            const selected = [...event.target.files];
            setProjectFiles(current => [...current, ...selected]);
            setProjectPreviews(current => [...current, ...selected.map(file => ({
              id: `${file.name}-${file.lastModified}-${Math.random()}`,
              name: file.name,
              src: URL.createObjectURL(file),
            }))]);
            event.target.value = '';
          }} />
          <small>Можно добавлять фотографии по одной или группами.</small>
          <div className={styles.photoGrid}>
            {projectPreviews.map((preview, index) => <div className={styles.photoTile} key={preview.id}>
              <img src={preview.src} alt={`Предпросмотр: ${preview.name}`} />
              <button type="button" className={styles.photoRemove} title="Удалить выбранную фотографию" aria-label={`Удалить ${preview.name}`} onClick={() => {
                setProjectFiles(files => files.filter((_, fileIndex) => fileIndex !== index));
                setProjectPreviews(items => items.filter((_, itemIndex) => itemIndex !== index));
              }}>×</button>
            </div>)}
            <label className={styles.addPhotoTile} title="Добавить фотографии">
              <span aria-hidden="true">+</span><span>Добавить фото</span>
              <input className={styles.hiddenFileInput} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event => {
                const selected = [...event.target.files];
                setProjectFiles(current => [...current, ...selected]);
                setProjectPreviews(current => [...current, ...selected.map(file => ({ id: `${file.name}-${file.lastModified}-${Math.random()}`, name: file.name, src: URL.createObjectURL(file) }))]);
                event.target.value = '';
              }} />
            </label>
          </div>
        </label>}
        <div className={styles.actions}>
          <button type="submit">{action.busy ? 'Сохраняем…' : 'Сохранить'}</button>
          <button type="button" className="button-outline" onClick={onCancel}>Отмена</button>
        </div>
      </fieldset>
      {(validation || action.error) && <div role="alert">{validation || action.error}</div>}
    </form>
  );
}
