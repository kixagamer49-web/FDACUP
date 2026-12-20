import { useMemo, useState } from 'react';
import { useData } from '../lib/DataContext.jsx';
import { computeDriverStandings } from '../lib/compute.js';
import { DriverCell, TeamCell, Pos } from '../components/TableBits.jsx';

export default function Standings() {
  const { data } = useData();
  const { drivers, teams, results, settings } = data;
  const [q, setQ] = useState('');
  const standings = useMemo(() => computeDriverStandings(drivers, teams, results, settings), [drivers, teams, results, settings]);
  const filtered = standings.filter(r => {
    const hay = `${r.name} ${r.number} ${r.team?.name || ''}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });

  return (
    <>
      <div className="page-hero">
        <div className="container">
          <span className="eyebrow">Campeonato de Pilotos</span>
          <h2 className="page-title">Clasificación</h2>
          <p className="page-sub">32 pilotos · {settings.totalRaces} carreras · puntos calculados automáticamente desde los resultados importados.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">Tabla de pilotos</h3>
              <div style={{maxWidth:320, width:'100%'}}>
                <input placeholder="Buscar piloto, dorsal o equipo..." value={q} onChange={e=>setQ(e.target.value)} />
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="col-pos">Pos</th>
                    <th className="col-num">Nº</th>
                    <th>Piloto</th>
                    <th>Equipo</th>
                    <th className="right">Pts</th>
                    <th className="right">Vic</th>
                    <th className="right">Pod</th>
                    <th className="right">VR</th>
                    <th className="right">DNF</th>
                    <th className="right">Starts</th>
                    <th>Forma</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(r => (
                    <tr key={r.driverId}>
                      <td className="col-pos"><Pos n={r.position} /></td>
                      <td className="col-num"><span className="driver-num" style={{'--team-color': r.team?.color || '#777'}}>#{r.number}</span></td>
                      <td><span className="driver-name">{r.name}</span></td>
                      <td><TeamCell team={r.team} /></td>
                      <td className="col-points"><span className={`points-pill ${r.points===0?'zero':''}`}>{r.points}</span></td>
                      <td className="right mono-num">{r.wins}</td>
                      <td className="right mono-num">{r.podiums}</td>
                      <td className="right mono-num">{r.fastLaps}</td>
                      <td className="right mono-num" style={{color: r.dnfs? '#ffb3b6':'#7a7570'}}>{r.dnfs}</td>
                      <td className="right mono-num">{r.starts}</td>
                      <td>
                        <div style={{display:'flex', gap:4}}>
                          {r.form.map((f, i) => (
                            <span key={i} title={String(f)} style={{
                              width:22, height:22, display:'inline-flex', alignItems:'center', justifyContent:'center',
                              fontSize:10, fontWeight:700, fontFamily:'var(--font-display)',
                              background: f===1?'#d7b46a': f<=3?'#3a3a3a': f==='DNF'?'#5a1a1a':'#222',
                              color: f===1?'#111': f==='DNF'?'#ffb3b6':'#d8d2c9',
                              border: '1px solid rgba(255,255,255,0.08)'
                            }}>{f === 'DNF' ? 'R' : f}</span>
                          ))}
                          {r.form.length === 0 && <span style={{color:'#666', fontSize:12}}>—</span>}
                        </div>
                      </td>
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
