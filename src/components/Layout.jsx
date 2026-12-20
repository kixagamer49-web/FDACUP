import { NavLink, Link } from 'react-router-dom';
import { useState } from 'react';
import { LogoMark } from './Logo.jsx';
import { useData } from '../lib/DataContext.jsx';

export function Header() {
  const [open, setOpen] = useState(false);
  const { data, source } = useData();
  const close = () => setOpen(false);
  return (
    <header className="header">
      <div className="container header-inner">
        <Link to="/" className="brand" onClick={close} aria-label="Ir al inicio">
          <div className="brand-mark"><LogoMark /></div>
          <div className="brand-text">
            <span className="brand-kicker">Sistema de resultados y copa</span>
            <h1 className="brand-name">Copa <span>Ferrari</span></h1>
          </div>
        </Link>
        <button className="menu-toggle" aria-label="Abrir menú" aria-expanded={open} onClick={() => setOpen(v => !v)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        <nav className={`nav ${open ? 'open' : ''}`} aria-label="Principal">
          <NavLink to="/" end onClick={close}>Inicio</NavLink>
          <NavLink to="/clasificacion" onClick={close}>Pilotos</NavLink>
          <NavLink to="/constructores" onClick={close}>Constructores</NavLink>
          <NavLink to="/copa" onClick={close}>Copa</NavLink>
          <NavLink to="/carreras" onClick={close}>Carreras</NavLink>
          <NavLink to="/estadisticas" onClick={close}>Stats</NavLink>
          <NavLink to="/admin" onClick={close} className="nav-admin">Admin</NavLink>
        </nav>
      </div>
      <div className="topbar">
        <div className="container topbar-inner">
          <div className="topbar-left">
            <span className="topbar-tag">Temporada {data?.settings?.season || '2026'}</span>
            <span>{data?.settings?.totalRaces || 15} Carreras</span>
            <span>32 Pilotos</span>
          </div>
          <div className="topbar-right">
            <span className="live-pill"><span className="live-dot"></span>{source === 'supabase' ? 'En vivo' : 'Modo local'}</span>
          </div>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <div className="footer-brand">Copa <span>Ferrari</span></div>
          <div style={{color:'#8a847c', fontSize:12, marginTop:8, letterSpacing:'0.06em'}}>CLASIFICACIÓN · CONSTRUCTORES · COPA</div>
        </div>
        <div className="footer-meta">
          <div>Datos calculados a partir de resultados de carrera.</div>
          <div>Panel admin para puntos, pilotos, resultados y copa.</div>
        </div>
      </div>
    </footer>
  );
}
