# Previas reales de ZBets

`previas.json` tiene dos campos: `contrastado` (fecha de la última revisión, p. ej. "3 dic 2026") y `previas` (lista de partidos).
Al subir un cambio a esta carpeta, GitHub regenera y publica la app en unos minutos.

Cada previa:

| Campo | Qué es |
| --- | --- |
| `id` | Identificador corto y único, p. ej. `ath-rma` |
| `comp` | `laliga`, `segunda`, `premier`, `seriea`, `ligue1`, `bundesliga`, `ucl`, `uel`, `uecl`, `superlig`, `saudi` o `portugal` |
| `h`, `a` | Id de local y visitante con el formato `liga-abc` (p. ej. `laliga-rma`) |
| `hn`, `an` | Nombre de local y visitante tal como sale en football-data.co.uk (p. ej. `Ath Bilbao`, `Man City`); varios alias con `|` |
| `d` | Días desde la fecha de `contrastado` hasta el partido |
| `date`, `time` | Texto de fecha (`dom 6 dic`) y hora de Madrid (`16:15` o `Por confirmar`) |
| `venue` | Estadio · competición y jornada |
| `tag` | Etiqueta corta (`Derbi`, `Noche europea`…) |
| `ctx` | Lista de frases de contexto |
| `form` | Lista de `[equipo, texto]` sobre cómo llega cada uno |
| `bajas` | `{ "h": [[nombre, "Baja" o "Duda", motivo]], "a": [...] }` |
| `datos` | Lista de `[dato, valor local, valor visitante]` |
| `mercado` | Qué espera el mercado (texto) |
| `ang` | Lista de ángulos de apuesta |
| `src` | Lista de `[título, url]` con las fuentes consultadas |
| `nb` | Nota final (conflictos entre fuentes, información pendiente…) |
