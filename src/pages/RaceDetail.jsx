import { useParams, Link } from 'react-router-dom';
import { useData } from '../lib/DataContext.jsx';
import { TeamCell, Pos } from '../components/TableBits.jsx';

export default function RaceDetail() {
  const { round } = useParams();
  const raceRound = Number(round);
  const { data } = useData();
  const { races, results, drivers, teams } = data;
  const race = races.find(r => r.round === raceRound);
  const rows = results.filter(r => r.raceRound === raceRound).sort((a,b)=>a.pos-b.pos);

  if (!race) {
    return <div className="container section"><p>Carrera no encontrada. <Link to="/carreras" style={{color:'var(--red)'}}>Volver</Link></p></div>;
  }

  return (
    <>
      <div className="page-hero">
        <div className="container">
          <span className="eyebrow">Ronda {race.round} / {data.settings.totalRaces}</span>
          <h2 className="page-title">{race.name}</h2>
          <p className="page-sub">{race.circuit || 'Circuito por definir'}{race.date ? ` · ${race.date}` : ''} · {race.status === 'done' ? 'Finalizada' : 'Pendiente'}</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">Resultado de carrera</h3>
              <Link to="/carreras" className="section-link">Todas las carreras <span className="arrow">→</span></Link>
            </div>
            {rows.length === 0 ? (
              <div className="empty">Aún no hay resultados importados para esta carrera. Súbelos desde el panel de admin.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="col-pos">Pos</th>
                      <th className="col-num">Nº</th>
                      <th>Piloto</th>
                      <th>Equipo</th>
                      <th>Tiempo / Gap</th>
                      <th>Mejor vuelta</th>
                      <th className="right">V. Máx</th>
                      <th className="right">Boxes</th>
                      <th className="col-points">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(r => {
                      const d = drivers.find(x => x.id === r.driverId);
                      const t = teams.find(x => x.id === d?.teamId);
                      return (
                        <tr key={`${r.raceRound}-${r.driverId}-${r.pos}`}>
                          <td className="col-pos"><Pos n={r.status === 'FIN' ? r.pos : r.posDisplay || r.pos} /></td>
                          <td className="col-num"><span className="driver-num" style={{'--team-color': t?.color || '#777'}}>#{d?.number ?? '-'}</span></td>
                          <td>
                            <span className="driver-name">{d?.name || r.ingameName}</span>
                            {r.status !== 'FIN' && <span className="badge red" style={{marginLeft:8}}>{r.status}</span>}
                          </td>
                          <td><TeamCell team={t} /></td>
                          <td className="col-gap">{r.gap}</td>
                          <td className="col-gap">{r.bestLap}</td>
                          <td className="right mono-num">{r.maxSpeed ? r.maxSpeed.toFixed(2) : '-'}</td>
                          <td className="right mono-num">{r.pits}</td>
                          <td className="col-points"><span className={`points-pill ${r.points===0?'zero':''}`}>{r.points}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
