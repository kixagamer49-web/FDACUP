import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { supabase, hasSupabase } from './supabase.js';
import { makeSeedData } from './seed.js';

const DataContext = createContext(null);
const LS_KEY = 'copa-ferrari-data-v2';

function loadLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return makeSeedData();
}

function saveLocal(data) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch {}
}

export function DataProvider({ children }) {
  const [data, setData] = useState(() => loadLocal());
  const [loading, setLoading] = useState(hasSupabase);
  const [source, setSource] = useState(hasSupabase ? 'supabase' : 'local');

  const refresh = useCallback(async () => {
    if (!hasSupabase) { setData(loadLocal()); setLoading(false); return; }
    setLoading(true);
    try {
      const [settingsR, teamsR, driversR, racesR, resultsR, mappingsR, cupSeedsR, cupMatchesR] = await Promise.all([
        supabase.from('settings').select('*').eq('id', 'main').maybeSingle(),
        supabase.from('teams').select('*').order('name'),
        supabase.from('drivers').select('*').order('number'),
        supabase.from('races').select('*').order('round'),
        supabase.from('results').select('*').order('race_round').order('pos'),
        supabase.from('name_mappings').select('*'),
        supabase.from('cup_seeds').select('*').order('seed'),
        supabase.from('cup_matches').select('*').order('id'),
      ]);
      // If DB is empty, fall back to local seed (so the site works before setup)
      const hasData = (teamsR.data && teamsR.data.length) || (driversR.data && driversR.data.length);
      if (hasData) {
        setData({
          settings: settingsR.data?.value || makeSeedData().settings,
          teams: (teamsR.data || []).map(t => ({ id: t.id, name: t.name, color: t.color, short: t.short, logo: t.logo })),
          drivers: (driversR.data || []).map(d => ({ id: d.id, name: d.name, number: d.number, teamId: d.team_id, country: d.country })),
          races: (racesR.data || []).map(r => ({ round: r.round, name: r.name, circuit: r.circuit, date: r.date, status: r.status })),
          results: (resultsR.data || []).map(r => ({ raceRound: r.race_round, driverId: r.driver_id, pos: r.pos, status: r.status, gap: r.gap, bestLap: r.best_lap, maxSpeed: r.max_speed, pits: r.pits, points: r.points, ingameName: r.ingame_name, ingameTeam: r.ingame_team })),
          mappings: (mappingsR.data || []).map(m => ({ type: m.type, ingameName: m.ingame_name, canonicalId: m.canonical_id })),
          cupSeeds: (cupSeedsR.data || []).map(s => ({ seed: s.seed, driverId: s.driver_id })),
          cupMatches: (cupMatchesR.data || []).map(m => ({ id: m.id, bracket: m.bracket, roundName: m.round_name, matchNo: m.match_no, raceRound: m.race_round, driverA: m.driver_a, driverB: m.driver_b, winner: m.winner, manualWinner: m.manual_winner || false, nextWin: m.next_win, nextLose: m.next_lose })),
        });
        setSource('supabase');
      } else {
        setData(loadLocal());
        setSource('local');
      }
    } catch (e) {
      console.error('Supabase load error, falling back to local', e);
      setData(loadLocal());
      setSource('local');
    }
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Realtime subscriptions
  useEffect(() => {
    if (!hasSupabase) return;
    const channel = supabase.channel('cf-all')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => { refresh(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [refresh]);

  // Local persistence when in local mode
  useEffect(() => { if (source === 'local') saveLocal(data); }, [data, source]);

  const api = useMemo(() => ({
    data, setData, loading, source, refresh, hasSupabase,
    saveLocal: (next) => { setData(next); saveLocal(next); setSource('local'); },
  }), [data, loading, source, refresh]);

  return <DataContext.Provider value={api}>{children}</DataContext.Provider>;
}

export function useData() { return useContext(DataContext); }
