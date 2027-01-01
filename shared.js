/* BLOCKFEUER – gemeinsame Spieldaten (Server + Browser)
   Waffen, Aufsätze, Loadouts, Spielmodi, Karten, Raycasts, Kollision, Granatenphysik. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Shared = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // Spielversion: Host und Freunde müssen dieselbe haben (sonst andere Karten/Modi). Bei jedem Update erhöhen –
  // gleicher Wert in version.txt und in den ?v=-Anhängen der Skripte in index.html (verhindert alte Dateien aus dem Browser-Cache).
  const VERSION = '2027.01.01-3';

  // ------------------------------------------------------------------ Waffen
  // dmg: Körperschaden, head: Kopf-Multiplikator, rpm: Schuss/Minute, ads: Zielzeit (s),
  // spread: Grundstreuung (rad), move: Zusatzstreuung bei vollem Lauf, kick: Rückstoß pro Schuss (rad),
  // bloom: Streuungszuwachs pro Schuss, rk: Art des Nachladens (mag, shell, cyl)
  const WEAPONS = {
    pistol:   { name: 'P9 Pistole',   short: 'P9',       cls: 'pistol',  rk: 'mag',   dmg: 28,  head: 2.5, rpm: 420, auto: false, mag: 15, reload: 1.5, ads: 0.14, spread: 0.008,  move: 0.015, kick: 0.012, bloom: 0.004, pellets: 1, fs: 14, fe: 45,  fmin: 0.6,  speed: 1.0, pen: 0.25 },
    revolver: { name: 'R8 Revolver',  short: 'R8',       cls: 'pistol',  rk: 'cyl',   dmg: 58,  head: 2.4, rpm: 150, auto: false, mag: 6,  reload: 2.4, ads: 0.16, spread: 0.005,  move: 0.02,  kick: 0.045, bloom: 0.01,  pellets: 1, fs: 20, fe: 60,  fmin: 0.7,  speed: 1.0, pen: 0.4 },
    smg:      { name: 'Viper SMG',    short: 'Viper',    cls: 'smg',     rk: 'mag',   dmg: 20,  head: 2.4, rpm: 820, auto: true,  mag: 30, reload: 1.9, ads: 0.16, spread: 0.016,  move: 0.012, kick: 0.009, bloom: 0.002, pellets: 1, fs: 10, fe: 40,  fmin: 0.55, speed: 1.0, pen: 0.25 },
    shotgun:  { name: 'Breacher',     short: 'Breacher', cls: 'shotgun', rk: 'shell', dmg: 16,  head: 1.5, rpm: 86,  auto: false, mag: 7,  reload: 2.4, ads: 0.18, spread: 0.048,  move: 0.008, kick: 0.065, bloom: 0,     pellets: 9, fs: 7,  fe: 26,  fmin: 0.2,  speed: 0.97, shell: 0.36, pattern: true, kb: 5.5, pen: 0.12 },
    m4:       { name: 'M4 Karabiner', short: 'M4',       cls: 'rifle',   rk: 'mag',   dmg: 30,  head: 3.4, rpm: 690, auto: true,  mag: 30, reload: 2.3, ads: 0.2,  spread: 0.005,  move: 0.045, kick: 0.011, bloom: 0.003, pellets: 1, fs: 25, fe: 70,  fmin: 0.75, speed: 0.95, pen: 0.45 },
    ak:       { name: 'AR-47',        short: 'AR-47',    cls: 'rifle',   rk: 'mag',   dmg: 35,  head: 4.0, rpm: 600, auto: true,  mag: 30, reload: 2.5, ads: 0.21, spread: 0.006,  move: 0.05,  kick: 0.015, bloom: 0.004, pellets: 1, fs: 25, fe: 70,  fmin: 0.8,  speed: 0.95, pen: 0.55 },
    lmg:      { name: 'Brute LMG',    short: 'Brute',    cls: 'lmg',     rk: 'mag',   dmg: 31,  head: 3.0, rpm: 760, auto: true,  mag: 80, reload: 4.2, ads: 0.3,  spread: 0.014,  move: 0.06,  kick: 0.010, bloom: 0.002, pellets: 1, fs: 25, fe: 70,  fmin: 0.75, speed: 0.85, pen: 0.6 },
    scout:    { name: 'Scout',        short: 'Scout',    cls: 'sniper',  rk: 'mag',   dmg: 78,  head: 3.0, rpm: 50,  auto: false, mag: 10, reload: 2.6, ads: 0.25, spread: 0.0008, move: 0.05,  kick: 0.03,  bloom: 0,     pellets: 1, fs: 80, fe: 120, fmin: 0.9,  speed: 0.97, scope: 26, noscope: 0.035, bolt: true, pen: 0.5 },
    longbow:  { name: 'Longbow .50',  short: 'Longbow',  cls: 'sniper',  rk: 'mag',   dmg: 120, head: 3.0, rpm: 40,  auto: false, mag: 5,  reload: 3.2, ads: 0.32, spread: 0.0005, move: 0.09,  kick: 0.05,  bloom: 0,     pellets: 1, fs: 99, fe: 150, fmin: 0.95, speed: 0.86, scope: 16, noscope: 0.06, bolt: true, pen: 0.9 },
    // Bogen: Maus halten = spannen (Schaden und Pfeilgeschwindigkeit wachsen mit der Spannung), loslassen = Schuss.
    // Pfeile fliegen als Geschoss mit Fallkurve (arrow = m/s bei voller Spannung), nach jedem Schuss wird neu eingelegt.
    bow:      { name: 'Jagdbogen',    short: 'Bogen',    cls: 'bow',     rk: 'arrow', dmg: 80,  head: 2.0, rpm: 75,  auto: false, mag: 1,  reload: 0.5, ads: 0.2,  spread: 0.0015, move: 0.02,  kick: 0,     bloom: 0,     pellets: 1, fs: 99, fe: 150, fmin: 1,    speed: 1.0, arrow: 68, drawT: 0.55 },
    sword:    { name: 'Langschwert',  short: 'Schwert',  cls: 'sword',   rk: 'none',  dmg: 75,  head: 1.0, rpm: 72,  auto: true,  mag: 0,  reload: 0,   ads: 0.2,  spread: 0,      move: 0,     kick: 0,     bloom: 0,     pellets: 1, fs: 9,  fe: 10,  fmin: 1,    speed: 1.08, melee: true, range: 3.0 },
    // Raketenwerfer (Werkzeug-Slot): Rakete als Geschoss, großer Schaden an Fahrzeugen. Quad-MG: nur für den Schützen auf dem Militär-Quad
    rpg:      { name: 'Raketenwerfer', short: 'RPG',    cls: 'launcher', rk: 'rocket', dmg: 120, head: 1.0, rpm: 40,  auto: false, mag: 1,  reload: 2.4, ads: 0.3,  spread: 0.003, move: 0.05, kick: 0,     bloom: 0,     pellets: 1, fs: 99, fe: 150, fmin: 1,    speed: 0.88, tool: true },
    vmg:      { name: 'Quad-MG',      short: 'Quad-MG',  cls: 'lmg',     rk: 'none',  dmg: 22,  head: 1.5, rpm: 640, auto: true,  mag: 999, reload: 0,  ads: 0.2,  spread: 0.011, move: 0,    kick: 0,     bloom: 0,     pellets: 1, fs: 30, fe: 90,  fmin: 0.6,  speed: 1, mounted: true, pen: 0.35 },
    mini:     { name: 'Bord-Minigun', short: 'Minigun',  cls: 'lmg',     rk: 'none',  dmg: 13,  head: 1.4, rpm: 1200, auto: true, mag: 999, reload: 0,  ads: 0.2,  spread: 0.014, move: 0,    kick: 0,     bloom: 0,     pellets: 1, fs: 30, fe: 90,  fmin: 0.6,  speed: 1, mounted: true, pen: 0.35 },
    flak:     { name: 'Flakgeschütz', short: 'Flak',     cls: 'lmg',     rk: 'none',  dmg: 42,  head: 1.2, rpm: 300, auto: true,  mag: 999, reload: 0,  ads: 0.2,  spread: 0.006, move: 0,    kick: 0,     bloom: 0,     pellets: 1, fs: 120, fe: 260, fmin: 0.6, speed: 1, mounted: true, pen: 0.35 },
    knife:    { name: 'Kampfmesser',  short: 'Messer',   cls: 'knife',   rk: 'none',  dmg: 55,  head: 1.0, rpm: 110, auto: true,  mag: 0,  reload: 0,   ads: 0.2,  spread: 0,      move: 0,     kick: 0,     bloom: 0,     pellets: 1, fs: 9,  fe: 10,  fmin: 1,    speed: 1.14, melee: true, range: 2.3 },
    // Tomahawk: Nahkampf (Linksklick) und Wurf (Rechtsklick); geworfen fliegt er mit Fallkurve, steckt fest und wird aufgehoben (oder kommt nach throwBack s zurück)
    tomahawk: { name: 'Tomahawk',    short: 'Tomahawk', cls: 'axe',     rk: 'none',  dmg: 65,  head: 1.4, rpm: 85,  auto: false, mag: 0,  reload: 0,   ads: 0.2,  spread: 0,      move: 0,     kick: 0,     bloom: 0,     pellets: 1, fs: 9,  fe: 10,  fmin: 1,    speed: 1.1,  melee: true, range: 2.5, throwV: 25, throwG: 12, throwDmg: 150, throwBack: 9 },
  };
  // pen: Durchschlag in Metern Material (Wallbang); Holz/Glas zählen weniger, Beton/Stein mehr (siehe PEN_MAT)
  // Gun-Game-Leiter: zwei Kills = nächste Stufe, letzte Stufe = Tomahawk-Kill zum Sieg
  // Killserien: Belohnungen nach 5/10/15/20 Kills ohne eigenen Tod (Zombies: 25/50/75/100 Zombies), Gun Game ohne Serien
  const STREAKS = [
    { n: 5, k: 'drone', name: 'Aufklärungsdrohne', short: 'Drohne', d: 'Zeigt 20 s lang alle Gegner durch Wände' },
    { n: 10, k: 'missile', name: 'Gelenkte Rakete', short: 'Rakete', d: 'Von oben ins Ziel lenken – Klick = Turbo' },
    { n: 15, k: 'air', name: 'Luftschlag', short: 'Luftschlag', d: 'Bombenteppich auf die Stelle im Fadenkreuz' },
    { n: 20, k: 'jugg', name: 'Juggernaut', short: 'Juggernaut', d: '300 Leben, MG mit endloser Munition' }
  ];
  const STREAK_BY = {}; for (const s of STREAKS) STREAK_BY[s.k] = s;
  const streakMult = mode => mode === 'zombies' ? 5 : (mode === 'dm' || mode === 'ctp') ? 1 : 0;
  const KS = { droneDur: 20, mSpeed: 30, mBoost: 68, mTime: 10, mR: 7.5, mDmg: 230, airR: 6.5, airDmg: 170, airDelay: 2.6, airN: 5, airGap: 5.5, jugHp: 300, jugSpeed: 0.82, bounty: 30 };
  // Werkzeuge (dritter Slot, Taste T): Anzahl pro Leben; Gun Game und Bogenmodus ohne Werkzeug
  const TOOLS = {
    claymore: { n: 'Claymore', short: 'Claymore', d: 'Richtmine mit Stolperlaser – explodiert bei Gegnern oder Beschuss', count: 2 },
    mine:     { n: 'Panzermine', short: 'Mine', d: 'Auf den Boden legen – explodiert bei gegnerischen Fahrzeugen oder Beschuss', count: 2 },
    rpg:      { n: 'Raketenwerfer', short: 'RPG', d: 'Eine Rakete geladen, zwei in Reserve – stark gegen Fahrzeuge und Gruppen', count: 3 },
    molotov:  { n: 'Molotow', short: 'Molotow', d: 'Brandflasche – zerplatzt beim Aufprall und setzt den Boden 7 s in Brand', count: 2 },
    sensor:   { n: 'Alarm-Sensor', short: 'Sensor', d: 'Erkennt Gegner im Umkreis von 9 m und zeigt sie deinem Team kurz durch Wände', count: 2 },
    shield:   { n: 'Schutzschild', short: 'Schild', d: 'Aufstellbare Deckung – hält 400 Schaden aus, Kugeln gehen nicht durch', count: 1 },
    hook:     { n: 'Enterhaken', short: 'Haken', d: 'Seil bis 30 m an Wand, Kante oder Dach: zieht dich hin und über Kanten hoch', count: 3 }
  };
  const TOOL_KEYS = ['claymore', 'mine', 'rpg', 'molotov', 'sensor', 'shield', 'hook'];
  // Werkzeug eines Spielers: Gun Game, Bogenmodus und Duell ohne; Suchen & Zerstören nur gekaufte (lo.zt)
  const toolOf = (mode, lo) => mode === 'gungame' || mode === 'bogen' || mode === 'duel' || !lo ? null : mode === 'sd' ? lo.zt || null : lo.t;
  const GAD = { claymore: { r: 3.4, cos: 0.55, dmg: 140, R: 6.5, vdmg: 70 }, mine: { r: 1.7, dmg: 90, R: 4.5, vdmg: 330 },
    rocket: { speed: 46, g: 2.2, R: 4.2, dmg: 125, vdmg: 270 }, life: 240,
    molotov: { speed: 17, R: 3.3, dur: 7, dps: 22 },
    sensor: { r: 9, spot: 2.6, every: 500 },
    shield: { hp: 400, w: 1.6, h: 1.3, d: 0.14, life: 90 },
    hook: { range: 30, speed: 19, max: 1.7 } };
  // Schutzschild als Kasten (achsparallel, quer zur Blickrichtung): g = { p, yaw }
  function shieldBox(g) {
    const T = GAD.shield, fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw), alongX = Math.abs(fz) >= Math.abs(fx);
    const hw = T.w / 2, hd = T.d / 2, x = g.p[0], z = g.p[2], y = g.p[1];
    return alongX ? { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0: y, y1: y + T.h } : { x0: x - hd, x1: x + hd, z0: z - hw, z1: z + hw, y0: y, y1: y + T.h };
  }
  // ------------------------------------------------------------- Fahrzeuge
  // Quads: Vorderseite -z, y = 0 am Boden. seats: Sitzart je Platz ('drive' Fahrer, 'ride' Beifahrer, 'gun' MG-Schütze)
  const VEH = {
    quad:  { n: 'Quad', hp: 240, max: 17, acc: 9, rev: 6, turn: 1.9, seats: ['drive', 'ride'], len: [-1.15, 1.15], seat: [[0, 1.02, 0.12], [0, 1.08, 0.68]] },
    mquad: { n: 'Militär-Quad', hp: 340, max: 15, acc: 8, rev: 5.5, turn: 1.7, seats: ['drive', 'gun'], len: [-1.15, 1.6], seat: [[0, 1.02, -0.08], [0, 0.98, 1.2]], gun: [0, 1.98, 0.9], w: 'vmg' },
    // Bord-Minigun im Seitenfenster (Osprey): fest eingebaut, nur der Schützenplatz (Platz 1), unzerstörbar – der Schütze selbst ist das Ziel.
    // arc = Schwenkbereich nach links/rechts, pit = [runter, hoch]
    mini:  { n: 'Bord-Minigun', fixed: true, hp: 1000, seats: [null, 'gun'], len: [-0.5, 0.2], seat: [[0, 0, 0], [0, 0, 0]], gun: [0, 1.36, -0.55], w: 'mini', arc: 1.1, pit: [-0.75, 0.45] },
    // V-22 Osprey, flugfähig: Platz 0 = Pilot (rechts), Platz 1 = Kopilot (links). Sitzpunkte im Fahrzeugraum (Bug = -z, rechts = +x).
    // Kollision über OSPREY.boxes, Flugphysik in flyStep, die zwei Miniguns hängen als eigene 'mini'-Fahrzeuge daran (par).
    v22:   { n: 'V-22 Osprey', fly: true, hp: 1500, max: 55, seats: ['drive', 'co'], len: [-9.2, 10.8], seat: [[0.6, 1.3, -6.05], [-0.6, 1.3, -6.05]] },
    // Flak (Luftangriff): fest am Boden, rundum schwenkbar, zerstörbar (hit = Trefferkasten halbe Breite, Höhe). heat = Erwärmung je Schuss
    flak:  { n: 'Flakgeschütz', fixed: true, hp: 420, seats: [null, 'gun'], len: [-0.9, 0.9], seat: [[0, 0, 0], [0, 0.25, 0]], gun: [0, 1.75, 0], w: 'flak', pit: [-0.2, 1.35], hit: [0.95, 2.1], heat: 0.105 }
  };
  // Fußpunkt des Schützen hinter einem Geschütz (Bots auf dem Host)
  function gunFoot(v) { const T = VEH[v.k], g = T.gun, a = v.ty - v.yaw; return vehMat(v, g[0] + Math.sin(a) * 0.7, T.seat[1][1], g[2] + Math.cos(a) * 0.7); }
  const VHALF = 0.68, VTOP = 1.15;
  const ARROW_G = 9; // Fallbeschleunigung der Pfeile (etwas weniger als echte Schwerkraft, fühlt sich besser an)
  // Spezialpfeile im Bogenmodus: liegen auf der Karte (MAP.apick), Aufheben gibt cnt Schuss, die die nächsten Pfeile ersetzen.
  // boom: explodiert beim Einschlag (Radius R, Schaden dmg, nimmt nach außen ab). scatter: num Pfeile als Fächer (Winkel fan), je dmg × Bogenschaden.
  // fire: setzt beim Einschlag eine Brandfläche (Radius R, dur Sekunden, dps Schaden pro Sekunde), Volltreffer zündet zusätzlich.
  const ARROWS = {
    boom:    { n: 'Explosivpfeil', d: 'Explodiert beim Einschlag – Flächenschaden', cnt: 3, R: 4.2, dmg: 100, col: [1, 0.28, 0.12] },
    scatter: { n: 'Streupfeile', d: 'Fünf Pfeile auf einmal – wie eine Schrotflinte', cnt: 3, num: 5, fan: 0.045, dmg: 0.5, col: [1, 0.82, 0.18] },
    fire:    { n: 'Brandpfeil', d: 'Setzt den Boden in Brand', cnt: 3, R: 2.8, dur: 5, dps: 16, col: [1, 0.52, 0.08] }
  };
  const ARROW_KEYS = Object.keys(ARROWS), APICK_MS = 16000;
  const LADDER = ['pistol', 'revolver', 'smg', 'shotgun', 'm4', 'ak', 'lmg', 'scout', 'longbow', 'tomahawk'];
  const PRIMARY = ['smg', 'shotgun', 'm4', 'ak', 'lmg', 'scout', 'longbow', 'bow'];
  const SECONDARY = ['pistol', 'revolver', 'sword', 'tomahawk'];
  const CLASS_NAME = { launcher: 'Werfer', pistol: 'Pistole', smg: 'MP', shotgun: 'Schrotflinte', rifle: 'Sturmgewehr', lmg: 'MG', sniper: 'Scharfschütze', knife: 'Nahkampf', bow: 'Bogen', sword: 'Nahkampf', axe: 'Nahkampf & Wurf' };

  // ---------------------------------------------------------------- Aufsätze
  const ATT = {
    sight: {
      iron:   { n: 'Kimme & Korn', d: 'Freie Sicht, leichter Zoom.', zoom: 1.15 },
      mini:   { n: 'Mini-Reflex',  d: 'Grüner Punkt, 10 % schneller im Ziel. Passt auch auf Pistolen.', zoom: 1.2, ads: 0.9 },
      reddot: { n: 'Rotpunkt',     d: 'Klarer Leuchtpunkt, 1,3-fach.', zoom: 1.3, ads: 1.05 },
      holo:   { n: 'Holo',         d: 'Ring-Absehen, schnell im Ziel.', zoom: 1.25, ads: 0.95 },
      prism:  { n: 'Prisma 2×',    d: 'Hufeisen-Absehen für mittlere Distanzen, freie Sicht am Rand.', zoom: 1.8, ads: 1.15 },
      acog:   { n: 'ACOG 3,5×',    d: 'Für weite Distanzen, langsamer.', zoom: 2.4, ads: 1.3 },
      thermal: { n: 'Wärmebild',   d: 'Gegner leuchten weiß, auch im Dunkeln. Sieht nicht durch Wände oder Rauch, langsamstes Visier.', zoom: 2.2, ads: 1.4 },
      scope:  { n: 'Zielfernrohr', d: 'Starker Zoom, nur Scharfschützen.', zoom: 0, ads: 1.15 }
    },
    muzzle: {
      none: { n: 'Keine',         d: 'Standard.' },
      sup:  { n: 'Schalldämpfer', d: 'Leise, keine Leuchtspur, −15 % Reichweite.', range: 0.85, recoil: 0.95 },
      comp: { n: 'Kompensator',   d: '−25 % Rückstoß.', recoil: 0.75 },
      flash: { n: 'Feuerdämpfer', d: 'Kein Mündungsfeuer, −10 % Rückstoß. Leuchtspur und Knall bleiben.', recoil: 0.9 },
      longb: { n: 'Langer Lauf', d: '+25 % Reichweite, 12 % langsamer zielen.', range: 1.25, ads: 1.12 }
    },
    under: {
      none:  { n: 'Keiner',        d: 'Standard.' },
      vgrip: { n: 'Vertikalgriff', d: '−20 % Rückstoß.', recoil: 0.8, ads: 1.05 },
      agrip: { n: 'Winkelgriff',   d: '30 % schneller zielen.', ads: 0.7 },
      stop:  { n: 'Handstopp',     d: '15 % schneller zielen, −15 % Streuung aus der Hüfte.', ads: 0.85, hip: 0.85 },
      bipod: { n: 'Zweibein',      d: 'Im Ducken −50 % Rückstoß, 10 % langsamer zielen.', ads: 1.1 },
      laser: { n: 'Laser',         d: '−35 % Streuung aus der Hüfte. Der Strahl ist für alle sichtbar!', hip: 0.65 }
    },
    mag: {
      std:  { n: 'Standard',     d: 'Standardmagazin.' },
      ext:  { n: 'Erweitert',    d: '+50 % Munition, 15 % langsameres Nachladen.', mag: 1.5, reload: 1.15 },
      fast: { n: 'Schnellzieh',  d: '30 % schneller nachladen.', reload: 0.7 },
      drum: { n: 'Trommel',      d: 'Doppelte Munition, 40 % langsameres Nachladen, 12 % langsamer zielen.', mag: 2, reload: 1.4, ads: 1.12 }
    }
  };
  const ATT_SLOTS = ['sight', 'muzzle', 'under', 'mag'];
  const ATT_SLOT_NAME = { sight: 'Visier', muzzle: 'Mündung', under: 'Unterlauf', mag: 'Magazin' };
  function compat(key) {
    const c = WEAPONS[key] && WEAPONS[key].cls;
    if (!c || c === 'knife' || c === 'sword' || c === 'axe' || c === 'bow' || c === 'launcher' || WEAPONS[key].mounted) return null; // Nahkampf und Bogen: keine Aufsätze
    const mag = ['std', 'ext', 'fast'];
    if (c === 'pistol') return { sight: ['iron', 'mini', 'reddot'], muzzle: ['none', 'sup', 'comp', 'flash'], under: ['none', 'laser'], mag };
    if (c === 'shotgun') return { sight: ['iron', 'mini', 'reddot', 'holo'], muzzle: ['none', 'comp', 'flash'], under: ['none', 'vgrip', 'agrip', 'stop', 'laser'], mag };
    if (c === 'sniper') return { sight: ['scope', 'thermal', 'acog', 'prism', 'reddot'], muzzle: ['none', 'sup', 'comp', 'flash', 'longb'], under: ['none', 'vgrip', 'bipod', 'laser'], mag };
    return { sight: ['iron', 'mini', 'reddot', 'holo', 'prism', 'acog'].concat(c === 'smg' ? [] : ['thermal']), muzzle: ['none', 'sup', 'comp', 'flash', 'longb'],
      under: ['none', 'vgrip', 'agrip', 'stop'].concat(c === 'lmg' ? ['bipod'] : [], ['laser']), mag: c === 'lmg' ? mag : mag.concat('drum') };
  }
  // effektive Werte einer Waffe mit Aufsätzen
  function stats(key, a) {
    const w = WEAPONS[key];
    if (!w || w.melee) return { mag: 0, reload: 0, recoil: 1, ads: 0.2, hip: 1, range: 1, zoom: 1, sight: 'none', sup: false, overlay: false, laser: false };
    const c = compat(key); a = a || {};
    if (!c) return { mag: w.mag, reload: w.reload, recoil: 1, ads: w.ads, hip: 1, range: 1, zoom: 1.35, sight: 'bow', sup: true, overlay: false, laser: false, att: null };
    const pick = s => (c[s].indexOf(a[s]) >= 0 ? a[s] : c[s][0]);
    const sel = { sight: pick('sight'), muzzle: pick('muzzle'), under: pick('under'), mag: pick('mag') };
    let recoil = 1, ads = w.ads, reload = w.reload, mag = w.mag, hip = 1, range = 1;
    for (const s of ATT_SLOTS) {
      const o = ATT[s][sel[s]];
      if (o.recoil) recoil *= o.recoil;
      if (o.ads) ads *= o.ads;
      if (o.reload) reload *= o.reload;
      if (o.mag) mag = Math.round(mag * o.mag);
      if (o.hip) hip *= o.hip;
      if (o.range) range *= o.range;
    }
    const zoom = sel.sight === 'scope' ? 74 / w.scope : ATT.sight[sel.sight].zoom;
    return { mag, reload, recoil, ads, hip, range, zoom, sight: sel.sight, sup: sel.muzzle === 'sup', overlay: sel.sight === 'scope' || sel.sight === 'acog' || sel.sight === 'thermal', noflash: sel.muzzle === 'flash', bipod: sel.under === 'bipod', laser: sel.under === 'laser', att: sel };
  }
  function sanitizeLoadout(lo) {
    lo = lo && typeof lo === 'object' ? lo : {};
    const out = { p: PRIMARY.indexOf(lo.p) >= 0 ? lo.p : 'm4', s: SECONDARY.indexOf(lo.s) >= 0 ? lo.s : 'pistol', t: TOOL_KEYS.indexOf(lo.t) >= 0 ? lo.t : 'claymore', att: {}, skin: {} };
    // Zombie-Modus: gekaufte Waffen (Primär anfangs keine, Sekundär Pistole)
    // Suchen & Zerstören nutzt dieselben Felder für gekaufte Waffen, dazu zt = gekauftes Werkzeug; im Duell steht die Rundenwaffe in zp
    out.zp = PRIMARY.indexOf(lo.zp) >= 0 || lo.zp === 'pistol' || lo.zp === 'revolver' ? lo.zp : null; out.zs = SECONDARY.indexOf(lo.zs) >= 0 ? lo.zs : 'pistol';
    out.zt = TOOL_KEYS.indexOf(lo.zt) >= 0 ? lo.zt : null;
    if (lo.skin && typeof lo.skin === 'object') for (const k of Object.keys(WEAPONS)) { const F = FINISHES[lo.skin[k]]; if (F && (!F.only || F.only.includes(k))) out.skin[k] = lo.skin[k]; }
    for (const k of Object.keys(WEAPONS)) {
      const c = compat(k); if (!c) continue;
      const a = lo.att && typeof lo.att === 'object' && lo.att[k] && typeof lo.att[k] === 'object' ? lo.att[k] : {};
      const def = { sight: k === 'm4' || k === 'smg' ? 'reddot' : c.sight[0], muzzle: 'none', under: 'none', mag: 'std' };
      out.att[k] = {};
      for (const s of ATT_SLOTS) out.att[k][s] = c[s].indexOf(a[s]) >= 0 ? a[s] : (c[s].indexOf(def[s]) >= 0 ? def[s] : c[s][0]);
    }
    return out;
  }
  function randomLoadout(rnd) {
    rnd = rnd || Math.random;
    const pickArr = a => a[Math.floor(rnd() * a.length) % a.length];
    // Bots bekommen keinen Bogen und kein Schwert (sie schießen per Strahl und nutzen nur die Primärwaffe)
    const lo = { p: pickArr(PRIMARY.filter(k => k !== 'bow')), s: pickArr(SECONDARY.filter(k => k !== 'sword' && k !== 'tomahawk')), att: {} };
    for (const k of Object.keys(WEAPONS)) { const c = compat(k); if (!c) continue; lo.att[k] = {}; for (const s of ATT_SLOTS) lo.att[k][s] = pickArr(c[s]); }
    return sanitizeLoadout(lo);
  }

  // ------------------------------------------------------------------ Skins
  // Seltenheit: Name, Farbe, Gewicht in Prozent
  const RARITY = [
    { n: 'Gewöhnlich', c: '#9aa8b8', w: 55 }, { n: 'Selten', c: '#4b82ff', w: 25 }, { n: 'Episch', c: '#a855f7', w: 13 },
    { n: 'Legendär', c: '#ff3d6e', w: 5.5 }, { n: 'Mythisch', c: '#ffc531', w: 1.5 }
  ];
  // m: Muster im Shader (17 Tarn, 18 Streifen, 19 Metall, 20 Verlauf, 21 Karbon, 22 Galaxie)
  const FINISHES = {
    wald:    { n: 'Waldtarn',        r: 0, m: 17, c: [0.33, 0.39, 0.22], c2: [0.13, 0.15, 0.09] },
    sand:    { n: 'Wüstentarn',      r: 0, m: 17, c: [0.74, 0.63, 0.44], c2: [0.44, 0.35, 0.23] },
    urban:   { n: 'Stadttarn',       r: 0, m: 17, c: [0.58, 0.59, 0.61], c2: [0.24, 0.25, 0.27] },
    rost:    { n: 'Rost',            r: 0, m: 17, c: [0.55, 0.3, 0.15], c2: [0.27, 0.15, 0.09] },
    arktis:  { n: 'Arktis',          r: 1, m: 17, c: [0.9, 0.92, 0.95], c2: [0.5, 0.56, 0.64] },
    tiger:   { n: 'Tiger',           r: 1, m: 18, c: [0.92, 0.52, 0.1], c2: [0.07, 0.05, 0.04] },
    kobalt:  { n: 'Kobalt',          r: 1, m: 19, c: [0.16, 0.32, 0.8], c2: [0.05, 0.1, 0.3] },
    zebra:   { n: 'Zebra',           r: 1, m: 18, c: [0.93, 0.93, 0.9], c2: [0.06, 0.06, 0.07] },
    neon:    { n: 'Neonrausch',      r: 2, m: 18, c: [0.2, 1, 0.45], c2: [0.75, 0.1, 0.85] },
    sunset:  { n: 'Sonnenuntergang', r: 2, m: 20, c: [1, 0.58, 0.15], c2: [0.45, 0.1, 0.58] },
    karbon:  { n: 'Karbon',          r: 2, m: 21, c: [0.2, 0.2, 0.22], c2: [0.06, 0.06, 0.07] },
    ozean:   { n: 'Ozean',           r: 2, m: 20, c: [0.05, 0.62, 0.8], c2: [0.03, 0.1, 0.38] },
    drache:  { n: 'Drachenfeuer',    r: 3, m: 20, c: [1, 0.85, 0.2], c2: [0.8, 0.06, 0.02] },
    chrom:   { n: 'Chrom',           r: 3, m: 19, c: [0.88, 0.9, 0.93], c2: [0.38, 0.4, 0.44] },
    gold:    { n: 'Reines Gold',     r: 4, m: 19, c: [1, 0.78, 0.25], c2: [0.58, 0.38, 0.06] },
    galaxie: { n: 'Galaxie',         r: 4, m: 22, c: [0.07, 0.03, 0.16], c2: [0.6, 0.22, 0.9] },
    // Laserschwert: nur für das Langschwert, für alle frei wählbar (nicht im Glückspaket). Klinge leuchtet in Farbe c, Kern c2.
    laserb:  { n: 'Laserschwert Blau',    r: 4, m: 23, laser: true, free: true, only: ['sword'], c: [0.25, 0.6, 1], c2: [0.9, 0.97, 1] },
    laserg:  { n: 'Laserschwert Grün',    r: 4, m: 23, laser: true, free: true, only: ['sword'], c: [0.3, 1, 0.35], c2: [0.92, 1, 0.92] },
    laserr:  { n: 'Laserschwert Rot',     r: 4, m: 23, laser: true, free: true, only: ['sword'], c: [1, 0.18, 0.12], c2: [1, 0.9, 0.88] },
    laserv:  { n: 'Laserschwert Violett', r: 4, m: 23, laser: true, free: true, only: ['sword'], c: [0.72, 0.3, 1], c2: [0.97, 0.9, 1] }
  };
  // zieht einen zufälligen Skin, z. B. "ak:tiger". Messer-Skins gibt es nur ab Legendär.
  function rollSkin(rnd) {
    rnd = rnd || Math.random;
    let x = rnd() * 100, r = 0;
    while (r < RARITY.length - 1 && x >= RARITY[r].w) { x -= RARITY[r].w; r++; }
    const fs = Object.keys(FINISHES).filter(k => FINISHES[k].r === r && !FINISHES[k].free);
    const pool = Object.keys(WEAPONS).filter(k => (r >= 3 || k !== 'knife') && !WEAPONS[k].mounted);
    return pool[Math.floor(rnd() * pool.length) % pool.length] + ':' + fs[Math.floor(rnd() * fs.length) % fs.length];
  }
  function skinInfo(id) {
    const p = String(id || '').split(':'), w = p[0], f = p[1];
    if (!WEAPONS[w] || !FINISHES[f]) return null;
    const F = FINISHES[f];
    return { id: w + ':' + f, w, f, F, r: F.r, rarity: RARITY[F.r], name: WEAPONS[w].short + ' | ' + F.n };
  }

  // ------------------------------------------------------------- Spielmodi
  const MODES = {
    gungame: { n: 'Gun Game', d: 'Zwei Kills = nächste Waffe. Letzte Stufe ist der Tomahawk: ein Tomahawk-Kill (Hieb oder Wurf) gewinnt. Messer-Kill klaut eine Stufe.', kpl: 2 },
    dm:      { n: 'Deathmatch', d: 'Freie Waffenwahl. Wer zuerst 40 Kills hat, gewinnt.', limit: 40, ffa: true },
    sd:      { n: 'Suchen & Zerstören', d: 'Wie in CS: Angreifer legen die Bombe auf Platz A oder B, Verteidiger verhindern oder entschärfen sie. Jeder hat nur ein Leben pro Runde, Waffen kauft ihr zu Rundenbeginn mit Geld (Taste B). Nach 6 Runden werden die Seiten getauscht, wer zuerst 7 Runden gewinnt, gewinnt das Spiel. Nur auf Altstadt, Wüstendorf, Werk, Bergstation und Dschungeltempel.', teams: true, rounds: true, maps: ['werk', 'stadt', 'wueste', 'berg', 'tempel'] },
    duel:    { n: 'Duell', d: 'Schnelle Runden mit nur einem Leben: Alle bekommen dieselbe Zufallswaffe, wer als Letzter steht, gewinnt die Runde. Wer zuerst 5 Runden gewinnt, gewinnt das Spiel. Zu zweit ein echtes 1-gegen-1.', ffa: true, rounds: true, maps: ['wueste', 'werk', 'stadt', 'tempel', 'berg'] },
    bogen:   { n: 'Bogenschützen', d: 'Jeder gegen jeden, nur mit Jagdbogen und Langschwert – keine Granaten, keine Werkzeuge, keine Killserien. Bogen spannen = anlegen, Rechtsklick zoomt. Wer zuerst 25 Kills hat, gewinnt. Nur auf Altstadt, Wüstendorf, Bergstation und Dschungeltempel.', limit: 25, ffa: true, arch: true, maps: ['stadt', 'wueste', 'berg', 'tempel'] },
    zombies: { n: 'Zombies', d: 'Gemeinsam gegen Wellen von Zombies auf der Tankstelle. Kills bringen Coins – damit kauft ihr Waffen, Munition, Granaten, Medipacks und Geschütztürme (Taste B).', coop: true, map: 'tanke' },
    range:   { n: 'Schießstand', d: 'Alle Waffen ausprobieren und auf Zielscheiben schießen.', practice: true },
    cqb:     { n: 'Häuserkampf', d: 'Taktischer Häuserkampf in sechs detaillierten Einsatzorten mit steigendem Schwierigkeitsgrad.', practice: true },
    flug:    { n: 'Osprey-Übung', d: 'Gemeinsam oder allein den V-22 Osprey fliegen: Trupps am Stützpunkt aufnehmen, in den Landezonen absetzen und mit den Bord-Miniguns Ziele auf dem Schießplatz und in der Bucht treffen. Ohne Gegner.', coop: true, map: 'flug' },
    luft:    { n: 'Luftangriff', d: 'Blau greift mit zwei V-22 Ospreys vom Schiff und aus zwei Lagern am Strand an und muss vier der fünf Zonen gleichzeitig halten. Rot verteidigt mit Flak und Infanterie, holt Zonen zurück und überfällt die Lager. 23 Angreifer gegen 17 Verteidiger, Bots füllen alle freien Plätze. Mit jedem Bot kannst du jederzeit den Platz tauschen: Pilot, Bordschütze, Soldat oder Flak.', teams: true, map: 'insel', swap: true },
    ctp:     { n: 'Punkt erobern', d: 'Team Blau gegen Team Rot. Erobert die Punkte und haltet sie – wer genug Punkte sammelt, gewinnt (Altstadt/Wüstendorf/Werk/Gutshof/Bergstation/Dschungeltempel: ein Punkt, 180 gewinnen; Küstenland: fünf Punkte A–E, 300 gewinnen).', limit: 180, teams: true, capTime: 7 }
  };
  // Häuserkampf-Levels (CQB): vier voll ausgestattete Gebäude-Modelle von Leicht bis Experte
  const CQB_LEVELS = [
    { id: 'cqb1', num: 1, n: 'Vorstadthaus', diff: 'leicht', diffN: 'Leicht', stars: 1,
      d: 'Geführter Einsatz durch ein Einfamilienhaus: Vorgarten, Flur, Wohn- und Esszimmer, Küche, Hauswirtschaftsraum, Treppe, Kinderzimmer, Bad, Schlafzimmer und Balkon.',
      features: ['12 Räume in fester Reihenfolge', '20 Ziele · 6 Zivilisten', 'Wegmarkierung zum nächsten Raum'],
      par: { gold: 40, silver: 58, bronze: 85 } },
    { id: 'cqb2', num: 2, n: 'Stadthaus & Ladenzeile', diff: 'mittel', diffN: 'Mittel', stars: 2,
      d: 'Durchs Café in Küche und Lager, über den Hinterhof und die Außentreppe auf den Laubengang, durch die Wohnung bis aufs Dach.',
      features: ['Café → Hinterhof → Dach', '28 Ziele · 9 Zivilisten', 'Bewegliche Schienenziele'],
      par: { gold: 52, silver: 72, bronze: 100 } },
    { id: 'cqb3', num: 3, n: 'Bürokomplex', diff: 'schwer', diffN: 'Schwer', stars: 3,
      d: 'Empfang, Sicherheitsschleuse, Archivgänge, Großraumbüro, Konferenzraum, Treppenhaus, Serverraum-Schlangenlinie, Sicherheitszentrale, Galerie und Chefbüro.',
      features: ['37 Ziele · 11 Zivilisten', 'Gepanzerte Ziele (2 Treffer / 1 Kopf)', 'Zeit-Ziele & Ziele hinter Glas'],
      par: { gold: 72, silver: 98, bronze: 135 } },
    { id: 'cqb4', num: 4, n: 'Industrie-Festung', diff: 'experte', diffN: 'Experte', stars: 4,
      d: 'Kontrollposten, Containerhof, Laderampe, Lagerhalle mit drei Hochregalgängen, Werkstatt, Maschinenhalle, Laufsteg, Kontrollraum und Leitstand.',
      features: ['33 Ziele · 9 Zivilisten', 'Gepanzert, beweglich, Zeit-Ziele', 'Gegenfeuer-Ziele (Blendgranate betäubt!)'],
      par: { gold: 80, silver: 110, bronze: 150 } },
    { id: 'cqb5', num: 5, n: 'Hotel Imperial', diff: 'experte', diffN: 'Experte', stars: 4,
      d: 'Vorfahrt mit Portier, Marmor-Lobby, Hotelbar, Restaurant, Hotelküche, Personalgang und Personaltreppe, Hotelflur mit Verbindungszimmern, Präsidentensuite und Dachterrasse.',
      features: ['38 Ziele · 11 Zivilisten', 'Verbindungstür statt Flur (Brandschutztür zu)', 'Gegenfeuer in Bar, Küche und Suite'],
      par: { gold: 88, silver: 120, bronze: 165 } },
    { id: 'cqb6', num: 6, n: 'Frachtschiff Nordstern', diff: 'elite', diffN: 'Elite', stars: 5,
      d: 'Über die Gangway aufs Vorschiff, durch die Ladeluke in den Laderaum, durchs Schott in den Maschinenraum und über drei Decks im Aufbau – Kombüse, Messe, Kabinen – bis auf die Brücke.',
      features: ['32 Ziele · 8 Zivilisten', 'Vier Ebenen, steile Schiffstreppen', 'Enge Gänge, viele Gegenfeuer-Ziele'],
      par: { gold: 85, silver: 116, bronze: 160 } }
  ];

  // Erfolge (Achievements): dauerhaft im Browser gespeichert, mit Fortschrittsanzeige
  const ACHIEVEMENTS = [
    { id: 'first_blood',   cat: 'kampf', n: 'Erstes Blut',          d: 'Erziele deinen ersten Kill.',                                            icon: '🎯', goal: 1,   stat: 'kills' },
    { id: 'sharpshooter',  cat: 'kampf', n: 'Scharfschütze',        d: 'Erziele 10 Kopfschuss-Kills.',                                           icon: '💀', goal: 10,  stat: 'hs' },
    { id: 'headhunter',    cat: 'kampf', n: 'Kopfjäger',            d: 'Erziele 50 Kopfschuss-Kills.',                                           icon: '👑', goal: 50,  stat: 'hs' },
    { id: 'veteran',       cat: 'kampf', n: 'Veteran',              d: 'Erziele insgesamt 100 Kills.',                                           icon: '⭐', goal: 100, stat: 'kills' },
    { id: 'wallbang_kill', cat: 'kampf', n: 'Durch die Wand',       d: 'Erziele einen Kill durch eine Wand, Kiste oder ein Fahrzeug (Wallbang).',icon: '🧱', goal: 1,   stat: 'wallbang' },
    { id: 'blade_master',  cat: 'kampf', n: 'Klingenmeister',       d: 'Erziele 5 Kills mit Messer, Langschwert oder Tomahawk.',                  icon: '⚔️', goal: 5,   stat: 'melee' },
    { id: 'robin_hood',    cat: 'kampf', n: 'Meisterschütze',       d: 'Erziele 5 Kills mit dem Jagdbogen.',                                     icon: '🏹', goal: 5,   stat: 'bow' },
    { id: 'boom_expert',   cat: 'kampf', n: 'Sprengmeister',        d: 'Erziele 5 Kills mit Granaten, Claymore, Mine, Molotow oder RPG.',        icon: '💥', goal: 5,   stat: 'expl' },
    { id: 'streak_5',      cat: 'kampf', n: 'Auf Kurs',             d: 'Erreiche eine 5er-Killserie.',                                           icon: '🔥', goal: 1,   stat: 'streak5' },
    { id: 'streak_10',     cat: 'kampf', n: 'Unaufhaltsam',         d: 'Erreiche eine 10er-Killserie (Gelenkte Rakete).',                        icon: '🚀', goal: 1,   stat: 'streak10' },
    { id: 'juggernaut',    cat: 'kampf', n: 'Juggernaut',           d: 'Erreiche eine 20er-Killserie und aktiviere den Juggernaut.',             icon: '🛡️', goal: 1,   stat: 'jugg' },
    { id: 'shutdown',      cat: 'kampf', n: 'Serienkiller',         d: 'Beende eine gegnerische Killserie (Kopfgeld).',                          icon: '💰', goal: 1,   stat: 'bounty' },
    { id: 'cqb_1',         cat: 'cqb',   n: 'Hausdurchsuchung',     d: 'Schließe Häuserkampf Level 1 (Vorstadthaus) ab.',                        icon: '🏠', goal: 1,   stat: 'cqb1' },
    { id: 'cqb_2',         cat: 'cqb',   n: 'Straßenkampf',         d: 'Schließe Häuserkampf Level 2 (Stadthaus & Ladenzeile) ab.',              icon: '🏙️', goal: 1,   stat: 'cqb2' },
    { id: 'cqb_3',         cat: 'cqb',   n: 'Büro-Einsatz',         d: 'Schließe Häuserkampf Level 3 (Bürokomplex) ab.',                         icon: '🏢', goal: 1,   stat: 'cqb3' },
    { id: 'cqb_4',         cat: 'cqb',   n: 'Sturmkommando',        d: 'Schließe Häuserkampf Level 4 (Industrie-Festung) auf Experte ab.',       icon: '🏭', goal: 1,   stat: 'cqb4' },
    { id: 'cqb_5',         cat: 'cqb',   n: 'Zimmerservice',        d: 'Schließe Häuserkampf Level 5 (Hotel Imperial) ab.',                      icon: '🏨', goal: 1,   stat: 'cqb5' },
    { id: 'cqb_6',         cat: 'cqb',   n: 'Enterkommando',        d: 'Schließe Häuserkampf Level 6 (Frachtschiff Nordstern) auf Elite ab.',    icon: '🚢', goal: 1,   stat: 'cqb6' },
    { id: 'cqb_clean',     cat: 'cqb',   n: 'Kein Kollateralschaden', d: 'Schließe ein Häuserkampf-Level mit 100 % Feindtreffern und 0 Zivilisten ab.', icon: '🎖️', goal: 1, stat: 'cqbClean' },
    { id: 'cqb_gold',      cat: 'cqb',   n: 'Goldstandard',         d: 'Erreiche eine Gold-Medaille in einem Häuserkampf-Level.',                icon: '🥇', goal: 1,   stat: 'cqbGold' },
    { id: 'cqb_all_gold',  cat: 'cqb',   n: 'Elite-Einheit',        d: 'Erreiche Gold in allen sechs Häuserkampf-Levels.',                       icon: '🏆', goal: 6,   stat: 'cqbGoldSet' },
    { id: 'range_ace',     cat: 'cqb',   n: 'Stand-Ass',            d: 'Erreiche mindestens 1.500 Punkte in der Schießstand-Challenge.',         icon: '🎯', goal: 1500, stat: 'rangeBest' },
    { id: 'first_win',     cat: 'modi',  n: 'Sieger',               d: 'Gewinne eine Runde in einem beliebigen Spielmodus.',                     icon: '🏅', goal: 1,   stat: 'wins' },
    { id: 'sd_plant',      cat: 'modi',  n: 'Bombenleger',          d: 'Lege eine Bombe in Suchen & Zerstören.',                                 icon: '💣', goal: 1,   stat: 'plants' },
    { id: 'sd_defuse',     cat: 'modi',  n: 'Entschärfer',          d: 'Entschärfe eine Bombe in Suchen & Zerstören.',                           icon: '🔧', goal: 1,   stat: 'defuses' },
    { id: 'zombie_w5',     cat: 'modi',  n: 'Überlebenskünstler',   d: 'Überstehe Welle 5 im Zombie-Modus.',                                     icon: '🧟', goal: 5,   stat: 'zWave' },
    { id: 'zombie_w10',    cat: 'modi',  n: 'Untoten-Jäger',        d: 'Überstehe Welle 10 im Zombie-Modus.',                                    icon: '☠️', goal: 10,  stat: 'zWave' },
    { id: 'drift_king',    cat: 'move',  n: 'Drift-König',          d: 'Löse 5 Drift-Boosts mit dem Quad aus.',                                  icon: '🏎️', goal: 5,   stat: 'drifts' },
    { id: 'parkour_pro',   cat: 'move',  n: 'Dachakrobat',          d: 'Nutze Fenstersprung, Wandsprung, Klettern oder Enterhaken 25-mal.',      icon: '🧗', goal: 25,  stat: 'parkour' },
    { id: 'collector',     cat: 'modi',  n: 'Sammler',              d: 'Sammle 5 verschiedene Waffen-Skins im Inventar.',                        icon: '🎨', goal: 5,   stat: 'skins' }
  ];
  // Suchen & Zerstören: Zeiten in Sekunden, Geld in $. Angreifer starten immer im Osten (x > 0), die Bombenplätze liegen im Westen.
  const SD = { buy: 12, live: 105, bomb: 40, plant: 3.2, defuse: 7, kit: 3.5, post: 5, win: 7, half: 6, money0: 800, max: 9000,
    kill: 300, winM: 3250, lossM: [1400, 1900, 2400, 2900, 3400], plantM: 300, defuseM: 300, boomR: 18, boomDmg: 450, buyLive: 15 };
  // Duell: alle mit derselben Zufallswaffe, ein Leben, wer zuletzt steht, gewinnt die Runde
  const DUEL = { prep: 3, live: 80, post: 4, win: 5, pool: ['pistol', 'revolver', 'smg', 'shotgun', 'm4', 'ak', 'lmg', 'scout', 'longbow', 'bow'] };
  // Kaufmenü in Suchen & Zerstören (Taste B, nur in der Kaufzeit)
  const SDSHOP = [
    { id: 'w:revolver', cat: 'Pistolen', n: 'R8 Revolver', d: 'Hoher Schaden, 6 Schuss', c: 600 },
    { id: 'w:pistol', cat: 'Pistolen', n: 'P9 Pistole', d: 'Standard – jede Runde gratis', c: 0 },
    { id: 'w:sword', cat: 'Pistolen', n: 'Langschwert', d: 'Nahkampf statt Pistole', c: 400 },
    { id: 'w:tomahawk', cat: 'Pistolen', n: 'Tomahawk', d: 'Nahkampf, Rechtsklick wirft (tödlich)', c: 350 },
    { id: 'w:smg', cat: 'Gewehre', n: 'Viper SMG', d: 'Schnell und günstig', c: 1200 },
    { id: 'w:shotgun', cat: 'Gewehre', n: 'Breacher', d: 'Schrotflinte für enge Ecken', c: 1100 },
    { id: 'w:bow', cat: 'Gewehre', n: 'Jagdbogen', d: 'Lautlos, Pfeil mit Flugbahn', c: 1000 },
    { id: 'w:scout', cat: 'Gewehre', n: 'Scout', d: 'Leichtes Scharfschützengewehr', c: 1700 },
    { id: 'w:ak', cat: 'Gewehre', n: 'AR-47', d: 'Kopfschuss = tot', c: 2700 },
    { id: 'w:m4', cat: 'Gewehre', n: 'M4 Karabiner', d: 'Präziser Allrounder', c: 3000 },
    { id: 'w:longbow', cat: 'Gewehre', n: 'Longbow .50', d: 'Ein Treffer reicht fast immer', c: 4750 },
    { id: 'w:lmg', cat: 'Gewehre', n: 'Brute LMG', d: '80 Schuss, schießt durch Wände', c: 5200 },
    { id: 'armor', cat: 'Ausrüstung', n: 'Schutzweste', d: 'Halbiert erlittenen Schaden (100 Punkte)', c: 650 },
    { id: 'kit', cat: 'Ausrüstung', n: 'Entschärfer-Set', d: 'Nur Verteidiger: entschärft in 3,5 statt 7 s', c: 400 },
    { id: 'n:he', cat: 'Ausrüstung', n: 'HE-Granate', d: 'Flächenschaden (max. 1)', c: 300, max: 1 },
    { id: 'n:flash', cat: 'Ausrüstung', n: 'Blendgranate', d: 'Blendet Gegner (max. 2)', c: 200, max: 2 },
    { id: 'n:smoke', cat: 'Ausrüstung', n: 'Rauchgranate', d: 'Sichtschutz für 15 s (max. 1)', c: 300, max: 1 },
    { id: 't:molotov', cat: 'Werkzeug', n: 'Molotow', d: 'Brandfläche, sperrt Wege', c: 400 },
    { id: 't:claymore', cat: 'Werkzeug', n: 'Claymore', d: 'Stolperfalle für Flanken', c: 500 },
    { id: 't:sensor', cat: 'Werkzeug', n: 'Alarm-Sensor', d: 'Zeigt Gegner in der Nähe', c: 300 },
    { id: 't:shield', cat: 'Werkzeug', n: 'Schutzschild', d: 'Deckung zum Aufstellen', c: 800 },
    { id: 't:hook', cat: 'Werkzeug', n: 'Enterhaken', d: 'Auf Dächer und Kisten', c: 600 }
  ];
  // welche Waffe hält ein Spieler in einem Slot? 0 = Primär, 1 = Sekundär, 2 = Messer
  // ---------------------------------------------------------------- Zombies
  const ZTYPES = [
    { k: 'walker', n: 'Zombie', hp: 100, sp: 2.5, dmg: 14, coins: 10, s: 1 },
    { k: 'runner', n: 'Läufer', hp: 55, sp: 4.9, dmg: 9, coins: 15, s: 0.92 },
    { k: 'brute', n: 'Koloss', hp: 520, sp: 1.9, dmg: 34, coins: 60, s: 1.35 },
    { k: 'bomber', n: 'Explodierer', hp: 80, sp: 3.5, dmg: 0, coins: 25, s: 1.05, blast: { r: 3.6, dmg: 48, zdmg: 220 } }, // platzt bei Tod oder Kontakt
    { k: 'boss', n: 'Schlächter', hp: 1500, sp: 2.4, dmg: 45, coins: 300, s: 1.65, boss: true }                         // jede 5. Welle
  ];
  // Power-ups (fallen von besiegten Zombies): wirken für alle Spieler
  const ZPOW = {
    max:    { n: 'Max. Munition', d: 'Alle Waffen und Granaten aufgefüllt', c: [0.3, 1, 0.4] },
    insta:  { n: 'Insta-Kill', d: '20 s lang fällt jeder Zombie mit einem Treffer', c: [1, 0.25, 0.2], dur: 20 },
    double: { n: 'Doppelte Coins', d: '20 s lang doppelte Coins', c: [1, 0.82, 0.2], dur: 20 },
    nuke:   { n: 'Atombombe', d: 'Alle Zombies auf der Karte fallen um, +400 Coins', c: [1, 0.55, 0.15] }
  };
  const ZBOX = { cost: 950, pool: [['smg', 10], ['shotgun', 10], ['scout', 9], ['m4', 9], ['ak', 9], ['revolver', 8], ['sword', 7], ['bow', 7], ['longbow', 6], ['lmg', 5]] };
  const TURRETS = {
    mg:    { n: 'MG-Geschützturm', dmg: 22, rpm: 300, range: 24, life: 75 },
    heavy: { n: 'Schweres Geschütz', dmg: 120, rpm: 45, range: 45, life: 90 }
  };
  const ZSHOP = [
    { id: 'w:revolver', cat: 'Waffen', n: 'R8 Revolver', d: 'Sekundärwaffe, hoher Schaden', c: 200 },
    { id: 'w:smg', cat: 'Waffen', n: 'Viper SMG', d: 'Schnell, ideal gegen Läufer', c: 400 },
    { id: 'w:shotgun', cat: 'Waffen', n: 'Breacher', d: 'Schrotflinte für den Nahkampf', c: 500 },
    { id: 'w:scout', cat: 'Waffen', n: 'Scout', d: 'Scharfschützengewehr', c: 600 },
    { id: 'w:m4', cat: 'Waffen', n: 'M4 Karabiner', d: 'Allrounder', c: 750 },
    { id: 'w:ak', cat: 'Waffen', n: 'AR-47', d: 'Mehr Schaden, mehr Rückstoß', c: 800 },
    { id: 'w:longbow', cat: 'Waffen', n: 'Longbow .50', d: 'Durchschlagskraft gegen Kolosse', c: 1000 },
    { id: 'w:sword', cat: 'Waffen', n: 'Langschwert', d: 'Sekundärwaffe, weiter Hieb, 2 Treffer', c: 250 },
    { id: 'w:tomahawk', cat: 'Waffen', n: 'Tomahawk', d: 'Sekundärwaffe: Hieb oder Wurf (Rechtsklick)', c: 300 },
    { id: 'w:bow', cat: 'Waffen', n: 'Jagdbogen', d: 'Lautlos, Pfeile mit Flugbahn – spannen für mehr Schaden', c: 450 },
    { id: 'w:lmg', cat: 'Waffen', n: 'Brute LMG', d: '80 Schuss im Magazin', c: 1200 },
    { id: 'ammo', cat: 'Ausrüstung', n: 'Munition', d: 'Reserve aller Waffen auffüllen', c: 150 },
    { id: 'n:he', cat: 'Ausrüstung', n: 'HE-Granate', d: 'Flächenschaden (max. 4)', c: 150, max: 4 },
    { id: 'n:flash', cat: 'Ausrüstung', n: 'Blendgranate', d: 'Betäubt Zombies 4 s (max. 3)', c: 100, max: 3 },
    { id: 'med', cat: 'Ausrüstung', n: 'Medipack', d: 'Volle Gesundheit', c: 200 },
    { id: 'armor', cat: 'Ausrüstung', n: 'Schutzweste', d: 'Halbiert erlittenen Schaden (100 Punkte)', c: 300 },
    { id: 't:mg', cat: 'Stationär', n: 'MG-Geschützturm', d: 'Feuert 75 s automatisch, 24 m Reichweite', c: 900 },
    { id: 't:heavy', cat: 'Stationär', n: 'Schweres Geschütz', d: 'Langsam, sehr stark, 45 m, 90 s', c: 1500 }
  ];
  const TEAMS = [{ n: 'Blau', hue: 212, css: '#4f8dff' }, { n: 'Rot', hue: 4, css: '#ff4f45' }];
  function slotWeapon(mode, lvl, lo, slot, jugg) {
    if (mode === 'bogen') return slot === 0 ? 'bow' : slot === 1 ? 'sword' : null; // Bogenschützen: nur Bogen und Schwert
    if (slot === 2) return 'knife';
    if (slot === 6) return mode !== 'gungame' && toolOf(mode, lo) === 'rpg' ? 'rpg' : null; // Werkzeug-Slot (nur der Raketenwerfer ist eine Waffe)
    if (slot === 9) return 'vmg'; // am Bord-Minigun nimmt der Host 'mini' (VEH.w)
    if (jugg && slot === 0) return 'lmg'; // Juggernaut trägt immer das MG
    if (mode === 'zombies' || mode === 'sd') return slot === 0 ? (lo && lo.zp) || null : slot === 1 ? (lo && lo.zs) || 'pistol' : null;
    if (mode === 'duel') return slot === 0 ? (lo && lo.zp) || 'pistol' : null; // Duell: nur die Rundenwaffe (+ Messer)
    if (mode === 'gungame') return slot === 0 ? LADDER[Math.max(0, Math.min(LADDER.length - 1, lvl | 0))] : null;
    if (!lo) return slot === 0 ? 'm4' : 'pistol';
    return slot === 0 ? lo.p : slot === 1 ? lo.s : null;
  }

  const NADES = {
    he:    { name: 'HE-Granate',   fuse: 1.7, radius: 7.5, dmg: 115 },
    flash: { name: 'Blendgranate', fuse: 1.5 },
    smoke: { name: 'Rauchgranate', fuse: 1.9, duration: 15, radius: 3.0 },
    molo:  { name: 'Molotow', fuse: 2.6, impact: true } // Werkzeug: zerplatzt beim ersten Aufprall
  };
  const ZONE_MULT = [0, 1, 0.75]; // [Kopf -> Waffenwert, Körper, Beine]
  const PLAYER = { R: 0.3, H: 1.8, HC: 1.3, EYE: 1.62, EYEC: 1.12, STEP: 0.45, RUN: 6.2, JUMP: 6.8, G: 18 };

  // ------------------------------------------------------------------- Karten
  // Materialien (vom Shader als Muster gezeichnet)
  const MAT = { plain: 0, sand: 1, plaster: 2, brick: 3, concrete: 4, asphalt: 5, tiles: 6, wood: 7, metal: 8, glass: 9, stone: 10, roof: 11, grass: 12, lamp: 13, paint: 14, sky: 15, mark: 16 };
  let boxes = [], deco = [], props = [], tris = [], hid = 0;
  const MAP = { id: '', name: '', boxes: boxes, deco: deco, props: props, spawns: [], items: [], HX: 0, HZ: 0, env: null };
  // h = 1: Kasten ist nur Ersatzgrafik – wird nicht gezeichnet, wenn die 3D-Modelle geladen sind (Kollision bleibt immer gleich)
  function mk(x0, z0, x1, z1, y0, y1, c, m) {
    const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), c: c, m: m || 0 };
    if (hid) b.h = 1;
    return b;
  }
  // Maße der Kenney-Stadtmodelle (Breite x, Höhe y, Tiefe z; Vorderseite zeigt nach -z)
  const KD = { 'a': [0.884, 1.293, 0.940], 'b': [0.970, 1.293, 0.940], 'c': [0.884, 0.893, 1.090], 'd': [0.840, 1.293, 0.900], 'e': [1.640, 0.893, 1.008], 'f': [0.840, 1.693, 1.030], 'g': [0.970, 1.693, 0.922], 'h': [0.884, 1.293, 1.008], 'i': [1.240, 1.680, 1.302], 'j': [2.084, 1.693, 1.340], 'k': [2.084, 1.470, 0.942], 'l': [1.370, 2.270, 1.402], 'm': [1.240, 3.150, 1.242], 'n': [2.320, 2.480, 1.820],
    'skyscraper-a': [1.360, 2.880, 1.360], 'skyscraper-b': [1.360, 4.480, 1.360], 'skyscraper-c': [1.280, 4.080, 1.388], 'skyscraper-d': [1.280, 5.470, 1.388], 'skyscraper-e': [1.295, 4.080, 1.242], 'parasol-a': [0.346, 0.450, 0.400], 'parasol-b': [0.346, 0.450, 0.400],
    'ld-a': [0.5, 2.0, 0.5], 'ld-b': [0.5, 2.225, 0.5], 'ld-c': [0.5, 2.25, 0.5], 'ld-d': [0.5, 1.75, 0.5], 'ld-e': [0.5, 1.8, 0.5], 'ld-f': [0.5, 2.0, 0.5], 'ld-g': [0.5, 2.0, 0.5], 'ld-h': [0.5, 2.1, 0.5], 'ld-i': [0.5, 1.775, 0.5], 'ld-j': [0.5, 1.75, 0.5], 'ld-k': [0.5, 1.55, 0.5], 'ld-l': [0.5, 1.85, 0.5], 'ld-m': [0.5, 1.975, 0.5], 'ld-wide-a': [1.0, 1.1, 0.5], 'ld-wide-b': [1.0, 1.15, 0.5] };
  const kname = k => k.startsWith('ld-') ? 'low-detail-building-' + k.slice(3) : k.startsWith('parasol') ? 'detail-' + k : 'building-' + k;
  function makeCtx() {
    const B = (x0, z0, x1, z1, y0, y1, c, m) => { boxes.push(mk(x0, z0, x1, z1, y0, y1, c, m)); };
    const D = (x0, z0, x1, z1, y0, y1, c, m) => { deco.push(mk(x0, z0, x1, z1, y0, y1, c, m)); };
    // punktsymmetrisch (180° gedreht) – macht die Karte für alle Seiten fair
    const S = (x0, z0, x1, z1, y0, y1, c, m, c2) => { B(x0, z0, x1, z1, y0, y1, c, m); B(-x0, -z0, -x1, -z1, y0, y1, c2 || c, m); };
    const SD = (x0, z0, x1, z1, y0, y1, c, m, c2) => { D(x0, z0, x1, z1, y0, y1, c, m); D(-x0, -z0, -x1, -z1, y0, y1, c2 || c, m); };
    // 3D-Modell: k = Kurzname, (x, z) = Mitte der Grundfläche, ry = Drehung, s = [sx, sy, sz], v = Farbvariante 0..2
    const P = (k, x, z, ry, s, v, o) => { props.push({ m: kname(k), x, y: (o && o.y) || 0, z, ry, s, v: v || 0, far: !!(o && o.far) }); };
    const SP = (k, x, z, ry, s, v, o, v2) => { P(k, x, z, ry, s, v, o); P(k, -x, -z, ry + Math.PI, s, v2 === undefined ? (v + 1) % 3 : v2, o); };
    const hide = on => { hid = on ? 1 : 0; };
    // Modell aus den Zusatzpaketen ('zk:Barrel' …): f = Zielmaße [Breite x, Höhe y, Tiefe z] im Modellraum,
    // null = gleichmäßig aus den angegebenen Achsen, eine Zahl = nur die Höhe; o.org = am Modell-Ursprung (Stamm, Mast) statt an der Mitte ausrichten.
    // Reine Optik – Kollision über B/S.
    const Q = (m, x, z, ry, f, o) => { props.push({ m, x, y: (o && o.y) || 0, z, ry: ry || 0, f: typeof f === 'number' ? [null, f, null] : f, v: 0, far: !!(o && o.far), org: !!(o && o.org) }); };
    const SQ = (m, x, z, ry, f, o) => { Q(m, x, z, ry, f, o); Q(m, -x, -z, (ry || 0) + Math.PI, f, o); };
    // Holzkiste mit dunklerem Rahmen (Kanten und Bänder); fest, punktsymmetrisch
    const crate = (x0, z0, x1, z1, y0, y1, c) => {
      c = c || [0.6, 0.43, 0.24]; const e = 0.08, o = 0.012, d = [c[0] * 0.68, c[1] * 0.68, c[2] * 0.68];
      S(x0, z0, x1, z1, y0, y1, c, MAT.wood);
      for (const [a, b] of [[x0, z0], [x1 - e, z0], [x0, z1 - e], [x1 - e, z1 - e]]) SD(a - o, b - o, a + e + o, b + e + o, y0 + 0.004, y1 - 0.004, d, MAT.wood);
      for (const yy of [y0 + 0.004, (y0 + y1) / 2 - e / 2, y1 - e]) SD(x0 - o, z0 - o, x1 + o, z1 + o, yy, yy + e - 0.004, d, MAT.wood);
    };
    // einzelnes Dreieck (schräge Flächen, nur Optik): ref = Punkt auf der Innenseite, von dem die Normale wegzeigt
    const T = (a, b, c, col, m, ref) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-7) return;
      const s = ref && n[0] * (a[0] - ref[0]) + n[1] * (a[1] - ref[1]) + n[2] * (a[2] - ref[2]) < 0 ? -1 / l : 1 / l;
      tris.push({ p: [a, b, c], n: [n[0] * s, n[1] * s, n[2] * s], c: col, m: m || 0 });
    };
    return { B, D, S, SD, P, SP, hide, Q, SQ, crate, T };
  }
  function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // ---------------------------------------------------- Karte 1: Wüstendorf
  // Grundriss (Mauern, Deckungen, Spawns) wie gehabt; Optik: Lehmbauten mit Balkenköpfen, Zinnen, Markthalle mit Ständen,
  // Ziehbrunnen in der Mitte, Sonnensegel, Wäscheleine, Karren, Fässer und eine Stadt mit Minarett hinter der Mauer.
  function buildWueste(K) {
    const { B, D, S, SD, SQ, hide, crate } = K, HX = 28, HZ = 20;
    const C = {
      sand: [0.78, 0.68, 0.49], sandD: [0.7, 0.6, 0.42], wall: [0.86, 0.76, 0.57], wall2: [0.74, 0.62, 0.45], wall3: [0.8, 0.66, 0.48], trim: [0.52, 0.42, 0.31],
      wood: [0.60, 0.43, 0.24], wood2: [0.50, 0.35, 0.19], beam: [0.42, 0.29, 0.17], stone: [0.62, 0.61, 0.58], stoneL: [0.74, 0.71, 0.66], metal: [0.36, 0.38, 0.42],
      blue: [0.20, 0.38, 0.62], red: [0.64, 0.23, 0.18], green: [0.24, 0.46, 0.31], roof: [0.45, 0.30, 0.24], dark: [0.12, 0.11, 0.1],
      clothR: [0.72, 0.2, 0.16], clothB: [0.16, 0.36, 0.6], clothY: [0.9, 0.7, 0.25], clothW: [0.93, 0.9, 0.82], lamp: [1, 0.78, 0.45], far: [0.82, 0.62, 0.45]
    };
    const P = MAT.plaster, M = MAT;
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.sand, MAT.sand);
    // ---- Außenmauer: Wand, Pfeiler, Sockel, Gesims und Zinnen
    B(-HX - 1, -HZ - 1, HX + 1, -HZ, 0, 7, C.wall, P);
    B(-HX - 1, HZ, HX + 1, HZ + 1, 0, 7, C.wall, P);
    B(-HX - 1, -HZ, -HX, HZ, 0, 7, C.wall, P);
    B(HX, -HZ, HX + 1, HZ, 0, 7, C.wall, P);
    for (const sg of [-1, 1]) {
      const zi = sg * HZ, xi = sg * HX, zo = sg * (HZ + 1), xo = sg * (HX + 1);
      D(-HX, Math.min(zi, zi - sg * 0.06), HX, Math.max(zi, zi - sg * 0.06), 0, 0.5, C.wall2, P);
      D(Math.min(xi, xi - sg * 0.06), -HZ, Math.max(xi, xi - sg * 0.06), HZ, 0, 0.5, C.wall2, P);
      D(-HX - 1.1, Math.min(zi - sg * 0.1, zo + sg * 0.1), HX + 1.1, Math.max(zi - sg * 0.1, zo + sg * 0.1), 6.7, 7.0, C.trim, P);
      D(Math.min(xi - sg * 0.1, xo + sg * 0.1), -HZ - 1.1, Math.max(xi - sg * 0.1, xo + sg * 0.1), HZ + 1.1, 6.7, 7.0, C.trim, P);
      for (let x = -HX - 0.6; x < HX + 0.6; x += 1.6) D(x, Math.min(zi, zo), x + 0.8, Math.max(zi, zo), 7, 7.55, C.wall, P);
      for (let z = -HZ + 0.4; z < HZ; z += 1.6) D(Math.min(xi, xo), z, Math.max(xi, xo), z + 0.8, 7, 7.55, C.wall, P);
      for (const x of [-20, -12, -4, 4, 12, 20]) B(x - 0.4, Math.min(zi, zi - sg * 0.25), x + 0.4, Math.max(zi, zi - sg * 0.25), 0, 6.7, C.wall3, P);
      for (const z of [-12, 12]) B(Math.min(xi, xi - sg * 0.25), z - 0.4, Math.max(xi, xi - sg * 0.25), z + 0.4, 0, 6.7, C.wall3, P);
    }
    // Wandlaternen an den Pfeilern (nur Optik)
    const lantern = (x, z, y, nx, nz) => {
      const ex = x + nx * 0.3, ez = z + nz * 0.3;
      D(Math.min(x, ex) - 0.03, Math.min(z, ez) - 0.03, Math.max(x, ex) + 0.03, Math.max(z, ez) + 0.03, y + 0.45, y + 0.5, C.dark, M.metal);
      D(ex - 0.13, ez - 0.13, ex + 0.13, ez + 0.13, y, y + 0.32, C.lamp, M.lamp); D(ex - 0.16, ez - 0.16, ex + 0.16, ez + 0.16, y + 0.32, y + 0.4, C.dark, M.metal);
    };
    for (const x of [-12, 12]) { lantern(x, -HZ + 0.25, 3.2, 0, 1); lantern(x, HZ - 0.25, 3.2, 0, -1); }
    lantern(HX - 0.25, 12, 3.2, -1, 0); lantern(-HX + 0.25, -12, 3.2, 1, 0);

    // ---- Innenmauern mit Durchgängen (Holzstürze), Mauerkappe, Sockel und Stützpfeilern
    S(8.6, -20, 9.4, -13, 0, 3.2, C.wall2, P);
    S(8.6, -13, 9.4, -10.5, 2.3, 3.2, C.trim, MAT.wood);
    S(8.6, -10.5, 9.4, 2, 0, 3.2, C.wall2, P);
    S(8.6, 2, 9.4, 5, 2.3, 3.2, C.trim, MAT.wood);
    S(8.6, 5, 9.4, 13.5, 0, 3.2, C.wall2, P);
    SD(8.45, -20, 9.55, 13.65, 3.2, 3.38, C.stoneL, M.stone);
    for (const [a, b] of [[-20, -13], [-10.5, 2], [5, 13.5]]) SD(8.54, a, 9.46, b, 0, 0.42, C.trim, P);
    for (const [a, b] of [[-13, -10.5], [2, 5]]) {
      SD(8.4, a - 0.25, 9.6, b + 0.25, 2.12, 2.3, C.beam, M.wood);
      for (const z of [a - 0.12, b - 0.08]) SD(8.5, z, 9.5, z + 0.2, 0, 2.12, C.wood2, M.wood);
    }
    for (const z of [-16.5, -4, 9]) S(9.4, z - 0.3, 9.85, z + 0.3, 0, 2.7, C.wall3, P);
    lantern(9.4, -11.75, 2.45, 1, 0); lantern(8.6, 3.5, 2.45, -1, 0);

    // ---- Ziehbrunnen in der Mitte (selbstsymmetrisch -> B/D)
    B(-1.5, -0.9, 1.5, 0.9, 0, 0.95, C.stone, MAT.stone); B(-0.9, -1.5, 0.9, 1.5, 0, 0.95, C.stone, MAT.stone); B(-1.25, -1.25, 1.25, 1.25, 0, 0.95, C.stone, MAT.stone);
    D(-1.58, -0.98, 1.58, 0.98, 0.95, 1.07, C.stoneL, M.stone); D(-0.98, -1.58, 0.98, 1.58, 0.95, 1.07, C.stoneL, M.stone); D(-1.33, -1.33, 1.33, 1.33, 0.95, 1.07, C.stoneL, M.stone);
    D(-0.72, -0.72, 0.72, 0.72, 1.07, 1.075, [0.06, 0.07, 0.08], M.plain);
    D(-1.6, -1.0, 1.6, 1.0, 0, 0.2, C.wall2, P); D(-1.0, -1.6, 1.0, 1.6, 0, 0.2, C.wall2, P);
    for (const sg of [-1, 1]) B(Math.min(sg * 0.95, sg * 1.2), -0.12, Math.max(sg * 0.95, sg * 1.2), 0.12, 0.95, 2.95, C.wood2, MAT.wood);
    D(-1.35, -0.08, 1.35, 0.08, 2.5, 2.66, C.beam, M.wood);
    D(-0.25, -0.13, 0.25, 0.13, 2.42, 2.74, C.wood, M.wood);
    D(-0.02, -0.02, 0.02, 0.02, 1.55, 2.5, [0.55, 0.48, 0.36], M.plain);
    D(-0.16, -0.16, 0.16, 0.16, 1.28, 1.55, C.wood2, M.wood); D(-0.18, -0.18, 0.18, 0.18, 1.5, 1.55, C.metal, M.metal);
    D(-1.55, -0.95, 1.55, 0.95, 2.95, 3.05, C.roof, M.roof); D(-1.45, -0.62, 1.45, 0.62, 3.05, 3.2, C.roof, M.roof); D(-1.35, -0.3, 1.35, 0.3, 3.2, 3.32, C.roof, M.roof);

    // ---- Container und Kisten
    hide(true); S(-6.5, -11, -0.5, -8.6, 0, 2.6, C.blue, MAT.metal, C.red); hide(false);
    SQ('zk:Container_Green', -3.5, -9.8, 0, [6, 2.6, 2.4]);
    crate(3, -6, 4.2, -4.8, 0, 1.1);
    crate(4.2, -6, 5.4, -4.8, 0, 1.1, C.wood2);
    crate(3.6, -5.95, 4.8, -4.85, 1.1, 2.2);
    // Mäuerchen mit Abdeckplatte
    S(-3, -16, 3, -15.3, 0, 1.25, C.wall2, P); SD(-3.08, -16.08, 3.08, -15.22, 1.25, 1.35, C.stoneL, M.stone);
    crate(-7.6, 4, -6.4, 5.2, 0, 1.1, C.wood2);

    // ---- Markthalle am Ostrand: Holzdach auf Pfosten, begehbar über die Steintreppe
    S(23, -12, 28, 8, 2.3, 2.6, C.wood2, MAT.wood);
    for (let z = -12; z < 8; z += 0.5) SD(23.02, z + 0.02, 27.98, z + 0.46, 2.6, 2.62, z % 1 ? C.wood : [0.55, 0.39, 0.21], M.wood);
    SD(22.9, -12.1, 23.08, 8.1, 2.18, 2.6, C.beam, M.wood);
    S(23, -12, 23.5, -11.5, 0, 2.3, C.trim, MAT.wood);
    S(23, -2.25, 23.5, -1.75, 0, 2.3, C.trim, MAT.wood);
    S(23, 7.5, 23.5, 8, 0, 2.3, C.trim, MAT.wood);
    S(23, -12, 23.25, -4, 2.6, 3.6, C.trim, MAT.wood);
    S(23, 0, 23.25, 8, 2.6, 3.6, C.trim, MAT.wood);
    S(23, -12, 28, -11.75, 2.6, 3.6, C.trim, MAT.wood);
    for (let i = 0; i < 9; i++) { const z = 8 + i * 0.55, h = 2.6 - (i + 1) * 0.26; S(25, z, 28, z + 0.55, 0, h, C.stone, MAT.stone); SD(24.97, z + 0.02, 28, z + 0.53, h, h + 0.03, C.stoneL, M.stone); }
    S(24.6, 8, 25, 13, 0, 0.5, C.wall2, P);
    // Stoffbahnen zwischen den Pfosten, Marktstände mit Waren, Laternen unter dem Dach
    const cloth = [C.clothR, C.clothW, C.clothB, C.clothW, C.clothY, C.clothW];
    for (const [a, b] of [[-11.5, -2.25], [-1.75, 7.5]]) for (let z = a, i = 0; z < b - 0.01; z += 0.6, i++) SD(22.95, z, 23.0, Math.min(b, z + 0.6), 1.75 + (i % 2) * 0.12, 2.3, cloth[i % cloth.length], M.plain);
    for (const [z0, z1] of [[-10, -6.4], [-1, 2.6]]) {
      S(26.3, z0, 27.7, z1, 0, 0.85, C.wood, MAT.wood); SD(26.22, z0 - 0.08, 27.78, z1 + 0.08, 0.85, 0.92, C.wood2, M.wood);
      const goods = [[0.85, 0.45, 0.1], [0.7, 0.15, 0.12], [0.45, 0.62, 0.2], [0.9, 0.75, 0.3]];
      for (let z = z0 + 0.15, i = 0; z < z1 - 0.5; z += 0.6, i++) { SD(26.45, z, 27.0, z + 0.48, 0.92, 1.1, C.wood2, M.wood); SD(26.5, z + 0.05, 26.95, z + 0.43, 1.1, 1.2, goods[i % 4], M.plain); }
      SQ('zk:Barrel', 27.35, z1 - 0.4, z0, [0.6, 0.85, 0.6], { y: 0.92 });
    }
    for (const z of [-8, 1]) { D(25.4, z - 0.02, 25.44, z + 0.02, 1.85, 2.3, C.dark, M.metal); D(25.27, z - 0.13, 25.57, z + 0.13, 1.55, 1.85, C.lamp, M.lamp); }
    for (const z of [-8, 1]) { D(-25.44, -z - 0.02, -25.4, -z + 0.02, 1.85, 2.3, C.dark, M.metal); D(-25.57, -z - 0.13, -25.27, -z + 0.13, 1.55, 1.85, C.lamp, M.lamp); }

    // ---- Container-Ecke Mitte-Ost mit Fässern und Paletten
    hide(true); S(13, -4, 15.4, 2, 0, 2.6, C.green, MAT.metal, C.blue); hide(false);
    SQ('zk:Container_Red', 14.2, -1, Math.PI / 2, [6, 2.6, 2.4]);
    crate(15.4, -1.2, 16.6, 0, 0, 1.1);
    for (const [x, z] of [[16.0, -3.4], [16.75, -3.0]]) { hide(true); S(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 0.95, C.metal, M.metal); hide(false); SQ('zk:Barrel', x, z, x * 2, [0.62, 0.95, 0.62]); }
    SQ('zk:Pallet', 15.9, 1.4, 0.15, [0.9, null, 1.2]);
    S(17, 6, 21, 6.6, 0, 1.3, C.wall2, P); SD(16.92, 5.92, 21.08, 6.68, 1.3, 1.4, C.stoneL, M.stone);
    crate(18.5, -9, 19.7, -7.8, 0, 1.1);
    crate(19.7, -9, 20.9, -7.8, 0, 1.1, C.wood2);
    crate(13.5, -17, 14.7, -15.8, 0, 1.1, C.wood2);

    // ---- Lehmhaus (begehbar) mit Balkenköpfen, Brüstung, Fensterrahmen, Sonnendach über der Tür
    S(12, 12, 15, 12.5, 0, 3.2, C.wall, P);
    S(17, 12, 20, 12.5, 0, 3.2, C.wall, P);
    S(15, 12, 17, 12.5, 2.3, 3.2, C.trim, MAT.wood);
    S(12, 12.5, 12.5, 14.5, 0, 3.2, C.wall, P);
    S(12, 16.5, 12.5, 20, 0, 3.2, C.wall, P);
    S(12, 14.5, 12.5, 16.5, 2.3, 3.2, C.trim, MAT.wood);
    S(19.5, 12.5, 20, 15, 0, 3.2, C.wall, P);
    S(19.5, 17, 20, 20, 0, 3.2, C.wall, P);
    S(19.5, 15, 20, 17, 0, 1.1, C.wall, P);
    S(19.5, 15, 20, 17, 2.1, 3.2, C.trim, MAT.wood);
    S(11.8, 11.8, 20.2, 20, 3.2, 3.5, C.roof, MAT.roof);
    SD(11.85, 11.85, 20.15, 12.1, 3.5, 3.95, C.wall, P); SD(11.85, 11.85, 12.1, 19.95, 3.5, 3.95, C.wall, P); SD(19.9, 11.85, 20.15, 19.95, 3.5, 3.95, C.wall, P);
    SD(11.94, 11.94, 20.06, 12.0, 0, 0.45, C.wall2, P); SD(11.94, 12.0, 12.0, 20, 0, 0.45, C.wall2, P); SD(20.0, 12.0, 20.06, 20, 0, 0.45, C.wall2, P);
    for (let x = 12.6; x < 19.6; x += 0.95) SD(x, 11.55, x + 0.18, 12.0, 2.9, 3.08, C.beam, M.wood);
    for (let z = 12.6; z < 19.6; z += 0.95) { SD(11.55, z, 12.0, z + 0.18, 2.9, 3.08, C.beam, M.wood); SD(20.0, z, 20.45, z + 0.18, 2.9, 3.08, C.beam, M.wood); }
    SD(14.85, 11.92, 15.0, 12.58, 0, 2.3, C.wood2, M.wood); SD(17.0, 11.92, 17.15, 12.58, 0, 2.3, C.wood2, M.wood);
    SD(11.92, 14.35, 12.58, 14.5, 0, 2.3, C.wood2, M.wood); SD(11.92, 16.5, 12.58, 16.65, 0, 2.3, C.wood2, M.wood);
    SD(19.42, 14.85, 20.08, 15.0, 1.0, 2.2, C.wood2, M.wood); SD(19.42, 17.0, 20.08, 17.15, 1.0, 2.2, C.wood2, M.wood); SD(20.0, 14.85, 20.12, 17.15, 0.98, 1.1, C.wood2, M.wood);
    for (let z = 15.3; z < 16.9; z += 0.45) SD(19.7, z, 19.8, z + 0.05, 1.1, 2.1, C.dark, M.metal);
    for (let x = 14.6, i = 0; x < 17.4; x += 0.4, i++) SD(x, 10.9 + (i % 2) * 0.02, x + 0.4, 11.95, 2.55, 2.62, i % 2 ? C.clothW : C.clothR, M.plain);
    for (const x of [14.6, 17.33]) SD(x, 10.9, x + 0.07, 10.97, 0, 2.55, C.wood2, M.wood);
    // Einrichtung
    crate(17.6, 18.2, 19, 19.4, 0, 1.0);
    hide(true); S(14.6, 17.6, 16.2, 18.5, 0, 0.78, C.wood, M.wood); S(12.6, 18.3, 14.4, 19.4, 0, 0.55, C.clothR, M.plain); hide(false);
    SQ('fu:table', 15.4, 18.05, 0, [1.6, 0.78, 0.9]); SQ('fu:chair', 15.0, 17.3, Math.PI, 0.95); SQ('fu:chair', 15.8, 17.3, Math.PI, 0.95);
    SQ('fu:rugRectangle', 15.8, 15.6, 0, [3.0, 0.02, 2.0]);
    SD(12.6, 18.3, 14.4, 19.4, 0, 0.35, C.wood2, M.wood); SD(12.65, 18.35, 14.35, 19.35, 0.35, 0.5, C.clothW, M.plain); SD(12.7, 19.0, 13.2, 19.3, 0.5, 0.6, C.clothB, M.plain);
    SQ('zk:Barrel', 19.0, 13.1, 0.4, [0.6, 0.9, 0.6]); hide(true); S(18.7, 12.8, 19.3, 13.4, 0, 0.9, C.wood, M.wood); hide(false);
    // Wäscheleine vom Haus zur Außenmauer
    SD(20.0, 17.48, 28, 17.52, 2.55, 2.58, [0.55, 0.5, 0.42], M.plain);
    [[21.2, C.clothB, 0.7], [22.4, C.clothW, 0.9], [23.6, C.clothR, 0.6], [24.9, C.clothY, 0.8], [26.2, C.clothW, 0.7]].forEach(([x, c, h]) => SD(x, 17.47, x + 0.9, 17.53, 2.55 - h, 2.55, c, M.plain));

    // ---- Karren, Pflanzkübel mit Palme, Sonnensegel
    {
      hide(true); S(5.2, 12.4, 6.6, 14.8, 0, 1.15, C.wood, M.wood); hide(false);
      SD(5.2, 12.4, 6.6, 14.8, 0.55, 0.68, C.wood2, M.wood);
      for (const [a, b] of [[5.2, 5.28], [6.52, 6.6]]) SD(a, 12.4, b, 14.8, 0.68, 1.15, C.wood, M.wood);
      SD(5.2, 14.72, 6.6, 14.8, 0.68, 1.15, C.wood, M.wood); SD(5.2, 12.4, 6.6, 12.48, 0.68, 1.0, C.wood, M.wood);
      for (const x of [5.45, 6.25]) SD(x, 11.3, x + 0.08, 12.4, 0.5, 0.6, C.wood2, M.wood);
      SQ('zk:Wheel', 5.05, 13.8, Math.PI / 2, [0.95, 0.24, 0.95], { y: 0 }); SQ('zk:Wheel', 6.75, 13.8, Math.PI / 2, [0.95, 0.24, 0.95], { y: 0 });
      crate(5.4, 13.5, 6.2, 14.5, 0.68, 1.35, C.wood2);
    }
    S(5.4, -14.6, 6.8, -13.2, 0, 0.6, C.stone, M.stone); SD(5.33, -14.67, 6.87, -13.13, 0.6, 0.7, C.stoneL, M.stone); SD(5.5, -14.5, 6.7, -13.3, 0.6, 0.62, [0.42, 0.3, 0.2], M.sand);
    hide(true); S(5.95, -14.05, 6.25, -13.75, 0.6, 3.8, C.green, M.plain); hide(false); SQ('nt:PalmTree_1', 6.1, -13.9, 1.3, 4.4, { org: true, y: 0.6 });
    for (const [x0, z0, x1, z1, y, c] of [[2.2, -3.8, 6.8, 1.0, 3.55, C.clothW], [14.2, 7.6, 19.6, 10.6, 3.4, C.clothY], [-22.5, 9.6, -19.6, 13, 2.9, C.clothB]]) {
      SD(x0, z0, x1, z1, y, y + 0.05, c, M.plain);
      for (const [px, pz] of [[x0, z0], [x1, z1]]) SD(px - 0.05, pz - 0.05, px + 0.05, pz + 0.05, 0, y, C.wood2, M.wood);
    }
    // Trampelpfade (nur Optik)
    for (const [x0, z0, x1, z1] of [[15.2, 6.6, 16.8, 12], [9.4, 3, 12, 4.4], [1.6, -8.6, 2.8, -1.6], [20.5, -4, 23, -2.6], [9.4, -12.4, 13, -11.2]]) SD(x0, z0, x1, z1, 0, 0.008, C.sandD, M.sand);

    // ---- Pflanzen und Felsen (Ultimate Nature Pack); schmale Kollision am Stamm bzw. Fels
    const plant = (m, x, z, ry, h, cw, ch) => { hide(true); S(x - cw, z - cw, x + cw, z + cw, 0, ch, C.green, MAT.plain); hide(false); SQ(m, x, z, ry, h, { org: true }); };
    plant('nt:PalmTree_1', -25, -17, 0.6, 5.2, 0.22, 4.2);
    plant('nt:PalmTree_2', -24.5, -14.5, 2.3, 4.0, 0.2, 3.2);
    plant('nt:CommonTree_Dead_2', 11.5, -19, 1.1, 3.6, 0.18, 2.6);
    plant('nt:Cactus_2', -4, -18, 0.3, 1.7, 0.25, 1.6);
    plant('nt:Cactus_1', 5, -9, 1.4, 1.0, 0.25, 0.95);
    plant('nt:Cactus_3', 22, -7, 2.6, 1.4, 0.2, 1.35);
    plant('nt:Rock_3', -14, 13, 0.8, 0.8, 0.4, 0.75);
    plant('nt:Rock_1', -17, -5, 2.1, 0.9, 0.25, 0.85);
    plant('nt:PalmTree_2', 22.4, 10.2, 4.0, 3.6, 0.2, 3.0);
    for (const [x, z, r] of [[-26.4, -18.6, 0.2], [-1.7, -17.4, 1.5], [15.2, -18.7, 2.8], [-20, 13.8, 0.9], [7.6, -2.8, 2.2], [26.8, -15.4, 0.6]]) SQ('nt:Rock_2', x, z, r, 0.4);
    for (const [x, z, r] of [[-22.2, -18.3, 1.1], [3.2, -19.2, 0.4], [10.2, 13.2, 2.0], [22.4, 19.2, 0.9]]) SQ('nt:Plant_2', x, z, r, 0.9);

    // ---- Hinter der Mauer: Lehmstadt mit Kuppeln und Minarett, Tafelberge am Horizont (nur Optik)
    const town = [[-14, -27, 7, 9.5], [-4, -29, 9, 8.2], [7, -27.5, 6, 10.8], [17, -28.5, 8, 8.6], [27, -27, 6, 9.4], [35, -16, 6, 8.8], [36, -4, 7, 10.2], [35, 9, 6, 8.4]];
    for (const [x, z, w, h] of town) for (const sg of [1, -1]) {
      const cx = x * sg, cz = z * sg, c = [C.wall, C.wall2, C.wall3][Math.floor(Math.abs(x + z)) % 3];
      D(cx - w / 2, cz - w / 2, cx + w / 2, cz + w / 2, 0, h, c, P);
      D(cx - w / 2 - 0.1, cz - w / 2 - 0.1, cx + w / 2 + 0.1, cz + w / 2 + 0.1, h, h + 0.35, C.trim, P);
      for (let k = -w / 2 + 0.6; k < w / 2 - 0.4; k += 1.1) for (const f of [-1, 1]) {
        if (Math.abs(cz) > Math.abs(cx)) D(cx + k, cz + f * w / 2 - 0.2, cx + k + 0.2, cz + f * w / 2 + 0.2, h - 0.9, h - 0.7, C.beam, M.wood);
        else D(cx + f * w / 2 - 0.2, cz + k, cx + f * w / 2 + 0.2, cz + k + 0.2, h - 0.9, h - 0.7, C.beam, M.wood);
      }
    }
    for (const sg of [1, -1]) {
      const mx = 10 * sg, mz = -34 * sg;
      D(mx - 1.6, mz - 1.6, mx + 1.6, mz + 1.6, 0, 19, C.wall, P); D(mx - 2.1, mz - 2.1, mx + 2.1, mz + 2.1, 15.5, 16.3, C.trim, P);
      D(mx - 1.2, mz - 1.2, mx + 1.2, mz + 1.2, 19, 22.5, C.wall3, P); D(mx - 1.5, mz - 1.5, mx + 1.5, mz + 1.5, 22.5, 23, C.trim, P);
      for (const [r, y0, y1] of [[1.2, 23, 23.8], [0.9, 23.8, 24.4], [0.5, 24.4, 24.9]]) D(mx - r, mz - r, mx + r, mz + r, y0, y1, [0.2, 0.5, 0.48], M.metal);
      D(mx - 0.06, mz - 0.06, mx + 0.06, mz + 0.06, 24.9, 26, [0.85, 0.7, 0.3], M.metal);
      const dx = -6 * sg, dz = -36 * sg;
      D(dx - 5, dz - 5, dx + 5, dz + 5, 0, 9, C.wall2, P);
      for (const [r, y0, y1] of [[3.8, 9, 10.2], [3.2, 10.2, 11.2], [2.4, 11.2, 12], [1.4, 12, 12.6]]) D(dx - r, dz - r, dx + r, dz + r, y0, y1, [0.86, 0.84, 0.78], P);
    }
    const rr = seeded(5);
    for (let i = 0; i < 16; i++) {
      const a = (i + 0.5) / 16 * Math.PI * 2, r = 95 + rr() * 40, w = 18 + rr() * 26, h = 10 + rr() * 22, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r;
      // Tafelberg in Stufen: breiter Fuß, Hang, Plateau mit dunklerem Felsband
      D(x - w / 2 - 6, z - w / 2 - 5, x + w / 2 + 6, z + w / 2 + 5, -2, h * 0.25, C.far.map(v => v * 0.95), M.sand);
      D(x - w / 2 - 2.5, z - w / 2 - 2, x + w / 2 + 2.5, z + w / 2 + 2, -2, h * 0.6, C.far, M.sand);
      D(x - w / 2, z - w / 2, x + w / 2, z + w / 2, -2, h, C.far.map(v => v * 1.04), M.sand);
      D(x - w / 2 - 0.05, z - w / 2 - 0.05, x + w / 2 + 0.05, z + w / 2 + 0.05, h * 0.82, h * 0.9, C.far.map(v => v * 0.8), M.sand);
    }
    D(-190, -170, 190, 170, -1.4, -0.06, C.sand, M.sand); // Wüstenboden außerhalb der Mauer

    const sp = [[18, -16], [25.5, -16.5], [20.5, 3], [16, 16.5], [0, -18.2], [5.5, -1]];
    const spawns = [];
    for (const s of sp) { spawns.push([s[0], 1.5, s[1]]); spawns.push([-s[0], 1.5, -s[1]]); }
    return {
      HX, HZ, spawns, items: [[0, 1, -12.6], [0, 1, 12.6], [25.5, 3.6, -10], [-25.5, 3.6, 10]], apick: [[-17.25, 1, -8.25], [17.25, 1, 8.25], [12.25, 1, -5.75], [-12.25, 1, 5.75]], point: [0, 0, 0, 4.2],
      sd: { sites: [[-18, -8, 3.6, 'A'], [-13, 8, 3.6, 'B']] },
      env: { sun: [0.45, 0.8, 0.35], sunCol: [3.3, 2.95, 2.4], ambT: [0.32, 0.37, 0.48], ambB: [0.26, 0.21, 0.15], fog: [0.88, 0.82, 0.7], fogD: 0.009, skyZ: [0.26, 0.48, 0.8], skyH: [0.9, 0.84, 0.72], sunC: [1, 0.9, 0.7], clouds: 0.35 }
    };
  }

  // --------------------------------------------------- Karte 2: Altstadt
  function buildStadt(K) {
    const { B, S, SD, SP, SQ, hide } = K, HX = 46, HZ = 38;
    const C = {
      asphalt: [0.31, 0.31, 0.33], walk: [0.63, 0.61, 0.57], plaza: [0.68, 0.62, 0.53], stone: [0.66, 0.64, 0.6], stoneL: [0.78, 0.76, 0.72],
      brick: [0.6, 0.3, 0.22], brick2: [0.5, 0.33, 0.26], plY: [0.86, 0.76, 0.55], plW: [0.87, 0.85, 0.79], plB: [0.6, 0.67, 0.72], plR: [0.8, 0.52, 0.42], plG: [0.6, 0.7, 0.58],
      concrete: [0.64, 0.64, 0.62], trim: [0.92, 0.9, 0.84], glass: [0.15, 0.2, 0.26], wood: [0.55, 0.38, 0.22], floor: [0.52, 0.38, 0.25],
      metal: [0.42, 0.44, 0.47], grass: [0.32, 0.5, 0.24], hedge: [0.2, 0.38, 0.18], trunk: [0.36, 0.26, 0.18], leaves: [0.27, 0.47, 0.2],
      mark: [0.93, 0.93, 0.88], dark: [0.12, 0.12, 0.13], roofC: [0.45, 0.45, 0.46], lamp: [1, 0.85, 0.55], awnR: [0.68, 0.16, 0.14], awnG: [0.16, 0.42, 0.3], awnB: [0.16, 0.3, 0.55],
      orange: [0.8, 0.42, 0.14], cBlue: [0.18, 0.34, 0.56], cGreen: [0.22, 0.45, 0.3], sand: [0.72, 0.64, 0.48], dump: [0.18, 0.36, 0.24],
      cars: [[0.62, 0.12, 0.1], [0.15, 0.28, 0.55], [0.86, 0.86, 0.84], [0.88, 0.66, 0.1], [0.2, 0.21, 0.23], [0.3, 0.45, 0.32]]
    };
    const M = MAT;
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.asphalt, M.asphalt);

    // Hilfsfunktionen für Fassaden (r = [x0, z0, x1, z1]); d0..d1 = Abstand nach außen
    const fbox = (fn, side, r, a, b, y0, y1, d0, d1, c, m) => {
      if (side === 'n') fn(a, r[1] - d1, b, r[1] - d0, y0, y1, c, m);
      else if (side === 's') fn(a, r[3] + d0, b, r[3] + d1, y0, y1, c, m);
      else if (side === 'w') fn(r[0] - d1, a, r[0] - d0, b, y0, y1, c, m);
      else fn(r[2] + d0, a, r[2] + d1, b, y0, y1, c, m);
    };
    const along = (side, r) => (side === 'n' || side === 's' ? [r[0], r[2]] : [r[1], r[3]]);
    function windows(r, h, o) {
      o = o || {};
      const sides = o.sides || ['n', 's', 'w', 'e'], fh = o.fh || 3.2, start = o.start === undefined ? 1 : o.start;
      const floors = Math.floor((h - 0.8) / fh), trim = o.trim || C.trim;
      for (const sd of sides) {
        const A = along(sd, r), L = A[1] - A[0], n = Math.max(1, Math.floor((L - 0.6) / 2.7)), sp = L / n, w = Math.min(1.25, sp - 0.8);
        for (let i = 0; i < n; i++) {
          const c = A[0] + sp * (i + 0.5);
          for (let f = start; f < floors; f++) {
            const y = f * fh + 0.95;
            fbox(SD, sd, r, c - w / 2, c + w / 2, y, y + 1.5, 0, 0.035, C.glass, M.glass);
            fbox(SD, sd, r, c - w / 2 - 0.12, c + w / 2 + 0.12, y - 0.14, y, 0, 0.13, trim, M.plaster);
            fbox(SD, sd, r, c - w / 2 - 0.12, c + w / 2 + 0.12, y + 1.5, y + 1.68, 0, 0.07, trim, M.plaster);
          }
          if (o.shop && o.shop.indexOf(sd) >= 0 && sp > 1.6) {
            const door = i % 3 === 1;
            if (door) fbox(SD, sd, r, c - 0.55, c + 0.55, 0, 2.3, 0, 0.04, C.wood, M.wood);
            else fbox(SD, sd, r, c - sp / 2 + 0.35, c + sp / 2 - 0.35, 0.55, 2.5, 0, 0.035, C.glass, M.glass);
            fbox(SD, sd, r, c - sp / 2, c + sp / 2, 2.75, 2.85, 0, 1.1, o.awn || C.awnR, M.plain);
          }
        }
      }
    }
    function block(r, h, c, m, o) {
      o = o || {};
      S(r[0], r[1], r[2], r[3], 0, h, c, m);
      SD(r[0] - 0.2, r[1] - 0.2, r[2] + 0.2, r[3] + 0.2, h - 0.45, h - 0.15, o.trim || C.trim, M.plaster);
      SD(r[0] - 0.06, r[1] - 0.06, r[2] + 0.06, r[3] + 0.06, 0, 0.55, C.stone, M.stone);
      if (o.roofbox) SD(r[0] + 1, r[1] + 1, r[0] + 3, r[1] + 2.4, h, h + 1.4, C.metal, M.metal);
      windows(r, h, o);
    }
    // begehbares Haus mit Türen, Fenstern, Zwischendecke und Treppe
    function house(r, o) {
      const x0 = r[0], z0 = r[1], x1 = r[2], z1 = r[3], t = 0.3, fh = o.fh || 3.4, F = o.floors || 1, c = o.c, m = o.m;
      const side = {
        n: { box: (a, b, y0, y1) => S(a, z0, b, z0 + t, y0, y1, c, m), A: [x0, x1] },
        s: { box: (a, b, y0, y1) => S(a, z1 - t, b, z1, y0, y1, c, m), A: [x0, x1] },
        w: { box: (a, b, y0, y1) => S(x0, a, x0 + t, b, y0, y1, c, m), A: [z0 + t, z1 - t] },
        e: { box: (a, b, y0, y1) => S(x1 - t, a, x1, b, y0, y1, c, m), A: [z0 + t, z1 - t] }
      };
      for (const sd of ['n', 's', 'w', 'e']) for (let f = 0; f < F; f++) {
        const yb = f * fh, yt = (f + 1) * fh;
        const ops = (o.open || []).filter(p => p.s === sd && (p.f || 0) === f).sort((p, q) => p.a - q.a);
        let cur = side[sd].A[0];
        for (const p of ops) {
          if (p.a > cur) side[sd].box(cur, p.a, yb, yt);
          if (p.y0 > 0) side[sd].box(p.a, p.b, yb, yb + p.y0);
          if (yb + p.y1 < yt) side[sd].box(p.a, p.b, yb + p.y1, yt);
          cur = p.b;
          if (p.y0 > 0) fbox(SD, sd, r, p.a - 0.08, p.b + 0.08, yb + p.y0 - 0.12, yb + p.y0, 0, 0.13, C.trim, M.plaster);
          fbox(SD, sd, r, p.a - 0.08, p.b + 0.08, yb + p.y1, yb + p.y1 + 0.16, 0, 0.07, C.trim, M.plaster);
        }
        if (cur < side[sd].A[1]) side[sd].box(cur, side[sd].A[1], yb, yt);
      }
      function solidRuns(sd, A) {
        const doors = (o.open || []).filter(p => p.s === sd && !(p.f || 0) && p.y0 === 0).sort((p, q) => p.a - q.a), out = [];
        let cur = A[0] - 0.06;
        for (const d of doors) { if (d.a > cur) out.push([cur, d.a]); cur = d.b; }
        if (cur < A[1] + 0.06) out.push([cur, A[1] + 0.06]);
        return out;
      }
      const ix0 = x0 + t, iz0 = z0 + t, ix1 = x1 - t, iz1 = z1 - t;
      S(ix0, iz0, ix1, iz1, 0, 0.05, o.floorC || C.floor, M.wood);
      const st = o.stairs;
      const slab = (y0, y1) => {
        const part = (a, b, cc, d) => { if (cc - a > 0.01 && d - b > 0.01) S(a, b, cc, d, y0, y1, o.floorC || C.floor, M.wood); };
        if (!st) return part(ix0, iz0, ix1, iz1);
        part(ix0, iz0, st.x0, iz1); part(st.x1, iz0, ix1, iz1); part(st.x0, iz0, st.x1, st.z0); part(st.x0, st.z1, st.x1, iz1);
      };
      for (let f = 1; f < F; f++) slab(f * fh - 0.25, f * fh);
      S(x0, z0, x1, z1, F * fh, F * fh + 0.3, C.roofC, M.concrete);
      for (const sd of ['n', 's', 'w', 'e']) {
        const A = along(sd, r);
        fbox(SD, sd, r, A[0] - 0.2, A[1] + 0.2, F * fh - 0.1, F * fh + 0.45, 0, 0.2, C.trim, M.plaster);
        for (const [a0, a1] of solidRuns(sd, A)) fbox(SD, sd, r, a0, a1, 0, 0.5, 0, 0.06, C.stone, M.stone);
      }
      if (st) for (let f = 0; f < F - 1; f++) stairs(st, f * fh, fh);
      // Fensterläden, Türrahmen und Vordächer (nur Optik)
      for (const p of o.open || []) {
        const yb = (p.f || 0) * fh;
        if (p.y0 > 0 && o.shutters) for (const [a, b] of [[p.a - 0.52, p.a - 0.08], [p.b + 0.08, p.b + 0.52]]) {
          fbox(SD, p.s, r, a, b, yb + p.y0, yb + p.y1, 0, 0.05, o.shutters, M.wood);
          for (const k of [0.3, 0.6]) fbox(SD, p.s, r, a + 0.03, b - 0.03, yb + p.y0 + (p.y1 - p.y0) * k, yb + p.y0 + (p.y1 - p.y0) * k + 0.05, 0.05, 0.065, dk(o.shutters, 0.75), M.wood);
        }
        if (p.y0 === 0 && !(p.f || 0)) {
          fbox(SD, p.s, r, p.a - 0.14, p.a, 0, p.y1 + 0.14, 0, 0.09, C.trim, M.plaster); fbox(SD, p.s, r, p.b, p.b + 0.14, 0, p.y1 + 0.14, 0, 0.09, C.trim, M.plaster);
          if (o.canopy) {
            fbox(SD, p.s, r, p.a - 0.35, p.b + 0.35, p.y1 + 0.32, p.y1 + 0.42, 0, 0.95, o.canopy, M.metal);
            for (const a of [p.a - 0.3, p.b + 0.22]) fbox(SD, p.s, r, a, a + 0.08, p.y1 + 0.05, p.y1 + 0.32, 0, 0.6, C.dark, M.metal);
          }
        }
      }
      const top = F * fh + 0.3;
      if (o.chimney) { const [cx, cz] = o.chimney; S(cx - 0.4, cz - 0.4, cx + 0.4, cz + 0.4, top, top + 1.4, C.brick, M.brick); SD(cx - 0.5, cz - 0.5, cx + 0.5, cz + 0.5, top + 1.4, top + 1.55, C.stone, M.stone); SD(cx - 0.2, cz - 0.2, cx + 0.2, cz + 0.2, top + 1.55, top + 1.75, C.dark, M.metal); }
      if (o.ac) { const [ax, az] = o.ac; S(ax - 0.6, az - 0.45, ax + 0.6, az + 0.45, top, top + 0.75, [0.82, 0.82, 0.8], M.metal); SD(ax - 0.62, az - 0.3, ax + 0.62, az + 0.3, top + 0.15, top + 0.6, [0.3, 0.31, 0.33], M.metal); SD(ax - 0.4, az - 0.4, ax + 0.4, az + 0.4, top + 0.75, top + 0.79, C.dark, M.metal); }
      if (o.hatch) { const [hx, hz] = o.hatch; SD(hx - 0.5, hz - 0.5, hx + 0.5, hz + 0.5, top, top + 0.12, C.metal, M.metal); }
      // Geländer: Kollision als Kasten, Optik als Handlauf mit Stäben
      for (const rl of o.rails || []) {
        hide(true); S(rl[0], rl[1], rl[2], rl[3], fh, fh + 1.0, C.metal, M.metal); hide(false);
        const ax = rl[2] - rl[0] > rl[3] - rl[1], A0 = ax ? rl[0] : rl[1], A1 = ax ? rl[2] : rl[3], c0 = ax ? (rl[1] + rl[3]) / 2 : (rl[0] + rl[2]) / 2;
        const R2 = (a0, a1, w, y0, y1, c) => ax ? SD(a0, c0 - w, a1, c0 + w, y0, y1, c, M.wood) : SD(c0 - w, a0, c0 + w, a1, y0, y1, c, M.wood);
        R2(A0, A1, 0.06, fh + 0.92, fh + 1.0, C.wood); R2(A0, A1, 0.03, fh + 0.05, fh + 0.12, C.wood);
        for (let a = A0; a < A1 - 0.02; a += 0.24) R2(a, Math.min(A1, a + 0.04), 0.02, fh, fh + 0.92, C.dark);
      }
    }
    function stairs(st, yb, H) {
      const n = Math.ceil(H / 0.27), rise = H / n, c = st.c || C.stone, m = st.m || M.stone, lz = (a, b, k) => a + (b - a) * k;
      const tread = st.m === M.wood ? [c[0] * 0.78, c[1] * 0.78, c[2] * 0.78] : C.stoneL;
      for (let i = 0; i < n; i++) {
        const k0 = i / n, k1 = (i + 1) / n, top = yb + rise * (i + 1);
        let r;
        if (st.dir === '+z') r = [st.x0, lz(st.z0, st.z1, k0), st.x1, lz(st.z0, st.z1, k1)];
        else if (st.dir === '-z') r = [st.x0, lz(st.z1, st.z0, k1), st.x1, lz(st.z1, st.z0, k0)];
        else if (st.dir === '+x') r = [lz(st.x0, st.x1, k0), st.z0, lz(st.x0, st.x1, k1), st.z1];
        else r = [lz(st.x1, st.x0, k1), st.z0, lz(st.x1, st.x0, k0), st.z1];
        S(r[0], r[1], r[2], r[3], yb, top, c, m);
        // Trittstufe als eigene, leicht vorstehende Platte (nur Optik)
        SD(r[0] + 0.02, r[1] + 0.02, r[2] - 0.02, r[3] - 0.02, top, top + 0.025, tread, m);
      }
    }
    const CARM = ['kk:car_sedan', 'kk:car_police', 'kk:car_stationwagon', 'kk:car_taxi', 'kk:car_hatchback', 'kk:car_sedan'];
    function car(x, z, dirX, c) {
      hide(true); carBoxes(x, z, dirX, c); hide(false);
      SQ(CARM[Math.max(0, C.cars.indexOf(c))], x, z, dirX ? Math.PI / 2 : 0, [1.95, null, 4.35]);
    }
    function carBoxes(x, z, dirX, c) {
      const L = 2.15, W = 0.9;
      const R = (a0, b0, a1, b1, y0, y1, cc, m, deco) => {
        const f = deco ? SD : S;
        if (dirX) f(x + a0, z + b0, x + a1, z + b1, y0, y1, cc, m); else f(x + b0, z + a0, x + b1, z + a1, y0, y1, cc, m);
      };
      R(-L, -W, L, W, 0.32, 0.95, c, M.paint);
      R(-1.15, -W + 0.08, 0.85, W - 0.08, 0.95, 1.48, C.glass, M.glass);
      R(-1.05, -W + 0.1, 0.75, W - 0.1, 1.48, 1.55, c, M.paint, true);
      for (const a of [-1.35, 1.35]) for (const b of [-W - 0.02, W - 0.24]) R(a - 0.35, b, a + 0.35, b + 0.26, 0, 0.66, C.dark, M.plain, true);
      R(L, -W + 0.15, L + 0.03, -W + 0.45, 0.7, 0.85, [1, 0.95, 0.8], M.lamp, true);
      R(L, W - 0.45, L + 0.03, W - 0.15, 0.7, 0.85, [1, 0.95, 0.8], M.lamp, true);
      R(-L - 0.03, -W + 0.15, -L, -W + 0.45, 0.7, 0.85, [0.9, 0.1, 0.08], M.lamp, true);
      R(-L - 0.03, W - 0.45, -L, W - 0.15, 0.7, 0.85, [0.9, 0.1, 0.08], M.lamp, true);
    }
    const TREES = [['nt:CommonTree_3', 5.6], ['nt:BirchTree_2', 6], ['nt:CommonTree_4', 5.2], ['nt:BirchTree_1', 5.6]];
    let treeN = 0;
    function tree(x, z, y) {
      y = y || 0;
      hide(true);
      S(x - 0.18, z - 0.18, x + 0.18, z + 0.18, y, y + 2.6, C.trunk, M.wood);
      SD(x - 1.4, z - 1.4, x + 1.4, z + 1.4, y + 2.4, y + 4.1, C.leaves, M.grass);
      SD(x - 0.95, z - 0.95, x + 0.95, z + 0.95, y + 4.1, y + 5.2, C.leaves, M.grass);
      hide(false);
      const T = TREES[treeN % TREES.length];
      SQ(T[0], x, z, treeN * 2.1 + 0.5, T[1], { y, org: true }); treeN++;
    }
    function lamp(x, z, y, dx, dz) {
      y = y || 0.15;
      hide(true); lampBoxes(x, z, y, dx, dz); hide(false);
      // Mast steht ~0.1 Modelleinheiten hinter der Mitte, der Arm zeigt in Modell-+z
      SQ('rd:light_curved', x + dx * 0.55, z + dz * 0.55, Math.atan2(dx, dz), [0.15, 5.0, 1.3], { y });
    }
    function lampBoxes(x, z, y, dx, dz) {
      S(x - 0.08, z - 0.08, x + 0.08, z + 0.08, y, y + 5, C.dark, M.metal);
      const ex = x + dx * 1.2, ez = z + dz * 1.2;
      SD(Math.min(x, ex) - 0.05, Math.min(z, ez) - 0.05, Math.max(x, ex) + 0.05, Math.max(z, ez) + 0.05, y + 4.9, y + 5.0, C.dark, M.metal);
      SD(ex - 0.25, ez - 0.25, ex + 0.25, ez + 0.25, y + 4.72, y + 4.9, C.lamp, M.lamp);
    }
    const walk = (x0, z0, x1, z1) => S(x0, z0, x1, z1, 0, 0.15, C.walk, M.tiles);
    // ---- Kleinbauten: Kollision bleibt ein schlichter Kasten, die Optik kommt aus mehreren Teilen
    const dk = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    // Parkbank längs der längeren Seite; back = +1/−1: Lehne auf der Seite mit größerem/kleinerem Wert quer zur Bank
    function bench(x0, z0, x1, z1, y, back, seat) {
      const ax = x1 - x0 >= z1 - z0, A0 = ax ? x0 : z0, A1 = ax ? x1 : z1, B0 = ax ? z0 : x0, B1 = ax ? z1 : x1;
      const Rb = (a0, b0, a1, b1, y0, y1, c, m) => ax ? SD(a0, b0, a1, b1, y0, y1, c, m) : SD(b0, a0, b1, a1, y0, y1, c, m);
      const wood = seat || C.wood, bk = back > 0 ? B1 - 0.07 : B0 + 0.01;
      hide(true); S(x0, z0, x1, z1, y, y + 0.47, wood, M.wood); hide(false);
      const legs = [A0 + 0.1, A1 - 0.18]; if (A1 - A0 > 2.4) legs.push((A0 + A1) / 2 - 0.04);
      for (const a of legs) {
        Rb(a, B0 + 0.04, a + 0.08, B1 - 0.04, y, y + 0.08, C.dark, M.metal);
        Rb(a, B0 + 0.1, a + 0.08, B0 + 0.18, y, y + 0.4, C.dark, M.metal); Rb(a, B1 - 0.18, a + 0.08, B1 - 0.1, y, y + 0.4, C.dark, M.metal);
        Rb(a, bk, a + 0.08, bk + 0.06, y + 0.4, y + 0.92, C.dark, M.metal);
      }
      const w = (B1 - B0) / 3;
      for (let i = 0; i < 3; i++) Rb(A0, B0 + i * w + 0.015, A1, B0 + (i + 1) * w - 0.03, y + 0.4, y + 0.47, wood, M.wood);
      for (const h of [0.56, 0.75]) Rb(A0 + 0.02, bk - 0.005, A1 - 0.02, bk + 0.055, y + h, y + h + 0.13, wood, M.wood);
    }
    const crate = K.crate;
    // Betonleitwand (New-Jersey-Profil) mit rot-weißen Reflektoren
    function jersey(x0, z0, x1, z1, y) {
      const ax = x1 - x0 >= z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = ax ? z1 - z0 : x1 - x0;
      const tier = (w, y0, y1) => ax ? S(x0, cz - w / 2, x1, cz + w / 2, y + y0, y + y1, C.concrete, M.concrete) : S(cx - w / 2, z0, cx + w / 2, z1, y + y0, y + y1, C.concrete, M.concrete);
      tier(W, 0, 0.14); tier(W * 0.72, 0.14, 0.34); tier(W * 0.46, 0.34, 0.9);
      const L0 = ax ? x0 : z0, L1 = ax ? x1 : z1, h = W * 0.23 + 0.008;
      for (let a = L0 + 0.25, i = 0; a + 0.3 < L1; a += 0.6, i++) {
        const c = i % 2 ? [0.95, 0.95, 0.92] : [0.8, 0.12, 0.1];
        if (ax) { SD(a, cz - h, a + 0.3, cz - h + 0.01, y + 0.62, y + 0.74, c, M.paint); SD(a, cz + h - 0.01, a + 0.3, cz + h, y + 0.62, y + 0.74, c, M.paint); }
        else { SD(cx - h, a, cx - h + 0.01, a + 0.3, y + 0.62, y + 0.74, c, M.paint); SD(cx + h - 0.01, a, cx + h, a + 0.3, y + 0.62, y + 0.74, c, M.paint); }
      }
    }
    // Abfalleimer (Möbel-Modell) mit schmaler Kollision
    function bin(x, z, y) { hide(true); S(x - 0.2, z - 0.2, x + 0.2, z + 0.2, y, y + 0.85, C.dark, M.metal); hide(false); SQ('fu:trashcan', x, z, 0, 0.85, { y }); }
    // Häuserblock aus Kenney-Gebäuden: nebeneinander entlang der Straßenseite 'front' (n, s, w, e).
    // Kollision = ein Kasten je Gebäude (Grundfläche x Modellhöhe); die Kästen sind gleichzeitig die Ersatzgrafik.
    const RY = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };
    function kblock(r, front, list, v, c, m, o) {
      const ns = front === 'n' || front === 's', A0 = ns ? r[0] : r[1], L = (ns ? r[2] : r[3]) - A0, depth = ns ? r[3] - r[1] : r[2] - r[0];
      const sc = L / list.reduce((a, k) => a + KD[k][0], 0);
      let a = A0;
      list.forEach((k, i) => {
        const w = KD[k][0] * sc, h = KD[k][1] * sc, mid = a + w / 2;
        const rr = ns ? [a, r[1], a + w, r[3]] : [r[0], a, r[2], a + w];
        hide(true); block(rr, h, c, m, Object.assign({ sides: [front] }, o)); hide(false);
        SP(k, ns ? mid : (r[0] + r[2]) / 2, ns ? (r[1] + r[3]) / 2 : mid, RY[front], [sc, sc, depth / KD[k][2]], (v + i) % 3);
        a += w;
      });
    }

    // ---- Platz in der Mitte (selbstsymmetrisch -> B statt S)
    B(-11, -9, 11, 9, 0, 0.15, C.plaza, M.stone);
    // Brunnen: achteckiges Becken mit Rand und Wasser, Sockel, Säule mit Bronzefigur, vier Wasserspeier
    {
      const D = K.D, bronze = [0.45, 0.36, 0.2], water = [0.22, 0.45, 0.52];
      B(-2.3, -1.35, 2.3, 1.35, 0.15, 0.45, C.stone, M.stone); B(-1.35, -2.3, 1.35, 2.3, 0.15, 0.45, C.stone, M.stone); B(-1.95, -1.95, 1.95, 1.95, 0.15, 0.45, C.stone, M.stone);
      D(-2.05, -1.2, 2.05, 1.2, 0.45, 0.6, water, M.glass); D(-1.2, -2.05, 1.2, 2.05, 0.45, 0.6, water, M.glass); D(-1.75, -1.75, 1.75, 1.75, 0.45, 0.6, water, M.glass);
      const rim = (x0, z0, x1, z1) => B(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), 0.45, 0.78, C.stoneL, M.stone);
      for (const g of [-1, 1]) { rim(g * 1.95, -1.35, g * 2.3, 1.35); rim(-1.35, g * 1.95, 1.35, g * 2.3); }
      for (const gx of [-1, 1]) for (const gz of [-1, 1]) { rim(gx * 1.65, gz * 1.35, gx * 1.95, gz * 1.95); rim(gx * 1.35, gz * 1.65, gx * 1.65, gz * 1.95); }
      B(-1.05, -1.05, 1.05, 1.05, 0.15, 1.15, C.stone, M.stone);
      D(-1.12, -1.12, 1.12, 1.12, 1.05, 1.2, C.stoneL, M.stone);
      B(-0.75, -0.75, 0.75, 0.75, 1.2, 2.3, C.stone, M.stone);
      B(-0.42, -0.42, 0.42, 0.42, 2.3, 5.4, C.stoneL, M.stone);
      D(-0.52, -0.52, 0.52, 0.52, 2.3, 2.55, C.stone, M.stone); D(-0.62, -0.62, 0.62, 0.62, 5.4, 5.65, C.stone, M.stone);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ox = dx * 0.75, oz = dz * 0.75;
        D(Math.min(ox, ox + dx * 0.32) - 0.07 * !dx, Math.min(oz, oz + dz * 0.32) - 0.07 * !dz, Math.max(ox, ox + dx * 0.32) + 0.07 * !dx, Math.max(oz, oz + dz * 0.32) + 0.07 * !dz, 1.72, 1.86, bronze, M.metal);
        D(ox + dx * 0.36 - 0.05, oz + dz * 0.36 - 0.05, ox + dx * 0.36 + 0.05, oz + dz * 0.36 + 0.05, 0.6, 1.76, [0.75, 0.88, 0.95], M.glass);
      }
      D(-0.32, -0.22, 0.32, 0.22, 5.65, 5.8, bronze, M.metal); D(-0.2, -0.14, 0.2, 0.14, 5.8, 6.55, bronze, M.metal);
      D(-0.12, -0.11, 0.12, 0.11, 6.55, 6.85, bronze, M.metal); D(-0.42, -0.06, 0.42, 0.06, 6.25, 6.36, bronze, M.metal);
    }
    S(5, -7.5, 8.5, -6.5, 0.15, 0.75, C.concrete, M.concrete);
    S(5.1, -7.4, 8.4, -6.6, 0.75, 1.25, C.hedge, M.grass);
    S(5, 6.5, 8.5, 7.5, 0.15, 0.75, C.concrete, M.concrete);
    S(5.1, 6.6, 8.4, 7.4, 0.75, 1.25, C.hedge, M.grass);
    S(7, -2.5, 7.6, 2.5, 0.15, 1.0, C.stone, M.stone);
    SD(6.94, -2.56, 7.66, 2.56, 1.0, 1.1, C.stoneL, M.stone);
    hide(true); S(7, -2.5, 7.6, 2.5, 1.0, 1.1, C.stoneL, M.stone); hide(false);
    bench(2.5, -6.2, 4.3, -5.7, 0.15, -1);
    bin(9.4, -5.6, 0.15);
    tree(9.7, -7.8, 0.15);
    lamp(10.4, 3, 0.15, 0, -1);
    lamp(-3, -8.5, 0.15, 1, 0);

    // ---- Straßen und Gehwege (Osthälfte; Westhälfte entsteht durch Spiegelung)
    walk(11, -9, 24, -5); walk(30, -9, 46, -5); walk(11, 5, 24, 11); walk(30, 5, 46, 9);
    walk(22, -38, 24, -9); walk(30, -38, 32, -9); walk(22, 11, 24, 38); walk(30, 9, 32, 38);
    walk(3.5, -38, 5.5, -9); walk(-5.5, -38, -3.5, -9);
    walk(5.5, -10.5, 11, -9); walk(5.5, 9, 11, 11); walk(5.5, 22, 22, 25);
    for (let x = 12; x < 45; x += 3.2) if (x + 1.6 < 22 || x > 31) SD(x, -0.08, x + 1.6, 0.08, 0, 0.012, C.mark, M.mark);
    for (let z = -36; z < -9; z += 3.2) { SD(26.92, z, 27.08, z + 1.6, 0, 0.012, C.mark, M.mark); SD(-0.08, z, 0.08, z + 1.6, 0, 0.012, C.mark, M.mark); }
    for (let z = 10; z < 37; z += 3.2) SD(26.92, z, 27.08, z + 1.6, 0, 0.012, C.mark, M.mark);
    for (let z = -4.6; z < 4.6; z += 1) SD(20, z, 21.8, z + 0.5, 0, 0.012, C.mark, M.mark);
    for (let x = 24.4; x < 29.6; x += 1) SD(x, -8.8, x + 0.5, -7.2, 0, 0.012, C.mark, M.mark);
    car(16, -3.6, true, C.cars[0]);
    car(39, 3.5, true, C.cars[2]);
    // Lieferwagen (Lkw-Modell; Kollision: Kastenaufbau und Fahrerhaus)
    hide(true);
    S(18.9, 0.5, 23.7, 3.0, 0.45, 2.95, C.plW, M.metal); S(17.0, 0.6, 18.9, 2.9, 0.45, 2.2, C.cars[1], M.paint);
    hide(false);
    SQ('zv:Vehicle_Truck', 20.35, 1.75, -Math.PI / 2, [2.5, null, 6.7]);
    jersey(25, -0.3, 28.6, 0.3, 0);
    car(25.4, -28, false, C.cars[1]);
    car(28.6, 16, false, C.cars[3]);
    car(1.6, -22, false, C.cars[5]);
    jersey(-3, -14, -0.6, -13.4, 0);
    // Gullydeckel und Straßeneinläufe (nur Optik)
    for (const [x, z] of [[25.6, -24], [28.4, 21.5], [1.4, -30], [36, 1.8], [15, -1.6]]) { SD(x - 0.38, z - 0.38, x + 0.38, z + 0.38, 0, 0.014, [0.2, 0.2, 0.21], M.metal); SD(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 0.018, [0.26, 0.26, 0.27], M.metal); }
    for (const [x, z, ax] of [[24.1, -16, 0], [29.9, 30, 0], [18, -4.9, 1], [40, 4.9, 1]]) for (let i = 0; i < 5; i++) ax ? SD(x + i * 0.14, z - 0.2, x + i * 0.14 + 0.07, z + 0.2, 0, 0.015, C.dark, M.metal) : SD(x - 0.2, z + i * 0.14, x + 0.2, z + i * 0.14 + 0.07, 0, 0.015, C.dark, M.metal);
    // Bushaltestelle: Glasrückwand mit Seitenscheibe, Werbevitrine, Dach mit farbiger Blende, Bank, Haltestellenschild
    S(34, 6.45, 38, 6.55, 0.15, 2.4, C.glass, M.glass);
    S(33.95, 5.55, 34.05, 6.45, 0.15, 2.4, C.glass, M.glass);
    S(37.85, 5.7, 38.15, 6.45, 0.15, 2.3, C.dark, M.metal);
    SD(37.83, 5.78, 37.85, 6.37, 0.5, 2.15, [1, 0.9, 0.72], M.lamp); SD(38.15, 5.78, 38.17, 6.37, 0.5, 2.15, [0.75, 0.9, 1], M.lamp);
    for (const x of [33.92, 35.95, 38.0]) SD(x, 6.38, x + 0.08, 6.62, 0.15, 2.4, C.dark, M.metal);
    S(33.8, 5.3, 38.2, 6.6, 2.4, 2.55, C.metal, M.metal);
    SD(33.78, 5.26, 38.22, 5.31, 2.35, 2.6, C.cBlue, M.paint); SD(33.85, 5.35, 38.15, 6.55, 2.38, 2.4, [0.9, 0.95, 1], M.lamp);
    bench(34.5, 6.0, 37.5, 6.4, 0.15, 1);
    S(33.15, 5.45, 33.25, 5.55, 0.15, 2.9, C.dark, M.metal);
    SD(32.95, 5.47, 33.45, 5.53, 2.35, 2.85, [0.95, 0.78, 0.1], M.paint); SD(33.05, 5.44, 33.35, 5.56, 2.45, 2.75, [0.1, 0.45, 0.25], M.paint);
    bin(29.0 + 2.2, -6.0, 0.15); bin(31.6, 8.4, 0.15);
    for (const x of [14, 33]) { lamp(x, -6.7, 0.15, 0, 1); lamp(x + 6, 6.7, 0.15, 0, -1); }
    lamp(23.4, -20, 0.15, 1, 0); lamp(23.4, 24, 0.15, 1, 0); lamp(4.9, -26, 0.15, -1, 0);

    // ---- Nordost-Viertel
    kblock([5.5, -38, 10.5, -29], 'w', ['i'], 2, C.brick2, M.brick, { shop: ['w'], awn: C.awnG });
    kblock([5.5, -29, 10.5, -21], 'w', ['b'], 1, C.plY, M.plaster, { shop: ['w'], awn: C.awnR });
    kblock([5.5, -21, 10.5, -15], 'w', ['f'], 0, C.plB, M.plaster, {});
    block([6, -14.5, 10, -10.5], 3.4, C.plR, M.plaster, { shop: ['w', 's'], awn: C.awnB, start: 9 });
    kblock([13, -38, 22, -28], 'e', ['l'], 2, C.brick, M.brick, {});
    hide(true); S(10.6, -33, 11.5, -31, 0, 1.3, C.dump, M.metal); S(14, -26.8, 16.2, -25.6, 0, 1.3, C.dump, M.metal); hide(false);
    SQ('kk:dumpster', 11.05, -32, Math.PI / 2, [2.0, 1.3, 0.9]); SQ('kk:dumpster', 15.1, -26.2, 0, [2.2, 1.3, 1.2]);
    SQ('zk:TrashBag_1', 11.0, -30.5, 0.4, 0.55); SQ('zk:TrashBag_1', 13.6, -25.9, 1.9, 0.5);
    // Hydrant und Ampeln an den Kreuzungen
    S(23.45, -30.15, 23.75, -29.85, 0.15, 0.9, C.awnR, M.paint, C.awnR);
    SQ('kk:firehydrant', 23.6, -30, 0, 0.75, { y: 0.15, org: true });
    S(23.6, -5.4, 23.8, -5.2, 0.15, 4.3, C.dark, M.metal); SQ('kk:trafficlight_B', 23.7, -5.3, Math.PI / 2, 4.2, { y: 0.15, org: true });
    S(30.2, 5.2, 30.4, 5.4, 0.15, 4.3, C.dark, M.metal); SQ('kk:trafficlight_B', 30.3, 5.3, -Math.PI / 2, 4.2, { y: 0.15, org: true });
    crate(19.5, -27.4, 20.7, -26.2, 0, 1.0);
    crate(20.7, -27.4, 21.9, -26.2, 0, 1.0, [0.6, 0.45, 0.28]);
    crate(20.1, -27.3, 21.3, -26.3, 1.0, 2.0);
    crate(10.7, -19, 11.5, -18, 0, 1.0, [0.6, 0.45, 0.28]);
    // Wohnhaus (begehbar, 2 Stockwerke)
    house([13, -23, 22, -9], {
      floors: 2, fh: 3.4, c: C.plY, m: M.plaster, shutters: [0.27, 0.45, 0.33], canopy: C.metal, chimney: [14.2, -21.8], ac: [19.4, -11.4], hatch: [17, -16],
      open: [
        { s: 's', a: 16, b: 17.6, f: 0, y0: 0, y1: 2.3 }, { s: 's', a: 13.8, b: 15, f: 0, y0: 1.0, y1: 2.2 }, { s: 's', a: 19.2, b: 20.4, f: 0, y0: 1.0, y1: 2.2 },
        { s: 's', a: 14, b: 15.2, f: 1, y0: 1.0, y1: 2.2 }, { s: 's', a: 16.4, b: 17.6, f: 1, y0: 1.0, y1: 2.2 }, { s: 's', a: 19.2, b: 20.4, f: 1, y0: 1.0, y1: 2.2 },
        { s: 'w', a: -15, b: -13.4, f: 0, y0: 0, y1: 2.3 }, { s: 'w', a: -20, b: -18.8, f: 1, y0: 1.0, y1: 2.2 }, { s: 'w', a: -13.5, b: -12.3, f: 1, y0: 1.0, y1: 2.2 },
        { s: 'e', a: -16.8, b: -15.6, f: 0, y0: 1.0, y1: 2.2 }, { s: 'e', a: -13, b: -11.8, f: 0, y0: 1.0, y1: 2.2 },
        { s: 'e', a: -21.4, b: -20.2, f: 1, y0: 1.0, y1: 2.2 }, { s: 'e', a: -16.5, b: -15.3, f: 1, y0: 1.0, y1: 2.2 }, { s: 'e', a: -12, b: -10.8, f: 1, y0: 1.0, y1: 2.2 },
        { s: 'n', a: 15, b: 16.2, f: 0, y0: 1.0, y1: 2.2 }, { s: 'n', a: 15, b: 16.2, f: 1, y0: 1.0, y1: 2.2 }, { s: 'n', a: 18, b: 19.2, f: 1, y0: 1.0, y1: 2.2 }
      ],
      // Treppe an der Ostwand: unten im Wohnraum (z −18), oben an der Nordwand; Ausstieg nach Westen über der Küche
      stairs: { x0: 19.9, z0: -22.7, x1: 21.7, z1: -18.0, dir: '-z', c: C.wood, m: M.wood },
      rails: [[19.75, -21.7, 19.9, -17.85], [19.75, -18.0, 21.7, -17.85]]
    });
    // Einrichtung (Kenney Furniture Kit). Große Möbel haben Kollisionskästen, Kleinkram ist reine Optik.
    const FY = 0.05, F2 = 3.4;
    hide(true);
    S(13.4, -22.6, 14.6, -21.4, FY, 1.15, C.wood, M.wood);
    S(15, -20.2, 16.6, -19.2, F2, 4.15, C.wood, M.wood);
    S(14, -10.2, 15.4, -9.7, F2, 4.0, C.sand, M.sand);
    S(16.3, -16.5, 17.5, -15.3, FY, 0.9, C.wood, M.wood);
    S(16.4, -22.7, 19.85, -21.85, FY, 0.95, C.wood, M.wood); S(16.4, -22.7, 17.4, -21.9, 0.95, 1.85, C.plW, M.metal);   // Küche
    S(20.8, -12.65, 21.7, -10.55, FY, 0.8, C.awnB, M.plain); S(19.3, -12.25, 20.1, -10.95, FY, 0.5, C.wood, M.wood);      // Sofa, Couchtisch
    S(13.3, -12.4, 13.8, -10.8, FY, 0.67, C.dark, M.wood);                                                              // TV-Schrank
    S(13.3, -22.7, 15.1, -20.6, F2, F2 + 0.45, C.plW, M.plain); S(13.3, -16.95, 13.8, -16.05, F2, F2 + 1.9, C.wood, M.wood); // Bett, Regal
    hide(false);
    SQ('fu:cardboardBoxClosed', 14, -22, 0.1, [1.2, 0.75, 1.2], { y: FY }); SQ('fu:cardboardBoxOpen', 14, -22, 0.4, [0.75, 0.4, 0.55], { y: FY + 0.75 });
    SQ('fu:table', 16.9, -15.9, 0, [1.2, 0.85, 1.2], { y: FY });
    SQ('fu:chair', 16.9, -16.95, 0, 1.0, { y: FY }); SQ('fu:chair', 16.9, -14.85, Math.PI, 1.0, { y: FY });
    SQ('fu:kitchenFridgeLarge', 16.9, -22.28, 0, [1.0, 1.8, 0.8], { y: FY });
    SQ('fu:kitchenStove', 17.825, -22.27, 0, [0.85, 0.9, 0.85], { y: FY }); SQ('fu:kitchenSink', 18.675, -22.27, 0, [0.85, null, 0.85], { y: FY });
    SQ('fu:kitchenCabinet', 19.475, -22.27, 0, [0.75, 0.9, 0.85], { y: FY }); SQ('fu:kitchenCoffeeMachine', 19.45, -22.4, 0, 0.36, { y: FY + 0.9 });
    SQ('fu:rugRectangle', 17.3, -11.6, Math.PI / 2, [3.0, 0.02, 1.8], { y: FY });
    SQ('fu:loungeSofa', 21.25, -11.6, -Math.PI / 2, [2.1, 0.95, 0.85], { y: FY }); SQ('fu:tableCoffee', 19.7, -11.6, Math.PI / 2, [1.3, 0.45, 0.8], { y: FY });
    SQ('fu:cabinetTelevision', 13.55, -11.6, Math.PI / 2, [1.6, 0.62, 0.5], { y: FY }); SQ('fu:televisionModern', 13.55, -11.6, Math.PI / 2, [1.2, null, null], { y: FY + 0.62 });
    SQ('fu:lampSquareFloor', 21.3, -9.75, 0, 1.7, { y: FY }); SQ('fu:pottedPlant', 13.75, -9.75, 0, 1.0, { y: FY });
    SQ('fu:table', 15.8, -19.7, 0, [1.6, 0.75, 1.0], { y: F2 });
    SQ('fu:chair', 15.8, -20.75, 0, 1.0, { y: F2 }); SQ('fu:chair', 15.8, -18.65, Math.PI, 1.0, { y: F2 });
    SQ('fu:loungeSofa', 14.7, -9.95, Math.PI, [1.4, 0.6, 0.5], { y: F2 });
    SQ('fu:bedDouble', 14.2, -21.65, 0, [1.8, 0.7, 2.1], { y: F2 }); SQ('fu:bookcaseOpen', 13.55, -16.5, Math.PI / 2, [0.9, 1.9, 0.5], { y: F2 });
    SQ('fu:rugRound', 17, -14, 0, [2, 0.02, 2], { y: F2 }); SQ('fu:pottedPlant', 21.3, -9.75, 0, 1.0, { y: F2 });
    // Baustelle mit Gerüst
    kblock([32, -38, 46, -30], 's', ['k'], 1, C.concrete, M.concrete, { shop: ['s'], awn: C.awnB });
    kblock([39, -30, 46, -9], 'w', ['f', 'i', 'a'], 0, C.plW, M.plaster, { shop: ['w'], awn: C.awnG });
    S(32, -30, 32.3, -21, 0, 1.1, C.stone, M.stone);
    S(32, -17, 32.3, -9.6, 0, 1.1, C.stone, M.stone);
    S(32.3, -9.9, 36.4, -9.6, 0, 1.1, C.stone, M.stone);
    hide(true);
    S(33, -28.5, 35.5, -22.5, 0, 2.6, C.orange, M.metal);
    S(33.1, -28, 35.4, -24, 2.6, 5.2, C.cBlue, M.metal);
    S(34, -19.5, 36.5, -13.5, 0, 2.6, C.cGreen, M.metal);
    hide(false);
    SQ('zk:Container_Red', 34.25, -25.5, Math.PI / 2, [6, 2.6, 2.5]);
    SQ('zk:Container_Green', 34.25, -26, Math.PI / 2, [4, 2.6, 2.3], { y: 2.6 });
    SQ('zk:Container_Green', 35.25, -16.5, -Math.PI / 2, [6, 2.6, 2.5]);
    // Absperrung an der Einfahrt (Pylonen, Warnleuchten – reine Optik)
    SQ('zk:TrafficCone_1', 32.7, -20.6, 0.3, 0.67); SQ('zk:TrafficCone_2', 32.6, -17.4, 1.2, 0.74); SQ('zk:TrafficCone_1', 33.4, -19.0, 2.0, 0.67);
    SQ('rd:construction_light', 32.15, -21.25, Math.PI / 2, 0.45, { y: 1.1 }); SQ('rd:construction_light', 32.15, -17.25, Math.PI / 2, 0.45, { y: 1.1 });
    SQ('zk:Pallet', 36.2, -11.3, 0.2, [0.9, null, 1.2]); SQ('zk:Pallet_Broken', 36.4, -12.6, 1.3, [0.9, null, 1.2]); SQ('zk:CinderBlock', 35.6, -11.0, 0.5, 0.25, { y: 0.15 });
    crate(33, -12, 34.2, -10.8, 0, 1.1);
    S(37.4, -28, 39, -16, 3.0, 3.2, C.wood, M.wood);
    for (const z of [-28, -22, -16.2]) S(37.4, z, 37.56, z + 0.16, 0, 3.0, C.metal, M.metal);
    hide(true); S(37.4, -28, 37.5, -16.6, 3.2, 4.2, C.metal, M.metal); hide(false);
    // Gerüst: Geländer mit Hand- und Knieleiste, Bordbrett, Querriegel und Planken (nur Optik)
    for (const [y0, y1] of [[4.12, 4.2], [3.62, 3.68]]) SD(37.4, -28, 37.5, -16.6, y0, y1, C.metal, M.metal);
    SD(37.38, -28, 37.42, -16.6, 3.2, 3.35, [0.85, 0.55, 0.15], M.wood);
    for (let z = -28; z <= -16.6; z += 2.85) SD(37.42, z, 37.48, z + 0.06, 3.2, 4.2, C.metal, M.metal);
    for (const y of [1.0, 2.0]) SD(37.42, -28, 37.54, -16.04, y, y + 0.06, C.metal, M.metal);
    for (let z = -27.9; z < -16.1; z += 0.6) SD(37.45, z, 38.98, z + 0.55, 3.2, 3.215, z % 1.2 ? C.wood : [0.62, 0.45, 0.27], M.wood);
    stairs({ x0: 37.6, z0: -16, x1: 39, z1: -11.4, dir: '-z' }, 0, 3.2);

    // ---- Südost-Viertel: Park, Café, Parkplatz
    S(5.5, 11, 22, 22, 0, 0.15, C.grass, M.grass);
    S(6.5, 12, 11, 12.6, 0.15, 1.2, C.hedge, M.grass);
    S(16, 20.4, 21, 21, 0.15, 1.2, C.hedge, M.grass);
    S(19.2, 12.4, 19.8, 16.5, 0.15, 1.2, C.hedge, M.grass);
    for (const p of [[12, 14.5], [15.75, 14.5], [12, 18.25], [15.75, 18.25]]) S(p[0], p[1], p[0] + 0.25, p[1] + 0.25, 0.15, 2.9, C.wood, M.wood);
    S(11.6, 14.1, 16.4, 19.1, 2.9, 3.15, [0.5, 0.3, 0.22], M.roof);
    // Pavillondach in Stufen mit Spitze, Zierblende unter der Traufe, Geländer zwischen den Pfosten
    for (let i = 0; i < 4; i++) { const k = 0.3 + i * 0.5; SD(11.6 + k, 14.1 + k, 16.4 - k, 19.1 - k, 3.15 + i * 0.2, 3.35 + i * 0.2, dk([0.5, 0.3, 0.22], 1 - i * 0.05), M.roof); }
    SD(13.92, 16.52, 14.08, 16.68, 3.95, 4.5, C.dark, M.metal);
    SD(11.65, 14.15, 16.35, 19.05, 2.72, 2.9, C.trim, M.wood);
    for (const [x0, z0, x1, z1] of [[12.25, 14.55, 15.75, 14.67], [12.25, 18.33, 15.75, 18.45], [15.83, 14.75, 15.92, 18.25]]) { SD(x0, z0, x1, z1, 0.95, 1.03, C.trim, M.wood); SD(x0, z0, x1, z1, 0.15, 0.22, C.trim, M.wood); }
    bench(12.35, 15.6, 12.85, 17.6, 0.15, -1);
    tree(8, 15.2, 0.15); tree(19, 13.6, 0.15); tree(19.3, 18.9, 0.15); tree(8.8, 20, 0.15);
    bench(7, 17, 8.8, 17.5, 0.15, 1);
    lamp(11.4, 21.5, 0.15, 1, 0);
    for (const [x, z, r] of [[9, 13.3, 0], [10.4, 13.2, 1.3], [14, 20.4, 2.2], [20.6, 13.6, 0.7], [20.8, 15.6, 2.9], [6.4, 19.5, 1.8]]) SQ(r > 1.5 ? 'nt:Flowers' : 'nt:Plant_1', x, z, r, r > 1.5 ? 0.6 : 0.45, { y: 0.15 });
    house([8, 25, 20, 36], {
      floors: 1, fh: 3.6, c: C.plR, m: M.plaster, floorC: [0.62, 0.55, 0.45],
      open: [
        { s: 'n', a: 13, b: 14.6, y0: 0, y1: 2.4 }, { s: 'n', a: 9, b: 12.2, y0: 0.9, y1: 2.6 }, { s: 'n', a: 15.6, b: 19.2, y0: 0.9, y1: 2.6 },
        { s: 'w', a: 27, b: 29.5, y0: 0.9, y1: 2.6 }, { s: 'w', a: 32, b: 33.4, y0: 0, y1: 2.4 },
        { s: 'e', a: 26.5, b: 29.5, y0: 0.9, y1: 2.6 }, { s: 'e', a: 31, b: 34.5, y0: 0.9, y1: 2.6 },
        { s: 's', a: 10, b: 11.4, y0: 0, y1: 2.4 }, { s: 's', a: 15, b: 17.5, y0: 0.9, y1: 2.6 }
      ]
    });
    for (let x = 8.6, i = 0; x < 19.59; x += 0.55, i++) {
      const c = i % 2 ? [0.95, 0.93, 0.88] : C.awnR, x1 = Math.min(19.6, x + 0.55);
      SD(x, 24.5, x1, 25.0, 2.92, 3.0, c, M.plain); SD(x, 24.0, x1, 24.5, 2.82, 2.9, c, M.plain); SD(x, 23.96, x1, 24.0, 2.62, 2.86, c, M.plain);
    }
    for (const [a, b] of [[9, 12.2], [15.6, 19.2]]) { SD(a, 24.72, b, 25.0, 0.6, 0.88, C.wood, M.wood); for (let x = a + 0.35; x < b - 0.2; x += 0.6) SQ('nt:Flowers', x, 24.86, x * 3.1, 0.38, { y: 0.88 }); }
    hide(true);
    S(15.5, 32, 19.5, 33, 0.05, 1.1, C.wood, M.wood);
    S(10, 27, 11, 28, 0.05, 0.75, C.wood, M.wood);
    S(10, 30, 11, 31, 0.05, 0.75, C.wood, M.wood);
    S(13, 28.6, 14, 29.6, 0.05, 0.75, C.wood, M.wood);
    S(18.6, 34.85, 19.6, 35.7, 0.05, 1.85, C.plW, M.metal);
    hide(false);
    for (const x of [16, 17, 18, 19]) SQ('fu:kitchenBar', x, 32.5, Math.PI, [1.0, 1.05, 1.0], { y: 0.05 });
    SQ('fu:kitchenCoffeeMachine', 18.8, 32.6, Math.PI, 0.42, { y: 1.1 }); SQ('fu:kitchenFridgeLarge', 19.1, 35.27, Math.PI, [1.0, 1.8, 0.8], { y: 0.05 });
    for (const x of [16.2, 17.5, 18.8]) SQ('fu:stoolBar', x, 31.45, 0, 0.75, { y: 0.05 });
    for (const [x, z] of [[10.5, 27.5], [10.5, 30.5], [13.5, 29.1]]) {
      SQ('fu:tableRound', x, z, 0, [1, 0.75, 1], { y: 0.05 });
      SQ('fu:chairCushion', x + 0.85, z, -Math.PI / 2, 0.95, { y: 0.05 }); SQ('fu:chairCushion', x - 0.85, z, Math.PI / 2, 0.95, { y: 0.05 });
    }
    SQ('fu:pottedPlant', 8.75, 25.75, 0, 1.1, { y: 0.05 }); SQ('fu:pottedPlant', 19.25, 25.75, 0, 1.1, { y: 0.05 }); SQ('fu:trashcan', 15.0, 25.7, 0, 0.6, { y: 0.05 });
    S(32, 9, 32.4, 13, 0, 0.8, C.stone, M.stone);
    S(32, 18, 32.4, 24, 0, 0.8, C.stone, M.stone);
    for (const x of [33, 35.6, 38.2, 40.8, 43.4]) { SD(x - 0.06, 9.8, x + 0.06, 14.6, 0, 0.012, C.mark, M.mark); SD(x - 0.06, 18.8, x + 0.06, 23.6, 0, 0.012, C.mark, M.mark); }
    car(34.3, 12.2, false, C.cars[0]); car(39.5, 12.2, false, C.cars[1]); car(44.7, 12.2, false, C.cars[2]);
    car(36.9, 21.2, false, C.cars[3]); car(42.1, 21.2, false, C.cars[4]);
    kblock([32, 26, 46, 38], 'n', ['j'], 2, C.brick, M.brick, { shop: ['n'], awn: C.awnR });

    // ---- Kartenrand als Häuserzeile (Osten + Norden; Westen + Süden durch Spiegelung)
    // Die Kästen bleiben als unsichtbare Wand; davor bzw. dahinter stehen die Kenney-Gebäude.
    hide(true);
    const rnd = seeded(7), facades = [[C.brick, M.brick], [C.plW, M.plaster], [C.concrete, M.concrete], [C.plB, M.plaster], [C.brick2, M.brick], [C.plG, M.plaster]];
    for (let z = -38; z < 38; z += 12.6) {
      const h = 11 + Math.floor(rnd() * 8), f = facades[Math.floor(rnd() * facades.length)], r = [46, z, 48, Math.min(38, z + 12.6)];
      S(r[0], r[1], r[2], r[3], 0, h, f[0], f[1]); SD(r[0] - 0.2, r[1], r[2], r[3], h - 0.45, h - 0.15, C.trim, M.plaster);
      windows(r, h, { sides: ['w'] });
    }
    for (let x = -46; x < 46; x += 11.5) {
      const h = 11 + Math.floor(rnd() * 8), f = facades[Math.floor(rnd() * facades.length)], r = [x, -40, Math.min(46, x + 11.5), -38];
      S(r[0], r[1], r[2], r[3], 0, h, f[0], f[1]); SD(r[0], r[1], r[2], r[3] + 0.2, h - 0.45, h - 0.15, C.trim, M.plaster);
      windows(r, h, { sides: ['s'] });
    }
    // Skyline in der Ferne (nur Optik)
    const sky = [];
    for (let i = 0; i < 22; i++) {
      const a = (i + 0.5) / 22 * Math.PI, rr = 78 + rnd() * 40, w = 10 + rnd() * 14, h = 20 + rnd() * 38;
      const x = Math.cos(a) * rr * 1.15, z = -Math.sin(a) * rr;
      const f = facades[Math.floor(rnd() * 3)];
      SD(x - w / 2, z - w / 2, x + w / 2, z + w / 2, -2, h, f[0].map(v => v * 0.85), M.sky);
      sky.push([x, z, w, h, a]);
    }
    hide(false);
    // Kenney-Häuserzeilen am Rand: Osten (Front nach Westen) und Norden (Front nach Süden)
    const ROW = ['a', 'b', 'd', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'g', 'f', 'i'];
    const rowR = seeded(21);
    function row(front, A0, A1, edge) {
      const list = []; let sum = 0, last = '';
      while (sum * 7.2 < A1 - A0) { let k; do k = ROW[Math.floor(rowR() * ROW.length)]; while (k === last); list.push(k); sum += KD[k][0]; last = k; }
      const sc = (A1 - A0) / sum;
      let a = A0;
      list.forEach((k, i) => {
        const w = KD[k][0] * sc, d = KD[k][2] * sc, mid = a + w / 2;
        if (front === 'w') SP(k, edge + d / 2, mid, RY.w, [sc, sc, sc], (i * 2 + 1) % 3);
        else SP(k, mid, edge - d / 2, RY.s, [sc, sc, sc], i % 3);
        a += w;
      });
    }
    row('w', -38, 38, 46);
    row('s', -46, 46, -38);
    SP('m', 51, -43, RY.s, [7.4, 7.4, 7.4], 2);
    // Skyline aus vereinfachten Kenney-Hochhäusern
    const LD = ['ld-a', 'ld-b', 'ld-c', 'ld-d', 'ld-e', 'ld-f', 'ld-g', 'ld-h', 'ld-i', 'ld-j', 'ld-k', 'ld-l', 'ld-m', 'ld-wide-a', 'ld-wide-b'];
    sky.forEach(([x, z, w, h, a], i) => {
      const k = LD[(i * 7) % LD.length], D3 = KD[k];
      SP(k, x, z, -a + Math.PI / 2, [w / D3[0], h / D3[1], w / D3[2] * (D3[0] > 0.9 ? 0.5 : 1)], i % 3, { far: true, y: -2 });
    });
    [[60, -62, 'skyscraper-b'], [-14, -68, 'skyscraper-d'], [82, -20, 'skyscraper-c'], [30, -74, 'skyscraper-e']].forEach(([x, z, k], i) => SP(k, x, z, RY.s, [8.5, 8.5, 8.5], i % 3, { far: true }));
    // Sonnenschirme auf dem Platz
    S(4.75, 4.15, 4.85, 4.25, 0.15, 2.4, C.dark, M.metal); hide(true); S(4.15, 3.55, 5.45, 4.85, 0.15, 0.95, C.wood, M.wood); hide(false); // Tisch gehört zum Schirm-Modell
    for (const [dx, dz, ry] of [[1.05, 0, -Math.PI / 2], [-1.05, 0, Math.PI / 2], [0, 1.05, Math.PI]]) SQ('fu:chairCushion', 4.8 + dx, 4.2 + dz, ry, 0.95, { y: 0.15 });
    K.hide(true); SD(3.5, 2.9, 6.1, 5.5, 2.2, 2.6, C.awnR, M.plain); K.hide(false);
    SP('parasol-a', 4.8, 4.2, 0.4, [7.5, 6.2, 7.5], 0, { y: 0.15 }, 1);
    const spawnsHalf = [[11.9, -35], [35, -21], [43, -2], [27, -20], [17.5, -14], [12, 31.5], [40, 16.5], [-1.5, -32], [10.5, 17]];
    const spawns = [];
    for (const s of spawnsHalf) { spawns.push([s[0], 2.4, s[1]]); spawns.push([-s[0], 2.4, -s[1]]); }
    const items = [[17.5, 4.4, -20], [-17.5, 4.4, 20], [35.5, 1, -11], [-35.5, 1, 11], [0, 1, -7.5], [0, 1, 7.5]];
    return {
      HX, HZ, spawns, items, point: [0, 0.15, 0, 5.2], sd: { sites: [[-16, -20, 4.5, 'A'], [-27, 14, 4.5, 'B']] }, apick: [[-28.25, 1, -26.25], [28.25, 1, 26.25], [-21.75, 1, -6.25], [21.75, 1, 6.25], [-9.75, 1, -23.25], [9.75, 1, 23.25]],
      env: { sun: [-0.55, 0.6, 0.48], sunCol: [3.3, 2.65, 1.9], ambT: [0.27, 0.33, 0.46], ambB: [0.17, 0.15, 0.13], fog: [0.74, 0.75, 0.79], fogD: 0.0075, skyZ: [0.3, 0.5, 0.82], skyH: [0.86, 0.82, 0.78], sunC: [1, 0.82, 0.58], clouds: 0.5 }
    };
  }

  // ----------------------------------------------------- Karte 3: Schießstand
  // Westseite (x -14..14): klassische Schießbahnen (10/25/50 m) mit Schützentisch bei z = 25.
  // Ostseite (x 14..39): Hüpf-Parkour (z 26..-5) + 4-Raum-Übungshaus (House Clearing, z -6..-32) mit interaktiven Zielen.
  function buildRange(K) {
    const { B, D, Q, hide } = K, HX = 42, HZ = 38, M = MAT;
    const C = { grass: [0.36, 0.52, 0.27], gravel: [0.66, 0.6, 0.5], conc: [0.66, 0.66, 0.64], wall: [0.58, 0.56, 0.52], wood: [0.55, 0.38, 0.22],
      dark: [0.16, 0.17, 0.19], earth: [0.45, 0.36, 0.26], y: [0.95, 0.78, 0.15], o: [0.95, 0.5, 0.12], r: [0.85, 0.18, 0.14], g: [0.22, 0.78, 0.32],
      roof: [0.42, 0.43, 0.45], lamp: [1, 0.9, 0.7], brick: [0.64, 0.46, 0.36], plaster: [0.76, 0.74, 0.68], asph: [0.3, 0.31, 0.33] };
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.grass, M.grass);
    // ---- Klassischer Schießstand (West)
    D(-13, -34, 13, 24.6, 0, 0.02, C.gravel, M.sand);
    B(-13, 24.6, 13, 35, 0, 0.12, C.conc, M.tiles);
    B(-14, -36, -13, 36, 0, 4.5, C.wall, M.concrete);
    B(13, -36, 14, 28.4, 0, 4.5, C.wall, M.concrete);                 // Trennwand mit Durchgang zum Parcours
    B(13, 28.4, 14, 32.6, 3.0, 4.5, C.wall, M.concrete);              // Türsturz Durchgang (z 28.4..32.6)
    B(13, 32.6, 14, 36, 0, 4.5, C.wall, M.concrete);
    D(12.95, 28.2, 14.05, 28.45, 0.12, 3.05, C.o, M.paint); D(12.95, 32.55, 14.05, 32.8, 0.12, 3.05, C.o, M.paint); D(12.95, 28.2, 14.05, 32.8, 2.95, 3.15, C.o, M.paint);
    B(-14, 35, 40, 36, 0, 4.5, C.wall, M.concrete);                   // Südmauer komplett
    B(14, -36, 40, -35, 0, 4.5, C.wall, M.concrete);                  // Nordmauer Ostbereich
    B(39, -36, 40, 36, 0, 4.5, C.wall, M.concrete);                   // Ostmauer
    B(-14, -36, 14, -34, 0, 9, C.earth, M.sand);                      // Kugelfang
    for (let i = 0; i < 5; i++) B(-13, -34 + i * 0.9, 13, -33.1 + i * 0.9, 0, 6 - i * 1.3, C.earth, M.sand);
    B(-13, 24.6, 13, 25.2, 0.12, 1.08, C.wood, M.wood);               // Schützentisch
    for (const x of [-8.7, -4.35, 0, 4.35, 8.7]) B(x - 0.05, 25.2, x + 0.05, 28.2, 0.12, 2.3, C.dark, M.metal);
    B(-13.5, 24.4, 13.5, 35.5, 3.6, 3.9, C.roof, M.concrete);
    for (const x of [-12.8, -6.5, 6.5, 12.8]) B(x - 0.15, 24.45, x + 0.15, 24.75, 0.12, 3.6, C.dark, M.metal);
    for (const x of [-10.9, -6.5, -2.2, 2.2, 6.5, 10.9]) D(x - 0.6, 27, x + 0.6, 27.8, 3.55, 3.6, C.lamp, M.lamp);
    // Entfernungsmarken an den Seitenwänden: gelb 10 m, orange 25 m, rot 50 m
    [[15, C.y], [0, C.o], [-25, C.r]].forEach(([z, c]) => { D(-13, z - 0.3, -12.85, z + 0.3, 0, 4.5, c, M.paint); D(12.85, z - 0.3, 13, z + 0.3, 0, 4.5, c, M.paint); D(-12.9, z - 0.05, 12.9, z + 0.05, 0.02, 0.04, c, M.paint); });
    // Waffentische hinten im Stand
    B(-11, 32.4, -5, 33.4, 0.12, 1.0, C.wood, M.wood); B(5, 32.4, 11, 33.4, 0.12, 1.0, C.wood, M.wood);
    B(-1.2, 32.6, 1.2, 33.6, 0.12, 0.9, C.dark, M.metal);

    // ---- Ostbereich: Start-Zone, Hüpf-Parkour & Übungshaus (House Clearing)
    B(13, 26.8, 39, 35, 0, 0.12, C.conc, M.tiles);                    // Start-Zone (bündig mit Schützenstand)
    D(11.4, 30.15, 17.2, 30.85, 0.12, 0.145, C.o, M.paint);           // Leitlinie vom Schießstand zum Parcours
    D(14, -5.8, 36.2, 26.8, 0, 0.02, C.gravel, M.sand);               // Kiesbett im Parkour
    B(36.2, -35, 39, 26.8, 0, 0.12, C.asph, M.asphalt);               // Rückweg-Korridor vom Ausgang zum Start
    for (let z = -30; z <= 24; z += 6) D(37.35, z, 37.85, z + 2.4, 0.12, 0.145, C.y, M.paint);
    B(35.8, -5.8, 36.2, 26.8, 0, 1.25, C.wood, M.wood);               // Geländer zwischen Parkour und Rückweg

    // Start-Pad & Start-Tor
    D(17.2, 28.4, 20.8, 31.6, 0.12, 0.15, C.y, M.paint);
    B(16.3, 26.5, 16.7, 26.9, 0.12, 3.6, C.dark, M.metal); B(21.3, 26.5, 21.7, 26.9, 0.12, 3.6, C.dark, M.metal);
    B(16.3, 26.5, 21.7, 26.9, 3.2, 3.65, C.o, M.paint);

    // Teil 1: Hüpf-Parkour (Plattformen P0..P7 mit gelben Kantenmarkierungen, Duck-/Slide-Balken & Aufstiegstreppen)
    B(16.6, 23.8, 21.4, 26.6, 0, 0.44, C.conc, M.concrete);           // P0: Anlauf-Podest (Stufe 0,32 m)
    D(16.6, 23.8, 21.4, 24.05, 0.44, 0.46, C.y, M.paint);
    B(17.2, 20.0, 20.8, 22.1, 0, 1.00, C.wood, M.wood);               // P1: Sprung 1 (1,7 m, +0,56 m)
    D(17.2, 20.0, 20.8, 20.22, 1.00, 1.02, C.y, M.paint);
    B(17.4, 15.8, 21.0, 17.9, 0, 1.55, C.conc, M.concrete);           // P2: Sprung 2 (2,1 m, +0,55 m)
    D(20.78, 15.8, 21.0, 17.9, 1.55, 1.57, C.y, M.paint);
    B(23.0, 13.8, 26.8, 16.6, 0, 1.85, C.wood, M.wood);               // P3: Sprung 3 schräg (2,0 m, +0,30 m)
    D(23.0, 13.8, 26.8, 14.02, 1.85, 1.87, C.y, M.paint);
    B(29.8, 11.4, 31.8, 13.2, 0, 1.75, C.conc, M.concrete);           // Podest für Parkour-Ziel #1
    B(23.4, 4.8, 26.6, 11.6, 0, 1.85, C.conc, M.metal);               // P4: Laufsteg (Sprung 4: 2,2 m)
    D(23.4, 11.38, 26.6, 11.6, 1.85, 1.87, C.y, M.paint); D(23.4, 4.8, 26.6, 5.02, 1.85, 1.87, C.y, M.paint);
    // Slide-/Duck-Hindernis auf P4 (Durchgangshöhe 1,45 m – stehend 1,8 m blockiert, geduckt/Slide 1,3 m passt durch)
    B(23.2, 7.8, 23.5, 8.5, 1.85, 4.1, C.dark, M.metal); B(26.5, 7.8, 26.8, 8.5, 1.85, 4.1, C.dark, M.metal);
    B(23.2, 7.8, 26.8, 8.5, 3.30, 4.1, C.r, M.paint);
    D(23.2, 8.48, 26.8, 8.55, 3.30, 3.55, C.y, M.paint); D(23.2, 7.75, 26.8, 7.82, 3.30, 3.55, C.y, M.paint);
    // Sicherheits-Treppe vom Kiesbett auf P4 (vor dem Slide-Balken), falls man herunterfällt
    for (let i = 0; i < 6; i++) B(26.6, 12.6 - i * 0.65, 28.2, 13.25 - i * 0.65, 0, Math.min(1.85, (i + 1) * 0.31), C.wood, M.wood);
    B(26.6, 8.8, 28.2, 9.95, 0, 1.85, C.wood, M.wood);                 // oberes Podest bündig zu P4
    B(18.0, 3.4, 19.8, 5.2, 0, 1.55, C.conc, M.concrete);             // Podest für Parkour-Ziel #2
    B(28.6, 1.8, 32.2, 4.6, 0, 1.50, C.wood, M.wood);                 // P5: Sprung 5 (2,0 m, -0,35 m)
    D(28.6, 1.8, 28.82, 4.6, 1.50, 1.52, C.y, M.paint);
    B(23.8, -2.0, 27.2, 0.4, 0, 1.10, C.conc, M.concrete);            // P6: Sprung 6 (2,0 m, -0,40 m)
    D(23.8, -2.0, 27.2, -1.78, 1.10, 1.12, C.y, M.paint);
    B(21.8, -6.0, 28.4, -3.8, 0, 0.44, C.conc, M.tiles);              // P7: Eingangs-Podest vor dem Übungshaus
    D(23.8, -5.95, 26.2, -4.0, 0.44, 0.46, C.o, M.paint);
    Q('zk:TrafficCone_1', 23.0, -5.1, 0.2, 0.67, { y: 0.44 }); Q('zk:TrafficCone_2', 27.0, -5.1, 1.4, 0.74, { y: 0.44 });
    Q('zk:Pallet', 15.6, 21.0, 0.2, [0.9, null, 1.2]); Q('zk:Pallet', 33.8, 14.5, 1.3, [0.9, null, 1.2]);
    Q('zk:PlasticBarrier', 15.5, 9.0, 1.57, 0.65); Q('zk:PlasticBarrier', 34.4, 7.0, 1.57, 0.65);

    // Teil 2: Übungshaus – House Clearing / CQB Killhouse (x 16..36, z -32..-6, 4 taktische Räume)
    const H = 3.5;
    B(16, -32, 36, -6, 0, 0.06, C.conc, M.tiles);                     // Hausboden
    // Außenwände (Ziegel)
    B(16, -6.0, 23.8, -5.7, 0, H, C.brick, M.brick);                  // Süd links
    B(26.2, -6.0, 36, -5.7, 0, H, C.brick, M.brick);                  // Süd rechts
    B(23.8, -6.0, 26.2, -5.7, 2.5, H, C.brick, M.brick);              // Eingangssturz
    D(23.75, -6.04, 23.9, -5.66, 0.06, 2.55, C.o, M.paint); D(26.1, -6.04, 26.25, -5.66, 0.06, 2.55, C.o, M.paint); D(23.75, -6.04, 26.25, -5.66, 2.45, 2.6, C.o, M.paint);
    B(16, -32, 16.3, -5.7, 0, H, C.brick, M.brick);                   // West
    B(16, -32, 36, -31.7, 0, H, C.brick, M.brick);                    // Nord
    B(35.7, -32, 36, -29.2, 0, H, C.brick, M.brick);                  // Ost Nord
    B(35.7, -26.8, 36, -5.7, 0, H, C.brick, M.brick);                 // Ost Süd
    B(35.7, -29.2, 36, -26.8, 2.5, H, C.brick, M.brick);              // Ausgangssturz
    D(35.66, -29.25, 36.04, -29.1, 0.06, 2.55, C.g, M.paint); D(35.66, -26.9, 36.04, -26.75, 0.06, 2.55, C.g, M.paint); D(35.66, -29.25, 36.04, -26.75, 2.45, 2.6, C.g, M.paint);
    // Innenwände: Raum 1 (Eingang) -> Raum 2 (Wohnzimmer) -> Raum 3 (Küche/Flur) -> Raum 4 (Zielraum)
    B(16.3, -14.15, 26.15, -13.85, 0, H, C.plaster, M.plaster);       // Trennwand R1 / R3
    B(26.0, -9.2, 26.3, -6.0, 0, H, C.plaster, M.plaster);            // R1 / R2 Süd
    B(26.0, -11.4, 26.3, -9.2, 2.5, H, C.plaster, M.plaster);         // Tür R1 -> R2
    B(26.0, -16.8, 26.3, -11.4, 0, H, C.plaster, M.plaster);          // Mittelstück R1-R3 / R2
    B(26.0, -19.0, 26.3, -16.8, 2.5, H, C.plaster, M.plaster);        // Tür R2 -> R3
    B(26.0, -24.0, 26.3, -19.0, 0, H, C.plaster, M.plaster);          // Nordstück R3 / R2
    // Wand zu Raum 4 (mit Fenster in R3 und Durchgang x 23.0..25.4)
    B(16.3, -24.15, 18.2, -23.85, 0, H, C.plaster, M.plaster);
    B(18.2, -24.15, 20.8, -23.85, 0, 1.05, C.plaster, M.plaster);     // Fensterbrüstung R3 -> R4
    B(18.2, -24.15, 20.8, -23.85, 2.35, H, C.plaster, M.plaster);     // Fenstersturz
    B(20.8, -24.15, 23.0, -23.85, 0, H, C.plaster, M.plaster);
    B(23.0, -24.15, 25.4, -23.85, 2.5, H, C.plaster, M.plaster);      // Tür R3 -> R4
    B(25.4, -24.15, 35.7, -23.85, 0, H, C.plaster, M.plaster);        // Wand R2 / R4
    // Offene Dachbalken (Übungshaus-Optik + Sonnenlicht in den Räumen)
    for (let z = -30; z <= -7.5; z += 4.5) D(16, z - 0.14, 36, z + 0.14, H, H + 0.25, C.wood, M.wood);

    // Einrichtung & Deckung im Übungshaus
    // Raum 1 (Eingangshalle)
    B(20.2, -10.8, 22.0, -9.8, 0.06, 1.05, C.wood, M.wood);
    Q('fu:pottedPlant', 25.2, -6.6, 0.3, 0.85, { y: 0.06 });
    Q('fu:cardboardBoxClosed', 22.8, -13.2, 0.4, 0.52, { y: 0.06 });
    // Raum 2 (Wohnzimmer)
    B(29.8, -14.8, 33.4, -14.5, 0.06, 1.25, C.wood, M.wood);          // halbhohe Trennwand
    hide(true); B(33.9, -11.4, 35.2, -9.3, 0.06, 0.85, C.wood, M.wood); B(32.2, -10.8, 33.1, -9.7, 0.06, 0.5, C.wood, M.wood); hide(false);
    Q('fu:loungeSofa', 34.55, -10.35, -Math.PI / 2, [2.0, 0.85, 1.1], { y: 0.06 });
    Q('fu:tableCoffee', 32.65, -10.25, 0, [0.9, 0.48, 1.1], { y: 0.06 });
    B(27.0, -21.2, 28.4, -19.8, 0.06, 1.05, C.wood, M.wood);
    Q('fu:bookcaseOpen', 35.1, -18.8, -Math.PI / 2, [1.2, 1.8, 0.5], { y: 0.06 });
    // Raum 3 (Küche / Flur)
    B(19.6, -19.2, 20.6, -16.2, 0.06, 1.05, C.conc, M.concrete);      // Theke
    Q('fu:cardboardBoxOpen', 20.1, -16.8, 0.9, 0.48, { y: 1.05 });
    hide(true); B(16.7, -15.3, 17.4, -14.6, 0.06, 1.11, C.dark, M.metal); hide(false);
    Q('zk:Barrel', 17.05, -14.95, 0.4, [0.7, 1.05, 0.7], { y: 0.06 });
    // Raum 4 (Zielraum & Finish)
    B(25.2, -28.6, 27.4, -27.8, 0.06, 1.05, C.wood, M.wood);
    hide(true); B(20.6, -28.0, 21.3, -27.3, 0.06, 1.11, C.dark, M.metal); hide(false);
    Q('zk:Barrel', 20.95, -27.65, 1.2, [0.7, 1.05, 0.7], { y: 0.06 });
    Q('fu:cardboardBoxClosed', 26.3, -28.2, 0.2, 0.48, { y: 1.05 });
    D(32.0, -29.8, 35.2, -26.2, 0.06, 0.10, C.g, M.paint);            // ZIEL-Feld im Endraum

    // Wald rund um das gesamte Gelände (Kulisse außerhalb der Mauern)
    D(-70, -75, -15, 70, -1, 0, C.grass, M.grass); D(41, -75, 75, 70, -1, 0, C.grass, M.grass);
    D(-15, -75, 41, -37, -1, 0, C.grass, M.grass); D(-15, 37, 41, 70, -1, 0, C.grass, M.grass);
    const fr = seeded(5), FT = [['nt:CommonTree_3', 6.5], ['nt:PineTree_1', 7], ['nt:BirchTree_2', 7.5], ['nt:PineTree_2', 8], ['nt:CommonTree_4', 6]];
    for (let i = 0; i < 42; i++) {
      const side = i % 3, t = FT[i % FT.length], k = fr();
      const x = side === 2 ? -14 + k * 54 : (side ? 43 + fr() * 14 : -17 - fr() * 14), z = side === 2 ? -40 - fr() * 12 : -34 + k * 72;
      Q(t[0], x, z, fr() * 6, t[1] * (0.85 + fr() * 0.3), { org: true, far: true });
    }
    const spawns = [[-6.5, 1, 29.5], [0, 1, 29.5], [6.5, 1, 29.5], [-2.2, 1, 30.5], [2.2, 1, 30.5]];
    // Interaktiver Parkour & House-Clearing-Parcours (Zonen 0..4 schalten Ziele fortschreitend hoch)
    const course = {
      start: [19.0, 0.12, 30.0],
      finish: [33.6, 0.06, -28.0],
      finishR: 2.3,
      targets: [
        // Zone 0: Parkour (sofort beim Start aktiv)
        { x: 30.8, y: 1.75, z: 12.3, yaw: -1.1, zone: 0, kind: 'hostile' },
        { x: 18.9, y: 1.55, z: 4.3,  yaw:  1.1, zone: 0, kind: 'hostile' },
        { x: 20.0, y: 0.06, z: -4.8, yaw:  0.8, zone: 0, kind: 'hostile' },
        // Zone 1: Raum 1 (Eingangshalle)
        { x: 17.5, y: 0.06, z: -8.2,  yaw:  1.57, zone: 1, kind: 'hostile' },
        { x: 20.8, y: 0.06, z: -12.4, yaw:  0.15, zone: 1, kind: 'hostile' },
        { x: 17.6, y: 0.06, z: -12.5, yaw:  0.75, zone: 1, kind: 'civil' },
        // Zone 2: Raum 2 (Wohnzimmer)
        { x: 34.4, y: 0.06, z: -7.5,  yaw: -1.35, zone: 2, kind: 'hostile' },
        { x: 31.6, y: 0.06, z: -16.0, yaw:  0.0,  zone: 2, kind: 'hostile' },
        { x: 34.0, y: 0.06, z: -22.2, yaw: -0.65, zone: 2, kind: 'hostile' },
        // Zone 3: Raum 3 (Küche / Flur)
        { x: 18.2, y: 0.06, z: -17.6, yaw:  1.57, zone: 3, kind: 'hostile' },
        { x: 17.8, y: 0.06, z: -22.2, yaw:  1.2,  zone: 3, kind: 'hostile' },
        { x: 21.8, y: 0.06, z: -22.5, yaw:  0.3,  zone: 3, kind: 'civil' },
        // Zone 4: Raum 4 (Zielraum)
        { x: 18.6, y: 0.06, z: -29.8, yaw:  1.25, zone: 4, kind: 'hostile' },
        { x: 26.4, y: 0.06, z: -30.2, yaw:  0.0,  zone: 4, kind: 'hostile' },
        { x: 31.2, y: 0.06, z: -25.8, yaw: -1.25, zone: 4, kind: 'hostile' }
      ]
    };
    return { HX, HZ, spawns, items: [], range: { line: 25, targets: [[-7, 15], [0, 15], [7, 15], [-7, 0], [0, 0], [7, 0], [-7, -25], [0, -25], [7, -25]], course },
      env: { sun: [-0.4, 0.75, 0.5], sunCol: [3.3, 2.85, 2.2], ambT: [0.3, 0.36, 0.48], ambB: [0.2, 0.19, 0.15], fog: [0.78, 0.82, 0.86], fogD: 0.006, skyZ: [0.28, 0.5, 0.84], skyH: [0.86, 0.85, 0.82], sunC: [1, 0.88, 0.66], clouds: 0.4 } };
  }

  // -------------------------------------------- Karte 4: Tankstelle (Zombies)
  function buildTanke(K) {
    const { B, D, P, Q, hide } = K, HX = 34, HZ = 26, M = MAT;
    const C = { asph: [0.24, 0.24, 0.26], grass: [0.27, 0.36, 0.2], walk: [0.5, 0.49, 0.46], wall: [0.82, 0.8, 0.74], red: [0.72, 0.14, 0.12], white: [0.9, 0.9, 0.88],
      glass: [0.16, 0.22, 0.28], dark: [0.13, 0.13, 0.15], metal: [0.4, 0.42, 0.45], fence: [0.5, 0.52, 0.55], wood: [0.5, 0.36, 0.22], sand: [0.6, 0.53, 0.38],
      rust: [0.45, 0.25, 0.14], lamp: [1, 0.86, 0.6], mark: [0.85, 0.82, 0.6], tree: [0.2, 0.3, 0.16], trunk: [0.3, 0.22, 0.15], barrel: [0.25, 0.42, 0.3] };
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.grass, M.grass);
    B(-31, -23, 31, 23, 0, 0.03, C.asph, M.asphalt);
    // Zaun mit Lücken (dort kommen die Zombies herein)
    const gaps = { n: [-20, 10], s: [0, 18], w: [-10, 14], e: [-18, 0] };
    const fence = (axis, c, a0, a1, gs) => {
      let a = a0; const cuts = gs.map(g => [g - 1.6, g + 1.6]).sort((x, y) => x[0] - y[0]);
      for (const [g0, g1] of cuts.concat([[a1, a1]])) { if (g0 > a) { if (axis === 'x') B(a, c - 0.06, g0, c + 0.06, 0, 2.3, C.fence, M.metal); else B(c - 0.06, a, c + 0.06, g0, 0, 2.3, C.fence, M.metal); } a = Math.max(a, g1); }
    };
    fence('x', -23, -31, 31, gaps.n); fence('x', 23, -31, 31, gaps.s); fence('z', -31, -23, 23, gaps.w); fence('z', 31, -23, 23, gaps.e);
    for (let x = -31; x <= 31; x += 3.1) { D(x - 0.06, -23.1, x + 0.06, -22.9, 0, 2.5, C.metal, M.metal); D(x - 0.06, 22.9, x + 0.06, 23.1, 0, 2.5, C.metal, M.metal); }
    // Straße mit Markierung
    D(-31, 9.5, 31, 16.5, 0.03, 0.05, [0.2, 0.2, 0.22], M.asphalt);
    for (let x = -30; x < 30; x += 4) D(x, 12.9, x + 2, 13.1, 0.05, 0.06, C.mark, M.mark);
    // Tankstellen-Shop (begehbar, Tür vorne, Fenster mit Brüstung)
    const sx0 = -16, sx1 = -3, sz0 = -18, sz1 = -9, h = 3.4, t = 0.3;
    B(sx0, sz0, sx1, sz0 + t, 0, h, C.wall, M.plaster);
    B(sx0, sz0, sx0 + t, sz1, 0, h, C.wall, M.plaster); B(sx1 - t, sz0, sx1, sz1, 0, h, C.wall, M.plaster);
    B(sx0, sz1 - t, -12.5, sz1, 0, h, C.wall, M.plaster); B(-9, sz1 - t, -7.5, sz1, 0, h, C.wall, M.plaster); B(-4.8, sz1 - t, sx1, sz1, 0, h, C.wall, M.plaster);
    B(-12.5, sz1 - t, -9, sz1, 0, 1.0, C.wall, M.plaster); B(-12.5, sz1 - t, -9, sz1, 2.6, h, C.wall, M.plaster); D(-12.5, sz1 - 0.2, -9, sz1 - 0.1, 1.0, 2.6, C.glass, M.glass);
    B(-7.5, sz1 - t, -4.8, sz1, 2.4, h, C.wall, M.plaster);                 // Eingang (Tür offen)
    B(sx1 - t, -15, sx1, -12, 0, 1.0, C.wall, M.plaster);                 // Seitenfenster: Brüstung
    B(sx0 - 0.3, sz0 - 0.3, sx1 + 0.3, sz1 + 0.3, h, h + 0.35, C.red, M.paint);
    B(sx0 + 0.3, sz0 + 0.3, sx1 - 0.3, sz1 - 0.3, 0, 0.06, [0.6, 0.6, 0.58], M.tiles);
    B(-14.5, -16.5, -11, -15.6, 0.06, 1.05, C.red, M.paint);                // Theke
    for (const x of [-9.5, -6.5]) B(x - 0.4, -16.8, x + 0.4, -13.2, 0.06, 1.9, C.metal, M.metal); // Regale
    // Einrichtung: Kühlschränke an der Ostwand, Kasse, Kartons auf den Regalen
    hide(true); B(-4.12, -17.7, -3.3, -15.6, 0.06, 1.86, C.white, M.metal); hide(false);
    Q('fu:kitchenFridgeLarge', -3.71, -17.18, -Math.PI / 2, [1.04, 1.8, 0.82], { y: 0.06 }); Q('fu:kitchenFridgeLarge', -3.71, -16.13, -Math.PI / 2, [1.04, 1.8, 0.82], { y: 0.06 });
    Q('fu:computerScreen', -12.2, -16.05, Math.PI, 0.45, { y: 1.05 }); Q('fu:kitchenCoffeeMachine', -14.0, -16.1, Math.PI, 0.4, { y: 1.05 });
    for (const [x, z, r] of [[-9.5, -16.2, 0.2], [-9.5, -14.6, 1.6], [-6.5, -15.4, 2.6], [-6.5, -13.7, 0.9]]) Q(r > 1 ? 'fu:cardboardBoxOpen' : 'fu:cardboardBoxClosed', x, z, r, 0.45, { y: 1.9 });
    Q('fu:trashcan', -8.0, -10.0, 0, 0.6, { y: 0.06 }); Q('fu:cardboardBoxClosed', -15.2, -10.0, 0.7, 0.5, { y: 0.06 });
    Q('zk:Blood_2', -10.5, -12.5, 1.1, [null, null, 1.4], { y: 0.065 });
    // Zapfsäulen mit Dach
    for (const [x, z] of [[3, -6], [15, -6], [3, 4], [15, 4]]) B(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, 4.6, C.white, M.paint);
    B(1.5, -7.5, 16.5, 5.5, 4.6, 5.1, C.white, M.paint); B(1.4, -7.6, 16.6, 5.6, 5.1, 5.6, C.red, M.paint);
    for (const z of [-3.5, 1.5]) { B(4.5, z - 0.7, 13.5, z + 0.7, 0, 0.25, C.walk, M.concrete); for (const x of [6.5, 11.5]) B(x - 0.4, z - 0.3, x + 0.4, z + 0.3, 0.25, 1.75, C.red, M.paint); }
    for (const x of [3, 9, 15]) D(x - 1.2, -1.2, x + 1.2, -0.6, 4.55, 4.6, C.lamp, M.lamp);
    // Wracks, Sandsäcke, Fässer, Container
    const car = (x, z, c, rot, m, ry, top) => {
      hide(true);
      const L = rot ? [0.95, 2.1] : [2.1, 0.95]; B(x - L[0], z - L[1], x + L[0], z + L[1], 0.3, 0.95, c, M.paint); const T = rot ? [0.85, 1.1] : [1.1, 0.85]; B(x - T[0], z - T[1], x + T[0], z + T[1], 0.95, top || 1.45, C.glass, M.glass);
      hide(false);
      Q(m, x, z, (rot ? 0 : Math.PI / 2) + (ry || 0), [2.0, null, 4.4]);
    };
    car(-22, 4, C.rust, false, 'zv:Vehicle_Pickup', 0.06); car(-4, 13, [0.6, 0.55, 0.2], false, 'zv:Vehicle_Pickup', Math.PI + 0.1); car(24, 14, C.rust, false, 'zv:Vehicle_Truck', -0.04, 2.3);
    Q('zk:Wheel', -19.3, 5.6, 0.3, 0.2); Q('zk:Wheel', 26.6, 15.9, 1.1, 0.2);
    hide(true); B(-27, -19, -21, -16.6, 0, 2.6, [0.2, 0.36, 0.5], M.metal); hide(false);                     // Container
    Q('zk:Container_Green', -24, -17.8, 0, [6, 2.6, 2.4]);
    Q('zk:Pallet', -20.2, -16.0, 0.3, [0.9, null, 1.2]); Q('zk:Pallet', -20.2, -16.0, 0.5, [0.9, null, 1.2], { y: 0.14 }); Q('zk:Pallet_Broken', -27.8, -15.5, 1.2, [0.9, null, 1.2]);
    for (const [x, z] of [[-5.5, -6.5], [-2.5, -6.5]]) B(x - 1.2, z - 0.4, x + 1.2, z + 0.4, 0, 1.0, C.sand, M.sand); // Sandsäcke vor dem Shop
    B(-17.5, -7, -15.5, -6.2, 0, 1.0, C.sand, M.sand); B(18, 8, 20.4, 8.8, 0, 1.0, C.sand, M.sand); B(-18, 18, -15.6, 18.8, 0, 1.0, C.sand, M.sand);
    hide(true); for (const [x, z] of [[18.6, -1], [19.4, -0.2], [-20, 9], [8, 19], [27, -6], [-26, -6]]) B(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 0, 1.05, C.barrel, M.metal); hide(false);
    [[18.6, -1], [19.4, -0.2], [-20, 9], [8, 19], [27, -6], [-26, -6]].forEach(([x, z], i) => Q('zk:Barrel', x, z, i * 1.3, [0.7, 1.05, 0.7]));
    // Straßensperre, Pylonen, Müll, Blut
    hide(true); B(6.22, 10.06, 7.78, 10.94, 0, 1.1, C.white, M.paint); B(-12.78, 15.06, -11.22, 15.94, 0, 1.1, C.white, M.paint); hide(false);
    Q('zk:TrafficBarrier_1', 7, 10.5, 0, [1.56, 1.1, 0.88]); Q('zk:TrafficBarrier_1', -12, 15.5, Math.PI, [1.56, 1.1, 0.88]);
    for (const [x, z, r, k] of [[9.2, 10.4, 0.3, 1], [10.1, 11.2, 1.6, 2], [-14.1, 15.1, 0.8, 1], [-1.2, 11.6, 2.3, 2], [15.6, -6.6, 0.5, 1]]) Q('zk:TrafficCone_' + k, x, z, r, k === 1 ? 0.67 : 0.74);
    Q('zk:PlasticBarrier', 0.2, -7.4, 0.1, 0.6); Q('zk:PlasticBarrier', 17.6, 2.2, 1.5, 0.6);
    for (const [x, z, r] of [[-15.6, -8.2, 0.2], [-15.0, -7.9, 1.4], [-2.6, -8.4, 2.6], [-26.5, -15.6, 0.8], [5.2, 17.6, 2.0]]) Q('zk:TrashBag_1', x, z, r, 0.55);
    for (const [x, z, r, k] of [[-6.2, -3.5, 0.4, 1], [10.5, 2.0, 2.2, 3], [-21.5, 1.2, 1.4, 2], [20.5, 18.2, 0.2, 3], [-0.5, 19.6, 1.0, 1]]) Q('zk:Blood_' + k, x, z, r, k === 1 ? [3.0, null, null] : [1.6, null, null], { y: k === 1 || x > 15 || z > 9 ? 0.06 : 0.035 });
    hide(true); B(-0.85, 7.8, -0.45, 8.2, 0, 0.8, C.red, M.paint); hide(false); Q('zk:FireHydrant', -0.65, 8, 0, 0.77);
    B(6, 18, 12, 20.5, 0, 1.2, C.wood, M.wood); B(-26, 10, -23, 13, 0, 1.4, C.wood, M.wood);
    // Laternen
    for (const [x, z] of [[-24, 8], [-10, 8], [6, 8], [22, 8], [-24, -21], [26, 20]]) {
      B(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0, 5.2, C.dark, M.metal);
      const dz = z > 15 ? -1 : 1;
      hide(true); D(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 5.0, 5.2, C.lamp, M.lamp); hide(false);
      Q('zk:StreetLights', x, z, dz > 0 ? 0 : Math.PI, 5.6, { org: true });
    }
    // Bäume außerhalb des Zauns
    const TT = [['nt:PineTree_1', 4.8], ['nt:CommonTree_Dead_2', 5.2], ['nt:PineTree_2', 5.6], ['nt:BirchTree_Dead_1', 4.6]];
    [[-33, -20], [-33, 0], [33, -10], [33, 8], [-12, 25], [14, -25], [26, 25], [-26, -25]].forEach(([x, z], i) => {
      hide(true); D(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 2.4, C.trunk, M.wood); D(x - 1.3, z - 1.3, x + 1.3, z + 1.3, 2.2, 4.4, C.tree, M.grass); hide(false);
      Q(TT[i % 4][0], x, z, i * 1.9, TT[i % 4][1], { org: true });
    });
    for (const [x, z, r] of [[-33.2, -14, 0.5], [32.8, 16, 2.1], [-4, 25.2, 1.2], [20, -25.4, 2.8], [-33.4, 20, 0.2]]) Q(r > 1.5 ? 'nt:Bush_2' : 'nt:Bush_1', x, z, r, 1.1);
    for (const [x, z, r] of [[-32.6, 6, 0.4], [33.4, -3, 1.7], [4, -25.6, 2.4]]) Q('nt:TreeStump', x, z, r, 0.55);
    Q('nt:WoodLog', -29.5, 25, 0.3, 0.7); Q('nt:Rock_Moss_2', 30.5, -25.3, 0.8, 0.7);
    // Wasserturm draußen in der Ecke
    hide(true); B(31.8, 20.7, 34.4, 23.3, 0, 9.4, C.rust, M.metal); hide(false);
    Q('zk:WaterTower', 33.1, 22, 0.4, 9.4);
    // Kulisse: Kenney-Häuser und Skyline hinter dem Zaun
    P('k', -14, -32, 0, [6, 6, 6], 2); P('a', 6, -31, 0, [7, 7, 7], 1); P('f', 22, -31.5, 0, [7, 7, 7], 0);
    P('j', 12, 33, Math.PI, [6.5, 6.5, 6.5], 0); P('i', -16, 33, Math.PI, [7, 7, 7], 2);
    [[-80, -60, 'ld-b'], [-40, -85, 'ld-e'], [10, -90, 'ld-h'], [60, -75, 'ld-a'], [90, -20, 'ld-m'], [85, 45, 'ld-c'], [30, 90, 'ld-wide-a'], [-50, 80, 'ld-k'], [-95, 20, 'ld-f']].forEach(([x, z, k], i) =>
      P(k, x, z, Math.atan2(x, z), [20, 18 + (i % 3) * 6, 20], i % 3, { far: true, y: -2 }));
    // Werkstatt im Südosten: großes offenes Rolltor nach Norden, Hebebühne mit Auto, Werkbank, Reifen – und die Wunderkiste
    {
      const x0 = 18, x1 = 28, z0 = -22, z1 = -12.5, wh = 4.2, tk = 0.3, wc = [0.55, 0.56, 0.58];
      B(x0, z0, x1, z0 + tk, 0, wh, wc, M.concrete); B(x0, z0, x0 + tk, z1, 0, wh, wc, M.concrete); B(x1 - tk, z0, x1, z1, 0, wh, wc, M.concrete);
      B(x1 - tk, -19, x1, -16.5, 0, 1.0, wc, M.concrete); B(x1 - tk, -16.5, x1, -15, 2.6, wh, wc, M.concrete); // Fenster nach Osten (Lücke 1,0–2,6 m)
      B(x0, z1 - tk, 19.5, z1, 0, wh, wc, M.concrete); B(26.5, z1 - tk, x1, z1, 0, wh, wc, M.concrete); B(19.5, z1 - tk, 26.5, z1, 3.4, wh, wc, M.concrete); // Rolltor offen
      D(19.5, z1 - 0.32, 26.5, z1 - 0.28, 3.4, 3.8, [0.35, 0.37, 0.4], M.metal);
      B(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, wh, wh + 0.3, [0.3, 0.32, 0.34], M.metal);
      B(x0 + tk, z0 + tk, x1 - tk, z1 - tk, 0, 0.05, [0.42, 0.42, 0.4], M.concrete);
      D(20.5, z1 + 0.05, 25.5, z1 + 0.35, wh - 0.4, wh - 0.1, [0.9, 0.75, 0.15], M.paint); // Schild über dem Tor
      // Hebebühne mit Auto
      for (const x of [21.2, 25.8]) B(x - 0.2, -20.8, x + 0.2, -20.4, 0, 2.6, [0.75, 0.15, 0.12], M.paint);
      B(21.4, -20.6, 25.6, -15.4, 1.5, 1.6, [0.3, 0.3, 0.32], M.metal);
      hide(true); B(22.6, -20.2, 24.4, -15.8, 1.6, 2.9, [0.25, 0.3, 0.45], M.paint); hide(false);
      Q('zv:Vehicle_Sports', 23.5, -18, 0, [1.8, null, 4.2], { y: 1.6 });
      B(x0 + 0.3, -21.7, x0 + 1.1, -16, 0, 0.95, [0.45, 0.32, 0.2], M.wood);  // Werkbank
      Q('zk:Pallet', 27, -13.6, 0.4, [0.9, null, 1.2]);
      hide(true); B(26.6, -21.6, 27.6, -20.3, 0, 1.1, C.dark, M.metal); hide(false); Q('zk:Wheels_Stack', 27.1, -20.9, 0.8, 0.9);
      // Wunderkiste (E: 950 Coins für eine zufällige Waffe)
      B(18.4, -15.4, 19.4, -13.4, 0, 0.85, [0.28, 0.17, 0.08], M.wood);
      D(18.38, -15.42, 19.42, -13.38, 0.85, 0.95, [0.22, 0.13, 0.06], M.wood);
      for (const z of [-14.9, -13.9]) D(19.41, z - 0.18, 19.45, z + 0.18, 0.25, 0.65, [0.3, 0.75, 1], M.lamp);
    }
    const spawns = [[-6, 1, -12], [-11, 1, -12], [-4, 1, -4], [9, 1, -1], [9, 1, 2], [-8, 1, 2]];
    // Barrikaden in den Zaunlücken: Zombies müssen sie erst einreißen, Spieler nageln sie mit E wieder zu
    const zbars = [];
    for (const x of gaps.n) zbars.push({ p: [x, -23], ax: 'x' }); for (const x of gaps.s) zbars.push({ p: [x, 23], ax: 'x' });
    for (const z of gaps.w) zbars.push({ p: [-31, z], ax: 'z' }); for (const z of gaps.e) zbars.push({ p: [31, z], ax: 'z' });
    const zsp = [[-20, -25.5], [10, -25.5], [0, 25.5], [18, 25.5], [-33.5, -10], [-33.5, 14], [33.5, -18], [33.5, 0]];
    return { HX, HZ, spawns, items: [], zspawns: zsp, zbars, zbox: [18.9, -14.4],
      env: { sun: [0.75, 0.22, -0.45], sunCol: [2.3, 1.25, 0.75], ambT: [0.2, 0.2, 0.33], ambB: [0.12, 0.1, 0.12], fog: [0.27, 0.23, 0.3], fogD: 0.02, skyZ: [0.12, 0.13, 0.3], skyH: [0.62, 0.36, 0.3], sunC: [1, 0.55, 0.3], clouds: 0.55 } };
  }

  // ------------------------------------------- V-22 Osprey (Modell bf:V22 aus tools/v22.py)
  // Begehbares Flugzeug in Originalgröße, Bug nach +z, y = Boden. Laderampe hinten, Seitentüren hinter dem Cockpit, Durchgang ins Cockpit.
  // Kollision in den Maßen von tools/v22.py: a = nach hinten, b = nach links (gespiegelt), h = Höhe über der Rumpflinie (Boden -1.98).
  // Liefert die beiden Bord-Miniguns als Einträge für vehicles. Platzbedarf: 24,5 m breit, 19,5 m lang.
  // OSPREY.boxes: dieselben Maße im Fahrzeugraum (Bug = -z, rechts = +x, y = 0 am Boden) für die geparkte und die fliegende Fassung.
  // nac = Gondeln (nur bei senkrechten Rotoren). bench = zwölf Sitzplätze für Trupps, gun = Plätze der Miniguns [x, y, z, Blickrichtung]
  const OSPREY = (() => {
    const boxes = [], FL = -1.21; let nac = 0;
    const box = (a0, a1, b0, b1, h0, h1) => { const q = { x0: -b1, x1: -b0, z0: a0 - 6.9, z1: a1 - 6.9, y0: h0 + 1.98, y1: h1 + 1.98, c: [0.5, 0.53, 0.56], m: MAT.metal }; if (nac) q.nac = 1; boxes.push(q); };
    const two = (a0, a1, b0, b1, h0, h1) => { box(a0, a1, b0, b1, h0, h1); box(a0, a1, -b1, -b0, h0, h1); };
    // Boden, Bug, Pult, Cockpitwände (über der Brüstung offen: durch die Scheiben kann man schauen und schießen)
    box(-0.35, 10.72, -1.6, 1.6, -1.5, FL); box(-1.4, -0.9, -0.6, 0.6, -1.3, -0.6); box(-0.9, -0.35, -1.05, 1.05, -1.4, -0.25);
    box(-0.35, 0.1, -1.2, 1.2, FL, -0.12); two(-0.35, 0.4, 1.24, 1.44, -1.5, -0.12); two(0.4, 2.3, 1.47, 1.67, -1.5, -0.1);
    two(0.5, 1.08, 0.33, 0.87, FL, 0.3); box(0.1, 0.95, -0.17, 0.17, FL, -0.7);
    // Schott mit Durchgang, Wände mit Tür und MG-Fenster
    two(1.92, 2.0, 0.5, 1.5, FL, 1.05); box(1.92, 2.0, -0.5, 0.5, 0.76, 1.05);
    two(2.0, 2.3, 1.47, 1.67, -0.1, 1.05); two(2.3, 3.45, 1.47, 1.67, 0.7, 1.05); two(3.45, 3.8, 1.47, 1.67, FL, 1.05);
    two(3.8, 5.0, 1.47, 1.67, FL, -0.1); two(3.8, 5.0, 1.47, 1.67, 0.72, 1.2); two(5.0, 10.72, 1.47, 1.67, -1.5, 1.4);
    two(5.5, 10.9, 1.67, 2.45, -1.5, -0.35); two(10.72, 11.8, 1.2, 1.64, -1.1, 1.05); two(11.8, 12.98, 1.2, 1.6, -0.62, 1.05); two(12.98, 14.0, 1.2, 1.55, -0.05, 1.05); two(14.0, 14.9, 1.2, 1.55, 0.3, 1.05);
    // Dach, Flügel, Leitwerk
    box(0.3, 1.0, -1.15, 1.15, 0.9, 1.0); box(1.0, 4.4, -1.3, 1.3, 1.05, 1.25); box(4.4, 5.5, -1.5, 1.5, 1.05, 1.9); box(5.5, 9.0, -1.5, 1.5, 1.05, 2.4); box(9.0, 14.9, -1.35, 1.35, 1.05, 1.35);
    two(5.3, 7.9, 1.5, 6.5, 1.85, 2.5); box(14.9, 17.65, -1.5, 1.5, 0.75, 1.35); two(15.35, 17.65, 1.5, 2.7, 1.02, 1.38); two(15.6, 17.65, 2.64, 2.9, 0.4, 3.9);
    // Gondeln, Fahrwerk, Trittstufen
    nac = 1; two(5.5, 7.3, 6.5, 7.85, 0, 4.0); two(6.3, 7.3, 6.6, 7.6, 4.0, 4.9); nac = 0;
    two(8.46, 9.26, 1.52, 2.24, -1.98, -1.5); box(-0.7, -0.15, -0.28, 0.28, -1.98, -1.4); two(2.35, 3.41, 1.67, 2.13, -1.73, -1.64);
    // Sitzbänke (Kante niedrig genug zum Draufsteigen), Munitionskisten
    two(5.32, 9.53, 1.02, 1.47, FL, FL + 0.44); two(5.05, 5.32, 1.0, 1.47, FL, FL + 0.5);
    // Laderampe als flache Stufen
    for (let i = 0; i < 8; i++) { const a = 10.72 + i * 0.3, h = FL - 0.03 - (i + 0.5) * 0.09; box(a, a + 0.3, -1.17, 1.17, h - 0.1, h); }
    const bench = [];
    for (let i = 0; i < 6; i++) for (const sd of [1, -1]) bench.push([sd * 1.22, FL + 0.44 + 1.98, -1.2 + i * 0.7, sd * Math.PI / 2]);
    return { boxes, bench, floor: FL + 1.98, gun: [[-1, FL + 1.98, -2.5, Math.PI / 2], [1, FL + 1.98, -2.5, -Math.PI / 2]] };
  })();
  // geparkter Osprey als fester Teil einer Karte: Modell, Kollisionskästen, zwei Bord-Miniguns als Einträge für vehicles
  function osprey(K, x, y, z) {
    K.Q('bf:V22', x, z, 0, null, { y, org: true }); K.hide(true);
    for (const q of OSPREY.boxes) K.B(x - q.x1, z - q.z1, x - q.x0, z - q.z0, y + q.y0, y + q.y1, q.c, q.m);
    K.hide(false);
    return [1, -1].map(s => ({ k: 'mini', p: [x + s, z + 2.5], y: y + OSPREY.floor, yaw: -s * Math.PI / 2, team: -1 }));
  }

  // ------------------------------------------- Karte 5: Küstenland (groß, mit Gelände)
  // Hügeliges Land am Meer: Dorf in der Mitte, zwei Stützpunkte (West/Ost), Bahnhof und Hafen mit Containern im Süden,
  // Waldstück im Norden. Fünf Eroberungspunkte A–E, Teams starten in ihren Lagern (HQ) an den Seiten.
  function buildLand(K) {
    const { B, D, Q, hide } = K, HX = 115, HZ = 95, M = MAT;
    const C = {
      plaster: [0.86, 0.82, 0.72], plaster2: [0.78, 0.7, 0.58], plaster3: [0.72, 0.78, 0.8], plaster4: [0.9, 0.86, 0.78], roof: [0.55, 0.24, 0.18], roof2: [0.36, 0.32, 0.3],
      wood: [0.55, 0.38, 0.22], wood2: [0.42, 0.29, 0.17], floor: [0.5, 0.4, 0.3], stone: [0.62, 0.6, 0.56], stoneL: [0.74, 0.72, 0.68], concrete: [0.6, 0.6, 0.58],
      olive: [0.38, 0.4, 0.28], olive2: [0.3, 0.33, 0.22], tan: [0.66, 0.58, 0.42], sand: [0.72, 0.64, 0.46], metal: [0.42, 0.44, 0.47], metalD: [0.26, 0.27, 0.29],
      rail: [0.45, 0.42, 0.4], sleeper: [0.33, 0.25, 0.18], glass: [0.4, 0.55, 0.62], white: [0.92, 0.92, 0.9], yellow: [0.85, 0.7, 0.15], hull: [0.32, 0.14, 0.12], hull2: [0.2, 0.22, 0.25],
      water: [0.12, 0.3, 0.38], hay: [0.85, 0.72, 0.36], red: [0.7, 0.18, 0.14], blue: [0.18, 0.34, 0.68], green: [0.25, 0.42, 0.25], train: [0.2, 0.36, 0.3], train2: [0.55, 0.15, 0.12]
    };
    const CONT = [[0.62, 0.2, 0.16], [0.2, 0.42, 0.3], [0.18, 0.32, 0.55], [0.82, 0.48, 0.14], [0.55, 0.55, 0.52], [0.78, 0.66, 0.2], [0.45, 0.2, 0.4]];
    const W = (x0, z0, x1, z1, y0, y1) => { const b = mk(x0, z0, x1, z1, y0, y1, [0, 0, 0], 0); b.inv = 1; boxes.push(b); }; // unsichtbare Wand
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    // ---------------------------------------------------------------- Gelände
    const ZONES = [
      { x0: -36, z0: -58, x1: 36, z1: -4, h: 1.0, e: 12 },            // Dorf
      { x0: -113, z0: -68, x1: -68, z1: -22, h: 2.5, e: 10 },         // Stützpunkt West
      { x0: 68, z0: -68, x1: 113, z1: -22, h: 2.5, e: 10 },           // Stützpunkt Ost
      { x0: -114, z0: 0, x1: -94, z1: 26, h: 1.2, e: 8 },             // Lager Rot (HQ)
      { x0: 94, z0: 0, x1: 114, z1: 26, h: 1.2, e: 8 },               // Lager Blau (HQ)
      { x0: -82, z0: 36, x1: -20, z1: 68, h: 0.6, e: 8 },             // Bahnhof
      { x0: -200, z0: 53, x1: 80, z1: 64, h: 0.6, e: 6 },             // Gleise
      { x0: 14, z0: 36, x1: 200, z1: 73, h: 0.6, e: 9 },              // Hafen
      { x0: 38, z0: -64, x1: 66, z1: -46, h: 1.1, e: 8 },             // Felder (Ost)
      { x0: -66, z0: -64, x1: -38, z1: -46, h: 1.1, e: 8 },           // Obstgarten (West)
      { x0: 3, z0: 0, x1: 21, z1: 13, h: 0.9, e: 7 },                 // Tankstelle
      { x0: 64, z0: -3, x1: 88, z1: 5, h: 1.2, e: 7 },                // Schanze Ost
      { x0: -88, z0: -3, x1: -64, z1: 5, h: 1.2, e: 7 }               // Schanze West
    ];
    const POND = [-13, 6, 6.5, 0.35];                                 // Teich: x, z, Radius, Wasserspiegel
    const RAMPS = [[72, 1, 1], [-72, 1, -1]];                         // Sprungschanzen für Quads: Start x, z, Richtung (entlang x)
    const rampH = (x, z) => {
      let h = 0;
      for (const [rx, rz, dir] of RAMPS) {
        const u = (x - rx) * dir, w = sm(3.4, 2.2, Math.abs(z - rz));
        if (u <= 0 || u >= 9.5 || !w) continue;
        h += w * (u < 7.5 ? 2.2 * Math.pow(u / 7.5, 1.6) : 2.2 * (1 - (u - 7.5) / 2));
      }
      return h;
    };
    const FIELDS = [[40, -63, 52, -48, 'wheat'], [54, -63, 65, -55, 'plow'], [54, -53, 65, -47, 'crop']];
    const HILLS = [[-52, 14, 24, 7.5], [52, 14, 24, 7.5], [0, 20, 12, 3], [-62, -86, 26, 10], [62, -86, 26, 10], [0, -80, 30, 4.5], [-104, -6, 13, 4], [104, -6, 13, 4], [-30, 28, 9, 2.5], [30, 28, 9, 2.5], [-84, 30, 10, 3], [84, 30, 10, 3]];
    function H(x, z) {
      let h = 0.45 * Math.sin(x * 0.071 + 1.3) * Math.sin(z * 0.063 + 0.4) + 0.25 * Math.sin(x * 0.17 + z * 0.11);
      for (const [hx, hz, r, a] of HILLS) h += a * Math.exp(-((x - hx) * (x - hx) + (z - hz) * (z - hz)) / (r * r) * 1.6);
      // außerhalb des Spielfelds steigt das Land zu Bergen an (nur Kulisse)
      const ox = Math.max(0, Math.abs(x) - HX + 4), oz = Math.max(0, -z - HZ + 4);
      if (ox || oz) h += Math.min(32, Math.pow(ox + oz, 1.2) * 0.3) * (0.8 + 0.2 * Math.sin(x * 0.09 + z * 0.05)) + Math.min(ox + oz, 20) * 0.08 * Math.sin(x * 0.21 - z * 0.17);
      for (const Z of ZONES) {
        const dx = Math.max(Z.x0 - x, 0, x - Z.x1), dz = Math.max(Z.z0 - z, 0, z - Z.z1), d = Math.hypot(dx, dz);
        if (d < Z.e) h += (Z.h - h) * sm(Z.e, 0, d);
      }
      // Teich: Mulde knapp unter dem Wasserspiegel, flaches Ufer
      { const d = Math.hypot(x - POND[0], z - POND[1]), R = POND[2]; if (d < R + 3) { const tg = POND[3] - 0.25 - 0.55 * Math.max(0, 1 - d * d / (R * R)); h += (tg - h) * sm(R + 3, R, d); } }
      h += rampH(x, z);
      // Meer: Kaimauer beim Hafen (senkrecht), sonst flacher Sandstrand
      if (x >= 14 && z > 72.6) h = -5;
      else if (x < 14 && z > 66) { const sh = 0.6 - (z - 66) * 0.17 - Math.max(0, z - 82) * 0.4; h = Math.min(h, sh); if (x > 4) h = Math.min(h, sh - (x - 4) * 0.3); }
      return Math.max(h, -6);
    }
    const ROADS = [
      [[-70, -41], [-36, -36], [36, -36], [70, -41]],
      [[0, -58], [0, -4], [0, 16], [0, 30], [0, 38]], [[-60, 37], [-20, 38], [0, 38], [20, 38], [44, 38]],
      [[-90, -22], [-96, -6], [-100, 12], [-95, 30], [-80, 37]], [[90, -22], [96, -6], [100, 12], [95, 30], [80, 37]],
      [[-20, -94], [-8, -76], [6, -66], [14, -58]]
    ];
    const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
    const roadD = (x, z) => { let d = 1e9; ROADS.forEach((r, k) => { for (let i = 0; i < r.length - 1; i++) d = Math.min(d, segD(x, z, r[i], r[i + 1]) + (k === 5 ? 1.5 : 0)); }); return d; };
    const inR = (x, z, x0, z0, x1, z1) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    const nz = (x, z) => Math.sin(x * 0.37 + z * 0.21) * 0.5 + Math.sin(x * 0.13 - z * 0.29) * 0.5;
    function paint(x, y, z, ny) {
      const v = 1 + nz(x, z) * 0.05, cv = c => [c[0] * v, c[1] * v, c[2] * v];
      if (y < -0.9) return { c: cv([0.5, 0.47, 0.38]), m: M.sand };
      if (z > 66 && x < 14) return { c: cv([0.84, 0.77, 0.58]), m: M.sand };
      if (inR(x, z, 14, 36, 200, 73)) return { c: cv([0.56, 0.56, 0.54]), m: M.concrete };
      if (inR(x, z, -113, -68, -68, -22) || inR(x, z, 68, -68, 113, -22)) return { c: cv([0.58, 0.55, 0.47]), m: M.sand };
      if (inR(x, z, -200, 53.5, 80, 63.5)) return { c: cv([0.48, 0.45, 0.42]), m: M.stone };
      if (inR(x, z, -82, 36, -20, 53)) return { c: cv([0.5, 0.49, 0.47]), m: M.asphalt };
      if (Math.hypot(x, z + 32) < 11) return { c: cv([0.66, 0.62, 0.55]), m: M.tiles };
      if (inR(x, z, 3, 0, 21, 13)) return { c: cv([0.55, 0.55, 0.53]), m: M.concrete };
      if (Math.hypot(x - POND[0], z - POND[1]) < POND[2] + 0.8) return { c: cv([0.36, 0.32, 0.24]), m: M.sand };
      if (rampH(x, z) > 0.05) return { c: cv([0.52, 0.43, 0.3]), m: M.sand };
      for (const [x0, z0, x1, z1, k] of FIELDS) if (inR(x, z, x0, z0, x1, z1)) return { c: cv(k === 'wheat' ? [0.5, 0.42, 0.25] : k === 'plow' ? [0.4, 0.3, 0.2] : [0.36, 0.34, 0.2]), m: M.sand };
      if (inR(x, z, -66, -64, -38, -46)) return { c: cv(nz(x * 2, z * 2) > 0 ? [0.34, 0.5, 0.22] : [0.3, 0.46, 0.2]), m: M.grass };
      const rd = roadD(x, z);
      if (rd < 3.6) return { c: cv([0.33, 0.33, 0.35]), m: M.asphalt };
      if (rd < 4.6) return { c: cv([0.5, 0.44, 0.34]), m: M.sand };
      if (ny < 0.8) return { c: cv([0.5, 0.44, 0.36]), m: M.stone };
      if (inR(x, z, -38, -96, 38, -60)) return { c: cv([0.24, 0.36, 0.17]), m: M.grass };
      const g = nz(x * 0.4, z * 0.4);
      return { c: cv(g > 0.55 ? [0.44, 0.52, 0.26] : g < -0.6 ? [0.3, 0.45, 0.2] : [0.36, 0.5, 0.23]), m: M.grass };
    }

    // ---------------------------------------------------------------- Hilfen
    // Wand entlang x (ax = 'x') oder z: von a0 bis a1, Mitte c, Höhe h ab y0, Dicke th, Öffnungen [von, bis, unten, oben]
    function wall(ax, a0, a1, c, y0, h, th, col, m, ops) {
      ops = (ops || []).slice().sort((p, q) => p[0] - q[0]);
      const put = (u0, u1, v0, v1) => { if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return; if (ax === 'x') B(u0, c - th / 2, u1, c + th / 2, y0 + v0, y0 + v1, col, m); else B(c - th / 2, u0, c + th / 2, u1, y0 + v0, y0 + v1, col, m); };
      let u = a0;
      for (const [o0, o1, lo, hi] of ops) { put(u, o0, 0, h); put(o0, o1, 0, lo); put(o0, o1, hi, h); u = o1; }
      put(u, a1, 0, h);
    }
    const DOOR = (c, w) => [c - w / 2, c + w / 2, 0, 2.35], WIN = (c, w, lo, hi) => [c - w / 2, c + w / 2, lo || 1.0, hi || 2.1];
    // begehbares Haus: Boden, vier Wände mit Tür (Seite front) und Fenstern, Decke, gestuftes Satteldach
    function house(x0, z0, x1, z1, y, front, col, roof, o) {
      o = o || {};
      const h = o.h || 3.2, th = 0.3, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      B(x0, z0, x1, z1, y - 0.6, y + 0.1, C.floor, M.wood);
      const ops = (side, a0, a1) => {
        const r = [], len = a1 - a0, mid = (a0 + a1) / 2 + (side === front ? (o.doorOff || 0) : 0);
        if (side === front || side === o.back) r.push(DOOR(mid, side === front ? 1.5 : 1.2));
        for (const p of [a0 + len * 0.22, a1 - len * 0.22]) if (!(r.length && Math.abs(p - mid) < 1.8) && len > 4) r.push(WIN(p, 1.3));
        return r;
      };
      wall('x', x0, x1, z0 + th / 2, y + 0.1, h, th, col, M.plaster, ops('n', x0, x1));
      wall('x', x0, x1, z1 - th / 2, y + 0.1, h, th, col, M.plaster, ops('s', x0, x1));
      wall('z', z0 + th, z1 - th, x0 + th / 2, y + 0.1, h, th, col, M.plaster, ops('w', z0 + th, z1 - th));
      wall('z', z0 + th, z1 - th, x1 - th / 2, y + 0.1, h, th, col, M.plaster, ops('e', z0 + th, z1 - th));
      const top = y + 0.1 + h;
      B(x0 - 0.35, z0 - 0.35, x1 + 0.35, z1 + 0.35, top, top + 0.25, roof, M.roof);
      if (o.flat) { for (const [a, b, c2, d] of [[x0 - 0.35, z0 - 0.35, x1 + 0.35, z0 - 0.1], [x0 - 0.35, z1 + 0.1, x1 + 0.35, z1 + 0.35], [x0 - 0.35, z0, x0 - 0.1, z1], [x1 + 0.1, z0, x1 + 0.35, z1]]) B(a, b, c2, d, top + 0.25, top + 0.75, col, M.plaster); return; }
      const alongX = (x1 - x0) >= (z1 - z0), span = (alongX ? z1 - z0 : x1 - x0) + 0.7;
      for (let i = 1; i <= 4; i++) {
        const k = span * (1 - i * 0.21) / 2, yy = top + 0.25 + (i - 1) * 0.45;
        if (alongX) D(x0 - 0.35, mz - k, x1 + 0.35, mz + k, yy, yy + 0.45, roof, M.roof); else D(mx - k, z0 - 0.35, mx + k, z1 + 0.35, yy, yy + 0.45, roof, M.roof);
      }
      if (o.chimney) D(x1 - 1.6, mz - 0.4, x1 - 0.8, mz + 0.4, top, top + 2.6, C.stone, M.brick);
    }
    const hb = (x0, z0, x1, z1, y0, y1) => { hide(true); B(x0, z0, x1, z1, y0, y1, C.wood, M.wood); hide(false); };
    const furn = (m, x, z, ry, f, y, coll) => { Q(m, x, z, ry, f, { y }); if (coll) hb(x - coll[0], z - coll[1], x + coll[0], z + coll[1], y, y + coll[2]); };
    function plant(m, x, z, ry, h, cw) {
      const y = H(x, z) - 0.25;
      hide(true); B(x - cw, z - cw, x + cw, z + cw, y, y + Math.min(4, h * 0.6), C.green, M.plain); hide(false);
      Q(m, x, z, ry, h, { org: true, y });
    }
    // Treppe: Stufen in Richtung (dx, dz) (Einheitsachse), Breite w quer dazu, n Stufen à rise/run, massiv bis zum Boden y
    function stairs(x, z, dx, dz, w, y, n, rise, run, col, m) {
      for (let i = 0; i < n; i++) {
        const a = i * run, b = (i + 1) * run, top = y + rise * (i + 1);
        if (dx) B(x + dx * a, z - w / 2, x + dx * b, z + w / 2, y, top, col, m); else B(x - w / 2, z + dz * a, x + w / 2, z + dz * b, y, top, col, m);
      }
    }
    // Container (6,1 x 2,6 x 2,4), längs x oder z; Kasten mit Rippen an der Stirnseite
    function container(x, z, alongX, lvl, y, col) {
      const L = 3.05, Wd = 1.22, yy = y + lvl * 2.6;
      if (alongX) { B(x - L, z - Wd, x + L, z + Wd, yy, yy + 2.6, col, M.metal); D(x + L, z - Wd + 0.1, x + L + 0.04, z + Wd - 0.1, yy + 0.1, yy + 2.5, [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7], M.metal); }
      else { B(x - Wd, z - L, x + Wd, z + L, yy, yy + 2.6, col, M.metal); D(x - Wd + 0.1, z + L, x + Wd - 0.1, z + L + 0.04, yy + 0.1, yy + 2.5, [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7], M.metal); }
    }
    // Maschendrahtzaun entlang einer Achse mit Lücken (Toren); Kollision unsichtbar, Pfosten und Drähte als Deko
    function fence(ax, a0, a1, c, y, gaps) {
      let u = a0; const segs = [];
      for (const [g0, g1] of (gaps || []).slice().sort((p, q) => p[0] - q[0])) { segs.push([u, g0]); u = g1; }
      segs.push([u, a1]);
      for (const [s0, s1] of segs) {
        if (s1 - s0 < 0.1) continue;
        if (ax === 'x') W(s0, c - 0.08, s1, c + 0.08, y, y + 2.6); else W(c - 0.08, s0, c + 0.08, s1, y, y + 2.6);
        const n = Math.max(1, Math.round((s1 - s0) / 3));
        for (let i = 0; i <= n; i++) { const p = s0 + (s1 - s0) * i / n; if (ax === 'x') D(p - 0.06, c - 0.06, p + 0.06, c + 0.06, y, y + 2.6, C.metalD, M.metal); else D(c - 0.06, p - 0.06, c + 0.06, p + 0.06, y, y + 2.6, C.metalD, M.metal); }
        for (const ry of [0.15, 1.3, 2.5]) { if (ax === 'x') D(s0, c - 0.025, s1, c + 0.025, y + ry, y + ry + 0.05, C.metal, M.metal); else D(c - 0.025, s0, c + 0.025, s1, y + ry, y + ry + 0.05, C.metal, M.metal); }
        const m = Math.round((s1 - s0) / 0.6);
        for (let i = 0; i < m; i++) { const p = s0 + (s1 - s0) * (i + 0.5) / m; if (ax === 'x') D(p - 0.012, c - 0.012, p + 0.012, c + 0.012, y + 0.15, y + 2.5, C.metal, M.metal); else D(c - 0.012, p - 0.012, c + 0.012, p + 0.012, y + 0.15, y + 2.5, C.metal, M.metal); }
      }
    }
    const sandbags = (x0, z0, x1, z1, y, h) => B(x0, z0, x1, z1, y, y + (h || 1.05), C.tan, M.sand);
    function vehicle(m, x, z, ry, y, len, hgt) {
      const along = Math.abs(Math.sin(ry)) < 0.5; // Fahrzeug längs z?
      hide(true); if (along) B(x - 1.05, z - len / 2, x + 1.05, z + len / 2, y, y + hgt, C.metal, M.paint); else B(x - len / 2, z - 1.05, x + len / 2, z + 1.05, y, y + hgt, C.metal, M.paint); hide(false);
      Q(m, x, z, ry, [2.1, null, len], { y });
    }

    // ---------------------------------------------------------------- Dorf (C)
    {
      const y = 1.0;
      B(-10, -42, 10, -22, y - 0.3, y + 0.08, C.stoneL, M.tiles);                                   // Dorfplatz
      B(-1.6, -33.6, 1.6, -30.4, y, y + 0.7, C.stone, M.stone); B(-0.35, -32.35, 0.35, -31.65, y + 0.7, y + 2.2, C.stone, M.stone); // Brunnen
      D(-1.3, -33.3, 1.3, -30.7, y + 0.7, y + 0.72, C.water, M.glass);
      for (const [x, z] of [[-7, -40], [7, -40], [-7, -24], [7, -24]]) { B(x - 1, z - 0.3, x + 1, z + 0.3, y, y + 0.5, C.wood, M.wood); }
      // Nordseite
      house(-34, -56, -22, -46, y, 's', C.plaster, C.roof, { back: 'n', chimney: true });
      furn('fu:table', -30, -51, 0, [1.4, 0.8, 0.9], y + 0.1, [0.7, 0.45, 0.8]); furn('fu:chair', -30, -52, 0, 1.0, y + 0.1); furn('fu:bookcaseOpen', -33.4, -50, Math.PI / 2, [1.2, 1.9, 0.4], y + 0.1, [0.2, 0.6, 1.9]);
      furn('fu:bedDouble', -24.2, -53.5, -Math.PI / 2, [1.6, 0.6, 2.1], y + 0.1, [1.05, 0.8, 0.6]);
      // Kirche mit Turm
      {
        const x0 = -6, x1 = 6, z0 = -58, z1 = -44, hh = 6.5;
        B(x0, z0, x1, z1, y - 0.6, y + 0.1, C.stone, M.stone);
        wall('x', x0, x1, z1 - 0.2, y + 0.1, hh, 0.4, C.plaster4, M.plaster, [DOOR(0, 2.2), WIN(-3.6, 1, 2.2, 4.8), WIN(3.6, 1, 2.2, 4.8)]);
        wall('x', x0, x1, z0 + 0.2, y + 0.1, hh, 0.4, C.plaster4, M.plaster, [WIN(-3.6, 1, 2.2, 4.8), WIN(3.6, 1, 2.2, 4.8)]);
        for (const xx of [x0 + 0.2, x1 - 0.2]) wall('z', z0 + 0.4, z1 - 0.4, xx, y + 0.1, hh, 0.4, C.plaster4, M.plaster, [WIN(-54.5, 1.1, 2.2, 4.8), WIN(-50.5, 1.1, 2.2, 4.8), WIN(-47, 1.1, 2.2, 4.8)]);
        B(x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4, y + 0.1 + hh, y + 0.4 + hh, C.roof2, M.roof);
        for (let i = 1; i <= 5; i++) { const k = 6.8 * (1 - i * 0.18), yy = y + 0.4 + hh + (i - 1) * 0.6; D(-k, z0 - 0.4, k, z1 + 0.4, yy, yy + 0.6, C.roof2, M.roof); }
        for (let r = 0; r < 4; r++) { const zz = -55.5 + r * 2.6; B(-4.8, zz, -1.2, zz + 0.6, y + 0.1, y + 0.55, C.wood2, M.wood); B(1.2, zz, 4.8, zz + 0.6, y + 0.1, y + 0.55, C.wood2, M.wood); }
        B(-1.6, -57.4, 1.6, -56.4, y + 0.1, y + 1.2, C.stone, M.stone);                               // Altar
        B(-2.6, -63, 2.6, -57.8, y - 0.6, y + 17, C.plaster4, M.plaster);                            // Turm
        for (const [a, b, c2, d] of [[-2.65, -61.6, -2.6, -59.2], [2.6, -61.6, 2.65, -59.2]]) D(a, b, c2, d, y + 12.5, y + 15, C.metalD, M.metal);
        D(-1.2, -63.05, 1.2, -63, y + 12.5, y + 15, C.metalD, M.metal); D(-0.7, -63.08, 0.7, -63.04, y + 9.2, y + 10.6, C.white, M.paint);
        for (let i = 0; i < 6; i++) { const k = 2.8 - i * 0.45; D(-k, -60.4 - k, k, -60.4 + k, y + 17 + i * 1.1, y + 18.1 + i * 1.1, C.roof2, M.roof); }
      }
      house(8, -56, 20, -45, y, 's', C.plaster3, C.roof, { back: 'n' });
      furn('fu:kitchenCabinet', 9, -55.2, 0, [0.8, 0.9, 0.7], y + 0.1, [0.4, 0.35, 0.9]); furn('fu:kitchenStove', 9.85, -55.2, 0, [0.85, 0.9, 0.7], y + 0.1, [0.42, 0.35, 0.9]);
      furn('fu:tableRound', 15, -50, 0, [1.2, 0.8, 1.2], y + 0.1, [0.6, 0.6, 0.8]); furn('fu:chair', 15, -51.1, 0, 1.0, y + 0.1); furn('fu:loungeSofa', 19.2, -49, -Math.PI / 2, [2.1, 0.9, 0.85], y + 0.1, [0.42, 1.05, 0.9]);
      // Kenney-Häuser (nicht begehbar)
      const kh = (k, x, z, ry, sc, v) => { const d = KD[k], w = d[0] * sc, dp = d[2] * sc, rot = Math.abs(Math.sin(ry)) > 0.5; hide(true); if (rot) B(x - dp / 2, z - w / 2, x + dp / 2, z + w / 2, y, y + d[1] * sc, C.plaster2, M.plaster); else B(x - w / 2, z - dp / 2, x + w / 2, z + dp / 2, y, y + d[1] * sc, C.plaster2, M.plaster); hide(false); K.P(k, x, z, ry, [sc, sc, sc], v, { y }); };
      kh('c', 29, -51, 0, 7.6, 1); kh('e', -28, -14, Math.PI, 6.6, 2); kh('a', 28, -13, Math.PI, 7.8, 0); kh('h', -14.5, -51.5, 0, 7.0, 2);
      // Südseite: zwei Häuser, Scheune
      house(-18, -20, -7, -9, y, 'n', C.plaster2, C.roof, { back: 's', chimney: true });
      furn('fu:table', -12.5, -15, 0, [1.6, 0.8, 1.0], y + 0.1, [0.8, 0.5, 0.8]); furn('fu:chair', -12.5, -16.1, 0, 1.0, y + 0.1); furn('fu:chair', -12.5, -13.9, Math.PI, 1.0, y + 0.1);
      furn('fu:kitchenFridgeLarge', -17.3, -10.2, Math.PI, [1, 1.8, 0.8], y + 0.1, [0.5, 0.4, 1.8]);
      house(7, -20, 17, -9, y, 'n', C.plaster4, C.roof2, { back: 'w' });
      furn('fu:bedDouble', 14.5, -12.5, Math.PI, [1.6, 0.6, 2.1], y + 0.1, [0.8, 1.05, 0.6]); furn('fu:cabinetTelevision', 8, -14.5, Math.PI / 2, [1.6, 0.62, 0.5], y + 0.1, [0.25, 0.8, 0.62]);
      {
        const x0 = 21, x1 = 35, z0 = -24, z1 = -10, hh = 5;                                            // Scheune, offen nach Westen
        B(x0, z0, x1, z1, y - 0.4, y + 0.05, C.wood2, M.wood);
        wall('x', x0, x1, z0 + 0.15, y, hh, 0.3, C.wood, M.wood, [WIN(28, 2, 2.5, 3.8)]); wall('x', x0, x1, z1 - 0.15, y, hh, 0.3, C.wood, M.wood, [DOOR(28, 2)]);
        wall('z', z0 + 0.3, z1 - 0.3, x1 - 0.15, y, hh, 0.3, C.wood, M.wood);
        wall('z', z0 + 0.3, z1 - 0.3, x0 + 0.15, y, hh, 0.3, C.wood, M.wood, [[-21, -13, 0, 4]]);
        B(x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4, y + hh, y + hh + 0.25, C.roof2, M.roof);
        for (let i = 1; i <= 4; i++) { const k = 7.6 * (1 - i * 0.21); D(x0 - 0.4, (z0 + z1) / 2 - k, x1 + 0.4, (z0 + z1) / 2 + k, y + hh + 0.25 + (i - 1) * 0.5, y + hh + 0.75 + (i - 1) * 0.5, C.roof2, M.roof); }
        for (const [x, z, l] of [[31, -21, 0], [32.4, -21, 0], [31.7, -21, 1], [33, -15, 0], [24, -22, 0]]) B(x - 0.6, z - 0.7, x + 0.6, z + 0.7, y + l * 1.2, y + 1.2 + l * 1.2, C.hay, M.wood);
      }
      // Gartenzäune (niedrig, überspringbar)
      for (const [x0, z0, x1, z1] of [[-36, -44, -20, -43.7], [-36, -8, -20, -7.7], [18, -8, 36, -7.7], [-20, -8, -19.7, -3], [36, -44, 36.3, -26]]) B(x0, z0, x1, z1, y, y + 0.95, C.wood, M.wood);
      // Bäume, Autos, Laternen
      for (const [m, x, z, h] of [['nt:CommonTree_3', -30, -40, 6], ['nt:BirchTree_2', -22, -6, 7], ['nt:CommonTree_4', 22, -40, 6], ['nt:BirchTree_1', 32, -28, 6.5], ['nt:CommonTree_3', -33, -26, 6], ['nt:CommonTree_4', 13, -4, 5.5]]) plant(m, x, z, x * 0.3, h, 0.25);
      vehicle('kk:car_sedan', -24, -36.5, Math.PI / 2, y, 4.4, 1.45); vehicle('kk:car_stationwagon', 18, -37, -Math.PI / 2, y, 4.4, 1.5); vehicle('zv:Vehicle_Pickup', 4, -8, 0.05, y, 5.0, 1.9);
      for (const [x, z] of [[-20, -38.8], [20, -38.8], [-3.5, -20], [3.5, -60]]) Q('zk:StreetLights', x, z, z > -30 ? 0 : Math.PI, 5.6, { org: true, y });
      furn('zk:Barrel', -19, -22, 0.4, [0.7, 1.05, 0.7], y, [0.35, 0.35, 1.05]); furn('zk:Pallet', 36, -9, 0.2, [0.9, null, 1.2], y);
    }

    // ---------------------------------------------------------- Stützpunkte (A, E)
    function base(sx) {
      const y = 2.5, X = x => x * sx, b = (x0, z0, x1, z1, y0, y1, c, m) => B(X(x0), z0, X(x1), z1, y0, y1, c, m), d = (x0, z0, x1, z1, y0, y1, c, m) => D(X(x0), z0, X(x1), z1, y0, y1, c, m);
      const q = (m, x, z, ry, f, o) => Q(m, X(x), z, sx > 0 ? ry : -ry, f, o);
      // Zaun mit Toren: zum Dorf (innen), nach Süden, kleiner Durchgang im Norden
      const xi = X(72), xo = X(110);
      fence('z', -64, -26, xi, y, [[-46, -38]]); fence('z', -64, -26, xo, y);
      fence('x', Math.min(xi, xo), Math.max(xi, xo), -64, y, [[Math.min(X(88), X(91)), Math.max(X(88), X(91))]]);
      fence('x', Math.min(xi, xo), Math.max(xi, xo), -26, y, [[Math.min(X(86), X(95)), Math.max(X(86), X(95))]]);
      // Hubschrauberlandeplatz (Punkt)
      d(84, -51, 96, -39, y, y + 0.05, C.concrete, M.concrete);
      d(87.5, -48, 88.3, -42, y + 0.05, y + 0.07, C.white, M.paint); d(91.7, -48, 92.5, -42, y + 0.05, y + 0.07, C.white, M.paint); d(88.3, -45.4, 91.7, -44.6, y + 0.05, y + 0.07, C.white, M.paint);
      // Sandsack-Nester am Landeplatz
      for (const [x0, z0, x1, z1] of [[80, -54, 83, -53.2], [80, -54, 80.8, -50], [97, -36.8, 100, -36], [99.2, -40, 100, -36], [83, -36.8, 86, -36], [94, -54, 97, -53.2]]) b(x0, z0, x1, z1, y, y + 1.05, C.tan, M.sand);
      // Mannschaftsunterkunft (begehbar, Flachdach)
      house(X(96) < X(108) ? X(96) : X(108), -63, X(96) < X(108) ? X(108) : X(96), -55, y, 's', C.olive, C.olive2, { flat: true, back: sx > 0 ? 'e' : 'w' });
      for (let i = 0; i < 3; i++) { const xx = 98.5 + i * 3.5; b(xx - 0.5, -62.3, xx + 0.5, -60.3, y + 0.1, y + 0.6, C.olive2, M.wood); b(xx - 0.5, -62.3, xx + 0.5, -60.3, y + 1.5, y + 1.6, C.olive2, M.wood); }
      // Halle/Garage, offen zum Hof (Süden)
      {
        const x0 = 74, x1 = 88, z0 = -64, z1 = -54, hh = 6;
        b(x0, z0, x1, z0 + 0.4, y, y + hh, C.metal, M.metal); b(x0, z0, x0 + 0.4, z1, y, y + hh, C.metal, M.metal); b(x1 - 0.4, z0, x1, z1, y, y + hh, C.metal, M.metal);
        b(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, y + hh, y + hh + 0.35, C.metalD, M.metal);
        q('zv:Vehicle_Truck', 81, -59, 0.02, [2.4, null, 6.0], { y }); hide(true); b(79.8, -62, 82.2, -56, y, y + 2.6, C.metal, M.paint); hide(false);
        for (const [x, z] of [[76, -62.5], [77.2, -62.5], [76.6, -61.4]]) { q('zk:Barrel', x, z, x, [0.7, 1.05, 0.7], { y }); hide(true); b(x - 0.35, z - 0.35, x + 0.35, z + 0.35, y, y + 1.05, C.metal, M.metal); hide(false); }
      }
      // Kommandoposten mit Dachterrasse (Treppe außen)
      {
        house(X(98) < X(106) ? X(98) : X(106), -36, X(98) < X(106) ? X(106) : X(98), -28, y, sx > 0 ? 'w' : 'e', C.olive, C.olive2, { flat: true, h: 3.3 });
        stairs(X(106.3), -36, 0, 1, 1.4, y, 9, 0.405, 0.85, C.concrete, M.concrete);
        furn('fu:computerScreen', X(101), -35.4, 0, [0.6, 0.45, 0.2], y + 0.95); hide(true); b(99.5, -35.9, 102.5, -34.9, y + 0.1, y + 0.9, C.wood, M.wood); hide(false); b(99.5, -35.9, 102.5, -34.9, y + 0.8, y + 0.95, C.wood2, M.wood);
        b(99, -35.8, 100, -34.8, y + 3.65, y + 4.6, C.tan, M.sand); b(103.5, -29.2, 105.5, -28.4, y + 3.65, y + 4.6, C.tan, M.sand);
      }
      // Wachtürme (Treppe, Plattform, Brüstung, Dach)
      for (const [tx, tz, sd] of [[75, -29, 1], [107, -61, -1]]) {
        const py = y + 4.4;
        for (const [ox, oz] of [[-1.5, -1.5], [1.2, -1.5], [-1.5, 1.2], [1.2, 1.2]]) b(tx + ox, tz + oz, tx + ox + 0.3, tz + oz + 0.3, y, py, C.wood2, M.wood);
        b(tx - 1.6, tz - 1.6, tx + 1.6, tz + 1.6, py, py + 0.2, C.wood, M.wood);
        b(tx - 1.6, tz - 1.6, tx + 1.6, tz - 1.45, py + 0.2, py + 1.1, C.wood, M.wood); b(tx - 1.6, tz + 1.45, tx + 1.6, tz + 1.6, py + 0.2, py + 1.1, C.wood, M.wood);
        b(tx - 1.6 * sd, tz - 1.45, tx - 1.45 * sd, tz + 1.45, py + 0.2, py + 1.1, C.wood, M.wood);
        for (const [ox, oz] of [[-1.55, -1.55], [1.4, -1.55], [-1.55, 1.4], [1.4, 1.4]]) d(tx + ox, tz + oz, tx + ox + 0.15, tz + oz + 0.15, py + 1.1, py + 2.6, C.wood2, M.wood);
        d(tx - 2, tz - 2, tx + 2, tz + 2, py + 2.6, py + 2.85, C.olive2, M.wood);
        // Treppe steigt zum Turm hin an: unterste Stufe außen, oberste an der offenen Plattformseite
        stairs(X(tx + sd * (1.6 + 11 * 0.5)), tz, -sd * sx, 0, 1.2, y, 11, 0.4, 0.5, C.wood2, M.wood);
      }
      // HESCO-Sperren und Container im Hof
      for (let i = 0; i < 6; i++) b(76 + i * 1.1, -47.5, 77 + i * 1.1, -46.5, y, y + 1.4, C.sand, M.sand);
      for (let i = 0; i < 5; i++) b(102, -50 + i * 1.1, 103, -49 + i * 1.1, y, y + 1.4, C.sand, M.sand);
      container(X(80), -32, true, 0, y, C.olive); container(X(108), -46, false, 0, y, C.olive2); container(X(108), -46, false, 1, y, C.olive);
      // Funkmast, Wasserturm
      b(110 - 1.5, -27.5, 110 - 1.1, -27.1, y, y + 16, C.metalD, M.metal); d(108.3, -27.5, 108.9, -27.1, y + 15, y + 15.3, C.red, M.paint);
      q('zk:WaterTower', 74.5, -50, 0.3, 8.5, { y }); hide(true); b(73.2, -51.3, 75.8, -48.7, y, y + 5, C.metal, M.metal); hide(false);
      q('zv:Vehicle_Pickup', 93, -30, Math.PI / 2, [2.0, null, 4.6], { y }); hide(true); b(90.7, -31, 95.3, -29, y, y + 1.8, C.metal, M.paint); hide(false);
    }
    base(-1); base(1);
    const guns = [...osprey(K, -90, 2.57, -42.7), ...osprey(K, 90, 2.57, -42.7)]; // auf den Landeplätzen beider Stützpunkte

    // --------------------------------------------------------- Lager (Teamstart)
    function camp(sx, col) {
      const y = 1.2, X = x => x * sx, b = (x0, z0, x1, z1, y0, y1, c, m) => B(X(x0), z0, X(x1), z1, y0, y1, c, m), d = (x0, z0, x1, z1, y0, y1, c, m) => D(X(x0), z0, X(x1), z1, y0, y1, c, m);
      // Zelte
      for (const [x, z] of [[108, 4], [108, 21]]) {
        b(x - 3, z - 2, x + 3, z - 1.85, y, y + 2.2, C.olive, M.wood); b(x - 3, z + 1.85, x + 3, z + 2, y, y + 2.2, C.olive, M.wood); b(X(x) < X(x + 3) ? x + 2.85 : x + 2.85, z - 2, x + 3, z + 2, y, y + 2.2, C.olive, M.wood);
        for (let i = 0; i < 3; i++) d(x - 3.1, z - 2.1 + i * 0.6, x + 3.1, z + 2.1 - i * 0.6, y + 2.2 + i * 0.35, y + 2.55 + i * 0.35, C.olive2, M.wood);
        b(x - 3, z - 2, x + 3, z + 2, y + 2.2, y + 2.3, C.olive2, M.wood);
      }
      // Fahnenmast in Teamfarbe, Parkplätze für spätere Fahrzeuge
      b(100.5, 12.3, 100.8, 12.6, y, y + 9, C.metal, M.metal); d(100.8, 12.4, 103.2, 12.5, y + 7.4, y + 8.9, col, M.paint);
      for (let i = 0; i < 4; i++) d(104 - 0.1, 8 + i * 3.6, 112, 8.15 + i * 3.6, y + 0.01, y + 0.03, C.white, M.paint);
      for (const [x0, z0, x1, z1] of [[97, 2, 100, 2.8], [97, 23.2, 100, 24], [96.5, 9, 97.3, 15]]) b(x0, z0, x1, z1, y, y + 1.05, C.tan, M.sand);
      for (const [x, z] of [[102, 3.5], [103.2, 3.5], [102.6, 22.5]]) { b(x - 0.5, z - 0.4, x + 0.5, z + 0.4, y, y + 0.7, C.olive2, M.wood); }
    }
    camp(1, C.blue); camp(-1, C.red);

    // ------------------------------------------------------------- Bahnhof (B)
    {
      const y = 0.6;
      // Empfangsgebäude mit Uhrturm (Türen zur Straße und zum Bahnsteig)
      house(-64, 40, -36, 48, y, 'n', C.plaster2, C.roof, { back: 's', h: 4.2 });
      for (let i = 0; i < 4; i++) B(-60 + i * 5, 44, -57 + i * 5, 44.6, y + 0.1, y + 0.55, C.wood2, M.wood);
      B(-41, 41, -38, 42.6, y + 0.1, y + 1.15, C.wood, M.wood);                                       // Schalter
      B(-52.5, 40.2, -47.5, 44.2, y + 4.55, y + 12, C.plaster2, M.plaster);
      D(-51, 40.12, -49, 40.17, y + 9.5, y + 11.5, C.white, M.paint); D(-50.1, 40.07, -49.9, 40.12, y + 10.1, y + 11.1, C.metalD, M.metal);
      for (let i = 0; i < 4; i++) { const k = 2.8 - i * 0.6; D(-50 - k, 42.2 - k, -50 + k, 42.2 + k, y + 12 + i * 0.7, y + 12.7 + i * 0.7, C.roof, M.roof); }
      // Bahnsteig mit Dach
      B(-78, 48.4, -22, 54, y, y + 0.42, C.stoneL, M.stone);
      D(-78, 53.7, -22, 54.02, y + 0.42, y + 0.44, C.yellow, M.paint);
      for (let x = -72; x <= -28; x += 8) B(x - 0.15, 50.9, x + 0.15, 51.2, y + 0.42, y + 4.2, C.metalD, M.metal);
      D(-74, 49.2, -26, 53.2, y + 4.2, y + 4.45, C.metal, M.metal);
      for (const x of [-66, -56, -44, -34]) B(x - 0.9, 49.4, x + 0.9, 49.9, y + 0.42, y + 0.9, C.wood2, M.wood);
      // zweiter Bahnsteig mit Wartehäuschen, Gepäckwagen und Kisten als Deckung
      B(-74, 62.8, -26, 66, y, y + 0.42, C.stoneL, M.stone); D(-74, 62.8, -26, 63.02, y + 0.42, y + 0.44, C.yellow, M.paint);
      B(-55, 65.3, -45, 65.6, y + 0.42, y + 2.8, C.glass, M.glass); B(-55, 63.6, -54.7, 65.6, y + 0.42, y + 2.8, C.metal, M.metal); B(-45.3, 63.6, -45, 65.6, y + 0.42, y + 2.8, C.metal, M.metal);
      D(-55.3, 63.3, -44.7, 65.9, y + 2.8, y + 3.0, C.metalD, M.metal); B(-53.5, 64.6, -46.5, 65.2, y + 0.42, y + 0.9, C.wood2, M.wood);
      for (const [x, z] of [[-61, 51.8], [-39, 51.2]]) { B(x - 1, z - 0.6, x + 1, z + 0.6, y + 0.42, y + 1.3, C.metalD, M.metal); B(x - 0.8, z - 0.5, x + 0.8, z + 0.5, y + 1.3, y + 1.9, C.wood, M.wood); }
      for (const [x, z, l] of [[-66, 64.4, 0], [-64.8, 64.4, 0], [-65.4, 64.4, 1], [-34, 64.6, 0]]) B(x - 0.6, z - 0.6, x + 0.6, z + 0.6, y + 0.42 + l * 1.2, y + 1.62 + l * 1.2, C.wood, M.wood);
      // Stellwerk (zwei Etagen, Treppe außen)
      house(-30, 40, -23, 46, y, 'w', C.plaster, C.roof2, { flat: true, h: 3.2 });
      stairs(-22.6, 46, 0, -1, 1.3, y, 9, 0.4, 0.62, C.concrete, M.concrete);
      Q('zk:WaterTower', -74, 42, 0.8, 9, { y }); hide(true); B(-75.3, 40.7, -72.7, 43.3, y, y + 5, C.metal, M.metal); hide(false);
      for (const [x, z] of [[-62, 37.6], [-38, 37.6]]) Q('zk:StreetLights', x, z, Math.PI, 5.6, { org: true, y });
      vehicle('kk:car_taxi', -46, 37.2, Math.PI / 2, y, 4.4, 1.45);
    }
    // Gleise über die ganze Karte bis in den Hafen
    for (const zc of [57, 61]) {
      D(-200, zc - 0.78, 78, zc - 0.7, 0.6, 0.78, C.rail, M.metal); D(-200, zc + 0.7, 78, zc + 0.78, 0.6, 0.78, C.rail, M.metal);
      for (let x = -150; x < 78; x += 1.2) D(x, zc - 1.25, x + 0.35, zc + 1.25, 0.58, 0.66, C.sleeper, M.wood);
    }
    // Güterzug auf Gleis 2 (zwischen Bahnhof und Hafen) und ein alter Waggon im Westen
    function wagon(x0, x1, zc, col, kind) {
      const y = 0.6, top = kind === 'flat' ? y + 1.6 : y + 4.3;
      B(x0, zc - 1.45, x1, zc + 1.45, y + 0.6, top, col, M.metal);
      D(x0 + 0.4, zc - 1.2, x1 - 0.4, zc + 1.2, y, y + 0.6, C.metalD, M.metal);
      hide(true); B(x0 + 0.4, zc - 1.2, x1 - 0.4, zc + 1.2, y, y + 0.6, C.metalD, M.metal); hide(false);
      if (kind === 'loco') { B(x0 + 0.5, zc - 1.3, x0 + 4, zc + 1.3, top, top + 0.8, col, M.metal); D(x0 - 0.02, zc - 0.9, x0, zc + 0.9, y + 2.6, y + 3.6, C.glass, M.glass); }
      if (kind === 'flat') container((x0 + x1) / 2, zc, true, 0, y + 1.6, CONT[3]);
      if (kind === 'box') for (const s of [-1, 1]) D((x0 + x1) / 2 - 1.2, zc + s * 1.46, (x0 + x1) / 2 + 1.2, zc + s * 1.48, y + 1, y + 3.6, [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7], M.metal);
    }
    wagon(-17, -4, 61, C.train, 'loco'); wagon(-3, 10, 61, C.train2, 'box'); wagon(11, 24, 61, C.metalD, 'flat'); wagon(25, 38, 61, C.train2, 'box');
    wagon(-100, -88, 57, C.metal, 'box');

    // ---------------------------------------------------------------- Hafen (D)
    {
      const y = 0.6;
      B(14, 72.4, 200, 73.6, -6, y, C.concrete, M.concrete);                                         // Kaimauer
      W(14, 72.5, 200, 73.3, y, y + 2.0);                                                              // Absturzsicherung
      for (let x = 18; x < 112; x += 8) { B(x - 0.3, 72.6, x + 0.3, 73.2, y, y + 0.6, C.metalD, M.metal); }
      // Lagerhalle (begehbar, großes Tor nach Süden)
      {
        const x0 = 18, x1 = 40, z0 = 38, z1 = 50, hh = 7;
        B(x0, z0, x1, z1, y - 0.4, y + 0.05, C.concrete, M.concrete);
        wall('x', x0, x1, z0 + 0.2, y, hh, 0.4, C.metal, M.metal, [DOOR(24, 1.6), WIN(31, 6, 4.2, 5.4)]);
        wall('x', x0, x1, z1 - 0.2, y, hh, 0.4, C.metal, M.metal, [[26, 34, 0, 4.5]]);
        wall('z', z0 + 0.4, z1 - 0.4, x0 + 0.2, y, hh, 0.4, C.metal, M.metal, [DOOR(44, 1.6)]);
        wall('z', z0 + 0.4, z1 - 0.4, x1 - 0.2, y, hh, 0.4, C.metal, M.metal, [DOOR(45, 1.6)]);
        B(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, y + hh, y + hh + 0.4, C.metalD, M.metal);
        for (const [x, z, l] of [[21, 41, 0], [21, 41, 1], [22.4, 41, 0], [36, 41, 0], [36, 42.4, 0], [36, 41, 1], [28, 44, 0]]) B(x - 0.6, z - 0.6, x + 0.6, z + 0.6, y + l * 1.2, y + 1.2 + l * 1.2, C.wood, M.wood);
        for (let i = 0; i < 3; i++) furn('zk:Pallet', 32 + i * 1.3, 47.5, 0.1, [0.9, null, 1.2], y);
      }
      // Bürogebäude am Ostrand
      house(102, 38, 112, 46, y, 'w', C.plaster3, C.roof2, { flat: true });
      furn('fu:computerScreen', 107, 38.8, 0, [0.6, 0.45, 0.2], y + 0.9); hide(true); B(105.5, 38.4, 108.5, 39.4, y + 0.1, y + 0.9, C.wood, M.wood); hide(false); B(105.5, 38.4, 108.5, 39.4, y + 0.8, y + 0.9, C.wood2, M.wood);
      // Containerlager: Reihen mit Gassen, Mitte (Punkt D) frei bis auf Deckung
      const rnd = seeded(77), P0 = [62, 54];
      for (const zc of [42.5, 45.1, 50.5, 53.1, 58.5, 61.1, 66.5, 69.1]) for (let xc = 47; xc < 104; xc += 6.8) {
        if (Math.abs(xc - P0[0]) < 10 && Math.abs(zc - P0[1]) < 10) continue;
        if (xc > 95 && zc < 47) continue;
        if (rnd() < 0.12) continue;
        const n = 1 + Math.floor(rnd() * (zc > 64 ? 2 : 3));
        for (let l = 0; l < n; l++) container(xc, zc, true, l, y, CONT[Math.floor(rnd() * CONT.length)]);
      }
      container(58, 50.5, false, 0, y, CONT[1]); container(66, 57.5, false, 0, y, CONT[0]); container(62, 47, true, 0, y, CONT[2]);
      for (const [x, z] of [[55.5, 58], [68.5, 50.5]]) { B(x - 0.6, z - 0.6, x + 0.6, z + 0.6, y, y + 1.2, C.wood, M.wood); }
      Q('zk:Container_Red', 45, 47.8, 0, [6, 2.6, 2.4], { y }); hide(true); B(42, 46.6, 48, 49, y, y + 2.6, C.red, M.metal); hide(false);
      Q('zk:Container_Green', 75, 64, Math.PI / 2, [6, 2.6, 2.4], { y }); hide(true); B(73.8, 61, 76.2, 67, y, y + 2.6, C.green, M.metal); hide(false);
      // Portalkräne über der Kaikante
      for (const cx of [52, 90]) {
        for (const [ox, oz] of [[-5, 64], [4.2, 64], [-5, 71.2], [4.2, 71.2]]) B(cx + ox, oz, cx + ox + 0.8, oz + 0.8, y, y + 18, C.yellow, M.paint);
        D(cx - 5.2, 63.8, cx + 5.2, 72.2, y + 18, y + 19.4, C.yellow, M.paint);
        D(cx - 1, 58, cx + 1, 90, y + 19.4, y + 21, C.yellow, M.paint);
        D(cx - 1.5, 66, cx + 1.5, 69, y + 15.8, y + 18, C.white, M.paint);
        D(cx - 0.05, 80, cx + 0.05, 80.1, y + 8, y + 19.4, C.metalD, M.metal);
      }
      // Frachtschiff am Kai (über eine Gangway begehbar)
      {
        const dy = 3.2, z0 = 75.5, z1 = 89.5, x0 = 38, x1 = 102;
        B(x0, z0, x1, z1, -5, dy, C.hull, M.metal);
        D(x0, z0 - 0.02, x1, z0, -0.8, 0.6, C.hull2, M.metal); D(x0, z1, x1, z1 + 0.02, -0.8, 0.6, C.hull2, M.metal);
        for (let i = 0; i < 4; i++) B(x1 + i * 2, z0 + 1.2 + i * 1.6, x1 + (i + 1) * 2, z1 - 1.2 - i * 1.6, -5, dy, C.hull, M.metal);
        D(x0, z0, x1, z1, dy, dy + 0.02, C.metalD, M.metal);
        // Reling (sichtbar) + Absturzsicherung (unsichtbar), Lücke an der Gangway
        D(x0, z0, 66, z0 + 0.1, dy, dy + 1, C.white, M.paint); D(70, z0, x1, z0 + 0.1, dy, dy + 1, C.white, M.paint); D(x0, z1 - 0.1, x1, z1, dy, dy + 1, C.white, M.paint); D(x0, z0, x0 + 0.1, z1, dy, dy + 1, C.white, M.paint);
        W(x0, z0, 66, z0 + 0.3, dy, dy + 2.2); W(70, z0, x1 + 8, z0 + 0.3, dy, dy + 2.2); W(x0, z1 - 0.3, x1 + 8, z1, dy, dy + 2.2); W(x0, z0, x0 + 0.3, z1, dy, dy + 2.2); W(x1 + 7.7, z0, x1 + 8, z1, dy, dy + 2.2);
        // Brücke (Aufbau am Heck)
        B(x0 + 1, z0 + 2, x0 + 9, z1 - 2, dy, dy + 9, C.white, M.plaster);
        for (const yy of [dy + 2.2, dy + 5.2, dy + 8]) D(x0 + 9, z0 + 3, x0 + 9.02, z1 - 3, yy, yy + 0.9, C.glass, M.glass);
        B(x0 + 3, (z0 + z1) / 2 - 0.4, x0 + 3.8, (z0 + z1) / 2 + 0.4, dy + 9, dy + 13, C.red, M.paint);
        // Container an Deck
        const rr = seeded(9);
        for (let xc = 52; xc < 98; xc += 6.6) for (const zc of [78.6, 82.5, 86.4]) { if (rr() < 0.2) continue; const n = 1 + Math.floor(rr() * 2); for (let l = 0; l < n; l++) container(xc, zc, true, l, dy, CONT[Math.floor(rr() * CONT.length)]); }
        // Gangway: Treppe am Kai hoch, Steg über das Wasser
        stairs(60, 71, 1, 0, 2, y, 7, 0.372, 0.86, C.metal, M.metal);
        B(66, 70, 70, 72, y, dy, C.metal, M.metal); B(66.5, 72, 69.5, 75.6, dy - 0.25, dy, C.metal, M.metal);
        W(66.2, 72, 66.5, 75.6, dy, dy + 2); W(69.5, 72, 69.8, 75.6, dy, dy + 2);
        D(66.5, 72, 66.6, 75.6, dy, dy + 1, C.white, M.paint); D(69.4, 72, 69.5, 75.6, dy, dy + 1, C.white, M.paint);
      }
      for (const [x, z] of [[30, 37.4], [50, 37.4], [80, 37.4]]) Q('zk:StreetLights', x, z, Math.PI, 5.6, { org: true, y });
      vehicle('zv:Vehicle_Truck', 44, 39.5, Math.PI / 2, y, 6.0, 2.6);
    }

    // --------------------------------------------------- Waldstück und Bäume
    {
      const r = seeded(31), FT = [['nt:PineTree_1', 8], ['nt:PineTree_2', 9], ['nt:CommonTree_3', 7], ['nt:BirchTree_2', 8], ['nt:CommonTree_4', 7], ['nt:PineTree_1', 10]];
      const pts = [];
      for (let i = 0; i < 260 && pts.length < 64; i++) {
        const x = -34 + r() * 68, z = -93 + r() * 31;
        if (roadD(x, z) < 5 || Math.hypot(x - 4, z - 78 + 2) < 6) continue;
        if (pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 4.2)) continue;
        pts.push([x, z]);
      }
      pts.forEach(([x, z], i) => { const [m, h] = FT[i % FT.length]; plant(m, x, z, r() * 6, h * (0.85 + r() * 0.3), 0.3); });
      for (let i = 0; i < 26; i++) { const x = -34 + r() * 68, z = -92 + r() * 30; Q(i % 3 ? 'nt:Bush_1' : 'nt:Bush_2', x, z, r() * 6, 1.1, { y: H(x, z) - 0.1 }); }
      for (const [x, z, ry] of [[-6, -70, 0.3], [10, -84, 1.2]]) { const yy = H(x, z) - 0.1; Q('nt:WoodLog', x, z, ry, [3.4, null, null], { y: yy }); hide(true); B(x - 1.7, z - 0.4, x + 1.7, z + 0.4, yy, yy + 0.6, C.wood, M.wood); hide(false); }
      // Jägerhochsitz auf der Lichtung
      { const x = 4, z = -76, yy = H(x, z); for (const [ox, oz] of [[-1, -1], [0.8, -1], [-1, 0.8], [0.8, 0.8]]) B(x + ox, z + oz, x + ox + 0.2, z + oz + 0.2, yy - 0.5, yy + 3.4, C.wood2, M.wood); B(x - 1.1, z - 1.1, x + 1.1, z + 1.1, yy + 3.4, yy + 3.6, C.wood, M.wood); B(x - 1.1, z - 1.1, x + 1.1, z - 0.95, yy + 3.6, yy + 4.4, C.wood, M.wood); stairs(x - 1.1 - 9 * 0.45, z, 1, 0, 0.9, yy - 0.3, 9, 0.41, 0.45, C.wood2, M.wood); }
      // verstreute Bäume und Felsen auf den Hügeln
      const loose = [[-52, 6], [-58, 20], [-44, 22], [52, 6], [58, 20], [44, 22], [-66, -78], [-56, -90], [-72, -88], [66, -78], [56, -90], [72, -88], [-104, -10], [104, -10], [-84, 26], [84, 26], [-46, -10], [46, -10], [-20, 18], [22, 16], [-60, -14], [60, -14], [-112, 34], [112, 32]];
      loose.forEach(([x, z], i) => plant(FT[i % FT.length][0], x, z, i * 1.7, 7 + (i % 3), 0.3));
      for (const [x, z, s] of [[-50, 12, 1.4], [50, 12, 1.4], [-60, -84, 1.8], [60, -84, 1.8], [-2, 22, 1.1], [-30, 30, 1.0], [30, 29, 1.0], [-88, -8, 1.2], [88, -8, 1.2]]) {
        const yy = H(x, z) - 0.3; Q('nt:Rock_Moss_2', x, z, x, [s * 2.2, s * 1.4, s * 2], { y: yy }); hide(true); B(x - s * 0.8, z - s * 0.8, x + s * 0.8, z + s * 0.8, yy, yy + s * 1.2, C.stone, M.stone); hide(false);
      }
      // ferne Bäume hinter der Grenze (nur Kulisse)
      for (let i = 0; i < 40; i++) { const a = r(), side = i % 3; const x = side === 0 ? -HX - 8 - r() * 30 : side === 1 ? HX + 8 + r() * 30 : -HX + a * 2 * HX, z = side === 2 ? -HZ - 8 - r() * 30 : -HZ + a * (HZ + 60); if (z > 60) continue; Q(FT[i % FT.length][0], x, z, r() * 6, 9 + r() * 4, { org: true, y: H(x, z) - 0.3, far: true }); }
    }

    // ------------------------------------------------------- Weltgestaltung
    // Ruinen auf den beiden großen Hügeln: Mauerreste unterschiedlicher Höhe, Schornstein, Schutt
    function ruin(sx) {
      const cx = 55 * sx, cz = 13, rr = seeded(sx > 0 ? 41 : 42), X = lx => cx + lx * sx;
      const seg = (lx0, lz0, lx1, lz1, hh) => {
        if (hh <= 0) return;
        const xa = Math.min(X(lx0), X(lx1)), xb = Math.max(X(lx0), X(lx1)), za = Math.min(cz + lz0, cz + lz1), zb = Math.max(cz + lz0, cz + lz1);
        const y = Math.min(H(xa, za), H(xb, zb), H(xa, zb), H(xb, za)) - 0.3;
        B(xa, za, xb, zb, y, y + 0.3 + hh, C.stone, M.brick);
        D(xa - 0.03, za - 0.03, xb + 0.03, zb + 0.03, y + 0.3 + hh, y + 0.38 + hh, C.stoneL, M.stone);
      };
      const T = 0.45;
      [2.7, 2.5, 1.2, 0, 0, 2.4, 2.9].forEach((h, i) => seg(-3.5 + i, -3 - T / 2, -2.5 + i, -3 + T / 2, h));
      [2.9, 2.6, 2.0, 1.3, 0.8, 0.5].forEach((h, i) => seg(3.5 - T / 2, -3 + i, 3.5 + T / 2, -2 + i, h));
      [0.6, 0.9, 0, 0, 1.5, 1.8, 2.2].forEach((h, i) => seg(-3.5 + i, 3 - T / 2, -2.5 + i, 3 + T / 2, h));
      [2.7, 0, 0, 2.2, 1.6, 0.9].forEach((h, i) => seg(-3.5 - T / 2, -3 + i, -3.5 + T / 2, -2 + i, h));
      { const y = H(X(3.1), cz - 2.6) - 0.3; B(Math.min(X(2.4), X(3.5)), cz - 3, Math.max(X(2.4), X(3.5)), cz - 1.9, y, y + 4.6, C.stone, M.brick); } // Schornstein
      for (let i = 0; i < 9; i++) {
        const lx = -3 + rr() * 6.5, lz = -2.5 + rr() * 6, s = 0.25 + rr() * 0.4, x = X(lx), z = cz + lz, y = H(x, z) - 0.1;
        B(x - s, z - s * 0.8, x + s, z + s * 0.8, y, y + s * (0.8 + rr()), C.stoneL, M.stone);
      }
      { const y = H(cx, cz); D(Math.min(X(-2.6), X(1.8)), cz + 0.6, Math.max(X(-2.6), X(1.8)), cz + 0.9, y + 0.1, y + 0.35, C.wood2, M.wood); } // umgestürzter Balken
      D(Math.min(X(-3.3), X(3.3)), cz - 2.8, Math.max(X(-3.3), X(3.3)), cz + 2.8, H(cx, cz) + 0.02, H(cx, cz) + 0.05, [0.5, 0.46, 0.4], M.tiles);
    }
    ruin(1); ruin(-1);

    // Felder im Osten: Weizen (man kann sich hineinducken), Acker, Kartoffeln; Silo, Heuballen, Vogelscheuche
    {
      const y = 1.1;
      for (const [x0, z0, x1, z1, k] of FIELDS) {
        if (k === 'wheat') { const wr = seeded(71); for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.58) for (let z = z0 + 0.3; z < z1 - 0.3; z += 1.5) { // Halmreihen in kurzen Stücken: Höhe und Farbe schwanken
          if (Math.abs(x - 46) < 0.5) continue; // Fahrspur
          const hh = 0.7 + wr() * 0.32, t = wr() * 0.08; D(x - 0.17, z, x + 0.17, Math.min(z1 - 0.3, z + 1.45), y - 0.1, y + hh, [0.84 + t, 0.7 + t, 0.34], M.grass); } }
        if (k === 'plow') for (let z = z0 + 0.6; z < z1; z += 1.2) D(x0 + 0.3, z - 0.25, x1 - 0.3, z + 0.25, y - 0.1, y + 0.14, [0.36, 0.26, 0.17], M.sand);
        if (k === 'crop') for (let z = z0 + 0.6; z < z1; z += 1.1) D(x0 + 0.4, z - 0.3, x1 - 0.4, z + 0.3, y - 0.1, y + 0.42, [0.25, 0.42, 0.18], M.grass);
      }
      // runde Heuballen (Deckung)
      for (const [x, z] of [[57, -59], [60.5, -61], [63, -57.5], [58.5, -56.2]]) {
        D(x - 0.75, z - 0.55, x + 0.75, z + 0.55, y, y + 1.2, C.hay, M.wood); D(x - 0.55, z - 0.75, x + 0.55, z + 0.75, y, y + 1.2, C.hay, M.wood);
        D(x - 0.78, z - 0.3, x + 0.78, z + 0.3, y + 0.1, y + 1.1, [0.78, 0.64, 0.3], M.wood);
        hide(true); B(x - 0.7, z - 0.7, x + 0.7, z + 0.7, y, y + 1.2, C.hay, M.wood); hide(false);
      }
      // Silo mit Kuppel und Leiter
      { const x = 68, z = -49.5; B(x - 1.9, z - 1.4, x + 1.9, z + 1.4, y - 0.3, y + 10, C.stoneL, M.concrete); B(x - 1.4, z - 1.9, x + 1.4, z + 1.9, y - 0.3, y + 10, C.stoneL, M.concrete);
        for (let i = 0; i < 4; i++) { const k = 1.7 - i * 0.4; D(x - k, z - k, x + k, z + k, y + 10 + i * 0.35, y + 10.35 + i * 0.35, C.metal, M.metal); }
        for (const yy of [2.5, 5, 7.5]) D(x - 1.95, z - 1.45, x + 1.95, z + 1.45, y + yy, y + yy + 0.12, C.metalD, M.metal);
        D(x - 1.97, z - 0.3, x - 1.9, z + 0.3, y + 0.4, y + 10, C.metalD, M.metal); }
      // Vogelscheuche
      { const x = 46, z = -55.5; D(x - 0.05, z - 0.05, x + 0.05, z + 0.05, y, y + 2.2, C.wood2, M.wood); D(x - 0.7, z - 0.04, x + 0.7, z + 0.04, y + 1.6, y + 1.7, C.wood2, M.wood);
        D(x - 0.25, z - 0.15, x + 0.25, z + 0.15, y + 1.1, y + 1.75, [0.55, 0.2, 0.15], M.plaster); D(x - 0.15, z - 0.15, x + 0.15, z + 0.15, y + 1.8, y + 2.1, C.hay, M.wood); D(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y + 2.1, y + 2.16, C.wood2, M.wood); D(x - 0.15, z - 0.15, x + 0.15, z + 0.15, y + 2.16, y + 2.35, C.wood2, M.wood); }
      // Feldränder: Zaunpfosten und ein Wassertrog
      for (let x = 38.5; x <= 66; x += 3.1) D(x - 0.06, -46.1, x + 0.06, -45.9, y, y + 1.1, C.wood2, M.wood);
      D(38.5, -46.04, 66, -45.96, y + 0.85, y + 0.92, C.wood, M.wood);
      B(52.6, -52, 53.6, -49.5, y, y + 0.6, C.metal, M.metal); D(52.7, -51.9, 53.5, -49.6, y + 0.5, y + 0.55, C.water, M.glass);
      vehicle('zv:Vehicle_Pickup', 64, -44.2, Math.PI / 2, y, 5.0, 1.9);
    }
    // Obstgarten im Westen mit Bienenstöcken, Geräteschuppen und Holzstapel
    {
      const y = 1.1, rr = seeded(55);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const x = -63 + i * 5.6 + (j % 2) * 1.2, z = -61 + j * 4.4; plant(j % 2 ? 'nt:CommonTree_4' : 'nt:CommonTree_3', x, z, rr() * 6, 4 + rr() * 1.2, 0.25); }
      for (let i = 0; i < 4; i++) { const x = -40.5, z = -62 + i * 1.6; B(x - 0.4, z - 0.35, x + 0.4, z + 0.35, y, y + 0.75, i % 2 ? C.yellow : C.white, M.paint); D(x - 0.48, z - 0.42, x + 0.48, z + 0.42, y + 0.75, y + 0.85, C.wood2, M.wood); }
      house(-66, -50, -60, -46, y, 'e', C.wood, C.roof2, { h: 2.8 });
      for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) { const z = -45.2 + 0.001 * i, x = -57 + i * 0.42 + l * 0.21; D(x - 0.2, -45.6, x + 0.2, -43.2, y + l * 0.38, y + 0.38 + l * 0.38, [0.5, 0.36, 0.22], M.wood); }
      hide(true); B(-57.2, -45.6, -55.2, -43.2, y, y + 1.1, C.wood, M.wood); hide(false);
      // alter Holzkarren
      { const x = -48, z = -47.5; B(x - 1.2, z - 0.7, x + 1.2, z + 0.7, y + 0.5, y + 1.0, C.wood, M.wood); D(x + 1.2, z - 0.05, x + 2.6, z + 0.05, y + 0.6, y + 0.7, C.wood2, M.wood);
        for (const s of [-1, 1]) Q('zk:Wheel', x, z + s * 0.78, Math.PI / 2, [0.9, 0.9, 0.2], { y: y }); }
    }

    // Tankstelle an der Straße zum Bahnhof (Deckung unter dem Dach, begehbarer Laden)
    {
      const y = 0.9;
      for (const [x, z] of [[4.6, 3], [11.4, 3], [4.6, 10], [11.4, 10]]) B(x - 0.2, z - 0.2, x + 0.2, z + 0.2, y, y + 4.4, C.white, M.paint);
      B(3.6, 2, 12.4, 11, y + 4.4, y + 4.9, C.white, M.paint); D(3.55, 1.95, 12.45, 11.05, y + 4.55, y + 4.8, C.red, M.paint);
      for (const px of [6.2, 9.8]) {
        B(px - 0.35, 4.2, px + 0.35, 8.8, y, y + 0.22, C.concrete, M.concrete);
        for (const pz of [5.2, 7.8]) { B(px - 0.28, pz - 0.4, px + 0.28, pz + 0.4, y + 0.22, y + 1.75, C.red, M.paint); D(px - 0.29, pz - 0.3, px + 0.29, pz + 0.3, y + 1.1, y + 1.55, C.white, M.paint); }
      }
      vehicle('kk:car_hatchback', 8, 6.5, 0.04, y, 4.0, 1.45);
      house(13, 2, 20.5, 12, y, 'w', C.plaster4, C.roof2, { flat: true, h: 3.2 });
      B(17.5, 3, 18.2, 6.5, y + 0.1, y + 1.1, C.wood2, M.wood);
      furn('fu:bookcaseOpen', 19.9, 8.5, -Math.PI / 2, [1.4, 1.9, 0.4], y + 0.1, [0.2, 0.7, 1.9]); furn('fu:kitchenFridgeLarge', 19.7, 10.8, -Math.PI / 2, [1, 1.8, 0.8], y + 0.1, [0.4, 0.5, 1.8]);
      D(12.96, 4, 13, 10, y + 2.5, y + 3.1, C.red, M.paint);
      B(21.6, -0.6, 21.9, -0.3, y, y + 6.5, C.metalD, M.metal); D(21.5, -1.9, 22, 1.2, y + 5, y + 7.2, C.yellow, M.paint); D(21.45, -1.9, 22.05, 1.2, y + 5.9, y + 6.3, C.red, M.paint);
      furn('zk:Wheels_Stack', 20.8, 13.2, 0.3, [0.9, null, 0.9], y, [0.45, 0.45, 1.0]); furn('kk:dumpster', 16, 13.6, 0, [1.8, null, 1.0], y, [0.9, 0.5, 1.2]);
      for (const [x, z] of [[12.6, 1.2], [13.4, 1.4]]) furn('zk:Barrel', x, z, x, [0.7, 1.05, 0.7], y, [0.35, 0.35, 1.05]);
    }
    // Teich mit Steg, Schilf, Ruderboot und Bank
    {
      const [px, pz, R, wy] = POND;
      D(px - R - 1, pz - R - 1, px + R + 1, pz + R + 1, wy - 0.02, wy, C.water, M.glass);
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, x = px + Math.cos(a) * (R + 0.3), z = pz + Math.sin(a) * (R + 0.3); Q(i % 2 ? 'nt:Plant_1' : 'nt:Plant_2', x, z, a, 1.1, { y: H(x, z) - 0.05 }); }
      const sy = 0.75; B(px + 2, pz - 0.7, px + R + 2.5, pz + 0.7, sy - 0.12, sy, C.wood, M.wood);
      for (let x = px + 2.4; x < px + R + 2.5; x += 1.6) for (const s of [-1, 1]) D(x - 0.08, pz + s * 0.6 - 0.08, x + 0.08, pz + s * 0.6 + 0.08, -0.3, sy + (s > 0 ? 0.9 : 0), C.wood2, M.wood);
      { const bx = px + 3.4, bz = pz + 1.7; D(bx - 1.3, bz - 0.5, bx + 1.3, bz + 0.5, wy - 0.15, wy + 0.25, [0.6, 0.32, 0.2], M.wood); D(bx - 1.7, bz - 0.3, bx - 1.3, bz + 0.3, wy - 0.05, wy + 0.25, [0.6, 0.32, 0.2], M.wood); D(bx - 0.2, bz - 0.45, bx + 0.2, bz + 0.45, wy + 0.1, wy + 0.18, C.wood2, M.wood); }
      furn('fu:chair', px - 2, pz - R - 2.2, Math.PI, 1.0, H(px - 2, pz - R - 2.2));
      { const x = px + 1.5, z = pz - R - 2.4, yb = H(x, z); B(x - 1, z - 0.25, x + 1, z + 0.25, yb, yb + 0.45, C.wood, M.wood); D(x - 1, z + 0.2, x + 1, z + 0.3, yb + 0.45, yb + 0.9, C.wood, M.wood); }
    }
    // Stromleitung entlang der Straße vom Dorf zum Bahnhof
    {
      const px = -5.6, pts = [-2, 10, 22, 34].map(z => [z, H(px, z)]);
      for (const [z, y] of pts) {
        B(px - 0.13, z - 0.13, px + 0.13, z + 0.13, y - 0.3, y + 8, C.wood2, M.wood);
        D(px - 1, z - 0.07, px + 1, z + 0.07, y + 7.4, y + 7.56, C.wood2, M.wood);
        for (const o of [-0.85, 0, 0.85]) D(px + o - 0.05, z - 0.05, px + o + 0.05, z + 0.05, y + 7.56, y + 7.8, C.white, M.paint);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], n = 8;
        for (const o of [-0.85, 0, 0.85]) for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n, hh = y0 + (y1 - y0) * t + 7.8 - 0.7 * 4 * t * (1 - t);
          D(px + o - 0.012, z0 + (z1 - z0) * k / n, px + o + 0.012, z0 + (z1 - z0) * (k + 1) / n, hh - 0.015, hh + 0.015, C.metalD, M.metal);
        }
      }
    }
    // Kontrollposten an der Straße zwischen Dorf und Stützpunkten
    function checkpoint(sx) {
      const x = 53 * sx, zc = -38.5, y = H(x, zc), X = v => x + v * sx;
      const bx0 = Math.min(X(-2), X(1)), bx1 = Math.max(X(-2), X(1));
      B(bx0, -46.4, bx1, -43.6, y - 0.4, y + 0.1, C.concrete, M.concrete);
      wall('x', bx0, bx1, -46.25, y + 0.1, 2.6, 0.3, C.olive, M.plaster);
      wall('x', bx0, bx1, -43.75, y + 0.1, 2.6, 0.3, C.olive, M.plaster, [WIN((bx0 + bx1) / 2, 1.6, 1.0, 2.1)]);
      wall('z', -46.1, -43.9, bx0 + 0.15, y + 0.1, 2.6, 0.3, C.olive, M.plaster, sx > 0 ? [DOOR(-45, 0.9)] : []);
      wall('z', -46.1, -43.9, bx1 - 0.15, y + 0.1, 2.6, 0.3, C.olive, M.plaster, sx < 0 ? [DOOR(-45, 0.9)] : []);
      D(bx0 - 0.3, -46.7, bx1 + 0.3, -43.3, y + 2.7, y + 2.95, C.olive2, M.wood);
      // Schranke (rot-weiß, offen befahrbar)
      const px = X(1.6); B(px - 0.15, -43.3, px + 0.15, -43, y, y + 1.2, C.metalD, M.metal);
      for (let i = 0; i < 7; i++) D(px - 0.06, -42.9 + i * 0.6, px + 0.06, -42.3 + i * 0.6, y + 1.0, y + 1.12, i % 2 ? C.white : C.red, M.paint);
      // Sandsackstellung auf der anderen Straßenseite
      sandbags(Math.min(X(-2.5), X(2.5)), -33.4, Math.max(X(-2.5), X(2.5)), -32.6, H(x, -33));
      sandbags(Math.min(X(2.5), X(3.3)), -33.4, Math.max(X(2.5), X(3.3)), -31, H(X(3), -32));
      for (const [lx, lz] of [[-3, -41.2], [-5, -40.8], [3.5, -35.8]]) Q('zk:TrafficCone_1', X(lx), lz, 0, 0.7, { y: H(X(lx), lz) });
      Q('zk:PlasticBarrier', X(-3.6), -35.4, Math.PI / 2, [1.6, null, null], { y: H(X(-3.6), -35.4) });
    }
    checkpoint(1); checkpoint(-1);

    // Strand im Nordwesten: Badesteg mit Booten, Strandhütten, Rettungsturm, Sonnenschirme, Palmen, Volleyballnetz
    {
      const px0 = -42, px1 = -39.6, dy = 0.92;
      B(px0, 65.2, px1, 79.6, dy - 0.15, dy, C.wood, M.wood);
      for (let z = 66; z < 79.6; z += 2.4) for (const x of [px0 + 0.1, px1 - 0.1]) D(x - 0.09, z - 0.09, x + 0.09, z + 0.09, -2.5, dy + 0.85, C.wood2, M.wood);
      D(px0, 66, px0 + 0.06, 79.6, dy + 0.75, dy + 0.85, C.wood2, M.wood); D(px1 - 0.06, 66, px1, 79.6, dy + 0.75, dy + 0.85, C.wood2, M.wood);
      const boat = (x, z, L, col, cabin, yb) => { // yb: Unterkante (im Wasser -1,2, an Land auf dem Sand)
        const b = yb === undefined ? -1.2 : yb, t = b + 0.85;
        D(x - 0.8, z - L / 2, x + 0.8, z + L / 2 - 0.6, b, t, col, M.paint); D(x - 0.5, z + L / 2 - 0.6, x + 0.5, z + L / 2, b + 0.1, t, col, M.paint);
        D(x - 0.72, z - L / 2 + 0.1, x + 0.72, z + L / 2 - 0.7, t - 0.03, t + 0.01, C.wood, M.wood);
        if (cabin) { D(x - 0.6, z - 0.6, x + 0.6, z + 0.6, t, t + 0.94, C.white, M.paint); D(x - 0.62, z + 0.6, x + 0.62, z + 0.62, t + 0.34, t + 0.84, C.glass, M.glass); }
      };
      boat(-44, 76, 4.6, C.blue, true); boat(-37.4, 75.4, 3.6, C.red, false); boat(-46.5, 68.6, 3.2, C.white, false, H(-46.5, 68.6) - 0.25);
      const cols = [C.red, C.blue, C.yellow, [0.3, 0.6, 0.45]];
      for (let i = 0; i < 4; i++) {
        const x = -100 + i * 4.2, z = 67.6, yb = H(x, z) - 0.25;
        B(x - 1.1, z - 1, x + 1.1, z + 1, yb, yb + 2.5, cols[i], M.wood);
        D(x - 1.3, z - 1.2, x + 1.3, z + 1.2, yb + 2.5, yb + 2.7, C.white, M.paint); D(x - 0.4, z + 1, x + 0.4, z + 1.03, yb + 0.25, yb + 2.0, C.wood2, M.wood);
      }
      { const x = -64, yb = H(x, 66.4) - 0.1; stairs(x, 66.2, 0, 1, 1.0, yb, 6, 0.37, 0.5, C.wood, M.wood);
        const py = yb + 2.22; B(x - 1.2, 69.2, x + 1.2, 71.6, py - 0.18, py, C.wood, M.wood);
        for (const [ox, oz] of [[-1.1, 69.3], [1, 69.3], [-1.1, 71.4], [1, 71.4]]) D(x + ox, oz, x + ox + 0.12, oz + 0.12, H(x + ox, oz) - 0.2, py + 2.2, C.white, M.paint);
        D(x - 1.2, 71.45, x + 1.2, 71.6, py, py + 0.9, C.red, M.paint); D(x - 1.2, 69.2, x - 1.05, 71.6, py, py + 0.9, C.red, M.paint); D(x + 1.05, 69.2, x + 1.2, 71.6, py, py + 0.9, C.red, M.paint);
        D(x - 1.5, 68.9, x + 1.5, 71.9, py + 2.2, py + 2.4, C.white, M.paint); }
      const rr = seeded(13);
      for (let i = 0; i < 9; i++) {
        const x = -88 + i * 6.2 + rr() * 2, z = 67.6 + rr() * 3.5, yb = H(x, z);
        if (Math.abs(x + 40.8) < 3 || Math.abs(x + 64) < 3) continue;
        Q(i % 2 ? 'detail-parasol-a' : 'detail-parasol-b', x, z, rr() * 6, 2.5, { y: yb - 0.05 });
        D(x + 0.6, z - 0.9, x + 1.5, z + 0.9, yb + 0.01, yb + 0.04, cols[i % 4], M.plaster);
      }
      for (const [x, z] of [[-106, 67], [-77, 66.6], [-22, 66.8], [-4, 67.4]]) plant('nt:PalmTree_1', x, z, x, 7.5, 0.25);
      { const z = 69.5, yb = H(-28, z); for (const x of [-31, -25]) D(x - 0.06, z - 0.06, x + 0.06, z + 0.06, yb - 0.2, yb + 2.45, C.white, M.paint); D(-31, z - 0.02, -25, z + 0.02, yb + 1.6, yb + 2.4, [0.9, 0.9, 0.88], M.plaster); }
    }
    // Hafen: Tanklager am Ostrand
    for (const [x, z] of [[109, 54], [109, 63]]) {
      const y = 0.6;
      B(x - 2.7, z - 1.9, x + 2.7, z + 1.9, y, y + 7, C.white, M.metal); B(x - 1.9, z - 2.7, x + 1.9, z + 2.7, y, y + 7, C.white, M.metal);
      D(x - 2.75, z - 1.95, x + 2.75, z + 1.95, y + 4.8, y + 5.6, [0.18, 0.4, 0.66], M.paint); D(x - 1.95, z - 2.75, x + 1.95, z + 2.75, y + 4.8, y + 5.6, [0.18, 0.4, 0.66], M.paint);
      for (let i = 0; i < 3; i++) { const k = 2.2 - i * 0.6; D(x - k, z - k, x + k, z + k, y + 7 + i * 0.3, y + 7.3 + i * 0.3, C.stoneL, M.metal); }
      D(x - 2.78, z - 0.25, x - 2.72, z + 0.25, y + 0.3, y + 7, C.metalD, M.metal);
      D(x - 6, z - 0.15, x - 2.7, z + 0.15, y + 0.6, y + 0.9, C.metal, M.metal);
    }
    // Gleisende im Hafen und Signale entlang der Strecke
    for (const zc of [57, 61]) { B(78, zc - 1.1, 79.2, zc + 1.1, 0.6, 1.4, C.metalD, M.metal); D(77.95, zc - 1.0, 78, zc + 1.0, 0.9, 1.3, C.red, M.paint); D(77.92, zc - 0.5, 77.95, zc + 0.5, 0.9, 1.3, C.white, M.paint); }
    for (const [x, on] of [[-96, 0], [-14, 1], [42, 0]]) {
      const z = 55.3; D(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0.6, 5, C.metalD, M.metal); D(x - 0.25, z - 0.2, x + 0.25, z + 0.2, 4.2, 5.4, C.dark || [0.12, 0.12, 0.13], M.metal);
      D(x - 0.12, z + 0.2, x + 0.12, z + 0.23, 4.95, 5.2, on ? [0.2, 1, 0.3] : [1, 0.15, 0.1], M.lamp); D(x - 0.12, z + 0.2, x + 0.12, z + 0.23, 4.45, 4.7, [0.15, 0.15, 0.15], M.metal);
    }
    // Dorfplatz: Marktstände (niedrige Deckung) und Blumenkästen
    {
      const y = 1.08, awn = [[C.red, C.white], [[0.2, 0.45, 0.3], C.white], [C.blue, C.yellow]];
      [[-5.6, -27], [5.6, -27], [-5.6, -37]].forEach(([x, z], i) => {
        B(x - 1.3, z - 0.45, x + 1.3, z + 0.45, y, y + 1.0, C.wood, M.wood);
        for (const [ox, oz] of [[-1.35, -0.85], [1.25, -0.85], [-1.35, 0.75], [1.25, 0.75]]) D(x + ox, z + oz, x + ox + 0.1, z + oz + 0.1, y, y + 2.3, C.wood2, M.wood);
        for (let k = 0; k < 6; k++) D(x - 1.5 + k * 0.5, z - 1.05, x - 1.0 + k * 0.5, z + 1.05, y + 2.3, y + 2.42, awn[i][k % 2], M.plaster);
        for (let k = 0; k < 4; k++) D(x - 1.1 + k * 0.58, z - 0.3, x - 0.7 + k * 0.58, z + 0.3, y + 1.0, y + 1.22, [[0.85, 0.2, 0.15], [0.95, 0.6, 0.12], [0.4, 0.65, 0.2], [0.85, 0.75, 0.2]][(k + i) % 4], M.plaster);
      });
      for (const [x, z] of [[-9.4, -30], [9.4, -34], [-9.4, -35]]) { B(x - 0.35, z - 0.9, x + 0.35, z + 0.9, y, y + 0.5, C.wood2, M.wood); Q('nt:Flowers', x, z, x, 0.5, { y: y + 0.45 }); }
    }
    // Sprungschanzen (Holzkante an der Absprungstelle, Reifenstapel daneben)
    for (const [rx, rz, dir] of RAMPS) {
      const ex = rx + dir * 7.5, ey = H(ex, rz);
      D(Math.min(ex, ex - dir * 0.3), rz - 2.3, Math.max(ex, ex - dir * 0.3), rz + 2.3, ey - 0.2, ey + 0.06, C.yellow, M.paint);
      for (const s of [-1, 1]) furn('zk:Wheels_Stack', rx + dir * 3.5, rz + s * 3.6, 0.4, [0.9, null, 0.9], H(rx + dir * 3.5, rz + s * 3.6), [0.45, 0.45, 1.0]);
    }

    // ------------------------------------------------------------ Grenzen, Meer
    W(-HX - 1, -HZ - 1, HX + 1, -HZ, -10, 40); W(-HX - 1, -HZ, -HX, 90, -10, 40); W(HX, -HZ, HX + 1, 90, -10, 40);
    W(-HX, 80, 14, 81, -10, 40); W(13.8, 72.5, 14.3, 81, -10, 40);
    D(-700, 60, 700, 900, -8, -0.8, C.water, M.glass);
    // Kulisse auf dem Meer: Segelboote, Fischkutter, Bojen, ein Frachter am Horizont
    for (const [x, z, k] of [[-70, 118, 0], [-18, 140, 1], [30, 126, 0], [-120, 150, 1]]) {
      D(x - 1.1, z - 3, x + 1.1, z + 2.2, -1.4, 0.2, k ? [0.75, 0.3, 0.2] : C.white, M.paint); D(x - 0.7, z + 2.2, x + 0.7, z + 3.2, -1.2, 0.2, k ? [0.75, 0.3, 0.2] : C.white, M.paint);
      if (k) { D(x - 0.9, z - 2.2, x + 0.9, z - 0.4, 0.2, 1.8, C.white, M.paint); D(x - 0.05, z - 0.2, x + 0.05, z - 0.1, 0.2, 5, C.metalD, M.metal); }
      else { D(x - 0.06, z - 0.3, x + 0.06, z - 0.18, 0.2, 8.5, C.white, M.paint); D(x - 0.03, z - 0.18, x + 0.03, z + 2.4, 1, 7.8, [0.95, 0.94, 0.9], M.plaster); D(x - 0.03, z - 2.4, x + 0.03, z - 0.3, 1.5, 6.5, [0.9, 0.4, 0.2], M.plaster); }
    }
    for (let i = 0; i < 6; i++) { const x = -100 + i * 22, z = 96 + (i % 2) * 4; D(x - 0.35, z - 0.35, x + 0.35, z + 0.35, -1, 0.5, i % 2 ? C.red : C.yellow, M.paint); }
    D(120, 230, 230, 252, -6, 9, C.hull2, M.metal); D(128, 233, 150, 249, 9, 17, C.white, M.plaster); for (let x = 156; x < 225; x += 7) D(x, 232, x + 6, 250, 9, 9 + 2.6 * (1 + (x % 3)), CONT[(x / 7 | 0) % CONT.length], M.metal);
    // Leuchtturm auf der Mole im Westen (Kulisse)
    D(-140, 84, -134, 90, -2, 1, C.stone, M.stone); D(-138.5, 85.5, -135.5, 88.5, 1, 14, C.white, M.plaster); D(-138.7, 85.3, -135.3, 88.7, 6, 8, C.red, M.paint); D(-138, 86, -136, 88, 14, 16, C.yellow, M.lamp);

    // ---------------------------------------------------------- Punkte, Spawns
    const points = [
      [-90, 2.5, -45, 8, 'Stützpunkt West', 'A'], [-50, 0.6, 57, 8, 'Bahnhof', 'B'], [0, 1.0, -32, 8, 'Dorf', 'C'],
      [62, 0.6, 54, 9, 'Hafen', 'D'], [90, 2.5, -45, 8, 'Stützpunkt Ost', 'E']
    ];
    const spawns = [];
    for (const sx of [1, -1]) {
      const tag = sx > 0 ? 'b0' : 'b1';
      for (const [x, z] of [[105, 8], [110, 10], [105, 14], [110, 16], [102, 17], [101, 9]]) spawns.push([x * sx, 40, z, tag]);
    }
    const near = [
      [[-80, -30], [-104, -40], [-78, -52], [-98, -50]],            // A
      [[-36, 52], [-66, 51], [-58, 36], [-40, 64]],                 // B
      [[-14, -26], [14, -38], [-4, -14], [12, -40]],                // C
      [[50, 46], [76, 49], [52, 63.8], [70, 63.8]],                     // D
      [[80, -30], [104, -40], [78, -52], [98, -50]]                 // E
    ];
    near.forEach((l, i) => l.forEach(([x, z]) => spawns.push([x, 40, z, i])));
    const items = [[-90, 40, -32], [90, 40, -32], [-26, 40, -32], [26, 40, -32], [-50, 40, 50.5], [62, 40, 45.5], [0, 40, 12], [-60, 40, 0], [60, 40, 0], [0, 40, -72]];
    // Fahrzeuge: in jedem Lager zwei zivile Quads und ein Militär-Quad, dazu neutrale an Dorf, Bahnhof, Hafen und Stützpunkten
    const vehicles = [];
    for (const sx of [1, -1]) {
      const yaw = sx > 0 ? Math.PI / 2 : -Math.PI / 2, team = sx > 0 ? 0 : 1;
      vehicles.push({ k: 'quad', p: [108 * sx, 9.8], yaw, team }, { k: 'quad', p: [108 * sx, 13.4], yaw, team }, { k: 'mquad', p: [108 * sx, 17], yaw, team });
    }
    vehicles.push({ k: 'quad', p: [-24, -40.5], yaw: Math.PI / 2, team: -1 }, { k: 'quad', p: [-70, 37], yaw: -Math.PI / 2, team: -1 }, { k: 'quad', p: [26, 55], yaw: Math.PI / 2, team: -1 },
      { k: 'mquad', p: [-78, -36], yaw: -Math.PI / 2, team: -1 }, { k: 'mquad', p: [78, -36], yaw: Math.PI / 2, team: -1 }, ...guns);
    return {
      HX, HZ, spawns, items, points, cpRate: 0.4, cpLimit: 300, big: true, vehicles,
      point: [points[2][0], points[2][1], points[2][2], points[2][3]],
      terrain: { x0: -HX - 70, z0: -HZ - 70, x1: HX + 70, z1: HZ + 50, cs: 2.5, h: H, paint },
      env: { sun: [0.5, 0.72, 0.3], sunCol: [3.1, 2.9, 2.6], ambT: [0.36, 0.42, 0.52], ambB: [0.25, 0.24, 0.2], fog: [0.72, 0.8, 0.88], fogD: 0.0042, skyZ: [0.22, 0.45, 0.82], skyH: [0.78, 0.85, 0.92], sunC: [1, 0.95, 0.85], clouds: 0.45 }
    };
  }

  // ------------------------------------------------------ Karte 6: Werk
  // Industriegelände für Suchen & Zerstören. Angreifer (Team 0) starten an der Laderampe im Osten, Verteidiger (Team 1) im Westen
  // zwischen den Plätzen. Wege: A-Lang (Norden, Containerlager), A-Halle (begehbare Lagerhalle mit Hochregalen), Mitte (Pförtnerhaus,
  // Schranke, Rohrbrücke), B-Gleis (Süden, Güterzug mit begehbarem Waggon). Die Werkstätten zwischen den Plätzen haben Fenster zur Mitte.
  // Alle Fenster: Brüstung 1 m, Sturz 2,2 m, Glas zerbrochen – man kann hindurchhechten (vor dem Fenster springen).
  function buildWerk(K) {
    const { B, D, Q, hide } = K, HX = 40, HZ = 30, M = MAT, R = seeded(4711), rr = (a, b) => a + (b - a) * R();
    const C = {
      asph: [0.3, 0.3, 0.32], asph2: [0.25, 0.25, 0.27], pad: [0.46, 0.46, 0.45], pad2: [0.52, 0.52, 0.5], floor: [0.5, 0.5, 0.49], tileF: [0.56, 0.55, 0.52],
      wall: [0.62, 0.62, 0.6], wall2: [0.5, 0.51, 0.52], wallD: [0.4, 0.41, 0.42], plas: [0.74, 0.71, 0.64], brick: [0.56, 0.33, 0.25], brick2: [0.47, 0.3, 0.24],
      shed: [0.5, 0.55, 0.58], roof: [0.36, 0.38, 0.4], trim: [0.82, 0.8, 0.74], glass: [0.16, 0.22, 0.28], glassL: [0.42, 0.55, 0.6],
      dark: [0.12, 0.12, 0.13], metal: [0.4, 0.42, 0.45], steel: [0.56, 0.58, 0.6], wood: [0.6, 0.43, 0.24], woodD: [0.42, 0.29, 0.16], card: [0.66, 0.5, 0.32],
      yel: [0.92, 0.72, 0.12], blk: [0.1, 0.1, 0.1], mark: [0.95, 0.92, 0.8], red: [0.72, 0.14, 0.12], white: [0.9, 0.9, 0.88], green: [0.2, 0.42, 0.28],
      rail: [0.35, 0.3, 0.27], sleeper: [0.33, 0.24, 0.16], gravel: [0.44, 0.42, 0.39], paintG: [0.36, 0.46, 0.42], paintB: [0.3, 0.4, 0.52], mach: [0.32, 0.46, 0.4],
      rackB: [0.15, 0.3, 0.6], rackO: [0.9, 0.46, 0.1], mesh: [0.3, 0.32, 0.34], sand: [0.62, 0.55, 0.4], tank: [0.78, 0.79, 0.78], wrap: [0.78, 0.82, 0.86],
      cR: [0.66, 0.22, 0.16], cB: [0.18, 0.36, 0.58], cG: [0.27, 0.47, 0.3], cY: [0.84, 0.6, 0.14], cW: [0.82, 0.82, 0.8], cO: [0.86, 0.42, 0.12],
      lamp: [1, 0.86, 0.55], lampW: [0.95, 0.97, 1], lampR: [1, 0.18, 0.12], oil: [0.14, 0.14, 0.15], pud: [0.2, 0.23, 0.27]
    };
    const dk = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    // nur Kollision – die Optik kommt aus Deko-Teilen (wird nie gezeichnet)
    const N = (x0, z0, x1, z1, y0, y1, c, m) => { B(x0, z0, x1, z1, y0, y1, c || C.dark, m === undefined ? M.metal : m); boxes[boxes.length - 1].nd = 1; };
    // Kollision unter einem 3D-Modell (ohne geladene Modelle als Ersatzgrafik sichtbar)
    const H = (x0, z0, x1, z1, y0, y1, c, m) => { hide(true); B(x0, z0, x1, z1, y0, y1, c, m); hide(false); };
    // Kasten in Längs-/Querkoordinaten: u entlang ax ('x' oder 'z'), v quer dazu, um (x, z)
    const ab = (f, x, z, ax, u0, u1, v0, v1, y0, y1, c, m) => ax === 'x' ? f(x + u0, z + v0, x + u1, z + v1, y0, y1, c, m) : f(x + v0, z + u0, x + v1, z + u1, y0, y1, c, m);
    const rg = (u0, u1, s) => s > 0 ? [u0, u1] : [-u1, -u0];
    const ryOf = (ax, s) => ax === 'z' ? (s > 0 ? 0 : Math.PI) : (s > 0 ? Math.PI / 2 : -Math.PI / 2); // Modell-Vorderseite (+z) zeigt in Richtung s entlang ax
    const oct = r => [[r, r * 0.42], [r * 0.42, r], [r * 0.74, r * 0.74]]; // Achteck (gestuft) aus drei Kästen

    // ---------------------------------------------------------------- Schrift (5×7-Raster) für Wandschilder
    const GL = {
      A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
      E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
      R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'], W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
      2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
      '<': ['0001', '0011', '0111', '1111', '0111', '0011', '0001'], '>': ['1000', '1100', '1110', '1111', '1110', '1100', '1000']
    };
    // (x, z) = linke obere Ecke auf der Wandfläche, y = Oberkante, (ux, uz) = Schreibrichtung, (nx, nz) = Wandnormale zum Betrachter, s = Pixelgröße
    const sign = (txt, x, z, y, ux, uz, nx, nz, s, col) => {
      let cx = 0;
      for (const ch of txt) {
        const g = GL[ch]; if (!g) { cx += 3; continue; }
        g.forEach((row, ri) => {
          for (let c = 0; c < row.length;) {
            if (row[c] !== '1') { c++; continue; }
            let e = c; while (e < row.length && row[e] === '1') e++;
            const u0 = (cx + c) * s, u1 = (cx + e) * s, y1 = y - ri * s;
            const xa = x + ux * u0, za = z + uz * u0, xb = x + ux * u1 + nx * 0.015, zb = z + uz * u1 + nz * 0.015;
            D(Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), y1 - s, y1, col, M.paint);
            c = e;
          }
        });
        cx += g[0].length + 1;
      }
    };

    // ---------------------------------------------------------------- Bauteile
    // Wand mit Öffnungen: ax 'x' = Wand entlang x von a0 bis a1, Dicke c0..c1 (in z); ax 'z' entsprechend.
    // ops: { a, b, y0, y1 } – y0 = 0: Tür (mit Zarge), sonst Fenster (Brüstung, Stahlrahmen mit Glasresten). bare = ohne Rahmen.
    // o.band: [{ s: −1 = Seite c0 / +1 = Seite c1, c, h, m }] – Anstrich innen bzw. Sockel außen.
    const wall = (ax, c0, c1, a0, a1, h, ops, col, mat, o) => {
      o = o || {};
      const box = (a, b, ya, yb) => ab(B, 0, 0, ax, a, b, c0, c1, ya, yb, col, mat);
      const dq = (a, b, e0, e1, ya, yb, c, m) => ab(D, 0, 0, ax, a, b, e0, e1, ya, yb, c, m);
      const cm = (c0 + c1) / 2, fc = o.fr || C.trim;
      const bands = (a, b, top) => { for (const q of o.band || []) { const hh = Math.min(q.h, top); if (b - a > 0.01 && hh > 0.01) dq(a, b, q.s < 0 ? c0 - 0.025 : c1, q.s < 0 ? c0 : c1 + 0.025, 0, hh, q.c, q.m || M.paint); } };
      let cur = a0;
      for (const p of (ops || []).slice().sort((p, q) => p.a - q.a)) {
        if (p.a > cur) { box(cur, p.a, 0, h); bands(cur, p.a, h); }
        if (p.y0 > 0) { box(p.a, p.b, 0, p.y0); bands(p.a, p.b, p.y0 - 0.06); }
        if (p.y1 < h) box(p.a, p.b, p.y1, h);
        cur = p.b;
        if (p.bare) continue;
        dq(p.a - 0.1, p.b + 0.1, c0 - 0.04, c1 + 0.04, p.y1, p.y1 + 0.16, fc, M.concrete); // Sturz
        if (p.y0 > 0) {
          dq(p.a - 0.06, p.b + 0.06, c0 - 0.08, c1 + 0.08, p.y0 - 0.06, p.y0, fc, M.concrete); // Fensterbank innen und außen
          dq(p.a, p.a + 0.05, cm - 0.03, cm + 0.03, p.y0, p.y1, C.dark, M.metal); dq(p.b - 0.05, p.b, cm - 0.03, cm + 0.03, p.y0, p.y1, C.dark, M.metal);
          dq(p.a, p.b, cm - 0.03, cm + 0.03, p.y1 - 0.05, p.y1, C.dark, M.metal);
          dq(p.a + 0.05, p.a + 0.32, cm - 0.008, cm + 0.008, p.y1 - 0.2, p.y1 - 0.05, C.glassL, M.glass); // Glasreste
          dq(p.a + 0.05, p.a + 0.15, cm - 0.008, cm + 0.008, p.y1 - 0.45, p.y1 - 0.2, C.glassL, M.glass);
          dq(p.b - 0.26, p.b - 0.05, cm - 0.008, cm + 0.008, p.y0, p.y0 + 0.13, C.glassL, M.glass);
        } else {
          dq(p.a - 0.1, p.a, c0 - 0.04, c1 + 0.04, 0, p.y1, o.dc || C.dark, M.metal); dq(p.b, p.b + 0.1, c0 - 0.04, c1 + 0.04, 0, p.y1, o.dc || C.dark, M.metal); // Zarge
        }
      }
      if (cur < a1) { box(cur, a1, 0, h); bands(cur, a1, h); }
    };
    // Fensterband (Glas, Sprossen, Kämpfer, Bank) auf einer Wandfläche: c = Lage der Fläche, s = Richtung nach außen
    const glaze = (ax, c, s, a0, a1, y0, y1, step) => {
      const e = (a, b) => s > 0 ? [c + a, c + b] : [c - b, c - a];
      ab(D, 0, 0, ax, a0 - 0.1, a1 + 0.1, ...e(0, 0.07), y0 - 0.1, y0, C.trim, M.concrete);
      ab(D, 0, 0, ax, a0, a1, ...e(0, 0.025), y0, y1, C.glass, M.glass);
      for (let a = a0; a <= a1 + 1e-6; a += step || 2.4) ab(D, 0, 0, ax, Math.min(a, a1) - 0.06, Math.min(a, a1) + 0.06, ...e(0, 0.05), y0, y1, C.dark, M.metal);
      ab(D, 0, 0, ax, a0, a1, ...e(0, 0.05), (y0 + y1) / 2 - 0.04, (y0 + y1) / 2 + 0.04, C.dark, M.metal);
    };
    // Gebäude aus vier Wänden (Nord z0 und Süd z1 über die volle Länge, West/Ost dazwischen); ops je Seite n/s/w/o; Flachdach mit Attika
    const bld = (x0, z0, x1, z1, h, t, col, mat, ops, o) => {
      o = o || {};
      const bd = inner => [...(o.band ? [{ ...o.band, s: inner }] : []), ...(o.plinth ? [{ ...o.plinth, s: -inner }] : [])];
      wall('x', z0, z0 + t, x0, x1, h, ops.n, col, mat, { fr: o.fr, band: bd(1) });
      wall('x', z1 - t, z1, x0, x1, h, ops.s, col, mat, { fr: o.fr, band: bd(-1) });
      wall('z', x0, x0 + t, z0 + t, z1 - t, h, ops.w, col, mat, { fr: o.fr, band: bd(1) });
      wall('z', x1 - t, x1, z0 + t, z1 - t, h, ops.o, col, mat, { fr: o.fr, band: bd(-1) });
      D(x0 + t, z0 + t, x1 - t, z1 - t, 0, 0.03, o.fc || C.floor, o.fm || M.tiles);
      if (o.roof === false) return;
      B(x0 - 0.08, z0 - 0.08, x1 + 0.08, z1 + 0.08, h, h + 0.25, C.roof, M.concrete);
      const a = o.par || 0.45, pc = o.pc || C.trim, y = h + 0.25;
      B(x0 - 0.12, z0 - 0.12, x1 + 0.12, z0 + 0.15, y, y + a, pc, M.concrete); B(x0 - 0.12, z1 - 0.15, x1 + 0.12, z1 + 0.12, y, y + a, pc, M.concrete);
      B(x0 - 0.12, z0 + 0.15, x0 + 0.15, z1 - 0.15, y, y + a, pc, M.concrete); B(x1 - 0.15, z0 + 0.15, x1 + 0.12, z1 - 0.15, y, y + a, pc, M.concrete);
    };
    // Rolltor (geschlossen, nur Optik) auf einer Wandfläche
    const rollDoor = (ax, c, s, a0, a1, y0, y1) => {
      const e = (a, b) => s > 0 ? [c + a, c + b] : [c - b, c - a];
      ab(D, 0, 0, ax, a0, a1, ...e(0, 0.04), y0, y1, C.wallD, M.metal);
      for (let y = y0 + 0.35; y < y1 - 0.1; y += 0.32) ab(D, 0, 0, ax, a0, a1, ...e(0.04, 0.06), y, y + 0.04, C.dark, M.metal);
      ab(D, 0, 0, ax, a0 - 0.15, a0, ...e(0, 0.1), y0, y1 + 0.1, C.dark, M.metal); ab(D, 0, 0, ax, a1, a1 + 0.15, ...e(0, 0.1), y0, y1 + 0.1, C.dark, M.metal);
      ab(D, 0, 0, ax, a0 - 0.2, a1 + 0.2, ...e(0, 0.35), y1, y1 + 0.5, C.steel, M.metal);
      for (let y = y0; y < y0 + 1.6; y += 0.4) for (const a of [a0 - 0.15, a1]) ab(D, 0, 0, ax, a, a + 0.15, ...e(0.1, 0.12), y, y + 0.2, C.yel, M.paint); // Warnanstrich an den Führungen
    };
    // Wandleuchte (Ausleger mit Schirm)
    const wlamp = (x, z, y, nx, nz) => {
      const ex = x + nx * 0.35, ez = z + nz * 0.35;
      D(Math.min(x, ex) - 0.03, Math.min(z, ez) - 0.03, Math.max(x, ex) + 0.03, Math.max(z, ez) + 0.03, y + 0.18, y + 0.24, C.dark, M.metal);
      D(ex - 0.2, ez - 0.2, ex + 0.2, ez + 0.2, y + 0.06, y + 0.2, C.dark, M.metal); D(ex - 0.15, ez - 0.15, ex + 0.15, ez + 0.15, y + 0.03, y + 0.06, C.lamp, M.lamp);
    };
    // Straßenlaterne (Modell); ry = Richtung des Auslegers
    const mast = (x, z, ry) => {
      H(x - 0.13, z - 0.13, x + 0.13, z + 0.13, 0, 6.4, C.metal, M.metal);
      Q('zk:StreetLights', x, z, ry, 6.64, { org: true });
      const lx = x + Math.sin(ry) * 2.52, lz = z + Math.cos(ry) * 2.52;
      D(lx - 0.17, lz - 0.17, lx + 0.17, lz + 0.17, 6.26, 6.29, C.lamp, M.lamp);
    };
    // Container als Kastenmodell: Rippen, Rahmen, Eckpfosten, Türen mit Verriegelungsstangen (door = Stirnseite +1/−1)
    const cont = (x, z, ax, col, y0, door) => {
      y0 = y0 || 0; door = door || 1;
      const hw = 1.22, hl = 3, h = 2.6, y1 = y0 + h, d2 = dk(col, 0.78);
      ab(B, x, z, ax, -hl, hl, -hw, hw, y0, y1, col, M.metal);
      const L = (u0, u1, v0, v1, ya, yb, c) => ab(D, x, z, ax, u0, u1, v0, v1, ya, yb, c, M.metal);
      for (let u = -hl + 0.35; u < hl - 0.3; u += 0.3) { L(u, u + 0.1, -hw - 0.03, -hw, y0 + 0.12, y1 - 0.12, d2); L(u, u + 0.1, hw, hw + 0.03, y0 + 0.12, y1 - 0.12, d2); }
      for (const [ya, yb] of [[y0, y0 + 0.12], [y1 - 0.12, y1]]) { L(-hl - 0.02, hl + 0.02, -hw - 0.05, -hw + 0.1, ya, yb, d2); L(-hl - 0.02, hl + 0.02, hw - 0.1, hw + 0.05, ya, yb, d2); }
      for (const u of [-hl - 0.03, hl - 0.15]) for (const v of [-hw - 0.05, hw - 0.13]) L(u, u + 0.18, v, v + 0.18, y0, y1 + 0.01, d2);
      const de = door > 0 ? hl : -hl - 0.03, dd = door > 0 ? 0.03 : -0.03;
      L(de, de + 0.03, -hw + 0.12, -0.01, y0 + 0.12, y1 - 0.12, dk(col, 0.9)); L(de, de + 0.03, 0.01, hw - 0.12, y0 + 0.12, y1 - 0.12, dk(col, 0.9));
      for (const v of [-0.85, -0.32, 0.32, 0.85]) {
        L(Math.min(de + dd, de + dd * 2), Math.max(de + dd, de + dd * 2), v - 0.025, v + 0.025, y0 + 0.14, y1 - 0.14, C.steel);
        L(Math.min(de + dd, de + dd * 2.6), Math.max(de + dd, de + dd * 2.6), v - 0.06, v + 0.06, y0 + 1.05, y0 + 1.2, C.dark);
      }
      L(-hl, hl, -hw, hw, y1, y1 + 0.02, d2);
    };
    // Container als 3D-Modell (rot oder grün) mit Kollision
    const contM = (x, z, ax, red, y0) => {
      y0 = y0 || 0;
      ab(H, x, z, ax, -3, 3, -1.22, 1.22, y0, y0 + 2.6, red ? C.cR : C.cG, M.metal);
      Q(red ? 'zk:Container_Red' : 'zk:Container_Green', x, z, ax === 'x' ? 0 : Math.PI / 2, [6, 2.6, 2.44], { y: y0 });
    };
    // Holzkiste mit Kanten, Bändern und Stempel
    const crate = (x, z, sx, sz, h, y0, c) => {
      y0 = y0 || 0; c = c || C.wood;
      const x0 = x - sx / 2, x1 = x + sx / 2, z0 = z - sz / 2, z1 = z + sz / 2, y1 = y0 + h, e = 0.08, o = 0.012, d = dk(c, 0.68);
      B(x0, z0, x1, z1, y0, y1, c, M.wood);
      for (const [a, b] of [[x0, z0], [x1 - e, z0], [x0, z1 - e], [x1 - e, z1 - e]]) D(a - o, b - o, a + e + o, b + e + o, y0 + 0.004, y1 - 0.004, d, M.wood);
      for (const yy of [y0 + 0.004, (y0 + y1) / 2 - e / 2, y1 - e]) D(x0 - o, z0 - o, x1 + o, z1 + o, yy, yy + e - 0.004, d, M.wood);
      if (sx > 0.9 && h > 0.8) { D(x - 0.22, z0 - o - 0.006, x + 0.22, z0, y0 + h * 0.66, y0 + h * 0.66 + 0.1, C.blk, M.paint); D(x - 0.12, z0 - o - 0.006, x + 0.12, z0, y0 + h * 0.66 - 0.16, y0 + h * 0.66 - 0.08, C.blk, M.paint); }
    };
    // Fass (Modell) und Palettenstapel (Modelle) mit Kollision
    const barrel = (x, z, y) => { y = y || 0; H(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y, y + 0.92, C.cB, M.metal); Q('zk:Barrel', x, z, rr(0, 6.3), [0.6, 0.92, 0.6], { y }); };
    const pallets = (x, z, n, rot) => {
      const w = rot ? 1.2 : 0.9, d = rot ? 0.9 : 1.2;
      H(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, n * 0.14, C.woodD, M.wood);
      for (let i = 0; i < n; i++) Q(i === n - 1 && R() < 0.4 ? 'zk:Pallet_Broken' : 'zk:Pallet', x + rr(-0.03, 0.03), z + rr(-0.03, 0.03), (rot ? Math.PI / 2 : 0) + rr(-0.06, 0.06), [0.9, 0.14, 1.2], { y: i * 0.14 });
    };
    // Betonleitwand (New-Jersey-Profil): breiter Fuß, schmaler Kopf, Warnanstrich an den Enden
    const jersey = (x, z, len, ax) => {
      ab(B, x, z, ax, -len / 2, len / 2, -0.31, 0.31, 0, 0.3, C.wall, M.concrete); ab(B, x, z, ax, -len / 2, len / 2, -0.15, 0.15, 0.3, 0.82, C.wall, M.concrete);
      ab(D, x, z, ax, -len / 2 + 0.01, len / 2 - 0.01, -0.23, 0.23, 0.28, 0.42, C.wall, M.concrete);
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) ab(D, x, z, ax, ...rg(len / 2 - 0.3 - k * 0.4, len / 2 - 0.12 - k * 0.4, s), -0.17, 0.17, 0.44, 0.78, k ? C.blk : C.yel, M.paint);
    };
    // Sandsackwall
    const sandbags = (x0, z0, x1, z1, h) => {
      B(x0, z0, x1, z1, 0, h, C.sand, M.sand);
      for (let y = 0.2; y < h - 0.05; y += 0.2) D(x0 - 0.03, z0 - 0.03, x1 + 0.03, z1 + 0.03, y - 0.05, y - 0.01, dk(C.sand, 0.8), M.sand);
      D(x0 + 0.03, z0 + 0.03, x1 - 0.03, z1 - 0.03, h, h + 0.06, dk(C.sand, 1.05), M.sand);
    };
    // Kabeltrommel (stehend), Achse entlang ax
    const drum = (x, z, ax, r) => {
      const w = 0.9, disc = (u0, u1, rd, c) => { for (const [a, b] of oct(rd)) ab(D, x, z, ax, u0, u1, -a, a, r - b, r + b, c, M.wood); };
      disc(-w / 2, -w / 2 + 0.08, r, C.wood); disc(w / 2 - 0.08, w / 2, r, C.wood); disc(-w / 2 + 0.08, w / 2 - 0.08, r * 0.72, C.dark);
      ab(N, x, z, ax, -w / 2, w / 2, -r * 0.9, r * 0.9, 0, 2 * r);
    };
    // stehender Tank (achteckig) mit flachem Kegeldach und Schweißnähten
    const tankV = (x, z, r, y0, y1, c) => {
      for (const [a, b] of oct(r)) B(x - a, z - b, x + a, z + b, y0, y1, c, M.metal);
      for (const [k, dy] of [[0.85, 0.22], [0.55, 0.45], [0.2, 0.6]]) for (const [a, b] of oct(r * k)) D(x - a, z - b, x + a, z + b, y1, y1 + dy, c, M.metal);
      for (let y = y0 + 1.3; y < y1 - 0.3; y += 1.5) for (const [a, b] of oct(r + 0.02)) D(x - a, z - b, x + a, z + b, y, y + 0.05, dk(c, 0.86), M.metal);
    };
    // Gabelstapler: Optik aus Teilen, Kollision aus drei Kästen; (x, z) = Mitte, Gabeln in Richtung s entlang ax
    const forklift = (x, z, ax, s, load) => {
      const P = (u0, u1, v0, v1, y0, y1, c, m) => ab(D, x, z, ax, ...rg(u0, u1, s), v0, v1, y0, y1, c, m || M.paint);
      const Nc = (u0, u1, v0, v1, y0, y1) => ab(N, x, z, ax, ...rg(u0, u1, s), v0, v1, y0, y1);
      Nc(-1.15, 1.05, -0.62, 0.62, 0, 1.3); Nc(1.05, 1.3, -0.45, 0.45, 0, 2.6); Nc(-0.66, 0.62, -0.6, 0.6, 2.1, 2.2);
      const Y = C.yel, Yd = dk(C.yel, 0.78);
      P(-1.05, 1.0, -0.58, 0.58, 0.28, 0.95, Y); P(-1.15, -0.72, -0.6, 0.6, 0.25, 1.3, Yd, M.metal);
      P(-0.7, 0.45, -0.5, 0.5, 0.95, 1.0, C.dark, M.metal); P(-0.55, -0.15, -0.25, 0.25, 1.0, 1.12, C.dark); P(-0.62, -0.52, -0.25, 0.25, 1.12, 1.62, C.dark);
      P(0.18, 0.3, -0.05, 0.05, 1.0, 1.42, C.dark, M.metal); P(0.12, 0.36, -0.18, 0.18, 1.42, 1.47, C.dark, M.metal);
      for (const u of [-0.6, 0.55]) for (const v of [-0.53, 0.53]) P(u - 0.03, u + 0.03, v - 0.03, v + 0.03, 1.0, 2.15, C.dark, M.metal);
      P(-0.66, 0.62, -0.58, 0.58, 2.12, 2.18, C.dark, M.metal); P(-0.1, 0.1, -0.1, 0.1, 2.18, 2.3, C.cO, M.lamp);
      for (const u of [-0.65, 0.6]) for (const [v0, v1] of [[-0.64, -0.5], [0.5, 0.64]]) P(u - 0.28, u + 0.28, v0, v1, 0, 0.56, C.blk, M.plain);
      for (const v of [-0.4, 0.34]) P(1.05, 1.15, v, v + 0.06, 0.1, 2.6, C.dark, M.metal);
      P(1.05, 1.15, -0.4, 0.4, 2.5, 2.6, C.dark, M.metal); P(1.15, 1.22, -0.45, 0.45, 0.25, 0.9, C.dark, M.metal);
      for (const v of [-0.34, 0.24]) P(1.22, 2.3, v, v + 0.1, 0.08, 0.13, C.steel, M.metal);
      if (load) { Nc(1.25, 2.35, -0.55, 0.55, 0, 1.2); P(1.25, 2.35, -0.55, 0.55, 0.13, 0.27, C.woodD, M.wood); P(1.3, 2.3, -0.5, 0.5, 0.27, 1.15, C.wrap); P(1.29, 2.31, -0.04, 0.04, 0.27, 1.16, C.dark); }
    };
    // Lkw (Modell) mit Kollision: Kabine zeigt in Richtung s entlang ax, Länge 7 m
    const lkw = (x, z, ax, s) => {
      ab(H, x, z, ax, ...rg(-3.5, 1.0, s), -1.2, 1.2, 0, 3.2, C.cW, M.metal); ab(H, x, z, ax, ...rg(1.0, 3.5, s), -1.15, 1.15, 0, 2.45, C.cB, M.metal);
      Q('zv:Vehicle_Truck', x, z, ryOf(ax, s), [2.5, null, 7]);
    };
    const pickup = (x, z, ax, s) => {
      ab(H, x, z, ax, -2.45, 2.45, -1.0, 1.0, 0, 1.06, C.cR, M.metal); ab(H, x, z, ax, ...rg(-0.42, 0.92, s), -0.92, 0.92, 1.06, 1.7, C.cR, M.metal);
      Q('zv:Vehicle_Pickup', x, z, ryOf(ax, s), [2.1, null, 4.9]);
    };
    // Ware auf einer Palette (für Regale und Lagerflächen): Kartons, Kiste, Säcke, Folie oder Fässer
    const goods = (x0, z0, x1, z1, y0, ymax, k) => {
      const hp = 0.14, top = Math.min(ymax, y0 + hp + (k === 4 ? 0.88 : rr(0.7, 1.15)));
      for (const u of [0.06, 0.5, 0.94]) { const xm = x0 + (x1 - x0) * u; D(xm - 0.05, z0, xm + 0.05, z1, y0, y0 + hp * 0.7, C.woodD, M.wood); }
      D(x0, z0, x1, z1, y0 + hp * 0.7, y0 + hp, C.wood, M.wood);
      const a0 = x0 + 0.04, a1 = x1 - 0.04, b0 = z0 + 0.04, b1 = z1 - 0.04, xm = (a0 + a1) / 2, zm = (b0 + b1) / 2, ym = (y0 + hp + top) / 2;
      if (k === 4) { // Fässer: vier achteckige Fässer
        N(a0, b0, a1, b1, y0, top);
        for (const fx of [0.27, 0.73]) for (const fz of [0.27, 0.73]) {
          const cx = x0 + (x1 - x0) * fx, cz = z0 + (z1 - z0) * fz, r = Math.min(x1 - x0, z1 - z0) * 0.23, col = [C.cB, C.red, C.green][Math.floor(R() * 3)];
          for (const [a, b] of oct(r)) D(cx - a, cz - b, cx + a, cz + b, y0 + hp, top, col, M.metal);
          for (const y of [y0 + hp + 0.28, top - 0.3]) for (const [a, b] of oct(r + 0.012)) D(cx - a, cz - b, cx + a, cz + b, y, y + 0.04, dk(col, 0.7), M.metal);
        }
        return;
      }
      B(a0, b0, a1, b1, y0, top, [C.card, C.wood, C.sand, C.wrap][k], [M.plain, M.wood, M.sand, M.paint][k]);
      if (k === 0) { // Kartons: Fugen und Klebeband
        const sc = dk(C.card, 0.72);
        D(xm - 0.012, b0 - 0.008, xm + 0.012, b1 + 0.008, y0 + hp, top + 0.005, sc, M.plain); D(a0 - 0.008, zm - 0.012, a1 + 0.008, zm + 0.012, y0 + hp, top + 0.005, sc, M.plain);
        D(a0 - 0.008, b0 - 0.008, a1 + 0.008, b1 + 0.008, ym - 0.012, ym + 0.012, sc, M.plain);
        D(a0 + 0.05, zm - 0.05, a1 - 0.05, zm + 0.05, top, top + 0.006, [0.76, 0.66, 0.46], M.paint);
      } else if (k === 1) { const d = dk(C.wood, 0.68); D(a0 - 0.012, b0 - 0.012, a1 + 0.012, b1 + 0.012, y0 + hp + 0.02, y0 + hp + 0.1, d, M.wood); D(a0 - 0.012, b0 - 0.012, a1 + 0.012, b1 + 0.012, top - 0.08, top - 0.004, d, M.wood); }
      else if (k === 2) { for (let y = y0 + hp + 0.18; y < top - 0.05; y += 0.18) D(a0 - 0.02, b0 - 0.02, a1 + 0.02, b1 + 0.02, y - 0.03, y, dk(C.sand, 0.8), M.sand); }
      else { for (const u of [0.3, 0.7]) { const xs = a0 + (a1 - a0) * u; D(xs - 0.02, b0 - 0.006, xs + 0.02, b1 + 0.006, y0 + hp, top + 0.004, C.dark, M.plain); } }
    };
    // Hochregal entlang x: Ständer (blau), Traversen (orange) auf drei Ebenen, Gitterböden, Ware; fill(Fach, Ebene) → true = belegt
    const rack = (x0, x1, z0, z1, fill) => {
      const nb = Math.round((x1 - x0) / 3), bw = (x1 - x0) / nb, P = 0.1, lv = [1.5, 3.0, 4.5], top = 5.3;
      for (let i = 0; i <= nb; i++) {
        const x = x0 + i * bw;
        for (const zz of [z0, z1 - P]) { B(x - P / 2, zz, x + P / 2, zz + P, 0, top, C.rackB, M.metal); D(x - 0.1, zz - 0.03, x + 0.1, zz + P + 0.03, 0, 0.025, C.dark, M.metal); }
        for (const y of [0.35, 1.1, 2.3, 3.8]) D(x - 0.022, z0 + P, x + 0.022, z1 - P, y, y + 0.045, C.rackB, M.metal);
      }
      for (const y of lv) {
        B(x0, z0, x1, z0 + P, y, y + 0.12, C.rackO, M.metal); B(x0, z1 - P, x1, z1, y, y + 0.12, C.rackO, M.metal);
        B(x0 + P / 2, z0 + P, x1 - P / 2, z1 - P, y + 0.05, y + 0.08, C.mesh, M.metal);
      }
      // Rammschutz (gelb-schwarz) an den Stirnseiten
      for (const x of [x0 - 0.25, x1 + 0.05]) { B(x, z0 - 0.05, x + 0.2, z1 + 0.05, 0, 0.45, C.yel, M.paint); D(x - 0.004, z0 - 0.054, x + 0.204, z1 + 0.054, 0.15, 0.28, C.blk, M.paint); }
      for (let i = 0; i < nb; i++) for (let l = 0; l < 4; l++) {
        if (!fill(i, l)) continue;
        const yb = l ? lv[l - 1] + 0.08 : 0, ymax = l < 3 ? lv[l] - 0.06 : yb + 1.25, k = l === 0 && R() < 0.25 ? 4 : Math.floor(R() * 4);
        for (const q of [0, 1]) {
          const ax0 = x0 + i * bw + P / 2 + 0.1 + q * (bw - P) / 2, ax1 = ax0 + (bw - P) / 2 - 0.2;
          goods(ax0, z0 + P + 0.02, ax1, z1 - P - 0.02, yb, ymax, R() < 0.7 ? k : Math.floor(R() * 4));
        }
      }
    };

    // ================================================================ Boden
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.asph, M.asphalt);
    D(-200, -170, 200, 170, -1.4, -0.06, C.asph, M.asphalt);
    for (let i = 0; i < 22; i++) { const x = rr(-38, 36), z = rr(-28.5, 28), w = rr(0.8, 2.6), d = rr(0.6, 1.8); D(x, z, x + w, z + d, 0, 0.012, C.asph2, M.asphalt); } // Flickstellen
    D(-39.9, -29.9, -12.1, -8.1, 0, 0.02, C.pad, M.concrete);    // Platz A
    D(-39.9, -8.05, -12.1, 8.05, 0, 0.018, C.pad2, M.concrete);  // Verteidiger und Werkstätten
    D(-39.9, 8.1, -12.1, 21.8, 0, 0.02, C.pad, M.concrete);      // Platz B
    D(-12, -7.95, 14, 7.95, 0, 0.015, C.pad2, M.concrete);       // Mitte
    D(14.1, -13, 35.95, 13, 0, 0.02, C.pad, M.concrete);         // Hof vor der Laderampe
    // Ölflecken und Pfützen (Pfützen spiegeln)
    for (const [x, z, w, d] of [[2, -3, 1.4, 0.9], [-8, 5.5, 0.9, 0.7], [27, -7, 1.6, 1.0], [24, 6.5, 1.1, 0.8], [-30, -2, 1.0, 1.3], [8, -26.5, 1.3, 0.8], [-6, 20.4, 1.5, 0.9], [30, 17, 1.2, 1.0], [-22, -12, 0.9, 0.7]])
      D(x, z, x + w, z + d, 0, 0.024, C.oil, M.asphalt);
    for (const [x, z, w, d] of [[-1.5, 5.6, 2.2, 1.3], [19.5, -10.5, 2.6, 1.6], [-16, 13.2, 1.8, 1.4], [3.5, -28.4, 2.0, 1.2], [26, 27.2, 2.4, 1.3]]) {
      D(x, z, x + w, z + d, 0, 0.026, C.pud, M.glass); D(x + 0.3, z - 0.25, x + w - 0.4, z + d + 0.25, 0, 0.026, C.pud, M.glass);
    }
    // Fahrbahnmarkierungen: gelbe Gehweglinien entlang der Hallen, Parkstreifen im Hof, Pfeile
    D(-12, -7.62, 14, -7.5, 0, 0.03, C.yel, M.paint); D(-12, 7.5, 14, 7.62, 0, 0.03, C.yel, M.paint);
    for (let z = -11; z <= 11; z += 2.75) if (Math.abs(z) > 1.5) D(18.5, z - 0.06, 22.5, z + 0.06, 0, 0.03, C.mark, M.paint);
    for (const x of [-9, 0, 9]) { D(x, -0.08, x + 2.4, 0.08, 0, 0.03, C.mark, M.paint); for (let k = 0; k < 4; k++) D(x - 0.15 * k, -0.25 + 0.06 * k, x - 0.15 * k + 0.15, 0.25 - 0.06 * k, 0, 0.03, C.mark, M.paint); }

    // ================================================================ Außenmauer (Betonfertigteile), Pfeiler, Abdeckung, Stacheldraht
    B(-HX - 1, -HZ - 1, HX + 1, -HZ, 0, 6, C.wall, M.concrete); B(-HX - 1, HZ, HX + 1, HZ + 1, 0, 6, C.wall, M.concrete);
    B(-HX - 1, -HZ, -HX, HZ, 0, 6, C.wall, M.concrete); B(HX, -HZ, HX + 1, HZ, 0, 6, C.wall, M.concrete);
    for (let x = -36; x <= 36; x += 6) { D(x - 0.3, -HZ, x + 0.3, -HZ + 0.22, 0, 6.15, C.wall2, M.concrete); D(x - 0.3, HZ - 0.22, x + 0.3, HZ, 0, 6.15, C.wall2, M.concrete); }
    for (let z = -24; z <= 24; z += 6) { D(-HX, z - 0.3, -HX + 0.22, z + 0.3, 0, 6.15, C.wall2, M.concrete); D(HX - 0.22, z - 0.3, HX, z + 0.3, 0, 6.15, C.wall2, M.concrete); }
    D(-HX - 1.1, -HZ - 1.1, HX + 1.1, -HZ + 0.08, 6, 6.15, C.wall2, M.concrete); D(-HX - 1.1, HZ - 0.08, HX + 1.1, HZ + 1.1, 6, 6.15, C.wall2, M.concrete);
    D(-HX - 1.1, -HZ, -HX + 0.08, HZ, 6, 6.15, C.wall2, M.concrete); D(HX - 0.08, -HZ, HX + 1.1, HZ, 6, 6.15, C.wall2, M.concrete);
    for (const [ax, c, a0, a1] of [['x', -HZ - 0.5, -HX - 0.5, HX + 0.5], ['x', HZ + 0.5, -HX - 0.5, HX + 0.5], ['z', -HX - 0.5, -HZ, HZ], ['z', HX + 0.5, -HZ, HZ]]) {
      for (let a = a0; a <= a1 + 0.01; a += 3) ab(D, 0, 0, ax, a - 0.03, a + 0.03, c - 0.03, c + 0.03, 6.15, 6.85, C.dark, M.metal);
      for (const y of [6.36, 6.54, 6.72]) ab(D, 0, 0, ax, a0, a1, c - 0.012, c + 0.012, y, y + 0.022, C.steel, M.metal);
    }
    for (let i = 0; i < 48; i++) { // Wasserflecken (dunkle Schlieren von oben)
      const sd = i % 4, w = rr(0.25, 0.9), y0 = rr(2.6, 5.4), c = dk(C.wall, rr(0.8, 0.9));
      if (sd < 2) { const a = rr(-38, 37), z = sd ? HZ - 0.012 : -HZ; D(a, z, a + w, z + 0.012, y0, 6, c, M.concrete); }
      else { const a = rr(-28, 27), x = sd === 3 ? HX - 0.012 : -HX; D(x, a, x + 0.012, a + w, y0, 6, c, M.concrete); }
    }
    for (const x of [-30, -6, 18]) { wlamp(x, -HZ, 4.4, 0, 1); wlamp(x, HZ, 4.4, 0, -1); }
    wlamp(-HX, -14, 4.4, 1, 0); wlamp(-HX, 14, 4.4, 1, 0);
    // große Platzschilder an der Mauer
    sign('A', -27, -HZ, 5.0, 1, 0, 0, 1, 0.45, C.yel); sign('B', -21, HZ, 5.0, -1, 0, 0, -1, 0.45, C.yel);

    // ================================================================ Lagerhalle Nord (A-Halle, begehbar)
    // Klinker mit Betonsockel und hohem Fensterband, innen Hochregale, Brückenkran und Hängelampen.
    // Eingänge: Rolltor Ost (Angreiferseite), Tür West (zum Platz A), Fenster zur A-Lang und je zwei Fenster in Ost- und Westwand.
    {
      const x0 = -12, z0 = -22, x1 = 14, z1 = -8, h = 7.5, t = 0.35, W = { y0: 1.0, y1: 2.2 };
      bld(x0, z0, x1, z1, h, t, C.brick, M.brick, {
        n: [{ a: -8.6, b: -7.4, ...W }, { a: -1.6, b: -0.4, ...W }, { a: 5.4, b: 6.6, ...W }], s: [],
        w: [{ a: -20.6, b: -18.6, y0: 0, y1: 3.0 }, { a: -12.6, b: -11.4, ...W }],
        o: [{ a: -20.6, b: -19.4, ...W }, { a: -17.2, b: -12.8, y0: 0, y1: 4.6, bare: 1 }, { a: -10.4, b: -9.2, ...W }]
      }, { band: { c: C.paintG, h: 1.3 }, plinth: { c: C.wall2, h: 0.7, m: M.concrete }, roof: false, fc: C.floor, fm: M.concrete });
      // Dach mit Attika, Lichtband, Lüftern und Schornstein
      B(x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, h, h + 0.35, C.roof, M.roof);
      B(x0 - 0.22, z0 - 0.22, x1 + 0.22, z0 + 0.12, h + 0.35, h + 0.8, C.trim, M.concrete); B(x0 - 0.22, z1 - 0.12, x1 + 0.22, z1 + 0.22, h + 0.35, h + 0.8, C.trim, M.concrete);
      B(x0 - 0.22, z0 + 0.12, x0 + 0.12, z1 - 0.12, h + 0.35, h + 0.8, C.trim, M.concrete); B(x1 - 0.12, z0 + 0.12, x1 + 0.22, z1 - 0.12, h + 0.35, h + 0.8, C.trim, M.concrete);
      D(-9, -15.8, 11, -14.2, h + 0.35, h + 0.95, C.glassL, M.glass);
      for (let x = -9; x <= 11.01; x += 2) D(x - 0.06, -15.85, x + 0.06, -14.15, h + 0.35, h + 1.0, C.dark, M.metal);
      D(-9.05, -15.85, 11.05, -15.75, h + 0.9, h + 1.0, C.dark, M.metal); D(-9.05, -14.25, 11.05, -14.15, h + 0.9, h + 1.0, C.dark, M.metal);
      for (const x of [-6, 4]) { B(x - 0.8, -20, x + 0.8, -18.4, h + 0.35, h + 1.1, C.steel, M.metal); D(x - 0.9, -20.1, x + 0.9, -18.3, h + 1.1, h + 1.2, C.dark, M.metal); for (let k = 0; k < 4; k++) D(x - 0.82, -19.9 + k * 0.4, x + 0.82, -19.75 + k * 0.4, h + 0.5, h + 0.95, C.dark, M.metal); }
      B(-10.6, -21.2, -9.4, -20.0, h + 0.35, h + 4.5, C.brick2, M.brick); D(-10.75, -21.35, -9.25, -19.85, h + 4.5, h + 4.75, C.wall2, M.concrete);
      // Fassade: Lisenen, Fensterbänder außen und innen, Rolltor Süd (geschlossen), Wandleuchten, Fallrohre
      for (const x of [-4.6, 2.6, 9.6]) { D(x - 0.25, z0 - 0.15, x + 0.25, z0, 0, h, C.brick2, M.brick); D(x - 0.25, z1, x + 0.25, z1 + 0.15, 0, h, C.brick2, M.brick); }
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) D(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, h, C.brick2, M.brick);
      glaze('x', z0, -1, x0 + 1.2, x1 - 1.2, 4.6, 6.4); glaze('x', z1, 1, x0 + 1.2, x1 - 1.2, 4.6, 6.4);
      glaze('x', z0 + t, 1, x0 + 1.2, x1 - 1.2, 4.6, 6.4); glaze('x', z1 - t, -1, x0 + 1.2, x1 - 1.2, 4.6, 6.4);
      glaze('z', x0, -1, z0 + 1.2, z1 - 1.2, 4.6, 6.4); glaze('z', x0 + t, 1, z0 + 1.2, z1 - 1.2, 4.6, 6.4);
      glaze('z', x1, 1, z0 + 1.0, z1 - 1.0, 5.2, 6.4, 2.0); glaze('z', x1 - t, -1, z0 + 1.0, z1 - 1.0, 5.3, 6.4, 2.0);
      rollDoor('x', z1, 1, 2, 7, 0, 4.2);
      for (const [x, z, nx, nz] of [[-10, z1, 0, 1], [9.5, z1, 0, 1], [x1, -18.6, 1, 0], [x1, -11.4, 1, 0], [x0, -17.6, -1, 0], [-4, z0, 0, -1], [8, z0, 0, -1]]) wlamp(x, z, 3.4, nx, nz);
      for (const [x, z] of [[x0 - 0.12, z0 + 0.6], [x1 + 0.02, z1 - 0.7], [x0 - 0.12, z1 - 0.7]]) D(x, z - 0.06, x + 0.1, z + 0.06, 0, h + 0.3, C.wallD, M.metal);
      // Rolltor Ost: offen, Wickelkasten innen, Führungen mit Warnanstrich, Anfahrschutz
      D(x1 - t - 0.55, -17.45, x1 - t, -12.55, 4.6, 5.2, C.steel, M.metal); D(x1 - t - 0.06, -17.2, x1 - 0.02, -12.8, 4.42, 4.6, C.wallD, M.metal);
      for (const z of [-17.38, -12.8]) for (let y = 0; y < 4.6; y += 0.5) D(x1 - 0.02, z, x1 + 0.06, z + 0.18, y, y + 0.25, (y / 0.5) % 2 ? C.blk : C.yel, M.paint);
      for (const z of [-17.75, -12.25]) { B(14.35, z - 0.14, 14.63, z + 0.14, 0, 1.15, C.yel, M.paint); for (const y of [0.3, 0.75]) D(14.34, z - 0.145, 14.64, z + 0.145, y, y + 0.15, C.blk, M.paint); }
      for (let z = -17.2; z < -12.8; z += 0.4) D(x1 - t - 0.5, z, x1 - 0.02, Math.min(-12.8, z + 0.2), 0, 0.035, C.yel, M.paint);
      sign('A>', x1 + 0.0, -10.6, 3.9, 0, -1, 1, 0, 0.16, C.white);
      // innen: Bodenlinien, Stahlstützen, Fachwerkbinder, Kranbahn mit Brückenkran, Hängelampen
      D(x0 + t + 0.4, -18.12, x1 - t - 0.4, -18.02, 0.03, 0.036, C.yel, M.paint); D(x0 + t + 0.4, -12.18, x1 - t - 0.4, -12.08, 0.03, 0.036, C.yel, M.paint);
      for (const x of [-4.6, 2.6, 9.6]) {
        B(x - 0.15, z0 + t, x + 0.15, z0 + t + 0.3, 0, h, C.steel, M.metal); B(x - 0.15, z1 - t - 0.3, x + 0.15, z1 - t, 0, h, C.steel, M.metal);
        D(x - 0.1, z0 + t, x + 0.1, z1 - t, 6.55, 6.7, C.steel, M.metal); D(x - 0.1, z0 + t, x + 0.1, z1 - t, 7.32, 7.45, C.steel, M.metal);
        for (let z = z0 + t + 0.9; z < z1 - t - 0.4; z += 1.55) D(x - 0.05, z - 0.04, x + 0.05, z + 0.04, 6.7, 7.32, C.steel, M.metal);
        for (const z of [z0 + t + 0.3, z1 - t - 0.55]) D(x - 0.18, z, x + 0.18, z + 0.25, 5.72, 5.9, C.steel, M.metal);
      }
      D(x0 + t, z0 + t + 0.3, x1 - t, z0 + t + 0.55, 5.9, 6.15, C.steel, M.metal); D(x0 + t, z1 - t - 0.55, x1 - t, z1 - t - 0.3, 5.9, 6.15, C.steel, M.metal);
      D(3.4, -21.1, 4.2, -8.9, 6.15, 6.55, C.yel, M.paint); D(3.2, -21.35, 4.4, -20.85, 6.0, 6.45, C.yel, M.paint); D(3.2, -9.15, 4.4, -8.65, 6.0, 6.45, C.yel, M.paint);
      D(3.25, -15.5, 4.35, -14.5, 5.85, 6.15, C.dark, M.metal); D(3.77, -15.03, 3.83, -14.97, 3.55, 5.85, C.dark, M.metal);
      D(3.6, -15.17, 4.0, -14.83, 3.0, 3.55, C.yel, M.paint); D(3.74, -15.05, 3.86, -14.95, 2.72, 3.0, C.dark, M.metal);
      for (const x of [-8, -1.5, 5, 11.5]) for (const z of [-20.5, -15.1, -9.7]) {
        D(x - 0.015, z - 0.015, x + 0.015, z + 0.015, 5.75, 6.55, C.dark, M.metal);
        D(x - 0.32, z - 0.32, x + 0.32, z + 0.32, 5.5, 5.75, C.metal, M.metal); D(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 5.46, 5.5, C.lampW, M.lamp);
      }
      // Hochregale; je Regal bleibt unten ein Fach frei (geduckt hindurch)
      rack(-6.5, 8.5, -19.4, -18.3, (i, l) => l === 0 ? i !== 2 : R() < 0.72);
      rack(-6.5, 8.5, -11.9, -10.8, (i, l) => l === 0 ? i !== 1 && i !== 4 : R() < 0.7);
      // Gabelstapler mit Palette, Kisten und Paletten am Tor, Fässer, Werkbank mit Werkzeugwand
      forklift(-9.2, -15.0, 'x', 1, true);
      crate(10.7, -17.75, 1.2, 1.2, 1.2); crate(10.7, -17.75, 1.0, 1.0, 1.0, 1.2, C.woodD); crate(11.9, -18.0, 1.1, 1.1, 1.0);
      crate(10.6, -12.0, 1.2, 1.2, 1.2, 0, C.woodD); goods(9.9, -10.2, 11.1, -9.2, 0, 1.4, 3);
      pallets(-9.6, -9.6, 6, true); pallets(-10.9, -9.6, 3, true);
      barrel(11.4, -21.1); barrel(12.05, -21.2); barrel(11.7, -20.55);
      goods(-11.4, -21.5, -10.2, -20.7, 0, 1.4, 4); goods(-10.0, -21.5, -8.8, -20.7, 0, 1.4, 0);
      B(3.0, -9.0, 6.4, -8.35, 0, 0.9, C.woodD, M.wood); D(2.98, -9.02, 6.42, -8.35, 0.84, 0.92, C.wood, M.wood);
      D(3.1, -8.37, 6.3, -8.35, 1.25, 2.3, C.paintB, M.paint); for (let k = 0; k < 7; k++) D(3.3 + k * 0.42, -8.41, 3.42 + k * 0.42, -8.37, 1.5 + (k % 3) * 0.22, 1.85 + (k % 3) * 0.22, C.dark, M.metal);
      D(3.4, -8.95, 3.7, -8.6, 0.92, 1.1, C.dark, M.metal); D(5.4, -8.95, 6.1, -8.6, 0.92, 1.2, C.red, M.paint);
      // Feuerlöscher und Schaltkasten innen an der Westwand
      D(x0 + t, -16.6, x0 + t + 0.18, -16.4, 0.2, 0.85, C.red, M.paint); D(x0 + t, -14.2, x0 + t + 0.25, -13.4, 1.2, 2.2, C.steel, M.metal);
    }

    // ================================================================ Halle Süd (Montagehalle, geschlossen)
    {
      const x0 = -12, z0 = 8, x1 = 14, z1 = 18, h = 7;
      B(x0, z0, x1, z1, 0, h, C.shed, M.roof); // Wellblech (waagerechte Rippen)
      D(x0 - 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06, 0, 1.1, C.wall2, M.concrete); D(x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, h - 0.35, h + 0.05, C.trim, M.concrete);
      for (const x of [-12, -5.5, 1, 7.5, 14]) for (const z of [z0 - 0.12, z1]) D(x - 0.2, z, x + 0.2, z + 0.12, 0, h, C.steel, M.metal);
      for (const z of [10.5, 13, 15.5]) for (const x of [x0 - 0.12, x1]) D(x, z - 0.2, x + 0.12, z + 0.2, 0, h, C.steel, M.metal);
      // Sheddach: vier Zähne, Glas nach Norden, Dachfläche gestuft
      for (let k = 0; k < 4; k++) {
        const za = z0 + 0.2 + k * 2.4;
        D(x0 + 0.2, za, x1 - 0.2, za + 0.1, h, h + 1.3, C.glassL, M.glass);
        for (let x = x0 + 0.2; x <= x1 - 0.19; x += 2.15) D(x - 0.05, za - 0.02, x + 0.05, za + 0.12, h, h + 1.3, C.dark, M.metal);
        for (let j = 0; j < 4; j++) D(x0 + 0.2, za + 0.1 + j * 0.575, x1 - 0.2, za + 0.1 + (j + 1) * 0.575, h, h + 1.3 - 0.32 * j, C.roof, M.roof);
      }
      // Tore: Nord zur Mitte, zwei Ladetore Süd über der Rampe
      rollDoor('x', z0, -1, -6, -1, 0, 4.2); rollDoor('x', z1, 1, 1.5, 4.6, 1.1, 4.4); rollDoor('x', z1, 1, 6.0, 9.1, 1.1, 4.4);
      // Laderampe Süd mit Treppe, Anfahrpuffern, Kantenschutz und Vordach
      B(0, z1, 10, 19.5, 0, 1.1, C.wall2, M.concrete);
      B(-0.9, 18.15, -0.6, 19.35, 0, 0.37, C.wall2, M.concrete); B(-0.6, 18.15, -0.3, 19.35, 0, 0.73, C.wall2, M.concrete); B(-0.3, 18.15, 0, 19.35, 0, 1.1, C.wall2, M.concrete);
      for (let x = 0; x < 10; x += 0.5) D(x, 19.38, Math.min(10, x + 0.25), 19.52, 1.1, 1.112, C.yel, M.paint);
      for (const x of [1.0, 3.6, 6.4, 9.0]) D(x - 0.2, 19.5, x + 0.2, 19.62, 0.45, 0.95, C.blk, M.plain);
      D(-0.4, z1, 10.4, 20.7, 4.9, 5.05, C.metal, M.metal); D(-0.4, 20.6, 10.4, 20.75, 4.75, 5.1, C.yel, M.paint);
      for (const x of [0.5, 5.2, 9.9]) D(x - 0.03, z1, x + 0.03, 20.6, 5.05, 5.6 - 0.0, C.dark, M.metal);
      for (const x of [2.5, 7.5]) { D(x - 0.25, 20.2, x + 0.25, 20.5, 4.72, 4.9, C.dark, M.metal); D(x - 0.2, 20.25, x + 0.2, 20.45, 4.68, 4.72, C.lampW, M.lamp); }
      // Anbau West: Trafostation mit Lüftungsgittern und Warnschild
      B(-13.6, 9.0, -12, 11.6, 0, 2.6, C.wall2, M.concrete); D(-13.7, 8.9, -11.95, 11.7, 2.6, 2.75, C.dark, M.metal);
      for (const z of [9.4, 10.6]) { D(-13.63, z, -13.6, z + 0.8, 1.6, 2.3, C.dark, M.metal); for (let y = 1.66; y < 2.25; y += 0.1) D(-13.65, z, -13.62, z + 0.8, y, y + 0.03, C.steel, M.metal); }
      D(-13.63, 10.1, -13.6, 10.5, 0.9, 1.3, C.yel, M.paint); D(-13.645, 10.26, -13.63, 10.34, 0.98, 1.2, C.blk, M.paint);
      // Leiter an der Ostseite, Fallrohre, Schild mit Firmennamen, Wandleuchten
      for (const z of [16.6, 17.1]) D(x1, z - 0.03, x1 + 0.35, z + 0.03, 0.4, h + 0.9, C.steel, M.metal);
      for (let y = 0.7; y < h + 0.8; y += 0.32) D(x1 + 0.28, 16.6, x1 + 0.34, 17.1, y, y + 0.035, C.steel, M.metal);
      for (const [x, z] of [[x0 + 0.5, z0 - 0.14], [x1 - 0.5, z0 - 0.14], [x0 + 0.5, z1 + 0.02], [x1 - 0.5, z1 + 0.02]]) D(x - 0.06, z, x + 0.06, z + 0.12, 0, h, C.wallD, M.metal);
      D(-11, z1, -2, z1 + 0.04, 5.2, 6.5, C.white, M.paint); D(-11, z1 + 0.04, -2, z1 + 0.05, 5.28, 5.42, C.red, M.paint);
      sign('WERK 2', -10.75, z1 + 0.04, 6.32, 1, 0, 0, 1, 0.12, C.red);
      sign('<B', x1, 11.2, 3.9, 0, -1, 1, 0, 0.16, C.white);
      sign('B>', -7.0, z0, 3.6, -1, 0, 0, -1, 0.2, C.white);
      for (const [x, z, nx, nz] of [[-10.6, z0, 0, -1], [4, z0, 0, -1], [-6, z1, 0, 1], [12, z1, 0, 1], [x1, 12, 1, 0], [x0, 14, -1, 0]]) wlamp(x, z, 3.6, nx, nz);
    }

    // ================================================================ Werkstätten zwischen den Plätzen (begehbar)
    // Fenster nach Osten (Mitte), nach Westen (Verteidiger) und zum Durchgang; Türen zum jeweiligen Platz und zum Durchgang.
    const shop = s => { // s = −1: Nordblock (Platz A), +1: Südblock (Platz B); Koordinaten für den Nordblock, z wird gespiegelt
      const zz = z => s < 0 ? z : -z, Z = (a, b) => [Math.min(zz(a), zz(b)), Math.max(zz(a), zz(b))];
      const bz = (f, x0, za, x1, zb, y0, y1, c, m) => { const [a, b] = Z(za, zb); f(x0, a, x1, b, y0, y1, c, m); };
      const x0 = -24, x1 = -15, h = 4.2, t = 0.3, W = { y0: 1.0, y1: 2.2 }, Dr = { y0: 0, y1: 2.3 };
      const zo = Z(-7.5, -2.3), ops = { n: [], s: [], w: [], o: [] };
      const zr = (a, b) => { const [p, q] = Z(a, b); return { a: p, b: q }; };
      ops[s < 0 ? 'n' : 's'] = [{ a: -21.6, b: -20.0, ...Dr }, { a: -18.2, b: -17.0, ...W }];
      ops[s < 0 ? 's' : 'n'] = [{ a: -21.4, b: -20.2, ...W }, { a: -17.6, b: -16.0, ...Dr }];
      ops.w = [{ ...zr(-6.0, -4.8), ...W }];
      ops.o = [{ ...zr(-6.8, -5.6), ...W }, { ...zr(-4.2, -3.0), ...W }];
      bld(x0, zo[0], x1, zo[1], h, t, C.plas, M.plaster, ops, { band: { c: s < 0 ? C.paintB : C.paintG, h: 1.1 }, plinth: { c: C.wall2, h: 0.5, m: M.concrete }, fc: C.tileF, fm: M.tiles });
      // Werkbank mit Schraubstock und Werkzeugwand an der Außenwand
      bz(B, -23.7, -7.2, -21.9, -6.55, 0, 0.9, C.woodD, M.wood); bz(D, -23.72, -7.2, -21.88, -6.53, 0.86, 0.94, C.wood, M.wood);
      bz(D, -23.5, -6.95, -23.2, -6.7, 0.94, 1.12, C.dark, M.metal); bz(D, -22.7, -7.0, -22.3, -6.7, 0.94, 1.05, C.red, M.paint);
      bz(D, -23.6, -7.2, -22.0, -7.18, 1.25, 2.1, C.wood, M.wood); for (let k = 0; k < 5; k++) bz(D, -23.4 + k * 0.32, -7.18, -23.32 + k * 0.32, -7.14, 1.45 + (k % 2) * 0.2, 1.8 + (k % 2) * 0.2, C.dark, M.metal);
      // Drehbank an der Westwand
      bz(B, -23.7, -4.4, -22.95, -2.62, 0, 0.95, C.mach, M.paint); bz(D, -23.75, -4.45, -22.9, -2.57, 0.95, 1.0, C.dark, M.metal);
      bz(D, -23.6, -4.3, -23.05, -3.8, 1.0, 1.45, C.mach, M.paint); bz(D, -23.45, -3.8, -23.2, -3.62, 1.1, 1.35, C.steel, M.metal); bz(D, -23.4, -3.3, -23.25, -3.0, 1.0, 1.18, C.dark, M.metal);
      // Regal (Modell) am Durchgang, Spind zwischen den Ostfenstern, Tisch, Fässer, Leuchtstoffröhren
      bz(H, -19.8, -3.05, -18.0, -2.6, 0, 2.0, C.wood, M.wood); for (const x of [-19.35, -18.45]) Q('fu:bookcaseOpen', x, zz(-2.83), s < 0 ? Math.PI : 0, [0.9, 2.0, 0.45]);
      bz(B, -15.75, -5.4, -15.3, -4.4, 0, 1.9, C.steel, M.metal); bz(D, -15.77, -4.92, -15.75, -4.88, 0.1, 1.85, C.dark, M.metal); bz(D, -15.79, -5.2, -15.76, -5.1, 1.0, 1.15, C.dark, M.metal); bz(D, -15.79, -4.7, -15.76, -4.6, 1.0, 1.15, C.dark, M.metal);
      bz(H, -20.2, -5.4, -18.8, -4.6, 0, 0.8, C.wood, M.wood); Q('fu:table', -19.5, zz(-5.0), 0, [1.4, 0.8, 0.8]);
      Q('fu:computerScreen', -19.7, zz(-5.15), s < 0 ? 0 : Math.PI, 0.32, { y: 0.8 }); Q('fu:chair', -19.3, zz(-4.25), s < 0 ? Math.PI : 0, 0.95);
      barrel(-22.4, zz(-3.0));
      for (const x of [-22, -18]) { bz(D, x - 0.7, -5.0, x + 0.7, -4.9, h - 0.08, h - 0.04, C.lampW, M.lamp); bz(D, x - 0.75, -5.04, x + 0.75, -4.86, h - 0.04, h, C.steel, M.metal); }
      bz(D, -16.2, -7.2, -15.98, -7.15, 0.2, 0.85, C.red, M.paint); // Feuerlöscher
      // Dach: Klimagerät, Lüfter
      bz(B, -22.6, -6.4, -21.2, -5.4, h + 0.25, h + 1.0, C.white, M.metal); bz(D, -22.62, -6.2, -21.18, -5.6, h + 0.4, h + 0.85, C.dark, M.metal);
      bz(D, -17.6, -4.6, -16.8, -3.8, h + 0.25, h + 0.7, C.steel, M.metal);
      wlamp(-15, zz(-5.0), 2.7, 1, 0); wlamp(-20.8, zz(s < 0 ? -7.5 : -7.5), 2.6, 0, s < 0 ? -1 : 1);
    };
    shop(-1); shop(1);
    // Durchgang zwischen den Werkstätten: Vordach, Stützen, Bank, Getränkeautomat
    D(-24.3, -2.3, -14.7, 2.3, 3.6, 3.85, C.roof, M.metal); D(-24.3, -2.35, -14.7, -2.2, 3.5, 3.85, C.yel, M.paint);
    for (const z of [-2.15, 2.0]) B(-15.2, z, -15.05, z + 0.15, 0, 3.6, C.dark, M.metal);
    for (const x of [-21, -18]) { D(x - 0.6, -0.06, x + 0.6, 0.06, 3.52, 3.6, C.lampW, M.lamp); }
    B(-23.5, -2.3, -22.0, -1.9, 0, 0.45, C.wood, M.wood); D(-23.45, -2.3, -22.05, -2.25, 0.45, 0.9, C.wood, M.wood);
    B(-23.6, 1.45, -22.7, 2.3, 0, 1.9, C.red, M.paint); D(-23.5, 1.43, -22.8, 1.45, 0.9, 1.75, C.lampW, M.lamp); D(-23.55, 1.42, -22.75, 1.45, 0.3, 0.6, C.dark, M.metal);
    sign('A>', -15, -6.2, 3.4, 0, -1, 1, 0, 0.13, C.yel); sign('<B', -15, 7.2, 3.4, 0, -1, 1, 0, 0.13, C.yel);

    // ================================================================ Mitte
    // Rohrbrücke zwischen den Hallen (Rohre achteckig gestuft); nur die Stützen sind Hindernisse
    for (const z of [-4.6, 4.6]) { B(-3.2, z - 0.2, -2.8, z + 0.2, 0, 5.0, C.steel, M.metal); D(-3.32, z - 0.32, -2.68, z + 0.32, 0, 0.12, C.wall2, M.concrete); D(-3.25, z - 0.25, -2.75, z + 0.25, 0.12, 0.6, C.yel, M.paint); D(-3.255, z - 0.255, -2.745, z + 0.255, 0.3, 0.42, C.blk, M.paint); }
    D(-3.5, -8, -2.5, 8, 4.95, 5.08, C.steel, M.metal);
    for (const x of [-3.5, -2.58]) { D(x, -8, x + 0.08, 8, 5.68, 5.76, C.steel, M.metal); for (let z = -7.6; z <= 7.6; z += 1.6) D(x, z - 0.04, x + 0.08, z + 0.04, 5.08, 5.68, C.steel, M.metal); }
    const pipeZ = (x, y, r, c) => { for (const [a, b] of oct(r)) D(x - a, -8, x + a, 8, y - b, y + b, c, M.metal); for (let z = -6; z <= 6; z += 4) for (const [a, b] of oct(r + 0.04)) D(x - a, z - 0.06, x + a, z + 0.06, y - b, y + b, dk(c, 0.8), M.metal); };
    pipeZ(-3.2, 5.3, 0.2, C.green); pipeZ(-2.78, 5.24, 0.14, C.red);
    // Container (Modell), Kisten, Kabeltrommeln, Paletten, Müllcontainer
    contM(7, 0, 'z', true);
    crate(-5.5, 3.3, 1.2, 1.2, 1.2); crate(-5.5, 3.3, 1.0, 1.0, 0.9, 1.2, C.woodD); crate(-4.3, 3.1, 1.1, 1.1, 1.0);
    crate(-5.0, -4.0, 1.1, 1.1, 1.1, 0, C.woodD);
    drum(2.2, -5.6, 'z', 0.7); drum(1.0, -6.4, 'x', 0.55);
    pallets(-8.6, 6.8, 5, true); pallets(-9.9, 6.8, 2, true);
    H(10.4, -7.85, 12.4, -6.75, 0, 1.25, C.green, M.metal); Q('kk:dumpster', 11.4, -7.3, 0, [2.0, 1.25, 1.1]);
    barrel(12.9, -6.9); barrel(9.6, -4.3); barrel(10.25, -4.65);
    // Pförtnerhaus mit Schranke an der Einfahrt (Fenster nach Norden, Westen und Süden, Tür nach Osten)
    bld(15.4, 4.0, 18.6, 7.4, 2.9, 0.25, C.plas, M.plaster, {
      n: [{ a: 16.2, b: 17.8, y0: 1.0, y1: 2.2 }], s: [{ a: 16.4, b: 17.6, y0: 1.0, y1: 2.2 }],
      w: [{ a: 4.9, b: 6.3, y0: 1.0, y1: 2.2 }], o: [{ a: 5.0, b: 6.5, y0: 0, y1: 2.2 }]
    }, { band: { c: C.paintB, h: 0.9 }, plinth: { c: C.wall2, h: 0.4, m: M.concrete }, fc: C.tileF, fm: M.tiles, roof: false });
    B(15.0, 3.6, 19.0, 7.8, 2.9, 3.15, C.trim, M.concrete); D(14.98, 3.58, 19.02, 7.82, 2.95, 3.08, C.red, M.paint);
    B(17.9, 4.25, 18.35, 4.95, 0, 0.78, C.wood, M.wood); Q('fu:computerScreen', 18.12, 4.5, -Math.PI / 2, 0.3, { y: 0.78 }); Q('fu:chair', 17.4, 4.7, Math.PI / 2, 0.9);
    D(15.65, 6.9, 16.2, 7.15, 1.4, 2.0, C.wood, M.wood); for (let k = 0; k < 6; k++) D(15.72 + (k % 3) * 0.16, 7.12, 15.78 + (k % 3) * 0.16, 7.15, 1.55 + Math.floor(k / 3) * 0.2, 1.68 + Math.floor(k / 3) * 0.2, C.yel, M.paint);
    D(18.33, 6.6, 18.35, 7.1, 1.3, 1.8, C.white, M.paint); D(15.65, 4.25, 15.68, 4.75, 1.4, 1.75, C.white, M.paint);
    D(15.9, 5.4, 17.1, 5.6, 2.82, 2.86, C.lampW, M.lamp);
    D(18.62, 4.2, 18.72, 7.2, 3.15, 4.0, C.white, M.paint); D(18.6, 4.15, 18.62, 7.25, 3.15, 4.05, C.dark, M.metal);
    for (const z of [4.6, 6.8]) D(18.62, z - 0.05, 18.68, z + 0.05, 3.15, 3.2, C.dark, M.metal);
    sign('WERK', 18.72, 6.86, 3.9, 0, -1, 1, 0, 0.1, C.red);
    wlamp(18.6, 5.75, 2.4, 1, 0);
    // Schranke: Gehäuse, Baum (rot-weiß, man kann drüber hechten), Auflage
    B(15.5, 3.45, 15.9, 3.85, 0, 1.15, C.white, M.paint); D(15.48, 3.43, 15.92, 3.87, 0.9, 1.0, C.red, M.paint);
    B(15.64, -3.3, 15.76, 3.45, 0.95, 1.13, C.white, M.paint);
    for (let z = 2.95; z > -3.3; z -= 1.0) D(15.63, Math.max(-3.3, z - 0.5), 15.77, z, 0.945, 1.135, C.red, M.paint);
    B(15.6, -3.55, 15.8, -3.35, 0, 1.0, C.white, M.paint); D(15.55, -3.6, 15.85, -3.3, 0.95, 1.0, C.dark, M.metal);
    // Leitwände im Hof
    jersey(22.2, -5.2, 3, 'x'); jersey(24.6, 2.9, 3, 'x'); jersey(28.6, 20.5, 3, 'z'); jersey(-36.2, 10.8, 3, 'z'); jersey(19.8, 15.2, 3, 'x');

    // ================================================================ A-Lang (Norden) und Containerlager
    contM(-2, -26, 'x', false);
    cont(12, -27.6, 'x', C.cB, 0, -1); contM(12, -27.6, 'x', true, 2.6);
    crate(4.5, -24.0, 1.2, 1.2, 1.2); crate(4.5, -24.0, 1.0, 1.0, 0.95, 1.2, C.woodD); crate(5.7, -24.2, 1.1, 1.1, 1.0);
    pallets(-8.4, -28.8, 4, true); pallets(-9.7, -28.8, 7, true);
    barrel(-11.2, -29.3); barrel(-10.6, -29.4);
    drum(18.5, -28.6, 'x', 0.75);
    cont(26, -24, 'z', C.cY, 0, 1); cont(32.6, -28.6, 'x', C.cB, 0, -1); contM(32.6, -28.6, 'x', false, 2.6); cont(21, -18.6, 'x', C.cW, 0, 1);
    crate(29.6, -24.6, 1.2, 1.2, 1.2, 0, C.woodD); crate(30.8, -24.4, 1.1, 1.1, 1.0);
    goods(35.5, -26.8, 36.7, -25.8, 0, 1.4, 2); goods(37.0, -26.8, 38.2, -25.8, 0, 1.4, 0);
    Q('zk:TrafficCone_1', 16.5, -23.5, 0.3, 0.67); Q('zk:TrafficCone_2', 17.3, -22.8, 1.2, 0.74); Q('zk:TrafficCone_1', 23.6, -20.7, 2.1, 0.67);
    Q('zk:TrashBag_1', 37.8, -29.2, 0.5, 0.7); Q('zk:TrashBag_1', 38.6, -28.6, 2.0, 0.6);

    // ================================================================ Laderampe Ost (Angreifer)
    B(36, -12, 40, 12, 0, 1.2, C.wall2, M.concrete);
    for (let i = 0; i < 4; i++) B(34 + i * 0.5, -1.5, 34.5 + i * 0.5, 1.5, 0, 0.3 * (i + 1), C.wall, M.concrete);
    for (const z of [-1.55, 1.5]) { D(34, z, 36, z + 0.05, 0.3, 1.25, C.yel, M.paint); }
    for (let z = -12; z < 12; z += 0.6) if (Math.abs(z + 0.15) > 1.7) D(36, z, 36.15, Math.min(12, z + 0.3), 1.2, 1.212, C.yel, M.paint);
    for (const z of [-10.8, -5.2, 5.2, 10.8]) D(35.88, z - 0.2, 36, z + 0.2, 0.55, 1.05, C.blk, M.plain);
    for (const [a, b] of [[-9.6, -6.4], [-5.0, -2.2], [2.2, 5.0], [6.4, 9.6]]) { rollDoor('z', HX, -1, a, b, 1.2, 4.5); D(36.2, a + 0.2, 37.5, b - 0.2, 1.2, 1.23, C.steel, M.metal); wlamp(HX, (a + b) / 2, 5.05, -1, 0); }
    D(35.0, -12.2, 40, 12.2, 5.4, 5.55, C.metal, M.metal); D(34.9, -12.3, 35.1, 12.3, 5.2, 5.7, C.yel, M.paint);
    for (const z of [-11.8, -5.6, 5.6, 11.8]) B(35.2, z - 0.1, 35.4, z + 0.1, 0, 5.4, C.dark, M.metal);
    for (const z of [-8, 0, 8]) { D(35.6, z - 0.35, 36.3, z + 0.35, 5.25, 5.4, C.dark, M.metal); D(35.65, z - 0.3, 36.25, z + 0.3, 5.22, 5.25, C.lampW, M.lamp); }
    lkw(32.45, -9.4, 'x', -1); lkw(27, 12.2, 'x', 1); pickup(21.1, 7.6, 'z', -1);
    pallets(30.6, -5.6, 3, true); pallets(31.3, 6.0, 2, false); goods(37.0, -11.6, 38.2, -10.6, 1.2, 2.6, 0); goods(38.5, -11.6, 39.7, -10.6, 1.2, 2.6, 3);
    barrel(38.9, 10.4, 1.2); barrel(39.3, 11.1, 1.2); crate(22, -2.4, 1.2, 1.2, 1.2); crate(23.1, -2.5, 1.0, 1.0, 0.9, 0, C.woodD);
    Q('zk:TrafficCone_1', 29.6, -7.3, 0.6, 0.67); Q('zk:TrafficCone_1', 28.9, 9.4, 1.1, 0.67); Q('zk:TrafficCone_2', 33.0, 9.6, 0.2, 0.74);
    sign('A', HX, -14.2, 4.6, 0, 1, -1, 0, 0.2, C.yel); sign('B', HX, 13.2, 4.6, 0, 1, -1, 0, 0.2, C.yel);

    // ================================================================ Platz A (Nordwesten): Tanklager, Kistenlager, Wasserturm
    B(-39.95, -29.95, -32.4, -24.6, 0, 0.3, C.wall2, M.concrete); D(-32.45, -29.95, -32.35, -24.55, 0.3, 0.33, C.yel, M.paint);
    tankV(-37.6, -27.4, 1.55, 0.3, 6.6, C.tank); tankV(-34.3, -27.4, 1.45, 0.3, 5.8, C.tank);
    for (const x of [-37.6, -34.3]) { D(x - 0.6, -25.86, x + 0.6, -25.82, 2.4, 3.1, C.cO, M.paint); D(x - 0.35, -25.87, x + 0.35, -25.86, 2.55, 2.95, C.blk, M.paint); }
    D(-36.1, -27.7, -35.7, -27.1, 5.6, 5.68, C.mesh, M.metal); for (const z of [-27.7, -27.12]) D(-36.1, z, -35.7, z + 0.04, 5.68, 6.6, C.yel, M.paint);
    for (const x of [-35.0, -34.6]) D(x - 0.03, -25.95, x + 0.03, -25.85, 0.3, 5.8, C.steel, M.metal);
    for (let y = 0.6; y < 5.8; y += 0.3) D(-35.0, -25.92, -34.6, -25.88, y, y + 0.035, C.steel, M.metal);
    for (const [a, b] of oct(0.12)) { D(-37.6 - a, -25.85 - b, -37.6 + a, -25.85 + b, 0.3, 1.6, C.steel, M.metal); D(-37.6 - a, -25.85, -37.6 + a, -15.4, 0.15 - b * 0.9, 0.15 + b, C.steel, M.metal); }
    B(-38.0, -15.4, -37.2, -14.8, 0, 1.2, C.mach, M.paint); D(-38.02, -15.42, -37.18, -14.78, 1.2, 1.25, C.dark, M.metal);
    crate(-26, -19, 2.4, 2.4, 2.4); crate(-26, -19, 1.2, 1.2, 1.2, 2.4, C.woodD);
    crate(-21, -14.5, 1.2, 1.2, 1.2); crate(-19.8, -14.5, 1.2, 1.2, 0.9, 0, C.woodD);
    crate(-30.6, -24.3, 1.2, 1.2, 1.2); crate(-30.6, -23.1, 1.2, 1.2, 1.2, 0, C.woodD); crate(-30.6, -23.7, 1.0, 1.0, 1.0, 1.2);
    crate(-17, -24, 1.2, 1.2, 1.2); crate(-17, -24, 1.0, 1.0, 1.0, 1.2, C.woodD);
    contM(-33, -13, 'x', false);
    barrel(-29.4, -16.4); barrel(-28.8, -16.9); barrel(-29.5, -17.1);
    forklift(-14.6, -27.4, 'z', 1, false);
    goods(-23.2, -28.8, -22.0, -27.8, 0, 1.4, 1); goods(-21.7, -28.8, -20.5, -27.8, 0, 1.4, 2);
    // Wasserturm (Modell): vier Beine, Kessel oben – zwischen den Beinen kann man durchgehen
    { const x = -37.6, z = -18.8, k = 0.95;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) H(x + sx * 1.12 * k - 0.13, z + sz * 1.12 * k - 0.13, x + sx * 1.12 * k + 0.13, z + sz * 1.12 * k + 0.13, 0, 6.1 * k, C.metal, M.metal);
      H(x - 1.25 * k, z - 1.25 * k, x + 1.25 * k, z + 1.25 * k, 6.05 * k, 9.35 * k, C.wall2, M.metal);
      Q('zk:WaterTower', x, z, 0.4, [2.646 * k, 9.38 * k, 2.708 * k]); }
    // Schaltschrank an der Hallenwand (Westseite)
    B(-12.55, -16.3, -12.0, -14.9, 0, 1.9, C.steel, M.metal); D(-12.57, -15.62, -12.55, -15.58, 0.1, 1.85, C.dark, M.metal);
    D(-12.575, -16.1, -12.56, -15.8, 1.35, 1.65, C.yel, M.paint); D(-12.58, -15.98, -12.575, -15.92, 1.42, 1.58, C.blk, M.paint);

    // ================================================================ Verteidiger (Westen)
    sandbags(-29, -4.5, -28.4, -1.5, 1.0); sandbags(-29, 1.5, -28.4, 4.5, 1.0);
    B(-39.9, -2.0, -39.45, 2.0, 0, 1.9, C.paintB, M.metal); for (let z = -2.0; z < 2.0; z += 0.5) D(-39.45, z + 0.24, -39.42, z + 0.26, 0.05, 1.85, C.dark, M.metal);
    for (let z = -1.85; z < 2.0; z += 0.5) D(-39.45, z, -39.43, z + 0.12, 1.55, 1.62, C.dark, M.metal);
    N(-39.9, 6.4, -39.2, 8.0, 0, 1.6); for (const x of [-39.88, -39.24]) for (const z of [6.4, 7.96]) D(x, z, x + 0.04, z + 0.04, 0, 1.6, C.dark, M.metal);
    D(-39.9, 6.4, -39.2, 8.0, 0, 0.05, C.dark, M.metal); D(-39.9, 6.4, -39.2, 8.0, 1.56, 1.6, C.dark, M.metal); for (const y of [0.5, 1.1]) { D(-39.24, 6.4, -39.2, 8.0, y, y + 0.04, C.dark, M.metal); D(-39.9, 6.4, -39.2, 6.44, y, y + 0.04, C.dark, M.metal); D(-39.9, 7.96, -39.2, 8.0, y, y + 0.04, C.dark, M.metal); }
    for (let k = 0; k < 4; k++) { const z = 6.65 + k * 0.38; for (const [a, b] of oct(0.15)) D(-39.55 - a, z - b, -39.55 + a, z + b, 0.05, 1.4, [C.cB, C.green, C.cB, C.red][k], M.paint); for (const [a, b] of oct(0.07)) D(-39.55 - a, z - b, -39.55 + a, z + b, 1.4, 1.55, C.steel, M.metal); }
    B(-34.6, 6.2, -32.6, 6.8, 0, 0.45, C.wood, M.wood);
    pickup(-38.6, 13.8, 'z', 1);
    wlamp(-HX, 0, 3.8, 1, 0);

    // ================================================================ Gleis B (Süden): Schotterbett, Schwellen, Schienen, Prellbock
    D(-39.95, 21.9, 39.95, 26.1, 0, 0.05, C.gravel, M.sand);
    for (let x = -38.4; x < 39.8; x += 0.9) D(x - 0.13, 22.55, x + 0.13, 25.45, 0.05, 0.14, C.sleeper, M.wood);
    for (const z of [23.2, 24.8]) { D(-38.9, z - 0.08, 39.95, z + 0.08, 0.14, 0.22, C.rail, M.metal); D(-38.9, z - 0.035, 39.95, z + 0.035, 0.22, 0.3, C.steel, M.metal); }
    B(-39.95, 22.6, -38.9, 25.4, 0, 1.3, C.wall2, M.concrete); D(-38.9, 22.8, -38.7, 25.2, 0.7, 1.25, C.red, M.paint);
    for (const z of [23.3, 24.2]) D(-38.705, z, -38.69, z + 0.5, 0.75, 1.2, C.white, M.paint);
    for (const z of [23.2, 24.8]) D(-38.7, z - 0.18, -38.35, z + 0.18, 0.85, 1.15, C.dark, M.metal);
    // Fahrwerk der Wagen: Rahmen, zwei Drehgestelle mit Rädern auf den Schienen, Puffer; darunter kein Durchkommen
    const chassis = (x0, x1, yd) => {
      N(x0 + 0.1, 22.6, x1 - 0.1, 25.4, 0, yd);
      D(x0, 22.7, x1, 25.3, yd - 0.3, yd, C.dark, M.metal);
      for (const xc of [x0 + 2.0, x1 - 2.0]) {
        D(xc - 1.3, 22.95, xc + 1.3, 25.05, 0.5, 0.78, C.dark, M.metal);
        for (const xa of [xc - 0.9, xc + 0.9]) for (const z of [23.2, 24.8]) for (const [a, b] of oct(0.42)) D(xa - a, z - 0.07, xa + a, z + 0.07, 0.72 - b, 0.72 + b, [0.2, 0.18, 0.17], M.metal);
      }
      for (const [x, s] of [[x0, -1], [x1, 1]]) for (const z of [23.3, 24.7]) D(Math.min(x, x + s * 0.4), z - 0.17, Math.max(x, x + s * 0.4), z + 0.17, yd - 0.27, yd - 0.03, C.dark, M.metal);
    };
    // Kesselwagen
    { const x0 = -15.5, x1 = -5.5, yc = 2.5, r = 1.32;
      chassis(x0, x1, 1.15);
      for (const [a, b] of oct(r)) B(x0 + 0.4, 24 - a, x1 - 0.4, 24 + a, yc - b, yc + b, C.tank, M.metal);
      for (const xe of [x0 + 0.2, x1 - 0.4]) for (const [a, b] of oct(r * 0.82)) D(xe, 24 - a, xe + 0.2, 24 + a, yc - b, yc + b, C.tank, M.metal);
      for (const x of [x0 + 2.2, -10.5, x1 - 2.4]) for (const [a, b] of oct(r + 0.02)) D(x, 24 - a, x + 0.2, 24 + a, yc - b, yc + b, C.dark, M.metal);
      D(-12.6, 24 - r - 0.012, -8.4, 24 + r + 0.012, yc - 0.12, yc + 0.12, C.cO, M.paint);
      D(-11.0, 23.6, -10.0, 24.4, yc + r, yc + r + 0.35, C.tank, M.metal); D(-11.1, 23.5, -9.9, 24.5, yc + r + 0.35, yc + r + 0.42, C.dark, M.metal);
      D(-13, 23.7, -8, 24.3, yc + r - 0.02, yc + r + 0.02, C.mesh, M.metal);
      for (const z of [22.48, 25.47]) { D(-8.6, z, -8.5, z + 0.05, 1.15, yc + 0.4, C.steel, M.metal); for (let y = 1.3; y < yc + 0.3; y += 0.3) D(-9.0, z, -8.5, z + 0.05, y, y + 0.035, C.steel, M.metal); D(-9.0, z, -8.9, z + 0.05, 1.15, yc + 0.4, C.steel, M.metal); }
      for (const [z0, z1] of [[22.64, 22.66], [25.34, 25.36]]) { D(-7.4, z0, -6.6, z1, 2.2, 2.8, C.cO, M.paint); D(-7.38, z0 - 0.003, -6.62, z1 + 0.003, 2.48, 2.52, C.blk, M.paint); }
    }
    // gedeckter Güterwagen (begehbar): Schiebetüren beidseitig offen, Boden auf 1,15 m – hinaufziehen und durchlaufen
    { const x0 = -4, x1 = 10, zf = 22.6, zb = 25.4, yf = 1.15, yt = 3.9, dA = 1.5, dB = 4.5, c = C.brick2;
      chassis(x0, x1, yf - 0.15);
      B(x0, zf, x1, zb, yf - 0.15, yf, C.woodD, M.wood);
      for (const [z0, z1] of [[zf, zf + 0.08], [zb - 0.08, zb]]) { B(x0, z0, dA, z1, yf, yt, c, M.metal); B(dB, z0, x1, z1, yf, yt, c, M.metal); B(dA, z0, dB, z1, yt - 0.4, yt, c, M.metal); }
      B(x0, zf + 0.08, x0 + 0.08, zb - 0.08, yf, yt, c, M.metal); B(x1 - 0.08, zf + 0.08, x1, zb - 0.08, yf, yt, c, M.metal);
      B(x0 - 0.08, zf - 0.1, x1 + 0.08, zb + 0.1, yt, yt + 0.12, C.roof, M.metal); D(x0, zf + 0.3, x1, zb - 0.3, yt + 0.12, yt + 0.2, C.roof, M.metal);
      for (let x = x0 + 0.5; x < x1 - 0.3; x += 1.0) if (x < dA - 0.1 || x > dB + 0.05) { D(x - 0.05, zf - 0.04, x + 0.05, zf, yf + 0.05, yt - 0.05, dk(c, 0.8), M.metal); D(x - 0.05, zb, x + 0.05, zb + 0.04, yf + 0.05, yt - 0.05, dk(c, 0.8), M.metal); }
      for (const [e0, e1] of [[zf - 0.11, zf - 0.04], [zb + 0.04, zb + 0.11]]) {
        D(dB + 0.05, e0, dB + 3.05, e1, yf + 0.05, yt - 0.35, dk(c, 0.9), M.metal);
        for (const u of [0.1, 1.45, 2.85]) D(dB + 0.05 + u, Math.min(e0, e0 + (e0 < 24 ? -0.03 : 0)), dB + 0.15 + u, Math.max(e1, e1 + (e1 > 24 ? 0.03 : 0)), yf + 0.05, yt - 0.35, C.dark, M.metal);
        D(x0 + 0.3, Math.min(e0, e0 + (e0 < 24 ? -0.04 : 0)), x1 - 0.3, Math.max(e1, e1 + (e1 > 24 ? 0.04 : 0)), yt - 0.35, yt - 0.27, C.dark, M.metal);
      }
      D(-1.0, zf - 0.05, 0.6, zf - 0.04, 2.6, 3.2, C.white, M.paint); sign('27', 0.2, zf - 0.05, 3.1, -1, 0, 0, -1, 0.07, C.blk);
      crate(-3.25, 23.4, 1.2, 1.2, 1.2, yf); crate(-3.25, 24.6, 1.1, 1.1, 1.0, yf, C.woodD); goods(8.6, 22.8, 9.8, 23.8, yf, yf + 1.4, 2); goods(8.6, 24.2, 9.8, 25.2, yf, yf + 1.4, 0);
      D(1.6, 23.6, 4.4, 24.4, yt - 0.06, yt, C.lampW, M.plain);
    }
    // Flachwagen mit Container und Kisten
    { const x0 = 11.5, x1 = 23.5, yd = 1.2;
      chassis(x0, x1, yd - 0.2);
      B(x0, 22.55, x1, 25.45, yd - 0.2, yd, C.woodD, M.wood);
      for (let x = x0 + 0.6; x < x1; x += 1.5) for (const z of [22.47, 25.45]) D(x - 0.06, z, x + 0.06, z + 0.08, yd - 0.4, yd + 0.55, C.dark, M.metal);
      contM(15.0, 24.0, 'x', false, yd);
      for (const x of [13.2, 16.8]) for (const [z0, z1] of [[22.73, 22.76], [25.24, 25.27]]) D(x - 0.03, z0, x + 0.03, z1, yd, yd + 2.6, C.yel, M.paint);
      crate(19.6, 23.4, 1.2, 1.2, 1.2, yd); crate(19.6, 24.6, 1.2, 1.2, 0.9, yd, C.woodD); crate(21.0, 23.5, 1.1, 1.1, 1.0, yd);
    }
    // Kupplungen zwischen den Wagen
    for (const [a, b] of [[-5.5, -4], [10, 11.5]]) D(a, 23.95, b, 24.05, 0.82, 0.92, C.dark, M.metal);
    // Signal, Schienenstapel, Kabeltrommeln, Weichenhebel
    B(29.85, 21.55, 30.15, 21.85, 0, 4.4, C.steel, M.metal); D(29.65, 21.4, 30.35, 21.55, 3.3, 4.5, C.dark, M.metal);
    D(29.8, 21.36, 30.2, 21.4, 4.0, 4.3, C.lampR, M.lamp); D(29.8, 21.36, 30.2, 21.4, 3.5, 3.8, [0.2, 0.3, 0.2], M.metal);
    for (let y = 0.4; y < 3.3; y += 0.3) D(30.15, 21.62, 30.4, 21.66, y, y + 0.03, C.steel, M.metal);
    B(26.0, 27.4, 34.0, 28.6, 0, 0.42, C.sleeper, M.wood); for (let k = 0; k < 5; k++) D(26.0, 27.5 + k * 0.22, 34.0, 27.6 + k * 0.22, 0.42, 0.58, C.rail, M.metal);
    drum(-9.0, 27.8, 'x', 0.75); drum(16.0, 28.1, 'z', 0.6); drum(17.2, 28.0, 'z', 0.5);
    D(-30.2, 26.2, -30.0, 26.4, 0, 0.9, C.dark, M.metal); D(-30.3, 26.1, -29.9, 26.5, 0.85, 0.95, C.red, M.paint);
    crate(20, 20.3, 1.2, 1.2, 1.2); crate(21.3, 20.4, 1.2, 1.2, 0.9, 0, C.woodD);
    goods(-2.5, 26.6, -1.3, 27.6, 0, 1.4, 1); goods(-1.0, 26.6, 0.2, 27.6, 0, 1.4, 1);

    // ================================================================ Platz B (Südwesten): Containerhof, Portalkran
    contM(-30, 15, 'z', true); cont(-30, 15, 'z', C.cB, 2.6, -1);
    cont(-21, 27.8, 'x', C.cY, 0, -1);
    crate(-25, 13.2, 1.2, 1.2, 1.2); crate(-23.8, 13.2, 1.2, 1.2, 0.9, 0, C.woodD); crate(-24.4, 13.2, 1.0, 1.0, 1.0, 1.2);
    crate(-18, 19, 1.2, 1.2, 1.2); crate(-34.5, 26.0, 1.2, 1.2, 1.2, 0, C.woodD); crate(-35.7, 26.0, 1.2, 1.2, 1.0);
    barrel(-28.2, 12.6); barrel(-27.7, 12.1); barrel(-33.2, 17.6);
    pallets(-36.6, 17.2, 5, false); pallets(-36.6, 18.6, 3, false);
    { const xa = -31.5, xb = -16.5, za = 20.4, zb = 27.6, yt = 8.2, Y = C.yel;
      for (const x of [xa, xb]) {
        for (const z of [za, zb]) { B(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, yt, Y, M.paint); D(x - 0.4, z - 0.6, x + 0.4, z + 0.6, 0, 0.4, C.dark, M.metal); D(x - 0.26, z - 0.26, x + 0.26, z + 0.26, 0.4, 1.0, C.blk, M.paint); }
        D(x - 0.35, za - 0.6, x + 0.35, zb + 0.6, yt, yt + 0.7, Y, M.paint); D(x - 0.12, za + 0.25, x + 0.12, zb - 0.25, 3.0, 3.25, Y, M.paint);
      }
      for (const z of [23.3, 24.7]) D(xa - 0.4, z - 0.25, xb + 0.4, z + 0.25, yt + 0.1, yt + 1.0, Y, M.paint);
      D(-26.2, 22.9, -24.4, 25.1, yt + 1.0, yt + 1.5, C.dark, M.metal);
      D(-26.0, 22.5, -24.8, 23.05, yt - 1.4, yt + 0.1, C.white, M.paint); D(-25.95, 22.48, -24.85, 22.5, yt - 1.0, yt - 0.3, C.glass, M.glass);
      D(-25.33, 23.97, -25.27, 24.03, 4.6, yt + 0.1, C.dark, M.metal); D(-25.55, 23.75, -25.05, 24.25, 4.1, 4.6, Y, M.paint); D(-25.35, 23.95, -25.25, 24.05, 3.8, 4.1, C.dark, M.metal);
      for (const z of [za, zb]) D(-39.5, z - 0.08, -12.5, z + 0.08, 0, 0.1, C.steel, M.metal);
    }
    sign('<A', -12.0, 12.4, 2.4, 0, 1, -1, 0, 0.12, C.yel);

    // ================================================================ Bodenmarkierung der Bombenplätze (gelber Rahmen und Buchstabe)
    const site = (x, z, Rr, L, lz) => { // lz = Versatz des Buchstabens (nicht auf dem Gleis)
      for (const [a, b, c, d] of [[x - Rr, z - Rr, x + Rr, z - Rr + 0.18], [x - Rr, z + Rr - 0.18, x + Rr, z + Rr], [x - Rr, z - Rr, x - Rr + 0.18, z + Rr], [x + Rr - 0.18, z - Rr, x + Rr, z + Rr]]) D(a, b, c, d, 0, 0.056, C.yel, M.mark);
      const seg = (x0, z0, x1, z1) => D(x + x0, z + (lz || 0) + z0, x + x1, z + (lz || 0) + z1, 0, 0.036, C.mark, M.mark);
      if (L === 'A') { seg(-0.9, -1.2, -0.65, 1.2); seg(0.65, -1.2, 0.9, 1.2); seg(-0.9, -1.2, 0.9, -0.95); seg(-0.9, -0.1, 0.9, 0.15); }
      else { seg(-0.9, -1.2, -0.65, 1.2); seg(-0.9, -1.2, 0.6, -0.95); seg(-0.9, -0.12, 0.6, 0.12); seg(-0.9, 0.95, 0.6, 1.2); seg(0.55, -1.0, 0.85, -0.15); seg(0.55, 0.15, 0.85, 1.0); }
    };
    site(-24, -21.5, 4.6, 'A'); site(-24, 21, 4.6, 'B', -1.8);

    // ================================================================ Laternen und Bewuchs
    for (const [x, z, ry] of [[-14, -29.55, 0], [16, -29.55, 0], [36, -18, -Math.PI / 2], [-14, 29.55, Math.PI], [36, 18, -Math.PI / 2], [-39.55, -7, Math.PI / 2], [-39.55, -23, Math.PI / 2], [-39.55, 20, Math.PI / 2], [16, 21.0, Math.PI]]) mast(x, z, ry);
    for (const [k, x, z, s] of [['nt:Bush_2', -39.2, -8.6, 0.9], ['nt:Plant_1', -39.3, 9.0, 0.7], ['nt:Bush_1', 39.2, -27.8, 1.0], ['nt:Plant_2', 13.6, -29.3, 0.6], ['nt:Bush_2', -13.0, 29.2, 0.8], ['nt:Plant_1', 39.3, 28.8, 0.8], ['nt:Plant_2', -24.5, -29.4, 0.6], ['nt:Rock_2', 38.8, 26.6, 0.5]])
      Q(k, x, z, rr(0, 6.3), s);
    Q('nt:BirchTree_Dead_1', 38.6, -15.5, 0.6, 5.5, { org: true }); Q('nt:CommonTree_Dead_2', -38.4, 28.4, 1.8, 6, { org: true });
    H(38.48, -15.62, 38.72, -15.38, 0, 2.5, C.woodD, M.wood); H(-38.53, 28.27, -38.27, 28.53, 0, 2.5, C.woodD, M.wood);

    // ================================================================ Umgebung hinter der Mauer (nur Optik)
    D(-62, -72, -20, -40, 0, 14, C.brick2, M.brick); D(10, -82, 60, -46, 0, 11, C.shed, M.roof); D(-72, 40, -26, 76, 0, 12, C.shed, M.roof); D(20, 46, 70, 82, 0, 16, C.brick, M.brick);
    D(30, -112, 50, -92, 0, 26, [0.55, 0.58, 0.62], M.sky); D(-110, -20, -86, 10, 0, 20, [0.6, 0.6, 0.58], M.sky);
    for (const [x0, z0, x1, z1, h] of [[-62, -72, -20, -40, 14], [20, 46, 70, 82, 16]]) for (let x = x0 + 3; x < x1 - 2; x += 6) D(x, z0 - 0.3, x + 2.5, z1 + 0.3, h, h + 1.6, C.roof, M.roof);
    for (const [x, z, h] of [[-45, -55, 34], [-35, -58, 30], [45, 60, 38]]) { D(x - 1.6, z - 1.6, x + 1.6, z + 1.6, 0, h, C.brick2, M.brick); D(x - 1.9, z - 1.9, x + 1.9, z + 1.9, h - 1.2, h - 0.6, C.dark, M.metal); for (let y = 4; y < h - 2; y += 6) D(x - 1.65, z - 1.65, x + 1.65, z + 1.65, y, y + 0.3, [0.85, 0.85, 0.82], M.paint); }
    for (const [x, z, r, h] of [[-58, 18, 8, 15], [62, -24, 6, 11], [60, -8, 6, 11]]) for (const [a, b] of oct(r)) D(x - a, z - b, x + a, z + b, 0, h, [0.62, 0.64, 0.6], M.metal);
    D(56, -6, 58, -4, 0, 30, C.yel, M.metal); D(30, -5.6, 72, -4.4, 29, 31, C.yel, M.metal); D(40, -5.2, 40.4, -4.8, 18, 29, C.dark, M.metal);
    for (let i = 0; i < 16; i++) { const a = rr(0, Math.PI * 2), d = rr(56, 85), x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d; if (Math.abs(x) < 46 && Math.abs(z) < 36) continue; Q(R() < 0.5 ? 'nt:PineTree_1' : 'nt:CommonTree_3', x, z, rr(0, 6.3), rr(8, 12), { far: true, org: true }); }

    const spawns = [
      [34, 0, -5, 'b0'], [33.4, 0, 0, 'b0'], [34, 0, 5, 'b0'], [37.5, 1.3, -3, 'b0'], [37.5, 1.3, 3, 'b0'], [31, 0, -2.5, 'b0'], [31, 0, 2.5, 'b0'], [37.5, 1.3, 8, 'b0'],
      [-34, 0, -3, 'b1'], [-34, 0, 3, 'b1'], [-37, 0, 0, 'b1'], [-31, 0, -4.5, 'b1'], [-31, 0, 4.5, 'b1'], [-37, 0, 5.5, 'b1'], [-37, 0, -5.5, 'b1'], [-32, 0, 0, 'b1'],
      // weitere Spawns für Deathmatch/Duell (ohne Teamzuordnung)
      [20, 0, -26, 'f'], [-4, 0, -28.5, 'f'], [-24, 0, -11, 'f'], [-3, 0, -6.2, 'f'], [10, 0, 5.5, 'f'], [-24, 0, 10.5, 'f'], [-8, 0, 20.6, 'f'], [18, 0, 27, 'f'], [27, 0, 0, 'f'], [-13.5, 0, 0, 'f'],
      [-19.5, 0, -6.4, 'f'], [2.5, 0, -15.1, 'f']
    ];
    return {
      HX, HZ, spawns, items: [[0, 1, -23.6], [2, 1, 20.8], [-20, 1, 0], [24, 1, 0]], point: [-1, 0, 0, 4.5],
      sd: { sites: [[-24, -21.5, 4.6, 'A'], [-24, 21, 4.6, 'B']] },
      env: { sun: [0.6, 0.62, -0.42], sunCol: [3.1, 2.8, 2.35], ambT: [0.3, 0.35, 0.45], ambB: [0.2, 0.19, 0.17], fog: [0.75, 0.75, 0.74], fogD: 0.0085, skyZ: [0.32, 0.47, 0.72], skyH: [0.84, 0.82, 0.78], sunC: [1, 0.88, 0.66], clouds: 0.6, detail: 1 }
    };
  }

  // =========================================================================
  // Häuserkampf (CQB): gemeinsamer Architektur-Baukasten im Werk-Detailgrad
  // sowie vier Gebäude-Levels mit steigendem Schwierigkeitsgrad.
  // Jedes Level ist eine geführte Route: ein Eingang, Räume in fester Reihenfolge,
  // verschlossene Türen und Glasfenster statt Abkürzungen, Absperrungen außen.
  // cqb.route = Wegpunkte [x, y, z, Name] für die Zielmarkierung im Spiel.
  // =========================================================================
  function cqbKit(K, seed) {
    const { B, D, P, Q, hide } = K, M = MAT, R = seeded(seed), rr = (a, b) => a + (b - a) * R();
    const C = {
      asph: [0.29, 0.29, 0.31], asph2: [0.24, 0.24, 0.26], grass: [0.35, 0.51, 0.26], grass2: [0.3, 0.45, 0.22], walk: [0.58, 0.57, 0.54],
      curb: [0.66, 0.65, 0.62], pad: [0.47, 0.47, 0.45], pad2: [0.53, 0.53, 0.51], floor: [0.52, 0.51, 0.49], tileF: [0.64, 0.62, 0.58],
      tileW: [0.86, 0.87, 0.86], tileB: [0.56, 0.66, 0.72], tileD: [0.32, 0.33, 0.35],
      woodF: [0.56, 0.41, 0.26], woodF2: [0.48, 0.34, 0.21], woodL: [0.7, 0.55, 0.37], carpet: [0.42, 0.44, 0.49], carpetB: [0.32, 0.38, 0.46], carpetR: [0.52, 0.3, 0.28],
      wall: [0.64, 0.63, 0.6], wall2: [0.5, 0.51, 0.52], wallD: [0.38, 0.39, 0.41], plas: [0.82, 0.79, 0.72],
      plasW: [0.87, 0.85, 0.8], plasB: [0.74, 0.78, 0.82], plasY: [0.84, 0.77, 0.62], plasG: [0.72, 0.78, 0.7], plasR: [0.8, 0.66, 0.6],
      brick: [0.58, 0.34, 0.26], brick2: [0.47, 0.29, 0.23], shed: [0.48, 0.53, 0.56], roof: [0.35, 0.37, 0.39],
      roofR: [0.56, 0.26, 0.2], roofD: [0.42, 0.2, 0.16], trim: [0.85, 0.83, 0.77], glass: [0.18, 0.25, 0.32], glassL: [0.44, 0.58, 0.64],
      dark: [0.13, 0.13, 0.15], metal: [0.4, 0.42, 0.46], steel: [0.56, 0.58, 0.61], wood: [0.58, 0.41, 0.23],
      woodD: [0.4, 0.27, 0.15], card: [0.66, 0.5, 0.32], yel: [0.92, 0.73, 0.14], blk: [0.1, 0.1, 0.11],
      mark: [0.94, 0.91, 0.8], red: [0.74, 0.16, 0.14], white: [0.91, 0.91, 0.89], green: [0.22, 0.46, 0.3],
      paintG: [0.36, 0.46, 0.42], paintB: [0.3, 0.4, 0.52], mach: [0.32, 0.46, 0.4], rackB: [0.15, 0.3, 0.6],
      rackO: [0.9, 0.46, 0.1], mesh: [0.3, 0.32, 0.34], sand: [0.62, 0.55, 0.4], tank: [0.78, 0.79, 0.78],
      wrap: [0.78, 0.82, 0.86], cR: [0.66, 0.22, 0.16], cB: [0.18, 0.36, 0.58], cG: [0.27, 0.47, 0.3],
      cY: [0.84, 0.6, 0.14], cO: [0.86, 0.42, 0.12], cP: [0.56, 0.32, 0.6], lamp: [1, 0.88, 0.62], lampW: [0.95, 0.97, 1],
      lampR: [1, 0.2, 0.14], ledG: [0.2, 0.95, 0.42], ledC: [0.22, 0.82, 1], ledR: [1, 0.25, 0.2], oil: [0.14, 0.14, 0.15],
      pud: [0.2, 0.24, 0.29], startO: [0.96, 0.52, 0.12], finG: [0.2, 0.82, 0.34], screen: [0.16, 0.3, 0.42], screenL: [0.35, 0.62, 0.8],
      fabric: [0.42, 0.46, 0.55], fabricR: [0.62, 0.28, 0.24], fabricG: [0.38, 0.5, 0.36], fabricY: [0.8, 0.68, 0.4], skin: [0.86, 0.7, 0.58]
    };
    const dk = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    const N = (x0, z0, x1, z1, y0, y1, c, m) => { B(x0, z0, x1, z1, y0, y1, c || C.dark, m === undefined ? M.metal : m); boxes[boxes.length - 1].nd = 1; };
    const H = (x0, z0, x1, z1, y0, y1, c, m) => { hide(true); B(x0, z0, x1, z1, y0, y1, c, m); hide(false); };
    // unsichtbare Wand (Absperrung der Route, stoppt auch den Enterhaken)
    const W = (x0, z0, x1, z1, y0, y1) => { B(x0, z0, x1, z1, y0, y1, C.dark, 0); boxes[boxes.length - 1].inv = 1; };
    const ab = (f, x, z, ax, u0, u1, v0, v1, y0, y1, c, m) => ax === 'x' ? f(x + u0, z + v0, x + u1, z + v1, y0, y1, c, m) : f(x + v0, z + u0, x + v1, z + u1, y0, y1, c, m);
    const rg = (u0, u1, s) => s > 0 ? [u0, u1] : [-u1, -u0];
    const oct = r => [[r, r * 0.42], [r * 0.42, r], [r * 0.74, r * 0.74]];
    // Kasten auf einer Wandfläche: Fläche bei c (quer zu ax), s = Richtung in den Raum, d0..d1 Abstand von der Fläche
    const fq = (ax, c, s, a0, a1, d0, d1, y0, y1, col, m) => { const v0 = c + s * d0, v1 = c + s * d1; ab(D, 0, 0, ax, a0, a1, Math.min(v0, v1), Math.max(v0, v1), y0, y1, col, m); };
    const pick = a => a[Math.floor(R() * a.length) % a.length];

    // ---------------------------------------------------------------- 5×7-Schrift für Schilder
    const GL = {
      A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
      C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'], D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
      E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
      G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
      I: ['111', '010', '010', '010', '010', '010', '111'], J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
      K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
      M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
      O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
      Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
      S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
      U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'], V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
      W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'], X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
      Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'], Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
      0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['010', '110', '010', '010', '010', '010', '111'],
      2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
      4: ['10001', '10001', '10001', '11111', '00001', '00001', '00001'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
      6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
      8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
      '-': ['000', '000', '000', '111', '000', '000', '000'], '.': ['0', '0', '0', '0', '0', '0', '1'], '!': ['1', '1', '1', '1', '1', '0', '1'],
      '<': ['0001', '0011', '0111', '1111', '0111', '0011', '0001'], '>': ['1000', '1100', '1110', '1111', '1110', '1100', '1000']
    };
    const textW = txt => { let w = -1; for (const ch of txt) { const g = GL[ch]; w += g ? g[0].length + 1 : 3; } return Math.max(0, w); };
    // (x, z) = linke obere Ecke auf der Fläche, y = Oberkante, (ux, uz) = Schreibrichtung, (nx, nz) = Flächennormale zum Betrachter
    const sign = (txt, x, z, y, ux, uz, nx, nz, s, col) => {
      let cx = 0;
      for (const ch of txt) {
        const g = GL[ch]; if (!g) { cx += 3; continue; }
        g.forEach((row, ri) => {
          for (let c = 0; c < row.length;) {
            if (row[c] !== '1') { c++; continue; }
            let e = c; while (e < row.length && row[e] === '1') e++;
            const u0 = (cx + c) * s, u1 = (cx + e) * s, y1 = y - ri * s;
            const xa = x + ux * u0, za = z + uz * u0, xb = x + ux * u1 + nx * 0.018, zb = z + uz * u1 + nz * 0.018;
            D(Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), y1 - s, y1, col, M.paint);
            c = e;
          }
        });
        cx += g[0].length + 1;
      }
    };
    // Schild mit Text, mittig bei a auf der Wandfläche c (s = Richtung zum Betrachter), y = Oberkante der Schrift
    const plaque = (txt, ax, c, s, a, y, sc, plate, ink) => {
      sc = sc || 0.05; ink = ink || C.white;
      const w = textW(txt) * sc, pad = sc * 2.2;
      const nx = ax === 'x' ? 0 : s, nz = ax === 'x' ? s : 0, ux = nz, uz = -nx;
      if (plate !== null) fq(ax, c, s, a - w / 2 - pad, a + w / 2 + pad, 0, 0.03, y - 7 * sc - pad, y + pad, plate || C.dark, M.paint);
      const sx = (ax === 'x' ? a : c + s * 0.03) - ux * w / 2, sz = (ax === 'x' ? c + s * 0.03 : a) - uz * w / 2;
      sign(txt, sx, sz, y, ux, uz, nx, nz, sc, ink);
    };

    // ---------------------------------------------------------------- Wände
    // Wand mit Öffnungen entlang ax von a0 bis a1, Dicke c0..c1. ops: { a, b, y0, y1 } – y0 = 0: Tür, sonst Fenster.
    //   gl: 1 = intakte Scheibe (fest, durchschießbar) · shut: 1 = verschlossene Tür · lf: { h: 0/1 (Angel bei a/b), s: ±1 } = offenes Türblatt
    //   bare: 1 = ohne Rahmen. o.band = Sockel/Anstrich, o.ins = Innenseite (±1) → Heizkörper unter Fenstern, o.cur = Vorhangfarbe,
    //   o.shu = Fensterläden außen (Farbe), o.dl = Türblattfarbe
    const wall = (ax, c0, c1, a0, a1, yBase, h, ops, col, mat, o) => {
      o = o || {};
      const box = (a, b, ya, yb) => ab(B, 0, 0, ax, a, b, c0, c1, yBase + ya, yBase + yb, col, mat);
      const dq = (a, b, e0, e1, ya, yb, c, m) => ab(D, 0, 0, ax, a, b, e0, e1, yBase + ya, yBase + yb, c, m);
      const cm = (c0 + c1) / 2, fc = o.fr || C.trim, dl = o.dl || C.woodL;
      const bands = (a, b, top) => {
        for (const q of o.band || []) {
          const hh = Math.min(q.h, top);
          if (b - a > 0.01 && hh > 0.01) dq(a, b, q.s < 0 ? c0 - 0.022 : c1, q.s < 0 ? c0 : c1 + 0.022, 0, hh, q.c, q.m || M.paint);
        }
      };
      const face = s => s > 0 ? c1 : c0;
      let cur = a0;
      for (const p of (ops || []).slice().sort((p, q) => p.a - q.a)) {
        if (p.a > cur + 0.005) { box(cur, p.a, 0, h); bands(cur, p.a, h); }
        if (p.y0 > 0) { box(p.a, p.b, 0, p.y0); bands(p.a, p.b, Math.max(0, p.y0 - 0.06)); }
        if (p.y1 < h) box(p.a, p.b, p.y1, h);
        cur = p.b;
        if (p.bare) continue;
        dq(p.a - 0.08, p.b + 0.08, c0 - 0.035, c1 + 0.035, p.y1, Math.min(h, p.y1 + 0.14), fc, M.concrete); // Sturz
        if (p.gl) { // intakte Scheibe: fest und durchschießbar, Rahmen, Sprossen
          ab(B, 0, 0, ax, p.a, p.b, cm - 0.014, cm + 0.014, yBase + p.y0, yBase + p.y1, C.glass, M.glass);
          for (const sd of [-1, 1]) {
            const e0 = sd < 0 ? cm - 0.05 : cm + 0.014, e1 = sd < 0 ? cm - 0.014 : cm + 0.05;
            dq(p.a, p.a + 0.07, e0, e1, p.y0, p.y1, C.white, M.paint); dq(p.b - 0.07, p.b, e0, e1, p.y0, p.y1, C.white, M.paint);
            dq(p.a, p.b, e0, e1, p.y1 - 0.07, p.y1, C.white, M.paint); dq(p.a, p.b, e0, e1, p.y0, p.y0 + 0.07, C.white, M.paint);
            if (p.b - p.a > 1.1) dq((p.a + p.b) / 2 - 0.03, (p.a + p.b) / 2 + 0.03, e0, e1, p.y0, p.y1, C.white, M.paint);
            if (p.y0 > 0) dq(p.a, p.b, e0, e1, p.y0 + (p.y1 - p.y0) * 0.62 - 0.025, p.y0 + (p.y1 - p.y0) * 0.62 + 0.025, C.white, M.paint);
          }
        } else if (p.y0 > 0 && !p.door) { // offenes Fenster mit Glasresten
          dq(p.a, p.a + 0.05, cm - 0.03, cm + 0.03, p.y0, p.y1, C.dark, M.metal);
          dq(p.b - 0.05, p.b, cm - 0.03, cm + 0.03, p.y0, p.y1, C.dark, M.metal);
          dq(p.a, p.b, cm - 0.03, cm + 0.03, p.y1 - 0.05, p.y1, C.dark, M.metal);
          dq(p.a + 0.05, p.a + 0.28, cm - 0.008, cm + 0.008, p.y1 - 0.18, p.y1 - 0.05, C.glassL, M.glass);
          dq(p.b - 0.24, p.b - 0.05, cm - 0.008, cm + 0.008, p.y0, p.y0 + 0.12, C.glassL, M.glass);
        }
        if (p.y0 > 0 && !p.door) {
          dq(p.a - 0.06, p.b + 0.06, c0 - 0.075, c1 + 0.075, p.y0 - 0.06, p.y0, fc, M.concrete); // Fensterbank
          if (o.ins && !o.nrad) { // Heizkörper innen unter dem Fenster (o.nrad = ohne Heizkörper/Vorhänge, z. B. in Scheunen und Gasthäusern)
            const fi = face(o.ins), L = Math.min(p.b - p.a - 0.2, 1.6), m = (p.a + p.b) / 2;
            if (p.y0 > 0.75) {
              fq(ax, fi, o.ins, m - L / 2, m + L / 2, 0.04, 0.11, yBase + 0.16, yBase + Math.min(0.72, p.y0 - 0.12), C.white, M.metal);
              for (let u = m - L / 2 + 0.06; u < m + L / 2 - 0.03; u += 0.09) fq(ax, fi, o.ins, u, u + 0.03, 0.11, 0.125, yBase + 0.2, yBase + Math.min(0.68, p.y0 - 0.16), dk(C.white, 0.86), M.metal);
              fq(ax, fi, o.ins, m + L / 2 - 0.04, m + L / 2 + 0.02, 0.05, 0.12, yBase + 0.06, yBase + 0.16, C.steel, M.metal);
            }
            if (o.cur) for (const [u0, u1] of [[p.a - 0.38, p.a - 0.04], [p.b + 0.04, p.b + 0.38]]) {
              fq(ax, fi, o.ins, u0, u1, 0.06, 0.14, yBase + Math.max(0.3, p.y0 - 0.5), yBase + p.y1 + 0.18, o.cur, M.plain);
              fq(ax, fi, o.ins, u0 + 0.08, u0 + 0.12, 0.14, 0.15, yBase + Math.max(0.3, p.y0 - 0.5), yBase + p.y1 + 0.18, dk(o.cur, 0.8), M.plain);
            }
            if (o.cur) fq(ax, fi, o.ins, p.a - 0.45, p.b + 0.45, 0.04, 0.08, yBase + p.y1 + 0.2, yBase + p.y1 + 0.24, C.dark, M.metal);
          }
          if (o.shu && o.ins) { // Fensterläden außen (geöffnet)
            const fo = face(-o.ins), w = (p.b - p.a) / 2;
            for (const [u0, u1] of [[p.a - w - 0.06, p.a - 0.06], [p.b + 0.06, p.b + w + 0.06]]) {
              fq(ax, fo, -o.ins, u0, u1, 0, 0.04, yBase + p.y0 - 0.02, yBase + p.y1 + 0.02, o.shu, M.wood);
              for (let y = p.y0 + 0.12; y < p.y1 - 0.05; y += 0.14) fq(ax, fo, -o.ins, u0 + 0.05, u1 - 0.05, 0.04, 0.055, yBase + y, yBase + y + 0.04, dk(o.shu, 0.78), M.wood);
            }
          }
        } else { // Tür: Zarge, Schwelle, Türblatt (p.door + y0 > 0 = Tür in einem oberen Geschoss einer hohen Wand)
          const p0 = p.door ? p.y0 : 0;
          dq(p.a - 0.08, p.a, c0 - 0.035, c1 + 0.035, p0, p.y1, o.dc || C.white, M.paint);
          dq(p.b, p.b + 0.08, c0 - 0.035, c1 + 0.035, p0, p.y1, o.dc || C.white, M.paint);
          dq(p.a, p.b, c0 - 0.01, c1 + 0.01, p0, p0 + 0.018, C.steel, M.metal);
          const w = p.b - p.a;
          if (p.shut) { // verschlossen: festes Türblatt (Holz), Füllungen und Klinken auf beiden Seiten
            ab(B, 0, 0, ax, p.a, p.b, cm - 0.025, cm + 0.025, yBase + p0, yBase + p.y1, p.gl0 ? C.glass : dl, p.gl0 ? M.glass : M.wood);
            for (const sd of [-1, 1]) {
              const e0 = sd < 0 ? cm - 0.035 : cm + 0.025, e1 = sd < 0 ? cm - 0.025 : cm + 0.035;
              dq(p.a + 0.12, p.b - 0.12, e0, e1, p0 + (p.y1 - p0) * 0.55, p.y1 - 0.14, dk(dl, 0.86), M.wood);
              dq(p.a + 0.12, p.b - 0.12, e0, e1, p0 + 0.14, p0 + (p.y1 - p0) * 0.5, dk(dl, 0.86), M.wood);
              const hu = p.lk ? p.a + 0.1 : p.b - 0.12;
              const e2 = sd < 0 ? cm - 0.09 : cm + 0.035, e3 = sd < 0 ? cm - 0.035 : cm + 0.09;
              dq(hu - 0.02, hu + 0.12, e2, e3, p0 + 1.0, p0 + 1.04, C.steel, M.metal);
            }
          } else if (p.lf) { // offenes Türblatt (90°) an der Wand
            const s = p.lf.s, fv = s > 0 ? c1 : c0, hu = p.lf.h ? p.b : p.a, du = p.lf.h ? -1 : 1;
            const v0 = fv + s * 0.02, v1 = fv + s * (w - 0.02);
            ab(D, 0, 0, ax, Math.min(hu, hu + du * 0.045), Math.max(hu, hu + du * 0.045), Math.min(v0, v1), Math.max(v0, v1), yBase + p0 + 0.01, yBase + p.y1 - 0.02, dl, M.wood);
            const vh = fv + s * (w - 0.14), uh = hu + du * 0.045;
            ab(D, 0, 0, ax, Math.min(uh, uh + du * 0.06), Math.max(uh, uh + du * 0.06), Math.min(vh, vh - s * 0.12), Math.max(vh, vh - s * 0.12), yBase + p0 + 1.0, yBase + p0 + 1.04, C.steel, M.metal);
          }
        }
      }
      if (cur < a1 - 0.005) { box(cur, a1, 0, h); bands(cur, a1, h); }
    };

    // Geschossdecke mit Aussparungen
    const slab = (x0, z0, x1, z1, y0, y1, holes, col, mat) => {
      let rects = [{ x0, z0, x1, z1 }];
      for (const h of holes || []) {
        const next = [];
        for (const r of rects) {
          if (h.x1 <= r.x0 || h.x0 >= r.x1 || h.z1 <= r.z0 || h.z0 >= r.z1) { next.push(r); continue; }
          const ix0 = Math.max(r.x0, h.x0), ix1 = Math.min(r.x1, h.x1), iz0 = Math.max(r.z0, h.z0), iz1 = Math.min(r.z1, h.z1);
          if (r.x0 < ix0 - 1e-4) next.push({ x0: r.x0, z0: r.z0, x1: ix0, z1: r.z1 });
          if (ix1 < r.x1 - 1e-4) next.push({ x0: ix1, z0: r.z0, x1: r.x1, z1: r.z1 });
          if (r.z0 < iz0 - 1e-4) next.push({ x0: ix0, z0: r.z0, x1: ix1, z1: iz0 });
          if (iz1 < r.z1 - 1e-4) next.push({ x0: ix0, z0: iz1, x1: ix1, z1: r.z1 });
        }
        rects = next;
      }
      for (const r of rects) B(r.x0, r.z0, r.x1, r.z1, y0, y1, col, mat);
    };

    // Treppe: dir = 'n' (−z hoch), 's' (+z hoch), 'e' (+x hoch), 'w' (−x hoch); o.open = offene Stufen, railL/railR = Geländer
    const stair = (x0, z0, x1, z1, y0, y1, dir, steps, col, mat, o) => {
      o = o || {};
      const ns = dir === 'n' || dir === 's', len = ns ? z1 - z0 : x1 - x0, dy = (y1 - y0) / steps, dl = len / steps;
      const rc = o.railCol || C.dark, sc = dk(col, 0.85);
      for (let i = 0; i < steps; i++) {
        const yt = y0 + dy * (i + 1), yb = o.open ? Math.max(y0, yt - 0.22) : y0;
        if (dir === 'n') B(x0, z1 - dl * (i + 1), x1, z1 - dl * i, yb, yt, i % 2 ? col : sc, mat);
        else if (dir === 's') B(x0, z0 + dl * i, x1, z0 + dl * (i + 1), yb, yt, i % 2 ? col : sc, mat);
        else if (dir === 'e') B(x0 + dl * i, z0, x0 + dl * (i + 1), z1, yb, yt, i % 2 ? col : sc, mat);
        else B(x1 - dl * (i + 1), z0, x1 - dl * i, z1, yb, yt, i % 2 ? col : sc, mat);
        // Stufenkante (Rutschschutz)
        const ye = yt + 0.004;
        if (dir === 'n') D(x0 + 0.05, z1 - dl * (i + 1), x1 - 0.05, z1 - dl * (i + 1) + 0.05, yt, ye, o.nose || C.dark, M.metal);
        else if (dir === 's') D(x0 + 0.05, z0 + dl * (i + 1) - 0.05, x1 - 0.05, z0 + dl * (i + 1), yt, ye, o.nose || C.dark, M.metal);
        else if (dir === 'e') D(x0 + dl * (i + 1) - 0.05, z0 + 0.05, x0 + dl * (i + 1), z1 - 0.05, yt, ye, o.nose || C.dark, M.metal);
        else D(x1 - dl * (i + 1), z0 + 0.05, x1 - dl * (i + 1) + 0.05, z1 - 0.05, yt, ye, o.nose || C.dark, M.metal);
      }
      const side = sidePos => {
        for (let i = 0; i <= 4; i++) {
          const f = i / 4, yp = y0 + (y1 - y0) * f;
          const px = ns ? sidePos : (dir === 'e' ? x0 + len * f : x1 - len * f);
          const pz = ns ? (dir === 'n' ? z1 - len * f : z0 + len * f) : sidePos;
          D(px - 0.03, pz - 0.03, px + 0.03, pz + 0.03, yp, yp + 0.95, rc, M.metal);
        }
        for (let i = 0; i < 8; i++) {
          const f0 = i / 8, f1 = (i + 1) / 8, ym = y0 + (y1 - y0) * (f0 + f1) / 2 + 0.94;
          if (ns) {
            const za = dir === 'n' ? z1 - len * f1 : z0 + len * f0, zb = dir === 'n' ? z1 - len * f0 : z0 + len * f1;
            D(sidePos - 0.035, za, sidePos + 0.035, zb, ym - 0.035, ym + 0.035, rc, M.metal);
          } else {
            const xa = dir === 'e' ? x0 + len * f0 : x1 - len * f1, xb = dir === 'e' ? x0 + len * f1 : x1 - len * f0;
            D(xa, sidePos - 0.035, xb, sidePos + 0.035, ym - 0.035, ym + 0.035, rc, M.metal);
          }
        }
      };
      if (o.railL) side(ns ? x0 + 0.04 : z0 + 0.04);
      if (o.railR) side(ns ? x1 - 0.04 : z1 - 0.04);
    };

    // Geländer (Balkon, Galerie, Laufsteg): fest (nicht gezeichnet) + Handlauf, Pfosten, Glas oder Knieleiste
    const railing = (ax, c, a0, a1, y, h, col, glass) => {
      h = h || 1.05; col = col || C.dark;
      ab(B, 0, 0, ax, a0, a1, c - 0.04, c + 0.04, y, y + h, col, M.metal);
      boxes[boxes.length - 1].nd = 1;
      ab(D, 0, 0, ax, a0, a1, c - 0.04, c + 0.04, y + h - 0.06, y + h, col, M.metal);
      ab(D, 0, 0, ax, a0, a1, c - 0.03, c + 0.03, y + 0.04, y + 0.1, col, M.metal);
      const n = Math.max(1, Math.round((a1 - a0) / 1.1));
      for (let i = 0; i <= n; i++) { const aa = a0 + (a1 - a0) * i / n; ab(D, 0, 0, ax, aa - 0.03, aa + 0.03, c - 0.035, c + 0.035, y, y + h, col, M.metal); }
      if (glass) ab(D, 0, 0, ax, a0 + 0.04, a1 - 0.04, c - 0.015, c + 0.015, y + 0.1, y + h - 0.07, C.glassL, M.glass);
      else {
        ab(D, 0, 0, ax, a0, a1, c - 0.02, c + 0.02, y + h * 0.5, y + h * 0.5 + 0.04, col, M.metal);
        for (let a = a0 + 0.12; a < a1 - 0.06; a += 0.12) ab(D, 0, 0, ax, a - 0.012, a + 0.012, c - 0.012, c + 0.012, y + 0.1, y + h - 0.06, col, M.metal);
      }
    };

    // Fensterband (wie Werk)
    const glaze = (ax, c, s, a0, a1, y0, y1, step) => {
      const e = (a, b) => s > 0 ? [c + a, c + b] : [c - b, c - a];
      ab(D, 0, 0, ax, a0 - 0.08, a1 + 0.08, ...e(0, 0.07), y0 - 0.09, y0, C.trim, M.concrete);
      ab(D, 0, 0, ax, a0, a1, ...e(0, 0.025), y0, y1, C.glass, M.glass);
      for (let a = a0; a <= a1 + 1e-6; a += step || 2.2) ab(D, 0, 0, ax, Math.min(a, a1) - 0.05, Math.min(a, a1) + 0.05, ...e(0, 0.045), y0, y1, C.dark, M.metal);
      ab(D, 0, 0, ax, a0, a1, ...e(0, 0.045), (y0 + y1) / 2 - 0.035, (y0 + y1) / 2 + 0.035, C.dark, M.metal);
    };
    // Fenster nur als Optik auf einer festen Wand (Kulissen, Nachbarhäuser): lit = beleuchtet
    const fakeWin = (ax, c, s, a0, a1, y0, y1, o) => {
      o = o || {};
      fq(ax, c, s, a0 - 0.07, a1 + 0.07, 0, 0.03, y0 - 0.07, y1 + 0.07, o.fr || C.white, M.paint);
      fq(ax, c, s, a0, a1, 0.02, 0.035, y0, y1, o.lit ? C.lamp : C.glass, o.lit ? M.lamp : M.glass);
      fq(ax, c, s, (a0 + a1) / 2 - 0.03, (a0 + a1) / 2 + 0.03, 0.03, 0.05, y0, y1, o.fr || C.white, M.paint);
      fq(ax, c, s, a0, a1, 0.03, 0.05, y0 + (y1 - y0) * 0.6 - 0.025, y0 + (y1 - y0) * 0.6 + 0.025, o.fr || C.white, M.paint);
      fq(ax, c, s, a0 - 0.1, a1 + 0.1, 0, 0.1, y0 - 0.1, y0 - 0.04, C.trim, M.concrete);
      if (o.shu) for (const [u0, u1] of [[a0 - (a1 - a0) / 2 - 0.08, a0 - 0.08], [a1 + 0.08, a1 + (a1 - a0) / 2 + 0.08]]) {
        fq(ax, c, s, u0, u1, 0, 0.04, y0, y1, o.shu, M.wood);
        for (let y = y0 + 0.12; y < y1 - 0.05; y += 0.15) fq(ax, c, s, u0 + 0.04, u1 - 0.04, 0.04, 0.055, y, y + 0.04, dk(o.shu, 0.78), M.wood);
      }
      if (o.box) { fq(ax, c, s, a0, a1, 0.08, 0.3, y0 - 0.32, y0 - 0.1, C.woodD, M.wood); for (let a = a0 + 0.15; a < a1 - 0.1; a += 0.3) fq(ax, c, s, a, a + 0.18, 0.12, 0.26, y0 - 0.1, y0 + 0.08, pick([C.red, C.cY, C.white, C.cP]), M.plain); }
    };
    // Tür nur als Optik (Kulisse oder abgeschlossene Tür auf fester Wand)
    const fakeDoor = (ax, c, s, a0, a1, y, h, col) => {
      h = h || 2.15; col = col || C.woodL;
      fq(ax, c, s, a0 - 0.08, a1 + 0.08, 0, 0.03, y, y + h + 0.08, C.white, M.paint);
      fq(ax, c, s, a0, a1, 0.02, 0.05, y, y + h, col, M.wood);
      fq(ax, c, s, a0 + 0.12, a1 - 0.12, 0.05, 0.06, y + h * 0.55, y + h - 0.14, dk(col, 0.86), M.wood);
      fq(ax, c, s, a0 + 0.12, a1 - 0.12, 0.05, 0.06, y + 0.14, y + h * 0.5, dk(col, 0.86), M.wood);
      fq(ax, c, s, a1 - 0.2, a1 - 0.06, 0.05, 0.1, y + 1.0, y + 1.04, C.steel, M.metal);
    };
    // Kulissengebäude: fester Block mit Fensterraster auf den genannten Seiten, Gesims, Attika, Ladenzone
    const blockBld = (x0, z0, x1, z1, h, col, o) => {
      o = o || {};
      B(x0, z0, x1, z1, 0, h, col, o.m || M.plaster);
      B(x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, h, h + 0.25, o.trim || C.trim, M.concrete);
      if (o.parapet !== false) { D(x0 - 0.15, z0 - 0.15, x1 + 0.15, z0 + 0.1, h + 0.25, h + 0.75, o.trim || C.trim, M.concrete); D(x0 - 0.15, z1 - 0.1, x1 + 0.15, z1 + 0.15, h + 0.25, h + 0.75, o.trim || C.trim, M.concrete); }
      const fh = o.fh || 3.1, gf = o.gf || 0;
      for (const sd of o.faces || []) {
        const ax = sd === 'n' || sd === 's' ? 'x' : 'z', s = sd === 's' || sd === 'e' ? 1 : -1;
        const c = sd === 'n' ? z0 : sd === 's' ? z1 : sd === 'w' ? x0 : x1, A0 = ax === 'x' ? x0 : z0, A1 = ax === 'x' ? x1 : z1;
        const n = Math.max(1, Math.floor((A1 - A0 - 0.6) / (o.step || 2.4)));
        const st = (A1 - A0) / n;
        for (let f = gf; (f + 1) * fh <= h + 0.2; f++) {
          fq(ax, c, s, A0, A1, 0, 0.05, f * fh - 0.06, f * fh + 0.06, o.trim || C.trim, M.concrete);
          for (let i = 0; i < n; i++) {
            const m = A0 + st * (i + 0.5), hw = Math.min(0.65, st * 0.3);
            fakeWin(ax, c, s, m - hw, m + hw, f * fh + 0.95, f * fh + 2.35, { lit: R() < (o.lit || 0.12), shu: o.shu && R() < 0.7 ? o.shu : null, box: o.box && R() < 0.3 });
          }
        }
        if (o.shop && gf > 0) { // Ladenzone im EG: Schaufenster, Markise, Schild
          for (let i = 0; i < n; i++) {
            const m = A0 + st * (i + 0.5), hw = st * 0.38;
            fq(ax, c, s, m - hw, m + hw, 0.02, 0.04, 0.4, 2.6, C.glass, M.glass);
            fq(ax, c, s, m - hw - 0.06, m + hw + 0.06, 0, 0.03, 0.3, 2.7, C.dark, M.metal);
          }
          const aw = pick([C.red, C.cG, C.cB, C.cO]);
          for (let a = A0 + 0.3, k = 0; a < A1 - 0.3; a += 0.6, k++) fq(ax, c, s, a, Math.min(A1 - 0.3, a + 0.6), 0.05, 1.2, 2.75, 2.95, k % 2 ? aw : C.white, M.paint);
        }
      }
    };

    // ---------------------------------------------------------------- Raumausbau
    // Raum mit Fußleisten, Deckenleiste, Lampe, Rauchmelder, Steckdosen, Schalter und Bodenmuster.
    // (x0..x1, z0..z1) = Innenflächen der Wände, y = Fußboden, h = lichte Höhe.
    // o.gap = { n, s, w, e: [[a, b], …] } Türlücken (n = Wand bei z0, s = z1, w = x0, e = x1), o.fl = 'parq'|'tile'|'conc'|'carpet'|null
    const room = (x0, z0, x1, z1, y, h, o) => {
      o = o || {};
      const sk = o.sk || C.white, gap = o.gap || {}, yc = y + h;
      const sides = [['n', 'x', z0, 1, x0, x1], ['s', 'x', z1, -1, x0, x1], ['w', 'z', x0, 1, z0, z1], ['e', 'z', x1, -1, z0, z1]];
      let firstGap = null;
      for (const [k, ax, c, s, A0, A1] of sides) {
        const gs = (gap[k] || []).slice().sort((p, q) => p[0] - q[0]);
        if (!firstGap && gs.length) firstGap = [ax, c, s, gs[0]];
        let a = A0;
        const segs = [];
        for (const g of gs) { if (g[0] > a + 0.05) segs.push([a, g[0]]); a = Math.max(a, g[1]); }
        if (A1 > a + 0.05) segs.push([a, A1]);
        for (const [s0, s1] of segs) {
          fq(ax, c, s, s0, s1, 0, 0.018, y, y + 0.09, sk, M.paint); // Fußleiste
          if (s1 - s0 > 1.6 && !o.noOut) { const m = s0 + (s1 - s0) * (R() < 0.5 ? 0.3 : 0.7); fq(ax, c, s, m - 0.05, m + 0.05, 0, 0.022, y + 0.26, y + 0.36, C.white, M.paint); fq(ax, c, s, m - 0.02, m + 0.02, 0.022, 0.026, y + 0.29, y + 0.33, C.dark, M.plain); }
        }
        if (o.cor !== false) fq(ax, c, s, A0, A1, 0, 0.05, yc - 0.07, yc, o.corc || C.white, M.paint); // Deckenleiste
      }
      if (firstGap && !o.noSw) { const [ax, c, s, g] = firstGap; const u = g[1] + 0.18; fq(ax, c, s, u - 0.045, u + 0.045, 0, 0.02, y + 1.02, y + 1.14, C.white, M.paint); }
      // Boden
      const fy = y + 0.004, fy1 = y + 0.008;
      if (o.flc) D(x0, z0, x1, z1, y, y + 0.003, o.flc, o.fl === 'parq' || o.fl === 'parqx' ? M.wood : o.fl === 'carpet' ? M.plain : o.fl === 'conc' ? M.concrete : M.tiles);
      if (o.fl === 'parq') for (let z = z0 + 0.16; z < z1 - 0.05; z += 0.16) D(x0, z, x1, z + 0.012, fy, fy1, dk(o.flc || C.woodF, 0.82), M.wood);
      else if (o.fl === 'parqx') for (let x = x0 + 0.16; x < x1 - 0.05; x += 0.16) D(x, z0, x + 0.012, z1, fy, fy1, dk(o.flc || C.woodF, 0.82), M.wood);
      else if (o.fl === 'tile' || o.fl === 'conc') {
        const st = o.fl === 'tile' ? (o.ts || 0.5) : 2.0, gc = o.fl === 'tile' ? dk(o.flc || C.tileF, 0.78) : dk(o.flc || C.pad, 0.82);
        for (let z = z0 + st; z < z1 - 0.05; z += st) D(x0, z - 0.01, x1, z + 0.01, fy, fy1, gc, M.tiles);
        for (let x = x0 + st; x < x1 - 0.05; x += st) D(x - 0.01, z0, x + 0.01, z1, fy, fy1, gc, M.tiles);
      }
      // Decke: Lampen, Rauchmelder, Lüftung
      const lamps = o.lamps || [[(x0 + x1) / 2, (z0 + z1) / 2]];
      for (const [lx, lz] of lamps) {
        if (o.lampK === 'panel') { D(lx - 0.6, lz - 0.3, lx + 0.6, lz + 0.3, yc - 0.03, yc, C.steel, M.metal); D(lx - 0.55, lz - 0.25, lx + 0.55, lz + 0.25, yc - 0.04, yc - 0.03, C.lampW, M.lamp); }
        else if (o.lampK === 'tube') { D(lx - 0.7, lz - 0.08, lx + 0.7, lz + 0.08, yc - 0.06, yc, C.steel, M.metal); D(lx - 0.64, lz - 0.05, lx + 0.64, lz + 0.05, yc - 0.09, yc - 0.06, C.lampW, M.lamp); }
        else if (o.lampK === 'hang') { D(lx - 0.015, lz - 0.015, lx + 0.015, lz + 0.015, yc - 0.7, yc, C.dark, M.metal); D(lx - 0.22, lz - 0.22, lx + 0.22, lz + 0.22, yc - 0.86, yc - 0.7, o.lampC || C.dark, M.metal); D(lx - 0.15, lz - 0.15, lx + 0.15, lz + 0.15, yc - 0.88, yc - 0.86, C.lamp, M.lamp); }
        else { D(lx - 0.24, lz - 0.24, lx + 0.24, lz + 0.24, yc - 0.03, yc, C.white, M.paint); D(lx - 0.18, lz - 0.18, lx + 0.18, lz + 0.18, yc - 0.07, yc - 0.03, C.lamp, M.lamp); }
      }
      if (!o.noSmoke) { const sx = x0 + (x1 - x0) * 0.3, sz = z0 + (z1 - z0) * 0.35; D(sx - 0.07, sz - 0.07, sx + 0.07, sz + 0.07, yc - 0.04, yc, C.white, M.paint); D(sx - 0.015, sz - 0.015, sx + 0.015, sz + 0.015, yc - 0.045, yc - 0.04, C.ledR, M.lamp); }
      if (o.vent) { const vx = x1 - 0.6, vz = z0 + 0.6; D(vx - 0.3, vz - 0.3, vx + 0.3, vz + 0.3, yc - 0.02, yc, C.steel, M.metal); for (let k = -0.2; k <= 0.21; k += 0.1) D(vx - 0.26, vz + k - 0.015, vx + 0.26, vz + k + 0.015, yc - 0.03, yc - 0.02, C.dark, M.metal); }
    };
    // Schrank/Möbelkorpus mit Fronten: Breite w entlang ax, Tiefe d, Front zeigt in Richtung s (quer zu ax)
    const cab = (ax, s, x, z, w, d, h, y, col, o) => {
      o = o || {}; y = y || 0; col = col || C.white;
      const m = o.m === undefined ? M.wood : o.m, F0 = o.dec ? D : B;
      ab(F0, x, z, ax, -w / 2, w / 2, -d / 2, d / 2, y, y + h, col, m);
      const fv = s * d / 2;
      const F = (u0, u1, y0, y1, c, mm, dd) => { dd = dd || 0.012; ab(D, x, z, ax, u0, u1, s > 0 ? fv : fv - dd, s > 0 ? fv + dd : fv, y + y0, y + y1, c, mm || M.metal); };
      const n = o.n || Math.max(1, Math.round(w / 0.6)), dw = w / n, dc = dk(col, 0.72);
      for (let i = 1; i < n; i++) F(-w / 2 + i * dw - 0.008, -w / 2 + i * dw + 0.008, o.dec ? 0.02 : 0.1, h - 0.02, dc, m);
      if (o.dr) for (const yy of [].concat(o.dr)) F(-w / 2 + 0.02, w / 2 - 0.02, h - yy - 0.008, h - yy + 0.008, dc, m);
      if (!o.noH) for (let i = 0; i < n; i++) { const uc = -w / 2 + (i + 0.5) * dw + (n > 1 ? (i % 2 ? -1 : 1) * dw * 0.34 : 0); const hy = o.hy !== undefined ? o.hy : h * 0.62; F(uc - 0.012, uc + 0.012, hy, hy + 0.14, o.hc || C.steel, M.metal, 0.03); }
      if (!o.dec) F(-w / 2, w / 2, 0, 0.09, C.dark, M.plain, 0.006);
      if (o.top) ab(D, x, z, ax, -w / 2 - 0.015, w / 2 + 0.015, -d / 2 - 0.015, d / 2 + 0.015, y + h, y + h + 0.04, o.top, M.tiles);
      if (o.round) { F(-0.2, 0.2, h * 0.28, h * 0.28 + 0.4, C.steel, M.metal, 0.02); F(-0.15, 0.15, h * 0.28 + 0.05, h * 0.28 + 0.35, C.glass, M.glass, 0.03); F(-w / 2 + 0.05, w / 2 - 0.05, h - 0.14, h - 0.04, dk(col, 0.85), M.plain, 0.015); }
      if (o.led) F(w / 2 - 0.12, w / 2 - 0.06, h - 0.12, h - 0.08, C.ledG, M.lamp, 0.016);
    };
    // Bücherreihe auf einem Brett (entlang ax von a0 bis a1, quer v0..v1)
    const books = (ax, a0, a1, v0, v1, y, hmax) => {
      for (let a = a0; a < a1 - 0.03;) {
        const w = rr(0.03, 0.07), hh = rr(0.6, 1) * (hmax || 0.26);
        if (R() < 0.12) { a += rr(0.05, 0.18); continue; }
        ab(D, 0, 0, ax, a, Math.min(a1, a + w), v0 + rr(0, 0.03), v1, y, y + hh, pick([C.cR, C.cB, C.cG, C.cY, C.white, C.woodD, C.cP, C.dark]), M.paint);
        a += w + 0.004;
      }
    };
    // Wandregal mit Büchern und Kleinkram
    const shelfW = (ax, c, s, a0, a1, y) => {
      fq(ax, c, s, a0, a1, 0, 0.26, y, y + 0.03, C.woodL, M.wood);
      for (const a of [a0 + 0.1, a1 - 0.12]) fq(ax, c, s, a, a + 0.02, 0, 0.2, y - 0.12, y, C.dark, M.metal);
      const v0 = s > 0 ? c : c - 0.24, v1 = s > 0 ? c + 0.24 : c;
      books(ax, a0 + 0.05, a0 + (a1 - a0) * 0.6, v0 + 0.02, v1 - 0.02, y + 0.03, 0.25);
      ab(D, 0, 0, ax, a1 - 0.3, a1 - 0.14, v0 + 0.05, v1 - 0.05, y + 0.03, y + 0.2, pick([C.white, C.cB, C.green]), M.paint);
    };
    // Kleinkram auf einer Fläche (Bücherstapel, Tassen, Papiere, Flaschen)
    const clut = (x0, z0, x1, z1, y, n) => {
      for (let i = 0; i < n; i++) {
        const x = rr(x0, x1), z = rr(z0, z1), k = R();
        if (k < 0.3) { const w = rr(0.18, 0.3), d = rr(0.22, 0.32); D(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + 0.006, C.white, M.paint); }
        else if (k < 0.5) { D(x - 0.04, z - 0.04, x + 0.04, z + 0.04, y, y + 0.1, pick([C.white, C.cR, C.cB, C.dark]), M.paint); }
        else if (k < 0.7) { D(x - 0.035, z - 0.035, x + 0.035, z + 0.035, y, y + 0.28, pick([C.green, C.cB, C.glassL, C.cO]), M.glass); }
        else { let yy = y; for (let j = 0; j < 1 + Math.floor(R() * 3); j++) { const w = rr(0.16, 0.24), d = rr(0.22, 0.3), hh = rr(0.025, 0.05); D(x - w / 2, z - d / 2, x + w / 2, z + d / 2, yy, yy + hh, pick([C.cR, C.cB, C.cG, C.cY, C.dark]), M.paint); yy += hh; } }
      }
    };
    // Bild/Poster an der Wand
    const pic = (ax, c, s, a0, a1, y0, y1, col) => {
      fq(ax, c, s, a0, a1, 0, 0.03, y0, y1, C.woodD, M.wood);
      fq(ax, c, s, a0 + 0.05, a1 - 0.05, 0.03, 0.035, y0 + 0.05, y1 - 0.05, col || pick([C.cB, C.cG, C.cY, C.cR, C.paintB, C.plasY]), M.paint);
      if (R() < 0.6) fq(ax, c, s, a0 + 0.1 + (a1 - a0) * 0.2, a1 - 0.1 - (a1 - a0) * 0.3, 0.035, 0.04, y0 + 0.12, y0 + (y1 - y0) * 0.55, pick([C.white, C.dark, C.cO, C.green]), M.paint);
    };
    const clock = (ax, c, s, a, y) => { fq(ax, c, s, a - 0.16, a + 0.16, 0, 0.04, y - 0.16, y + 0.16, C.dark, M.metal); fq(ax, c, s, a - 0.13, a + 0.13, 0.04, 0.045, y - 0.13, y + 0.13, C.white, M.paint); fq(ax, c, s, a - 0.008, a + 0.008, 0.045, 0.05, y, y + 0.1, C.dark, M.plain); fq(ax, c, s, a, a + 0.08, 0.045, 0.05, y - 0.008, y + 0.008, C.dark, M.plain); };
    const ext = (x, z, y) => { D(x - 0.09, z - 0.09, x + 0.09, z + 0.09, y + 0.18, y + 0.82, C.red, M.paint); D(x - 0.04, z - 0.04, x + 0.04, z + 0.04, y + 0.82, y + 0.92, C.dark, M.metal); D(x - 0.1, z - 0.1, x + 0.1, z + 0.1, y + 0.4, y + 0.5, C.white, M.paint); };
    // Wandfliesen bis Höhe h (Küche, Bad)
    const wtile = (ax, c, s, a0, a1, y, h, col) => {
      fq(ax, c, s, a0, a1, 0, 0.012, y, y + h, col, M.tiles);
      for (let yy = y + 0.2; yy < y + h - 0.02; yy += 0.2) fq(ax, c, s, a0, a1, 0.012, 0.016, yy - 0.006, yy + 0.006, dk(col, 0.82), M.tiles);
      for (let a = a0 + 0.2; a < a1 - 0.02; a += 0.2) fq(ax, c, s, a - 0.006, a + 0.006, 0.012, 0.016, y, y + h, dk(col, 0.82), M.tiles);
    };
    // Rohr / Kabelkanal entlang ax in Höhe y (quer bei v)
    const pipe = (ax, a0, a1, v, y, r, col) => { r = r || 0.06; ab(D, 0, 0, ax, a0, a1, v - r, v + r, y - r, y + r, col || C.steel, M.metal); for (let a = a0 + 0.8; a < a1 - 0.2; a += 1.6) ab(D, 0, 0, ax, a - 0.04, a + 0.04, v - r - 0.015, v + r + 0.015, y - r - 0.015, y + r + 0.015, C.dark, M.metal); };
    const vpipe = (x, z, y0, y1, r, col) => { r = r || 0.05; D(x - r, z - r, x + r, z + r, y0, y1, col || C.steel, M.metal); for (let y = y0 + 0.6; y < y1 - 0.1; y += 1.4) D(x - r - 0.015, z - r - 0.015, x + r + 0.015, z + r + 0.015, y, y + 0.06, C.dark, M.metal); };
    // Bodenpfeil (Klebeband) für die Laufrichtung: dir 'n' (−z), 's', 'e', 'w'
    const arrow = (x, z, y, dir, col, sc) => {
      col = col || C.yel; sc = sc || 1;
      const f = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir], sv = [-f[1], f[0]];
      const q = (u0, u1, v0, v1) => {
        const xa = x + (f[0] * u0 + sv[0] * v0) * sc, za = z + (f[1] * u0 + sv[1] * v0) * sc, xb = x + (f[0] * u1 + sv[0] * v1) * sc, zb = z + (f[1] * u1 + sv[1] * v1) * sc;
        D(Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), y + 0.01, y + 0.016, col, M.paint);
      };
      q(-0.5, 0.12, -0.06, 0.06); q(0.12, 0.24, -0.3, 0.3); q(0.24, 0.36, -0.2, 0.2); q(0.36, 0.48, -0.1, 0.1);
    };
    // Klebebandlinie am Boden
    const tape = (x0, z0, x1, z1, y, col) => D(x0, z0, x1, z1, y + 0.008, y + 0.014, col || C.yel, M.paint);

    // ---------------------------------------------------------------- Außenbereich
    // Holz-Sichtschutzzaun (fest) mit Pfosten, Querriegeln und Brettern; inv = unsichtbare Verlängerung nach oben
    const fence = (ax, c, a0, a1, h, col, inv) => {
      col = col || C.woodD;
      ab(B, 0, 0, ax, a0, a1, c - 0.04, c + 0.04, 0, h, col, M.wood);
      for (let a = a0; a < a1 - 0.02; a += 0.14) ab(D, 0, 0, ax, a + 0.01, Math.min(a1, a + 0.12), c - 0.05, c + 0.05, 0.03, h - (Math.floor((a - a0) / 0.14) % 2 ? 0.04 : 0), dk(col, 0.9 + 0.1 * R()), M.wood);
      for (let a = a0; a <= a1 + 0.01; a += 1.8) ab(D, 0, 0, ax, Math.min(a, a1) - 0.06, Math.min(a, a1) + 0.06, c - 0.07, c + 0.07, 0, h + 0.08, C.woodD, M.wood);
      for (const y of [0.3, h - 0.3]) ab(D, 0, 0, ax, a0, a1, c - 0.065, c + 0.065, y, y + 0.08, dk(col, 0.75), M.wood);
      if (inv) ab(W, 0, 0, ax, a0, a1, c - 0.05, c + 0.05, h, inv);
    };
    // Gartenmauer (Klinker) mit Abdeckung; inv = unsichtbare Verlängerung
    const gwall = (ax, c, a0, a1, h, col, inv) => {
      col = col || C.brick;
      ab(B, 0, 0, ax, a0, a1, c - 0.14, c + 0.14, 0, h, col, M.brick);
      ab(D, 0, 0, ax, a0 - 0.03, a1 + 0.03, c - 0.19, c + 0.19, h, h + 0.07, C.trim, M.concrete);
      for (let a = a0; a <= a1 + 0.01; a += 2.6) ab(D, 0, 0, ax, Math.min(a, a1) - 0.22, Math.min(a, a1) + 0.22, c - 0.2, c + 0.2, 0, h + 0.12, dk(col, 0.88), M.brick);
      if (inv) ab(W, 0, 0, ax, a0, a1, c - 0.15, c + 0.15, h, inv);
    };
    const hedge = (x0, z0, x1, z1, h, inv) => {
      B(x0, z0, x1, z1, 0, h, C.green, M.grass);
      for (let i = 0; i < Math.max(2, ((x1 - x0) + (z1 - z0)) * 1.2); i++) { const x = rr(x0, x1), z = rr(z0, z1); D(x - 0.3, z - 0.3, x + 0.3, z + 0.3, h - 0.15, h + rr(0.05, 0.18), dk(C.green, rr(0.85, 1.12)), M.grass); }
      if (inv) W(x0, z0, x1, z1, h, inv);
    };
    // Absperrgitter (rot/weiß) mit Füßen; inv = unsichtbare Wand nach oben
    const barrier = (ax, c, a0, a1, inv) => {
      ab(B, 0, 0, ax, a0, a1, c - 0.04, c + 0.04, 0, 1.05, C.red, M.paint); boxes[boxes.length - 1].nd = 1;
      for (let a = a0; a < a1 - 0.05; a += 0.4) ab(D, 0, 0, ax, a, Math.min(a1, a + 0.2), c - 0.03, c + 0.03, 0.75, 1.0, Math.floor((a - a0) / 0.4) % 2 ? C.white : C.red, M.paint);
      ab(D, 0, 0, ax, a0, a1, c - 0.025, c + 0.025, 0.72, 0.75, C.white, M.paint); ab(D, 0, 0, ax, a0, a1, c - 0.025, c + 0.025, 1.0, 1.03, C.white, M.paint);
      for (let a = a0 + 0.1; a < a1; a += 1.3) { ab(D, 0, 0, ax, a - 0.03, a + 0.03, c - 0.03, c + 0.03, 0, 0.75, C.steel, M.metal); ab(D, 0, 0, ax, a - 0.05, a + 0.05, c - 0.3, c + 0.3, 0, 0.05, C.dark, M.metal); }
      if (inv) ab(W, 0, 0, ax, a0, a1, c - 0.05, c + 0.05, 0, inv);
    };
    // Polizei-Absperrband zwischen zwei Pfosten (nur Optik) + unsichtbare Wand
    const tapeLine = (ax, c, a0, a1, inv) => {
      for (const a of [a0, a1]) { ab(D, 0, 0, ax, a - 0.05, a + 0.05, c - 0.05, c + 0.05, 0, 1.1, C.steel, M.metal); ab(D, 0, 0, ax, a - 0.15, a + 0.15, c - 0.15, c + 0.15, 0, 0.06, C.dark, M.metal); }
      for (const y of [0.85, 1.02]) for (let a = a0; a < a1 - 0.02; a += 0.5) ab(D, 0, 0, ax, a, Math.min(a1, a + 0.5), c - 0.008, c + 0.008, y, y + 0.06, Math.floor((a - a0) / 0.5) % 2 ? C.blk : C.yel, M.paint);
      ab(W, 0, 0, ax, a0, a1, c - 0.06, c + 0.06, 0, inv || 8);
    };
    const bin = (x, z, col, ry) => {
      H(x - 0.32, z - 0.37, x + 0.32, z + 0.37, 0, 1.05, col || C.cG, M.plain);
      D(x - 0.3, z - 0.35, x + 0.3, z + 0.35, 0.05, 1.0, col || C.cG, M.plain); D(x - 0.33, z - 0.38, x + 0.33, z + 0.38, 1.0, 1.06, dk(col || C.cG, 0.8), M.plain);
      for (const sx of [-0.26, 0.26]) D(x + sx - 0.06, z + 0.3, x + sx + 0.06, z + 0.42, 0, 0.12, C.blk, M.plain);
    };
    const bollard = (x, z, h) => { h = h || 0.9; B(x - 0.09, z - 0.09, x + 0.09, z + 0.09, 0, h, C.dark, M.metal); D(x - 0.095, z - 0.095, x + 0.095, z + 0.095, h - 0.18, h - 0.1, C.white, M.paint); };
    const planter = (x0, z0, x1, z1, h, plant) => {
      B(x0, z0, x1, z1, 0, h, C.wall, M.concrete); D(x0 + 0.08, z0 + 0.08, x1 - 0.08, z1 - 0.08, h, h + 0.02, C.woodD, M.plain);
      if (plant) Q(plant, (x0 + x1) / 2, (z0 + z1) / 2, rr(0, 6.3), plant.includes('Tree') ? 4.5 : 1.0, { y: h, org: plant.includes('Tree') });
    };
    const bench = (x, z, ax, len) => {
      len = len || 1.8;
      ab(H, x, z, ax, -len / 2, len / 2, -0.25, 0.25, 0, 0.48, C.wood, M.wood);
      for (let k = 0; k < 4; k++) ab(D, x, z, ax, -len / 2, len / 2, -0.24 + k * 0.125, -0.24 + k * 0.125 + 0.1, 0.42, 0.47, C.wood, M.wood);
      for (const u of [-len / 2 + 0.15, len / 2 - 0.2]) ab(D, x, z, ax, u, u + 0.05, -0.25, 0.25, 0, 0.42, C.dark, M.metal);
      ab(D, x, z, ax, -len / 2, len / 2, 0.2, 0.26, 0.5, 0.88, C.wood, M.wood);
    };
    const manhole = (x, z, y) => { D(x - 0.35, z - 0.35, x + 0.35, z + 0.35, y + 0.005, y + 0.015, C.dark, M.metal); for (let k = -0.24; k <= 0.25; k += 0.12) D(x - 0.3, z + k - 0.015, x + 0.3, z + k + 0.015, y + 0.015, y + 0.02, C.metal, M.metal); };
    const curb = (ax, c, a0, a1, y, s) => { ab(D, 0, 0, ax, a0, a1, s > 0 ? c : c - 0.16, s > 0 ? c + 0.16 : c, y - 0.004, y + 0.006, C.curb, M.concrete); };
    // Satteldach entlang ax (First parallel zu ax) über (x0..x1, z0..z1) ab Traufhöhe y; Giebel in Wandfarbe
    const gable = (x0, z0, x1, z1, y, rise, ax, col, wcol) => {
      const n = 9, A0 = ax === 'x' ? x0 : z0, A1 = ax === 'x' ? x1 : z1, V0 = ax === 'x' ? z0 : x0, V1 = ax === 'x' ? z1 : x1, hv = (V1 - V0) / 2;
      for (let i = 0; i < n; i++) {
        const k = i / n, v = hv * k * 0.96, yy = y + rise * k, y2 = y + rise * (i + 1) / n;
        ab(D, 0, 0, ax, A0 - 0.35, A1 + 0.35, V0 + v - 0.3, V1 - v + 0.3, yy, y2, i % 2 ? col : dk(col, 0.9), M.roof);
        ab(D, 0, 0, ax, A0 - 0.36, A1 + 0.36, V0 + v - 0.32, V0 + v - 0.26, yy - 0.02, yy + 0.04, dk(col, 0.7), M.roof);
        ab(D, 0, 0, ax, A0 - 0.36, A1 + 0.36, V1 - v + 0.26, V1 - v + 0.32, yy - 0.02, yy + 0.04, dk(col, 0.7), M.roof);
        if (wcol) { ab(D, 0, 0, ax, A0, A0 + 0.3, V0 + v, V1 - v, yy, y2, wcol, M.plaster); ab(D, 0, 0, ax, A1 - 0.3, A1, V0 + v, V1 - v, yy, y2, wcol, M.plaster); }
      }
      ab(D, 0, 0, ax, A0 - 0.4, A1 + 0.4, V0 + hv - 0.18, V0 + hv + 0.18, y + rise, y + rise + 0.16, dk(col, 0.75), M.roof); // First
      // Dachrinne + Fallrohre
      for (const v of [V0 - 0.38, V1 + 0.38]) {
        ab(D, 0, 0, ax, A0 - 0.35, A1 + 0.35, v - 0.08, v + 0.08, y - 0.12, y, C.steel, M.metal);
        for (const a of [A0 + 0.2, A1 - 0.2]) ab(D, 0, 0, ax, a - 0.05, a + 0.05, v - 0.05, v + 0.05, 0, y, C.steel, M.metal);
      }
    };

    // ---------------------------------------------------------------- Objekte
    const rollDoor = (ax, c, s, a0, a1, y0, y1) => {
      const e = (a, b) => s > 0 ? [c + a, c + b] : [c - b, c - a];
      ab(D, 0, 0, ax, a0, a1, ...e(0, 0.04), y0, y1, C.wallD, M.metal);
      for (let y = y0 + 0.35; y < y1 - 0.1; y += 0.32) ab(D, 0, 0, ax, a0, a1, ...e(0.04, 0.06), y, y + 0.04, C.dark, M.metal);
      ab(D, 0, 0, ax, a0 - 0.14, a0, ...e(0, 0.09), y0, y1 + 0.1, C.dark, M.metal); ab(D, 0, 0, ax, a1, a1 + 0.14, ...e(0, 0.09), y0, y1 + 0.1, C.dark, M.metal);
      ab(D, 0, 0, ax, a0 - 0.18, a1 + 0.18, ...e(0, 0.32), y1, y1 + 0.45, C.steel, M.metal);
      for (let y = y0; y < y0 + 1.5; y += 0.4) for (const a of [a0 - 0.14, a1]) ab(D, 0, 0, ax, a, a + 0.14, ...e(0.09, 0.11), y, y + 0.2, C.yel, M.paint);
    };
    const wlamp = (x, z, y, nx, nz) => {
      const ex = x + nx * 0.32, ez = z + nz * 0.32;
      D(Math.min(x, ex) - 0.03, Math.min(z, ez) - 0.03, Math.max(x, ex) + 0.03, Math.max(z, ez) + 0.03, y + 0.16, y + 0.22, C.dark, M.metal);
      D(ex - 0.18, ez - 0.18, ex + 0.18, ez + 0.18, y + 0.05, y + 0.18, C.dark, M.metal);
      D(ex - 0.13, ez - 0.13, ex + 0.13, ez + 0.13, y + 0.02, y + 0.05, C.lamp, M.lamp);
    };
    const roomLamp = (x, z, yCeil, len, ax) => {
      len = len || 1.2; ax = ax || 'x';
      ab(D, x, z, ax, -len / 2, len / 2, -0.1, 0.1, yCeil - 0.05, yCeil, C.steel, M.metal);
      ab(D, x, z, ax, -len / 2 + 0.06, len / 2 - 0.06, -0.07, 0.07, yCeil - 0.09, yCeil - 0.05, C.lampW, M.lamp);
    };
    const mast = (x, z, ry) => {
      H(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 6.2, C.metal, M.metal);
      Q('zk:StreetLights', x, z, ry, 6.4, { org: true });
      const lx = x + Math.sin(ry) * 2.4, lz = z + Math.cos(ry) * 2.4;
      D(lx - 0.16, lz - 0.16, lx + 0.16, lz + 0.16, 6.05, 6.08, C.lamp, M.lamp);
    };
    const roadLamp = (x, z, ry) => { H(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 5.2, C.metal, M.metal); Q('rd:light_curved', x, z, ry, 5.4, { org: true }); };
    const crate = (x, z, sx, sz, h, y0, c) => {
      y0 = y0 || 0; c = c || C.wood;
      const x0 = x - sx / 2, x1 = x + sx / 2, z0 = z - sz / 2, z1 = z + sz / 2, y1 = y0 + h, e = 0.07, o = 0.01, d = dk(c, 0.68);
      B(x0, z0, x1, z1, y0, y1, c, M.wood);
      for (const [a, b] of [[x0, z0], [x1 - e, z0], [x0, z1 - e], [x1 - e, z1 - e]]) D(a - o, b - o, a + e + o, b + e + o, y0 + 0.004, y1 - 0.004, d, M.wood);
      for (const yy of [y0 + 0.004, (y0 + y1) / 2 - e / 2, y1 - e]) D(x0 - o, z0 - o, x1 + o, z1 + o, yy, yy + e - 0.004, d, M.wood);
    };
    const boxes3 = (x, z, y, n) => { let yy = y; for (let i = 0; i < n; i++) { const w = rr(0.35, 0.6), d = rr(0.3, 0.5), h = rr(0.25, 0.45), ox = rr(-0.08, 0.08), oz = rr(-0.08, 0.08); B(x + ox - w / 2, z + oz - d / 2, x + ox + w / 2, z + oz + d / 2, yy, yy + h, C.card, M.plain); D(x + ox - w / 2 - 0.005, z + oz - 0.03, x + ox + w / 2 + 0.005, z + oz + 0.03, yy + h, yy + h + 0.004, C.sand, M.plain); yy += h; } };
    const barrel = (x, z, y) => { y = y || 0; H(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y, y + 0.92, C.cB, M.metal); Q('zk:Barrel', x, z, rr(0, 6.3), [0.6, 0.92, 0.6], { y }); };
    const pallets = (x, z, n, rot, y) => {
      y = y || 0; const w = rot ? 1.2 : 0.9, d = rot ? 0.9 : 1.2;
      H(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + n * 0.14, C.woodD, M.wood);
      for (let i = 0; i < n; i++) Q(i === n - 1 && R() < 0.35 ? 'zk:Pallet_Broken' : 'zk:Pallet', x + rr(-0.02, 0.02), z + rr(-0.02, 0.02), (rot ? Math.PI / 2 : 0) + rr(-0.05, 0.05), [0.9, 0.14, 1.2], { y: y + i * 0.14 });
    };
    const jersey = (x, z, len, ax) => {
      ab(B, x, z, ax, -len / 2, len / 2, -0.31, 0.31, 0, 0.3, C.wall, M.concrete);
      ab(B, x, z, ax, -len / 2, len / 2, -0.15, 0.15, 0.3, 0.82, C.wall, M.concrete);
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) ab(D, x, z, ax, ...rg(len / 2 - 0.3 - k * 0.4, len / 2 - 0.12 - k * 0.4, s), -0.17, 0.17, 0.44, 0.78, k ? C.blk : C.yel, M.paint);
    };
    const sandbags = (x0, z0, x1, z1, y0, h) => {
      B(x0, z0, x1, z1, y0, y0 + h, C.sand, M.sand);
      for (let y = y0 + 0.2; y < y0 + h - 0.05; y += 0.2) D(x0 - 0.025, z0 - 0.025, x1 + 0.025, z1 + 0.025, y - 0.05, y - 0.01, dk(C.sand, 0.8), M.sand);
    };
    const contM = (x, z, ax, red, y0) => {
      y0 = y0 || 0;
      ab(H, x, z, ax, -3, 3, -1.22, 1.22, y0, y0 + 2.6, red ? C.cR : C.cG, M.metal);
      Q(red ? 'zk:Container_Red' : 'zk:Container_Green', x, z, ax === 'x' ? 0 : Math.PI / 2, [6, 2.6, 2.44], { y: y0 });
    };
    const car = (m, x, z, ry, w, l, col, y) => {
      y = y || 0; const rot90 = Math.abs(Math.sin(ry)) > 0.7;
      const hx = (rot90 ? l : w) / 2, hz = (rot90 ? w : l) / 2;
      H(x - hx, z - hz, x + hx, z + hz, y, y + 1.48, col || C.cB, M.metal);
      Q(m, x, z, ry, [w, null, l], { y });
    };
    const acUnit = (x, z, y) => {
      B(x - 0.55, z - 0.38, x + 0.55, z + 0.38, y, y + 0.78, C.white, M.metal);
      D(x - 0.57, z - 0.25, x + 0.57, z + 0.25, y + 0.14, y + 0.64, C.dark, M.metal);
      D(x - 0.2, z - 0.4, x + 0.2, z + 0.4, y + 0.78, y + 0.8, C.steel, M.metal);
    };
    const serverRack = (x, z, ax, y) => {
      ab(B, x, z, ax, -0.3, 0.3, -0.5, 0.5, y, y + 2.1, C.dark, M.metal);
      for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {
        const yy = y + 0.2 + k * 0.2, v = s * 0.5;
        ab(D, x, z, ax, -0.26, 0.26, Math.min(v, v + s * 0.012), Math.max(v, v + s * 0.012), yy, yy + 0.14, C.wallD, M.metal);
        ab(D, x, z, ax, 0.12 - (k % 3) * 0.08, 0.16 - (k % 3) * 0.08, Math.min(v, v + s * 0.018), Math.max(v, v + s * 0.018), yy + 0.05, yy + 0.08, [C.ledG, C.ledC, C.ledG, C.ledR][(k + (s > 0 ? 1 : 0)) % 4], M.lamp);
      }
      ab(D, x, z, ax, -0.3, 0.3, -0.5, 0.5, y + 2.1, y + 2.14, C.steel, M.metal);
    };
    const forklift = (x, z, ax, s, load, y0) => {
      y0 = y0 || 0;
      const Pp = (u0, u1, v0, v1, ya, yb, c, m) => ab(D, x, z, ax, ...rg(u0, u1, s), v0, v1, y0 + ya, y0 + yb, c, m || M.paint);
      const Nc = (u0, u1, v0, v1, ya, yb) => ab(N, x, z, ax, ...rg(u0, u1, s), v0, v1, y0 + ya, y0 + yb);
      Nc(-1.15, 1.05, -0.62, 0.62, 0, 1.3); Nc(1.05, 1.3, -0.45, 0.45, 0, 2.5);
      const Y = C.yel, Yd = dk(C.yel, 0.78);
      Pp(-1.05, 1.0, -0.58, 0.58, 0.28, 0.95, Y); Pp(-1.15, -0.72, -0.6, 0.6, 0.25, 1.3, Yd, M.metal);
      Pp(-0.66, 0.62, -0.58, 0.58, 2.1, 2.16, C.dark, M.metal);
      for (const u of [-0.6, 0.55]) for (const v of [-0.53, 0.53]) Pp(u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0.95, 2.12, C.dark, M.metal);
      for (const u of [-0.65, 0.6]) for (const [v0, v1] of [[-0.64, -0.5], [0.5, 0.64]]) Pp(u - 0.28, u + 0.28, v0, v1, 0, 0.56, C.blk, M.plain);
      for (const v of [-0.4, 0.34]) Pp(1.05, 1.15, v, v + 0.06, 0.1, 2.5, C.dark, M.metal);
      for (const v of [-0.34, 0.24]) Pp(1.22, 2.25, v, v + 0.1, 0.08, 0.13, C.steel, M.metal);
      Pp(-0.2, 0.2, -0.3, 0.3, 0.95, 1.4, C.blk, M.plain);
      if (load) { Nc(1.25, 2.3, -0.55, 0.55, 0, 1.15); Pp(1.25, 2.3, -0.55, 0.55, 0.13, 0.27, C.woodD, M.wood); Pp(1.3, 2.25, -0.5, 0.5, 0.27, 1.12, C.wrap); }
    };
    // Ware auf Palette
    const goods = (x0, z0, x1, z1, y0, ymax, k) => {
      const hp = 0.14, top = Math.min(ymax, y0 + hp + rr(0.7, 1.1));
      D(x0, z0, x1, z1, y0, y0 + hp, C.woodD, M.wood);
      B(x0 + 0.04, z0 + 0.04, x1 - 0.04, z1 - 0.04, y0 + hp, top, [C.card, C.wood, C.sand, C.wrap][k % 4], [M.plain, M.wood, M.sand, M.paint][k % 4]);
      if (k % 4 === 0) { D(x0 + 0.03, (z0 + z1) / 2 - 0.03, x1 - 0.03, (z0 + z1) / 2 + 0.03, top, top + 0.004, C.sand, M.plain); D(x0 + 0.03, z0 + 0.035, x1 - 0.03, z1 - 0.035, (y0 + top) / 2, (y0 + top) / 2 + 0.04, dk(C.card, 0.8), M.plain); }
    };
    // Hochregal entlang x; solid = durchgehende Rückwand (kein Durchschlüpfen), fill(Fach, Ebene) → belegt
    const rack = (x0, x1, z0, z1, yBase, fill, solid) => {
      const nb = Math.max(1, Math.round((x1 - x0) / 2.7)), bw = (x1 - x0) / nb, Pw = 0.1, lv = [1.5, 3.0, 4.5], top = 5.4;
      for (let i = 0; i <= nb; i++) {
        const x = x0 + i * bw;
        for (const zz of [z0, z1 - Pw]) B(x - Pw / 2, zz, x + Pw / 2, zz + Pw, yBase, yBase + top, C.rackB, M.metal);
        for (let y = yBase + 0.4; y < yBase + top - 0.3; y += 0.9) D(x - 0.02, z0 + Pw, x + 0.02, z1 - Pw, y, y + 0.04, C.rackB, M.metal);
      }
      for (const y of lv) {
        B(x0, z0, x1, z0 + Pw, yBase + y, yBase + y + 0.12, C.rackO, M.metal);
        B(x0, z1 - Pw, x1, z1, yBase + y, yBase + y + 0.12, C.rackO, M.metal);
        B(x0 + Pw / 2, z0 + Pw, x1 - Pw / 2, z1 - Pw, yBase + y + 0.05, yBase + y + 0.08, C.mesh, M.metal);
      }
      if (solid) { N(x0, (z0 + z1) / 2 - 0.03, x1, (z0 + z1) / 2 + 0.03, yBase, yBase + top, C.mesh, M.metal); D(x0, (z0 + z1) / 2 - 0.01, x1, (z0 + z1) / 2 + 0.01, yBase + 0.1, yBase + top - 0.1, C.mesh, M.metal); }
      for (let i = 0; i < nb; i++) for (let l = 0; l < 4; l++) {
        if (!fill(i, l)) continue;
        const yb = yBase + (l ? lv[l - 1] + 0.08 : 0), ymax = yBase + (l < 3 ? lv[l] - 0.06 : top - 0.1);
        for (const q of [0, 1]) {
          const ax0 = x0 + i * bw + Pw / 2 + 0.08 + q * (bw - Pw) / 2, ax1 = ax0 + (bw - Pw) / 2 - 0.16;
          goods(ax0, z0 + Pw + 0.02, ax1, z1 - Pw - 0.02, yb, ymax, Math.floor(R() * 4));
        }
      }
      for (const xx of [x0 - 0.25, x1 + 0.05]) { B(xx, z0, xx + 0.2, z1, yBase, yBase + 0.45, C.yel, M.paint); for (let k = 0; k < 3; k++) D(xx - 0.005, z0 + 0.1 + k * (z1 - z0 - 0.2) / 3, xx + 0.205, z0 + 0.1 + k * (z1 - z0 - 0.2) / 3 + (z1 - z0 - 0.2) / 6, yBase + 0.05, yBase + 0.45, C.blk, M.paint); }
    };
    const khouse = (k, x, z, ry, sc, v, col, far) => {
      const d = KD[k]; if (!d) return;
      const sx = d[0] * sc, sy = d[1] * sc, sz = d[2] * sc;
      const rot90 = Math.abs(Math.sin(ry)) > 0.7;
      const hx = (rot90 ? sz : sx) / 2, hz = (rot90 ? sx : sz) / 2;
      if (!far) { hide(true); B(x - hx, z - hz, x + hx, z + hz, 0, sy, col || C.plas, M.plaster); hide(false); }
      P(k, x, z, ry, [sc, sc, sc], v || 0, { far: !!far });
    };
    const tree = (k, x, z, s, y) => {
      const big = k.includes('Tree') || k.includes('Pine');
      if (big && s > 3) H(x - 0.16, z - 0.16, x + 0.16, z + 0.16, y || 0, (y || 0) + 2.4, C.woodD, M.wood);
      Q(k, x, z, rr(0, 6.3), s, { org: big, y: y || 0 });
    };
    const pad = (x, z, y, r, col) => {
      D(x - r, z - r, x + r, z + r, y, y + 0.03, col, M.paint);
      D(x - r + 0.2, z - r + 0.2, x + r - 0.2, z + r - 0.2, y + 0.002, y + 0.032, dk(col, 0.75), M.paint);
    };
    // Ziel-Helfer: Klappziel bei (x, y, z), dreht sich zum Punkt (fx, fz)
    const tg = (x, y, z, zone, kind, fx, fz, extra) => Object.assign({ x, y, z, yaw: Math.atan2(fx - x, fz - z), zone, kind: kind === 'c' ? 'civil' : 'hostile' }, extra || {});
    return { C, M, R, rr, dk, N, H, W, ab, fq, rg, oct, pick, sign, plaque, wall, slab, stair, railing, glaze, fakeWin, fakeDoor, blockBld, room, cab, books, shelfW, clut, pic, clock, ext, wtile, pipe, vpipe, arrow, tape,
      fence, gwall, hedge, barrier, tapeLine, bin, bollard, planter, bench, manhole, curb, gable, rollDoor, wlamp, roomLamp, mast, roadLamp, crate, boxes3, barrel, pallets, jersey, sandbags, contM, car, acUnit,
      serverRack, forklift, goods, rack, khouse, tree, pad, tg };
  }

  // ------------------------------------------------ CQB Level 1: Vorstadthaus (Leicht)
  // Route: Gehweg → Vorgarten → Haustür → Flur → Wohnzimmer → Esszimmer → Küche → Hauswirtschaftsraum → Diele mit WC
  //        → Treppe → OG-Flur → Kinderzimmer → Bad → Schlafzimmer → Balkon (Ziel, Rückseite)
  function buildCqb1(K) {
    const { B, D, Q } = K, T = cqbKit(K, 101);
    const { C, M, rr, dk, H, W, fq, pick, plaque, wall, slab, stair, railing, fakeWin, fakeDoor, blockBld, room, cab, books, shelfW, clut, pic, clock, ext, wtile, vpipe, arrow,
      fence, gwall, hedge, barrier, tapeLine, bin, bench, manhole, curb, gable, rollDoor, wlamp, roadLamp, crate, car, acUnit, khouse, tree, pad, tg } = T;
    const HX = 30, HZ = 32, Y1 = 0.06, H1 = 3.1, Y2 = 3.35, H2 = 2.9, YR = Y2 + H2;
    const WI = { y0: 0.95, y1: 2.15, gl: 1 }, DR = { y0: 0, y1: 2.15 };
    const SW = 0.14; // Gehweghöhe

    // ================================================================ Boden, Straße, Absperrung
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.grass, M.grass);
    D(-140, -120, 140, 120, -1.2, -0.05, C.grass, M.grass);
    B(-HX - 1, -HZ - 1, HX + 1, -HZ, 0, 4, C.wall2, M.concrete); B(-HX - 1, HZ, HX + 1, HZ + 1, 0, 4, C.wall2, M.concrete);
    B(-HX - 1, -HZ, -HX, HZ, 0, 4, C.wall2, M.concrete); B(HX, -HZ, HX + 1, HZ, 0, 4, C.wall2, M.concrete);
    B(-HX, 12.95, HX, 15.6, 0, SW, C.walk, M.tiles);                       // Gehweg (Start)
    for (let x = -HX + 0.5; x < HX; x += 0.5) D(x - 0.008, 12.95, x + 0.008, 15.6, SW, SW + 0.004, dk(C.walk, 0.84), M.tiles);
    for (let z = 13.45; z < 15.6; z += 0.5) D(-HX, z - 0.008, HX, z + 0.008, SW, SW + 0.004, dk(C.walk, 0.84), M.tiles);
    curb('x', 15.6, -HX, HX, SW, -1);
    D(-HX, 15.6, HX, 23, 0, 0.03, C.asph, M.asphalt);                      // Straße
    for (let x = -HX + 1; x < HX; x += 5) D(x, 19.2, x + 2.6, 19.4, 0.03, 0.044, C.mark, M.mark);
    for (let i = 0; i < 10; i++) { const x = rr(-28, 26), z = rr(16, 22); D(x, z, x + rr(0.6, 2), z + rr(0.4, 1.2), 0.03, 0.036, C.asph2, M.asphalt); }
    manhole(-6, 18.2, 0.03); manhole(9, 20.6, 0.03);
    B(-HX, 23, HX, 25.6, 0, SW, C.walk, M.tiles); curb('x', 23, -HX, HX, SW, 1);
    // Absperrung links/rechts (Polizeieinsatz) und gegenüber Hecken der Nachbarn
    barrier('z', -16.5, 13.0, 25.5, 9); barrier('z', 16.5, 13.0, 25.5, 9);
    tapeLine('x', 13.2, -16.5, -12.9, 9); tapeLine('x', 13.2, 15.1, 16.5, 9);
    hedge(-HX, 25.7, HX, 26.4, 1.7, 9);
    car('kk:car_police', -19.5, 18.6, Math.PI / 2, 2.0, 4.5, C.white); car('kk:car_police', 20.0, 18.0, -Math.PI / 2 + 0.2, 2.0, 4.5, C.white);
    car('kk:car_sedan', -9.5, 17.0, Math.PI / 2, 2.0, 4.4, C.cB); car('kk:car_taxi', 8.5, 21.6, -Math.PI / 2, 2.0, 4.4, C.yel);
    car('kk:car_stationwagon', -2.0, 21.6, -Math.PI / 2, 2.0, 4.4, C.cG);
    Q('zk:TrafficCone_1', -15.6, 16.2, 0, 0.7); Q('zk:TrafficCone_1', -15.6, 18.0, 0, 0.7); Q('zk:TrafficCone_2', 15.6, 16.8, 0, 0.7); Q('zk:TrafficCone_1', 15.6, 18.6, 0, 0.7);
    Q('kk:firehydrant', -13.6, 14.2, 0, 0.95, { y: SW });
    roadLamp(-12.2, 15.2, 0); roadLamp(8.0, 15.2, 0); roadLamp(-4, 23.4, Math.PI);
    // Gegenüberliegende Häuser (Kulisse)
    khouse('c', -18, 34, 0, 8.2, 1, C.plas, true); khouse('e', 0, 35, 0, 7.5, 2, C.brick, true); khouse('f', 19, 34, 0, 8.0, 0, C.plasY, true);
    for (const x of [-24, -8, 10, 25]) tree(pick(['nt:CommonTree_3', 'nt:BirchTree_1', 'nt:CommonTree_4']), x, 28.0, 6.2);

    // ================================================================ Vorgarten (Zone 0)
    D(-0.8, 6.0, 0.8, 12.95, 0, 0.04, C.pad2, M.concrete);                 // Gartenweg mit Fugen
    for (let z = 6.5; z < 12.9; z += 0.5) D(-0.8, z - 0.01, 0.8, z + 0.01, 0.04, 0.046, dk(C.pad2, 0.8), M.concrete);
    D(9.3, 6.0, 14.4, 12.95, 0, 0.04, C.pad, M.concrete);                  // Einfahrt
    for (let x = 9.8; x < 14.4; x += 0.5) D(x - 0.01, 6.0, x + 0.01, 12.95, 0.04, 0.046, dk(C.pad, 0.8), M.concrete);
    // Grundstücksmauern (hoch + unsichtbar verlängert), vorne niedrige Mauer mit Hecke
    gwall('z', -12.75, 3.0, 12.95, 2.2, C.brick, 9);
    gwall('x', 3.15, -12.9, -9.0, 2.2, C.brick, 9);
    fakeDoor('x', 3.29, 1, -11.7, -10.5, 0, 1.9, C.woodD);                // Gartentor (zu)
    gwall('z', 14.95, 6.0, 12.95, 2.2, C.brick, 9);
    B(14.45, 5.8, 14.95, 6.25, 0, 2.2, C.brick, M.brick); W(14.45, 5.8, 14.95, 6.25, 2.2, 9);
    gwall('x', 12.8, -12.75, -0.9, 0.7, C.brick); gwall('x', 12.8, 0.9, 9.3, 0.7, C.brick);
    hedge(-12.5, 12.0, -1.2, 12.55, 1.2); hedge(1.2, 12.0, 9.0, 12.55, 1.2);
    for (const x of [-0.95, 0.95]) { B(x - 0.18, 12.6, x + 0.18, 13.0, 0, 1.25, C.brick2, M.brick); D(x - 0.22, 12.56, x + 0.22, 13.04, 1.25, 1.33, C.trim, M.concrete); }
    D(0.95, 12.62, 1.05, 13.95, 0, 1.05, C.dark, M.metal);                // Gartentor (offen)
    D(-1.35, 12.6, -1.15, 12.8, 0, 1.15, C.dark, M.metal); D(-1.45, 12.5, -1.05, 12.9, 1.15, 1.45, C.red, M.paint); // Briefkasten
    // Beete, Büsche, Bäume, Gartenlampen
    D(-8.6, 6.0, -1.3, 6.9, 0, 0.05, C.woodD, M.plain); D(1.3, 6.0, 8.6, 6.9, 0, 0.05, C.woodD, M.plain);
    for (let x = -8.2; x < -1.5; x += 1.1) Q(rr(0, 1) < 0.5 ? 'nt:Flowers' : 'nt:Plant_1', x + rr(-0.15, 0.15), 6.45, rr(0, 6.3), 0.5, { y: 0.05 });
    for (let x = 1.7; x < 8.4; x += 1.3) Q(rr(0, 1) < 0.5 ? 'nt:Bush_1' : 'nt:Flowers', x, 6.45, rr(0, 6.3), rr(0.5, 0.8), { y: 0.05 });
    for (const z of [7.6, 9.6, 11.6]) for (const x of [-1.05, 1.05]) { D(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, 0.5, C.dark, M.metal); D(x - 0.09, z - 0.09, x + 0.09, z + 0.09, 0.5, 0.62, C.lamp, M.lamp); }
    tree('nt:BirchTree_1', -10.6, 10.6, 6.2); tree('nt:CommonTree_3', 6.6, 10.2, 5.4);
    Q('nt:Bush_2', -11.6, 6.4, 0, 1.0); Q('nt:Bush_1', 13.9, 12.1, 0, 0.9);
    // Mülltonnen im Holzunterstand, Gartenbank, Schubkarre, Gartenzwerge
    B(-12.55, 3.35, -9.1, 3.55, 0, 1.4, C.woodD, M.wood); D(-12.6, 3.3, -9.05, 4.5, 1.4, 1.48, C.woodD, M.wood);
    bin(-12.0, 4.0, C.cG); bin(-11.2, 4.0, C.cB); bin(-10.4, 4.0, C.dark); bin(-9.6, 4.0, C.cY);
    bench(-6.0, 11.4, 'x', 1.7);
    H(4.0, 8.3, 4.6, 9.5, 0, 0.6, C.cG, M.metal); D(4.05, 8.35, 4.55, 9.2, 0.25, 0.6, C.cG, M.metal); D(4.1, 9.2, 4.5, 9.55, 0, 0.3, C.blk, M.plain); // Schubkarre
    for (const [x, z] of [[-3.0, 6.6], [3.4, 6.6]]) { D(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0.05, 0.3, C.cB, M.paint); D(x - 0.07, z - 0.07, x + 0.07, z + 0.07, 0.3, 0.42, C.skin, M.paint); D(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0.42, 0.6, C.red, M.paint); }
    car('kk:car_hatchback', 11.9, 9.7, 0, 1.9, 4.2, C.cR, 0.04);
    D(14.0, 6.1, 14.4, 6.4, 0, 0.55, C.cG, M.plain); D(13.95, 6.05, 14.45, 6.45, 0.55, 0.62, C.dark, M.plain); // Schlauchwagen

    // ================================================================ Haus (x −9..9, z −6..6)
    B(-9, -6, 9, 6, 0, Y1, C.woodF, M.wood);
    const ext1 = { band: [{ s: 1, c: C.brick2, h: 0.55, m: M.brick }], ins: -1, cur: C.fabricR, shu: C.cG };
    // Erdgeschoss außen
    wall('x', 5.7, 6, -9, 9, 0, H1, [{ a: -7.6, b: -5.9, ...WI }, { a: -4.6, b: -3.0, ...WI }, { a: -0.55, b: 0.55, ...DR, lf: { h: 0, s: -1 } }, { a: 7.3, b: 8.2, y0: 1.2, y1: 2.15, gl: 1 }], C.plas, M.plaster, ext1);
    wall('x', -6, -5.7, -9, 9, 0, H1, [{ a: -7.6, b: -6.0, ...WI }, { a: -4.8, b: -3.4, y0: 0, y1: 2.15, gl: 1 }, { a: 0.2, b: 1.8, y0: 1.15, y1: 2.15, gl: 1 }, { a: 6.0, b: 7.0, y0: 1.25, y1: 2.0, gl: 1 }], C.plas, M.plaster, { band: [{ s: -1, c: C.brick2, h: 0.55, m: M.brick }], ins: 1, cur: C.fabricY });
    wall('z', -9, -8.7, -5.7, 5.7, 0, H1, [{ a: -3.8, b: -2.4, ...WI }, { a: 1.6, b: 3.0, ...WI }], C.plas, M.plaster, { band: [{ s: -1, c: C.brick2, h: 0.55, m: M.brick }], ins: 1, cur: C.fabricR, shu: C.cG });
    wall('z', 8.7, 9, -5.7, 5.7, 0, H1, [{ a: -4.6, b: -3.4, y0: 1.2, y1: 2.0, gl: 1 }, { a: 1.0, b: 2.0, ...DR, shut: 1 }], C.plas, M.plaster, { band: [{ s: 1, c: C.brick2, h: 0.55, m: M.brick }], ins: -1 });
    // Erdgeschoss innen
    wall('z', -2.08, -1.92, -0.5, 5.7, 0, H1, [{ a: 3.0, b: 4.1, ...DR, lf: { h: 1, s: -1 } }], C.plasW, M.plaster);   // Flur | Wohnzimmer
    wall('x', 1.42, 1.58, -1.92, 1.92, 0, H1, [], C.plasW, M.plaster);                                               // Flur | Abstellraum
    fakeDoor('x', 1.58, 1, -0.5, 0.45, Y1);
    wall('z', 1.92, 2.08, -0.5, 5.7, 0, H1, [{ a: 3.2, b: 4.1, ...DR, shut: 1 }], C.plasW, M.plaster);              // Flur | Diele (zu)
    wall('x', -0.58, -0.42, -8.7, 4.5, 0, H1, [{ a: -6.6, b: -4.4, y0: 0, y1: 2.4 }], C.plasW, M.plaster);          // Wohnzimmer | Esszimmer (Bogen)
    wall('z', -2.58, -2.42, -5.7, -0.5, 0, H1, [{ a: -3.9, b: -2.6, y0: 0, y1: 2.3 }], C.plasW, M.plaster);         // Esszimmer | Küche
    wall('z', 4.42, 4.58, -5.7, -0.42, 0, H1, [{ a: -3.3, b: -2.3, ...DR, lf: { h: 0, s: 1 } }], C.plasW, M.plaster); // Küche | HWR
    wall('x', -1.08, -0.92, 4.58, 8.7, 0, H1, [{ a: 6.8, b: 7.8, ...DR, lf: { h: 1, s: 1 } }], C.plasW, M.plaster);  // HWR | Diele
    wall('x', 1.92, 2.08, 2.08, 4.25, 0, H1, [], C.plasW, M.plaster);                                                // WC
    wall('z', 4.17, 4.33, -0.42, 2.08, 0, H1, [{ a: 0.3, b: 1.15, ...DR, lf: { h: 0, s: 1 } }], C.plasW, M.plaster);
    stair(2.6, 4.4, 7.1, 5.7, Y1, Y2, 'e', 15, C.woodL, M.wood, { railL: true, railCol: C.woodD, nose: C.woodD });
    // Geschossdecke + Geländer am Treppenloch
    slab(-9, -6, 9, 6, H1, Y2, [{ x0: 2.45, z0: 4.3, x1: 7.1, z1: 5.7 }], C.woodF, M.wood);
    railing('x', 4.3, 2.45, 7.1, Y2, 1.0, C.woodD); railing('z', 2.45, 4.3, 5.7, Y2, 1.0, C.woodD);
    // Obergeschoss außen
    const ext2 = { ins: -1, cur: C.fabric, shu: C.cG };
    wall('x', 5.7, 6, -9, 9, Y2, H2, [{ a: -7.8, b: -6.4, ...WI }, { a: -4.6, b: -3.2, ...WI }, { a: -0.6, b: 0.6, ...WI }, { a: 5.0, b: 6.4, ...WI }], C.plasY, M.plaster, ext2);
    wall('x', -6, -5.7, -9, 9, Y2, H2, [{ a: -7.8, b: -6.4, ...WI }, { a: -5.2, b: -4.0, ...DR, lf: { h: 0, s: 1 } }, { a: -0.5, b: 0.5, y0: 1.4, y1: 2.15, gl: 1 }, { a: 4.6, b: 6.2, ...WI }], C.plasY, M.plaster, { ins: 1, cur: C.fabricG });
    wall('z', -9, -8.7, -5.7, 5.7, Y2, H2, [{ a: -3.0, b: -1.6, ...WI }, { a: 1.6, b: 3.0, ...WI }], C.plasY, M.plaster, { ins: 1, cur: C.fabricG, shu: C.cG });
    wall('z', 8.7, 9, -5.7, 5.7, Y2, H2, [{ a: -0.6, b: 0.8, ...WI }, { a: -4.4, b: -3.0, ...WI }], C.plasY, M.plaster, { ins: -1, cur: C.fabricY });
    // Obergeschoss innen
    wall('z', -2.08, -1.92, -5.7, 5.7, Y2, H2, [{ a: 2.4, b: 3.4, ...DR, lf: { h: 1, s: -1 } }], C.plasW, M.plaster);   // Flur | Schlafzimmer
    wall('x', -0.08, 0.08, -1.92, 2.22, Y2, H2, [{ a: 0.2, b: 1.1, ...DR, lf: { h: 0, s: -1 } }], C.plasW, M.plaster);   // Flur | Bad
    wall('z', 2.22, 2.38, -5.7, 2.28, Y2, H2, [], C.plasW, M.plaster);
    wall('x', 2.12, 2.28, 2.38, 8.7, Y2, H2, [{ a: 7.3, b: 8.3, ...DR, lf: { h: 1, s: -1 } }], C.plasW, M.plaster);     // Flur | Kinderzimmer
    wall('x', -1.58, -1.42, 2.38, 8.7, Y2, H2, [{ a: 4.0, b: 4.9, ...DR, shut: 1 }], C.plasW, M.plaster);              // Kinder | Arbeitszimmer (zu)
    wall('x', 0.92, 1.08, -8.7, -5.2, Y2, H2, [], C.plasW, M.plaster);                                                 // Schlafen | Ankleide
    // Dach, Schornstein, Satellitenschüssel, Blumenkästen
    slab(-9, -6, 9, 6, YR, YR + 0.22, [], C.woodF, M.wood);
    gable(-9, -6, 9, 6, YR + 0.22, 2.9, 'x', C.roofR, C.plasY);
    D(-5.0, -2.2, -4.2, -1.4, YR, YR + 3.9, C.brick2, M.brick); D(-5.08, -2.28, -4.12, -1.32, YR + 3.9, YR + 4.05, C.trim, M.concrete);
    D(4.0, 3.4, 4.08, 3.48, YR + 1.2, YR + 1.9, C.dark, M.metal); D(3.7, 3.1, 4.4, 3.2, YR + 1.6, YR + 2.3, C.white, M.metal);
    for (const [a, b] of [[-7.8, -6.4], [-4.6, -3.2], [5.0, 6.4]]) { fq('x', 6, 1, a, b, 0.08, 0.3, Y2 + 0.62, Y2 + 0.85, C.woodD, M.wood); for (let x = a + 0.15; x < b - 0.1; x += 0.3) fq('x', 6, 1, x, x + 0.2, 0.12, 0.26, Y2 + 0.85, Y2 + 1.05, pick([C.red, C.cY, C.white, C.cP]), M.plain); }
    // Vordach, Hausnummer, Klingel, Leuchten
    D(-1.3, 6.0, 1.3, 7.25, 2.55, 2.7, C.dark, M.metal); D(-1.32, 7.2, 1.32, 7.27, 2.45, 2.72, C.steel, M.metal);
    for (const x of [-1.2, 1.15]) D(x, 6.0, x + 0.05, 7.2, 2.3, 2.55, C.dark, M.metal);
    plaque('14', 'x', 6.0, 1, 1.85, 2.3, 0.06, C.dark, C.white);
    D(0.7, 6.0, 0.82, 6.04, 1.15, 1.35, C.steel, M.metal);
    wlamp(-0.95, 6.0, 2.05, 0, 1); wlamp(0.95, 6.0, 2.05, 0, 1); wlamp(13.8, 6.0, 2.2, 0, 1);
    // Garage (geschlossen)
    wall('x', 5.75, 6, 9, 14.5, 0, 2.9, [], C.brick, M.brick); wall('x', -2, -1.75, 9, 14.5, 0, 2.9, [], C.brick, M.brick);
    wall('z', 14.25, 14.5, -1.75, 5.75, 0, 2.9, [{ a: 0.5, b: 2.0, y0: 1.2, y1: 2.0, gl: 1 }], C.brick, M.brick);
    B(8.9, -2.1, 14.6, 6.1, 2.9, 3.1, C.roof, M.concrete); D(8.88, 6.05, 14.62, 6.12, 2.75, 3.15, C.trim, M.concrete);
    rollDoor('x', 6.0, 1, 9.8, 13.7, 0, 2.4);
    W(8.9, -2.1, 14.6, 6.1, 3.1, 10);
    // Nachbarhäuser links/rechts (Kulisse hinter den Mauern)
    blockBld(-25, -7, -15, 5, 5.8, C.plasB, { faces: ['s', 'e'], shu: C.cB, parapet: false, fh: 2.9 });
    gable(-25, -7, -15, 5, 6.05, 2.6, 'x', C.roofD, C.plasB);
    blockBld(17.5, -6, 27, 5, 5.8, C.plasR, { faces: ['s', 'w'], shu: C.woodD, parapet: false, fh: 2.9 });
    gable(17.5, -6, 27, 5, 6.05, 2.6, 'x', C.roof, C.plasR);
    fakeDoor('x', 5, 1, -21, -19.9, 0); fakeDoor('x', 5, 1, 21.6, 22.7, 0);
    tree('nt:PineTree_1', -16.5, -12, 7.2); tree('nt:CommonTree_4', 2, -15, 6.8); tree('nt:BirchTree_2', 16.5, -11, 6.5); tree('nt:CommonTree_3', -6, -17, 6.4);
    fence('x', -10.5, -15, 15, 1.8); // Gartenzaun hinten (Kulisse)

    // ================================================================ Einrichtung
    const fl = (x0, z0, x1, z1, y, h, o) => room(x0, z0, x1, z1, y, h, o);
    // --- Flur (Zone 1)
    fl(-1.92, 1.58, 1.92, 5.7, Y1, H1 - Y1, { fl: 'tile', flc: C.tileF, gap: { s: [[-0.55, 0.55]], w: [[3.0, 4.1]], e: [[3.2, 4.1]], n: [[-0.5, 0.45]] } });
    cab('z', 1, -1.72, 5.0, 1.2, 0.38, 0.85, Y1, C.white, { n: 2, top: C.woodL });
    fq('z', -1.92, 1, 4.5, 5.5, 0, 0.02, Y1 + 1.15, Y1 + 2.05, C.woodD, M.wood); fq('z', -1.92, 1, 4.56, 5.44, 0.02, 0.026, Y1 + 1.21, Y1 + 1.99, C.glassL, M.glass);
    clut(-1.7, 4.5, -1.55, 5.5, Y1 + 0.89, 3);
    fq('z', 1.92, -1, 4.35, 5.5, 0, 0.05, Y1 + 1.72, Y1 + 1.8, C.woodD, M.wood);
    for (const [a, c] of [[4.45, C.cB], [4.85, C.dark], [5.2, C.fabricR]]) fq('z', 1.92, -1, a, a + 0.32, 0.04, 0.2, Y1 + 0.95, Y1 + 1.72, c, M.plain);
    D(-0.5, 2.0, 0.5, 5.2, Y1 + 0.01, Y1 + 0.02, C.carpetR, M.plain);
    pic('x', 1.58, 1, 0.75, 1.55, Y1 + 1.3, Y1 + 1.9); Q('fu:pottedPlant', 1.55, 5.25, 0, 0.9, { y: Y1 });
    // --- Wohnzimmer (Zone 2)
    fl(-8.7, -0.42, -2.08, 5.7, Y1, H1 - Y1, { fl: 'parq', flc: C.woodF, gap: { e: [[3.0, 4.1]], n: [[-6.6, -4.4]] }, lampK: 'hang', lampC: C.white });
    H(-6.6, 0.6, -5.5, 2.7, Y1, Y1 + 0.85, C.fabric, M.plain); Q('fu:loungeSofa', -6.05, 1.65, Math.PI / 2, [2.1, 0.85, 1.1], { y: Y1 });
    H(-4.8, 1.1, -3.9, 2.2, Y1, Y1 + 0.45, C.wood, M.wood); Q('fu:tableCoffee', -4.35, 1.65, 0, [0.9, 0.45, 1.1], { y: Y1 });
    Q('fu:rugRectangle', -4.6, 1.65, Math.PI / 2, [3.0, 0.03, 2.4], { y: Y1 });
    H(-2.55, 0.6, -2.1, 2.7, Y1, Y1 + 0.6, C.woodD, M.wood); Q('fu:cabinetTelevision', -2.33, 1.65, -Math.PI / 2, [2.1, 0.6, 0.45], { y: Y1 });
    Q('fu:televisionModern', -2.33, 1.65, -Math.PI / 2, [1.5, 0.88, 0.14], { y: Y1 + 0.6 });
    H(-8.7, -0.3, -8.25, 1.3, Y1, Y1 + 1.9, C.woodD, M.wood); Q('fu:bookcaseOpen', -8.47, 0.5, Math.PI / 2, [1.6, 1.9, 0.45], { y: Y1 });
    H(-8.1, 4.2, -7.1, 5.2, Y1, Y1 + 0.8, C.fabricR, M.plain); Q('fu:chairCushion', -7.6, 4.7, Math.PI * 0.75, [0.9, 0.85, 0.9], { y: Y1 });
    Q('fu:lampSquareFloor', -8.3, 5.3, 0, 1.6, { y: Y1 }); Q('fu:pottedPlant', -2.5, 5.25, 0, 1.0, { y: Y1 });
    cab('x', -1, -6.4, 5.45, 1.4, 0.4, 0.55, Y1, C.woodD, { n: 2, top: C.woodD }); clut(-7.0, 5.3, -5.8, 5.55, Y1 + 0.59, 4);
    pic('x', -0.42, 1, -8.3, -7.1, Y1 + 1.3, Y1 + 2.1); pic('x', -0.42, 1, -3.9, -2.6, Y1 + 1.25, Y1 + 2.0); clock('z', -2.08, -1, 1.65, Y1 + 2.4);
    shelfW('x', 5.7, -1, -4.2, -2.6, Y1 + 1.6);
    // --- Esszimmer (Zone 3)
    fl(-8.7, -5.7, -2.58, -0.58, Y1, H1 - Y1, { fl: 'parq', flc: C.woodF2, gap: { s: [[-6.6, -4.4]], e: [[-3.9, -2.6]], n: [[-4.8, -3.4]] }, lampK: 'hang', lampC: C.cY, lamps: [[-5.5, -3.2]] });
    H(-6.6, -3.7, -4.4, -2.7, Y1, Y1 + 0.78, C.woodD, M.wood); Q('fu:table', -5.5, -3.2, 0, [2.2, 0.78, 1.0], { y: Y1 });
    for (const x of [-6.2, -5.5, -4.8]) { Q('fu:chair', x, -3.95, 0, 0.9, { y: Y1 }); Q('fu:chair', x, -2.45, Math.PI, 0.9, { y: Y1 }); }
    clut(-6.3, -3.5, -4.7, -2.9, Y1 + 0.78, 5);
    cab('z', 1, -8.45, -1.5, 1.4, 0.45, 0.85, Y1, C.woodD, { n: 3, top: C.woodD });
    cab('z', 1, -8.45, -4.9, 1.0, 0.45, 1.9, Y1, C.woodL, { n: 2 }); fq('z', -8.22, 1, -5.35, -4.45, 0, 0.01, Y1 + 0.95, Y1 + 1.8, C.glassL, M.glass);
    Q('fu:pottedPlant', -2.95, -5.25, 0, 1.0, { y: Y1 }); pic('x', -0.58, -1, -8.2, -7.0, Y1 + 1.3, Y1 + 2.0); pic('x', -0.58, -1, -3.8, -2.9, Y1 + 1.3, Y1 + 1.9);
    // --- Küche (Zone 4)
    fl(-2.42, -5.7, 4.42, -0.58, Y1, H1 - Y1, { fl: 'tile', flc: C.tileD, ts: 0.4, gap: { w: [[-3.9, -2.6]], e: [[-3.3, -2.3]] }, lampK: 'panel' });
    for (const [x, w, k] of [[-1.6, 1.2, 0], [-0.4, 1.2, 0], [1.0, 1.6, 1], [2.45, 1.3, 2], [3.6, 1.0, 0]]) {
      if (k === 0) cab('x', 1, x, -5.39, w, 0.62, 0.9, Y1, C.white, { n: 2, dr: 0.18, top: C.wallD });
      if (k === 1) { cab('x', 1, x, -5.39, w, 0.62, 0.9, Y1, C.white, { n: 2, top: C.wallD }); D(x - 0.4, -5.6, x + 0.4, -5.2, Y1 + 0.9, Y1 + 0.95, C.steel, M.metal); D(x - 0.02, -5.62, x + 0.02, -5.5, Y1 + 0.95, Y1 + 1.25, C.steel, M.metal); }
      if (k === 2) { cab('x', 1, x, -5.39, w, 0.62, 0.9, Y1, C.dark, { n: 1, top: C.dark, noH: true }); for (const [ox, oz] of [[-0.3, -5.55], [0.25, -5.55], [-0.3, -5.25], [0.25, -5.25]]) D(x + ox - 0.1, oz - 0.1, x + ox + 0.1, oz + 0.1, Y1 + 0.94, Y1 + 0.95, C.blk, M.metal); D(x - 0.45, -5.7, x + 0.45, -5.25, Y1 + 1.85, Y1 + 2.05, C.steel, M.metal); }
    }
    cab('x', 1, 4.0, -5.35, 0.8, 0.7, 2.05, Y1, C.steel, { n: 1, dr: 1.2, m: M.metal });
    wtile('x', -5.7, 1, -2.4, 4.4, Y1 + 0.95, 0.65, C.tileW);
    cab('x', 1, -1.0, -5.5, 2.6, 0.35, 0.7, Y1 + 1.6, C.white, { n: 4, dec: true, hy: 0.05 }); cab('x', 1, 2.9, -5.5, 1.6, 0.35, 0.7, Y1 + 1.6, C.white, { n: 2, dec: true, hy: 0.05 });
    H(0.2, -3.2, 2.8, -2.4, Y1, Y1 + 0.95, C.woodL, M.wood); Q('fu:kitchenBar', 1.5, -2.8, 0, [2.6, 0.95, 0.8], { y: Y1 });
    Q('fu:stoolBar', 0.9, -1.95, 0, 0.72, { y: Y1 }); Q('fu:stoolBar', 2.1, -1.95, 0, 0.72, { y: Y1 });
    Q('fu:kitchenCoffeeMachine', -1.9, -5.4, 0, 0.42, { y: Y1 + 0.94 }); clut(0.4, -3.1, 2.6, -2.5, Y1 + 0.95, 5); clut(-2.2, -5.6, 3.3, -5.25, Y1 + 0.94, 6);
    Q('fu:trashcan', 4.15, -1.0, 0, 0.55, { y: Y1 }); clock('x', -0.58, -1, 0.5, Y1 + 2.3); ext(-2.2, -0.85, Y1);
    shelfW('z', 4.42, -1, -5.2, -4.0, Y1 + 1.5);
    // --- Hauswirtschaftsraum (Zone 5)
    fl(4.58, -5.7, 8.7, -1.08, Y1, H1 - Y1, { fl: 'tile', flc: C.tileF, ts: 0.3, gap: { w: [[-3.3, -2.3]], s: [[6.8, 7.8]] }, lampK: 'tube' });
    cab('x', 1, 5.25, -5.35, 0.62, 0.62, 0.86, Y1, C.white, { round: true, noH: true, led: true, m: M.metal });
    cab('x', 1, 5.25, -5.35, 0.62, 0.62, 0.86, Y1 + 0.86, C.white, { round: true, noH: true, m: M.metal });
    cab('x', 1, 6.0, -5.35, 0.62, 0.62, 0.86, Y1, C.white, { round: true, noH: true, led: true, m: M.metal });
    cab('z', -1, 8.35, -4.2, 0.7, 0.6, 1.8, Y1 + 0.3, C.white, { n: 1, noH: true, m: M.metal, led: true });
    vpipe(8.5, -3.6, Y1 + 0.2, H1, 0.035, C.cR); vpipe(8.5, -3.45, Y1 + 0.2, H1, 0.035, C.cB);
    shelfW('x', -5.7, 1, 6.6, 8.4, Y1 + 1.5); shelfW('x', -5.7, 1, 6.6, 8.4, Y1 + 1.0);
    D(7.2, -2.3, 7.8, -1.8, Y1, Y1 + 0.35, C.white, M.plain); D(7.25, -2.25, 7.75, -1.85, Y1 + 0.3, Y1 + 0.42, C.fabricY, M.plain); // Wäschekorb
    D(4.85, -2.0, 4.95, -1.2, Y1, Y1 + 1.4, C.steel, M.metal); D(4.72, -2.05, 5.08, -1.15, Y1 + 0.82, Y1 + 0.86, C.white, M.paint); // Bügelbrett
    // --- Diele & WC (Zone 6)
    fl(2.08, -0.42, 8.7, 5.7, Y1, H1 - Y1, { fl: 'tile', flc: C.tileF, gap: { n: [[6.8, 7.8]], e: [[1.0, 2.0]], w: [[3.2, 4.1]] }, lamps: [[6.2, 1.5], [6.0, 3.4]] });
    fl(2.08, -0.42, 4.17, 1.92, Y1, H1 - Y1, { fl: 'tile', flc: C.tileW, ts: 0.3, gap: { e: [[0.3, 1.15]] }, noSmoke: true });
    wtile('x', -0.42, 1, 2.08, 4.17, Y1, 1.4, C.tileB); wtile('z', 2.08, 1, -0.42, 1.92, Y1, 1.4, C.tileB);
    B(2.1, -0.4, 2.55, 0.3, Y1, Y1 + 0.42, C.white, M.tiles); D(2.1, -0.3, 2.3, 0.2, Y1 + 0.42, Y1 + 0.85, C.white, M.tiles); // WC
    B(3.2, -0.4, 3.75, -0.05, Y1 + 0.75, Y1 + 0.9, C.white, M.tiles); fq('x', -0.42, 1, 3.2, 3.75, 0, 0.02, Y1 + 1.1, Y1 + 1.7, C.glassL, M.glass);
    cab('z', -1, 8.42, 3.4, 1.6, 0.55, 2.1, Y1, C.woodL, { n: 2 });
    cab('z', -1, 8.42, 0.4, 1.2, 0.35, 0.55, Y1, C.white, { n: 2, top: C.woodL }); clut(8.25, -0.1, 8.55, 0.9, Y1 + 0.59, 3);
    D(7.6, -0.6, 7.85, -0.35, Y1, Y1 + 0.6, C.dark, M.metal); // Schirmständer
    pic('z', 8.7, -1, 1.4, 2.2, Y1 + 1.3, Y1 + 2.0); pic('x', 5.7, -1, 7.4, 8.4, Y1 + 2.1, Y1 + 2.7);
    // --- OG-Flur (Zone 7)
    fl(-1.92, 0.08, 2.22, 5.7, Y2, H2, { fl: 'parq', flc: C.woodL, gap: { n: [[0.2, 1.1]], w: [[2.4, 3.4]], e: [[2.28, 5.7]] } });
    fl(2.38, 2.28, 8.7, 4.3, Y2, H2, { fl: 'parqx', flc: C.woodL, gap: { n: [[7.3, 8.3]], w: [[2.28, 4.3]] }, noSmoke: true, lamps: [[5.0, 3.3]] });
    D(-1.3, 0.8, -0.3, 5.0, Y2 + 0.01, Y2 + 0.02, C.carpetB, M.plain); D(3.0, 2.9, 7.0, 3.7, Y2 + 0.01, Y2 + 0.02, C.carpetB, M.plain);
    cab('x', -1, 1.3, 5.45, 1.2, 0.4, 0.8, Y2, C.white, { n: 3, dr: [0.25, 0.5], top: C.woodL }); clut(0.8, 5.3, 1.8, 5.55, Y2 + 0.84, 3);
    for (const a of [3.2, 4.6, 6.0]) pic('x', 2.28, 1, a, a + 0.9, Y2 + 1.3, Y2 + 2.0);
    D(-1.75, 4.6, -1.3, 5.1, Y2, Y2 + 0.45, C.woodL, M.wood);
    // --- Kinderzimmer (Zone 8)
    fl(2.38, -1.42, 8.7, 2.12, Y2, H2, { fl: 'carpet', flc: C.carpetB, gap: { s: [[7.3, 8.3]], n: [[4.0, 4.9]] } });
    H(2.4, -1.4, 4.4, -0.4, Y2, Y2 + 0.6, C.cB, M.plain); Q('fu:bedDouble', 3.4, -0.9, 0, [2.0, 0.65, 1.0], { y: Y2 });
    cab('x', -1, 6.2, 1.85, 1.6, 0.5, 0.76, Y2, C.white, { n: 2, top: C.woodL }); Q('fu:computerScreen', 6.2, 1.85, Math.PI, 0.36, { y: Y2 + 0.8 }); Q('fu:chair', 6.2, 1.2, Math.PI, 0.82, { y: Y2 });
    Q('fu:rugRound', 5.4, 0.3, 0, [2.0, 0.03, 2.0], { y: Y2 });
    for (let i = 0; i < 9; i++) { const x = rr(4.5, 7.8), z = rr(-1.0, 1.0), s = rr(0.12, 0.25); D(x - s, z - s, x + s, z + s, Y2, Y2 + s * 1.4, pick([C.red, C.yel, C.cB, C.cG, C.cP]), M.paint); }
    B(7.9, -1.4, 8.68, -0.6, Y2, Y2 + 0.55, C.cY, M.plain);
    shelfW('z', 8.7, -1, 0.0, 1.8, Y2 + 1.4); shelfW('x', -1.42, 1, 5.5, 7.6, Y2 + 1.5);
    for (const a of [2.6, 3.6]) pic('x', -1.42, 1, a, a + 0.7, Y2 + 1.3, Y2 + 2.1, pick([C.cP, C.cO, C.cB]));
    // --- Bad (Zone 9)
    fl(-1.92, -5.7, 2.22, -0.08, Y2, H2, { fl: 'tile', flc: C.tileW, ts: 0.3, gap: { s: [[0.2, 1.1]] }, lampK: 'panel', noOut: true });
    wtile('x', -5.7, 1, -1.92, 2.22, Y2, 1.5, C.tileB); wtile('z', -1.92, 1, -5.7, -0.08, Y2, 1.5, C.tileB); wtile('z', 2.22, -1, -5.7, -0.08, Y2, 1.5, C.tileB);
    B(-1.9, -5.68, 0.0, -4.85, Y2, Y2 + 0.55, C.white, M.tiles); D(-1.75, -5.55, -0.15, -4.98, Y2 + 0.55, Y2 + 0.556, C.tileB, M.glass);
    B(1.65, -5.68, 2.2, -5.1, Y2, Y2 + 0.42, C.white, M.tiles); D(1.75, -5.68, 2.2, -5.5, Y2 + 0.42, Y2 + 0.85, C.white, M.tiles);
    B(1.75, -3.4, 2.2, -2.6, Y2 + 0.75, Y2 + 0.9, C.white, M.tiles); fq('z', 2.22, -1, -3.5, -2.5, 0, 0.02, Y2 + 1.15, Y2 + 1.95, C.glassL, M.glass);
    fq('z', -1.92, 1, -3.2, -2.2, 0, 0.06, Y2 + 1.2, Y2 + 1.25, C.steel, M.metal); fq('z', -1.92, 1, -3.1, -2.6, 0.02, 0.05, Y2 + 0.7, Y2 + 1.2, C.cB, M.plain);
    D(-1.6, -1.2, -1.15, -0.7, Y2, Y2 + 0.55, C.white, M.plain);
    // --- Schlafzimmer & Ankleide (Zone 10)
    fl(-8.7, -5.7, -2.08, 0.92, Y2, H2, { fl: 'parq', flc: C.woodF, gap: { e: [[-5.7, 0.92]], n: [[-5.2, -4.0]] }, lamps: [[-5.4, -2.4]] });
    fl(-8.7, 1.08, -2.08, 5.7, Y2, H2, { fl: 'parq', flc: C.woodF, gap: { e: [[2.4, 3.4]], n: [[-5.2, -2.08]] }, noSmoke: true });
    H(-8.7, -3.7, -6.5, -1.5, Y2, Y2 + 0.7, C.fabric, M.plain); Q('fu:bedDouble', -7.6, -2.6, Math.PI / 2, [2.2, 0.75, 2.2], { y: Y2 });
    for (const z of [-4.1, -1.1]) { cab('z', 1, -8.45, z, 0.5, 0.45, 0.55, Y2, C.woodD, { n: 1, dr: 0.18 }); D(-8.55, z - 0.1, -8.35, z + 0.1, Y2 + 0.55, Y2 + 0.85, C.lamp, M.lamp); }
    Q('fu:rugRectangle', -6.2, -2.6, Math.PI / 2, [2.6, 0.03, 1.6], { y: Y2 });
    cab('z', -1, -2.33, -4.2, 1.4, 0.48, 0.9, Y2, C.woodD, { n: 2, dr: [0.25, 0.5], top: C.woodD }); fq('z', -2.08, -1, -4.75, -3.65, 0, 0.02, Y2 + 1.2, Y2 + 2.0, C.glassL, M.glass);
    for (const [a, b] of [[-8.6, -6.4], [-6.3, -4.1]]) cab('x', -1, (a + b) / 2, 5.4, b - a, 0.6, 2.25, Y2, C.white, { n: 3 });
    cab('z', 1, -8.4, 3.2, 1.6, 0.6, 2.25, Y2, C.white, { n: 3 });
    D(-6.0, 2.2, -5.0, 3.0, Y2, Y2 + 0.45, C.fabricR, M.plain);
    pic('z', -2.08, -1, -1.6, -0.3, Y2 + 1.2, Y2 + 2.0); clock('x', 0.92, -1, -7.0, Y2 + 2.2);
    // --- Balkon hinten (Zone 11, Ziel)
    B(-7.4, -8.4, -2.6, -6.0, Y2 - 0.22, Y2, C.pad, M.concrete); D(-7.45, -8.45, -2.55, -6.0, Y2 - 0.3, Y2 - 0.22, C.trim, M.concrete);
    railing('x', -8.35, -7.4, -2.6, Y2, 1.05, C.dark, true); railing('z', -7.35, -8.4, -6.0, Y2, 1.05, C.dark, true); railing('z', -2.65, -8.4, -6.0, Y2, 1.05, C.dark, true);
    W(-7.45, -8.45, -2.55, -8.3, Y2, Y2 + 4); W(-7.45, -8.45, -7.3, -6.0, Y2, Y2 + 4); W(-2.7, -8.45, -2.55, -6.0, Y2, Y2 + 4);
    for (const x of [-7.3, -2.7]) D(x - 0.08, -8.35, x + 0.08, -8.2, 0, Y2 - 0.22, C.dark, M.metal);
    Q('fu:chairCushion', -3.3, -7.7, Math.PI * 1.25, 0.8, { y: Y2 }); Q('fu:pottedPlant', -7.0, -6.4, 0, 0.9, { y: Y2 });
    D(-3.9, -7.4, -3.5, -7.0, Y2, Y2 + 0.5, C.dark, M.metal);
    // Terrasse unten (Kulisse hinter dem Haus)
    B(-8.6, -9.5, 8.6, -6.0, 0, 0.12, C.woodF2, M.wood);
    for (let x = -8.4; x < 8.6; x += 0.2) D(x, -9.5, x + 0.012, -6.0, 0.12, 0.124, dk(C.woodF2, 0.8), M.wood);
    Q('fu:tableRound', 2.0, -7.8, 0, [1.4, 0.75, 1.4], { y: 0.12 }); Q('fu:chairCushion', 0.9, -7.8, Math.PI / 2, 0.85, { y: 0.12 }); Q('fu:chairCushion', 3.1, -7.8, -Math.PI / 2, 0.85, { y: 0.12 });
    acUnit(9.5, -4.2, 0);

    // ================================================================ Wegpfeile am Boden
    arrow(0, 9.2, 0.04, 'n'); arrow(0, 4.7, Y1, 'n'); arrow(-1.2, 3.55, Y1, 'w'); arrow(-5.5, 0.6, Y1, 'n'); arrow(-4.0, -3.25, Y1, 'e');
    arrow(3.4, -2.8, Y1, 'e'); arrow(7.3, -2.4, Y1, 's'); arrow(4.6, 2.9, Y1, 'w'); arrow(7.8, 3.6, Y2, 'n'); arrow(4.6, 3.3, Y2, 'w'); arrow(-1.0, 2.9, Y2, 'w');

    // Start & Ziel
    pad(0, 14.3, SW, 1.3, C.startO);
    pad(-4.6, -7.25, Y2, 1.0, C.finG);
    const Z = (id, n, x0, x1, z0, z1, y0, y1) => ({ id, n, x0, x1, z0, z1, y0, y1 });
    const cqb = {
      id: 'cqb1', start: [0, SW, 14.3], startYaw: 0, finish: [-4.6, Y2, -7.2], finishR: 1.5,
      zones: [
        Z(1, 'Flur', -1.92, 1.92, 1.58, 5.8, -1, 2.6), Z(2, 'Wohnzimmer', -8.7, -2.08, -0.42, 5.7, -1, 2.6), Z(3, 'Esszimmer', -8.7, -2.58, -5.7, -0.58, -1, 2.6),
        Z(4, 'Küche', -2.42, 4.42, -5.7, -0.58, -1, 2.6), Z(5, 'Hauswirtschaftsraum', 4.58, 8.7, -5.7, -1.08, -1, 2.6), Z(6, 'Diele', 2.08, 8.7, -0.92, 5.7, -1, 2.6),
        Z(7, 'Obergeschoss', -1.92, 2.3, 0.08, 5.7, 2.6, 8), Z(7, 'Obergeschoss', 2.3, 8.7, 2.28, 5.7, 2.6, 8), Z(8, 'Kinderzimmer', 2.38, 8.7, -1.42, 2.12, 2.6, 8),
        Z(9, 'Bad', -1.92, 2.22, -5.7, -0.08, 2.6, 8), Z(10, 'Schlafzimmer', -8.7, -2.08, -5.7, 5.7, 2.6, 8), Z(11, 'Balkon', -7.4, -2.6, -8.4, -5.85, 2.6, 8)
      ],
      route: [[0, SW, 12.6, 'Vorgarten'], [0, Y1, 6.0, 'Haustür'], [-2.0, Y1, 3.55, 'Wohnzimmer'], [-5.5, Y1, -0.5, 'Esszimmer'], [-2.5, Y1, -3.25, 'Küche'],
        [4.5, Y1, -2.8, 'Hauswirtschaftsraum'], [7.3, Y1, -1.0, 'Diele'], [2.4, Y1, 5.05, 'Treppe'], [7.7, Y2, 4.9, 'Obergeschoss'], [5.4, Y2, 0.4, 'Kinderzimmer'],
        [0.0, Y2, 3.2, 'Flur'], [0.4, Y2, -2.6, 'Bad'], [-2.0, Y2, 2.9, 'Schlafzimmer'], [-4.6, Y2, -5.85, 'Balkon']],
      targets: [
        // Vorgarten
        tg(13.9, 0.04, 7.6, 0, 'h', 0, 12.6), tg(-9.7, 0, 5.1, 0, 'h', 0, 12.6), tg(-4.0, 0, 9.4, 0, 'c', 0, 12.6),
        // Flur
        tg(1.3, Y1, 2.1, 1, 'h', 0, 6),
        // Wohnzimmer
        tg(-8.0, Y1, -0.0, 2, 'h', -2, 3.55), tg(-5.0, Y1, 0.3, 2, 'h', -2, 3.55), tg(-7.0, Y1, 3.8, 2, 'c', -2, 3.55),
        // Esszimmer
        tg(-8.1, Y1, -5.1, 3, 'h', -5.5, -0.5), tg(-3.1, Y1, -5.1, 3, 'h', -5.5, -0.5),
        // Küche
        tg(3.9, Y1, -1.2, 4, 'h', -2.5, -3.25), tg(0.6, Y1, -4.75, 4, 'c', -2.5, -3.25),
        // Hauswirtschaftsraum
        tg(8.2, Y1, -1.6, 5, 'h', 4.5, -2.8), tg(7.0, Y1, -4.4, 5, 'h', 4.5, -2.8),
        // Diele & WC
        tg(2.7, Y1, 3.4, 6, 'h', 7.3, -1), tg(8.2, Y1, 4.6, 6, 'h', 7.3, -1), tg(2.6, Y1, 0.7, 6, 'c', 4.3, 0.75),
        // Obergeschoss-Flur
        tg(-1.3, Y2, 1.0, 7, 'h', 7.5, 3.3),
        // Kinderzimmer
        tg(2.9, Y2, 0.2, 8, 'h', 7.8, 2.2), tg(8.2, Y2, 0.2, 8, 'c', 7.8, 2.2),
        // Bad
        tg(1.5, Y2, -4.6, 9, 'h', 0.65, 0), tg(-1.4, Y2, -1.6, 9, 'h', 0.65, 0),
        // Schlafzimmer & Ankleide
        tg(-8.1, Y2, -5.1, 10, 'h', -2.1, 2.9), tg(-6.8, Y2, 3.4, 10, 'h', -2.1, 2.9), tg(-3.0, Y2, -5.2, 10, 'h', -2.1, 2.9), tg(-5.3, Y2, -0.6, 10, 'c', -2.1, 2.9),
        // Balkon
        tg(-7.0, Y2, -8.0, 11, 'h', -4.6, -6)
      ]
    };
    const spawns = [[0, 1, 14.3], [-2.5, 1, 14.3], [2.5, 1, 14.3]];
    return { HX, HZ, spawns, items: [], cqb,
      env: { sun: [-0.45, 0.72, 0.52], sunCol: [3.3, 2.95, 2.45], ambT: [0.34, 0.41, 0.55], ambB: [0.24, 0.22, 0.18], fog: [0.8, 0.85, 0.9], fogD: 0.0055, skyZ: [0.24, 0.48, 0.84], skyH: [0.86, 0.88, 0.9], sunC: [1, 0.92, 0.74], clouds: 0.45 } };
  }

  // ------------------------------------------------ CQB Level 2: Stadthaus & Ladenzeile (Mittel)
  // Route: Straße → Café → Café-Küche → Lager (U-Gang) → Hinterhof → Außentreppe → Laubengang → Wohnküche → Flur
  //        → Bad → Wohnzimmer → Kinderzimmer → Treppe aufs Dach → Dachterrasse (Ziel)
  function buildCqb2(K) {
    const { B, D, Q } = K, T = cqbKit(K, 202);
    const { C, M, rr, dk, N, H, W, fq, pick, plaque, wall, slab, stair, railing, fakeWin, fakeDoor, blockBld, room, cab, books, shelfW, clut, pic, clock, ext, wtile, pipe, vpipe, arrow,
      gwall, hedge, barrier, tapeLine, bin, bench, bollard, planter, manhole, curb, rollDoor, wlamp, mast, crate, boxes3, barrel, pallets, sandbags, car, acUnit, khouse, tree, pad, tg } = T;
    const HX = 30, HZ = 30, Y1 = 0.06, H1 = 3.3, Y2 = 3.55, H2 = 3.2, YR = Y2 + H2, RF = YR + 0.3, SW = 0.14;
    const WI = { y0: 1.0, y1: 2.25, gl: 1 }, DR = { y0: 0, y1: 2.2 };

    // ================================================================ Boden, Straße, Nachbarhäuser
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.asph, M.asphalt);
    D(-150, -130, 150, 130, -1.2, -0.05, C.asph, M.asphalt);
    B(-HX - 1, -HZ - 1, HX + 1, -HZ, 0, 5, C.wall, M.concrete); B(-HX - 1, HZ, HX + 1, HZ + 1, 0, 5, C.wall, M.concrete);
    B(-HX - 1, -HZ, -HX, HZ, 0, 5, C.wall, M.concrete); B(HX, -HZ, HX + 1, HZ, 0, 5, C.wall, M.concrete);
    B(-HX, 6, HX, 9.4, 0, SW, C.walk, M.tiles);
    for (let x = -HX + 0.6; x < HX; x += 0.6) D(x - 0.008, 6, x + 0.008, 9.4, SW, SW + 0.004, dk(C.walk, 0.84), M.tiles);
    for (let z = 6.6; z < 9.4; z += 0.6) D(-HX, z - 0.008, HX, z + 0.008, SW, SW + 0.004, dk(C.walk, 0.84), M.tiles);
    curb('x', 9.4, -HX, HX, SW, -1);
    for (let z = 10.2; z <= 16.0; z += 1.2) D(-7.5, z, -4.5, z + 0.6, 0.0, 0.016, C.mark, M.mark);             // Zebrastreifen
    for (let x = -HX + 1; x < HX; x += 4.5) if (x < -9 || x > -3) D(x, 13.1, x + 2.2, 13.3, 0, 0.014, C.mark, M.mark);
    for (const [x, z, w, d] of [[2, 11.5, 2.2, 1.2], [-14, 15.2, 1.8, 1.0], [11, 14.4, 2.4, 1.3]]) D(x, z, x + w, z + d, 0.0, 0.016, C.pud, M.glass);
    manhole(0.5, 12.2, 0); manhole(-12, 14.6, 0);
    B(-HX, 17, HX, 20, 0, SW, C.walk, M.tiles); curb('x', 17, -HX, HX, SW, 1);
    // Nachbarhäuser (fest, bilden mit dem Hof eine geschlossene Blockrandbebauung)
    blockBld(-26, -17, -10, 6, 12.4, C.plasR, { faces: ['s'], gf: 1, shop: true, fh: 3.1, lit: 0.18, shu: C.woodD });
    blockBld(10, -17, 26, 6, 9.3, C.plasB, { faces: ['s'], gf: 1, shop: true, fh: 3.1, lit: 0.15 });
    blockBld(-26, 20, 26, 28, 12.4, C.plasY, { faces: ['n'], gf: 1, shop: true, fh: 3.1, lit: 0.2, box: true });
    for (const x of [-20, -14, 14, 20]) fakeDoor('x', 6, 1, x - 0.55, x + 0.55, SW, 2.2, C.woodD);
    // Absperrung (Polizei) und Fahrzeuge
    barrier('z', -14, 6.1, 16.9, 10); barrier('z', 14, 6.1, 16.9, 10); barrier('x', 17.1, -14, 14, 10);
    W(-HX, 6, -14.1, 20, 0, 10); W(14.1, 6, HX, 20, 0, 10);
    car('kk:car_police', -17.5, 12.6, Math.PI / 2 + 0.25, 2.0, 4.5, C.white); car('kk:car_police', 17.6, 13.0, -Math.PI / 2, 2.0, 4.5, C.white);
    car('kk:car_taxi', 7.5, 11.0, -Math.PI / 2, 2.0, 4.4, C.yel); car('kk:car_sedan', -10.5, 15.4, Math.PI / 2, 2.0, 4.4, C.cR);
    Q('kk:trafficlight_B', -8.2, 9.0, Math.PI / 2, 4.6, { y: SW }); Q('kk:trafficlight_B', -3.6, 17.4, -Math.PI / 2, 4.6, { y: SW });
    mast(-12, 9.1, 0); mast(10, 9.1, 0); mast(0, 17.3, Math.PI);
    Q('zk:TrafficCone_1', -13.4, 10.4, 0, 0.7); Q('zk:TrafficCone_2', 13.4, 11.2, 0, 0.7); Q('zk:TrafficCone_1', 13.4, 15.0, 0, 0.7);
    // Straßenmöbel vor dem Café: Tische, Schild, Fahrradständer, Poller, Mülleimer
    for (const x of [-8.4, -5.4]) { H(x - 0.4, 7.0, x + 0.4, 7.8, SW, SW + 0.76, C.steel, M.metal); Q('fu:tableRound', x, 7.4, 0, [0.8, 0.76, 0.8], { y: SW }); Q('fu:chair', x - 0.75, 7.4, Math.PI / 2, 0.85, { y: SW }); Q('fu:chair', x + 0.75, 7.4, -Math.PI / 2, 0.85, { y: SW }); }
    B(-0.2, 6.9, 0.4, 7.15, SW, SW + 1.05, C.dark, M.wood); fq('z', 0.1, -1, 6.92, 7.13, 0.29, 0.3, SW + 0.15, SW + 0.98, C.blk, M.paint);
    for (let i = 0; i < 4; i++) fq('x', 7.15, 1, -0.12, 0.32, 0, 0.004, SW + 0.75 - i * 0.15, SW + 0.79 - i * 0.15, C.white, M.paint);
    for (const x of [2.8, 3.6, 4.4]) { D(x - 0.03, 8.4, x + 0.03, 9.1, SW, SW + 0.75, C.steel, M.metal); }
    D(2.6, 8.7, 4.6, 8.76, SW + 0.7, SW + 0.75, C.steel, M.metal);
    for (const x of [-12.5, -11, 10.6, 12.2]) bollard(x, 9.0);
    bin(1.4, 8.9, C.dark); B(12.5, 6.6, 13.3, 7.3, SW, SW + 1.4, C.cG, M.metal); D(12.45, 6.55, 13.35, 7.35, SW + 1.4, SW + 1.48, C.dark, M.metal); // Zeitungskasten
    // Haltestelle gegenüber
    D(-1, 17.6, 4, 17.7, SW, SW + 2.4, C.glassL, M.glass); D(-1.1, 17.4, 4.1, 18.9, SW + 2.4, SW + 2.5, C.steel, M.metal); bench(1.5, 18.2, 'x', 2.4);

    // ================================================================ Eckhaus (x −10..10, z −8..6)
    B(-10, -8, 10, 6, 0, Y1, C.tileF, M.tiles);
    const outB = [{ s: 1, c: C.wall2, h: 0.6, m: M.concrete }];
    // Erdgeschoss außen: Klinker-Ladenfront, Café-Eingang (offen), leerer Laden rechts (Rolltor)
    wall('x', 5.68, 6, -10, 10, 0, H1, [{ a: -9.2, b: -6.4, y0: 0.45, y1: 2.7, gl: 1 }, { a: -5.8, b: -3.2, y0: 0.45, y1: 2.7, gl: 1 }, { a: -2.6, b: -1.4, ...DR, lf: { h: 0, s: -1 } }, { a: -0.6, b: 1.6, y0: 0.45, y1: 2.7, gl: 1 }], C.brick, M.brick, { band: outB });
    wall('x', -8, -7.68, -10, 10, 0, H1, [{ a: -8.6, b: -7.4, y0: 1.2, y1: 2.3, gl: 1 }, { a: 2.6, b: 3.6, ...DR, lf: { h: 0, s: -1 } }, { a: 6.0, b: 7.0, ...DR, shut: 1 }], C.brick2, M.brick, { band: [{ s: -1, c: C.wall2, h: 0.6, m: M.concrete }] });
    wall('z', -10, -9.68, -7.68, 5.68, 0, H1, [], C.brick, M.brick); wall('z', 9.68, 10, -7.68, 5.68, 0, H1, [], C.brick, M.brick);
    // Erdgeschoss innen
    wall('x', -1.08, -0.92, -9.68, 4.5, 0, H1, [{ a: -4.4, b: -3.4, ...DR, lf: { h: 0, s: -1 } }], C.plasW, M.plaster);   // Café | Küche & Lager
    wall('z', -2.08, -1.92, -7.68, -1.08, 0, H1, [{ a: -2.7, b: -1.7, ...DR, lf: { h: 1, s: 1 } }], C.tileW, M.tiles);   // Küche | Lager
    wall('z', 1.92, 2.08, -0.92, 5.68, 0, H1, [], C.plasW, M.plaster); wall('z', 4.42, 4.58, -7.68, -1.08, 0, H1, [], C.wall, M.concrete);
    // Lager: durchgehendes Regal (U-Gang)
    N(-1.92, -4.6, 2.4, -4.0, Y1, H1);
    for (const s of [-1, 1]) {
      const zf = s < 0 ? -4.6 : -4.0;
      for (const y of [0.5, 1.2, 1.9, 2.6]) fq('x', zf, s, -1.92, 2.4, 0, 0.5, Y1 + y, Y1 + y + 0.05, C.woodL, M.wood);
      for (const x of [-1.9, -0.4, 1.1, 2.35]) fq('x', zf, s, x - 0.04, x + 0.04, 0, 0.5, Y1, H1, C.dark, M.metal);
      for (let x = -1.7; x < 2.2; x += 0.62) for (const y of [0.55, 1.25, 1.95]) if (rr(0, 1) < 0.8) fq('x', zf, s, x, x + rr(0.36, 0.52), 0.05, rr(0.3, 0.45), Y1 + y, Y1 + y + rr(0.3, 0.55), pick([C.card, C.card, C.white, C.cR, C.sand]), M.plain);
    }
    // Decke EG
    slab(-10, -8, 10, 6, H1, Y2, [], C.woodF, M.wood);
    // Obergeschoss außen
    wall('x', 5.68, 6, -10, 10, Y2, H2, [{ a: -8.4, b: -6.8, ...WI }, { a: -5.6, b: -4.0, ...WI }, { a: 0.0, b: 1.6, ...WI }, { a: 5.5, b: 7.1, ...WI }, { a: 8.0, b: 9.3, ...WI }], C.plasY, M.plaster, { ins: -1, cur: C.fabric, shu: C.woodD });
    wall('x', -8, -7.68, -10, 10, Y2, H2, [{ a: -7.8, b: -6.8, ...DR, lf: { h: 0, s: 1 } }, { a: -5.6, b: -4.4, y0: 1.1, y1: 2.25, gl: 1 }, { a: 0.2, b: 1.0, y0: 1.45, y1: 2.25, gl: 1 }, { a: 5.8, b: 6.8, ...DR, shut: 1 }, { a: 7.6, b: 8.8, ...WI }], C.plasY, M.plaster, { ins: 1, cur: C.fabricY });
    wall('z', -10, -9.68, -7.68, 5.68, Y2, H2, [], C.plasY, M.plaster); wall('z', 9.68, 10, -7.68, 5.68, Y2, H2, [], C.plasY, M.plaster);
    // Obergeschoss innen
    wall('z', -3.58, -3.42, -7.68, 5.68, Y2, H2, [{ a: -4.0, b: -3.0, ...DR, lf: { h: 0, s: -1 } }, { a: -1.6, b: -0.6, ...DR, lf: { h: 1, s: -1 } }], C.plasW, M.plaster);
    wall('x', -2.58, -2.42, -9.68, -3.58, Y2, H2, [], C.plasW, M.plaster);
    wall('z', -1.58, -1.42, -7.68, 5.68, Y2, H2, [{ a: -6.6, b: -5.7, ...DR, lf: { h: 0, s: 1 } }, { a: -1.6, b: -0.6, ...DR, lf: { h: 0, s: 1 } }], C.plasW, M.plaster);
    wall('x', -4.08, -3.92, -1.42, 3.92, Y2, H2, [], C.plasW, M.plaster);
    wall('z', 3.92, 4.08, -7.68, 5.68, Y2, H2, [], C.plasW, M.plaster);
    stair(-3.42, 0.7, -1.58, 5.2, Y2, RF, 's', 15, C.wall2, M.concrete, { railR: true });
    // Dach mit Treppenhaus-Aufbau, Attika (fest + unsichtbar verlängert)
    slab(-10, -8, 10, 6, YR, RF, [{ x0: -3.42, z0: 0.6, x1: -1.58, z1: 5.2 }], C.roof, M.concrete);
    wall('z', -3.62, -3.42, 0.4, 5.68, RF, 2.5, [], C.wall, M.concrete); wall('z', -1.58, -1.38, 0.4, 5.68, RF, 2.5, [{ a: 4.0, b: 5.1, ...DR, lf: { h: 0, s: 1 } }], C.wall, M.concrete);
    wall('x', 0.4, 0.6, -3.62, -1.38, RF, 2.5, [], C.wall, M.concrete);
    B(-3.75, 0.3, -1.25, 5.75, RF + 2.5, RF + 2.65, C.roof, M.concrete);
    B(-10.2, 5.68, 10.2, 6.2, RF, RF + 1.05, C.trim, M.concrete); B(-10.2, -8.2, 10.2, -7.68, RF, RF + 1.05, C.trim, M.concrete);
    B(-10.2, -7.68, -9.68, 5.68, RF, RF + 1.05, C.trim, M.concrete); B(9.68, -7.68, 10.2, 5.68, RF, RF + 1.05, C.trim, M.concrete);
    W(-10.2, 5.68, 10.2, 6.2, RF + 1.05, RF + 6); W(-10.2, -8.2, 10.2, -7.68, RF + 1.05, RF + 6); W(-10.2, -7.68, -9.68, 5.68, RF + 1.05, RF + 6); W(9.68, -7.68, 10.2, 5.68, RF + 1.05, RF + 6);
    // Fassade: Café-Markise, Schilder, Gesims, Blumenkästen, Leuchten, Rolltor des leeren Ladens
    for (let x = -9.6, k = 0; x < -0.4; x += 0.7, k++) D(x, 6.0, Math.min(-0.4, x + 0.7), 7.5, 2.75, 2.92, k % 2 ? C.cG : C.white, M.paint);
    for (let x = -9.6, k = 0; x < -0.4; x += 0.7, k++) D(x, 7.45, Math.min(-0.4, x + 0.7), 7.52, 2.55, 2.92, k % 2 ? C.cG : C.white, M.paint);
    D(-8.8, 6.0, -2.4, 6.06, 3.0, 3.75, C.dark, M.metal); plaque('CAFE ROMA', 'x', 6.06, 1, -5.6, 3.6, 0.075, null, C.yel);
    rollDoor('x', 6.0, 1, 3.4, 8.8, 0, 2.6);
    D(3.0, 6.0, 9.2, 6.05, 2.95, 3.35, C.white, M.paint); plaque('ZU VERMIETEN', 'x', 6.05, 1, 6.1, 3.27, 0.045, null, C.red);
    D(-10.1, 6.0, 10.1, 6.2, H1 - 0.05, Y2 + 0.05, C.trim, M.concrete); D(-10.1, 6.0, 10.1, 6.18, YR - 0.1, RF + 1.0, C.trim, M.concrete);
    for (const [a, b] of [[-8.4, -6.8], [-5.6, -4.0], [0.0, 1.6], [5.5, 7.1], [8.0, 9.3]]) { fq('x', 6, 1, a, b, 0.08, 0.3, Y2 + 0.7, Y2 + 0.92, C.woodD, M.wood); for (let x = a + 0.15; x < b - 0.1; x += 0.3) fq('x', 6, 1, x, x + 0.2, 0.12, 0.26, Y2 + 0.92, Y2 + 1.12, pick([C.red, C.cY, C.white, C.cP]), M.plain); }
    for (const x of [-9.4, -0.2]) wlamp(x, 6.0, 2.55, 0, 1);
    vpipe(-9.8, 6.15, 0, RF + 0.9, 0.06); vpipe(9.8, 6.15, 0, RF + 0.9, 0.06);
    acUnit(7.0, 6.5, 0.1); D(6.6, 6.0, 7.4, 6.1, 0.9, 1.0, C.steel, M.metal);

    // ================================================================ Hinterhof (x −10..10, z −16..−8) mit Außentreppe und Laubengang
    D(-10, -16, 10, -8, 0, 0.025, C.pad, M.concrete);
    for (let x = -9; x < 10; x += 1.5) D(x - 0.01, -16, x + 0.01, -8, 0.025, 0.03, dk(C.pad, 0.82), M.concrete);
    gwall('x', -16.15, -10, 10, 4.2, C.brick2, 12); W(-10.2, -16.3, -9.95, -8, 0, 12); W(9.95, -16.3, 10.2, -8, 0, 12);
    fakeDoor('x', -16.0, 1, -2.0, 0.4, 0, 2.6, C.wallD);                                          // Hoftor (zu)
    for (let i = 0; i < 14; i++) { const x = rr(-9, 8), w = rr(0.4, 1.4); fq('x', -16.0, 1, x, x + w, 0, 0.006, rr(0.3, 1.2), rr(1.3, 2.4), pick([C.cR, C.cB, C.cY, C.cP, C.cG]), M.paint); } // Graffiti
    // Laubengang (Y2) mit Stützen und Geländer, Außentreppe von West nach Ost
    B(-9.9, -9.7, 9.9, -7.98, Y2 - 0.14, Y2, C.steel, M.metal);
    for (let x = -9.6; x < 9.9; x += 0.3) D(x, -9.7, x + 0.02, -7.98, Y2, Y2 + 0.004, C.dark, M.metal);
    for (const x of [-8, -4, 0, 4]) B(x - 0.1, -9.7, x + 0.1, -9.5, 0, Y2 - 0.14, C.dark, M.metal);
    railing('x', -9.66, -9.9, 7.9, Y2, 1.05, C.dark); W(-9.9, -9.74, 7.9, -9.6, Y2 + 1.05, Y2 + 5);
    stair(3.4, -11.1, 7.9, -9.8, 0.03, Y2, 'e', 15, C.steel, M.metal, { open: true, railL: true, railR: true });
    B(7.9, -11.3, 9.9, -9.7, Y2 - 0.14, Y2, C.steel, M.metal);
    railing('x', -11.26, 7.9, 9.9, Y2, 1.05, C.dark); W(7.9, -11.32, 9.9, -11.2, Y2 + 1.05, Y2 + 5);
    for (const [x, z] of [[9.8, -11.2], [7.95, -11.2]]) B(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0, Y2 - 0.14, C.dark, M.metal);
    // Hof-Inhalt: Container, Tonnen, Räder, Paletten, Sandsäcke, Moped, Wäscheleine, Lampen
    H(-8.6, -15.6, -6.5, -14.4, 0.02, 1.3, C.green, M.metal); Q('kk:dumpster', -7.55, -15.0, 0, [2.1, 1.25, 1.15], { y: 0.02 });
    H(-5.6, -15.6, -3.5, -14.4, 0.02, 1.3, C.cB, M.metal); Q('kk:dumpster', -4.55, -15.0, 0, [2.1, 1.25, 1.15], { y: 0.02 });
    bin(6.2, -15.3, C.cG); bin(7.0, -15.3, C.cB); bin(7.8, -15.3, C.dark);
    pallets(-8.6, -11.2, 4, false); pallets(-8.6, -12.5, 2, false); crate(-1.4, -12.6, 1.1, 1.1, 1.0, 0.02); crate(-1.4, -12.6, 0.8, 0.8, 0.7, 1.02, C.woodD);
    sandbags(1.2, -14.0, 3.6, -13.5, 0.02, 0.9); barrel(4.6, -12.9, 0.02); barrel(5.2, -13.3, 0.02);
    for (const x of [-6.2, -5.4]) { D(x - 0.03, -9.2, x + 0.03, -8.3, 0.35, 0.4, C.dark, M.metal); for (const z of [-9.1, -8.4]) D(x - 0.02, z - 0.32, x + 0.02, z + 0.32, 0.03, 0.66, C.blk, M.plain); D(x - 0.02, -8.9, x + 0.02, -8.6, 0.4, 0.95, C.cR, M.paint); }
    for (const x of [-8, -4, 0]) D(x, -9.62, x + 4, -9.6, 2.2, 2.22, C.white, M.plain);
    for (let i = 0; i < 6; i++) { const x = rr(-7.5, 3.5); D(x, -9.64, x + rr(0.4, 0.7), -9.58, 1.5, 2.2, pick([C.white, C.cB, C.fabricR, C.fabricY]), M.plain); }
    for (const x of [-6, 2, 8.6]) wlamp(x, -8.0, 2.4, 0, -1);
    vpipe(-9.85, -8.2, 0, RF, 0.07); vpipe(9.6, -8.2, 0, RF, 0.07);
    pipe('z', -16, -8, -9.85, 3.0, 0.08, C.metal);
    acUnit(-9.4, -12.0, 2.4); acUnit(9.4, -13.5, 2.0);

    // ================================================================ Einrichtung
    // --- Café (Zone 1)
    room(-9.68, -0.92, 1.92, 5.68, Y1, H1 - Y1, { fl: 'tile', flc: C.tileD, ts: 0.6, gap: { s: [[-2.6, -1.4]], n: [[-4.4, -3.4]] }, lampK: 'hang', lampC: C.cG, lamps: [[-7.5, 3.2], [-4.8, 3.2], [-1.5, 3.0], [-0.5, 0.6]] });
    for (let x = -9.08; x < 1.9; x += 1.2) for (let z = -0.32; z < 5.6; z += 1.2) D(x, z, x + 0.6, z + 0.6, Y1 + 0.005, Y1 + 0.007, C.tileW, M.tiles); // Schachbrett
    cab('x', 1, -7.1, -0.05, 4.4, 0.7, 1.05, Y1, C.woodD, { n: 6, noH: true, top: C.wallD });
    D(-8.8, -0.38, -5.6, 0.25, Y1 + 1.09, Y1 + 1.5, C.glassL, M.glass); D(-8.85, -0.42, -5.55, 0.29, Y1 + 1.5, Y1 + 1.53, C.steel, M.metal);
    for (let x = -8.6; x < -5.8; x += 0.35) D(x, -0.2, x + 0.22, 0.05, Y1 + 1.12, Y1 + 1.2, pick([C.cO, C.cY, C.woodL, C.fabricR]), M.plain);
    Q('fu:kitchenCoffeeMachine', -5.3, -0.1, Math.PI, 0.5, { y: Y1 + 1.05 }); D(-4.9, -0.3, -4.5, 0.1, Y1 + 1.05, Y1 + 1.3, C.dark, M.metal);
    for (const y of [1.45, 1.85, 2.25]) { fq('x', -0.92, 1, -9.5, -5.2, 0, 0.3, Y1 + y, Y1 + y + 0.04, C.woodL, M.wood); for (let x = -9.4; x < -5.3; x += 0.16) if (rr(0, 1) < 0.85) fq('x', -0.92, 1, x, x + 0.08, 0.05, 0.13, Y1 + y + 0.04, Y1 + y + rr(0.18, 0.32), pick([C.green, C.cO, C.glassL, C.white, C.cR]), M.glass); }
    fq('x', -0.92, 1, -2.8, -1.0, 0, 0.03, Y1 + 1.4, Y1 + 2.5, C.blk, M.paint);
    for (let i = 0; i < 6; i++) fq('x', -0.92, 1, -2.65, -2.65 + rr(0.6, 1.4), 0.03, 0.035, Y1 + 2.3 - i * 0.15, Y1 + 2.33 - i * 0.15, C.white, M.paint);
    for (const [x, z] of [[-8.0, 3.6], [-5.6, 3.6], [-3.2, 1.6], [0.4, 3.8]]) {
      H(x - 0.4, z - 0.4, x + 0.4, z + 0.4, Y1, Y1 + 0.76, C.steel, M.metal); Q('fu:tableRound', x, z, 0, [0.8, 0.76, 0.8], { y: Y1 });
      Q('fu:chair', x - 0.75, z, Math.PI / 2, 0.85, { y: Y1 }); Q('fu:chair', x + 0.75, z, -Math.PI / 2, 0.85, { y: Y1 }); clut(x - 0.25, z - 0.25, x + 0.25, z + 0.25, Y1 + 0.77, 2);
    }
    cab('z', 1, -9.43, 2.4, 3.2, 0.5, 0.45, Y1, C.fabricR, { n: 4, noH: true }); fq('z', -9.68, 1, 0.8, 4.0, 0, 0.12, Y1 + 0.45, Y1 + 1.1, C.fabricR, M.plain);
    Q('fu:pottedPlant', 1.5, 5.2, 0, 1.1, { y: Y1 }); Q('fu:pottedPlant', -9.2, 5.2, 0, 1.1, { y: Y1 }); ext(1.65, -0.6, Y1);
    pic('z', 1.92, -1, 1.0, 2.2, Y1 + 1.4, Y1 + 2.2); pic('z', -9.68, 1, 0.9, 1.9, Y1 + 1.6, Y1 + 2.4); clock('z', 1.92, -1, 4.0, Y1 + 2.4);
    // --- Café-Küche (Zone 2)
    room(-9.68, -7.68, -2.08, -1.08, Y1, H1 - Y1, { fl: 'tile', flc: C.cR, ts: 0.3, gap: { s: [[-4.4, -3.4]], e: [[-2.7, -1.7]] }, lampK: 'tube', lamps: [[-7, -5.5], [-4.5, -5.5], [-6, -2.6]], vent: true });
    wtile('x', -7.68, 1, -9.68, -2.08, Y1, 1.8, C.tileW); wtile('z', -9.68, 1, -7.68, -1.08, Y1, 1.8, C.tileW);
    for (const [x, k] of [[-9.0, 0], [-7.9, 1], [-6.6, 1], [-5.3, 0], [-4.2, 2], [-3.0, 0]]) {
      if (k === 1) { cab('x', 1, x, -7.33, 1.2, 0.7, 0.9, Y1, C.dark, { n: 1, noH: true, top: C.dark, m: M.metal }); for (const ox of [-0.3, 0.3]) for (const oz of [-7.5, -7.15]) D(x + ox - 0.12, oz - 0.12, x + ox + 0.12, oz + 0.12, Y1 + 0.94, Y1 + 0.95, C.blk, M.metal); }
      else if (k === 2) { cab('x', 1, x, -7.33, 1.0, 0.7, 0.9, Y1, C.steel, { n: 2, top: C.steel, m: M.metal }); D(x - 0.3, -7.55, x + 0.3, -7.1, Y1 + 0.9, Y1 + 0.93, C.metal, M.metal); }
      else cab('x', 1, x, -7.33, 1.0, 0.7, 0.9, Y1, C.steel, { n: 2, dr: 0.18, top: C.steel, m: M.metal });
    }
    D(-8.6, -7.68, -5.9, -6.9, Y1 + 1.95, Y1 + 2.4, C.steel, M.metal); D(-8.4, -7.6, -6.1, -7.0, Y1 + 2.4, H1, C.steel, M.metal);
    cab('z', 1, -9.33, -4.0, 1.0, 0.7, 2.1, Y1, C.steel, { n: 2, m: M.metal }); cab('z', 1, -9.33, -2.9, 1.0, 0.7, 2.1, Y1, C.steel, { n: 1, m: M.metal });
    cab('x', 1, -5.75, -4.2, 2.6, 1.1, 0.92, Y1, C.steel, { n: 4, top: C.steel, m: M.metal });
    clut(-6.9, -4.6, -4.6, -3.8, Y1 + 0.96, 7);
    for (let x = -8.6; x < -4.0; x += 0.55) { D(x, -7.62, x + 0.02, -7.4, Y1 + 1.55, Y1 + 1.62, C.dark, M.metal); D(x - 0.1, -7.5, x + 0.14, -7.32, Y1 + 1.3, Y1 + 1.52, pick([C.steel, C.metal, C.dark]), M.metal); }
    fq('z', -2.08, -1, -6.8, -4.0, 0, 0.4, Y1 + 1.6, Y1 + 1.64, C.steel, M.metal); clut(-2.46, -6.7, -2.12, -4.1, Y1 + 1.64, 6);
    // --- Lager (Zone 3)
    room(-1.92, -7.68, 4.42, -1.08, Y1, H1 - Y1, { fl: 'conc', flc: C.floor, gap: { w: [[-2.7, -1.7]], n: [[2.6, 3.6]] }, lampK: 'tube', lamps: [[1, -2.5], [1, -6.2], [3.4, -4.3]], noSmoke: true });
    boxes3(3.9, -1.6, Y1, 3); boxes3(3.2, -1.6, Y1, 2); barrel(-1.4, -7.2, Y1); barrel(-0.7, -7.2, Y1);
    pallets(0.8, -7.1, 3, true, Y1); boxes3(0.8, -7.1, Y1 + 0.42, 2);
    B(3.95, -6.4, 4.4, -5.0, Y1, Y1 + 0.9, C.sand, M.sand); D(3.95, -6.4, 4.4, -5.0, Y1 + 0.9, Y1 + 1.2, dk(C.sand, 0.9), M.sand);
    D(2.7, -2.0, 2.75, -1.3, Y1 + 0.1, Y1 + 1.25, C.dark, M.metal); D(2.4, -2.0, 3.0, -1.7, Y1, Y1 + 0.08, C.dark, M.metal); // Sackkarre
    pipe('x', -1.9, 4.4, -7.4, H1 - 0.3, 0.07, C.cR); pipe('x', -1.9, 4.4, -7.2, H1 - 0.3, 0.05, C.steel);
    plaque('NOTAUSGANG', 'x', -7.68, 1, 3.1, Y1 + 2.65, 0.035, C.green, C.white);
    // --- Wohnküche (Zone 6)
    room(-9.68, -7.68, -3.58, -2.58, Y2, H2, { fl: 'tile', flc: C.tileF, ts: 0.4, gap: { n: [[-7.8, -6.8]], e: [[-4.0, -3.0]] } });
    for (const [x, k] of [[-9.2, 0], [-8.3, 0], [-5.0, 1], [-4.1, 2]]) {
      if (k === 0) cab('z', 1, -9.37, x === -9.2 ? -6.9 : -6.1, 0.8, 0.62, 0.9, Y2, C.white, { n: 1, dr: 0.18, top: C.wallD });
      if (k === 1) cab('x', 1, x, -7.37, 0.9, 0.62, 0.9, Y2, C.white, { n: 1, top: C.wallD });
      if (k === 2) cab('x', 1, x, -7.37, 0.8, 0.62, 2.0, Y2, C.steel, { n: 1, dr: 1.2, m: M.metal });
    }
    cab('z', 1, -9.37, -5.3, 0.8, 0.62, 0.9, Y2, C.dark, { n: 1, noH: true, top: C.dark }); cab('z', 1, -9.37, -4.5, 0.8, 0.62, 0.9, Y2, C.white, { n: 1, top: C.wallD });
    wtile('z', -9.68, 1, -7.5, -4.1, Y2 + 0.95, 0.6, C.tileB);
    H(-7.2, -5.0, -5.6, -4.0, Y2, Y2 + 0.78, C.woodL, M.wood); Q('fu:table', -6.4, -4.5, 0, [1.6, 0.78, 1.0], { y: Y2 });
    for (const x of [-6.9, -5.9]) { Q('fu:chair', x, -5.3, 0, 0.85, { y: Y2 }); Q('fu:chair', x, -3.7, Math.PI, 0.85, { y: Y2 }); }
    clut(-7.0, -4.9, -5.8, -4.1, Y2 + 0.78, 5); Q('fu:trashcan', -3.9, -2.9, 0, 0.5, { y: Y2 }); clock('x', -2.58, -1, -6.4, Y2 + 2.3);
    // --- Flur OG (Zone 7)
    room(-3.42, -7.68, -1.58, 0.7, Y2, H2, { fl: 'parqx', flc: C.woodL, gap: { w: [[-4.0, -3.0], [-1.6, -0.6]], e: [[-6.6, -5.7], [-1.6, -0.6]], s: [[-3.42, -1.58]] }, lamps: [[-2.5, -5.5], [-2.5, -1.8]] });
    D(-2.9, -7.2, -2.1, 0.2, Y2 + 0.01, Y2 + 0.02, C.carpetR, M.plain);
    fq('x', -7.68, 1, -3.3, -1.7, 0, 0.05, Y2 + 1.7, Y2 + 1.78, C.woodD, M.wood);
    for (const [a, c] of [[-3.2, C.cB], [-2.8, C.dark], [-2.4, C.fabricY]]) fq('x', -7.68, 1, a, a + 0.32, 0.04, 0.2, Y2 + 0.95, Y2 + 1.7, c, M.plain);
    pic('z', -3.42, 1, -2.4, -1.8, Y2 + 1.3, Y2 + 2.0); pic('z', -1.58, -1, -3.6, -2.4, Y2 + 1.3, Y2 + 2.0);
    // --- Bad (Zone 8)
    room(-1.42, -7.68, 3.92, -4.08, Y2, H2, { fl: 'tile', flc: C.tileW, ts: 0.3, gap: { w: [[-6.6, -5.7]] }, lampK: 'panel', noOut: true });
    wtile('x', -7.68, 1, -1.42, 3.92, Y2, 1.6, C.tileB); wtile('z', 3.92, -1, -7.68, -4.08, Y2, 1.6, C.tileB);
    B(1.6, -7.66, 3.9, -6.9, Y2, Y2 + 0.55, C.white, M.tiles); D(1.75, -7.55, 3.75, -7.0, Y2 + 0.55, Y2 + 0.556, C.tileB, M.glass);
    B(3.35, -5.2, 3.9, -4.6, Y2, Y2 + 0.42, C.white, M.tiles); D(3.7, -5.2, 3.9, -4.6, Y2 + 0.42, Y2 + 0.85, C.white, M.tiles);
    B(-0.2, -4.5, 0.6, -4.1, Y2 + 0.75, Y2 + 0.9, C.white, M.tiles); fq('x', -4.08, -1, -0.3, 0.7, 0, 0.02, Y2 + 1.15, Y2 + 1.95, C.glassL, M.glass);
    cab('z', 1, -1.22, -4.9, 0.8, 0.4, 0.95, Y2, C.white, { n: 2 });
    // --- Wohnzimmer (Zone 9)
    room(-9.68, -2.42, -3.58, 5.68, Y2, H2, { fl: 'parq', flc: C.woodF, gap: { e: [[-1.6, -0.6]] }, lampK: 'hang', lampC: C.white, lamps: [[-6.6, 1.5]] });
    H(-9.6, 0.4, -8.6, 2.6, Y2, Y2 + 0.85, C.fabric, M.plain); Q('fu:loungeSofa', -9.1, 1.5, Math.PI / 2, [2.2, 0.85, 1.0], { y: Y2 });
    H(-7.7, 1.0, -6.9, 2.0, Y2, Y2 + 0.45, C.wood, M.wood); Q('fu:tableCoffee', -7.3, 1.5, 0, [0.8, 0.45, 1.0], { y: Y2 });
    Q('fu:rugRectangle', -7.6, 1.5, Math.PI / 2, [2.6, 0.03, 2.2], { y: Y2 });
    H(-4.0, 0.5, -3.6, 2.5, Y2, Y2 + 0.55, C.woodD, M.wood); Q('fu:cabinetTelevision', -3.8, 1.5, -Math.PI / 2, [2.0, 0.55, 0.4], { y: Y2 }); Q('fu:televisionModern', -3.8, 1.5, -Math.PI / 2, [1.4, 0.85, 0.14], { y: Y2 + 0.55 });
    H(-9.68, -2.3, -8.0, -1.85, Y2, Y2 + 1.9, C.woodD, M.wood); Q('fu:bookcaseOpen', -8.84, -2.08, 0, [1.6, 1.9, 0.45], { y: Y2 });
    H(-6.4, -2.4, -4.6, -1.8, Y2, Y2 + 0.76, C.woodL, M.wood); Q('fu:table', -5.5, -2.1, 0, [1.8, 0.76, 0.6], { y: Y2 }); Q('fu:computerScreen', -5.5, -2.2, 0, 0.36, { y: Y2 + 0.76 }); Q('fu:chair', -5.5, -1.35, Math.PI, 0.85, { y: Y2 });
    Q('fu:lampSquareFloor', -9.3, 5.2, 0, 1.6, { y: Y2 }); Q('fu:pottedPlant', -4.0, 5.2, 0, 1.0, { y: Y2 }); H(-8.3, 4.3, -7.3, 5.3, Y2, Y2 + 0.8, C.fabricR, M.plain); Q('fu:chairCushion', -7.8, 4.8, Math.PI * 0.8, 0.9, { y: Y2 });
    pic('z', -9.68, 1, 3.0, 4.4, Y2 + 1.3, Y2 + 2.2); shelfW('x', -2.42, 1, -8.0, -6.6, Y2 + 1.6);
    // --- Kinderzimmer (Zone 10)
    room(-1.42, -3.92, 3.92, 5.68, Y2, H2, { fl: 'carpet', flc: C.carpetB, gap: { w: [[-1.6, -0.6]] } });
    H(1.9, 3.6, 3.9, 5.6, Y2, Y2 + 0.6, C.cR, M.plain); Q('fu:bedDouble', 2.9, 4.6, Math.PI, [1.9, 0.65, 2.0], { y: Y2 });
    cab('z', -1, 3.62, -1.6, 1.8, 0.55, 2.0, Y2, C.cY, { n: 3 });
    cab('x', 1, 0.0, -3.67, 1.6, 0.5, 0.76, Y2, C.white, { n: 2, top: C.woodL }); Q('fu:computerScreen', 0.0, -3.7, 0, 0.34, { y: Y2 + 0.78 }); Q('fu:chair', 0.0, -3.0, Math.PI, 0.82, { y: Y2 });
    Q('fu:rugRound', 1.2, 1.2, 0, [2.0, 0.03, 2.0], { y: Y2 });
    for (let i = 0; i < 10; i++) { const x = rr(-0.8, 3.0), z = rr(-1.5, 3.0), s = rr(0.12, 0.25); D(x - s, z - s, x + s, z + s, Y2, Y2 + s * 1.4, pick([C.red, C.yel, C.cB, C.cG, C.cP]), M.paint); }
    shelfW('z', -1.42, 1, 2.0, 3.8, Y2 + 1.5); for (const a of [-1.0, 0.2]) pic('x', 5.68, -1, a, a + 0.8, Y2 + 1.3, Y2 + 2.1, pick([C.cP, C.cO, C.cB]));
    // --- Dachterrasse (Zone 11, Ziel)
    room(-3.42, 0.6, -1.58, 5.68, RF, 2.5, { noSmoke: true, gap: { e: [[4.0, 5.1]] }, lamps: [[-2.5, 3.0]], cor: false });
    for (let x = -9.4; x < 9.7; x += 0.6) D(x, -7.68, x + 0.012, 5.68, RF, RF + 0.004, dk(C.roof, 0.82), M.concrete);
    acUnit(5.6, 3.6, RF); acUnit(7.3, 3.6, RF); acUnit(-7.6, -5.2, RF);
    D(-8.5, 2.5, -6.5, 4.5, RF, RF + 0.4, C.steel, M.metal); D(-8.3, 2.7, -6.7, 4.3, RF + 0.4, RF + 0.44, C.glassL, M.glass); // Oberlicht
    for (const [ax0, az0] of T.oct(0.95)) B(1.2 - ax0, -5.0 - az0, 1.2 + ax0, -5.0 + az0, RF, RF + 2.2, C.tank, M.metal);
    D(0.2, -6.0, 2.2, -4.0, RF + 2.2, RF + 2.3, C.steel, M.metal);
    for (const x of [6.4, 8.6]) { D(x - 0.04, -6.8, x + 0.04, -6.72, RF, RF + 1.8, C.steel, M.metal); }
    D(6.4, -6.78, 8.6, -6.76, RF + 1.7, RF + 1.72, C.white, M.plain);
    for (let i = 0; i < 4; i++) D(6.6 + i * 0.5, -6.8, 6.95 + i * 0.5, -6.74, RF + 1.1, RF + 1.68, pick([C.white, C.cB, C.fabricR]), M.plain);
    D(-5.2, -1.0, -5.12, -0.92, RF, RF + 1.4, C.dark, M.metal); D(-5.6, -1.3, -4.8, -1.2, RF + 1.0, RF + 1.7, C.white, M.metal); // Schüssel
    for (const [x, z] of [[-0.6, 3.6], [3.0, 0.2], [-5.5, 2.0]]) { D(x - 0.3, z - 0.3, x + 0.3, z + 0.3, RF, RF + 0.9, C.steel, M.metal); D(x - 0.38, z - 0.38, x + 0.38, z + 0.38, RF + 0.9, RF + 1.0, C.dark, M.metal); }
    crate(4.3, -2.2, 1.0, 1.0, 0.9, RF); H(-9.2, -1.6, -7.4, -0.6, RF, RF + 0.48, C.wood, M.wood); bench(-8.3, -1.1, 'x', 1.8);
    Q('fu:pottedPlant', 9.0, 5.0, 0, 1.1, { y: RF }); Q('fu:pottedPlant', 9.0, -7.0, 0, 1.1, { y: RF });

    // ================================================================ Wegpfeile
    arrow(-2.0, 7.6, SW, 'n'); arrow(-3.9, 1.0, Y1, 'n'); arrow(-3.0, -2.2, Y1, 'e'); arrow(1.0, -2.4, Y1, 'e'); arrow(3.4, -5.4, Y1, 'n');
    arrow(3.1, -9.0, 0.025, 'w'); arrow(2.2, -10.45, 0.025, 'e'); arrow(6.0, -8.85, Y2, 'w'); arrow(-5.0, -8.85, Y2, 'w');
    arrow(-6.0, -5.5, Y2, 'e'); arrow(-2.5, -4.6, Y2, 's');

    pad(-2.0, 8.6, SW, 1.2, C.startO);
    pad(7.6, -4.6, RF, 1.1, C.finG);
    const Z = (id, n, x0, x1, z0, z1, y0, y1) => ({ id, n, x0, x1, z0, z1, y0, y1 });
    const cqb = {
      id: 'cqb2', start: [-2.0, SW, 8.6], startYaw: 0, finish: [7.6, RF, -4.6], finishR: 1.6,
      zones: [
        Z(1, 'Café', -9.68, 1.92, -0.92, 5.8, -1, 3), Z(2, 'Küche', -9.68, -2.08, -7.68, -1.08, -1, 3), Z(3, 'Lager', -1.92, 4.42, -7.68, -1.08, -1, 3),
        Z(4, 'Hinterhof', -10, 10, -16, -8.0, -1, 2.6), Z(5, 'Laubengang', -10, 10, -11.3, -7.9, 2.6, 6), Z(6, 'Wohnküche', -9.68, -3.58, -7.68, -2.58, 2.6, 6.5),
        Z(7, 'Flur', -3.42, -1.58, -7.68, 0.7, 2.6, 6.5), Z(8, 'Bad', -1.42, 3.92, -7.68, -4.08, 2.6, 6.5), Z(9, 'Wohnzimmer', -9.68, -3.58, -2.42, 5.68, 2.6, 6.5),
        Z(10, 'Kinderzimmer', -1.42, 3.92, -3.92, 5.68, 2.6, 6.5), Z(11, 'Dach', -10, 10, -8, 6, RF - 0.3, RF + 4)
      ],
      route: [[-2.0, SW, 6.4, 'Café'], [-3.9, Y1, -1.0, 'Küche'], [-2.0, Y1, -2.2, 'Lager'], [3.4, Y1, -4.3, 'Lagergang'], [3.1, Y1, -8.0, 'Hinterhof'],
        [3.0, 0.03, -10.45, 'Außentreppe'], [8.9, Y2, -9.0, 'Laubengang'], [-7.3, Y2, -7.84, 'Wohnung'], [-3.5, Y2, -3.5, 'Flur'], [0.8, Y2, -5.9, 'Bad'],
        [-6.6, Y2, 1.0, 'Wohnzimmer'], [1.2, Y2, 1.0, 'Kinderzimmer'], [-2.5, Y2, 0.5, 'Treppe zum Dach'], [-1.5, RF, 4.55, 'Dach']],
      targets: [
        // Straße
        tg(-9.3, SW, 6.7, 0, 'h', -2, 8.6), tg(9.3, SW, 6.8, 0, 'h', -2, 8.6), tg(4.6, SW, 7.4, 0, 'c', -2, 8.6),
        // Café
        tg(-7.4, Y1, -0.65, 1, 'h', -2, 5.5, { move: { ax: 'x', amp: 1.2, spd: 1.6, ph: 0 } }), tg(1.4, Y1, -0.45, 1, 'h', -2, 5.5), tg(-9.2, Y1, 4.9, 1, 'h', -2, 5.5), tg(-4.6, Y1, 2.4, 1, 'c', -2, 5.5),
        // Küche
        tg(-5.8, Y1, -6.0, 2, 'h', -3.9, -1, { move: { ax: 'x', amp: 1.6, spd: 1.8, ph: 0.6 } }), tg(-9.1, Y1, -1.6, 2, 'h', -3.9, -1), tg(-2.6, Y1, -6.6, 2, 'c', -3.9, -1),
        // Lager
        tg(4.0, Y1, -2.5, 3, 'h', -2, -2.2), tg(3.9, Y1, -7.2, 3, 'h', 3.2, -4.3), tg(-1.4, Y1, -6.3, 3, 'h', 3.2, -5.0), tg(1.6, Y1, -2.7, 3, 'c', -2, -2.2),
        // Hinterhof (inkl. Schütze oben auf dem Laubengang)
        tg(-7.4, 0.02, -13.8, 4, 'h', 3.1, -8.3), tg(-2.0, 0.02, -11.2, 4, 'h', 3.1, -8.3, { move: { ax: 'x', amp: 2.0, spd: 1.7, ph: 1.0 } }), tg(8.6, 0.02, -15.0, 4, 'h', 3.1, -8.3),
        tg(-0.8, 0.02, -15.4, 4, 'h', 3.1, -8.3), tg(5.6, 0.02, -14.4, 4, 'c', 3.1, -8.3),
        // Laubengang
        tg(-9.4, Y2, -9.2, 5, 'h', 8.9, -9),
        // Wohnküche
        tg(-9.1, Y2, -3.1, 6, 'h', -7.3, -7.6), tg(-6.4, Y2, -6.4, 6, 'h', -7.3, -3, { move: { ax: 'x', amp: 1.0, spd: 1.9, ph: 0.3 } }), tg(-4.1, Y2, -6.6, 6, 'c', -7.3, -7.6),
        // Flur & Bad
        tg(-2.5, Y2, 0.3, 7, 'h', -3.5, -3.5), tg(3.4, Y2, -6.4, 8, 'h', -1.5, -6.15), tg(2.4, Y2, -4.6, 8, 'h', -1.5, -6.15),
        // Wohnzimmer
        tg(-9.2, Y2, 5.2, 9, 'h', -3.5, -1.1), tg(-6.6, Y2, 2.6, 9, 'h', -3.5, -1.1, { move: { ax: 'z', amp: 1.1, spd: 1.9, ph: 0.8 } }), tg(-4.0, Y2, 4.4, 9, 'h', -3.5, -1.1), tg(-8.9, Y2, -1.1, 9, 'c', -3.5, -1.1),
        // Kinderzimmer
        tg(3.4, Y2, 2.9, 10, 'h', -1.5, -1.1), tg(-0.9, Y2, 5.2, 10, 'h', -1.5, -1.1), tg(3.3, Y2, -3.5, 10, 'c', -1.5, -1.1),
        // Dach
        tg(8.8, RF, 5.0, 11, 'h', -1.4, 4.5), tg(4.2, RF, -1.0, 11, 'h', -1.4, 4.5, { move: { ax: 'z', amp: 1.8, spd: 2.0, ph: 0.4 } }), tg(-8.9, RF, -6.9, 11, 'h', -1.4, 4.5), tg(8.9, RF, -6.9, 11, 'c', -1.4, 4.5)
      ]
    };
    const spawns = [[-2.0, 1, 8.6], [-4.5, 1, 8.6], [0.5, 1, 8.6]];
    return { HX, HZ, spawns, items: [], cqb,
      env: { sun: [0.55, 0.58, 0.48], sunCol: [3.2, 2.75, 2.2], ambT: [0.33, 0.38, 0.5], ambB: [0.23, 0.21, 0.18], fog: [0.76, 0.78, 0.8], fogD: 0.007, skyZ: [0.28, 0.46, 0.78], skyH: [0.85, 0.82, 0.78], sunC: [1, 0.86, 0.64], clouds: 0.55 } };
  }

  // ------------------------------------------------ CQB Level 3: Bürokomplex (Schwer)
  // Route: Vorplatz → Empfangshalle → Sicherheitsschleuse (Drehkreuze) → Flur Ost → Archiv (Regalgänge) → Großraumbüro
  //        → Konferenzraum → Teeküche → Flur West (Kantine hinter Glas) → Treppenhaus (zweiläufig) → OG-Flur
  //        → Serverraum (Serpentine) → Sicherheitszentrale → Galerie über der Halle → Chefbüro (Ziel)
  function buildCqb3(K) {
    const { B, D, Q } = K, T = cqbKit(K, 303);
    const { C, M, rr, dk, N, H, W, fq, pick, plaque, wall, slab, stair, railing, glaze, fakeWin, fakeDoor, blockBld, room, cab, books, shelfW, clut, pic, clock, ext, wtile, pipe, vpipe, arrow, tape,
      hedge, barrier, tapeLine, bin, bench, bollard, planter, manhole, curb, wlamp, roadLamp, mast, crate, boxes3, jersey, car, acUnit, serverRack, khouse, tree, pad, tg, oct } = T;
    const HX = 34, HZ = 30, Y1 = 0.06, H1 = 3.6, Y2 = 3.85, H2 = 3.4, YR = Y2 + H2, YM = (Y1 + Y2) / 2;
    const WI = { y0: 0.9, y1: 2.5, gl: 1 }, DR = { y0: 0, y1: 2.3 };

    // ================================================================ Boden, Vorplatz, Absperrung, Kulisse
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.asph, M.asphalt);
    D(-170, -150, 170, 150, -1.2, -0.05, C.asph, M.asphalt);
    B(-HX - 1, -HZ - 1, HX + 1, -HZ, 0, 6, C.wall2, M.concrete); B(-HX - 1, HZ, HX + 1, HZ + 1, 0, 6, C.wall2, M.concrete);
    B(-HX - 1, -HZ, -HX, HZ, 0, 6, C.wall2, M.concrete); B(HX, -HZ, HX + 1, HZ, 0, 6, C.wall2, M.concrete);
    D(-14.2, 8, 14.2, 20, 0, 0.03, C.pad2, M.concrete);
    for (let x = -14; x <= 14.1; x += 1.0) D(x - 0.01, 8, x + 0.01, 20, 0.03, 0.035, dk(C.pad2, 0.84), M.concrete);
    for (let z = 9; z < 20; z += 1.0) D(-14.2, z - 0.01, 14.2, z + 0.01, 0.03, 0.035, dk(C.pad2, 0.84), M.concrete);
    D(-1.6, 8, 1.6, 20, 0.035, 0.04, C.wallD, M.concrete);                                  // dunkler Weg zum Eingang
    for (let i = 0; i < 12; i++) { const x = rr(-30, 30), z = rr(21, 28); D(x, z, x + rr(0.6, 2), z + rr(0.4, 1.2), 0, 0.012, C.asph2, M.asphalt); }
    for (let x = -26; x <= 26; x += 3.2) if (Math.abs(x) > 3) D(x - 0.06, 21.5, x + 0.06, 26.5, 0.0, 0.014, C.mark, M.paint);
    // seitliche Grünstreifen mit Hecke, vorne Betonleitwände und Polizei
    planter(-14.9, 8, -14.2, 20, 0.6, null); planter(14.2, 8, 14.9, 20, 0.6, null); hedge(-14.85, 8.1, -14.25, 19.9, 1.6, 10); hedge(14.25, 8.1, 14.85, 19.9, 1.6, 10);
    for (const x of [-10.5, -6.8, 6.8, 10.5]) jersey(x, 20.4, 3.4, 'x'); W(-14.9, 20.1, 14.9, 20.7, 0, 10);
    tapeLine('x', 20.3, -3.4, 3.4, 10); tapeLine('x', 20.3, -5.0, -3.4, 10); tapeLine('x', 20.3, 3.4, 5.0, 10);
    car('kk:car_police', -8.8, 23.4, 0.25, 2.0, 4.5, C.white); car('kk:car_police', 8.6, 23.2, -0.3, 2.0, 4.5, C.white);
    car('zv:Vehicle_Truck', 0, 25.5, Math.PI / 2, 2.5, 7.0, C.dark); car('kk:car_sedan', -18.5, 24.0, 0, 2.0, 4.4, C.cB); car('zv:Vehicle_Sports', 18.5, 24.2, Math.PI, 2.1, 4.6, C.cR);
    roadLamp(-17, 21, Math.PI / 2); roadLamp(17, 21, -Math.PI / 2);
    // Vorplatz-Möblierung
    for (const [x0, x1] of [[-12.6, -9.0], [9.0, 12.6]]) planter(x0, 11.0, x1, 12.4, 0.75, 'nt:CommonTree_3');
    for (const [x0, x1] of [[-7.4, -4.6], [4.6, 7.4]]) planter(x0, 14.2, x1, 15.2, 0.55, 'nt:Bush_1');
    for (const x of [-3.6, -2.4, 2.4, 3.6]) bollard(x, 9.4);
    for (const x of [-5.5, -4.5, -3.5]) { D(x - 0.06, 8.6, x + 0.06, 8.72, 0, 7.5, C.steel, M.metal); D(x + 0.06, 8.62, x + 0.95, 8.68, 6.6, 7.3, pick([C.cB, C.red, C.white]), M.paint); } // Fahnenmasten
    bench(-11.0, 16.0, 'x', 2.0); bench(11.0, 16.0, 'x', 2.0); bin(-12.8, 16.0, C.dark); bin(12.8, 16.0, C.dark);
    for (let x = 5.8; x < 8.6; x += 0.5) D(x - 0.03, 17.4, x + 0.03, 18.1, 0, 0.8, C.steel, M.metal); D(5.8, 17.72, 8.4, 17.78, 0.75, 0.8, C.steel, M.metal);
    D(-8.3, 17.6, -8.0, 17.9, 0, 1.0, C.steel, M.metal); D(-8.4, 17.5, -7.9, 18.0, 1.0, 1.1, C.dark, M.metal); // Aschenbecher
    // Hochhäuser (Kulisse)
    khouse('skyscraper-a', -26, -4, Math.PI / 2, 9.5, 0, C.wall2, true); khouse('skyscraper-b', -26, -18, Math.PI / 2, 8.8, 1, C.plasB, true);
    khouse('skyscraper-c', 26, -2, -Math.PI / 2, 9.5, 2, C.wall, true); khouse('skyscraper-e', 26, -18, -Math.PI / 2, 9.0, 0, C.plasB, true);
    khouse('skyscraper-d', -12, -34, Math.PI, 9.0, 1, C.wall2, true); khouse('skyscraper-b', 12, -34, Math.PI, 9.5, 2, C.plas, true);
    khouse('k', -22, 36, 0, 9.0, 0, C.wall, true); khouse('n', 4, 38, 0, 8.8, 1, C.wall2, true); khouse('skyscraper-a', 26, 36, 0, 9.0, 2, C.plasB, true);
    blockBld(-26, 6, -16, 18, 14, C.wall2, { faces: ['e', 's'], fh: 3.4, lit: 0.25, parapet: true }); blockBld(16, 6, 26, 18, 17, C.plasB, { faces: ['w', 's'], fh: 3.4, lit: 0.2 });

    // ================================================================ Gebäude (x −14..14, z −10..8)
    B(-14, -10, 14, 8, 0, Y1, C.carpet, M.tiles);
    const exo = { fr: C.dark, dc: C.dark };
    // Erdgeschoss außen
    wall('x', 7.68, 8, -14, 14, 0, H1, [{ a: -12.8, b: -9.6, ...WI }, { a: -8.6, b: -5.0, ...WI }, { a: -3.7, b: -1.1, y0: 0.15, y1: 3.3, gl: 1, bare: 1 }, { a: -1.0, b: 1.0, y0: 0, y1: 2.6, lf: { h: 0, s: -1 } },
      { a: 1.1, b: 3.7, y0: 0.15, y1: 3.3, gl: 1, bare: 1 }, { a: 4.6, b: 8.4, ...WI }, { a: 9.6, b: 13.2, ...WI }], C.wall, M.concrete, { ...exo, ins: -1, band: [{ s: 1, c: C.wallD, h: 0.5, m: M.concrete }] });
    wall('x', -10, -9.68, -14, 14, 0, H1, [{ a: -13.0, b: -7.0, ...WI }, { a: -5.4, b: -1.0, ...WI }, { a: 0.5, b: 4.5, ...WI }, { a: 6.0, b: 8.4, ...WI }, { a: 9.6, b: 13.2, y0: 1.4, y1: 2.5, gl: 1 }], C.wall, M.concrete, { ...exo, ins: 1 });
    wall('z', -14, -13.68, -9.68, 7.68, 0, H1, [{ a: -9.0, b: -5.0, ...WI }, { a: -3.4, b: -1.6, ...WI }, { a: 2.5, b: 6.5, y0: 1.2, y1: 3.2, gl: 1 }], C.wall, M.concrete, { ...exo, ins: 1 });
    wall('z', 13.68, 14, -9.68, 7.68, 0, H1, [{ a: -9.0, b: -2.0, y0: 1.4, y1: 2.5, gl: 1 }, { a: 2.0, b: 6.0, ...WI }], C.wall, M.concrete, { ...exo, ins: -1 });
    // Erdgeschoss innen
    wall('x', 0.92, 1.08, -4.08, 4.08, 0, H1, [], C.wall2, M.concrete);                                                      // Halle | Aufzüge/WC
    wall('z', -4.08, -3.92, 1.08, 7.68, 0, H1, [], C.plasW, M.plaster); wall('z', 3.92, 4.08, 1.08, 7.68, 0, H1, [{ a: 3.2, b: 5.2, y0: 0, y1: 2.6 }], C.plasW, M.plaster);
    wall('z', 8.92, 9.08, 1.08, 7.68, 0, H1, [], C.plasW, M.plaster);
    wall('x', 0.92, 1.08, 4.08, 13.68, 0, H1, [{ a: 7.0, b: 8.0, ...DR, lf: { h: 0, s: -1 } }, { a: 10.4, b: 11.4, ...DR, shut: 1 }], C.plasW, M.plaster);   // Schleuse | Flur Ost | Post
    wall('x', -1.08, -0.92, -13.68, 13.68, 0, H1, [{ a: -7.2, b: -6.2, ...DR, lf: { h: 1, s: 1 } }, { a: 11.2, b: 12.2, ...DR, lf: { h: 0, s: -1 } }], C.plasW, M.plaster);
    wall('z', -4.08, -3.92, -0.92, 0.92, 0, H1, [], C.tileW, M.tiles); wall('z', 3.92, 4.08, -0.92, 0.92, 0, H1, [], C.tileW, M.tiles);
    wall('z', 8.92, 9.08, -9.68, -1.08, 0, H1, [{ a: -8.6, b: -7.6, ...DR, lf: { h: 1, s: -1 } }], C.plasW, M.plaster);                      // Archiv | Großraum
    wall('z', -6.08, -5.92, -9.68, -1.08, 0, H1, [{ a: -9.4, b: -7.6, y0: 0.1, y1: 2.8, gl: 1 }, { a: -7.4, b: -6.4, ...DR, lf: { h: 0, s: -1 } }, { a: -6.2, b: -4.3, y0: 0.1, y1: 2.8, gl: 1 }], C.wall, M.concrete, { fr: C.dark, dc: C.dark });
    wall('x', -4.08, -3.92, -13.68, -6.08, 0, H1, [{ a: -8.4, b: -7.4, ...DR, lf: { h: 0, s: 1 } }], C.plasW, M.plaster);                    // Konferenz | Teeküche
    wall('x', 0.92, 1.08, -13.68, -4.08, 0, H1, [{ a: -10.8, b: -9.8, ...DR, lf: { h: 1, s: 1 } }, { a: -8.6, b: -4.6, y0: 0.9, y1: 2.5, gl: 1 }], C.plasW, M.plaster); // Flur West | Treppe & Kantine
    wall('z', -9.16, -9.0, 1.08, 7.68, 0, H1, [], C.wall, M.concrete);
    // Treppenhaus (zweiläufig mit Zwischenpodest)
    stair(-11.05, 1.6, -9.16, 5.6, Y1, YM, 's', 8, C.wall2, M.concrete, { railL: true, nose: C.yel });
    B(-13.68, 5.6, -9.16, 7.68, Y1, YM, C.wall2, M.concrete);
    stair(-13.68, 1.6, -11.45, 5.6, YM, Y2, 'n', 8, C.wall2, M.concrete, { railR: true, nose: C.yel });
    B(-11.45, 1.6, -11.05, 5.6, Y1, Y2 + 1.0, C.wall, M.concrete);
    // Decke EG (Lichthof über der Halle, Treppenauge)
    slab(-14, -10, 14, 8, H1, Y2, [{ x0: -3, z0: 2.4, x1: 3, z1: 6.6 }, { x0: -13.68, z0: 1.6, x1: -9.16, z1: 7.68 }], C.carpetB, M.tiles);
    for (const [ax, c, a0, a1] of [['x', 2.4, -3, 3], ['x', 6.6, -3, 3], ['z', -3, 2.4, 6.6], ['z', 3, 2.4, 6.6]]) railing(ax, c, a0, a1, Y2, 1.05, C.steel, true);
    railing('x', 1.6, -11.05, -9.16, Y2, 1.05, C.dark);
    // Obergeschoss außen (Fensterbänder)
    wall('x', 7.68, 8, -14, 14, Y2, H2, [{ a: -12.8, b: -9.6, ...WI }, { a: -8.6, b: -5.0, ...WI }, { a: -3.7, b: 3.7, y0: 0.3, y1: 3.0, gl: 1 }, { a: 4.8, b: 8.4, ...WI }, { a: 9.6, b: 13.2, y0: 0.3, y1: 3.0, gl: 1 }], C.wall2, M.concrete, { ...exo, ins: -1 });
    wall('x', -10, -9.68, -14, 14, Y2, H2, [{ a: 1.0, b: 5.0, y0: 1.4, y1: 2.6, gl: 1 }, { a: 8.0, b: 12.8, ...WI }], C.wall2, M.concrete, { ...exo, ins: 1 });
    wall('z', -14, -13.68, -9.68, 7.68, Y2, H2, [{ a: 2.5, b: 6.5, y0: 0.8, y1: 2.8, gl: 1 }], C.wall2, M.concrete, { ...exo, ins: 1 });
    wall('z', 13.68, 14, -9.68, 7.68, Y2, H2, [{ a: -9.0, b: -2.0, ...WI }, { a: 1.0, b: 7.0, y0: 0.3, y1: 3.0, gl: 1 }], C.wall2, M.concrete, { ...exo, ins: -1 });
    // Obergeschoss innen
    wall('x', -1.08, -0.92, -13.68, -1.08, Y2, H2, [{ a: -11.2, b: -10.2, ...DR, lf: { h: 0, s: -1 } }], C.plasW, M.plaster);                  // Flur | Serverraum
    wall('x', -1.08, -0.92, -1.08, 13.68, Y2, H2, [{ a: 4.6, b: 5.6, ...DR, lf: { h: 1, s: 1 } }, { a: 9.8, b: 10.8, ...DR, shut: 1 }], C.plasW, M.plaster); // Sicherheit | Galerie | Vorzimmer
    wall('z', -1.08, -0.92, -9.68, -1.08, Y2, H2, [{ a: -8.8, b: -7.8, ...DR, lf: { h: 0, s: 1 } }], C.wall, M.concrete);                    // Server | Sicherheit
    wall('z', 6.92, 7.08, -9.68, -1.08, Y2, H2, [], C.plasW, M.plaster);
    wall('z', -9.16, -9.0, 1.08, 7.68, Y2, H2, [], C.wall, M.concrete);
    wall('x', 0.92, 1.08, -9.0, -4.08, Y2, H2, [{ a: -8.4, b: -4.8, y0: 0.9, y1: 2.5, gl: 1 }], C.plasW, M.plaster);                          // Flur | Meetingraum (Glas)
    wall('z', -4.08, -3.92, -0.92, 0.92, Y2, H2, [{ a: -0.55, b: 0.55, y0: 0, y1: 2.3, shut: 1, gl0: 1 }], C.plasW, M.plaster);              // Sperrtür (Glas, zu)
    wall('z', -4.08, -3.92, 1.08, 7.68, Y2, H2, [{ a: 2.0, b: 6.6, y0: 0.9, y1: 2.5, gl: 1 }], C.plasW, M.plaster);
    wall('z', 8.92, 9.08, -0.92, 7.68, Y2, H2, [{ a: 3.0, b: 4.0, ...DR, lf: { h: 0, s: 1 } }, { a: 4.4, b: 7.2, y0: 0.9, y1: 2.5, gl: 1 }], C.wall, M.concrete, { fr: C.dark }); // Galerie | Chefbüro
    // Dach mit Attika und Haustechnik
    slab(-14, -10, 14, 8, YR, YR + 0.3, [], C.roof, M.concrete);
    B(-14.2, -10.2, 14.2, -9.8, YR + 0.3, YR + 1.1, C.dark, M.metal); B(-14.2, 7.8, 14.2, 8.2, YR + 0.3, YR + 1.1, C.dark, M.metal);
    B(-14.2, -9.8, -13.8, 7.8, YR + 0.3, YR + 1.1, C.dark, M.metal); B(13.8, -9.8, 14.2, 7.8, YR + 0.3, YR + 1.1, C.dark, M.metal);
    for (const [x, z] of [[-10, -6], [-10, -3], [-6, -6], [8, -6], [8, 3], [11, 3]]) acUnit(x, z, YR + 0.3);
    D(-2, -4, 2, 0, YR + 0.3, YR + 2.4, C.wall2, M.concrete); D(-2.2, -4.2, 2.2, 0.2, YR + 2.4, YR + 2.55, C.dark, M.metal);
    // Fassade: Vordach, Firmenschild, Lisenen, Leuchten, Fallrohre
    D(-4.6, 8.0, 4.6, 11.2, 3.2, 3.5, C.dark, M.metal); for (const x of [-4.3, 4.1]) B(x, 10.85, x + 0.22, 11.07, 0, 3.2, C.steel, M.metal);
    D(-4.6, 11.15, 4.6, 11.25, 3.5, 4.4, C.cB, M.paint); plaque('NOVATEK', 'x', 11.25, 1, 0, 4.25, 0.1, null, C.white);
    for (let x = -13.5; x <= 13.6; x += 3.0) if (Math.abs(x) > 4.5) D(x - 0.15, 8.0, x + 0.15, 8.22, 0, YR + 1.0, C.wallD, M.concrete);
    D(-14.1, 8.0, 14.1, 8.25, H1 - 0.05, Y2 + 0.1, C.wallD, M.concrete);
    for (const x of [-11, -7, 7, 11]) wlamp(x, 8.0, 3.0, 0, 1);
    glaze('x', 8.0, 1, -3.7, 3.7, Y2 + 0.3, Y2 + 3.0, 1.85);

    // ================================================================ Einrichtung Erdgeschoss
    // --- Empfangshalle (Zone 1)
    room(-3.92, 1.08, 3.92, 7.68, Y1, H1 - Y1, { fl: 'tile', flc: C.tileW, ts: 1.0, gap: { s: [[-1.0, 1.0]], e: [[3.2, 5.2]] }, lampK: 'panel', lamps: [[-3.3, 1.8], [3.3, 1.8], [-3.4, 7.2], [3.4, 7.2]], cor: false });
    B(-2.4, 2.0, 2.4, 2.7, Y1, Y1 + 1.1, C.woodD, M.wood); B(-2.4, 2.7, -1.7, 3.4, Y1, Y1 + 1.1, C.woodD, M.wood); B(1.7, 2.7, 2.4, 3.4, Y1, Y1 + 1.1, C.woodD, M.wood);
    D(-2.45, 1.95, 2.45, 2.75, Y1 + 1.1, Y1 + 1.15, C.white, M.tiles); for (const x of [-1.0, 0.8]) Q('fu:computerScreen', x, 2.25, Math.PI, 0.36, { y: Y1 + 1.15 });
    D(-2.4, 2.66, 2.4, 2.71, Y1 + 0.2, Y1 + 0.9, C.cB, M.paint);
    fq('x', 1.08, 1, -3.0, 3.0, 0, 0.04, Y1 + 1.4, Y1 + 3.2, C.wallD, M.concrete); plaque('NOVATEK', 'x', 1.12, 1, 0, Y1 + 2.65, 0.08, null, C.white);
    for (const x of [-3.4, 3.4]) { fq('x', 1.08, 1, x - 0.5, x + 0.5, 0, 0.03, Y1, Y1 + 2.3, C.steel, M.metal); fq('x', 1.08, 1, x - 0.01, x + 0.01, 0.03, 0.035, Y1, Y1 + 2.3, C.dark, M.metal); fq('x', 1.08, 1, x - 0.1, x + 0.1, 0, 0.04, Y1 + 2.4, Y1 + 2.55, C.ledG, M.lamp); }
    for (const [x, z, r] of [[-3.0, 5.2, Math.PI / 2], [-3.0, 3.6, Math.PI / 2]]) { H(x - 0.5, z - 0.75, x + 0.5, z + 0.75, Y1, Y1 + 0.8, C.fabric, M.plain); Q('fu:loungeSofa', x, z, r, [1.5, 0.8, 0.95], { y: Y1 }); }
    H(-2.1, 4.0, -1.3, 4.8, Y1, Y1 + 0.42, C.glassL, M.glass); Q('fu:tableCoffee', -1.7, 4.4, 0, [0.8, 0.42, 0.8], { y: Y1 }); clut(-2.0, 4.1, -1.4, 4.7, Y1 + 0.43, 3);
    for (const [x, z] of [[-3.5, 7.2], [3.5, 7.2], [3.5, 1.5]]) Q('fu:pottedPlant', x, z, 0, 1.3, { y: Y1 });
    fq('z', 3.92, -1, 6.0, 7.4, 0, 0.06, Y1 + 1.3, Y1 + 2.1, C.dark, M.metal); fq('z', 3.92, -1, 6.08, 7.32, 0.06, 0.065, Y1 + 1.38, Y1 + 2.02, C.screenL, M.lamp);
    // --- Sicherheitsschleuse (Zone 2)
    room(4.08, 1.08, 8.92, 7.68, Y1, H1 - Y1, { fl: 'tile', flc: C.tileD, ts: 0.6, gap: { w: [[3.2, 5.2]], n: [[7.0, 8.0]] }, lampK: 'panel', lamps: [[5.5, 3.5], [7.8, 3.5], [6.5, 6.5]] });
    for (const z of [1.1, 2.3, 3.5, 4.7]) { B(6.48, z, 6.72, z + 0.4, Y1, Y1 + 1.0, C.steel, M.metal); D(6.46, z + 0.05, 6.74, z + 0.35, Y1 + 0.9, Y1 + 0.95, C.ledG, M.lamp); D(6.55, z + 0.4, 6.65, z + 0.75, Y1 + 0.85, Y1 + 0.9, C.dark, M.metal); }
    B(6.55, 5.1, 6.65, 7.68, Y1, Y1 + 2.4, C.glass, M.glass); D(6.5, 5.1, 6.7, 7.68, Y1 + 2.4, Y1 + 2.5, C.steel, M.metal);
    B(4.6, 6.3, 6.2, 7.3, Y1, Y1 + 1.4, C.steel, M.metal); D(4.4, 6.55, 6.4, 7.05, Y1 + 0.75, Y1 + 0.8, C.blk, M.plain); D(4.9, 6.25, 5.9, 6.3, Y1 + 0.3, Y1 + 1.0, C.dark, M.metal); // Röntgengerät
    for (const z of [5.3, 6.1]) D(5.0, z, 5.12, z + 0.12, Y1, Y1 + 2.1, C.steel, M.metal); D(5.0, 5.3, 5.12, 6.22, Y1 + 2.1, Y1 + 2.2, C.steel, M.metal); // Detektorbogen
    B(7.3, 5.6, 7.4, 7.68, Y1, Y1 + 1.1, C.wallD, M.concrete); B(7.3, 5.6, 8.92, 5.7, Y1, Y1 + 1.1, C.wallD, M.concrete);
    D(7.3, 5.6, 7.4, 7.68, Y1 + 1.1, Y1 + 2.5, C.glassL, M.glass); D(7.3, 5.6, 8.92, 5.7, Y1 + 1.1, Y1 + 2.5, C.glassL, M.glass);
    cab('x', -1, 8.1, 7.3, 1.4, 0.6, 0.76, Y1, C.wallD, { n: 2, top: C.dark }); for (const x of [7.7, 8.5]) Q('fu:computerScreen', x, 7.4, Math.PI, 0.34, { y: Y1 + 0.78 });
    plaque('SICHERHEIT', 'x', 1.08, 1, 5.2, Y1 + 2.7, 0.045, C.dark, C.yel); plaque('FLUR', 'x', 1.08, 1, 7.5, Y1 + 2.65, 0.04, C.green, C.white);
    // --- Flur Ost (Zone 3)
    room(4.08, -0.92, 13.68, 0.92, Y1, H1 - Y1, { fl: 'carpet', flc: C.carpetB, gap: { s: [[7.0, 8.0], [10.4, 11.4]], n: [[11.2, 12.2]] }, lampK: 'panel', lamps: [[6, 0], [9, 0], [12, 0]] });
    tape(4.2, -0.15, 13.5, 0.15, Y1, C.carpet); ext(13.4, 0.7, Y1); plaque('ARCHIV', 'x', -0.92, -1, 11.7, Y1 + 2.65, 0.04, C.dark, C.white); plaque('POST', 'x', 0.92, -1, 10.9, Y1 + 2.65, 0.04, C.dark, C.white);
    pic('x', -0.92, -1, 5.0, 6.6, Y1 + 1.2, Y1 + 2.0); pic('x', -0.92, -1, 7.6, 9.2, Y1 + 1.2, Y1 + 2.0);
    // --- Archiv (Zone 4): zwei durchgehende Regalreihen
    room(9.08, -9.68, 13.68, -1.08, Y1, H1 - Y1, { fl: 'conc', flc: C.floor, gap: { s: [[11.2, 12.2]], w: [[-8.6, -7.6]] }, lampK: 'tube', lamps: [[9.6, -4.5], [11.3, -4.5], [13.1, -4.5], [11.3, -8.5]] });
    for (const x0 of [10.0, 12.0]) {
      B(x0, -7.2, x0 + 0.6, -2.2, Y1, Y1 + 2.6, C.steel, M.metal);
      for (const s of [-1, 1]) { const xf = s < 0 ? x0 : x0 + 0.6; for (const y of [0.4, 1.0, 1.6, 2.2]) for (let z = -7.1; z < -2.3; z += 0.11) if (rr(0, 1) < 0.85) fq('z', xf, s, z, z + 0.08, 0, rr(0.2, 0.3), Y1 + y, Y1 + y + rr(0.3, 0.34), pick([C.cR, C.cB, C.cY, C.cG, C.white, C.dark]), M.paint); }
    }
    D(13.1, -2.6, 13.6, -2.1, Y1, Y1 + 1.8, C.steel, M.metal); boxes3(9.6, -9.2, Y1, 3); boxes3(12.9, -1.6, Y1, 2); boxes3(9.5, -1.6, Y1, 2);
    // --- Großraumbüro (Zone 5)
    room(-5.92, -9.68, 8.92, -1.08, Y1, H1 - Y1, { fl: 'carpet', flc: C.carpet, gap: { e: [[-8.6, -7.6]], w: [[-7.4, -6.4]] }, lampK: 'panel', lamps: [[-3, -8], [1, -8], [5, -8], [-3, -4.5], [1, -4.5], [5, -4.5], [-3, -2], [5, -2]], vent: true });
    for (let x = -5.6; x < 8.8; x += 0.6) for (let z = -9.4; z < -1.1; z += 0.6) if (rr(0, 1) < 0.15) D(x, z, x + 0.6, z + 0.6, Y1 + 0.004, Y1 + 0.006, C.carpetB, M.plain);
    const desk = (x, z, s) => { // Schreibtisch mit Bildschirm, Stuhl und Kram; s = Blickrichtung (±1 in z)
      H(x - 0.75, z - 0.4, x + 0.75, z + 0.4, Y1, Y1 + 0.76, C.woodL, M.wood); Q('fu:table', x, z, 0, [1.5, 0.76, 0.8], { y: Y1 });
      Q('fu:computerScreen', x, z - s * 0.15, s > 0 ? 0 : Math.PI, 0.36, { y: Y1 + 0.76 }); Q('fu:chair', x, z + s * 0.75, s > 0 ? Math.PI : 0, 0.86, { y: Y1 });
      clut(x - 0.65, z - 0.3, x + 0.65, z + 0.3, Y1 + 0.76, 3);
    };
    // Trennwände (1,4 m) bilden zwei Gänge: Nordgang (Fenster) und Südgang, Insel in der Mitte
    for (const [x0, x1, z] of [[-4.4, 7.4, -6.6], [-4.4, 7.4, -3.7]]) { B(x0, z - 0.06, x1, z + 0.06, Y1, Y1 + 1.4, C.fabric, M.plain); D(x0 - 0.02, z - 0.08, x1 + 0.02, z + 0.08, Y1 + 1.38, Y1 + 1.44, C.steel, M.metal); }
    for (const x of [-3.6, -1.6, 0.4, 2.4, 4.4, 6.4]) { desk(x, -7.2, 1); desk(x, -4.3, 1); desk(x, -6.0, -1); desk(x, -3.1, -1); }
    for (const x of [-4.45, 7.4]) B(x - 0.06, -6.6, x + 0.06, -3.7, Y1, Y1 + 1.4, C.fabric, M.plain);
    cab('x', 1, 1.0, -9.35, 1.0, 0.65, 1.1, Y1, C.white, { n: 1, noH: true, m: M.metal }); D(0.6, -9.5, 1.4, -9.2, Y1 + 1.1, Y1 + 1.2, C.dark, M.metal); // Drucker
    fq('x', -1.08, -1, -3.0, -0.6, 0, 0.04, Y1 + 1.0, Y1 + 2.1, C.white, M.paint); for (let i = 0; i < 4; i++) fq('x', -1.08, -1, -2.8, -2.8 + rr(0.6, 1.8), 0.04, 0.045, Y1 + 1.8 - i * 0.2, Y1 + 1.83 - i * 0.2, pick([C.cB, C.red, C.dark]), M.paint);
    for (const [x, z] of [[-5.5, -9.3], [8.5, -1.5], [8.5, -5.2]]) Q('fu:pottedPlant', x, z, 0, 1.1, { y: Y1 });
    pipe('x', -5.9, 8.9, -5.15, H1 - 0.35, 0.08, C.yel);
    // --- Konferenzraum (Zone 6)
    room(-13.68, -9.68, -6.08, -4.08, Y1, H1 - Y1, { fl: 'parq', flc: C.woodF, gap: { e: [[-7.4, -6.4]], s: [[-8.4, -7.4]] }, lampK: 'hang', lampC: C.dark, lamps: [[-11.0, -6.9], [-8.6, -6.9]] });
    H(-12.4, -7.5, -7.4, -6.3, Y1, Y1 + 0.78, C.woodD, M.wood); Q('fu:table', -9.9, -6.9, 0, [5.0, 0.78, 1.2], { y: Y1 });
    for (const x of [-11.8, -10.6, -9.4, -8.2]) { Q('fu:chair', x, -7.85, 0, 0.88, { y: Y1 }); Q('fu:chair', x, -5.95, Math.PI, 0.88, { y: Y1 }); }
    clut(-12.2, -7.3, -7.6, -6.5, Y1 + 0.78, 8);
    fq('z', -13.68, 1, -8.2, -5.6, 0, 0.06, Y1 + 1.0, Y1 + 2.5, C.dark, M.metal); fq('z', -13.68, 1, -8.1, -5.7, 0.06, 0.065, Y1 + 1.08, Y1 + 2.42, C.screen, M.lamp);
    // --- Teeküche (Zone 7)
    room(-13.68, -3.92, -6.08, -1.08, Y1, H1 - Y1, { fl: 'tile', flc: C.tileF, ts: 0.4, gap: { n: [[-8.4, -7.4]], s: [[-7.2, -6.2]] }, lampK: 'panel', lamps: [[-10, -2.5]] });
    for (const [x, k] of [[-13.0, 2], [-12.1, 0], [-11.2, 1], [-10.3, 0]]) {
      if (k === 2) cab('x', 1, x, -3.6, 0.8, 0.62, 2.0, Y1, C.steel, { n: 1, dr: 1.2, m: M.metal });
      else cab('x', 1, x, -3.6, 0.9, 0.62, 0.9, Y1, C.white, { n: 1, dr: k ? 0 : 0.18, top: C.wallD });
    }
    wtile('x', -3.92, 1, -12.6, -9.8, Y1 + 0.95, 0.6, C.tileB); Q('fu:kitchenCoffeeMachine', -10.3, -3.6, 0, 0.42, { y: Y1 + 0.94 }); clut(-12.5, -3.85, -9.9, -3.35, Y1 + 0.94, 4);
    H(-9.0, -2.9, -7.6, -1.9, Y1, Y1 + 0.76, C.woodL, M.wood); Q('fu:tableRound', -8.3, -2.4, 0, [1.2, 0.76, 1.0], { y: Y1 }); Q('fu:chair', -9.2, -2.4, Math.PI / 2, 0.85, { y: Y1 }); Q('fu:chair', -7.4, -2.4, -Math.PI / 2, 0.85, { y: Y1 });
    Q('fu:trashcan', -6.5, -3.6, 0, 0.5, { y: Y1 });
    // --- Flur West (Zone 8) mit Blick in die Kantine
    room(-13.68, -0.92, -4.08, 0.92, Y1, H1 - Y1, { fl: 'carpet', flc: C.carpetB, gap: { n: [[-7.2, -6.2]], s: [[-10.8, -9.8]] }, lampK: 'panel', lamps: [[-12, 0], [-8.5, 0], [-5.5, 0]] });
    for (const x of [-3.4, -0.4, 2.6]) fakeDoor('z', -4.08, -1, x > 0 ? 0.0 : -0.5, x > 0 ? 0.8 : 0.3, Y1, 2.1, C.white);
    plaque('WC', 'z', -4.08, -1, 0.0, Y1 + 2.5, 0.05, C.dark, C.white); ext(-4.3, -0.7, Y1);
    plaque('TREPPE', 'x', 0.92, -1, -10.3, Y1 + 2.65, 0.04, C.green, C.white);
    room(-9.0, 1.08, -4.08, 7.68, Y1, H1 - Y1, { fl: 'tile', flc: C.tileF, ts: 0.5, lampK: 'panel', lamps: [[-6.5, 3], [-6.5, 6]], noOut: true });     // Kantine (hinter Glas)
    for (const z of [3.0, 5.4]) { H(-8.4, z - 0.4, -4.8, z + 0.4, Y1, Y1 + 0.76, C.woodL, M.wood); Q('fu:table', -6.6, z, 0, [3.6, 0.76, 0.8], { y: Y1 }); for (const x of [-7.8, -6.6, -5.4]) { Q('fu:chair', x, z - 0.75, 0, 0.85, { y: Y1 }); Q('fu:chair', x, z + 0.75, Math.PI, 0.85, { y: Y1 }); } clut(-8.2, z - 0.3, -5.0, z + 0.3, Y1 + 0.76, 4); }
    cab('z', -1, -4.4, 4.4, 3.0, 0.6, 0.95, Y1, C.steel, { n: 4, top: C.steel, m: M.metal });
    // --- Treppenhaus (Zone 9)
    room(-13.68, 1.08, -9.16, 7.68, Y1, H1 - Y1, { gap: { n: [[-10.8, -9.8]] }, lampK: 'tube', lamps: [[-11.4, 6.6]], noOut: true, sk: C.wallD });
    fq('z', -9.16, -1, 6.0, 7.2, 0, 0.25, YM + 0.8, YM + 1.6, C.red, M.paint); plaque('OG 1', 'z', -13.68, 1, 1.1, Y2 + 2.0, 0.06, C.green, C.white);
    for (const z of [2.0, 3.5, 5.0]) { D(-9.24, z, -9.18, z + 1.0, Y1 + 0.9 + (z - 1.6) * 0.47, Y1 + 0.96 + (z - 1.6) * 0.47, C.steel, M.metal); }

    // ================================================================ Einrichtung Obergeschoss
    // --- OG-Flur West (Zone 10)
    room(-13.68, -0.92, -4.08, 1.6, Y2, H2, { fl: 'carpet', flc: C.carpetB, gap: { n: [[-11.2, -10.2]], s: [[-13.68, -9.0]] }, lampK: 'panel', lamps: [[-11, 0], [-6.5, 0]] });
    cab('x', -1, -7.0, 0.75, 1.4, 0.32, 1.9, Y2, C.steel, { n: 4, m: M.metal }); cab('x', 1, -5.3, -0.7, 1.0, 0.6, 1.1, Y2, C.white, { n: 1, noH: true, m: M.metal });
    plaque('SERVER', 'x', -0.92, 1, -10.7, Y2 + 2.65, 0.045, C.dark, C.ledC); plaque('GESPERRT', 'z', -4.08, -1, 0.0, Y2 + 2.65, 0.04, C.red, C.white);
    // Meetingraum hinter Glas (Kulisse)
    room(-9.0, 1.08, -4.08, 7.68, Y2, H2, { fl: 'parq', flc: C.woodF2, lampK: 'hang', lamps: [[-6.5, 4.4]], noOut: true });
    H(-8.0, 3.8, -5.0, 5.0, Y2, Y2 + 0.78, C.woodD, M.wood); Q('fu:table', -6.5, 4.4, 0, [3.0, 0.78, 1.2], { y: Y2 }); for (const x of [-7.4, -6.5, -5.6]) { Q('fu:chair', x, 3.4, 0, 0.85, { y: Y2 }); Q('fu:chair', x, 5.4, Math.PI, 0.85, { y: Y2 }); }
    // --- Serverraum (Zone 11): Schlangenlinie durch zwei Rack-Reihen
    room(-13.68, -9.68, -1.08, -1.08, Y2, H2, { fl: 'tile', flc: C.tileW, ts: 0.6, gap: { s: [[-11.2, -10.2]], e: [[-8.8, -7.8]] }, lampK: 'tube', lamps: [[-8, -2], [-4, -2], [-11, -4.85], [-5, -4.85], [-10, -8.3], [-4, -8.3]], noOut: true });
    for (let x = -12.75; x <= -3.1; x += 0.62) serverRack(x, -3.3, 'x', Y2);
    for (let x = -11.1; x <= -1.4; x += 0.62) serverRack(x, -6.4, 'x', Y2);
    N(-13.05, -3.8, -2.8, -2.8, Y2, Y2 + H2); N(-11.4, -6.9, -1.08, -5.9, Y2, Y2 + H2);                     // Racks + Kabeltrassen bis zur Decke
    for (const z of [-3.3, -6.4]) { D(z === -3.3 ? -13.05 : -11.4, z - 0.25, z === -3.3 ? -2.8 : -1.08, z + 0.25, Y2 + 2.5, Y2 + 2.6, C.yel, M.metal); for (let k = 0; k < 6; k++) D(-13 + k * 2, z - 0.2, -12.4 + k * 2, z + 0.2, Y2 + 2.6, Y2 + 2.66, pick([C.cB, C.dark, C.red]), M.plain); }
    for (const [x, z] of [[-13.2, -9.2], [-13.2, -8.6]]) { D(x - 0.15, z - 0.15, x + 0.15, z + 0.15, Y2, Y2 + 1.4, C.red, M.paint); D(x - 0.05, z - 0.05, x + 0.05, z + 0.05, Y2 + 1.4, Y2 + 1.55, C.dark, M.metal); }
    cab('x', 1, -6.0, -9.25, 1.8, 0.8, 1.9, Y2, C.white, { n: 2, noH: true, m: M.metal, led: true }); cab('x', 1, -10.0, -9.25, 1.8, 0.8, 1.9, Y2, C.white, { n: 2, noH: true, m: M.metal, led: true });
    // --- Sicherheitszentrale (Zone 12)
    room(-0.92, -9.68, 6.92, -1.08, Y2, H2, { fl: 'carpet', flc: C.carpetB, gap: { w: [[-8.8, -7.8]], s: [[4.6, 5.6]] }, lampK: 'panel', lamps: [[1.5, -6], [4.5, -6], [3, -2.5]] });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const a = 0.6 + j * 1.0, y = Y2 + 0.9 + i * 0.62; fq('x', -9.68, 1, a, a + 0.92, 0, 0.06, y, y + 0.55, C.dark, M.metal); fq('x', -9.68, 1, a + 0.04, a + 0.88, 0.06, 0.065, y + 0.04, y + 0.51, pick([C.screen, C.screenL, C.screen]), M.lamp); }
    H(0.2, -8.6, 4.6, -7.8, Y2, Y2 + 0.76, C.wallD, M.metal); D(0.2, -8.6, 4.6, -7.8, Y2 + 0.72, Y2 + 0.78, C.dark, M.metal); for (const x of [0.8, 2.0, 3.2, 4.2]) { Q('fu:computerScreen', x, -8.3, Math.PI, 0.34, { y: Y2 + 0.78 }); Q('fu:chair', x, -7.2, Math.PI, 0.85, { y: Y2 }); }
    cab('z', -1, 6.62, -6.0, 2.4, 0.55, 2.0, Y2, C.cG, { n: 3, m: M.metal }); fq('z', 6.92, -1, -4.4, -2.4, 0, 0.03, Y2 + 1.0, Y2 + 2.2, C.plasY, M.paint);
    H(1.6, -5.4, 3.4, -4.2, Y2, Y2 + 0.8, C.woodL, M.wood); D(1.6, -5.4, 3.4, -4.2, Y2 + 0.76, Y2 + 0.8, C.woodL, M.wood); D(1.7, -5.3, 3.3, -4.3, Y2 + 0.8, Y2 + 0.805, C.plasG, M.paint); clut(1.8, -5.2, 3.2, -4.4, Y2 + 0.8, 4);
    // --- Galerie (Zone 13)
    room(-3.92, -0.92, 8.92, 7.68, Y2, H2, { fl: 'carpet', flc: C.carpetR, gap: { n: [[4.6, 5.6]], w: [[-0.55, 0.55]], e: [[3.0, 4.0]] }, lampK: 'panel', lamps: [[-2, 0], [6, 0], [6, 5], [-3.5, 7]], noOut: true });
    for (const [x, z, r] of [[6.5, 6.6, Math.PI], [7.8, 4.6, -Math.PI / 2]]) { H(x - 0.8, z - 0.5, x + 0.8, z + 0.5, Y2, Y2 + 0.8, C.fabric, M.plain); Q('fu:loungeSofa', x, z, r, [1.6, 0.8, 0.95], { y: Y2 }); }
    H(5.8, 4.6, 6.8, 5.6, Y2, Y2 + 0.42, C.woodD, M.wood); Q('fu:tableCoffee', 6.3, 5.1, 0, [1.0, 0.42, 1.0], { y: Y2 });
    for (const [x, z] of [[-3.5, 1.9], [3.6, 1.9], [8.5, -0.5], [8.5, 7.2]]) Q('fu:pottedPlant', x, z, 0, 1.2, { y: Y2 });
    cab('x', 1, 1.0, -0.65, 2.0, 0.5, 1.0, Y2, C.woodD, { n: 3, top: C.white }); Q('fu:kitchenCoffeeMachine', 0.6, -0.65, 0, 0.42, { y: Y2 + 1.0 });
    pic('x', -0.92, -1, -3.2, -1.4, Y2 + 1.2, Y2 + 2.2); pic('z', 8.92, -1, 0.2, 2.2, Y2 + 1.2, Y2 + 2.2);
    // --- Chefbüro (Zone 14, Ziel)
    room(9.08, -0.92, 13.68, 7.68, Y2, H2, { fl: 'parq', flc: C.woodF2, gap: { w: [[3.0, 4.0]] }, lampK: 'hang', lampC: C.yel, lamps: [[11.4, 5.0], [11.4, 1.0]] });
    Q('fu:rugRectangle', 11.4, 4.6, 0, [3.6, 0.03, 4.0], { y: Y2 });
    H(10.2, 5.6, 12.8, 6.5, Y2, Y2 + 0.8, C.woodD, M.wood); Q('fu:table', 11.5, 6.05, 0, [2.6, 0.8, 0.9], { y: Y2 }); Q('fu:computerScreen', 11.2, 6.15, Math.PI, 0.38, { y: Y2 + 0.8 }); Q('fu:chairCushion', 11.5, 6.95, Math.PI, 0.95, { y: Y2 });
    clut(10.4, 5.7, 12.6, 6.4, Y2 + 0.8, 5);
    H(9.2, -0.8, 10.2, 1.4, Y2, Y2 + 0.8, C.fabric, M.plain); Q('fu:loungeSofa', 9.7, 0.3, Math.PI / 2, [2.2, 0.8, 1.0], { y: Y2 }); H(10.8, -0.1, 11.6, 0.7, Y2, Y2 + 0.42, C.woodD, M.wood); Q('fu:tableCoffee', 11.2, 0.3, 0, [0.8, 0.42, 0.8], { y: Y2 });
    for (const z of [-0.2, 1.6]) { H(13.15, z - 0.8, 13.68, z + 0.8, Y2, Y2 + 1.95, C.woodD, M.wood); Q('fu:bookcaseOpen', 13.42, z, -Math.PI / 2, [1.6, 1.95, 0.5], { y: Y2 }); }
    cab('x', -1, 12.6, 7.38, 1.6, 0.5, 1.0, Y2, C.woodD, { n: 2, top: C.woodD }); for (let x = 12.0; x < 13.3; x += 0.18) D(x, 7.2, x + 0.07, 7.27, Y2 + 1.0, Y2 + 1.3, pick([C.green, C.cO, C.glassL]), M.glass);
    Q('fu:pottedPlant', 9.5, 7.2, 0, 1.3, { y: Y2 }); pic('x', -0.92, 1, 10.0, 12.2, Y2 + 1.2, Y2 + 2.4, C.cY);

    // ================================================================ Wegpfeile
    arrow(0, 9.6, 0.04, 'n'); arrow(2.0, 4.2, Y1, 'e'); arrow(5.6, 3.1, Y1, 'e'); arrow(7.5, 2.2, Y1, 'n'); arrow(10.0, 0, Y1, 'e');
    arrow(11.3, -2.4, Y1, 'n'); arrow(10.6, -8.5, Y1, 'w'); arrow(5.0, -8.1, Y1, 'w'); arrow(-4.6, -8.1, Y1, 'w'); arrow(-7.9, -5.0, Y1, 's');
    arrow(-6.7, -1.6, Y1, 's'); arrow(-8.6, 0, Y1, 'w'); arrow(-10.1, 1.9, Y1, 's');
    arrow(-11.0, 0.0, Y2, 'e'); arrow(-6.0, -2.0, Y2, 'e'); arrow(-7.0, -4.85, Y2, 'w'); arrow(-6.0, -8.3, Y2, 'e'); arrow(3.0, -3.0, Y2, 'e'); arrow(6.4, 1.5, Y2, 'e');

    pad(0, 16.6, 0.04, 1.3, C.startO);
    pad(11.6, 3.8, Y2, 1.1, C.finG);
    const Z = (id, n, x0, x1, z0, z1, y0, y1) => ({ id, n, x0, x1, z0, z1, y0, y1 });
    const cqb = {
      id: 'cqb3', start: [0, 0.04, 16.6], startYaw: 0, finish: [11.6, Y2, 3.8], finishR: 1.6,
      zones: [
        Z(1, 'Empfangshalle', -3.92, 3.92, 1.08, 7.8, -1, 3), Z(2, 'Sicherheitsschleuse', 4.08, 8.92, 1.08, 7.68, -1, 3), Z(3, 'Flur Ost', 4.08, 13.68, -0.92, 0.92, -1, 3),
        Z(4, 'Archiv', 9.08, 13.68, -9.68, -1.08, -1, 3), Z(5, 'Großraumbüro', -5.92, 8.92, -9.68, -1.08, -1, 3), Z(6, 'Konferenzraum', -13.68, -6.08, -9.68, -4.08, -1, 3),
        Z(7, 'Teeküche', -13.68, -6.08, -3.92, -1.08, -1, 3), Z(8, 'Flur West', -13.68, -4.08, -0.92, 0.92, -1, 3), Z(9, 'Treppenhaus', -13.68, -9.16, 1.08, 7.68, -1, 3.2),
        Z(10, 'Obergeschoss', -13.68, -4.08, -0.92, 1.6, 3.2, 7), Z(11, 'Serverraum', -13.68, -1.08, -9.68, -1.08, 3.2, 7), Z(12, 'Sicherheitszentrale', -0.92, 6.92, -9.68, -1.08, 3.2, 7),
        Z(13, 'Galerie', -3.92, 8.92, -0.92, 7.68, 3.2, 7), Z(14, 'Chefbüro', 9.08, 13.68, -0.92, 7.68, 3.2, 7)
      ],
      route: [[0, 0.04, 8.6, 'Empfangshalle'], [3.9, Y1, 4.2, 'Sicherheitsschleuse'], [6.6, Y1, 3.1, 'Drehkreuz'], [7.5, Y1, 1.0, 'Flur Ost'], [11.7, Y1, -1.0, 'Archiv'],
        [11.3, Y1, -8.3, 'Archiv'], [9.0, Y1, -8.1, 'Großraumbüro'], [-6.0, Y1, -6.9, 'Konferenzraum'], [-7.9, Y1, -4.0, 'Teeküche'], [-6.7, Y1, -1.0, 'Flur West'],
        [-10.3, Y1, 1.0, 'Treppenhaus'], [-11.4, YM, 6.6, 'Zwischenpodest'], [-12.6, Y2, 0.9, 'Obergeschoss'], [-10.7, Y2, -1.0, 'Serverraum'], [-1.9, Y2, -2.0, 'Serverraum'],
        [-12.5, Y2, -4.85, 'Serverraum'], [-1.0, Y2, -8.3, 'Sicherheitszentrale'], [5.1, Y2, -1.0, 'Galerie'], [9.0, Y2, 3.5, 'Chefbüro']],
      targets: [
        // Vorplatz
        tg(-10.8, 0.03, 10.4, 0, 'h', 0, 16.6), tg(10.8, 0.03, 10.4, 0, 'h', 0, 16.6), tg(5.2, 0.03, 13.0, 0, 'c', 0, 16.6),
        // Empfangshalle
        tg(0.0, Y1, 3.0, 1, 'h', 0, 7.7, { armor: true }), tg(2.9, Y1, 6.6, 1, 'h', 0, 7.7, { move: { ax: 'z', amp: 0.9, spd: 1.8, ph: 0 } }), tg(-3.4, Y1, 6.2, 1, 'c', 0, 7.7),
        // Sicherheitsschleuse
        tg(8.5, Y1, 1.5, 2, 'h', 4, 4.2), tg(8.4, Y1, 4.4, 2, 'h', 4, 4.2, { ttl: 5.0 }), tg(4.6, Y1, 1.5, 2, 'c', 4, 4.2),
        // Flur Ost
        tg(13.2, Y1, 0.0, 3, 'h', 7.5, 1, { armor: true }),
        // Archiv
        tg(11.3, Y1, -6.9, 4, 'h', 11.7, -1), tg(13.2, Y1, -9.2, 4, 'h', 11.3, -8.3, { armor: true }), tg(9.5, Y1, -4.4, 4, 'h', 9.5, -8.3, { ttl: 5.0 }), tg(13.1, Y1, -3.2, 4, 'c', 11.7, -1),
        // Großraumbüro
        tg(2.4, Y1, -8.4, 5, 'h', 9, -8.1, { move: { ax: 'x', amp: 2.4, spd: 1.8, ph: 0 } }), tg(-5.4, Y1, -9.2, 5, 'h', 9, -8.1, { armor: true }), tg(-5.4, Y1, -5.1, 5, 'h', 8.3, -5.1, { ttl: 5.0 }),
        tg(-5.4, Y1, -1.6, 5, 'h', 8.3, -1.6), tg(8.3, Y1, -5.1, 5, 'c', -5.4, -5.1), tg(4.0, Y1, -2.2, 5, 'h', 8.3, -2.2, { move: { ax: 'x', amp: 1.8, spd: 2.0, ph: 1.2 } }),
        // Konferenzraum
        tg(-13.1, Y1, -9.1, 6, 'h', -6, -6.9), tg(-13.1, Y1, -4.6, 6, 'h', -6, -6.9, { armor: true }), tg(-9.8, Y1, -8.6, 6, 'c', -6, -6.9),
        // Teeküche
        tg(-13.1, Y1, -1.6, 7, 'h', -7.9, -4), tg(-10.0, Y1, -1.6, 7, 'c', -7.9, -4),
        // Flur West + Kantine hinter Glas
        tg(-4.6, Y1, 0.0, 8, 'h', -6.7, -1), tg(-8.4, Y1, 0.55, 8, 'h', -4.6, -0.6), tg(-13.1, Y1, 0.0, 8, 'h', -6.7, 0),
        // Treppenhaus
        tg(-12.6, YM, 7.2, 9, 'h', -10.1, 2.0, { ttl: 5.5 }),
        // OG-Flur
        tg(-4.6, Y2, 0.4, 10, 'h', -12.6, 1.0, { armor: true }),
        // Serverraum
        tg(-7.0, Y2, -1.95, 11, 'h', -10.7, -1.6, { move: { ax: 'x', amp: 2.6, spd: 1.8, ph: 0 } }), tg(-1.6, Y2, -4.6, 11, 'h', -6, -2, { armor: true }),
        tg(-13.1, Y2, -5.0, 11, 'h', -4, -5, { ttl: 5.0 }), tg(-9.5, Y2, -4.6, 11, 'c', -1.9, -4.9), tg(-12.9, Y2, -8.6, 11, 'h', -12.5, -4.85),
        tg(-1.6, Y2, -9.2, 11, 'h', -12.5, -8.4), tg(-7.0, Y2, -8.0, 11, 'h', -12.5, -8.0, { move: { ax: 'x', amp: 1.6, spd: 2.2, ph: 0.6 } }),
        // Sicherheitszentrale
        tg(6.4, Y2, -9.2, 12, 'h', -1, -8.3, { armor: true }), tg(6.4, Y2, -1.6, 12, 'h', -1, -8.3), tg(4.0, Y2, -4.8, 12, 'h', -1, -8.3, { move: { ax: 'z', amp: 1.2, spd: 1.9, ph: 0.4 } }), tg(0.0, Y2, -1.6, 12, 'c', -1, -8.3),
        // Galerie
        tg(-3.4, Y2, 7.1, 13, 'h', 5.1, -0.6), tg(8.4, Y2, 7.2, 13, 'h', 5.1, -0.6, { ttl: 5.0 }), tg(-3.4, Y2, -0.4, 13, 'h', 5.1, -0.6), tg(0.0, Y2, 7.2, 13, 'c', 5.1, -0.6),
        // Chefbüro
        tg(13.2, Y2, 5.2, 14, 'h', 9, 3.5, { armor: true }), tg(13.2, Y2, 2.6, 14, 'h', 9, 3.5), tg(10.4, Y2, 2.2, 14, 'c', 9, 3.5)
      ]
    };
    const spawns = [[0, 1, 16.6], [-3, 1, 16.6], [3, 1, 16.6]];
    return { HX, HZ, spawns, items: [], cqb,
      env: { sun: [-0.38, 0.7, -0.48], sunCol: [3.0, 2.95, 2.75], ambT: [0.36, 0.41, 0.5], ambB: [0.24, 0.24, 0.24], fog: [0.76, 0.79, 0.83], fogD: 0.007, skyZ: [0.34, 0.48, 0.72], skyH: [0.82, 0.84, 0.86], sunC: [0.98, 0.94, 0.84], clouds: 0.68 } };
  }

  // ------------------------------------------------ CQB Level 4: Industrie-Festung (Experte)
  // Route: Zufahrt (Kontrollposten) → Containerhof → Laderampe → Lagerhalle (Serpentine durch drei Hochregalreihen) → Werkstatt
  //        → Maschinenhalle → Treppe auf den Laufsteg → Kontrollraum → Leitstand-Büro (Ziel)
  function buildCqb4(K) {
    const { B, D, Q } = K, T = cqbKit(K, 404);
    const { C, M, R, rr, dk, N, H, W, fq, pick, plaque, wall, slab, stair, railing, glaze, fakeWin, fakeDoor, blockBld, room, cab, clut, pic, clock, ext, wtile, pipe, vpipe, arrow, tape,
      barrier, tapeLine, bin, bollard, manhole, rollDoor, wlamp, roadLamp, mast, crate, boxes3, barrel, pallets, jersey, sandbags, contM, car, acUnit, forklift, rack, khouse, tree, pad, tg, oct } = T;
    const HX = 34, HZ = 34, Y1 = 0.06, HH = 8.4, H1 = 3.8, Y2 = 4.05, H2 = 3.0, DK = 1.15;
    const WI = { y0: 1.0, y1: 2.3, gl: 1 }, DR = { y0: 0, y1: 2.3 };

    // ================================================================ Boden, Zufahrt, Absperrung, Kulisse
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.asph, M.asphalt);
    D(-190, -170, 190, 170, -1.3, -0.05, C.asph, M.asphalt);
    B(-HX - 1, -HZ - 1, HX + 1, -HZ, 0, 6, C.wall2, M.concrete); B(-HX - 1, HZ, HX + 1, HZ + 1, 0, 6, C.wall2, M.concrete);
    B(-HX - 1, -HZ, -HX, HZ, 0, 6, C.wall2, M.concrete); B(HX, -HZ, HX + 1, HZ, 0, 6, C.wall2, M.concrete);
    for (let i = 0; i < 26; i++) { const x = rr(-32, 32), z = rr(-30, 30); D(x, z, x + rr(1.0, 2.6), z + rr(0.7, 1.8), 0, 0.012, C.asph2, M.asphalt); }
    D(-16, 6, 16, 14, 0, 0.02, C.pad, M.concrete);
    for (let x = -15; x < 16; x += 2) D(x - 0.01, 6, x + 0.01, 14, 0.02, 0.026, dk(C.pad, 0.8), M.concrete);
    for (const [x, z, w, d] of [[9, 10.5, 2.4, 1.4], [6, 12.6, 1.4, 0.8], [-6, 18, 2.2, 1.2], [5, 20, 1.8, 1.0]]) D(x, z, x + w, z + d, 0.02, 0.03, C.pud, M.glass);
    for (const [x, z, w, d] of [[12, 12.8, 1.5, 0.9], [7, 9.6, 1.3, 0.8], [-3, 17, 1.4, 1.0]]) D(x, z, x + w, z + d, 0.02, 0.028, C.oil, M.asphalt);
    for (let z = 15; z < 27; z += 3) D(-0.1, z, 0.1, z + 1.6, 0.0, 0.014, C.yel, M.paint);
    // Zaun mit Stacheldraht (fest + unsichtbar verlängert), offenes Tor, Kontrollhäuschen, Schranke
    const mesh = (ax, c, a0, a1) => {
      ab2(B, ax, a0, a1, c - 0.05, c + 0.05, 0, 3.0, C.mesh, M.metal); boxes[boxes.length - 1].nd = 1;
      for (let a = a0; a <= a1 + 0.01; a += 2.5) ab2(D, ax, Math.min(a, a1) - 0.06, Math.min(a, a1) + 0.06, c - 0.06, c + 0.06, 0, 3.5, C.metal, M.metal);
      for (const y of [0.1, 1.5, 2.95]) ab2(D, ax, a0, a1, c - 0.04, c + 0.04, y, y + 0.05, C.metal, M.metal);
      for (let a = a0 + 0.12; a < a1; a += 0.25) ab2(D, ax, a - 0.006, a + 0.006, c - 0.02, c + 0.02, 0.1, 2.95, C.mesh, M.metal);
      for (const y of [3.15, 3.3, 3.45]) ab2(D, ax, a0, a1, c + 0.1 - 0.012, c + 0.1 + 0.012, y, y + 0.02, C.dark, M.metal);
      ab2(W, ax, a0, a1, c - 0.06, c + 0.06, 3.0, 12);
    };
    function ab2(f, ax, a0, a1, v0, v1, y0, y1, c, m) { return ax === 'x' ? f(a0, v0, a1, v1, y0, y1, c, m) : f(v0, a0, v1, a1, y0, y1, c, m); }
    mesh('x', 14, -16, -2.2); mesh('x', 14, 2.2, 16); mesh('z', -16.2, 6, 14); mesh('z', 16.2, 6, 14);
    D(2.2, 14.0, 2.3, 16.4, 0, 2.9, C.mesh, M.metal); D(-2.3, 14.0, -2.2, 16.4, 0, 2.9, C.mesh, M.metal);              // Torflügel (offen)
    B(3.2, 14.4, 5.6, 16.4, 0, 2.6, C.white, M.metal); D(3.15, 14.35, 5.65, 16.45, 2.6, 2.75, C.dark, M.metal);
    fq('x', 16.4, 1, 3.5, 5.3, 0, 0.03, 1.1, 2.1, C.glass, M.glass); fq('z', 3.2, -1, 14.7, 16.1, 0, 0.03, 1.1, 2.1, C.glass, M.glass);
    D(-2.75, 14.3, -2.45, 14.6, 0, 1.1, C.dark, M.metal); D(-2.68, 14.38, -2.52, 14.52, 1.1, 5.0, C.red, M.paint); for (let y = 1.6; y < 5; y += 0.8) D(-2.69, 14.37, -2.51, 14.53, y, y + 0.4, C.white, M.paint);
    sandbags(-7.2, 15.0, -4.6, 15.6, 0, 1.05); sandbags(-7.8, 15.0, -7.2, 16.8, 0, 1.05);
    // Straße davor mit Polizei, gepanzertem Lkw, Absperrung
    W(-16.3, 14, -16.1, 27, 0, 12); W(16.1, 14, 16.3, 27, 0, 12); barrier('x', 26.5, -16, 16, 12);
    barrier('z', -16.2, 14.3, 26.4); barrier('z', 16.2, 14.3, 26.4);
    car('kk:car_police', -9.5, 22.5, 0.4, 2.0, 4.5, C.white); car('kk:car_police', 9.8, 22.0, -0.35, 2.0, 4.5, C.white);
    car('zv:Vehicle_Truck', -21, 20, 0, 2.5, 7.0, C.dark); car('zv:Vehicle_Pickup', 21, 19, Math.PI, 2.1, 4.9, C.cG);
    roadLamp(-12, 16.6, Math.PI / 2); roadLamp(12, 16.6, -Math.PI / 2);
    Q('zk:TrafficBarrier_1', -4.5, 19.5, 0, [2.0, 1.0, 0.5]); Q('zk:TrafficBarrier_1', 4.5, 19.5, 0, [2.0, 1.0, 0.5]);
    for (const x of [-13, -11, 11, 13]) Q('zk:TrafficCone_1', x, 25.6, 0, 0.7);
    // Kulisse: Nachbarhallen, Wasserturm, Schornstein, Strommasten
    blockBld(-34, -22, -19, 4, 10, C.shed, { faces: ['e'], fh: 3.4, lit: 0.08, parapet: false, m: M.roof });
    blockBld(19, -22, 34, 4, 9, C.shed, { faces: ['w'], fh: 3.4, lit: 0.08, parapet: false, m: M.roof });
    H(-24, -28, -20, -24, 0, 14, C.metal, M.metal); Q('zk:WaterTower', -22, -26, 0.3, 16, { org: true });
    for (const [x0, z0] of oct(1.4)) D(24 - x0, -26 - z0, 24 + x0, -26 + z0, 0, 22, C.brick2, M.brick);
    for (const z of [-30, -18, -6]) { D(-30.2, z - 0.2, -29.8, z + 0.2, 0, 12, C.woodD, M.wood); D(-31.2, z - 0.1, -28.8, z + 0.1, 11.2, 11.4, C.woodD, M.wood); }

    // ================================================================ Containerhof (Zone 1) und Laderampe (Zone 2)
    // Containerwand West (zweistöckig + unsichtbar verlängert) und Querriegel hinter dem Tor
    for (const [x, ax] of [[-13, 'x'], [-7, 'x'], [-1, 'x']]) { contM(x, 11.6, ax, x === -7, 0); contM(x, 11.6, ax, x !== -7, 2.6); }
    contM(3.0, 9.0, 'z', false, 0); contM(3.0, 9.0, 'z', true, 2.6);
    W(-16, 10.38, 1.78, 12.82, 5.2, 12); W(1.78, 6, 4.22, 12.0, 5.2, 12);
    plaque('WERK 4', 'x', 12.84, 1, -7.0, 2.2, 0.12, null, C.white);
    // Laderampe mit Treppe, Puffern und Kantenschutz
    B(6.0, 6.0, 15.7, 8.6, 0, DK, C.wall, M.concrete); D(5.98, 8.58, 15.72, 8.66, DK - 0.12, DK, C.yel, M.paint);
    for (let x = 6.2; x < 15.6; x += 0.8) D(x, 8.6, x + 0.4, 8.64, DK - 0.12, DK, C.blk, M.paint);
    for (const x of [7.2, 10.2, 13.2]) { D(x - 0.25, 8.6, x + 0.25, 8.85, 0.25, 0.85, C.blk, M.plain); }
    stair(6.4, 8.6, 8.0, 10.9, 0, DK, 'n', 5, C.wall2, M.concrete, { railL: true, railR: true, nose: C.yel });
    railing('z', 15.66, 6.0, 8.6, DK, 1.05, C.yel);
    // Hofinhalt: Paletten, Fässer, Kisten, Gabelstapler, Sandsackstellung, Kabeltrommeln
    forklift(12.0, 11.2, 'x', 1, true, 0.02); pallets(8.8, 13.3, 4, true); pallets(15.0, 9.6, 2, true);
    for (const [x, z] of [[15.2, 12.0], [15.3, 11.3], [14.6, 11.7]]) barrel(x, z, 0.02);
    crate(14.6, 13.2, 1.2, 1.2, 1.2, 0.02); crate(14.6, 13.2, 1.0, 1.0, 0.9, 1.22, C.woodD);
    sandbags(9.4, 9.6, 11.2, 10.1, 0.02, 1.1);
    for (const x of [8, 12]) wlamp(x, 6.0, 4.6, 0, 1);

    // ================================================================ Hallen (x −16..16, z −14..6)
    B(-16, -14, 16, 6, 0, Y1, C.floor, M.concrete);
    const shell = (ax, c0, c1, a0, a1, ops) => wall(ax, c0, c1, a0, a1, 0, HH, ops, C.shed, M.roof, { band: [{ s: c0 < -13 || c1 < -13 ? -1 : 1, c: C.wall2, h: 1.0, m: M.concrete }], fr: C.dark, dc: C.dark });
    // Außenhülle (Wellblech, Sockel)
    shell('x', 5.7, 6, -16, 16, [{ a: 8.0, b: 11.0, y0: 0, y1: 4.2, bare: 1 }]);
    shell('x', -14, -13.7, -16, 16, []);
    shell('z', -16, -15.7, -13.7, 5.7, []);
    shell('z', 15.7, 16, -13.7, 5.7, []);
    B(8.0, 5.7, 11.0, 6.0, 0, DK, C.wall, M.concrete);
    for (const [a, b] of [[2.6, 7.2], [11.8, 15.2]]) rollDoor('x', 6.0, 1, a, b, DK, DK + 3.6);
    D(7.8, 5.7, 11.2, 6.3, 4.2, 4.65, C.steel, M.metal);
    for (let x = -15.5; x < 16; x += 2.5) D(x - 0.08, 6.0, x + 0.08, 6.12, 0, HH, C.dark, M.metal);
    for (let y = 1.6; y < HH; y += 0.45) D(-16, 6.0, 16, 6.04, y, y + 0.05, dk(C.shed, 0.8), M.roof);
    glaze('x', 6.0, 1, -15.4, 1.6, 5.4, 7.2, 2.4); glaze('x', 5.7, -1, -15.4, 1.6, 5.4, 7.2, 2.4);
    plaque('LAGER', 'x', 6.12, 1, 9.5, 6.8, 0.12, C.dark, C.yel);
    // Dach (fest) mit Bindern, Oberlichtern, Lüftern
    B(-16.2, -14.2, 16.2, 6.2, HH, HH + 0.3, C.roof, M.roof);
    for (let x = -14; x < 16; x += 4) { D(x - 0.15, -13.7, x + 0.15, 5.7, HH - 0.55, HH, C.metal, M.metal); for (let z = -13; z < 5.5; z += 2) D(x - 0.04, z, x + 0.04, z + 1.4, HH - 1.3, HH - 0.55, C.metal, M.metal); }
    for (const [x0, x1] of [[-12, -8], [-4, 0], [5, 9], [11, 15]]) D(x0, -9, x1, 1, HH + 0.3, HH + 0.9, C.glassL, M.glass);
    for (const x of [-10, -2, 7, 13]) { D(x - 0.4, -12, x + 0.4, -11.2, HH + 0.3, HH + 1.2, C.steel, M.metal); }
    // Innenwände
    wall('z', 1.85, 2.15, -13.7, 5.7, 0, HH, [{ a: -12.6, b: -11.4, ...DR, lf: { h: 0, s: -1 } }, { a: -4.8, b: 3.0, y0: 3.4, y1: 5.2, gl: 1 }], C.wall2, M.concrete);   // Lager | Werkstatt & Maschinenhalle
    wall('x', -6.16, -5.84, -15.7, 1.85, 0, HH, [{ a: -3.0, b: -1.8, ...DR, lf: { h: 1, s: 1 } }, { a: -12.6, b: -11.6, y0: Y2, y1: Y2 + 2.2, door: 1, lf: { h: 0, s: -1 } }, { a: -9.4, b: -6.6, y0: Y2 + 0.95, y1: Y2 + 2.2, gl: 1 }], C.wall2, M.concrete); // Werkstatt/Büro | Maschinenhalle
    wall('z', -6.16, -5.84, -13.7, -6.16, 0, HH, [], C.wall2, M.concrete);                                                // Umkleide/Büro | Werkstatt
    slab(-15.7, -13.7, 1.85, -6.16, H1, Y2, [], C.floor, M.concrete);                                                         // Decke Werkstatt/Umkleide = Boden Büro
    slab(-15.7, -13.7, 1.85, -6.16, Y2 + H2, Y2 + H2 + 0.25, [], C.floor, M.concrete);
    wall('z', -6.16, -5.84, -13.7, -6.16, Y2, H2, [], C.plasW, M.plaster);

    // ================================================================ Lagerhalle: drei Hochregalreihen (Serpentine)
    room(2.15, -13.7, 15.7, 5.7, Y1, HH - Y1, { gap: { w: [[-12.6, -11.4]], s: [[8.0, 11.0]] }, cor: false, noOut: true, noSw: true, noSmoke: true, lampK: 'hang', lampC: C.steel, lamps: [[5, 3.8], [12, 3.8], [6, -1], [12, -1], [5, -6], [11, -6], [6, -11.5], [12, -11.5]] });
    stair(8.0, 4.2, 11.0, 5.7, Y1, DK, 's', 5, C.wall2, M.concrete, { railL: true, railR: true, nose: C.yel });
    const full = (i, l) => l < 2 || R() < 0.75;
    for (const [x0, x1, z0, z1] of [[2.15, 12.6, 1.0, 2.1], [5.2, 15.7, -4.0, -2.9], [2.15, 12.6, -9.0, -7.9]]) { rack(x0, x1, z0, z1, Y1, full, true); W(x0, z0, x1, z1, 5.4, HH); }
    for (const [x0, x1, z] of [[2.4, 15.5, 2.25], [2.4, 15.5, 0.85], [2.4, 15.5, -2.75], [2.4, 15.5, -4.15], [2.4, 15.5, -7.75], [2.4, 15.5, -9.15]]) tape(x0, z - 0.05, x1, z + 0.05, Y1, C.yel);
    forklift(13.6, -1.0, 'z', -1, true, Y1); pallets(4.0, 4.8, 3, false, Y1); boxes3(4.0, 4.8, Y1 + 0.42, 2);
    pallets(14.6, -6.2, 4, true, Y1); crate(9.0, -5.8, 1.2, 1.2, 1.15, Y1); crate(6.6, -12.4, 1.2, 1.2, 1.1, Y1); crate(6.6, -12.4, 0.9, 0.9, 0.8, Y1 + 1.1, C.woodD);
    for (const [x, z] of [[14.8, 4.8], [15.2, 4.2], [14.6, -12.8], [15.2, -12.4]]) barrel(x, z, Y1);
    for (const [x, z] of [[8.5, -11.2], [12.5, -1.0]]) { D(x - 0.15, z - 0.15, x + 0.15, z + 0.15, Y1, HH - 0.55, C.metal, M.metal); }
    plaque('A', 'x', 2.1, 1, 14.3, 4.7, 0.18, C.dark, C.yel); plaque('B', 'x', -2.9, 1, 3.6, 4.7, 0.18, C.dark, C.yel); plaque('C', 'x', -7.9, 1, 14.3, 4.7, 0.18, C.dark, C.yel);
    plaque('WERKSTATT', 'z', 2.15, 1, -12.0, 2.75, 0.04, C.dark, C.white);

    // ================================================================ Werkstatt (Zone 7)
    room(-5.84, -13.7, 1.85, -6.16, Y1, H1 - Y1, { fl: 'conc', flc: C.pad2, gap: { e: [[-12.6, -11.4]], s: [[-3.0, -1.8]] }, lampK: 'tube', lamps: [[-4, -12], [0, -12], [-4, -8], [0, -8]], noSmoke: true });
    for (const x of [-4.6, -2.4, -0.2]) { cab('x', 1, x, -13.3, 2.0, 0.8, 0.92, Y1, C.paintG, { n: 3, dr: 0.2, top: C.woodD, m: M.metal }); clut(x - 0.9, -13.6, x + 0.9, -13.0, Y1 + 0.96, 4); }
    fq('x', -13.7, 1, -5.6, 0.8, 0, 0.03, Y1 + 1.1, Y1 + 2.3, C.woodL, M.wood);
    for (let x = -5.4; x < 0.6; x += 0.28) fq('x', -13.7, 1, x, x + 0.05, 0.03, 0.06, Y1 + 1.3 + rr(0, 0.5), Y1 + 1.6 + rr(0.2, 0.6), pick([C.red, C.dark, C.steel, C.yel]), M.metal);
    cab('z', -1, 1.5, -9.2, 2.4, 0.6, 1.9, Y1, C.paintB, { n: 4, m: M.metal });
    B(-5.6, -9.4, -4.2, -8.0, Y1, Y1 + 1.6, C.mach, M.metal); D(-5.2, -9.0, -4.6, -8.4, Y1 + 1.6, Y1 + 2.2, C.dark, M.metal);   // Ständerbohrmaschine
    B(-2.2, -9.0, -0.8, -8.2, Y1, Y1 + 1.0, C.cB, M.metal); D(-2.0, -8.8, -1.0, -8.4, Y1 + 1.0, Y1 + 1.5, C.blk, M.plain);       // Kompressor
    for (const [x, z] of [[-5.3, -6.6], [-4.8, -6.6]]) { D(x - 0.15, z - 0.15, x + 0.15, z + 0.15, Y1, Y1 + 1.3, pick([C.green, C.cB]), M.metal); }
    pipe('x', -5.8, 1.8, -13.5, H1 - 0.3, 0.08, C.cR); vpipe(-5.6, -13.5, Y1, H1 - 0.3, 0.06, C.cR);
    plaque('MASCHINENHALLE', 'x', -6.16, -1, -2.4, Y1 + 2.75, 0.035, C.dark, C.yel);

    // ================================================================ Maschinenhalle (Zone 8) mit Laufsteg (Zone 9) und Kontrollraum (Zone 10)
    room(-15.7, -5.84, 1.85, 5.7, Y1, HH - Y1, { fl: 'conc', flc: C.floor, gap: { n: [[-3.0, -1.8]] }, cor: false, noOut: true, noSw: true, noSmoke: true, lampK: 'hang', lampC: C.steel, lamps: [[-12, 2], [-6, 2], [0, -2], [-6, -3]] });
    for (const [x0, x1, z] of [[-15.5, 1.6, -0.75], [-15.5, 1.6, 3.6]]) tape(x0, z - 0.05, x1, z + 0.05, Y1, C.yel);
    // CNC-Maschinen und Pressen (fest)
    const mach = (x, z, w, d, h, col, ax) => {
      B(x - w / 2, z - d / 2, x + w / 2, z + d / 2, Y1, Y1 + h, col, M.metal);
      D(x - w / 2 - 0.02, z - d / 2 - 0.02, x + w / 2 + 0.02, z + d / 2 + 0.02, Y1, Y1 + 0.15, C.dark, M.metal);
      D(x - w / 2 + 0.2, z + d / 2, x + w / 2 - 0.2, z + d / 2 + 0.02, Y1 + h * 0.4, Y1 + h * 0.85, C.glass, M.glass);
      D(x + w / 2 - 0.35, z + d / 2, x + w / 2 - 0.1, z + d / 2 + 0.05, Y1 + h * 0.5, Y1 + h * 0.7, C.dark, M.metal);
      D(x + w / 2 - 0.32, z + d / 2 + 0.05, x + w / 2 - 0.12, z + d / 2 + 0.06, Y1 + h * 0.62, Y1 + h * 0.68, C.ledG, M.lamp);
      D(x - w / 2, z - d / 2, x + w / 2, z - d / 2 + 0.1, Y1 + h, Y1 + h + 0.4, dk(col, 0.8), M.metal);
      D(x - 0.06, z - 0.06, x + 0.06, z + 0.06, Y1 + h, Y1 + h + 0.8, C.lampR, M.lamp);
    };
    mach(-12.6, -4.6, 2.6, 1.6, 2.1, C.mach); mach(-8.4, -4.6, 2.6, 1.6, 2.1, C.mach); mach(-0.6, 1.8, 2.2, 1.6, 2.0, C.cO);
    B(-4.4, -5.2, -3.0, -3.6, Y1, Y1 + 3.2, C.cB, M.metal); D(-4.5, -5.3, -2.9, -3.5, Y1 + 3.2, Y1 + 3.5, C.dark, M.metal); D(-4.2, -3.6, -3.2, -3.5, Y1 + 0.9, Y1 + 1.5, C.yel, M.paint); // Presse
    // Förderband (0,95 m) quer durch die Halle mit Ware
    B(-13.2, 0.4, -2.0, 1.3, Y1, Y1 + 0.95, C.dark, M.metal);
    for (let x = -13.0; x < -2.1; x += 0.4) D(x, 0.42, x + 0.3, 1.28, Y1 + 0.95, Y1 + 0.97, C.blk, M.plain);
    for (let x = -12.6; x < -2.4; x += rr(1.0, 1.8)) D(x, 0.55, x + 0.5, 1.15, Y1 + 0.97, Y1 + 1.35, C.card, M.plain);
    for (let x = -13; x < -2; x += 1.6) D(x, 0.35, x + 0.08, 1.35, Y1, Y1 + 0.95, C.steel, M.metal);
    // Rohrleitungen, Tanks, Schaltschränke
    for (const z of [-5.5, -5.3]) pipe('x', -15.6, 1.8, z, 6.5 + (z + 5.5) * 2, 0.1, z < -5.4 ? C.cO : C.steel);
    for (const [x0, z0] of oct(0.7)) B(-0.4 - x0, -4.2 - z0, -0.4 + x0, -4.2 + z0, Y1, Y1 + 3.6, C.tank, M.metal);
    for (let k = 0; k < 4; k++) cab('z', 1, -15.4, -2.8 + k * 0.85, 0.8, 0.5, 2.0, Y1, C.wallD, { n: 1, noH: true, m: M.metal, led: true });
    // Treppe auf den Laufsteg (an der Südwand, steigt nach Westen)
    stair(-4.0, 4.4, 1.6, 5.7, Y1, Y2, 'w', 20, C.steel, M.metal, { open: true, railL: true, nose: C.yel });
    // Laufsteg Süd und West (Gitterrost), Geländer
    B(-15.7, 4.4, -4.0, 5.7, Y2 - 0.12, Y2, C.steel, M.metal); B(-15.7, -1.0, -14.3, 4.4, Y2 - 0.12, Y2, C.steel, M.metal);
    for (let x = -15.6; x < -4.0; x += 0.25) D(x, 4.4, x + 0.02, 5.7, Y2, Y2 + 0.004, C.dark, M.metal);
    for (let z = -0.9; z < 4.4; z += 0.25) D(-15.7, z, -14.3, z + 0.02, Y2, Y2 + 0.004, C.dark, M.metal);
    railing('x', 4.44, -14.3, -4.0, Y2, 1.1, C.yel); railing('z', -14.34, -1.0, 4.4, Y2, 1.1, C.yel);
    W(-14.3, 4.38, -4.0, 4.5, Y2 + 1.1, HH); W(-14.4, -1.0, -14.3, 4.4, Y2 + 1.1, HH);
    for (const x of [-12, -8]) B(x - 0.1, 5.4, x + 0.1, 5.6, 0, Y2 - 0.12, C.dark, M.metal);
    B(-15.2, 1.6, -15.0, 1.8, 0, Y2 - 0.12, C.dark, M.metal);
    // Kontrollraum (aufgeständert, Glas zur Halle)
    B(-15.7, -5.84, -10.0, -1.0, Y2 - 0.25, Y2, C.floor, M.concrete);
    for (const [x, z] of [[-10.2, -1.2], [-10.2, -5.6]]) B(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, Y2 - 0.25, C.dark, M.metal);
    wall('z', -10.16, -9.84, -5.84, -1.0, Y2, H2, [{ a: -5.4, b: -1.4, y0: 1.0, y1: 2.4, gl: 1 }], C.wall, M.concrete, { fr: C.dark });
    wall('x', -1.16, -0.84, -15.7, -9.84, Y2, H2, [{ a: -15.6, b: -14.5, ...DR, lf: { h: 0, s: -1 } }, { a: -13.6, b: -10.4, y0: 1.0, y1: 2.4, gl: 1 }], C.wall, M.concrete, { fr: C.dark });
    B(-15.8, -5.9, -9.8, -0.8, Y2 + H2, Y2 + H2 + 0.25, C.roof, M.concrete); W(-15.8, -5.9, -9.8, -0.8, Y2 + H2 + 0.25, HH);
    room(-15.7, -5.84, -10.16, -1.16, Y2, H2, { fl: 'tile', flc: C.tileD, ts: 0.6, gap: { s: [[-15.6, -14.5]], n: [[-12.6, -11.6]] }, lampK: 'panel', lamps: [[-13, -3.5]] });
    H(-14.6, -3.3, -11.8, -2.5, Y2, Y2 + 0.9, C.wallD, M.metal); D(-14.6, -3.3, -11.8, -2.5, Y2 + 0.86, Y2 + 0.92, C.dark, M.metal);
    for (let x = -14.5; x < -12.2; x += 0.8) { D(x, -3.25, x + 0.6, -3.1, Y2 + 0.92, Y2 + 1.3, C.dark, M.metal); D(x + 0.04, -3.1, x + 0.56, -3.09, Y2 + 0.96, Y2 + 1.26, pick([C.screen, C.screenL]), M.lamp); for (let k = 0; k < 4; k++) D(x + 0.05 + k * 0.13, -2.9, x + 0.12 + k * 0.13, -2.8, Y2 + 0.92, Y2 + 0.95, pick([C.ledG, C.ledR, C.yel]), M.lamp); }
    for (const x of [-14.0, -12.6]) Q('fu:chair', x, -2.0, Math.PI, 0.85, { y: Y2 });
    cab('x', 1, -14.0, -5.55, 2.4, 0.5, 2.0, Y2, C.wallD, { n: 3, m: M.metal, led: true });
    plaque('LEITSTAND', 'x', -5.84, 1, -12.1, Y2 + 2.65, 0.04, C.dark, C.yel);

    // ================================================================ Leitstand-Büro über der Umkleide (Zone 11, Ziel)
    room(-15.7, -13.7, -6.16, -6.16, Y2, H2, { fl: 'carpet', flc: C.carpet, gap: { s: [[-12.6, -11.6]] }, lampK: 'panel', lamps: [[-13, -10], [-9, -10], [-9, -7.4]] });
    for (const [x, z] of [[-14.2, -11.8], [-9.6, -11.8]]) { H(x - 0.8, z - 0.45, x + 0.8, z + 0.45, Y2, Y2 + 0.76, C.woodL, M.wood); Q('fu:table', x, z, 0, [1.6, 0.76, 0.9], { y: Y2 }); Q('fu:computerScreen', x, z - 0.15, 0, 0.36, { y: Y2 + 0.76 }); Q('fu:chair', x, z + 0.75, Math.PI, 0.85, { y: Y2 }); clut(x - 0.7, z - 0.35, x + 0.7, z + 0.35, Y2 + 0.76, 4); }
    for (let k = 0; k < 5; k++) cab('z', -1, -6.46, -13.3 + k * 0.62, 0.6, 0.6, 1.35, Y2, C.steel, { n: 1, dr: [0.33, 0.66, 1.0], m: M.metal });
    B(-15.6, -9.2, -14.8, -8.4, Y2, Y2 + 1.1, C.dark, M.metal); D(-14.82, -9.0, -14.78, -8.6, Y2 + 0.4, Y2 + 0.8, C.steel, M.metal);   // Tresor
    H(-12.8, -9.6, -10.4, -8.2, Y2, Y2 + 0.85, C.woodD, M.wood); D(-12.8, -9.6, -10.4, -8.2, Y2 + 0.8, Y2 + 0.85, C.woodD, M.wood); D(-12.7, -9.5, -10.5, -8.3, Y2 + 0.85, Y2 + 0.855, C.plasG, M.paint); clut(-12.6, -9.4, -10.6, -8.4, Y2 + 0.85, 5);
    for (const [x, z] of [[-7.4, -7.0], [-7.0, -7.0]]) crate(x, z, 0.5, 0.9, 0.45, Y2, C.cG);
    fq('x', -13.7, 1, -12.6, -9.6, 0, 0.03, Y2 + 1.0, Y2 + 2.2, C.plasY, M.paint); for (let i = 0; i < 9; i++) fq('x', -13.7, 1, -12.4 + rr(0, 2.6), -12.3 + rr(0, 2.6), 0.03, 0.035, Y2 + 1.1 + rr(0, 1), Y2 + 1.15 + rr(0, 1), C.red, M.paint);
    clock('z', -15.7, 1, -10.0, Y2 + 2.3);

    // ================================================================ Hallendetails: Stützen, Leitungen, Kabeltrassen, Löscher, Schilder, Spuren
    for (const [x0, x1, z0, z1] of [[2.15, 15.7, -13.7, 5.7], [-15.7, 1.85, -5.84, 5.7]]) {
      for (let x = x0 + 3.4; x < x1 - 1; x += 3.4) for (const [z, s] of [[z0, 1], [z1, -1]]) {
        fq('x', z, s, x - 0.15, x + 0.15, 0, 0.3, Y1, HH - 0.5, C.metal, M.metal); fq('x', z, s, x - 0.25, x + 0.25, 0, 0.4, Y1, Y1 + 0.03, C.dark, M.metal);
        fq('x', z, s, x - 0.16, x + 0.16, 0.3, 0.31, Y1, Y1 + 1.2, C.yel, M.paint); for (let y = Y1 + 0.15; y < Y1 + 1.2; y += 0.3) fq('x', z, s, x - 0.16, x + 0.16, 0.31, 0.315, y, y + 0.15, C.blk, M.paint);
      }
      for (const [z, s] of [[z0, 1], [z1, -1]]) { fq('x', z, s, x0, x1, 0.05, 0.17, 6.2, 6.32, C.steel, M.metal); fq('x', z, s, x0, x1, 0.05, 0.13, 6.55, 6.63, C.cR, M.metal); fq('x', z, s, x0, x1, 0.05, 0.11, 2.8, 2.86, C.dark, M.metal); }
      for (let x = x0 + 1.7; x < x1; x += 6.8) for (const [z, s] of [[z0, 1], [z1, -1]]) { ext(x, z + s * 0.15, Y1); fq('x', z, s, x - 0.18, x + 0.18, 0, 0.02, Y1 + 1.6, Y1 + 1.96, C.red, M.paint); }
      for (let z = z0 + 2; z < z1; z += 4) D(x0, z - 0.2, x1, z + 0.2, 7.0, 7.08, C.yel, M.metal);
      for (let i = 0; i < 14; i++) { const x = rr(x0 + 0.5, x1 - 1.5), z = rr(z0 + 0.5, z1 - 1); D(x, z, x + rr(0.4, 1.4), z + rr(0.3, 0.9), Y1 + 0.004, Y1 + 0.007, C.oil, M.asphalt); }
      for (let i = 0; i < 6; i++) { const z = rr(z0 + 1, z1 - 1); D(x0 + 0.3, z, x1 - 0.3, z + 0.05, Y1 + 0.003, Y1 + 0.006, dk(C.floor, 0.7), M.concrete); }
    }
    for (const [a, z, s, t] of [[13.0, 5.7, -1, 'NOTAUSGANG'], [4.0, -13.7, 1, 'HELM TRAGEN'], [-8.0, 5.7, -1, 'GEHOERSCHUTZ'], [-12.0, -5.84, 1, 'NOTAUS']]) plaque(t, 'x', z, s, a, Y1 + 2.6, 0.04, t[0] === 'N' ? C.green : C.yel, t[0] === 'N' ? C.white : C.blk);
    for (const [x0, x1, z, n] of [[2.15, 12.6, 1.55, '01'], [5.2, 15.7, -3.45, '02'], [2.15, 12.6, -8.45, '03']]) for (const x of [x0 - 0.3, x1 + 0.3]) plaque(n, 'z', x, x < 8 ? -1 : 1, z, Y1 + 3.4, 0.08, C.dark, C.yel);
    for (const [x, z] of [[-14.8, 3.6], [-14.4, 3.6], [-1.2, -1.6], [-0.8, -1.6]]) { D(x - 0.12, z - 0.12, x + 0.12, z + 0.12, Y1, Y1 + 1.45, pick([C.cB, C.green, C.dark]), M.metal); D(x - 0.05, z - 0.05, x + 0.05, z + 0.05, Y1 + 1.45, Y1 + 1.6, C.steel, M.metal); } // Gasflaschen
    for (const [x, z] of [[-9.4, 3.0], [-3.4, -1.6]]) { B(x - 0.4, z - 0.25, x + 0.4, z + 0.25, Y1, Y1 + 0.9, C.red, M.metal); for (let k = 0; k < 4; k++) D(x - 0.39, z + 0.25, x + 0.39, z + 0.26, Y1 + 0.15 + k * 0.18, Y1 + 0.17 + k * 0.18, C.dark, M.metal); } // Werkzeugwagen
    crate(-6.8, 4.6, 1.2, 1.0, 1.0, Y1); crate(-14.6, -0.4, 1.0, 1.0, 0.9, Y1, C.woodD); boxes3(-10.0, 4.9, Y1, 3);
    for (const z of [-11, -5, 1]) for (let x = 2.6; x < 15.5; x += 0.8) D(x, z - 0.02, x + 0.4, z + 0.02, 7.08, 7.12, C.dark, M.metal);

    // ================================================================ Wegpfeile
    arrow(0, 16.0, 0, 'n'); arrow(4.0, 13.2, 0.02, 'e'); arrow(6.0, 12.0, 0.02, 'e'); arrow(9.5, 7.2, DK, 'n');
    arrow(9.5, 3.4, Y1, 'e'); arrow(14.2, 0.0, Y1, 'w'); arrow(4.0, -1.0, Y1, 'w'); arrow(3.6, -5.8, Y1, 'e'); arrow(14.2, -10.6, Y1, 'w'); arrow(4.0, -12.0, Y1, 'w');
    arrow(-2.4, -7.2, Y1, 's'); arrow(-1.0, 3.6, Y1, 'e'); arrow(-6.0, 5.05, Y2, 'w'); arrow(-15.0, 2.0, Y2, 'n'); arrow(-12.1, -4.2, Y2, 'n');

    pad(0, 0, 21.4, 1.3, C.startO);
    pad(-12.4, -11.0, Y2, 1.1, C.finG);
    const Z = (id, n, x0, x1, z0, z1, y0, y1) => ({ id, n, x0, x1, z0, z1, y0, y1 });
    const cqb = {
      id: 'cqb4', start: [0, 0.0, 21.4], startYaw: 0, finish: [-12.4, Y2, -11.0], finishR: 1.6,
      zones: [
        Z(1, 'Containerhof', 4.22, 16, 8.6, 14, -1, 0.7), Z(1, 'Containerhof', 4.22, 6.0, 6.0, 8.6, -1, 0.7), Z(2, 'Laderampe', 6.0, 15.7, 6.0, 8.6, 0.7, 4), Z(2, 'Laderampe', 6.4, 8.0, 8.6, 10.9, 0.7, 4),
        Z(3, 'Lagergang A', 2.15, 15.7, 2.1, 5.7, -1, 5), Z(4, 'Lagergang B', 2.15, 15.7, -2.9, 1.0, -1, 5), Z(4, 'Lagergang B', 12.6, 15.7, 1.0, 2.1, -1, 5),
        Z(5, 'Lagergang C', 2.15, 15.7, -7.9, -4.0, -1, 5), Z(5, 'Lagergang C', 2.15, 5.2, -4.0, -2.9, -1, 5), Z(6, 'Lagergang D', 2.15, 15.7, -13.7, -9.0, -1, 5), Z(6, 'Lagergang D', 12.6, 15.7, -9.0, -7.9, -1, 5),
        Z(7, 'Werkstatt', -5.84, 1.85, -13.7, -6.16, -1, 3.5), Z(8, 'Maschinenhalle', -15.7, 1.85, -5.84, 5.7, -1, 3.0), Z(9, 'Laufsteg', -15.7, 0.6, -1.0, 5.7, 3.0, 8),
        Z(10, 'Kontrollraum', -15.7, -10.0, -5.84, -1.0, 3.0, 8), Z(11, 'Leitstand', -15.7, -6.16, -13.7, -6.16, 3.0, 8)
      ],
      route: [[0, 0, 14.6, 'Tor'], [5.2, 0.02, 13.2, 'Containerhof'], [7.2, 0.02, 11.3, 'Laderampe'], [9.5, DK, 6.6, 'Rolltor'], [14.2, Y1, 3.6, 'Lagergang A'],
        [14.2, Y1, -1.0, 'Lagergang B'], [3.6, Y1, -3.4, 'Lagergang C'], [14.2, Y1, -8.4, 'Lagergang D'], [2.0, Y1, -12.0, 'Werkstatt'], [-2.4, Y1, -6.0, 'Maschinenhalle'],
        [1.0, Y1, 3.9, 'Treppe'], [-4.3, Y2, 5.05, 'Laufsteg'], [-15.0, Y2, 0.6, 'Laufsteg'], [-15.05, Y2, -1.0, 'Kontrollraum'], [-12.1, Y2, -6.0, 'Leitstand']],
      targets: [
        // Zufahrt
        tg(-5.8, 0, 16.3, 0, 'h', 0, 21.4, { shooter: true }), tg(6.2, 0, 15.6, 0, 'h', 0, 21.4), tg(-10.0, 0, 18.2, 0, 'c', 0, 21.4),
        // Containerhof
        tg(15.3, 0.02, 10.2, 1, 'h', 4.6, 13.2, { shooter: true }), tg(9.6, 0.02, 13.2, 1, 'h', 4.6, 13.2, { move: { ax: 'x', amp: 2.4, spd: 1.8, ph: 0 } }), tg(5.0, 0.02, 9.2, 1, 'h', 7.2, 13.0, { armor: true }), tg(12.4, 0.02, 13.4, 1, 'c', 4.6, 13.2),
        // Laderampe
        tg(15.2, DK, 7.0, 2, 'h', 7.2, 8.4, { armor: true }), tg(6.5, DK, 6.5, 2, 'h', 7.2, 9.4, { ttl: 4.5 }),
        // Lagergang A
        tg(2.7, Y1, 3.4, 3, 'h', 9.5, 4.0, { shooter: true }), tg(15.2, Y1, 2.8, 3, 'h', 9.5, 4.0), tg(6.6, Y1, 2.5, 3, 'c', 9.5, 4.0),
        // Lagergang B
        tg(8.0, Y1, -2.2, 4, 'h', 14.2, -0.5, { move: { ax: 'x', amp: 2.6, spd: 1.9, ph: 0.4 } }), tg(2.7, Y1, -2.4, 4, 'h', 14.2, -1.0, { armor: true }), tg(2.7, Y1, 0.5, 4, 'h', 14.2, 0.0, { ttl: 4.5 }),
        // Lagergang C
        tg(15.2, Y1, -5.0, 5, 'h', 3.6, -5.6, { shooter: true }), tg(11.0, Y1, -7.4, 5, 'h', 3.6, -5.6), tg(7.4, Y1, -4.5, 5, 'c', 3.6, -5.6),
        // Lagergang D
        tg(2.7, Y1, -13.2, 6, 'h', 14.2, -11.0, { armor: true }), tg(8.0, Y1, -10.0, 6, 'h', 14.2, -11.0, { move: { ax: 'x', amp: 2.2, spd: 2.0, ph: 1.0 } }), tg(4.0, Y1, -9.5, 6, 'h', 14.2, -11.5, { shooter: true }), tg(10.6, Y1, -13.2, 6, 'c', 14.2, -11.0),
        // Werkstatt
        tg(-5.3, Y1, -12.4, 7, 'h', 2, -12), tg(-5.3, Y1, -6.7, 7, 'h', 2, -12, { armor: true }), tg(1.3, Y1, -6.7, 7, 'h', -2.4, -11, { ttl: 4.5 }), tg(-1.0, Y1, -11.8, 7, 'c', 2, -12),
        // Maschinenhalle
        tg(-10.5, Y1, -3.2, 8, 'h', -2.4, -5.0, { shooter: true }), tg(-6.0, Y1, 2.3, 8, 'h', -2.4, -2.0, { move: { ax: 'x', amp: 3.0, spd: 1.8, ph: 0.2 } }), tg(1.3, Y1, 3.2, 8, 'h', -2.4, -5.0, { armor: true }),
        tg(-15.0, Y1, 2.2, 8, 'h', -2.4, -2.0), tg(-12.0, Y1, -1.8, 8, 'c', -2.4, -5.0),
        // Laufsteg
        tg(-15.1, Y2, 5.1, 9, 'h', -4.3, 5.05, { shooter: true }), tg(-15.0, Y2, -0.4, 9, 'h', -15.0, 4.6, { armor: true }),
        // Kontrollraum
        tg(-10.7, Y2, -5.3, 10, 'h', -15.0, -1.2, { armor: true }), tg(-10.7, Y2, -1.7, 10, 'h', -15.0, -1.4, { shooter: true }), tg(-15.2, Y2, -4.6, 10, 'h', -15.0, -1.2, { ttl: 4.0 }), tg(-13.0, Y2, -3.9, 10, 'c', -15.0, -1.2),
        // Leitstand-Büro
        tg(-7.8, Y2, -13.2, 11, 'h', -12.1, -6.4, { shooter: true }), tg(-6.7, Y2, -8.6, 11, 'h', -12.1, -6.4, { armor: true }), tg(-15.2, Y2, -13.2, 11, 'h', -12.1, -6.4),
        tg(-8.6, Y2, -10.6, 11, 'h', -12.1, -6.4, { move: { ax: 'z', amp: 1.6, spd: 2.0, ph: 0.5 } }), tg(-11.6, Y2, -10.2, 11, 'c', -12.1, -6.4)
      ]
    };
    const spawns = [[0, 1, 21.4], [-3, 1, 21.4], [3, 1, 21.4]];
    return { HX, HZ, spawns, items: [], cqb,
      env: { sun: [0.62, 0.54, -0.45], sunCol: [3.25, 2.7, 2.15], ambT: [0.32, 0.36, 0.46], ambB: [0.22, 0.2, 0.18], fog: [0.74, 0.72, 0.7], fogD: 0.008, skyZ: [0.28, 0.42, 0.68], skyH: [0.86, 0.78, 0.7], sunC: [1, 0.82, 0.56], clouds: 0.58 } };
  }

  // ------------------------------------------------ CQB Level 5: Hotel Imperial (Experte)
  // Route: Vorfahrt → Lobby → Hotelbar → Restaurant → Hotelküche → Personalgang → Personaltreppe (zweiläufig) → Hotelflur Ost
  //        → Zimmer 205 → Zimmer 202 → Verbindungstür → Zimmer 203 → Hotelflur West (Brandschutztür zu) → Suite → Schlafzimmer → Terrasse (Ziel)
  function buildCqb5(K) {
    const { B, D, Q } = K, T = cqbKit(K, 505);
    const { C, M, rr, dk, N, H, W, fq, pick, plaque, wall, slab, stair, railing, glaze, fakeWin, fakeDoor, blockBld, room, cab, books, shelfW, clut, pic, clock, ext, wtile, pipe, vpipe, arrow, tape,
      hedge, barrier, tapeLine, bin, bench, bollard, planter, manhole, curb, rollDoor, wlamp, roadLamp, mast, crate, boxes3, car, acUnit, khouse, tree, pad, tg } = T;
    const HX = 34, HZ = 30, Y1 = 0.06, H1 = 3.8, Y2 = 4.1, H2 = 3.0, YR = Y2 + H2, YM = (Y1 + Y2) / 2, SW = 0.14;
    const WI = { y0: 0.9, y1: 2.3, gl: 1 }, DR = { y0: 0, y1: 2.25 };
    const marble = [0.86, 0.84, 0.8], marbleD = [0.66, 0.6, 0.55], gold = [0.82, 0.64, 0.26], wine = [0.42, 0.12, 0.14], cream = [0.9, 0.85, 0.74], navy = [0.16, 0.2, 0.32];

    // ================================================================ Boden, Straße, Nachbarn, Absperrung
    B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, C.asph, M.asphalt);
    D(-170, -150, 170, 150, -1.2, -0.05, C.asph, M.asphalt);
    B(-HX - 1, -HZ - 1, HX + 1, -HZ, 0, 6, C.wall2, M.concrete); B(-HX - 1, HZ, HX + 1, HZ + 1, 0, 6, C.wall2, M.concrete);
    B(-HX - 1, -HZ, -HX, HZ, 0, 6, C.wall2, M.concrete); B(HX, -HZ, HX + 1, HZ, 0, 6, C.wall2, M.concrete);
    B(-HX, 8, HX, 11.6, 0, SW, C.walk, M.tiles);
    for (let x = -HX + 0.6; x < HX; x += 0.6) D(x - 0.008, 8, x + 0.008, 11.6, SW, SW + 0.004, dk(C.walk, 0.84), M.tiles);
    curb('x', 11.6, -HX, HX, SW, -1);
    for (let x = -HX + 1; x < HX; x += 4.5) D(x, 14.9, x + 2.2, 15.1, 0, 0.014, C.mark, M.mark);
    B(-HX, 18.4, HX, 21, 0, SW, C.walk, M.tiles); curb('x', 18.4, -HX, HX, SW, 1);
    manhole(-4, 13.6, 0); manhole(9, 16.2, 0);
    blockBld(-30, -14, -16.2, 8, 13.6, C.plasR, { faces: ['s', 'e'], gf: 1, shop: true, fh: 3.4, lit: 0.2, shu: C.woodD });
    blockBld(16.2, -14, 30, 8, 10.2, C.plasB, { faces: ['s', 'w'], gf: 1, shop: true, fh: 3.4, lit: 0.15 });
    blockBld(-30, 21, 30, 29, 13.6, C.plasY, { faces: ['n'], gf: 1, shop: true, fh: 3.4, lit: 0.22, box: true });
    barrier('z', -15.8, 8.1, 18.3, 10); barrier('z', 15.8, 8.1, 18.3, 10); barrier('x', 18.3, -15.8, 15.8, 10);
    W(-HX, 8, -15.9, 21, 0, 10); W(15.9, 8, HX, 21, 0, 10);
    car('kk:car_police', -19.5, 14.6, Math.PI / 2 + 0.3, 2.0, 4.5, C.white); car('kk:car_police', 19.6, 14.8, -Math.PI / 2 - 0.2, 2.0, 4.5, C.white);
    car('kk:car_taxi', 8.6, 13.4, -Math.PI / 2, 2.0, 4.4, C.yel); car('kk:car_sedan', -8.6, 13.4, Math.PI / 2, 2.0, 4.4, C.dark);
    mast(-12, 11.3, 0); mast(12, 11.3, 0); mast(0, 18.7, Math.PI);
    for (const x of [-14.6, -13.2, 13.2, 14.6]) bollard(x, 11.2);
    // Vordach mit Säulen, roter Teppich, Messingpfosten, Portierpult, Gepäckwagen, Fahnen
    D(-3.6, 8, 3.6, 12.3, 3.3, 3.5, navy, M.metal); D(-3.62, 12.25, 3.62, 12.35, 3.0, 3.55, gold, M.metal);
    for (let x = -3.3; x <= 3.31; x += 1.1) D(x - 0.05, 8.0, x + 0.05, 12.3, 3.24, 3.3, C.lamp, M.lamp);
    for (const x of [-3.35, 3.15]) B(x, 11.95, x + 0.2, 12.15, SW, 3.3, gold, M.metal);
    D(-1.2, 8.0, 1.2, 11.6, SW, SW + 0.012, wine, M.plain);
    for (const z of [8.8, 10.0, 11.2]) for (const x of [-1.5, 1.5]) { D(x - 0.04, z - 0.04, x + 0.04, z + 0.04, SW, SW + 0.95, gold, M.metal); D(x - 0.07, z - 0.07, x + 0.07, z + 0.07, SW + 0.95, SW + 1.02, gold, M.metal); }
    for (const x of [-1.5, 1.5]) for (const [z0, z1] of [[8.8, 10.0], [10.0, 11.2]]) D(x - 0.02, z0, x + 0.02, z1, SW + 0.82, SW + 0.86, wine, M.plain);
    B(2.4, 9.0, 3.0, 9.5, SW, SW + 1.15, C.woodD, M.wood); D(2.35, 8.95, 3.05, 9.55, SW + 1.15, SW + 1.2, gold, M.metal);
    D(-3.0, 9.2, -2.2, 10.4, SW + 0.25, SW + 0.3, gold, M.metal); for (const x of [-2.95, -2.25]) D(x - 0.02, 9.2, x + 0.02, 9.24, SW, SW + 1.7, gold, M.metal);
    for (const [x, c] of [[-2.8, C.cB], [-2.45, C.dark], [-2.6, C.cR]]) D(x - 0.15, 9.4, x + 0.15, 10.1, SW + 0.3, SW + 0.75, c, M.plain);
    for (const x of [-7, -5.8, 5.8, 7]) { D(x - 0.04, 8.0, x + 0.04, 8.9, 5.6, 5.68, C.steel, M.metal); D(x - 0.02, 8.86, x + 0.02, 8.9, 4.0, 5.68, C.steel, M.metal); D(x - 0.02, 8.9, x + 0.02, 9.0, 4.2, 5.6, pick([C.red, C.cB, C.white, gold]), M.paint); }
    for (const [x0, x1] of [[-14.8, -9.6], [9.6, 14.8]]) planter(x0, 8.3, x1, 9.1, 0.6, 'nt:Bush_1');

    // ================================================================ Hotel (x −16..16, z −10..8)
    B(-16, -10, 16, 8, 0, Y1, marble, M.tiles);
    const ex = { fr: C.dark, dc: gold, dl: C.woodD, ins: -1, cur: wine, band: [{ s: 1, c: marbleD, h: 0.7, m: M.concrete }] };
    // Erdgeschoss außen
    wall('x', 7.7, 8, -16, 16, 0, H1, [{ a: -14.6, b: -12.4, y0: 0.6, y1: 3.1, gl: 1 }, { a: -10.4, b: -8.2, y0: 0.6, y1: 3.1, gl: 1 }, { a: -5.2, b: -2.0, y0: 0.4, y1: 3.2, gl: 1 },
      { a: -1.1, b: -0.02, y0: 0, y1: 2.7, lf: { h: 0, s: -1 } }, { a: 0.02, b: 1.1, y0: 0, y1: 2.7, lf: { h: 1, s: -1 } }, { a: 2.0, b: 5.2, y0: 0.4, y1: 3.2, gl: 1 }, { a: 8.2, b: 10.4, y0: 0.6, y1: 3.1, gl: 1 }, { a: 12.4, b: 14.6, y0: 0.6, y1: 3.1, gl: 1 }],
      marbleD, M.concrete, ex);
    wall('x', -10, -9.7, -16, 16, 0, H1, [{ a: -14.0, b: -11.0, ...WI }, { a: -8.0, b: -5.0, ...WI }, { a: 1.0, b: 3.4, y0: 1.2, y1: 2.3, gl: 1 }, { a: 11.0, b: 13.0, y0: 1.3, y1: 2.3, gl: 1 }], marbleD, M.concrete, { fr: C.dark, ins: 1 });
    wall('z', -16, -15.7, -9.7, 7.7, 0, H1, [], marbleD, M.concrete); wall('z', 15.7, 16, -9.7, 7.7, 0, H1, [], marbleD, M.concrete);
    // Erdgeschoss innen
    wall('z', -6.08, -5.92, -0.92, 7.7, 0, H1, [{ a: 2.0, b: 5.0, y0: 0, y1: 2.9 }], cream, M.plaster, { dc: gold });                 // Lobby | Bar (Bogen)
    wall('z', 5.92, 6.08, -0.92, 7.7, 0, H1, [], cream, M.plaster);
    fakeDoor('z', 5.92, -1, 4.6, 5.6, Y1, 2.25, C.woodD); plaque('GEPAECK', 'z', 5.92, -1, 5.1, Y1 + 2.65, 0.035, C.dark, gold);
    wall('x', -1.08, -0.92, -15.7, 15.7, 0, H1, [{ a: -11.8, b: -10.6, ...DR, lf: { h: 0, s: -1 } }, { a: 12.0, b: 13.0, ...DR, lf: { h: 1, s: 1 } }], cream, M.plaster, { dc: gold });
    wall('z', -2.08, -1.92, -9.7, -1.08, 0, H1, [{ a: -7.2, b: -6.0, ...DR, lf: { h: 0, s: 1 } }], C.tileW, M.tiles);                 // Restaurant | Küche
    wall('z', 8.92, 9.08, -9.7, -1.08, 0, H1, [{ a: -3.0, b: -2.0, ...DR, lf: { h: 1, s: 1 } }], C.tileW, M.tiles);                    // Küche | Personalgang
    wall('x', -6.58, -6.42, 5.5, 8.92, 0, H1, [], C.steel, M.metal); wall('z', 5.42, 5.58, -9.7, -6.5, 0, H1, [{ a: -8.4, b: -7.4, ...DR, shut: 1, lk: 1 }], C.steel, M.metal, { dl: C.steel }); // Kühlraum
    wall('z', 10.92, 11.08, -0.92, 7.7, 0, H1, [], C.wall, M.concrete);                                                                 // Gepäckraum | Treppenhaus
    // Personaltreppe (zweiläufig)
    stair(13.6, 1.2, 15.7, 5.2, Y1, YM, 's', 8, C.wall2, M.concrete, { railL: true, nose: C.yel });
    B(11.08, 5.2, 15.7, 7.7, Y1, YM, C.wall2, M.concrete);
    stair(11.08, 1.2, 13.3, 5.2, YM, Y2, 'n', 8, C.wall2, M.concrete, { railR: true, nose: C.yel });
    B(13.3, 1.2, 13.6, 5.2, Y1, Y2 + 1.0, C.wall, M.concrete);
    // Decke EG
    slab(-16, -10, 16, 8, H1, Y2, [{ x0: 11.08, z0: 1.2, x1: 15.7, z1: 7.7 }], cream, M.plaster);
    railing('x', 1.2, 13.6, 15.7, Y2, 1.05, C.dark);
    // Obergeschoss außen
    const ex2 = { fr: C.white, ins: -1, cur: wine, shu: navy };
    wall('x', 7.7, 8, -16, 16, Y2, H2, [{ a: -15.0, b: -13.8, ...WI }, { a: -12.6, b: -11.4, ...DR, lf: { h: 0, s: -1 } }, { a: -9.6, b: -8.4, ...WI }, { a: -5.2, b: -3.4, ...WI }, { a: 1.2, b: 2.6, ...WI }, { a: 6.8, b: 8.2, ...WI }, { a: 13.4, b: 14.6, ...WI }], cream, M.plaster, ex2);
    wall('x', -10, -9.7, -16, 16, Y2, H2, [{ a: -14.6, b: -13.2, ...WI }, { a: -8.4, b: -7.6, y0: 1.4, y1: 2.3, gl: 1 }, { a: -4.6, b: -3.2, ...WI }, { a: 1.2, b: 2.6, ...WI }, { a: 7.2, b: 8.6, ...WI }], cream, M.plaster, { ins: 1, cur: wine, shu: navy });
    wall('z', -16, -15.7, -9.7, 7.7, Y2, H2, [{ a: -6.0, b: -4.6, ...WI }, { a: 3.0, b: 4.4, ...WI }], cream, M.plaster, { ins: 1, cur: wine });
    wall('z', 15.7, 16, -9.7, 7.7, Y2, H2, [{ a: -6.0, b: -4.6, ...WI }], cream, M.plaster, { ins: -1 });
    // Obergeschoss innen: Flur (z −0,92..0,92), Zimmer nördlich und südlich, Brandschutztür bei x = −1, Suite im Westen
    wall('x', -1.08, -0.92, -7.08, 11.08, Y2, H2, [{ a: 2.6, b: 3.5, ...DR, lf: { h: 0, s: -1 } }, { a: -4.6, b: -3.7, ...DR, lf: { h: 1, s: -1 } }, { a: 7.6, b: 8.5, ...DR, shut: 1 }], cream, M.plaster, { dc: C.white });
    wall('x', 0.92, 1.08, -7.08, 11.08, Y2, H2, [{ a: 2.6, b: 3.5, ...DR, lf: { h: 1, s: 1 } }, { a: -4.6, b: -3.7, ...DR, shut: 1 }, { a: 7.6, b: 8.5, ...DR, shut: 1 }], cream, M.plaster, { dc: C.white });
    wall('z', -1.08, -0.92, -9.7, 7.7, Y2, H2, [{ a: -3.2, b: -2.3, ...DR, lf: { h: 1, s: -1 } }, { a: -0.75, b: 0.75, y0: 0, y1: 2.3, shut: 1, gl0: 1 }], cream, M.plaster, { dl: C.red }); // Verbindungstür 202|203, Brandschutztür
    wall('z', 4.92, 5.08, -9.7, -1.08, Y2, H2, [], cream, M.plaster); wall('z', 4.92, 5.08, 1.08, 7.7, Y2, H2, [], cream, M.plaster);
    wall('z', 10.92, 11.08, -9.7, -0.92, Y2, H2, [], cream, M.plaster); wall('z', 10.92, 11.08, 1.2, 7.7, Y2, H2, [], C.wall, M.concrete);
    wall('z', -7.08, -6.92, -9.7, 7.7, Y2, H2, [{ a: -0.5, b: 0.5, ...DR, lf: { h: 0, s: -1 } }], cream, M.plaster, { dl: C.woodD, dc: gold });   // Suite-Eingang
    wall('x', -2.08, -1.92, -15.7, -7.08, Y2, H2, [{ a: -11.4, b: -10.4, ...DR, lf: { h: 0, s: -1 } }], cream, M.plaster);                    // Suite | Schlafzimmer
    wall('z', -9.08, -8.92, -9.7, -2.08, Y2, H2, [{ a: -4.4, b: -3.5, ...DR, lf: { h: 1, s: 1 } }], cream, M.plaster);                     // Schlafzimmer | Bad
    // Dach, Attika, Haustechnik, Leuchtschrift
    slab(-16, -10, 16, 8, YR, YR + 0.3, [], C.roof, M.concrete);
    B(-16.2, 7.8, 16.2, 8.2, YR + 0.3, YR + 1.0, cream, M.plaster); B(-16.2, -10.2, 16.2, -9.8, YR + 0.3, YR + 1.0, cream, M.plaster);
    B(-16.2, -9.8, -15.8, 7.8, YR + 0.3, YR + 1.0, cream, M.plaster); B(15.8, -9.8, 16.2, 7.8, YR + 0.3, YR + 1.0, cream, M.plaster);
    for (const [x, z] of [[-10, -6], [-6, -6], [6, -6], [10, -6], [8, 3]]) acUnit(x, z, YR + 0.3);
    D(-6.4, 7.6, 6.4, 7.8, YR + 1.0, YR + 2.2, C.dark, M.metal); plaque('HOTEL IMPERIAL', 'x', 7.8, 1, 0, YR + 2.0, 0.11, null, gold);
    // Fassade: Gesimse, Lisenen, Wandlampen, Balkonbrüstungen vor den OG-Fenstern
    D(-16.1, 8.0, 16.1, 8.22, H1 - 0.1, Y2 + 0.12, gold, M.metal); D(-16.1, 8.0, 16.1, 8.25, YR - 0.15, YR + 0.3, C.trim, M.concrete);
    for (const x of [-15.9, -11.0, -6.6, 6.6, 11.0, 15.9]) D(x - 0.18, 8.0, x + 0.18, 8.18, 0, YR + 0.3, marbleD, M.concrete);
    for (const [a, b] of [[-15.0, -13.8], [-9.6, -8.4], [-5.2, -3.4], [1.2, 2.6], [6.8, 8.2], [13.4, 14.6]]) { D(a - 0.25, 8.0, b + 0.25, 8.55, Y2 - 0.08, Y2, cream, M.concrete); for (let x = a - 0.2; x <= b + 0.21; x += 0.12) D(x - 0.012, 8.48, x + 0.012, 8.52, Y2, Y2 + 0.9, C.dark, M.metal); D(a - 0.25, 8.46, b + 0.25, 8.54, Y2 + 0.88, Y2 + 0.94, C.dark, M.metal); }
    for (const x of [-6.0, 6.0]) wlamp(x, 8.0, 2.6, 0, 1);
    // Suite-Terrasse (Ziel) über der Bar
    B(-15.5, 8.0, -8.5, 10.6, Y2 - 0.25, Y2, C.pad2, M.concrete); D(-15.55, 8.0, -8.45, 10.65, Y2 - 0.35, Y2 - 0.25, C.trim, M.concrete);
    for (let x = -15.3; x < -8.5; x += 0.5) D(x, 8.0, x + 0.012, 10.6, Y2, Y2 + 0.004, dk(C.pad2, 0.8), M.concrete);
    railing('x', 10.55, -15.5, -8.5, Y2, 1.05, gold, true); railing('z', -15.45, 8.0, 10.6, Y2, 1.05, gold, true); railing('z', -8.55, 8.0, 10.6, Y2, 1.05, gold, true);
    W(-15.6, 10.5, -8.4, 10.7, Y2, Y2 + 4); W(-15.6, 8.0, -15.4, 10.7, Y2, Y2 + 4); W(-8.6, 8.0, -8.4, 10.7, Y2, Y2 + 4);
    for (const x of [-15.3, -8.7]) B(x - 0.1, 10.3, x + 0.1, 10.5, 0, Y2 - 0.25, marbleD, M.concrete);

    // ================================================================ Einrichtung Erdgeschoss
    // --- Lobby (Zone 1)
    room(-5.92, -0.92, 5.92, 7.7, Y1, H1 - Y1, { fl: 'tile', flc: marble, ts: 1.0, gap: { s: [[-1.1, 1.1]], w: [[2.0, 5.0]] }, lampK: 'hang', lampC: gold, lamps: [[-2.6, 3.4], [2.6, 3.4]], sk: marbleD, corc: gold });
    for (let x = -5.4; x < 5.9; x += 1.0) for (let z = -0.42; z < 7.7; z += 1.0) if ((Math.round(x + 5.4) + Math.round(z + 0.42)) % 2) D(x, z, x + 1.0, z + 1.0, Y1 + 0.005, Y1 + 0.007, marbleD, M.tiles);
    D(-1.4, 0.6, 1.4, 7.6, Y1 + 0.009, Y1 + 0.016, wine, M.plain); D(-1.3, 0.7, 1.3, 7.5, Y1 + 0.016, Y1 + 0.018, gold, M.plain); D(-1.2, 0.8, 1.2, 7.4, Y1 + 0.018, Y1 + 0.02, wine, M.plain);
    for (const [x, z] of [[-3.6, 2.2], [3.6, 2.2], [-3.6, 5.4], [3.6, 5.4]]) { B(x - 0.28, z - 0.28, x + 0.28, z + 0.28, Y1, H1, marble, M.tiles); D(x - 0.36, z - 0.36, x + 0.36, z + 0.36, Y1, Y1 + 0.3, marbleD, M.tiles); D(x - 0.36, z - 0.36, x + 0.36, z + 0.36, H1 - 0.3, H1, gold, M.metal); }
    D(-0.7, 2.7, 0.7, 4.1, H1 - 1.2, H1 - 0.2, gold, M.metal); D(-0.6, 2.8, 0.6, 4.0, H1 - 1.25, H1 - 1.2, C.lamp, M.lamp);   // Kronleuchter
    B(3.9, 0.0, 5.6, 0.7, Y1, Y1 + 1.15, C.woodD, M.wood); B(3.9, 0.7, 4.6, 3.6, Y1, Y1 + 1.15, C.woodD, M.wood); D(3.85, -0.05, 5.65, 3.65, Y1 + 1.15, Y1 + 1.2, marble, M.tiles);
    D(3.86, 0.7, 3.9, 3.6, Y1 + 0.2, Y1 + 0.95, gold, M.metal); Q('fu:computerScreen', 4.25, 1.4, -Math.PI / 2, 0.34, { y: Y1 + 1.2 }); D(4.2, 2.6, 4.4, 2.8, Y1 + 1.2, Y1 + 1.3, gold, M.metal);
    fq('z', 5.92, -1, 0.2, 3.4, 0, 0.12, Y1 + 1.5, Y1 + 2.9, C.woodD, M.wood); for (let z = 0.3; z < 3.3; z += 0.2) for (let y = 1.6; y < 2.8; y += 0.3) fq('z', 5.8, -1, z, z + 0.14, 0, 0.02, Y1 + y, Y1 + y + 0.2, C.dark, M.wood); // Schlüsselfächer
    for (const x of [-3.2, 3.2]) { fq('x', -0.92, 1, x - 0.6, x + 0.6, 0, 0.03, Y1, Y1 + 2.4, gold, M.metal); fq('x', -0.92, 1, x - 0.01, x + 0.01, 0.03, 0.035, Y1, Y1 + 2.4, C.dark, M.metal); fq('x', -0.92, 1, x - 0.12, x + 0.12, 0, 0.04, Y1 + 2.5, Y1 + 2.65, C.ledG, M.lamp); }
    for (const [x, z, r] of [[-4.8, 3.8, Math.PI / 2], [-4.8, 6.0, Math.PI / 2]]) { H(x - 0.5, z - 0.8, x + 0.5, z + 0.8, Y1, Y1 + 0.8, navy, M.plain); Q('fu:loungeSofa', x, z, r, [1.6, 0.8, 0.95], { y: Y1 }); }
    H(-3.6, 4.4, -2.8, 5.4, Y1, Y1 + 0.42, C.woodD, M.wood); Q('fu:tableCoffee', -3.2, 4.9, 0, [0.8, 0.42, 1.0], { y: Y1 }); clut(-3.5, 4.5, -2.9, 5.3, Y1 + 0.43, 3);
    for (const [x, z] of [[-5.4, 0.0], [5.4, 7.2], [-5.4, 7.2], [2.0, 7.2]]) Q('fu:pottedPlant', x, z, 0, 1.4, { y: Y1 });
    H(1.8, 5.8, 2.6, 6.8, Y1, Y1 + 1.6, gold, M.metal); D(1.8, 5.8, 2.6, 6.8, Y1 + 0.2, Y1 + 0.26, gold, M.metal); for (const x of [1.85, 2.55]) D(x - 0.02, 5.8, x + 0.02, 5.84, Y1, Y1 + 1.6, gold, M.metal); D(1.9, 6.0, 2.5, 6.6, Y1 + 0.26, Y1 + 0.8, C.cB, M.plain); // Gepäckwagen
    pic('x', -0.92, 1, -5.6, -4.4, Y1 + 1.4, Y1 + 2.4, C.cY); pic('z', -5.92, 1, 0.0, 1.6, Y1 + 1.4, Y1 + 2.5, C.cB);
    // --- Hotelbar (Zone 2)
    room(-15.7, -0.92, -6.08, 7.7, Y1, H1 - Y1, { fl: 'parq', flc: C.woodF2, gap: { e: [[2.0, 5.0]], n: [[-11.8, -10.6]] }, lampK: 'hang', lampC: gold, lamps: [[-14.0, 2.5], [-14.0, 5.0], [-10, 3.5], [-8, 6]], corc: gold });
    cab('z', 1, -14.05, 4.0, 5.0, 0.7, 1.1, Y1, C.woodD, { n: 6, noH: true, top: C.dark });
    D(-13.71, 1.5, -13.68, 6.5, Y1 + 0.15, Y1 + 0.2, gold, M.metal);
    for (const y of [1.3, 1.75, 2.2]) { fq('z', -15.7, 1, 1.0, 7.0, 0, 0.3, Y1 + y, Y1 + y + 0.03, C.glassL, M.glass); for (let z = 1.1; z < 6.9; z += 0.13) if (rr(0, 1) < 0.85) fq('z', -15.7, 1, z, z + 0.07, 0.06, 0.14, Y1 + y + 0.03, Y1 + y + rr(0.2, 0.34), pick([C.green, C.cO, C.glassL, C.white, wine, gold]), M.glass); }
    fq('z', -15.7, 1, 1.0, 7.0, 0, 0.02, Y1 + 1.25, Y1 + 2.6, C.glassL, M.glass);
    for (let z = 1.8; z < 6.4; z += 0.9) { D(-13.25, z - 0.2, -12.85, z + 0.2, Y1 + 0.72, Y1 + 0.78, wine, M.plain); D(-13.07, z - 0.03, -13.03, z + 0.03, Y1, Y1 + 0.72, gold, M.metal); }
    for (const [x, z] of [[-9.4, 5.6], [-7.4, 6.6], [-11.2, 6.4]]) { H(x - 0.45, z - 0.45, x + 0.45, z + 0.45, Y1, Y1 + 0.76, C.woodD, M.wood); Q('fu:tableRound', x, z, 0, [0.9, 0.76, 0.9], { y: Y1 }); Q('fu:chairCushion', x - 0.8, z, Math.PI / 2, 0.82, { y: Y1 }); Q('fu:chairCushion', x + 0.8, z, -Math.PI / 2, 0.82, { y: Y1 }); clut(x - 0.3, z - 0.3, x + 0.3, z + 0.3, Y1 + 0.76, 2); }
    B(-8.6, 0.0, -6.6, 1.5, Y1, Y1 + 1.0, C.blk, M.wood); D(-8.6, 0.0, -6.6, 0.25, Y1 + 1.0, Y1 + 1.35, C.blk, M.wood); for (let x = -8.5; x < -6.7; x += 0.08) D(x, 1.45, x + 0.05, 1.52, Y1 + 0.75, Y1 + 0.8, C.white, M.paint); // Flügel
    pic('x', 7.7, -1, -13.8, -12.6, Y1 + 1.4, Y1 + 2.4); clock('x', -0.92, 1, -8.4, Y1 + 2.5);
    plaque('BAR', 'x', -0.92, 1, -14.0, Y1 + 3.1, 0.09, null, gold);
    // --- Restaurant (Zone 3)
    room(-15.7, -9.7, -2.08, -1.08, Y1, H1 - Y1, { fl: 'parqx', flc: C.woodF, gap: { s: [[-11.8, -10.6]], e: [[-7.2, -6.0]] }, lampK: 'hang', lampC: C.white, lamps: [[-13, -4], [-9, -4], [-5, -4], [-13, -7.5], [-9, -7.5], [-5, -7.5]], corc: gold });
    for (const x of [-13.0, -9.0, -5.0]) for (const z of [-3.8, -7.2]) {
      H(x - 0.6, z - 0.45, x + 0.6, z + 0.45, Y1, Y1 + 0.76, C.white, M.plain); Q('fu:table', x, z, 0, [1.2, 0.76, 0.9], { y: Y1 }); D(x - 0.62, z - 0.47, x + 0.62, z + 0.47, Y1 + 0.76, Y1 + 0.77, C.white, M.plain);
      for (const s of [-1, 1]) Q('fu:chairCushion', x, z + s * 0.75, s > 0 ? Math.PI : 0, 0.82, { y: Y1 });
      clut(x - 0.5, z - 0.35, x + 0.5, z + 0.35, Y1 + 0.77, 4); D(x - 0.04, z - 0.04, x + 0.04, z + 0.04, Y1 + 0.77, Y1 + 1.0, C.lamp, M.lamp);
    }
    cab('x', 1, -10.0, -9.38, 5.0, 0.62, 0.92, Y1, C.woodD, { n: 6, top: marble }); for (let x = -12.2; x < -7.9; x += 0.6) { D(x, -9.5, x + 0.45, -9.2, Y1 + 0.96, Y1 + 1.06, C.steel, M.metal); }
    for (const [x, z] of [[-15.2, -1.5], [-2.6, -9.2], [-15.2, -9.2]]) Q('fu:pottedPlant', x, z, 0, 1.2, { y: Y1 });
    for (const a of [-14.6, -10.6]) pic('x', -1.08, -1, a, a + 1.4, Y1 + 1.4, Y1 + 2.4);
    // --- Hotelküche (Zone 4)
    room(-1.92, -9.7, 8.92, -1.08, Y1, H1 - Y1, { fl: 'tile', flc: C.cR, ts: 0.3, gap: { w: [[-7.2, -6.0]], e: [[-3.0, -2.0]] }, lampK: 'tube', lamps: [[1, -4.4], [4, -4.4], [1, -8], [4, -3]], vent: true });
    wtile('x', -9.7, 1, -1.92, 5.42, Y1, 1.9, C.tileW); wtile('x', -1.08, -1, -1.92, 8.92, Y1, 1.9, C.tileW);
    for (const [x, k] of [[-1.4, 0], [-0.3, 1], [0.9, 1], [2.1, 2], [3.2, 0], [4.4, 0]]) {
      if (k === 1) { cab('x', 1, x, -9.35, 1.1, 0.7, 0.9, Y1, C.dark, { n: 1, noH: true, top: C.dark, m: M.metal }); for (const ox of [-0.25, 0.25]) for (const oz of [-9.5, -9.15]) D(x + ox - 0.11, oz - 0.11, x + ox + 0.11, oz + 0.11, Y1 + 0.94, Y1 + 0.95, C.blk, M.metal); }
      else if (k === 2) { cab('x', 1, x, -9.35, 1.1, 0.7, 0.9, Y1, C.steel, { n: 2, top: C.steel, m: M.metal }); D(x - 0.35, -9.55, x + 0.35, -9.1, Y1 + 0.9, Y1 + 0.93, C.metal, M.metal); }
      else cab('x', 1, x, -9.35, 1.1, 0.7, 0.9, Y1, C.steel, { n: 2, dr: 0.18, top: C.steel, m: M.metal });
    }
    D(-0.9, -9.7, 1.5, -8.9, Y1 + 1.95, Y1 + 2.4, C.steel, M.metal); D(-0.7, -9.6, 1.3, -9.0, Y1 + 2.4, H1, C.steel, M.metal);
    cab('x', 1, 2.0, -5.0, 4.4, 1.2, 0.92, Y1, C.steel, { n: 6, top: C.steel, m: M.metal }); clut(0.0, -5.5, 4.0, -4.5, Y1 + 0.96, 9);
    for (let x = 0.2; x < 4.0; x += 0.45) { D(x, -5.05, x + 0.02, -4.95, Y1 + 1.9, H1, C.dark, M.metal); D(x - 0.12, -5.12, x + 0.16, -4.88, Y1 + 1.6, Y1 + 1.9, pick([C.steel, C.metal, C.dark]), M.metal); }
    cab('z', -1, 8.57, -4.4, 1.6, 0.7, 2.1, Y1, C.steel, { n: 2, m: M.metal }); cab('z', 1, -1.57, -3.2, 1.2, 0.7, 0.9, Y1, C.steel, { n: 2, top: C.steel, m: M.metal });
    for (const [x, z] of [[7.8, -1.6], [8.4, -1.6]]) { D(x - 0.22, z - 0.22, x + 0.22, z + 0.22, Y1, Y1 + 0.6, C.steel, M.metal); }
    plaque('KUEHLRAUM', 'z', 5.42, -1, -7.9, Y1 + 2.65, 0.035, C.dark, C.ledC);
    // --- Personalgang (Zone 5)
    room(9.08, -9.7, 15.7, -1.08, Y1, H1 - Y1, { fl: 'conc', flc: C.floor, gap: { w: [[-3.0, -2.0]], s: [[12.0, 13.0]] }, lampK: 'tube', lamps: [[12.4, -3], [12.4, -7.5]], noSmoke: true });
    for (const [z0, z1] of [[-9.6, -7.6], [-6.8, -4.8]]) { cab('z', -1, 15.4, (z0 + z1) / 2, z1 - z0, 0.55, 2.2, Y1, C.steel, { n: 3, m: M.metal }); }
    for (const [x, z] of [[10.2, -8.6], [11.6, -8.6]]) { B(x - 0.45, z - 0.3, x + 0.45, z + 0.3, Y1 + 0.15, Y1 + 0.95, C.white, M.plain); D(x - 0.47, z - 0.32, x + 0.47, z + 0.32, Y1 + 0.95, Y1 + 1.05, C.steel, M.metal); for (const s of [-1, 1]) D(x + s * 0.35 - 0.04, z - 0.04, x + s * 0.35 + 0.04, z + 0.04, Y1, Y1 + 0.15, C.dark, M.metal); } // Wäschewagen
    boxes3(14.9, -2.0, Y1, 3); boxes3(14.2, -2.0, Y1, 2); vpipe(9.3, -9.5, Y1, H1, 0.05, C.cR); pipe('z', -9.7, -1.1, 9.3, H1 - 0.3, 0.06, C.steel);
    plaque('NUR PERSONAL', 'x', -1.08, -1, 12.5, Y1 + 2.65, 0.035, C.red, C.white);
    // --- Personaltreppe (Zone 6)
    room(11.08, -0.92, 15.7, 7.7, Y1, H1 - Y1, { gap: { n: [[12.0, 13.0]] }, lampK: 'tube', lamps: [[13.4, 6.6]], noOut: true, sk: C.wallD });
    plaque('1. OG', 'z', 11.08, 1, 0.2, Y2 + 2.0, 0.06, C.green, C.white); ext(15.4, -0.6, Y1);

    // ================================================================ Einrichtung Obergeschoss
    // --- Hotelflur Ost (Zone 7) & West (Zone 11)
    room(-0.92, -0.92, 15.7, 0.92, Y2, H2, { fl: 'carpet', flc: wine, gap: { n: [[2.6, 3.5], [7.6, 8.5]], s: [[2.6, 3.5], [7.6, 8.5], [11.08, 15.7]], w: [[-0.75, 0.75]] }, lampK: 'panel', lamps: [[1.5, 0], [6, 0], [10, 0]] });
    room(-6.92, -0.92, -1.08, 0.92, Y2, H2, { fl: 'carpet', flc: wine, gap: { n: [[-4.6, -3.7]], s: [[-4.6, -3.7]], e: [[-0.75, 0.75]], w: [[-0.5, 0.5]] }, lampK: 'panel', lamps: [[-4, 0]] });
    for (let x = -6.6; x < 15.5; x += 0.8) D(x, -0.2, x + 0.4, 0.2, Y2 + 0.009, Y2 + 0.011, gold, M.plain);
    for (const [a, n, s] of [[3.05, '202', -1], [3.05, '205', 1], [8.05, '201', -1], [8.05, '204', 1], [-4.15, '203', -1], [-4.15, '206', 1]]) plaque(n, 'x', s < 0 ? -0.92 : 0.92, s < 0 ? 1 : -1, a + (s < 0 ? 0.75 : -0.75), Y2 + 1.75, 0.035, gold, C.dark);
    D(5.4, -0.85, 6.6, -0.3, Y2, Y2 + 1.0, C.white, M.plain); D(5.35, -0.9, 6.65, -0.25, Y2 + 1.0, Y2 + 1.06, C.steel, M.metal); for (const [x, c] of [[5.6, C.cB], [6.0, C.white], [6.4, C.cY]]) D(x - 0.12, -0.6, x + 0.12, -0.3, Y2 + 1.06, Y2 + 1.3, c, M.plain); // Zimmermädchenwagen
    for (const a of [5.4, 9.6]) pic('x', 0.92, -1, a, a + 1.0, Y2 + 1.3, Y2 + 2.0); ext(10.7, 0.7, Y2);
    plaque('BRANDSCHUTZ', 'z', -0.92, 1, 0, Y2 + 2.6, 0.035, C.red, C.white);
    plaque('SUITE', 'z', -6.92, 1, 0, Y2 + 2.5, 0.05, gold, C.dark);
    // Hotelzimmer: Doppelbett, Nachttische, Schrank, Schreibtisch, TV, Koffer, Bad-Kabine
    const hroom = (x0, x1, z0, z1, door, s, bedSide) => {
      room(x0, z0, x1, z1, Y2, H2, { fl: 'carpet', flc: s < 0 ? C.carpetB : C.carpet, gap: door, lamps: [[(x0 + x1) / 2, (z0 + z1) / 2]] });
      const zb = s < 0 ? z0 + 1.15 : z1 - 1.15, xb = bedSide < 0 ? x0 + 1.2 : x1 - 1.2;
      H(xb - 1.0, zb - 1.1, xb + 1.0, zb + 1.1, Y2, Y2 + 0.65, C.white, M.plain); Q('fu:bedDouble', xb, zb, s < 0 ? 0 : Math.PI, [2.0, 0.65, 2.2], { y: Y2 });
      for (const dx of [-1.35, 1.35]) { cab('x', -s, xb + dx, s < 0 ? z0 + 0.25 : z1 - 0.25, 0.5, 0.45, 0.55, Y2, C.woodD, { n: 1, dr: 0.18 }); D(xb + dx - 0.1, (s < 0 ? z0 + 0.25 : z1 - 0.25) - 0.1, xb + dx + 0.1, (s < 0 ? z0 + 0.25 : z1 - 0.25) + 0.1, Y2 + 0.55, Y2 + 0.85, C.lamp, M.lamp); }
      const xo = bedSide < 0 ? x1 - 0.32 : x0 + 0.32;
      cab('z', bedSide < 0 ? -1 : 1, xo, (z0 + z1) / 2 + s * 0.4, 1.6, 0.6, 0.76, Y2, C.woodD, { n: 2, top: C.woodD }); Q('fu:televisionModern', xo, (z0 + z1) / 2 + s * 0.4, bedSide < 0 ? -Math.PI / 2 : Math.PI / 2, [1.0, 0.6, 0.1], { y: Y2 + 0.76 });
      D(xb - 0.3, zb + (s < 0 ? 1.4 : -1.9), xb + 0.3, zb + (s < 0 ? 1.9 : -1.4), Y2, Y2 + 0.25, pick([C.cB, C.dark, wine]), M.plain);
      pic('x', s < 0 ? z0 : z1, -s, xb - 0.6, xb + 0.6, Y2 + 1.2, Y2 + 1.9);
    };
    hroom(-0.92, 4.92, -9.7, -1.08, { s: [[2.6, 3.5]], w: [[-3.2, -2.3]] }, -1, 1);      // 202
    hroom(-6.92, -1.08, -9.7, -1.08, { s: [[-4.6, -3.7]], e: [[-3.2, -2.3]] }, -1, -1);  // 203
    hroom(-0.92, 4.92, 1.08, 7.7, { n: [[2.6, 3.5]] }, 1, 1);                            // 205
    // --- Suite (Zonen 12–13)
    room(-15.7, -1.92, -7.08, 7.7, Y2, H2, { fl: 'parq', flc: C.woodF2, gap: { e: [[-0.5, 0.5]], s: [[-12.6, -11.4]], n: [[-11.4, -10.4]] }, lampK: 'hang', lampC: gold, lamps: [[-11, 2], [-11, 5.5]], corc: gold });
    room(-15.7, -9.7, -9.08, -2.08, Y2, H2, { fl: 'carpet', flc: C.carpetR, gap: { s: [[-11.4, -10.4]], e: [[-4.4, -3.5]] }, lamps: [[-12.4, -6]] });
    room(-8.92, -9.7, -7.08, -2.08, Y2, H2, { fl: 'tile', flc: marble, ts: 0.4, gap: { w: [[-4.4, -3.5]] }, lampK: 'panel', noOut: true });
    wtile('z', -7.08, -1, -9.7, -2.08, Y2, 1.6, marbleD); B(-8.9, -9.68, -7.1, -8.4, Y2, Y2 + 0.55, C.white, M.tiles); D(-8.75, -9.55, -7.25, -8.55, Y2 + 0.55, Y2 + 0.556, C.tileB, M.glass);
    B(-7.6, -6.2, -7.1, -5.4, Y2 + 0.75, Y2 + 0.9, marble, M.tiles); fq('z', -7.08, -1, -6.3, -5.3, 0, 0.02, Y2 + 1.15, Y2 + 1.95, C.glassL, M.glass);
    for (const [x, z, r] of [[-14.8, 3.6, Math.PI / 2], [-9.6, 6.8, Math.PI]]) { H(x - 0.9, z - 0.9, x + 0.9, z + 0.9, Y2, Y2 + 0.82, cream, M.plain); Q('fu:loungeSofa', x, z, r, [2.2, 0.82, 1.0], { y: Y2 }); }
    H(-13.0, 3.0, -12.0, 4.4, Y2, Y2 + 0.42, C.glassL, M.glass); Q('fu:tableCoffee', -12.5, 3.7, 0, [1.0, 0.42, 1.4], { y: Y2 }); clut(-12.9, 3.1, -12.1, 4.3, Y2 + 0.43, 4);
    Q('fu:rugRectangle', -12.6, 4.0, 0, [3.6, 0.03, 3.2], { y: Y2 });
    H(-9.4, -1.6, -7.4, -0.8, Y2, Y2 + 0.78, C.woodD, M.wood); Q('fu:table', -8.4, -1.2, 0, [2.0, 0.78, 0.8], { y: Y2 }); clut(-9.2, -1.5, -7.6, -0.9, Y2 + 0.78, 4);
    cab('x', 1, -14.4, -1.62, 2.4, 0.5, 1.0, Y2, C.woodD, { n: 3, top: marble }); for (let x = -15.3; x < -13.5; x += 0.2) D(x, -1.7, x + 0.08, -1.62, Y2 + 1.0, Y2 + 1.3, pick([C.green, C.cO, C.glassL, gold]), M.glass);
    D(-8.6, 6.6, -7.3, 7.6, Y2, Y2 + 1.0, C.blk, M.wood); Q('fu:pottedPlant', -15.2, 7.2, 0, 1.3, { y: Y2 }); Q('fu:lampSquareFloor', -15.3, 1.0, 0, 1.6, { y: Y2 });
    pic('z', -15.7, 1, 4.6, 6.6, Y2 + 1.1, Y2 + 2.3, C.cY); clock('x', -1.92, 1, -9.0, Y2 + 2.3);
    H(-15.7, -7.3, -13.5, -4.5, Y2, Y2 + 0.7, cream, M.plain); Q('fu:bedDouble', -14.6, -5.9, Math.PI / 2, [2.8, 0.7, 2.2], { y: Y2 });
    cab('x', 1, -11.4, -9.38, 2.8, 0.62, 2.2, Y2, C.woodD, { n: 4 }); cab('z', -1, -9.38, -6.0, 1.4, 0.48, 0.9, Y2, C.woodD, { n: 2, dr: [0.25, 0.5], top: marble });
    D(-13.0, -3.0, -12.2, -2.4, Y2, Y2 + 0.6, wine, M.plain); D(-12.0, -3.1, -11.5, -2.4, Y2, Y2 + 0.35, C.dark, M.plain);
    // Terrasse: Liegen, Pflanzkübel, Sonnenschirm
    for (const x of [-14.4, -12.8]) { D(x - 0.35, 9.0, x + 0.35, 10.3, Y2, Y2 + 0.32, C.white, M.plain); D(x - 0.35, 9.0, x + 0.35, 9.3, Y2 + 0.32, Y2 + 0.75, C.white, M.plain); }
    D(-10.85, 9.35, -10.75, 9.45, Y2, Y2 + 2.3, C.steel, M.metal); D(-12.0, 8.2, -9.6, 10.6, Y2 + 2.3, Y2 + 2.4, wine, M.plain);
    Q('fu:pottedPlant', -9.0, 8.4, 0, 1.2, { y: Y2 }); Q('fu:pottedPlant', -15.0, 8.4, 0, 1.2, { y: Y2 });

    // ================================================================ Wegpfeile
    arrow(0, 10.4, SW, 'n'); arrow(-3.0, 3.5, Y1, 'w'); arrow(-11.2, 1.0, Y1, 'n'); arrow(-6.0, -6.6, Y1, 'e'); arrow(6.0, -2.5, Y1, 'e'); arrow(12.5, -2.6, Y1, 's');
    arrow(14.6, 0.4, Y1, 's'); arrow(12.4, 0.3, Y2, 'w'); arrow(3.05, -0.0, Y2, 'n'); arrow(1.2, -2.75, Y2, 'w'); arrow(-4.15, -2.0, Y2, 's'); arrow(-6.0, 0, Y2, 'w');
    arrow(-11.0, 0.6, Y2, 'n'); arrow(-12.0, 6.6, Y2, 's');

    pad(0, 10.8, SW, 1.2, C.startO);
    pad(-12.0, 9.6, Y2, 0.9, C.finG);
    const Z = (id, n, x0, x1, z0, z1, y0, y1) => ({ id, n, x0, x1, z0, z1, y0, y1 });
    const cqb = {
      id: 'cqb5', start: [0, SW, 10.8], startYaw: 0, finish: [-12.0, Y2, 9.6], finishR: 1.4,
      zones: [
        Z(1, 'Lobby', -5.92, 5.92, -0.92, 7.8, -1, 3.2), Z(2, 'Hotelbar', -15.7, -6.08, -0.92, 7.7, -1, 3.2), Z(3, 'Restaurant', -15.7, -2.08, -9.7, -1.08, -1, 3.2),
        Z(4, 'Hotelküche', -1.92, 8.92, -9.7, -1.08, -1, 3.2), Z(5, 'Personalgang', 9.08, 15.7, -9.7, -1.08, -1, 3.2), Z(6, 'Personaltreppe', 11.08, 15.7, -0.92, 7.7, -1, 3.4),
        Z(7, 'Hotelflur', -0.92, 15.7, -0.92, 1.2, 3.4, 7), Z(8, 'Zimmer 205', -0.92, 4.92, 1.08, 7.7, 3.4, 7), Z(9, 'Zimmer 202', -0.92, 4.92, -9.7, -1.08, 3.4, 7),
        Z(10, 'Zimmer 203', -6.92, -1.08, -9.7, -1.08, 3.4, 7), Z(11, 'Hotelflur West', -6.92, -1.08, -0.92, 0.92, 3.4, 7), Z(12, 'Suite', -15.7, -7.08, -1.92, 7.7, 3.4, 7),
        Z(13, 'Schlafzimmer', -15.7, -7.08, -9.7, -2.08, 3.4, 7), Z(14, 'Terrasse', -15.5, -8.5, 7.8, 10.6, 3.4, 8)
      ],
      route: [[0, SW, 8.4, 'Lobby'], [-6.0, Y1, 3.5, 'Hotelbar'], [-11.2, Y1, -1.0, 'Restaurant'], [-2.0, Y1, -6.6, 'Hotelküche'], [9.0, Y1, -2.5, 'Personalgang'],
        [12.5, Y1, -1.0, 'Personaltreppe'], [14.6, YM, 6.4, 'Zwischenpodest'], [12.2, Y2, 0.6, 'Hotelflur'], [3.05, Y2, 4.0, 'Zimmer 205'], [3.05, Y2, -2.6, 'Zimmer 202'],
        [-1.0, Y2, -2.75, 'Verbindungstür'], [-4.15, Y2, -1.0, 'Hotelflur West'], [-7.0, Y2, 0, 'Suite'], [-10.9, Y2, -4.6, 'Schlafzimmer'], [-12.0, Y2, 7.7, 'Terrasse']],
      targets: [
        // Vorfahrt
        tg(-6.6, SW, 9.0, 0, 'h', 0, 10.8), tg(6.8, SW, 9.2, 0, 'h', 0, 10.8, { armor: true }), tg(3.6, SW, 10.6, 0, 'c', 0, 10.8),
        // Lobby
        tg(4.9, Y1, 1.1, 1, 'h', 0, 7.6, { armor: true }), tg(-5.4, Y1, 1.2, 1, 'h', 0, 7.6), tg(0.0, Y1, 0.0, 1, 'h', 0, 7.6, { move: { ax: 'x', amp: 2.0, spd: 1.8, ph: 0 } }), tg(-4.0, Y1, 6.9, 1, 'c', 0, 7.6), tg(5.4, Y1, 5.8, 1, 'h', 0, 7.6, { ttl: 4.5 }),
        // Hotelbar
        tg(-15.0, Y1, 3.0, 2, 'h', -6, 3.5, { armor: true }), tg(-15.0, Y1, 6.4, 2, 'h', -6, 3.5), tg(-9.4, Y1, 7.2, 2, 'c', -6, 3.5), tg(-7.6, Y1, -0.4, 2, 'h', -6, 3.5, { shooter: true }),
        // Restaurant
        tg(-15.1, Y1, -9.1, 3, 'h', -11.2, -1.4, { shooter: true }), tg(-7.0, Y1, -5.5, 3, 'h', -11.2, -1.4, { move: { ax: 'x', amp: 1.6, spd: 2.0, ph: 0.5 } }), tg(-2.7, Y1, -9.1, 3, 'h', -11.2, -1.4, { armor: true }), tg(-11.0, Y1, -5.5, 3, 'c', -11.2, -1.4), tg(-2.7, Y1, -1.7, 3, 'h', -11.2, -1.4, { ttl: 4.5 }),
        // Hotelküche
        tg(2.0, Y1, -7.4, 4, 'h', -2, -6.6, { move: { ax: 'x', amp: 2.2, spd: 1.9, ph: 0.2 } }), tg(5.0, Y1, -1.7, 4, 'h', -2, -6.6, { armor: true }), tg(8.3, Y1, -6.0, 4, 'h', -2, -6.6, { shooter: true }), tg(-1.3, Y1, -1.7, 4, 'c', -2, -6.6),
        // Personalgang
        tg(15.1, Y1, -4.3, 5, 'h', 9, -2.5), tg(13.0, Y1, -9.2, 5, 'h', 9, -2.5, { armor: true }), tg(14.9, Y1, -3.4, 5, 'c', 9, -2.5),
        // Personaltreppe
        tg(11.7, YM, 7.2, 6, 'h', 14.6, 1.6, { ttl: 5.0 }), tg(12.0, Y2, 0.4, 6, 'h', 14.6, 4.6, { shooter: true }),
        // Hotelflur Ost
        tg(-0.4, Y2, 0.4, 7, 'h', 12.2, 0.3, { armor: true }), tg(9.4, Y2, -0.5, 7, 'h', 12.2, 0.3, { ttl: 4.0 }),
        // Zimmer 205 / 202 / 203
        tg(4.5, Y2, 1.6, 8, 'h', 3.05, 4.0), tg(0.5, Y2, 2.2, 8, 'c', 3.05, 1.1), tg(0.6, Y2, 7.1, 8, 'h', 3.05, 1.1, { armor: true }),
        tg(-0.4, Y2, -2.6, 9, 'h', 3.05, -1.2), tg(4.4, Y2, -6.5, 9, 'h', 3.05, -1.2, { shooter: true }), tg(1.6, Y2, -5.0, 9, 'c', 3.05, -1.2),
        tg(-6.4, Y2, -6.5, 10, 'h', -1.2, -2.75, { armor: true }), tg(-3.4, Y2, -4.6, 10, 'h', -1.2, -2.75, { move: { ax: 'x', amp: 1.4, spd: 2.0, ph: 0.9 } }), tg(-2.0, Y2, -9.1, 10, 'c', -1.2, -2.75),
        // Hotelflur West
        tg(-6.5, Y2, -0.5, 11, 'h', -4.15, -1.2, { shooter: true }),
        // Suite
        tg(-15.1, Y2, 1.0, 12, 'h', -7.2, 0, { armor: true }), tg(-8.0, Y2, 5.0, 12, 'h', -7.2, 0), tg(-13.4, Y2, 5.2, 12, 'h', -7.2, 0, { move: { ax: 'x', amp: 1.2, spd: 2.1, ph: 0.3 } }), tg(-9.0, Y2, 3.0, 12, 'c', -7.2, 0), tg(-12.6, Y2, -1.4, 12, 'h', -7.2, 0, { shooter: true }),
        // Schlafzimmer & Bad
        tg(-15.1, Y2, -9.1, 13, 'h', -10.9, -2.3, { armor: true }), tg(-9.6, Y2, -8.4, 13, 'h', -10.9, -2.3, { ttl: 4.0 }), tg(-7.6, Y2, -3.0, 13, 'h', -9.1, -3.9), tg(-12.6, Y2, -7.9, 13, 'c', -10.9, -2.3),
        // Terrasse
        tg(-9.0, Y2, 10.1, 14, 'h', -12.0, 8.1, { armor: true }), tg(-15.0, Y2, 10.1, 14, 'h', -12.0, 8.1)
      ]
    };
    const spawns = [[0, 1, 10.8], [-2.5, 1, 10.8], [2.5, 1, 10.8]];
    return { HX, HZ, spawns, items: [], cqb,
      env: { sun: [0.4, 0.42, 0.62], sunCol: [3.2, 2.4, 1.7], ambT: [0.34, 0.36, 0.48], ambB: [0.25, 0.21, 0.18], fog: [0.82, 0.74, 0.66], fogD: 0.0075, skyZ: [0.3, 0.38, 0.66], skyH: [0.96, 0.76, 0.56], sunC: [1, 0.74, 0.42], clouds: 0.5 } };
  }

  // ------------------------------------------------ CQB Level 6: Frachtschiff „Nordstern“ (Elite)
  // Route: Kai → Gangway → Vorschiff (Hauptdeck) → Lukentreppe in den Laderaum → Schott → Maschinenraum → Treppe in den Aufbau
  //        → Kombüse → Messe → Treppe → Kabinendeck (Kapitänskajüte, Offizierskabine) → Treppe → Brücke (Ziel)
  function buildCqb6(K) {
    const { B, D, Q } = K, T = cqbKit(K, 606);
    const { C, M, rr, dk, N, H, W, fq, pick, plaque, wall, slab, stair, railing, glaze, fakeWin, fakeDoor, blockBld, room, cab, books, shelfW, clut, pic, clock, ext, wtile, pipe, vpipe, arrow, tape,
      barrier, tapeLine, bin, bollard, manhole, rollDoor, wlamp, roadLamp, mast, crate, boxes3, barrel, pallets, jersey, sandbags, contM, car, acUnit, forklift, khouse, pad, tg, oct } = T;
    const HX = 40, HZ = 30, Y1 = 0.06, WL = -1.4, DY = 3.2, AH = 2.8, BY = DY + AH + 0.2, BR = BY + AH + 0.2, RO = BR + AH;
    const DR = { y0: 0, y1: 2.15 }, WI = { y0: 0.95, y1: 2.0, gl: 1 };
    const hull = [0.16, 0.2, 0.3], hullR = [0.5, 0.14, 0.12], sup = [0.88, 0.89, 0.87], deckC = [0.42, 0.36, 0.3], rust = [0.46, 0.27, 0.16], grn = [0.27, 0.38, 0.3];

    // ================================================================ Kai, Wasser, Absperrung
    B(-HX - 1, 8, HX + 1, HZ + 1, -1, 0, C.pad, M.concrete);                      // Kai
    B(-HX - 1, 8, HX + 1, 9, -3.2, -1, C.wall2, M.concrete);                       // Kaimauer
    B(-HX - 1, -HZ - 1, HX + 1, 8, -4.2, -3.2, C.sand, M.sand);                   // Hafenbecken (Grund)
    for (const [x0, z0, x1, z1] of [[-HX - 1, 6, HX + 1, 8], [-HX - 1, -HZ - 1, HX + 1, -6], [-HX - 1, -6, -28.5, 6], [24.5, -6, HX + 1, 6]]) D(x0, z0, x1, z1, WL - 0.02, WL, [0.12, 0.26, 0.34], M.glass);
    D(-200, -170, 200, 170, -3.0, -2.9, [0.1, 0.22, 0.3], M.glass);
    for (let i = 0; i < 30; i++) { const x = rr(-38, 38), z = rr(-28, -7); D(x, z, x + rr(0.8, 3), z + 0.05, WL, WL + 0.006, [0.3, 0.45, 0.52], M.glass); }
    B(-HX - 1, HZ, HX + 1, HZ + 1, 0, 6, C.wall2, M.concrete); B(-HX - 1, -HZ - 1, HX + 1, -HZ, -4, 6, C.wall2, M.concrete);
    B(-HX - 1, -HZ, -HX, HZ, -4, 6, C.wall2, M.concrete); B(HX, -HZ, HX + 1, HZ, -4, 6, C.wall2, M.concrete);
    for (let x = -HX + 1; x < HX; x += 2) D(x, 8.0, x + 0.06, 8.06, -3, 0, C.dark, M.metal);
    D(-HX, 8.0, HX, 8.25, 0, 0.02, C.yel, M.paint);
    for (let x = -36; x < 38; x += 6) if (Math.abs(x + 7.9) > 2) { D(x - 0.6, 7.75, x + 0.6, 8.0, -1.8, -0.2, C.blk, M.plain); }       // Fender
    for (const x of [-20, -12, 4, 14]) { B(x - 0.25, 8.5, x + 0.25, 9.0, 0, 0.55, C.dark, M.metal); D(x - 0.32, 8.43, x + 0.32, 9.07, 0.55, 0.65, C.dark, M.metal); }   // Poller
    for (const [x0, x1] of [[-20, -21.8], [14, 20.6]]) D(Math.min(x0, x1), 7.0, Math.max(x0, x1), 8.6, 0.4, 0.46, C.sand, M.plain);        // Festmacher
    // Kaikante: unsichtbare Wand bis auf die Gangway; Absperrungen seitlich und hinten
    W(-HX, 8.0, -8.7, 8.15, -3.2, 12); W(-7.1, 8.0, HX, 8.15, -3.2, 12);
    barrier('z', -24, 8.3, 22, 10); barrier('z', 18, 8.3, 22, 10); barrier('x', 22, -24, 18, 10);
    W(-HX, 8, -24.1, HZ, 0, 10); W(18.1, 8, HX, HZ, 0, 10);
    // Kai-Inhalt: Containerstapel, Portalkran, Gabelstapler, Lkw, Polizei, Lampen
    contM(-16, 12.0, 'x', true, 0); contM(-16, 12.0, 'x', false, 2.6); contM(-16, 14.6, 'x', false, 0);
    contM(4.5, 11.6, 'x', false, 0); contM(4.5, 14.2, 'x', true, 0); contM(4.5, 14.2, 'x', false, 2.6); contM(11.0, 13.0, 'z', true, 0);
    for (const x of [-30, -26]) for (const z of [9.2, 19]) { B(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 14, C.yel, M.metal); }
    D(-30.4, 9.0, -25.6, 19.2, 14, 15.2, C.yel, M.metal); D(-34, 13.6, -22, 14.6, 15.2, 16.2, C.yel, M.metal); D(-29, 13.8, -27, 14.4, 12.0, 15.2, C.dark, M.metal);
    forklift(-3.0, 13.0, 'x', 1, true, 0); pallets(-11, 10.4, 3, false); pallets(-10, 10.4, 2, false); crate(0.5, 10.4, 1.2, 1.2, 1.1);
    for (const [x, z] of [[-4.2, 10.0], [-4.8, 10.4], [-4.0, 10.7]]) barrel(x, z, 0);
    car('zv:Vehicle_Truck', 12.5, 19.2, Math.PI / 2, 2.5, 7.0, C.cB); car('kk:car_police', -20.5, 20.4, 0.4, 2.0, 4.5, C.white); car('kk:car_police', 15.6, 20.8, -0.6, 2.0, 4.5, C.white);
    for (const x of [-14, 0, 14]) mast(x, 21.6, Math.PI);
    for (let x = -22; x < 17; x += 3.2) D(x, 16.6, x + 1.6, 16.8, 0, 0.014, C.yel, M.paint);
    sandbags(-2.6, 16.4, -0.4, 16.9, 0, 1.0);
    // Kulisse: Lagerhallen, Kräne, weitere Schiffe
    blockBld(-40, 24, -10, 30, 11, C.shed, { faces: ['s'], fh: 3.4, lit: 0.08, parapet: false, m: M.roof }); blockBld(-6, 24, 34, 30, 9, C.wall2, { faces: ['s'], fh: 3.4, lit: 0.1 });
    for (const x of [-38, 32]) { D(x - 1.5, -22, x + 1.5, -18, WL, 4, hull, M.metal); D(x - 1.2, -21.7, x + 1.2, -18.3, 4, 8, sup, M.metal); }
    D(-10, -27, 30, -19, WL, 3.5, hullR, M.metal); D(-8, -26.5, 28, -19.5, 3.5, 8.6, C.cG, M.metal); D(24, -26, 29, -20, 8.6, 14, sup, M.metal);

    // ================================================================ Rumpf (x −22..22, z −6..6), Bug, Deck
    B(-22, -6, 22, 6, -3.2, Y1, C.steel, M.metal);                                  // Boden innen
    for (const [x0, z0, x1, z1] of [[-22, 5.7, 22, 6], [-22, -6, 22, -5.7]]) {
      const s = z0 > 0 ? 1 : -1, c = s > 0 ? 6 : -6;
      if (s > 0) { B(-22, z0, -8.6, z1, -3.2, DY + 1.1, hull, M.metal); B(-7.2, z0, 22, z1, -3.2, DY + 1.1, hull, M.metal); B(-8.6, z0, -7.2, z1, -3.2, DY, hull, M.metal); }
      else B(x0, z0, x1, z1, -3.2, DY + 1.1, hull, M.metal);
      fq('x', c, s, -22, 22, 0, 0.03, -3.2, WL + 0.35, hullR, M.metal); fq('x', c, s, -22, 22, 0, 0.035, WL + 0.35, WL + 0.5, C.white, M.paint);
      fq('x', c, s, -22, 22, 0, 0.04, DY + 0.95, DY + 1.1, C.white, M.paint);
      for (let x = -20; x < 21; x += 2.2) fq('x', c, s, x, x + 0.05, 0, 0.03, WL + 0.5, DY + 0.95, dk(hull, 0.85), M.metal);
      for (let i = 0; i < 18; i++) { const x = rr(-21, 20); fq('x', c, s, x, x + rr(0.1, 0.4), 0.02, 0.035, rr(WL + 0.6, 1.5), rr(1.6, 2.8), rust, M.metal); }   // Rostläufer
      plaque('NORDSTERN', 'x', c, s, s > 0 ? -15 : 15, DY + 0.7, 0.1, null, C.white);
      if (s > 0) { W(-22, z0, -8.6, z1, DY + 1.1, DY + 7); W(-7.2, z0, 22, z1, DY + 1.1, DY + 7); } else W(-22, z0, 22, z1, DY + 1.1, DY + 7);
    }
    B(-22, -5.7, -21.7, 5.7, -3.2, DY + 1.1, hull, M.metal); B(21.7, -5.7, 22, 5.7, -3.2, DY + 1.1, hull, M.metal);
    // Bug: verjüngte Stufen (fest) + Ankerklüse, Heck mit Ruder
    for (let i = 0; i < 6; i++) { const x0 = -22 - (i + 1) * 1.05, w = 6 - i * 0.95; B(x0, -w, x0 + 1.05, w, -3.2 + i * 0.15, DY + 1.1, hull, M.metal); D(x0 - 0.01, -w - 0.01, x0 + 1.06, w + 0.01, -3.2, WL + 0.35, hullR, M.metal); }
    W(-28.4, -6, -22, 6, DY + 1.1, DY + 7);
    for (const s of [-1, 1]) { D(-25.5, s * 3.9 - 0.3, -24.9, s * 3.9 + 0.3, DY - 0.4, DY + 0.2, C.dark, M.metal); }
    D(22, -1.0, 24.0, 1.0, -3.2, DY + 1.0, hull, M.metal); D(23.9, -0.15, 24.6, 0.15, -3.0, WL + 0.5, C.dark, M.metal);
    plaque('HAMBURG', 'z', 24.0, 1, 0, DY + 0.5, 0.07, null, C.white);
    // Hauptdeck mit Lukenöffnung (Treppe in den Laderaum) und Öffnung im Aufbau (Treppe aus dem Maschinenraum)
    slab(-21.7, -5.7, 21.7, 5.7, DY - 0.3, DY, [{ x0: -18.5, z0: -0.8, x1: -14.0, z1: 0.8 }, { x0: 13.0, z0: -4.6, x1: 17.5, z1: -3.2 }], deckC, M.metal);
    for (let x = -21.5; x < 21.6; x += 0.9) D(x, -5.7, x + 0.02, 5.7, DY, DY + 0.004, dk(deckC, 0.78), M.metal);
    D(-21.7, -0.08, -0.3, 0.08, DY, DY + 0.006, C.yel, M.paint);
    // Gangway (offene Stufen) mit Seitenwänden über dem Wasser
    stair(-8.6, 6.0, -7.2, 12.0, 0, DY, 'n', 14, C.steel, M.metal, { open: true, railL: true, railR: true, nose: C.yel });
    W(-8.7, 6.0, -8.6, 12.0, -3.2, 12); W(-7.2, 6.0, -7.1, 12.0, -3.2, 12);
    // Lukenöffnung: Süll + Geländer, offene Ostseite
    for (const [x0, z0, x1, z1] of [[-18.6, -0.9, -14.0, -0.8], [-18.6, 0.8, -14.0, 0.9], [-18.6, -0.9, -18.5, 0.9]]) { B(x0, z0, x1, z1, DY, DY + 0.35, C.yel, M.metal); }
    railing('x', -0.95, -18.6, -14.0, DY + 0.35, 0.8, C.yel); railing('x', 0.95, -18.6, -14.0, DY + 0.35, 0.8, C.yel);
    stair(-18.5, -0.8, -14.0, 0.8, Y1, DY, 'e', 13, C.steel, M.metal, { open: true, railL: true, railR: true, nose: C.yel });
    // Decksbarriere: Containerreihe (zweistöckig + unsichtbar) trennt Vorschiff und Achterschiff
    contM(1.0, -2.95, 'z', true, DY); contM(1.0, 2.95, 'z', false, DY); contM(1.0, -2.95, 'z', false, DY + 2.6); contM(1.0, 2.95, 'z', true, DY + 2.6);
    W(-0.22, -5.7, 2.22, 5.7, DY + 5.2, DY + 9);
    for (const z of [-4.3, 4.3]) { for (let k = 0; k < 4; k++) D(-0.24, z - 0.6 + k * 0.4, -0.2, z - 0.55 + k * 0.4, DY, DY + 5.2, C.dark, M.metal); }   // Zurrstangen
    // Vorschiff: Lukendeckel, Kranpodest, Winden, Poller, Tauwerk, Kisten
    B(-13.0, -4.6, -3.0, -1.4, DY, DY + 0.9, grn, M.metal); B(-13.0, 1.4, -3.0, 4.6, DY, DY + 0.9, grn, M.metal);
    for (let x = -12.6; x < -3.1; x += 1.25) for (const [z0, z1] of [[-4.6, -1.4], [1.4, 4.6]]) D(x, z0 - 0.01, x + 0.06, z1 + 0.01, DY, DY + 0.92, dk(grn, 0.75), M.metal);
    B(-20.8, 2.8, -19.4, 4.2, DY, DY + 1.8, C.yel, M.metal); D(-20.4, 3.2, -19.8, 3.8, DY + 1.8, DY + 6.5, C.yel, M.metal); D(-20.2, 3.4, -13, 3.6, DY + 6.0, DY + 6.4, C.yel, M.metal);   // Ladekran
    for (const [x, z] of [[-20.6, -3.4], [-6.0, -5.2], [-16.5, 5.0]]) { B(x - 0.5, z - 0.4, x + 0.5, z + 0.4, DY, DY + 0.8, C.cB, M.metal); for (const [z0] of [[z - 0.42]]) D(x - 0.35, z0, x + 0.35, z0 + 0.84, DY + 0.25, DY + 0.65, C.sand, M.plain); }
    for (const [x, z] of [[-21.0, 4.9], [-2.0, -4.9], [-16.0, -5.0]]) { B(x - 0.2, z - 0.2, x + 0.2, z + 0.2, DY, DY + 0.5, C.dark, M.metal); }
    crate(-20.6, 1.4, 1.1, 1.0, 1.0, DY); crate(-1.2, -2.6, 1.2, 1.2, 1.1, DY); boxes3(-1.0, -1.5, DY, 2);
    // Achterschiff-Deck (Kulisse hinter der Containerreihe) + Rettungsring
    for (const [x, z] of [[6, -4.6], [9, 4.8]]) B(x - 0.5, z - 0.4, x + 0.5, z + 0.4, DY, DY + 0.8, C.cB, M.metal);
    for (const x of [-10, 6]) { fq('x', 5.7, -1, x - 0.3, x + 0.3, 0, 0.08, DY + 0.4, DY + 1.0, C.red, M.paint); fq('x', 5.7, -1, x - 0.15, x + 0.15, 0.08, 0.09, DY + 0.55, DY + 0.85, C.white, M.paint); }

    // ================================================================ Unterdeck: Laderaum (Zone 2) und Maschinenraum (Zone 3)
    wall('z', -2.08, -1.92, -5.7, 5.7, Y1, DY - 0.3 - Y1, [{ a: -0.55, b: 0.55, y0: 0, y1: 2.05, lf: { h: 0, s: 1 } }], C.steel, M.metal, { dl: C.steel, dc: C.yel, fr: C.dark });
    room(-21.7, -5.7, -2.08, 5.7, Y1, DY - 0.3 - Y1, { fl: 'conc', flc: C.steel, gap: { e: [[-0.55, 0.55]] }, lampK: 'tube', lamps: [[-18, -3], [-12, -3], [-6, -3], [-18, 3], [-12, 3], [-6, 3]], noOut: true, noSw: true, sk: C.dark });
    contM(-11.5, 0.0, 'x', true, Y1); contM(-6.0, 3.8, 'x', false, Y1); contM(-15.0, -3.9, 'x', false, Y1);
    for (const [x, z] of [[-20.6, 4.6], [-20.6, 3.2], [-4.0, -4.8]]) crate(x, z, 1.1, 1.1, 1.1, Y1);
    pallets(-8.0, -4.6, 3, true, Y1); boxes3(-8.0, -4.6, Y1 + 0.42, 2); barrel(-3.0, 4.9, Y1); barrel(-3.6, 5.0, Y1);
    for (let x = -21; x < -2.5; x += 3) { D(x, -5.68, x + 0.12, -5.6, Y1, DY - 0.3, C.dark, M.metal); D(x, 5.6, x + 0.12, 5.68, Y1, DY - 0.3, C.dark, M.metal); }
    for (const z of [-2.0, 2.0]) for (let x = -20; x < -3; x += 0.5) D(x, z - 0.03, x + 0.3, z + 0.03, DY - 0.5, DY - 0.44, C.dark, M.metal);   // Kette
    plaque('LADERAUM 1', 'z', -21.7, 1, 0, 2.2, 0.06, C.dark, C.yel); plaque('SCHOTT', 'z', -2.08, -1, 0, 2.55, 0.035, C.dark, C.yel);
    room(-1.92, -5.7, 21.7, 5.7, Y1, DY - 0.3 - Y1, { fl: 'tile', flc: C.steel, ts: 0.6, gap: { w: [[-0.55, 0.55]] }, lampK: 'tube', lamps: [[2, 0], [8, 0], [14, 0], [19, 3], [6, -4.6], [6, 4.6]], noOut: true, noSw: true, sk: C.dark });
    for (const z of [-2.6, 2.6]) { // Hauptmaschinen mit Zylinderköpfen, Abgasleitungen, Laufgittern
      B(2.0, z - 1.0, 10.5, z + 1.0, Y1, Y1 + 2.0, C.mach, M.metal);
      for (let x = 2.6; x < 10.2; x += 1.2) { D(x, z - 0.5, x + 0.8, z + 0.5, Y1 + 2.0, Y1 + 2.35, dk(C.mach, 0.8), M.metal); D(x + 0.3, z - 0.15, x + 0.5, z + 0.15, Y1 + 2.35, DY - 0.32, C.steel, M.metal); }
      for (let x = 2.4; x < 10.3; x += 0.6) D(x, z + (z > 0 ? -1.02 : 0.98), x + 0.3, z + (z > 0 ? -0.98 : 1.02), Y1 + 0.4, Y1 + 1.6, C.dark, M.metal);
      D(1.6, z - 0.8, 2.0, z + 0.8, Y1, Y1 + 1.8, C.cR, M.metal);
    }
    for (const [x, z] of [[14.0, 2.6], [17.5, 2.6]]) { B(x - 1.1, z - 0.9, x + 1.1, z + 0.9, Y1, Y1 + 1.6, C.cB, M.metal); D(x - 0.9, z - 0.92, x + 0.9, z - 0.9, Y1 + 0.5, Y1 + 1.3, C.dark, M.metal); }   // Generatoren
    for (let k = 0; k < 5; k++) cab('x', -1, 12.6 + k * 0.85, 5.4, 0.8, 0.5, 2.0, Y1, C.wallD, { n: 1, noH: true, m: M.metal, led: true });   // Schaltschränke
    B(19.6, -1.2, 21.6, 0.4, Y1, Y1 + 1.1, C.wallD, M.metal); for (let x = 19.8; x < 21.4; x += 0.3) D(x, -1.22, x + 0.2, -1.2, Y1 + 0.7, Y1 + 1.0, pick([C.ledG, C.ledR, C.yel, C.screenL]), M.lamp);   // Leitstand
    for (const z of [-5.4, -5.1, 5.1]) pipe('x', -1.9, 21.6, z, DY - 0.6 + (z > 0 ? 0 : z * 0.05), 0.09, pick([C.cO, C.steel, C.cG]));
    for (const x of [4, 8]) vpipe(x, -0.0, Y1 + 0.2, DY - 0.3, 0.12, C.steel);
    plaque('MASCHINENRAUM', 'z', -1.92, 1, 3.6, 2.55, 0.035, C.dark, C.yel);
    // Treppe aus dem Maschinenraum in den Aufbau (steigt nach Osten)
    stair(13.0, -4.6, 17.5, -3.2, Y1, DY, 'e', 13, C.steel, M.metal, { open: true, railR: true, nose: C.yel });

    // ================================================================ Aufbau (x 12..21.7, z −5..5): A-Deck, B-Deck, Brücke
    const wsup = (y, h, opsS, opsN, opsW, opsE, o) => {
      wall('x', 4.7, 5.0, 12.0, 21.7, y, h, opsS, sup, M.metal, Object.assign({ fr: C.dark, ins: -1 }, o));
      wall('x', -5.0, -4.7, 12.0, 21.7, y, h, opsN, sup, M.metal, Object.assign({ fr: C.dark, ins: 1 }, o));
      wall('z', 12.0, 12.3, -4.7, 4.7, y, h, opsW, sup, M.metal, Object.assign({ fr: C.dark, ins: 1 }, o));
      wall('z', 21.4, 21.7, -4.7, 4.7, y, h, opsE, sup, M.metal, Object.assign({ fr: C.dark, ins: -1 }, o));
    };
    wsup(DY, AH, [{ a: 14, b: 15.2, ...WI }, { a: 17.2, b: 18.4, ...WI }, { a: 19.6, b: 20.6, ...DR, shut: 1 }], [{ a: 18.6, b: 19.8, ...WI }], [{ a: -2.6, b: -1.4, ...WI }, { a: 1.4, b: 2.6, ...WI }, { a: -0.5, b: 0.5, ...DR, shut: 1 }], [{ a: -1.0, b: 1.0, ...WI }]);
    wall('x', -1.0, -0.84, 12.3, 21.4, DY, AH, [{ a: 19.0, b: 20.0, ...DR, lf: { h: 0, s: 1 } }], C.white, M.metal);                   // Kombüse | Messe
    slab(12.0, -5.0, 21.7, 5.0, DY + AH, BY, [{ x0: 12.3, z0: 0.4, x1: 13.9, z1: 4.7 }], C.white, M.metal);
    stair(12.3, 0.4, 13.9, 3.8, DY, BY, 'n', 12, C.steel, M.metal, { open: true, railL: true, nose: C.yel });
    wsup(BY, AH, [{ a: 13.4, b: 14.4, ...WI }, { a: 15.6, b: 16.6, ...WI }, { a: 17.8, b: 18.8, ...WI }], [{ a: 15.0, b: 16.0, ...WI }, { a: 18.4, b: 19.4, ...WI }], [{ a: -3.0, b: -2.0, ...WI }, { a: 2.4, b: 3.4, ...WI }], [{ a: -0.5, b: 0.5, ...DR, shut: 1 }]);
    wall('x', -1.0, -0.84, 13.9, 21.4, BY, AH, [{ a: 17.0, b: 18.0, ...DR, lf: { h: 1, s: -1 } }], C.white, M.metal);                // Gang | Kapitänskajüte
    wall('x', 0.84, 1.0, 13.9, 19.74, BY, AH, [{ a: 16.0, b: 17.0, ...DR, lf: { h: 0, s: 1 } }], C.white, M.metal);                   // Gang | Kabine & Treppe
    wall('z', 19.74, 19.9, 1.0, 4.7, BY, AH, [], C.white, M.metal);
    wall('z', 13.9, 14.06, -4.7, -1.0, BY, AH, [], C.white, M.metal); wall('z', 13.9, 14.06, 1.0, 4.7, BY, AH, [], C.white, M.metal);
    slab(12.0, -5.0, 21.7, 5.0, BY + AH, BR, [{ x0: 19.9, z0: 0.9, x1: 21.4, z1: 4.0 }], C.white, M.metal);
    stair(19.9, 0.9, 21.4, 4.0, BY, BR, 's', 11, C.steel, M.metal, { open: true, railL: true, nose: C.yel });
    railing('z', 19.86, 0.9, 4.0, BR, 1.0, C.dark); railing('x', 0.86, 19.9, 21.4, BR, 1.0, C.dark);
    // Brücke: rundum verglast, Brückennocken
    wsup(BR, AH, [{ a: 12.6, b: 15.6, y0: 0.9, y1: 2.3, gl: 1 }, { a: 16.0, b: 19.4, y0: 0.9, y1: 2.3, gl: 1 }], [{ a: 12.6, b: 15.6, y0: 0.9, y1: 2.3, gl: 1 }, { a: 16.0, b: 21.0, y0: 0.9, y1: 2.3, gl: 1 }],
      [{ a: -4.4, b: -1.6, y0: 0.9, y1: 2.4, gl: 1 }, { a: -1.4, b: 1.4, y0: 0.9, y1: 2.4, gl: 1 }, { a: 1.6, b: 4.4, y0: 0.9, y1: 2.4, gl: 1 }], [{ a: -3.6, b: -1.0, y0: 0.9, y1: 2.3, gl: 1 }], { ins: 0 });
    B(11.8, -5.2, 21.9, 5.2, RO, RO + 0.25, sup, M.metal); D(11.6, -5.4, 22.1, 5.4, RO - 0.12, RO, C.dark, M.metal);
    for (const s of [-1, 1]) { B(13.5, s > 0 ? 5.0 : -7.4, 17.0, s > 0 ? 7.4 : -5.0, BR - 0.2, BR, sup, M.metal); railing('x', s * 7.35, 13.5, 17.0, BR, 1.05, C.dark); D(13.5, s > 0 ? 5.0 : -7.4, 17.0, s > 0 ? 7.4 : -5.0, BR + 1.05, BR + 1.1, sup, M.metal); }
    // Schornstein, Radarmast, Antennen, Horn, Positionslampen, Rettungsboote, Bullaugen
    D(18.6, -1.6, 21.2, 1.6, RO + 0.25, RO + 4.8, C.dark, M.metal); D(18.58, -1.62, 21.22, 1.62, RO + 2.6, RO + 3.5, C.red, M.paint); D(18.58, -1.62, 21.22, 1.62, RO + 2.9, RO + 3.2, C.white, M.paint);
    D(14.8, -0.15, 15.1, 0.15, RO + 0.25, RO + 4.6, C.white, M.metal); D(14.0, -0.1, 16.0, 0.1, RO + 3.8, RO + 3.95, C.white, M.metal); D(13.4, -0.06, 16.6, 0.06, RO + 4.4, RO + 4.5, C.dark, M.metal);
    D(14.92, -0.03, 14.98, 0.03, RO + 4.6, RO + 6.5, C.dark, M.metal); D(14.9, -0.08, 15.0, 0.08, RO + 4.4, RO + 4.55, C.lampR, M.lamp);
    for (const s of [-1, 1]) { D(15.0, s * 5.2 - 0.12, 15.3, s * 5.2 + 0.12, BR + 1.1, BR + 1.4, s > 0 ? C.ledG : C.lampR, M.lamp); }
    for (const s of [-1, 1]) {
      const z = s * 5.9;
      D(16.0, z - 0.8, 20.6, z + 0.8, BY + 0.6, BY + 1.8, C.cO, M.paint); D(16.2, z - 0.7, 20.4, z + 0.7, BY + 1.8, BY + 2.1, C.white, M.paint);
      for (const x of [16.4, 20.2]) D(x - 0.08, s > 0 ? 4.9 : z - 0.1, x + 0.08, s > 0 ? z + 0.1 : -4.9, BY + 1.8, BY + 2.6, C.dark, M.metal);
    }
    for (const y of [DY + 1.4, BY + 1.4]) for (let x = 13.0; x < 21; x += 1.6) for (const [c, s] of [[5.0, 1], [-5.0, -1]]) { if (y === DY + 1.4 && x > 13.5 && x < 18.6) continue; fq('x', c, s, x - 0.22, x + 0.22, 0, 0.04, y - 0.22, y + 0.22, C.dark, M.metal); fq('x', c, s, x - 0.16, x + 0.16, 0.04, 0.05, y - 0.16, y + 0.16, C.glass, M.glass); }
    W(11.9, -5.1, 21.8, 5.1, RO + 0.25, RO + 6);

    // ================================================================ Einrichtung Aufbau
    // --- Kombüse (Zone 4)
    room(12.3, -4.7, 21.4, -1.0, DY, AH, { fl: 'tile', flc: C.cR, ts: 0.3, gap: { s: [[19.0, 20.0]] }, lampK: 'tube', lamps: [[15, -2.0], [19.5, -3.0]], vent: true });
    for (const [x, k] of [[18.2, 1], [19.3, 0], [20.4, 2]]) {
      if (k === 1) { cab('x', 1, x, -4.35, 1.1, 0.7, 0.9, DY, C.dark, { n: 1, noH: true, top: C.dark, m: M.metal }); for (const ox of [-0.25, 0.25]) D(x + ox - 0.11, -4.55, x + ox + 0.11, -4.33, DY + 0.94, DY + 0.95, C.blk, M.metal); D(x - 0.6, -4.7, x + 0.6, -4.1, DY + 1.85, DY + 2.25, C.steel, M.metal); }
      else cab('x', 1, x, -4.35, 1.1, 0.7, 0.9, DY, C.steel, { n: 2, dr: 0.18, top: C.steel, m: M.metal });
    }
    cab('z', -1, 21.05, -2.2, 1.4, 0.7, 2.0, DY, C.steel, { n: 2, m: M.metal }); wtile('x', -4.7, 1, 17.6, 21.4, DY + 0.95, 0.8, C.tileW);
    cab('x', -1, 15.2, -1.3, 3.2, 0.6, 0.9, DY, C.steel, { n: 4, top: C.steel, m: M.metal }); clut(13.8, -1.55, 16.6, -1.05, DY + 0.94, 6);
    for (let x = 13.2; x < 17.3; x += 0.5) { D(x, -2.6, x + 0.02, -2.5, DY + 2.0, DY + AH, C.dark, M.metal); D(x - 0.1, -2.62, x + 0.14, -2.4, DY + 1.75, DY + 2.0, pick([C.steel, C.metal]), M.metal); }
    railing('x', -3.15, 13.0, 17.5, DY, 1.0, C.dark); railing('z', 12.95, -4.6, -3.2, DY, 1.0, C.dark);
    // --- Messe (Zone 5)
    room(12.3, -0.84, 21.4, 4.7, DY, AH, { fl: 'parq', flc: C.woodF, gap: { n: [[19.0, 20.0]], w: [[0.4, 4.7]] }, lamps: [[16.5, 1.5], [19.5, 3.0]] });
    for (const z of [1.4, 3.6]) { H(15.0, z - 0.45, 19.4, z + 0.45, DY, DY + 0.76, C.woodL, M.wood); Q('fu:table', 17.2, z, 0, [4.4, 0.76, 0.9], { y: DY }); D(15.0, z - 0.47, 19.4, z + 0.47, DY + 0.76, DY + 0.77, C.white, M.plain); clut(15.2, z - 0.35, 19.2, z + 0.35, DY + 0.77, 6); }
    for (const x of [15.6, 16.8, 18.0, 19.0]) { Q('fu:chair', x, 0.6, 0, 0.85, { y: DY }); Q('fu:chair', x, 2.4, Math.PI, 0.85, { y: DY }); }
    cab('z', -1, 21.1, 3.0, 2.6, 0.55, 0.95, DY, C.woodD, { n: 4, top: C.woodD }); Q('fu:kitchenCoffeeMachine', 21.1, 2.2, -Math.PI / 2, 0.42, { y: DY + 0.95 });
    fq('z', 21.4, -1, 0.0, 1.4, 0, 0.06, DY + 1.3, DY + 2.1, C.dark, M.metal); fq('z', 21.4, -1, 0.06, 1.34, 0.06, 0.065, DY + 1.36, DY + 2.04, C.screenL, M.lamp);
    pic('x', 4.7, -1, 15.6, 17.2, DY + 1.2, DY + 2.0, C.cB); clock('x', -0.84, 1, 16.0, DY + 2.1);
    plaque('MESSE', 'x', -0.84, 1, 19.5, DY + 2.45, 0.035, C.dark, C.white);
    // --- Kabinengang (Zone 6)
    room(13.9, -0.84, 21.4, 0.84, BY, AH, { fl: 'carpet', flc: C.carpetB, gap: { n: [[17.0, 18.0]], s: [[16.0, 17.0], [19.9, 21.4]], w: [[-0.84, 0.84]] }, lampK: 'panel', lamps: [[16, 0], [19.5, 0]] });
    room(12.3, -4.7, 13.9, 4.7, BY, AH, { fl: 'carpet', flc: C.carpetB, gap: { e: [[-0.84, 0.84]] }, noSmoke: true, lamps: [[13.1, -2.5]] });
    cab('x', 1, 13.1, -4.45, 1.4, 0.4, 1.9, BY, C.steel, { n: 3, m: M.metal }); ext(13.6, -0.8, BY); for (const a of [15.0, 19.0]) pic('x', -0.84, 1, a, a + 0.8, BY + 1.2, BY + 1.9);
    plaque('BRUECKE', 'x', 0.84, -1, 20.6, BY + 2.5, 0.035, C.dark, C.white); plaque('KAPITAEN', 'x', -0.84, 1, 17.5, BY + 2.45, 0.03, C.dark, C.yel);
    // --- Kapitänskajüte (Zone 7)
    room(14.06, -4.7, 21.4, -1.0, BY, AH, { fl: 'parq', flc: C.woodF2, gap: { s: [[17.0, 18.0]] }, lamps: [[17.7, -2.8]] });
    H(19.4, -4.7, 21.4, -2.6, BY, BY + 0.6, C.fabric, M.plain); Q('fu:bedDouble', 20.4, -3.65, -Math.PI / 2, [2.1, 0.6, 2.0], { y: BY });
    H(14.4, -4.5, 16.2, -3.6, BY, BY + 0.78, C.woodD, M.wood); Q('fu:table', 15.3, -4.05, 0, [1.8, 0.78, 0.9], { y: BY }); clut(14.5, -4.4, 16.1, -3.7, BY + 0.78, 5); Q('fu:chairCushion', 15.3, -3.2, Math.PI, 0.85, { y: BY });
    cab('z', 1, 14.36, -2.0, 1.4, 0.55, 2.0, BY, C.woodD, { n: 2 }); B(17.4, -4.6, 18.2, -4.0, BY, BY + 0.9, C.dark, M.metal);
    D(14.1, -2.6, 14.12, -1.4, BY + 1.2, BY + 2.0, C.plasY, M.paint);
    // --- Offizierskabine (Zone 8)
    room(14.06, 1.0, 19.74, 4.7, BY, AH, { fl: 'carpet', flc: C.carpet, gap: { n: [[16.0, 17.0]] }, lamps: [[17, 2.8]] });
    H(17.6, 3.6, 19.7, 4.7, BY, BY + 0.55, C.cB, M.plain); D(17.6, 3.6, 19.7, 4.7, BY + 0.55, BY + 0.6, C.white, M.plain);
    cab('x', -1, 15.2, 4.4, 1.6, 0.5, 0.76, BY, C.woodD, { n: 2, top: C.woodD }); clut(14.5, 4.2, 15.9, 4.6, BY + 0.76, 3); cab('z', 1, 14.36, 2.0, 1.2, 0.55, 2.0, BY, C.woodD, { n: 2 });
    // --- Brücke (Zone 9, Ziel)
    room(12.3, -4.7, 21.4, 4.7, BR, AH, { fl: 'tile', flc: C.tileD, ts: 0.6, gap: { n: [[19.9, 21.4]] }, lampK: 'panel', lamps: [[14, -2], [14, 2], [18, 0]] });
    H(12.4, -4.2, 13.2, 4.2, BR, BR + 1.0, C.wallD, M.metal); D(12.4, -4.2, 13.4, 4.2, BR + 0.96, BR + 1.02, C.dark, M.metal);
    for (let z = -4.0; z < 4.0; z += 0.7) { D(12.8, z, 13.3, z + 0.5, BR + 1.02, BR + 1.32, C.dark, M.metal); D(13.3, z + 0.04, 13.31, z + 0.46, BR + 1.05, BR + 1.29, pick([C.screen, C.screenL, C.ledG]), M.lamp); for (let k = 0; k < 3; k++) D(12.55 + k * 0.14, z + 0.1, 12.63 + k * 0.14, z + 0.2, BR + 1.02, BR + 1.05, pick([C.ledG, C.ledR, C.yel]), M.lamp); }
    B(14.2, -0.3, 14.8, 0.3, BR, BR + 1.0, C.dark, M.metal); D(14.1, -0.35, 14.15, 0.35, BR + 1.0, BR + 1.4, C.woodD, M.wood); D(14.12, -0.06, 14.16, 0.06, BR + 0.8, BR + 1.6, C.woodD, M.wood);   // Steuerrad
    B(16.8, -3.4, 18.4, -2.2, BR, BR + 1.0, C.woodD, M.wood); D(16.7, -3.5, 18.5, -2.1, BR + 1.0, BR + 1.03, C.plasB, M.paint); clut(16.9, -3.3, 18.3, -2.3, BR + 1.03, 4);   // Kartentisch
    B(16.8, 2.2, 17.6, 3.0, BR, BR + 1.1, C.dark, M.metal); D(16.85, 2.25, 17.55, 2.95, BR + 1.1, BR + 1.12, [0.1, 0.4, 0.2], M.lamp);   // Radar
    Q('fu:chairCushion', 13.9, 1.6, -Math.PI / 2, 0.85, { y: BR }); Q('fu:chairCushion', 13.9, -1.6, -Math.PI / 2, 0.85, { y: BR });
    cab('z', -1, 21.1, -3.0, 1.2, 0.5, 1.9, BR, C.steel, { n: 2, m: M.metal }); clock('z', 21.4, -1, -0.4, BR + 2.1);
    plaque('NORDSTERN', 'z', 12.3, 1, 0, BR + 2.6, 0.05, C.dark, C.white);

    // ================================================================ Wegpfeile
    arrow(-7.9, 14.0, 0, 'n'); arrow(-7.9, 4.4, DY, 'w'); arrow(-13.4, 0, DY, 'w'); arrow(-19.2, 0, Y1, 's'); arrow(-15.0, 2.8, Y1, 'e'); arrow(-4.0, 0, Y1, 'e');
    arrow(5.0, 0, Y1, 'e'); arrow(12.0, -3.9, Y1, 'e'); arrow(18.6, -2.4, DY, 's'); arrow(16.2, 0.0, DY, 'w'); arrow(13.1, -0.2, BY, 'e'); arrow(19.0, 0, BY, 'e');

    pad(-7.9, 17.0, 0, 1.2, C.startO);
    pad(15.4, 0, BR, 0.9, C.finG);
    const Z = (id, n, x0, x1, z0, z1, y0, y1) => ({ id, n, x0, x1, z0, z1, y0, y1 });
    const cqb = {
      id: 'cqb6', start: [-7.9, 0, 17.0], startYaw: 0, finish: [15.4, BR, 0], finishR: 1.6,
      zones: [
        Z(1, 'Vorschiff', -21.7, -0.22, -5.7, 6.0, 3.0, 8), Z(1, 'Vorschiff', -8.6, -7.2, 6.0, 8.0, 1.0, 8), Z(2, 'Laderaum', -21.7, -2.08, -5.7, 5.7, -1, 3.0),
        Z(3, 'Maschinenraum', -1.92, 21.7, -5.7, 5.7, -1, 2.6), Z(4, 'Kombüse', 12.3, 21.4, -4.7, -1.0, 2.6, 5.8), Z(5, 'Messe', 12.3, 21.4, -0.84, 4.7, 2.6, 5.8),
        Z(6, 'Kabinengang', 12.3, 21.4, -0.84, 0.84, 5.8, 8.8), Z(6, 'Kabinengang', 12.3, 13.9, -4.7, 4.7, 5.8, 8.8), Z(6, 'Kabinengang', 19.9, 21.4, 0.84, 4.7, 5.8, 8.8), Z(7, 'Kapitänskajüte', 14.06, 21.4, -4.7, -1.0, 5.8, 8.8), Z(8, 'Offizierskabine', 14.06, 19.74, 1.0, 4.7, 5.8, 8.8),
        Z(9, 'Brücke', 12.3, 21.4, -4.7, 4.7, 8.8, 12)
      ],
      route: [[-7.9, 0, 12.4, 'Gangway'], [-7.9, DY, 5.2, 'Vorschiff'], [-13.6, DY, 0, 'Ladeluke'], [-18.9, Y1, 0, 'Laderaum'], [-2.0, Y1, 0, 'Schott'],
        [12.6, Y1, -3.9, 'Maschinenraum'], [18.0, DY, -3.9, 'Kombüse'], [19.5, DY, -0.92, 'Messe'], [13.1, DY, 4.25, 'Treppe'], [13.1, BY, 0.2, 'Kabinendeck'],
        [17.5, BY, -2.6, 'Kapitänskajüte'], [16.5, BY, 2.6, 'Offizierskabine'], [20.6, BY, 0.6, 'Treppe zur Brücke'], [19.4, BR, 4.35, 'Brücke']],
      targets: [
        // Kai
        tg(-14.2, 0, 10.4, 0, 'h', -7.9, 17, { shooter: true }), tg(1.4, 0, 9.9, 0, 'h', -7.9, 17, { armor: true }), tg(-4.6, 0, 11.6, 0, 'c', -7.9, 17), tg(-12.0, 0, 15.6, 0, 'h', -7.9, 17, { move: { ax: 'z', amp: 1.0, spd: 1.8, ph: 0 } }),
        // Vorschiff
        tg(-0.8, DY, 4.9, 1, 'h', -7.9, 5.2, { shooter: true }), tg(-20.8, DY, -1.6, 1, 'h', -7.9, 5.2, { armor: true }), tg(-8.0, DY, -5.2, 1, 'h', -7.9, 5.2, { move: { ax: 'x', amp: 3.0, spd: 1.8, ph: 0.4 } }),
        tg(-1.2, DY, -4.4, 1, 'h', -7.9, 5.2, { ttl: 4.0 }), tg(-14.2, DY, 5.1, 1, 'c', -7.9, 5.2),
        // Laderaum
        tg(-21.1, Y1, -5.1, 2, 'h', -18.9, 1.0, { armor: true }), tg(-15.6, Y1, 2.4, 2, 'h', -18.9, 0, { shooter: true }), tg(-8.0, Y1, 1.7, 2, 'h', -18.9, 1.7, { move: { ax: 'x', amp: 2.4, spd: 2.0, ph: 0.2 } }),
        tg(-2.6, Y1, -1.8, 2, 'h', -14, -1.8, { ttl: 4.0 }), tg(-11.0, Y1, -5.1, 2, 'c', -18.9, -1.0), tg(-2.6, Y1, 2.0, 2, 'h', -14, 2.0, { shooter: true }),
        // Maschinenraum
        tg(11.4, Y1, 0.0, 3, 'h', -1.5, 0, { armor: true }), tg(6.0, Y1, -4.9, 3, 'h', 1.0, -4.9, { shooter: true }), tg(6.0, Y1, 4.9, 3, 'h', 1.0, 4.9, { move: { ax: 'x', amp: 3.0, spd: 2.0, ph: 0.6 } }),
        tg(21.1, Y1, -3.6, 3, 'h', 12.6, -1.0, { ttl: 4.5 }), tg(18.6, Y1, 0.9, 3, 'c', 12.6, -1.0), tg(21.1, Y1, 4.9, 3, 'h', 12.6, 1.0, { shooter: true }),
        // Kombüse
        tg(12.8, DY, -2.0, 4, 'h', 18, -3.9, { armor: true }), tg(17.6, DY, -1.9, 4, 'h', 18, -3.9), tg(16.6, DY, -2.3, 4, 'c', 18, -3.9),
        // Messe
        tg(12.8, DY, -0.3, 5, 'h', 19.5, -0.6, { shooter: true }), tg(17.2, DY, 4.3, 5, 'h', 19.5, -0.6, { move: { ax: 'x', amp: 2.0, spd: 2.2, ph: 0.1 } }), tg(14.6, DY, 4.4, 5, 'h', 19.5, -0.6, { armor: true }), tg(14.6, DY, 2.5, 5, 'c', 19.5, -0.6),
        // Kabinengang
        tg(21.0, BY, -0.3, 6, 'h', 13.1, 0.3, { shooter: true }), tg(12.7, BY, -3.6, 6, 'h', 13.1, 0.3, { ttl: 4.0 }),
        // Kapitänskajüte
        tg(15.6, BY, -1.4, 7, 'h', 17.5, -1.2, { armor: true }), tg(21.0, BY, -1.4, 7, 'h', 17.5, -1.2, { shooter: true }), tg(17.0, BY, -4.4, 7, 'c', 17.5, -1.2),
        // Offizierskabine
        tg(19.2, BY, 1.5, 8, 'h', 16.5, 1.2), tg(14.6, BY, 3.0, 8, 'h', 16.5, 1.2, { armor: true }),
        // Brücke
        tg(12.9, BR, -4.4, 9, 'h', 20.6, 4.0, { shooter: true }), tg(12.9, BR, 4.4, 9, 'h', 20.6, 4.0, { armor: true }), tg(17.6, BR, -0.4, 9, 'h', 20.6, 4.0, { move: { ax: 'z', amp: 2.2, spd: 2.2, ph: 0.3 } }),
        tg(21.0, BR, -1.4, 9, 'h', 20.6, 4.0, { ttl: 4.0 }), tg(15.8, BR, 2.6, 9, 'c', 20.6, 4.0)
      ]
    };
    const spawns = [[-7.9, 1, 17.0], [-10.4, 1, 17.0], [-5.4, 1, 17.0]];
    return { HX, HZ, spawns, items: [], cqb,
      env: { sun: [0.5, 0.35, -0.6], sunCol: [2.9, 2.5, 2.2], ambT: [0.34, 0.4, 0.52], ambB: [0.2, 0.22, 0.24], fog: [0.62, 0.68, 0.74], fogD: 0.011, skyZ: [0.26, 0.36, 0.52], skyH: [0.7, 0.74, 0.78], sunC: [0.96, 0.86, 0.7], clouds: 0.85 } };
  }

  // =========================================================================
  // Karte „Gutshof“ (Punkt erobern): kleiner, spiegelsymmetrischer Weiler (West = Rot, Ost = Blau).
  // Mitte: ummauerter Hof mit Brunnen und Eroberungspunkt, im Norden die Scheune mit zwei Heuböden,
  // im Süden das Gasthaus mit Laubengang. Davor je Seite: Torhaus-Gasse mit Wehrturm (Dachplattform)
  // und Wachhaus (Dach), Bauernhaus (Obergeschoss + Balkon), Schmiede (Dachterrasse), Sandsack-Stellungen,
  // Heuwagen, Mauern und Gassen. Alle Häuser sind begehbar, Fenster sind offen (Fenstersprung).
  // Die Westhälfte wird mit einem gespiegelten Zeichenkontext noch einmal als Osthälfte gebaut:
  // gleiche Kollision, gleiche Zufallsfolge, aber eigene Farben je Team.
  // =========================================================================
  function buildHof(K) {
    const HX = 32, HZ = 26, Y1 = 0.06, Y2 = 3.5, H1 = 3.3, H2 = 2.8, YR = Y2 + H2, TK = 0.3, M = MAT;
    const ST = [0.62, 0.6, 0.56], STD = [0.46, 0.44, 0.41], STL = [0.74, 0.72, 0.66], BM = [0.33, 0.22, 0.13], BMl = [0.45, 0.31, 0.19], BMd = [0.26, 0.17, 0.1];
    const HAY = [0.84, 0.72, 0.36], HAYd = [0.7, 0.58, 0.26], COB = [0.5, 0.49, 0.46], COBd = [0.4, 0.39, 0.37], DIRT = [0.5, 0.41, 0.29], GR = [0.36, 0.5, 0.27], GR2 = [0.3, 0.44, 0.22];
    const PAL = {
      c: { pl: [0.88, 0.83, 0.68], tl: [0.46, 0.3, 0.22], ac: [0.52, 0.42, 0.26], shu: [0.24, 0.4, 0.3] },
      w: { pl: [0.9, 0.78, 0.6], tl: [0.6, 0.26, 0.18], ac: [0.7, 0.17, 0.14], shu: [0.52, 0.15, 0.12] },
      e: { pl: [0.8, 0.85, 0.86], tl: [0.28, 0.33, 0.41], ac: [0.16, 0.36, 0.68], shu: [0.14, 0.3, 0.54] }
    };
    const mirror = k => ({
      B: (x0, z0, x1, z1, ...r) => k.B(-x0, z0, -x1, z1, ...r), D: (x0, z0, x1, z1, ...r) => k.D(-x0, z0, -x1, z1, ...r),
      P: (n, x, z, ry, ...r) => k.P(n, -x, z, -ry, ...r), Q: (m, x, z, ry, ...r) => k.Q(m, -x, z, -(ry || 0), ...r), hide: k.hide
    });
    const WI = (a, b, o) => Object.assign({ a, b, y0: 0.95, y1: 2.25 }, o || {});
    const DR = (a, b, o) => Object.assign({ a, b, y0: 0, y1: 2.3 }, o || {});
    const ZH = 0.62, ZW = 0.67; // Zinnen: Höhe über der Brüstung / Beginn der unsichtbaren Wand darüber (Lücke < 0,74 m = kein Hechten)
    const sym = list => { const o = []; for (const p of list) { o.push(p); o.push(Object.assign({}, p, { a: -p.b, b: -p.a }, p.lf ? { lf: { h: 1 - p.lf.h, s: p.lf.s } } : {})); } return o; };

    // ---------------------------------------------------------------- Werkzeugkasten je Zeichenkontext
    const tools = (Kx, seed, pal) => {
      const T = cqbKit(Kx, seed), { B, D, Q } = Kx;
      const { C, rr, dk, N, W, ab, fq, oct, pick, wall, slab, stair, railing, barrel, tree, gable, gwall, fence, sandbags, crate } = T;
      const X = Object.assign({}, T, { B, D, Q, M, pal });
      // Fachwerk auf einer Wandfläche (Deko); gaps = Öffnungen [a, b], die frei bleiben
      X.timber = (ax, c, s, a0, a1, y0, y1, gaps, braces) => {
        gaps = gaps || [];
        const hit = (a, b) => gaps.some(g => a < g[1] + 0.12 && b > g[0] - 0.12);
        fq(ax, c, s, a0, a1, 0, 0.05, y0, y0 + 0.14, BM, M.wood); fq(ax, c, s, a0, a1, 0, 0.05, y1 - 0.14, y1, BM, M.wood);
        const n = Math.max(1, Math.round((a1 - a0) / 1.4)), st = (a1 - a0) / n;
        for (let i = 0; i <= n; i++) { const a = a0 + st * i; if (!hit(a - 0.07, a + 0.07)) fq(ax, c, s, Math.max(a0, a - 0.07), Math.min(a1, a + 0.07), 0, 0.055, y0, y1, BM, M.wood); }
        if (braces) for (let i = 0; i < n; i++) {
          const u0 = a0 + st * i + 0.07, u1 = a0 + st * (i + 1) - 0.07; if (hit(u0, u1)) continue;
          const k = 6, dir = i % 2 ? 1 : -1, yb = y0 + 0.14, yh = y1 - y0 - 0.28;
          for (let j = 0; j < k; j++) { const f = j / k, g = (j + 1) / k, ua = dir > 0 ? u0 + (u1 - u0) * f : u1 - (u1 - u0) * g, ub = dir > 0 ? u0 + (u1 - u0) * g : u1 - (u1 - u0) * f; fq(ax, c, s, ua, ub + 0.05, 0, 0.05, yb + yh * f, yb + yh * g + 0.05, BM, M.wood); }
        }
      };
      X.post = (x, z, y0, y1, w) => { w = w || 0.14; B(x - w, z - w, x + w, z + w, y0, y1, BM, M.wood); };
      // Strohballen-Block (fest) mit Seilbändern und Halmen
      X.hayBlock = (x0, z0, x1, z1, h, y0) => {
        y0 = y0 || 0; B(x0, z0, x1, z1, y0, y0 + h, HAY, M.sand);
        for (let y = y0 + 0.55; y < y0 + h - 0.05; y += 0.55) D(x0 - 0.02, z0 - 0.02, x1 + 0.02, z1 + 0.02, y - 0.02, y + 0.02, HAYd, M.sand);
        for (const f of [0.28, 0.72]) { D(x0 + (x1 - x0) * f - 0.025, z0 - 0.02, x0 + (x1 - x0) * f + 0.025, z1 + 0.02, y0, y0 + h + 0.015, BM, M.wood); D(x0 - 0.02, z0 + (z1 - z0) * f - 0.025, x1 + 0.02, z0 + (z1 - z0) * f + 0.025, y0, y0 + h + 0.015, BM, M.wood); }
        for (let k = 0; k < 5; k++) { const ox = rr(x0 + 0.1, x1 - 0.1), oz = rr(z0 + 0.1, z1 - 0.1); D(ox - 0.12, oz - 0.02, ox + 0.12, oz + 0.02, y0 + h, y0 + h + 0.014, HAYd, M.sand); }
      };
      // Heuwagen: Kollision unsichtbar (N), Optik aus Deko; ax = Längsrichtung
      X.wagon = (x, z, ax, load) => {
        const L = 3.2, Wd = 1.5, hx = ax === 'x' ? L / 2 : Wd / 2, hz = ax === 'x' ? Wd / 2 : L / 2;
        N(x - hx, z - hz, x + hx, z + hz, 0, 1.0, BMl, M.wood);
        const r = (u0, u1, v0, v1, y0, y1, c, m) => ab(D, x, z, ax, u0, u1, v0, v1, y0, y1, c, m);
        r(-L / 2, L / 2, -Wd / 2, Wd / 2, 0.62, 0.8, BMl, M.wood);
        for (const sv of [-1, 1]) {
          r(-L / 2, L / 2, sv * Wd / 2 - 0.035, sv * Wd / 2 + 0.035, 0.8, 1.0, dk(BMl, 0.88), M.wood);
          for (const u of [-1.15, 1.15]) { r(u - 0.45, u + 0.45, sv * (Wd / 2 + 0.06) - 0.03, sv * (Wd / 2 + 0.06) + 0.03, 0.02, 0.92, BM, M.wood); r(u - 0.07, u + 0.07, sv * (Wd / 2 + 0.06) - 0.035, sv * (Wd / 2 + 0.06) + 0.035, 0.38, 0.56, STD, M.metal); }
        }
        r(-L / 2 - 1.4, -L / 2, -0.06, 0.06, 0.42, 0.5, BM, M.wood); r(-L / 2 - 1.5, -L / 2 - 1.3, -0.3, 0.3, 0.42, 0.5, BM, M.wood);
        if (load) {
          B(x - hx + 0.08, z - hz + 0.08, x + hx - 0.08, z + hz - 0.08, 1.0, 1.55, HAY, M.sand);
          r(-L / 2 + 0.02, L / 2 - 0.02, -Wd / 2 + 0.02, Wd / 2 - 0.02, 1.55, 1.585, HAYd, M.sand);
          for (const u of [-0.9, 0.9]) r(u - 0.03, u + 0.03, -Wd / 2 + 0.06, Wd / 2 - 0.06, 1.0, 1.6, BM, M.wood);
        }
      };
      // Trog (fest)
      X.trough = (x, z, ax, len, stone) => {
        const c = stone ? STD : BMl;
        ab(B, x, z, ax, -len / 2, len / 2, -0.4, 0.4, 0, 0.82, c, stone ? M.stone : M.wood);
        ab(D, x, z, ax, -len / 2 + 0.1, len / 2 - 0.1, -0.3, 0.3, 0.8, 0.83, C.pud, M.glass);
        ab(D, x, z, ax, -len / 2 - 0.03, len / 2 + 0.03, -0.43, -0.37, 0.78, 0.86, dk(c, 0.8), M.wood); ab(D, x, z, ax, -len / 2 - 0.03, len / 2 + 0.03, 0.37, 0.43, 0.78, 0.86, dk(c, 0.8), M.wood);
      };
      // Tisch (fest) mit Platte und Beinen
      X.table = (x, z, ax, len, wd, y0) => {
        wd = wd || 0.9; y0 = y0 || 0; ab(B, x, z, ax, -len / 2, len / 2, -wd / 2, wd / 2, y0, y0 + 0.78, BMl, M.wood);
        ab(D, x, z, ax, -len / 2 - 0.03, len / 2 + 0.03, -wd / 2 - 0.03, wd / 2 + 0.03, y0 + 0.74, y0 + 0.8, BM, M.wood);
        for (const u of [-1, 1]) for (const v of [-1, 1]) ab(D, x, z, ax, u * (len / 2 - 0.08) - 0.04, u * (len / 2 - 0.08) + 0.04, v * (wd / 2 - 0.08) - 0.04, v * (wd / 2 - 0.08) + 0.04, y0, y0 + 0.74, BMd, M.wood);
      };
      X.stool = (x, z, y0) => { y0 = y0 || 0; B(x - 0.2, z - 0.2, x + 0.2, z + 0.2, y0, y0 + 0.46, BM, M.wood); D(x - 0.23, z - 0.23, x + 0.23, z + 0.23, y0 + 0.42, y0 + 0.48, BMl, M.wood); };
      X.bunk = (x, z, ax, len, col, y0) => { // Bett (fest): Rahmen, Matratze, Kissen, Kopfteil
        y0 = y0 || 0; ab(B, x, z, ax, -len / 2, len / 2, -0.5, 0.5, y0, y0 + 0.5, BM, M.wood); ab(D, x, z, ax, -len / 2 + 0.05, len / 2 - 0.05, -0.46, 0.46, y0 + 0.5, y0 + 0.62, col || [0.78, 0.74, 0.66], M.plain);
        ab(D, x, z, ax, -len / 2 + 0.08, -len / 2 + 0.5, -0.4, 0.4, y0 + 0.62, y0 + 0.7, [0.92, 0.9, 0.84], M.plain); ab(D, x, z, ax, -len / 2 - 0.04, -len / 2 + 0.06, -0.52, 0.52, y0, y0 + 0.95, BMd, M.wood);
      };
      X.wardrobe = (x, z, ax, w, y0) => { y0 = y0 || 0; ab(B, x, z, ax, -w / 2, w / 2, -0.3, 0.3, y0, y0 + 1.95, BMl, M.wood); ab(D, x, z, ax, -w / 2 + 0.05, w / 2 - 0.05, -0.31, 0.31, y0 + 0.12, y0 + 1.85, BM, M.wood); ab(D, x, z, ax, -0.015, 0.015, -0.315, 0.315, y0 + 0.12, y0 + 1.85, BMd, M.wood); };
      // Kappe auf Mauerkrone + Zinnen
      // Zinnenkranz: Zinnen sind echte Kästen (0,62 m, schützen vor Schüssen), die Lücken dazwischen bleiben frei zum Durchschießen;
      // der unsichtbare Ring X.cap beginnt erst darüber (ZW). gaps = Zugangslücken [a, b] ohne Zinnen
      X.crown = (ax, c0, c1, a0, a1, y, merl, gaps) => {
        ab(D, 0, 0, ax, a0 - 0.04, a1 + 0.04, c0 - 0.05, c1 + 0.05, y, y + 0.08, STL, M.stone);
        if (merl) for (let a = a0 + 0.1; a < a1 - 0.4; a += 1.1) {
          if ((gaps || []).some(g => a < g[1] + 0.05 && a + 0.55 > g[0] - 0.05)) continue;
          ab(B, 0, 0, ax, a, a + 0.55, c0, c1, y + 0.08, y + ZH, ST, M.stone);
        }
      };
      // Banner in Teamfarbe an einer Wandfläche
      X.banner = (ax, c, s, a, w, y1, h) => {
        fq(ax, c, s, a - w / 2 - 0.05, a + w / 2 + 0.05, 0.02, 0.05, y1 - 0.06, y1 + 0.04, BMd, M.wood);
        fq(ax, c, s, a - w / 2, a + w / 2, 0.05, 0.07, y1 - h, y1 - 0.04, pal.ac, M.plain);
        fq(ax, c, s, a - w / 2, a + w / 2, 0.07, 0.085, y1 - h + 0.04, y1 - h + 0.14, [0.92, 0.88, 0.76], M.plain);
        fq(ax, c, s, a - 0.06, a + 0.06, 0.07, 0.085, y1 - h * 0.7, y1 - h * 0.3, [0.92, 0.88, 0.76], M.plain);
      };
      // Brunnenhäuschen (Mitte): massiver Steinbau (2,3 m) – sperrt zusammen mit den Mauerflügeln die lange Sichtachse Tor – Tor
      X.well = (x, z) => {
        B(x - 0.95, z - 0.95, x + 0.95, z + 0.95, 0, 2.3, ST, M.stone);
        D(x - 1.07, z - 1.07, x + 1.07, z + 1.07, 0, 0.45, STD, M.stone); D(x - 1.03, z - 1.03, x + 1.03, z + 1.03, 0.45, 0.55, STL, M.stone);
        D(x - 1.02, z - 1.02, x + 1.02, z + 1.02, 2.15, 2.3, STL, M.stone); D(x - 1.0, z - 1.0, x + 1.0, z + 1.0, 1.28, 1.34, STL, M.stone);
        for (const [ax, sgn] of [['x', -1], ['x', 1], ['z', -1], ['z', 1]]) {   // Rundbogen-Nische mit Eimer an jeder Seite
          const c = ax === 'x' ? x + sgn * 0.95 : z + sgn * 0.95, a = ax === 'x' ? z : x, e = sgn > 0 ? [c, c + 0.04] : [c - 0.04, c];
          const q = (u0, u1, y0, y1, col, m) => ax === 'x' ? D(e[0], a + u0, e[1], a + u1, y0, y1, col, m) : D(a + u0, e[0], a + u1, e[1], y0, y1, col, m);
          q(-0.4, 0.4, 0.62, 1.12, dk(ST, 0.42), M.stone); q(-0.3, 0.3, 1.12, 1.2, dk(ST, 0.42), M.stone); q(-0.2, 0.2, 1.2, 1.26, dk(ST, 0.42), M.stone);
          q(-0.12, 0.12, 0.7, 0.9, BMl, M.wood); q(-0.02, 0.02, 0.9, 1.2, BMd, M.wood);
        }
        for (let i = 0; i < 6; i++) { const f = 1 - i * 0.17; D(x - 1.35 * f, z - 1.35 * f, x + 1.35 * f, z + 1.35 * f, 2.3 + i * 0.2, 2.5 + i * 0.2, i % 2 ? pal.tl : dk(pal.tl, 0.88), M.roof); }
        D(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 3.5, 3.9, C.dark, M.metal); D(x - 0.14, z - 0.14, x + 0.14, z + 0.14, 3.45, 3.52, pal.ac, M.paint);
        D(x - 1.12, z - 0.12, x - 1.0, z + 0.12, 1.5, 1.9, BM, M.wood);   // Handkurbel
      };
      // Wandstärke-Ring unsichtbarer Wände über einer Brüstung (verhindert Klettern/Springen darüber)
      X.cap = (x0, z0, x1, z1, y, top, gaps) => {   // gaps: { n, s, w, e } = Listen [a, b] von Lücken (Zugang zum Dach)
        gaps = gaps || {};
        const seg = (ax, c0, c1, a0, a1, g) => { let cur = a0; for (const q of (g || []).slice().sort((u, v) => u[0] - v[0])) { if (q[0] > cur) ab(W, 0, 0, ax, cur, q[0], c0, c1, y, top); cur = q[1]; } if (cur < a1) ab(W, 0, 0, ax, cur, a1, c0, c1, y, top); };
        seg('x', z0, z0 + TK, x0, x1, gaps.n); seg('x', z1 - TK, z1, x0, x1, gaps.s); seg('z', x0, x0 + TK, z0 + TK, z1 - TK, gaps.w); seg('z', x1 - TK, x1, z0 + TK, z1 - TK, gaps.e);
      };
      // Bodenbretter als dünne Streifen – an Treppenöffnungen (holes) unterbrechen, sonst liegt eine „Decke“ über der Treppe
      X.strips = (ax, a0, a1, b0, b1, stepv, y, y2, col, mat, holes, w) => {
        for (let v = a0; v < a1; v += stepv) {
          let segs = [[b0, b1]];
          for (const h of holes || []) {
            const hv0 = ax === 'x' ? h.x0 : h.z0, hv1 = ax === 'x' ? h.x1 : h.z1, hb0 = ax === 'x' ? h.z0 : h.x0, hb1 = ax === 'x' ? h.z1 : h.x1;
            if (v + w <= hv0 || v >= hv1) continue;
            const nx = [];
            for (const [u0, u1] of segs) { if (hb1 <= u0 || hb0 >= u1) { nx.push([u0, u1]); continue; } if (u0 < hb0) nx.push([u0, hb0]); if (hb1 < u1) nx.push([hb1, u1]); }
            segs = nx;
          }
          for (const [u0, u1] of segs) { if (u1 - u0 < 0.05) continue; if (ax === 'x') D(v, u0, v + w, u1, y, y2, col, mat); else D(u0, v, u1, v + w, y, y2, col, mat); }
        }
      };
      // Wandschmuck je Außenfläche: Sockel außen (s = Seite der Außenfläche)
      X.ob = s => ({ fr: STL, nrad: 1, band: [{ s, c: STD, h: 0.8, m: M.stone }] });
      return X;
    };

    // ---------------------------------------------------------------- Mitte: Gelände, Hof, Scheune, Gasthaus
    const center = X => {
      const { B, D, Q, C, rr, dk, N, W, pick, wall, slab, stair, railing, barrel, tree, gable, gwall, crate } = X;
      const strips = X.strips;
      // Wiese, Wege, Hofpflaster
      B(-HX - 1, -HZ - 1, HX + 1, HZ + 1, -1, 0, GR, M.grass);
      D(-HX - 70, -HZ - 70, HX + 70, HZ + 70, -1.05, -0.02, GR2, M.grass);
      for (let i = 0; i < 80; i++) { const x = rr(-HX, HX), z = rr(-HZ, HZ), w = rr(1, 3.4), d = rr(1, 3.4); D(x, z, x + w, z + d, 0, 0.006, i % 2 ? GR2 : dk(GR, 1.07), M.grass); }
      D(-9.7, -9, 9.7, 9, 0, 0.016, COB, M.stone);
      for (let i = 0; i < 70; i++) { const x = rr(-9.4, 9.0), z = rr(-8.8, 8.4); D(x, z, x + rr(0.4, 1.4), z + rr(0.3, 1.1), 0.016, 0.021, i % 3 ? COBd : STL, M.stone); }
      D(-HX, -3, -10.3, 3, 0, 0.012, DIRT, M.sand); D(10.3, -3, HX, 3, 0, 0.012, DIRT, M.sand);
      D(-HX, -26, HX, -17, 0, 0.01, DIRT, M.sand); D(-HX, 17, HX, 26, 0, 0.01, DIRT, M.sand);
      D(-16, -26, -10, -9.3, 0, 0.011, DIRT, M.sand); D(10, -26, 16, -9.3, 0, 0.011, DIRT, M.sand); D(-16, 9, -10, 26, 0, 0.011, DIRT, M.sand); D(10, 9, 16, 26, 0, 0.011, DIRT, M.sand);
      for (let i = 0; i < 90; i++) { const x = rr(-HX, HX), z = pick([rr(-3, 3), rr(-25, -17), rr(17, 25)]); D(x, z, x + rr(0.3, 1.3), z + rr(0.3, 0.9), 0.012, 0.017, i % 2 ? dk(DIRT, 0.84) : dk(DIRT, 1.12), M.sand); }
      for (const sz of [-1.2, 1.2]) { D(-HX, sz - 0.12, -10.3, sz + 0.12, 0.012, 0.016, dk(DIRT, 0.78), M.sand); D(10.3, sz - 0.12, HX, sz + 0.12, 0.012, 0.016, dk(DIRT, 0.78), M.sand); }
      // Außenmauer Nord/Süd (Ost/West folgt je Seite)
      for (const sg of [-1, 1]) { gwall('x', sg * (HZ - 0.3), -HX, HX, 1.7, STD, 8); for (let x = -HX + 3; x < HX - 2; x += 5.2) D(x - 0.3, sg * (HZ - 0.3) - 0.25, x + 0.3, sg * (HZ - 0.3) + 0.25, 1.7, 1.95, STL, M.stone); }
      // Hof: Brunnen und Punktmarkierung (Ring)
      X.well(0, 0);
      for (const sg of [-1, 1]) {   // Mauerflügel am Brunnen: sperren die lange Sichtachse Tor – Tor (2,2 m hoch)
        const z0 = sg < 0 ? -3.4 : 1.0, z1 = sg < 0 ? -1.0 : 3.4;
        B(-0.3, z0, 0.3, z1, 0, 2.2, ST, M.stone);
        D(-0.4, z0 - 0.06, 0.4, z1 + 0.06, 2.2, 2.32, STL, M.stone); D(-0.36, z0 - 0.04, 0.36, z1 + 0.04, 0, 0.45, STD, M.stone);
        for (let z = Math.min(z0, z1) + 0.1; z < Math.max(z0, z1) - 0.3; z += 0.9) for (const sx of [-1, 1]) D(sx * 0.3 - (sx > 0 ? 0 : 0.03), z, sx * 0.3 + (sx > 0 ? 0.03 : 0), z + 0.5, 0.6, 2.1, dk(STD, 0.9), M.stone);
        const ze = sg * 3.4; D(-0.45, ze - 0.12, 0.45, ze + 0.12, 0, 2.5, STL, M.stone); D(-0.5, ze - 0.16, 0.5, ze + 0.16, 2.5, 2.6, STD, M.stone);
        D(-0.06, ze - 0.06, 0.06, ze + 0.06, 2.6, 3.1, C.dark, M.metal); D(-0.2, ze - 0.2, 0.2, ze + 0.2, 3.1, 3.5, [0.95, 0.85, 0.55], M.lamp); D(-0.26, ze - 0.26, 0.26, ze + 0.26, 3.5, 3.6, C.dark, M.metal);
      }
      for (let a = 0; a < 18; a++) { const ang = a / 18 * Math.PI * 2, r = 4.0; D(Math.cos(ang) * r - 0.2, Math.sin(ang) * r - 0.07, Math.cos(ang) * r + 0.2, Math.sin(ang) * r + 0.07, 0.021, 0.03, a % 2 ? C.yel : C.white, M.paint); }
      const PL = X.pal.pl, TL = X.pal.tl, SH = X.pal.shu;
      // ---------------- Scheune (Norden): x −10..10, z −17..−9
      const bw = (z0, z1, ops1, ops2, ins) => {
        wall('x', z0, z1, -10, 10, 0, H1, ops1, PL, M.plaster, { fr: BM, ins, shu: SH, nrad: 1, band: [{ s: -ins, c: STD, h: 0.7, m: M.stone }] });
        wall('x', z0, z1, -10, 10, Y2, H2, ops2, PL, M.plaster, { fr: BM, ins, shu: SH, nrad: 1 });
      };
      bw(-17, -16.7, sym([WI(8.1, 9.4), WI(4.4, 5.7)]).concat([DR(-1.8, 1.8, { y1: 3.0, bare: 1 })]), sym([WI(7.4, 8.8), WI(4.6, 6.0), WI(1.4, 2.8)]), 1);
      bw(-9.3, -9, sym([DR(4.9, 6.3, { lf: { h: 1, s: 1 } }), WI(8.1, 9.4)]).concat([DR(-2.6, 2.6, { y1: 3.0, bare: 1 })]), sym([WI(4.6, 6.4), WI(7.8, 9.0)]), -1);
      for (const sx of [-1, 1]) {
        const x0 = sx < 0 ? -10 : 9.7, x1 = sx < 0 ? -9.7 : 10;
        wall('z', x0, x1, -16.7, -9.3, 0, H1, [DR(-13.5, -11.9), WI(-16.1, -14.9), WI(-10.8, -9.8)], PL, M.plaster, { fr: BM, ins: -sx, shu: SH, nrad: 1, band: [{ s: sx, c: STD, h: 0.7, m: M.stone }] });
        wall('z', x0, x1, -16.7, -9.3, Y2, H2, [WI(-15.8, -14.2), WI(-12.6, -11.0)], PL, M.plaster, { fr: BM, ins: -sx, shu: SH, nrad: 1 });
      }
      X.timber('x', -9.0, 1, -9.8, 9.8, Y2 + 0.1, YR - 0.05, [[-9.0, -7.8], [-6.4, -4.6], [4.6, 6.4], [7.8, 9.0]], false);
      X.timber('x', -17, -1, -9.8, 9.8, Y2 + 0.1, YR - 0.05, [[-8.8, -7.4], [-6.0, -4.6], [-2.8, -1.4], [1.4, 2.8], [4.6, 6.0], [7.4, 8.8]], true);
      B(-9.7, -16.7, 9.7, -9.3, 0, Y1, DIRT, M.sand);
      for (let x = -9.5; x < 9.6; x += 0.9) D(x, -16.7, x + 0.02, -9.3, Y1, Y1 + 0.004, dk(DIRT, 0.82), M.sand);
      for (const sx of [-1, 1]) for (const z of [-15.5, -13.2, -10.9]) X.post(sx * 3.45, z, 0, H1, 0.17);
      for (let x = -3.3; x <= 3.4; x += 1.1) D(x - 0.1, -16.7, x + 0.1, -9.3, H1 + 2.2, H1 + 2.4, BM, M.wood);
      for (const sx of [-1, 1]) D(sx * 3.45 - 0.14, -16.7, sx * 3.45 + 0.14, -9.3, H1 - 0.1, H1 + 0.1, BM, M.wood);
      gable(-10, -17, 10, -9, YR, 2.4, 'x', TL, PL);
      // Heuböden und Treppen (west: sx = −1; m(v) liefert die jeweilige Seite)
      for (const sx of [-1, 1]) {
        const m = v => sx < 0 ? v : -v, lo = Math.min(m(-9.7), m(-3.5)), hi = Math.max(m(-9.7), m(-3.5));
        const hole = { x0: Math.min(m(-8.4), m(-4.2)), z0: -16.7, x1: Math.max(m(-8.4), m(-4.2)), z1: -15.0 };
        slab(lo, -16.7, hi, -9.3, H1, Y2, [hole], BMl, M.wood);
        strips('z', -16.5, -9.3, lo, hi, 0.7, Y2, Y2 + 0.004, BMd, M.wood, [hole], 0.03);
        stair(Math.min(m(-9.6), m(-4.2)), -16.6, Math.max(m(-9.6), m(-4.2)), -15.1, 0, Y2, sx < 0 ? 'e' : 'w', 19, BMl, M.wood, { railR: true, railCol: BMd });
        railing('z', m(-3.5), -15.0, -13.6, Y2, 1.05, BMd); railing('z', m(-3.5), -12.2, -9.3, Y2, 1.05, BMd);
        // Heu auf dem Boden (Deckung) und in der Halle
        X.hayBlock(sx * 8.6 - 0.75, -11.6, sx * 8.6 + 0.75, -10.8, 1.1, Y2); X.hayBlock(sx * 6.3 - 0.4, -14.9, sx * 6.3 + 0.4, -13.4, 1.1, Y2); X.hayBlock(sx * 9.1 - 0.4, -14.0, sx * 9.1 + 0.4, -12.5, 0.55, Y2);
        X.hayBlock(sx * 8.7 - 0.75, -10.4, sx * 8.7 + 0.75, -9.6, 1.65, 0);
        crate(sx * 2.6, -16.2, 1.0, 1.0, 1.1, 0, C.woodF); crate(sx * 2.6, -15.2, 0.8, 0.8, 0.8, 0, C.woodF2);
        barrel(sx * 2.2, -10.0, 0); barrel(sx * 2.9, -10.0, 0);
      }
      X.wagon(0, -13.0, 'x', true);
      // ---------------- Gasthaus (Süden): x −10..10, z 9..17
      const iw = (z0, z1, ops1, ops2, ins) => {
        wall('x', z0, z1, -10, 10, 0, H1, ops1, PL, M.plaster, { fr: BM, ins, shu: SH, nrad: 1, band: [{ s: -ins, c: STD, h: 0.7, m: M.stone }] });
        wall('x', z0, z1, -10, 10, Y2, H2, ops2, PL, M.plaster, { fr: BM, ins, shu: SH, nrad: 1 });
      };
      iw(9, 9.3, sym([WI(3.8, 5.2), WI(6.6, 8.0)]).concat([DR(-1.3, 1.3)]), sym([DR(2.0, 3.4), DR(6.0, 7.4), WI(8.4, 9.4)]), 1);
      iw(16.7, 17, sym([DR(6.0, 7.4), WI(1.2, 2.6), WI(3.6, 5.0), WI(8.2, 9.4)]), sym([WI(1.2, 2.6), WI(5.0, 6.4), WI(7.4, 8.6)]), -1);
      for (const sx of [-1, 1]) {
        const x0 = sx < 0 ? -10 : 9.7, x1 = sx < 0 ? -9.7 : 10;
        wall('z', x0, x1, 9.3, 16.7, 0, H1, [DR(9.7, 10.9), WI(13.4, 14.6), WI(15.3, 16.3)], PL, M.plaster, { fr: BM, ins: -sx, shu: SH, nrad: 1, band: [{ s: sx, c: STD, h: 0.7, m: M.stone }] });
        wall('z', x0, x1, 9.3, 16.7, Y2, H2, [WI(10.6, 12.0), WI(13.6, 15.0)], PL, M.plaster, { fr: BM, ins: -sx, shu: SH, nrad: 1 });
      }
      B(-9.7, 9.3, 9.7, 16.7, 0, Y1, C.woodF2, M.wood);
      for (let x = -9.5; x < 9.6; x += 0.6) D(x, 9.3, x + 0.02, 16.7, Y1, Y1 + 0.004, dk(C.woodF2, 0.82), M.wood);
      X.timber('x', 17, 1, -9.8, 9.8, Y2 + 0.1, YR - 0.05, [[-9.4, -8.2], [-7.4, -5.0], [-6.4, -5.0], [-2.6, -1.2], [1.2, 2.6], [5.0, 6.4], [7.4, 8.6], [8.2, 9.4]], true);
      X.timber('x', 9.0, -1, -9.8, 9.8, Y2 + 0.1, YR - 0.05, [[-9.4, -8.4], [-7.4, -6.0], [-3.4, -2.0], [2.0, 3.4], [6.0, 7.4], [8.4, 9.4]], false);
      gable(-10, 9, 10, 17, YR, 2.4, 'x', TL, PL);
      for (const sx of [-1, 1]) {
        const m = v => sx < 0 ? v : -v;
        stair(Math.min(m(-9.6), m(-8.1)), 11.0, Math.max(m(-9.6), m(-8.1)), 16.4, 0, Y2, 'n', 19, BMl, M.wood, { railR: sx < 0, railL: sx > 0, railCol: BMd });
      }
      const iholes = [{ x0: -9.7, z0: 11.0, x1: -8.0, z1: 15.1 }, { x0: 8.0, z0: 11.0, x1: 9.7, z1: 15.1 }];
      slab(-9.7, 9.3, 9.7, 16.7, H1, Y2, iholes, BMl, M.wood);
      strips('x', -9.5, 9.6, 9.3, 16.7, 0.6, Y2, Y2 + 0.004, BMd, M.wood, iholes, 0.02);
      for (const sx of [-1, 1]) wall('z', sx * 4.2 - 0.15, sx * 4.2 + 0.15, 9.3, 16.7, Y2, H2, [DR(11.4, 12.9)], PL, M.plaster, { fr: BM, ins: 1, nrad: 1, dl: BMl });
      // Laubengang über dem Hof
      B(-8.6, 6.9, 8.6, 9.0, H1, Y2, BMl, M.wood);
      for (let x = -8.5; x < 8.5; x += 0.55) D(x, 6.9, x + 0.02, 9.0, Y2, Y2 + 0.004, BMd, M.wood);
      for (const x of [-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4]) { X.post(x, 7.1, 0, H1, 0.1); D(x - 0.16, 6.95, x + 0.16, 7.25, H1 - 0.55, H1 - 0.3, BM, M.wood); }
      D(-8.7, 6.88, 8.7, 7.0, H1 - 0.12, H1, BM, M.wood);
      railing('x', 6.95, -8.6, 8.6, Y2, 1.05, BMd); railing('z', -8.55, 6.95, 9.0, Y2, 1.05, BMd); railing('z', 8.55, 6.95, 9.0, Y2, 1.05, BMd);
      X.banner('x', 9.0, -1, -6.5, 1.0, 3.0, 1.6); X.banner('x', 9.0, -1, 6.5, 1.0, 3.0, 1.6);
      D(-0.5, 8.5, 0.5, 8.62, 2.45, 3.0, BMl, M.wood); D(-0.4, 8.4, 0.4, 8.64, 2.5, 2.95, BM, M.wood);
      // Einrichtung Erdgeschoss
      B(-4.2, 14.2, 4.2, 14.9, 0, 1.1, BMl, M.wood);
      D(-4.3, 14.15, 4.3, 15.0, 1.1, 1.18, BM, M.wood); D(-4.2, 14.9, 4.2, 14.93, 0.1, 1.05, BMd, M.wood);
      for (let x = -3.6; x < 3.8; x += 0.6) D(x - 0.05, 14.4, x + 0.05, 14.5, 1.18, 1.46, [0.3, 0.45, 0.3], M.glass);
      for (let x = -4.0; x < 4.1; x += 1.0) { D(x - 0.4, 16.4, x + 0.4, 16.7, 1.0, 1.06, BMl, M.wood); D(x - 0.4, 16.4, x + 0.4, 16.7, 1.7, 1.76, BMl, M.wood); for (let k = 0; k < 3; k++) D(x - 0.3 + k * 0.28, 16.5, x - 0.22 + k * 0.28, 16.6, 1.06, 1.36, [0.4, 0.5, 0.3], M.glass); }
      for (const sx of [-1, 1]) {
        X.table(sx * 6.2, 12.0, 'x', 1.7, 0.9); X.stool(sx * 6.2, 11.1); X.stool(sx * 6.2, 13.3); X.table(sx * 6.2, 14.6, 'x', 1.7, 0.9); X.stool(sx * 5.3, 15.6);
        B(sx * 6.4 - 0.9, 16.1, sx * 6.4 + 0.9, 16.7, 0, 1.3, ST, M.stone); D(sx * 6.4 - 0.95, 16.05, sx * 6.4 + 0.95, 16.7, 1.3, 1.38, STL, M.stone);
        D(sx * 6.4 - 0.4, 16.5, sx * 6.4 + 0.4, 16.7, 1.38, 3.3, ST, M.stone); D(sx * 6.4 - 0.5, 16.62, sx * 6.4 + 0.5, 16.7, 0.2, 1.1, C.dark, M.plain);
        barrel(sx * 3.4, 16.2, 0); barrel(sx * 4.1, 16.2, 0);
        // Obergeschoss
        X.bunk(sx * 8.6, 16.1, 'x', 1.9, null, Y2); X.bunk(sx * 6.2, 16.1, 'x', 1.9, null, Y2); X.wardrobe(sx * 5.0, 9.8, 'x', 1.1, Y2);
        X.table(sx * 7.0, 12.8, 'x', 1.4, 0.8, Y2); X.table(sx * 1.8, 15.8, 'x', 1.6, 0.8, Y2); X.bunk(sx * 1.0, 10.0, 'x', 1.9, [0.7, 0.55, 0.5], Y2);
        crate(sx * 3.4, 11.0, 0.8, 0.8, 0.8, Y2, C.woodF); crate(sx * 3.4, 15.6, 0.9, 0.9, 1.0, Y2, C.woodF2);
      }
      // ---------------- Kulisse außerhalb: Hügel und Wald (nur Optik)
      const hill = (x, z, w, d, h, col) => { const n = 8; for (let i = 0; i < n; i++) { const f = 1 - i * 0.11; D(x - w * f / 2, z - d * f / 2, x + w * f / 2, z + d * f / 2, -1.04, h * Math.sin((i + 1) / n * Math.PI / 2) - 1.04, dk(col, 0.94 + i * 0.02), M.grass); } };
      for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + 0.3, r = 80 + rr(0, 20); hill(Math.cos(a) * r * 1.4, Math.sin(a) * r, rr(60, 110), rr(40, 70), rr(6, 12), [0.32, 0.47, 0.28]); }
      for (let i = 0; i < 26; i++) {
        const a = rr(0, 6.2832), r = rr(1, 1), ex = HX + rr(4, 26), ez = HZ + rr(4, 24), x = Math.cos(a) * ex * r, z = Math.sin(a) * ez * r;
        if (Math.abs(x) < HX + 3 && Math.abs(z) < HZ + 3) continue;
        tree(pick(['nt:CommonTree_3', 'nt:CommonTree_4', 'nt:BirchTree_1', 'nt:PineTree_1', 'nt:PineTree_2']), x, z, rr(6, 9));
      }
      for (const [x, z] of [[-13.0, -22.5], [13.0, -22.5], [-13.0, 22.5], [13.0, 22.5]]) tree('nt:CommonTree_3', x, z, 6.6);
      for (const [x, z] of [[-5.2, -20.5], [5.2, -20.5], [-5.2, 20.8], [5.2, 20.8]]) Q('nt:Bush_1', x, z, rr(0, 6.3), rr(0.8, 1.2));
    };

    // ---------------------------------------------------------------- je Seite (Westhälfte; Osten entsteht gespiegelt)
    const side = X => {
      const { B, D, Q, C, rr, dk, N, W, pick, wall, slab, stair, railing, barrel, tree, gable, gwall, fence, sandbags, crate, pal } = X;
      const strips = X.strips;
      const PL = pal.pl, TL = pal.tl, SH = pal.shu;
      // ---------------- Torpfeiler und Torbalken (Tor z −2,6..2,6)
      for (const [z0, z1] of [[-3.0, -2.6], [2.6, 3.0]]) {
        B(-10.55, z0, -9.75, z1, 0, 3.8, ST, M.stone); W(-10.55, z0, -9.75, z1, 3.8, 8);
        D(-10.62, z0 - 0.07, -9.68, z1 + 0.07, 0, 0.5, STD, M.stone); D(-10.62, z0 - 0.07, -9.68, z1 + 0.07, 3.8, 3.95, STL, M.stone);
      }
      D(-10.5, -3.0, -9.8, 3.0, 3.1, 3.4, BM, M.wood);
      for (const [z0, z1] of [[-2.95, -2.65], [2.65, 2.95]]) { D(-10.62, z0, -10.58, z1, 1.4, 3.3, pal.ac, M.plain); D(-10.64, z0, -10.6, z1, 1.5, 1.62, [0.92, 0.88, 0.76], M.plain); D(-10.62, z0 - 0.04, -10.57, z1 + 0.04, 3.3, 3.38, BMd, M.wood); }
      // ---------------- Wehrturm: x −16..−10, z −9..−3 (Plattform y 6,4)
      {
        const x0 = -16, x1 = -10, z0 = -9, z1 = -3, TH = 7.55, slit = (a, y) => ({ a: a - 0.32, b: a + 0.32, y0: y, y1: y + 0.95 });
        wall('x', z0, z0 + TK, x0, x1, 0, TH, [DR(-15.65, -14.25, { y1: 3.0 }), slit(-12.4, 1.15), slit(-11.0, 4.15)], ST, M.stone, Object.assign({ ins: 1 }, X.ob(-1)));
        wall('x', z1 - TK, z1, x0, x1, 0, TH, [slit(-13.6, 1.15), slit(-12.0, 4.15)], ST, M.stone, Object.assign({ ins: -1 }, X.ob(1)));
        wall('z', x0, x0 + TK, z0 + TK, z1 - TK, 0, TH, [slit(-7.4, 4.15), slit(-6.0, 1.15), slit(-4.4, 4.15)], ST, M.stone, Object.assign({ ins: 1 }, X.ob(-1)));
        wall('z', x1 - TK, x1, z0 + TK, z1 - TK, 0, TH, [slit(-8.0, 4.15), DR(-7.6, -6.2), slit(-5.6, 4.15), slit(-4.6, 1.15)], ST, M.stone, Object.assign({ ins: -1 }, X.ob(1)));
        X.cap(x0, z0, x1, z1, TH + ZW, 10);
        B(x0 + TK, z0 + TK, x1 - TK, z1 - TK, 0, Y1, STD, M.stone);
        // Läufe: unten nach Süden (1), oben zurück nach Norden (2) zur Dachplattform
        stair(-15.7, -8.7, -14.3, -4.4, 0, 3.2, 's', 16, STL, M.stone, { railR: true, railCol: BMd, nose: STD });
        slab(-15.7, -4.4, -10.3, -3.3, 3.0, 3.2, [], STL, M.stone);
        stair(-12.2, -7.7, -10.8, -3.4, 3.2, 6.4, 'n', 16, BMl, M.wood, { open: true, railL: true, railCol: BMd });
        railing('x', -4.4, -14.3, -12.3, 3.2, 1.05, BMd);
        slab(-15.7, -8.7, -10.3, -3.3, 6.2, 6.4, [{ x0: -12.2, z0: -7.7, x1: -10.8, z1: -4.0 }], STD, M.stone);
        for (const r of [[x0 + TK, z0 + TK, -12.2, z1 - TK], [-10.8, z0 + TK, x1 - TK, z1 - TK], [-12.2, z0 + TK, -10.8, -7.7], [-12.2, -4.0, -10.8, z1 - TK]]) D(r[0], r[1], r[2], r[3], 6.4, 6.404, COBd, M.stone);
        X.crown('x', z0, z0 + TK, x0, x1, TH, true); X.crown('x', z1 - TK, z1, x0, x1, TH, true); X.crown('z', x0, x0 + TK, z0, z1, TH, true); X.crown('z', x1 - TK, x1, z0, z1, TH, true);
        for (const y of [3.4, 6.3]) { D(x0 - 0.08, z0 - 0.08, x1, z0, y, y + 0.14, STL, M.stone); D(x0 - 0.08, z1, x1, z1 + 0.08, y, y + 0.14, STL, M.stone); D(x0 - 0.08, z0, x0, z1, y, y + 0.14, STL, M.stone); }
        X.banner('x', z0, -1, -13.0, 1.2, 6.2, 2.4); X.banner('z', x0, -1, -6.0, 1.2, 6.2, 2.4);
        crate(-14.9, -8.1, 0.8, 0.8, 0.8, 6.4, C.woodF); barrel(-15.0, -4.6, 6.4);
        crate(-11.0, -8.2, 0.9, 0.9, 0.9, Y1, C.woodF2); barrel(-11.0, -5.0, Y1); barrel(-11.7, -5.0, Y1); X.table(-13.2, -4.2, 'x', 1.4, 0.7);
        D(-13.2, -6.0, -13.12, -5.92, 2.5, 3.0, C.dark, M.metal); D(-13.3, -6.1, -13.02, -5.82, 2.3, 2.5, C.lamp, M.lamp);
      }
      // ---------------- Wachhaus: x −16..−10, z 3..9 (Flachdach als Stellung, Außentreppe an der Südseite)
      {
        const x0 = -16, x1 = -10, z0 = 3, z1 = 9, TH = 4.3;
        wall('x', z0, z0 + TK, x0, x1, 0, TH, [WI(-14.6, -13.2), WI(-12.4, -11.2)], PL, M.plaster, Object.assign({ ins: 1, shu: SH }, X.ob(-1)));
        wall('x', z1 - TK, z1, x0, x1, 0, TH, [WI(-15.0, -13.9), { a: -12.6, b: -11.2, y0: 3.2, y1: TH, bare: 1 }], PL, M.plaster, Object.assign({ ins: -1 }, X.ob(1)));
        wall('z', x0, x0 + TK, z0 + TK, z1 - TK, 0, TH, [DR(7.0, 8.4)], PL, M.plaster, Object.assign({ ins: 1, shu: SH }, X.ob(-1)));
        wall('z', x1 - TK, x1, z0 + TK, z1 - TK, 0, TH, [WI(3.8, 4.6), DR(5.0, 6.4)], PL, M.plaster, Object.assign({ ins: -1 }, X.ob(1)));
        X.cap(x0, z0, x1, z1, TH + ZW, 8, { s: [[-12.6, -11.2]] });
        B(x0 + TK, z0 + TK, x1 - TK, z1 - TK, 0, Y1, C.woodF2, M.wood);
        slab(x0 + TK, z0 + TK, x1 - TK, z1 - TK, 3.0, 3.2, [], BMl, M.wood);
        X.crown('x', z0, z0 + TK, x0, x1, TH, true); X.crown('x', z1 - TK, z1, x0, x1, TH, true, [[-12.6, -11.2]]); X.crown('z', x0, x0 + TK, z0, z1, TH, true); X.crown('z', x1 - TK, x1, z0, z1, TH, true);
        D(x0 + TK, z0 + TK, x1 - TK, z1 - TK, 3.2, 3.204, COBd, M.stone);
        stair(-15.9, 9.0, -11.4, 10.5, 0, 3.2, 'e', 16, STL, M.stone, { nose: STD });
        X.table(-13.0, 6.0, 'z', 1.6, 0.8); X.stool(-12.0, 5.4); X.stool(-12.0, 6.6); X.bunk(-14.2, 3.95, 'x', 1.9); crate(-11.0, 8.2, 0.8, 0.8, 0.8, Y1, C.woodF); barrel(-10.9, 4.6, Y1);
        for (let k = 0; k < 3; k++) D(-15.65, 4.6 + k * 0.5, -15.35, 4.85 + k * 0.5, 1.3, 2.1, C.steel, M.metal);
        crate(-13.4, 3.9, 0.9, 0.9, 0.9, 3.2, C.woodF); barrel(-11.0, 8.2, 3.2);
        X.banner('x', z0, -1, -13.0, 1.0, 3.0, 1.5);
      }
      // ---------------- Bauernhaus: x −26..−16, z −22..−13 (zwei Geschosse, Balkon zur Vorplatz-Seite)
      {
        const x0 = -26, x1 = -16, z0 = -22, z1 = -13;
        wall('x', z0, z0 + TK, x0, x1, 0, H1, [WI(-24.5, -23.1), WI(-21.0, -19.6), WI(-18.0, -17.0)], PL, M.plaster, Object.assign({ ins: 1, shu: SH }, X.ob(-1)));
        wall('x', z0, z0 + TK, x0, x1, Y2, H2, [WI(-24.5, -23.1), WI(-21.0, -19.6), WI(-18.0, -17.0)], PL, M.plaster, { fr: BM, ins: 1, nrad: 1, shu: SH });
        wall('x', z1 - TK, z1, x0, x1, 0, H1, [WI(-25.2, -24.0), DR(-22.2, -20.8), WI(-18.7, -17.5)], PL, M.plaster, Object.assign({ ins: -1, shu: SH }, X.ob(1)));
        wall('x', z1 - TK, z1, x0, x1, Y2, H2, [WI(-25.2, -24.0), DR(-22.2, -20.8), WI(-18.7, -17.5)], PL, M.plaster, { fr: BM, ins: -1, nrad: 1, shu: SH });
        wall('z', x0, x0 + TK, z0 + TK, z1 - TK, 0, H1, [WI(-20.4, -19.2), DR(-15.4, -13.9)], PL, M.plaster, Object.assign({ ins: 1, shu: SH }, X.ob(-1)));
        wall('z', x0, x0 + TK, z0 + TK, z1 - TK, Y2, H2, [WI(-20.4, -19.2), WI(-16.8, -15.6)], PL, M.plaster, { fr: BM, ins: 1, nrad: 1, shu: SH });
        wall('z', x1 - TK, x1, z0 + TK, z1 - TK, 0, H1, [WI(-20.8, -19.6), DR(-17.8, -16.4), WI(-15.2, -14.2)], PL, M.plaster, Object.assign({ ins: -1, shu: SH }, X.ob(1)));
        wall('z', x1 - TK, x1, z0 + TK, z1 - TK, Y2, H2, [WI(-20.8, -19.6), WI(-17.6, -16.4)], PL, M.plaster, { fr: BM, ins: -1, nrad: 1, shu: SH });
        wall('z', -21.15, -20.85, z0 + TK, z1 - TK, 0, H1, [DR(-18.6, -17.2)], PL, M.plaster, { fr: BM, ins: 1, nrad: 1, dl: BMl });
        wall('z', -21.15, -20.85, z0 + TK, z1 - TK, Y2, H2, [DR(-18.6, -17.2)], PL, M.plaster, { fr: BM, ins: 1, nrad: 1, dl: BMl });
        B(x0 + TK, z0 + TK, x1 - TK, z1 - TK, 0, Y1, C.woodF2, M.wood);
        stair(-25.65, -21.4, -24.15, -15.9, 0, Y2, 's', 19, BMl, M.wood, { railR: true, railCol: BMd });
        const bhole = { x0: -25.7, z0: -20.2, x1: -24.05, z1: -15.9 };
        slab(x0 + TK, z0 + TK, x1 - TK, z1 - TK, H1, Y2, [bhole], BMl, M.wood);
        strips('x', -25.6, -16.3, z0 + TK, z1 - TK, 0.6, Y2, Y2 + 0.004, BMd, M.wood, [bhole], 0.02);
        // Balkon zur Vorplatz-Seite
        B(-24.6, -13.0, -17.6, -11.6, H1, Y2, BMl, M.wood);
        for (let x = -24.5; x < -17.6; x += 0.55) D(x, -13.0, x + 0.02, -11.6, Y2, Y2 + 0.004, BMd, M.wood);
        for (const x of [-24.4, -19.0, -17.8]) { X.post(x, -11.75, 0, H1, 0.1); D(x - 0.16, -12.0, x + 0.16, -11.65, H1 - 0.55, H1 - 0.3, BM, M.wood); }
        railing('x', -11.65, -24.6, -17.6, Y2, 1.05, BMd); railing('z', -24.55, -13.0, -11.65, Y2, 1.05, BMd); railing('z', -17.65, -13.0, -11.65, Y2, 1.05, BMd);
        X.timber('x', z1, 1, x0 + 0.2, x1 - 0.2, Y2 + 0.1, YR - 0.05, [[-25.4, -23.8], [-22.4, -20.6], [-18.9, -17.3]], true);
        X.timber('x', z0, -1, x0 + 0.2, x1 - 0.2, Y2 + 0.1, YR - 0.05, [[-24.6, -23.0], [-21.1, -19.5], [-18.1, -16.9]], false);
        X.timber('z', x1, 1, z0 + 0.2, z1 - 0.2, Y2 + 0.1, YR - 0.05, [[-20.9, -19.5], [-17.7, -16.3]], true);
        gable(x0, z0, x1, z1, YR, 2.4, 'x', TL, PL);
        // Einrichtung: Kamin, Tische, Betten, Schränke, Kisten
        B(-22.9, -21.7, -21.4, -20.7, 0, 1.15, ST, M.stone); D(-23.0, -21.7, -21.3, -20.65, 1.15, 1.22, STL, M.stone); D(-22.6, -21.7, -21.7, -21.5, 1.22, 3.3, ST, M.stone); D(-22.7, -21.62, -21.6, -20.75, 0.1, 1.0, C.dark, M.plain);
        X.table(-23.2, -17.0, 'x', 1.8, 0.9); X.stool(-23.2, -18.0); X.stool(-23.2, -16.0); crate(-22.0, -14.1, 0.8, 0.8, 0.8, Y1, C.woodF); barrel(-22.8, -14.0, Y1);
        X.table(-18.4, -19.2, 'z', 1.6, 0.8); X.stool(-19.4, -19.2); X.stool(-17.4, -19.2); X.wardrobe(-20.45, -15.0, 'z', 1.2); X.bunk(-18.3, -21.2, 'x', 1.9, [0.7, 0.55, 0.5]);
        X.table(-18.6, -15.4, 'x', 1.4, 0.8);
        X.bunk(-22.0, -21.1, 'x', 1.9, null, Y2); X.bunk(-18.3, -21.1, 'x', 1.9, [0.7, 0.55, 0.5], Y2); X.wardrobe(-16.6, -15.4, 'z', 1.2, Y2); X.table(-22.5, -15.5, 'x', 1.4, 0.8, Y2);
        crate(-17.0, -17.8, 0.9, 0.9, 1.0, Y2, C.woodF2); crate(-25.2, -21.2, 0.8, 0.8, 0.8, Y2, C.woodF);
        X.banner('x', z1, 1, -23.6, 1.0, 3.0, 1.5);
      }
      // ---------------- Schmiede: x −26..−16, z 13..22 (Dachterrasse, Außentreppe an der Nordseite)
      {
        const x0 = -26, x1 = -16, z0 = 13, z1 = 22, TH = 4.6;
        wall('x', z0, z0 + TK, x0, x1, 0, TH, [{ a: -22.4, b: -20.8, y0: 3.5, y1: TH, bare: 1 }, DR(-19.6, -18.2), WI(-17.6, -16.6)], PL, M.plaster, Object.assign({ ins: 1 }, X.ob(-1)));
        wall('x', z1 - TK, z1, x0, x1, 0, TH, [WI(-24.8, -23.6), WI(-21.6, -20.4), WI(-18.4, -17.2)], PL, M.plaster, Object.assign({ ins: -1, shu: SH }, X.ob(1)));
        wall('z', x0, x0 + TK, z0 + TK, z1 - TK, 0, TH, [WI(14.2, 15.2), DR(16.5, 17.9), WI(19.4, 20.4)], PL, M.plaster, Object.assign({ ins: 1 }, X.ob(-1)));
        wall('z', x1 - TK, x1, z0 + TK, z1 - TK, 0, TH, [WI(14.4, 15.4), DR(17.0, 18.4), WI(19.8, 20.8)], PL, M.plaster, Object.assign({ ins: -1, shu: SH }, X.ob(1)));
        X.cap(x0, z0, x1, z1, TH + ZW, 8, { n: [[-22.4, -20.8]] });
        B(x0 + TK, z0 + TK, x1 - TK, z1 - TK, 0, Y1, STD, M.stone);
        slab(x0 + TK, z0 + TK, x1 - TK, z1 - TK, 3.3, 3.5, [], BMl, M.wood);
        D(x0 + TK, z0 + TK, x1 - TK, z1 - TK, 3.5, 3.504, COBd, M.stone);
        X.crown('x', z0, z0 + TK, x0, x1, TH, true, [[-22.4, -20.8]]); X.crown('x', z1 - TK, z1, x0, x1, TH, true); X.crown('z', x0, x0 + TK, z0, z1, TH, true); X.crown('z', x1 - TK, x1, z0, z1, TH, true);
        stair(-25.9, 11.5, -20.9, 13.0, 0, 3.5, 'e', 18, STL, M.stone, { nose: STD });
        B(-25.4, 20.4, -23.2, 21.7, 0, 1.0, ST, M.stone); D(-25.5, 20.3, -23.1, 21.7, 1.0, 1.08, STL, M.stone); D(-24.9, 21.4, -23.7, 21.7, 1.08, 3.3, ST, M.stone); D(-25.2, 20.5, -23.4, 21.35, 0.9, 1.0, [0.95, 0.4, 0.12], M.lamp);
        B(-22.0, 18.5, -21.3, 19.2, 0, 0.8, STD, M.stone); D(-22.1, 18.45, -21.2, 19.25, 0.8, 0.9, C.dark, M.metal); D(-21.9, 18.7, -20.9, 19.0, 0.9, 1.05, C.dark, M.metal);
        X.table(-19.0, 21.2, 'x', 2.4, 0.8); D(-20.0, 21.0, -19.6, 21.4, 0.78, 0.9, C.steel, M.metal); crate(-17.0, 19.0, 0.9, 0.9, 0.9, Y1, C.woodF);
        barrel(-17.0, 14.0, Y1); barrel(-17.0, 14.7, Y1); X.trough(-23.0, 15.4, 'x', 1.6, true); B(-25.4, 14.0, -24.2, 15.0, 0, 0.5, C.dark, M.plain);
        for (let k = 0; k < 4; k++) { const ox = rr(-25.3, -24.3), oz = rr(14.1, 14.9); D(ox - 0.1, oz - 0.1, ox + 0.1, oz + 0.1, 0.5, 0.66, [0.1, 0.1, 0.11], M.plain); }
        X.banner('x', z1, 1, -19.0, 1.0, 3.2, 1.5);
        crate(-25.0, 21.0, 0.8, 0.8, 0.8, 3.5, C.woodF); barrel(-17.0, 21.0, 3.5);
      }
      // ---------------- Hof: Deckung (Westhälfte)
      {
        sandbags(-5.2, -2.4, -4.4, 2.4, 0, 1.15);
        for (const zz of [-2.4, 2.4]) { B(-5.9, zz - 0.4, -4.4, zz + 0.4, 0, 0.6, [0.62, 0.55, 0.4], M.sand); D(-5.92, zz - 0.42, -4.38, zz + 0.42, 0.6, 0.62, dk([0.62, 0.55, 0.4], 0.8), M.sand); }
        X.wagon(-7.0, -5.2, 'z', true); X.trough(-6.5, 5.2, 'z', 2.2, true);
        crate(-9.0, -3.7, 1.0, 1.0, 1.0, 0, C.woodF); crate(-9.0, 3.7, 1.0, 1.0, 1.0, 0, C.woodF2); crate(-8.9, 4.7, 0.7, 0.7, 0.7, 0, C.woodF);
        X.hayBlock(-8.9, -8.5, -7.4, -7.7, 1.1); barrel(-9.1, -2.3, 0);
        sandbags(-9.5, -4.4, -8.7, -3.4, 0, 1.1); sandbags(-9.5, 3.4, -8.7, 4.4, 0, 1.1);
        B(-3.15, -7.05, -2.85, -6.75, 0, 0.5, STD, M.stone); D(-3.04, -6.94, -2.96, -6.86, 0.5, 4.6, C.steel, M.metal); D(-3.04, -6.94, -1.5, -6.86, 3.4, 4.5, pal.ac, M.plain);
      }
      // ---------------- Vorplatz
      {
        for (const sz of [-1, 1]) {
          const z0 = sz < 0 ? -4.25 : 3.9, z1 = sz < 0 ? -3.9 : 4.25;
          B(-24.5, z0, -20.0, z1, 0, 1.2, STD, M.stone); D(-24.55, z0 - 0.05, -19.95, z1 + 0.05, 1.2, 1.3, STL, M.stone);
          for (let x = -24.3; x < -20.2; x += 0.9) D(x, z0 - 0.02, x + 0.02, z1 + 0.02, 0.1, 1.2, dk(STD, 0.86), M.stone);
        }
        X.wagon(-20.2, -8.2, 'x', true); X.hayBlock(-23.3, 8.0, -21.8, 8.8, 1.1); X.hayBlock(-23.0, -7.5, -22.0, -6.7, 0.55);
        crate(-18.0, -5.6, 1.0, 1.0, 1.0, 0, C.woodF); crate(-17.9, -4.7, 0.7, 0.7, 0.7, 0, C.woodF2); crate(-18.0, 6.0, 1.0, 1.0, 1.0, 0, C.woodF); barrel(-19.0, 7.9, 0); barrel(-19.7, 7.9, 0);
        X.trough(-19.4, 10.6, 'x', 2.0, false);
      }
      // ---------------- Spawnhof (x −32..−26) und Außenmauer
      {
        gwall('z', -(HX - 0.3), -HZ, HZ, 1.7, STD, 8);
        for (let z = -HZ + 2; z < HZ - 1; z += 5.2) D(-(HX - 0.3) - 0.25, z - 0.3, -(HX - 0.3) + 0.25, z + 0.3, 1.7, 1.95, STL, M.stone);
        for (const sz of [-13, 13]) { fence('x', sz, -31.5, -30.3, 1.9, BMd, 6); fence('x', sz, -28.5, -26, 1.9, BMd, 6); }
        B(-29.5, -3.0, -29.15, 3.0, 0, 1.35, STD, M.stone); D(-29.55, -3.05, -29.1, 3.05, 1.35, 1.45, STL, M.stone);
        X.hayBlock(-31.3, -11.9, -30.2, -11.1, 1.1); X.hayBlock(-31.3, 11.1, -30.2, 11.9, 1.1); crate(-27.0, -11.4, 1.0, 1.0, 1.0, 0, C.woodF); crate(-27.0, 11.4, 1.0, 1.0, 1.0, 0, C.woodF2);
        barrel(-27.1, -10.3, 0); barrel(-27.1, 10.3, 0); X.hayBlock(-27.6, -0.4, -26.8, 0.4, 0.55);
        // offener Unterstand in der Nordwest-Ecke (Spawn-Seite) und in der Südwest-Ecke
        for (const sg of [-1, 1]) {
          const zc = sg * 17.0;
          B(-31.5, zc - 1.8, -31.2, zc + 1.8, 0, 2.7, BMl, M.wood); B(-31.5, zc - 1.8, -28.6, zc - 1.5, 0, 2.7, BMl, M.wood); B(-31.5, zc + 1.5, -28.6, zc + 1.8, 0, 2.7, BMl, M.wood);
          D(-31.7, zc - 2.0, -28.2, zc + 2.0, 2.7, 2.85, pal.tl, M.roof); D(-31.8, zc - 2.1, -28.1, zc + 2.1, 2.85, 2.93, dk(pal.tl, 0.85), M.roof);
          for (const dz of [-1.8, 1.8]) X.post(-28.4, zc + dz, 0, 2.7, 0.12);
          X.hayBlock(-31.0, zc - 1.2, -29.8, zc - 0.4, 0.55); X.hayBlock(-31.0, zc + 0.4, -30.2, zc + 1.2, 1.1);
        }
        tree('nt:CommonTree_3', -29.8, -23.2, 6.6); tree('nt:BirchTree_1', -29.8, 23.2, 6.2); tree('nt:CommonTree_4', -29.6, -21.2 + 0.0, 6.0);
      }
    };

    // ---------------------------------------------------------------- Aufbau
    center(tools(K, 7001, PAL.c));
    side(tools(K, 7002, PAL.w));
    side(tools(mirror(K), 7002, PAL.e));
    const spawns = [], zs = [-8, -6, -4, -2, 2, 4, 6, 8];
    zs.forEach((z, i) => { const x = i % 2 ? -28.2 : -30.7; spawns.push([x, 1.5, z]); spawns.push([-x, 1.5, z]); });
    const half = [[-12.6, -7.4], [-12.4, 7.3], [-22, 6.2], [-20.5, 15.6], [-23.0, -17.4], [-28.5, 7.0]];
    const items = [[0, 1, -10.6], [0, 1, 12.4]];
    for (const [x, z] of half) { items.push([x, 1, z]); items.push([-x, 1, z]); }
    return {
      HX, HZ, spawns, items, point: [0, 0, 0, 4.2],
      env: { sun: [0.5, 0.66, 0.42], sunCol: [3.2, 2.85, 2.3], ambT: [0.32, 0.38, 0.5], ambB: [0.22, 0.21, 0.17], fog: [0.78, 0.8, 0.82], fogD: 0.0055, skyZ: [0.26, 0.48, 0.82], skyH: [0.86, 0.84, 0.78], sunC: [1, 0.9, 0.7], clouds: 0.5 }
    };
  }

  // =========================================================================
  // Zusatzbauteile für Bergstation und Dschungeltempel: schräge Flächen (MAP.tris), Satteldächer, Nadelbäume, Felsen, Seile
  // =========================================================================
  function schraegKit(K, T) {
    const { B } = K, { ab, dk, N, rr } = T, M = MAT;
    const mid = l => { const o = [0, 0, 0]; for (const p of l) for (let i = 0; i < 3; i++) o[i] += p[i] / l.length; return o; };
    const F = (l, c, m, ref) => { for (let i = 1; i < l.length - 1; i++) K.T(l[0], l[i], l[i + 1], c, m, ref); }; // ebenes Vieleck
    // Körper aus Grund- und Deckfläche (gleiche Eckenzahl)
    const hull = (a, b, c, m, ct) => {
      const ref = mid(a.concat(b)), n = a.length;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; F([a[i], a[j], b[j], b[i]], c, m, ref); }
      F(b, ct || c, m, ref); F(a, c, m, ref);
    };
    // Balken oder Seil zwischen zwei Punkten (quadratischer Querschnitt)
    const beam = (p, q, w, c, m) => {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, hz = Math.hypot(d[0], d[2]) || 1e-6;
      const s = hz < 1e-3 ? [1, 0, 0] : [-d[2] / hz, 0, d[0] / hz], u = [(s[1] * d[2] - s[2] * d[1]) / l, (s[2] * d[0] - s[0] * d[2]) / l, (s[0] * d[1] - s[1] * d[0]) / l];
      const R4 = o => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [0, 1, 2].map(i => o[i] + (s[i] * a + u[i] * b) * w / 2));
      hull(R4(p), R4(q), c, m === undefined ? M.metal : m);
    };
    // durchhängendes Seil; f(Punkt, i) setzt z. B. Lämpchen
    const rope = (p, q, sag, w, c, n, f) => {
      let a = p;
      for (let i = 1; i <= n; i++) { const t = i / n, b = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t]; beam(a, b, w, c); if (f && i < n) f(b, i); a = b; }
    };
    // Satteldach mit echten Schrägen: First entlang ax, Überstand ov, optional Schneedecke; Kollision gestuft und unsichtbar
    const dach = (x0, z0, x1, z1, y, rise, ax, col, o) => {
      o = o || {};
      const ov = o.ov === undefined ? 0.7 : o.ov, A0 = ax === 'x' ? x0 : z0, A1 = ax === 'x' ? x1 : z1, V0 = ax === 'x' ? z0 : x0, V1 = ax === 'x' ? z1 : x1, vm = (V0 + V1) / 2, hv = (V1 - V0) / 2, k = rise / hv;
      const pt = (a, v, yy) => ax === 'x' ? [a, yy, v] : [v, yy, a];
      const lay = (e, in0, d0, d1, c, m) => { for (const s of [-1, 1]) { // Schicht von d0 bis d1 über der Dachfläche, in0 = Rücksprung
        const vo = vm + s * (hv + ov - in0), yo = y - (ov - in0) * k, a0 = A0 - e, a1 = A1 + e;
        hull([pt(a0, vo, yo + d0), pt(a1, vo, yo + d0), pt(a1, vm, y + rise + d0), pt(a0, vm, y + rise + d0)], [pt(a0, vo, yo + d1), pt(a1, vo, yo + d1), pt(a1, vm, y + rise + d1), pt(a0, vm, y + rise + d1)], c, m);
      } };
      lay(ov, 0, 0, 0.18, col, M.wood);
      if (o.snow) lay(ov - 0.06, 0.05, 0.18, 0.18 + o.snow, o.snowC, M.sand);
      if (o.wall) for (const a of [A0 + 0.02, A1 - 0.02]) F([pt(a, V0, y), pt(a, V1, y), pt(a, vm, y + rise)], o.wall, o.wm === undefined ? M.wood : o.wm, pt((A0 + A1) / 2, vm, y));
      const n = 6; for (let i = 0; i < n; i++) ab(N, 0, 0, ax, A0, A1, V0 + hv * i / n, V1 - hv * i / n, y + rise * i / n, y + rise * (i + 1) / n, col, M.wood);
    };
    // Zeltdach (Turm)
    const spitz = (x, z, r, y, h, col, m, n) => {
      n = n || 4; const l = []; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; l.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]); }
      for (let i = 0; i < n; i++) K.T(l[i], l[(i + 1) % n], [x, y + h, z], col, m, [x, y, z]);
      F(l, dk(col, 0.7), m, [x, y + h, z]);
    };
    // Nadelbaum aus Kegeln; cs = Farbe der verschneiten Spitzen
    const tanne = (x, z, h, y, cg, cs, o) => {
      o = o || {}; const n = 7, r = h * (o.w || 0.27), a0 = rr(0, 6.3), tr = h * 0.022 + 0.05, L = o.l || 3;
      beam([x, y - 0.3, z], [x, y + h * 0.3, z], tr * 2, [0.3, 0.21, 0.14], M.wood);
      for (let l = 0; l < L; l++) {
        const yb = y + h * (0.13 + 0.8 / L * l), R = r * (1 - l * 0.78 / L), yt = Math.min(y + h, yb + h * (1.35 / L)), c = dk(cg, 0.86 + 0.12 * l), tip = [x, yt, z], P = (k, i, j) => { const a = a0 + l * 0.4 + i / n * Math.PI * 2, q = 1 - k + (j ? 0.06 * (i % 2 ? 1 : -1) : 0); return [x + Math.cos(a) * R * q, yb + (yt - yb) * k, z + Math.sin(a) * R * q]; };
        for (let i = 0; i < n; i++) {
          const j = i + 1, ref = [x, yb, z];
          F([P(0, i, 1), P(0, j === n ? 0 : j, 1), P(0.34, j, 0), P(0.34, i, 0)], c, M.grass, ref);
          K.T(P(0.34, i, 0), P(0.34, j, 0), tip, cs || dk(c, 1.12), cs ? M.sand : M.grass, ref);
          K.T(P(0, i, 1), P(0, j === n ? 0 : j, 1), [x, yb + 0.05, z], dk(c, 0.6), M.grass, tip);
        }
      }
      if (o.solid) N(x - tr - 0.08, z - tr - 0.08, x + tr + 0.08, z + tr + 0.08, y - 0.5, y + h * 0.3, [0.3, 0.21, 0.14], M.wood);
    };
    // Felsblock mit Bruchflächen; cap = Farbe der Oberseite (Schnee, Moos)
    const fels = (x, z, rx, rz, h, y, col, cap, solid) => {
      const n = 7, a0 = rr(0, 6.3), ring = (k, yy) => { const l = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2, q = k * rr(0.86, 1.1); l.push([x + Math.cos(a) * rx * q, yy + rr(-0.06, 0.06) * h, z + Math.sin(a) * rz * q]); } return l; };
      const r0 = ring(1.04, y - 0.25), r1 = ring(1, y + h * 0.5), r2 = ring(0.66, y + h * 0.94), ref = [x, y + h * 0.3, z], top = [x, y + h, z];
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = dk(col, rr(0.86, 1.08)); F([r0[i], r0[j], r1[j]], c, M.sand, ref); K.T(r0[i], r1[j], r1[i], c, M.sand, ref); K.T(r1[i], r1[j], r2[j], dk(c, 1.06), M.sand, ref); K.T(r1[i], r2[j], r2[i], dk(c, 1.1), M.sand, ref); K.T(r2[i], r2[j], top, cap || c, M.sand, ref); }
      if (solid !== false) { N(x - rx * 0.86, z - rz * 0.5, x + rx * 0.86, z + rz * 0.5, y - 0.3, y + h * 0.92, col, M.stone); N(x - rx * 0.5, z - rz * 0.86, x + rx * 0.5, z + rz * 0.86, y - 0.3, y + h * 0.92, col, M.stone); }
    };
    return { F, hull, beam, rope, dach, spitz, tanne, fels, mid };
  }
  const smst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // =========================================================================
  // Karte „Bergstation“: verschneites Bergdorf am späten Nachmittag. Angreifer (Team 0) starten im Osten am Skibus, Verteidiger im Westen.
  // Wege: Piste (Norden, über den Hügel) → Platz A in der Talstation; Dorfplatz mit Christbaum (Mitte) → Pension;
  // Eisplatz und Dorfgasse (Süden, am Gasthof vorbei) → Platz B im Holzhof. Begehbar: Talstation, Pension, Skiverleih, Gasthof (zwei Etagen, Balkon).
  // =========================================================================
  function buildBerg(K) {
    const { B, D, Q } = K, HX = 38, HZ = 28, M = MAT, T = cqbKit(K, 8101), S = schraegKit(K, T);
    const { C, rr, dk, N, W, ab, fq, oct, pick, plaque, wall, slab, stair, railing, fakeWin, fakeDoor, room, books, clut, pic, clock, crate, barrel, wlamp, bench } = T;
    const { hull, beam, rope, dach, spitz, tanne, fels } = S;
    const SN = [0.9, 0.93, 0.98], SN2 = [0.8, 0.85, 0.93], HO = [0.47, 0.31, 0.19], HOd = [0.33, 0.21, 0.13], HOl = [0.62, 0.44, 0.27], ST = [0.56, 0.55, 0.54], STd = [0.44, 0.43, 0.43], PU = [0.88, 0.85, 0.78];
    const TG = [0.16, 0.31, 0.22], ROT = [0.7, 0.15, 0.13], GRU = [0.18, 0.4, 0.26], BLA = [0.2, 0.36, 0.56], GOLD = [1, 0.8, 0.35], DK = [0.2, 0.15, 0.12], ROCK = [0.42, 0.42, 0.46], WARM = [1, 0.76, 0.42];
    const wv = (x, z) => Math.sin(x * 0.31 + z * 0.17) * 0.5 + Math.sin(x * 0.13 - z * 0.29 + 2) * 0.5;

    // ---------------------------------------------------------------- Gelände: flaches Dorf, Pistenhügel im Norden, Eisplatz, Berge ringsum
    const DRIFT = [[-11, -4.8, 2.0, 0.4], [11.2, 7.5, 1.8, 0.45], [-29, 9.5, 2.6, 0.5], [30, 11.5, 3, 0.6], [25, -15.5, 2.6, 0.5], [-15.5, -11, 2.2, 0.45], [-34.5, 13, 2.5, 0.6], [33, -13, 3, 0.7], [-3, 23.5, 2.2, 0.35], [-16.5, 9, 2, 0.35], [11, -18, 2.6, 0.7], [-4, -19, 2.4, 0.6]];
    const PX = 21, PZ = 19.6, RX = 8.4, RZ = 5.2;
    const pond = (x, z) => Math.hypot((x - PX) / RX, (z - PZ) / RZ);
    function H(x, z) {
      let h = 3 * smst(-14.8, -22.5, z) * smst(-14, -5.5, x) * smst(24.5, 15, x);
      for (const [a, b, r, k] of DRIFT) h += k * Math.exp(-((x - a) * (x - a) + (z - b) * (z - b)) / (r * r) * 2.2);
      const p = pond(x, z); if (p < 1.35) h += (-0.16 - h) * smst(1.3, 1.02, p);
      const d = Math.hypot(Math.max(0, Math.abs(x) - HX + 1.6), Math.max(0, Math.abs(z) - HZ + 1.6));
      if (d > 0) {
        const pis = smst(9, 5, Math.abs(x - 5)) * (z < 0 ? 1 : 0), far = Math.min(1, d / 24);
        h += 1.9 * smst(0, 2, d) * (1 - pis * 0.6) + Math.min(46, Math.pow(d, 1.28) * 0.34) * (0.82 + 0.18 * Math.sin(x * 0.07 + z * 0.045 + 1)) + far * (1 - pis * 0.7) * (3.2 * Math.sin(x * 0.19 + z * 0.08) + 2.4 * Math.sin(z * 0.23 - x * 0.11));
      }
      return h;
    }
    const inR = (x, z, a, b, c, d) => x > a && x < c && z > b && z < d;
    function paint(x, y, z, ny) {
      const v = 1 + 0.028 * wv(x * 2, z * 2), cv = c => [c[0] * v, c[1] * v, c[2] * v], ot = Math.abs(x) > HX || Math.abs(z) > HZ;
      if (pond(x, z) < 1.03) return { c: cv([0.56, 0.72, 0.82]), m: M.paint };
      if (ny < (ot ? 0.66 : 0.5)) return { c: cv(ROCK), m: M.sand };
      if (!ot) {
        const q = Math.hypot(x, z * 1.15) + wv(x, z) * 0.7;
        if (q < 9) return { c: cv([0.58, 0.58, 0.6]), m: M.stone };
        if (Math.abs(z + wv(x, 3) * 0.5) < 2.7 && Math.abs(x) > 8 || Math.hypot(x - 32, z * 0.8) < 6.5 || Math.hypot(x + 32, z * 0.8) < 6) return { c: cv([0.72, 0.76, 0.83]), m: M.sand };
        if (Math.abs(z - 21.3 + wv(x, z) * 0.4) < 1.3 && x < 12 || Math.abs(x + 11 + wv(z, x) * 0.4) < 1.5 && z > 2 || Math.abs(x - 11 + wv(z, x) * 0.4) < 1.5 && Math.abs(z) < 18) return { c: cv([0.76, 0.8, 0.87]), m: M.sand };
      }
      return { c: cv(y > 26 ? [0.94, 0.95, 0.99] : SN), m: M.sand };
    }
    W(-HX - 1, -HZ - 1, HX + 1, -HZ, -5, 40); W(-HX - 1, HZ, HX + 1, HZ + 1, -5, 40); W(-HX - 1, -HZ, -HX, HZ, -5, 40); W(HX, -HZ, HX + 1, HZ, -5, 40);

    // ---------------------------------------------------------------- Bauteile
    const cap = (x0, z0, x1, z1, y, h) => { D(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, y, y + h * 0.6, SN2, M.sand); D(x0 + 0.03, z0 + 0.03, x1 - 0.03, z1 - 0.03, y + h * 0.6, y + h, SN, M.sand); }; // Schneehaube
    const drift = (ax, c, s, a0, a1, h) => { // Schneewehe an einer Wand (nur Optik)
      const P = (a, d, y) => ax === 'x' ? [a, y, c + s * d] : [c + s * d, y, a], w = h * 1.7, m = (a0 + a1) / 2;
      K.T(P(a0, 0, h), P(a1, 0, h * 0.8), P(m, w, 0.02), SN, M.sand, P(m, 0, -1)); K.T(P(a0, 0, h), P(m, w, 0.02), P(a0 - 0.3, w * 0.4, 0.02), SN2, M.sand, P(m, 0, -1)); K.T(P(a1, 0, h * 0.8), P(m, w, 0.02), P(a1 + 0.3, w * 0.4, 0.02), SN2, M.sand, P(m, 0, -1));
      K.T(P(a0, 0, h), P(a0 - 0.3, w * 0.4, 0.02), P(a0 - 0.4, 0, 0.02), SN2, M.sand, P(m, 0, -1)); K.T(P(a1, 0, h * 0.8), P(a1 + 0.3, w * 0.4, 0.02), P(a1 + 0.4, 0, 0.02), SN2, M.sand, P(m, 0, -1));
    };
    const zapfen = (ax, c, a0, a1, y) => { for (let a = a0; a < a1; a += rr(0.16, 0.5)) { const l = rr(0.12, 0.5), w = 0.035; const P = (u, v, yy) => ax === 'x' ? [a + u, yy, c + v] : [c + v, yy, a + u], t = P(0, 0, y - l), q = [P(-w, -w, y), P(w, -w, y), P(0, w, y)]; for (let i = 0; i < 3; i++) K.T(q[i], q[(i + 1) % 3], t, [0.78, 0.88, 0.96], M.paint, P(0, 0, y)); } };
    const schneewall = (x0, z0, x1, z1, h, y) => { // aufgetürmter Schnee als Deckung
      y = y || 0; const b = 0.28; N(x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1, y - 0.4, y + h, SN, M.sand);
      hull([[x0 - b, y - 0.4, z0 - b], [x1 + b, y - 0.4, z0 - b], [x1 + b, y - 0.4, z1 + b], [x0 - b, y - 0.4, z1 + b]], [[x0, y + h * 0.7, z0], [x1, y + h * 0.7, z0], [x1, y + h * 0.7, z1], [x0, y + h * 0.7, z1]], SN2, M.sand);
      hull([[x0, y + h * 0.7, z0], [x1, y + h * 0.7, z0], [x1, y + h * 0.7, z1], [x0, y + h * 0.7, z1]], [[x0 + 0.2, y + h, z0 + 0.2], [x1 - 0.2, y + h * 0.96, z0 + 0.2], [x1 - 0.2, y + h, z1 - 0.2], [x0 + 0.2, y + h * 0.95, z1 - 0.2]], SN, M.sand);
    };
    const mauer = (x0, z0, x1, z1, h) => { B(x0, z0, x1, z1, -0.3, h, ST, M.stone); cap(x0, z0, x1, z1, h, 0.16); };
    const holz = (x, z, ax, len, h, d, innen) => { // Holzstapel mit runden Stirnseiten
      d = d || 0.9; ab(N, x, z, ax, -len / 2, len / 2, -d / 2, d / 2, 0, h, HO, M.wood);
      const r = 0.15; let k = 0; for (let y = r; y < h - 0.02; y += r * 1.8, k++) for (let u = -len / 2 + r + (k % 2) * r; u < len / 2 - r * 0.5; u += r * 2) for (const [a, b] of [[r * 0.95, r * 0.6], [r * 0.6, r * 0.95]]) {
        const c = dk(HO, 0.8 + 0.3 * ((k * 7 + Math.round(u * 10)) % 5) / 5); ab(D, x, z, ax, u - a, u + a, -d / 2 + 0.03, d / 2 - 0.03, y - b, y + b, c, M.wood); for (const s of [-1, 1]) ab(D, x, z, ax, u - a * 0.75, u + a * 0.75, s < 0 ? -d / 2 : d / 2 - 0.03, s < 0 ? -d / 2 + 0.03 : d / 2, y - b * 0.75, y + b * 0.75, HOl, M.plain);
      }
      for (const u of [-len / 2 - 0.05, len / 2 + 0.05]) ab(D, x, z, ax, u - 0.05, u + 0.05, -0.05, 0.05, 0, h + 0.25, HOd, M.wood);
      const f = ax === 'x' ? [x - len / 2, z - d / 2, x + len / 2, z + d / 2] : [x - d / 2, z - len / 2, x + d / 2, z + len / 2]; if (!innen) cap(f[0], f[1], f[2], f[3], h, 0.2);
    };
    const laterne = (x, z, y) => {
      y = y === undefined ? H(x, z) : y; B(x - 0.07, z - 0.07, x + 0.07, z + 0.07, y - 0.3, y + 3, DK, M.metal); D(x - 0.14, z - 0.14, x + 0.14, z + 0.14, y, y + 0.35, DK, M.metal);
      D(x - 0.17, z - 0.17, x + 0.17, z + 0.17, y + 3.05, y + 3.4, WARM, M.lamp); for (const [a, b] of [[-0.19, -0.19], [0.15, -0.19], [-0.19, 0.15], [0.15, 0.15]]) D(x + a, z + b, x + a + 0.04, z + b + 0.04, y + 3, y + 3.45, DK, M.metal);
      spitz(x, z, 0.36, y + 3.43, 0.3, SN, M.sand);
    };
    const ski = (ax, c, s, a, y, col) => { for (const o of [0, 0.13]) { fq(ax, c, s, a + o, a + o + 0.09, 0.02, 0.05, y, y + 1.7, col, M.paint); fq(ax, c, s, a + o, a + o + 0.09, 0.04, 0.1, y + 1.7, y + 1.8, col, M.paint); fq(ax, c, s, a + o, a + o + 0.09, 0.05, 0.12, y + 0.65, y + 0.9, C.dark, M.plain); } };
    const skiReihe = (x, z, ax, len, y) => { // freistehender Skiständer (Deckung)
      y = y || 0; ab(N, x, z, ax, -len / 2, len / 2, -0.14, 0.14, y, y + 1.45, HO, M.wood); for (const yy of [0.4, 1.15]) ab(D, x, z, ax, -len / 2, len / 2, -0.05, 0.05, y + yy, y + yy + 0.1, HOd, M.wood);
      for (const u of [-len / 2, len / 2]) { ab(D, x, z, ax, u - 0.05, u + 0.05, -0.35, 0.35, y, y + 0.08, HOd, M.wood); ab(D, x, z, ax, u - 0.05, u + 0.05, -0.05, 0.05, y, y + 1.3, HOd, M.wood); }
      const c = ax === 'x' ? z : x, a0 = (ax === 'x' ? x : z) - len / 2; let k = 0; for (let u = 0.15; u < len - 0.25; u += 0.36, k++) ski(ax, c + (k % 2 ? 0.05 : -0.05), k % 2 ? 1 : -1, a0 + u, y + 0.02, [ROT, BLA, C.cY, GRU, C.white, C.cO][k * 5 % 6]);
    };
    const schneemann = (x, z) => { const y = H(x, z); for (const [r, yy] of [[0.5, 0.42], [0.36, 1.05], [0.25, 1.5]]) for (const [a, b] of oct(r)) { D(x - a, z - b, x + a, z + b, y + yy - r * 0.62, y + yy + r * 0.62, SN, M.sand); D(x - a * 0.7, z - b * 0.7, x + a * 0.7, z + b * 0.7, y + yy - r * 0.95, y + yy + r * 0.95, SN, M.sand); }
      D(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y + 1.7, y + 1.74, DK, M.plain); D(x - 0.18, z - 0.18, x + 0.18, z + 0.18, y + 1.74, y + 2.0, DK, M.plain); D(x - 0.27, z - 0.27, x + 0.27, z + 0.27, y + 1.26, y + 1.36, ROT, M.plain); beam([x, y + 1.5, z - 0.2], [x, y + 1.47, z - 0.5], 0.06, C.cO, M.plain);
      for (const a of [-0.09, 0.07]) D(x + a, z - 0.27, x + a + 0.04, z - 0.23, y + 1.57, y + 1.61, DK, M.plain); beam([x + 0.3, y + 1.1, z], [x + 0.85, y + 1.5, z], 0.04, HOd, M.wood); beam([x - 0.3, y + 1.1, z], [x - 0.85, y + 1.4, z], 0.04, HOd, M.wood); N(x - 0.38, z - 0.38, x + 0.38, z + 0.38, y, y + 1.75, SN, M.sand); };
    // Fassade: Blockbohlen, Eckbalken
    const bohlen = (x0, z0, x1, z1, y0, y1) => { for (let y = y0 + 0.3; y < y1 - 0.05; y += 0.3) D(x0 - 0.02, z0 - 0.02, x1 + 0.02, z1 + 0.02, y - 0.015, y + 0.015, HOd, M.wood); };
    // geschlossenes Chalet: Steinsockel, Holzgeschoss mit Balkon, beleuchtete Fenster, verschneites Dach; f = Eingangsseite 'n'|'s'
    const chalet = (x0, z0, x1, z1, y, f, lad, far) => {
      const BX = far ? D : B, zf = f === 's' ? z1 : z0, s = f === 's' ? 1 : -1, w = x1 - x0, y1 = y + 2.7, y2 = y + 5.3;
      BX(x0, z0, x1, z1, y - (far ? 3 : 0.4), y1, PU, M.plaster); D(x0 - 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06, y - (far ? 3 : 0.2), y + 0.7, ST, M.stone); BX(x0 - 0.12, z0 - 0.12, x1 + 0.12, z1 + 0.12, y1, y2, HO, M.wood);
      for (const x of [x0 - 0.2, x1]) for (const z of [z0 - 0.2, z1]) D(x, z, x + 0.2, z + 0.2, y1, y2, HOd, M.wood);
      if (far) { // Kulisse: einfacher
        const hz = (z1 - z0) / 2, hx = w / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = 2.4; for (const [q, c, d] of [[0.7, HOd, 0], [0.62, SN, 0.24]]) for (const sx of [-1, 1]) { const e = hx + q, yo = y2 - q * r / hx + d; K.T([cx + sx * e, yo, z0 - q], [cx + sx * e, yo, z1 + q], [cx, y2 + r + d, z1 + q], c, M.sand, [cx, y2, cz]); K.T([cx + sx * e, yo, z0 - q], [cx, y2 + r + d, z1 + q], [cx, y2 + r + d, z0 - q], c, M.sand, [cx, y2, cz]); }
        for (const z of [z0 - 0.1, z1 + 0.1]) K.T([x0, y2, z], [x1, y2, z], [cx, y2 + r, z], HO, M.wood, [cx, y2, cz]);
        for (const [c, sd] of [[z0 - 0.12, -1], [z1 + 0.12, 1]]) for (let x = x0 + 0.9; x < x1 - 1; x += 1.9) { fq('x', c, sd, x, x + 0.9, 0, 0.03, y + 3.5, y + 4.6, T.R() < 0.6 ? WARM : C.glass, T.R() < 0.6 ? M.lamp : M.glass); }
        return;
      }
      bohlen(x0 - 0.12, z0 - 0.12, x1 + 0.12, z1 + 0.12, y1, y2);
      dach(x0, z0, x1, z1, y2, 2.5, 'z', HOd, { ov: 0.9, snow: 0.28, snowC: SN, wall: HO }); for (const x of [x0 - 0.85, x1 + 0.85]) zapfen('z', x, z0 - 0.7, z1 + 0.7, y2 - 0.55);
      // Fenster und Tür
      const xm = (x0 + x1) / 2; fakeDoor('x', zf, s, xm - 0.55, xm + 0.55, y, 2.1, pick([GRU, ROT, BLA]));
      for (const x of [x0 + 1.5, x1 - 1.5]) fakeWin('x', zf, s, x - 0.5, x + 0.5, y + 1.0, y + 2.1, { lit: true, shu: lad, box: false });
      for (const x of [x0 + 1.7, xm, x1 - 1.7]) fakeWin('x', zf + s * 0.12, s, x - 0.45, x + 0.45, y1 + 0.8, y1 + 1.95, { lit: x !== xm, shu: lad, fr: HOl }); fakeWin('x', zf + s * 0.12, s, xm - 0.4, xm + 0.4, y2 + 0.5, y2 + 1.3, { lit: true, fr: HOl });
      for (const x of [x0 + 2, x1 - 2]) fakeWin('x', zf - s * (z1 - z0) - s * 0.12, -s, x - 0.45, x + 0.45, y1 + 0.8, y1 + 1.95, { lit: x < xm, shu: lad, fr: HOl });
      for (const [c, sd] of [[x0, -1], [x1, 1]]) for (const z of [z0 + (z1 - z0) * 0.3, z0 + (z1 - z0) * 0.7]) { fakeWin('z', c, sd, z - 0.45, z + 0.45, y + 1.0, y + 2.1, { lit: z > 0, shu: lad }); fakeWin('z', c + sd * 0.12, sd, z - 0.45, z + 0.45, y1 + 0.8, y1 + 1.95, { lit: sd > 0, fr: HOl }); }
      // Balkon auf ganzer Breite
      const b0 = Math.min(zf, zf + s * 1.1), b1 = Math.max(zf, zf + s * 1.1); D(x0 - 0.2, b0, x1 + 0.2, b1, y1 - 0.12, y1 + 0.02, HOd, M.wood); const bz = zf + s * 1.05; D(x0 - 0.2, bz - 0.05, x1 + 0.2, bz + 0.05, y1 + 0.85, y1 + 0.95, HOd, M.wood);
      for (let x = x0 - 0.15; x < x1 + 0.1; x += 0.2) D(x, bz - 0.025, x + 0.14, bz + 0.025, y1 + 0.02, y1 + 0.85, HO, M.wood); D(x0 - 0.2, bz - 0.09, x1 + 0.2, bz + 0.09, y1 + 0.95, y1 + 1.05, SN, M.sand);
      D(x1 - 1.6, z0 + 1.4, x1 - 0.8, z0 + 2.2, y2 + 0.5, y2 + 3.2, ST, M.stone); cap(x1 - 1.6, z0 + 1.4, x1 - 0.8, z0 + 2.2, y2 + 3.2, 0.2);
      drift('z', x0 - 0.06, -1, z0 + 0.5, z1 - 1, 0.5); drift('z', x1 + 0.06, 1, z0 + 1, z1 - 0.5, 0.6); drift('x', zf - s * (z1 - z0), -s, x0 + 0.8, x1 - 2, 0.55); wlamp(xm + 1.0, zf, y + 2.0, 0, s);
    };
    const WI = (a, b, o) => Object.assign({ a, b, y0: 1, y1: 2.2 }, o || {}), DR = (a, b, o) => Object.assign({ a, b, y0: 0, y1: 2.35 }, o || {});
    const out = i => ({ ins: i, nrad: true, fr: HOl, dc: HOd, dl: HO, band: [{ s: -i, c: ST, h: 0.7, m: M.stone }, { s: i, c: HO, h: 1.0, m: M.wood }] });
    // vier Außenwände auf einmal: ops je Seite
    const haus = (x0, z0, x1, z1, y, h, ops, col, mat, o) => {
      const t = 0.3; wall('x', z0, z0 + t, x0, x1, y, h, ops.n || [], col, mat, o ? o(1) : out(1)); wall('x', z1 - t, z1, x0, x1, y, h, ops.s || [], col, mat, o ? o(-1) : out(-1));
      wall('z', x0, x0 + t, z0 + t, z1 - t, y, h, ops.w || [], col, mat, o ? o(1) : out(1)); wall('z', x1 - t, x1, z0 + t, z1 - t, y, h, ops.e || [], col, mat, o ? o(-1) : out(-1));
    };
    const obs = i => ({ ins: i, nrad: true, fr: HOl, dc: HOd, dl: HO, shu: GRU });
    const boden = (x0, z0, x1, z1, y, c) => { D(x0, z0, x1, z1, y, y + 0.03, c || HOl, M.wood); for (let z = z0 + 0.3; z < z1; z += 0.3) D(x0, z - 0.008, x1, z + 0.008, y + 0.03, y + 0.034, HOd, M.wood); };
    const balken = (x0, z0, x1, z1, y, ax) => { if (ax === 'z') for (let x = x0 + 0.8; x < x1 - 0.3; x += 1.5) D(x - 0.09, z0, x + 0.09, z1, y - 0.2, y, HOd, M.wood); else for (let z = z0 + 0.8; z < z1 - 0.3; z += 1.5) D(x0, z - 0.09, x1, z + 0.09, y - 0.2, y, HOd, M.wood); };
    const haenge = (x, z, y, l) => { D(x - 0.015, z - 0.015, x + 0.015, z + 0.015, y - l, y, DK, M.metal); D(x - 0.2, z - 0.2, x + 0.2, z + 0.2, y - l - 0.16, y - l, ROT, M.plain); D(x - 0.15, z - 0.15, x + 0.15, z + 0.15, y - l - 0.19, y - l - 0.16, WARM, M.lamp); };
    const tisch = (x, z, w, d, y) => { y = y || 0; B(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + 0.7, y + 0.78, HOl, M.wood); for (const a of [-w / 2 + 0.1, w / 2 - 0.18]) for (const b of [-d / 2 + 0.08, d / 2 - 0.16]) D(x + a, z + b, x + a + 0.08, z + b + 0.08, y, y + 0.7, HOd, M.wood); N(x - w / 2 + 0.1, z - d / 2 + 0.1, x + w / 2 - 0.1, z + d / 2 - 0.1, y, y + 0.7, HO, M.wood); clut(x - w / 2 + 0.2, z - d / 2 + 0.15, x + w / 2 - 0.2, z + d / 2 - 0.15, y + 0.78, 3); };
    const bank = (x, z, ax, l, y) => { y = y || 0; ab(D, x, z, ax, -l / 2, l / 2, -0.17, 0.17, y + 0.4, y + 0.46, HOl, M.wood); for (const u of [-l / 2 + 0.15, l / 2 - 0.23]) ab(D, x, z, ax, u, u + 0.08, -0.15, 0.15, y, y + 0.4, HOd, M.wood); };

    // ================================================================ Talstation (Platz A)
    {
      const x0 = -33, z0 = -26.4, x1 = -19, z1 = -15, h = 6.2, G = [0.62, 0.63, 0.64];
      haus(x0, z0, x1, z1, 0, h, { s: [WI(-32, -30.4), { a: -28.2, b: -23.8, y0: 0, y1: 4.0, bare: 1 }, WI(-21.8, -20.4)], e: [{ a: -22.8, b: -19.4, y0: 0, y1: 3.4, bare: 1 }, WI(-17.6, -16.3)], w: [DR(-19.6, -18.0), WI(-24.6, -23.2)], n: [{ a: -29, b: -23, y0: 3.2, y1: 6.0, bare: 1 }] }, G, M.concrete,
        i => ({ ins: i, nrad: true, fr: C.trim, dc: DK, dl: ROT, band: [{ s: -i, c: ST, h: 0.9, m: M.stone }, { s: i, c: [0.32, 0.42, 0.5], h: 1.2, m: M.paint }] }));
      D(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, 0, 0.03, [0.5, 0.5, 0.51], M.tiles);
      D(x0 - 0.05, z1, x1 + 0.05, z1 + 0.05, 4.3, h, HO, M.wood); D(x1, z0, x1 + 0.05, z1, 3.7, h, HO, M.wood); D(x0 - 0.05, z0, x0, z1, 3.2, h, HO, M.wood); for (let y = 4.6; y < h; y += 0.3) { D(x0, z1 + 0.05, x1, z1 + 0.065, y - 0.015, y + 0.015, HOd, M.wood); D(x1 + 0.05, z0, x1 + 0.065, z1, y - 0.015, y + 0.015, HOd, M.wood); }
      B(x0, z0, x1, z1, h, h + 0.2, HOd, M.wood); balken(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, h, 'z'); dach(x0, z0, x1, z1, h + 0.2, 3.1, 'z', HOd, { ov: 1, snow: 0.32, snowC: SN, wall: HO });
      for (const x of [x0 - 0.95, x1 + 0.95]) zapfen('z', x, z0, z1 + 0.9, h - 0.2);
      plaque('TALSTATION', 'x', z1 + 0.06, 1, -26, 5.7, 0.13, ROT, C.white); clock('x', z1 + 0.06, 1, -26, 7.4); plaque('A', 'z', x1 + 0.06, 1, -21.1, 5.6, 0.2, null, C.yel); plaque('A', 'x', z0 + 0.3, 1, -31, 4.6, 0.2, null, C.yel);
      for (const [a, b] of [[-28.4, -28.2], [-23.8, -23.6]]) for (let y = 0; y < 4; y += 0.5) D(a, z1 - 0.36, b, z1 + 0.06, y, y + 0.25, (y * 2) % 2 ? C.blk : C.yel, M.paint);
      for (const [a, b] of [[-23.0, -22.8], [-19.4, -19.2]]) for (let y = 0; y < 3.4; y += 0.5) D(x1 - 0.36, a, x1 + 0.06, b, y, y + 0.25, (y * 2) % 2 ? C.blk : C.yel, M.paint);
      // Seilbahntechnik: Umlenkscheibe, Schiene, Kabine am Bahnsteig
      const cab = (x, y, z, c, D0) => { // Gondel (Unterkante y)
        const E = D0 || D; E(x - 1.1, z - 0.9, x + 1.1, z + 0.9, y, y + 0.95, c, M.paint); E(x - 1.05, z - 0.85, x + 1.05, z + 0.85, y + 0.95, y + 1.95, C.glass, M.glass); E(x - 1.1, z - 0.9, x + 1.1, z + 0.9, y + 1.95, y + 2.12, C.white, M.paint);
        for (const a of [-1.1, 1.02]) for (const b of [-0.9, 0.82]) D(x + a, z + b, x + a + 0.08, z + b + 0.08, y + 0.95, y + 1.95, C.white, M.paint); D(x - 1.12, z - 0.92, x + 1.12, z + 0.92, y + 0.6, y + 0.75, C.white, M.paint); D(x - 0.05, z - 0.05, x + 0.05, z + 0.05, y + 2.12, y + 3.3, C.steel, M.metal);
      };
      cab(-27.6, 0.35, -24.6, ROT, B); D(-27.75, -25.9, -27.45, -23.4, 3.62, 3.8, C.steel, M.metal);
      for (const [a, b] of oct(2)) D(-26 - a, -23.6 - b, -26 + a, -23.6 + b, 4.35, 4.55, C.yel, M.paint); for (const [a, b] of oct(1.7)) D(-26 - a, -23.6 - b, -26 + a, -23.6 + b, 4.56, 4.6, C.dark, M.metal); D(-26.3, -23.9, -25.7, -23.3, 4.6, h, C.steel, M.metal);
      // Kommandostand, Drehkreuze, Kisten, Skiständer, Bank
      B(-32.6, -26, -30.2, -25.8, 0, 2.5, HO, M.wood); B(-30.3, -26, -30.1, -23.8, 0, 1.1, HO, M.wood); B(-32.6, -23.9, -31.2, -23.7, 0, 1.1, HO, M.wood); B(-30.25, -26, -30.15, -23.8, 1.1, 2.3, C.glass, M.glass); D(-32.7, -26.1, -30, -23.6, 2.5, 2.62, HOd, M.wood); D(-32.4, -25.8, -31, -25.2, 0.75, 1.0, C.metal, M.metal); for (let k = 0; k < 5; k++) D(-32.2 + k * 0.24, -25.6, -32.1 + k * 0.24, -25.5, 1.0, 1.05, k % 2 ? C.ledR : C.ledG, M.lamp);
      for (const x of [-23.6, -22.2]) { B(x - 0.15, -18.4, x + 0.15, -17.2, 0, 1.05, C.steel, M.metal); D(x + 0.15, -17.85, x + 0.9, -17.8, 0.75, 0.8, C.steel, M.metal); }
      crate(-21, -24.8, 1.3, 1.3, 1.3); crate(-22.3, -25, 1.1, 1.1, 0.9, 0, C.woodD); crate(-21, -24.8, 0.9, 0.9, 0.8, 1.3, C.woodD); skiReihe(-29.6, -18.2, 'x', 2.8); crate(-31.8, -17.0, 1.2, 1.2, 1.1);
      for (const x of [-30, -26, -22]) for (const z of [-21, -17]) { D(x - 0.015, z - 0.015, x + 0.015, z + 0.015, 5.2, h, C.dark, M.metal); D(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 5.0, 5.2, C.dark, M.metal); D(x - 0.24, z - 0.24, x + 0.24, z + 0.24, 4.96, 5.0, C.lampW, M.lamp); }
      pic('x', z1 - 0.3, -1, -30.2, -28.8, 2.5, 3.6, BLA); pic('z', x1 - 0.3, -1, -25.8, -24.4, 1.4, 2.6, C.cY);
      drift('x', z1 + 0.05, 1, -32.6, -29.4, 0.5); drift('x', z1 + 0.05, 1, -22.8, -19.4, 0.55); drift('z', x1 + 0.05, 1, -18.6, -15.4, 0.5);
      // Seil mit Stützen und Gondeln den Berg hinauf
      const stz = [-44, -62, -82].map(z => [z, H(-26, z) + 9]); let p = [4.45, -25];
      for (const [z, y] of stz) {
        for (const x of [-28, -24]) beam([x, p[0], p[1]], [x, y, z], 0.07, C.dark);
        beam([-26, H(-26, z) - 1, z], [-26, y - 0.2, z], 0.6, C.steel); D(-28.4, z - 0.2, -23.6, z + 0.2, y - 0.35, y - 0.05, C.steel, M.metal); for (const x of [-28, -24]) D(x - 0.12, z - 0.9, x + 0.12, z + 0.9, y - 0.2, y + 0.05, C.yel, M.paint);
        p = [y, z];
      }
      for (const [x, z, c] of [[-24, -35, BLA], [-28, -53, C.cY], [-24, -72, ROT]]) { const l = [[-25, 4.45]].concat(stz); let y = 0; for (let i = 1; i < l.length; i++) if (z <= l[i - 1][0] && z >= l[i][0]) y = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (z - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); cab(x, y - 3.3, z, c); }
    }

    // ================================================================ Pension zwischen den Plätzen
    {
      const x0 = -25, z0 = -5.2, x1 = -15, z1 = 5.2, h = 3.0;
      haus(x0, z0, x1, z1, 0, h, { n: [WI(-24, -22.8), DR(-21.2, -19.8), WI(-17.6, -16.4)], s: [WI(-23.6, -22.4), DR(-20.4, -19.0), WI(-17.4, -16.2)], w: [WI(-3.8, -2.6), DR(-0.7, 0.7), WI(2.6, 3.8)], e: [WI(-3.9, -2.5), DR(2.4, 3.8), WI(-0.7, 0.7)] }, PU, M.plaster);
      boden(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, 0); B(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, h, h + 0.25, HOd, M.wood); balken(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, h, 'x');
      B(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, h + 0.25, 5.9, HO, M.wood); bohlen(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, h + 0.25, 5.9); dach(x0, z0, x1, z1, 5.9, 3, 'x', HOd, { ov: 1, snow: 0.3, snowC: SN, wall: HO });
      for (const z of [z0 - 0.95, z1 + 0.95]) zapfen('x', z, x0 - 0.8, x1 + 0.8, 5.25);
      for (const [c, s] of [[z0 - 0.05, -1], [z1 + 0.05, 1]]) for (const x of [-23.4, -20, -16.6]) fakeWin('x', c, s, x - 0.5, x + 0.5, 4.1, 5.3, { lit: x > -23, shu: ROT, fr: HOl, box: false });
      for (const [c, s] of [[x0 - 0.05, -1], [x1 + 0.05, 1]]) for (const z of [-2.8, 0, 2.8]) fakeWin('z', c, s, z - 0.5, z + 0.5, 4.1, 5.3, { lit: z !== 0, shu: ROT, fr: HOl });
      plaque('PENSION', 'z', x1 + 0.06, 1, 0, 3.95, 0.075, HOd, GOLD); wlamp(x1, 4.3, 2.4, 1, 0); wlamp(-19.4, z0, 2.5, 0, -1); wlamp(-18.6, z1, 2.5, 0, 1); wlamp(x0, 1.2, 2.5, -1, 0);
      // Kachelofen in der Mitte teilt den Raum und nimmt die gerade Sicht
      B(-21.3, -1.3, -20.0, 1.3, 0, h, [0.3, 0.5, 0.42], M.tiles); D(-21.4, -1.4, -19.9, 1.4, 0, 0.35, ST, M.stone); D(-21.4, -1.4, -19.9, 1.4, 2.3, 2.42, ST, M.stone); D(-20.0, -0.45, -19.96, 0.45, 0.6, 1.2, DK, M.metal); D(-19.96, -0.35, -19.94, 0.35, 0.68, 1.1, [1, 0.5, 0.15], M.lamp);
      B(-17.6, -4.9, -15.5, -4.1, 0, 1.05, HO, M.wood); D(-17.7, -4.95, -15.4, -4.0, 1.05, 1.12, HOl, M.wood); clut(-17.4, -4.7, -15.8, -4.3, 1.12, 3); fq('x', z0 + 0.3, 1, -19.4, -17.9, 0, 0.05, 1.3, 2.2, HOd, M.wood); for (let k = 0; k < 4; k++) fq('x', z0 + 0.3, 1, -19.2 + k * 0.34, -19.14 + k * 0.34, 0.05, 0.08, 1.7, 1.9, GOLD, M.metal);
      tisch(-23.2, 3.3, 1.6, 0.9); bank(-23.2, 2.6, 'x', 1.5); bank(-23.2, 4.05, 'x', 1.5); tisch(-17.2, 1.3, 0.9, 1.5); bank(-16.5, 1.3, 'z', 1.4); bank(-17.9, 1.3, 'z', 1.4);
      B(-24.7, -4.9, -23.2, -4.45, 0, 1.0, HO, M.wood); books('x', -24.6, -23.3, -4.85, -4.5, 1.0, 0.26); D(-23.6, -2.6, -21.8, -1.0, 0.03, 0.045, ROT, M.plain);
      for (const [x, z] of [[-23.2, 2.9], [-17.2, 1.3], [-22.8, -2.6], [-17.5, -2.8]]) haenge(x, z, h - 0.2, 0.55); pic('z', x0 + 0.3, 1, -2.2, -1.2, 1.3, 2.0); ski('x', z1 - 0.3, -1, -21.6, 0.05, BLA);
      drift('x', z0, -1, -24.4, -22, 0.5); drift('z', x1, 1, -5, -2.8, 0.45); drift('x', z1, 1, -18.6, -15.4, 0.5);
    }

    // ================================================================ Skiverleih (Mitte Nord)
    {
      const x0 = -7, z0 = -14.4, x1 = 7, z1 = -8, h = 3.1;
      haus(x0, z0, x1, z1, 0, h, { n: [WI(-5.4, -4.2), DR(-0.9, 0.7), WI(3.8, 5)], s: [DR(-5.2, -3.6), WI(-2.2, -0.8), WI(0.6, 2), DR(3.6, 5.2)], w: [WI(-12, -10.6)], e: [DR(-12.2, -10.8)] }, HO, M.wood, i => ({ ins: i, nrad: true, fr: HOl, dc: HOd, dl: HOl, band: [{ s: -i, c: ST, h: 0.7, m: M.stone }] }));
      boden(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, 0, [0.55, 0.45, 0.34]); B(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, h, h + 0.2, HOd, M.wood); balken(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, h, 'z');
      dach(x0, z0, x1, z1, h + 0.2, 2.2, 'x', HOd, { ov: 0.9, snow: 0.3, snowC: SN, wall: HO }); zapfen('x', z1 + 0.85, x0 - 0.7, x1 + 0.7, h - 0.25); plaque('SKIVERLEIH', 'x', z1, 1, -0.1, 3.0, 0.07, BLA, C.white);
      for (const x of [-6.2, 2.6]) wlamp(x, z1, 2.3, 0, 1); wlamp(1.3, z0, 2.4, 0, -1); wlamp(x1, -10.2, 2.3, 1, 0);
      skiReihe(-1.2, -11.6, 'x', 3.4); skiReihe(3.4, -11.9, 'x', 2.2); B(-6.6, -13.4, -5.9, -10.2, 0, 1.05, HOl, M.wood); D(-6.65, -13.45, -5.8, -10.15, 1.05, 1.12, HOd, M.wood); clut(-6.4, -13, -6.1, -10.6, 1.12, 4);
      // Helm- und Schuhregale an den Wänden
      for (const [a, b] of [[-3.8, -1.3], [1.2, 3.4]]) for (const y of [0.35, 0.95, 1.55]) { fq('x', z0 + 0.3, 1, a, b, 0, 0.36, y, y + 0.05, HOl, M.wood); for (let u = a + 0.12; u < b - 0.25; u += 0.34) fq('x', z0 + 0.3, 1, u, u + 0.24, 0.05, 0.3, y + 0.05, y + 0.28, pick([ROT, BLA, C.cY, C.white, C.dark, GRU]), M.paint); }
      for (let k = 0; k < 6; k++) ski('z', x1 - 0.3, -1, -10.3 + k * 0.32, 0.05, [ROT, BLA, C.cY, GRU, C.white, C.cO][k]); for (const x of [-4.4, 0, 4.4]) haenge(x, -10.2, h - 0.2, 0.5); crate(5.9, -13.4, 1.1, 1.1, 1.0);
      drift('x', z1, 1, -3.2, -0.4, 0.4); drift('z', x0, -1, -14, -11, 0.6); drift('z', x1, 1, -10.2, -8.2, 0.4); skiReihe(9.2, -12.4, 'z', 2.6); schneemann(-9.4, -9.2);
    }

    // ================================================================ Gasthof (Mitte Süd): Gaststube, Treppe, Zimmer, Balkon zum Platz
    {
      const x0 = -9, z0 = 9.6, x1 = 9, z1 = 19.4, h = 3.2, Y2 = 3.42, h2 = 2.7, YR = Y2 + h2;
      haus(x0, z0, x1, z1, 0, h, { n: [WI(-8, -6.8), DR(-5.2, -3.6), WI(-2.2, -0.8), WI(0.8, 2.2), DR(3.6, 5.2), WI(6.8, 8)], s: [WI(-7, -5.6), DR(-2.2, -0.6), WI(2.4, 3.8)], w: [DR(13.4, 15), WI(16.6, 17.8)], e: [WI(10.6, 11.6), DR(17.4, 18.9)] }, PU, M.plaster);
      boden(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, 0); const hole = { x0: 7.0, z0: 11.9, x1: 8.7, z1: 17.1 };
      slab(x0, z0, x1, z1, h, Y2, [hole], HOl, M.wood); for (let z = z0 + 1; z < z1 - 0.4; z += 1.5) D(x0 + 0.3, z - 0.09, 6.95, z + 0.09, h - 0.2, h, HOd, M.wood);
      stair(7.1, 12.3, 8.7, 16.9, 0, Y2, 'n', 13, HO, M.wood, { open: 1 }); railing('z', 7.02, 12.3, 17.1, Y2, 1.0, HOd); railing('x', 17.06, 7.0, 8.7, Y2, 1.0, HOd);
      // Obergeschoss
      haus(x0, z0, x1, z1, Y2, h2, { n: [WI(-7, -5.8), DR(-3.6, -2.2), DR(2.2, 3.6), WI(5.8, 7)], s: [WI(-6.6, -5.4), WI(-0.6, 0.6), WI(4.6, 5.8)], w: [WI(13.4, 14.6)], e: [WI(10.4, 11.6)] }, HO, M.wood, obs);
      B(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, YR, YR + 0.2, HOd, M.wood); dach(x0, z0, x1, z1, YR + 0.2, 3.3, 'x', HOd, { ov: 1.1, snow: 0.34, snowC: SN, wall: HO }); for (const z of [z0 - 1.05, z1 + 1.05]) zapfen('x', z, x0 - 0.9, x1 + 0.9, YR - 0.5);
      B(-6.6, 15.6, -5.6, 16.6, YR + 0.2, YR + 4.6, ST, M.stone); cap(-6.6, 15.6, -5.6, 16.6, YR + 4.6, 0.25);
      // Balkon
      B(x0, 8.0, x1, z0, Y2 - 0.2, Y2, HOl, M.wood); railing('x', 8.06, x0, x1, Y2, 1.0, HOd); railing('z', x0 + 0.05, 8.0, z0, Y2, 1.0, HOd); railing('z', x1 - 0.05, 8.0, z0, Y2, 1.0, HOd); D(x0, 7.97, x1, 8.15, Y2 + 1.0, Y2 + 1.1, SN, M.sand);
      for (let x = x0 + 0.1; x < x1; x += 0.24) D(x, 8.0, x + 0.17, 8.03, Y2, Y2 + 0.94, HO, M.wood); for (const x of [-8.8, -3, 3, 8.8]) { B(x - 0.1, 8.05, x + 0.1, 8.25, 0, Y2 - 0.2, HOd, M.wood); beam([x, Y2 - 0.9, 8.15], [x, Y2 - 0.25, 9.2], 0.12, HOd, M.wood); }
      plaque('GASTHOF', 'x', 8.0, -1, 0, Y2 + 0.72, 0.085, HOd, GOLD);
      // Gaststube: Tresen, Tische, Bänke, Ofen
      B(-8.0, 10.6, -7.2, 13.0, 0, 1.08, HO, M.wood); D(-8.1, 10.5, -7.1, 13.1, 1.08, 1.15, HOl, M.wood); clut(-7.9, 10.8, -7.4, 12.7, 1.15, 5);
      for (const y of [1.3, 1.75, 2.2]) { fq('z', x0 + 0.3, 1, 10.4, 13.1, 0, 0.25, y, y + 0.04, HOl, M.wood); for (let z = 10.5; z < 13; z += 0.17) fq('z', x0 + 0.3, 1, z, z + 0.08, 0.08, 0.16, y + 0.04, y + 0.28, pick([C.green, C.cO, C.glassL, C.cR, GOLD]), M.paint); }
      for (const [x, z] of [[-3.6, 12.4], [1, 12.4], [-3.4, 16.8], [1.2, 16.8]]) { tisch(x, z, 1.9, 0.95); bank(x, z - 0.8, 'x', 1.8); bank(x, z + 0.8, 'x', 1.8); haenge(x, z, h - 0.2, 0.6); }
      B(4.4, 13.6, 5.8, 15.0, 0, h, ST, M.stone); D(4.3, 13.5, 5.9, 15.1, 0, 0.4, STd, M.stone); D(4.36, 13.9, 4.4, 14.7, 0.5, 1.2, DK, M.metal); D(4.34, 14.0, 4.36, 14.6, 0.56, 1.05, [1, 0.5, 0.15], M.lamp); holz(5.2, 15.7, 'x', 1.3, 0.8, 0.5, 1);
      B(-8.6, 18.1, -7.2, 19.0, 0, 1.9, HOd, M.wood); barrel(-8.3, 15.9); pic('x', z1 - 0.3, -1, 0.2, 1.6, 1.4, 2.2); pic('z', x0 + 0.3, 1, 15.3, 16.3, 1.5, 2.2); clock('x', z0 + 0.3, 1, -3, 2.65); for (const x of [-4, 2]) fq('x', z1 - 0.3, -1, x - 0.4, x + 0.4, 0, 0.12, 2.3, 2.6, HOd, M.wood);
      // Zimmer oben: Zwischenwand mit Tür, Betten, Schränke
      wall('x', 14.0, 14.16, x0 + 0.3, 6.9, Y2, h2, [DR(-5, -3.7), DR(1.6, 2.9)], HOl, M.wood, { ins: 1, nrad: true, fr: HOd, dc: HOd }); wall('z', -1.3, -1.14, 14.16, z1 - 0.3, Y2, h2, [DR(16.2, 17.4)], HOl, M.wood, { ins: 1, nrad: true, fr: HOd, dc: HOd });
      const bett = (x, z, c) => { B(x - 0.5, z - 1, x + 0.5, z + 1, Y2, Y2 + 0.5, HO, M.wood); D(x - 0.46, z - 0.95, x + 0.46, z + 0.95, Y2 + 0.5, Y2 + 0.62, C.white, M.plain); D(x - 0.48, z - 0.97, x + 0.48, z + 0.35, Y2 + 0.55, Y2 + 0.68, c, M.plain); D(x - 0.5, z + 0.95, x + 0.5, z + 1.03, Y2, Y2 + 1.0, HOd, M.wood); };
      bett(-7.9, 17.9, ROT); bett(-3.4, 17.9, BLA); bett(1.6, 17.9, GRU); bett(3.4, 17.9, ROT); B(-8.6, 14.3, -7.4, 14.9, Y2, Y2 + 1.9, HOd, M.wood); B(5.4, 14.3, 6.8, 14.9, Y2, Y2 + 1.9, HOd, M.wood); tisch(0, 11.6, 1.5, 0.8, Y2); tisch(-6.6, 11.6, 1.2, 0.8, Y2);
      D(-1.6, 11, 1.6, 13, Y2 + 0.005, Y2 + 0.02, ROT, M.plain); for (const [x, z] of [[-5, 12], [0, 12], [5, 12], [-5, 16.8], [3, 16.8]]) haenge(x, z, YR, 0.4);
      for (const x of [-6, -2.8, 2.8, 6]) wlamp(x, z0, 2.5, 0, -1); wlamp(0.2, z1, 2.6, 0, 1); wlamp(x0, 12.8, 2.6, -1, 0); wlamp(x1, 16.8, 2.6, 1, 0);
      drift('x', z1, 1, -5.2, -2.6, 0.5); drift('x', z1, 1, 4.4, 8.6, 0.6); drift('z', x0, -1, 10, 12.8, 0.4); drift('z', x1, 1, 12.2, 16, 0.6);
    }

    // ================================================================ geschlossene Chalets und Kapelle
    chalet(14, -13.4, 22, -6, 0, 's', GRU); chalet(14, 5.4, 22, 12.4, 0, 'n', ROT);
    {
      const x0 = -13.6, z0 = 22.8, x1 = -6.6, z1 = 26.8; B(x0, z0, x1, z1, -0.4, 3.8, PU, M.plaster); D(x0 - 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06, -0.2, 0.7, ST, M.stone); dach(x0 + 2, z0, x1, z1, 3.8, 2.6, 'x', [0.34, 0.24, 0.2], { ov: 0.4, snow: 0.26, snowC: SN, wall: PU, wm: M.plaster });
      B(x0 - 0.2, z0 + 0.6, x0 + 2.6, z0 + 3.4, 0, 8.4, PU, M.plaster); D(x0 - 0.3, z0 + 0.5, x0 + 2.7, z0 + 3.5, 8.3, 8.6, ST, M.stone); spitz(x0 + 1.2, z0 + 2, 2.4, 8.6, 5, SN2, M.sand); D(x0 + 1.17, z0 + 1.97, x0 + 1.23, z0 + 2.03, 13.4, 14.6, GOLD, M.metal); D(x0 + 0.85, z0 + 1.97, x0 + 1.55, z0 + 2.03, 14.1, 14.18, GOLD, M.metal);
      for (const s of [-1, 1]) { fq('x', s < 0 ? z0 + 0.6 : z0 + 3.4, s, x0 + 0.7, x0 + 1.7, 0.0, 0.04, 6.2, 7.6, DK, M.plain); } fq('z', x0 - 0.2, -1, z0 + 1.5, z0 + 2.5, 0, 0.04, 6.2, 7.6, DK, M.plain); clock('x', z0 + 0.6, -1, x0 + 1.2, 5.6);
      fakeDoor('x', z0, -1, -9.6, -8.4, 0, 2.4, HO); for (const x of [-10.8, -7.3]) { fq('x', z0, -1, x - 0.35, x + 0.35, 0, 0.03, 1.4, 3.0, WARM, M.lamp); fq('x', z0, -1, x - 0.03, x + 0.03, 0.03, 0.05, 1.4, 3.0, DK, M.metal); fq('x', z0, -1, x - 0.35, x + 0.35, 0.03, 0.05, 2.2, 2.26, DK, M.metal); }
    }

    // ================================================================ Dorfplatz: Christbaum, Marktstände, Lichterketten
    {
      for (const [a, b] of oct(1.7)) { B(-a, -b, a, b, -0.2, 0.5, ST, M.stone); D(-a + 0.12, -b + 0.12, a - 0.12, b - 0.12, 0.5, 0.58, SN, M.sand); }
      N(-0.45, -0.45, 0.45, 0.45, 0.5, 4, HO, M.wood); tanne(0, 0, 9.5, 0.5, TG, SN, { w: 0.24, l: 5 });
      const lc = [[1, 0.35, 0.25], [1, 0.8, 0.35], [0.4, 0.75, 1], [0.5, 1, 0.5]]; for (let i = 0; i < 90; i++) { const k = i / 90, y = 1.75 + k * 7.6, r = 2.15 * (1 - k * 0.98) * (0.78 + 0.22 * ((i * 7) % 5) / 5), a = i * 0.72; const x = Math.cos(a) * r, z = Math.sin(a) * r; D(x - 0.06, z - 0.06, x + 0.06, z + 0.06, y - 0.06, y + 0.06, lc[i % 4], M.lamp); }
      for (const [w, h] of [[0.35, 0.1], [0.1, 0.35], [0.22, 0.22]]) D(-w, -0.06, w, 0.06, 10 - h, 10 + h, GOLD, M.lamp);
      for (const [x, z, c] of [[1.2, -1.2, ROT], [-1.1, -1.1, BLA], [-1.2, 0.9, GRU], [1.0, 1.1, C.cY]]) { D(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0.55, 0.88, c, M.paint); D(x - 0.21, z - 0.04, x + 0.21, z + 0.04, 0.55, 0.9, C.white, M.paint); }
    }
    const stand = (x, z, s, c, txt) => { // Marktstand, Verkaufsseite in Richtung s (entlang z)
      const w = 1.5, d = 0.95, Z = (a, b) => [Math.min(z + s * a, z + s * b), Math.max(z + s * a, z + s * b)], bz = (f, u0, u1, a, b, y0, y1, cc, m) => { const [p, q] = Z(a, b); f(x + u0, p, x + u1, q, y0, y1, cc, m); };
      bz(B, -w, w, d - 0.5, d, 0, 1.0, HO, M.wood); bz(D, -w - 0.06, w + 0.06, d - 0.6, d + 0.12, 1.0, 1.07, HOl, M.wood); bz(B, -w, w, -d, -d + 0.1, 0, 2.3, HO, M.wood); for (const u of [-w, w - 0.1]) bz(B, u, u + 0.1, -d, d - 0.5, 0, 2.3, HO, M.wood); for (const u of [-w, w - 0.1]) bz(D, u, u + 0.1, d - 0.1, d, 1.0, 2.3, HOd, M.wood);
      B(x - w, z - d, x + w, z + d, 2.3, 2.36, HOd, M.wood); dach(x - w, z - d, x + w, z + d, 2.36, 0.75, 'x', HOd, { ov: 0.3, snow: 0.18, snowC: SN, wall: HO });
      for (let u = -w - 0.1, i = 0; u < w; u += 0.4, i++) bz(D, u, Math.min(w + 0.1, u + 0.4), d + 0.1, d + 0.14, 1.98, 2.34, i % 2 ? C.white : c, M.plain);
      for (let u = -w + 0.2, i = 0; u < w - 0.3; u += 0.42, i++) { bz(D, u, u + 0.34, d - 0.5, d - 0.1, 1.07, 1.17, HOd, M.wood); bz(D, u + 0.04, u + 0.3, d - 0.46, d - 0.14, 1.17, 1.25, [[0.8, 0.45, 0.2], [0.85, 0.2, 0.15], GOLD, [0.5, 0.3, 0.18]][i % 4], M.plain); }
      for (const u of [-0.9, 0, 0.9]) bz(D, u - 0.07, u + 0.07, d - 0.2, d - 0.06, 2.1, 2.26, WARM, M.lamp); if (txt) plaque(txt, 'x', z + s * (d + 0.32), s, x, 2.62, 0.035, HOd, GOLD);
    };
    stand(-7.4, -4.6, 1, ROT, 'PUNSCH'); stand(7.6, 4.9, -1, GRU, 'BROT'); stand(-6.6, 5.4, -1, C.cO, ''); stand(8.0, -5.0, 1, BLA, 'HONIG');
    for (const [x, z] of [[-3.4, -5.4], [3.6, -5.6], [4.2, 5.2]]) { for (const [a, b] of oct(0.36)) D(x - a, z - b, x + a, z + b, 1.02, 1.08, HOl, M.wood); D(x - 0.05, z - 0.05, x + 0.05, z + 0.05, 0, 1.02, HOd, M.wood); N(x - 0.28, z - 0.28, x + 0.28, z + 0.28, 0, 1.08, HO, M.wood); clut(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 1.08, 2); }
    for (const [x0, x1] of [[-6, -7], [0.4, 0.6], [6, 7]]) rope([x0, 3.0, -7.1], [x1, 4.3, 8.0], 0.5, 0.025, DK, 16, (p, i) => D(p[0] - 0.05, p[2] - 0.05, p[0] + 0.05, p[2] + 0.05, p[1] - 0.14, p[1] - 0.02, i % 2 ? WARM : GOLD, M.lamp));
    for (const [x, z] of [[-10.6, 1.8], [10.8, -2.2], [10.6, 8.6], [-10.6, -6.4]]) laterne(x, z);
    schneewall(-13.6, -3.4, -12.6, -0.6, 1.25); schneewall(12.2, 0.4, 13.2, 3.2, 1.2);

    // ================================================================ Eisplatz (Südosten): Banden mit Lücken, Tore
    {
      const y = -0.16, band = (ax, c, a0, a1) => { ab(B, 0, 0, ax, a0, a1, c - 0.07, c + 0.07, y - 0.3, y + 1.05, C.white, M.paint); ab(D, 0, 0, ax, a0, a1, c - 0.08, c + 0.08, y, y + 0.22, C.cY, M.paint); ab(D, 0, 0, ax, a0 - 0.02, a1 + 0.02, c - 0.09, c + 0.09, y + 1.0, y + 1.09, BLA, M.paint); for (let a = a0 + 0.5; a < a1; a += 1.5) ab(D, 0, 0, ax, a - 0.03, a + 0.03, c - 0.1, c + 0.1, y, y + 1.0, C.steel, M.metal); };
      band('x', 15.6, 16.4, 19.4); band('x', 15.6, 22, 25.4); band('x', 23.6, 17, 20.6); band('x', 23.6, 23, 25.8); band('z', 13.6, 17.2, 19); band('z', 28.4, 17.4, 21.4);
      for (const [x, s] of [[15.2, -1], [26.8, 1]]) { for (const z of [18.7, 20.5]) D(x - 0.04, z - 0.04, x + 0.04, z + 0.04, y, y + 1.2, ROT, M.paint); D(x - 0.04, 18.7, x + 0.04, 20.5, y + 1.14, y + 1.22, ROT, M.paint); for (let z = 18.8; z < 20.5; z += 0.2) beam([x, y + 1.15, z], [x + s * 0.8, y, z], 0.02, C.white, M.plain); D(x - 0.01, 16, x + 0.01, 23, y + 0.005, y + 0.012, ROT, M.paint); }
      D(20.95, 15.8, 21.05, 23.4, y + 0.005, y + 0.012, ROT, M.paint); for (const [a, b] of oct(1.2)) { D(21 - a, 19.6 - b, 21 + a, 19.6 + b, y + 0.002, y + 0.008, BLA, M.paint); D(21 - a * 0.92, 19.6 - b * 0.92, 21 + a * 0.92, 19.6 + b * 0.92, y + 0.004, y + 0.01, [0.6, 0.75, 0.84], M.paint); }
      schneewall(20.4, 18.9, 21.6, 20.3, 1.15, y); bench(24, 14.0, 'x', 1.8); laterne(12.6, 15.8); laterne(30.2, 23.4); laterne(29.8, 15.4);
      schneewall(11.2, 21.6, 12.4, 25.2, 1.4);
    }

    // ================================================================ Platz B: Holzhof mit Pistenraupe
    {
      mauer(-13.8, 6.6, -13.3, 11.4, 1.25); mauer(-13.8, 16.2, -13.3, 18.6, 1.25); holz(-29.5, 23.4, 'x', 4.4, 2.0); holz(-33.6, 18.6, 'z', 3.6, 1.6); holz(-20.4, 11.0, 'x', 3.0, 1.5); holz(-26.8, 13.0, 'z', 2.2, 1.2);
      // Pistenraupe
      const x = -19.2, z = 22.6; N(x - 2.3, z - 1.35, x + 2.0, z + 1.35, 0, 1.35, ROT, M.metal); N(x - 0.6, z - 1.1, x + 1.3, z + 1.1, 1.35, 2.7, ROT, M.metal); N(x + 2.0, z - 1.8, x + 2.7, z + 1.8, 0, 1.0, C.yel, M.metal);
      for (const s of [-1, 1]) { D(x - 2.2, z + s * 0.95 - 0.42, x + 1.9, z + s * 0.95 + 0.42, 0.12, 0.8, C.blk, M.plain); D(x - 2.4, z + s * 0.95 - 0.4, x + 2.1, z + s * 0.95 + 0.4, 0.28, 0.64, C.blk, M.plain); for (let u = -1.8; u < 1.8; u += 0.75) for (const [a, b] of oct(0.27)) D(x + u - a, z + s * 1.35 - 0.02, x + u + a, z + s * 1.35 + 0.05, 0.45 - b, 0.45 + b, C.steel, M.metal); for (let u = -2.2; u < 1.9; u += 0.22) D(x + u, z + s * 0.95 - 0.44, x + u + 0.06, z + s * 0.95 + 0.44, 0.08, 0.84, C.metal, M.metal); }
      D(x - 2.3, z - 0.9, x + 2.0, z + 0.9, 0.8, 1.35, ROT, M.paint); D(x - 0.55, z - 1.05, x + 1.2, z + 1.05, 1.35, 1.7, ROT, M.paint); D(x - 0.5, z - 1.0, x + 1.15, z + 1.0, 1.7, 2.5, C.glass, M.glass); D(x - 0.65, z - 1.12, x + 1.32, z + 1.12, 2.5, 2.68, ROT, M.paint); cap(x - 0.6, z - 1.05, x + 1.25, z + 1.05, 2.68, 0.14); for (const a of [-1.0, 0.95]) for (const b of [-0.55, 1.1]) D(x + b, z + a, x + b + 0.07, z + a + 0.07, 1.7, 2.5, ROT, M.paint);
      for (const b of [-0.8, 0.55]) D(x + 1.32, z + b, x + 1.36, z + b + 0.25, 2.52, 2.66, C.lampW, M.lamp); D(x + 2.1, z - 1.8, x + 2.3, z + 1.8, 0.05, 1.0, C.yel, M.paint); D(x + 2.3, z - 1.8, x + 2.65, z + 1.8, 0.05, 0.25, C.yel, M.paint); beam([x + 1.6, 0.7, z - 0.6], [x + 2.1, 0.5, z - 0.6], 0.16, C.metal); beam([x + 1.6, 0.7, z + 0.6], [x + 2.1, 0.5, z + 0.6], 0.16, C.metal); D(x - 2.9, z - 1.5, x - 2.4, z + 1.5, 0.1, 0.45, C.dark, M.metal);
      // Futterkrippe, Hackklotz, Schlitten, Fässer
      crate(-31.6, 13.6, 1.3, 1.3, 1.2); crate(-30.2, 13.3, 1.1, 1.1, 0.9, 0, C.woodD); barrel(-16.6, 14.9); barrel(-16.0, 14.4); for (const [a, b] of oct(0.4)) B(-23.6 - a, 23.8 - b, -23.6 + a, 23.8 + b, 0, 0.6, HOl, M.wood); beam([-23.6, 0.6, 23.8], [-23.2, 1.3, 23.9], 0.05, HO, M.wood); D(-23.72, 23.7, -23.5, 23.9, 0.6, 0.85, C.steel, M.metal);
      for (const [sx, sz] of [[-15.2, 19.4], [11.6, 12.2]]) { for (const o of [-0.25, 0.25]) { D(sx - 0.6, sz + o - 0.03, sx + 0.6, sz + o + 0.03, 0.02, 0.08, C.steel, M.metal); beam([sx + 0.6, 0.05, sz + o], [sx + 0.8, 0.35, sz + o], 0.05, HO, M.wood); for (const u of [-0.4, 0.3]) D(sx + u, sz + o - 0.03, sx + u + 0.05, sz + o + 0.03, 0.08, 0.32, HO, M.wood); } for (const o of [-0.27, -0.09, 0.09]) D(sx - 0.62, sz + o, sx + 0.55, sz + o + 0.15, 0.32, 0.36, HOl, M.wood); }
      laterne(-14.6, 12.4); laterne(-27.6, 25); laterne(-34.2, 9.4); plaque('B', 'x', 22.94, -1, -29.5, 1.7, 0.16, HOd, C.yel);
    }
    // Hof zwischen Talstation und Pension: Kasse, Schneewälle, Mauer
    mauer(-13.0, -12.6, -12.5, -8.6, 1.25); schneewall(-22.4, -10.8, -19.6, -9.6, 1.3); schneewall(-30.4, -10.6, -28.8, -9.4, 1.2); skiReihe(-24.6, -12.2, 'x', 2.8); laterne(-17.4, -13.6); laterne(-31.6, -12.6); crate(-15.6, -17.8, 1.3, 1.3, 1.2); holz(-16.8, -24.4, 'x', 2.6, 1.3);

    // ================================================================ Piste (Norden): Schneekanone, Fangzaun, Tellerlift, Bäume, Felsen
    {
      schneewall(-2.6, -21.6, 0.4, -20.6, 1.25, H(-1, -21)); schneewall(8.4, -24.4, 9.6, -21.6, 1.3, H(9, -23)); schneewall(15.6, -19.6, 18.4, -18.6, 1.2, H(17, -19) - 0.1); fels(4.6, -18.4, 1.3, 1.0, 1.7, H(4.6, -18.4), ROCK, SN); fels(-9.4, -21.4, 1.5, 1.2, 2.0, H(-9.4, -21.4), ROCK, SN); fels(22.6, -22.6, 1.6, 1.3, 1.9, H(22.6, -22.6), ROCK, SN);
      const kx = 13, kz = -23.4, ky = H(kx, kz); N(kx - 0.5, kz - 0.6, kx + 0.5, kz + 0.6, ky, ky + 2.2, BLA, M.metal); for (const a of [-0.7, 0.7]) beam([kx + a, ky, kz + 0.6], [kx, ky + 1.1, kz], 0.1, C.steel); beam([kx, ky, kz - 0.8], [kx, ky + 1.1, kz], 0.1, C.steel); for (const [a, b] of oct(0.55)) D(kx - a, kz - 0.7, kx + a, kz + 0.7, ky + 1.7 - b, ky + 1.7 + b, C.cY, M.paint); for (const [a, b] of oct(0.45)) D(kx - a, kz + 0.7, kx + a, kz + 0.74, ky + 1.7 - b, ky + 1.7 + b, C.dark, M.metal);
      for (const [x, z] of [[-13, -17.6], [-14.6, -22.6], [-11.6, -25.2], [-5.6, -24.6], [24.4, -18], [27.6, -20.6], [26, -25], [19.6, -25.2], [31, -17.8], [-6.2, -17.2], [31.6, 19.8], [9.4, 26.0], [2.4, 25.6], [32.6, 25], [-33.4, 23.6], [-35, 15.8]]) tanne(x, z, rr(4.6, 7.4), H(x, z), TG, SN, { solid: 1 });
      for (const [x, z] of [[-17.6, 25.4], [25.6, -13.4], [34.4, -9.6], [-34.6, -11.6], [34.8, 10]]) fels(x, z, rr(0.8, 1.2), rr(0.7, 1), rr(1.1, 1.6), H(x, z), ROCK, SN);
      // Tellerlift den Berg hinauf, Pistenstangen, Wegweiser
      let p = null; for (const z of [-21.5, -40, -58, -78]) { const y = H(-1.6, z) + 5.6; beam([-1.6, H(-1.6, z) - 0.5, z], [-1.6, y, z], 0.28, C.steel); D(-2.6, z - 0.1, -0.6, z + 0.1, y - 0.1, y + 0.1, C.steel, M.metal); if (z > -30) N(-1.76, z - 0.16, -1.44, z + 0.16, y - 6, y, C.steel, M.metal); if (p) for (const x of [-2.5, -0.7]) { beam([x, p[1], p[0]], [x, y, z], 0.04, C.dark); for (const t of [0.25, 0.6]) { const zz = p[0] + (z - p[0]) * t, yy = p[1] + (y - p[1]) * t; D(x - 0.015, zz - 0.015, x + 0.015, zz + 0.015, yy - 3.4, yy, C.dark, M.metal); D(x - 0.2, zz - 0.2, x + 0.2, zz + 0.2, yy - 3.45, yy - 3.38, ROT, M.paint); } } p = [z, y]; }
      for (let i = 0; i < 7; i++) for (const x of [1.6 - i * 0.2, 11 + i * 0.4]) { const z = -30 - i * 8, y = H(x, z); beam([x, y - 0.3, z], [x, y + 1.7, z], 0.07, i % 2 ? ROT : BLA, M.paint); }
      for (let i = 0; i < 5; i++) { const x = 11 + i * 1.5, z = -26.2, y = H(x, z); beam([x, y - 0.2, z], [x, y + 1.5, z], 0.06, C.cO, M.paint); if (i) for (const h of [0.3, 0.7, 1.1, 1.4]) beam([x - 1.5, H(x - 1.5, z) + h, z], [x, y + h, z], 0.03, C.cO, M.plain); }
    }
    const weg = (x, z, l) => { const y = H(x, z); B(x - 0.06, z - 0.06, x + 0.06, z + 0.06, y - 0.2, y + 2.7, HOd, M.wood); l.forEach(([t, s], i) => plaque(t, 'z', x + 0.06, 1, z + (s || 0), y + 2.5 - i * 0.48, 0.045, HO, GOLD)); D(x - 0.12, z - 0.12, x + 0.12, z + 0.12, y + 2.7, y + 2.8, SN, M.sand); };
    weg(24.4, -4.4, [['PISTE', 0], ['A TALSTATION', 0]]); weg(24.4, 4.0, [['EISPLATZ', 0], ['B HOLZHOF', 0]]); weg(-11.6, -7.6, [['A', 0]]); weg(-11.8, 6.0, [['B', 0]]);

    // ================================================================ Startbereiche: Skibus (Osten), Parkplatz mit Schneepflug (Westen)
    {
      const x = 27.2, z0 = -11.6, z1 = -3.4; N(x - 1.25, z0, x + 1.25, z1, 0, 3.1, C.cY, M.metal); D(x - 1.25, z0, x + 1.25, z1, 0.4, 1.35, C.cY, M.paint); D(x - 1.2, z0 + 0.06, x + 1.2, z1 - 0.06, 1.35, 2.5, C.glass, M.glass); D(x - 1.25, z0, x + 1.25, z1, 2.5, 3.05, C.cY, M.paint); cap(x - 1.2, z0, x + 1.2, z1, 3.05, 0.25); D(x - 1.27, z0 - 0.02, x + 1.27, z1 + 0.02, 0.95, 1.1, BLA, M.paint);
      for (let z = z0; z <= z1; z += (z1 - z0 - 0.12) / 5) D(x - 1.26, z, x + 1.26, z + 0.12, 1.35, 2.5, C.cY, M.paint); for (const z of [z0 + 1.5, z1 - 1.7]) for (const s of [-1, 1]) for (const [a, b] of oct(0.48)) D(x + s * 1.1 - 0.17, z - a, x + s * 1.1 + 0.17, z + a, 0.48 - b, 0.48 + b, C.blk, M.plain);
      for (const s of [-1, 1]) { D(x + s * 0.85 - 0.18, z1, x + s * 0.85 + 0.18, z1 + 0.04, 0.6, 0.85, C.lampW, M.lamp); D(x + s * 0.85 - 0.15, z0 - 0.04, x + s * 0.85 + 0.15, z0, 0.6, 0.85, C.lampR, M.lamp); } plaque('SKIBUS', 'z', x - 1.25, -1, -7.5, 2.95, 0.06, null, BLA); plaque('SKIBUS', 'z', x + 1.25, 1, -7.5, 2.95, 0.06, null, BLA);
      // Wartehäuschen
      B(35.6, -4, 35.9, 0, 0, 2.5, HO, M.wood); B(33.8, -4.2, 35.9, -4, 0, 2.5, HO, M.wood); D(33.5, -4.4, 36.1, 0.2, 2.5, 2.62, HOd, M.wood); cap(33.5, -4.4, 36.1, 0.2, 2.62, 0.25); bank(35.2, -2, 'z', 3); D(33.8, 0, 33.92, 0.12, 0, 2.5, HOd, M.wood);
      schneewall(25.8, 4.6, 27.0, 9.2, 1.7); schneewall(23.6, -1.2, 24.6, 1.0, 1.15); laterne(31.6, 6.8); laterne(31.4, -7.2);
      const auto = (m, x, z, ry, l) => { K.hide(true); const s = Math.abs(Math.sin(ry)) > 0.7; ab(B, x, z, s ? 'x' : 'z', -l / 2, l / 2, -0.95, 0.95, 0, 1.4, BLA, M.metal); K.hide(false); Q(m, x, z, ry, [null, null, l]); };
      auto('kk:car_stationwagon', -34.4, 6.8, 1.57, 4.2); auto('kk:car_hatchback', -28.4, -7.4, 1.57, 3.9); auto('kk:car_sedan', 34.4, 14.6, 0.2, 4.2); auto('zv:Vehicle_Pickup', -28.8, 7.4, -1.57, 4.9);
      schneewall(-28.6, -2.4, -27.6, 2.4, 1.3); laterne(-28.0, 3.6);
    }

    // ================================================================ Kulisse: Wald an den Hängen, Chalets, Berggipfel
    for (let i = 0, n = 0; i < 900 && n < 190; i++) {
      const a = rr(0, Math.PI * 2), d = rr(0, 1), x = Math.cos(a) * (HX + 4 + d * 42), z = Math.sin(a) * (HZ + 4 + d * 44); if (Math.abs(x) < HX + 1.5 && Math.abs(z) < HZ + 1.5) continue;
      if (z < 0 && x > -4 && x < 15 || z < -HZ && Math.abs(x + 26) < 4.5) continue; if (H(x, z) > 34) continue; n++; tanne(x, z, rr(5, 10.5), H(x, z) - 0.2, dk(TG, rr(0.85, 1.1)), SN, { l: d > 0.35 ? 2 : 3 });
    }
    for (const [x, z] of [[-48, 6], [-14, 38], [16, 39], [50, 8], [47, -14], [30, -40], [-46, -16]]) chalet(x - 4, z - 3.4, x + 4, z + 3.4, H(x, z) + 0.6, 's', GRU, true);
    for (const [x, z, r, h] of [[-120, -150, 80, 105], [-20, -190, 95, 135], [95, -165, 85, 112], [175, -50, 80, 96], [-180, -20, 85, 110], [160, 80, 75, 84], [-150, 110, 85, 92], [20, 185, 100, 100]]) {
      const n = 9, a0 = rr(0, 6), R1 = [], R2 = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; R1.push([x + Math.cos(a) * r * rr(0.85, 1.15), -5, z + Math.sin(a) * r * rr(0.85, 1.15)]); R2.push([x + Math.cos(a) * r * rr(0.36, 0.54), h * rr(0.42, 0.62), z + Math.sin(a) * r * rr(0.36, 0.54)]); }
      const top = [x + rr(-6, 6), h, z + rr(-6, 6)], ref = [x, 0, z]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; K.T(R1[i], R1[j], R2[i], [0.5, 0.54, 0.63], M.sand, ref); K.T(R1[j], R2[j], R2[i], [0.62, 0.67, 0.76], M.sand, ref); K.T(R2[i], R2[j], top, [0.9, 0.93, 0.98], M.sand, ref); }
    }

    const spawns = [
      [33, 0, -2, 'b0'], [33, 0, 2, 'b0'], [30.4, 0, -4.6, 'b0'], [30.4, 0, 4.6, 'b0'], [35, 0, 4.6, 'b0'], [30, 0, 0, 'b0'], [35, 0, -7.4, 'b0'], [30.6, 0, 8, 'b0'],
      [-33, 0, -3, 'b1'], [-33, 0, 3, 'b1'], [-35.4, 0, 0, 'b1'], [-30.6, 0, -4.8, 'b1'], [-30.6, 0, 4.4, 'b1'], [-35, 0, -5.8, 'b1'], [-31, 0, 0, 'b1'], [-26.6, 0, -4, 'b1'],
      [20, 9, -16.4, 'f'], [-7.4, 9, -24, 'f'], [5.4, 9, -24.6, 'f'], [-16.6, 0, -20.4, 'f'], [11, 0, -9, 'f'], [-3, 2, -9.4, 'f'], [-16.4, 0, 16.9, 'f'], [4.6, 0, 22.4, 'f'], [24.6, 0, 21.6, 'f'], [-31.4, 0, 20.6, 'f'], [-1.4, 2, 14.6, 'f'], [11, 0, 13.6, 'f'], [-21.4, 2, 3.2, 'f'], [-26, 0, 9.6, 'f']
    ];
    return {
      HX, HZ, spawns, items: [[1, 9, -23.4], [0.4, 2, 14.4], [-18.4, 2, -1.4], [24.4, 1, 17.4], [-4, 6, 12.6], [-28.4, 2, -20.4]], point: [0, 0, 0, 5.2],
      apick: [[13, 0, -16.4], [-11, 0, 14.8], [11.2, 0, 0.6], [-11.4, 0, -14.6], [21, 0, 17.4], [-26, 1, -13.4]],
      sd: { sites: [[-25.6, -19.6, 4.2, 'A'], [-24.4, 18, 4.4, 'B']] },
      terrain: { x0: -HX - 58, z0: -HZ - 62, x1: HX + 58, z1: HZ + 58, cs: 1.5, h: H, paint },
      env: { sun: [-0.62, 0.42, 0.46], sunCol: [2.55, 1.85, 1.3], ambT: [0.34, 0.4, 0.58], ambB: [0.3, 0.32, 0.4], fog: [0.74, 0.76, 0.86], fogD: 0.0062, skyZ: [0.2, 0.34, 0.64], skyH: [0.96, 0.78, 0.66], sunC: [1, 0.76, 0.5], clouds: 0.5, snow: 1, dust: [0.92, 0.95, 1] }
    };
  }

  // =========================================================================
  // Karte „Dschungeltempel“: überwucherte Ruinenstadt, punktsymmetrisch (180° gedreht). In der Mitte die Stufenpyramide mit Kammer und
  // vier Gängen (Eroberungspunkt unten, Schrein oben), links und rechts je ein Bach mit Wasserfall, Säulenhallen vor den Startbereichen.
  // seite() baut die Osthälfte und wird mit gedrehtem Zeichenkontext ein zweites Mal für den Westen aufgerufen.
  // =========================================================================
  function buildTempel(K) {
    const HX = 32, HZ = 25, M = MAT;
    const ST = [0.6, 0.59, 0.5], ST2 = [0.52, 0.52, 0.43], STD = [0.42, 0.42, 0.35], STL = [0.7, 0.68, 0.58], MO = [0.34, 0.46, 0.2], MO2 = [0.27, 0.39, 0.17], ERD = [0.45, 0.35, 0.23], ERD2 = [0.38, 0.29, 0.19], GR = [0.29, 0.45, 0.17], GR2 = [0.24, 0.39, 0.15], ROCK = [0.44, 0.42, 0.36];
    const LAUB = [[0.2, 0.4, 0.15], [0.26, 0.46, 0.17], [0.16, 0.34, 0.15], [0.33, 0.49, 0.18]], RINDE = [0.4, 0.31, 0.22], TUR = [0.3, 0.95, 0.8], FEU = [1, 0.62, 0.2], GOLD = [0.95, 0.75, 0.3], ROT = [0.62, 0.22, 0.15], DK = [0.13, 0.12, 0.1];
    const bx = z => 14 + 1.2 * Math.sin(z * 0.25), bach = (x, z) => Math.min(Math.abs(x - bx(z)), Math.abs(-x - bx(-z)));

    // ---------------------------------------------------------------- Gelände: ebener Dschungelboden, zwei Bäche, Felswände ringsum
    function H(x, z) {
      let h = 0; const b = bach(x, z), damm = smst(1.7, 3.0, Math.abs(z));
      h += (-0.62 - h) * smst(2.6, 1.3, b) * damm;
      const d = Math.hypot(Math.max(0, Math.abs(x) - HX + 1.2), Math.max(0, Math.abs(z) - HZ + 1.2));
      if (d > 0) h = h * smst(1.5, 0, d) + (6 + 1.4 * Math.sin(x * 0.33 + z * 0.21)) * smst(0, 3.2, d) + Math.min(16, d * 0.36) + smst(3, 12, d) * (1.8 * Math.sin(x * 0.17 + 1) + 1.6 * Math.sin(z * 0.19 - x * 0.07));
      return h;
    }
    const wv = (x, z) => Math.sin(x * 0.61 + z * 0.37) * 0.5 + Math.sin(x * 0.23 - z * 0.53 + 2) * 0.5;
    function paint(x, y, z, ny) {
      const v = 1 + 0.06 * wv(x * 2.3, z * 2.1), cv = c => [c[0] * v, c[1] * v, c[2] * v], ax = Math.abs(x), az = Math.abs(z), n = wv(x, z);
      if (Math.abs(x) > HX - 1.2 || az > HZ - 1.2) return ny < 0.62 ? { c: cv(n > 0.35 ? [0.36, 0.42, 0.25] : ROCK), m: M.sand } : { c: cv(GR2), m: M.grass };
      if (y < -0.12) return { c: cv([0.36, 0.33, 0.25]), m: M.sand };
      if (az < 1.9 && ax > 11 && ax < 17.5) return { c: cv(ST2), m: M.stone };
      if (ax < 12.4 && az < 13.2 && n < 0.62) return { c: cv(n > 0.2 ? [0.44, 0.46, 0.33] : ST2), m: M.stone };
      if (az + n * 0.8 < 2 || Math.abs(ax - 17.9 + n * 0.5) < 1.1 && az < 19 || Math.abs(az - 13.4 + n * 0.7) < 1.1) return { c: cv(n > 0 ? ERD : ERD2), m: M.sand };
      return { c: cv(n > 0.3 ? GR : n < -0.45 ? [0.36, 0.4, 0.2] : GR2), m: M.grass };
    }

    const rot = k => ({
      B: (a, b, c, d, ...r) => k.B(-a, -b, -c, -d, ...r), D: (a, b, c, d, ...r) => k.D(-a, -b, -c, -d, ...r), P: (n, x, z, ry, ...r) => k.P(n, -x, -z, ry + Math.PI, ...r), hide: k.hide,
      Q: (m, x, z, ry, ...r) => k.Q(m, -x, -z, (ry || 0) + Math.PI, ...r), T: (a, b, c, col, m, ref) => k.T([-a[0], a[1], -a[2]], [-b[0], b[1], -b[2]], [-c[0], c[1], -c[2]], col, m, ref && [-ref[0], ref[1], -ref[2]])
    });
    const kit = (Kx, seed) => {
      const T = cqbKit(Kx, seed), S = schraegKit(Kx, T), { B, D, Q } = Kx, { rr, dk, N, ab, fq, oct, pick, stair, wall } = T, { beam, hull, fels, rope } = S;
      const moos = (x0, z0, x1, z1, y, n) => { for (let i = 0; i < n; i++) { const w = rr(0.3, 1.3), d = rr(0.3, 1.1), x = rr(x0, Math.max(x0, x1 - w)), z = rr(z0, Math.max(z0, z1 - d)); D(x, z, Math.min(x1, x + w), Math.min(z1, z + d), y, y + rr(0.015, 0.05), i % 2 ? MO : MO2, M.grass); } };
      // Ranken: hängende Streifen an einer Wandfläche
      const ranken = (ax, c, s, a0, a1, y, n, l) => { for (let i = 0; i < n; i++) { const a = rr(a0, a1), L = rr(0.4, 1) * l; let yy = y; for (let k = 0; k < 3; k++) { const w = rr(0.08, 0.3) * (1 - k * 0.25); fq(ax, c, s, Math.max(a0, a - w), Math.min(a1, a + w), 0, 0.05 + 0.02 * k, yy - L / 3, yy, k % 2 ? MO2 : MO, M.grass); yy -= L / 3; } } };
      const quader = (x0, z0, x1, z1, y0, y1, c) => { B(x0, z0, x1, z1, y0, y1, c || ST, M.stone); moos(x0, z0, x1, z1, y1, Math.ceil((x1 - x0) * (z1 - z0) * 0.7)); };
      // bröckelnde Mauer: Höhe je Abschnitt verschieden
      const mauer = (ax, c, a0, a1, h, t) => {
        t = t || 0.35; for (let a = a0; a < a1 - 0.05;) { const w = Math.min(a1 - a, rr(0.9, 1.7)), hh = h * rr(0.78, 1.05); ab(B, 0, 0, ax, a, a + w, c - t, c + t, -0.3, hh, pick([ST, ST2, ST]), M.stone); ab(D, 0, 0, ax, a + 0.05, a + w - 0.05, c - t - 0.03, c + t * rr(-0.2, 1), hh, hh + 0.05, MO, M.grass); a += w; }
        ab(D, 0, 0, ax, a0 - 0.05, a1 + 0.05, c - t - 0.08, c + t + 0.08, 0, 0.3, STD, M.stone); for (const s of [-1, 1]) ranken(ax, c + s * t, s, a0, a1, h * 0.75, Math.ceil((a1 - a0) * 0.6), h * 0.55);
      };
      const saeule = (x, z, h, r, br) => { r = r || 0.38; B(x - r - 0.14, z - r - 0.14, x + r + 0.14, z + r + 0.14, -0.3, 0.32, STD, M.stone); N(x - r, z - r, x + r, z + r, 0.3, h, ST, M.stone); for (const [a, b] of oct(r)) D(x - a, z - b, x + a, z + b, 0.3, h, ST, M.stone); for (let y = 1.1; y < h - 0.3; y += 0.95) for (const [a, b] of oct(r + 0.025)) D(x - a, z - b, x + a, z + b, y, y + 0.06, STD, M.stone);
        if (!br) D(x - r - 0.14, z - r - 0.14, x + r + 0.14, z + r + 0.14, h - 0.28, h, STL, M.stone); else hull([[x - r * 0.9, h, z - r * 0.9], [x + r * 0.9, h, z - r * 0.9], [x + r * 0.9, h, z + r * 0.9], [x - r * 0.9, h, z + r * 0.9]], [[x - r * 0.8, h + 0.35, z - r * 0.8], [x + r * 0.4, h + 0.1, z - r * 0.8], [x + r * 0.6, h + 0.05, z + r * 0.6], [x - r * 0.7, h + 0.25, z + r * 0.7]], ST2, M.stone); ranken('x', z + r, 1, x - r, x + r, h - 0.3, 1, h * 0.5); };
      const fackel = (x, z, y, nx, nz) => { const ex = x + nx * 0.22, ez = z + nz * 0.22; beam([x, y - 0.3, z], [ex, y + 0.1, ez], 0.07, RINDE, M.wood); D(ex - 0.09, ez - 0.09, ex + 0.09, ez + 0.09, y + 0.1, y + 0.2, DK, M.metal); S.spitz(ex, ez, 0.12, y + 0.2, 0.34, FEU, M.lamp, 5); };
      const schale = (x, z, y) => { B(x - 0.28, z - 0.28, x + 0.28, z + 0.28, y, y + 0.9, STD, M.stone); D(x - 0.42, z - 0.42, x + 0.42, z + 0.42, y + 0.9, y + 1.1, ST, M.stone); S.spitz(x, z, 0.34, y + 1.08, 0.6, FEU, M.lamp, 6); S.spitz(x + 0.08, z - 0.05, 0.2, y + 1.1, 0.8, [1, 0.82, 0.4], M.lamp, 5); };
      const farn = (x, z, s, y) => { y = y === undefined ? H(x, z) : y; const n = 7, a0 = rr(0, 6), c = pick(LAUB); for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), l = s * rr(0.8, 1.15), w = s * 0.14, p = (u, v, yy) => [x + ca * u - sa * v, y + yy, z + sa * u + ca * v], rf = [x, y - 2, z]; Kx.T(p(0.05, 0, 0), p(l * 0.55, w, l * 0.5), p(l * 0.55, -w, l * 0.5), c, M.grass, rf); Kx.T(p(l * 0.55, w, l * 0.5), p(l * 0.55, -w, l * 0.5), p(l * 1.1, 0, l * 0.22), dk(c, 1.12), M.grass, rf); } };
      const blob = (x, y, z, r, h, c) => fels(x, z, r, r * rr(0.85, 1.1), h, y, c, dk(c, 1.2), false);
      // Urwaldriese: Stamm mit Brettwurzeln, Krone, Lianen
      const riese = (x, z, h, r, o) => {
        o = o || {}; const y = H(x, z), n = 7, R1 = k => { const l = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.3; l.push([x + Math.cos(a) * r * k, 0, z + Math.sin(a) * r * k]); } return l; }, at = (l, yy) => l.map(p => [p[0], yy, p[2]]);
        hull(at(R1(1.15), y - 0.3), at(R1(0.72), y + h * 0.35), RINDE, M.wood); hull(at(R1(0.72), y + h * 0.35), at(R1(0.5), y + h * 0.8), dk(RINDE, 1.06), M.wood);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + rr(-0.2, 0.2), l = r * rr(2, 2.7), c = Math.cos(a), s = Math.sin(a), q = [x + c * l, y - 0.05, z + s * l], w = r * 0.22, t = [x + c * r * 0.6, y + r * 2.4, z + s * r * 0.6]; for (const e of [-1, 1]) { const b = [x + c * r * 0.7 - s * w * e, y - 0.05, z + s * r * 0.7 + c * w * e]; Kx.T(b, q, t, dk(RINDE, 0.92), M.wood, [x + s * e * 9, y, z - c * e * 9]); } }
        if (o.solid !== false) { N(x - r * 1.05, z - r * 0.6, x + r * 1.05, z + r * 0.6, y - 0.4, y + h * 0.8, RINDE, M.wood); N(x - r * 0.6, z - r * 1.05, x + r * 0.6, z + r * 1.05, y - 0.4, y + h * 0.8, RINDE, M.wood); }
        const kr = o.k || h * 0.34, c0 = pick(LAUB); blob(x, y + h * 0.72, z, kr, kr * 0.75, c0); for (let i = 0; i < 4; i++) { const a = i * 1.6 + rr(0, 0.6), d = kr * rr(0.55, 0.85); const bxx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, by = y + h * rr(0.6, 0.76); blob(bxx, by, bz, kr * rr(0.5, 0.68), kr * 0.5, pick(LAUB)); beam([x, y + h * 0.5, z], [bxx, by + 0.3, bz], r * 0.35, RINDE, M.wood); }
        for (let i = 0; i < (o.li === undefined ? 5 : o.li); i++) { const a = rr(0, 6.3), d = kr * rr(0.5, 0.95), lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d, L = rr(0.25, 0.6) * h * 0.6; beam([lx, y + h * 0.68, lz], [lx + rr(-0.3, 0.3), y + h * 0.68 - L, lz + rr(-0.3, 0.3)], 0.05, MO2, M.grass); }
      };
      const palme = (x, z, h) => { const y = H(x, z); N(x - 0.18, z - 0.18, x + 0.18, z + 0.18, y - 0.3, y + h * 0.8, RINDE, M.wood); Q(pick(['nt:PalmTree_1', 'nt:PalmTree_2']), x, z, rr(0, 6), h, { org: true, y: y - 0.05 }); };
      const truemmer = (x, z, n, r) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.3), d = r * Math.sqrt(T.R()), s = rr(0.12, 0.34), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; fels(px, pz, s, s * rr(0.7, 1), s * 1.2, H(px, pz), pick([ST, ST2, STD]), MO, false); } };
      // Relief: Stufenmäander und Punkte auf einer Wandfläche
      const relief = (ax, c, s, a0, a1, y, k) => { k = k || 0.12; for (let a = a0; a + 7 * k <= a1 + 0.01; a += 8 * k) { for (const [u, v, w, h] of [[0, 0, 7, 1], [0, 1, 1, 4], [0, 4, 5, 1], [4, 2, 1, 2], [2, 2, 2, 1]]) fq(ax, c, s, a + u * k, a + (u + w) * k, 0, 0.05, y + v * k, y + (v + h) * k, STL, M.stone); } };
      return Object.assign({}, T, S, { B, D, Q, moos, ranken, quader, mauer, saeule, fackel, schale, farn, blob, riese, palme, truemmer, relief });
    };

    // ================================================================ Mitte: Stufenpyramide (in sich punktsymmetrisch)
    const mitte = X => { // baut die Hälfte z < 0 sowie den Osten; der gedrehte Aufruf ergänzt den Rest
      const { B, D, N, rr, dk, fq, oct, stair, ranken, moos, relief, fackel, schale, farn, hull, quader } = X, YC = 2.6, Y1 = 3.2, Y2 = 4.7, Y3 = 6.1;
      // Stufe 1: Mauerwerk um Kammer (±6 × ±3,5), Gang Ost (|z| < 1,5) und Gang Nord (x 3,6..5,8)
      B(-9, -8, 3.6, -3.5, -0.3, YC, ST, M.stone); B(5.8, -8, 9, -3.5, -0.3, YC, ST, M.stone); B(6, -3.5, 9, -1.5, -0.3, YC, ST, M.stone); B(6, 1.5, 9, 3.5, -0.3, YC, ST, M.stone); B(-9, -8, 9, 0, YC, Y1, ST2, M.stone);
      D(-9.12, -8.12, 9.12, 0, YC - 0.05, YC + 0.2, STL, M.stone); D(-9.1, -8.1, 9.1, -7.7, Y1 - 0.12, Y1 + 0.02, STL, M.stone); D(8.7, -8.1, 9.1, 8.1, Y1 - 0.12, Y1 + 0.02, STL, M.stone);
      for (const [a, b] of [[-9, 3.5], [5.9, 9]]) D(a - 0.08, -8.14, b, -8, 0, 0.45, STD, M.stone); for (const [a, b] of [[-8, -1.6], [1.6, 8]]) D(9, a, 9.14, b, 0, 0.45, STD, M.stone);
      relief('x', -8, -1, -8.6, -2.7, 1.45, 0.13); relief('x', -8, -1, 6.2, 8.8, 1.45, 0.11); relief('z', 9, 1, -7.6, -1.9, 1.45, 0.13); relief('z', 9, 1, 1.9, 7.6, 1.45, 0.13);
      // Portale der Gänge
      D(9, -1.95, 9.2, -1.5, 0, YC, STL, M.stone); D(9, 1.5, 9.2, 1.95, 0, YC, STL, M.stone); D(9, -2.1, 9.28, 2.1, YC - 0.1, YC + 0.4, STL, M.stone); D(9.28, -0.45, 9.34, 0.45, YC - 0.02, YC + 0.32, ROT, M.stone); D(9.34, -0.2, 9.37, 0.2, YC + 0.06, YC + 0.26, TUR, M.lamp);
      D(3.2, -8.2, 3.6, -8, 0, YC, STL, M.stone); D(5.8, -8.2, 6.2, -8, 0, YC, STL, M.stone); D(3.0, -8.28, 6.4, -8, YC - 0.1, YC + 0.4, STL, M.stone);
      fackel(9.2, -2.5, 1.9, 1, 0); fackel(9.2, 2.5, 1.9, 1, 0); fackel(6.7, -8.1, 1.9, 0, -1); fackel(2.9, -8.1, 1.9, 0, -1);
      // Stufe 2 und 3
      B(-6.5, -5.5, 6.5, 0, Y1, Y2, ST, M.stone); B(-4.2, -3.4, 4.2, 0, Y2, Y3, ST2, M.stone); D(-6.6, -5.6, 6.6, -5.3, Y2 - 0.16, Y2 + 0.02, STL, M.stone); D(6.3, -5.6, 6.6, 5.6, Y2 - 0.16, Y2 + 0.02, STL, M.stone); D(-4.3, -3.5, 4.3, -3.2, Y3 - 0.16, Y3 + 0.02, STL, M.stone); D(4.0, -3.5, 4.3, 3.5, Y3 - 0.16, Y3 + 0.02, STL, M.stone);
      relief('x', -5.5, -1, -6.2, -2.6, Y1 + 0.5, 0.11); relief('x', -5.5, -1, 2.7, 6.3, Y1 + 0.5, 0.11); relief('z', 6.5, 1, -5.1, 5.2, Y1 + 0.5, 0.11); relief('z', 4.2, 1, -3.1, 3.2, Y2 + 0.45, 0.1);
      // Freitreppe mit Wangen und Schlangenköpfen
      stair(-2, -12.3, 2, -8, 0, Y1, 's', 11, STL, M.stone, { nose: STD }); stair(-1.8, -7.6, 1.8, -5.5, Y1, Y2, 's', 5, STL, M.stone, { nose: STD }); stair(-1.6, -5.2, 1.6, -3.4, Y2, Y3, 's', 5, STL, M.stone, { nose: STD });
      for (const s of [-1, 1]) { const a = Math.min(s * 2, s * 2.6), b = Math.max(s * 2, s * 2.6); for (let i = 0; i < 6; i++) N(a, -12.5 + i * 0.75, b, -8, i ? 0.55 + (i - 1) * 0.53 : -0.2, 0.55 + i * 0.53, ST, M.stone); hull([[a, -0.2, -12.6], [b, -0.2, -12.6], [b, -0.2, -8], [a, -0.2, -8]], [[a, 0.5, -12.6], [b, 0.5, -12.6], [b, Y1 + 0.35, -8], [a, Y1 + 0.35, -8]], ST2, M.stone);
        const hx = s * 2.3; B(hx - 0.45, -13.7, hx + 0.45, -12.5, -0.2, 1.0, ST, M.stone); D(hx - 0.36, -13.95, hx + 0.36, -13.7, 0.1, 0.35, STL, M.stone); D(hx - 0.4, -13.98, hx + 0.4, -13.7, 0.5, 0.95, STL, M.stone); D(hx - 0.3, -13.8, hx + 0.3, -13.7, 0.35, 0.5, ROT, M.plain); for (const e of [-0.46, 0.41]) D(hx + e, -13.4, hx + e + 0.05, -13.15, 0.62, 0.84, TUR, M.lamp); for (const e of [-0.28, 0.2]) D(hx + e, -13.94, hx + e + 0.08, -13.86, 0.35, 0.5, C2W, M.paint); D(hx - 0.5, -12.9, hx + 0.5, -12.55, 1.0, 1.25, ST2, M.stone); }
      schale(-6.8, -6.8, Y1); schale(6.8, -6.8, Y1); schale(5.4, -4.4, Y2);
      // Schrein: Eckpfeiler, Dach mit Dachkamm
      for (const x of [-2.7, 2.1]) B(x, -2.4, x + 0.6, -1.7, Y3, Y3 + 2.4, ST, M.stone); B(2.3, -1.7, 2.7, -0.8, Y3, Y3 + 0.95, ST2, M.stone); B(-2.7, -1.7, -2.3, -0.8, Y3, Y3 + 0.95, ST2, M.stone); B(-3, -2.7, 3, 0, Y3 + 2.4, Y3 + 2.85, STL, M.stone); B(-2.4, -2.1, 2.4, 0, Y3 + 2.85, Y3 + 3.4, ST, M.stone); B(-1.8, -0.35, 1.8, 0, Y3 + 3.4, Y3 + 5, ST2, M.stone);
      for (let i = -3; i <= 3; i++) { D(i * 0.5 - 0.12, -0.4, i * 0.5 + 0.12, 0, Y3 + 3.7, Y3 + 4.1, DK, M.plain); D(i * 0.5 - 0.12, -0.4, i * 0.5 + 0.12, 0, Y3 + 4.4, Y3 + 4.75, DK, M.plain); } relief('x', -2.7, -1, -2.8, 2.9, Y3 + 2.44, 0.07); D(-1.0, -0.41, 1.0, -0.35, Y3 + 3.0, Y3 + 3.3, TUR, M.lamp);
      ranken('x', -2.7, -1, -3, 3, Y3 + 2.4, 5, 1.0); ranken('z', 3, 1, -2.6, 2.6, Y3 + 2.6, 5, 1.2);
      // Bewuchs
      moos(-9, -8, 9, -5.6, Y1 + 0.001, 22); moos(6.6, -8, 9, 8, Y1 + 0.001, 14); moos(-6.5, -5.5, 6.5, -3.5, Y2 + 0.001, 14); moos(-3, -2.7, 3, 0, Y3 + 2.86, 6); ranken('x', -8, -1, -8.8, -2.8, Y1, 13, 2.4); ranken('x', -8, -1, 6.4, 8.9, Y1, 5, 2.2); ranken('z', 9, 1, -7.8, -2.2, Y1, 12, 2.4); ranken('z', 9, 1, 2.2, 7.8, Y1, 12, 2.4); ranken('x', -5.5, -1, -6.4, 6.4, Y2, 12, 1.2); ranken('z', 6.5, 1, -5.3, 5.3, Y2, 10, 1.2);
      for (const [x, z, y] of [[-8.2, -7.2, Y1], [8.3, 3, Y1], [7.6, -4, Y1], [-5.6, -4.6, Y2], [3.6, -3, Y3]]) farn(x, z, 0.7, y);
      // Kammer: Bodenplatten, Pfeiler, Fackeln, Wandrelief, leuchtende Schrift
      D(-6, -3.5, 6, 0, 0, 0.03, ST2, M.tiles); D(6, -1.5, 9, 1.5, 0, 0.03, ST2, M.tiles); D(3.6, -8, 5.8, -3.5, 0, 0.03, ST2, M.tiles);
      for (const x of [-3.0, 2.4]) { B(x, -2.7, x + 0.6, -2.1, 0, YC, STL, M.stone); D(x - 0.08, -2.78, x + 0.68, -2.02, 0, 0.25, STD, M.stone); D(x - 0.08, -2.78, x + 0.68, -2.02, YC - 0.3, YC, STD, M.stone); D(x + 0.2, -2.09, x + 0.4, -2.07, 0.9, 1.7, TUR, M.lamp); }
      relief('x', -3.5, 1, -5.8, 3.2, 1.0, 0.12); for (let i = 0; i < 14; i++) { const a = -5.6 + i * 0.64; fq('x', -3.5, 1, a, a + (i % 3 ? 0.18 : 0.34), 0, 0.03, 2.05, 2.05 + (i % 2 ? 0.22 : 0.12), TUR, M.lamp); } fackel(6, -2.4, 1.7, -1, 0); fackel(6, 2.4, 1.7, -1, 0); fackel(0, -3.5, 1.5, 0, 1); fackel(5.8, -5.8, 1.7, -1, 0); fackel(7.5, -1.5, 1.7, 0, 1);
      for (const r of [3.4, 2.4]) for (let i = 0; i < 12; i++) { const a = -Math.PI * (i + 0.5) / 12; D(Math.cos(a) * r - 0.13, Math.sin(a) * r - 0.13, Math.cos(a) * r + 0.13, Math.sin(a) * r + 0.13, 0.03, 0.04, r > 3 ? GOLD : TUR, r > 3 ? M.paint : M.lamp); }
    };
    const C2W = [0.88, 0.85, 0.72];

    // ================================================================ Osthälfte (gedreht = Westhälfte)
    const seite = X => {
      const { B, D, Q, N, W, rr, dk, fq, ab, oct, pick, stair, wall, moos, ranken, quader, mauer, saeule, fackel, schale, farn, riese, palme, truemmer, relief, fels, hull, beam, rope, crate, barrel, F } = X;
      // ---- Säulenhalle vor dem Startbereich, Dach über die Treppe erreichbar
      { const x0 = 19.4, x1 = 26.2, z0 = -4.4, z1 = 4.4, h = 3.5, t = h + 0.45; D(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, 0, 0.04, ST2, M.tiles);
        for (const x of [x0 + 0.4, (x0 + x1) / 2, x1 - 0.4]) for (const z of [z0 + 0.4, z1 - 0.4]) saeule(x, z, h, 0.36);
        B(x0 - 0.2, z0 - 0.2, 24.2, z1 + 0.2, h, t, STL, M.stone); B(24.2, -1.0, x1 + 0.2, z1 + 0.2, h, t, STL, M.stone); hull([[24.2, h, z0 - 0.2], [25.4, h, z0 - 0.2], [24.8, h, -1], [24.2, h, -1]], [[24.2, t, z0 - 0.2], [25.0, t, z0 - 0.2], [25.4, t, -1], [24.2, t, -1]], ST2, M.stone);
        relief('z', x0 - 0.2, -1, z0, z1, h + 0.03, 0.075); relief('x', z0 - 0.2, -1, x0, 24, h + 0.03, 0.075); moos(x0, z0, 24, z1, t, 14); ranken('z', x0 - 0.2, -1, z0, z1, h + 0.1, 11, 1.1); ranken('z', 24.2, 1, z0, -1.1, h + 0.2, 5, 1.6); ranken('x', z1 + 0.2, 1, 22.6, x1, h + 0.2, 5, 1.4);
        B(x0 - 0.2, z0 - 0.2, x0 + 0.15, -1.2, t, t + 0.95, ST, M.stone); B(x0 - 0.2, 1.4, x0 + 0.15, z1 + 0.2, t, t + 0.95, ST, M.stone); B(x0 - 0.2, -0.5, x0 + 0.15, 0.6, t, t + 0.6, ST2, M.stone); stair(19.6, 4.6, 21.4, 9.0, 0, t, 'n', 13, ST, M.stone, { nose: STD }); B(21.4, 4.6, 21.75, 6.8, -0.2, t + 0.4, ST2, M.stone);
        quader(22.0, -1.1, 23.4, 1.1, 0, 1.15, ST); schale(25.2, 0, 0); truemmer(25.6, -3, 9, 1.4); farn(25.9, -3.9, 0.8); fackel(21.75, 5.4, 1.9, 1, 0);
      }
      // ---- Mauern zum Fluss mit Durchbrüchen
      mauer('z', 18.0, -10.4, -6.0, 2.9); mauer('z', 18.0, 6.2, 10.6, 2.9); mauer('x', -10.2, 24.6, 29.4, 2.3); mauer('x', 10.2, 24.2, 29.2, 2.3); truemmer(18, -5.4, 7, 1.0); truemmer(18, 11.6, 8, 1.1); truemmer(23.8, 10.2, 6, 0.8);
      // ---- Platz Nordost (Platz B im Westen): Steinkopf und zerbrochene Säulen
      { D(16.6 + 0.6, -18.2, 25.4, -10.9, 0, 0.03, ST2, M.tiles); moos(17.4, -18, 25.2, -11, 0.03, 12); saeule(17.6, -17.8, 4.2, 0.42); saeule(24.9, -17.8, 2.4, 0.42, 1); saeule(24.9, -11.4, 3.6, 0.42); saeule(18.4, -11.6, 1.3, 0.42, 1);
        const x = 27.6, z = -19.4; // Kopf, Blick nach Südwesten (gestuft): Kinn, Gesicht, Augen, Nase, Helm
        B(x - 1.7, z - 1.5, x + 1.7, z + 1.5, -0.3, 0.6, STD, M.stone); B(x - 1.45, z - 1.3, x + 1.45, z + 1.3, 0.6, 3.0, ST, M.stone); B(x - 1.65, z - 1.5, x + 1.65, z + 1.5, 3.0, 4.1, ST2, M.stone); D(x - 1.2, z - 1.1, x + 1.2, z + 1.1, 4.1, 4.5, ST2, M.stone);
        fq('x', z + 1.3, 1, x - 0.24, x + 0.24, 0, 0.42, 1.5, 2.4, STL, M.stone); fq('x', z + 1.3, 1, x - 0.42, x + 0.42, 0, 0.36, 1.45, 1.75, STL, M.stone); fq('x', z + 1.3, 1, x - 0.7, x + 0.7, 0, 0.2, 0.9, 1.25, STL, M.stone); fq('x', z + 1.3, 1, x - 0.6, x + 0.6, 0.2, 0.22, 1.05, 1.1, DK, M.plain);
        for (const s of [-1, 1]) { const a = x + s * 0.72; fq('x', z + 1.3, 1, a - 0.4, a + 0.4, 0, 0.12, 2.0, 2.5, STL, M.stone); fq('x', z + 1.3, 1, a - 0.26, a + 0.26, 0.12, 0.14, 2.12, 2.36, DK, M.plain); fq('x', z + 1.3, 1, a - 0.08, a + 0.08, 0.14, 0.15, 2.17, 2.32, TUR, M.lamp); fq('x', z + 1.3, 1, a - 0.5, a + 0.5, 0, 0.24, 2.5, 2.68, ST2, M.stone); D(x + s * 1.45 - 0.14, z - 0.4, x + s * 1.45 + 0.14, z + 0.4, 1.2, 2.4, STL, M.stone); }
        relief('x', z + 1.5, 1, x - 1.6, x + 1.7, 3.25, 0.1); moos(x - 1.6, z - 1.5, x + 1.6, z + 1.5, 4.1, 5); ranken('x', z + 1.5, 1, x - 1.6, x - 0.7, 4.0, 3, 2.2); ranken('z', x - 1.65, -1, z - 1.4, z + 1.4, 4.0, 5, 2.4); schale(25.2, -20.6, 0); schale(29.9, -17.2, 0);
        quader(21.6, -19.8, 23.6, -18.9, 0, 1.2); crate(20, -10.4, 1.1, 1.1, 1.0); }
      // ---- Platz Südost (Platz A im Westen): Altar mit Stufen
      { D(17.4, 11.0, 25.6, 18.2, 0, 0.03, ST2, M.tiles); moos(17.6, 11.2, 25.4, 18, 0.03, 12); B(25.2, 14.8, 30.2, 20.4, -0.3, 0.42, STD, M.stone); B(26.0, 15.6, 30.2, 20.0, 0.42, 0.84, ST2, M.stone); B(27.0, 16.6, 29.2, 18.6, 0.84, 1.85, STL, M.stone); relief('z', 27.0, -1, 16.7, 18.6, 1.05, 0.09); D(27.2, 16.8, 29.0, 18.4, 1.85, 1.89, ROT, M.stone); D(27.8, 17.3, 28.4, 17.9, 1.89, 2.2, GOLD, M.metal); D(27.9, 17.4, 28.3, 17.8, 2.2, 2.45, TUR, M.lamp);
        for (const z of [15.9, 19.4]) { B(29.3, z - 0.4, 30.1, z + 0.4, 0.84, 4.4, ST, M.stone); D(29.2, z - 0.5, 30.2, z + 0.5, 4.2, 4.5, STL, M.stone); relief('z', 29.3, -1, z - 0.35, z + 0.4, 2.4, 0.09); } B(29.3, 15.5, 30.1, 19.8, 4.5, 5.0, ST2, M.stone); ranken('z', 29.3, -1, 15.6, 19.7, 4.9, 7, 1.7); saeule(17.9, 17.9, 3.4, 0.42); saeule(24.6, 11.6, 1.6, 0.42, 1); saeule(24.0, 19.0, 4.0, 0.42); schale(25.6, 14.2, 0); schale(25.4, 21.0, 0); quader(19.4, 19.0, 21.4, 19.9, 0, 1.2); quader(18.4, 11.0, 19.2, 12.8, 0, 1.15); }
      // ---- Tempelhaus im Norden (begehbar), Dach halb eingestürzt
      { const x0 = -1.5, x1 = 8.5, z0 = -23, z1 = -15.8, h = 3.0, t = 0.45, o1 = { ins: 1, nrad: true }, OP = (a, b, w) => w ? { a, b, y0: 1, y1: 2.2, bare: 1 } : { a, b, y0: 0, y1: 2.4, bare: 1 };
        wall('x', z1 - t, z1, x0, x1, 0, h, [OP(0.2, 1.8), OP(3.0, 4.2, 1), OP(5.6, 7.2)], ST, M.stone, o1); wall('x', z0, z0 + t, x0, x1, 0, h, [], ST2, M.stone, o1); wall('z', x0, x0 + t, z0 + t, z1 - t, 0, h, [OP(-20.6, -19)], ST, M.stone, o1); wall('z', x1 - t, x1, z0 + t, z1 - t, 0, h, [OP(-21.4, -20.2, 1), OP(-18.8, -17.2)], ST, M.stone, o1);
        for (const [a, b] of [[0.2, 1.8], [5.6, 7.2]]) { D(a - 0.25, z1, a, z1 + 0.12, 0, 2.4, STL, M.stone); D(b, z1, b + 0.25, z1 + 0.12, 0, 2.4, STL, M.stone); D(a - 0.35, z1, b + 0.35, z1 + 0.18, 2.4, 2.75, STL, M.stone); D((a + b) / 2 - 0.2, z1 + 0.18, (a + b) / 2 + 0.2, z1 + 0.22, 2.47, 2.68, TUR, M.lamp); } relief('x', z1, 1, 2.2, 5.3, 2.42, 0.075);
        D(x0 + t, z0 + t, x1 - t, z1 - t, 0, 0.03, ST2, M.tiles); B(x0 - 0.15, z0 - 0.15, 4.4, z1 + 0.15, h, h + 0.4, STL, M.stone); hull([[4.4, h, z0 - 0.1], [6.2, h, z0 - 0.1], [5.0, h, -18.5], [4.4, h, z1 + 0.1]], [[4.4, h + 0.4, z0 - 0.1], [5.8, h + 0.4, z0 - 0.1], [5.3, h + 0.4, -18.6], [4.4, h + 0.4, z1 + 0.1]], ST2, M.stone); moos(x0, z0, 4.4, z1, h + 0.4, 12); B(1.0, -21.6, 3.2, -19.8, h + 0.4, h + 1.6, ST, M.stone); relief('x', -19.8, 1, 1.05, 3.2, h + 0.7, 0.09);
        ranken('x', z1 + 0.02, 1, x0, x1, h + 0.2, 13, 1.4); ranken('z', x1, 1, z0, z1, h, 9, 1.8); ranken('z', 4.45, 1, z0 + 0.5, z1 - 0.5, h + 0.3, 7, 1.5);
        B(3.6, -20.0, 4.2, -18.9, 0, h, ST2, M.stone); quader(5.4, -20.3, 7.2, -19.4, 0, 1.0, ST2); fels(6.6, -21.6, 1.0, 0.8, 1.0, 0, ST2, MO); truemmer(6.2, -18.4, 10, 1.6); B(0.2, -22.4, 2.4, -21.6, 0, 0.95, STL, M.stone); D(0.4, -22.2, 0.8, -21.8, 0.95, 1.25, GOLD, M.metal); D(1.6, -22.2, 1.9, -21.9, 0.95, 1.4, ROT, M.plain); fackel(x0 + t, -21.6, 1.8, 1, 0); fackel(3.6, -19.4, 1.7, -1, 0); farn(7.7, -22.1, 0.9, 0); }
      // ---- Süden: eingestürzte Ruine unter dem Urwaldriesen
      riese(8.0, 19.6, 15, 0.95, { k: 5.2, li: 9 }); mauer('x', 15.2, 3.4, 6.4, 1.7); mauer('x', 15.2, 8.4, 11.4, 2.5); mauer('z', 11.2, 15.6, 18.2, 2.1); mauer('z', 3.4, 17.0, 20.4, 1.3); truemmer(7.4, 15.4, 9, 1.0); saeule(5.4, 22.4, 2.6, 0.4, 1); quader(10.2, 22.0, 12, 22.9, 0, 1.15); B(4.6, 17.4, 5.5, 18.2, 0, 0.6, ST2, M.stone);
      // Säulenstumpf und Blöcke rund um die Pyramide
      quader(10.4, -6.0, 11.4, -4.2, 0, 1.2); quader(10.6, 4.4, 11.6, 5.6, 0, 1.2); fels(-5.4, -11.2, 1.1, 0.8, 1.2, 0, ST2, MO); quader(5.0, -12.6, 6.8, -11.7, 0, 1.15); saeule(9.4, -12.6, 2.9, 0.4, 1); saeule(-8.6, -12.4, 3.6, 0.4);
      // ---- Bach: Wasserfall im Norden, Durchlass im Süden, Steindamm, Trittsteine, umgestürzter Stamm
      { const wx = bx(-24), W1 = [0.62, 0.8, 0.8], W2 = [0.82, 0.93, 0.93]; for (let i = 0; i < 5; i++) { const a = wx - 1.5 + i * 0.6, b = a + 0.6, y = 6.2 - (i % 2) * 0.12, zt = -27.2, zb = -23.5 - (i % 2) * 0.2, c = i % 2 ? W1 : W2, rf = [wx, 3, -34]; F([[a, y, zt], [b, y, zt], [b, y - 0.5, zt + 1.5], [a, y - 0.5, zt + 1.5]], c, M.paint, rf); F([[a, y - 0.5, zt + 1.5], [b, y - 0.5, zt + 1.5], [b, -0.3, zb], [a, -0.3, zb]], c, M.paint, rf); }
        for (let i = 0; i < 12; i++) { const s = rr(0.18, 0.5), a = rr(-1.7, 1.7), z = -23.2 + rr(-0.4, 0.6); D(wx + a - s, z - s * 0.6, wx + a + s, z + s * 0.6, -0.3, -0.16 + rr(0, 0.12), [0.86, 0.94, 0.94], M.plain); } fels(wx - 2.7, -23.4, 1.0, 1.1, 2.6, -0.3, ROCK, MO); fels(wx + 2.7, -23.3, 1.1, 1.0, 2.2, -0.3, ROCK, MO);
        const ex = bx(24); B(ex - 2.6, 23.4, ex - 1.5, 25, -0.8, 2.0, ST2, M.stone); B(ex + 1.5, 23.4, ex + 2.6, 25, -0.8, 2.0, ST2, M.stone); B(ex - 2.6, 23.4, ex + 2.6, 25, 1.4, 2.4, ST, M.stone); D(ex - 1.5, 24, ex + 1.5, 24.2, -0.6, 1.4, DK, M.plain); for (let a = -1.2; a < 1.4; a += 0.4) D(ex + a - 0.04, 23.8, ex + a + 0.04, 23.88, -0.6, 1.4, [0.3, 0.27, 0.22], M.metal); B(ex - 1.5, 23.9, ex + 1.5, 25, -0.6, 1.4, DK, M.plain); ranken('x', 23.4, -1, ex - 2.5, ex + 2.5, 2.3, 7, 1.2);
        D(10.5, -26, 17.5, 26, -1.2, -0.2, [0.17, 0.38, 0.35], M.glass); for (const s of [-1, 1]) { const z = s * 1.95; D(11.6, z - 0.25, 16.6, z + 0.25, -0.7, 0.1, ST, M.stone); for (const a of [12.9, 14.6]) D(a - 0.4, z - 0.28, a + 0.4, z + 0.28, -0.6, -0.12, DK, M.plain); } for (const x of [11.7, 16.7]) for (const z of [-2.0, 2.0]) { B(x - 0.25, z - 0.25, x + 0.25, z + 0.25, -0.7, 1.15, ST2, M.stone); D(x - 0.32, z - 0.32, x + 0.32, z + 0.32, 1.15, 1.3, STL, M.stone); }
        const lz = 8.6, lx = bx(lz); hull([0, 1, 2, 3, 4, 5].map(i => [lx - 4, 0.55 + Math.sin(i * 1.047) * 0.42, lz - 0.8 + Math.cos(i * 1.047) * 0.42]), [0, 1, 2, 3, 4, 5].map(i => [lx + 3.6, 0.6 + Math.sin(i * 1.047) * 0.34, lz + 0.9 + Math.cos(i * 1.047) * 0.34]), RINDE, M.wood); for (let i = 0; i < 8; i++) N(lx - 4 + i * 0.95, lz - 1.15 + i * 0.22, lx - 3.05 + i * 0.95, lz - 0.3 + i * 0.22, 0.14, 0.95, RINDE, M.wood); for (let i = 0; i < 6; i++) { const u = rr(-3.4, 3), v = -0.7 + (u + 4) * 0.22; D(lx + u, lz + v - 0.2, lx + u + rr(0.3, 0.8), lz + v + 0.15, 0.93, 0.98, MO, M.grass); }
        for (const [z, d] of [[-13, -0.3], [-12.2, 0.6], [-16.4, 0.2], [16.0, 0.3], [5.4, -0.5]]) fels(bx(z) + d, z, 0.45, 0.4, 0.55, -0.65, ROCK, MO, false); for (let z = -21; z < 22; z += 2.6) { if (Math.abs(z) < 3) continue; farn(bx(z) - 2.4 + rr(-0.2, 0.2), z, rr(0.5, 0.9)); farn(bx(z) + 2.5 + rr(-0.2, 0.2), z + 1.2, rr(0.5, 0.9)); } }
      // ---- Lager der Expedition im Startbereich: Kisten, Zelt, Fässer
      crate(28.4, -4.4, 1.2, 1.2, 1.2); crate(28.4, -4.4, 0.9, 0.9, 0.8, 1.2, X.C.woodD); crate(29.7, -4.6, 1.1, 1.1, 0.9, 0, X.C.woodD); barrel(28.2, 4.6); barrel(28.8, 5.1); quader(26.9, 7.2, 28.6, 8.0, 0, 1.1); { const x = 29.4, z = 12.4, c = [0.56, 0.52, 0.34]; hull([[x - 1.5, 0, z - 1.5], [x + 1.4, 0, z - 1.5], [x + 1.4, 0, z + 1.5], [x - 1.5, 0, z + 1.5]], [[x - 1.5, 1.9, z - 0.03], [x + 1.4, 1.9, z - 0.03], [x + 1.4, 1.9, z + 0.03], [x - 1.5, 1.9, z + 0.03]], c, M.plain); Kx0(X, [x - 1.52, 0, z - 0.6], [x - 1.52, 0, z + 0.6], [x - 1.52, 1.5, z]); N(x - 1.4, z - 0.9, x + 1.3, z + 0.9, 0, 1.1, c, M.plain); N(x - 1.4, z - 0.4, x + 1.3, z + 0.4, 1.1, 1.7, c, M.plain); }
      // ---- Pflanzen: Riesen, Palmen, Farne, Büsche, Felsen am Rand
      riese(29.2, -13.2, 12, 0.7, { k: 4.0 }); riese(12.4, -18.6, 11, 0.6, { k: 3.4, li: 4 }); palme(22.6, 21.8, 5.6); palme(29.8, 9.0, 5.2); palme(9.9, -21.4, 5); palme(19.0, -21.6, 5.4); palme(17.6, 21.4, 4.6); palme(10.6, 10.2, 5);
      for (const [x, z, r, h] of [[30.2, -9.4, 0.9, 1.3], [21.4, 22.6, 1.2, 1.5], [16.8, -22.6, 0.9, 1.1], [2.2, 23.0, 1.1, 1.4], [30.4, 22.2, 1.3, 2.2], [23.6, -22.8, 1.3, 1.7]]) fels(x, z, r, r * 0.8, h, 0, ROCK, MO);
      for (let i = 0, n = 0; i < 260 && n < 62; i++) { const x = rr(-9, 31), z = rr(-24, 24); if (Math.abs(x) < 10.2 && Math.abs(z) < 14 || bach(x, z) < 2.2 || S0(x, z, 0.5)) continue; if (x < 10 && (z < 0 ? x < -1.8 : x < 1)) continue; n++; if (n % 5) farn(x, z, rr(0.45, 1.0)); else Q(pick(['nt:Bush_1', 'nt:Plant_1', 'nt:Plant_2', 'nt:Bush_2', 'nt:Flowers']), x, z, rr(0, 6), rr(0.5, 0.9), { y: 0 }); }
      // ---- Dschungel hinter den Felswänden (nur Kulisse)
      for (let i = 0, n = 0; i < 400 && n < 56; i++) { const a = rr(-Math.PI / 2, Math.PI / 2), d = T01(X), x = Math.cos(a) * (HX + 4 + d * 30), z = Math.sin(a) * (HZ + 6 + d * 32) * 1.15; if (x < HX + 2.5 && Math.abs(z) < HZ + 3 || Math.abs(z) > HZ && Math.abs(x - bx(z)) < 3.4 && Math.abs(z) < HZ + 8) continue; n++; const y = H(x, z), h = rr(8, 14), r = rr(2.6, 4.4), c = pick(LAUB); beam([x, y - 0.5, z], [x + rr(-0.6, 0.6), y + h * 0.75, z], 0.6, RINDE, M.wood); X.blob(x, y + h * 0.5, z, r, r * 0.9, c); X.blob(x + rr(-1.6, 1.6), y + h * 0.72, z + rr(-1.6, 1.6), r * 0.72, r * 0.75, pick(LAUB)); if (n % 3 === 0) X.blob(x + rr(-3, 3), y - 0.4, z + rr(-3, 3), 1.8, 1.7, pick(LAUB)); }
      for (let i = 0; i < 26; i++) { const s = i < 13, a = s ? rr(-22, 22) : rr(0, 30), x = s ? HX + rr(1.9, 3.1) : a, z = s ? a : (i % 2 ? 1 : -1) * (HZ + rr(1.9, 3.1)); if (!s && Math.abs(x - bx(z)) < 3) continue; const y = H(x, z); X.blob(x, y - 0.4, z, rr(0.7, 1.4), rr(0.8, 1.5), pick(LAUB)); } // Büsche auf der Kante
    };
    const T01 = X => X.R(), Kx0 = (X, a, b, c) => X.F([a, b, c], DK, M.plain, [a[0] + 1, 0, a[2]]);
    const S0 = (x, z, r) => { for (const b of boxes) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) return true; return false; }; // Platz belegt?

    const K2 = rot(K), a = kit(K, 9001), b = kit(K2, 9001);
    mitte(a); mitte(b);
    // Altar mit schwebendem Kristall in der Kammermitte
    K.B(-0.9, -0.9, 0.9, 0.9, 0, 0.35, STD, M.stone); K.B(-0.65, -0.65, 0.65, 0.65, 0.35, 1.05, STL, M.stone); K.D(-0.75, -0.75, 0.75, 0.75, 1.05, 1.14, ST, M.stone);
    for (const s of [-1, 1]) { const y = 1.72, q = [[0.24, y, 0], [0, y, 0.24], [-0.24, y, 0], [0, y, -0.24]]; for (let i = 0; i < 4; i++) K.T(q[i], q[(i + 1) % 4], [0, y + s * 0.42, 0], i % 2 ? TUR : [0.6, 1, 0.92], M.lamp, [0, y, 0]); }
    for (const [X, s] of [[a, 1], [b, 2]]) seite(X);
    a.W(-HX - 1, -HZ - 1, HX + 1, -HZ, -5, 40); a.W(-HX - 1, HZ, HX + 1, HZ + 1, -5, 40); a.W(-HX - 1, -HZ, -HX, HZ, -5, 40); a.W(HX, -HZ, HX + 1, HZ, -5, 40);

    const base = [[29.6, 0], [27.6, -2.4], [27.6, 2.4], [30.2, -2.4], [30.2, 2.6], [29.6, -7.2], [26.4, -7.4], [25.4, 7.4]], frei = [[22.4, -14.6], [22, 14.4], [2.2, -18], [6.6, 22.9], [10.2, 0], [0, -14.8], [16.6, -7.8], [10, 12.8]];
    const spawns = []; for (const s of [1, -1]) { for (const [x, z] of base) spawns.push([x * s, 2, z * s, s > 0 ? 'b0' : 'b1']); for (const [x, z] of frei) spawns.push([x * s, 2, z * s, 'f']); }
    const sym = l => l.concat(l.map(([x, y, z]) => [-x, y, -z]));
    return {
      HX, HZ, spawns, items: sym([[0, 8, -1.2], [2.4, 2, -17.4], [22.6, 6, 2.6], [11.2, 1, 12.6]]), point: [0, 0, 0, 4.6], apick: sym([[7.4, 1, -13.8], [20.6, 2, -8.4], [7.6, 4.4, 0]]),
      sd: { sites: [[-21.4, -14.6, 4.0, 'A'], [-21.2, 14.6, 4.0, 'B']] },
      terrain: { x0: -HX - 40, z0: -HZ - 44, x1: HX + 40, z1: HZ + 44, cs: 1, h: H, paint },
      env: { sun: [0.42, 0.78, 0.4], sunCol: [3.0, 2.75, 2.05], ambT: [0.33, 0.42, 0.38], ambB: [0.2, 0.23, 0.14], fog: [0.66, 0.77, 0.66], fogD: 0.0115, skyZ: [0.3, 0.55, 0.72], skyH: [0.8, 0.88, 0.76], sunC: [1, 0.95, 0.75], clouds: 0.6, dust: [0.5, 0.45, 0.32] }
    };
  }

  // =========================================================================
  // Karte „Fliegerhorst“: Übungsgelände für den Osprey (Modus 'flug'). Stützpunkt im Westen mit zwei Landeplätzen, vier Landezonen
  // (Bergplateau, Dorf, Strand, Frachter), Schießplatz in der Mitte und eine Bucht im Süden. flug = { sea, lz, targets, missions }.
  // =========================================================================
  function buildFlug(K) {
    const { B, D, Q, hide } = K, HX = 230, HZ = 230, M = MAT, R = seeded(77), rr = (a, b) => a + R() * (b - a), SEA = -0.8;
    const dk = (c, k) => [c[0] * k, c[1] * k, c[2] * k], N = (x0, z0, x1, z1, y0, y1, c, m) => { const b = mk(x0, z0, x1, z1, y0, y1, c, m); b.nd = 1; boxes.push(b); };
    const SK = schraegKit(K, { ab: null, dk, N, rr });
    const C = { olive: [0.38, 0.4, 0.28], olive2: [0.3, 0.33, 0.22], tan: [0.66, 0.58, 0.42], sand: [0.72, 0.64, 0.46], conc: [0.6, 0.6, 0.58], concD: [0.45, 0.46, 0.46], white: [0.92, 0.92, 0.9], yellow: [0.9, 0.74, 0.15], red: [0.72, 0.18, 0.14], metal: [0.45, 0.47, 0.5], dark: [0.25, 0.26, 0.28], wood: [0.55, 0.38, 0.22], plaster: [0.86, 0.82, 0.72], roof: [0.55, 0.24, 0.18], hull: [0.24, 0.3, 0.36], deck: [0.36, 0.4, 0.38], water: [0.12, 0.3, 0.38] };
    // Ebenen: Mitte, halbe Maße, Höhe, Übergang
    const FLAT = [[-118, 52, 58, 40, 5, 26], [-118, -128, 21, 21, 33, 30], [70, -122, 34, 26, 7, 24], [20, -8, 66, 34, 3, 30], [6, 116, 22, 18, 1.1, 18]];
    const HILLS = [[-118, -128, 70, 30], [-30, -165, 50, 20], [165, -60, 55, 26], [170, 20, 40, 15], [-190, -20, 45, 22], [-40, -80, 30, 9], [140, -180, 60, 24], [-205, 130, 40, 14]];
    function H(x, z) {
      let h = 4 + 0.8 * Math.sin(x * 0.041 + 1) * Math.sin(z * 0.037) + 0.5 * Math.sin(x * 0.09 + z * 0.07);
      for (const [a, b, r, k] of HILLS) h += k * Math.exp(-((x - a) * (x - a) + (z - b) * (z - b)) / (r * r) * 1.7);
      const out = Math.max(0, Math.abs(x) - HX + 10, -z - HZ + 10); h += Math.min(26, out * 0.35) * (0.8 + 0.2 * Math.sin(x * 0.05 + z * 0.06));
      const shore = 128 + 10 * Math.sin(x * 0.03) - 22 * smst(60, 130, x) - 14 * smst(-60, -150, x); h = h + (-7 - h) * smst(shore - 22, shore + 26, z); // Küste im Süden
      for (const [a, b, hx, hz, y, e] of FLAT) { const d = Math.hypot(Math.max(0, Math.abs(x - a) - hx), Math.max(0, Math.abs(z - b) - hz)); if (d < e) h += (y - h) * smst(e, 0, d); }
      return Math.max(-7, h);
    }
    const nz = (x, z) => Math.sin(x * 0.17 + z * 0.11) * 0.5 + Math.sin(x * 0.07 - z * 0.13) * 0.5;
    const TRK = { c: [20, -8], r: [52, 24] }; // Rundkurs der Lastwagen
    function paint(x, y, z, ny) {
      const v = 1 + nz(x, z) * 0.06, c = q => [q[0] * v, q[1] * v, q[2] * v];
      if (y < 1.6 && z > 84) return { c: c([0.84, 0.77, 0.58]), m: M.sand };
      if (Math.abs(x + 117.5) < 57.5 && Math.abs(z - 52.5) < 42.5) return { c: c([0.58, 0.55, 0.47]), m: M.sand };
      const e = Math.hypot((x - TRK.c[0]) / TRK.r[0], (z - TRK.c[1]) / TRK.r[1]); if (Math.abs(e - 1) < 0.13) return { c: c([0.5, 0.42, 0.3]), m: M.sand };
      if (ny < 0.8) return { c: c([0.5, 0.46, 0.4]), m: M.stone };
      if (y > 30) return { c: c([0.5, 0.52, 0.36]), m: M.grass };
      const g = nz(x * 0.6, z * 0.6); return { c: c(g > 0.5 ? [0.4, 0.43, 0.24] : g < -0.5 ? [0.25, 0.35, 0.17] : [0.31, 0.39, 0.2]), m: M.grass };
    }
    // Landeplatz: Betonplatte, weißer Ring aus kurzen Stücken, Kennbuchstabe als Balken
    const pad = (x, z, y, r, c) => {
      B(x - r, z - r, x + r, z + r, y - 1, y + 0.06, c || C.conc, M.concrete);
      const q = r - 1.2; for (const [a, b, w, d] of [[0, -q, q, 0.2], [0, q, q, 0.2], [-q, 0, 0.2, q], [q, 0, 0.2, q]]) D(x + a - w, z + b - d, x + a + w, z + b + d, y + 0.06, y + 0.075, C.white, M.paint);
      for (const [a, b, w, d] of [[-1.8, 0, 0.35, 3], [1.8, 0, 0.35, 3], [0, 0, 1.8, 0.35]]) D(x + a - w, z + b - d, x + a + w, z + b + d, y + 0.06, y + 0.075, C.white, M.paint);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) D(x + sx * (r - 0.4) - 0.15, z + sz * (r - 0.4) - 0.15, x + sx * (r - 0.4) + 0.15, z + sz * (r - 0.4) + 0.15, y + 0.06, y + 0.3, [0.3, 1, 0.45], M.lamp);
    };
    // Haus: Kasten mit Satteldach, Tür und Fenster nur aufgemalt (Kulisse)
    const haus = (x, z, w, d, h, col, rf) => {
      const y = H(x, z); B(x - w, z - d, x + w, z + d, y - 1, y + h, col, M.plaster);
      SK.hull([[x - w - 0.5, y + h, z - d - 0.5], [x + w + 0.5, y + h, z - d - 0.5], [x + w + 0.5, y + h, z + d + 0.5], [x - w - 0.5, y + h, z + d + 0.5]], [[x - w - 0.5, y + h + d * 0.7, z], [x + w + 0.5, y + h + d * 0.7, z], [x + w + 0.5, y + h + d * 0.7, z + 0.01], [x - w - 0.5, y + h + d * 0.7, z + 0.01]], rf, M.roof);
      N(x - w, z - d * 0.5, x + w, z + d * 0.5, y + h, y + h + d * 0.4, rf, M.roof);
      for (const s of [-1, 1]) { D(x - 0.6, z + s * d - 0.03, x + 0.6, z + s * d + 0.03, y, y + 2.1, C.wood, M.wood); for (const a of [-0.6, 0.6]) D(x + a * w - 0.6, z + s * d - 0.03, x + a * w + 0.6, z + s * d + 0.03, y + 1.1, y + 2.2, [0.4, 0.55, 0.62], M.glass); }
    };
    const cont = (x, z, al, y, c) => { const a = al ? 3.05 : 1.22, b = al ? 1.22 : 3.05; B(x - a, z - b, x + a, z + b, y, y + 2.6, c, M.metal); D(x - a - 0.03, z - b - 0.03, x + a + 0.03, z + b + 0.03, y + 2.45, y + 2.62, dk(c, 0.75), M.metal); };

    // ---- Stützpunkt: zwei Landeplätze, Halle, Turm, Unterkünfte, Sammelplatz
    const by = 5, pads = [[-142, 40], [-96, 40]];
    for (const [x, z] of pads) pad(x, z, by, 14);
    B(-172, 74, -138, 75, by, by + 9, C.olive, M.metal); B(-172, 92, -138, 93, by, by + 9, C.olive, M.metal); B(-173, 74, -172, 93, by, by + 9, C.olive, M.metal); // Halle, offen nach Osten
    SK.hull([[-173, by + 9, 73], [-137, by + 9, 73], [-137, by + 9, 94], [-173, by + 9, 94]], [[-173, by + 13, 80], [-137, by + 13, 80], [-137, by + 13, 87], [-173, by + 13, 87]], C.olive2, M.roof); N(-173, 73, -137, 94, by + 9, by + 11, C.olive2, M.roof);
    cont(-166, 79, true, by, [0.3, 0.36, 0.24]); cont(-166, 82, true, by, [0.5, 0.42, 0.28]);
    B(-76, 66, -70, 72, by, by + 12, C.plaster, M.concrete); B(-77.5, 64.5, -68.5, 73.5, by + 12, by + 12.5, C.concD, M.concrete); // Kontrollturm
    B(-76.5, 65.5, -69.5, 72.5, by + 12.5, by + 15, [0.3, 0.45, 0.52], M.glass); B(-77.5, 64.5, -68.5, 73.5, by + 15, by + 15.5, C.olive, M.metal); D(-73.1, 68.9, -72.9, 69.1, by + 15.5, by + 22, C.metal, M.metal); D(-73.3, 68.7, -72.7, 69.3, by + 21.6, by + 22.1, [1, 0.2, 0.12], M.lamp);
    for (const x of [-126, -112, -98]) haus(x, 84, 5.5, 3.6, 3.2, C.olive, C.olive2);
    for (let i = 0; i < 9; i++) { const x = -131 + i * 3; B(x, 63, x + 2.4, 63.9, by, by + 0.95, C.sand, M.sand); }
    for (const [x, z] of [[-60, 20], [-60, 30], [-60, 74], [-176, 20], [-176, 60]]) { D(x - 0.1, z - 0.1, x + 0.1, z + 0.1, by, by + 7, C.metal, M.metal); D(x - 0.5, z - 0.3, x + 0.5, z + 0.3, by + 6.8, by + 7.1, [1, 0.95, 0.75], M.lamp); }
    Q('zv:Vehicle_Truck', -84, 60, 1.2, 2.9, { y: by }); N(-86.6, 57.6, -81.4, 62.4, by, by + 2.6, C.olive, M.metal);
    D(-165, 13, -164.7, 13.3, by - 1, by + 7, C.metal, M.metal); SK.hull([[-164.8, by + 6.6, 12.9], [-164.8, by + 6.6, 13.5], [-164.8, by + 5.6, 13.5], [-164.8, by + 5.6, 12.9]], [[-161.6, by + 6.25, 13], [-161.6, by + 6.25, 13.3], [-161.6, by + 5.8, 13.3], [-161.6, by + 5.8, 13]], [1, 0.45, 0.1], M.paint); // Windsack

    // ---- Landezonen
    pad(-118, -128, 33, 14);                                                     // A Bergplateau
    for (const [x, z, a, b, h] of [[-136, -146, 3, 2, 3], [-98, -147, 2.5, 3, 2.4], [-97, -109, 3, 2.4, 3.2]]) SK.fels(x, z, a, b, h, H(x, z), [0.5, 0.47, 0.42]);
    pad(70, -122, 7, 14, [0.5, 0.46, 0.38]);                                     // B Dorf
    for (const [x, z, w, d] of [[40, -146, 5, 4], [58, -150, 5, 3.6], [82, -150, 6, 4], [101, -140, 4, 5], [102, -104, 4, 4.5], [38, -102, 4.5, 4]]) haus(x, z, w, d, 3.4, [C.plaster, [0.78, 0.7, 0.58], C.white][(x + w) % 3 | 0], C.roof);
    pad(6, 116, 1.1, 14, [0.62, 0.58, 0.46]);                                    // C Strand
    for (const [x, z] of [[-20, 108], [-24, 118], [32, 106], [36, 117]]) { const y = H(x, z); Q('nt:PalmTree_1', x, z, x, 7.5, { org: true, y: y - 0.2 }); N(x - 0.25, z - 0.25, x + 0.25, z + 0.25, y - 1, y + 5, C.wood, M.wood); }
    // D Frachter in der Bucht: Rumpf, flaches Deck mit Landefeld, Brücke am Heck
    const sx = 130, sz = 168, sy = 6;
    SK.hull([[sx - 42, -7, sz - 7], [sx + 34, -7, sz - 7], [sx + 44, -7, sz], [sx + 34, -7, sz + 7], [sx - 42, -7, sz + 7]], [[sx - 44, sy, sz - 15], [sx + 34, sy, sz - 15], [sx + 52, sy, sz], [sx + 34, sy, sz + 15], [sx - 44, sy, sz + 15]], C.hull, M.metal, C.deck);
    N(sx - 44, sz - 15, sx + 36, sz + 15, -6, sy, C.deck, M.metal); N(sx + 36, sz - 9, sx + 46, sz + 9, -6, sy, C.deck, M.metal);
    D(sx - 44.1, sz - 15.1, sx + 34, sz - 15, 0.2, 1.4, C.red, M.paint); D(sx - 44.1, sz + 15, sx + 34, sz + 15.1, 0.2, 1.4, C.red, M.paint);
    pad(sx + 10, sz, sy, 14, C.deck);
    B(sx - 42, sz - 9, sx - 30, sz + 9, sy, sy + 9, C.white, M.plaster); D(sx - 30, sz - 8, sx - 29.9, sz + 8, sy + 6, sy + 8, [0.3, 0.45, 0.52], M.glass); B(sx - 40, sz - 3, sx - 36, sz + 3, sy + 9, sy + 13, C.red, M.metal);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) B(sx - 28 + i * 7, sz + s * 14.7, sx - 27.8 + i * 7, sz + s * 14.9, sy, sy + 1.0, C.white, M.metal);
    cont(sx - 24, sz - 10, true, sy, [0.62, 0.2, 0.16]); cont(sx - 24, sz + 10, true, sy, [0.18, 0.32, 0.55]);

    // ---- Schießplatz: Rundkurs mit Lastwagen, Treibstofflager, Scheiben, Erdwall
    for (const [x, z, al, c] of [[6, -8, true, [0.82, 0.48, 0.14]], [6, -5, true, [0.2, 0.42, 0.3]], [36, -12, false, [0.62, 0.2, 0.16]], [22, 2, true, [0.55, 0.55, 0.52]]]) cont(x, z, al, H(x, z), c);
    for (const [x, z] of [[-4, -18], [14, -16], [40, 0]]) { const y = H(x, z); for (let i = 0; i < 4; i++) B(x - 2.4 + i * 1.25, z, x - 1.25 + i * 1.25, z + 0.8, y, y + 0.9, C.sand, M.sand); }
    // ---- Wald und Felsen (abseits der Ebenen und des Kurses)
    const clear = (x, z, e) => FLAT.every(([a, b, hx, hz]) => Math.abs(x - a) > hx + e || Math.abs(z - b) > hz + e);
    let n = 0;
    for (let i = 0; i < 900 && n < 190; i++) { const x = rr(-HX + 4, HX - 4), z = rr(-HZ + 4, 100), y = H(x, z); if (y < 2.5 || y > 30 || !clear(x, z, 10) || nz(x * 0.35, z * 0.35) < 0.05) continue; SK.tanne(x, z, rr(7, 12), y, [0.17, 0.32, 0.17], null, { l: 2, w: 0.3 }); N(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y - 1, y + 6, C.wood, M.wood); n++; }
    for (let i = 0, k = 0; i < 300 && k < 26; i++) { const x = rr(-HX + 8, HX - 8), z = rr(-HZ + 8, 95); if (!clear(x, z, 6)) continue; SK.fels(x, z, rr(1, 2.6), rr(1, 2.4), rr(1, 2.6), H(x, z), [0.5, 0.47, 0.42]); k++; }
    D(-900, 60, 900, 1100, -8, SEA, C.water, M.glass);
    const W = (x0, z0, x1, z1) => { const b = mk(x0, z0, x1, z1, -12, 150, [0, 0, 0], 0); b.inv = 1; b.rand = 1; boxes.push(b); }; // rand: gilt nur für Spieler, Flugzeuge dürfen darüber hinaus
    W(-HX - 1, -HZ - 1, HX + 1, -HZ); W(-HX - 1, HZ, HX + 1, HZ + 1); W(-HX - 1, -HZ, -HX, HZ); W(HX, -HZ, HX + 1, HZ);

    const lz = [
      { n: 'Stützpunkt', k: 'H', p: [-119, by, 40], r: 46, wait: [-119, 66.5] },
      { n: 'Bergplateau', k: 'A', p: [-118, 33, -128], r: 20, wait: [-118, -109.5] },
      { n: 'Dorf', k: 'B', p: [70, 7, -122], r: 22, wait: [70, -103] },
      { n: 'Strand', k: 'C', p: [6, 1.1, 116], r: 20, wait: [6, 97] },
      { n: 'Frachter', k: 'D', p: [140, 6, 168], r: 20, wait: [118, 168] }
    ];
    // Ziele: fest (x, z) oder auf einer Ellipse (c, r, Tempo in m/s, Startwinkel)
    const targets = [];
    for (let i = 0; i < 4; i++) targets.push({ k: i % 2 ? 'pickup' : 'truck', c: TRK.c, r: TRK.r, v: 6.5, a: i * Math.PI / 2 });
    for (let i = 0; i < 3; i++) targets.push({ k: 'boot', c: [0, 176], r: [70, 20], v: 9, a: i * 2.1, sea: 1 });
    for (const [x, z] of [[-10, -6], [26, -18], [48, -6]]) targets.push({ k: 'tank', x, z });
    for (let i = 0; i < 9; i++) targets.push({ k: 'puppe', x: -16 + i * 9, z: 10 + (i % 3) * 2.4, yaw: 0 });
    const vehicles = [];
    pads.forEach(([x, z]) => { vehicles.push({ k: 'v22', p: [x, z], y: by + 0.06, yaw: 0, team: -1 }); const par = vehicles.length; for (let g = 0; g < 2; g++) vehicles.push({ k: 'mini', p: [x, z], y: by + 0.06, yaw: 0, team: -1, par, gi: g }); });
    vehicles.push({ k: 'quad', p: [-64, 46], yaw: 1.57, team: -1 }, { k: 'mquad', p: [-64, 51], yaw: 1.57, team: -1 });
    const spawns = [[-120, 56], [-117, 58], [-123, 58], [-114, 56], [-126, 56], [-120, 60], [-111, 58], [-129, 58]].map(([x, z]) => [x, 20, z]);
    return {
      HX, HZ, spawns, items: [[-112, 20, 78], [-118, 50, -108], [100, 20, -122]], big: true, vehicles, ceil: 125, point: null,
      flug: { sea: SEA, lz, targets, missions: [[0, 1], [1, 2], [2, 0], [0, 4], [4, 3], [3, 0], [0, 2], [2, 4], [4, 1], [1, 0]] },
      terrain: { x0: -HX - 90, z0: -HZ - 90, x1: HX + 90, z1: HZ + 30, cs: 5, h: H, paint },
      env: { sun: [0.5, 0.72, 0.3], sunCol: [3.1, 2.9, 2.6], ambT: [0.36, 0.42, 0.52], ambB: [0.25, 0.24, 0.2], fog: [0.72, 0.8, 0.88], fogD: 0.0024, skyZ: [0.22, 0.45, 0.82], skyH: [0.78, 0.85, 0.92], sunC: [1, 0.95, 0.85], clouds: 0.5 }
    };
  }

  // =========================================================================
  // Karte „Kraterinseln“ (Modus 'luft'): Landungsschiff im Süden, dahinter eine Inselkette um eine flache Lagune mit fünf Zonen und zwei Feldlagern der Angreifer.
  // luft = { n = Zahl der Zonen (spätere Punkte sind Feldlager), ship, pads (Landeplatz je Zone), lz (alle Absetzstellen), flak (alle Flakstellungen, acht davon sind besetzt) }.
  // Spawn-Kennungen: 'a' Schiff, 'd0'-'d2' Verteidiger je Abschnitt, 'f0'/'f1' Angreifer an eroberten Landeplätzen.
  // Landeplätze und Absetzstellen brauchen 14 m Umkreis ohne Hindernis (Rotorkreis). nav = Bereich des Wegenetzes der Bots.
  // =========================================================================
  const LUFT = { side: [23, 17], need: 4, guns: 3, time: 540, bonus: 110, cap: 19, back: 18, res0: 10, resAdd: 8, resMax: 20, box: 5, camp: 25 }; // Spieler je Seite, so viele Zonen braucht Blau zugleich, besetzte Flak der Bots, Zeit, Zeit für die erste Eroberung je Zone, Sekunden zum Erobern und zum Zurückholen, Nachschub, Umkreis der Kiste, Zeitverlust je verlorenem Lager
  function buildInsel(K) {
    const HX = 300, HZ = 380, M = MAT, R = seeded(4711), rr = (a, b) => a + R() * (b - a), SEA = -0.8;
    let ox = 0, oz = 0; const at = (x, z, f) => { ox = x; oz = z; f(); ox = oz = 0; }; // Baugruppen um (x, z) verschoben setzen
    const B = (x0, z0, x1, z1, ...q) => K.B(x0 + ox, z0 + oz, x1 + ox, z1 + oz, ...q), D = (x0, z0, x1, z1, ...q) => K.D(x0 + ox, z0 + oz, x1 + ox, z1 + oz, ...q);
    const dk = (c, k) => [c[0] * k, c[1] * k, c[2] * k], N = (x0, z0, x1, z1, y0, y1, c, m) => { const b = mk(x0 + ox, z0 + oz, x1 + ox, z1 + oz, y0, y1, c, m); b.nd = 1; boxes.push(b); };
    const SK = schraegKit(K, { ab: null, dk, N, rr }), V3 = p => [p[0] + ox, p[1], p[2] + oz], hull = (a, b, ...q) => SK.hull(a.map(V3), b.map(V3), ...q), beam = (a, b, ...q) => SK.beam(V3(a), V3(b), ...q);
    const C = { olive: [0.38, 0.4, 0.28], olive2: [0.3, 0.33, 0.22], sand: [0.72, 0.64, 0.46], conc: [0.62, 0.62, 0.6], concD: [0.47, 0.48, 0.48], white: [0.92, 0.92, 0.9], yellow: [0.9, 0.74, 0.15], red: [0.72, 0.18, 0.14], metal: [0.45, 0.47, 0.5], dark: [0.2, 0.21, 0.23], wood: [0.55, 0.38, 0.22], hull: [0.34, 0.39, 0.44], deck: [0.27, 0.29, 0.31], water: [0.1, 0.28, 0.37], rust: [0.5, 0.3, 0.18], grav: [0.56, 0.52, 0.46] };
    // ---- Gelände: Inselkette um eine flache Lagune. Jede Insel ist eine verbeulte Ellipse mit Strand, Böschung (mal Klippe, mal Hang) und eigenem Relief.
    const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
    const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return ((hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b) * 2 - 1; };
    const fbm = (x, z) => vn(x, z) * 0.6 + vn(x * 2.1 + 7, z * 2.1 - 3) * 0.28 + vn(x * 4.3 - 5, z * 4.3 + 11) * 0.12;
    const ya = 15, yb = 3, yc = 22, yd = 6, ye = 28, TIEF = -1.9, pads = [[-70, 106, ya], [217, 114, yb], [-162, -77, yc], [172, -37, yd], [54, -224, ye]];
    // Inseln: [x, z, Radius x, Radius z, Höhe, Relief, Mindestbreite der Böschung, zusätzliche Breite]
    const ILE = [[-18, 104, 92, 50, 16, 5, 6, 22], [-168, 166, 54, 36, 4, 2.5, 20, 10], [64, 178, 42, 27, 3.6, 2, 18, 10], [178, 106, 82, 64, 9, 7, 14, 26], [-163, -18, 86, 104, 25, 7, 6, 20], [166, -88, 86, 82, 30, 9, 5, 16], [-12, -228, 142, 84, 30, 9, 9, 30], [12, 14, 48, 36, 11, 7, 8, 18], [-12, -86, 38, 32, 10, 6, 6, 16], [-72, 42, 15, 11, 7, 3, 4, 5], [86, -118, 14, 17, 9, 3, 4, 5], [88, 32, 13, 9, 5, 2, 4, 5], [-76, -112, 17, 12, 8, 3, 4, 5]];
    // ebene Flächen [x, z, halbe Breite x, z, Höhe, Böschung]
    const FLAT = [[-20, 112, 42, 27, ya, 13], [-70, 106, 17, 16, ya, 10], [174, 130, 52, 42, yb, 9], [217, 114, 17, 17, yb, 10], [-160, -29, 40, 36, yc, 13], [-162, -77, 17, 16, yc, 12], [165, -85, 33, 27, yd, 6], [172, -37, 15, 15, yd, 8], [8, -212, 64, 42, ye, 15], [-165, 168, 24, 20, 2, 14], [62, 176, 22, 15, 2, 12]];
    const BRIDGE = [[-163, 46, 25], [-58, -182, 30]]; for (const [x, z, y] of BRIDGE) for (const s of [-1, 1]) FLAT.push([x + s * 19, z, 4, 4, y, 9]);
    // Wege [halbe Breite, Böschung, Stützpunkte [x, z, Höhe], Art]: 0 Straße, 1 Schlucht, 2 Furt (Sandbank durch die Lagune). Bots laufen nur hier und an Land.
    const fu = -0.5, WEG = [
      [5, 11, [[-165, 162, 2], [-130, 153, fu], [-104, 140, 0.6], [-74, 136, 8], [-46, 124, ya], [-20, 112, ya]], 0],
      [5, 10, [[62, 172, 2], [46, 158, fu], [38, 143, 3], [24, 126, 11], [0, 114, ya]], 0],
      [5, 12, [[62, 176, 2], [90, 168, fu], [114, 152, 1.2], [140, 134, yb], [170, 120, yb]], 0],
      [6, 7, [[-165, 156, 2], [-176, 124, fu], [-160, 94, fu], [-150, 76, 2.5], [-163, 46, 9], [-140, 22, 16], [-156, -4, yc]], 1], // Westschlucht
      [5, 9, [[-20, 112, ya], [8, 90, 12], [24, 66, 3], [18, 52, fu], [12, 34, 4], [12, 14, 9]], 0],
      [5, 9, [[12, 14, 9], [-24, 22, 1], [-54, 12, fu], [-82, 8, 1.2], [-102, -8, 9], [-126, -20, 20], [-160, -20, yc]], 0],
      [6, 6, [[12, 14, 9], [46, 0, 1], [70, -20, fu], [92, -44, 1.5], [116, -50, 4], [138, -74, yd], [165, -85, yd]], 1], // Steinbruchschlucht
      [5, 10, [[12, 14, 9], [4, -18, 0.4], [-8, -44, fu], [-4, -62, 2.5], [-12, -86, 8]], 0],
      [6, 7, [[-12, -86, 8], [-4, -114, 0], [8, -134, fu], [-12, -150, 2], [-40, -160, 9], [-58, -182, 17], [-46, -204, 25], [-20, -207, ye]], 1], // Lavaschlucht
      [5, 12, [[170, 120, yb], [204, 82, yb], [212, 54, 0.4], [204, 24, fu], [200, 2, fu], [178, -14, 4], [172, -30, yd], [165, -85, yd]], 0],
      [5, 11, [[170, 120, yb], [132, 96, 3.5], [102, 72, 0.3], [76, 52, fu], [46, 30, 1.5], [12, 14, 9]], 0],
      [5, 8, [[-160, -20, yc], [-194, -48, 19], [-198, -92, 8], [-170, -124, 0], [-144, -146, fu], [-122, -168, 1], [-98, -188, 9], [-72, -202, 19], [-44, -212, ye], [-20, -207, ye]], 1],
      [6, 7, [[165, -85, yd], [172, -128, 4], [152, -156, 0], [126, -172, fu], [108, -184, 1.5], [116, -208, 8], [98, -234, 18], [72, -214, ye], [30, -200, ye]], 1],
      [4.5, 8, [[190, -12, 2], [216, -36, 13], [230, -74, 24], [214, -116, 31]], 0], // Serpentine auf die Ostklippe
      [4.5, 8, [[-156, -4, yc], [-196, 14, 25], [-206, 40, 26]], 0], [4.5, 8, [[140, 110, yb], [150, 84, 6], [172, 72, 10]], 0]
    ].map(([b, e, P, k]) => { // Stützpunkte rund verbinden (Catmull-Rom)
      const L = []; for (let i = 0; i < P.length - 1; i++) { const p = P[Math.max(0, i - 1)], q = P[i], r = P[i + 1], s = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < 5; j++) { const t = j / 5, c = a => 0.5 * (2 * q[a] + (r[a] - p[a]) * t + (2 * p[a] - 5 * q[a] + 4 * r[a] - s[a]) * t * t + (3 * q[a] - p[a] - 3 * r[a] + s[a]) * t * t * t); L.push([c(0), c(1), q[2] + (r[2] - q[2]) * t]); } } L.push(P[P.length - 1]);
      const g = a => L.map(q => q[a]); return { b, e, k, L, x0: Math.min(...g(0)) - 24, x1: Math.max(...g(0)) + 24, z0: Math.min(...g(1)) - 24, z1: Math.max(...g(1)) + 24 };
    });
    const weg = (w, x, z) => { let bd = 1e9, y = 0; if (x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) return [bd, y]; for (let i = 1; i < w.L.length; i++) { const [ax, az, ay] = w.L[i - 1], [bx, bz, by] = w.L[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; y = ay + (by - ay) * t; } } return [bd, y]; };
    const ufer = (q, x, z) => { const a = x + 20 * fbm(x / 62, z / 62) + 5 * vn(x / 15, z / 15), b = z + 20 * fbm(x / 62 + 40, z / 62 + 9) + 5 * vn(x / 15 + 8, z / 15 - 4); return (1 - Math.hypot((a - q[0]) / q[2], (b - q[1]) / q[3])) * Math.min(q[2], q[3]); }; // Abstand nach innen vom Ufer
    const STELLE = []; // Absetzstellen und Flakstellungen, auch über Wege hinweg eben
    const VULKAN = [-92, -258]; // Kegel mit Krater
    function H(x, z) {
      let h = TIEF;
      for (const q of ILE) {
        if (Math.abs(x - q[0]) > q[2] + 45 || Math.abs(z - q[1]) > q[3] + 45) continue;
        const d = ufer(q, x, z); if (d < -9) continue;
        const st = smst(-0.35, 0.35, vn(x / 48 + 3, z / 48)), top = q[4] + q[5] * (fbm(x / 46 + 20, z / 46) * 1.5 + 0.5 * vn(x / 13, z / 13) * (q[5] > 4 ? 1 : 0.3));
        h = Math.max(h, TIEF + (2.1 - TIEF) * smst(-9, 9, d) + Math.max(0, top - 2.1) * smst(7, 7 + q[6] + q[7] * st, d));
      }
      const vr = Math.hypot(x - VULKAN[0], z - VULKAN[1]) + 7 * fbm(x / 22, z / 22); if (vr < 62) { const k = 68 * Math.pow(1 - vr / 62, 1.25) + 20, kr = vr < 15 ? Math.max(57, k - (15 - vr) * 2.6) : k; h += Math.max(0, kr - h) * smst(-4, 16, ufer(ILE[6], x, z)); }
      for (const [p, q, hx, hz, y, e] of FLAT) { const ru = Math.min(hx, hz) * 0.45, d = Math.hypot(Math.max(0, Math.abs(x - p) - hx + ru), Math.max(0, Math.abs(z - q) - hz + ru)) - ru; if (d < e) h += (y - h) * smst(e, 0, d); }
      for (const w of WEG) { const r = weg(w, x, z), y = r[1], nass = smst(2, 0, y), b = w.b + 1.5 * vn(x / 11, z / 11) - 0.5 * nass, e = w.e + 2 * nass; if (r[0] < b + e) h += (y - h) * smst(b + e, b, r[0]) * (nass && h > y ? 1 - 0.7 * nass * smst(b, b + 3, r[0]) : 1); }
      for (const [p, q, r, y, e] of STELLE) { const d = Math.hypot(x - p, z - q) - r; if (d < e) h += (y - h) * smst(e, 0, d); }
      return Math.max(TIEF, h);
    }
    // Absetzstellen neben den Landeplätzen und Flakstellungen bekommen eine ebene Stelle auf ihrer natürlichen Höhe
    const eben = (l, r, e) => l.map(q => { const y = H(q[0], q[1]); STELLE.push([q[0], q[1], r, y, e]); return [q[0], q[1], y, q[2]]; });
    const FELD = eben([[26, 2, 'Laguneninsel'], [-14, -84, 'Nordinsel'], [-206, 42, 'Westkap'], [212, -118, 'Ostklippe'], [84, -262, 'Vulkan Ost'], [-122, -196, 'Vulkan West'], [-122, 44, 'Depot Süd'], [140, 84, 'Hafen Nord'], [-200, 168, 'Strand West'], [44, 104, 'Kap Ost']], 14.5, 11).map(q => ({ n: q[3], p: [q[0], q[2], q[1]] }));
    const FL = eben([[-78, 78], [20, 104], [-46, 140], [132, 142], [212, 146], [176, 78], [-212, -18], [-122, 14], [-118, -62], [-138, -100], [226, -84], [190, -108], [128, -24], [40, -176], [36, -250], [-16, -250], [0, 28]], 5.5, 7), vehicles = [];
    const nz = (x, z) => Math.sin(x * 0.17 + z * 0.11) * 0.5 + Math.sin(x * 0.07 - z * 0.13) * 0.5, wegD = (x, z) => { let d = 1e9, k = 0; WEG.forEach(w => { const e = weg(w, x, z)[0] - w.b; if (e < d) { d = e; k = w.k; } }); return [d, k]; };
    const ZP = [[-20, 112, ya, 'Küstenbatterie'], [170, 120, yb, 'Hafen'], [-160, -20, yc, 'Depot'], [165, -85, yd, 'Steinbruch'], [0, -205, ye, 'Kommandozentrale']];
    function paint(x, y, z, ny) {
      const g = fbm(x / 26, z / 26), v = 1 + g * 0.16, c = q => [q[0] * v, q[1] * v, q[2] * v], lava = z < -140 && x < 125;
      if (y < 2.9 + g * 1.6 && ny > 0.72) return { c: c(y < -0.5 ? [0.66, 0.6, 0.45] : [0.84, 0.76, 0.57]), m: M.sand };
      if (ny < 0.8) { const b = Math.floor((y + g * 3) / 2.4) & 3, t = [1, 0.84, 1.08, 0.92][b]; return { c: c((lava ? [0.31, 0.28, 0.28] : x > 80 && z < 20 ? [0.64, 0.5, 0.38] : [0.55, 0.49, 0.42]).map(q => q * t)), m: M.sand }; } // Gesteinsschichten
      if (Math.hypot(x - VULKAN[0], z - VULKAN[1]) < 60 && y > 36 + g * 8) return { c: c([0.27, 0.24, 0.24]), m: M.sand };
      const [d, k] = wegD(x, z); if (d < (k ? 0 : -1)) return { c: c(lava ? [0.4, 0.36, 0.33] : k ? [0.62, 0.52, 0.39] : [0.54, 0.49, 0.4]), m: M.sand };
      if (Math.abs(x - 165) < 36 && Math.abs(z + 85) < 31) return { c: c([0.62, 0.55, 0.45]), m: M.sand };
      for (const q of ZP) if (Math.hypot(x - q[0], z - q[1]) < 22 + g * 8) return { c: c([0.56, 0.52, 0.43]), m: M.sand };
      const f = fbm(x / 17 + 50, z / 17) + (y > 27 ? 0.15 : 0); return { c: c(f > 0.28 ? [0.47, 0.45, 0.25] : f < -0.22 ? [0.2, 0.33, 0.15] : [0.29, 0.4, 0.18]), m: M.grass };
    }
    const pad = (x, z, y, r, c) => {
      B(x - r, z - r, x + r, z + r, y - 1, y + 0.06, c || C.conc, M.concrete); const q = r - 1.2;
      for (const [a, b, w, d] of [[0, -q, q, 0.2], [0, q, q, 0.2], [-q, 0, 0.2, q], [q, 0, 0.2, q], [-1.8, 0, 0.35, 3], [1.8, 0, 0.35, 3], [0, 0, 1.8, 0.35]]) D(x + a - w, z + b - d, x + a + w, z + b + d, y + 0.06, y + 0.075, C.white, M.paint);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) D(x + sx * (r - 0.4) - 0.15, z + sz * (r - 0.4) - 0.15, x + sx * (r - 0.4) + 0.15, z + sz * (r - 0.4) + 0.15, y + 0.06, y + 0.3, [0.3, 1, 0.45], M.lamp);
    };
    const cont = (x, z, al, y, c) => { const a = al ? 3.05 : 1.22, b = al ? 1.22 : 3.05; B(x - a, z - b, x + a, z + b, y, y + 2.6, c, M.metal); D(x - a - 0.03, z - b - 0.03, x + a + 0.03, z + b + 0.03, y + 2.45, y + 2.62, dk(c, 0.75), M.metal); for (let i = -2; i <= 2; i++) if (al) D(x + i * 1.1 - 0.05, z - b - 0.04, x + i * 1.1 + 0.05, z + b + 0.04, y + 0.1, y + 2.45, dk(c, 0.82), M.metal); else D(x - a - 0.04, z + i * 1.1 - 0.05, x + a + 0.04, z + i * 1.1 + 0.05, y + 0.1, y + 2.45, dk(c, 0.82), M.metal); };
    const sacks = (x, z, al, n, y) => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.2, a = al ? 0.58 : 0.34, b = al ? 0.34 : 0.58, px = al ? x + o : x, pz = al ? z : z + o; B(px - a, pz - b, px + a, pz + b, y, y + 0.55, C.sand, M.sand); B(px - a * 0.92, pz - b * 0.92, px + a * 0.92, pz + b * 0.92, y + 0.55, y + 1.05, dk(C.sand, 0.94), M.sand); } };
    const kiste = (x, z, r, y, h) => { B(x - r, z - r, x + r, z + r, y, y + h, C.wood, M.wood); for (const e of [0.02, h - 0.12]) D(x - r - 0.02, z - r - 0.02, x + r + 0.02, z + r + 0.02, y + e, y + e + 0.1, dk(C.wood, 0.7), M.wood); };
    // begehbares Gebäude: Wände mit Öffnungen. o: Türen und Fenster je Seite als [Mitte, Breite, unten, oben]
    const bau = (x0, z0, x1, z1, y, h, c, m, o) => {
      const wall = (al, f, a, b, ops) => { // entlang x (al) oder z bei fester Koordinate f
        const P = (s, e, u, v) => { if (e - s < 0.02 || v - u < 0.02) return; if (al) B(s, f - 0.2, e, f + 0.2, u, v, c, m); else B(f - 0.2, s, f + 0.2, e, u, v, c, m); };
        let cur = a; for (const [q, w, u, v] of (ops || []).slice().sort((p, r) => p[0] - r[0])) { P(cur, q - w / 2, y - 0.5, y + h); if (u) P(q - w / 2, q + w / 2, y - 0.5, y + u); P(q - w / 2, q + w / 2, y + v, y + h); cur = q + w / 2; } P(cur, b, y - 0.5, y + h);
      };
      wall(1, z0, x0, x1, o.n); wall(1, z1, x0, x1, o.s); wall(0, x0, z0, z1, o.w); wall(0, x1, z0, z1, o.e);
      D(x0, z0, x1, z1, y, y + 0.04, C.concD, M.concrete); B(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, y + h, y + h + 0.35, dk(c, 0.8), m);
    };
    const DOOR = 2.3, win = (q, w) => [q, w || 2, 1.15, 2.15], door = (q, w) => [q, w || 1.8, 0, DOOR];
    const mast = (x, z, y, h) => { D(x - 0.1, z - 0.1, x + 0.1, z + 0.1, y, y + h, C.metal, M.metal); D(x - 0.45, z - 0.3, x + 0.45, z + 0.3, y + h - 0.2, y + h + 0.1, [1, 0.95, 0.75], M.lamp); N(x - 0.15, z - 0.15, x + 0.15, z + 0.15, y, y + 2, C.metal, M.metal); };
    const turm = (x, z, y) => { for (const a of [-1, 1]) for (const b of [-1, 1]) B(x + a * 1.5 - 0.12, z + b * 1.5 - 0.12, x + a * 1.5 + 0.12, z + b * 1.5 + 0.12, y, y + 5.2, C.wood, M.wood); B(x - 2, z - 2, x + 2, z + 2, y + 5.2, y + 5.4, dk(C.wood, 0.8), M.wood); for (const [a, b, c, d] of [[-2, -2, 2, -1.85], [-2, 1.85, 2, 2], [-2, -2, -1.85, 2], [1.85, -2, 2, 2]]) B(x + a, z + b, x + c, z + d, y + 5.4, y + 6.4, C.olive, M.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) D(x + a * 1.8 - 0.06, z + b * 1.8 - 0.06, x + a * 1.8 + 0.06, z + b * 1.8 + 0.06, y + 6.4, y + 7.7, C.metal, M.metal); B(x - 2.3, z - 2.3, x + 2.3, z + 2.3, y + 7.7, y + 7.9, C.olive2, M.metal); };


    pads.forEach(([x, z, y]) => pad(x, z, y, 13));

    // ---- Zone A: Küstenbatterie
    at(-20, 67, () => {
    bau(-7, 24, 7, 32, ya, 3.1, C.conc, M.concrete, { s: [win(-4), door(0, 2), win(4)], n: [door(-3.5), win(3.5)], w: [win(28)], e: [door(28)] });
    sacks(-6, 41, false, 3, ya); sacks(7, 47, false, 3, ya); sacks(0, 54, true, 5, ya); sacks(-12, 52, true, 2, ya); sacks(13, 39, true, 3, ya); kiste(2.5, 40, 0.8, ya, 1.5); kiste(4.2, 40.3, 0.6, ya, 1.1); kiste(-3, 48, 0.75, ya, 1.4);
    cont(-19, 44, false, ya, [0.3, 0.36, 0.24]); cont(-23, 34, true, ya, [0.5, 0.42, 0.28]); cont(24, 50, false, ya, [0.34, 0.38, 0.42]); cont(22, 32, true, ya, [0.3, 0.36, 0.24]);
    for (const x of [-16, 4]) { // zwei Küstengeschütze mit Blick aufs Meer
      B(x - 2.6, 66, x + 2.6, 70.5, ya, ya + 0.5, C.concD, M.concrete); B(x - 1.5, 66.6, x + 1.5, 69.4, ya + 0.5, ya + 2.5, C.olive, M.metal); beam([x, ya + 1.9, 69.2], [x, ya + 3.1, 76], 0.42, C.dark, M.metal); D(x - 1.7, 69.3, x + 1.7, 69.6, ya + 0.5, ya + 2.9, C.olive2, M.metal);
      sacks(x - 4, 70, false, 2, ya); }
    mast(-12, 20, ya, 7); mast(30, 24, ya, 7);
    }); turm(-4, 82, H(-4, 82));

    // ---- Zone C: Depot (Halle mit offenen Toren)
    at(-160, 25, () => {
    bau(-12, -55, 12, -35, yc, 6.2, [0.42, 0.46, 0.44], M.metal, { s: [[0, 6, 0, 4.4], win(-8, 2.4), win(8, 2.4)], n: [[0, 6, 0, 4.4], win(-8, 2.4), win(8, 2.4)], w: [door(-45, 3)], e: [door(-45, 3)] });
    for (const x of [-6.5, 6.5]) for (const z of [-50, -40]) { B(x - 0.2, z - 0.2, x + 0.2, z + 0.2, yc, yc + 6.2, C.yellow, M.paint); }
    for (const [x, z, h] of [[-8, -47.5, 2.1], [-5.8, -47.8, 1.1], [7.5, -41, 2.1], [5.5, -41.4, 1.2], [2.6, -47, 1.1], [-2.8, -42.6, 1.1], [8.3, -51, 1.3]]) kiste(x, z, 0.95, yc, h);
    for (const [x, z] of [[-4, -45], [4, -45]]) D(x - 1, z - 0.15, x + 1, z + 0.15, yc + 5.9, yc + 6.05, [1, 0.96, 0.8], M.lamp);
    cont(-22, -32, true, yc, [0.62, 0.2, 0.16]); cont(-24, -60, false, yc, [0.2, 0.34, 0.55]); cont(21, -56, true, yc, [0.3, 0.36, 0.24]); cont(20, -36, false, yc, [0.55, 0.5, 0.4]); cont(21, -58.6, true, yc, [0.5, 0.42, 0.28]);
    sacks(0, -29, true, 4, yc); sacks(-15, -40, false, 3, yc); sacks(15, -48, false, 3, yc); sacks(0, -61, true, 4, yc); mast(-16, -24, yc, 7); mast(16, -66, yc, 7);
    });

    // ---- Zone E: Kommandozentrale (Erdgeschoss begehbar, Funkmasten auf dem Dach)
    at(0, -65, () => {
    bau(-11, -149, 11, -131, ye, 3.6, [0.66, 0.63, 0.55], M.concrete, { s: [door(0, 2.4), win(-6.5), win(6.5)], n: [door(5), win(-5)], w: [door(-136), win(-144)], e: [door(-144), win(-136)] });
    B(-3.2, -141, -2.8, -131, ye, ye + 3.6, C.conc, M.plaster); B(-11, -141.2, -8.4, -140.8, ye, ye + 3.6, C.conc, M.plaster); B(-6.4, -141.2, -3.2, -140.8, ye, ye + 3.6, C.conc, M.plaster); B(4, -138.2, 11, -137.8, ye, ye + 3.6, C.conc, M.plaster);
    for (const [a, b, c, d] of [[-9, -134.6, -5, -133.4], [0.5, -142, 3.5, -140.8], [6, -147, 9, -146]]) { B(a, b, c, d, ye, ye + 0.95, C.wood, M.wood); D((a + c) / 2 - 0.6, b + 0.3, (a + c) / 2 + 0.6, b + 0.4, ye + 1, ye + 1.6, [0.35, 0.8, 1], M.lamp); }
    B(-5, -145, 5, -135, ye + 3.95, ye + 6.6, [0.6, 0.57, 0.5], M.concrete); D(-5.05, -144, 5.05, -136, ye + 5, ye + 6, [0.3, 0.45, 0.52], M.glass); for (const [x, h] of [[-8, 9], [8, 12]]) { D(x - 0.12, -140.1, x + 0.12, -139.9, ye + 3.9, ye + 3.9 + h, C.red, M.metal); D(x - 0.25, -140.25, x + 0.25, -139.75, ye + 3.7 + h, ye + 4.1 + h, [1, 0.2, 0.12], M.lamp); }
    hull([[-1, ye + 6.6, -141], [1, ye + 6.6, -141], [1, ye + 6.6, -139], [-1, ye + 6.6, -139]], [[-2.2, ye + 9, -142], [2.2, ye + 9, -142], [2.2, ye + 9.6, -138], [-2.2, ye + 9.6, -138]], C.white, M.metal);
    cont(-20, -128, true, ye, C.olive); cont(21, -126, false, ye, [0.5, 0.42, 0.28]); cont(-22, -150, false, ye, [0.3, 0.36, 0.24]); cont(18, -158, true, ye, [0.34, 0.38, 0.42]);
    sacks(-5, -124, true, 3, ye); sacks(6, -124, true, 3, ye); sacks(-15, -137, false, 3, ye); sacks(15, -146, false, 3, ye); sacks(0, -155, true, 4, ye); turm(-42, -112, ye); turm(62, -112, ye); mast(-16, -116, ye, 7); mast(18, -112, ye, 7);
    for (const x of [-44, -30]) { bau(x - 5, -178, x + 5, -170, ye, 2.9, C.olive, M.metal, { s: [door(x), win(x - 3, 1.4), win(x + 3, 1.4)], n: [win(x)], w: [], e: [] }); } // Unterkünfte
    });

    // ---- Zone B: Hafen (Lagerhaus, Kran, Kai mit Booten, Tanks)
    at(170, 120, () => {
      bau(-10, -24, 12, -12, yb, 4.6, [0.5, 0.33, 0.27], M.brick || M.concrete, { s: [[-4, 4, 0, 3.4], win(5, 2.4)], n: [door(6, 2.2), win(-4)], w: [door(-18, 2.2)], e: [win(-18, 2.4)] });
      kiste(-6, -20, 1, yb, 2); kiste(2, -15, 0.9, yb, 1.2); kiste(8, -21, 0.9, yb, 1.9);
      cont(-9, 3, false, yb, [0.2, 0.34, 0.55]); cont(-6, 3, false, yb, [0.62, 0.2, 0.16]); cont(9, -3, true, yb, [0.55, 0.5, 0.4]); cont(10, 7, false, yb, [0.3, 0.36, 0.24]); cont(-3, 15, true, yb, [0.34, 0.38, 0.42]); cont(16, 14, true, yb, [0.62, 0.2, 0.16]); cont(-26, 10, false, yb, [0.5, 0.42, 0.28]); cont(-26, -8, true, yb, [0.2, 0.34, 0.55]);
      sacks(0, -6, true, 4, yb); sacks(-13, 8, false, 3, yb); sacks(3, 9, true, 3, yb); kiste(4, 1, 0.8, yb, 1.3); kiste(-1, 4, 0.7, yb, 1.1); mast(-18, -4, yb, 7); mast(22, 2, yb, 7);
      for (const x of [26, 35]) { hull(Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.628) * 3.4, yb, -26 + Math.sin(i * 0.628) * 3.4]), Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.628) * 3.4, yb + 5.5, -26 + Math.sin(i * 0.628) * 3.4]), C.white, M.paint); N(x - 3, -29, x + 3, -23, yb, yb + 5.5, C.white, M.metal); }
      B(-36, 44, 46, 56, -7, yb + 0.05, C.conc, M.concrete); for (const x of [-20, 24]) B(x - 2.5, 56, x + 2.5, 84, 1.2, 1.7, C.wood, M.wood); for (let x = -34; x < 46; x += 8) B(x - 0.25, 55.2, x + 0.25, 55.7, yb + 0.05, yb + 0.6, C.dark, M.metal);
      for (const [x, z, w, l, c] of [[-13, 70, 2.3, 7, [0.16, 0.3, 0.42]], [32, 69, 2.6, 8, [0.5, 0.2, 0.16]]]) { hull([[x - w * 0.6, -1.4, z - l], [x + w * 0.6, -1.4, z - l], [x + w * 0.6, -1.4, z + l * 0.6], [x, -1.4, z + l * 0.9], [x - w * 0.6, -1.4, z + l * 0.6]], [[x - w, 0.9, z - l], [x + w, 0.9, z - l], [x + w, 0.9, z + l * 0.6], [x, 1.2, z + l * 1.1], [x - w, 0.9, z + l * 0.6]], c, M.paint, C.wood); N(x - w, z - l, x + w, z + l * 0.7, -1.4, 0.9, c, M.metal); B(x - w * 0.6, z - l * 0.7, x + w * 0.6, z - l * 0.1, 0.9, 3.2, C.white, M.paint); D(x - w * 0.62, z - l * 0.12, x + w * 0.62, z - l * 0.08, 1.9, 2.8, [0.3, 0.45, 0.52], M.glass); D(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0.9, 6, C.metal, M.metal); }
      for (const a of [-3, 3]) for (const b of [36, 42]) B(a - 0.35, b - 0.35, a + 0.35, b + 0.35, yb, yb + 11, C.yellow, M.paint); B(-4, 35, 4, 43, yb + 11, yb + 13.5, C.yellow, M.paint); beam([0, yb + 13, 36], [0, yb + 16, 66], 0.7, C.yellow, M.paint); beam([0, yb + 15.3, 62], [0, yb + 6, 62], 0.1, C.dark, M.metal);
    });
    // ---- Zone D: Steinbruch (Brecherhaus, Förderband, Schotterhalden, Kipplaster)
    at(165, -85, () => {
      bau(-8, -10, 6, 4, yd, 5, C.rust, M.metal, { s: [[-1, 5, 0, 3.6]], n: [door(3, 2.2), win(-4)], w: [door(-3, 2.2)], e: [[-3, 4, 0, 3.2]] });
      kiste(-5, -7, 0.9, yd, 1.9); kiste(3.5, 1.5, 0.8, yd, 1.2); beam([6, yd + 4.6, -6], [22, yd + 9, -16], 1.1, C.metal, M.metal); for (const k of [0.35, 0.8]) beam([6 + 16 * k, yd - 0.5, -6 - 10 * k], [6 + 16 * k, yd + 4.6 + 4.4 * k, -6 - 10 * k], 0.35, C.metal, M.metal);
      for (const [x, z, r, h] of [[23, -17, 6.5, 4.8], [-24, 14, 5.5, 3.6], [-22, -17, 4.5, 3], [20, 17, 4.2, 2.8]]) { SK.spitz ? SK.spitz(x + ox, z + oz, r, yd - 0.1, h, C.grav, M.sand, 9) : 0; for (let i = 0; i < 4; i++) { const q = r * (0.86 - i * 0.22); N(x - q * 0.8, z - q * 0.8, x + q * 0.8, z + q * 0.8, yd, yd + h * (i + 1) * 0.22, C.grav, M.sand); } }
      B(-15, 7, -9, 10, yd + 0.9, yd + 1.3, C.dark, M.metal); B(-11.2, 7, -9, 10, yd + 1.3, yd + 3.1, C.yellow, M.paint); B(-15, 7, -11.5, 10, yd + 1.3, yd + 2.6, C.yellow, M.paint); for (const x of [-14, -10.2]) for (const z of [7.1, 9.9]) B(x - 0.75, z - 0.3, x + 0.75, z + 0.3, yd, yd + 1.5, C.dark, M.metal);
      sacks(1, 9, true, 4, yd); sacks(12, 1, false, 3, yd); sacks(-13, -2, false, 3, yd); cont(14, -3, false, yd, [0.5, 0.42, 0.28]); cont(4, 15, true, yd, C.olive); cont(-6, -17, true, yd, [0.34, 0.38, 0.42]); mast(-17, 3, yd, 7); mast(12, 10, yd, 7); kiste(-3, 12, 0.8, yd, 1.3);
    });
    // ---- zwei Feldlager der Angreifer am Strand: Zelte, Funkmast, Kisten
    const CAMP = [[-165, 168, 2, 'Lager West'], [62, 176, 2, 'Lager Ost']];
    for (const [x, z, y] of CAMP) at(x, z, () => {
      for (const [a, b] of [[-9, 4], [8, 7]]) { const c = [0.33, 0.37, 0.27]; hull([[a - 3.2, y, b - 2.6], [a + 3.2, y, b - 2.6], [a + 3.2, y, b + 2.6], [a - 3.2, y, b + 2.6]], [[a - 3.2, y + 2.7, b - 0.1], [a + 3.2, y + 2.7, b - 0.1], [a + 3.2, y + 2.7, b + 0.1], [a - 3.2, y + 2.7, b + 0.1]], c, M.cloth || M.sand); N(a - 3.1, b - 1.7, a + 3.1, b + 1.7, y, y + 1.2, c, M.sand); N(a - 3.1, b - 0.8, a + 3.1, b + 0.8, y + 1.2, y + 2.3, c, M.sand); }
      B(-0.9, -0.9, 0.9, 0.9, y, y + 1.1, C.olive, M.metal); D(-0.1, -0.1, 0.1, 0.1, y + 1.1, y + 9, C.metal, M.metal); D(-1, -0.05, 1, 0.05, y + 7.6, y + 7.75, C.metal, M.metal); D(-0.2, -0.2, 0.2, 0.2, y + 8.9, y + 9.2, [0.3, 0.55, 1], M.lamp);
      sacks(-4, -7, true, 4, y); sacks(5, -7, true, 3, y); sacks(-10.5, -4, false, 3, y); sacks(11, -2, false, 3, y); kiste(3.5, 2.5, 0.8, y, 1.4); kiste(-3.5, 1, 0.7, y, 1.1); kiste(3.2, 4.2, 0.6, y, 1);
    });
    // ---- Brücken über die Schluchten (für Spieler: guter Blick in die Tiefe)
    for (const [x, z, y] of BRIDGE) { B(x - 19, z - 2, x + 19, z + 2, y - 0.45, y + 0.06, C.wood, M.wood); for (const s of [-1, 1]) { B(x - 19, z + s * 1.95 - 0.06, x + 19, z + s * 1.95 + 0.06, y + 0.95, y + 1.05, C.wood, M.wood); N(x - 19, z + s * 1.95 - 0.06, x + 19, z + s * 1.95 + 0.06, y, y + 1, C.wood, M.wood); for (let i = -18; i <= 18; i += 3) D(x + i - 0.07, z + s * 1.95 - 0.07, x + i + 0.07, z + s * 1.95 + 0.07, y, y + 1, dk(C.wood, 0.8), M.wood); for (const k of [-5, 5]) SK.beam([x + k, H(x + k, z) - 1, z + s * 1.5], [x + k * 1.7, y - 0.4, z + s * 1.5], 0.35, dk(C.wood, 0.75), M.wood); } }

    // ---- Flakstellungen: Ring aus Sandsäcken, hinten offen. Wo die acht Geschütze stehen, lost der Host jede Runde neu aus.
    for (const [x, z, y] of FL) { D(x - 2.6, z - 2.6, x + 2.6, z + 2.6, y, y + 0.05, C.concD, M.concrete); sacks(x, z + 3, true, 4, y); sacks(x - 3, z, false, 4, y); sacks(x + 3, z, false, 4, y); B(x - 0.38, z - 0.38, x + 0.38, z + 0.38, y, y + 0.95, C.dark, M.metal); if (vehicles.length < 8) vehicles.push({ k: 'flak', p: [x, z], y, yaw: Math.PI, team: 1 }); }

    // ---- verstreute Deckung, Bäume und Felsen
    const LZP = pads.map(q => [q[0], q[1]]).concat(FELD.map(q => [q.p[0], q.p[2]])), frei = (x, z, e) => LZP.every(q => Math.max(Math.abs(x - q[0]), Math.abs(z - q[1])) > 15 + e) && FL.every(q => Math.hypot(x - q[0], z - q[1]) > 7 + e) && ZP.every(q => Math.hypot(x - q[0], z - q[1]) > 27 + e) && CAMP.every(q => Math.hypot(x - q[0], z - q[1]) > 22 + e) && BRIDGE.every(q => Math.abs(z - q[1]) > 5 || Math.abs(x - q[0]) > 26) && !(x > 128 && x < 222 && z > 148) && !(Math.abs(x - 62) < 32 && Math.abs(z - 92) < 9) && Math.hypot(x + 98, z - 92) > 6;
    const flach = (x, z) => Math.abs(H(x + 1.5, z) - H(x - 1.5, z)) < 1.6 && Math.abs(H(x, z + 1.5) - H(x, z - 1.5)) < 1.6;
    for (let i = 0, n = 0; i < 2600 && n < 210; i++) { const x = rr(-255, 262), z = rr(-305, 205), [d, k] = wegD(x, z), y = H(x, z) - 0.15; if (y < 0.2 || !frei(x, z, 0) || !flach(x, z) || (d < 1 && (k ? d < -4 : 1))) continue; const t = R(); if (t < 0.6) SK.fels(x, z, rr(0.9, 2.4), rr(0.9, 2.2), rr(1.1, 2.6), y, z < -140 ? [0.3, 0.28, 0.28] : [0.5, 0.46, 0.4]); else if (t < 0.82) sacks(x, z, R() < 0.5, 3, y); else kiste(x, z, 0.8, y, 1.5); n++; }
    const tanne = (x, z, h) => { const y = H(x, z); SK.tanne(x, z, h, y, [0.17, 0.33, 0.16], null, { l: 2, w: 0.3 }); B(x - 0.25, z - 0.25, x + 0.25, z + 0.25, y - 1, y + 4, C.wood, M.wood); };
    const palme = (x, z, h) => { // gebogener Stamm, sieben hängende Wedel
      const y = H(x, z), a0 = rr(0, 6.283), lx = Math.cos(a0) * h * 0.16, lz = Math.sin(a0) * h * 0.16, c = [0.5, 0.4, 0.28], T = [x + lx, y + h, z + lz], Q = [x + lx * 0.35, y + h * 0.5, z + lz * 0.35];
      SK.beam([x, y - 0.4, z], Q, 0.34, c, M.wood); SK.beam(Q, T, 0.26, c, M.wood); N(x - 0.2, z - 0.2, x + 0.2, z + 0.2, y - 0.5, y + h * 0.5, c, M.wood);
      for (let i = 0; i < 7; i++) { const a = a0 + i * 0.898, l = h * rr(0.36, 0.46), dx = Math.cos(a), dz = Math.sin(a), w = l * 0.17, g = dk([0.24, 0.42, 0.15], rr(0.85, 1.15)), m = [T[0] + dx * l * 0.5, T[1] + l * 0.16, T[2] + dz * l * 0.5], e = [T[0] + dx * l, T[1] - l * 0.34, T[2] + dz * l], p = [m[0] - dz * w, m[1] - w * 0.5, m[2] + dx * w], q = [m[0] + dz * w, m[1] - w * 0.5, m[2] - dx * w], u = [m[0], m[1] - 3, m[2]]; for (const k of [p, q]) { K.T(T, m, k, g, M.grass, u); K.T(m, e, k, dk(g, 0.9), M.grass, u); K.T(T, m, k, dk(g, 0.6), M.grass, [m[0], m[1] + 3, m[2]]); K.T(m, e, k, dk(g, 0.55), M.grass, [m[0], m[1] + 3, m[2]]); } }
    };
    for (let i = 0, n = 0; i < 5000 && n < 300; i++) { const x = rr(-262, 268), z = rr(-318, 215), y = H(x, z); if (y < 0.9 || y > 46 || !frei(x, z, 3) || fbm(x / 30 + 70, z / 30) < (y < 6 ? -0.15 : 0.02) || wegD(x, z)[0] < 3 || !flach(x, z)) continue; if (y < 12 + rr(-3, 3)) palme(x, z, rr(6.5, 10)); else tanne(x, z, rr(6, 10)); n++; }
    // Felsnadeln im Meer
    for (let i = 0, n = 0; i < 400 && n < 26; i++) { const x = rr(-285, 285), z = rr(-330, 225), d = Math.max(...ILE.map(q => ufer(q, x, z))); if (d > -11 || d < -42 || wegD(x, z)[0] < 9 || (x > 120 && z > 150)) continue; const r = rr(2, 5); SK.fels(x, z, r, r * rr(0.7, 1.2), rr(4, 15), -2, z < -140 ? [0.3, 0.28, 0.28] : [0.52, 0.47, 0.4], [0.34, 0.42, 0.2]); n++; }
    // Lava im Krater
    { const [x, z] = VULKAN, y = 59; for (let i = 0; i < 9; i++) { const a = i * 0.698, b = a + 0.698; K.T([x, y, z], [x + Math.cos(a) * 13, y, z + Math.sin(a) * 13], [x + Math.cos(b) * 13, y, z + Math.sin(b) * 13], i & 1 ? [1, 0.42, 0.1] : [1, 0.3, 0.06], M.lamp, [x, y - 5, z]); } }
    // Leuchtturm auf dem Kap
    { const x = -98, z = 92, y = H(x, z), kr = (r, h) => Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.628) * r, y + h, z + Math.sin(i * 0.628) * r]); for (let i = 0; i < 4; i++) SK.hull(kr(2.6 - i * 0.28, i * 4 - (i ? 0 : 2)), kr(2.32 - i * 0.28, i * 4 + 4), i & 1 ? C.red : C.white, M.paint); SK.hull(kr(2.3, 16), kr(2.3, 16.4), C.dark, M.metal); SK.hull(kr(1.2, 16.4), kr(1.2, 18.4), [1, 0.95, 0.7], M.lamp); SK.hull(kr(1.7, 18.4), kr(0.2, 20), C.red, M.paint); N(x - 2, z - 2, x + 2, z + 2, y - 1, y + 18, C.white, M.paint); }
    // gestrandeter Frachter in der Lagune
    at(64, 92, () => {
      const c = [0.42, 0.24, 0.17]; hull([[-22, -3, -4], [14, -3, -4], [22, -3, 0], [14, -3, 4], [-22, -3, 4]], [[-24, 4, -6], [15, 4, -6], [28, 6.5, 0], [15, 4, 6], [-24, 4, 6]], c, M.metal, C.rust); N(-23, -5, 15, 5, -3, 3.9, c, M.metal); N(15, -3, 23, 3, -3, 4.4, c, M.metal);
      B(-22, -4.5, -13, 4.5, 4, 9, [0.72, 0.68, 0.6], M.metal); D(-13, -4, -12.95, 4, 7, 8.2, C.dark, M.glass); B(-20, -1.5, -17, 1.5, 9, 13, C.red, M.metal); cont(-6, -1.5, true, 4, [0.2, 0.34, 0.55]); cont(2, 1.8, true, 4, [0.62, 0.2, 0.16]); cont(-5.5, 2, true, 4, C.olive); beam([8, 4, 0], [12, 15, 1.5], 0.4, C.yellow, M.metal);
    });
    // Wasseroberfläche: zum Ufer hin türkis, draußen tiefblau
    { const X0 = -330, X1 = 330, Z0 = -376, Z1 = 272, q = 8, nass = (x, z) => { let d = -99; for (const i of ILE) if (Math.abs(x - i[0]) < i[2] + 75 && Math.abs(z - i[1]) < i[3] + 75) d = Math.max(d, ufer(i, x, z)); return Math.max(d, 4 - wegD(x, z)[0]); };
      for (let x = X0; x < X1; x += q) for (let z = Z0; z < Z1; z += q) { if ([0, 4, 8].every(a => [0, 4, 8].every(b => H(x + a, z + b) > SEA + 0.6))) continue; const ec = [[x, z], [x + q, z], [x + q, z + q], [x, z + q]], v = ec.map(p => [p[0], SEA, p[1]]); for (const t of [[0, 1, 2], [0, 2, 3]]) { const d = nass((v[t[0]][0] + v[t[1]][0] + v[t[2]][0]) / 3, (v[t[0]][2] + v[t[1]][2] + v[t[2]][2]) / 3), k = smst(-46, -14, d), l = smst(-15, 0, d), m = 1 + 0.06 * vn(x / 9, z / 9 + t[1]); K.T(v[t[0]], v[t[1]], v[t[2]], [0, 1, 2].map(i => (C.water[i] + ([0.11, 0.42, 0.47][i] - C.water[i]) * k + ([0.28, 0.6, 0.57][i] - [0.11, 0.42, 0.47][i]) * l) * m), M.glass, [x, -50, z]); } }
      for (const [a, b, c, d] of [[-1200, -1300, 1200, Z0], [-1200, Z1, 1200, 1300], [-1200, Z0, X0, Z1], [X1, Z0, 1200, Z1]]) D(a, b, c, d, -8, SEA, C.water, M.glass); }

    // ---- Landungsschiff „Seeadler“: Flugdeck mit zwei Startplätzen längs der Küste, Aufbau hinten rechts
    const sz = 325, dy = 12, sx0 = -96, sx1 = 58, SP = [-14, -56];
    SK.hull([[sx0 + 8, -7, sz - 9], [sx1 - 12, -7, sz - 9], [sx1 - 2, -7, sz], [sx1 - 12, -7, sz + 9], [sx0 + 8, -7, sz + 9]], [[sx0, dy - 0.02, sz - 18], [sx1 - 8, dy - 0.02, sz - 18], [sx1 + 8, dy - 0.02, sz], [sx1 - 8, dy - 0.02, sz + 18], [sx0, dy - 0.02, sz + 18]], C.hull, M.metal, C.deck);
    N(sx0 + 3, sz - 14, sx1 - 8, sz + 14, -7, dy - 1, C.hull, M.metal); B(sx0, sz - 18, sx1 - 8, sz + 18, dy - 1, dy, C.deck, M.metal);
    for (const x of SP) pad(x, sz, dy, 13, C.deck);
    for (let x = sx0 + 2; x < 36; x += 6) D(x, sz - 16.3, x + 3, sz - 16, dy, dy + 0.02, C.yellow, M.paint);
    for (const s of [-1, 1]) { B(sx0, sz + s * 17.9 - 0.06, sx1 - 8, sz + s * 17.9 + 0.06, dy + 0.9, dy + 1.0, C.white, M.metal); for (let x = sx0; x <= sx1 - 8; x += 5) B(x - 0.06, sz + s * 17.9 - 0.06, x + 0.06, sz + s * 17.9 + 0.06, dy, dy + 1, C.white, M.metal); K.hide(true); B(sx0, sz + s * 17.9 - 0.1, sx1 - 8, sz + s * 17.9 + 0.1, dy, dy + 1, C.white, M.metal); K.hide(false); }
    B(32, sz + 5, 46, sz + 15, dy, dy + 9, C.hull, M.metal); B(30.5, sz + 3.5, 46, sz + 16, dy + 9, dy + 12.5, C.hull, M.metal); D(30.4, sz + 4.5, 30.5, sz + 15, dy + 10.2, dy + 11.8, [0.3, 0.5, 0.58], M.glass); D(31, sz + 3.4, 45, sz + 3.5, dy + 10.2, dy + 11.8, [0.3, 0.5, 0.58], M.glass); B(36, sz + 8, 41, sz + 12, dy + 12.5, dy + 17, dk(C.hull, 0.8), M.metal); D(38.3, sz + 9.8, 38.7, sz + 10.2, dy + 17, dy + 25, C.metal, M.metal); D(35.5, sz + 9.85, 41.5, sz + 10.15, dy + 20, dy + 20.3, C.metal, M.metal); D(38.1, sz + 9.6, 38.9, sz + 10.4, dy + 24.8, dy + 25.4, [1, 0.2, 0.12], M.lamp);
    cont(-90, sz - 12, true, dy, C.olive); cont(-82, sz - 12, true, dy, [0.5, 0.42, 0.28]); kiste(27, sz - 9, 0.9, dy, 1.6); kiste(29.2, sz - 9.4, 0.7, dy, 1.2); kiste(24, sz + 15.5, 0.7, dy, 1.2);
    const W = (x0, z0, x1, z1) => { const b = mk(x0, z0, x1, z1, -12, 150, [0, 0, 0], 0); b.inv = 1; b.rand = 1; boxes.push(b); };
    W(-HX - 1, -HZ - 1, HX + 1, -HZ); W(-HX - 1, HZ, HX + 1, HZ + 1); W(-HX - 1, -HZ, -HX, HZ); W(HX, -HZ, HX + 1, HZ);

    for (const x of SP) { vehicles.push({ k: 'v22', p: [x, sz], y: dy + 0.06, yaw: 0, team: 0 }); const par = vehicles.length; for (let g = 0; g < 2; g++) vehicles.push({ k: 'mini', p: [x, sz], y: dy + 0.06, yaw: 0, team: 0, par, gi: g }); }
    for (const [x, z, yaw, team] of [[-34, -212, Math.PI, 1], [-180, -44, Math.PI, 1], [148, -99, Math.PI, 1], [-150, 160, 0, 0], [76, 168, 0, 0]]) vehicles.push({ k: 'mquad', p: [x, z], yaw, team });
    // ---- Spawns: a = Schiff, c5/c6 = Feldlager, d0-d4 = Verteidiger bei Zone, f0-f4 = Angreifer am Landeplatz einer eroberten Zone
    const spawns = []; for (const x of [10, 13.5, 17, 20.5]) for (const z of [sz + 9, sz + 13]) spawns.push([x, 30, z, 'a']); for (const x of [-90, -86.5, -83, -79.5]) for (const z of [sz + 9, sz + 13]) spawns.push([x, 30, z, 'a']);
    const ring = (x, z, r0, r1, n, tag, y, hi) => { for (let i = 0, k = 0; i < 300 && k < n; i++) { const a = rr(0, 6.283), r = rr(r0, r1), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = H(px, pz); if (Math.abs(h - y) > hi || !flach(px, pz) || boxes.some(b => px > b.x0 - 1 && px < b.x1 + 1 && pz > b.z0 - 1 && pz < b.z1 + 1 && b.y1 > h + 0.2 && b.y0 < h + 3)) continue; spawns.push([px, h + 2.5, pz, tag]); k++; } };
    ZP.forEach(([x, z, y], i) => { ring(x, z, 28, 46, 12, 'd' + i, y, 2.5); ring(pads[i][0], pads[i][1], 15, 22, 6, 'f' + i, y, 2.5); }); CAMP.forEach(([x, z, y], i) => ring(x, z + 4, 9, 20, 8, 'c' + (5 + i), y, 1));
    const lz = [{ n: 'Schiff', k: 'S', p: [-14, dy, sz], r: 20, wait: [-14, sz + 17] }];
    return {
      HX, HZ, spawns, items: [[-22, ya + 3, 95], [170, yb + 3, 102], [-160, yc + 3, -27], [162, yd + 3, -88], [-9, ye + 3, -211], [14, 30, 20], [-10, 30, -80], [206, 40, -106], [-200, 40, 34], [172, 30, 72]], big: true, vehicles, ceil: 125,
      point: [ZP[0][0], ya, ZP[0][1], 14], points: ZP.map((q, i) => [q[0], q[2], q[1], 14, q[3], 'ABCDE'[i]]).concat(CAMP.map((q, i) => [q[0], q[2], q[1], 11, q[3], '12'[i]])),
      flug: { sea: SEA, lz, targets: [] }, nav: { x0: -270, z0: -322, x1: 270, z1: 222, cell: 1 },
      luft: { n: 5, ship: [-14, dy, sz], pads, flak: FL.map(q => [q[0], q[2], q[1]]), lz: pads.map((q, i) => ({ n: 'Landeplatz ' + 'ABCDE'[i], p: [q[0], q[2], q[1]], pad: i })).concat(FELD) },
      terrain: { x0: -306, z0: -354, x1: 306, z1: 261, cs: 3, h: H, paint },
      env: { sun: [-0.55, 0.5, 0.42], sunCol: [3.1, 2.7, 2.2], ambT: [0.36, 0.41, 0.52], ambB: [0.25, 0.23, 0.2], fog: [0.76, 0.79, 0.84], fogD: 0.0022, skyZ: [0.24, 0.42, 0.74], skyH: [0.86, 0.84, 0.82], sunC: [1, 0.9, 0.72], clouds: 0.6 }
    };
  }

  const MAPS = {
    stadt:  { n: 'Altstadt', d: 'Große Stadtkarte mit Häusern, Straßen und Platz', build: buildStadt },
    wueste: { n: 'Wüstendorf', d: 'Kleine, schnelle Karte', build: buildWueste },
    werk:   { n: 'Werk', d: 'Industriegelände im CS-Stil: drei Wege, zwei Bombenplätze', build: buildWerk },
    land:   { n: 'Küstenland', d: 'Große Karte mit Hügeln, Dorf, zwei Stützpunkten, Bahnhof und Hafen – fünf Eroberungspunkte', build: buildLand },
    hof:    { n: 'Gutshof', d: 'Kleine Karte · ummauerter Hof mit Brunnen, Scheune, Gasthaus, Wehrturm, Wachhäusern und Dachterrassen – ein Punkt, gut zu verteidigen', build: buildHof },
    berg:   { n: 'Bergstation', d: 'Verschneites Bergdorf mit Talstation, Gasthof, Eisplatz und Piste – drei Wege, zwei Bombenplätze', build: buildBerg },
    tempel: { n: 'Dschungeltempel', d: 'Überwucherte Ruinenstadt mit Stufenpyramide, Tunneln, Bächen und Wasserfällen – kompakt, viel Nahkampf', build: buildTempel },
    flug:   { n: 'Fliegerhorst', d: 'Übungsgelände für den V-22 Osprey: Stützpunkt, vier Landezonen, Schießplatz und Bucht', build: buildFlug, hidden: true },
    insel:  { n: 'Kraterinseln', d: 'Inselkette mit Vulkan, Klippen, Lagune und Sandbänken, davor ein Landungsschiff mit zwei Ospreys (Luftangriff)', build: buildInsel, hidden: true },
    range:  { n: 'Schießstand', d: 'Übungsplatz mit Zielscheiben', build: buildRange, hidden: true },
    tanke:  { n: 'Tankstelle', d: 'Verlassene Tankstelle in der Dämmerung (Zombies)', build: buildTanke, hidden: true },
    cqb1:   { n: 'Häuserkampf 1: Vorstadthaus', d: 'Leicht · Einfamilienhaus, geführt vom Vorgarten bis zum Balkon', build: buildCqb1, hidden: true, cqb: true },
    cqb2:   { n: 'Häuserkampf 2: Stadthaus', d: 'Mittel · Café, Hinterhof, Laubengang, Wohnung und Dach', build: buildCqb2, hidden: true, cqb: true },
    cqb3:   { n: 'Häuserkampf 3: Bürokomplex', d: 'Schwer · Schleuse, Archiv, Großraum, Serverraum und Chefbüro', build: buildCqb3, hidden: true, cqb: true },
    cqb4:   { n: 'Häuserkampf 4: Industrie-Festung', d: 'Experte · Containerhof, Hochregallager, Maschinenhalle, Laufsteg und Leitstand', build: buildCqb4, hidden: true, cqb: true },
    cqb5:   { n: 'Häuserkampf 5: Hotel Imperial', d: 'Experte · Lobby, Bar, Küche, Personaltreppe, Hotelflur mit Verbindungszimmern und Suite', build: buildCqb5, hidden: true, cqb: true },
    cqb6:   { n: 'Häuserkampf 6: Frachtschiff Nordstern', d: 'Elite · Kai, Gangway, Vorschiff, Laderaum, Maschinenraum, Aufbau mit Messe, Kabinen und Brücke', build: buildCqb6, hidden: true, cqb: true },
  };
  // --------------------------------------------------------- Gelände
  // Höhenfeld (optional je Karte): Gitter mit Zellgröße cs ab (x0, z0); jede Zelle besteht aus zwei Dreiecken
  // (00-10-01 und 10-11-01) – genau so wird es auch gezeichnet. Kollision, Strahlen und Granaten kennen das Gelände.
  let terr = null;
  function terrainH(x, z) {
    const T = terr; if (!T) return -1e9;
    let fx = (x - T.x0) / T.cs, fz = (z - T.z0) / T.cs;
    if (fx < 0) fx = 0; else if (fx > T.nx - 1.0001) fx = T.nx - 1.0001;
    if (fz < 0) fz = 0; else if (fz > T.nz - 1.0001) fz = T.nz - 1.0001;
    const ix = fx | 0, iz = fz | 0, ux = fx - ix, uz = fz - iz, i = iz * T.nx + ix, h = T.h;
    const h00 = h[i], h10 = h[i + 1], h01 = h[i + T.nx], h11 = h[i + T.nx + 1];
    return ux + uz <= 1 ? h00 + (h10 - h00) * ux + (h01 - h00) * uz : h11 + (h01 - h11) * (1 - ux) + (h10 - h11) * (1 - uz);
  }
  // höchster Geländepunkt unter einer Spielerfläche (Mitte + vier Ecken)
  function terrainTop(x, z, r) {
    const k = r * 0.7;
    return Math.max(terrainH(x, z), terrainH(x - k, z - k), terrainH(x + k, z - k), terrainH(x - k, z + k), terrainH(x + k, z + k));
  }
  // Strahl gegen das Gelände: grob abtasten, dann halbieren. Liefert t oder -1.
  function rayTerrain(ox, oy, oz, dx, dy, dz, maxT) {
    const T = terr; if (!T) return -1;
    let t0 = 0, t1 = maxT;
    if (dy < -1e-6) { const a = (T.max - oy) / dy, b = (T.min - oy) / dy + 0.01; if (a > t0) t0 = a; if (b < t1) t1 = b; }
    else if (oy > T.max) return -1;
    else if (dy > 1e-6) { const b = (T.max - oy) / dy; if (b < t1) t1 = b; }
    if (t0 > t1) return -1;
    const f = t => oy + dy * t - terrainH(ox + dx * t, oz + dz * t);
    if (f(t0) < 0) return t0;
    const st = T.cs * 0.45;
    let a = t0;
    for (let t = t0 + st; ; t += st) {
      const b = Math.min(t, t1);
      if (f(b) < 0) {
        let lo = a, hi = b;
        for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (f(m) < 0) hi = m; else lo = m; }
        return hi;
      }
      a = b;
      if (b >= t1) return -1;
    }
  }
  function groundAt(x, y, z) {
    const r = rayBoxes(x, y, z, 0, -1, 0, 40);
    return r ? y - r.t : 0;
  }
  function setMap(id) {
    if (!MAPS[id]) id = 'stadt';
    boxes = []; deco = []; props = []; tris = []; hid = 0; dyn = []; rigs = [];
    const res = MAPS[id].build(makeCtx());
    hid = 0;
    MAP.id = id; MAP.name = MAPS[id].n; MAP.boxes = boxes; MAP.deco = deco; MAP.props = props; MAP.tris = tris;
    buildBoxGrid();
    MAP.HX = res.HX; MAP.HZ = res.HZ; MAP.point = res.point;
    // Eroberungspunkte: [x, y, z, Radius, Name, Kürzel]; alte Karten haben genau einen Punkt
    MAP.points = res.points || (res.point ? [[res.point[0], res.point[1], res.point[2], res.point[3], 'Punkt', 'A']] : []);
    MAP.cpRate = res.cpRate || 1; MAP.cpLimit = res.cpLimit || 0; MAP.big = !!res.big;
    terr = null; MAP.terrain = null;
    if (res.terrain) { // Höhenfeld aus Funktion abtasten
      const R = res.terrain, nx = Math.round((R.x1 - R.x0) / R.cs) + 1, nz = Math.round((R.z1 - R.z0) / R.cs) + 1, h = new Float32Array(nx * nz);
      let mn = 1e9, mx = -1e9;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v = R.h(R.x0 + i * R.cs, R.z0 + j * R.cs); h[j * nx + i] = v; if (v < mn) mn = v; if (v > mx) mx = v; }
      terr = { x0: R.x0, z0: R.z0, cs: R.cs, nx, nz, h, min: mn, max: mx, paint: R.paint, inner: R.inner };
      MAP.terrain = terr;
    } MAP.range = res.range || null; MAP.cqb = res.cqb || null; MAP.zspawns = res.zspawns || null; MAP.zbars = res.zbars || null; MAP.zbox = res.zbox || null;
    const env = res.env, l = Math.hypot(env.sun[0], env.sun[1], env.sun[2]);
    env.sun = env.sun.map(v => v / l);
    MAP.env = env;
    MAP.spawns = res.spawns.map(s => { const o = [s[0], groundAt(s[0], s[1], s[2]), s[2]]; if (s[3] !== undefined) o.tag = s[3]; return o; });
    MAP.points.forEach(P => { if (res.terrain && P[1] === undefined) P[1] = groundAt(P[0], 60, P[2]); });
    MAP.items = res.items.map(s => [s[0], groundAt(s[0], s[1], s[2]), s[2]]);
    MAP.apick = (res.apick || []).map(s => [s[0], groundAt(s[0], s[1], s[2]), s[2]]); // Spezialpfeile (Bogenmodus)
    // Suchen & Zerstören: Bombenplätze [x, z, Radius, Kürzel] (Höhe vom Boden)
    MAP.sd = res.sd ? { sites: res.sd.sites.map(q => [q[0], q[1], q[2], q[3], groundAt(q[0], 30, q[1])]) } : null;
    MAP.flug = res.flug || null; MAP.luft = res.luft || null; MAP.nav = res.nav || null; MAP.ceil = res.ceil || 60;
    MAP.vehicles = (res.vehicles || []).map((v, i) => ({ id: i + 1, k: v.k, team: v.team, yaw: v.yaw, par: v.par || 0, gi: v.gi || 0, p: [v.p[0], v.y !== undefined ? v.y : groundAt(v.p[0], 40, v.p[1]), v.p[1]] })); // y fest angeben, wenn ein Dach darüber liegt
    return MAP;
  }

  // -------------------------------------------------------------- Geometrie
  // Strahl gegen alle Map-Boxen. Liefert {t, ax, sg} (Achse/Vorzeichen der Normalen) oder null.
  // Raster über alle Kästen (8-m-Zellen) – Strahlen laufen per DDA nur durch die getroffenen Zellen,
  // Kollision prüft nur die Nachbarzellen. Wichtig für große Karten mit vielen Kästen.
  let grid = null;
  // Dynamische Kästen (aufgestellte Schutzschilde): gid -> Kasten. Host und Client tragen sie über Nachrichten ein (gleiche ID = gleicher Kasten).
  let dyn = [];
  function dynSet(gid, b) { dynDel(gid); dyn.push(Object.assign({ gid, nopen: true, m: MAT.metal, c: [0.3, 0.32, 0.34] }, b)); }
  function dynDel(gid) { dyn = dyn.filter(b => b.gid !== gid); }
  function dynClear() { dyn = []; }
  // Bewegte, begehbare Fahrzeuge (Osprey): Liste der Fahrzeuge (p, yaw, pitch, roll, tilt). Strahlen und Kollision rechnen in deren Raum.
  // Host und Client setzen jeweils ihre eigene Liste (im Browser-Host teilen sich beide dieses Modul) – setRigs liefert die alte zurück.
  let rigs = [], noRand = false; // noRand: unsichtbare Kartenränder überspringen (nur Flugphysik)
  function setRigs(l) { const o = rigs; rigs = l; return o; }
  function rigRot(v) { // Zeilen der Drehmatrix (Fahrzeug -> Welt): yaw · pitch · roll
    const cr = Math.cos(v.roll || 0), sr = Math.sin(v.roll || 0), cp = Math.cos(v.pitch || 0), sp = Math.sin(v.pitch || 0), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
    return [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp, cp * sr, cp * cr, -sp, -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp];
  }
  function rigLocal(v, p) { const R = rigRot(v), x = p[0] - v.p[0], y = p[1] - v.p[1], z = p[2] - v.p[2]; return [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z]; }
  const rigInside = l => Math.abs(l[0]) < 1.75 && l[1] > -0.3 && l[1] < 3.1 && l[2] > -7.6 && l[2] < 6.4; // Laderaum, Cockpit und Rampe
  function rigCollide(v, x, y, z, h, r, f) {
    if (Math.abs(x - v.p[0]) > 14 || Math.abs(z - v.p[2]) > 14 || Math.abs(y - v.p[1]) > 12) return;
    const l = rigLocal(v, [x, y, z]), up = (v.tilt || 0) < 0.3;
    for (const b of OSPREY.boxes) {
      if (b.nac && !up) continue;
      if (l[0] + r > b.x0 && l[0] - r < b.x1 && l[2] + r > b.z0 && l[2] - r < b.z1 && l[1] + h > b.y0 + 1e-4 && l[1] < b.y1 - 1e-4) f(y + b.y1 - l[1], y + b.y0 - l[1], b);
    }
  }
  function rigRay(v, ox, oy, oz, dx, dy, dz, best) {
    const cx = v.p[0] - ox, cy = v.p[1] + 3 - oy, cz = v.p[2] - oz, tc = cx * dx + cy * dy + cz * dz, d2 = cx * cx + cy * cy + cz * cz;
    if (d2 > 225 && (tc < 0 || tc - 15 > best || d2 - tc * tc > 225)) return null;
    const R = rigRot(v), o = rigLocal(v, [ox, oy, oz]), d = [R[0] * dx + R[3] * dy + R[6] * dz, R[1] * dx + R[4] * dy + R[7] * dz, R[2] * dx + R[5] * dy + R[8] * dz], up = (v.tilt || 0) < 0.3;
    const lo = ['x0', 'y0', 'z0'], hi = ['x1', 'y1', 'z1']; let res = null;
    for (const b of OSPREY.boxes) {
      if (b.nac && !up) continue;
      let t0 = -Infinity, t1 = Infinity, ax = 0, sg = 1;
      for (let a = 0; a < 3; a++) {
        const q = 1 / (d[a] || 1e-9); let u = (b[lo[a]] - o[a]) * q, w = (b[hi[a]] - o[a]) * q, s1 = -1; if (u > w) { const k = u; u = w; w = k; s1 = 1; }
        if (u > t0) { t0 = u; ax = a; sg = s1; } if (w < t1) t1 = w;
      }
      if (t0 > t1 || t0 < 0 || t0 >= best) continue;
      best = t0; const n = [R[ax] * sg, R[3 + ax] * sg, R[6 + ax] * sg], A = n.map(Math.abs), k = A[0] > A[1] && A[0] > A[2] ? 0 : A[1] > A[2] ? 1 : 2; // Normale auf die nächste Weltachse runden
      res = { t: t0, ax: k, sg: n[k] < 0 ? -1 : 1, b: { x0: -1e9, x1: 1e9, y0: -1e9, y1: 1e9, z0: -1e9, z1: 1e9, c: b.c, m: b.m, nopen: true, rig: v.id } };
    }
    return res;
  }
  function buildBoxGrid() {
    if (!boxes.length) { grid = null; return; }
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const b of boxes) { if (b.x0 < x0) x0 = b.x0; if (b.z0 < z0) z0 = b.z0; if (b.x1 > x1) x1 = b.x1; if (b.z1 > z1) z1 = b.z1; }
    const cs = 8, nx = Math.max(1, Math.ceil((x1 - x0) / cs)), nz = Math.max(1, Math.ceil((z1 - z0) / cs)), cells = [];
    for (let i = 0; i < nx * nz; i++) cells.push([]);
    boxes.forEach((b, i) => {
      const ax = Math.max(0, Math.floor((b.x0 - x0) / cs)), bx = Math.min(nx - 1, Math.floor((b.x1 - x0) / cs));
      const az = Math.max(0, Math.floor((b.z0 - z0) / cs)), bz = Math.min(nz - 1, Math.floor((b.z1 - z0) / cs));
      for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) cells[z * nx + x].push(i);
    });
    grid = { x0, z0, x1: x0 + nx * cs, z1: z0 + nz * cs, cs, nx, nz, cells, stamp: new Uint32Array(boxes.length), sid: 0 };
  }
  // alle Kästen in der Nähe eines Rechtecks (für Kollision); ruft fn(box) auf, true = abbrechen
  function nearBoxes(xa, za, xb, zb, fn) {
    const G = grid;
    if (!G) { for (let i = 0; i < boxes.length; i++) if (fn(boxes[i])) return true; return false; }
    const ax = Math.max(0, Math.floor((xa - G.x0) / G.cs)), bx = Math.min(G.nx - 1, Math.floor((xb - G.x0) / G.cs));
    const az = Math.max(0, Math.floor((za - G.z0) / G.cs)), bz = Math.min(G.nz - 1, Math.floor((zb - G.z0) / G.cs));
    if (ax > bx || az > bz) return false;
    if (ax === bx && az === bz) { const c = G.cells[az * G.nx + ax]; for (let k = 0; k < c.length; k++) if (fn(boxes[c[k]])) return true; return false; }
    const sid = ++G.sid;
    for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) {
      const c = G.cells[z * G.nx + x];
      for (let k = 0; k < c.length; k++) { const i = c[k]; if (G.stamp[i] === sid) continue; G.stamp[i] = sid; if (fn(boxes[i])) return true; }
    }
    return false;
  }
  // Strahl gegen alle Map-Boxen (und das Gelände). Liefert {t, ax, sg} (Achse/Vorzeichen der Normalen) oder null.
  function rayBoxes(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT, bax = -1, bsg = 0, bb = null;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    const test = b => {
      if (noRand && b.rand) return;
      let t1 = (b.x0 - ox) * ix, t2 = (b.x1 - ox) * ix, tmin, tmax, ax = 0, sg;
      if (t1 > t2) { const s = t1; t1 = t2; t2 = s; sg = 1; } else sg = -1;
      tmin = t1; tmax = t2;
      t1 = (b.y0 - oy) * iy; t2 = (b.y1 - oy) * iy;
      let sy; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; sy = 1; } else sy = -1;
      if (t1 > tmin) { tmin = t1; ax = 1; sg = sy; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return;
      t1 = (b.z0 - oz) * iz; t2 = (b.z1 - oz) * iz;
      let sz; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; sz = 1; } else sz = -1;
      if (t1 > tmin) { tmin = t1; ax = 2; sg = sz; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax || tmin < 0 || tmin >= best) return;
      best = tmin; bax = ax; bsg = sg; bb = b;
    };
    for (let i = 0; i < dyn.length; i++) test(dyn[i]); // aufgestellte Schutzschilde
    const G = grid;
    if (!G) for (let i = 0; i < boxes.length; i++) test(boxes[i]);
    else {
      let tA = 0, tB = best;
      if (Math.abs(dx) < 1e-9) { if (ox < G.x0 || ox > G.x1) tB = -1; } else { let a = (G.x0 - ox) * ix, b = (G.x1 - ox) * ix; if (a > b) { const s = a; a = b; b = s; } if (a > tA) tA = a; if (b < tB) tB = b; }
      if (Math.abs(dz) < 1e-9) { if (oz < G.z0 || oz > G.z1) tB = -1; } else { let a = (G.z0 - oz) * iz, b = (G.z1 - oz) * iz; if (a > b) { const s = a; a = b; b = s; } if (a > tA) tA = a; if (b < tB) tB = b; }
      if (tA <= tB) {
        const sid = ++G.sid, cs = G.cs;
        let cx = Math.min(G.nx - 1, Math.max(0, Math.floor((ox + dx * tA - G.x0) / cs))), cz = Math.min(G.nz - 1, Math.max(0, Math.floor((oz + dz * tA - G.z0) / cs)));
        const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
        let tmx = Math.abs(dx) < 1e-9 ? Infinity : (G.x0 + (cx + (dx > 0 ? 1 : 0)) * cs - ox) * ix;
        let tmz = Math.abs(dz) < 1e-9 ? Infinity : (G.z0 + (cz + (dz > 0 ? 1 : 0)) * cs - oz) * iz;
        const tdx = Math.abs(dx) < 1e-9 ? Infinity : cs * Math.abs(ix), tdz = Math.abs(dz) < 1e-9 ? Infinity : cs * Math.abs(iz);
        for (;;) {
          const c = G.cells[cz * G.nx + cx];
          for (let k = 0; k < c.length; k++) { const i = c[k]; if (G.stamp[i] === sid) continue; G.stamp[i] = sid; test(boxes[i]); }
          const tn = Math.min(tmx, tmz);
          if (tn > best || tn > tB) break;
          if (tmx < tmz) { cx += sx; tmx += tdx; if (cx < 0 || cx >= G.nx) break; } else { cz += sz; tmz += tdz; if (cz < 0 || cz >= G.nz) break; }
        }
      }
    }
    if (terr) { const tt = rayTerrain(ox, oy, oz, dx, dy, dz, best); if (tt >= 0 && tt < best) { best = tt; bax = 1; bsg = 1; bb = null; } }
    let rg = null;
    for (const v of rigs) if (!v.dead) { const q = rigRay(v, ox, oy, oz, dx, dy, dz, best); if (q) { rg = q; best = q.t; } }
    if (rg) return rg;
    return bax < 0 ? null : { t: best, ax: bax, sg: bsg, b: bb };
  }
  function rayAABB(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
    let tmin = -Infinity, tmax = Infinity, t1, t2;
    dx = dx || 1e-9; dy = dy || 1e-9; dz = dz || 1e-9;
    t1 = (x0 - ox) / dx; t2 = (x1 - ox) / dx; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    t1 = (y0 - oy) / dy; t2 = (y1 - oy) / dy; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    t1 = (z0 - oz) / dz; t2 = (z1 - oz) / dz; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax || tmax < 0) return -1;
    return tmin < 0 ? 0 : tmin;
  }
  // Strahl gegen Spieler-Hitboxen. p = Fußposition. Liefert {t, zone} (0 Kopf, 1 Körper, 2 Beine) oder null.
  function rayPlayer(ox, oy, oz, dx, dy, dz, p, crouch) {
    const h = crouch ? PLAYER.HC : PLAYER.H, legTop = crouch ? 0.5 : 0.78, headBot = h - 0.34;
    let best = null;
    let t = rayAABB(ox, oy, oz, dx, dy, dz, p[0] - 0.17, p[1] + headBot, p[2] - 0.17, p[0] + 0.17, p[1] + h, p[2] + 0.17);
    if (t >= 0) best = { t: t, zone: 0 };
    t = rayAABB(ox, oy, oz, dx, dy, dz, p[0] - 0.3, p[1] + legTop, p[2] - 0.3, p[0] + 0.3, p[1] + headBot, p[2] + 0.3);
    if (t >= 0 && (!best || t < best.t - 0.05)) best = { t: t, zone: 1 };
    t = rayAABB(ox, oy, oz, dx, dy, dz, p[0] - 0.25, p[1], p[2] - 0.25, p[0] + 0.25, p[1] + legTop, p[2] + 0.25);
    if (t >= 0 && (!best || t < best.t - 0.05)) best = { t: t, zone: 2 };
    return best;
  }
  // Strahl gegen ein Fahrzeug (gedrehter Kasten, nur Gierwinkel). v = { k, p, yaw }. Liefert t oder -1.
  function rayVeh(ox, oy, oz, dx, dy, dz, v) {
    const T = VEH[v.k], c = Math.cos(v.yaw), s = Math.sin(v.yaw), rx = ox - v.p[0], rz = oz - v.p[2];
    if (T.hit) return rayAABB(ox, oy, oz, dx, dy, dz, v.p[0] - T.hit[0], v.p[1], v.p[2] - T.hit[0], v.p[0] + T.hit[0], v.p[1] + T.hit[1], v.p[2] + T.hit[0]);
    if (T.fixed || T.fly) return -1; // der Osprey wird über seine Kästen getroffen (rayBoxes)
    const lx = rx * c - rz * s, lz = rx * s + rz * c, ldx = dx * c - dz * s, ldz = dx * s + dz * c;
    return rayAABB(lx, oy - v.p[1], lz, ldx, dy, ldz, -VHALF, 0.05, T.len[0], VHALF, VTOP, T.len[1]);
  }
  // Strahl gegen abgelegte Claymores und Minen (anschussfähig). Liefert t oder -1.
  function rayGad(ox, oy, oz, dx, dy, dz, g) {
    if (!g || (g.k !== 'mine' && g.k !== 'claymore')) return -1;
    const r = g.k === 'mine' ? 0.25 : 0.23, h = g.k === 'mine' ? 0.22 : 0.36;
    return rayAABB(ox, oy, oz, dx, dy, dz, g.p[0] - r, g.p[1], g.p[2] - r, g.p[0] + r, g.p[1] + h, g.p[2] + r);
  }
  // Punkt im Fahrzeugraum -> Welt (mit Neigung): v = { p, yaw, pitch, roll }
  function vehMat(v, x, y, z) {
    if (v.par && v.po) { const g = OSPREY.gun[v.gi], c = Math.cos(g[3]), s = Math.sin(g[3]); return vehMat(v.po, g[0] + x * c + z * s, g[1] + y, g[2] - x * s + z * c); }
    const cr = Math.cos(v.roll || 0), sr = Math.sin(v.roll || 0), cp = Math.cos(v.pitch || 0), sp = Math.sin(v.pitch || 0), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
    let X = x * cr - y * sr, Y = x * sr + y * cr, Z = z;            // rollen (um z)
    const Y2 = Y * cp - Z * sp, Z2 = Y * sp + Z * cp; Y = Y2; Z = Z2; // nicken (um x)
    return [v.p[0] + X * cy + Z * sy, v.p[1] + Y, v.p[2] - X * sy + Z * cy];
  }

  // ------------------------------------------------------- Flugphysik des Ospreys
  // Läuft beim Piloten (Browser) und, solange niemand am Steuer sitzt, beim Host (Autopilot: schwebt bzw. kreist weiter).
  // v: { p, yaw, pitch, roll, vel, tilt (0 = Rotoren senkrecht, 1 = Flugzeug), plane (Ziel), rpm, gnd, thr (Tempo als Flugzeug) }
  // I: { on, fwd, turn (+ = links), side (+ = rechts), up } je -1..1. Rückgabe: Schaden in diesem Schritt (Lebenspunkte).
  const FLY = { HOV: 17, BACK: 7, SIDE: 8, CLIMB: 7, SINK: 6, MIN: 24, MAX: 50, TILT: 3.6, BANK: 0.78, CEIL: 110, EDGE: 34 };
  function flyGround(x, y, z) { // fester Boden oder Wasser unter einem Punkt (ohne die Ospreys selbst)
    const r = rayBoxes(x, y, z, 0, -1, 0, 260), g = r ? y - r.t : -1e9, sea = MAP.flug ? MAP.flug.sea : -1e9;
    return g < sea ? { y: sea, sea: true } : { y: g, sea: false };
  }
  function flyStep(v, I, dt) {
    const F = FLY, keep = rigs; rigs = []; noRand = true;
    try {
      const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), cl = (x, a, b) => x < a ? a : x > b ? b : x;
      let hurt = 0;
      const at = (x, y, z) => vehMat(v, x, y, z);
      let gy = -1e9, sea = false; // höchster Punkt unter Bugrad und Hauptfahrwerk
      for (const [x, z] of [[0, -7.3], [1.9, 1.95], [-1.9, 1.95]]) { const q = at(x, 0, z), g = flyGround(q[0], v.p[1] + 2.6, q[2]); if (g.y > gy) { gy = g.y; sea = g.sea; } }
      const agl = v.agl = Math.max(0, v.p[1] - gy); v.overSea = sea;
      v.rpm = cl(v.rpm + (I.on ? dt / 2.4 : v.gnd ? -dt / 6 : 0), 0, 1);
      if (v.gnd) {
        v.plane = 0; v.tilt = cl(v.tilt - dt / F.TILT, 0, 1);
        v.vel = [0, 0, 0]; v.pitch += (0 - v.pitch) * Math.min(1, dt * 5); v.roll += (0 - v.roll) * Math.min(1, dt * 5); v.p[1] = gy; v.spd = 0; v.yr = 0;
        if (I.on && I.up > 0.15 && v.rpm > 0.95) { v.gnd = 0; v.vel[1] = 1.2; v.p[1] += 0.03; }
        return 0;
      }
      if (v.plane && agl < 5 && v.tilt < 0.25) v.plane = 0; // dicht am Boden bleiben die Rotoren oben, sonst schlagen die Blätter auf
      const wasT = v.tilt; v.tilt = cl(v.tilt + (v.plane ? dt : -dt) / F.TILT, 0, 1);
      if (wasT === 0 && v.tilt > 0) v.thr = 34;
      const k = sm(v.tilt), fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
      let turn = cl(I.turn || 0, -1, 1), up = cl(I.up || 0, -1, 1);
      // Rand des Übungsgebiets: als Flugzeug dreht der Osprey selbst um, im Schwebeflug wird er sanft gehalten
      const ox = MAP.HX - F.EDGE, oz = MAP.HZ - F.EDGE; v.edge = Math.abs(v.p[0]) > ox || Math.abs(v.p[2]) > oz ? 1 : 0;
      if (v.edge && k > 0.4) { // wie weit über den Rand hinaus, desto enger
        const want = Math.atan2(v.p[0], v.p[2]); let d = (want - v.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) > 0.5) turn = d > 0 ? 1 : -1; }
      v.thr = cl((v.thr || 34) + (I.fwd || 0) * 13 * dt * k, F.MIN, F.MAX);
      const hovF = (I.fwd || 0) * ((I.fwd || 0) > 0 ? F.HOV : F.BACK), sF = hovF + (v.thr - hovF) * k, sS = (I.side || 0) * F.SIDE * (1 - k);
      let vy = up > 0 ? up * (F.CLIMB + 5 * k) : up * (F.SINK + 6 * k);
      if (k < 0.5) vy = Math.max(vy, -(0.9 + agl * 0.42));             // Bodennähe: sanft aufsetzen
      if (k < 0.5 && sea) vy = Math.max(vy, (3 - agl) * 1.5);          // über Wasser nicht tiefer als drei Meter
      if (v.p[1] > F.CEIL - 8) vy = Math.min(vy, (F.CEIL - v.p[1]) * 0.6);
      const spF = v.vel[0] * fx + v.vel[2] * fz, hs = Math.hypot(v.vel[0], v.vel[2]);
      const bank = turn * (v.edge ? 0.95 : F.BANK) * k; v.bk = (v.bk || 0) + (bank - (v.bk || 0)) * Math.min(1, dt * 2.6);
      const yrT = turn * 0.95 * (1 - k) + Math.tan(v.bk) * 9.8 / Math.max(18, hs) * 1.9 * k;
      v.yr = (v.yr || 0) + (yrT - (v.yr || 0)) * Math.min(1, dt * 3.5); v.yaw += v.yr * dt;
      const want = [fx * sF + rx * sS, 0, fz * sF + rz * sS];
      if (k <= 0.4) { if (v.p[0] > ox) want[0] = Math.min(want[0], (MAP.HX - 10 - v.p[0]) * 0.5); if (v.p[0] < -ox) want[0] = Math.max(want[0], (-MAP.HX + 10 - v.p[0]) * 0.5); if (v.p[2] > oz) want[2] = Math.min(want[2], (MAP.HZ - 10 - v.p[2]) * 0.5); if (v.p[2] < -oz) want[2] = Math.max(want[2], (-MAP.HZ + 10 - v.p[2]) * 0.5); }
      let ax = (want[0] - v.vel[0]) * (1.1 + 2.2 * k), az = (want[2] - v.vel[2]) * (1.1 + 2.2 * k); const al = Math.hypot(ax, az), am = 6 + 20 * k; if (al > am) { ax *= am / al; az *= am / al; }
      v.vel[0] += ax * dt; v.vel[2] += az * dt; v.vel[1] += cl((vy - v.vel[1]) * 2.4, -9, 9) * dt;
      // sichtbare Lage: im Schwebeflug neigt sich der Rumpf zur Beschleunigung, als Flugzeug folgt er der Flugbahn
      const aF = ax * fx + az * fz, aR = ax * rx + az * rz;
      const pT = cl(-aF * 0.045 - spF * 0.004, -0.26, 0.26) * (1 - k) + (Math.atan2(v.vel[1], Math.max(14, hs)) * 0.9 + 0.035) * k, rT = cl(-aR * 0.05 + v.yr * 0.06, -0.25, 0.25) * (1 - k) + v.bk * k;
      v.pitch += (pT - v.pitch) * Math.min(1, dt * 2.8); v.roll += (rT - v.roll) * Math.min(1, dt * 3.2);
      const old = v.p.slice();
      for (let i = 0; i < 3; i++) v.p[i] += v.vel[i] * dt;
      v.p[0] = cl(v.p[0], -MAP.HX - 70, MAP.HX + 70); v.p[2] = cl(v.p[2], -MAP.HZ - 70, MAP.HZ + 70); v.spd = spF;
      // Aufsetzen oder Aufschlag
      if (v.p[1] <= gy + (k > 0.3 ? 1.6 : 0)) {
        const sp = Math.hypot(v.vel[0], v.vel[1], v.vel[2]);
        if (k > 0.3 || sea || hs > 11 || v.vel[1] < -6.5) { hurt += sea ? 220 : Math.max(0, sp - 5) * 52; v.p[1] = gy + 1.8; v.vel = [v.vel[0] * 0.5, 3.5, v.vel[2] * 0.5]; v.plane = 0; }
        else { v.p[1] = gy; if (hs < 4) { v.gnd = 1; v.vel = [0, 0, 0]; } else { v.vel[1] = 0; v.vel[0] *= 1 - Math.min(1, 2.5 * dt); v.vel[2] *= 1 - Math.min(1, 2.5 * dt); } }
      }
      // Rumpf, Gondeln und Rotorkreise gegen Gebäude, Bäume und Hänge
      const R = v.tilt > 0.5 ? [[7.1, 4.3, -6, 0.5], [-7.1, 4.3, -6, 0.5], [7.1, 9, -2, 0.4], [-7.1, 9, -2, 0.4], [12, 4.3, -2, 0.4], [-12, 4.3, -2, 0.4]] : [[12, 7, 0, 0.3], [-12, 7, 0, 0.3], [7.1, 7, -5.4, 0.3], [-7.1, 7, -5.4, 0.3], [7.1, 7, 5.4, 0.3], [-7.1, 7, 5.4, 0.3], [7.1, 2.6, 0, 0.7], [-7.1, 2.6, 0, 0.7]];
      const P = R.concat([[0, 1.9, -7.6, 0.8], [0, 2.4, -3, 1.2], [0, 2.4, 1.5, 1.3], [0, 3.2, 9, 0.8], [2.7, 4.6, 9.6, 0.5], [-2.7, 4.6, 9.6, 0.5]]), hits = () => P.some(([x, y, z, r]) => { const q = at(x, y, z); return pointSolid(q[0], q[1], q[2], r); });
      if (hits()) {
        const np = v.p; v.p = old; const before = hits(); v.p = np;
        if (!before) { const sp = Math.hypot(v.vel[0], v.vel[1], v.vel[2]); if (sp > 2) hurt += Math.pow(sp - 2, 1.35) * 22; v.p = old; v.vel = v.vel.map(q => -q * 0.35); v.vel[1] = Math.max(v.vel[1], 0.8); }
        else v.p[1] += 1.5 * dt; // steckt fest: langsam nach oben freikommen
      }
      return hurt;
    } finally { rigs = keep; noRand = false; }
  }
  // Übungsziele: halbe Maße [x, Höhe, z], Lebenspunkte
  const TARGETS = { truck: { n: 'Lastwagen', hp: 260, s: [1.35, 2.9, 3.0] }, pickup: { n: 'Geländewagen', hp: 170, s: [1.15, 1.85, 2.6] }, boot: { n: 'Schnellboot', hp: 260, s: [1.3, 2.2, 3.6] }, tank: { n: 'Treibstofflager', hp: 200, s: [1.6, 2.4, 1.6] }, puppe: { n: 'Zielscheibe', hp: 40, s: [0.55, 2.0, 0.3] } };
  function rayTarget(ox, oy, oz, dx, dy, dz, g) { // g = { k, p, yaw }
    const s = TARGETS[g.k].s, c = Math.cos(g.yaw), n = Math.sin(g.yaw), rx = ox - g.p[0], rz = oz - g.p[2];
    return rayAABB(rx * c - rz * n, oy - g.p[1], rx * n + rz * c, dx * c - dz * n, dy, dx * n + dz * c, -s[0], 0, -s[2], s[0], s[1], s[2]);
  }
  function losClear(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 0.01) return true;
    return !rayBoxes(a[0], a[1], a[2], dx / d || 1e-9, dy / d || 1e-9, dz / d || 1e-9, d - 0.05);
  }
  // ---- Durchschuss (Wallbang): Kugeln gehen durch dünne Wände, Kisten und Autos, verlieren dabei Schaden.
  // Wirksame Dicke = Weg durch das Material / Faktor (Holz und Glas sind leicht, Beton und Stein schwer).
  // Liefert { t: wo die Kugel stoppt (oder maxT), walls: [[Eintritt, Austritt], ...], mul: Schadensfaktor, hit: Strahltreffer am Stopp oder null }.
  const PEN_MAT = { 7: 2.8, 9: 3, 8: 0.8, 2: 1, 14: 1, 0: 1, 3: 0.65, 4: 0.55, 10: 0.45, 11: 1.2, 13: 1.5, 6: 0.8 };
  function boxExit(b, ox, oy, oz, dx, dy, dz) {
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    return Math.min(Math.max((b.x0 - ox) * ix, (b.x1 - ox) * ix), Math.max((b.y0 - oy) * iy, (b.y1 - oy) * iy), Math.max((b.z0 - oz) * iz, (b.z1 - oz) * iz));
  }
  function penTrace(ox, oy, oz, dx, dy, dz, maxT, pen) {
    const walls = []; let start = 0, mul = 1;
    for (;;) {
      const h = rayBoxes(ox + dx * start, oy + dy * start, oz + dz * start, dx, dy, dz, maxT - start);
      if (!h) return { t: maxT, walls, mul, hit: null };
      const t0 = start + h.t;
      if (!pen || !h.b || h.b.inv || h.b.nopen || walls.length >= 2) return { t: t0, walls, mul, hit: h };
      let t1 = t0, eff = 0, cur = h.b, ok = true;
      for (let k = 0; k < 5 && cur; k++) { // zusammenhängende Kästen gelten als eine Wand
        const ex = Math.max(t1, boxExit(cur, ox, oy, oz, dx, dy, dz));
        eff += (ex - t1) / (PEN_MAT[cur.m] || 1); t1 = ex;
        if (eff > pen) { ok = false; break; }
        const h2 = rayBoxes(ox + dx * (t1 + 0.003), oy + dy * (t1 + 0.003), oz + dz * (t1 + 0.003), dx, dy, dz, 0.06);
        if (!h2) cur = null;
        else if (!h2.b || h2.b.inv || h2.b.nopen) { ok = false; break; }
        else { cur = h2.b; t1 += 0.003 + h2.t; }
      }
      if (!ok || cur || t1 >= maxT) return { t: t0, walls, mul, hit: h };
      if (terr && oy + dy * t1 < terrainH(ox + dx * t1, oz + dz * t1)) return { t: t0, walls, mul, hit: h };
      mul *= 0.15 + 0.8 * (1 - eff / pen);
      walls.push([t0, t1]); start = t1 + 0.005;
    }
  }
  function segSphere(a, b, c, r) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const l2 = dx * dx + dy * dy + dz * dz;
    let t = l2 > 0 ? ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy + (c[2] - a[2]) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a[0] + dx * t - c[0], py = a[1] + dy * t - c[1], pz = a[2] + dz * t - c[2];
    return px * px + py * py + pz * pz < r * r;
  }
  function collide(x, y, z, h, r) {
    r = r || PLAYER.R;
    let res = null;
    const f = b => {
      if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y + h > b.y0 && y < b.y1) {
        if (!res) res = { top: b.y1, bot: b.y0, box: b };
        else { if (b.y1 > res.top) res.top = b.y1; if (b.y0 < res.bot) res.bot = b.y0; }
      }
    };
    nearBoxes(x - r, z - r, x + r, z + r, f);
    for (let i = 0; i < dyn.length; i++) f(dyn[i]);
    for (const v of rigs) if (!v.dead) rigCollide(v, x, y, z, h, r, (top, bot, b) => { if (!res) res = { top, bot, box: b }; else { if (top > res.top) res.top = top; if (bot < res.bot) res.bot = bot; } res.rig = v.id; });
    if (terr) {
      const th = terrainTop(x, z, r);
      if (y < th - 0.001) { if (!res) res = { top: th, bot: -1e9, terr: true }; else if (th > res.top) res.top = th; }
    }
    return res;
  }
  function pointSolid(x, y, z, r) {
    for (let i = 0; i < dyn.length; i++) { const b = dyn[i]; if (x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r < b.y1 && z + r > b.z0 && z - r < b.z1) return true; }
    for (const v of rigs) if (!v.dead) { let hit = false; rigCollide(v, x, y - r, z, 2 * r, r, () => { hit = true; }); if (hit) return true; }
    if (nearBoxes(x - r, z - r, x + r, z + r, b => x + r > b.x0 && x - r < b.x1 && y + r > b.y0 && y - r < b.y1 && z + r > b.z0 && z - r < b.z1 && !(noRand && b.rand))) return true;
    return !!terr && y - r < terrainH(x, z);
  }
  // Granate (oder anderes Kleinteil) einen Schritt simulieren; deterministisch für Server und Client
  function stepNade(g, dt, R) {
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps, p = g.p, v = g.v;
    R = R || 0.09;
    for (let s = 0; s < steps; s++) {
      v[1] -= 16 * h;
      for (let a = 0; a < 3; a++) {
        const old = p[a];
        p[a] += v[a] * h;
        if (pointSolid(p[0], p[1], p[2], R)) {
          p[a] = old;
          const sp = Math.abs(v[a]);
          v[a] = -v[a] * 0.42;
          const o1 = (a + 1) % 3, o2 = (a + 2) % 3;
          v[o1] *= 0.82; v[o2] *= 0.82;
          if (a === 1 && sp < 1.2) { v[1] = 0; v[0] *= 0.9; v[2] *= 0.9; }
          g.bounced = sp > 1.5 ? (g.bounced || 0) + 1 : g.bounced;
        }
      }
    }
  }
  function falloff(w, dist, rangeMul) {
    const m = rangeMul || 1, fs = w.fs * m, fe = w.fe * m;
    if (dist <= fs) return 1;
    if (dist >= fe) return w.fmin;
    return 1 - (1 - w.fmin) * (dist - fs) / (fe - fs);
  }
  function zoneMult(w, zone) { return zone === 0 ? w.head : ZONE_MULT[zone] || 1; }

  setMap('stadt');

  return {
    RARITY, FINISHES, rollSkin, skinInfo, TEAMS, ARROW_G, ARROWS, ARROW_KEYS, APICK_MS, terrainH, TOOLS, TOOL_KEYS, toolOf, GAD, VEH, VHALF, VTOP, rayVeh, rayGad, vehMat, STREAKS, STREAK_BY, streakMult, KS,
    ZTYPES, TURRETS, ZSHOP,
    ZPOW, ZBOX, WEAPONS, LADDER, PRIMARY, SECONDARY, CLASS_NAME, ATT, ATT_SLOTS, ATT_SLOT_NAME, NADES, PLAYER, MODES, MAPS, MAT, MAP,
    OSPREY, FLY, LUFT, gunFoot, flyStep, flyGround, setRigs, rigLocal, rigRot, rigInside, TARGETS, rayTarget,
    compat, stats, sanitizeLoadout, randomLoadout, slotWeapon, setMap, groundAt,
    rayBoxes, rayPlayer, losClear, segSphere, collide, pointSolid, stepNade, falloff, zoneMult,
    SD, DUEL, SDSHOP, shieldBox, dynSet, dynDel, dynClear, penTrace, seeded, VERSION, CQB_LEVELS, ACHIEVEMENTS
  };
});
