import { useEffect, useState } from 'react';
import { imageUrl } from '../../../lib/images';
import styles from '../admin.module.css';

export default function ImageUpload({ current, onChange, required, uploading }) {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [broken, setBroken] = useState('');
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function choose(event) {
    const input = event.target;
    const file = input.files[0];
    input.setCustomValidity('');
    setPreview('');
    setError('');
    onChange(null);
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      input.value = '';
      const message = 'Выберите JPEG, PNG или WebP размером до 5 МБ.';
      input.setCustomValidity(message);
      setError(message);
      return;
    }
    setPreview(URL.createObjectURL(file));
    onChange(file);
  }

  const src = preview || imageUrl(current);
  return (
    <div className="field">
      <label className="field">Фотография
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose}
          required={required && !current} />
        <small>JPEG, PNG или WebP до 5 МБ. Загрузка при сохранении.</small>
      </label>
      {src && src !== broken && !src.startsWith('https://placehold.co') &&
        <img className={styles.preview} src={src} onError={() => setBroken(src)} alt="Предпросмотр фотографии" />}
      {src && broken === src && <span>Предпросмотр недоступен.</span>}
      {error && <span role="alert">{error}</span>}
      {uploading && <span role="status">Загружаем фотографию…</span>}
    </div>
  );
}
