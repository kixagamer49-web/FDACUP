import { pointsForPos } from './csv.js';

export function computeDriverStandings(drivers, teams, results, settings) {
  const map = new Map();
  for (const d of drivers) {
    map.set(d.id, {
      driverId: d.id,
      name: d.name,
      number: d.number,
      teamId: d.teamId,
      team: teams.find(t => t.id === d.teamId) || null,
      points: 0,
      wins: 0,
      podiums: 0,
      poles: 0,
      fastLaps: 0,
      dnfs: 0,
      starts: 0,
      bestPos: null,
      finishes: [],
      form: [],
    });
  }
  const byRace = groupBy(results, r => r.raceRound);
  const rounds = [...byRace.keys()].sort((a,b)=>a-b);
  for (const round of rounds) {
    const raceResults = byRace.get(round) || [];
    // determine fastest lap among FIN
    let flDriver = null; let flTime = null;
    for (const r of raceResults) {
      if (r.status === 'FIN' && r.bestLap) {
        const t = lapToMs(r.bestLap);
        if (t && (flTime === null || t < flTime)) { flTime = t; flDriver = r.driverId; }
      }
    }
    for (const r of raceResults) {
      const e = map.get(r.driverId);
      if (!e) continue;
      e.starts += 1;
      const pts = pointsForPos(r.status === 'FIN' ? r.pos : 999, settings.pointsSystem || []);
      const flBonus = (settings.pointForFastestLap && flDriver === r.driverId) ? Number(settings.pointForFastestLap) : 0;
      const totalPts = pts + flBonus;
      e.points += totalPts;
      e.finishes.push({ round, pos: r.pos, status: r.status, points: totalPts });
      e.form.push(r.status === 'FIN' ? r.pos : 'DNF');
      if (r.status === 'FIN' && r.pos === 1) e.wins += 1;
      if (r.status === 'FIN' && r.pos <= 3) e.podiums += 1;
      if (flDriver === r.driverId) e.fastLaps += 1;
      if (r.status !== 'FIN') e.dnfs += 1;
      if (r.status === 'FIN') e.bestPos = e.bestPos == null ? r.pos : Math.min(e.bestPos, r.pos);
    }
  }
  const arr = [...map.values()];
  arr.sort((a,b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.podiums !== a.podiums) return b.podiums - a.podiums;
    return (a.bestPos ?? 999) - (b.bestPos ?? 999);
  });
  arr.forEach((e, i) => { e.position = i + 1; e.form = e.form.slice(-5); });
  return arr;
}

export function computeTeamStandings(drivers, teams, results, settings) {
  const driverStandings = computeDriverStandings(drivers, teams, results, settings);
  const byTeam = new Map();
  for (const t of teams) {
    byTeam.set(t.id, { teamId: t.id, name: t.name, color: t.color, short: t.short, points: 0, wins: 0, podiums: 0, fastLaps: 0, dnfs: 0, drivers: [] });
  }
  for (const ds of driverStandings) {
    const t = byTeam.get(ds.teamId);
    if (!t) continue;
    t.points += ds.points;
    t.wins += ds.wins;
    t.podiums += ds.podiums;
    t.fastLaps += ds.fastLaps;
    t.dnfs += ds.dnfs;
    t.drivers.push({ driverId: ds.driverId, name: ds.name, number: ds.number, points: ds.points });
  }
  const arr = [...byTeam.values()].sort((a,b) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums);
  arr.forEach((t, i) => { t.position = i + 1; t.drivers.sort((a,b)=>b.points-a.points); });
  return arr;
}

export function parseClockToMs(value) {
  if (!value) return null;
  const s = String(value).trim().replace(/^\+/, '').trim();
  const parts = s.split(':').map(p => Number(p));
  if (parts.some(n => !Number.isFinite(n))) return null;
  if (parts.length === 3) return parts[0] * 3600000 + parts[1] * 60000 + parts[2] * 1000;
  if (parts.length === 2) return parts[0] * 60000 + parts[1] * 1000;
  return null;
}

export function gapToMs(gap) {
  if (!gap) return null;
  const s = String(gap).trim();
  if (!s.startsWith('+')) return null;
  return parseClockToMs(s);
}

export function computeStats(drivers, teams, results, settings, races = []) {
  const ds = computeDriverStandings(drivers, teams, results, settings);
  const driverById = new Map(drivers.map(d => [d.id, d]));
  const teamById = new Map(teams.map(t => [t.id, t]));
  const raceByRound = new Map(races.map(r => [r.round, r]));
  const totalRaces = raceByRound.size || new Set(results.map(r => r.raceRound)).size;
  const completedRounds = [...new Set(results.map(r => r.raceRound))].sort((a,b)=>a-b);

  const sorted = (key, dir = 'desc') => [...ds].sort((a,b) => dir === 'desc' ? (b[key]-a[key]) : (a[key]-b[key]));
  const mostPoints = sorted('points')[0];
  const mostWins = sorted('wins')[0];
  const mostPodiums = sorted('podiums')[0];
  const mostFastLaps = sorted('fastLaps')[0];
  const mostDnfs = sorted('dnfs')[0];
  const mostStarts = sorted('starts')[0];
  const withFinishes = ds.filter(d => d.finishes.some(f => f.status === 'FIN'));
  const bestAvgFinish = withFinishes.map(d => {
    const fins = d.finishes.filter(f => f.status === 'FIN');
    return { ...d, avg: fins.reduce((s,f)=>s+f.pos,0) / fins.length };
  }).sort((a,b)=>a.avg-b.avg)[0];
  const bestAvgPoints = ds.filter(d=>d.starts>0).map(d=>({...d, avg: d.points/d.starts})).sort((a,b)=>b.avg-a.avg)[0];
  const bestReliability = ds.filter(d=>d.starts>0).map(d=>({...d, rate: (d.starts-d.dnfs)/d.starts*100})).sort((a,b)=>b.rate-a.rate)[0];

  // Vuelta rápida por carrera y por circuito
  const bestLapByRace = [];
  const bestLapByCircuitMap = new Map();
  for (const round of completedRounds) {
    const rr = results.filter(r => r.raceRound === round);
    let best = null;
    for (const r of rr) {
      const ms = lapToMs(r.bestLap);
      if (!ms) continue;
      if (!best || ms < best.ms) {
        const d = driverById.get(r.driverId);
        const t = d ? teamById.get(d.teamId) : null;
        best = { ms, time: r.bestLap, driverId: r.driverId, driverName: d?.name || r.ingameName, number: d?.number, teamName: t?.name || r.ingameTeam, round };
      }
    }
    if (best) {
      bestLapByRace.push(best);
      const race = raceByRound.get(round);
      const circuit = race?.circuit && race.circuit.trim() && race.circuit !== 'Por definir' ? race.circuit.trim() : null;
      const circuitKey = circuit || ('R' + round + ' ' + (race?.name || '')).trim();
      const cur = bestLapByCircuitMap.get(circuitKey);
      if (!cur || best.ms < cur.ms) bestLapByCircuitMap.set(circuitKey, { ...best, circuit: circuitKey });
    }
  }
  const bestLapByCircuit = [...bestLapByCircuitMap.values()].sort((a,b)=>a.ms-b.ms);
  const bestLap = bestLapByCircuit[0] || null;

  // Velocidad máxima
  const speedRows = results.filter(r => Number(r.maxSpeed) > 0).map(r => {
    const d = driverById.get(r.driverId);
    return { speed: Number(r.maxSpeed), driverId: r.driverId, driverName: d?.name || r.ingameName, number: d?.number, round: r.raceRound, pos: r.pos };
  }).sort((a,b)=>b.speed-a.speed);
  const topSpeedOverall = speedRows[0] || null;
  const topSpeedByRound = completedRounds.map(round => speedRows.filter(s=>s.round===round)[0]).filter(Boolean).sort((a,b)=>a.round-b.round);

  // Boxes
  const pitRows = results.filter(r => Number(r.pits) > 0).map(r => {
    const d = driverById.get(r.driverId);
    return { pits: Number(r.pits), driverId: r.driverId, driverName: d?.name || r.ingameName, number: d?.number, round: r.raceRound, pos: r.pos };
  }).sort((a,b)=>b.pits-a.pits);
  const totalPitStops = pitRows.reduce((s,r)=>s+r.pits,0);
  const avgPitStops = results.length ? totalPitStops / results.length : 0;
  const mostPitStopsInRace = pitRows[0] || null;

  // Márgenes y tiempos
  const margins = [];
  const raceTimes = [];
  for (const round of completedRounds) {
    const rr = results.filter(r => r.raceRound === round);
    const winner = rr.find(r => r.pos === 1 && r.status === 'FIN');
    if (winner) {
      const t = parseClockToMs(winner.gap);
      if (t) raceTimes.push({ round, time: winner.gap, ms: t, driverId: winner.driverId });
    }
    for (const r of rr) {
      const ms = gapToMs(r.gap);
      if (ms != null) margins.push({ round, ms, gap: r.gap, driverId: r.driverId, pos: r.pos });
    }
  }
  const closestFinishes = [...margins].sort((a,b)=>a.ms-b.ms).slice(0,5);
  const biggestWins = [...margins].sort((a,b)=>b.ms-a.ms).slice(0,5);
  const fastestRace = [...raceTimes].sort((a,b)=>a.ms-b.ms)[0] || null;
  const slowestRace = [...raceTimes].sort((a,b)=>b.ms-a.ms)[0] || null;

  const podiumCounts = ds.map(d => ({
    ...d,
    first: d.finishes.filter(f=>f.status==='FIN' && f.pos===1).length,
    second: d.finishes.filter(f=>f.status==='FIN' && f.pos===2).length,
    third: d.finishes.filter(f=>f.status==='FIN' && f.pos===3).length,
  })).filter(d=>d.first+d.second+d.third>0).sort((a,b)=>b.podiums-a.podiums || b.points-a.points);

  return {
    totalRaces, completedRaces: completedRounds.length, completedRounds,
    mostPoints, mostWins, mostPodiums, mostFastLaps, mostDnfs, mostStarts,
    bestAvgFinish, bestAvgPoints, bestReliability,
    bestLap, bestLapByRace, bestLapByCircuit,
    topSpeedOverall, topSpeedByRound,
    totalPitStops, avgPitStops, mostPitStopsInRace,
    closestFinishes, biggestWins, fastestRace, slowestRace,
    podiumCounts,
    driverStandings: ds,
  };
}
export function resolveCupMatches(cupMatches, results, settings) {
  // returns new matches array with winners filled based on race results
  const byRace = groupBy(results, r => r.raceRound);
  const matches = cupMatches.map(m => ({ ...m }));
  const byId = new Map(matches.map(m => [m.id, m]));

  function getPosSafe(driverId, raceRound, byRaceMap) {
    if (!driverId || !raceRound) return null;
    const rr = (byRaceMap.get(raceRound) || []).find(r => r.driverId === driverId);
    if (!rr) return null;
    if (rr.status !== 'FIN') return 900 + (rr.pos || 0);
    return rr.pos;
  }

  // Remove winners that no longer have results behind them (e.g. after resetting a race)
  for (const m of matches) {
    if (m.manualWinner) continue;
    const raceResults = m.raceRound ? (byRace.get(m.raceRound) || []) : [];
    if (!raceResults.length) { m.winner = null; continue; }
    const pa = getPosSafe(m.driverA, m.raceRound, byRace);
    const pb = getPosSafe(m.driverB, m.raceRound, byRace);
    if (pa == null || pb == null) m.winner = null;
  }

  // helper to get driver's position in a race round
  function getPos(driverId, raceRound) {
    const rr = (byRace.get(raceRound) || []).find(r => r.driverId === driverId);
    if (!rr) return null;
    if (rr.status !== 'FIN') return 900 + (rr.pos || 0); // DNF/DNS/DSQ sorts after finishers
    return rr.pos;
  }

  // iterate in dependency order (multiple passes to propagate)
  for (let pass = 0; pass < 12; pass++) {
    for (const m of matches) {
      // propagate winners into next matches
      if (m.winner && m.nextWin) {
        const next = byId.get(m.nextWin);
        if (next) {
          if (!next.driverA) next.driverA = m.winner;
          else if (!next.driverB && next.driverA !== m.winner) next.driverB = m.winner;
        }
      }
      if (m.winner && m.nextLose) {
        const loser = m.winner === m.driverA ? m.driverB : m.driverA;
        if (loser) {
          const nextL = byId.get(m.nextLose);
          if (nextL) {
            if (!nextL.driverA) nextL.driverA = loser;
            else if (!nextL.driverB && nextL.driverA !== loser) nextL.driverB = loser;
          }
        }
      }
      // auto decide winner if not manually forced and race assigned with results
      if (!m.manualWinner && m.driverA && m.driverB && m.raceRound) {
        const raceResults = byRace.get(m.raceRound);
        if (raceResults && raceResults.length) {
          const pa = getPos(m.driverA, m.raceRound);
          const pb = getPos(m.driverB, m.raceRound);
          if (pa != null && pb != null) {
            if (pa < pb) { m.winner = m.driverA; m.manualWinner = false; }
            else if (pb < pa) { m.winner = m.driverB; m.manualWinner = false; }
            // if equal, leave undecided (admin resolves)
          } else if (pa != null && pb == null) {
            // only A participated - leave to admin unless configured
          }
        }
      }
    }
  }
  return matches;
}

export function lapToMs(lap) {
  if (!lap) return null;
  const s = String(lap).trim();
  const m = s.match(/^(\d+):(\d+)\.(\d+)$/);
  if (!m) return null;
  return (+m[1]) * 60000 + (+m[2]) * 1000 + (+m[3]);
}

export function groupBy(arr, fn) {
  const map = new Map();
  for (const item of arr) {
    const k = fn(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item);
  }
  return map;
}

export function fmtLap(ms) {
  if (ms == null) return '-';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const msr = ms % 1000;
  return `${m}:${String(s).padStart(2,'0')}.${String(msr).padStart(3,'0')}`;
}
