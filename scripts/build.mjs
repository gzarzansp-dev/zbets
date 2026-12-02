// Junta la caché de data/ en un único bloque de datos y genera dist/index.html (la app con datos reales).
import fs from 'node:fs/promises';
import path from 'node:path';
import { LEAGUES, CUPS, TZ, PLAYERS_PER_TEAM } from './config.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data');
const readJSON = async (f, d = null) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
const FINISHED = new Set(['FT', 'AET', 'PEN']);
const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const hm = (d) => new Intl.DateTimeFormat('es-ES', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
const dayDiff = (a, b) => Math.round((Date.UTC(...a.split('-').map((x, i) => +x - (i === 1 ? 1 : 0))) - Date.UTC(...b.split('-').map((x, i) => +x - (i === 1 ? 1 : 0)))) / 864e5);
const lk = (L) => String(Math.round(Math.abs(L) * 10));
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\b(fc|cf|sc|ac|as|afc|ssc|ud|cd|rcd|sd|rc|club|de|del|la|calcio|1\.|fk|sk|bk|ss|us|vfb|vfl|tsg|sv|ogc|osc|olympique|stade|real)\b/g, ' ')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const sim = (a, b) => { a = norm(a); b = norm(b); if (!a || !b) return 0; if (a === b) return 1; if (a.includes(b) || b.includes(a)) return 0.9; const A = new Set(a.split(' ')), B = new Set(b.split(' ')); const i = [...A].filter((x) => B.has(x)).length; return i / Math.max(A.size, B.size); };

const ES = [[/suspen|red card|yellow cards/i, 'Sanción'], [/knee/i, 'Rodilla'], [/hamstring/i, 'Isquiotibiales'], [/muscle/i, 'Lesión muscular'], [/ankle/i, 'Tobillo'], [/calf/i, 'Gemelo'], [/thigh/i, 'Muslo'], [/groin/i, 'Ingle'], [/back/i, 'Espalda'], [/foot/i, 'Pie'], [/shoulder/i, 'Hombro'], [/hip/i, 'Cadera'], [/illness|virus|flu/i, 'Enfermedad'], [/achilles/i, 'Tendón de Aquiles'], [/cruciate|acl/i, 'Ligamento cruzado'], [/concussion|head/i, 'Golpe en la cabeza'], [/inactive/i, 'No disponible'], [/injury/i, 'Lesión']];
const es = (s) => { for (const [r, t] of ES) if (r.test(s)) return t; return s; };
async function main() {
  const now = new Date();
  const today = ymd(now);
  const teams = new Map(); const lt = {}; const fx = []; const comps = [];
  const byId = new Map();
  for (const key of Object.keys(LEAGUES)) {
    const l = await readJSON(path.join(DATA, 'lists', `${key}.json`));
    if (!l?.response?.length) continue;
    comps.push(key);
    const tinfo = new Map(((await readJSON(path.join(DATA, 'teams', `${key}.json`)))?.response || []).map((t) => [t.id, t]));
    const ids = new Set();
    for (const r of l.response) {
      const d = new Date(r.fixture.date);
      for (const side of ['home', 'away']) {
        const t = r.teams[side]; ids.add(t.id);
        const prev = teams.get(t.id) || { id: t.id, name: t.name, logo: t.logo, lg: null };
        const ti = tinfo.get(t.id);
        if (ti?.code) prev.code = ti.code;
        if (!CUPS.has(key) && !prev.lg) prev.lg = key;
        teams.set(t.id, prev);
      }
      const played = FINISHED.has(r.fixture.status.short);
      const det = played ? await readJSON(path.join(DATA, 'fixtures', `${r.fixture.id}.json`)) : null;
      const e = { id: r.fixture.id, c: key, d: dayDiff(ymd(d), today), t: hm(d), h: r.teams.home.id, a: r.teams.away.id, p: played ? 1 : 0, r: (r.league.round || '').replace(/^.*- /, '') };
      if (played) {
        e.hg = r.goals.home; e.ag = r.goals.away; e.hh = r.score?.halftime?.home; e.ah = r.score?.halftime?.away;
        if (det) { e.s = det.shots; e.o = det.sot; e.k = det.corners; e.fl = det.fouls; e.y = det.cards; }
      }
      if (['PST', 'CANC', 'ABD', 'AWD', 'WO'].includes(r.fixture.status.short)) continue;
      fx.push(e); byId.set(e.id, e);
    }
    lt[key] = [...ids];
  }
  for (const t of teams.values()) if (!t.lg) t.lg = 'ext';

  // Jugadores: los más influyentes de cada equipo según sus partidos jugados.
  const players = new Map();
  for (const e of fx) {
    if (!e.p) continue;
    const det = await readJSON(path.join(DATA, 'fixtures', `${e.id}.json`));
    for (const [pid, name, team, pos, min, g, a, s, so, f, y] of det?.players || []) {
      if (pos === 'G') continue;
      const p = players.get(pid) || { id: pid, n: name, t: team, pos, l: [], score: 0, last: -1e9 };
      p.l.push([e.id, min, g, a, s, so, f, y]); p.score += g * 3 + a * 2 + s + 0.3;
      if (e.d > p.last) { p.last = e.d; p.t = team; if (pos) p.pos = pos; }
      players.set(pid, p);
    }
  }
  const perTeam = new Map();
  for (const p of players.values()) { if (p.l.length < 2) continue; (perTeam.get(p.t) || perTeam.set(p.t, []).get(p.t)).push(p); }
  const POS = { F: 'DEL', M: 'MED', D: 'DEF' };
  const pl = [];
  for (const arr of perTeam.values()) for (const p of arr.sort((a, b) => b.score - a.score).slice(0, PLAYERS_PER_TEAM)) pl.push({ id: p.id, n: p.n, t: p.t, pos: POS[p.pos] || 'MED', l: p.l });

  // Lesiones y sanciones para los próximos partidos.
  const inj = []; const seen = new Set();
  for (const key of comps) {
    for (const x of (await readJSON(path.join(DATA, 'injuries', `${key}.json`)))?.response || []) {
      if (x.ts * 1000 < now.getTime() - 864e5) continue;
      const k = x.n + '|' + x.t; if (seen.has(k)) continue; seen.add(k);
      inj.push({ n: x.n, t: x.t, st: /missing/i.test(x.type) ? 'Baja' : 'Duda', why: es(x.why || '') });
    }
  }

  // Cuotas de Winamax (Francia) emparejadas con los partidos por fecha y nombres.
  const odds = {};
  for (const key of comps) {
    const o = await readJSON(path.join(DATA, 'odds', `${key}.json`));
    for (const ev of o?.response || []) {
      const day = dayDiff(ymd(new Date(ev.commence_time)), today);
      let best = null, bs = 0;
      for (const e of fx) {
        if (e.c !== key || e.p || Math.abs(e.d - day) > 1) continue;
        const s1 = sim(ev.home_team, teams.get(e.h).name), s2 = sim(ev.away_team, teams.get(e.a).name);
        if (s1 + s2 > bs) { bs = s1 + s2; best = e; }
      }
      if (!best || bs < 1.2) continue;
      const bk = ev.bookmakers?.find((b) => b.key === 'winamax_fr'); if (!bk) continue;
      const out = {};
      for (const m of bk.markets) {
        for (const oc of m.outcomes) {
          if (m.key === 'h2h') out[oc.name === ev.home_team ? 'r1' : oc.name === ev.away_team ? 'r2' : 'rx'] = oc.price;
          if (m.key === 'totals') out[(oc.name === 'Over' ? 'go' : 'gu') + lk(oc.point)] = oc.price;
          if (m.key === 'spreads') {
            const home = oc.name === ev.home_team, L = home ? oc.point : -oc.point;
            if (L === 0) out[home ? 'dnb1' : 'dnb2'] = oc.price;
            else out['ah' + (L < 0 ? 'm' : 'p') + lk(L) + (home ? 'h' : 'a')] = oc.price;
          }
        }
      }
      odds[best.id] = out;
    }
  }

  const upd = new Intl.DateTimeFormat('es-ES', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(now);
  const RD = { today, upd, comps, teams: [...teams.values()], lt, fx, pl, inj, odds };
  const tpl = await fs.readFile(path.join(ROOT, 'app', 'index.html'), 'utf8');
  if (!tpl.includes('<!--ZB-DATA-->')) throw new Error('La plantilla app/index.html no tiene el marcador <!--ZB-DATA-->');
  const json = JSON.stringify(RD).replace(/</g, '\\u003c');
  await fs.mkdir(path.join(ROOT, 'dist'), { recursive: true });
  await fs.writeFile(path.join(ROOT, 'dist', 'index.html'), tpl.replace('<!--ZB-DATA-->', `<script id="zb-data" type="application/json">${json}</script>`));
  console.log(`[zbets] app generada: ${comps.length} competiciones, ${teams.size} equipos, ${fx.length} partidos, ${pl.length} jugadores, ${inj.length} bajas, ${Object.keys(odds).length} partidos con cuotas Winamax · ${(json.length / 1024).toFixed(0)} KB`);
}
main().catch((e) => { console.error(e); process.exit(1); });
