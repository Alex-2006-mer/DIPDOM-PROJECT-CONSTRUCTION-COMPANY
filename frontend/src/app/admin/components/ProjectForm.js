import EntryForm from './EntryForm';

export default function ProjectForm({ entry, ...props }) {
  return (
    <EntryForm {...props} entry={entry} project heading={entry ? 'Редактирование проекта' : 'Новый черновик'}>
      <label className="field">Местоположение
        <input name="location" minLength={2} maxLength={150} defaultValue={entry?.location || ''} />
      </label>
      <label className="field">Площадь, м²
        <input name="area_sqm" type="number" min="0" step="any" defaultValue={entry?.area_sqm || ''} />
      </label>
      <label className="field">Количество выполненных работ
        <input name="quantity" type="number" min="0" step="any" defaultValue={entry?.quantity || ''} />
      </label>
      {entry?.application_id && <label className="field"><input name="public_description_checked" type="checkbox" /> Я проверил публичное описание и адрес</label>}
    </EntryForm>
  );
}
