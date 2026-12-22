/* BLOCKFEUER – Verbindungen
   - Eigener Node-Server (server.js): normale WebSocket-Verbindung.
   - GitHub Pages / statisches Hosting: Ein Browser ist Host (host.js läuft dort), Freunde verbinden sich
     per WebRTC über PeerJS (nur zum Verbindungsaufbau wird der öffentliche PeerJS-Server benutzt).
   Alle Varianten liefern ein WebSocket-ähnliches Objekt: { readyState, send(str), close(), onopen, onmessage, onclose }

   Robustheit:
   - STUN + TURN (Relais) für Netze, in denen keine direkte Verbindung klappt.
   - Der Host bleibt beim Vermittlungsdienst angemeldet: reißt die Verbindung dorthin ab (WLAN-Wechsel,
     Tab im Hintergrund, Dienst kurz weg), meldet er sich mit demselben Code neu an. Laufende Verbindungen
     zu Freunden sind davon nicht betroffen (die laufen direkt zwischen den Browsern).
   - Beitreten versucht es bis zu dreimal und unterscheidet „Code falsch“ von „Netz blockiert WebRTC“.
   - Fehler des Vermittlungsdienstes NACH dem Beitreten beenden das Spiel nicht mehr. */
window.Net = (() => {
  'use strict';
  const PEER_SRC = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
  const PREFIX = 'blockfeuer-v1-';
  const TIMEOUT = 20000;      // so lange darf eine bestehende Verbindung stumm sein
  const OPEN_TIMEOUT = 15000; // pro Versuch: Anmeldung beim Dienst bzw. Aufbau zum Host
  const JOIN_TRIES = 3;
  // PeerJS-Standard (Google-STUN + PeerJS-TURN) plus Cloudflare-STUN und TURN über TCP für strenge Netze
  const PEER_OPTS = {
    debug: 0,
    config: {
      iceServers: [
        { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
        { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478', 'turn:eu-0.turn.peerjs.com:3478?transport=tcp'], username: 'peerjs', credential: 'peerjsp' }
      ],
      sdpSemantics: 'unified-plan'
    }
  };
  const FAST_LABEL = 'bf-fast';
  const FAST_BUF_LIMIT = 65536; // ab 64 KB Rückstau veraltete Snapshots verwerfen statt Latenz aufzustauen
  const st = { host: null, peer: null, code: '', joinCode: '', peers: new Set(), byPeer: new Map(), mode: '', status: 'off', lastErr: '', fastOn: false };
  let statusCb = null;
  function setStatus(s, err) {
    if (err !== undefined) st.lastErr = err;
    if (st.status === s && err === undefined) return;
    st.status = s;
    if (statusCb) try { statusCb(s, st.lastErr); } catch (e) { console.error(e); }
  }

  // läuft ein eigener BLOCKFEUER-Server hinter dieser Seite?
  function detect() {
    if (window.BF_OFFLINE || location.protocol === 'file:') return Promise.resolve(false);
    return fetch('health', { cache: 'no-store' }).then(r => (r.ok ? r.text() : '')).then(t => t === 'blockfeuer-server').catch(() => false);
  }
  function fake() { return { readyState: 0, onopen: null, onmessage: null, onclose: null, send() { }, sendFast() { }, close() { } }; }
  function fire(ws, ev, arg) { const f = ws['on' + ev]; if (f) try { f(arg); } catch (e) { console.error(e); } }
  function shutClient(ws) { if (ws.readyState === 3) return; ws.readyState = 3; fire(ws, 'close'); }

  // Code aus Eingabe lesen – auch wenn jemand den ganzen Einladungslink ins Feld kopiert
  function parseCode(input) {
    let s = String(input || '').trim();
    const m = s.match(/[?&#]join=([A-Za-z0-9]+)/);
    if (m) s = m[1];
    s = s.toLowerCase();
    if (s.startsWith(PREFIX)) s = s.slice(PREFIX.length);
    return s.replace(/[^a-z0-9]/g, '').slice(0, 12);
  }

  // ------------------------------------------------------------ eigener Server
  function server() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    st.mode = 'server'; st.fastOn = false;
    return new Promise((res, rej) => {
      const ws = new WebSocket(proto + '://' + location.host);
      ws.sendFast = s => { if (ws.readyState === 1 && ws.bufferedAmount < FAST_BUF_LIMIT) ws.send(s); };
      let done = false;
      const to = setTimeout(() => { if (!done) { done = true; try { ws.close(); } catch (e) { /* egal */ } rej(new Error('Der Server antwortet nicht.')); } }, OPEN_TIMEOUT);
      // erst nach dem Öffnen übergeben, damit ein Fehlschlag sauber als Fehler ankommt
      ws.addEventListener('open', () => { if (done) return; done = true; clearTimeout(to); res(ws); setTimeout(() => { if (ws.onopen) ws.onopen(); }, 0); });
      ws.addEventListener('error', () => { if (done) return; done = true; clearTimeout(to); rej(new Error('Keine Verbindung zum Server.')); });
    });
  }

  // ------------------------------------------------- Host im eigenen Browser
  function ensureHost(opts) {
    if (!st.host) { st.host = window.GameHost.create(opts || {}); st.host.start(); }
    return st.host;
  }
  function loopback(h) {
    const ws = fake();
    const conn = {
      open: true, player: null,
      sendText(s) { if (this.open) Promise.resolve().then(() => { if (ws.readyState === 1) fire(ws, 'message', { data: s }); }); },
      sendFast(s) { this.sendText(s); },
      send(o) { this.sendText(JSON.stringify(o)); },
      kill() { if (!this.open) return; this.open = false; h.close(this); shutClient(ws); }
    };
    ws.send = s => { if (!conn.open) return; let m; try { m = JSON.parse(s); } catch (e) { return; } Promise.resolve().then(() => h.message(conn, m)); };
    ws.sendFast = ws.send;
    ws.close = () => conn.kill();
    setTimeout(() => { ws.readyState = 1; fire(ws, 'open'); }, 0);
    return ws;
  }
  function local(opts) { st.mode = 'local'; st.fastOn = false; return Promise.resolve(loopback(ensureHost(opts))); }

  // ------------------------------------------------------------------ PeerJS
  let peerLib = null;
  function loadPeer() {
    if (peerLib) return peerLib;
    peerLib = new Promise((res, rej) => {
      const got = () => (window.peerjs && window.peerjs.Peer) || window.Peer;
      if (got()) return res(got());
      const s = document.createElement('script');
      s.src = PEER_SRC; s.async = true;
      s.onload = () => (got() ? res(got()) : rej(new Error('PeerJS fehlt')));
      s.onerror = () => { peerLib = null; s.remove(); rej(new Error('Die Online-Bibliothek (PeerJS) konnte nicht geladen werden. Internetverbindung prüfen.')); };
      document.head.appendChild(s);
    });
    return peerLib;
  }
  function code5() { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  const SIGNAL_ERR = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'timeout']);
  const errText = e => {
    const t = e && e.type;
    if (t === 'peer-unavailable') return 'Kein Spiel mit diesem Code gefunden. Code prüfen – ist der Host noch in der Lobby bzw. im Spiel?';
    if (t === 'ice' || t === 'ice-timeout' || t === 'dc-closed') return 'Der Host wurde gefunden, aber die direkte Verbindung klappt nicht (Firewall oder Netz blockiert WebRTC). Anderes Netz probieren, z. B. Handy-Hotspot.';
    if (SIGNAL_ERR.has(t)) return 'Der Verbindungsdienst (PeerJS) ist gerade nicht erreichbar. Gleich nochmal versuchen.';
    if (t === 'browser-incompatible') return 'Dieser Browser unterstützt kein WebRTC.';
    return (e && e.message) || 'Verbindung fehlgeschlagen.';
  };

  // Peer mit fester ID beim Vermittlungsdienst anmelden; resolve(peer) sobald angemeldet
  function openPeer(Peer, c) {
    return new Promise((res, rej) => {
      let done = false;
      const p = new Peer(PREFIX + c, PEER_OPTS);
      const end = e => {
        if (done) return; done = true; clearTimeout(to);
        if (e) { try { p.destroy(); } catch (x) { /* egal */ } rej(e); } else res(p);
      };
      const to = setTimeout(() => end({ type: 'timeout' }), OPEN_TIMEOUT);
      p.on('open', () => end());
      p.on('error', e => end(e || { type: 'network' }));
      p.on('connection', dc => { if (st.host) accept(st.host, dc); });
    });
  }

  // Spiel online stellen: der lokale Host nimmt Verbindungen von Freunden an
  let onlineP = null;
  function goOnline(opts) {
    ensureHost(opts);
    if (st.code) { if (st.status !== 'online') revive(true); return Promise.resolve(st.code); }
    if (onlineP) return onlineP;
    setStatus('connecting', '');
    onlineP = loadPeer().then(Peer => new Promise((res, rej) => {
      const attempt = n => openPeer(Peer, code5()).then(p => {
        st.code = p.id.slice(PREFIX.length); bindHostPeer(p); res(st.code);
      }, e => {
        const t = e && e.type;
        if (t === 'unavailable-id' && n < 6) attempt(n + 1);           // Code schon vergeben -> anderer Code
        else if (SIGNAL_ERR.has(t) && n < 2) setTimeout(() => attempt(n + 1), 1500);
        else rej(new Error(errText(e)));
      });
      attempt(0);
    })).then(c => { onlineP = null; setStatus('online', ''); return c; },
      e => { onlineP = null; setStatus('off', e.message); throw e; });
    return onlineP;
  }

  // ---- Host: beim Vermittlungsdienst angemeldet bleiben
  let reviveT = 0, reviveN = 0;
  function bindHostPeer(p) {
    st.peer = p; reviveN = 0;
    const lost = () => { if (st.peer !== p) return; setStatus('reconnecting'); revive(); };
    p.on('open', () => { if (st.peer === p) { reviveN = 0; setStatus('online', ''); } });
    p.on('disconnected', lost);
    p.on('close', lost);
    p.on('error', e => { // nach der Anmeldung nur Hinweise – Freunde bleiben verbunden
      console.warn('PeerJS:', e && e.type);
      if (st.peer === p && (p.disconnected || p.destroyed)) lost();
    });
  }
  function revive(now) {
    if (reviveT || !st.code) return;
    const wait = now ? 0 : Math.min(15000, 1000 * Math.pow(1.7, reviveN));
    reviveT = setTimeout(reviveStep, wait);
  }
  function reviveStep() {
    reviveT = 0;
    const p = st.peer;
    if (p && p.open && !p.disconnected && !p.destroyed) { reviveN = 0; setStatus('online', ''); return; }
    reviveN++;
    setStatus('reconnecting');
    if (p && !p.destroyed) {
      // gleiche ID wieder anmelden; ist sie beim Dienst noch „belegt“ (alte Sitzung), klappt es nach spätestens ~1 min
      try { p.reconnect(); } catch (e) { /* egal */ }
      setTimeout(() => { if (st.peer === p && !(p.open && !p.disconnected)) revive(); }, 6000);
      return;
    }
    // Peer ganz weg (selten): neu anlegen, Code bleibt gleich
    loadPeer().then(Peer => openPeer(Peer, st.code)).then(np => { bindHostPeer(np); setStatus('online', ''); }, () => revive());
  }
  function wake() { if (st.code && st.peer && (st.peer.disconnected || st.peer.destroyed)) { if (reviveT) { clearTimeout(reviveT); reviveT = 0; } revive(true); } }
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  // Zweikanal-WebRTC: Hauptkanal (reliable) für Ereignisse, Schnellkanal (unreliable/unordered) für Snapshots & Positionen
  function attachFast(h, conn, dc) {
    conn.fast = dc; conn.fastOpen = false;
    const mark = () => { if (!conn.dead) { conn.fastOpen = true; conn.last = Date.now(); } };
    dc.on('open', mark);
    dc.on('data', d => {
      if (conn.dead) return;
      mark();
      conn.last = Date.now();
      let m = d;
      if (typeof d === 'string') { try { m = JSON.parse(d); } catch (e) { return; } }
      h.message(conn, m);
    });
    const drop = () => { if (conn.fast === dc) { conn.fast = null; conn.fastOpen = false; } };
    dc.on('close', drop);
    dc.on('error', drop);
  }
  function accept(h, dc) {
    // Zweiter (schneller, unzuverlässiger) Kanal desselben Peers? An bestehende Verbindung hängen
    if (dc.label === FAST_LABEL) {
      const ex = st.byPeer.get(dc.peer);
      if (ex && !ex.dead) { attachFast(h, ex, dc); return; }
      // Kommt der Schnellkanal minimal vor dem Hauptkanal an, kurz zwischenspeichern
      st.byPeer.set('pending:' + dc.peer, dc);
      setTimeout(() => { if (st.byPeer.get('pending:' + dc.peer) === dc) { st.byPeer.delete('pending:' + dc.peer); try { dc.close(); } catch (e) { /* egal */ } } }, 6000);
      return;
    }
    const conn = {
      open: false, dead: false, player: null, last: Date.now(), born: Date.now(), fast: null, fastOpen: false, peerId: dc.peer,
      sendText(s) {
        if (!this.open) return;
        const ch = dc.dataChannel;
        if (ch && ch.readyState !== 'open') return;
        if (ch && ch.bufferedAmount > (1 << 20)) return this.kill(); // hängt hoffnungslos hinterher
        try { dc.send(s); } catch (e) { this.kill(); }
      },
      sendFast(s) {
        if (!this.open) return;
        if (this.fast && this.fastOpen) {
          const fc = this.fast.dataChannel;
          if (fc && fc.readyState === 'open') {
            if (fc.bufferedAmount > FAST_BUF_LIMIT) return; // Rückstau -> veralteten Snapshot überspringen
            try { this.fast.send(s); return; } catch (e) { this.fast = null; this.fastOpen = false; }
          }
        }
        // Fallback auf Hauptkanal, aber nur ohne Rückstau (sonst kein Head-of-Line-Stau)
        const ch = dc.dataChannel;
        if (ch && (ch.readyState !== 'open' || ch.bufferedAmount > FAST_BUF_LIMIT)) return;
        try { dc.send(s); } catch (e) { this.kill(); }
      },
      send(o) { this.sendText(JSON.stringify(o)); },
      kill() {
        if (this.dead) return;
        this.dead = true; this.open = false; this.fastOpen = false;
        st.peers.delete(this);
        if (st.byPeer.get(this.peerId) === this) st.byPeer.delete(this.peerId);
        try { dc.close(); } catch (e) { /* egal */ }
        if (this.fast) { try { this.fast.close(); } catch (e) { /* egal */ } this.fast = null; }
        h.close(this);
      }
    };
    const markOpen = () => { if (conn.open || conn.dead) return; conn.open = true; conn.last = Date.now(); };
    st.peers.add(conn);
    st.byPeer.set(dc.peer, conn);
    const pend = st.byPeer.get('pending:' + dc.peer);
    if (pend) { st.byPeer.delete('pending:' + dc.peer); attachFast(h, conn, pend); }
    dc.on('open', markOpen);
    dc.on('data', d => {
      markOpen(); // falls 'open' zu spät gemeldet wird
      conn.last = Date.now();
      let m = d;
      if (typeof d === 'string') { try { m = JSON.parse(d); } catch (e) { return; } }
      h.message(conn, m);
    });
    dc.on('close', () => conn.kill());
    dc.on('error', () => conn.kill());
  }
  // Freunde, die sich nicht mehr melden (Tab geschlossen, Netz weg), entfernen; hängende Verbindungsversuche aufräumen
  setInterval(() => {
    const t = Date.now();
    for (const c of [...st.peers]) if (c.open ? t - c.last > TIMEOUT : t - c.born > OPEN_TIMEOUT + 10000) c.kill();
  }, 2000);

  // Spiel erstellen: klappt der Online-Dienst nicht, läuft die Lobby trotzdem (offline) – „Online stellen“ versucht es erneut
  function host(opts) {
    st.mode = 'host'; st.fastOn = false;
    return goOnline(opts).catch(e => { console.warn(e.message); }).then(() => loopback(ensureHost(opts)));
  }

  // ---- Beitreten (öffnet zuverlässigen Hauptkanal + schnellen unzuverlässigen Zusatzkanal)
  function joinOnce(Peer, code) {
    return new Promise((res, rej) => {
      const p = new Peer(PEER_OPTS), ws = fake();
      let ok = false, settled = false, last = Date.now(), watch = 0, dc = null, fdc = null, fastOpen = false;
      const cleanup = () => { clearInterval(watch); clearTimeout(timer); fastOpen = false; st.fastOn = false; try { p.destroy(); } catch (x) { /* egal */ } };
      const fail = e => {
        if (!ok) { if (settled) return; settled = true; cleanup(); rej(e || { type: 'timeout' }); return; }
        if (ws.readyState === 3) return;
        cleanup(); shutClient(ws);
      };
      const timer = setTimeout(() => fail({ type: dc ? 'ice-timeout' : 'timeout' }), OPEN_TIMEOUT);
      // Fehler des Vermittlungsdienstes zählen nur, solange wir noch nicht verbunden sind
      p.on('error', e => { if (!ok) fail(e); else console.warn('PeerJS:', e && e.type); });
      p.on('open', () => {
        if (settled) return;
        dc = p.connect(PREFIX + code, { reliable: true, serialization: 'raw' });
        dc.on('open', () => {
          if (settled) return;
          ok = true; settled = true; clearTimeout(timer);
          ws.readyState = 1; last = Date.now();
          ws.send = s => { if (ws.readyState === 1) try { dc.send(s); } catch (e) { fail(e); } };
          ws.sendFast = s => {
            if (ws.readyState !== 1) return;
            if (fdc && fastOpen) {
              const fc = fdc.dataChannel;
              if (fc && fc.readyState === 'open') {
                if (fc.bufferedAmount > FAST_BUF_LIMIT) return;
                try { fdc.send(s); return; } catch (e) { fastOpen = false; st.fastOn = false; fdc = null; }
              }
            }
            const ch = dc.dataChannel;
            if (ch && ch.bufferedAmount > FAST_BUF_LIMIT) return;
            try { dc.send(s); } catch (e) { fail(e); }
          };
          ws.close = () => fail();
          watch = setInterval(() => { if (Date.now() - last > TIMEOUT) fail(); }, 2000);
          // Schnellen Zweitkanal (unordered, maxRetransmits: 0) im Hintergrund öffnen – kein Head-of-Line-Blocking bei Paketverlust
          try {
            fdc = p.connect(PREFIX + code, { label: FAST_LABEL, reliable: false, serialization: 'raw' });
            fdc.on('open', () => { if (ws.readyState === 1) { fastOpen = true; st.fastOn = true; } });
            fdc.on('data', d => { last = Date.now(); if (ws.readyState === 1) fire(ws, 'message', { data: typeof d === 'string' ? d : JSON.stringify(d) }); });
            fdc.on('close', () => { fastOpen = false; st.fastOn = false; fdc = null; });
            fdc.on('error', () => { fastOpen = false; st.fastOn = false; fdc = null; });
          } catch (e) { fdc = null; }
          res(ws);
          setTimeout(() => fire(ws, 'open'), 0);
        });
        dc.on('data', d => { last = Date.now(); if (ws.readyState === 1) fire(ws, 'message', { data: typeof d === 'string' ? d : JSON.stringify(d) }); });
        dc.on('close', () => fail({ type: 'dc-closed' }));
        dc.on('error', e => fail({ type: 'ice', message: e && e.message }));
      });
    });
  }
  // onTry(n, max): optional, für die Anzeige „Versuch 2/3“
  function join(input, onTry) {
    const code = parseCode(input);
    if (!code) return Promise.reject(new Error('Bitte einen Spiel-Code eingeben.'));
    if (code.length < 4) return Promise.reject(new Error('Der Code ist zu kurz – er hat 5 Zeichen, z. B. k7m2x.'));
    st.mode = 'join'; st.joinCode = code;
    return loadPeer().then(Peer => new Promise((res, rej) => {
      let missing = 0;
      const attempt = n => {
        if (onTry) try { onTry(n + 1, JOIN_TRIES); } catch (e) { /* egal */ }
        joinOnce(Peer, code).then(res, e => {
          const t = e && e.type;
          if (t === 'browser-incompatible') return rej(new Error(errText(e)));
          // „Code unbekannt“ einmal wiederholen: der Host meldet sich vielleicht gerade neu beim Dienst an
          if (t === 'peer-unavailable' && ++missing > 1) return rej(new Error(errText(e)));
          if (n + 1 < JOIN_TRIES) setTimeout(() => attempt(n + 1), t === 'peer-unavailable' ? 2500 : 1000);
          else rej(new Error(errText(e)));
        });
      };
      attempt(0);
    }));
  }

  function inviteLink() {
    if (st.mode === 'server') return location.origin + '/';
    const c = st.code || (st.mode === 'join' ? st.joinCode : '');
    if (!c) return '';
    return location.origin + location.pathname + '?join=' + c;
  }
  return {
    detect, server, local, host, join, goOnline, inviteLink, parseCode,
    get mode() { return st.mode; },
    get code() { return st.code || (st.mode === 'join' ? st.joinCode : ''); },
    get online() { return !!st.code; },
    get fastChannel() { return st.fastOn || [...st.peers].some(c => c.fastOpen); },
    get status() { return st.status; }, get lastErr() { return st.lastErr; },
    set onStatus(f) { statusCb = f; },
    peerCount: () => [...st.peers].filter(c => c.open).length,
    get hostObj() { return st.host; } // nur zum Testen im eigenen Browser
  };
})();
