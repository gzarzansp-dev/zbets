// Descarga datos reales a la carpeta data/:
//   1. football-data.co.uk (gratis, sin clave): LaLiga, Segunda, Premier, Serie A, Ligue 1, Bundesliga,
//      Süper Lig y Liga Portugal, con tiros, córners, faltas, tarjetas y cuotas medias.
//   2. API-Football (opcional, sólo con plan de pago: el gratuito no da la temporada actual):
//      añade Champions, Europa League, Conference, Liga Saudí, jugadores y lesiones.
//   3. The Odds API (opcional): cuotas de Winamax Francia.
// Todo queda en caché: cada ejecución sólo pide lo nuevo, para no gastar el cupo diario.
//
// Variables de entorno:
//   APIFOOTBALL_KEY  clave de API-Football (opcional)
//   ODDS_API_KEY     clave de The Odds API (opcional; sin ella no hay cuotas reales)
//   SEASON           temporada (por defecto se calcula: 2026 para la 2026/27)
//   MAX_REQ          máximo de peticiones a API-Football en esta ejecución (por defecto 95)
//   RATE_MS          pausa entre peticiones en ms (por defecto 6500 = plan gratuito, 10/min)
//   ODDS_EVERY_H     horas mínimas entre descargas de cuotas (por defecto 24)
//   MOCK_DIR         carpeta con respuestas de prueba (para probar sin internet)
import fs from 'node:fs/promises';
import path from 'node:path';
import { LEAGUES, ODDS_SPORTS } from './config.mjs';
import { downloadFD } from './fd.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data');
const KEY = process.env.APIFOOTBALL_KEY;
const ODDS_KEY = process.env.ODDS_API_KEY;
const MOCK = process.env.MOCK_DIR;
const MAX = +(process.env.MAX_REQ || 95);
const RATE = +(process.env.RATE_MS ?? (MOCK ? 0 : 6500));
const ODDS_EVERY_H = +(process.env.ODDS_EVERY_H || 24);
const now = new Date();
const SEASON = +(process.env.SEASON || (now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1));
const FINISHED = new Set(['FT', 'AET', 'PEN']);

let used = 0;
const log = (...a) => console.log('[zbets]', ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJSON = async (f, d = null) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
const writeJSON = async (f, v) => { await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, JSON.stringify(v)); };
const ageH = (iso) => (iso ? (Date.now() - new Date(iso).getTime()) / 36e5 : Infinity);

class Budget extends Error {}
class NoSeason extends Error {}

async function api(q) {
  if (MOCK) {
    if (q.startsWith('fixtures?ids=')) {
      const ids = q.slice(13).split('-');
      const response = [];
      for (const id of ids) { const r = await readJSON(path.join(MOCK, `fixture_${id}.json`)); if (r) response.push(r); }
      used++; return { response };
    }
    const r = await readJSON(path.join(MOCK, q.replace(/[^a-z0-9]+/gi, '_') + '.json'));
    if (!r) throw new Error('sin respuesta de prueba para ' + q);
    used++; return r;
  }
  if (!KEY) throw new Error('Falta APIFOOTBALL_KEY');
  if (used >= MAX) throw new Budget('cupo de esta ejecución agotado');
  if (used) await sleep(RATE);
  used++;
  const res = await fetch('https://v3.football.api-sports.io/' + q, { headers: { 'x-apisports-key': KEY } });
  const left = res.headers.get('x-ratelimit-requests-remaining');
  const j = await res.json();
  const errs = j.errors && (Array.isArray(j.errors) ? j.errors.length : Object.keys(j.errors).length);
  if (errs) {
    const msg = JSON.stringify(j.errors);
    if (/do not have access to this season/i.test(msg)) throw new NoSeason(msg);
    if (/limit|requests/i.test(msg)) throw new Budget(msg);
    throw new Error(msg);
  }
  if (left !== null && +left <= 0) used = MAX;
  return j;
}

async function fixtureLists(state) {
  for (const [key, id] of Object.entries(LEAGUES)) {
    const f = path.join(DATA, 'lists', `${key}.json`);
    const prev = await readJSON(f);
    if (prev && ageH(prev.at) < 3) continue;
    try {
      const j = await api(`fixtures?league=${id}&season=${SEASON}`);
      await writeJSON(f, { at: now.toISOString(), season: SEASON, response: j.response });
      log(`partidos ${key}: ${j.response.length}`);
    } catch (e) { if (e instanceof Budget || e instanceof NoSeason) throw e; log(`partidos ${key}: ERROR ${e.message}`); state.errors.push(`lista ${key}: ${e.message}`); }
  }
}

async function teams(state) {
  for (const [key, id] of Object.entries(LEAGUES)) {
    const f = path.join(DATA, 'teams', `${key}.json`);
    const prev = await readJSON(f);
    if (prev && ageH(prev.at) < 24 * 7) continue;
    try {
      const j = await api(`teams?league=${id}&season=${SEASON}`);
      await writeJSON(f, { at: now.toISOString(), response: j.response.map((r) => ({ id: r.team.id, name: r.team.name, code: r.team.code, logo: r.team.logo })) });
    } catch (e) { if (e instanceof Budget || e instanceof NoSeason) throw e; state.errors.push(`equipos ${key}: ${e.message}`); }
  }
}

async function details(state, reserve) {
  const pending = [];
  for (const key of Object.keys(LEAGUES)) {
    const l = await readJSON(path.join(DATA, 'lists', `${key}.json`));
    for (const r of l?.response || []) {
      if (!FINISHED.has(r.fixture.status.short)) continue;
      try { await fs.access(path.join(DATA, 'fixtures', `${r.fixture.id}.json`)); } catch { pending.push([r.fixture.timestamp, r.fixture.id]); }
    }
  }
  pending.sort((a, b) => b[0] - a[0]); // primero los más recientes
  log(`partidos terminados sin detalle: ${pending.length}`);
  for (let i = 0; i < pending.length; i += 20) {
    if (!MOCK && used >= MAX - reserve) { log('detalle: se deja el resto para la próxima ejecución'); break; }
    const ids = pending.slice(i, i + 20).map((x) => x[1]);
    const j = await api(`fixtures?ids=${ids.join('-')}`);
    for (const r of j.response) await writeJSON(path.join(DATA, 'fixtures', `${r.fixture.id}.json`), slimFixture(r));
  }
}

// Guarda sólo lo que usa la app (estadísticas y jugadores), no la respuesta completa.
function slimFixture(r) {
  const stat = (teamId, type) => {
    const s = (r.statistics || []).find((x) => x.team.id === teamId);
    const v = s?.statistics.find((x) => x.type === type)?.value;
    return v == null ? null : +String(v).replace('%', '');
  };
  const H = r.teams.home.id, A = r.teams.away.id;
  const pair = (t) => [stat(H, t), stat(A, t)];
  const yel = pair('Yellow Cards'), red = pair('Red Cards');
  const players = [];
  for (const side of r.players || []) {
    for (const p of side.players) {
      const s = p.statistics?.[0] || {};
      const min = s.games?.minutes || 0;
      if (!min) continue;
      players.push([p.player.id, p.player.name, side.team.id, s.games?.position || '', min, s.goals?.total || 0, s.goals?.assists || 0, s.shots?.total || 0, s.shots?.on || 0, s.fouls?.committed || 0, (s.cards?.yellow || 0) + (s.cards?.red || 0)]);
    }
  }
  return {
    id: r.fixture.id,
    shots: pair('Total Shots'), sot: pair('Shots on Goal'), corners: pair('Corner Kicks'), fouls: pair('Fouls'),
    cards: yel[0] == null ? [null, null] : [yel[0] + (red[0] || 0), yel[1] + (red[1] || 0)],
    players,
  };
}

async function injuries(state) {
  for (const [key, id] of Object.entries(LEAGUES)) {
    const f = path.join(DATA, 'injuries', `${key}.json`);
    const prev = await readJSON(f);
    if (prev && ageH(prev.at) < 12) continue;
    try {
      const j = await api(`injuries?league=${id}&season=${SEASON}`);
      const recent = j.response.filter((x) => Date.now() - x.fixture.timestamp * 1000 < 10 * 864e5);
      await writeJSON(f, { at: now.toISOString(), response: recent.map((x) => ({ n: x.player.name, t: x.team.id, type: x.player.type, why: x.player.reason, fx: x.fixture.id, ts: x.fixture.timestamp })) });
    } catch (e) { if (e instanceof Budget || e instanceof NoSeason) throw e; state.errors.push(`lesiones ${key}: ${e.message}`); }
  }
}

async function odds(state) {
  if (!ODDS_KEY) { log('sin ODDS_API_KEY: no se descargan cuotas reales'); return; }
  const meta = await readJSON(path.join(DATA, 'odds', '_meta.json'), {});
  if (ageH(meta.at) < ODDS_EVERY_H) return;
  const base = 'https://api.the-odds-api.com/v4/sports';
  const sports = await (await fetch(`${base}/?apiKey=${ODDS_KEY}`)).json();
  if (!Array.isArray(sports)) { state.errors.push('odds: ' + JSON.stringify(sports)); return; }
  for (const [key, [sk, title]] of Object.entries(ODDS_SPORTS)) {
    const sport = sports.find((s) => s.key === sk) || sports.find((s) => s.group === 'Soccer' && s.title.toLowerCase().includes(title.toLowerCase()));
    if (!sport) continue;
    const r = await fetch(`${base}/${sport.key}/odds/?apiKey=${ODDS_KEY}&regions=fr&markets=h2h,totals,spreads&bookmakers=winamax_fr&oddsFormat=decimal`);
    const j = await r.json();
    if (!Array.isArray(j)) { state.errors.push(`odds ${key}: ${JSON.stringify(j).slice(0, 120)}`); continue; }
    await writeJSON(path.join(DATA, 'odds', `${key}.json`), { at: now.toISOString(), response: j });
    log(`cuotas ${key}: ${j.length} partidos`);
  }
  await writeJSON(path.join(DATA, 'odds', '_meta.json'), { at: now.toISOString() });
}

async function main() {
  const state = { at: now.toISOString(), season: SEASON, errors: [] };
  if (!MOCK) await downloadFD(DATA, SEASON, state, log);
  if (!KEY && !MOCK) log('sin APIFOOTBALL_KEY: sólo football-data.co.uk');
  else try {
    await fixtureLists(state);
    await teams(state);
    await details(state, 14);
    await injuries(state);
  } catch (e) {
    if (e instanceof Budget) { log('cupo agotado: ' + e.message); state.errors.push('cupo: ' + e.message); }
    else if (e instanceof NoSeason) { log('API-Football: tu plan no incluye la temporada actual; se usa sólo football-data.co.uk'); state.apifootball = 'plan sin temporada actual'; }
    else throw e;
  }
  try { await odds(state); } catch (e) { state.errors.push('odds: ' + e.message); }
  state.requests = used;
  await writeJSON(path.join(DATA, 'state.json'), state);
  log(`peticiones usadas: ${used}`);
  if (state.errors.length) log('avisos:', state.errors.join(' | '));
}
main().catch((e) => { console.error(e); process.exit(1); });
