export function DriverCell({ driver, team, showTeam = true }) {
  if (!driver) return <span className="b-tbd">Por definir</span>;
  return (
    <div className="driver-cell">
      <span className="driver-num" style={{ '--team-color': team?.color || '#d71920' }}>#{driver.number}</span>
      <span className="driver-name">
        {driver.name}
        {showTeam && team && <span className="driver-sub">{team.name}</span>}
      </span>
    </div>
  );
}

export function TeamCell({ team }) {
  if (!team) return <span style={{color:'#777'}}>-</span>;
  return (
    <span className="team-cell">
      <span className="team-dot" style={{ background: team.color || '#777' }}></span>
      <span className="team-name">{team.name}</span>
    </span>
  );
}

export function Pos({ n }) {
  const cls = n === 1 ? 'p1' : n === 2 ? 'p2' : n === 3 ? 'p3' : '';
  return <span className={`pos ${cls}`}>{n}</span>;
}
