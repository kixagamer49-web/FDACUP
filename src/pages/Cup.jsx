import { useMemo, useState } from 'react';
import { useData } from '../lib/DataContext.jsx';
import { resolveCupMatches } from '../lib/compute.js';

export default function Cup() {
  const { data } = useData();
  const { drivers, teams, results, settings, cupMatches, cupSeeds } = data;
  const [view, setView] = useState('winners');
  const resolved = useMemo(() => resolveCupMatches(cupMatches, results, settings), [cupMatches, results, settings]);

  const byId = new Map(drivers.map(d => [d.id, d]));
  const teamById = new Map(teams.map(t => [t.id, t]));
  const getDriver = (id) => byId.get(id) || null;
  const getTeam = (driver) => driver ? teamById.get(driver.teamId) : null;
  const seedOf = (driverId) => cupSeeds.find(s => s.driverId === driverId)?.seed || null;
  const posInRace = (driverId, raceRound) => {
    const r = results.find(x => x.driverId === driverId && x.raceRound === raceRound);
    if (!r) return null;
    return r.status === 'FIN' ? r.pos : r.status;
  };

  const groups = useMemo(() => {
    const filtered = resolved.filter(m => view === 'all' ? true : view === 'final' ? m.bracket === 'final' : m.bracket === view);
    const order = [];
    const map = new Map();
    for (const m of filtered) {
      const key = m.roundName;
      if (!map.has(key)) { map.set(key, []); order.push(key); }
      map.get(key).push(m);
    }
    // sort matches inside round
    for (const k of order) map.get(k).sort((a,b)=>a.matchNo-b.matchNo);
    return order.map(k => ({ name: k, matches: map.get(k) }));
  }, [resolved, view]);

  const Slot = ({ driverId, match }) => {
    const d = getDriver(driverId);
    const t = getTeam(d);
    const isWinner = match.winner && driverId && match.winner === driverId;
    const isLoser = match.winner && driverId && match.winner !== driverId;
    const racePos = d && match.raceRound ? posInRace(d.id, match.raceRound) : null;
    return (
      <div className={`bracket-slot ${isWinner ? 'winner' : ''} ${isLoser ? 'loser' : ''}`}>
        {d ? (
          <>
            <span className="b-seed">{seedOf(d.id) || ''}</span>
            <span className="b-num" style={{'--team-color': t?.color || '#555'}}>#{d.number}</span>
            <span className="b-name" title={d.name}>{d.name}</span>
            <span className="b-pos">{racePos ?? ''}</span>
          </>
        ) : (
          <span className="b-tbd">Por definir</span>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="page-hero">
        <div className="container">
          <span className="eyebrow">Formato eliminación doble</span>
          <h2 className="page-title">Copa Ferrari</h2>
          <p className="page-sub">32 pilotos · Winners + Losers bracket. Cada llave se resuelve por la mejor posición en la carrera asignada. Todo configurable desde admin.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">Bracket</h3>
              <div style={{display:'flex', gap:8, alignItems:'center'}}>
                <span className="badge">{resolved.filter(m=>m.winner).length}/{resolved.length} llaves resueltas</span>
              </div>
            </div>
            <div className="tabs">
              <button className={`tab ${view==='winners'?'active':''}`} onClick={()=>setView('winners')}>Winners</button>
              <button className={`tab ${view==='losers'?'active':''}`} onClick={()=>setView('losers')}>Losers</button>
              <button className={`tab ${view==='final'?'active':''}`} onClick={()=>setView('final')}>Final</button>
              <button className={`tab ${view==='all'?'active':''}`} onClick={()=>setView('all')}>Todo</button>
            </div>
            <div className="bracket-wrap">
              {groups.length === 0 ? <div className="empty">No hay llaves para mostrar.</div> : (
                <div className="bracket-grid">
                  {groups.map(group => (
                    <div className="bracket-round" key={group.name}>
                      <div className="bracket-round-title">
                        {group.name}
                        <span>R{group.matches[0]?.raceRound ?? '-'}</span>
                      </div>
                      {group.matches.map(match => (
                        <div className={`bracket-match ${match.winner ? 'played' : ''}`} key={match.id}>
                          <div className="bracket-match-head">
                            <span>M{match.matchNo}</span>
                            <span>{match.raceRound ? `Carrera R${match.raceRound}` : 'Sin asignar'}</span>
                          </div>
                          <Slot driverId={match.driverA} match={match} />
                          <Slot driverId={match.driverB} match={match} />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="notice warn" style={{marginTop:20}}>
            <strong>Cómo funciona:</strong> en cada llave avanza el piloto con mejor posición en la carrera asignada. Si falta un resultado, la llave queda pendiente. Puedes asignar carreras, seeds y ganadores manualmente desde <strong>Admin → Copa</strong>.
          </div>
        </div>
      </section>
    </>
  );
}
