// Competiciones que descarga ZBets: clave interna de la app -> id de liga en API-Football.
// Si API-Football cambia algún id, corrígelo aquí (puedes comprobarlo con /leagues?search=nombre).
export const LEAGUES = {
  laliga: 140,      // LaLiga
  segunda: 141,     // Segunda División
  premier: 39,      // Premier League
  seriea: 135,      // Serie A
  ligue1: 61,       // Ligue 1
  bundesliga: 78,   // Bundesliga
  ucl: 2,           // Champions League
  uel: 3,           // Europa League
  uecl: 848,        // Conference League
  superlig: 203,    // Süper Lig
  saudi: 307,       // Liga Saudí (Saudi Pro League)
  portugal: 94,     // Liga Portugal
};
export const CUPS = new Set(['ucl', 'uel', 'uecl']);

// Ligas de The Odds API (cuotas de Winamax Francia). Si una clave no existe, el script
// busca la competición por nombre en /v4/sports.
export const ODDS_SPORTS = {
  laliga: ['soccer_spain_la_liga', 'La Liga'],
  segunda: ['soccer_spain_segunda_division', 'La Liga 2'],
  premier: ['soccer_epl', 'EPL'],
  seriea: ['soccer_italy_serie_a', 'Serie A'],
  ligue1: ['soccer_france_ligue_one', 'Ligue 1'],
  bundesliga: ['soccer_germany_bundesliga', 'Bundesliga'],
  ucl: ['soccer_uefa_champs_league', 'Champions League'],
  uel: ['soccer_uefa_europa_league', 'Europa League'],
  uecl: ['soccer_uefa_europa_conference_league', 'Conference League'],
  superlig: ['soccer_turkey_super_league', 'Super League - Turkey'],
  saudi: ['soccer_saudi_arabia_pro_league', 'Saudi'],
  portugal: ['soccer_portugal_primeira_liga', 'Primeira Liga'],
};

export const TZ = 'Europe/Madrid';
export const PLAYERS_PER_TEAM = 8; // jugadores con props por equipo
