import { formatPrice } from '../../../lib/format';
import EntryList from './EntryList';
import ServiceForm from './ServiceForm';

export default function ServicesPanel() {
  return (
    <EntryList path="/api/admin/services" source="/api/services" Form={ServiceForm}
      addLabel="Добавить услугу" empty="Услуг пока нет.">
      {service => (
        <div>{service.category} · <strong>{formatPrice(service.price_per_unit)} за {service.unit}</strong></div>
      )}
    </EntryList>
  );
}
