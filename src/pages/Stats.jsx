import { useMemo } from 'react';
import { useData } from '../lib/DataContext.jsx';
import { computeStats, computeDriverStandings, fmtLap } from '../lib/compute.js';

export default function Stats() {
  const { data } = useData();
  const { drivers, teams, results, settings, races } = data;
  const stats = useMemo(() => computeStats(drivers, teams, results, settings, races), [drivers, teams, results, settings, races]);
  const standings = useMemo(() => computeDriverStandings(drivers, teams, results, settings), [drivers, teams, results, settings]);

  const nameOf = (id) => {
    const d = drivers.find(x => x.id === id);
    return d ? `#${d.number} ${d.name}` : '—';
  };

  const top = (key, n = 5, filter = () => true) => [...standings].filter(filter).sort((a,b)=>(b[key]-a[key]) || b.points-a.points).slice(0,n);
  const StatList = ({ title, rows, valueKey, suffix = '', format = null }) => (
    <div className="panel">
      <div className="panel-header"><h3 className="panel-title">{title}</h3></div>
      <div className="table-wrap">
        <table className="data-table" style={{minWidth:0}}>
          <thead><tr><th className="col-pos">#</th><th>Piloto</th><th className="right">Total</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.driverId}>
                <td className="col-pos"><span className="pos">{i+1}</span></td>
                <td>
                  <div className="driver-cell">
                    <span className="driver-num" style={{'--team-color': r.team?.color || '#777'}}>#{r.number}</span>
                    <span className="driver-name">{r.name}</span>
                  </div>
                </td>
                <td className="col-points"><span className="points-pill">{format ? format(r[valueKey]) : r[valueKey]}{suffix}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const SimpleTable = ({ title, columns, rows }) => (
    <div className="panel">
      <div className="panel-header"><h3 className="panel-title">{title}</h3></div>
      <div className="table-wrap">
        <table className="data-table" style={{minWidth:0}}>
          <thead><tr>{columns.map(c=><th key={c.key} className={c.cls||''}>{c.label}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={columns.length}><div className="empty">Sin datos</div></td></tr>
            ) : rows.map((r, i) => (
              <tr key={i}>
                {columns.map(c => <td key={c.key} className={c.cls||''}>{c.render ? c.render(r, i) : r[c.key]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <>
      <div className="page-hero">
        <div className="container">
          <span className="eyebrow">Datos de la temporada</span>
          <h2 className="page-title">Estadísticas</h2>
          <p className="page-sub">Todos los datos que se pueden sacar del CSV: puntos, victorias, podios, vueltas rápidas por circuito, velocidad máxima, boxes, márgenes y fiabilidad.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="grid-3" style={{ marginBottom: 28 }}>
            <div className="stat-card">
              <span className="stat-label">Carreras completadas</span>
              <div className="stat-value small">{stats.completedRaces}/{stats.totalRaces}</div>
              <div className="stat-meta">{stats.completedRaces ? `Rondas: ${stats.completedRounds.join(', ')}` : 'Sin resultados importados'}</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Vuelta rápida por circuito</span>
              <div className="stat-value small">{stats.bestLap ? stats.bestLap.time : '—'}</div>
              <div className="stat-meta">{stats.bestLap ? `${stats.bestLap.circuit} · ${nameOf(stats.bestLap.driverId)}` : 'Sin datos'}</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Velocidad máxima</span>
              <div className="stat-value small">{stats.topSpeedOverall ? stats.topSpeedOverall.speed.toFixed(2) : '—'}</div>
              <div className="stat-meta">{stats.topSpeedOverall ? `${nameOf(stats.topSpeedOverall.driverId)} · R${stats.topSpeedOverall.round}` : 'Sin datos'}</div>
            </div>
          </div>

          <div className="grid-3" style={{ marginBottom: 28 }}>
            <div className="stat-card">
              <span className="stat-label">Más puntos</span>
              <div className="stat-value small">{stats.mostPoints ? `#${stats.mostPoints.number} ${stats.mostPoints.name.split(' ').pop()}` : '—'}</div>
              <div className="stat-meta">{stats.mostPoints ? `${stats.mostPoints.points} pts` : 'Sin datos'}</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Media de puntos por salida</span>
              <div className="stat-value small">{stats.bestAvgPoints ? stats.bestAvgPoints.avg.toFixed(1) : '—'}</div>
              <div className="stat-meta">{stats.bestAvgPoints ? nameOf(stats.bestAvgPoints.driverId) : 'Sin datos'}</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Fiabilidad</span>
              <div className="stat-value small">{stats.bestReliability ? stats.bestReliability.rate.toFixed(0) + '%' : '—'}</div>
              <div className="stat-meta">{stats.bestReliability ? nameOf(stats.bestReliability.driverId) : 'Sin datos'}</div>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 28 }}>
            <StatList title="Victorias" rows={top('wins')} valueKey="wins" />
            <StatList title="Podios" rows={top('podiums')} valueKey="podiums" />
          </div>
          <div className="grid-2" style={{ marginBottom: 28 }}>
            <StatList title="Vueltas rápidas (por carrera)" rows={top('fastLaps')} valueKey="fastLaps" />
            <StatList title="Salidas" rows={top('starts')} valueKey="starts" />
          </div>
          <div className="grid-2" style={{ marginBottom: 28 }}>
            <StatList title="DNF / abandonos" rows={top('dnfs').filter(r=>r.dnfs>0)} valueKey="dnfs" />
            <StatList title="Media de posición" rows={withFinishesSorted(stats).slice(0,5)} valueKey="avg" format={(v)=>v.toFixed(2)} />
          </div>

          <div className="grid-2" style={{ marginBottom: 28 }}>
            <SimpleTable
              title="Mejor vuelta por circuito"
              columns={[
                { key:'circuit', label:'Circuito' },
                { key:'time', label:'Tiempo', cls:'center' },
                { key:'driver', label:'Piloto' },
                { key:'round', label:'Ronda', cls:'center', render:(r)=>`R${r.round}` },
              ]}
              rows={stats.bestLapByCircuit.map(r=>({ circuit:r.circuit, time:r.time, driver:nameOf(r.driverId), round:r.round }))}
            />
            <SimpleTable
              title="Mejor vuelta por carrera"
              columns={[
                { key:'round', label:'Ronda', cls:'center', render:(r)=>`R${r.round}` },
                { key:'time', label:'Tiempo', cls:'center' },
                { key:'driver', label:'Piloto' },
              ]}
              rows={stats.bestLapByRace.map(r=>({ round:r.round, time:r.time, driver:nameOf(r.driverId) }))}
            />
          </div>

          <div className="grid-2" style={{ marginBottom: 28 }}>
            <SimpleTable
              title="Velocidad máxima por carrera"
              columns={[
                { key:'round', label:'Ronda', cls:'center', render:(r)=>`R${r.round}` },
                { key:'speed', label:'Km/h', cls:'right', render:(r)=>r.speed.toFixed(2) },
                { key:'driver', label:'Piloto' },
              ]}
              rows={stats.topSpeedByRound.map(r=>({ round:r.round, speed:r.speed, driver:nameOf(r.driverId) }))}
            />
            <SimpleTable
              title="Más paradas en boxes (una carrera)"
              columns={[
                { key:'round', label:'Ronda', cls:'center', render:(r)=>`R${r.round}` },
                { key:'pits', label:'Boxes', cls:'right' },
                { key:'driver', label:'Piloto' },
              ]}
              rows={stats.mostPitStopsInRace ? [{ round:stats.mostPitStopsInRace.round, pits:stats.mostPitStopsInRace.pits, driver:nameOf(stats.mostPitStopsInRace.driverId) }] : []}
            />
          </div>

          <div className="grid-3" style={{ marginBottom: 28 }}>
            <div className="stat-card">
              <span className="stat-label">Total paradas en boxes</span>
              <div className="stat-value small">{stats.totalPitStops}</div>
              <div className="stat-meta">Media {stats.avgPitStops.toFixed(2)} por salida</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Carrera más rápida (tiempo ganador)</span>
              <div className="stat-value small">{stats.fastestRace ? stats.fastestRace.time : '—'}</div>
              <div className="stat-meta">{stats.fastestRace ? `R${stats.fastestRace.round} · ${nameOf(stats.fastestRace.driverId)}` : 'Sin datos'}</div>
            </div>
            <div className="stat-card">
              <span className="stat-label">Carrera más lenta (tiempo ganador)</span>
              <div className="stat-value small">{stats.slowestRace ? stats.slowestRace.time : '—'}</div>
              <div className="stat-meta">{stats.slowestRace ? `R${stats.slowestRace.round} · ${nameOf(stats.slowestRace.driverId)}` : 'Sin datos'}</div>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 28 }}>
            <SimpleTable
              title="Finales más ajustados"
              columns={[
                { key:'round', label:'Ronda', cls:'center', render:(r)=>`R${r.round}` },
                { key:'gap', label:'Gap', cls:'center' },
                { key:'driver', label:'Piloto' },
              ]}
              rows={stats.closestFinishes.map(r=>({ round:r.round, gap:r.gap, driver:nameOf(r.driverId) }))}
            />
            <SimpleTable
              title="Mayores margenes"
              columns={[
                { key:'round', label:'Ronda', cls:'center', render:(r)=>`R${r.round}` },
                { key:'gap', label:'Gap', cls:'center' },
                { key:'driver', label:'Piloto' },
              ]}
              rows={stats.biggestWins.map(r=>({ round:r.round, gap:r.gap, driver:nameOf(r.driverId) }))}
            />
          </div>

          <div className="grid-2">
            <StatList title="Distribución de podios" rows={stats.podiumCounts.slice(0,6)} valueKey="podiums" />
            <SimpleTable
              title="Podios detallados"
              columns={[
                { key:'driver', label:'Piloto' },
                { key:'first', label:'1º', cls:'right' },
                { key:'second', label:'2º', cls:'right' },
                { key:'third', label:'3º', cls:'right' },
              ]}
              rows={stats.podiumCounts.slice(0,8).map(r=>({ driver:`#${r.number} ${r.name}`, first:r.first, second:r.second, third:r.third }))}
            />
          </div>
        </div>
      </section>
    </>
  );
}

function withFinishesSorted(stats) {
  return stats.driverStandings
    .filter(d => d.finishes.some(f => f.status === 'FIN'))
    .map(d => {
      const fins = d.finishes.filter(f => f.status === 'FIN');
      return { ...d, avg: fins.reduce((s,f)=>s+f.pos,0) / fins.length };
    })
    .sort((a,b)=>a.avg-b.avg);
}
