import EntryForm from './EntryForm';
import styles from '../admin.module.css';

const units = ['м²', 'м³', 'пог. м', 'шт.'];

export default function ServiceForm({ entry, ...props }) {
  return (
    <EntryForm {...props} entry={entry} heading={entry ? 'Редактирование услуги' : 'Новая услуга'}>
      <label className="field">Категория
        <input name="category" required maxLength={100} defaultValue={entry?.category} />
      </label>
      <div className={styles.actions}>
        <label className="field">Тариф за единицу, ₽
          <input name="price_per_unit" type="number" min="0.01" max="9999999999.99" step="0.01"
            required defaultValue={entry?.price_per_unit} />
        </label>
        <label className="field">Единица измерения
          <select name="unit" defaultValue={entry?.unit}>
            {units.map(unit => <option key={unit}>{unit}</option>)}
          </select>
        </label>
      </div>
    </EntryForm>
  );
}
