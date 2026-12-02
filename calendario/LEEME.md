# Calendario oficial

`partidos.json` guarda los próximos partidos sacados de las webs oficiales de cada liga (hora de Madrid).
La app los suma a los de football-data.co.uk, que solo publica los 2-3 días siguientes. Si un partido ya está, no se duplica; si la hora oficial cambia, manda la de este fichero.

Cada partido: `comp` (laliga, segunda, premier, seriea, ligue1, bundesliga, superlig, portugal), `fecha` (AAAA-MM-DD), `hora` (HH:MM, Madrid), `local`, `visitante` (nombre tal como sale en la app, p. ej. «Atlético de Madrid», «Manchester City», «Bayern Múnich»), `fuente` (URL oficial).
Los partidos ya jugados se ignoran solos. Champions, Europa League, Conference y Liga Saudí no se cargan aquí porque la fuente gratuita no tiene sus equipos.
