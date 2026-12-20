import { Link } from 'react-router-dom';
import { useData } from '../lib/DataContext.jsx';
import { TeamCell } from '../components/TableBits.jsx';

export default function Races() {
  const { data } = useData();
  const { races, results, drivers } = data;
  const next = races.find(r => r.status !== 'done');

  return (
    <>
      <div className="page-hero">
        <div className="container">
          <span className="eyebrow">Temporada {data.settings.season}</span>
          <h2 className="page-title">Carreras</h2>
          <p className="page-sub">Calendario de {data.settings.totalRaces} rondas. Cada carrera alimenta la clasificación y la copa.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="panel">
            <div className="panel-header"><h3 className="panel-title">Calendario</h3></div>
            <ul className="race-list">
              {races.map(r => {
                const winnerRes = results.find(x => x.raceRound === r.round && x.pos === 1);
                const winner = winnerRes ? drivers.find(d => d.id === winnerRes.driverId) : null;
                const isNext = next && next.round === r.round;
                return (
                  <li key={r.round}>
                    <Link to={`/carreras/${r.round}`} className="race-item">
                      <div className="race-round">Ronda<span>{r.round}</span></div>
                      <div>
                        <p className="race-name">{r.name}</p>
                        <p className="race-circuit">{r.circuit || 'Circuito por definir'}{r.date ? ` · ${r.date}` : ''}</p>
                        {winner && <div className="race-winner">Ganador: <strong>#{winner.number} {winner.name}</strong></div>}
                      </div>
                      <div className={`race-status ${r.status === 'done' ? 'done' : isNext ? 'next' : ''}`}>
                        {r.status === 'done' ? 'Finalizada' : isNext ? 'Próxima' : 'Pendiente'}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
