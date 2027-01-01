/* BLOCKFEUER – Spiellogik des Hosts (autoritativ: Treffer, Leben, Stufen, Bots, Runden)
   Läuft im Node-Server (server.js) und – für GitHub Pages – direkt im Browser des Hosts.
   Verbindungen sind einfache Objekte: { open, player, send(obj), sendText(str), kill() } */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./shared.js'));
  else root.GameHost = factory(root.Shared);
})(typeof self !== 'undefined' ? self : this, function (S) {
'use strict';
const { WEAPONS, LADDER, NADES, PLAYER, MAP } = S;
const TICK = 30, MAX_PLAYERS = 12, MAX_BOTS = 8;
const RESPAWN_MS = 2500, PROTECT_MS = 1800, ROUND_END_MS = 9000, ITEM_RESPAWN_MS = 20000;
const FINAL = LADDER.length - 1;

function create(opts) {
  opts = opts || {};
  const log = opts.log || (() => { });
  let mapId = S.MAPS[opts.map] ? opts.map : 'stadt';
  let mode = S.MODES[opts.mode] ? opts.mode : 'gungame';
  if (S.MODES[mode].map) mapId = S.MODES[mode].map;
  else if (S.MAPS[mapId].hidden && !S.MODES[mode].practice) mapId = 'stadt';
  S.setMap(mapId);
  const players = new Map();
  let nextId = 1, nextNadeId = 1;
  // Ablauf: 'lobby' (Einstellungen, Warten) -> 'play' -> 'end' (Siegerbildschirm) -> zurück in die Lobby
let state = (opts.lobby === false || S.MODES[mode].practice) ? 'play' : 'lobby', roundEndsAt = 0;
let leaderId = 0; // wer die Lobby steuert: der erste Mensch (beim Browser-Host also der Host selbst)
  // Wiederverbinden: wer kurz die Verbindung verliert, bekommt in derselben Runde seinen Stand zurück (Schlüssel = rid des Browsers)
  const gone = new Map(); let roundNo = 1;
  const RID_OK = /^[a-z0-9]{6,24}$/, KEEP_MS = 180000;
  let nades = [], smokes = [], items = [], apicks = [], fires = [];
  let botSkill = Math.max(0, Math.min(2, opts.botSkill === undefined ? 1 : +opts.botSkill | 0));
  const BOT_NAMES = ['Bot Alfred', 'Bot Berta', 'Bot Clemens', 'Bot Dora', 'Bot Emil', 'Bot Frieda', 'Bot Gustl', 'Bot Hansi'];
  const LUFT_NAMES = 'Ida Jakob Klara Ludwig Mina Norbert Olga Paul Resi Sepp Anton Bruno Cilli Detlef Erna Fritz Greta Heinz Ilse Jupp Kurt Lotte Max Nele Otto Pia Rudi Susi Theo Uschi Vera Willi Adele Benno Carla Dieter Edith Franz Gisela Horst Inge Karl'.split(' ').map(n => 'Bot ' + n); // zusätzlich für die 40 Plätze im Luftangriff
  const SKILLS = [{ err: 0.13, react: 1000, burst: 4 }, { err: 0.085, react: 680, burst: 6 }, { err: 0.05, react: 430, burst: 9 }];
  const DM_LIMIT = S.MODES.dm.limit, CTP_LIMIT = S.MODES.ctp.limit, KPL = S.MODES.gungame.kpl;
  const teamMode = () => !!S.MODES[mode].teams;
  const zMode = () => mode === 'zombies', luft = () => mode === 'luft';
  const coop = () => !!S.MODES[mode].coop; // gemeinsame Modi: keine Bots, kein Eigenbeschuss
const mate = (a, b) => a && b && a !== b && ((teamMode() && a.team === b.team) || coop());
  // Eroberungspunkt: owner/cap = Team (-1 = keins), prog 0..1, Punkte je Team
  // Eroberungspunkte (eine Karte kann mehrere haben): je Punkt Besitzer, erobernes Team, Fortschritt, Spieler im Ring
  let cp = { pts: [], score: [0, 0] };
  function resetCP() { cp = { pts: MAP.points.map(() => ({ owner: -1, cap: -1, prog: 0, n: [0, 0] })), score: [0, 0] }; }
  resetCP();
  const cpLimit = () => MAP.cpLimit || CTP_LIMIT;
  function teamCount(tm) { let n = 0; for (const p of players.values()) if (p.team === tm) n++; return n; }
  function pickTeam() { return teamCount(0) <= teamCount(1) ? 0 : 1; }
  function setTeams() { // nach Moduswechsel ausgleichen: abwechselnd Menschen, dann Bots
    const list = [...players.values()].sort((a, b) => (a.bot - b.bot) || (a.id - b.id));
    list.forEach((p, i) => { p.team = i % 2; p.hue = teamMode() ? S.TEAMS[p.team].hue : (p.id * 137) % 360; });
    broadcast({ t: 'teams', l: list.map(p => [p.id, p.team, p.hue]) });
  }

  const now = () => Date.now();
  const rnd = (a, b) => a + Math.random() * (b - a);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  const num = v => typeof v === 'number' && isFinite(v);
  const vec = v => Array.isArray(v) && v.length === 3 && num(v[0]) && num(v[1]) && num(v[2]);
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const humans = () => { let n = 0; for (const p of players.values()) if (!p.bot) n++; return n; };
  const bots = () => [...players.values()].filter(p => p.bot);
  const weaponOf = (p, slot) => S.slotWeapon(mode, p.lvl, p.lo, slot, p.jugg);
  function resetItems() {
    items = S.MODES[mode] && S.MODES[mode].rounds ? [] : MAP.items.map((p, i) => ({ id: i, p, on: true, backAt: 0 })); // Rundenmodi: keine Medipacks
    // Spezialpfeile: nur im Bogenmodus, Sorte wird bei jedem Erscheinen neu ausgelost
    apicks = S.MODES[mode] && S.MODES[mode].arch ? (MAP.apick || []).map((p, i) => ({ id: i, p, k: S.ARROW_KEYS[i % S.ARROW_KEYS.length], on: true, backAt: 0 })) : [];
    fires = [];
  }
  const apkList = () => apicks.map(a => a.on ? a.k : '');
  resetItems();

  let snapSeq = 0;
  function broadcast(obj, except) {
    const txt = JSON.stringify(obj);
    for (const p of players.values()) if (p.conn && p !== except) p.conn.sendText(txt);
  }
  function broadcastFast(obj, except) {
    const txt = JSON.stringify(obj);
    for (const p of players.values()) if (p.conn && p !== except) (p.conn.sendFast ? p.conn.sendFast(txt) : p.conn.sendText(txt));
  }
  function info(p) { return { id: p.id, name: p.name, lvl: p.lvl, prog: p.prog, kills: p.kills, deaths: p.deaths, alive: p.alive, bot: p.bot, hue: p.hue, team: p.team, ping: p.ping, lo: p.lo }; }

  function makePlayer(name, conn, bot) {
    const p = {
      id: nextId++, name, conn, bot: !!bot, p: [0, 0, 0], yaw: 0, pitch: 0, fl: 0, slot: 0,
      hp: 100, alive: false, ready: !!bot, lvl: 0, prog: 0, team: 0, kills: 0, deaths: 0, respawnAt: 0, lastShot: {}, lastNade: 0,
      hist: [], protUntil: 0, ping: 0, nades: { he: 1, flash: 1, smoke: 1 }, ai: null,
      lo: bot ? S.randomLoadout() : S.sanitizeLoadout(null), loNext: null, money: S.SD.money0, rw: 0
    };
    p.team = pickTeam();
    p.hue = teamMode() ? S.TEAMS[p.team].hue : (p.id * 137) % 360;
    players.set(p.id, p);
    return p;
  }
  function uniqueName(name) {
    const taken = new Set([...players.values()].map(p => p.name));
    if (!taken.has(name)) return name;
    for (let i = 2; i < 99; i++) if (!taken.has(name + ' ' + i)) return name + ' ' + i;
    return name + ' ' + nextId;
  }
  function spawnPlayer(p) {
    // Spawnpunkt mit größtem Abstand zu lebenden Gegnern (zufällig unter den besten drei)
    // Team-Modus: Blau startet im Osten, Rot im Westen, nie direkt am Punkt
    const P = MAP.points[0];
    let pool;
    if (roundMode()) pool = sdMode() ? sideSpawns(p.team === RD.att) : MAP.spawns.filter(s => s.tag !== 'b0' && s.tag !== 'b1').concat(MAP.spawns.filter(s => s.tag === 'b0' || s.tag === 'b1'));
    else if (luft()) pool = luftSpawns(p);
    else if (teamMode() && MAP.points.length > 1) { // mehrere Punkte: eigene Basis oder eigene, nicht umkämpfte Punkte
      pool = MAP.spawns.filter(s => s.tag === 'b' + p.team || (typeof s.tag === 'number' && cp.pts[s.tag] && cp.pts[s.tag].owner === p.team && !cp.pts[s.tag].n[1 - p.team]));
      if (!pool.length) pool = MAP.spawns.filter(s => s.tag === 'b' + p.team);
    } else if (teamMode()) pool = MAP.spawns.filter(s => ((s[0] + s[2] * 0.01 >= 0) ? 0 : 1) === p.team && (!P || Math.hypot(s[0] - P[0], s[2] - P[2]) > P[3] + 3));
    else pool = MAP.spawns;
    if (!pool.length) pool = MAP.spawns;
    const scored = pool.map(s => {
      let d = 999;
      // Rundenmodi: zu allen schon gespawnten Abstand halten (Team nicht stapeln, Duell weit auseinander)
      for (const q of players.values()) if (q !== p && q.alive && (roundMode() || !mate(q, p))) d = Math.min(d, Math.hypot(q.p[0] - s[0], q.p[2] - s[2]));
      return { s, d };
    }).sort((a, b) => b.d - a.d);
    const s = scored[Math.floor(Math.random() * Math.min(3, scored.length))].s;
    if (p.bot) p.lo = S.randomLoadout();
    else if (p.loNext) p.lo = p.loNext;
    p.p = [s[0], s[1], s[2]];
    p.yaw = luft() ? (p.team ? Math.PI : s.tag === 'a' ? (s[0] > -35 ? 1 : -1) * Math.PI / 2 : 0) : Math.atan2(s[0], s[2]); p.pitch = 0; p.fl = 0; p.slot = 0;
    p.hp = 100; p.maxHp = 100; p.jugg = false; p.missile = null; p.alive = true; p.ready = false; p.protUntil = now() + PROTECT_MS; p.hist = []; p.sa = null; p.sSeq = 0; p.tomaOut = 0;
    if (!zMode() || !p.zNades) p.nades = S.MODES[mode].arch ? { he: 0, flash: 0, smoke: 0 } : mode === 'cqb' ? { he: 2, flash: 2, smoke: 1 } : { he: 1, flash: 1, smoke: zMode() ? 0 : 1 };
    if (zMode()) p.zNades = true;
    const tk = S.toolOf(mode, p.lo); p.toolN = tk ? S.TOOLS[tk].count : 0; if (p.veh) leaveVeh(p); p.veh = null;
    if (roundMode()) { // Ausrüstung aus der Runde (gekauft bzw. Rundenwaffe), kein Spawnschutz – in der Kaufzeit gibt es ohnehin keinen Schaden
      const g = p.gear || (p.gear = rdGear());
      p.lo.zp = g.zp; p.lo.zs = g.zs || 'pistol'; p.lo.zt = g.zt; p.nades = Object.assign({}, g.nd); p.toolN = g.tn; p.armor = g.armor; p.kit = g.kit;
      p.protUntil = 0; p.bact = 0;
    }
    if (p.bot) resetAI(p);
    broadcast({ t: 'spawn', id: p.id, p: p.p.map(r2), yaw: r2(p.yaw), lvl: p.lvl, lo: p.lo, nd: p.nades, tn: p.toolN, ar: p.armor || 0 });
  }

  function applyDamage(victim, attacker, dmg, wkey, zone, from, kb, wb) {
    if (!victim.alive || state !== 'play' || dmg <= 0) return;
    if (mate(attacker, victim)) return;
    if (roundMode() && (RD.phase === 'buy' || RD.phase === 'prep')) return;
    const t = now();
    if (t < victim.protUntil) return;
    dmg = Math.round(dmg);
    if (victim.armor > 0) { const a = Math.min(victim.armor, Math.round(dmg * 0.5)); victim.armor -= a; dmg -= a; }
    victim.hp -= dmg;
    if (victim.conn) victim.conn.send(kb ? { t: 'dmg', hp: Math.max(0, victim.hp), ar: victim.armor || 0, from: attacker ? attacker.id : 0, fp: from, kb } : { t: 'dmg', hp: Math.max(0, victim.hp), ar: victim.armor || 0, from: attacker ? attacker.id : 0, fp: from });
    if (attacker && attacker.conn && attacker !== victim) attacker.conn.send({ t: 'hitc', id: victim.id, dmg, z: zone, kill: victim.hp <= 0 });
    if (victim.bot && attacker && attacker !== victim && victim.ai) { victim.ai.alert = attacker.id; victim.ai.alertUntil = t + 3000; }
    if (victim.hp <= 0) kill(victim, attacker, wkey, zone === 0, wb);
  }
  function kill(victim, attacker, wkey, hs, wb) {
    victim.alive = false; victim.deaths++; victim.hp = 0; victim.respawnAt = now() + RESPAWN_MS; victim.ready = victim.bot;
    const vStreak = victim.streak || 0, mul = S.streakMult(mode);
    if (victim.veh) leaveVeh(victim);
    if (luft()) { victim.ab = null; victim.respawnAt = now() + (victim.team ? 9000 : victim.bot ? 5000 : 3000); }
    victim.streak = 0; victim.jugg = false; victim.maxHp = 100; victim.missile = null; victim.sa = null; ksMsg(victim);
    const bounty = mul && attacker && attacker !== victim && vStreak >= 5 * mul;
    if (attacker && attacker !== victim && !STREAK_W[wkey] && !mate(attacker, victim)) addStreak(attacker);
    if (zMode()) { victim.respawnAt = Infinity; victim.ready = true; victim.armor = 0; }
    if (roundMode()) { // ein Leben pro Runde: Ausrüstung weg, Bombe fällt zu Boden
      victim.respawnAt = Infinity; victim.ready = true; victim.gear = null; victim.armor = 0; victim.bact = 0;
      const B = RD.bomb;
      dropBomb(victim);
      if (B && B.def === victim.id) { B.def = 0; B.defT = 0; }
      if (sdMode() && attacker && attacker !== victim && !mate(attacker, victim)) addMoney(attacker, SD.kill);
    }
    let win = false;
    if (attacker && attacker !== victim) {
      attacker.kills++;
      if (mode === 'gungame') {
        const fin = attacker.lvl >= FINAL;
        if (fin && wkey === LADDER[FINAL]) win = true; // letzte Stufe: Tomahawk-Kill (Hieb oder Wurf) gewinnt
        else if (wkey === 'knife') {
          if (!fin) { attacker.lvl++; attacker.prog = 0; }
          if (victim.lvl > 0) victim.lvl--;            // Messer-Kill klaut dem Opfer eine Stufe
          victim.prog = 0;
        } else if (!fin && ++attacker.prog >= KPL) { attacker.lvl++; attacker.prog = 0; }
      } else if (S.MODES[mode].ffa && S.MODES[mode].limit && attacker.kills >= S.MODES[mode].limit) win = true;
      if (attacker.alive && !roundMode()) {
        attacker.hp = Math.min(attacker.maxHp || 100, attacker.hp + 30 + (bounty ? KS.bounty : 0));
        if (attacker.conn) attacker.conn.send({ t: 'hp', hp: attacker.hp });
        if (attacker.bot) { const k = botKey(attacker); attacker.ai.mag = S.stats(k, attacker.lo.att[k]).mag; attacker.ai.reloadUntil = 0; }
      }
    } else if (attacker === victim) {                  // Selbstmord kostet eine Stufe bzw. einen Kill
      if (mode === 'gungame') { if (victim.prog > 0) victim.prog = 0; else if (victim.lvl > 0) victim.lvl--; } else victim.kills = Math.max(0, victim.kills - 1);
    }
    broadcast({
      t: 'kill', k: attacker ? attacker.id : 0, v: victim.id, w: wkey, hs: !!hs, wb: wb ? 1 : 0, kst: attacker ? attacker.streak || 0 : 0,
      kl: attacker ? attacker.lvl : 0, vl: victim.lvl, kp: attacker ? attacker.prog : 0, vp: victim.prog, kk: attacker ? attacker.kills : 0, vk: victim.kills, vd: victim.deaths
    });
    if (bounty) broadcast({ t: 'ks', ev: 'end', id: attacker.id, v: victim.id, n: vStreak });
    if (win) endRound(attacker);
  }
  function endRound(winner) {
    state = 'end'; roundEndsAt = now() + ROUND_END_MS;
    nades = [];
    const vo = voteOpts(); vote = vo ? { opts: vo, v: new Map() } : null;
    if (RD) RD.phase = 'off';
    if (typeof winner === 'number') { // Team-Sieg: jeder Mensch im Siegerteam bekommt ein Glückspaket
      broadcast({ t: 'win', id: 0, team: winner, name: 'Team ' + S.TEAMS[winner].n, ms: ROUND_END_MS, mode, score: sdMode() ? RD.score.slice() : cp.score.map(Math.floor), zones: luft() && AL ? cp.score[0] : undefined, vote: vo });
      log('Runde gewonnen von Team ' + S.TEAMS[winner].n);
      for (const p of players.values()) if (p.team === winner) openPack(p);
      return;
    }
    broadcast({ t: 'win', id: winner.id, name: winner.name, ms: ROUND_END_MS, mode, vote: vo, rw: mode === 'duel' ? [...players.values()].map(q => [q.id, q.rw || 0]) : undefined });
    log('Runde gewonnen von ' + winner.name);
    openPack(winner);
  }
  // Belohnung: Glückspaket mit zufälligem Waffen-Skin (nur für Menschen)
  function openPack(winner) {
    if (!winner.conn) return;
    const reel = [];
    for (let i = 0; i < 56; i++) reel.push(S.rollSkin());
    const win = 48, item = reel[win], info = S.skinInfo(item);
    winner.conn.send({ t: 'pack', reel, win, item });
    log('Glückspaket für ' + winner.name + ': ' + info.name + ' (' + info.rarity.n + ')');
    setTimeout(() => broadcast({ t: 'chat', id: 0, m: winner.name + ' hat ' + info.name + ' (' + info.rarity.n + ') aus dem Glückspaket gezogen!' }), 7500);
  }
  function resetRound() {
    roundNo++; gone.clear();
    state = 'play'; barrows = []; nades = []; smokes = []; drones = []; airs = []; hms = []; gads = []; resetVehicles();
    resetItems(); resetCP(); if (zMode()) zReset();
    vote = null; fires = []; S.dynClear();
    luftReset(); luftFill();
    if (roundMode()) { // Rundenmodi: alle spawnen gemeinsam zu Rundenbeginn
      for (const p of players.values()) { p.lvl = 0; p.prog = 0; p.kills = 0; p.deaths = 0; p.alive = false; p.ready = true; p.streak = 0; p.ks = []; p.jugg = false; p.maxHp = 100; p.missile = null; p.respawnAt = Infinity; }
      broadcast({ t: 'reset' });
      rdReset(); rdNewRound();
      return;
    }
    const back = [];
    for (const p of players.values()) {
      if (p.bot || p.alive || p.ready) back.push(p);
      p.lvl = 0; p.prog = 0; p.kills = 0; p.deaths = 0; p.alive = false; p.ready = p.bot; p.streak = 0; p.ks = []; p.jugg = false; p.maxHp = 100; p.missile = null;
      p.coins = 500; p.armor = 0; p.zOut = false; p.zNades = false; p.respawnAt = 0; if (p.lo) { p.lo.zp = null; p.lo.zs = 'pistol'; } if (p.loNext) { p.loNext.zp = null; p.loNext.zs = 'pistol'; }
    }
    broadcast({ t: 'reset' });
    broadcast({ t: 'apks', l: apkList() });
    for (const p of back) spawnPlayer(p);
    if (luft()) luftRoles(now(), true);
  }
  function lobbyMsg() { return { t: 'lobby', host: leaderId, map: mapId, mode, skill: botSkill, bots: bots().length, maxBots: MAX_BOTS, state }; }
function fixLeader() {
  const l = players.get(leaderId);
  if (l && !l.bot) return;
  const h = [...players.values()].find(p => !p.bot);
  leaderId = h ? h.id : 0;
}
function goLobby() {
  roundNo++; gone.clear();
  if (vote && vote.v.size) { // Kartenabstimmung: meiste Stimmen gewinnen (Gleichstand: Zufall)
    const c = vote.opts.map(() => 0); for (const i of vote.v.values()) c[i]++;
    const mx = Math.max(...c), best = vote.opts.filter((_, i) => c[i] === mx), nm = best[Math.floor(Math.random() * best.length)];
    if (nm && nm !== mapId && S.MAPS[nm]) { mapId = nm; S.setMap(mapId); buildGrid(); resetItems(); broadcast(cfgMsg()); broadcast({ t: 'chat', id: 0, m: 'Abstimmung: nächste Karte ist ' + S.MAPS[mapId].n }); }
  }
  vote = null; if (RD) RD.phase = 'off'; S.dynClear(); fires = [];
  state = 'lobby'; nades = []; smokes = []; drones = []; airs = []; hms = []; gads = []; resetVehicles(); resetCP(); zReset(); Z.phase = 'off';
  for (const p of players.values()) { p.alive = false; p.ready = p.bot; }
  while (bots().length > lobbyBots) removeBot();
  broadcast({ t: 'tolobby' });
  broadcast(lobbyMsg());
}
function cfgMsg() { return { t: 'cfg', map: mapId, mode, limit: mode === 'ctp' ? cpLimit() : mode === 'sd' ? SD.win : mode === 'duel' ? DUEL.win : S.MODES[mode].limit || DM_LIMIT, kpl: KPL }; }
// Kartenabstimmung am Spielende: aktuelle Karte + bis zu zwei andere, die zum Modus passen
let vote = null;
function voteOpts() {
  if (S.MODES[mode].map || S.MODES[mode].practice) return null;
  const MM = (S.MODES[mode].maps || Object.keys(S.MAPS).filter(k => !S.MAPS[k].hidden)).filter(k => k !== mapId);
  for (let i = MM.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = MM[i]; MM[i] = MM[j]; MM[j] = x; }
  return [mapId].concat(MM.slice(0, 2));
}

  // ------------------------------------------------------------ Nachrichten
  function onMessage(conn, m) {
    const pl = conn.player;
    if (!pl) {
      if (m.t !== 'join') return;
      const rid = typeof m.rid === 'string' && RID_OK.test(m.rid) ? m.rid : '';
      // dieselbe Person mit einer alten, noch hängenden Verbindung? -> alte zuerst entfernen (Stand wird gemerkt)
      if (rid) for (const q of [...players.values()]) if (q.rid === rid && q.conn && q.conn !== conn) { try { q.conn.kill(); } catch (e) { /* egal */ } onClose(q.conn); }
      if (players.size - bots().length >= (luft() ? 24 : MAX_PLAYERS)) { conn.send({ t: 'full' }); return conn.kill(); }
      // Unterschiedliche Spielversionen passen nicht zusammen (andere Karten, Modi, Nachrichten) -> mit Hinweis ablehnen
      if (m.v !== S.VERSION) { conn.send({ t: 'version', v: S.VERSION }); log('Beitritt abgelehnt: Version ' + (m.v || 'alt') + ' statt ' + S.VERSION); return conn.kill(); }
      const name = String(m.name || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 16) || 'Spieler';
      const p = makePlayer(uniqueName(name), conn, false);
      if (luft() && state !== 'lobby') { const n = [0, 0]; for (const q of players.values()) if (!q.bot && q !== p) n[q.team]++; p.team = n[0] <= n[1] ? 0 : 1; p.hue = S.TEAMS[p.team].hue; } // Bots füllen auf: Menschen gleichmäßig verteilen, der erste greift an
    if (!players.get(leaderId) || players.get(leaderId).bot) leaderId = p.id;
      p.lo = p.loNext = S.sanitizeLoadout(m.lo);
      p.rid = rid;
      const old = rid ? gone.get(rid) : null;
      if (old) { gone.delete(rid); if (old.round === roundNo && now() - old.at < KEEP_MS && state !== 'lobby') restore(p, old); }
      conn.player = p;
      if (luft() && state !== 'lobby') luftFill(); else while (players.size > MAX_PLAYERS && bots().length) removeBot();
      conn.send(Object.assign(cfgMsg(), {
        t: 'welcome', id: p.id, state, skill: botSkill, host: leaderId, v: S.VERSION, rj: roundMode() && state === 'play' && !!RD && rdCanJoin(),
        players: [...players.values()].map(info),
        pos: [...players.values()].filter(q => q.alive).map(q => [q.id, q.p[0], q.p[1], q.p[2], q.yaw]),
        items: items.map(i => i.on ? 1 : 0), apk: apkList(),
        smokes: smokes.map(s => ({ p: s.p, left: (s.until - now()) / 1000 })),
        gads: gads.map(g => ({ id: g.id, k: g.k, p: g.p, yaw: g.yaw, owner: g.owner, team: g.team }))
      }));
      broadcast({ t: 'join', p: info(p) }, p);
    if (state === 'lobby') setTeams();
    broadcast(lobbyMsg());
      if (old && zMode() && state !== 'lobby') conn.send({ t: 'coins', c: p.coins });
      if (roundMode() && state === 'play' && RD && rdCanJoin()) spawnPlayer(p);
      if (sdMode() && state === 'play') conn.send({ t: 'money', c: p.money || 0 });
      log('+ ' + p.name + (old ? ' ist wieder da' : ' ist beigetreten') + ' (' + humans() + ' Spieler, ' + bots().length + ' Bots)');
      return;
    }
    const t = now();
    switch (m.t) {
      case 's': {
        if (!pl.alive || !vec(m.p) || !num(m.y) || !num(m.x) || (pl.sw || 0) !== (m.sw || 0)) return; // sw: Lage von vor dem letzten Platztausch zählt nicht mehr
        // Reihenfolge-Prüfung (wichtig beim unzuverlässigen WebRTC-Schnellkanal: veraltete Pakete ignorieren)
        if (num(m.q)) { if (m.q <= (pl.sSeq || 0)) return; pl.sSeq = m.q; }
        if (roundMode() && (RD.phase === 'buy' || RD.phase === 'prep')) { pl.yaw = m.y; pl.pitch = Math.max(-1.6, Math.min(1.6, m.x)); pl.fl = m.f & 191; pl.slot = Math.max(0, Math.min(6, m.w | 0)); break; }
        // an Bord eines Ospreys zählt die Stelle im Fahrzeugraum, der Host setzt den Spieler damit an seine eigene Fahrzeuglage
        const cr = Array.isArray(m.ab) && m.ab.length === 4 && m.ab.every(num) ? vehs.find(q => q.id === m.ab[0] && q.vel && !q.dead) : null;
        pl.ab = cr && (pl.ab && pl.ab.v === cr.id || craftOf(pl) === cr || dist3(m.p, cr.p) < 40) && S.rigInside(m.ab.slice(1)) ? { v: cr.id, l: m.ab.slice(1) } : null;
        if (pl.ab) pl.p = S.vehMat(cr, pl.ab.l[0], pl.ab.l[1], pl.ab.l[2]);
        else {
          pl.p[0] = Math.max(-MAP.HX, Math.min(MAP.HX, m.p[0]));
          pl.p[1] = Math.max(-6, Math.min(MAP.ceil || 60, m.p[1]));
          pl.p[2] = Math.max(-MAP.HZ, Math.min(MAP.HZ, m.p[2]));
        }
        pl.yaw = m.y; pl.pitch = Math.max(-1.6, Math.min(1.6, m.x));
        pl.fl = m.f & 191; pl.slot = Math.max(0, Math.min(6, m.w | 0)); // 64 = Juggernaut setzt nur der Host
        const v = vehOf(pl);
        if (v && pl.veh.s === 0 && Array.isArray(m.vh) && m.vh.length >= 7 && m.vh.every(num)) { // Fahrer meldet die Fahrzeuglage
          const np = [m.vh[0], m.vh[1], m.vh[2]], dtm = Math.max(0.03, (t - v.lastMove) / 1000);
          if (v.vel) { flugState(v, np, m.vh, dtm, t); break; }
          if (dist3(np, v.p) < S.VEH[v.k].max * dtm * 2 + 3) { v.p = np.map(r2); v.yaw = m.vh[3]; v.pitch = Math.max(-1, Math.min(1, m.vh[4])); v.roll = Math.max(-1, Math.min(1, m.vh[5])); v.spd = Math.max(-8, Math.min(20, m.vh[6])); v.lastUse = t; }
          v.lastMove = t;
        }
        if (v && S.VEH[v.k].seats[pl.veh.s] === 'gun' && Array.isArray(m.ta) && num(m.ta[0]) && num(m.ta[1])) { v.ty = m.ta[0]; v.tp = Math.max(-1.3, Math.min(0.9, m.ta[1])); }
        pl.hist.push({ t, x: pl.p[0], y: pl.p[1], z: pl.p[2], fl: pl.fl });
        while (pl.hist.length && t - pl.hist[0].t > 1200) pl.hist.shift();
        break;
      }
      case 'shot': {
        if (!pl.alive || state !== 'play') return;
        if (roundMode() && (RD.phase === 'buy' || RD.phase === 'prep')) return;
        const slot = m.w === 1 ? 1 : m.w === 2 ? 2 : m.w === 6 ? 6 : m.w === 9 ? 9 : 0;
        if (slot === 9) { const v = vehOf(pl); if (!v || S.VEH[v.k].seats[pl.veh.s] !== 'gun') return; }
        const key = slot === 9 ? S.VEH[vehOf(pl).k].w : weaponOf(pl, slot);
        if (!key) return;
        const w = WEAPONS[key], st = S.stats(key, pl.lo.att[key]);
        if (t - (pl.lastShot[key] || 0) < 60000 / w.rpm * 0.7) return;
        pl.lastShot[key] = t; pl.protUntil = 0;
        const eye = [pl.p[0], pl.p[1] + ((pl.fl & 1) ? PLAYER.EYEC : PLAYER.EYE), pl.p[2]];
        const fly = pl.ab || craftOf(pl); if (fly) S.setRigs([]); // aus dem Osprey: der eigene Rumpf blockt nicht, und der Schütze ist dem Host um ein paar Meter voraus
        const o = vec(m.o) && dist3(m.o, eye) < (fly ? 16 : 3) ? m.o : eye;
        const ends = Array.isArray(m.e) ? m.e.filter(vec).slice(0, w.pellets).map(e => e.map(r2)) : [];
        const idly = num(m.idly) ? Math.max(40, Math.min(200, m.idly)) : 90;
        if (key === 'rpg') { // Rakete: Abschuss merken, Einschlag kommt per 'rboom'
          if (!m.a || !vec(m.a.v) || (pl.toolN || 0) <= 0) return;
          const v = m.a.v.map(r2), sp = Math.hypot(v[0], v[1], v[2]);
          if (sp > GAD.rocket.speed * 1.05 || sp < 5) return;
          pl.toolN--;
          pl.rockets = pl.rockets || new Map(); pl.rockets.set(m.a.id | 0, { t, o: o.map(r2), v });
          if (pl.rockets.size > 4) pl.rockets.delete(pl.rockets.keys().next().value);
          broadcast({ t: 'shot', id: pl.id, e: [], w: key, s: 0, a: { o: o.map(r2), v, rk: 1 } }, pl);
          return;
        }
        if (key === 'tomahawk') { // Tomahawk: Wurf wie ein Pfeil (Treffer per 'ahit'), danach erst nach Aufheben oder throwBack s wieder verfügbar
          const out = pl.tomaOut && t - pl.tomaOut < w.throwBack * 1000;
          if (m.a) {
            if (out || !vec(m.a.v)) return;
            const v = m.a.v.map(r2), sp = Math.hypot(v[0], v[1], v[2]);
            if (sp > w.throwV * 1.05 || sp < 5) return;
            pl.tomaOut = t;
            pl.arrows = pl.arrows || new Map(); pl.arrows.set(m.a.id | 0, { t, o: o.map(r2), v, k: 1, sk: '', toma: 1 });
            while (pl.arrows.size > 16) pl.arrows.delete(pl.arrows.keys().next().value);
            broadcast({ t: 'shot', id: pl.id, e: [], w: key, s: 0, a: { o: o.map(r2), v, tk: 1 } }, pl);
            return;
          }
          if (out) return; // ohne Tomahawk in der Hand kein Hieb
        }
        if (w.cls === 'bow') { // Pfeil: Abschuss merken, Treffer kommen später per 'ahit' (Spezialpfeile: Einschlag per 'aland')
          if (!m.a || !vec(m.a.v)) return;
          const v = m.a.v.map(r2), sp = Math.hypot(v[0], v[1], v[2]);
          if (sp > w.arrow * 1.05 || sp < 5) return;
          const k = Math.max(0.15, Math.min(1, +m.a.k || 0)), id = m.a.id | 0;
          // Spezialpfeil nur, wenn der Spieler wirklich welche aufgehoben hat
          let sk = typeof m.a.sk === 'string' && pl.sa && pl.sa.k === m.a.sk && pl.sa.n > 0 ? m.a.sk : '';
          if (sk) { pl.sa.n--; if (pl.sa.n <= 0) pl.sa = null; }
          pl.arrows = pl.arrows || new Map();
          const vs = [v];
          if (sk === 'scatter' && Array.isArray(m.a.vs)) for (const q of m.a.vs.slice(0, S.ARROWS.scatter.num - 1)) {
            if (!vec(q)) continue; const qq = q.map(r2), qs = Math.hypot(qq[0], qq[1], qq[2]);
            if (qs > w.arrow * 1.05 || qs < 5 || (qq[0] * v[0] + qq[1] * v[1] + qq[2] * v[2]) / (qs * sp) < 0.97) continue;
            vs.push(qq);
          }
          vs.forEach((vv, i) => pl.arrows.set(id + i, { t, o: o.map(r2), v: vv, k, sk, mul: sk === 'scatter' ? S.ARROWS.scatter.dmg : 1 }));
          while (pl.arrows.size > 16) pl.arrows.delete(pl.arrows.keys().next().value);
          broadcast({ t: 'shot', id: pl.id, e: [], w: key, s: 1, a: sk ? { o: o.map(r2), v, sk, vs: vs.slice(1) } : { o: o.map(r2), v } }, pl);
          return;
        }
        broadcast({ t: 'shot', id: pl.id, e: ends, w: key, s: st.sup ? 1 : st.noflash ? 2 : 0 }, pl);
        if (!Array.isArray(m.hits)) return;
        const acc = new Map();
        for (const h of m.hits.slice(0, w.pellets)) {
          if (!h || !vec(h.p)) continue;
          if (h.gid) { // Treffer auf Claymore oder Mine: sofort zerstören & explodieren lassen; Schutzschild: nimmt Schaden
            const sh = gads.find(q => q.id === h.gid && q.k === 'shield');
            if (sh) { if (dist3(h.p, [sh.p[0], sh.p[1] + 0.65, sh.p[2]]) < 1.6) shieldHit(sh, w.dmg * S.falloff(w, dist3(o, h.p), st.range), pl); continue; }
            const g = gads.find(q => q.id === h.gid && (q.k === 'claymore' || q.k === 'mine')); if (!g) continue;
            if (dist3(h.p, g.p) > 1.2) continue;
            const d = dist3(o, h.p); if (w.melee && d > w.range + 1.2) continue;
            if (!S.losClear(o, [g.p[0], g.p[1] + 0.2, g.p[2]]) && d > 0.8) continue;
            gadDetonate(g, pl);
            continue;
          }
          if (h.tid) { // Treffer auf ein Übungsziel
            const g = FL && FL.tg[h.tid - 1]; if (!g || g.dead || dist3(h.p, [g.p[0], g.p[1] + 1, g.p[2]]) > 7) continue;
            const d = dist3(o, h.p); if (w.melee && d > w.range + 1.2) continue;
            tDamage(g, pl, w.dmg * S.falloff(w, d, st.range)); continue;
          }
          if (h.vid) { // Treffer auf ein Fahrzeug: Kugeln machen dort weniger Schaden
            const v = vehs.find(q => q.id === h.vid); if (!v || v.dead || v === vehOf(pl)) continue;
            if (v.vel) { // Osprey: Treffer auf dem Rumpf (der Schütze sieht ihn ein paar Meter versetzt)
              if (!luft() || vDist(v, h.p) > 7 || !withNoRigs(() => S.losClear(o, h.p) || S.losClear(o, [v.p[0], v.p[1] + 3, v.p[2]]))) continue;
              vDamage(v, pl, w.dmg * craftMul(w) * S.falloff(w, dist3(o, h.p), st.range)); continue;
            }
            if (dist3(h.p, [v.p[0], v.p[1] + 0.6, v.p[2]]) > 2.6) continue;
            const d = dist3(o, h.p); if (w.melee && d > w.range + 1.2) continue;
            if (!S.losClear(o, h.p) && d > 0.8) { const k = Math.max(0, (d - 0.8) / d); if (!S.losClear(o, [o[0] + (h.p[0] - o[0]) * k, o[1] + (h.p[1] - o[1]) * k, o[2] + (h.p[2] - o[2]) * k])) continue; }
            vDamage(v, pl, w.dmg * (w.melee ? 0.25 : 0.4) * S.falloff(w, d, st.range));
            continue;
          }
          if (h.zid) { // Treffer auf einen Zombie
            const z = Z.list.find(q => q.id === h.zid); if (!z) continue;
            if (Math.hypot(h.p[0] - z.p[0], h.p[2] - z.p[2]) > 2.4 * z.s || h.p[1] < z.p[1] - 0.5 || h.p[1] > z.p[1] + 2.6 * z.s) continue;
            const d = dist3(o, h.p);
            if (w.melee && d > w.range + 1.2) continue;
            if (!S.losClear(o, h.p) && d > 0.8) { const k = Math.max(0, (d - 0.6) / d); if (!S.losClear(o, [o[0] + (h.p[0] - o[0]) * k, o[1] + (h.p[1] - o[1]) * k, o[2] + (h.p[2] - o[2]) * k])) continue; }
            const zone = h.z === 0 ? 0 : h.z === 2 ? 2 : 1;
            zDamage(z, pl, w.dmg * S.zoneMult(w, zone) * S.falloff(w, d, st.range), zone);
            continue;
          }
          const tg = players.get(h.id);
          if (!tg || !tg.alive || tg === pl) continue;
          const zone = h.z === 0 ? 0 : h.z === 2 ? 2 : 1;
          // Adaptiver Lag-Ausgleich: exakt auf halbe RTT + gemeldete Client-Interpolationszeit zurückspulen
          if (!hitPlausible(tg, h.p, t - Math.min(420, (pl.ping || 50) / 2 + idly), pl.ping || 50)) continue;
          const d = dist3(o, h.p);
          if (w.melee && d > w.range + 1.2) continue;
          let wall = 1;
          if (!S.losClear(o, [h.p[0], h.p[1], h.p[2]]) && d > 0.6) {
            const k = Math.max(0, (d - 0.45) / d);
            if (!S.losClear(o, [o[0] + (h.p[0] - o[0]) * k, o[1] + (h.p[1] - o[1]) * k, o[2] + (h.p[2] - o[2]) * k])) {
              // Durchschuss: Host rechnet die Wände selbst nach und zieht den Schaden ab
              if (w.melee || !w.pen) continue;
              const dd = [(h.p[0] - o[0]) / d, (h.p[1] - o[1]) / d, (h.p[2] - o[2]) / d], pt = S.penTrace(o[0], o[1], o[2], dd[0], dd[1], dd[2], d, w.pen);
              if (pt.t < d - 0.5 || !pt.walls.length) continue;
              wall = pt.mul;
            }
          }
          const dmg = w.dmg * S.zoneMult(w, zone) * S.falloff(w, d, st.range) * wall;
          const a = acc.get(tg) || { dmg: 0, zone: 2, wb: false };
          a.dmg += dmg; a.zone = Math.min(a.zone, zone); if (wall < 1) a.wb = true;
          acc.set(tg, a);
        }
        for (const [tg, a] of acc) {
          // Schrot schubst: Stoß vom Schützen weg, stärker je mehr Schrote treffen (nur echte Spieler, Bots laufen über den Host)
          let kb = null;
          if (w.kb && a.dmg >= 30) { const dx = tg.p[0] - o[0], dz = tg.p[2] - o[2], l = Math.hypot(dx, dz) || 1, k = w.kb * Math.min(1, a.dmg / 120); kb = [r2(dx / l * k), r2(dz / l * k)]; }
          applyDamage(tg, pl, a.dmg, key, a.zone, eye, kb, a.wb);
        }
        break;
      }
      case 'ahit': { // Pfeiltreffer: plausibel, wenn der Punkt auf der Flugbahn des gemerkten Pfeils liegt
        if (state !== 'play' || !pl.arrows || !Array.isArray(m.hits)) return;
        const A = pl.arrows.get(m.a | 0); if (!A) return;
        pl.arrows.delete(m.a | 0);
        const age = (t - A.t) / 1000; if (age > 6) return;
        const w = A.toma ? WEAPONS.tomahawk : WEAPONS.bow, h = m.hits[0], wk = A.toma ? 'tomahawk' : 'bow';
        if (!h || !vec(h.p)) return;
        const vh = Math.hypot(A.v[0], A.v[2]) || 1e-3, hd = Math.hypot(h.p[0] - A.o[0], h.p[2] - A.o[2]), tau = hd / vh;
        if (tau > age + 0.6) return;
        const ey = A.o[1] + A.v[1] * tau - 0.5 * (A.toma ? w.throwG : S.ARROW_G) * tau * tau;
        if (Math.abs(ey - h.p[1]) > 1.6) return;
        const zone = h.z === 0 ? 0 : h.z === 2 ? 2 : 1, dmg = A.toma ? w.throwDmg * S.zoneMult(w, zone) : w.dmg * (0.3 + 0.7 * A.k) * S.zoneMult(w, zone) * (A.mul || 1);
        if (A.sk === 'boom') { arrowBoom(pl, h.p); return; } // Volltreffer mit Explosivpfeil: Explosion am Ziel
        if (A.sk === 'fire') arrowFire(pl, h.p);
        if (h.gid) {
          const g = gads.find(q => q.id === h.gid && (q.k === 'claymore' || q.k === 'mine')); if (!g) return;
          if (dist3(h.p, g.p) > 1.2) return;
          gadDetonate(g, pl);
          return;
        }
        if (h.zid) {
          const z = Z.list.find(q => q.id === h.zid); if (!z) return;
          if (Math.hypot(h.p[0] - z.p[0], h.p[2] - z.p[2]) > 2.4 * z.s || h.p[1] < z.p[1] - 0.5 || h.p[1] > z.p[1] + 2.6 * z.s) return;
          zDamage(z, pl, dmg, zone);
          return;
        }
        const tg = players.get(h.id);
        if (!tg || !tg.alive || tg === pl) return;
        const idly = num(m.idly) ? Math.max(40, Math.min(200, m.idly)) : 90;
        if (!hitPlausible(tg, h.p, t - Math.min(420, (pl.ping || 50) / 2 + idly), pl.ping || 50)) return;
        applyDamage(tg, pl, dmg, wk, zone, A.o);
        break;
      }
      case 'tpick': pl.tomaOut = 0; break; // Tomahawk aufgehoben
      case 'kuse': { // Belohnung einsetzen
        if (!pl.alive || state !== 'play' || !pl.ks || !pl.ks.length) return;
        const k = String(m.k || ''), i = pl.ks.lastIndexOf(k); if (i < 0) return;
        if (k === 'air' && (!vec(m.p) || dist3(m.p, pl.p) > 250)) return;
        if ((k === 'missile' && pl.missile) || (k === 'jugg' && pl.jugg)) return;
        pl.ks.splice(i, 1);
        useReward(pl, k, m);
        break;
      }
      case 'kmis': { // Position der gelenkten Rakete (nur zum Anzeigen bei den anderen)
        const M = pl.missile; if (!M || !vec(m.p)) return;
        if (t - M.t0 > (KS.mTime + 3) * 1000 || m.p[1] > 140 || Math.hypot(m.p[0] - pl.p[0], m.p[2] - pl.p[2]) > 300) { pl.missile = null; return; }
        if (M.p && dist3(M.p, m.p) > 30) return;
        M.p = m.p.slice(); broadcast({ t: 'kmis', id: pl.id, p: m.p.map(r2) }, pl);
        break;
      }
      case 'kboom': {
        const M = pl.missile; if (!M || !vec(m.p) || !M.p) { pl.missile = null; return; }
        pl.missile = null;
        broadcast({ t: 'kmis', id: pl.id, end: 1 }, pl);
        if (dist3(M.p, m.p) > 30) return;
        bigBoom(pl, m.p, 'missile', KS.mR, KS.mDmg);
        break;
      }
      case 'venter': { // einsteigen: freien Platz nehmen (Fahrer zuerst, auf Wunsch ein bestimmter)
        if (!pl.alive || state !== 'play' || pl.veh) return;
        const v = vehs.find(q => q.id === (m.id | 0)); if (!v || v.dead) return;
        const cr = v.par ? v.po : v.vel ? v : null; // Plätze im Osprey: von innen oder direkt daneben
        if (cr ? !(pl.ab && pl.ab.v === cr.id) && dist3(pl.p, cr.p) > 12 : dist3(pl.p, v.p) > 4) return;
        if (luft()) {
          if (v.home.team >= 0 && v.home.team !== pl.team) return;
          const q = S.VEH[v.k].fixed ? 1 : num(m.s) ? (m.s ? 1 : 0) : 0, o = players.get(v.seat[q]); if (o && o.bot) { luftSwap(pl, o); return; }
        }
        let s = num(m.s) && !v.seat[m.s | 0] && (m.s | 0) < 2 ? m.s | 0 : v.seat.findIndex(id => !id);
        if (S.VEH[v.k].fixed) s = v.seat[1] ? -1 : 1;
        if (s < 0) return;
        v.seat[s] = pl.id; pl.veh = { id: v.id, s }; v.lastUse = t; v.lastMove = t;
        vehMsg(v);
        break;
      }
      case 'vexit': { if (pl.veh) leaveVeh(pl); break; }
      case 'vswitch': { // Platz im Fahrzeug wechseln (z. B. vom leeren Fahrersitz ans MG)
        const v = vehOf(pl); if (!v || !pl.alive || v.dead) return;
        if (num(m.id)) { // Osprey: zwischen Cockpit und Miniguns wechseln
          const w = vehs.find(q => q.id === m.id), s = m.s ? 1 : 0, cr = craftOf(pl);
          if (!w || !cr || (w !== cr && w.po !== cr) || !S.VEH[w.k].seats[s]) return;
          if (w.seat[s]) { const o = players.get(w.seat[s]); if (luft() && o && o.bot) luftSwap(pl, o); return; }
          leaveVeh(pl); w.seat[s] = pl.id; pl.veh = { id: w.id, s }; w.lastUse = w.lastMove = t; vehMsg(w); break;
        }
        const to = 1 - pl.veh.s; if (v.seat[to] || S.VEH[v.k].fixed) return;
        v.seat[pl.veh.s] = 0; v.seat[to] = pl.id; pl.veh.s = to; v.lastUse = t; v.lastMove = t;
        if (!v.seat[0]) v.spd = 0;
        vehMsg(v);
        break;
      }
      case 'vhurt': { // Aufprallschaden meldet der Pilot
        const v = vehOf(pl); if (!v || !v.vel || pl.veh.s !== 0 || !num(m.d)) return;
        vDamage(v, null, Math.max(0, Math.min(5000, m.d))); break;
      }
      case 'vram': { // überfahren: Fahrer meldet den Treffer, Host prüft Abstand und Tempo
        const v = vehOf(pl); if (!v || pl.veh.s !== 0 || Math.abs(v.spd) < 6) return;
        const q = players.get(m.id | 0); if (!q || !q.alive || q === pl || q.veh || mate(q, pl)) return;
        if (Math.hypot(q.p[0] - v.p[0], q.p[2] - v.p[2]) > 2.8 || Math.abs(q.p[1] - v.p[1]) > 2) return;
        if (t - (q.ramT || 0) < 800) return; q.ramT = t;
        applyDamage(q, pl, Math.abs(v.spd) * 8, 'quad', 1, v.p);
        break;
      }
      case 'gad': { // Werkzeug ablegen (Mine, Claymore)
        if (!pl.alive || state !== 'play' || !vec(m.p) || !num(m.yaw)) return;
        const k = S.toolOf(mode, pl.lo); if (['claymore', 'mine', 'sensor', 'shield'].indexOf(k) < 0 || (pl.toolN || 0) <= 0 || pl.veh) return;
        if (roundMode() && (RD.phase === 'buy' || RD.phase === 'prep')) return;
        if (dist3(m.p, pl.p) > 4 || t - (pl.lastGad || 0) < 600) return;
        const g = { id: gadId++, k, owner: pl.id, team: pl.team, p: m.p.map(r2), yaw: m.yaw, armAt: t + (k === 'claymore' ? 1500 : k === 'sensor' ? 1000 : 2000), until: t + (k === 'shield' ? GAD.shield.life : GAD.life) * 1000 };
        if (k === 'shield') { // Schild darf niemanden einklemmen
          const bx = S.shieldBox(g), r = PLAYER.R + 0.05;
          if ([...players.values()].some(q => q.alive && q.p[0] + r > bx.x0 && q.p[0] - r < bx.x1 && q.p[2] + r > bx.z0 && q.p[2] - r < bx.z1 && q.p[1] < bx.y1 && q.p[1] + PLAYER.H > bx.y0)) { if (pl.conn) pl.conn.send({ t: 'ammo', tn: pl.toolN, nd: pl.nades, full: 1 }); return; }
          g.hp = GAD.shield.hp; S.dynSet(g.id, bx);
        }
        pl.toolN--; pl.lastGad = t; pl.protUntil = 0;
        const mine = gads.filter(q => q.owner === pl.id && q.k === k);
        if (mine.length >= (k === 'shield' ? 1 : 2)) gadDel(mine[0]);
        gads.push(g);
        broadcast({ t: 'gad', id: g.id, k, p: g.p, yaw: r2(g.yaw), owner: pl.id, team: pl.team });
        break;
      }
      case 'hook': { // Enterhaken: Bewegung rechnet der Client, der Host zählt den Vorrat und zeigt das Seil bei den anderen
        if (!pl.alive || state !== 'play' || !vec(m.p) || S.toolOf(mode, pl.lo) !== 'hook' || (pl.toolN || 0) <= 0) return;
        if (roundMode() && (RD.phase === 'buy' || RD.phase === 'prep')) return;
        if (dist3(m.p, pl.p) > GAD.hook.range + 3) return;
        pl.toolN--;
        broadcast({ t: 'hook', id: pl.id, p: m.p.map(r2) }, pl);
        break;
      }
      case 'hookx': { broadcast({ t: 'hook', id: pl.id, off: 1 }, pl); break; }
      // ---- Suchen & Zerstören
      case 'sbuy': { if (sdMode() && state === 'play') sdBuy(pl, String(m.id || '')); break; }
      case 'bact': { // E gedrückt halten: Bombe legen bzw. entschärfen (der Host prüft Ort und Stillstand)
        if (!roundMode() || !pl.alive) return;
        pl.bact = m.on ? (pl.bact || t) : 0; pl.bactP = pl.p.slice();
        break;
      }
      case 'vote': {
        if (state !== 'end' || !vote || pl.bot) return;
        const i = m.i | 0; if (i < 0 || i >= vote.opts.length) return;
        vote.v.set(pl.id, i);
        const c = vote.opts.map(() => 0); for (const j of vote.v.values()) c[j]++;
        broadcast({ t: 'votes', c });
        break;
      }
      case 'aland': { // Spezialpfeil schlägt in Wand/Boden ein: gleiche Bahnprüfung wie bei Treffern
        if (state !== 'play' || !pl.arrows || !vec(m.p)) return;
        const A = pl.arrows.get(m.a | 0); if (!A || !A.sk || A.sk === 'scatter') return;
        pl.arrows.delete(m.a | 0);
        const age = (t - A.t) / 1000; if (age > 6) return;
        const vh = Math.hypot(A.v[0], A.v[2]) || 1e-3, hd = Math.hypot(m.p[0] - A.o[0], m.p[2] - A.o[2]), tau = hd / vh;
        if (tau > age + 0.6) return;
        const ey = A.o[1] + A.v[1] * tau - 0.5 * S.ARROW_G * tau * tau;
        if (Math.abs(ey - m.p[1]) > 2 && Math.abs(A.v[1]) / vh < 3) return;
        if (A.sk === 'boom') arrowBoom(pl, m.p); else arrowFire(pl, m.p);
        break;
      }
      case 'rboom': { // Raketeneinschlag
        if (state !== 'play' || !pl.rockets || !vec(m.p)) return;
        const A = pl.rockets.get(m.a | 0); if (!A) return;
        pl.rockets.delete(m.a | 0);
        const age = (t - A.t) / 1000; if (age > 6) return;
        const vh = Math.hypot(A.v[0], A.v[2]) || 1e-3, hd = Math.hypot(m.p[0] - A.o[0], m.p[2] - A.o[2]), tau = hd / vh;
        if (tau > age + 0.6) return;
        const ey = A.o[1] + A.v[1] * tau - 0.5 * GAD.rocket.g * tau * tau;
        if (Math.abs(ey - m.p[1]) > 2.5 && Math.abs(A.v[1]) / vh < 3) return;
        rocketBoom(pl, m.p);
        break;
      }
      case 'nade': {
        if (!pl.alive || state !== 'play' || !NADES[m.k] || !vec(m.o) || !vec(m.v)) return;
        if (roundMode() && (RD.phase === 'buy' || RD.phase === 'prep')) return;
        const molo = m.k === 'molo';
        if (molo ? (S.toolOf(mode, pl.lo) !== 'molotov' || (pl.toolN || 0) <= 0) : pl.nades[m.k] <= 0) return;
        if (t - pl.lastNade < 400) return;
        const eye = [pl.p[0], pl.p[1] + PLAYER.EYE, pl.p[2]];
        if (dist3(m.o, eye) > 3) return;
        if (Math.hypot(m.v[0], m.v[1], m.v[2]) > 32) return;
        if (molo) pl.toolN--; else pl.nades[m.k]--;
        pl.lastNade = t; pl.protUntil = 0;
        throwNade(pl, m.k, m.o.slice(), m.v.slice());
        break;
      }
      case 'lo': { pl.loNext = S.sanitizeLoadout(m.lo); pl.loNext.zp = pl.lo.zp; pl.loNext.zs = pl.lo.zs; if (S.MODES[mode].practice) pl.lo = pl.loNext; break; }
      case 'zbuy': { if (zMode() && state === 'play') zBuy(pl, String(m.id || '')); break; }
      case 'zfix': { if (zMode() && state === 'play') zFix(pl, t); break; }
      case 'zbox': { if (zMode() && state === 'play') zBox(pl); break; }
      // ---- Lobby (nur der Lobby-Leiter)
      case 'lset': {
        if (pl.id !== leaderId || state !== 'lobby') return;
        let changed = false;
        if (S.MAPS[m.map] && !S.MAPS[m.map].hidden && m.map !== mapId) { mapId = m.map; changed = true; }
        if (S.MODES[m.mode] && !S.MODES[m.mode].practice && m.mode !== mode) { mode = m.mode; changed = true; }
        if (S.MODES[mode].map && mapId !== S.MODES[mode].map) { mapId = S.MODES[mode].map; changed = true; }
        if (!S.MODES[mode].map && S.MAPS[mapId].hidden) { mapId = 'stadt'; changed = true; }
        { const MM = S.MODES[mode].maps; if (MM && !MM.includes(mapId)) { mapId = MM[0]; changed = true; } } // Modus nur auf bestimmten Karten
        if (num(m.skill)) { botSkill = Math.max(0, Math.min(2, m.skill | 0)); broadcast({ t: 'skill', n: botSkill }); }
        if (num(m.bots)) { const n = Math.max(0, Math.min(MAX_BOTS, m.bots | 0)); while (bots().length < n && players.size < MAX_PLAYERS) addBot(); while (bots().length > n) removeBot(); lobbyBots = bots().length; }
        if (changed) { S.setMap(mapId); buildGrid(); resetItems(); broadcast(cfgMsg()); }
        setTeams();
        broadcast(lobbyMsg());
        break;
      }
      case 'start': {
        if (pl.id !== leaderId || state !== 'lobby') return;
        setTeams();
        if (coop()) while (bots().length) removeBot();   // Zombies: nur Menschen, gemeinsam
        state = 'play';
        broadcast({ t: 'start' });
        broadcast({ t: 'chat', id: 0, m: S.MODES[mode].n + ' auf ' + S.MAPS[mapId].n + ' – los geht\'s!' });
        resetRound();
        if (zMode()) for (const q of players.values()) if (q.conn) q.conn.send({ t: 'coins', c: q.coins });
        log('Spiel gestartet: ' + S.MODES[mode].n + ' auf ' + S.MAPS[mapId].n);
        break;
      }
      case 'tolobby': { if (pl.id === leaderId && state !== 'lobby' && !S.MODES[mode].practice) goLobby(); break; }
      case 'ready': { if (!pl.alive) pl.ready = true; break; }
      case 'cfg': {
        if (pl.id !== leaderId) return;
        const nm = S.MAPS[m.map] ? m.map : mapId, nmo = S.MODES[m.mode] ? m.mode : mode;
        mapId = nm; mode = nmo;
        if (S.MODES[mode].map) mapId = S.MODES[mode].map; // Modus mit fester Karte bzw. nur auf bestimmten Karten
        else { const MM = S.MODES[mode].maps; if (MM && !MM.includes(mapId)) mapId = MM[0]; if (S.MAPS[mapId].hidden && !S.MODES[mode].practice) mapId = 'stadt'; }
        if (coop()) while (bots().length) removeBot(); else if (!luft()) while (bots().length > lobbyBots || (players.size > MAX_PLAYERS && bots().length)) removeBot(); // Auffüll-Bots aus dem Luftangriff gehen wieder
        S.setMap(mapId); buildGrid(); setTeams();
        for (const p of players.values()) if (p.alive) p.ready = true;
        broadcast(cfgMsg());
        broadcast({ t: 'chat', id: 0, m: pl.name + ' startet ' + S.MODES[mode].n + ' auf ' + S.MAPS[mapId].n });
        resetRound();
        log('Karte: ' + S.MAPS[mapId].n + ', Modus: ' + S.MODES[mode].n);
        break;
      }
      case 'chat': {
        const txt = String(m.m || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
        if (txt) broadcast({ t: 'chat', id: pl.id, m: txt });
        break;
      }
      case 'swap': { luftSwap(pl, players.get(m.id | 0)); break; }
      case 'bot': { if (pl.id !== leaderId || (luft() && state !== 'lobby')) return; if (m.n > 0) addBot(); else removeBot(); lobbyBots = bots().length; broadcast(lobbyMsg()); break; }
      case 'skill': {
        if (pl.id !== leaderId) return;
        botSkill = Math.max(0, Math.min(2, m.n | 0));
        broadcast({ t: 'skill', n: botSkill });
        break;
      }
      case 'cqbrefill': {
        if (!S.MODES[mode].practice || !pl.alive) return;
        pl.hp = 100; pl.nades = { he: 2, flash: 2, smoke: 1 };
        const tk = S.toolOf(mode, pl.lo); pl.toolN = tk ? S.TOOLS[tk].count : 0;
        conn.send({ t: 'hp', hp: 100, heal: 2 });
        conn.send({ t: 'ammo', nd: pl.nades, tn: pl.toolN, full: 1 });
        break;
      }
      case 'ping': {
        if (num(m.rtt)) {
          const v = Math.max(0, Math.min(999, Math.round(m.rtt)));
          pl.ping = pl.ping ? Math.round(pl.ping * 0.7 + v * 0.3) : v;
        }
        const txt = JSON.stringify({ t: 'pong', c: m.c, st: t });
        if (conn.sendFast) conn.sendFast(txt); else conn.sendText(txt);
        break;
      }
    }
  }
  function restore(p, o) {
    p.lvl = o.lvl; p.prog = o.prog; p.kills = o.kills; p.deaths = o.deaths;
    if (teamMode()) { p.team = o.team; p.hue = S.TEAMS[p.team].hue; }
    if (roundMode()) { p.money = o.money || SD.money0; p.rw = o.rw || 0; }
    if (zMode()) {
      p.coins = o.coins; p.armor = o.armor; p.zNades = o.zNades; p.zOut = o.zOut;
      if (o.dead) p.respawnAt = Infinity; // wer in der Welle gestorben ist, kommt erst in der Pause wieder
      p.lo.zp = o.zp; p.lo.zs = o.zs || 'pistol';
    }
  }
  function onClose(conn) {
    const p = conn.player;
    if (!p || !players.has(p.id)) return;
    if (p.rid) {
      const t = now();
      for (const [k, o] of gone) if (t - o.at > KEEP_MS) gone.delete(k);
      gone.set(p.rid, { at: t, round: roundNo, lvl: p.lvl, prog: p.prog, kills: p.kills, deaths: p.deaths, team: p.team,
        coins: p.coins, armor: p.armor, zNades: p.zNades, zOut: p.zOut, dead: zMode() && !p.alive && p.respawnAt === Infinity,
        money: p.money, rw: p.rw,
        zp: p.lo && p.lo.zp, zs: p.lo && p.lo.zs });
    }
    if (luft() && state === 'play' && humans() > 1) luftLeave(p);
    if (p.veh) leaveVeh(p);
    dropBomb(p);
    players.delete(p.id);
    broadcast({ t: 'leave', id: p.id });
    log('- ' + p.name + ' hat das Spiel verlassen');
    fixLeader();
    if (humans() === 0) { if (S.MODES[mode].practice) { state = 'play'; resetRound(); } else goLobby(); }
    else { if (state === 'lobby') setTeams(); broadcast(lobbyMsg()); }
  }
  function throwNade(owner, k, o, v) {
    const n = { id: nextNadeId++, k, p: o, v, owner: owner.id, boomAt: now() + NADES[k].fuse * 1000 };
    nades.push(n);
    broadcast({ t: 'nade', id: n.id, k, o: o.map(r2), v: v.map(r2), owner: owner.id });
  }
  function explode(n) {
    broadcast({ t: 'boom', id: n.id, k: n.k, p: n.p.map(r2) });
    if (n.k === 'molo') { const T = GAD.molotov; addFire(players.get(n.owner) || null, n.p, T.R, T.dur, T.dps, 'molotov'); return; }
    if (n.k === 'smoke') smokes.push({ p: [n.p[0], n.p[1] + 1.2, n.p[2]], until: now() + NADES.smoke.duration * 1000 });
    if (n.k === 'he') {
      const owner = players.get(n.owner) || null;
      const src = [n.p[0], n.p[1] + 0.2, n.p[2]];
      for (const q of [...players.values()]) {
        if (!q.alive) continue;
        const chest = [q.p[0], q.p[1] + 0.95, q.p[2]], head = [q.p[0], q.p[1] + 1.6, q.p[2]];
        const d = dist3(src, chest);
        if (d > NADES.he.radius) continue;
        if (!S.losClear(src, chest) && !S.losClear(src, head)) continue;
        applyDamage(q, owner, NADES.he.dmg * (1 - d / NADES.he.radius), 'he', 1, src);
      }
      vExplode(src, NADES.he.radius, 150, owner);
      gadExplode(src, NADES.he.radius, owner);
      for (const z of [...Z.list]) { const d = dist3(src, [z.p[0], z.p[1] + 1, z.p[2]]); if (d < NADES.he.radius * 1.1 && S.losClear(src, [z.p[0], z.p[1] + 1, z.p[2]])) zDamage(z, owner, NADES.he.dmg * 1.6 * (1 - d / (NADES.he.radius * 1.1)), 1); }
    }
    if (n.k === 'flash') for (const z of Z.list) { if (dist3(n.p, z.p) < 11 && S.losClear([n.p[0], n.p[1] + 0.3, n.p[2]], [z.p[0], z.p[1] + 1.5, z.p[2]])) z.stun = now() + 4000; }
  }

  // ------------------------------------------------------------ Killserien
  // Serie = Kills ohne eigenen Tod (Kills durch Belohnungen zählen nicht). Belohnungen sammeln sich in p.ks
  // und werden mit 'kuse' eingesetzt (Bots automatisch). Wer eine Serie ab 5 beendet, bekommt Kopfgeld.
  const KS = S.KS, STREAK_W = { missile: 1, air: 1 };
  let drones = [], airs = [], hms = []; // aktive Drohnen, geplante Luftschläge, Raketen der Bots
  function ksMsg(p) { if (p.conn) p.conn.send({ t: 'kst', n: p.streak || 0, ks: p.ks || [] }); }
  function addStreak(p) {
    const mul = S.streakMult(mode); if (!mul || !p || state !== 'play') return;
    p.streak = (p.streak || 0) + 1; p.ks = p.ks || [];
    for (const s of S.STREAKS) if (p.streak === s.n * mul) {
      p.ks.push(s.k);
      broadcast({ t: 'ks', ev: 'earn', id: p.id, k: s.k, n: p.streak });
      if (p.bot && p.ai) p.ai.ksAt = now() + rnd(1500, 4000);
    }
    ksMsg(p);
  }
  function useReward(p, k, m) {
    const t = now();
    if (k === 'drone') {
      drones.push({ owner: p.id, team: p.team, until: t + KS.droneDur * 1000 });
      broadcast({ t: 'ks', ev: 'use', id: p.id, k, team: teamMode() ? p.team : -1, dur: KS.droneDur });
    } else if (k === 'missile') {
      p.missile = { t0: t, p: null };
      broadcast({ t: 'ks', ev: 'use', id: p.id, k });
    } else if (k === 'air') {
      let dx = num(m.d && m.d[0]) ? m.d[0] : 1, dz = num(m.d && m.d[1]) ? m.d[1] : 0; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const tp = m.p.map(r2);
      airs.push({ owner: p.id, at: t + KS.airDelay * 1000, p: tp, d: [dx, dz], i: 0 });
      broadcast({ t: 'ks', ev: 'use', id: p.id, k, p: tp, d: [r2(dx), r2(dz)] });
    } else if (k === 'jugg') {
      p.jugg = true; p.maxHp = KS.jugHp; p.hp = KS.jugHp;
      if (p.conn) p.conn.send({ t: 'hp', hp: p.hp });
      if (p.bot && p.ai) { p.ai.mag = S.stats('lmg', p.lo.att.lmg).mag; p.ai.reloadUntil = 0; }
      broadcast({ t: 'ks', ev: 'use', id: p.id, k });
    }
    ksMsg(p);
  }
  // große Explosion (Rakete, Luftschlag): Schaden mit Abfall, Sichtlinie nötig außer ganz nah, nie am Besitzer
  function bigBoom(owner, pos, wk, R, dmg) {
    broadcast({ t: 'boom', id: 0, k: 'big', p: pos.map(r2), r: R });
    const src = [pos[0], pos[1] + 0.5, pos[2]];
    vExplode(src, R, dmg * 1.6, owner);
    gadExplode(src, R, owner);
    for (const q of [...players.values()]) {
      if (!q.alive || q === owner) continue;
      const chest = [q.p[0], q.p[1] + 0.95, q.p[2]], head = [q.p[0], q.p[1] + 1.6, q.p[2]], d = dist3(src, chest);
      if (d > R) continue;
      if (d > 2 && !S.losClear(src, chest) && !S.losClear(src, head)) continue;
      applyDamage(q, owner, dmg * (1 - 0.75 * d / R), wk, 1, src);
    }
    for (const z of [...Z.list]) {
      const c = [z.p[0], z.p[1] + 1, z.p[2]], d = dist3(src, c);
      if (d < R * 1.15 && (d < 2 || S.losClear(src, c))) zDamage(z, owner, dmg * 1.5 * (1 - 0.7 * d / (R * 1.15)), 1, wk);
    }
  }
  function groundY(x, z, from) {
    const h = S.rayBoxes(x, from, z, 0, -1, 0, from + 5);
    return h ? from - h.t : 0;
  }
  function ksTick(t, dt) {
    drones = drones.filter(d => t < d.until);
    for (let i = airs.length - 1; i >= 0; i--) {
      const A = airs[i], owner = players.get(A.owner) || null;
      while (A.i < KS.airN && t >= A.at + A.i * 170) {
        const off = (A.i - (KS.airN - 1) / 2) * KS.airGap, x = A.p[0] + A.d[0] * off, z = A.p[2] + A.d[1] * off;
        bigBoom(owner, [x, groundY(x, z, Math.max(A.p[1] + 25, 40)), z], 'air', KS.airR, KS.airDmg);
        A.i++;
      }
      if (A.i >= KS.airN) airs.splice(i, 1);
    }
    for (let i = hms.length - 1; i >= 0; i--) { // Bot-Rakete: sucht ihr Ziel von oben
      const M = hms[i], owner = players.get(M.owner) || null, tg = players.get(M.tg);
      if (tg && tg.alive) M.aim = [tg.p[0] + M.err[0], tg.p[1] + 0.5, tg.p[2] + M.err[1]];
      let dx = M.aim[0] - M.p[0], dy = M.aim[1] - M.p[1], dz = M.aim[2] - M.p[2]; const d = Math.hypot(dx, dy, dz) || 1;
      dx /= d; dy /= d; dz /= d;
      const sp = 36, st = sp * dt, h = S.rayBoxes(M.p[0], M.p[1], M.p[2], dx, dy, dz, st);
      if (h || d < st + 0.3 || t - M.t0 > 12000) {
        const e = h ? [M.p[0] + dx * h.t, M.p[1] + dy * h.t, M.p[2] + dz * h.t] : M.aim;
        hms.splice(i, 1); broadcast({ t: 'kmis', id: M.owner, end: 1 });
        bigBoom(owner, e, 'missile', KS.mR, KS.mDmg);
        continue;
      }
      M.p = [M.p[0] + dx * st, M.p[1] + dy * st, M.p[2] + dz * st];
      if (++M.n % 2 === 0) broadcast({ t: 'kmis', id: M.owner, p: M.p.map(r2) });
    }
    for (const p of players.values()) if (p.bot && p.alive && p.ks && p.ks.length && p.ai && t >= (p.ai.ksAt || 0)) botUse(p, t);
  }
  function botUse(b, t) {
    const k = b.ks[b.ks.length - 1];
    const foes = [...players.values()].filter(q => q.alive && q !== b && !mate(q, b));
    if ((k === 'missile' || k === 'air') && !foes.length) { b.ai.ksAt = t + 3000; return; }
    if (k === 'jugg' && b.jugg) { b.ai.ksAt = t + 5000; return; }
    b.ks.pop(); b.ai.ksAt = t + rnd(4000, 8000);
    const tg = foes[Math.floor(Math.random() * foes.length)];
    if (k === 'missile') {
      const a = Math.random() * 6.283, e = 3 - botSkill;
      hms.push({ owner: b.id, tg: tg.id, p: [tg.p[0] + Math.sin(a) * 25, 90, tg.p[2] + Math.cos(a) * 25], aim: tg.p.slice(), err: [rnd(-e, e), rnd(-e, e)], t0: t, n: 0 });
      broadcast({ t: 'ks', ev: 'use', id: b.id, k });
    } else useReward(b, k, k === 'air' ? { p: tg.p.slice(), d: [Math.random() - 0.5, Math.random() - 0.5] } : {});
  }

  // ------------------------------------------------------------ Fahrzeuge
  // Der Fahrer rechnet die Fahrphysik selbst und schickt den Zustand mit 's' (vh); der Host prüft grob, verwaltet Sitze,
  // Schaden, Zerstörung und Respawn. Verlassene Fahrzeuge kehren nach einer Weile zu ihrem Platz zurück.
  let vehs = [], FL = null;
  function resetVehicles() {
    vehs = (MAP.vehicles || []).map(v => ({ id: v.id, k: v.k, home: v, p: v.p.slice(), yaw: v.yaw, pitch: 0, roll: 0, spd: 0, seat: [0, 0], hp: S.VEH[v.k].hp, dead: false, respawnAt: 0, lastUse: now(), lastMove: now(), ty: v.yaw, tp: 0, par: v.par, gi: v.gi }));
    for (const v of vehs) { if (S.VEH[v.k].fly) flugHome(v, v.home); if (v.par) { v.po = vehs.find(q => q.id === v.par); gunAt(v); } }
    flugReset();
    for (const p of players.values()) { p.veh = null; p.ab = null; }
  }
  const vehOf = p => p && p.veh ? vehs.find(v => v.id === p.veh.id) : null;
  function vehMsg(v) { broadcast({ t: 'veh', id: v.id, seat: v.seat }); }
  function leaveVeh(p) {
    const v = vehOf(p); if (!v) { p.veh = null; return; }
    v.seat[p.veh.s] = 0; p.veh = null; v.lastUse = now();
    if (!v.seat[0] && !v.vel) v.spd = 0;
    vehMsg(v);
  }
  function vDamage(v, by, dmg) {
    if (v.dead || dmg <= 0 || state !== 'play' || (S.VEH[v.k].fixed && !S.VEH[v.k].hit)) return;
    if (luft() && by && by.team === v.home.team) return;
    // eigenes Team beschädigt eigene Fahrzeuge nicht (wenn jemand drinsitzt)
    if (by && teamMode()) { const occ = v.seat.map(id => players.get(id)).filter(Boolean); if (occ.length && occ.every(o => mate(o, by) || o === by)) return; }
    v.hp -= Math.round(dmg);
    if (by && by.conn) by.conn.send({ t: 'hitc', id: 0, vid: v.id, dmg: Math.round(dmg), z: 1, kill: v.hp <= 0 });
    if (v.hp > 0) return;
    v.dead = true; v.respawnAt = now() + (v.vel ? luft() ? 14000 : 9000 : S.VEH[v.k].hit ? 75000 : 25000); v.ap = null;
    if (luft() && AL) luftLost(v, by);
    const occ = v.seat.map(id => players.get(id)).filter(Boolean);
    v.seat = [0, 0];
    if (v.vel) { // Osprey: alle an Bord, auch an den Miniguns und im Laderaum
      for (const g of vehs) if (g.po === v) { const q = players.get(g.seat[1]); if (q) { occ.push(q); g.seat = [0, 0]; } }
      for (const q of players.values()) if (q.alive && q.ab && q.ab.v === v.id && !occ.includes(q)) occ.push(q);
      for (const q of occ) { q.ab = null; q.protUntil = 0; }
    }
    for (const o of occ) o.veh = null;
    broadcast({ t: 'vboom', id: v.id, p: v.p.map(r2), by: by ? by.id : 0 });
    for (const o of occ) applyDamage(o, by, 200, 'veh', 1, v.p);
    const src = [v.p[0], v.p[1] + 0.8, v.p[2]];
    for (const q of [...players.values()]) { if (!q.alive || occ.includes(q)) continue; const d = dist3(src, [q.p[0], q.p[1] + 0.9, q.p[2]]); if (d < 5 && S.losClear(src, [q.p[0], q.p[1] + 0.9, q.p[2]])) applyDamage(q, by, 80 * (1 - d / 5), 'veh', 1, src); }
  }
  // Explosion trifft Fahrzeuge im Umkreis (Abstand zur Fahrzeugmitte minus Karosserie)
  function vExplode(src, R, dmg, by) {
    tExplode(src, R, dmg, by);
    for (const v of vehs) { if (v.dead || v.par) continue; const d = v.vel ? vDist(v, src) : Math.max(0, dist3(src, [v.p[0], v.p[1] + 0.6, v.p[2]]) - 1.1); if (d < R) vDamage(v, by, dmg * (1 - d / R)); }
  }
  function vehTick(t, dt) {
    for (const v of vehs) {
      if (v.vel) { flugVeh(v, t, dt); continue; }
      if (v.par) { v.dead = v.po.dead; gunAt(v); }
      if (v.dead && !v.par) { if (t >= v.respawnAt) { if (AL && v.k === 'flak' && !gunMove(v, t)) continue; const h = v.home; Object.assign(v, { dead: false, p: h.p.slice(), yaw: h.yaw, pitch: 0, roll: 0, spd: 0, hp: S.VEH[v.k].hp, seat: [0, 0], lastUse: t }); } continue; }
      // Sitzplätze aufräumen (tot, weg, gewechselt)
      v.seat.forEach((id, i) => { const p = players.get(id); if (id && (!p || !p.alive || !p.veh || p.veh.id !== v.id || p.veh.s !== i)) { v.seat[i] = 0; vehMsg(v); } });
      if (!v.seat[0]) v.spd = 0;
      if (!v.seat[1]) { v.ty = v.yaw; v.tp = 0; } // leeres MG zeigt starr nach vorne
      if (!v.par && !v.seat[0] && !v.seat[1] && t - v.lastUse > 90000 && Math.hypot(v.p[0] - v.home.p[0], v.p[2] - v.home.p[2]) > 8) { const h = v.home; Object.assign(v, { p: h.p.slice(), yaw: h.yaw, pitch: 0, roll: 0, hp: S.VEH[v.k].hp, lastUse: t }); }
    }
  }
  // --------------------------------------------- Osprey: Flug ohne Piloten, Trupps und Übungsziele
  const craftOf = p => { const v = vehOf(p); return !v ? null : v.vel ? v : v.po || null; };
  function gunAt(g) { const q = S.OSPREY.gun[g.gi]; g.p = S.vehMat(g.po, q[0], q[1], q[2]); g.yaw = g.po.yaw + q[3]; }
  function flugHome(v, h) { Object.assign(v, { dead: false, p: h.p.slice(), yaw: h.yaw, pitch: 0, roll: 0, spd: 0, hp: S.VEH[v.k].hp, seat: [0, 0], lastUse: now(), vel: [0, 0, 0], tilt: 0, plane: 0, rpm: 0, gnd: 1, thr: 34, bk: 0, yr: 0 }); }
  // Fluglage vom Piloten: [x, y, z, yaw, pitch, roll, spd, tilt, Flags, rpm, vx, vy, vz, thr]
  function flugState(v, np, a, dtm, t) {
    if (v.dead || a.length < 14 || dist3(np, v.p) > 75 * dtm * 2 + 6) return;
    const cl = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
    v.p = [cl(np[0], -MAP.HX - 75, MAP.HX + 75), cl(np[1], -10, S.FLY.CEIL + 10), cl(np[2], -MAP.HZ - 75, MAP.HZ + 75)];
    v.yaw = a[3]; v.pitch = cl(a[4], -1.2, 1.2); v.roll = cl(a[5], -1.2, 1.2); v.spd = cl(a[6], -30, 70); v.tilt = cl(a[7], 0, 1); v.plane = a[8] & 1; v.gnd = a[8] & 2 ? 1 : 0; v.rpm = cl(a[9], 0, 1);
    v.vel = [cl(a[10], -70, 70), cl(a[11], -40, 40), cl(a[12], -70, 70)]; v.thr = cl(a[13], S.FLY.MIN, S.FLY.MAX); v.lastUse = v.lastMove = t; // abgelehnte Lagen zählen nicht: der erlaubte Weg wächst, bis beide wieder zusammenpassen
  }
  function flugVeh(v, t, dt) {
    if (v.dead) { if (t >= v.respawnAt) { flugHome(v, v.home); vehMsg(v); } return; }
    v.seat.forEach((id, i) => { const p = players.get(id); if (id && (!p || !p.alive || !p.veh || p.veh.id !== v.id || p.veh.s !== i)) { v.seat[i] = 0; vehMsg(v); } });
    const guns = vehs.filter(g => g.po === v), crew = [...players.values()].filter(p => p.alive && (craftOf(p) === v || (p.ab && p.ab.v === v.id)));
    const bp = players.get(v.seat[0]);
    if (bp && bp.bot && AL) {
      const I = luftPilot(v, bp, t, dt); let h = 0; for (let i = 0; i < 2; i++) h += S.flyStep(v, I, dt / 2);
      if (h > 0) vDamage(v, null, h);
      if (v.dead) return;
    } else if (v.ap) v.ap = null;
    if (!v.seat[0]) { // niemand am Steuer: am Boden auslaufen, tief landen, hoch schweben, als Flugzeug kreisen (zur Seite des besetzten Miniguns)
      const I = { on: v.gnd ? 0 : 1, fwd: 0, turn: 0, side: 0, up: 0 };
      if (!v.gnd && !v.plane) I.up = (v.agl === undefined ? 9 : v.agl) < 4 ? -0.6 : 0;
      if (v.plane) {
        I.turn = guns[1] && guns[1].seat[1] && !guns[0].seat[1] ? -0.8 : 0.8;
        let need = 0; const o = S.setRigs([]); for (const d of [0, 45, 90]) { const g = S.flyGround(v.p[0] - Math.sin(v.yaw) * d, S.FLY.CEIL + 5, v.p[2] - Math.cos(v.yaw) * d); need = Math.max(need, g.y + 30); } S.setRigs(o);
        I.up = Math.max(-0.4, Math.min(1, (need - v.p[1]) * 0.15)); if (v.p[1] > need && v.p[1] < need + 30) I.up = 0;
      }
      let h = 0; for (let i = 0; i < 2; i++) h += S.flyStep(v, I, dt / 2);
      if (h > 0) vDamage(v, null, h);
      if (v.dead) return;
    }
    // Spieler an Bord fahren mit
    for (const p of crew) { if (p.ab) p.p = S.vehMat(v, p.ab.l[0], p.ab.l[1], p.ab.l[2]); else if (vehOf(p) === v) { const q = S.VEH.v22.seat[p.veh.s]; p.p = S.vehMat(v, q[0], q[1] - 0.5, q[2]); } }
    const home = Math.hypot(v.p[0] - v.home.p[0], v.p[2] - v.home.p[2]);
    if (v.gnd && (AL ? luftPad(v) : Math.hypot(v.p[0] + 118, v.p[2] - 52) < 75)) v.hp = Math.min(S.VEH[v.k].hp, v.hp + 60 * dt); // am Stützpunkt wird repariert
    if (crew.length || [...players.values()].some(p => p.alive && dist3(p.p, v.p) < 60)) v.lastUse = Math.max(v.lastUse, t - (v.gnd || crew.length ? 0 : 8000));
    if (!crew.length && (home > 5 || !v.gnd) && t - v.lastUse > (v.gnd ? 90000 : 20000)) { flugHome(v, v.home); vehMsg(v); }
  }
  // --------------------------------------------- Luftangriff (Modus 'luft')
  // Blau (0) fliegt vom Schiff an, Rot (1) verteidigt fünf Zonen. Alle sind von Anfang an offen und können hin und her gehen; Blau gewinnt, sobald es vier zugleich hält.
  // Dazu gehören Blau zwei Feldlager am Strand (Punkte ab MAP.luft.n), von denen aus es zu Fuß oder mit dem Quad angreift. Rot kann sie überfallen; hält es alles, gewinnt es sofort.
  // Nichts davon hat eine feste Reihenfolge: Flakstellungen, Absetzstellen, Flugwege, Ziele der Trupps und Ereignisse ergeben sich in jeder Runde neu.
  // AL: end = Ablauf der Zeit, got = schon einmal eroberte Zonen (Zeitbonus nur einmal), res = Nachschub (so viele Angreifer spawnen an eroberten Zonen statt auf dem Schiff),
  //     main = Schwerpunkt der Angreifer, hot = Absetzstellen, an denen es zuletzt Treffer gab, fog/fogTo = Nebel, box = Nachschubkiste.
  // Rollen ergeben sich aus dem Platz: Pilot, zwei Bordschützen, Flak, sonst Soldat. Platz tauschen = Mensch und Bot tauschen ihre Körper (swapBodies).
  let AL = null, lobbyBots = 2;
  const LU = S.LUFT, own = i => cp.pts[i].owner, zonesOf = tm => MAP.points.map((_, i) => i).filter(i => own(i) === tm), zd = (p, i) => Math.hypot(p[0] - MAP.points[i][0], p[2] - MAP.points[i][2]);
  const nearZone = (p, L) => (L || MAP.points.map((_, i) => i)).reduce((a, i) => a < 0 || zd(p, i) < zd(p, a) ? i : a, -1), anyOf = L => L[Math.floor(Math.random() * L.length)];
  const isZone = i => i < MAP.luft.n, mainOf = tm => zonesOf(tm).filter(isZone), ZI = () => MAP.points.map((_, i) => i).filter(isZone), flying = () => vehs.filter(v => v.vel && !v.dead && !onShip(v.p));
  const craft0 = () => vehs.find(v => v.vel), flaks = () => vehs.filter(v => v.k === 'flak');
  const onShip = p => p[2] > MAP.luft.ship[2] - 25 && p[1] > MAP.luft.ship[1] - 2 && p[1] < MAP.luft.ship[1] + 8;
  const craftMul = w => w === WEAPONS.flak ? 0.7 : w.mounted ? 0.5 : w.melee ? 0 : 0.14; // Handwaffen kratzen den Osprey nur an
  function vDist(v, q) { const l = S.rigLocal(v, q); return Math.hypot(Math.max(0, Math.abs(l[0]) - 1.7), Math.max(0, -l[1], l[1] - 4.6), Math.max(0, -9.2 - l[2], l[2] - 10.8)); }
  function luftReset() {
    AL = null; if (!luft() || !MAP.luft) return; const t = now();
    AL = { end: t + LU.time * 1000, got: [], res: 0, ot: false, rolesAt: 0, fillAt: 0, main: -1, mainT: 0, hot: {}, fog: 0, fogTo: 0, fogEnd: 0, evAt: t + rnd(45, 90) * 1000, ev: '', box: null, boxN: 0, raid: null, raidAt: t + rnd(80, 130) * 1000, raidN: 0, quadAt: t + 6000 };
    cp.pts.forEach((c, i) => { c.owner = isZone(i) ? 1 : 0; });
    for (const p of players.values()) { p.tz = undefined; p.boxGo = 0; p.qd = 0; }
    // Flak auslosen: je Zone ein Geschütz, die übrigen irgendwo
    const all = MAP.luft.flak.slice().sort(() => Math.random() - 0.5), pick = ZI().map(i => all.find(q => nearZone(q, ZI()) === i));
    for (const q of all) if (pick.length < flaks().length && !pick.includes(q)) pick.push(q);
    flaks().forEach((f, i) => gunAtSpot(f, pick[i]));
  }
  function gunAtSpot(f, q) { f.home = Object.assign({}, f.home, { p: q.slice() }); f.p = q.slice(); f.luck = rnd(0, 120); }
  // Ausgefallene Flak kommt in einer anderen freien Stellung bei einer roten Zone wieder
  function gunMove(f, t) {
    const L = MAP.luft.flak.filter(q => own(nearZone(q, ZI())) === 1 && !flaks().some(o => o !== f && !o.dead && dist3(o.p, q) < 2) && ![...players.values()].some(p => p.alive && p.team === 0 && !p.ab && !craftOf(p) && dist3(p.p, q) < 22));
    const M2 = L.filter(q => dist3(q, f.p) > 2), q = anyOf(M2.length ? M2 : L); if (!q) { f.respawnAt = t + 5000; return false; }
    gunAtSpot(f, q); broadcast({ t: 'lmsg', k: 'gun', i: nearZone(q, ZI()) }); return true;
  }
  // auf die Sollstärke bringen: fehlende Plätze mit Bots füllen, überzählige Bots (zuerst tote, dann Soldaten) gehen
  function luftFill() {
    if (!luft() || !AL) return;
    for (const tm of [0, 1]) {
      while (teamCount(tm) < LU.side[tm]) { const b = addBot(tm); b.respawnAt = 0; }
      while (teamCount(tm) > LU.side[tm]) { const l = bots().filter(b => b.team === tm); if (!l.length) break; l.sort((a, b) => (a.alive - b.alive) || (!!a.veh - !!b.veh)); removeBot(l[0]); }
    }
  }
  function luftSpawns(p) {
    const tag = x => MAP.spawns.filter(s => s.tag === x), calm = L => { const q = L.filter(i => !cp.pts[i].n[p.team ? 0 : 1]); return q; };
    p.tz = undefined; p.boxGo = 0; p.qd = 0;
    if (!AL) return tag(p.team ? 'd0' : 'a');
    if (p.team) { const R = mainOf(1), L = calm(R), n = i => [...players.values()].filter(q => q !== p && q.alive && q.team === 1 && zd(q.p, i) < 60).length + rnd(0, 3); const Q = (L.length ? L : R).map(i => [i, n(i)]).sort((a, b) => a[1] - b[1]); return tag('d' + (Q.length ? Q[0][0] : 0)); } // bei einer eigenen, möglichst ruhigen Zone
    const L = calm(mainOf(0)), camps = calm(zonesOf(0).filter(i => !isZone(i))); if (L.length && AL.res > 0) { AL.res--; return tag('f' + anyOf(L)); }
    // Schiff oder Feldlager: Bots halten erst die Besatzungen voll, Menschen starten auf dem Schiff, solange dort ein Osprey steht
    const deck = vehs.filter(v => v.vel && !v.dead && onShip(v.p)).length, crew = [...players.values()].filter(q => q !== p && q.alive && q.team === 0 && !q.veh && !q.ab && onShip(q.p)).length;
    if (camps.length && (p.bot ? crew > 5 && (!deck || crew > 11 || Math.random() < 0.55) : !deck)) return tag('c' + anyOf(camps));
    return tag('a');
  }
  const padAt = p => MAP.luft.pads.findIndex(q => Math.hypot(p[0] - q[0], p[2] - q[1]) < 18);
  function luftPad(v) { if (onShip(v.p)) return true; const i = padAt(v.p); return i >= 0 && own(i) === 0; } // Schiff und eroberte Landeplätze reparieren
  function luftLost(v, by) {
    if (v.vel) { if (v.lzn) AL.hot[v.lzn] = now(); broadcast({ t: 'lmsg', k: 'craft', by: by ? by.id : 0 }); }
    else { broadcast({ t: 'lmsg', k: 'flak', i: v.id, by: by ? by.id : 0 }); if (by) by.kills++; }
  }
  // ---- Zonen, Zeit, Nachschub
  function luftTick(t, dt) {
    if (!AL) return;
    if (t >= AL.fillAt) { AL.fillAt = t + 1000; luftFill(); }
    if (t >= AL.rolesAt) { AL.rolesAt = t + 400; luftRoles(t, false); }
    MAP.points.forEach((P, i) => {
      const c = cp.pts[i], o = c.owner, k = 1 - o, n = [0, 0];
      for (const p of players.values()) if (p.alive && !p.ab && !craftOf(p) && Math.hypot(p.p[0] - P[0], p.p[2] - P[2]) < P[3] && Math.abs(p.p[1] - P[1]) < 4) n[p.team]++;
      c.n = n;
      if (n[k] && !n[o]) { c.cap = k; c.prog += dt / (k ? LU.back : LU.cap) * Math.min(2, 1 + 0.3 * (n[k] - 1)); }
      else if (n[o] && !n[k]) c.prog = Math.max(0, c.prog - dt / LU.cap);
      else if (!n[k]) c.prog = Math.max(0, c.prog - dt / LU.cap * 0.25);
      if (!c.prog && !n[k]) c.cap = -1;
      if (c.prog >= 1) luftTake(i, k, t);
    });
    if (state !== 'play') return;
    if (t >= AL.end) { if (mainOf(1).some(i => cp.pts[i].n[0])) AL.ot = true; else { cp.score[1] = 1; endRound(1); return; } } // Verlängerung, solange Angreifer in einer roten Zone stehen
    else AL.ot = false;
    luftLanded(t); luftEvents(t, dt); luftRaid(t);
    // Nachschub: voll beladen ab Schiff, entladen auf einem eroberten Landeplatz
    for (const v of vehs) if (v.vel && !v.dead && v.gnd) {
      if (onShip(v.p)) v.cargo = 1;
      else if (v.cargo && luftPad(v)) { v.cargo = 0; AL.res = Math.min(LU.resMax, AL.res + LU.resAdd); broadcast({ t: 'lmsg', k: 'res', n: AL.res }); }
    }
  }
  // Zone wechselt den Besitzer
  function luftTake(i, k, t) {
    const c = cp.pts[i]; c.owner = k; c.cap = -1; c.prog = 0; c.n = [0, 0]; const blue = mainOf(0).length; cp.score[0] = blue;
    broadcast({ t: 'lmsg', k: 'zone', i, tm: k, n: blue });
    if (blue >= LU.need) { endRound(0); return; }
    if (!zonesOf(0).length) { cp.score[1] = 1; endRound(1); return; } // alle Zonen und beide Lager rot: Angriff abgeschlagen
    if (!isZone(i)) { if (k) { AL.end -= LU.camp * 1000; AL.res = Math.floor(AL.res / 2); AL.raid = null; } }
    else if (k === 0) {
      if (!AL.got[i]) { AL.got[i] = 1; AL.end = Math.max(AL.end, t) + LU.bonus * 1000; AL.res = Math.min(LU.resMax, AL.res + LU.res0); }
      for (const f of flaks()) if (!f.dead && nearZone(f.p, ZI()) === i) { const o = players.get(f.seat[1]); if (o) leaveVeh(o); f.dead = true; f.respawnAt = Infinity; broadcast({ t: 'veh', id: f.id, seat: [0, 0] }); }
    } else { const f = flaks().find(q => q.dead && q.respawnAt === Infinity); if (f) f.respawnAt = t + 20000; }
    for (const b of bots()) { b.tz = undefined; if (b.ai) b.ai.path = null; }
  }
  // ---- Ereignisse: Nebel zieht auf, oder eine Nachschubkiste fällt irgendwo zwischen die Zonen
  function luftEvents(t, dt) {
    AL.fog += Math.max(-dt / 8, Math.min(dt / 8, AL.fogTo - AL.fog)); if (AL.fogTo && t >= AL.fogEnd) AL.fogTo = 0;
    if (t >= AL.evAt) {
      AL.evAt = t + rnd(60, 110) * 1000; AL.ev = AL.ev === 'fog' ? 'box' : AL.ev === 'box' && Math.random() < 0.6 ? 'fog' : Math.random() < 0.5 ? 'fog' : 'box';
      if (AL.ev === 'fog') { AL.fogTo = rnd(0.6, 1); AL.fogEnd = t + rnd(35, 60) * 1000; broadcast({ t: 'lmsg', k: 'fog' }); }
      else for (let i = 0; i < 40; i++) {
        const x = rnd(-190, 190), z = rnd(-255, 130); if (isBlocked(x, z) || MAP.points.some(P => Math.hypot(x - P[0], z - P[2]) < P[3] + 8) || !luftReach([x, 0, z])) continue;
        const y = gy(x, z, 40); if (Math.abs(y - S.terrainH(x, z)) > 0.3 || Math.abs(y - gy(x + 1, z, y + 1)) > 0.7) continue;
        AL.box = { p: [x, y, z], at: t, end: t + 90000, prog: 0, tm: -1, id: ++AL.boxN }; broadcast({ t: 'lmsg', k: 'box', i: nearZone([x, 0, z]) });
        for (const tm of [0, 1]) for (const b of bots().filter(b => b.alive && b.team === tm && !b.veh && !b.ab && !b.post && !onShip(b.p)).sort((a, c) => dist3(a.p, AL.box.p) - dist3(c.p, AL.box.p)).slice(0, 2)) { b.boxGo = AL.boxN; b.ai.path = null; }
        break;
      }
    }
    const B = AL.box; if (!B || t < B.at + 6000) return;
    const n = [0, 0]; for (const p of players.values()) if (p.alive && !p.ab && !p.veh && Math.hypot(p.p[0] - B.p[0], p.p[2] - B.p[2]) < LU.box && Math.abs(p.p[1] - B.p[1]) < 3) n[p.team]++;
    const tm = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1;
    if (tm >= 0) { if (B.tm !== tm) { B.tm = tm; B.prog = 0; } B.prog += dt / 4; } else if (!n[0]) B.prog = Math.max(0, B.prog - dt / 4);
    if (B.prog >= 1) {
      if (tm === 0) AL.res = Math.min(LU.resMax, AL.res + 6);
      else { const f = flaks().find(q => q.dead); if (f) f.respawnAt = t; else AL.end -= 30000; }
      broadcast({ t: 'lmsg', k: 'boxed', tm, n: AL.res }); AL.box = null;
    } else if (t >= B.end) AL.box = null;
  }
  // ---- Plätze besetzen: Pilot und Bordschützen kommen von Bord bzw. vom Schiffsdeck, Flakschützen laufen hin (zu Beginn sitzen alle schon)
  function sit(b, v, s) { if (b.veh) leaveVeh(b); v.seat[s] = b.id; b.veh = { id: v.id, s }; b.ab = null; b.air = null; v.lastUse = v.lastMove = now(); if (!v.vel) { v.ty = b.yaw; v.tp = 0; } vehMsg(v); }
  // Besetzt werden drei Geschütze: möglichst nah am Osprey, dazu Zufall (luck); wer schon schießt, bleibt eher sitzen
  const flakWant = () => { const L = flying(); return flaks().filter(f => !f.dead).map(f => ({ f, d: f.luck + (L.length ? Math.min(...L.map(v => Math.hypot(f.p[0] - v.p[0], f.p[2] - v.p[2]))) : 60) - (f.seat[1] ? 70 : 0) })).sort((a, b) => a.d - b.d).slice(0, LU.guns).map(x => x.f); };
  function luftRoles(t, start) {
    if (!AL) return;
    for (const v of vehs) if (v.vel && !v.dead) {
      const guns = vehs.filter(g => g.po === v), free = bots().filter(b => b.alive && b.team === 0 && !b.veh && (b.ab ? b.ab.v === v.id : v.gnd && onShip(b.p) && onShip(v.p)));
      free.sort((a, b) => dist3(a.p, v.p) - dist3(b.p, v.p));
      for (const [q, s] of [[v, 0], [guns[0], 1], [guns[1], 1]]) {
        if (q.seat[s]) { q.freeT = 0; continue; }
        if (!q.freeT) q.freeT = t; if (!start && t - q.freeT < 1200) continue; // wer gerade aufsteht oder wechselt, soll nicht sofort verdrängt werden
        let b = free.shift(); if (!b && s === 0) { const g = guns.map(x => players.get(x.seat[1])).find(x => x && x.bot); b = g; }
        if (b) { sit(b, q, s); q.freeT = 0; }
      }
    }
    const want = flakWant(), L = bots().filter(b => b.alive && b.team === 1 && !b.qd && !(b.veh && vehOf(b) && vehOf(b).k !== 'flak'));
    for (const b of L) if (b.post && (b.veh || !want.some(f => f.id === b.post && !f.seat[1]))) b.post = 0;
    for (const f of want) {
      if (f.seat[1] || L.some(b => b.post === f.id)) continue;
      const c = L.filter(b => !b.veh && !b.post).sort((a, b) => dist3(a.p, f.p) - dist3(b.p, f.p))[0]; if (!c) break;
      if (start) { c.yaw = f.yaw; sit(c, f, 1); } else { c.post = f.id; if (c.ai) c.ai.path = null; }
    }
    for (const b of L) if (b.veh && !want.some(f => f.id === b.veh.id)) leaveVeh(b);
  }
  // ---- Ziele der Soldaten. b.tz = Zone, b.tzT = bis wann, b.wp = Umweg über die Flanke
  // Angreifer: Schwerpunkt ist die Zone, die gerade schwach gedeckt und gut erreichbar ist; er wandert
  function luftMain(t) {
    if (AL.main >= 0 && own(AL.main) === 1 && t < AL.mainT) return AL.main;
    const R = zonesOf(1), foot = [...players.values()].filter(p => p.alive && !p.ab && !craftOf(p) && !onShip(p.p)); let bs = -1;
    for (const i of R) { if (!isZone(i)) continue; const near = (tm, r) => foot.filter(p => p.team === tm && zd(p.p, i) < r).length, s = (1 + 0.5 * near(0, 70)) / (1.5 + near(1, 35)) * rnd(0.4, 1.6); if (s > bs) { bs = s; AL.main = i; } }
    AL.mainT = t + rnd(45, 90) * 1000; return AL.main;
  }
  function luftZone(b, t) {
    if (b.tz !== undefined && t < b.tzT) return b.tz;
    const foot = [...players.values()].filter(p => p.alive && !p.ab && !craftOf(p)), cnt = (tm, i, r) => foot.filter(p => p.team === tm && zd(p.p, i) < r).length, air = flying(); let best = 0, bs = -1;
    MAP.points.forEach((P, i) => {
      const d = zd(b.p, i), mates = bots().filter(q => q !== b && q.alive && q.team === b.team && q.tz === i && !q.post && !(q.veh && vehOf(q) && vehOf(q).k === 'flak')).length; let s;
      if (b.team === 0) s = own(i) === 1 ? (i === luftMain(t) ? 1.8 : 1) * (isZone(i) ? 1 : 0.7) / (1 + d / 140) : cnt(1, i, 40) && !cnt(0, i, 15) ? 0.9 / (1 + d / 40) / (1 + mates) : 0;
      else if (!isZone(i)) s = 0; // Feldlager: nur als Überfall, siehe luftRaid
      else {
        const press = cnt(0, i, 45) + (air.some(v => zd(v.p, i) < 75) ? 2 : 0);
        s = (own(i) === 1 ? 0.8 + press : 1.1 + 0.4 / (1 + press)) / (1 + 0.8 * mates) / (1 + d / 110); // verlorene Zonen werden zurückgeholt
      }
      s *= rnd(0.65, 1.35); if (s > bs) { bs = s; best = i; }
    });
    const fresh = b.tz !== best; b.tz = best; b.tzT = t + (b.team ? rnd(8, 18) : rnd(30, 60)) * 1000;
    if (fresh) { // jeder zweite kommt nicht gerade, sondern von der Seite
      const P = MAP.points[best], dx = P[0] - b.p[0], dz = P[2] - b.p[2], d = Math.hypot(dx, dz); b.wp = null;
      if (d > 38 && Math.random() < 0.55) { const s = Math.random() < 0.5 ? -1 : 1, o = rnd(20, 42), k = rnd(0.55, 0.95), x = Math.max(-205, Math.min(205, b.p[0] + dx * k - dz / d * o * s)), z = b.p[2] + dz * k + dx / d * o * s; if (!isBlocked(x, z)) { b.wp = [x, z]; b.wpT = t + 25000; } }
    }
    return best;
  }
  function luftGoal(b) {
    const t = now(), near = (x, z, r) => [x + rnd(-r, r), z + rnd(-r, r)];
    if (b.post) { const f = vehs.find(v => v.id === b.post); if (f) return [f.p[0] + 0.2, f.p[2] - 2.2]; }
    if (b.boxGo && AL.box && AL.box.id === b.boxGo) return near(AL.box.p[0], AL.box.p[2], 2);
    if (b.qd) { const q = vehs.find(v => v.id === b.qd); if (q && !q.dead && quadSeat(q) >= 0 && t < b.qdT) return [q.p[0], q.p[2]]; b.qd = 0; }
    const i = luftZone(b, t), P = MAP.points[i], c = cp.pts[i];
    if (b.wp) { if (t > b.wpT || Math.hypot(b.wp[0] - b.p[0], b.wp[1] - b.p[2]) < 7) b.wp = null; else return b.wp; }
    if (b.team === 1 && own(i) === 1 && !c.n[0]) { // ruhig: dem gelandeten Osprey entgegen, Streife gehen oder in der Zone bleiben
      const v = flying().find(v => v.gnd && dist3(v.p, b.p) < 85); if (v && Math.random() < 0.55) return near(v.p[0], v.p[2], 16);
      if (Math.random() < 0.45) { const a = rnd(0, 6.283), r = rnd(P[3], P[3] + 20), x = P[0] + Math.cos(a) * r, z = P[2] + Math.sin(a) * r; if (!isBlocked(x, z)) return [x, z]; }
      return near(P[0], P[2], P[3] * 0.65);
    }
    if (b.team === 0 && !c.n[0]) { // Flak am Weg ausschalten, bevor der nächste Osprey kommt
      const f = flaks().filter(q => !q.dead && dist3(q.p, b.p) < 55).sort((a, c) => dist3(a.p, b.p) - dist3(c.p, b.p))[0];
      if (f && (b.id + AL.boxN + AL.got.length) % 2) { const dx = b.p[0] - f.p[0], dz = b.p[2] - f.p[2], d = Math.hypot(dx, dz) || 1; return d > 15 ? [f.p[0] + dx / d * 11, f.p[2] + dz / d * 11] : near(b.p[0], b.p[2], 3); }
    }
    return near(P[0], P[2], P[3] * 0.55);
  }
  // Kommt man von hier zu Fuß zu einer roten Zone? (sonst steigt kein Trupp aus)
  function luftReach(p) { const i = nearZone(p, zonesOf(1)), c = cellOf(p[0], p[2]); if (i < 0) return false; const P = MAP.points[i]; return c >= 0 && nearestFree(c) >= 0 && !!findPath(p[0], p[2], P[0], P[2]); }
  // ---- Gegenstoß: Von Zeit zu Zeit zieht ein roter Trupp los und überfällt ein Feldlager am Strand
  function luftRaid(t) {
    if (t >= AL.raidAt) {
      AL.raidAt = t + rnd(90, 150) * 1000; const C = zonesOf(0).filter(i => !isZone(i)), L = bots().filter(b => b.alive && b.team === 1 && !b.veh && !b.post && !b.qd);
      if (C.length && L.length > 4) {
        const z = anyOf(C), T = L.sort((a, b) => zd(a.p, z) - zd(b.p, z)).slice(0, 3 + Math.floor(Math.random() * 3)); AL.raid = { z, end: t + 100000 }; AL.raidN++;
        for (const b of T) { b.tz = z; b.tzT = t + 100000; b.wp = null; b.boxGo = 0; if (b.ai) b.ai.path = null; }
        for (const p of players.values()) if (p.conn && p.team === 1) p.conn.send({ t: 'lmsg', k: 'raid', i: z });
      }
    }
    if (AL.raid && (t > AL.raid.end || own(AL.raid.z) === 1)) AL.raid = null;
    if (t >= AL.quadAt) { // freie Quads mit zwei Bots in der Nähe besetzen
      AL.quadAt = t + 5000;
      for (const v of vehs) if (v.k === 'mquad' && !v.dead && !v.seat[0] && !v.seat[1] && Math.random() < 0.4) {
        const tm = v.home.team, L = bots().filter(b => b.alive && b.team === tm && !b.veh && !b.ab && !b.post && !b.qd && !onShip(b.p) && !b.ai.visible && dist3(b.p, v.p) < 45).sort((a, b) => dist3(a.p, v.p) - dist3(b.p, v.p)).slice(0, 2);
        if (L.length === 2 && !bots().some(b => b.qd === v.id)) for (const b of L) { b.qd = v.id; b.qdT = t + 20000; b.wp = null; b.ai.path = null; }
      }
    }
  }
  const quadSeat = v => !v.seat[0] ? 0 : !v.seat[1] ? 1 : -1;
  // ---- Bot am Lenker: dem Wegenetz bis kurz vors Ziel folgen, dann steigen beide ab
  function luftDrive(b, v, t, dt) {
    const A = v.dr && v.dr.by === b.id ? v.dr : (v.dr = { by: b.id, at: t, pi: 0 }), mate2 = players.get(v.seat[1]); v.lastUse = t; b.p = S.vehMat(v, 0, 0.5, 0); b.fl = 0;
    const off = () => { for (const q of [b, mate2]) if (q && q.bot && q.veh) { const s = q.veh.s; leaveVeh(q); q.p = S.vehMat(v, s ? 1.5 : -1.5, 0, 0); q.p[1] = gy(q.p[0], q.p[2], v.p[1] + 0.5); q.qd = 0; q.ai.path = null; q.ai.scanAt = 0; } v.dr = null; };
    if (!mate2 && t - A.at < 12000) { v.spd = 0; return; }
    if (!A.path) {
      const C = zonesOf(1 - b.team).filter(i => b.team === 0 || isZone(i)).sort((i, j) => zd(v.p, i) * rnd(0.6, 1.4) - zd(v.p, j) * rnd(0.6, 1.4)); A.z = b.team === 1 && AL.raid ? AL.raid.z : C.length ? C[0] : luftZone(b, t);
      const P = MAP.points[A.z]; A.path = findPath(v.p[0], v.p[2], P[0], P[2]); A.pi = 0; if (!A.path) return off(); b.tz = A.z; b.tzT = t + 60000; if (mate2 && mate2.bot) { mate2.tz = A.z; mate2.tzT = t + 60000; }
    }
    const w = A.path[A.pi]; if (!w || zd(v.p, A.z) < 24 || t - A.at > 90000) return off();
    const dx = w[0] - v.p[0], dz = w[1] - v.p[2], d = Math.hypot(dx, dz); if (d < 0.6) { A.pi++; return; }
    let dy = (Math.atan2(-dx, -dz) - v.yaw) % 6.28319; if (dy > Math.PI) dy -= 6.28319; if (dy < -Math.PI) dy += 6.28319; v.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, dy));
    const sp = Math.abs(dy) > 0.9 ? 2 : Math.min(11, 3 + d * 1.2); v.spd += Math.max(-14 * dt, Math.min(6 * dt, sp - v.spd)); const m = Math.min(d, v.spd * dt);
    v.p = [v.p[0] + dx / d * m, v.p[1], v.p[2] + dz / d * m]; v.p[1] = S.groundAt(v.p[0], v.p[1] + 0.8, v.p[2]);
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), g = (a, c) => S.terrainH(v.p[0] + fx * a - fz * c, v.p[2] + fz * a + fx * c), k = Math.min(1, dt * 6); v.pitch += (Math.atan2(g(1.2, 0) - g(-1.2, 0), 2.4) - v.pitch) * k; v.roll += (Math.atan2(g(0, -0.6) - g(0, 0.6), 1.2) - v.roll) * k; b.yaw = v.yaw; b.pitch = 0; v.lastMove = t;
    b.p = S.vehMat(v, 0, 0.5, 0);
  }
  // ---- ein Bot pro Takt: true = erledigt, false = normale Soldaten-KI
  function luftBot(b, t, dt) {
    if (b.veh) { const v = vehOf(b); if (!v) { b.veh = null; return true; } b.fl = v.vel ? 1 : 0; b.slot = 0; if (v.k === 'mquad' && b.veh.s === 0) luftDrive(b, v, t, dt); else if (!v.vel) { if (v.k === 'mquad' && !v.seat[0]) { if (!b.qdL) b.qdL = t; if (t - b.qdL > 8000) { b.qdL = 0; leaveVeh(b); b.p = S.vehMat(v, 1.5, 0, 0); b.p[1] = gy(b.p[0], b.p[2], v.p[1] + 0.5); b.qd = 0; return true; } } else b.qdL = 0; mountTick(b, v, t, dt); } else b.yaw = v.yaw; return true; }
    if (b.ab) { airTick0(b, t, dt); return true; }
    if (b.air && b.air.st === 'run') { const y0 = b.p[1], w = b.air.path[0]; if (!w || walk(b, w[0], w[1], 5, dt, y0)) { if (w) b.air.path.shift(); if (!b.air.path.length) { b.air = null; b.ai.path = null; } } b.fl = 0; return true; }
    if (b.team === 0 && onShip(b.p)) { deckTick(b, t, dt); return true; }
    b.air = null;
    if (b.post) { const f = vehs.find(v => v.id === b.post); if (f && !f.dead && !f.seat[1] && Math.hypot(f.p[0] - b.p[0], f.p[2] - b.p[2]) < 3.2) { b.post = 0; sit(b, f, 1); return true; } }
    if (b.qd) { const q = vehs.find(v => v.id === b.qd), s = q && !q.dead ? quadSeat(q) : -1; if (s >= 0 && Math.hypot(q.p[0] - b.p[0], q.p[2] - b.p[2]) < 3.4) { b.qd = 0; sit(b, q, s); return true; } }
    botTick(b, t, dt);
    if (b.team === 0 && !b.ai.visible) shootGun(b, t, dt);
    return true;
  }
  // Angreifer ohne Gegner vor sich: Flak in Reichweite beschießen
  function shootGun(b, t, dt) {
    const ai = b.ai, key = botKey(b), w = WEAPONS[key]; if (w.melee || w.cls === 'bow' || t < ai.reloadUntil) return;
    const eye = [b.p[0], b.p[1] + PLAYER.EYE, b.p[2]], f = flaks().find(q => !q.dead && dist3(q.p, b.p) < 32 && S.losClear(eye, [q.p[0], q.p[1] + 1.7, q.p[2]])); if (!f) return;
    const dx = f.p[0] - b.p[0], dz = f.p[2] - b.p[2], off = turnTo(b, Math.atan2(-dx, -dz), Math.atan2(f.p[1] + 1.7 - eye[1], Math.hypot(dx, dz)), 12, dt);
    if (off > 0.3 || t < ai.nextFire) return;
    const st = S.stats(key, b.lo.att[key]), e = [f.p[0] + rnd(-0.4, 0.4), f.p[1] + rnd(1.2, 2), f.p[2] + rnd(-0.4, 0.4)];
    broadcast({ t: 'shot', id: b.id, e: [e.map(r2)], w: key, s: st.sup ? 1 : 0 }); b.protUntil = 0;
    ai.nextFire = t + 60000 / w.rpm * (w.auto ? 1 : 1.6); if (w.auto && ++ai.burst >= 6) { ai.burst = 0; ai.nextFire = t + 500; } if (--ai.mag <= 0) { ai.mag = st.mag; ai.reloadUntil = t + st.reload * 1000; }
    if (Math.random() < 0.7) vDamage(f, b, w.dmg * w.pellets * 0.4);
  }
  // ---- auf dem Schiff: an Bord gehen, sobald der Osprey mit Pilot auf dem Deck steht
  function deckTick(b, t, dt) {
    const ready = v => !v.dead && v.gnd && onShip(v.p) && v.seat[0] && !(v.ap && v.ap.go), all = vehs.filter(v => v.vel).sort((x, y) => Math.abs(x.p[0] - b.p[0]) - Math.abs(y.p[0] - b.p[0]));
    const v = (b.air && b.air.path && all.find(v => v.id === b.air.v)) || all.find(ready) || all[0], y0 = MAP.luft.ship[1] + 0.06, ok = v && ready(v); b.fl = 0; b.slot = 0;
    const A = b.air || (b.air = { st: 'wait', at: t + rnd(200, 1500) });
    if (!ok) { A.st = 'wait'; A.path = null; A.at = t + rnd(300, 1500); if (v && !v.dead) turnTo(b, Math.atan2(-(v.p[0] - b.p[0]), -(v.p[2] - b.p[2])), 0, 4, dt); return; }
    if (t < A.at) return;
    if (!A.path) { A.st = 'go'; A.v = v.id; A.path = around(v, b.p).reverse(); }
    const w = A.path[0]; if (walk(b, w[0], w[1], 5, dt, y0)) { A.path.shift(); if (!A.path.length) { b.air = { st: 'in', q: 0, i: freeBench(v) }; b.ab = { v: v.id, l: S.rigLocal(v, b.p) }; } }
  }
  function freeBench(v) { const u = new Set(); for (const q of players.values()) if (q.ab && q.ab.v === v.id && q.air) u.add(q.air.i); for (const i of [6, 7, 4, 5, 8, 9, 2, 3, 10, 11, 0, 1]) if (!u.has(i)) return i; return 0; }
  // ---- im Laderaum: zum Platz gehen, sitzen, nach der Landung aussteigen
  function airTick0(b, t, dt) {
    const v = vehs.find(q => q.id === b.ab.v); if (!v || v.dead) { b.ab = null; return; }
    if (!b.air || b.air.i === undefined) b.air = { st: 'in', q: 0, i: freeBench(v) };
    const A = b.air, s = { l: b.ab.l.slice(), ly: b.yaw - v.yaw }, q = SEATK(A.i); b.fl = 0; b.slot = 0;
    const out = v.gnd && v.drop && !onShip(v.p) && t > (v.dropAt || 0) + (11 - A.i) * 160;
    if (out && A.st !== 'out') { A.st = 'out'; A.q = 0; }
    if (A.st === 'in') { if (!A.q) { if (inner(s, 0, q[2], s.l[2] > 6.3 && !v.gnd ? 20 : 3.4, dt)) A.q = 1; } else if (inner(s, q[0], q[2], 2, dt)) { A.st = 'sit'; s.l = q.slice(0, 3); s.ly = q[3]; } }
    else if (A.st === 'sit') { s.l = q.slice(0, 3); s.ly = q[3]; }
    else if (!v.gnd && s.l[2] < 6) { A.st = 'in'; A.q = 1; }
    else if (!A.q) { if (inner(s, 0, s.l[2], 2.2, dt)) A.q = 1; }
    else if (inner(s, 0, 8.3, 4, dt)) { // unten: seitlich am Osprey vorbei nach vorne
      b.p = S.vehMat(v, 0, 0.1, 8.3); b.p[1] = gy(b.p[0], b.p[2], b.p[1]); b.tz = undefined; if (Math.random() < 0.8 && own(v.sq) === 1) { b.tz = v.sq; b.tzT = t + rnd(40, 80) * 1000; b.wp = null; } const P = MAP.points[luftZone(b, t)], l = S.rigLocal(v, [P[0], v.p[1], P[2]]); b.ab = null; b.ai.path = null;
      b.air = l[2] < 9 ? { st: 'run', path: around(v, [P[0], 0, P[2]]).slice(1).filter(w => !isBlocked(w[0], w[1])) } : null; if (b.air && !b.air.path.length) b.air = null; return;
    }
    b.ab.l = s.l; b.yaw = v.yaw + s.ly; b.pitch = 0;
  }
  // ---- Bot am Geschütz (Bord-Minigun oder Flak)
  function mountTick(b, v, t, dt) {
    const T = S.VEH[v.k], PT = T.pit || [-0.4, 0.7], ai = b.ai, w = WEAPONS[T.w], sk = SKILLS[botSkill], flak = v.k === 'flak', own = v.po; b.p = S.gunFoot(v);
    if (v.dead) { if (!own) leaveVeh(b); return; }
    const old = S.setRigs(vehs.filter(q => q.vel && q !== own)); // der eigene Rumpf nimmt dem Schützen nicht die Sicht
    try {
      const pv = S.vehMat(v, T.gun[0], T.gun[1], T.gun[2]), aimOf = q => q.vel ? [q.p[0], q.p[1] + 2.4, q.p[2]] : q.k ? [q.p[0], q.p[1] + 1.2, q.p[2]] : [q.p[0], q.p[1] + 1.1, q.p[2]];
      const angles = a => { const dx = a[0] - pv[0], dy = a[1] - pv[1], dz = a[2] - pv[2]; return [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)), Math.hypot(dx, dy, dz)]; };
      const fits = g => { if (g[1] < PT[0] - (own ? 0.3 : 0) || g[1] > PT[1]) return false; if (!T.arc) return true; let d = (g[0] - v.yaw) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return Math.abs(d) < T.arc; };
      const sees = (a, q) => { const d = dist3(a, pv) || 1, r = q.vel ? 2.6 : q.k ? 1.5 : 0.4, k = Math.max(0, d - r) / d; if (smokes.some(s => S.segSphere(pv, a, s.p, NADES.smoke.radius))) return false; return S.losClear([pv[0] + (a[0] - pv[0]) * 1.3 / d, pv[1] + (a[1] - pv[1]) * 1.3 / d, pv[2] + (a[2] - pv[2]) * 1.3 / d], [pv[0] + (a[0] - pv[0]) * k, pv[1] + (a[1] - pv[1]) * k, pv[2] + (a[2] - pv[2]) * k]); };
      if (t >= ai.scanAt) {
        ai.scanAt = t + 220; let best = null, bd = 1e9; const L = [];
        if (flak) { for (const q of vehs) if (q.vel && !q.dead && !onShip(q.p)) L.push([q, 150 - 95 * AL.fog, 0]); } else if (b.team === 0) for (const q of flaks()) if (!q.dead) L.push([q, 130 - 75 * AL.fog, 10]);
        for (const q of players.values()) if (q.alive && q.team !== b.team && !q.veh && !q.ab && t >= q.protUntil) L.push([q, flak ? 45 : 110 - 60 * AL.fog, flak ? 200 : 0]);
        for (const [q, R, add] of L) { const a = aimOf(q), g = angles(a); if (g[2] > R || !fits(g) || g[2] + add >= bd || !sees(a, q)) continue; bd = g[2] + add; best = q; }
        if (best !== ai.mt) { ai.mt = best; ai.reactAt = t + sk.react * rnd(0.8, 1.3); }
      }
      const q = ai.mt;
      if (!q || q.dead || q.alive === false) { const y = flak ? Math.atan2(-(MAP.luft.ship[0] - pv[0]), -(MAP.luft.ship[2] - pv[2])) : v.yaw; turnTo(b, y, 0.1, 1.5, dt); v.ty = b.yaw; v.tp = b.pitch; return; }
      const a = aimOf(q), g = angles(a), off = turnTo(b, g[0], g[1], flak ? 5 : 8, dt); v.ty = b.yaw; v.tp = b.pitch;
      if (t < ai.reactAt || off > 0.12 || !fits(g)) return;
      if (t < ai.nextFire) return;
      const iv = flak ? 60000 / w.rpm : 100; ai.nextFire = Math.max(t, ai.nextFire + iv) > t + iv ? t + iv : Math.max(t, ai.nextFire + iv); b.protUntil = 0;
      ai.heat = (ai.heat || 0) + 1; if (ai.heat >= (flak ? 9 : 14)) { ai.heat = 0; ai.nextFire = t + rnd(900, 1700); }
      const er = sk.err * (flak ? 0.42 : 0.3), dy = g[0] + gauss() * er, dp = g[1] + gauss() * er, D = [-Math.sin(dy) * Math.cos(dp), Math.sin(dp), -Math.cos(dy) * Math.cos(dp)], o = pv.map((c, i) => c + D[i] * 1.3);
      const mh = S.rayBoxes(o[0], o[1], o[2], D[0], D[1], D[2], 240); let best = mh ? mh.t : 240, hit = null, zone = 1, hv = mh && mh.b && mh.b.rig ? vehs.find(x => x.id === mh.b.rig) : null;
      for (const p of players.values()) { if (p === b || !p.alive || p.ab) continue; const r = S.rayPlayer(o[0], o[1], o[2], D[0], D[1], D[2], p.p, p.fl & 1); if (r && r.t < best) { best = r.t; hit = p; zone = r.zone; hv = null; } }
      for (const x of vehs) { if (x === v || x.dead || x.vel || x.par) continue; const r = S.rayVeh(o[0], o[1], o[2], D[0], D[1], D[2], x); if (r >= 0 && r < best) { best = r; hv = x; hit = null; } }
      broadcast({ t: 'shot', id: b.id, e: [[r2(o[0] + D[0] * best), r2(o[1] + D[1] * best), r2(o[2] + D[2] * best)]], w: T.w, s: 0 });
      const dm = w.dmg * S.falloff(w, best);
      if (hit) applyDamage(hit, b, dm * S.zoneMult(w, zone), T.w, zone, pv); else if (hv) vDamage(hv, b, dm * (hv.vel ? craftMul(w) : 0.4));
    } finally { S.setRigs(old); }
  }
  // ---- Bot-Pilot: Trupp laden, anfliegen, absetzen, zurück. ap.st: 'load' | 'fly' | 'land' | 'drop' | 'back'
  function luftPilot(v, b, t, dt) {
    const ship = { n: 'Schiff', p: v.home.p, ship: 1 };
    const I = { on: 1, fwd: 0, turn: 0, side: 0, up: 0 }, cl = (x, a, c) => Math.max(a, Math.min(c, x));
    const troops = () => [...players.values()].filter(p => p.alive && p.ab && p.ab.v === v.id);
    let A = v.ap;
    if (!A) A = v.ap = v.gnd ? { st: onShip(v.p) ? 'load' : 'drop', at: t } : troops().length ? luftFly(v, t) : luftFly(v, t, ship);
    if (A.st === 'load') {
      const on = troops(), ground = [...players.values()].filter(p => p.alive && p.team === 0 && !p.veh && !p.ab && onShip(p.p)), human = ground.some(p => !p.bot), ready = on.filter(p => !p.bot || (p.air && p.air.st === 'sit')).length;
      if (!ready && !(mainOf(0).length && AL.res < 4 && t - A.at > 9000)) { if (!on.length) A.at = Math.max(A.at, t - 9000); return I; }
      if (!A.first) { A.first = t; A.max = rnd(7, 15) * 1000; } const w = t - A.first;
      if (on.length > ready ? w < 20000 : ground.length && w < (human ? 25000 : A.max)) return I;
      if (w < 2500) return I;
      v.ap = Object.assign(luftFly(v, t), { go: 1 }); broadcast({ t: 'lmsg', k: 'go', n: v.ap.to.n }); return I;
    }
    if (A.st === 'drop') {
      const on = troops(), rep = luftPad(v) && v.hp < S.VEH.v22.hp * 0.7;
      if (!v.gnd) { v.ap = null; return I; }
      if (t - A.at < 3500 || ((on.some(p => p.bot) && v.drop) ? t - A.at < 12000 : on.some(p => !p.bot) && t - A.at < 9000) || (rep && t - A.at < 15000)) return I;
      v.ap = luftFly(v, t, on.some(p => p.bot) ? null : ship); return I;
    }
    // Flug zum Ziel
    // Viel abbekommen: andere Absetzstelle suchen, oder mit letzter Kraft zurück
    if (!A.to.ship && !A.down && !v.gnd) {
      if (A.hp - v.hp > S.VEH.v22.hp * 0.28 && !A.re) { AL.hot[A.to.n] = t; const o = A.to, B = luftFly(v, t); if (B.to !== o) { A = v.ap = Object.assign(B, { re: 1, via: [] }); luftTell(v, 'divert', B.to.n); } else A.re = 1; }
      else if (v.hp < S.VEH.v22.hp * 0.25 && Math.hypot(A.to.p[0] - v.p[0], A.to.p[2] - v.p[2]) > 80) { A = v.ap = luftFly(v, t, ship); luftTell(v, 'divert', 'Schiff'); }
    }
    const T = A.to.p; while (A.via.length && Math.hypot(A.via[0][0] - v.p[0], A.via[0][1] - v.p[2]) < (v.plane ? 50 : 25)) A.via.shift();
    const W = A.via[0] || [T[0], T[2]], dx = W[0] - v.p[0], dz = W[1] - v.p[2], da = Math.hypot(dx, dz), d = A.via.length ? da + Math.hypot(W[0] - T[0], W[1] - T[2]) : da, fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), agl = v.agl === undefined ? 0 : v.agl;
    if (v.gnd) { if (d < 6 && t - A.at > 3000) { v.ap = { st: A.to.ship ? 'load' : 'drop', at: t }; return I; } I.up = v.rpm > 0.95 ? 1 : 0; return I; }
    if (A.to.ship && t - A.at > 90000 && d > 60) A.at = t;
    let need = T[1] + 16 + (d > 70 ? A.alt : 0); for (const q of [0, 30, 60, 95]) { if (q > da + 12 && q) break; const g = withNoRigs(() => S.flyGround(v.p[0] + dx / (da || 1) * q, S.FLY.CEIL + 5, v.p[2] + dz / (da || 1) * q)); need = Math.max(need, g.y + (q ? 22 : 15)); }
    const wrap = a => { a %= 6.28319; return a > Math.PI ? a - 6.28319 : a < -Math.PI ? a + 6.28319 : a; };
    const landing = d < 3.2 || (A.down && d < 7), yawTo = d > 28 ? Math.atan2(-dx, -dz) : A.to.ship ? v.home.yaw : Math.atan2(-(A.look[0] - T[0]), -(A.look[2] - T[2])), dy = wrap(yawTo - v.yaw);
    I.turn = cl(dy * 1.6, -1, 1);
    if (v.plane) { if (d < 135) v.plane = 0; } else if (d > 185 && agl > 12 && Math.abs(dy) < 0.3 && v.p[1] > need - 4) v.plane = 1;
    if (v.tilt > 0.3) { I.fwd = d < 150 ? -1 : 0.6; I.up = cl((need - v.p[1]) * 0.15, -0.6, 1); return I; }
    if (landing) { A.down = 1; I.up = -1; } else { A.down = 0; I.up = cl((need + cl((d - 20) * 0.1, 0, 8) - v.p[1]) * 0.35, -1, 1); }
    const climb = v.p[1] < need - 7 && !A.down ? 0.25 : 1, sp = Math.min(17, d * 0.3) * climb, vx = dx / (da || 1) * sp, vz = dz / (da || 1) * sp, f = vx * fx + vz * fz, sd = vx * rx + vz * rz;
    I.fwd = cl(f > 0 ? f / S.FLY.HOV : f / S.FLY.BACK, -1, 1); I.side = cl(sd / S.FLY.SIDE, -1, 1);
    return I;
  }
  function luftTell(v, k, n) { for (const p of players.values()) if (p.conn && (craftOf(p) === v || (p.ab && p.ab.v === v.id))) p.conn.send({ t: 'lmsg', k, n }); }
  // Neuer Flug: Ziel, Umweg über eine Flanke und Höhe sind jedes Mal anders
  function luftFly(v, t, to) {
    to = to || luftLZ(v, t); const T = to.p, far = Math.hypot(T[0] - v.p[0], T[2] - v.p[2]), i = nearZone(T, zonesOf(1)), A = { st: 'fly', to, at: t, hp: v.hp, via: [], alt: to.ship ? 0 : anyOf([0, 0, 8, 18, 30]), look: MAP.points[i < 0 ? 0 : i] }; if (!to.ship && v !== craft0()) A.alt += 9;
    if (far > 95 && Math.random() < 0.7) { const s = Math.random() < 0.5 ? -1 : 1, k = rnd(0.4, 0.65); A.via.push([s * rnd(60, 215), v.p[2] + (T[2] - v.p[2]) * k]); }
    v.lzn = to.ship ? v.lzn : to.n; return A;
  }
  // Absetzstelle nach Lage: nah an einer roten Zone, wenig besetzte Flak und Gegner, zuletzt nicht beschossen; dazu etwas Zufall
  function luftLZ(v, t) {
    const R = zonesOf(1), main = luftMain(t), guns = flaks().filter(f => !f.dead && f.seat[1]), foes = [...players.values()].filter(p => p.alive && p.team === 1 && !p.veh), weak = v.hp < S.VEH.v22.hp * 0.6 ? 1.8 : 1; let best = null, bs = 1e9;
    for (const L of MAP.luft.lz) {
      const P = [L.p[0], L.p[1], L.p[2]], dz = Math.min(...R.map(i => zd(P, i) * (i === main ? 0.65 : 1))); let s = dz + rnd(0, 65);
      for (const f of guns) s += Math.max(0, 1 - dist3(f.p, P) / 95) * 75 * weak; for (const q of foes) if (dist3(q.p, P) < 32) s += 14; if (vehs.some(o => o.vel && o !== v && !o.dead && ((o.ap && o.ap.to && o.ap.to.n === L.n) || Math.hypot(o.p[0] - P[0], o.p[2] - P[2]) < 30))) s += 400;
      if (AL.hot[L.n] && t - AL.hot[L.n] < 100000) s += 55; if (dz > 85) s += 60; if (v.lzn === L.n) s += 30;
      if (L.pad !== undefined && own(L.pad) === 0 && v.cargo && AL.res < 5) s -= 50; // Nachschub vorne fehlt
      if (s < bs) { bs = s; best = L; }
    }
    return best;
  }
  // Landung: einmal prüfen, ob der Trupp von hier weiterkommt
  function luftLanded(t) {
    for (const v of vehs) if (v.vel) {
      if (v.dead || !v.gnd) { v.drop = undefined; continue; }
      if (v.drop !== undefined || onShip(v.p)) continue;
      v.drop = luftReach(v.p); v.dropAt = t + 300; v.sq = nearZone(v.p, zonesOf(1)); // der Trupp bleibt meist zusammen
      const n = [...players.values()].filter(p => p.bot && p.ab && p.ab.v === v.id).length, pl = players.get(v.seat[0]);
      if (pl && pl.conn && n) pl.conn.send({ t: 'lmsg', k: v.drop ? 'out' : 'nodrop', n });
    }
  }
  // ---- Platz tauschen: Mensch und Bot tauschen Körper, Seite und Sitz. Name, Kills und Waffenwahl bleiben bei der Person.
  const BODY = ['p', 'yaw', 'pitch', 'fl', 'hp', 'maxHp', 'alive', 'ab', 'team', 'hue', 'armor', 'respawnAt', 'protUntil'];
  function swapBodies(h, b) {
    const hv = vehOf(h), hs = h.veh && h.veh.s, bv = vehOf(b), bs = b.veh && b.veh.s;
    for (const k of BODY) { const x = h[k]; h[k] = b[k]; b[k] = x; }
    const nd = h.nades; h.nades = b.nades; b.nades = nd;
    h.veh = b.veh = null; if (hv) hv.seat[hs] = 0; if (bv) bv.seat[bs] = 0;
    if (hv && b.alive) { hv.seat[hs] = b.id; b.veh = { id: hv.id, s: hs }; }
    if (bv) { bv.seat[bs] = h.id; h.veh = { id: bv.id, s: bs }; }
    for (const v of [hv, bv]) if (v) { v.lastUse = v.lastMove = now(); if (v.vel) v.ap = null; }
    h.hist = []; b.hist = []; h.ready = true; b.ready = true; h.post = b.post = 0; h.air = b.air = null; resetAI(b); h.lastShot = {};
    if (!b.alive) b.respawnAt = Math.max(b.respawnAt || 0, now() + 3000);
    h.sSeq = 0; h.sw = (h.sw || 0) + 1;
    if (h.loNext) h.lo = h.loNext;
    const tk = S.toolOf(mode, h.lo); h.toolN = tk ? S.TOOLS[tk].count : 0;
    if (h.ab && h.ab.l[1] > S.OSPREY.floor + 0.3) { const c = vehs.find(v => v.id === h.ab.v); h.ab = { v: h.ab.v, l: [0, S.OSPREY.floor + 0.02, h.ab.l[2]] }; if (c) h.p = S.vehMat(c, 0, h.ab.l[1], h.ab.l[2]); } // von der Sitzbank in den Gang stellen
    const row = p => [p.id, p.team, p.hue, p.alive ? 1 : 0];
    broadcast({ t: 'swap', h: h.id, b: b.id, r: [row(h), row(b)], pb: b.alive ? b.p.map(r2) : 0, vs: [hv, bv].filter(Boolean).map(v => [v.id, v.seat[0], v.seat[1]]),
      p: h.p.map(r2), yaw: r3(h.yaw), hp: h.hp, ab: h.ab ? [h.ab.v].concat(h.ab.l.map(r2)) : 0, lo: h.lo, nd: h.nades, tn: h.toolN, sw: h.sw });
  }
  function luftSwap(pl, b) {
    if (!luft() || !AL || state !== 'play') return;
    const t = now(), no = why => { if (pl.conn) pl.conn.send({ t: 'noswap', why }); };
    if (!b || !b.bot) return no('real'); // echte Spieler werden nie verdrängt
    if (!b.alive) return no('dead');
    if (t - (pl.swapT || 0) < 500) return;
    if (b.team !== pl.team && humans() > 1 && t - (pl.sideT || 0) < 15000) return no('side'); // online: Seitenwechsel nur alle 15 Sekunden
    if (b.team !== pl.team) pl.sideT = t;
    pl.swapT = t; swapBodies(pl, b);
  }
  // Mensch verlässt das Spiel: ein neuer Bot übernimmt Platz und Körper
  function luftLeave(p) {
    if (!AL || !p.alive) return;
    const b = addBot(p.team); for (const k of BODY) b[k] = p[k]; b.nades = Object.assign({}, p.nades); b.ready = true;
    broadcast({ t: 'spawn', id: b.id, p: b.p.map(r2), yaw: r2(b.yaw), lvl: 0, lo: b.lo, nd: b.nades, tn: 0, ar: 0 });
    const v = vehOf(p); if (v) { const s = p.veh.s; v.seat[s] = b.id; b.veh = { id: v.id, s }; p.veh = null; vehMsg(v); }
  }
  // ---- Trupps (sechs Soldaten je Auftrag) und Ziele
  const SQ = 6, rampY = z => z < 3.8 ? S.OSPREY.floor : Math.max(0.06, S.OSPREY.floor - (z - 3.8) * 0.3), SEATK = i => S.OSPREY.bench[i];
  function flugReset() {
    FL = null; if (!MAP.flug || !MAP.flug.missions) return;
    FL = { i: 0, phase: 0, next: 0, tr: [], v: 0, score: 0, kills: 0, tg: MAP.flug.targets.map((d, i) => ({ i, d, k: d.k, p: [d.x || 0, 0, d.z || 0], yaw: d.yaw || 0, a: d.a || 0, hp: S.TARGETS[d.k].hp, dead: false, at: 0 })) };
    for (const g of FL.tg) tPlace(g);
    squad(0);
  }
  const mis = () => MAP.flug.missions[FL.i % MAP.flug.missions.length], zone = i => MAP.flug.lz[i];
  const gy = (x, z, y0) => { const o = S.setRigs([]), q = S.rayBoxes(x, y0 + 4, z, 0, -1, 0, 40); S.setRigs(o); return q ? y0 + 4 - q.t : y0; };
  function spot(Z, i) { const a = ((i % 3) - 1) * 1.5, b = (i / 3 | 0) * 1.5, alongZ = Math.abs(Z.p[0] - Z.wait[0]) > Math.abs(Z.p[2] - Z.wait[1]); const x = Z.wait[0] + (alongZ ? -b * Math.sign(Z.p[0] - Z.wait[0]) : a), z = Z.wait[1] + (alongZ ? a : -b * Math.sign(Z.p[2] - Z.wait[1])); return [x, Math.max(Z.p[1] - 0.6, gy(x, z, Z.p[1] + 1)), z]; }
  function squad(i) { const Z = zone(mis()[0]); FL.tr = []; for (let k = 0; k < SQ; k++) { const p = spot(Z, k); FL.tr.push({ id: k, st: 'wait', p, yaw: Math.atan2(-(Z.p[0] - p[0]), -(Z.p[2] - p[2])), v: 0, l: null, path: null, at: 0 }); } FL.v = 0; }
  // Weg um den Osprey herum: hinter der Rampe, dann seitlich außerhalb der Gondeln nach vorne
  function around(v, w) { const l = S.rigLocal(v, w), s = l[0] < 0 ? -1 : 1, W = (x, z) => { const q = S.vehMat(v, x, 0, z); return [q[0], q[2]]; }, P = [W(0, 8.6)]; if (l[2] < 8.5) { P.push(W(s * 10.5, 9.6)); P.push(W(s * 10.5, Math.max(-11, l[2]))); } return P; }
  function walk(s, tx, tz, sp, dt, y0) { const dx = tx - s.p[0], dz = tz - s.p[2], d = Math.hypot(dx, dz), m = sp * dt; if (d <= m) { s.p = [tx, gy(tx, tz, y0), tz]; return true; } s.p = [s.p[0] + dx / d * m, 0, s.p[2] + dz / d * m]; s.p[1] = Math.max(y0 - 1.5, gy(s.p[0], s.p[2], y0 - 1)); s.yaw = Math.atan2(-dx, -dz); return false; }
  function inner(s, tx, tz, sp, dt) { const dx = tx - s.l[0], dz = tz - s.l[2], d = Math.hypot(dx, dz), m = sp * dt; if (d <= m) s.l = [tx, 0, tz]; else { s.l = [s.l[0] + dx / d * m, 0, s.l[2] + dz / d * m]; s.ly = Math.atan2(-dx, -dz); } s.l[1] = rampY(s.l[2]); return d <= m; }
  function flugTick(t, dt) {
    for (const g of FL.tg) { // Ziele bewegen und neu aufstellen
      if (g.dead) { if (t >= g.at) { g.dead = false; g.hp = S.TARGETS[g.k].hp; } continue; }
      if (g.d.c) { const c = Math.cos(g.a), s = Math.sin(g.a); g.a += g.d.v * dt / Math.hypot(g.d.r[0] * s, g.d.r[1] * c); tPlace(g); }
    }
    const [a, b] = mis(), A = zone(a), B = zone(b), y0 = FL.phase === 0 ? A.p[1] : B.p[1];
    const manned = v => [...players.values()].some(p => p.alive && (craftOf(p) === v || (p.ab && p.ab.v === v.id)));
    const landed = Z => vehs.find(v => v.vel && !v.dead && v.gnd && dist3(v.p, Z.p) < Z.r && manned(v)); // nur in einen besetzten Osprey steigt der Trupp ein
    if (FL.v) { const v = vehs.find(q => q.id === FL.v); if (!v || v.dead) { FL.v = 0; if (FL.tr.some(s => s.l)) { FL.phase = 0; squad(); broadcast({ t: 'fmsg', k: 'lost' }); return; } } }
    if (FL.phase === 0) {
      let v = FL.v ? vehs.find(q => q.id === FL.v) : landed(A);
      if (v && !FL.v && t >= FL.next) { FL.v = v.id; FL.tr.forEach((s, i) => { if (s.st === 'wait') { s.st = 'go'; s.at = t + 500 + i * 450; s.path = null; } }); broadcast({ t: 'fmsg', k: 'go' }); }
      if (!FL.v) v = null;
      for (const s of FL.tr) {
        if (s.st === 'go') {
          if (!v || !v.gnd || dist3(v.p, A.p) > A.r) { s.st = 'back'; continue; }
          if (t < s.at) continue;
          if (!s.path) s.path = around(v, s.p).reverse();
          const w = s.path[0];
          if (walk(s, w[0], w[1], 4.6, dt, y0)) { s.path.shift(); if (!s.path.length) { s.st = 'in'; s.v = v.id; s.l = [0, 0.06, 8.2]; s.l = S.rigLocal(v, s.p); s.q = 0; } }
        } else if (s.st === 'in') {
          const q = SEATK(s.id);
          if (s.q === 0) { if (inner(s, 0, q[2], s.l[2] > 6.5 && !v.gnd ? 20 : 3, dt)) s.q = 1; }
          else if (inner(s, q[0], q[2], 1.8, dt)) { s.st = 'sit'; s.l = q.slice(0, 3); s.ly = q[3]; broadcast({ t: 'fmsg', k: 'in', n: FL.tr.filter(x => x.st === 'sit').length }); }
        } else if (s.st === 'back') { const q = spot(A, s.id); if (walk(s, q[0], q[2], 3.5, dt, y0)) { s.st = 'wait'; s.yaw = Math.atan2(-(A.p[0] - q[0]), -(A.p[2] - q[2])); } }
      }
      if (v && !FL.tr.some(s => s.st === 'go' || s.st === 'in') && FL.tr.some(s => s.st !== 'sit')) { // abgehoben, bevor alle drin waren: beim nächsten Aufsetzen geht es weiter
        if (v.gnd && dist3(v.p, A.p) < A.r) FL.tr.forEach((s, i) => { if (s.st === 'wait') { s.st = 'go'; s.at = t + 400 + i * 300; s.path = null; } });
      }
      if (FL.tr.every(s => s.st === 'sit')) { FL.phase = 1; broadcast({ t: 'fmsg', k: 'board' }); }
      else if (v && !FL.tr.some(s => s.l) && !v.gnd && !FL.tr.some(s => s.st === 'go')) FL.v = 0;
      return;
    }
    const v = vehs.find(q => q.id === FL.v);
    if (FL.phase === 1) {
      if (v && v.gnd && dist3(v.p, B.p) < B.r) { FL.phase = 2; FL.tr.forEach((s, i) => { s.at = t + 500 + (SQ - 1 - i) * 550; s.q = 0; }); broadcast({ t: 'fmsg', k: 'out' }); }
      return;
    }
    if (FL.phase === 2) {
      const ok = v && v.gnd && dist3(v.p, B.p) < B.r;
      for (const s of FL.tr) {
        if (s.l) {
          if (!ok && s.l[2] < 6.2) { if (s.st === 'out') { s.st = 'sit'; s.q = 0; const q = SEATK(s.id); s.l = q.slice(0, 3); s.ly = q[3]; s.at = t + 1200; } continue; }
          if (ok && t < s.at) continue;
          s.st = 'out';
          if (!s.q) { if (inner(s, 0, s.l[2], 1.8, dt)) s.q = 1; }
          else if (inner(s, 0, 8.2, 3.4, dt) || !ok) { s.p = S.vehMat(v, s.l[0], 0.1, s.l[2]); s.p[1] = gy(s.p[0], s.p[2], y0); s.path = around(v, [spot(B, s.id)[0], 0, spot(B, s.id)[2]]); s.path.shift(); s.l = null; s.v = 0; s.st = 'run'; }
        } else if (s.st === 'run') {
          const q = spot(B, s.id), w = s.path[0] || [q[0], q[2]];
          if (walk(s, w[0], w[1], 4.8, dt, y0)) { if (s.path.length) s.path.shift(); else { s.st = 'wait'; s.yaw = Math.atan2(-(B.p[0] - q[0]), -(B.p[2] - q[2])); } }
        }
      }
      if (!FL.tr.some(s => s.l) && !FL.done) { FL.done = 1; FL.score++; broadcast({ t: 'fmsg', k: 'done', n: FL.score }); }
      if (FL.done && FL.tr.every(s => s.st === 'wait')) { // nächster Auftrag: dieselben Soldaten warten hier schon
        FL.done = 0; FL.i++; FL.phase = 0; FL.v = 0; FL.next = t + 5000; if (mis()[0] !== b) squad(); broadcast({ t: 'fmsg', k: 'next' });
      }
    }
  }
  function tPlace(g) {
    if (g.d.c) { const c = Math.cos(g.a), s = Math.sin(g.a); g.p[0] = g.d.c[0] + g.d.r[0] * c; g.p[2] = g.d.c[1] + g.d.r[1] * s; g.yaw = Math.atan2(g.d.r[0] * s, -g.d.r[1] * c); }
    g.p[1] = g.d.sea ? MAP.flug.sea - 0.35 : S.MAP.terrain.h ? gy(g.p[0], g.p[2], 8) : 0;
  }
  function tDamage(g, by, dmg) {
    if (g.dead || dmg <= 0) return;
    g.hp -= Math.round(dmg); const kill = g.hp <= 0;
    if (by && by.conn) by.conn.send({ t: 'hitc', id: 0, tid: g.i + 1, dmg: Math.round(dmg), z: 1, kill });
    if (!kill) return;
    g.dead = true; g.at = now() + 14000; FL.kills++; if (by) by.kills++;
    broadcast({ t: 'tboom', i: g.i, p: g.p.map(r2), by: by ? by.id : 0, k: g.k });
    if (g.k === 'tank') tExplode([g.p[0], g.p[1] + 1, g.p[2]], 9, 260, by);
  }
  function tExplode(src, R, dmg, by) { if (FL) for (const g of FL.tg) { if (g.dead) continue; const d = Math.max(0, dist3(src, [g.p[0], g.p[1] + 1, g.p[2]]) - 1.5); if (d < R) tDamage(g, by, dmg * (1 - d / R)); } }
  // Schnappschuss: Auftrag [Nummer, Phase, an Bord, von, nach, abgesetzt, Treffer, Osprey], Soldaten, Ziele
  const TST = { wait: 0, go: 1, back: 1, run: 1, in: 1, out: 1, sit: 2 };
  function flugRow() {
    const m = mis();
    return { m: [FL.i, FL.phase, FL.tr.filter(s => s.l).length, m[0], m[1], FL.score, FL.kills, FL.v], tr: FL.tr.map(s => s.l ? [s.id, TST[s.st], r2(s.l[0]), r2(s.l[1]), r2(s.l[2]), r2(s.ly || 0), s.v] : [s.id, TST[s.st], r2(s.p[0]), r2(s.p[1]), r2(s.p[2]), r2(s.yaw), 0]),
      tg: FL.tg.map(g => { const h = g.dead ? 0 : Math.max(1, Math.round(g.hp / S.TARGETS[g.k].hp * 100)); return g.d.c ? [h, r2(g.p[0]), r2(g.p[1]), r2(g.p[2]), r2(g.yaw)] : [h, g.p[0], r2(g.p[1]), g.p[2], g.yaw]; }) };
  }
  resetVehicles();
  // ------------------------------------------------------------- Werkzeuge
  let gads = [], gadId = 1;
  const GAD = S.GAD;
  function gadDel(g, brk) { const i = gads.indexOf(g); if (i >= 0) gads.splice(i, 1); if (g.k === 'shield') S.dynDel(g.id); broadcast(brk ? { t: 'gadx', id: g.id, brk: 1 } : { t: 'gadx', id: g.id }); }
  // Schutzschild nimmt Schaden (Kugeln, Explosionen); bei 0 zerbricht er
  function shieldHit(g, dmg, by) {
    if (!g || gads.indexOf(g) < 0 || dmg <= 0) return;
    g.hp -= dmg;
    if (by && by.conn) by.conn.send({ t: 'hitc', id: 0, gid: g.id, dmg: Math.round(dmg), z: 1, kill: g.hp <= 0 });
    if (g.hp <= 0) gadDel(g, true);
  }
  function gadBoom(g, R, dmg, vdmg, cone, by, shot) {
    const attacker = by || players.get(g.owner) || null, src = [g.p[0], g.p[1] + 0.35, g.p[2]], f = [-Math.sin(g.yaw), -Math.cos(g.yaw)];
    broadcast({ t: 'boom', id: 0, k: 'big', p: src.map(r2), r: R * 0.6 });
    gadDel(g);
    for (const q of [...players.values()]) {
      if (!q.alive || (!shot && q === attacker)) continue;
      const c = [q.p[0], q.p[1] + 0.9, q.p[2]], d = dist3(src, c); if (d > R) continue;
      if (cone && ((c[0] - src[0]) * f[0] + (c[2] - src[2]) * f[1]) / Math.max(0.1, Math.hypot(c[0] - src[0], c[2] - src[2])) < 0.2) continue;
      if (!S.losClear(src, c) && d > 1.2) continue;
      applyDamage(q, attacker, dmg * (1 - 0.7 * d / R), g.k, 1, src);
    }
    for (const z of [...Z.list]) { const c = [z.p[0], z.p[1] + 1, z.p[2]], d = dist3(src, c); if (d < R && (!cone || ((c[0] - src[0]) * f[0] + (c[2] - src[2]) * f[1]) / Math.max(0.1, Math.hypot(c[0] - src[0], c[2] - src[2])) > 0.2)) zDamage(z, attacker, dmg * 1.4 * (1 - 0.6 * d / R), 1, g.k); }
    vExplode(src, R, vdmg, attacker);
    gadExplode(src, R * 0.9, attacker);
  }
  // Angeschossene oder durch Explosion getroffene Claymore/Mine sprengen (360°-Explosion, Schütze bekommt Kill-Wertung)
  function gadDetonate(g, by) {
    if (!g || gads.indexOf(g) < 0) return;
    const cfg = GAD[g.k]; if (!cfg) return;
    gadBoom(g, cfg.R, cfg.dmg, cfg.vdmg, false, by, true);
  }
  function gadExplode(src, R, by) {
    for (const g of [...gads]) if (g.k === 'shield' && gads.indexOf(g) >= 0) { const d = dist3(src, [g.p[0], g.p[1] + 0.6, g.p[2]]); if (d < R) shieldHit(g, 220 * (1 - d / R), null); }
    for (const g of [...gads]) {
      if ((g.k !== 'claymore' && g.k !== 'mine') || gads.indexOf(g) < 0) continue;
      const d = dist3(src, [g.p[0], g.p[1] + 0.2, g.p[2]]);
      if (d <= R && (d < 1.2 || S.losClear(src, [g.p[0], g.p[1] + 0.25, g.p[2]]))) gadDetonate(g, by);
    }
  }
  const enemyOf = (a, ownerId, team) => { const o = players.get(ownerId); return a.id !== ownerId && !(o ? mate(a, o) : teamMode() && a.team === team); };
  function gadTick(t, dt) {
    for (const g of [...gads]) {
      if (t > g.until) { gadDel(g); continue; }
      if (g.k === 'claymore' && t > g.armAt) {
        const f = [-Math.sin(g.yaw), -Math.cos(g.yaw)], src = [g.p[0], g.p[1] + 0.3, g.p[2]];
        const hit = q => { const dx = q.p[0] - g.p[0], dz = q.p[2] - g.p[2], d = Math.hypot(dx, dz); return d < GAD.claymore.r && Math.abs(q.p[1] - g.p[1]) < 2 && (dx * f[0] + dz * f[1]) / Math.max(0.1, d) > GAD.claymore.cos && S.losClear(src, [q.p[0], q.p[1] + 0.6, q.p[2]]); };
        if ([...players.values()].some(q => q.alive && enemyOf(q, g.owner, g.team) && hit(q)) || Z.list.some(z => hit(z))) { gadBoom(g, GAD.claymore.R, GAD.claymore.dmg, GAD.claymore.vdmg, true); continue; }
      }
      if (g.k === 'sensor' && t > g.armAt && t >= (g.next || 0)) { // Alarm-Sensor: Gegner im Umkreis kurz für das Team markieren
        g.next = t + GAD.sensor.every;
        const src = [g.p[0], g.p[1] + 0.3, g.p[2]], ids = [];
        for (const q of players.values()) if (q.alive && enemyOf(q, g.owner, g.team) && dist3(src, q.p) < GAD.sensor.r && S.losClear(src, [q.p[0], q.p[1] + 1.1, q.p[2]])) ids.push(q.id);
        if (ids.length) broadcast({ t: 'spot', id: g.id, owner: g.owner, team: g.team, l: ids });
        continue;
      }
      if (g.k === 'mine' && t > g.armAt) {
        const v = vehs.find(v => !v.dead && v.seat[0] && Math.hypot(v.p[0] - g.p[0], v.p[2] - g.p[2]) < GAD.mine.r && Math.abs(v.p[1] - g.p[1]) < 1.5 && v.seat.some(id => { const q = players.get(id); return q && enemyOf(q, g.owner, g.team); }));
        if (v) { gadBoom(g, GAD.mine.R, GAD.mine.dmg, GAD.mine.vdmg, false); continue; }
      }
    }
  }
  // Rakete (Raketenwerfer): Abschuss wird gemerkt, der Einschlag kommt per 'rboom' und wird gegen die Flugbahn geprüft
  // Explosivpfeil: Flächenschaden um den Einschlag, der Schütze selbst bekommt die Hälfte ab
  function arrowBoom(pl, p) {
    const A = S.ARROWS.boom, R = A.R, src = [p[0], p[1] + 0.15, p[2]];
    broadcast({ t: 'boom', id: 0, k: 'he', p: src.map(r2), r: R });
    for (const q of [...players.values()]) {
      if (!q.alive) continue;
      const c = [q.p[0], q.p[1] + 0.9, q.p[2]], d = Math.max(0, dist3(src, c) - 0.4); if (d > R) continue;
      if (d > 1 && !S.losClear(src, c) && !S.losClear(src, [q.p[0], q.p[1] + 1.5, q.p[2]])) continue;
      applyDamage(q, pl, A.dmg * (1 - 0.75 * d / R) * (q === pl ? 0.5 : 1), 'bow', 1, src);
    }
    for (const z of [...Z.list]) { const d = dist3(src, [z.p[0], z.p[1] + 1, z.p[2]]); if (d < R) zDamage(z, pl, A.dmg * (1 - 0.6 * d / R), 1, 'bow'); }
    gadExplode(src, R, pl);
  }
  // Brandpfeil: Brandfläche auf dem Boden unter dem Einschlag
  function arrowFire(pl, p) { const A = S.ARROWS.fire; addFire(pl, p, A.R, A.dur, A.dps, 'bow'); }
  // Brandfläche (Brandpfeil, Molotow): Schaden 4× pro Sekunde, Rauch löscht sie
  function addFire(pl, p, R, dur, dps, wk) {
    const y = S.groundAt(p[0], p[1] + 0.5, p[2]), f = { p: [r2(p[0]), r2(y), r2(p[2])], owner: pl, until: now() + dur * 1000, next: 0, R, dps, wk };
    if (Math.abs(y - p[1]) > 3) f.p[1] = r2(p[1]);
    fires.push(f); if (fires.length > 12) fires.shift();
    broadcast({ t: 'afire', p: f.p, d: dur, r: R });
  }
  function fireTick(t) {
    for (let i = fires.length - 1; i >= 0; i--) {
      const f = fires[i];
      if (t >= f.until || smokes.some(sm => Math.hypot(sm.p[0] - f.p[0], sm.p[2] - f.p[2]) < NADES.smoke.radius + f.R * 0.6)) { fires.splice(i, 1); broadcast({ t: 'afire', p: f.p, off: 1 }); continue; }
      if (t < f.next) continue;
      f.next = t + 250;
      for (const q of [...players.values()]) {
        if (!q.alive || Math.hypot(q.p[0] - f.p[0], q.p[2] - f.p[2]) > f.R || q.p[1] < f.p[1] - 0.6 || q.p[1] > f.p[1] + 1.6) continue;
        applyDamage(q, f.owner, f.dps * 0.25 * (q === f.owner ? 0.5 : 1), f.wk, 1, f.p);
      }
    }
  }
  function rocketBoom(pl, p) {
    const R = GAD.rocket.R, src = [p[0], p[1] + 0.2, p[2]];
    broadcast({ t: 'boom', id: 0, k: 'big', p: src.map(r2), r: R * 0.9 });
    for (const q of [...players.values()]) {
      if (!q.alive || q === pl) continue;
      const c = [q.p[0], q.p[1] + 0.9, q.p[2]], d = Math.max(0, dist3(src, c) - 0.4); if (d > R) continue;
      if (d > 1 && !S.losClear(src, c) && !S.losClear(src, [q.p[0], q.p[1] + 1.5, q.p[2]])) continue;
      applyDamage(q, pl, GAD.rocket.dmg * (1 - 0.7 * d / R), 'rpg', 1, src);
    }
    for (const z of [...Z.list]) { const d = dist3(src, [z.p[0], z.p[1] + 1, z.p[2]]); if (d < R * 1.1) zDamage(z, pl, GAD.rocket.dmg * 1.6 * (1 - 0.6 * d / (R * 1.1)), 1, 'rpg'); }
    vExplode(src, R, GAD.rocket.vdmg, pl);
    gadExplode(src, R, pl);
  }

  // ------------------------------------------------------------------ Bots
  let CELL = 0.5;
  let NX = 0, NZ = 0, GW = 0, GH = 0, blocked = new Uint8Array(0), bfsPrev = new Int32Array(0), bfsQ = new Int32Array(0);
  function buildGrid() {
    if (MAP.flug && !MAP.nav) { GW = GH = 0; return; } // Übungsgelände: keine Bots, das Wegenetz wäre hier nur teuer
    const A = MAP.nav || { x0: -MAP.HX, z0: -MAP.HZ, x1: MAP.HX, z1: MAP.HZ }; NX = A.x0; NZ = A.z0; CELL = A.cell || 0.5; // nav: Ausschnitt großer Karten
    GW = Math.round((A.x1 - A.x0) / CELL); GH = Math.round((A.z1 - A.z0) / CELL);
    blocked = new Uint8Array(GW * GH); bfsPrev = new Int32Array(GW * GH); bfsQ = new Int32Array(GW * GH);
    const r = 0.38, T = MAP.terrain, gy = new Float32Array(GW * GH);
    const cx = gx => NX + (gx + 0.5) * CELL, cz = gz => NZ + (gz + 0.5) * CELL;
    if (T) { // Geländehöhe je Zelle; zu steil oder Wasser = gesperrt
      for (let gz = 0; gz < GH; gz++) for (let gx = 0; gx < GW; gx++) gy[gz * GW + gx] = S.terrainH(cx(gx), cz(gz));
      for (let gz = 0; gz < GH; gz++) for (let gx = 0; gx < GW; gx++) {
        const i = gz * GW + gx, h = gy[i];
        if (h < -1.2) { blocked[i] = 1; continue; }
        const hx = gy[gz * GW + Math.min(GW - 1, gx + 1)] - gy[gz * GW + Math.max(0, gx - 1)], hz = gy[Math.min(GH - 1, gz + 1) * GW + gx] - gy[Math.max(0, gz - 1) * GW + gx];
        if (Math.hypot(hx, hz) / (2 * CELL) > 0.9) blocked[i] = 1;
      }
    }
    // Kästen in die Zellen eintragen (nur die Zellen unter dem Kasten prüfen)
    for (const b of MAP.boxes) {
      const ax = Math.max(0, Math.floor((b.x0 - r - NX) / CELL)), bx = Math.min(GW - 1, Math.floor((b.x1 + r - NX) / CELL));
      const az = Math.max(0, Math.floor((b.z0 - r - NZ) / CELL)), bz = Math.min(GH - 1, Math.floor((b.z1 + r - NZ) / CELL));
      for (let gz = az; gz <= bz; gz++) for (let gx = ax; gx <= bx; gx++) {
        const x = cx(gx), z = cz(gz), i = gz * GW + gx, g = gy[i];
        if (b.y0 < g + 1.75 && b.y1 > g + 0.2 && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) blocked[i] = 1;
      }
    }
  }
  buildGrid();
  const cellOf = (x, z) => {
    const gx = Math.floor((x - NX) / CELL), gz = Math.floor((z - NZ) / CELL);
    if (gx < 0 || gz < 0 || gx >= GW || gz >= GH) return -1;
    return gz * GW + gx;
  };
  const isBlocked = (x, z) => { const c = cellOf(x, z); return c < 0 || blocked[c] === 1; };
  const cellPos = c => [NX + ((c % GW) + 0.5) * CELL, NZ + (Math.floor(c / GW) + 0.5) * CELL];
  function nearestFree(c) {
    if (c >= 0 && !blocked[c]) return c;
    if (c < 0) return -1;
    const cx = c % GW, cz = Math.floor(c / GW);
    for (let r = 1; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, z = cz + dz;
      if (x < 0 || z < 0 || x >= GW || z >= GH) continue;
      if (!blocked[z * GW + x]) return z * GW + x;
    }
    return -1;
  }
  function walkLine(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.2);
    for (let i = 1; i <= n; i++) { const k = i / n; if (isBlocked(ax + (bx - ax) * k, az + (bz - az) * k)) return false; }
    return true;
  }
  function findPath(sx, sz, tx, tz) {
    const s = nearestFree(cellOf(sx, sz)), t = nearestFree(cellOf(tx, tz));
    if (s < 0 || t < 0) return null;
    bfsPrev.fill(-2);
    let qh = 0, qt = 0; bfsQ[qt++] = t; bfsPrev[t] = -1;
    while (qh < qt) {
      const c = bfsQ[qh++];
      if (c === s) break;
      const cx = c % GW, cz = (c - cx) / GW;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const x = cx + dx, z = cz + dz;
        if (x < 0 || z < 0 || x >= GW || z >= GH) continue;
        const n = z * GW + x;
        if (blocked[n] || bfsPrev[n] !== -2) continue;
        if (dx && dz && (blocked[cz * GW + x] || blocked[z * GW + cx])) continue;
        bfsPrev[n] = c; bfsQ[qt++] = n;
      }
    }
    if (bfsPrev[s] === -2) return null;
    const raw = []; let c = s;
    while (bfsPrev[c] >= 0) { c = bfsPrev[c]; raw.push(cellPos(c)); }
    const out = []; let cur = [sx, sz], i = 0;
    if (isBlocked(sx, sz)) cur = cellPos(s);
    while (i < raw.length) {
      let j = i;
      for (let k = Math.min(raw.length - 1, i + 30); k > i; k--) if (walkLine(cur[0], cur[1], raw[k][0], raw[k][1])) { j = k; break; }
      out.push(raw[j]); cur = raw[j]; i = j + 1;
    }
    return out;
  }
  function resetAI(b) {
    const k = botKey(b);
    b.ai = { path: null, pi: 0, target: 0, reactAt: 0, nextFire: 0, mag: S.stats(k, b.lo.att[k]).mag, reloadUntil: 0, burst: 0, strafe: 1, strafeUntil: 0, repathAt: 0, scanAt: 0, visible: false, alert: 0, alertUntil: 0 };
  }
  function addBot(team) {
    if (team === undefined && (bots().length >= MAX_BOTS || players.size >= MAX_PLAYERS)) return;
    const used = new Set([...players.values()].map(p => p.name));
    const name = BOT_NAMES.concat(LUFT_NAMES).find(n => !used.has(n)) || 'Bot ' + nextId;
    const b = makePlayer(name, null, true);
    if (team !== undefined) { b.team = team; b.hue = S.TEAMS[team].hue; }
    resetAI(b);
    broadcast({ t: 'join', p: info(b) });
    if (state === 'play' && team === undefined) spawnPlayer(b);
    return b;
  }
  function removeBot(who) {
    const bs = bots(); if (!bs.length) return;
    const b = who || bs[bs.length - 1];
    if (b.veh) leaveVeh(b);
    dropBomb(b); // trägt der Bot die Bombe, bleibt sie liegen statt zu verschwinden
    players.delete(b.id);
    broadcast({ t: 'leave', id: b.id });
  }
  function canSee(b, q) {
    const eye = [b.p[0], b.p[1] + PLAYER.EYE, b.p[2]], tgt = [q.p[0], q.p[1] + ((q.fl & 1) ? 0.8 : 1.2), q.p[2]];
    if (!S.losClear(eye, tgt)) return false;
    for (const s of smokes) if (S.segSphere(eye, tgt, s.p, NADES.smoke.radius)) return false;
    return true;
  }
  function botMove(b, tx, tz, speed, dt) {
    const dx = tx - b.p[0], dz = tz - b.p[2], d = Math.hypot(dx, dz);
    if (d < 1e-4) return true;
    const st = Math.min(d, speed * dt), nx = b.p[0] + dx / d * st, nz = b.p[2] + dz / d * st;
    let ok = true;
    if (isBlocked(b.p[0], b.p[2]) && !isBlocked(tx, tz)) { b.p[0] = nx; b.p[2] = nz; } // steckt in einer gesperrten Zelle (z. B. am Rand gespawnt): Richtung freies Ziel herauslaufen
    else if (!isBlocked(nx, nz)) { b.p[0] = nx; b.p[2] = nz; }
    else if (!isBlocked(nx, b.p[2])) b.p[0] = nx;
    else if (!isBlocked(b.p[0], nz)) b.p[2] = nz;
    else ok = false;
    if (ok) b.p[1] = S.groundAt(b.p[0], b.p[1] + 0.5, b.p[2]);
    return ok;
  }
  function botFollow(b, speed, dt) {
    const ai = b.ai;
    if (!ai.path || ai.pi >= ai.path.length) return false;
    const wp = ai.path[ai.pi];
    if (!botMove(b, wp[0], wp[1], speed, dt)) { ai.path = null; return false; }
    if (Math.hypot(wp[0] - b.p[0], wp[1] - b.p[2]) < 0.25) ai.pi++;
    return true;
  }
  function turnTo(b, yaw, pitch, rate, dt) {
    let dy = yaw - b.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    const k = Math.min(1, rate * dt);
    b.yaw += dy * k; b.pitch += (pitch - b.pitch) * k;
    return Math.abs(dy) * (1 - k);
  }
  // Pfeile der Bots fliegen echt (Schwerkraft wie bei Spielern) und treffen erst beim Einschlag
  let barrows = [];
  function botArrow(b, tg, t) {
    const w = WEAPONS.bow, ai = b.ai, sk = SKILLS[botSkill], k = 0.85 + Math.random() * 0.15, sp = w.arrow * (0.4 + 0.6 * k);
    const eye = [b.p[0], b.p[1] + PLAYER.EYE, b.p[2]];
    let vx = 0, vz = 0; // Vorhalt aus der Bewegung des Ziels
    if (tg.hist && tg.hist.length > 2) { const a = tg.hist[0], c = tg.hist[tg.hist.length - 1], dtt = (c.t - a.t) / 1000; if (dtt > 0.1) { vx = (c.x - a.x) / dtt; vz = (c.z - a.z) / dtt; } }
    let aim = [tg.p[0], tg.p[1] + ((tg.fl & 1) ? 0.85 : 1.25), tg.p[2]];
    for (let i = 0; i < 2; i++) { const tof = Math.hypot(aim[0] - eye[0], aim[2] - eye[2]) / sp; aim = [tg.p[0] + vx * tof * 0.8, aim[1], tg.p[2] + vz * tof * 0.8]; }
    const dx = aim[0] - eye[0], dz = aim[2] - eye[2], dh = Math.hypot(dx, dz) || 0.1, dy = aim[1] - eye[1], g = S.ARROW_G, v2 = sp * sp;
    const disc = v2 * v2 - g * (g * dh * dh + 2 * dy * v2);
    const ang = (disc >= 0 ? Math.atan((v2 - Math.sqrt(disc)) / (g * dh)) : Math.PI / 4) + gauss() * sk.err * 0.7;
    const yaw = Math.atan2(dx, dz) + gauss() * sk.err;
    const v = [Math.sin(yaw) * Math.cos(ang) * sp, Math.sin(ang) * sp, Math.cos(yaw) * Math.cos(ang) * sp].map(r2);
    b.protUntil = 0;
    const spk = b.sa && b.sa.n > 0 ? b.sa.k : '';
    if (spk) { b.sa.n--; if (b.sa.n <= 0) b.sa = null; }
    const vs = [v];
    if (spk === 'scatter') for (const o of [-2, -1, 1, 2]) { const a = yaw + o * S.ARROWS.scatter.fan; vs.push([Math.sin(a) * Math.cos(ang) * sp, Math.sin(ang) * sp, Math.cos(a) * Math.cos(ang) * sp].map(r2)); }
    for (const vv of vs) barrows.push({ o: eye.slice(), p: eye.slice(), v: vv.slice(), k, owner: b, t0: t, sk: spk, mul: spk === 'scatter' ? S.ARROWS.scatter.dmg : 1 });
    broadcast({ t: 'shot', id: b.id, e: [], w: 'bow', s: 1, a: spk ? { o: eye.map(r2), v, sk: spk, vs: vs.slice(1) } : { o: eye.map(r2), v } });
    ai.nextFire = t + rnd(1100, 1700) + w.drawT * 1000; // spannen, zielen, nachlegen
  }
  function barrowTick(t, dt) {
    for (let i = barrows.length - 1; i >= 0; i--) {
      const A = barrows[i];
      A.v[1] -= S.ARROW_G * dt;
      const sp = Math.hypot(A.v[0], A.v[1], A.v[2]), d = [A.v[0] / sp, A.v[1] / sp, A.v[2] / sp], L = sp * dt;
      const mh = S.rayBoxes(A.p[0], A.p[1], A.p[2], d[0], d[1], d[2], L);
      let best = mh ? mh.t : L, hit = null, zone = 1;
      for (const q of players.values()) {
        if (q === A.owner || !q.alive) continue;
        const r = S.rayPlayer(A.p[0], A.p[1], A.p[2], d[0], d[1], d[2], q.p, q.fl & 1);
        if (r && r.t < best) { best = r.t; hit = q; zone = r.zone; }
      }
      A.p = [A.p[0] + d[0] * best, A.p[1] + d[1] * best, A.p[2] + d[2] * best];
      if (hit) {
        barrows.splice(i, 1);
        if (A.sk === 'boom') { arrowBoom(A.owner, A.p); continue; }
        if (A.sk === 'fire') arrowFire(A.owner, A.p);
        applyDamage(hit, A.owner, WEAPONS.bow.dmg * (0.3 + 0.7 * A.k) * S.zoneMult(WEAPONS.bow, zone) * (A.mul || 1), 'bow', zone, A.o); continue;
      }
      if (mh && A.sk === 'boom') arrowBoom(A.owner, A.p); else if (mh && A.sk === 'fire') arrowFire(A.owner, A.p);
      if (mh || t - A.t0 > 6000 || A.p[1] < -20) barrows.splice(i, 1);
    }
  }
  function botFire(b, tg, t) {
    if (botKey(b) === 'bow') { botArrow(b, tg, t); return; }
    const key = botKey(b), w = WEAPONS[key], ai = b.ai, sk = SKILLS[botSkill], st = S.stats(key, b.lo.att[key]);
    const eye = [b.p[0], b.p[1] + PLAYER.EYE, b.p[2]];
    const headshot = Math.random() < 0.06;
    const aim = [tg.p[0], tg.p[1] + ((tg.fl & 1) ? (headshot ? 1.15 : 0.75) : (headshot ? 1.62 : 1.15)), tg.p[2]];
    let dx = aim[0] - eye[0], dy = aim[1] - eye[1], dz = aim[2] - eye[2];
    const d = Math.hypot(dx, dy, dz); dx /= d; dy /= d; dz /= d;
    b.protUntil = 0;
    let rx = -dz, rz = dx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const ends = [], acc = new Map();
    const ex = gauss() * sk.err, ey = gauss() * sk.err * 0.7;
    for (let i = 0; i < w.pellets; i++) {
      const sx = ex + gauss() * (w.spread + 0.004), sy = ey + gauss() * (w.spread + 0.004);
      let vx = dx + rx * sx, vy = dy + sy, vz = dz + rz * sx; // "oben" = Weltachse reicht als Näherung
      const l = Math.hypot(vx, vy, vz); vx /= l; vy /= l; vz /= l;
      const mh = S.rayBoxes(eye[0], eye[1], eye[2], vx, vy, vz, 200);
      let best = mh ? mh.t : 200, hit = null, zone = 1;
      for (const q of players.values()) {
        if (q === b || !q.alive) continue;
        const r = S.rayPlayer(eye[0], eye[1], eye[2], vx, vy, vz, q.p, q.fl & 1);
        if (r && r.t < best) { best = r.t; hit = q; zone = r.zone; }
      }
      ends.push([r2(eye[0] + vx * best), r2(eye[1] + vy * best), r2(eye[2] + vz * best)]);
      if (hit) {
        const a = acc.get(hit) || { dmg: 0, zone: 2 };
        a.dmg += w.dmg * S.zoneMult(w, zone) * S.falloff(w, best, st.range); a.zone = Math.min(a.zone, zone);
        acc.set(hit, a);
      }
    }
    broadcast({ t: 'shot', id: b.id, e: ends, w: key, s: st.sup ? 1 : st.noflash ? 2 : 0 });
    ai.mag--;
    const iv = 60000 / w.rpm;
    ai.nextFire = t + (w.auto ? iv : iv * rnd(1.5, 2.3));
  // Feuerstöße statt Dauerfeuer, danach kurz neu zielen
  if (w.auto && ++ai.burst >= sk.burst) { ai.burst = 0; ai.nextFire = t + rnd(380, 750); }
    if (ai.mag <= 0) { ai.reloadUntil = t + st.reload * 1000; ai.mag = st.mag; }
    for (const [q, a] of acc) {
      let kb = null;
      if (w.kb && a.dmg >= 30) { const dx = q.p[0] - eye[0], dz = q.p[2] - eye[2], l = Math.hypot(dx, dz) || 1, k = w.kb * Math.min(1, a.dmg / 120); kb = [r2(dx / l * k), r2(dz / l * k)]; }
      applyDamage(q, b, a.dmg, key, a.zone, eye, kb);
    }
  }
  function botTick(b, t, dt) {
    const ai = b.ai, key = botKey(b), w = WEAPONS[key], sk = SKILLS[botSkill];
    b.fl = t < ai.reloadUntil ? 8 : 0;
    if (roundMode() && (RD.phase === 'buy' || RD.phase === 'prep')) return; // Kaufzeit: alle stehen still
    if (!S.MODES[mode].arch) b.slot = weaponOf(b, 0) ? 0 : weaponOf(b, 1) ? 1 : 2;
    if (key === 'bow' && ai.visible && b.slot === 0 && t > ai.nextFire - WEAPONS.bow.drawT * 1000) b.fl |= 2; // Bogen sichtbar spannen
    if (t >= ai.scanAt) {
      ai.scanAt = t + 140 + Math.random() * 60;
      let best = null, bd = 1e9;
      for (const q of players.values()) {
        if (q === b || !q.alive || t < q.protUntil || mate(q, b)) continue;
        const d = dist3(b.p, q.p);
        if (d > (AL ? 70 - 42 * AL.fog : 70)) continue;
        const ang = Math.atan2(-(q.p[0] - b.p[0]), -(q.p[2] - b.p[2]));
        let da = ang - b.yaw; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        const alerted = ai.alert === q.id && t < ai.alertUntil;
        if (Math.abs(da) > 1.45 && d > 5 && !alerted) continue;
        if (!canSee(b, q)) continue;
        const score = d - (alerted ? 15 : 0);
        if (score < bd) { bd = score; best = q; }
      }
      if (best) { if (ai.target !== best.id || !ai.visible) ai.reactAt = t + sk.react * rnd(0.8, 1.3); ai.target = best.id; ai.visible = true; }
      else ai.visible = false;
    }
    const tg = ai.visible ? players.get(ai.target) : null;
    const speed = PLAYER.RUN * 0.86 * (w.speed || 1);
    if (tg && tg.alive) {
      const dx = tg.p[0] - b.p[0], dz = tg.p[2] - b.p[2], dy = (tg.p[1] + 1.1) - (b.p[1] + PLAYER.EYE);
      const d = Math.hypot(dx, dz);
      const off = turnTo(b, Math.atan2(-dx, -dz), Math.atan2(dy, d), 8, dt);
      const sword = S.MODES[mode].arch && d < 5.5; // Bogenschützen: aus der Nähe zum Schwert greifen
      if (S.MODES[mode].arch) b.slot = sword ? 1 : 0;
      b.bact = 0; // im Gefecht wird nicht gelegt/entschärft
      if (w.melee || sword) {
        const mk = sword ? 'sword' : key === 'tomahawk' ? 'tomahawk' : 'knife', mw = WEAPONS[mk], reach = sword ? 2.6 : mk === 'tomahawk' ? 2.2 : 1.9;
        if (mk === 'tomahawk' && d > 4 && d < 17 && t >= ai.nextFire && !(b.tomaOut && t - b.tomaOut < 4500) && off < 0.25 && S.losClear([b.p[0], b.p[1] + PLAYER.EYE, b.p[2]], [tg.p[0], tg.p[1] + 1.1, tg.p[2]])) {
          // Wurf: sichtbare Flugbahn für alle, Treffer nach Bot-Stärke
          b.tomaOut = t; ai.nextFire = t + 900; b.protUntil = 0;
          const o = [b.p[0], b.p[1] + PLAYER.EYE, b.p[2]], sp = mw.throwV * 0.9, tau = d / sp, vy = ((tg.p[1] + 1.1) - o[1] + 0.5 * mw.throwG * tau * tau) / tau;
          broadcast({ t: 'shot', id: b.id, e: [], w: mk, s: 0, a: { o: o.map(r2), v: [r2(dx / d * sp), r2(vy), r2(dz / d * sp)], tk: 1 } });
          if (Math.random() < 0.3 + 0.15 * botSkill) applyDamage(tg, b, mw.throwDmg, mk, 1, o);
        }
        if (d > reach - 0.4) approach(b, tg, t, speed, dt, true);
        if (d < reach && Math.abs(tg.p[1] - b.p[1]) < 1.6 && t >= ai.nextFire) {
          ai.nextFire = t + 60000 / mw.rpm * rnd(1.1, 1.5);
          b.protUntil = 0;
          broadcast({ t: 'shot', id: b.id, e: [], w: mk, s: 0 });
          applyDamage(tg, b, mw.dmg, mk, 1, [b.p[0], b.p[1] + PLAYER.EYE, b.p[2]]);
        }
      } else {
        const pref = key === 'bow' ? 24 : key === 'shotgun' ? 7 : (key === 'smg' || key === 'pistol') ? 13 : w.scope ? 30 : 20;
        if (d > pref) approach(b, tg, t, speed, dt, false);
        else {
          if (t > ai.strafeUntil) { ai.strafe = Math.random() < 0.5 ? -1 : 1; ai.strafeUntil = t + rnd(500, 1400); }
          const px = -dz / (d || 1) * ai.strafe, pz = dx / (d || 1) * ai.strafe;
          if (!botMove(b, b.p[0] + px * 2, b.p[2] + pz * 2, speed * 0.7, dt)) ai.strafe = -ai.strafe;
        }
        if (t >= ai.reactAt && t >= ai.nextFire && t >= ai.reloadUntil && off < 0.2) botFire(b, tg, t);
      }
      if (t >= (ai.detour || 0)) ai.path = null;
      return;
    }
    if (b.bact) { ai.path = null; return; } // legt gerade die Bombe bzw. entschärft
    if (!ai.path || ai.pi >= ai.path.length || t >= ai.repathAt) {
      let goal = null;
      if (sdMode() && MAP.sd && RD.bomb !== undefined) { // Suchen & Zerstören: Bombe, Plätze, Entschärfen
        const B = RD.bomb, sites = MAP.sd.sites, att = b.team === RD.att;
        if (att) {
          if (B && !B.planted && !B.carrier && B.p) goal = [B.p[0], B.p[2]];
          else if (B && B.planted) goal = [B.p[0] + rnd(-5, 5), B.p[2] + rnd(-5, 5)];
          else { const q = sites[RD.site], k = B && B.carrier === b.id ? 0.5 : 3; goal = [q[0] + rnd(-k, k), q[1] + rnd(-k, k)]; }
        } else if (B && B.planted) goal = [B.p[0], B.p[2]];
        else { const q = sites[(b.id + RD.round) % sites.length]; goal = [q[0] + rnd(-3, 3), q[1] + rnd(-3, 3)]; }
      } else if (AL) goal = luftGoal(b);
      else if (teamMode() && MAP.points.length && !w.melee && Math.random() < 0.7) {
        // Ziel: nächster Punkt, der nicht dem eigenen Team gehört (sonst ein zufälliger eigener zum Verteidigen)
        let P = null, bd = 1e9;
        MAP.points.forEach((q, i) => { if (cp.pts[i] && cp.pts[i].owner === b.team) return; const d = Math.hypot(q[0] - b.p[0], q[2] - b.p[2]) * (0.6 + Math.random() * 0.8); if (d < bd) { bd = d; P = q; } });
        if (!P) P = MAP.points[Math.floor(Math.random() * MAP.points.length)];
        goal = [P[0] + rnd(-P[3], P[3]) * 0.6, P[2] + rnd(-P[3], P[3]) * 0.6];
      }
      else if (w.melee || Math.random() < 0.75) {
        let bd = 1e9;
        for (const q of players.values()) { if (q === b || !q.alive || mate(q, b)) continue; const d = dist3(b.p, q.p); if (d < bd) { bd = d; goal = [q.p[0], q.p[2]]; } }
      }
      if (!goal) { const s = MAP.spawns[Math.floor(Math.random() * MAP.spawns.length)]; goal = [s[0], s[2]]; }
      ai.path = findPath(b.p[0], b.p[2], goal[0], goal[1]); ai.pi = 0;
      ai.repathAt = t + (w.melee ? 900 : 2600) + Math.random() * 600;
    }
    const px = b.p[0], pz = b.p[2];
    if (botFollow(b, speed, dt)) {
      const mx = b.p[0] - px, mz = b.p[2] - pz;
      if (Math.hypot(mx, mz) > 1e-4) turnTo(b, Math.atan2(-mx, -mz), 0, 8, dt);
    }
  }
  // Zum sichtbaren Gegner: geradeaus; steht etwas im Weg, zwei Sekunden dem gesuchten Weg folgen (sonst pendelt der Bot in Ecken auf der Stelle)
  function approach(b, tg, t, speed, dt, fast) {
    const ai = b.ai;
    if (t >= (ai.detour || 0)) {
      if (botMove(b, tg.p[0], tg.p[2], speed, dt)) return;
      ai.detour = t + 2000; ai.path = null;
    }
    chase(b, tg, t, speed, dt, fast);
  }
  function chase(b, tg, t, speed, dt, fast) {
    const ai = b.ai;
    if (!ai.path || ai.pi >= ai.path.length || t >= ai.repathAt) {
      ai.path = findPath(b.p[0], b.p[2], tg.p[0], tg.p[2]); ai.pi = 0; ai.repathAt = t + (fast ? 600 : 1500);
    }
    botFollow(b, speed, dt);
  }

  // ------------------------------------------------------------------ Tick
  function cpTick(dt) {
    const rate = 1 / S.MODES.ctp.capTime;
    MAP.points.forEach((P, i) => {
      const c = cp.pts[i]; if (!c) return;
      const n = [0, 0];
      for (const p of players.values()) if (p.alive && Math.hypot(p.p[0] - P[0], p.p[2] - P[2]) < P[3] && Math.abs(p.p[1] - P[1]) < 3) n[p.team]++;
      c.n = n;
      const only = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1;
      if (only >= 0 && only !== c.owner) {
        if (c.cap !== only) { c.prog = Math.max(0, c.prog - rate * 2 * dt); if (c.prog === 0) c.cap = only; }
        else c.prog += rate * dt * Math.min(2, 1 + 0.35 * (n[only] - 1));
        if (c.cap === only && c.prog >= 1) {
          c.owner = only; c.cap = -1; c.prog = 0;
          const nm = MAP.points.length > 1 ? 'Punkt ' + P[5] + ' (' + P[4] + ')' : 'den Punkt';
          broadcast({ t: 'chat', id: 0, m: 'Team ' + S.TEAMS[only].n + ' hat ' + nm + ' erobert!' });
          broadcast({ t: 'cpcap', team: only, i });
        }
      } else if (only < 0 && !n[0] && !n[1]) c.prog = Math.max(0, c.prog - rate * 0.5 * dt);
      else if (only >= 0 && only === c.owner) c.prog = Math.max(0, c.prog - rate * dt);
      if (!c.prog && only < 0) c.cap = -1;
      if (c.owner >= 0) cp.score[c.owner] += dt * MAP.cpRate;
    });
    for (const tm of [0, 1]) if (cp.score[tm] >= cpLimit()) { cp.score[tm] = cpLimit(); endRound(tm); return; }
  }
  // ------------------------------------------------------------- Rundenmodi
  // Suchen & Zerstören (sd) und Duell (duel): ein Leben pro Runde. Phasen: 'buy' (S&D, Kaufzeit, alle eingefroren)
  // bzw. 'prep' (Duell) -> 'live' -> 'planted' (nur S&D) -> 'post' -> nächste Runde bzw. Spielende.
  // Angreifer (Team RD.att) starten immer im Osten, die Bombenplätze MAP.sd.sites liegen im Westen.
  const SD = S.SD, DUEL = S.DUEL;
  const roundMode = () => !!S.MODES[mode].rounds, sdMode = () => mode === 'sd';
  let RD = null;
  function rdGear() { return { zp: sdMode() ? null : (RD ? RD.weapon : 'pistol'), zs: 'pistol', zt: null, tn: 0, nd: { he: 0, flash: 0, smoke: 0 }, armor: 0, kit: false }; }
  function rdReset() {
    RD = { round: 0, score: [0, 0], att: 0, phase: 'off', end: 0, loss: [0, 0], bomb: null, weapon: 'pistol', site: 0 };
    for (const p of players.values()) { p.money = SD.money0; p.gear = null; p.rw = 0; }
  }
  rdReset();
  function sideSpawns(east) {
    const tagged = MAP.spawns.filter(s => s.tag === (east ? 'b0' : 'b1'));
    if (tagged.length) return tagged;
    const side = MAP.spawns.filter(s => east ? s[0] >= 0 : s[0] < 0).sort((a, b) => east ? b[0] - a[0] : a[0] - b[0]);
    return side.slice(0, Math.max(4, Math.ceil(side.length * 0.6)));
  }
  // Bombe fällt an der Position des Trägers zu Boden (Tod, Verlassen, Bot entfernt)
  function dropBomb(p) {
    const B = RD && RD.bomb; if (!B || B.carrier !== p.id) return;
    B.carrier = 0; B.p = [r2(p.p[0]), r2(S.groundAt(p.p[0], p.p[1] + 0.5, p.p[2])), r2(p.p[2])];
    broadcast({ t: 'bomb', ev: 'drop', p: B.p });
  }
  // Wer neu dazukommt, spielt in der Kaufzeit sofort mit (Duell: Vorbereitung); danach erst in der nächsten Runde
  function rdCanJoin() { return RD.phase === 'buy' || RD.phase === 'prep' || (RD.phase === 'live' && RD.end - now() > ((sdMode() ? SD.live : DUEL.live) - 8) * 1000); }
  function siteAt(p) {
    if (!MAP.sd) return -1;
    return MAP.sd.sites.findIndex(q => Math.hypot(p[0] - q[0], p[2] - q[1]) < q[2] && Math.abs(p[1] - q[4]) < 3);
  }
  function addMoney(p, n) {
    if (!p || !n) return;
    p.money = Math.max(0, Math.min(SD.max, (p.money || 0) + n));
    if (p.conn) p.conn.send({ t: 'money', c: p.money, add: n });
  }
  function rdNewRound() {
    const t = now();
    // Überlebende behalten ihre Ausrüstung (Suchen & Zerstören), Tote fangen mit der Pistole an
    for (const p of players.values()) if (p.alive && p.gear) { p.gear.nd = Object.assign({}, p.nades); p.gear.tn = p.toolN || 0; p.gear.armor = p.armor || 0; }
    for (const p of players.values()) if (!p.alive) p.gear = null;
    RD.round++;
    let half = false;
    if (sdMode() && RD.round === SD.half + 1) { // Halbzeit: Seiten tauschen, Geld und Waffen zurücksetzen
      RD.att = 1 - RD.att; half = true; RD.loss = [0, 0];
      for (const p of players.values()) { p.money = SD.money0; p.gear = null; }
    }
    if (!sdMode()) { const pool = DUEL.pool.filter(k => k !== RD.weapon); RD.weapon = pool[Math.floor(Math.random() * pool.length)]; for (const p of players.values()) p.gear = null; }
    RD.phase = sdMode() ? 'buy' : 'prep'; RD.end = t + (sdMode() ? SD.buy : DUEL.prep) * 1000;
    RD.bomb = null; RD.site = Math.random() < 0.5 ? 0 : 1;
    nades = []; smokes = []; fires = []; barrows = []; airs = []; hms = []; drones = [];
    for (const g of [...gads]) gadDel(g);
    for (const p of players.values()) { p.alive = false; p.bact = 0; p.armor = 0; p.kit = false; }
    for (const p of players.values()) if (p.bot && sdMode()) botBuy(p);
    for (const p of players.values()) spawnPlayer(p);
    if (sdMode()) {
      const att = [...players.values()].filter(p => p.alive && p.team === RD.att), hum = att.filter(p => !p.bot);
      const pool = hum.length && Math.random() < 0.6 ? hum : att, c = pool[Math.floor(Math.random() * pool.length)];
      if (c) RD.bomb = { carrier: c.id, p: null, planted: 0, site: -1, def: 0, defT: 0, by: 0 };
      for (const p of players.values()) if (p.conn) p.conn.send({ t: 'money', c: p.money || 0 });
    }
    broadcast({ t: 'rstart', n: RD.round, att: RD.att, half, w: sdMode() ? '' : RD.weapon, score: RD.score, ms: RD.end - t, carrier: RD.bomb ? RD.bomb.carrier : 0, rw: sdMode() ? undefined : [...players.values()].map(q => [q.id, q.rw || 0]) });
    log('Runde ' + RD.round + (sdMode() ? ' (Angreifer: Team ' + S.TEAMS[RD.att].n + ')' : ' (Waffe: ' + WEAPONS[RD.weapon].name + ')'));
  }
  function rdWin(w, why) {
    RD.phase = 'post'; RD.end = now() + (sdMode() ? SD.post : DUEL.post) * 1000;
    for (const p of players.values()) p.bact = 0;
    if (sdMode()) {
      RD.score[w]++;
      for (const p of players.values()) addMoney(p, p.team === w ? SD.winM : SD.lossM[Math.min(RD.loss[p.team], SD.lossM.length - 1)]);
      RD.loss[w] = 0; RD.loss[1 - w]++;
      broadcast({ t: 'rend', w, why, score: RD.score, n: RD.round });
      log('Runde ' + RD.round + ': Team ' + S.TEAMS[w].n + ' (' + why + ') – ' + RD.score.join(':'));
    } else {
      if (w) w.rw = (w.rw || 0) + 1;
      broadcast({ t: 'rend', w: w ? w.id : 0, why, n: RD.round, rw: [...players.values()].map(q => [q.id, q.rw || 0]) });
    }
  }
  function bombBoom(B) {
    const src = [B.p[0], B.p[1] + 0.4, B.p[2]];
    broadcast({ t: 'boom', id: 0, k: 'bomb', p: src.map(r2), r: SD.boomR });
    for (const q of [...players.values()]) {
      if (!q.alive) continue;
      const d = dist3(src, [q.p[0], q.p[1] + 0.9, q.p[2]]); if (d > SD.boomR) continue;
      const k = 1 - d / SD.boomR, cover = S.losClear(src, [q.p[0], q.p[1] + 1.2, q.p[2]]) ? 1 : 0.75;
      applyDamage(q, null, SD.boomDmg * k * k * cover, 'bomb', 1, src);
    }
    gadExplode(src, SD.boomR * 0.6, null); vExplode(src, SD.boomR, 600, null);
  }
  function rdTick(t) {
    if (!RD || RD.phase === 'off') return;
    if (RD.phase === 'buy' || RD.phase === 'prep') { if (t >= RD.end) { RD.phase = 'live'; RD.end = t + (sdMode() ? SD.live : DUEL.live) * 1000; broadcast({ t: 'rlive' }); } return; }
    if (RD.phase === 'post') {
      if (t < RD.end) return;
      if (sdMode()) { const w = RD.score[0] >= SD.win ? 0 : RD.score[1] >= SD.win ? 1 : -1; if (w >= 0) { endRound(w); return; } }
      else { const w = [...players.values()].find(p => (p.rw || 0) >= DUEL.win); if (w) { endRound(w); return; } }
      rdNewRound();
      return;
    }
    const alive = [...players.values()].filter(p => p.alive);
    if (!sdMode()) { // Duell
      if (alive.length <= 1 && players.size > 1) { rdWin(alive[0] || null, 'elim'); return; }
      if (t >= RD.end) { const b = alive.slice().sort((a, b) => b.hp - a.hp); rdWin(b.length && (b.length === 1 || b[0].hp > b[1].hp) ? b[0] : null, 'time'); }
      return;
    }
    const A = alive.filter(p => p.team === RD.att), Dd = alive.filter(p => p.team !== RD.att), B = RD.bomb;
    // Bots: auf dem Platz legen, an der Bombe entschärfen (nur wenn kein Gegner in Sicht)
    for (const b of alive) if (b.bot && b.ai && !b.ai.visible && B) {
      if (!B.planted && B.carrier === b.id && siteAt(b.p) >= 0) { if (!b.bact) { b.bact = t; b.bactP = b.p.slice(); } }
      else if (B.planted && b.team !== RD.att && Math.hypot(b.p[0] - B.p[0], b.p[2] - B.p[2]) < 1.4) { if (!b.bact) { b.bact = t; b.bactP = b.p.slice(); } }
    }
    if (B && !B.planted) {
      if (!B.carrier && B.p) for (const p of A) { // liegende Bombe aufheben
        if (Math.hypot(p.p[0] - B.p[0], p.p[2] - B.p[2]) < 1.3 && Math.abs(p.p[1] - B.p[1]) < 1.8) { B.carrier = p.id; B.p = null; broadcast({ t: 'bomb', ev: 'pick', id: p.id }); break; }
      }
      const c = players.get(B.carrier);
      if (c && c.alive && c.bact) {
        const si = siteAt(c.p);
        if (si < 0 || !c.bactP || Math.hypot(c.p[0] - c.bactP[0], c.p[2] - c.bactP[2]) > 0.5) { c.bact = 0; B.prog = 0; }
        else {
          B.prog = (t - c.bact) / (SD.plant * 1000);
          if (B.prog >= 1) {
            B.planted = t; B.site = si; B.by = c.id; B.carrier = 0; B.prog = 0; c.bact = 0;
            B.p = [r2(c.p[0]), r2(S.groundAt(c.p[0], c.p[1] + 0.5, c.p[2])), r2(c.p[2])];
            RD.phase = 'planted'; RD.end = t + SD.bomb * 1000;
            addMoney(c, SD.plantM);
            broadcast({ t: 'bomb', ev: 'plant', id: c.id, p: B.p, site: si, ms: SD.bomb * 1000 });
          }
        }
      } else B.prog = 0;
    }
    if (B && B.planted) {
      let d = players.get(B.def);
      if (!d || !d.alive || !d.bact || Math.hypot(d.p[0] - B.p[0], d.p[2] - B.p[2]) > 1.9 || Math.abs(d.p[1] - B.p[1]) > 2) { B.def = 0; B.defT = 0; d = null; }
      if (!d) for (const q of Dd) if (q.bact && Math.hypot(q.p[0] - B.p[0], q.p[2] - B.p[2]) < 1.9 && Math.abs(q.p[1] - B.p[1]) < 2) { B.def = q.id; B.defT = q.bact; d = q; broadcast({ t: 'bomb', ev: 'defstart', id: q.id, kit: !!q.kit }); break; }
      if (d && (t - B.defT) / ((d.kit ? SD.kit : SD.defuse) * 1000) >= 1) {
        broadcast({ t: 'bomb', ev: 'defused', id: d.id }); addMoney(d, SD.defuseM);
        RD.bomb = null; rdWin(1 - RD.att, 'defuse'); return;
      }
      if (t >= RD.end) { bombBoom(B); RD.bomb = null; rdWin(RD.att, 'boom'); return; }
      if (!Dd.length) { rdWin(RD.att, 'elim'); return; }
      return;
    }
    if (!A.length && players.size) { rdWin(1 - RD.att, 'elim'); return; }
    if (!Dd.length && players.size) { rdWin(RD.att, 'elim'); return; }
    if (t >= RD.end) rdWin(1 - RD.att, 'time');
  }
  // Kaufen (Suchen & Zerstören): in der Kaufzeit und in den ersten Sekunden der Runde
  function sdBuy(p, id) {
    const it = S.SDSHOP.find(i => i.id === id), no = why => p.conn && p.conn.send({ t: 'sbuy', ok: false, id, why });
    if (!it || !p.alive) return;
    if (!(RD.phase === 'buy' || (RD.phase === 'live' && now() < RD.end - (SD.live - SD.buyLive) * 1000))) return no('Kaufzeit vorbei');
    if ((p.money || 0) < it.c) return no('Nicht genug Geld');
    const g = p.gear || (p.gear = rdGear()), [kind, arg] = id.split(':');
    if (kind === 'w') {
      if (S.SECONDARY.indexOf(arg) >= 0) { if (g.zs === arg) return no('Hast du schon'); g.zs = arg; p.lo.zs = arg; }
      else { if (g.zp === arg) return no('Hast du schon'); g.zp = arg; p.lo.zp = arg; }
    } else if (kind === 'n') { if ((p.nades[arg] || 0) >= it.max) return no('Du trägst schon das Maximum'); p.nades[arg] = (p.nades[arg] || 0) + 1; }
    else if (kind === 'armor') { if ((p.armor || 0) >= 100) return no('Weste ist noch intakt'); p.armor = 100; }
    else if (kind === 'kit') { if (p.team === RD.att) return no('Nur für Verteidiger'); if (p.kit) return no('Hast du schon'); p.kit = true; }
    else if (kind === 't') { if (g.zt === arg && (p.toolN || 0) >= S.TOOLS[arg].count) return no('Hast du schon'); g.zt = arg; p.lo.zt = arg; p.toolN = S.TOOLS[arg].count; }
    p.money -= it.c;
    g.nd = Object.assign({}, p.nades); g.tn = p.toolN || 0; g.armor = p.armor || 0; g.kit = !!p.kit;
    if (p.conn) p.conn.send({ t: 'sbuy', ok: true, id, money: p.money, lo: p.lo, nades: p.nades, armor: p.armor || 0, kit: !!p.kit, tn: p.toolN || 0 });
    broadcast({ t: 'plo', id: p.id, lo: p.lo }, p);
  }
  // Bots kaufen zu Rundenbeginn selbst ein (bevorzugt Gewehr, dann Weste)
  function botBuy(b) {
    const g = b.gear || (b.gear = rdGear()), m = () => b.money || 0, pay = c => { b.money -= c; };
    if (!g.zp) {
      const opts = m() >= 3000 ? ['ak', 'm4', 'ak'] : m() >= 2700 ? ['ak'] : m() >= 1700 ? ['scout', 'smg', 'shotgun'] : m() >= 1200 ? ['smg', 'shotgun'] : [];
      if (opts.length) { const k = opts[Math.floor(Math.random() * opts.length)], it = S.SDSHOP.find(i => i.id === 'w:' + k); g.zp = k; pay(it.c); }
    }
    if (m() >= 650 && !g.armor) { g.armor = 100; pay(650); }
    if (m() >= 300 && !g.nd.he && Math.random() < 0.5) { g.nd.he = 1; pay(300); }
    if (m() >= 400 && b.team !== RD.att && !g.kit && Math.random() < 0.5) { g.kit = true; pay(400); }
  }
  // Lag-Ausgleich: Position + Haltung (Ducken/Rutschen) eines Spielers zum Zeitpunkt at (ms) aus der Historie
  function rewind(tg, at) {
    const h = tg.hist;
    if (!h.length || at >= h[h.length - 1].t) return [tg.p[0], tg.p[1], tg.p[2], tg.fl || 0];
    for (let i = h.length - 1; i > 0; i--) if (h[i - 1].t <= at) {
      const a = h[i - 1], b = h[i], k = b.t > a.t ? (at - a.t) / (b.t - a.t) : 1;
      return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, k < 0.5 ? (a.fl || 0) : (b.fl || 0)];
    }
    return [h[0].x, h[0].y, h[0].z, h[0].fl || 0];
  }
  function hitPlausible(tg, hp, at, ping) {
    const tol = 0.62 + Math.min(0.55, ping / 700), rp = rewind(tg, at);
    const ok = e => {
      const h = (e[3] & 1) ? PLAYER.HC : PLAYER.H;
      return Math.hypot(hp[0] - e[0], hp[2] - e[2]) < tol && hp[1] > e[1] - 0.35 && hp[1] < e[1] + h + 0.38;
    };
    if (ok(rp) || ok([tg.p[0], tg.p[1], tg.p[2], tg.fl || 0])) return true;
    // kurze Jitter-/Paketverlust-Lücken: Nachbarzeitpunkte ±75 ms
    return ok(rewind(tg, at - 75)) || ok(rewind(tg, at + 75));
  }
  const botKey = b => weaponOf(b, 0) || weaponOf(b, 1) || 'knife';
  // ------------------------------------------------------------- Zombies
  // Wellen: Pause (Kaufen) -> Welle (Zombies kommen durch die Zaunlücken) -> Pause ... bis alle Spieler tot sind
  let Z = { phase: 'off', wave: 0, next: 0, toSpawn: 0, spawnAt: 0, list: [], nid: 1, turrets: [], tid: 1, kills: 0 };
  function zReset() {
    Z = { phase: 'break', wave: 0, next: now() + 12000, toSpawn: 0, spawnAt: 0, list: [], nid: 1, turrets: [], tid: 1, kills: 0,
      drops: [], did: 1, insta: 0, dbl: 0, boss: 0, bars: (MAP.zbars || []).map((b, i) => ({ id: i, p: b.p, ax: b.ax, hp: ZBAR_MAX })) };
  }
  const ZBAR_MAX = 6, ZPOW_KEYS = ['max', 'max', 'max', 'insta', 'insta', 'double', 'double', 'double', 'nuke'];
  // Barrikade, an der ein Zombie von außen steht (dann reißt er sie ein, statt weiterzugehen)
  function zBarAt(z) {
    for (const b of Z.bars) {
      if (b.hp <= 0) continue;
      const along = b.ax === 'x' ? Math.abs(z.p[0] - b.p[0]) : Math.abs(z.p[2] - b.p[1]);
      const off = b.ax === 'x' ? z.p[2] - b.p[1] : z.p[0] - b.p[0], out = Math.sign(b.ax === 'x' ? b.p[1] : b.p[0]); // außen = vom Zaun weg
      if (along < 1.9 && off * out > -0.15 && off * out < 0.75 + 0.35 * z.s) return b;
    }
    return null;
  }
  // Explodierer: Flächenschaden an Spielern und anderen Zombies
  function zBlast(z, by) {
    const B = S.ZTYPES[3].blast, p = z.p;
    broadcast({ t: 'boom', id: -1, k: 'big', p: [p[0], p[1] + 0.8, p[2]].map(r2), r: 2.2 });
    for (const q of players.values()) { if (!q.alive) continue; const d = dist3(q.p, p); if (d < B.r) applyDamage(q, null, B.dmg * (1 - d / B.r * 0.6), 'zbomb', 1, [p[0], p[1] + 1, p[2]]); }
    for (const o of [...Z.list]) { const d = Math.hypot(o.p[0] - p[0], o.p[2] - p[2]); if (d < B.r) zDamage(o, by, B.zdmg * (1 - d / B.r * 0.5), 1, 'zbomb'); }
  }
  function zDrop(z, t) {
    if (Z.drops.length >= 3) return;
    const k = ZPOW_KEYS[Math.floor(Math.random() * ZPOW_KEYS.length)];
    Z.drops.push({ id: Z.did++, k, p: [z.p[0], S.groundAt(z.p[0], z.p[1] + 1, z.p[2]), z.p[2]], until: t + 25000 });
  }
  function zPower(d, by, t) {
    const humansIn = [...players.values()].filter(p => !p.bot);
    if (d.k === 'insta') Z.insta = t + S.ZPOW.insta.dur * 1000;
    else if (d.k === 'double') Z.dbl = t + S.ZPOW.double.dur * 1000;
    else if (d.k === 'max') for (const q of humansIn) {
      q.nades.he = Math.max(q.nades.he || 0, 2); q.nades.flash = Math.max(q.nades.flash || 0, 1);
      if (q.conn) q.conn.send({ t: 'ammo', nd: q.nades, tn: q.toolN, owner: by.id, full: 1 });
    } else if (d.k === 'nuke') {
      Z.nuking = true;
      for (const z of [...Z.list]) if (!S.ZTYPES[z.type].boss) zDamage(z, null, z.hp + 1, 1, 'nuke');
      Z.nuking = false;
      for (const q of humansIn) coins(q, 400);
      broadcast({ t: 'boom', id: -1, k: 'big', p: [by.p[0], by.p[1] + 6, by.p[2]].map(r2), r: 1 });
    }
    broadcast({ t: 'zpow', k: d.k, by: by.id });
  }
  const living = () => [...players.values()].filter(p => p.alive);
  function coins(p, n) { if (!p || p.bot || !n) return; if (n > 0 && Z.dbl > now()) n *= 2; p.coins = Math.max(0, (p.coins || 0) + n); if (p.conn) p.conn.send({ t: 'coins', c: p.coins, add: n }); }
  function zSpawn(t) {
    const sp0 = MAP.zspawns[Math.floor(Math.random() * MAP.zspawns.length)], w = Z.wave;
    const forced = Z.boss > 0 ? 4 : -1; if (forced >= 0) Z.boss--;
    // Spawnpunkt auf eine freie Rasterzelle legen (sonst bleiben Zombies am Kartenrand oder in Bäumen hängen)
    let sx = sp0[0] + rnd(-1, 1), sz = sp0[1] + rnd(-1, 1);
    sx = Math.max(-MAP.HX + 0.5, Math.min(MAP.HX - 0.5, sx)); sz = Math.max(-MAP.HZ + 0.5, Math.min(MAP.HZ - 0.5, sz));
    if (isBlocked(sx, sz)) { const c = nearestFree(cellOf(sx, sz)); if (c >= 0) [sx, sz] = cellPos(c); }
    const sp = [sx, sz];
    const r = Math.random();
    const type = forced >= 0 ? forced : w >= 5 && r < 0.07 + w * 0.006 ? 2 : w >= 4 && r < 0.17 + w * 0.006 ? 3 : w >= 3 && r < 0.42 + w * 0.01 ? 1 : 0, T = S.ZTYPES[type];
    if (T.boss) broadcast({ t: 'chat', id: 0, m: 'Ein ' + T.n + ' kommt! Haltet zusammen.' });
    const hp = Math.round(T.hp * (1 + (w - 1) * 0.15));
    Z.list.push({ id: Z.nid++, type, s: T.s, p: [sp[0], S.groundAt(sp[0], 2, sp[1]), sp[1]], yaw: 0, hp, max: hp, sp: T.sp * (1 + Math.min(0.35, w * 0.025)) * rnd(0.9, 1.1), dmg: T.dmg * (1 + w * 0.04), path: null, pi: 0, repath: 0, atk: t + 600, stun: 0, tgt: 0 });
  }
  function zDamage(z, by, dmg, zone, wk) {
    if (!Z.list.includes(z) || dmg <= 0) return;
    if (Z.insta > now() && wk !== 'nuke') dmg = S.ZTYPES[z.type].boss ? dmg * 4 : Math.max(dmg, z.hp); // Insta-Kill
    dmg = Math.round(dmg); z.hp -= dmg;
    const kill = z.hp <= 0;
    if (by && by.conn) by.conn.send({ t: 'hitc', id: -z.id, dmg, z: zone, kill });
    if (by && !kill) coins(by, 1);
    if (!kill) return;
    Z.list.splice(Z.list.indexOf(z), 1); Z.kills++;
    const T = S.ZTYPES[z.type], c = T.coins + (zone === 0 ? 5 : 0);
    if (by) { by.kills++; coins(by, c); if (!STREAK_W[wk]) addStreak(by); }
    broadcast({ t: 'zdie', id: z.id, by: by ? by.id : 0, hs: zone === 0, c, p: z.p.map(r2), type: z.type });
    if (T.blast && !Z.nuking) zBlast(z, by);
    if (wk !== 'nuke' && (T.boss || Math.random() < 0.035)) zDrop(z, now());
    if (T.boss) broadcast({ t: 'chat', id: 0, m: (by ? by.name : 'Jemand') + ' hat den ' + T.n + ' erledigt!' });
  }
  // Barrikade reparieren (Spieler drückt E an einer Zaunlücke)
  function zFix(p, t) {
    if (!p.alive || t - (p.lastFix || 0) < 550) return;
    let best = null, bd = 2.6;
    for (const b of Z.bars) { const d = Math.hypot(p.p[0] - b.p[0], p.p[2] - b.p[1]); if (d < bd && b.hp < ZBAR_MAX) { bd = d; best = b; } }
    if (!best) return;
    if (Z.list.some(z => Math.hypot(z.p[0] - best.p[0], z.p[2] - best.p[1]) < 1.2)) return; // nicht reparieren, solange einer dran zerrt
    p.lastFix = t; best.hp++;
    coins(p, 10);
    broadcast({ t: 'zbar', id: best.id, hp: best.hp, fix: p.id });
  }
  // Wunderkiste: zufällige Waffe für 950 Coins
  function zBox(p) {
    const no = why => p.conn && p.conn.send({ t: 'zbuy', ok: false, id: 'box', why });
    if (!p.alive || !MAP.zbox || Math.hypot(p.p[0] - MAP.zbox[0], p.p[2] - MAP.zbox[1]) > 2.4) return;
    if ((p.coins || 0) < S.ZBOX.cost) return no('Die Wunderkiste kostet ' + S.ZBOX.cost + ' Coins');
    const have = [p.lo.zp, p.lo.zs], pool = S.ZBOX.pool.filter(([w]) => !have.includes(w)), sum = pool.reduce((a, b) => a + b[1], 0);
    let x = Math.random() * sum, w = pool[0][0];
    for (const [k, n] of pool) { if (x < n) { w = k; break; } x -= n; }
    if (S.SECONDARY.indexOf(w) >= 0) p.lo.zs = w; else p.lo.zp = w;
    if (p.loNext) { p.loNext.zp = p.lo.zp; p.loNext.zs = p.lo.zs; }
    p.coins -= S.ZBOX.cost;
    if (p.conn) p.conn.send({ t: 'zbuy', ok: true, id: 'w:' + w, box: 1, coins: p.coins, lo: p.lo, nades: p.nades, armor: p.armor || 0 });
    broadcast({ t: 'zboxo', by: p.id, w });
  }
  function zBuy(p, id) {
    const it = S.ZSHOP.find(i => i.id === id), no = why => p.conn && p.conn.send({ t: 'zbuy', ok: false, id, why });
    if (!it) return;
    if ((p.coins || 0) < it.c) return no('Nicht genug Coins');
    if (!p.alive && id !== 'ammo') return no('Erst in der nächsten Pause wieder dabei');
    const [kind, arg] = id.split(':');
    if (kind === 'w') { if (S.SECONDARY.indexOf(arg) >= 0) p.lo.zs = arg; else p.lo.zp = arg; if (p.loNext) { p.loNext.zp = p.lo.zp; p.loNext.zs = p.lo.zs; } }
    else if (kind === 'n') { if ((p.nades[arg] || 0) >= it.max) return no('Du trägst schon das Maximum'); p.nades[arg] = (p.nades[arg] || 0) + 1; }
    else if (kind === 'med') { const mx = p.maxHp || 100; if (p.hp >= mx) return no('Du bist schon voll geheilt'); p.hp = mx; if (p.conn) p.conn.send({ t: 'hp', hp: mx, heal: 1 }); }
    else if (kind === 'armor') { if ((p.armor || 0) >= 100) return no('Weste ist noch intakt'); p.armor = 100; }
    else if (kind === 't') {
      if (Z.turrets.filter(u => u.owner === p.id).length >= 2) return no('Höchstens 2 Geschütze pro Spieler');
      const f = [-Math.sin(p.yaw), -Math.cos(p.yaw)], pos = [p.p[0] + f[0] * 1.4, 0, p.p[2] + f[1] * 1.4];
      if (S.pointSolid(pos[0], p.p[1] + 0.6, pos[2], 0.35)) return no('Hier ist kein Platz – such dir eine freie Stelle');
      pos[1] = S.groundAt(pos[0], p.p[1] + 1, pos[2]);
      const T = S.TURRETS[arg];
      Z.turrets.push({ id: Z.tid++, k: arg, p: pos, yaw: p.yaw, owner: p.id, until: now() + T.life * 1000, next: 0 });
    }
    p.coins -= it.c;
    if (p.conn) p.conn.send({ t: 'zbuy', ok: true, id, coins: p.coins, lo: p.lo, nades: p.nades, armor: p.armor || 0 });
    broadcast({ t: 'chat', id: 0, m: p.name + ' kauft ' + it.n }, p);
  }
  function zTick(t, dt) {
    if (Z.phase === 'off') zReset();
    const alive = living(), humansIn = [...players.values()].filter(p => !p.bot);
    // Alle tot -> Spiel vorbei
    if (Z.phase === 'wave' && humansIn.length && !alive.length) {
      Z.phase = 'over'; state = 'end'; roundEndsAt = t + ROUND_END_MS;
      broadcast({ t: 'win', id: 0, zombie: true, wave: Z.wave, kills: Z.kills, name: 'Die Zombies', ms: ROUND_END_MS, mode });
      log('Zombies: Welle ' + Z.wave + ' erreicht');
      if (Z.wave >= 5) for (const p of humansIn) openPack(p); // Belohnung ab Welle 5
      return;
    }
    if (Z.phase === 'break' && t >= Z.next) {
      Z.wave++; Z.phase = 'wave';
      Z.toSpawn = 5 + Z.wave * 4 + (humansIn.length - 1) * 3;
      if (Z.wave % 5 === 0) { Z.boss = Math.max(1, Math.floor(humansIn.length / 2)); Z.toSpawn += Z.boss; } // Boss-Welle
      Z.spawnAt = t + 500;
      broadcast({ t: 'zwave', n: Z.wave, count: Z.toSpawn });
    }
    if (Z.phase === 'wave') {
      if (Z.toSpawn > 0 && t >= Z.spawnAt && Z.list.length < 14 + humansIn.length * 3) { zSpawn(t); Z.toSpawn--; Z.spawnAt = t + Math.max(350, 1500 - Z.wave * 80) * rnd(0.6, 1.3); }
      if (!Z.toSpawn && !Z.list.length) { // Welle geschafft
        Z.phase = 'break'; Z.next = t + 20000;
        const bonus = 100 + Z.wave * 25;
        for (const p of humansIn) { coins(p, bonus); p.zOut = false; if (!p.alive) { p.respawnAt = 0; p.ready = true; } else { p.hp = Math.max(p.hp, 100); if (p.conn) p.conn.send({ t: 'hp', hp: p.hp, heal: 1 }); } }
        broadcast({ t: 'zbreak', n: Z.wave, ms: 20000, bonus });
      }
    }
    // Zombies bewegen und angreifen
    for (const z of Z.list) {
      if (t < z.stun) continue;
      let tg = null, bd = 1e9;
      for (const p of alive) { const d = Math.hypot(p.p[0] - z.p[0], p.p[2] - z.p[2]) + Math.abs(p.p[1] - z.p[1]) * 2; if (d < bd) { bd = d; tg = p; } }
      if (!tg) continue;
      const dx = tg.p[0] - z.p[0], dz = tg.p[2] - z.p[2], d = Math.hypot(dx, dz);
      const reach = 1.15 * z.s, ZT = S.ZTYPES[z.type];
      if (ZT.blast && d < reach + 0.4 && Math.abs(tg.p[1] - z.p[1]) < 1.6) { zDamage(z, null, z.hp + 1, 1, 'zbomb'); continue; } // Explodierer platzt am Spieler
      const bar = zBarAt(z);
      if (bar) { // Barrikade einreißen
        z.yaw = bar.ax === 'x' ? (bar.p[1] > 0 ? 0 : Math.PI) : (bar.p[0] > 0 ? Math.PI / 2 : -Math.PI / 2);
        if (t >= z.atk) { z.atk = t + (ZT.boss ? 700 : 1300); bar.hp = Math.max(0, bar.hp - (ZT.boss ? 3 : 1)); broadcast({ t: 'zatk', id: z.id }); broadcast({ t: 'zbar', id: bar.id, hp: bar.hp }); }
        continue;
      }
      if (d < reach && Math.abs(tg.p[1] - z.p[1]) < 1.6) {
        z.yaw = Math.atan2(-dx, -dz);
        if (t >= z.atk) { z.atk = t + 1100; broadcast({ t: 'zatk', id: z.id }); applyDamage(tg, null, z.dmg, 'zombie', 1, [z.p[0], z.p[1] + 1.4, z.p[2]]); }
        continue;
      }
      const step = z.sp * dt;
      let moved = false;
      if (d < 9 && Math.abs(tg.p[1] - z.p[1]) < 1 && walkLine(z.p[0], z.p[2], tg.p[0], tg.p[2])) { moved = botMove(z, tg.p[0], tg.p[2], z.sp, dt); z.path = null; }
      else {
        if (!z.path || z.pi >= z.path.length || t >= z.repath || z.tgt !== tg.id) { z.path = findPath(z.p[0], z.p[2], tg.p[0], tg.p[2]); z.pi = 0; z.repath = t + rnd(700, 1300); z.tgt = tg.id; }
        if (z.path && z.pi < z.path.length) { const wp = z.path[z.pi]; moved = botMove(z, wp[0], wp[1], z.sp, dt); if (Math.hypot(wp[0] - z.p[0], wp[1] - z.p[2]) < 0.3) z.pi++; if (!moved) z.path = null; }
        else if (!isBlocked(z.p[0], z.p[2]) || true) { moved = botMove(z, tg.p[0], tg.p[2], z.sp, dt); } // außerhalb des Rasters: direkt hin
      }
      void step;
      if (moved) { const nx = tg.p[0] - z.p[0], nz = tg.p[2] - z.p[2]; const want = Math.atan2(-nx, -nz); let dy = want - z.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; z.yaw += dy * Math.min(1, dt * 6); }
    }
    // Power-ups: aufsammeln oder nach 25 s verschwinden
    for (const d of [...Z.drops]) {
      if (t >= d.until) { Z.drops.splice(Z.drops.indexOf(d), 1); continue; }
      const q = alive.find(p => !p.bot && Math.hypot(p.p[0] - d.p[0], p.p[2] - d.p[2]) < 1.4 && Math.abs(p.p[1] - d.p[1]) < 2);
      if (q) { Z.drops.splice(Z.drops.indexOf(d), 1); zPower(d, q, t); }
    }
    // Abstand halten, damit sie nicht in einem Punkt verschmelzen
    for (let i = 0; i < Z.list.length; i++) for (let j = i + 1; j < Z.list.length; j++) {
      const a = Z.list[i], b = Z.list[j], dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2], d = Math.hypot(dx, dz), m = 0.55 * (a.s + b.s);
      if (d < m && d > 1e-4) { const k = (m - d) * 0.5 / d; if (!isBlocked(a.p[0] - dx * k, a.p[2] - dz * k)) { a.p[0] -= dx * k; a.p[2] -= dz * k; } if (!isBlocked(b.p[0] + dx * k, b.p[2] + dz * k)) { b.p[0] += dx * k; b.p[2] += dz * k; } }
    }
    // Geschütztürme
    for (const u of [...Z.turrets]) {
      if (t >= u.until) { Z.turrets.splice(Z.turrets.indexOf(u), 1); broadcast({ t: 'tgone', id: u.id }); continue; }
      const T = S.TURRETS[u.k], eye = [u.p[0], u.p[1] + 1.05, u.p[2]];
      let best = null, bd = T.range;
      for (const z of Z.list) { const c = [z.p[0], z.p[1] + 1.2 * z.s, z.p[2]], d = dist3(eye, c); if (d < bd && S.losClear(eye, c)) { bd = d; best = z; } }
      if (!best) continue;
      u.yaw = Math.atan2(-(best.p[0] - u.p[0]), -(best.p[2] - u.p[2]));
      if (t < u.next) continue;
      u.next = t + 60000 / T.rpm;
      const owner = players.get(u.owner) || null, hs = Math.random() < 0.15;
      const hit = [best.p[0], best.p[1] + (hs ? 1.65 : 1.15) * best.s, best.p[2]];
      broadcast({ t: 'tshot', id: u.id, e: hit.map(r2), k: u.k });
      zDamage(best, owner, T.dmg * (hs ? 1.8 : 1), hs ? 0 : 1);
    }
  }
  // Im Browser teilen sich Host und Client das Modul shared.js: während der Host rechnet, gelten seine Osprey-Lagen
  function withRigs(fn) { const o = S.setRigs(vehs.filter(v => v.vel)); try { return fn(); } finally { S.setRigs(o); } }
  const withNoRigs = fn => { const o = S.setRigs([]); try { return fn(); } finally { S.setRigs(o); } };
  let lastPing = 0;
  function tick() { withRigs(tick0); }
  function tick0() {
    if (humans() === 0 || state === 'lobby') return;
    const t = now(), dt = 1 / TICK;
    if (state === 'end') { if (t >= roundEndsAt) goLobby(); }
    else {
      for (const p of [...players.values()]) {
        if (!p.alive) { if (!roundMode() && t >= p.respawnAt && (p.bot || p.ready) && !(zMode() && p.zOut)) spawnPlayer(p); continue; }
        if (p.bot) {
          if (!AL || !luftBot(p, t, dt)) botTick(p, t, dt);
          p.hist.push({ t, x: p.p[0], y: p.p[1], z: p.p[2], fl: p.fl });
          while (p.hist.length && t - p.hist[0].t > 1200) p.hist.shift();
        }
      }
      for (let i = nades.length - 1; i >= 0; i--) {
        const n = nades[i];
        S.stepNade(n, dt);
        if (t >= n.boomAt || (NADES[n.k].impact && n.bounced)) { nades.splice(i, 1); explode(n); }
      }
      for (let i = smokes.length - 1; i >= 0; i--) if (t >= smokes[i].until) smokes.splice(i, 1);
      if (luft()) { if (state === 'play') luftTick(t, dt); } else if (teamMode() && !roundMode() && MAP.points.length && state === 'play') cpTick(dt);
      if (zMode() && state === 'play') zTick(t, dt);
      if (roundMode() && state === 'play') rdTick(t);
      if (state === 'play') { ksTick(t, dt); vehTick(t, dt); if (FL) flugTick(t, dt); gadTick(t, dt); if (barrows.length) barrowTick(t, dt); }
      if (fires.length && state === 'play') fireTick(t);
      for (const a of apicks) { // Spezialpfeile aufheben (Bots auch)
        if (!a.on) { if (t >= a.backAt) { a.on = true; a.k = S.ARROW_KEYS[Math.floor(Math.random() * S.ARROW_KEYS.length)]; broadcast({ t: 'apk', id: a.id, k: a.k }); } continue; }
        for (const p of players.values()) {
          if (!p.alive || Math.hypot(p.p[0] - a.p[0], p.p[2] - a.p[2]) > 1.2 || Math.abs(p.p[1] - a.p[1]) > 1.6) continue;
          p.sa = { k: a.k, n: S.ARROWS[a.k].cnt }; a.on = false; a.backAt = t + S.APICK_MS;
          broadcast({ t: 'apk', id: a.id, k: '', by: p.id, got: p.sa.k });
          if (p.conn) p.conn.send({ t: 'sa', k: p.sa.k, n: p.sa.n });
          break;
        }
      }
      for (const it of items) {
        if (!it.on) { if (t >= it.backAt) { it.on = true; broadcast({ t: 'item', id: it.id, on: 1 }); } continue; }
        for (const p of players.values()) {
          if (!p.alive || p.hp >= (p.maxHp || 100)) continue;
          if (Math.hypot(p.p[0] - it.p[0], p.p[2] - it.p[2]) < 1.1 && Math.abs(p.p[1] - it.p[1]) < 1.5) {
            p.hp = Math.min(p.maxHp || 100, p.hp + 50); it.on = false; it.backAt = t + ITEM_RESPAWN_MS;
            broadcast({ t: 'item', id: it.id, on: 0, by: p.id });
            if (p.conn) p.conn.send({ t: 'hp', hp: p.hp, heal: 1 });
            break;
          }
        }
      }
    }
    const l = [];
    for (const p of players.values()) if (p.alive) { const q = [p.id, r2(p.p[0]), r2(p.p[1]), r2(p.p[2]), Math.round(p.yaw * 1000) / 1000, Math.round(p.pitch * 1000) / 1000, p.fl | (p.jugg ? 64 : 0), p.slot]; if (p.ab) q.push(p.ab.v, r2(p.ab.l[0]), r2(p.ab.l[1]), r2(p.ab.l[2])); l.push(q); }
    const snap = { t: 'snap', seq: ++snapSeq, st: t, l };
    if (vehs.length) snap.v = vehs.map(v => [v.id, v.dead ? 1 : 0, r2(v.p[0]), r2(v.p[1]), r2(v.p[2]), Math.round(v.yaw * 1000) / 1000, Math.round(v.pitch * 1000) / 1000, Math.round(v.roll * 1000) / 1000, v.seat[0], v.seat[1], Math.max(0, Math.round(v.hp / S.VEH[v.k].hp * 100)), Math.round(v.ty * 100) / 100, Math.round(v.tp * 100) / 100, Math.round(v.spd * 10) / 10].concat(v.vel ? [r3(v.tilt), (v.plane ? 1 : 0) | (v.gnd ? 2 : 0), r3(v.rpm), r2(v.vel[0]), r2(v.vel[1]), r2(v.vel[2]), r2(v.thr)] : []));
    if (FL) snap.fl = flugRow();
    if (luft() && AL) snap.lf = [cp.score[0], Math.max(0, Math.ceil((AL.end - t) / 1000)), AL.res, AL.ot ? 1 : 0, Math.round(AL.fog * 100), AL.box ? [AL.box.p.map(r2), Math.round(AL.box.prog * 100), AL.box.tm, Math.round((t - AL.box.at) / 100) / 10] : 0];
    if (zMode()) {
      snap.zs = [Z.wave, Z.phase === 'wave' ? 1 : Z.phase === 'break' ? 2 : 0, Z.toSpawn + Z.list.length, Math.max(0, Math.ceil((Z.next - t) / 1000)), Math.max(0, Math.ceil((Z.insta - t) / 1000)), Math.max(0, Math.ceil((Z.dbl - t) / 1000))];
      snap.zd = Z.drops.map(d => [d.id, ['max', 'insta', 'double', 'nuke'].indexOf(d.k), r2(d.p[0]), r2(d.p[1]), r2(d.p[2])]);
      snap.zb = Z.bars.map(b => b.hp);
      snap.z = Z.list.map(z => [z.id, r2(z.p[0]), r2(z.p[1]), r2(z.p[2]), Math.round(z.yaw * 100) / 100, z.type, Math.round(z.hp / z.max * 100), t < z.stun ? 1 : 0]);
      snap.tu = Z.turrets.map(u => [u.id, r2(u.p[0]), r2(u.p[1]), r2(u.p[2]), Math.round(u.yaw * 100) / 100, u.k === 'heavy' ? 1 : 0, Math.ceil((u.until - t) / 1000), u.owner]);
    }
    if (roundMode() && RD && RD.phase !== 'off') { // Rundenstand: [Phase, Sekunden, Angreifer, Punkte Blau, Rot, Runde, Bombenträger, Bombe (0 keine, 1 getragen, 2 liegt, 3 gelegt), x, y, z, Legen %, Entschärfen %, Platz, wer]
      const B = RD.bomb, ph = { buy: 1, prep: 1, live: 2, planted: 3, post: 4 }[RD.phase] || 0, c = B && B.carrier ? players.get(B.carrier) : null;
      const pp = B ? (B.planted ? B.p : c ? c.p : B.p) : null, dfn = B && B.def ? players.get(B.def) : null;
      snap.rd = [ph, Math.max(0, Math.ceil((RD.end - t) / 1000)), RD.att, RD.score[0], RD.score[1], RD.round, B ? B.carrier : 0, !B ? 0 : B.planted ? 3 : B.carrier ? 1 : 2,
        pp ? r2(pp[0]) : 0, pp ? r2(pp[1]) : 0, pp ? r2(pp[2]) : 0, B && !B.planted ? Math.round(Math.min(1, B.prog || 0) * 100) : 0,
        dfn ? Math.round(Math.min(1, (t - B.defT) / ((dfn.kit ? SD.kit : SD.defuse) * 1000)) * 100) : 0, B ? B.site : -1, B && B.planted ? B.def : B ? B.carrier : 0];
    }
    if (teamMode() && !roundMode()) snap.cp = { s: [Math.floor(cp.score[0]), Math.floor(cp.score[1])], p: cp.pts.map(c => [c.owner, c.cap, Math.round(c.prog * 100), c.n[0], c.n[1]]) };
    broadcastFast(snap);
    if (t - lastPing > 1500) { lastPing = t; broadcastFast({ t: 'pings', l: [...players.values()].map(p => [p.id, p.ping]) }); }
  }


  let timer = null;
  // Takt: im Browser über einen Worker – dessen Timer drosselt der Browser nicht, wenn der Host-Tab im Hintergrund liegt
  // (setInterval im Haupt-Thread läuft dort nur noch einmal pro Sekunde). Im Node-Server normales setInterval.
  function start() {
    if (timer) return;
    const run = () => { try { tick(); } catch (e) { log('Fehler im Tick: ' + (e && e.stack || e)); } };
    if (!opts.noWorker && typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      try {
        const src = 'let iv=0;onmessage=e=>{clearInterval(iv);if(e.data>0)iv=setInterval(()=>postMessage(0),e.data);};';
        const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
        w.onmessage = run; w.postMessage(1000 / TICK); timer = { w };
        return;
      } catch (e) { /* kein Worker erlaubt: normaler Timer */ }
    }
    timer = setInterval(run, 1000 / TICK);
  }
  function stop() { if (!timer) return; if (timer.w) { timer.w.postMessage(0); timer.w.terminate(); } else clearInterval(timer); timer = null; }
  if (luft() && state === 'play') { lobbyBots = 4; resetRound(); }
  const nb = luft() && state === 'play' ? 0 : Math.max(0, Math.min(MAX_BOTS, opts.bots === undefined ? 2 : +opts.bots | 0));
  for (let i = 0; i < nb; i++) addBot();
  if (nb) lobbyBots = nb;
  return {
    message(conn, m) { if (m && typeof m === 'object') { try { withRigs(() => onMessage(conn, m)); } catch (e) { log('Fehler in Nachricht: ' + (e && e.stack || e)); } } },
    close(conn) { onClose(conn); },
    start, stop, tick, addBot, removeBot,
    // Test-Hilfe: Serie setzen (z. B. Kills simulieren) – nur im eigenen Browser bzw. Server-Konsole erreichbar
    debugStreak(id, n) { const p = players.get(id); if (!p) return; for (let i = 0; i < n; i++) addStreak(p); },
    debugPl(id) { return players.get(id); }, debugZ() { return Z; }, debugRD() { return RD; }, debugVote() { return vote; }, get vehs() { return vehs; }, get flug() { return FL; }, get luft() { return AL; }, get gads() { return gads; },
    get mapId() { return mapId; }, get mode() { return mode; },
    humans, bots: () => bots().length
  };
}
return { create, TICK, MAX_PLAYERS, MAX_BOTS };
});
