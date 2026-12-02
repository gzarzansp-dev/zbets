# ZBets con datos reales

Este proyecto convierte ZBets en una app con datos reales de fútbol. Cada 6 horas, GitHub:

1. descarga de **football-data.co.uk** (gratis, sin clave) los resultados de la temporada actual con tiros, córners, faltas y tarjetas, y los próximos partidos con cuotas medias del mercado, para LaLiga, Segunda, Premier, Serie A, Ligue 1, Bundesliga, Süper Lig y Liga Portugal;
2. si tienes **API-Football de pago**, añade Champions, Europa League, Conference, Liga Saudí, jugadores, lesiones y escudos (el plan gratuito de API-Football **no** da la temporada actual, sólo 2022-2024);
3. descarga de **The Odds API** las cuotas de **Winamax** (opcional);
4. genera la app con esos datos y la publica en **GitHub Pages**.

No necesitas servidor propio ni pagar hosting.

## Qué es real y qué no

| Parte | Origen |
| --- | --- |
| Calendario, resultados, córners, faltas, tarjetas y tiros de 8 ligas | football-data.co.uk (gratis) |
| Champions, Europa League, Conference y Liga Saudí | Sólo previas reales; estadísticas con API-Football de pago |
| Jugadores, lesiones y escudos | API-Football de pago; sin él, las bajas están en las previas |
| Cuotas de 1X2, más/menos 2,5 y hándicap asiático | Winamax Francia (The Odds API) o, si no, media del mercado (football-data.co.uk) |
| Resto de cuotas (córners, tarjetas, props…) | Estimadas por el modelo, marcadas como tal |
| Previas reales con noticias | Escritas a mano (`PV` en `app/index.html`) |
| Baloncesto y tenis | Siguen simulados |

**Sobre football-data.co.uk:** sus datos son gratuitos para uso particular y para pronosticar partidos; el sitio no permite usarlos en productos comerciales. Se actualizan al menos los domingos y miércoles por la noche, y los próximos partidos con cuotas aparecen los martes y viernes por la tarde.

**Sobre Winamax:** The Odds API ofrece Winamax **Francia** (`winamax_fr`), no la web española. Las cuotas suelen ser parecidas pero no idénticas: compruébalas siempre en winamax.es antes de apostar.

**Sobre los escudos:** los escudos que se muestran son las imágenes que entrega API-Football. Revisa sus condiciones de uso antes de publicar la app de forma abierta o comercial.

## Puesta en marcha (unos 15 minutos)

1. **Crea una cuenta en API-Football** en https://dashboard.api-football.com/register y copia tu clave (API Key).
2. **(Opcional) Crea una cuenta en The Odds API** en https://the-odds-api.com y copia tu clave.
3. **Crea un repositorio en GitHub** (puede ser privado) y sube el contenido de esta carpeta.
4. En el repositorio, ve a **Settings → Secrets and variables → Actions → New repository secret** y crea:
   - `APIFOOTBALL_KEY` con tu clave de API-Football;
   - `ODDS_API_KEY` con tu clave de The Odds API (si la tienes).
5. Ve a **Settings → Pages** y en «Source» elige **GitHub Actions**.
6. Ve a la pestaña **Actions**, abre «Actualizar datos y publicar ZBets» y pulsa **Run workflow**.
7. Cuando termine, la dirección de tu app aparece en el resumen del workflow (algo como `https://tu-usuario.github.io/tu-repo/`).

Si el repositorio es privado, GitHub Pages necesita un plan de pago de GitHub; con un repositorio público funciona gratis.

## El cupo gratuito y cuándo pasar a un plan de pago

El plan gratuito de API-Football permite 100 peticiones al día y 10 por minuto. El script lo respeta:

- guarda en `data/` todo lo descargado y sólo pide lo nuevo;
- trae los detalles de 20 partidos por petición;
- se detiene al llegar a `MAX_REQ` (95 por defecto) y continúa en la siguiente ejecución.

La **primera carga** de la temporada completa (unos 1.800 partidos ya jugados) necesita varios días con el plan gratuito, porque el detalle de los partidos se va completando poco a poco, empezando por los más recientes. Con el plan Pro (7.500 peticiones al día) se hace en una sola ejecución. Para pasar al plan Pro, crea en **Settings → Secrets and variables → Actions → Variables**:

- `MAX_REQ` = `7000`
- `RATE_MS` = `250`

The Odds API gratuita da 500 créditos al mes; cada descarga de una liga gasta 3. Por defecto las cuotas se actualizan una vez al día (`ODDS_EVERY_H` = `24`), lo que con 12 ligas supera el cupo gratuito a mitad de mes: sube `ODDS_EVERY_H` a `48` o contrata un plan de pago.

## Probarlo en tu ordenador

```bash
APIFOOTBALL_KEY=tu_clave node scripts/update.mjs
node scripts/build.mjs
# abre dist/index.html en el navegador
```

## Estructura

```
app/index.html                    la app (plantilla); si no recibe datos, funciona en modo simulado
scripts/config.mjs                ids de las competiciones en API-Football y The Odds API
scripts/update.mjs                descarga y caché de datos
scripts/build.mjs                 genera dist/index.html con los datos dentro
.github/workflows/actualizar.yml  ejecución programada cada 6 horas y publicación
data/                             caché de datos (se guarda en el repositorio)
```

## Ajustes habituales

- **Una competición no aparece:** comprueba su id en API-Football (`/leagues?search=nombre`) y corrígelo en `scripts/config.mjs`.
- **Temporada:** se calcula sola (de julio a junio). Para forzarla, crea la variable `SEASON` (por ejemplo `2026`).
- **Previas reales:** edita el bloque `PV` en `app/index.html`.

## Siguientes pasos

- Baloncesto (NBA, Euroliga, ACB) con API-Basketball, de la misma empresa y con el mismo sistema.
- Tenis con un proveedor de estadísticas de saque y resto.
- Mercados de córners y tarjetas con cuotas reales, si The Odds API los ofrece para Winamax en tu plan.
- Validar el modelo con temporadas pasadas (backtesting) antes de fiarse de los picks.

+18 · Juega con responsabilidad.
