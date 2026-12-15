import SiteLinks from './SiteLinks';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-row">
        <div>
          <strong>СтройПрофи Москва</strong>
          <p>Строительные и отделочные работы в Москве и Московской области.</p>
        </div>
        <nav aria-label="Ссылки в подвале"><SiteLinks /></nav>
      </div>
    </footer>
  );
}
