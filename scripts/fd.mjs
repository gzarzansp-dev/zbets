// Descarga gratuita de football-data.co.uk: resultados de la temporada actual con tiros, córners,
// faltas y tarjetas, y los próximos partidos con cuotas medias del mercado.
// Condiciones del sitio: datos gratuitos para uso particular y pronóstico de partidos; no para productos comerciales.
import fs from 'node:fs/promises';
import path from 'node:path';

// Código de división de football-data.co.uk -> clave de liga de la app.
export const FD_DIVS = { SP1: 'laliga', SP2: 'segunda', E0: 'premier', I1: 'seriea', F1: 'ligue1', D1: 'bundesliga', T1: 'superlig', P1: 'portugal' };

export async function downloadFD(DATA, SEASON, state, log = console.log) {
  const code = String(SEASON % 100).padStart(2, '0') + String((SEASON + 1) % 100).padStart(2, '0');
  const dir = path.join(DATA, 'fd');
  await fs.mkdir(dir, { recursive: true });
  const get = async (url, file) => {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'ZBets (uso particular)' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const txt = await res.text();
      if (!/^﻿?Div,/.test(txt)) throw new Error('formato inesperado');
      await fs.writeFile(path.join(dir, file), txt);
      return true;
    } catch (e) { state.errors.push(`football-data ${file}: ${e.message}`); return false; }
  };
  let ok = 0;
  for (const div of Object.keys(FD_DIVS)) if (await get(`https://www.football-data.co.uk/mmz4281/${code}/${div}.csv`, `${div}.csv`)) ok++;
  await get('https://www.football-data.co.uk/fixtures.csv', 'fixtures.csv');
  log(`football-data.co.uk: ${ok}/${Object.keys(FD_DIVS).length} ligas descargadas (temporada ${code})`);
}

// Lector de CSV sencillo (los ficheros de football-data no llevan comas dentro de los campos).
export function parseCSV(txt) {
  const lines = txt.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const head = lines.shift().split(',');
  return lines.map((l) => { const v = l.split(','); const o = {}; head.forEach((h, i) => { o[h] = v[i] ?? ''; }); return o; });
}
