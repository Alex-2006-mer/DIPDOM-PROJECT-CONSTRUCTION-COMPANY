import Link from 'next/link';

const links = [
  ['/', 'Главная'],
  ['/services', 'Услуги'],
  ['/portfolio', 'Портфолио'],
  ['/calculator', 'Калькулятор'],
];

export default function SiteLinks({ current, onNavigate }) {
  return links.map(([href, title]) => (
    <Link key={href} href={href} onClick={onNavigate}
      aria-current={current === href ? 'page' : undefined}>
      {title}
    </Link>
  ));
}
