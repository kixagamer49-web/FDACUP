export function normalizeName(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseCSV(text) {
  // Simple CSV parser (handles commas inside quotes)
  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;
  const src = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  const clean = rows.filter(r => r.some(c => String(c).trim() !== ''));
  if (!clean.length) return { headers: [], rows: [] };
  const headers = clean[0].map(h => h.trim());
  const data = clean.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (r[idx] ?? '').trim(); });
    return obj;
  });
  return { headers, rows: data };
}

export function parseRaceCSV(text) {
  const { rows } = parseCSV(text);
  return rows.map((r) => {
    const posRaw = (r['Pos'] || '').trim();
    const posNum = Number(posRaw);
    const isNum = Number.isFinite(posNum) && posRaw !== '';
    const status = isNum ? 'FIN' : (posRaw.toUpperCase() || 'DNF');
    const ptsRaw = (r['Ptos'] || '').trim();
    const points = ptsRaw === '-' || ptsRaw === '' ? 0 : (Number(ptsRaw) || 0);
    return {
      pos: isNum ? posNum : 999,
      posDisplay: posRaw,
      status,
      ingameName: (r['Piloto y Equipo'] || '').trim(),
      ingameTeam: (r['Team'] || '').trim(),
      gap: (r['Finalizado'] || '').trim(),
      bestLap: (r['Mejor vuelta'] || '').trim(),
      maxSpeed: parseFloat(r['Velocidad Máxima'] || r['Velocidad Maxima'] || '0') || 0,
      pits: parseInt(r['Boxes'] || '0', 10) || 0,
      points,
    };
  }).filter(r => r.ingameName);
}

export function mapResultRow(row, mappings) {
  const normDriver = normalizeName(row.ingameName);
  const normTeam = normalizeName(row.ingameTeam);
  const driverMap = mappings.find(m => m.type === 'driver' && normalizeName(m.ingameName) === normDriver);
  const teamMap = mappings.find(m => m.type === 'team' && normalizeName(m.ingameTeam) === normTeam);
  return {
    ...row,
    driverId: driverMap?.canonicalId || null,
    teamId: teamMap?.canonicalId || null,
    unmappedDriver: !driverMap ? row.ingameName : null,
    unmappedTeam: !teamMap ? row.ingameTeam : null,
  };
}

export function pointsForPos(pos, pointsSystem) {
  if (!Number.isFinite(pos) || pos < 1) return 0;
  return pointsSystem[pos - 1] ?? 0;
}
