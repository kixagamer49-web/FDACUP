import { useEffect, useState } from 'react';
import { useData } from '../lib/DataContext.jsx';
import { supabase, hasSupabase } from '../lib/supabase.js';
import { parseRaceCSV, mapResultRow, normalizeName, pointsForPos } from '../lib/csv.js';
import { makeSeedData } from '../lib/seed.js';
import { resolveCupMatches } from '../lib/compute.js';

const TABS = [
  ['config', 'Configuración'],
  ['drivers', 'Pilotos'],
  ['teams', 'Equipos'],
  ['races', 'Carreras'],
  ['reset', 'Reset'],
  ['results', 'Resultados'],
  ['import', 'Importar CSV'],
  ['mappings', 'Mapeos'],
  ['cup', 'Copa'],
];

const LS_KEY = 'copa-ferrari-data-v2';
const saveLocalData = (nd) => { try { localStorage.setItem(LS_KEY, JSON.stringify(nd)); } catch {} };
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'ferrari';
const AUTH_KEY = 'copa-ferrari-admin-auth';

export default function Admin() {
  const { data, setData, refresh } = useData();
  const [unlocked, setUnlocked] = useState(() => sessionStorage.getItem(AUTH_KEY) === '1');
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(hasSupabase);
  const [tab, setTab] = useState('config');
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!hasSupabase) { setAuthLoading(false); return; }
    supabase.auth.getSession().then(({ data: d }) => { setSession(d.session); setAuthLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const notify = (type, text) => { setMsg({ type, text }); window.clearTimeout(notify._t); notify._t = window.setTimeout(() => setMsg(null), 4500); };

  if (authLoading) return <div className="container section"><p>Cargando...</p></div>;
  if (!unlocked) return <PasswordGate onUnlock={() => { sessionStorage.setItem(AUTH_KEY, '1'); setUnlocked(true); }} />;
  if (hasSupabase && !session) return <Login />;

  return (
    <>
      <div className="page-hero">
        <div className="container">
          <span className="eyebrow">Panel de control</span>
          <h2 className="page-title">Admin</h2>
          <p className="page-sub">
            {hasSupabase ? `Sesión: ${session?.user?.email || 'admin'}` : 'Modo local (sin Supabase). Los cambios se guardan en este navegador.'}
            {' '}Cambia puntos, pilotos, resultados o copa y la web se recalcula al momento.
          </p>
        </div>
      </div>
      <div className="container admin-layout">
        <aside className="admin-nav">
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
          ))}
          <button onClick={() => { sessionStorage.removeItem(AUTH_KEY); setUnlocked(false); }} style={{color:'#ffb3b6'}}>Bloquear admin</button>
          {hasSupabase && (
            <button onClick={async () => { await supabase.auth.signOut(); setSession(null); }} style={{color:'#ffb3b6'}}>Cerrar sesión Supabase</button>
          )}
        </aside>
        <div className="admin-main">
          {msg && <div className={`notice ${msg.type}`}>{msg.text}</div>}
          {!hasSupabase && <div className="notice warn" style={{marginBottom:16}}>Modo local: para edición en tiempo real multi-dispositivo y cuenta admin real, configura Supabase (ver README). Ahora mismo funciona perfecto para gestionar y publicar.</div>}
          {tab === 'config' && <ConfigTab data={data} setData={setData} refresh={refresh} notify={notify} />}
          {tab === 'drivers' && <DriversTab data={data} setData={setData} refresh={refresh} notify={notify} />}
          {tab === 'teams' && <TeamsTab data={data} setData={setData} refresh={refresh} notify={notify} />}
          {tab === 'races' && <RacesTab data={data} setData={setData} refresh={refresh} notify={notify} />}
          {tab === 'reset' && <ResetTab data={data} setData={setData} refresh={refresh} notify={notify} />}
          {tab === 'results' && <ResultsTab data={data} setData={setData} refresh={refresh} notify={notify} />}
          {tab === 'import' && <ImportTab data={data} setData={setData} refresh={refresh} notify={notify} />}
          {tab === 'mappings' && <MappingsTab data={data} setData={setData} refresh={refresh} notify={notify} />}
          {tab === 'cup' && <CupTab data={data} setData={setData} refresh={refresh} notify={notify} />}
        </div>
      </div>
    </>
  );
}

function PasswordGate({ onUnlock }) {
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) { setErr(''); onUnlock(); }
    else setErr('Contraseña incorrecta.');
  };
  return (
    <div className="login-wrap">
      <div className="login-card">
        <span className="eyebrow">Área protegida</span>
        <h2>Contraseña admin</h2>
        <p>Introduce la contraseña para acceder al panel de administración.</p>
        {err && <div className="notice err">{err}</div>}
        <form onSubmit={submit} className="stack">
          <div className="field"><label>Contraseña</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoFocus /></div>
          <button className="btn btn-primary" type="submit">Entrar</button>
        </form>
      </div>
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setErr(error.message);
    setLoading(false);
  };
  return (
    <div className="login-wrap">
      <div className="login-card">
        <span className="eyebrow">Acceso restringido</span>
        <h2>Admin</h2>
        <p>Inicia sesión para editar puntuación, pilotos, resultados y copa.</p>
        {err && <div className="notice err">{err}</div>}
        <form onSubmit={submit} className="stack">
          <div className="field"><label>Email</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></div>
          <div className="field"><label>Contraseña</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></div>
          <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</button>
        </form>
        <p style={{marginTop:16, fontSize:12, color:'#8a847c'}}>El usuario admin se crea en Supabase Auth (ver README).</p>
      </div>
    </div>
  );
}

function ConfigTab({ data, setData, refresh, notify }) {
  const [s, setS] = useState({ ...data.settings, pointsSystemText: (data.settings.pointsSystem||[]).join(', ') });
  useEffect(() => setS({ ...data.settings, pointsSystemText: (data.settings.pointsSystem||[]).join(', ') }), [data.settings]);
  const save = async () => {
    const next = { ...s, pointsSystem: String(s.pointsSystemText ?? '').split(',').map(x=>Number(x.trim())).filter(n=>Number.isFinite(n)) };
    delete next.pointsSystemText;
    if (hasSupabase) {
      const { error } = await supabase.from('settings').upsert({ id: 'main', value: next });
      if (error) return notify('err', 'Error guardando: ' + error.message);
      await refresh();
    } else {
      const nd = { ...data, settings: next }; setData(nd); saveLocalData(nd);
    }
    notify('ok', 'Configuración guardada. La clasificación se recalculó.');
  };
  return (
    <div className="panel">
      <div className="panel-header"><h3 className="panel-title">Configuración y puntuación</h3></div>
      <div className="card-pad stack">
        <div className="notice warn">La puntuación define los puntos por posición. Al guardarla, toda la clasificación se recalcula automáticamente.</div>
        <div className="form-grid">
          <div className="field"><label>Nombre del torneo</label><input value={s.name||''} onChange={e=>setS({...s,name:e.target.value})} /></div>
          <div className="field"><label>Temporada</label><input value={s.season||''} onChange={e=>setS({...s,season:e.target.value})} /></div>
          <div className="field"><label>Total de carreras</label><input type="number" value={s.totalRaces||15} onChange={e=>setS({...s,totalRaces:Number(e.target.value)})} /></div>
          <div className="field"><label>Punto por vuelta rápida (0 = no)</label><input type="number" value={s.pointForFastestLap||0} onChange={e=>setS({...s,pointForFastestLap:Number(e.target.value)})} /></div>
          <div className="field full">
            <label>Sistema de puntos (por posición, separados por coma)</label>
            <input value={s.pointsSystemText??''} onChange={e=>setS({...s,pointsSystemText:e.target.value})} />
            <div className="field-hint">Ejemplo F1: 25, 18, 15, 12, 10, 8, 6, 4, 2, 1. Posición 1 = primer valor. Puedes cambiarlo cuando quieras.</div>
          </div>
        </div>
        <div className="btn-row"><button className="btn btn-primary" onClick={save}>Guardar configuración</button></div>
      </div>
    </div>
  );
}

function DriversTab({ data, setData, refresh, notify }) {
  const [drivers, setDrivers] = useState(data.drivers);
  useEffect(()=>setDrivers(data.drivers),[data.drivers]);
  const update = (id, patch) => setDrivers(ds => ds.map(d => d.id===id ? {...d, ...patch} : d));
  const add = () => setDrivers(ds => [...ds, { id: `d-${Date.now()}`, name: 'Nuevo piloto', number: (ds.reduce((m,d)=>Math.max(m,Number(d.number)||0),0)+1), teamId: data.teams[0]?.id || '', country: '' }]);
  const remove = (id) => setDrivers(ds => ds.filter(d=>d.id!==id));
  const save = async () => {
    if (hasSupabase) {
      for (const d of drivers) {
        const { error } = await supabase.from('drivers').upsert({ id: d.id, name: d.name, number: Number(d.number), team_id: d.teamId, country: d.country || '' });
        if (error) return notify('err', 'Error: ' + error.message);
      }
      for (const old of data.drivers) { if (!drivers.find(d=>d.id===old.id)) await supabase.from('drivers').delete().eq('id', old.id); }
      await refresh();
    } else {
      const nd = { ...data, drivers }; setData(nd); saveLocalData(nd);
    }
    notify('ok', 'Pilotos guardados.');
  };
  return (
    <div className="panel">
      <div className="panel-header"><h3 className="panel-title">Pilotos ({drivers.length}) y dorsales</h3><button className="btn btn-sm" onClick={add}>+ Añadir</button></div>
      <div className="table-wrap">
        <table className="data-table" style={{minWidth:900}}>
          <thead><tr><th>Dorsal</th><th>Nombre oficial</th><th>Equipo</th><th>País</th><th></th></tr></thead>
          <tbody>
            {drivers.map(d => (
              <tr key={d.id}>
                <td style={{width:90}}><input type="number" value={d.number} onChange={e=>update(d.id,{number:Number(e.target.value)})} /></td>
                <td><input value={d.name} onChange={e=>update(d.id,{name:e.target.value})} /></td>
                <td>
                  <select value={d.teamId} onChange={e=>update(d.id,{teamId:e.target.value})}>
                    <option value="">-</option>
                    {data.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </td>
                <td style={{width:100}}><input value={d.country||''} onChange={e=>update(d.id,{country:e.target.value})} /></td>
                <td style={{width:80}}><button className="btn btn-sm" onClick={()=>remove(d.id)}>Borrar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card-pad btn-row">
        <button className="btn btn-primary" onClick={save}>Guardar pilotos</button>
        <span style={{fontSize:12,color:'#8a847c'}}>El dorsal se muestra en toda la web.</span>
      </div>
    </div>
  );
}

function TeamsTab({ data, setData, refresh, notify }) {
  const [teams, setTeams] = useState(data.teams);
  useEffect(()=>setTeams(data.teams),[data.teams]);
  const update = (id, patch) => setTeams(ts => ts.map(t => t.id===id ? {...t, ...patch} : t));
  const add = () => setTeams(ts => [...ts, { id:`t-${Date.now()}`, name:'Nuevo equipo', color:'#888888', short:'NEW' }]);
  const remove = (id) => setTeams(ts => ts.filter(t=>t.id!==id));
  const save = async () => {
    if (hasSupabase) {
      for (const t of teams) { const { error } = await supabase.from('teams').upsert({ id: t.id, name: t.name, color: t.color, short: t.short || '', logo: t.logo || '' }); if (error) return notify('err', error.message); }
      for (const old of data.teams) { if (!teams.find(t=>t.id===old.id)) await supabase.from('teams').delete().eq('id', old.id); }
      await refresh();
    } else {
      const nd = { ...data, teams }; setData(nd); saveLocalData(nd);
    }
    notify('ok', 'Equipos guardados.');
  };
  return (
    <div className="panel">
      <div className="panel-header"><h3 className="panel-title">Equipos</h3><button className="btn btn-sm" onClick={add}>+ Añadir</button></div>
      <div className="table-wrap">
        <table className="data-table" style={{minWidth:760}}>
          <thead><tr><th>Nombre</th><th>Sigla</th><th>Color</th><th></th></tr></thead>
          <tbody>
            {teams.map(t => (
              <tr key={t.id}>
                <td><input value={t.name} onChange={e=>update(t.id,{name:e.target.value})} /></td>
                <td style={{width:120}}><input value={t.short||''} onChange={e=>update(t.id,{short:e.target.value})} /></td>
                <td style={{width:180}}>
                  <div style={{display:'flex', gap:8, alignItems:'center'}}>
                    <input type="color" value={t.color||'#888888'} onChange={e=>update(t.id,{color:e.target.value})} style={{width:48, padding:4, height:40}} />
                    <input value={t.color||''} onChange={e=>update(t.id,{color:e.target.value})} />
                  </div>
                </td>
                <td style={{width:80}}><button className="btn btn-sm" onClick={()=>remove(t.id)}>Borrar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card-pad"><button className="btn btn-primary" onClick={save}>Guardar equipos</button></div>
    </div>
  );
}

function RacesTab({ data, setData, refresh, notify }) {
  const [races, setRaces] = useState(data.races);
  useEffect(()=>setRaces(data.races),[data.races]);
  const update = (round, patch) => setRaces(rs => rs.map(r => r.round===round ? {...r, ...patch} : r));
  const save = async () => {
    if (hasSupabase) {
      for (const r of races) { const { error } = await supabase.from('races').upsert({ round: r.round, name: r.name, circuit: r.circuit || '', date: r.date || '', status: r.status || 'upcoming' }); if (error) return notify('err', error.message); }
      await refresh();
    } else {
      const nd = { ...data, races }; setData(nd); saveLocalData(nd);
    }
    notify('ok', 'Carreras guardadas.');
  };
  return (
    <div className="panel">
      <div className="panel-header"><h3 className="panel-title">Calendario ({races.length} carreras)</h3></div>
      <div className="table-wrap">
        <table className="data-table" style={{minWidth:760}}>
          <thead><tr><th>Ronda</th><th>Nombre</th><th>Circuito</th><th>Fecha</th><th>Estado</th></tr></thead>
          <tbody>
            {races.map(r => (
              <tr key={r.round}>
                <td style={{width:80}} className="mono-num">R{r.round}</td>
                <td><input value={r.name} onChange={e=>update(r.round,{name:e.target.value})} /></td>
                <td><input value={r.circuit||''} onChange={e=>update(r.round,{circuit:e.target.value})} /></td>
                <td style={{width:160}}><input value={r.date||''} onChange={e=>update(r.round,{date:e.target.value})} placeholder="YYYY-MM-DD" /></td>
                <td style={{width:160}}>
                  <select value={r.status||'upcoming'} onChange={e=>update(r.round,{status:e.target.value})}>
                    <option value="upcoming">Pendiente</option>
                    <option value="done">Finalizada</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card-pad"><button className="btn btn-primary" onClick={save}>Guardar carreras</button></div>
    </div>
  );
}

function ResetTab({ data, setData, refresh, notify }) {
  const [busy, setBusy] = useState(false);

  const clearR1 = async () => {
    if (!window.confirm('¿Vaciar todos los resultados de la R1? La carrera pasará a "Pendiente" y las llaves de copa asignadas a R1 quedarán sin ganador automático.')) return;
    setBusy(true);
    try {
      if (hasSupabase) {
        const { error: delErr } = await supabase.from('results').delete().eq('race_round', 1);
        if (delErr) throw delErr;
        const r1 = data.races.find(r => r.round === 1) || { round: 1, name: 'GP 1', circuit: '', date: '' };
        const { error: raceErr } = await supabase.from('races').upsert({ round: 1, name: r1.name, circuit: r1.circuit || '', date: r1.date || '', status: 'upcoming' });
        if (raceErr) throw raceErr;
        const { data: affected, error: selErr } = await supabase.from('cup_matches').select('*').eq('race_round', 1);
        if (selErr) throw selErr;
        if (affected && affected.length) {
          const payload = affected.map(m => ({ ...m, winner: null, manual_winner: false }));
          const { error: cupErr } = await supabase.from('cup_matches').upsert(payload);
          if (cupErr) throw cupErr;
        }
        await refresh();
      } else {
        const nd = { ...data };
        nd.results = nd.results.filter(r => r.raceRound !== 1);
        nd.races = nd.races.map(r => r.round === 1 ? { ...r, status: 'upcoming' } : r);
        nd.cupMatches = nd.cupMatches.map(m => m.raceRound === 1 ? { ...m, winner: null, manualWinner: false } : m);
        setData(nd); saveLocalData(nd);
      }
      notify('ok', 'R1 vaciada. Ya puedes importar el CSV o añadir los resultados a mano.');
    } catch (e) {
      notify('err', 'Error vaciando R1: ' + e.message);
    }
    setBusy(false);
  };

  const resetEverything = async () => {
    if (!window.confirm('¿Restablecer TODA la web a los datos iniciales? Se borrarán todos los resultados, mapeos, equipos, pilotos y llaves guardados (también en Supabase si está conectado).')) return;
    if (!window.confirm('Confirmación final: esta acción no se puede deshacer.')) return;
    setBusy(true);
    const seed = makeSeedData();
    try {
      if (hasSupabase) {
        const deletes = [
          supabase.from('results').delete().gte('id', 0),
          supabase.from('cup_matches').delete().neq('id', '__never__'),
          supabase.from('cup_seeds').delete().gte('seed', 0),
          supabase.from('drivers').delete().neq('id', '__never__'),
          supabase.from('teams').delete().neq('id', '__never__'),
          supabase.from('races').delete().gte('round', 0),
          supabase.from('name_mappings').delete().gte('id', 0),
          supabase.from('settings').delete().neq('id', '__never__'),
        ];
        for (const q of deletes) {
          const { error } = await q;
          if (error) throw error;
        }
        const { error: e0 } = await supabase.from('settings').upsert({ id: 'main', value: seed.settings });
        if (e0) throw e0;
        const inserts = [
          supabase.from('teams').insert(seed.teams.map(t => ({ id: t.id, name: t.name, color: t.color, short: t.short || '', logo: t.logo || '' }))),
          supabase.from('drivers').insert(seed.drivers.map(d => ({ id: d.id, name: d.name, number: d.number, team_id: d.teamId, country: d.country || '' }))),
          supabase.from('races').insert(seed.races.map(r => ({ round: r.round, name: r.name, circuit: r.circuit || '', date: r.date || '', status: r.status || 'upcoming' }))),
        ];
        for (const q of inserts) {
          const { error } = await q;
          if (error) throw error;
        }
        if (seed.results.length) {
          const { error } = await supabase.from('results').insert(seed.results.map(r => ({
            race_round: r.raceRound, driver_id: r.driverId, pos: r.pos, status: r.status, gap: r.gap,
            best_lap: r.bestLap, max_speed: r.maxSpeed, pits: r.pits, points: r.points,
            ingame_name: r.ingameName, ingame_team: r.ingameTeam,
          })));
          if (error) throw error;
        }
        if (seed.mappings.length) {
          const { error } = await supabase.from('name_mappings').insert(seed.mappings.map(m => ({ type: m.type, ingame_name: m.ingameName, canonical_id: m.canonicalId })));
          if (error) throw error;
        }
        if (seed.cupSeeds.length) {
          const { error } = await supabase.from('cup_seeds').insert(seed.cupSeeds.map(s => ({ seed: s.seed, driver_id: s.driverId })));
          if (error) throw error;
        }
        if (seed.cupMatches.length) {
          const { error } = await supabase.from('cup_matches').insert(seed.cupMatches.map(m => ({
            id: m.id, bracket: m.bracket, round_name: m.roundName, match_no: m.matchNo,
            race_round: m.raceRound, driver_a: m.driverA, driver_b: m.driverB, winner: m.winner,
            manual_winner: !!m.manualWinner, next_win: m.nextWin, next_lose: m.nextLose,
          })));
          if (error) throw error;
        }
        await refresh();
      } else {
        setData(seed); saveLocalData(seed);
      }
      notify('ok', 'Datos iniciales restaurados. R1 está vacía y lista para importar.');
    } catch (e) {
      notify('err', 'Error restaurando datos: ' + e.message);
    }
    setBusy(false);
  };

  return (
    <div className="panel">
      <div className="panel-header"><h3 className="panel-title">Reset / empezar de cero</h3></div>
      <div className="card-pad stack">
        <div className="notice warn">
          Zona de mantenimiento. <strong>Vaciar R1</strong> borra solo los resultados de la primera carrera y deja las llaves de copa de esa ronda pendientes.
          <strong> Restablecer todo</strong> vuelve a los datos iniciales (32 pilotos, equipos, calendario y bracket vacío).
        </div>
        <div className="stat-card" style={{maxWidth:520}}>
          <span className="stat-label">Resultados guardados</span>
          <div className="stat-value small">{data.results.length}</div>
          <div className="stat-meta">R1: {data.results.filter(r => r.raceRound === 1).length} filas</div>
        </div>
        <div className="btn-row">
          <button className="btn" onClick={clearR1} disabled={busy}>Vaciar solo R1</button>
          <button className="btn btn-primary" onClick={resetEverything} disabled={busy}>{busy ? 'Trabajando...' : 'Restablecer todos los datos'}</button>
        </div>
        <span style={{fontSize:12,color:'#8a847c'}}>Si estás conectado a Supabase, estas acciones también se aplican a la base de datos y se ven en todos los dispositivos.</span>
      </div>
    </div>
  );
}

function ResultsTab({ data, setData, refresh, notify }) {
  const [round, setRound] = useState(1);
  const [rows, setRows] = useState([]);

  useEffect(() => {
    setRows(data.results.filter(r => r.raceRound === Number(round)).map(r => ({ ...r })).sort((a,b)=>(Number(a.pos)||999)-(Number(b.pos)||999)));
  }, [round, data.results]);

  const update = (idx, patch) => setRows(rs => rs.map((r,i)=> i===idx ? {...r,...patch} : r));
  const add = () => setRows(rs => [...rs, {
    raceRound: Number(round),
    driverId: data.drivers[0]?.id || '',
    pos: rs.length + 1,
    status: 'FIN',
    gap: '',
    bestLap: '',
    maxSpeed: 0,
    pits: 0,
    points: 0,
    ingameName: '',
    ingameTeam: '',
  }]);
  const remove = (idx) => setRows(rs => rs.filter((_,i)=>i!==idx));

  const save = async () => {
    const clean = rows.filter(r => r.driverId).map(r => ({
      raceRound: Number(round),
      driverId: r.driverId,
      pos: Number(r.pos),
      status: r.status || 'FIN',
      gap: r.gap || '',
      bestLap: r.bestLap || '',
      maxSpeed: Number(r.maxSpeed) || 0,
      pits: Number(r.pits) || 0,
      points: Number(r.points) || 0,
      ingameName: r.ingameName || '',
      ingameTeam: r.ingameTeam || '',
    }));

    if (hasSupabase) {
      const { error: delErr } = await supabase.from('results').delete().eq('race_round', Number(round));
      if (delErr) return notify('err', 'Error borrando resultados: ' + delErr.message);
      const payload = clean.map(r => ({
        race_round: r.raceRound,
        driver_id: r.driverId,
        pos: r.pos,
        status: r.status,
        gap: r.gap,
        best_lap: r.bestLap,
        max_speed: r.maxSpeed,
        pits: r.pits,
        points: r.points,
        ingame_name: r.ingameName,
        ingame_team: r.ingameTeam,
      }));
      if (payload.length) {
        const { error } = await supabase.from('results').insert(payload);
        if (error) return notify('err', 'Error guardando resultados: ' + error.message);
      }
      await refresh();
    } else {
      const nd = { ...data };
      nd.results = [...nd.results.filter(r => r.raceRound !== Number(round)), ...clean].sort((a,b)=>a.raceRound-b.raceRound || a.pos-b.pos);
      setData(nd); saveLocalData(nd);
    }
    notify('ok', 'Resultados de R' + round + ' guardados. Clasificación y copa se recalculan.');
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <h3 className="panel-title">Editar resultados por carrera</h3>
        <button className="btn btn-sm" onClick={add}>+ Añadir fila</button>
      </div>
      <div className="card-pad stack">
        <div className="notice warn">Corrige aquí cualquier error del CSV. Al guardar, cambian clasificación, constructores y estadísticas. Para que afecte a la copa, asegúrate de que las llaves tengan asignada esta carrera y no tengan un ganador forzado manualmente.</div>
        <div className="field" style={{maxWidth:220}}>
          <label>Ronda</label>
          <select value={round} onChange={e=>setRound(Number(e.target.value))}>
            {data.races.map(r=><option key={r.round} value={r.round}>R{r.round} · {r.name}</option>)}
          </select>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data-table" style={{minWidth:1300}}>
          <thead>
            <tr>
              <th>Pos</th><th>Estado</th><th>Piloto</th><th>Gap / Tiempo</th><th>Mejor vuelta</th><th>Velocidad</th><th>Boxes</th><th>Puntos</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r,i)=>(
              <tr key={i}>
                <td style={{width:80}}><input type="number" value={r.pos} onChange={e=>update(i,{pos:Number(e.target.value)})} /></td>
                <td style={{width:100}}>
                  <select value={r.status} onChange={e=>update(i,{status:e.target.value})}>
                    <option value="FIN">FIN</option><option value="DNF">DNF</option><option value="DSQ">DSQ</option><option value="DNS">DNS</option>
                  </select>
                </td>
                <td style={{minWidth:220}}>
                  <select value={r.driverId} onChange={e=>update(i,{driverId:e.target.value})}>
                    <option value="">-</option>
                    {data.drivers.map(d=><option key={d.id} value={d.id}>#{d.number} {d.name}</option>)}
                  </select>
                </td>
                <td><input value={r.gap||''} onChange={e=>update(i,{gap:e.target.value})} /></td>
                <td><input value={r.bestLap||''} onChange={e=>update(i,{bestLap:e.target.value})} /></td>
                <td style={{width:120}}><input type="number" step="0.01" value={r.maxSpeed||0} onChange={e=>update(i,{maxSpeed:Number(e.target.value)})} /></td>
                <td style={{width:90}}><input type="number" value={r.pits||0} onChange={e=>update(i,{pits:Number(e.target.value)})} /></td>
                <td style={{width:90}}><input type="number" value={r.points||0} onChange={e=>update(i,{points:Number(e.target.value)})} /></td>
                <td style={{width:80}}><button className="btn btn-sm" onClick={()=>remove(i)}>Borrar</button></td>
              </tr>
            ))}
            {rows.length===0 && <tr><td colSpan="9"><div className="empty">No hay resultados en esta ronda. Importa el CSV o añade filas.</div></td></tr>}
          </tbody>
        </table>
      </div>
      <div className="card-pad btn-row">
        <button className="btn btn-primary" onClick={save}>Guardar resultados R{round}</button>
      </div>
    </div>
  );
}

function ImportTab({ data, setData, refresh, notify }) {
  const [round, setRound] = useState(1);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');

  const handleFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    parseAndPreview(text);
  };

  const parseAndPreview = (text) => {
    try {
      setError('');
      const rows = parseRaceCSV(text);
      const mapped = rows.map(r => mapResultRow(r, data.mappings));
      const unmapped = [];
      for (const r of mapped) {
        if (r.unmappedDriver) unmapped.push({ type: 'driver', ingameName: r.unmappedDriver });
        if (r.unmappedTeam) unmapped.push({ type: 'team', ingameName: r.unmappedTeam });
      }
      const seen = new Set();
      const unmappedUnique = unmapped.filter(u => {
        const k = u.type + '||' + normalizeName(u.ingameName);
        if (seen.has(k)) return false;
        seen.add(k); return true;
      });
      const withPoints = mapped.map(r => ({
        ...r,
        points: r.status === 'FIN' ? pointsForPos(r.pos, data.settings.pointsSystem || []) : 0,
      }));
      setPreview({ rows: withPoints, unmapped: unmappedUnique });
    } catch (e) {
      setError('No se pudo leer el CSV: ' + e.message);
      setPreview(null);
    }
  };

  const applyImport = async () => {
    if (!preview) return;
    if (preview.unmapped.length) { notify('err', 'Hay nombres sin mapear. Resuélvelos en la pestaña Mapeos antes de importar.'); return; }
    const roundNum = Number(round);
    const newResults = preview.rows.map(r => ({
      raceRound: roundNum,
      driverId: r.driverId,
      pos: r.pos,
      status: r.status,
      gap: r.gap,
      bestLap: r.bestLap,
      maxSpeed: r.maxSpeed,
      pits: r.pits,
      points: r.points,
      ingameName: r.ingameName,
      ingameTeam: r.ingameTeam,
    }));

    if (hasSupabase) {
      const { error: delErr } = await supabase.from('results').delete().eq('race_round', roundNum);
      if (delErr) return notify('err', 'Error limpiando ronda: ' + delErr.message);
      const payload = newResults.map(r => ({
        race_round: r.raceRound,
        driver_id: r.driverId,
        pos: r.pos,
        status: r.status,
        gap: r.gap,
        best_lap: r.bestLap,
        max_speed: r.maxSpeed,
        pits: r.pits,
        points: r.points,
        ingame_name: r.ingameName,
        ingame_team: r.ingameTeam,
      }));
      const { error: insErr } = await supabase.from('results').insert(payload);
      if (insErr) return notify('err', 'Error guardando resultados: ' + insErr.message);
      const raceInfo = data.races.find(x => x.round === roundNum) || { round: roundNum, name: 'GP ' + roundNum, circuit: '', date: '' };
      await supabase.from('races').upsert({ round: roundNum, name: raceInfo.name, circuit: raceInfo.circuit || '', date: raceInfo.date || '', status: 'done' });
      await refresh();
    } else {
      const nd = { ...data };
      nd.results = [...nd.results.filter(r => r.raceRound !== roundNum), ...newResults].sort((a,b)=>a.raceRound-b.raceRound || a.pos-b.pos);
      nd.races = nd.races.map(r => r.round === roundNum ? { ...r, status: 'done' } : r);
      setData(nd); saveLocalData(nd);
    }
    notify('ok', 'Carrera R' + roundNum + ' importada. Clasificación y copa actualizadas.');
    setPreview(null);
  };

  return (
    <div className="panel">
      <div className="panel-header"><h3 className="panel-title">Importar CSV de carrera (iGP Manager)</h3></div>
      <div className="card-pad stack">
        <div className="notice">Sube el CSV tal cual lo exporta iGP. El sistema mapea nombres (si ya existen en Mapeos), recalcula puntos según tu configuración y actualiza clasificación/copa. Si hay nombres nuevos, te pedirá mapearlos primero.</div>
        <div className="form-grid">
          <div className="field">
            <label>Ronda (1-15)</label>
            <input type="number" min="1" max="15" value={round} onChange={e=>setRound(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Archivo CSV</label>
            <input type="file" accept=".csv,text/csv" onChange={e=>handleFile(e.target.files?.[0])} />
          </div>
        </div>
        {error && <div className="notice err">{error}</div>}
        {preview && (
          <>
            {preview.unmapped.length > 0 ? (
              <div className="notice err">
                <strong>Hay {preview.unmapped.length} nombre(s) sin mapear.</strong> Ve a la pestaña <strong>Mapeos</strong> y añádelos (o crea el piloto/equipo). Luego vuelve a importar.
                <ul style={{margin:'10px 0 0', paddingLeft:18}}>
                  {preview.unmapped.map((u,i)=><li key={i}><code>{u.type}</code>: {u.ingameName}</li>)}
                </ul>
              </div>
            ) : (
              <div className="notice ok">Todos los nombres están mapeados. Revisa la vista previa y confirma.</div>
            )}
            <div className="table-wrap" style={{border:'1px solid var(--line)'}}>
              <table className="data-table" style={{minWidth:860}}>
                <thead><tr><th>Pos</th><th>Piloto (iGP)</th><th>Mapeado a</th><th>Equipo</th><th>Gap</th><th>Vuelta</th><th>Pts (calc)</th></tr></thead>
                <tbody>
                  {preview.rows.map((r,i) => {
                    const d = data.drivers.find(x=>x.id===r.driverId);
                    const t = data.teams.find(x=>x.id===r.teamId);
                    return (
                      <tr key={i}>
                        <td className="mono-num">{r.posDisplay || r.pos}</td>
                        <td>{r.ingameName}</td>
                        <td style={{color: d ? '#cfe8c2':'#ffb3b6'}}>{d ? ('#'+d.number+' '+d.name) : '⚠ SIN MAPEAR'}</td>
                        <td style={{color: t ? '#cfc8be':'#ffb3b6'}}>{t ? t.name : r.ingameTeam}</td>
                        <td className="mono-num">{r.gap}</td>
                        <td className="mono-num">{r.bestLap}</td>
                        <td className="mono-num">{r.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="btn-row">
              <button className="btn btn-primary" onClick={applyImport} disabled={preview.unmapped.length>0}>Importar R{round}</button>
              <button className="btn" onClick={()=>setPreview(null)}>Limpiar</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MappingsTab({ data, setData, refresh, notify }) {
  const [mappings, setMappings] = useState(data.mappings);
  const [filter, setFilter] = useState('');
  useEffect(()=>setMappings(data.mappings),[data.mappings]);
  const update = (idx, patch) => setMappings(ms => ms.map((m,i)=> i===idx ? {...m,...patch} : m));
  const add = (type) => setMappings(ms => [...ms, { type, ingameName: '', canonicalId: '' }]);
  const remove = (idx) => setMappings(ms => ms.filter((_,i)=>i!==idx));
  const save = async () => {
    const clean = mappings.filter(m => m.ingameName && m.canonicalId);
    if (hasSupabase) {
      const { error: delErr } = await supabase.from('name_mappings').delete().neq('ingame_name', '__never__');
      if (delErr) return notify('err', delErr.message);
      const payload = clean.map(m => ({ type: m.type, ingame_name: m.ingameName, canonical_id: m.canonicalId }));
      if (payload.length) {
        const { error } = await supabase.from('name_mappings').insert(payload);
        if (error) return notify('err', error.message);
      }
      await refresh();
    } else {
      const nd = { ...data, mappings: clean }; setData(nd); saveLocalData(nd);
    }
    notify('ok', 'Mapeos guardados.');
  };
  const filtered = mappings.map((m, idx) => ({...m, idx})).filter(m => (m.ingameName+' '+m.canonicalId+' '+m.type).toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="panel">
      <div className="panel-header">
        <h3 className="panel-title">Mapeos iGP → Oficial</h3>
        <div className="btn-row">
          <button className="btn btn-sm" onClick={()=>add('driver')}>+ Piloto</button>
          <button className="btn btn-sm" onClick={()=>add('team')}>+ Equipo</button>
        </div>
      </div>
      <div className="card-pad stack">
        <div className="notice">Cuando un CSV trae un nombre de iGP diferente, añade aquí el mapeo. Solo se hace una vez por nombre. <strong>ingame_name</strong> debe coincidir con el texto del CSV.</div>
        <input placeholder="Filtrar mapeos..." value={filter} onChange={e=>setFilter(e.target.value)} style={{maxWidth:360}} />
      </div>
      <div className="table-wrap">
        <table className="data-table" style={{minWidth:800}}>
          <thead><tr><th>Tipo</th><th>Nombre en iGP (CSV)</th><th>ID oficial</th><th></th></tr></thead>
          <tbody>
            {filtered.map(m => (
              <tr key={m.idx}>
                <td style={{width:120}}>
                  <select value={m.type} onChange={e=>update(m.idx,{type:e.target.value})}>
                    <option value="driver">driver</option>
                    <option value="team">team</option>
                  </select>
                </td>
                <td><input value={m.ingameName} onChange={e=>update(m.idx,{ingameName:e.target.value})} /></td>
                <td>
                  <input value={m.canonicalId} onChange={e=>update(m.idx,{canonicalId:e.target.value})} list={m.type==='driver'?'driver-ids':'team-ids'} />
                </td>
                <td style={{width:80}}><button className="btn btn-sm" onClick={()=>remove(m.idx)}>Borrar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <datalist id="driver-ids">{data.drivers.map(d=><option key={d.id} value={d.id}>{'#'+d.number+' '+d.name}</option>)}</datalist>
      <datalist id="team-ids">{data.teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</datalist>
      <div className="card-pad"><button className="btn btn-primary" onClick={save}>Guardar mapeos</button></div>
    </div>
  );
}

function CupTab({ data, setData, refresh, notify }) {
  const [matches, setMatches] = useState(data.cupMatches);
  const [seeds, setSeeds] = useState(data.cupSeeds);
  useEffect(()=>{ setMatches(data.cupMatches); setSeeds(data.cupSeeds); }, [data.cupMatches, data.cupSeeds]);

  const updateMatch = (id, patch) => setMatches(ms => ms.map(m => m.id===id ? {...m, ...patch, manualWinner: patch.manualWinner !== undefined ? !!patch.manualWinner : m.manualWinner} : m));
  const updateSeed = (seed, driverId) => setSeeds(ss => ss.map(s => s.seed===seed ? {...s, driverId} : s));

  const save = async () => {
    if (hasSupabase) {
      for (const s of seeds) { const { error } = await supabase.from('cup_seeds').upsert({ seed: s.seed, driver_id: s.driverId }); if (error) return notify('err', error.message); }
      for (const m of matches) {
        const payload = { id: m.id, bracket: m.bracket, round_name: m.roundName, match_no: m.matchNo, race_round: m.raceRound ? Number(m.raceRound) : null, driver_a: m.driverA || null, driver_b: m.driverB || null, winner: m.winner || null, manual_winner: !!m.manualWinner, next_win: m.nextWin || null, next_lose: m.nextLose || null };
        const { error } = await supabase.from('cup_matches').upsert(payload); if (error) return notify('err', error.message); }
      await refresh();
    } else {
      const nd = { ...data, cupMatches: matches, cupSeeds: seeds }; setData(nd); saveLocalData(nd);
    }
    notify('ok', 'Copa guardada.');
  };

  const autoResolve = () => {
    const resolved = resolveCupMatches(matches, data.results, data.settings);
    setMatches(resolved);
    notify('ok', 'Llaves recalculadas según resultados. Revisa y pulsa Guardar copa.');
  };

  const resetCup = () => {
    const seed = makeSeedData();
    setMatches(seed.cupMatches);
    setSeeds(seed.cupSeeds);
    notify('warn', 'Copa reseteada al estado inicial (no guardado aún). Pulsa Guardar copa para aplicar.');
  };

  const driverName = (id) => { const d=data.drivers.find(x=>x.id===id); return d ? ('#'+d.number+' '+d.name) : (id||''); };

  return (
    <div className="stack">
      <div className="panel">
        <div className="panel-header"><h3 className="panel-title">Seeds de Copa (1-32)</h3></div>
        <div className="card-pad stack">
          <div className="notice">Define el orden inicial de la copa. La R1 de Winners usa emparejamiento estándar (1vs32, 16vs17, etc.). Si cambias seeds, revisa también las llaves W1 o usa "Reset copa".</div>
          <div className="table-wrap">
            <table className="data-table" style={{minWidth:500}}>
              <thead><tr><th>Seed</th><th>Piloto</th></tr></thead>
              <tbody>
                {seeds.map(s => (
                  <tr key={s.seed}>
                    <td style={{width:80}} className="mono-num">#{s.seed}</td>
                    <td>
                      <select value={s.driverId||''} onChange={e=>updateSeed(s.seed, e.target.value)}>
                        <option value="">-</option>
                        {data.drivers.map(d => <option key={d.id} value={d.id}>#{d.number} {d.name}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Llaves / Bracket</h3>
          <div className="btn-row">
            <button className="btn btn-sm" onClick={autoResolve}>Auto-resolver</button>
            <button className="btn btn-sm" onClick={resetCup}>Reset copa</button>
          </div>
        </div>
        <div className="card-pad">
          <div className="notice warn">Cada llave se decide por la <strong>mejor posición</strong> en la <strong>carrera asignada</strong>. Puedes cambiar la carrera asignada, los pilotos o forzar el ganador manualmente. "Auto-resolver" rellena ganadores según resultados importados.</div>
        </div>
        <div className="table-wrap">
          <table className="data-table" style={{minWidth:1100}}>
            <thead><tr><th>ID</th><th>Bracket</th><th>Ronda</th><th>M#</th><th>Carrera</th><th>Piloto A</th><th>Piloto B</th><th>Ganador</th></tr></thead>
            <tbody>
              {matches.map(m => (
                <tr key={m.id}>
                  <td style={{fontSize:11,color:'#888'}}>{m.id}</td>
                  <td style={{width:100}}>{m.bracket}</td>
                  <td>{m.roundName}</td>
                  <td className="mono-num">{m.matchNo}</td>
                  <td style={{width:100}}><input type="number" min="1" max="15" value={m.raceRound||''} onChange={e=>updateMatch(m.id,{raceRound: e.target.value?Number(e.target.value):null})} /></td>
                  <td>
                    <select value={m.driverA||''} onChange={e=>updateMatch(m.id,{driverA:e.target.value||null})}>
                      <option value="">- Por definir -</option>
                      {data.drivers.map(d=><option key={d.id} value={d.id}>#{d.number} {d.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <select value={m.driverB||''} onChange={e=>updateMatch(m.id,{driverB:e.target.value||null})}>
                      <option value="">- Por definir -</option>
                      {data.drivers.map(d=><option key={d.id} value={d.id}>#{d.number} {d.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <select value={m.winner||''} onChange={e=>updateMatch(m.id,{winner:e.target.value||null, manualWinner: !!e.target.value})}>
                      <option value="">- Pendiente (auto) -</option>
                      {m.driverA && <option value={m.driverA}>{driverName(m.driverA)}</option>}
                      {m.driverB && <option value={m.driverB}>{driverName(m.driverB)}</option>}
                    </select>
                    {m.manualWinner && <span className="badge red" style={{marginLeft:6}}>Manual</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-pad btn-row">
          <button className="btn btn-primary" onClick={save}>Guardar copa</button>
        </div>
      </div>
    </div>
  );
}
