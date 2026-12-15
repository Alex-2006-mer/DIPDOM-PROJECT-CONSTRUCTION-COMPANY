'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import SiteLinks from './SiteLinks';

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const current = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const close = () => setOpen(false);

  useEffect(() => { setOpen(false); }, [current]);

  function handleKey(event) {
    if (open && event.key === 'Escape') {
      close();
      toggle.current.focus();
    }
  }

  function accountLink(href, title, className) {
    return (
      <Link href={href} className={className} onClick={close}
        aria-current={current === href ? 'page' : undefined}>
        {title}
      </Link>
    );
  }

  return (
    <header className="site-header" onKeyDown={handleKey}>
      <div className="container header-row">
        <Link className="brand" href="/" onClick={close}>
          СтройПрофи <span>Москва</span>
        </Link>
        <button type="button" ref={toggle} className="button button-outline menu-toggle"
          aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>
          {open ? 'Закрыть' : 'Меню'}
        </button>
        <nav id="site-menu" aria-label="Основная навигация" className={open ? 'is-open' : ''}>
          <SiteLinks current={current} onNavigate={close} />
          {!loading && (
            <div className="account">
              {user ? (
                <>
                  {user.role === 'admin' && accountLink('/admin', 'Админ-панель')}
                  <span className="user-name">{user.name}</span>
                  <button type="button" className="button button-outline"
                    onClick={() => { close(); logout(); }}>Выйти</button>
                </>
              ) : (
                <>
                  {accountLink('/login', 'Войти')}
                  {accountLink('/register', 'Регистрация', 'button')}
                </>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
