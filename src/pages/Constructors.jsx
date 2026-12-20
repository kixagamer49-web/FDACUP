import { useMemo } from 'react';
import { useData } from '../lib/DataContext.jsx';
import { computeTeamStandings } from '../lib/compute.js';
import { TeamCell, Pos } from '../components/TableBits.jsx';

export default function Constructors() {
  const { data } = useData();
  const { drivers, teams, results, settings } = data;
  const standings = useMemo(() => computeTeamStandings(drivers, teams, results, settings), [drivers, teams, results, settings]);

  return (
    <>
      <div className="page-hero">
        <div className="container">
          <span className="eyebrow">Campeonato de Constructores</span>
          <h2 className="page-title">Constructores</h2>
          <p className="page-sub">Suma de puntos de los pilotos del equipo. La puntuación se recalcula automáticamente según la configuración.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">Tabla de constructores</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="col-pos">Pos</th>
                    <th>Equipo</th>
                    <th>Pilotos</th>
                    <th className="right">Pts</th>
                    <th className="right">Vic</th>
                    <th className="right">Pod</th>
                    <th className="right">VR</th>
                    <th className="right">DNF</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map(t => (
                    <tr key={t.teamId}>
                      <td className="col-pos"><Pos n={t.position} /></td>
                      <td>
                        <div className="team-cell">
                          <span className="team-dot" style={{ background: t.color }}></span>
                          <span className="driver-name">{t.name}</span>
                        </div>
                      </td>
                      <td>
                        <div style={{display:'flex', flexWrap:'wrap', gap:'6px 14px'}}>
                          {t.drivers.map(d => (
                            <span key={d.driverId} style={{fontSize:12, color:'#cfc8be'}}>
                              <span style={{color:'#8a847c', fontFamily:'var(--font-display)', fontWeight:700, marginRight:4}}>#{d.number}</span>
                              {d.name} <span style={{color:'#7a7570'}}>({d.points})</span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="col-points"><span className={`points-pill ${t.points===0?'zero':''}`}>{t.points}</span></td>
                      <td className="right mono-num">{t.wins}</td>
                      <td className="right mono-num">{t.podiums}</td>
                      <td className="right mono-num">{t.fastLaps}</td>
                      <td className="right mono-num" style={{color: t.dnfs? '#ffb3b6':'#7a7570'}}>{t.dnfs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
