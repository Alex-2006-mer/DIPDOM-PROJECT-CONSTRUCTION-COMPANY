import EntryForm from './EntryForm';

export default function ProjectForm({ entry, ...props }) {
  return (
    <EntryForm {...props} entry={entry} project heading={entry ? 'Редактирование проекта' : 'Новый черновик'}>
      <label className="field">Местоположение
        <input name="location" required minLength={2} maxLength={150} defaultValue={entry?.location} />
      </label>
      <label className="field">Площадь, м²
        <input name="area_sqm" type="number" required min="0" step="any" defaultValue={entry?.area_sqm} />
      </label>
    </EntryForm>
  );
}
