import { useState } from 'react';
import { useAction } from '../useAdmin';
import ImageUpload from './ImageUpload';
import styles from '../admin.module.css';

export default function EntryForm({ entry, path, heading, onSave, onCancel, children, project = false }) {
  const action = useAction();
  const [file, setFile] = useState(null);
  const [uploaded, setUploaded] = useState('');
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
    if (project && !(Number(data.area_sqm) > 0)) {
      setValidation('Площадь должна быть больше нуля.');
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
      if (project) data.area_sqm = Number(data.area_sqm);
      const saved = await request(entry ? `${path}/${entry.id}` : path, {
        method: entry ? 'PATCH' : 'POST', json: data,
      });
      onSave(saved);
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
        <ImageUpload current={entry?.image_url} required={project} uploading={uploading}
          onChange={value => { setUploaded(''); setFile(value); }} />
        <div className={styles.actions}>
          <button type="submit">{action.busy ? 'Сохраняем…' : 'Сохранить'}</button>
          <button type="button" className="button-outline" onClick={onCancel}>Отмена</button>
        </div>
      </fieldset>
      {(validation || action.error) && <div role="alert">{validation || action.error}</div>}
    </form>
  );
}
