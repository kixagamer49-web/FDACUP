import { Link } from 'react-router-dom';
import { useData } from '../lib/DataContext.jsx';
import { computeDriverStandings, computeTeamStandings, computeStats } from '../lib/compute.js';
import { DriverCell, TeamCell, Pos } from '../components/TableBits.jsx';

export default function Home() {
  const { data } = useData();
  const { drivers, teams, results, settings, races } = data;
  const standings = computeDriverStandings(drivers, teams, results, settings);
  const teamStandings = computeTeamStandings(drivers, teams, results, settings);
  const stats = computeStats(drivers, teams, results, settings, races);
  const leader = standings[0];
  const top5 = standings.slice(0, 5);
  const topTeams = teamStandings.slice(0, 5);
  const lastRace = [...races].filter(r => r.status === 'done').sort((a,b)=>b.round-a.round)[0] || races[0];
  const nextRace = [...races].find(r => r.status !== 'done');
  const lastRaceWinner = (() => {
    const r = results.find(x => x.raceRound === lastRace?.round && x.pos === 1);
    if (!r) return null;
    return drivers.find(d => d.id === r.driverId);
  })();
  const lastRaceResults = results.filter(r => r.raceRound === lastRace?.round).sort((a,b)=>a.pos-b.pos).slice(0, 8);

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-main">
            <div className="eyebrow">Temporada {settings.season} · Liga oficial</div>
            <h2 className="hero-title">
              <span className="outline">Copa</span><br />
              <span className="red">Ferrari</span>
            </h2>
            <div className="hero-meta">
              <span><strong>{settings.totalRaces}</strong> carreras</span>
              <span><strong>32</strong> pilotos</span>
              <span><strong>8</strong> equipos</span>
              <span><strong>Copa</strong> + Losers Bracket</span>
            </div>
          </div>
          <div className="hero-stat-panel">
            {leader ? (
              <>
                <div className="leader-name">#{leader.number} {leader.name}</div>
                <div className="leader-team">
                  <span className="team-dot" style={{ background: leader.team?.color || '#777' }}></span>
                  {leader.team?.name || 'Sin equipo'}
                </div>
                <div className="leader-points">
                  <span className="num">{leader.points}</span>
                  <span className="unit">Puntos</span>
                </div>
                <div className="hero-mini-stats">
                  <div className="hero-mini-stat">
                    <span className="label">Victorias</span>
                    <span className="val">{leader.wins}</span>
                  </div>
                  <div className="hero-mini-stat">
                    <span className="label">Podios</span>
                    <span className="val">{leader.podiums}</span>
                  </div>
                  <div className="hero-mini-stat">
                    <span className="label">Carreras</span>
                    <span className="val">{stats.totalRaces}/{settings.totalRaces}</span>
                  </div>
                </div>
              </>
            ) : <div className="empty">Sin datos todavía.</div>}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="grid-3" style={{ marginBottom: 28 }}>
            <div className="stat-card">
              <span className="stat-label">Último ganador</span>
              <div className="stat-value small">{lastRaceWinner ? `#${lastRaceWinner.number} ${lastRaceWinner.name.split(' ').pop()}` : '—'}</div>
              <div className="stat-meta">{lastRace ? `R${lastRace.round} · ${lastRace.name}` : 'Sin carrera'}</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Próxima carrera</span>
              <div className="stat-value small">{nextRace ? `R${nextRace.round}` : 'FIN'}</div>
              <div className="stat-meta">{nextRace ? `${nextRace.name} · ${nextRace.circuit || 'Circuito por definir'}` : 'Temporada completada'}</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Vuelta rápida (récord)</span>
              <div className="stat-value small">{stats.bestLap ? stats.bestLap.time : '—'}</div>
              <div className="stat-meta">{stats.bestLap ? <>#{stats.bestLap.number} {stats.bestLap.driverName}</> : 'Sin datos'}</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title">Clasificación Pilotos</h3>
                <Link to="/clasificacion" className="section-link">Ver todo <span className="arrow">→</span></Link>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="col-pos">Pos</th>
                      <th>Piloto</th>
                      <th className="col-points">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top5.map((r) => (
                      <tr key={r.driverId}>
                        <td className="col-pos"><Pos n={r.position} /></td>
                        <td><DriverCell driver={{name: r.name, number: r.number}} team={r.team} /></td>
                        <td className="col-points"><span className={`points-pill ${r.points===0?'zero':''}`}>{r.points}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title">Constructores</h3>
                <Link to="/constructores" className="section-link">Ver todo <span className="arrow">→</span></Link>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="col-pos">Pos</th>
                      <th>Equipo</th>
                      <th className="col-points">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topTeams.map((t) => (
                      <tr key={t.teamId}>
                        <td className="col-pos"><Pos n={t.position} /></td>
                        <td><TeamCell team={t} /></td>
                        <td className="col-points"><span className={`points-pill ${t.points===0?'zero':''}`}>{t.points}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-kicker">Último resultado</span>
              <h2 className="section-title">{lastRace ? `Ronda ${lastRace.round} · ${lastRace.name}` : 'Carreras'}</h2>
            </div>
            <Link to="/carreras" className="section-link">Todas las carreras <span className="arrow">→</span></Link>
          </div>
          <div className="panel">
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
                    <th className="col-points">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {lastRaceResults.map((r) => {
                    const d = drivers.find(x => x.id === r.driverId);
                    const t = teams.find(x => x.id === d?.teamId);
                    return (
                      <tr key={r.driverId}>
                        <td className="col-pos"><Pos n={r.pos} /></td>
                        <td className="col-num"><span className="driver-num" style={{'--team-color': t?.color || '#777'}}>#{d?.number ?? '-'}</span></td>
                        <td><span className="driver-name">{d?.name || r.ingameName}</span></td>
                        <td><TeamCell team={t} /></td>
                        <td className="col-gap">{r.gap}</td>
                        <td className="col-gap">{r.bestLap}</td>
                        <td className="col-points"><span className={`points-pill ${r.points===0?'zero':''}`}>{r.points}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
