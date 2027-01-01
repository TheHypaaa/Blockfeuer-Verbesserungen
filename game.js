/* BLOCKFEUER – Browser-Client: Renderer (WebGL ohne Bibliotheken), Schatten, Bewegung, Waffen mit Aufsätzen,
   Zielen über Visier, Loadout, Nachladeanimationen, HUD, Netzwerk, Sound */
(() => {
'use strict';
const S = window.Shared, { WEAPONS, LADDER, NADES, PLAYER, MAP, ATT, MODES, MAPS } = S;
const $ = id => document.getElementById(id);
const canvas = $('c');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const now = () => performance.now() / 1000;
const rnd = (a, b) => a + Math.random() * (b - a);
const store = {
  get(k, d) { try { const v = localStorage.getItem('bf_' + k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('bf_' + k, v); } catch (e) { /* egal */ } }
};
const parseJ = s => { try { return JSON.parse(s); } catch (e) { return null; } };
const SET = {
  sens: clamp(parseFloat(store.get('sens', '1')) || 1, 0.2, 3),
  fov: clamp(parseFloat(store.get('fov', '74')) || 74, 60, 100),
  vol: (() => { const v = parseFloat(store.get('vol', '0.6')); return v >= 0 && v <= 1 ? v : 0.6; })(),
  q: ['hoch', 'mittel', 'niedrig'].indexOf(store.get('q', 'mittel')) >= 0 ? store.get('q', 'mittel') : 'mittel',
  adsHold: store.get('ads', 'halten') !== 'umschalten',
  // Empfindlichkeit beim Zielen (Kimme/Rotpunkt/Holo) und im Zielfernrohr/ACOG, relativ zur Maus-Empfindlichkeit
  adsSens: clamp(parseFloat(store.get('adss', '1')) || 1, 0.2, 2),
  scopeSens: clamp(parseFloat(store.get('scos', '1')) || 1, 0.2, 2),
  kc: store.get('kc', 'an') !== 'aus', radar: store.get('radar', 'an') !== 'aus',
  // Fadenkreuz: Farbe, Länge, Dicke, Zusatzabstand, Punkt, Umriss, dynamisch (wächst mit der Streuung)
  cross: Object.assign({ col: '#6dff6d', len: 9, thick: 2, gap: 0, dot: false, out: true, dyn: true }, parseJ(store.get('cross', 'null')) || {})
};
// Tastenbelegung: Aktion (Standardtaste) -> gewählte Taste. Das Spiel arbeitet intern mit den Standardtasten,
// gedrückte Tasten werden über REMAP übersetzt (Tab, Enter, Esc und Strg bleiben fest).
const ACTIONS = [['KeyW', 'Vorwärts'], ['KeyS', 'Rückwärts'], ['KeyA', 'Links'], ['KeyD', 'Rechts'], ['Space', 'Springen'], ['ShiftLeft', 'Sprinten'], ['KeyC', 'Ducken / Rutschen'],
  ['KeyX', 'Leise gehen / Platz wechseln'], ['KeyR', 'Nachladen'], ['KeyE', 'Benutzen (Fahrzeug, Bombe, Kiste …)'], ['KeyQ', 'Letzte Waffe'], ['KeyV', 'Messer-Schnellangriff'],
  ['KeyG', 'Granate wechseln'], ['KeyT', 'Werkzeug'], ['KeyF', 'Killserie einsetzen'], ['KeyB', 'Kaufmenü / Shop'], ['Digit1', 'Primärwaffe'], ['Digit2', 'Sekundärwaffe'],
  ['Digit3', 'Messer'], ['Digit4', 'HE-Granate'], ['Digit5', 'Blendgranate'], ['Digit6', 'Rauchgranate'], ['Digit7', 'Emote „6 7“']];
const BIND = (() => { const b = parseJ(store.get('binds', 'null')) || {}, o = {}; for (const [d] of ACTIONS) o[d] = typeof b[d] === 'string' && b[d] ? b[d] : d; return o; })();
let REMAP = {};
function buildRemap() {
  REMAP = {}; const used = new Set();
  for (const [d] of ACTIONS) { REMAP[BIND[d]] = d; used.add(BIND[d]); }
  for (const [d] of ACTIONS) if (!used.has(d)) REMAP[d] = ''; // Standardtaste ist jetzt frei (Aktion liegt woanders)
}
buildRemap();
const kcode = c => REMAP[c] !== undefined ? REMAP[c] : c;
// Anzeigename einer Taste (für Hinweise im Spiel): keyName('KeyE') = aktuell belegte Taste für „Benutzen“
function keyLabel(c) {
  if (!c) return '—';
  if (c.startsWith('Key')) return c.slice(3); if (c.startsWith('Digit')) return c.slice(5);
  return { Space: 'Leertaste', ShiftLeft: 'Shift', ShiftRight: 'Shift rechts', ControlLeft: 'Strg', AltLeft: 'Alt', CapsLock: 'Feststell', Backquote: '^', Minus: 'ß', Equal: '´', BracketLeft: 'Ü', BracketRight: '+', Semicolon: 'Ö', Quote: 'Ä', Backslash: '#', Comma: ',', Period: '.', Slash: '-', IntlBackslash: '<' }[c] || c.replace(/^Numpad/, 'Num ').replace(/^Arrow/, 'Pfeil ');
}
const keyName = d => keyLabel(BIND[d] || d);
let savedLo = S.sanitizeLoadout(parseJ(store.get('lo', 'null')));
const NADE_KEYS = ['he', 'flash', 'smoke'];
const VMS = 0.72; // Maßstab der eigenen Waffe im Bild

// =========================================================== Mathematik
const M = {
  ident() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
  lookAt(e, c, up) {
    let f = [c[0] - e[0], c[1] - e[1], c[2] - e[2]]; let l = Math.hypot(f[0], f[1], f[2]); f = f.map(v => v / l);
    let s = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]; l = Math.hypot(s[0], s[1], s[2]); s = s.map(v => v / l);
    const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
    return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0,
      -(s[0] * e[0] + s[1] * e[1] + s[2] * e[2]), -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), f[0] * e[0] + f[1] * e[1] + f[2] * e[2], 1]);
  },
  trans(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); },
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  // parent * T(c) * S(s)
  box(p, cx, cy, cz, sx, sy, sz, o) {
    o = o || new Float32Array(16);
    for (let r = 0; r < 4; r++) {
      const a = p[r], b = p[4 + r], c = p[8 + r];
      o[r] = a * sx; o[4 + r] = b * sy; o[8 + r] = c * sz;
      o[12 + r] = a * cx + b * cy + c * cz + p[12 + r];
    }
    return o;
  },
  pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
};
function basis(yaw, pitch) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
  return { f: [-sy * cp, sp, -cy * cp], r: [cy, 0, -sy], u: [sy * sp, cp, cy * sp] };
}
function hsl(h, s, l) {
  const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

// ================================================================ WebGL
const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) { $('err').textContent = 'Dein Browser unterstützt kein WebGL – bitte Chrome, Edge oder Firefox verwenden.'; return; }
function shader(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function program(vs, fs, attrs) {
  const p = gl.createProgram();
  gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name] = gl.getUniformLocation(p, inf.name); }
  return { p, u };
}
const PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const PWVS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute vec2 aMA;
uniform mat4 uVP, uM, uL;
uniform float uNO; // Normalen-Versatz gegen Schattenakne (größer bei grober Schattenkarte)
uniform vec4 uSkin; // Waffen-Modelle: x = Skin-Material (0 = aus), yzw = Skin-Farbe
varying vec3 vW, vN, vC; varying vec2 vMA; varying vec4 vL; varying vec3 vO, vNo;
void main(){
  vec4 w = uM * vec4(aPos, 1.0);
  vO = aPos * vec3(length(uM[0].xyz), length(uM[1].xyz), length(uM[2].xyz)); vNo = aNor;
  vec3 n = (uM * vec4(aNor, 0.0)).xyz;
  vW = w.xyz; vN = n; vC = aCol; vMA = aMA;
  if (aMA.y < -150.0) { // lackierbarer Teil eines Waffenmodells
    vMA.y = -100.0;
    if (uSkin.x > 0.5) { float l = dot(aCol, vec3(0.3, 0.59, 0.11)); vC = uSkin.yzw * clamp(0.42 + l * 1.7, 0.5, 1.35); vMA.x = uSkin.x; }
  }
  vL = uL * vec4(w.xyz + normalize(n) * uNO, 1.0);
  gl_Position = uVP * w;
}`, PWFS = PREC + `
varying vec3 vW, vN, vC; varying vec2 vMA; varying vec4 vL; varying vec3 vO, vNo;
uniform vec3 uCol2;
uniform vec3 uCam, uSun, uSunCol, uAmbT, uAmbB, uFog, uSkyZ, uSkyH;
uniform float uHot; // Wärmebild: 1 = warmer Körper, leuchtet weiß
uniform float uFogD, uEmis, uAlpha, uShadowOn, uShade, uSMS, uSMR;
uniform vec4 uFlash;
uniform sampler2D uSM;
// Oberflächendetails (nur Karten mit env.detail, Grafik ab „Mittel“): uDet = 1 für die feste Welt, uAOn = 1 mit Raumschatten
uniform float uDet, uAOn;
uniform sampler2D uD1, uD2, uAO;
uniform vec3 uAO0;  // Ursprung des Raumgitters
uniform vec4 uAOn4; // Zellen x, y, z und Schichten je Zeile im Atlas
uniform vec3 uAOs;  // 1 / Zellgröße, 1 / Atlasbreite, 1 / Atlashöhe
` + NOISE + `
float unpackD(vec4 c){ return dot(c, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)); }
float sm(vec2 uv, float z){ return step(z, unpackD(texture2D(uSM, uv))); }
float shadowF(){
  if (uShadowOn < 0.5) return uShade;
  vec3 p = vL.xyz / vL.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float z = p.z - 0.0012;
  // 4 bilinear gewichtete Abfragen im Abstand einer halben Rasterzelle -> 3x3-Zelt-Filter,
  // die Schattenkante läuft über ~2 Zellen weich aus, ohne dass die Karte größer sein muss
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 q = p.xy * uSMR + vec2(i == 1 || i == 3 ? 0.5 : -0.5, i >= 2 ? 0.5 : -0.5) - 0.5;
    vec2 f = fract(q), b = (floor(q) + 0.5) / uSMR, d = vec2(1.0 / uSMR, 0.0);
    float a0 = sm(b, z), a1 = sm(b + d.xy, z), a2 = sm(b + d.yx, z), a3 = sm(b + d.xx, z);
    s += mix(mix(a0, a1, f.x), mix(a2, a3, f.x), f.y);
  }
  return s * 0.25;
}
// weiche Kante: 0 -> 1 um 'a' herum, Breite w (wächst mit der Entfernung -> kein Flimmern)
float soft(float a, float x, float w){ return smoothstep(a - w, a + w, x); }
vec2 brickS(){ return uDet > 0.5 ? vec2(0.5, 0.17) : vec2(0.9, 0.45); }
vec3 surf(vec3 c, float m, vec3 P, vec3 N, out float spec, out float emis){
  spec = 0.0; emis = 0.0;
  vec3 an = abs(N);
  vec2 uv = an.y > 0.5 ? P.xz : (an.x > 0.5 ? vec2(P.z, P.y) : vec2(P.x, P.y));
  if (m < 0.5) return c;
  // Low-Poly-Stil: flächige Farben, grobe Variation, weiche Übergänge; in der Ferne verschwimmen die Muster zur Grundfarbe
  float dist = length(P - uCam), w = 0.012 + dist * 0.0022, far = smoothstep(18.0, 60.0, dist);
  float n1 = vn(uv * 0.45);
  vec3 r = c;
  if (m < 1.5) r = c * (0.92 + 0.12 * n1);
  else if (m < 2.5) r = c * (0.93 + 0.1 * n1);
  else if (m < 3.5) { vec2 bs = brickS(); vec2 b = uv / bs; float row = floor(b.y); b.x += mod(row, 2.0) * 0.5; vec2 f = fract(b);
    float ww = w / bs.y, br = soft(0.06, f.y, ww) * soft(0.03, f.x, ww * 0.5);
    float hv = h21(vec2(floor(b.x), row));
    r = mix(c * 0.76, c * (0.9 + 0.12 * hv), br); }
  else if (m < 4.5) { vec2 f = fract(uv / vec2(3.0, 1.5)); float e = min(min(f.x, 1.0 - f.x) * 3.0, min(f.y, 1.0 - f.y) * 1.5);
    r = c * (0.94 + 0.07 * h21(floor(uv / vec2(3.0, 1.5)))) * (0.9 + 0.1 * soft(0.03, e, w)); }
  else if (m < 5.5) r = c * (0.93 + 0.08 * n1);
  else if (m < 6.5) { vec2 f = fract(uv / 1.2); float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 1.2;
    r = c * (0.92 + 0.09 * h21(floor(uv / 1.2))) * (0.87 + 0.13 * soft(0.03, e, w)); }
  else if (m < 7.5) { float pl = floor(uv.y / 0.3); float fy = fract(uv.y / 0.3);
    r = c * (0.87 + 0.13 * soft(0.08, fy, w / 0.3)) * (0.91 + 0.13 * h21(vec2(pl, 3.0))); }
  else if (m < 8.5) { spec = 0.3; r = c * (0.94 + 0.08 * n1); }
  else if (m < 9.5) { spec = 1.0; return c; }
  else if (m < 10.5) { vec2 b = uv / vec2(1.2, 0.6); b.x += mod(floor(b.y), 2.0) * 0.5; vec2 f = fract(b); float e = min(min(f.x, 1.0 - f.x) * 1.2, min(f.y, 1.0 - f.y) * 0.6);
    r = c * (0.89 + 0.14 * h21(floor(b))) * (0.85 + 0.15 * soft(0.025, e, w)); }
  else if (m < 11.5) { float q = fract(uv.y / 0.4); r = c * (0.84 + 0.16 * soft(0.3, q, w / 0.4)); }
  else if (m < 12.5) r = c * (0.88 + 0.16 * n1);
  else if (m < 13.5) { emis = 1.0; return c; }
  else if (m < 14.5) { spec = 0.6; return c; }
  else if (m < 15.5) { vec2 g = uv / vec2(2.2, 3.0); vec2 f = fract(g); float ww = w / 2.2;
    float win = an.y > 0.5 ? 0.0 : soft(0.28, f.x, ww) * soft(0.28, 1.0 - f.x, ww) * soft(0.3, f.y, ww) * soft(0.22, 1.0 - f.y, ww);
    float lit = step(0.8, h21(floor(g)));
    emis = win * lit * 0.6;
    return mix(c, mix(vec3(0.14, 0.17, 0.22), vec3(1.0, 0.8, 0.5), lit), win); }
  // Musterhelligkeit in der Ferne zur mittleren Farbe angleichen (wie eine grobe Mip-Stufe)
  return mix(r, c * 0.94, far);
}
// Waffen-Skins: Muster in Objektkoordinaten, damit sie mit der Waffe mitwandern
vec3 skinSurf(vec3 c, float m, out float spec, out float emis){
  spec = 0.0; emis = 0.0;
  vec3 an = abs(vNo);
  vec2 uv = an.y > 0.5 ? vO.xz : (an.x > 0.5 ? vO.zy : vO.xy);
  vec3 c2 = uCol2;
  if (m < 17.5) { float n = vn(uv * 16.0) + 0.5 * vn(uv * 38.0 + 7.0); vec3 c3 = mix(c, c2, 0.5); return n > 0.95 ? c2 : (n > 0.72 ? c3 : c); }
  if (m < 18.5) { float st = sin((uv.x + uv.y * 0.55) * 70.0 + vn(uv * 9.0) * 5.0); spec = 0.15; return st > 0.35 ? c2 : c; }
  if (m < 19.5) { spec = 0.95; return mix(c, c2, 0.3 * vn(vec2(uv.x * 4.0, uv.y * 120.0))); }
  if (m < 20.5) { float k = 0.5 + 0.5 * sin(vO.z * 9.0 + vO.y * 14.0 + vn(uv * 6.0) * 2.0); spec = 0.35; emis = (c.r > 0.9 && c2.r > 0.7) ? 0.12 : 0.0; return mix(c2, c, k); }
  if (m < 21.5) { vec2 g = floor(uv * 90.0), f = fract(uv * 90.0); float w = mod(g.x + g.y, 2.0) > 0.5 ? f.x : f.y; spec = 0.5; return mix(c2, c, 0.35 + 0.65 * smoothstep(0.1, 0.9, w)); }
  float star = step(0.985, h21(floor(uv * 160.0))), neb = vn(uv * 7.0) * vn(uv * 15.0 + 3.0);
  emis = star; spec = 0.4;
  return mix(c, c2, smoothstep(0.15, 0.6, neb)) + vec3(star);
}
// Spielerfiguren: Stoff, Tarnmuster, Haut, Gummi/Leder, Gurtband – in Objektkoordinaten, damit die Muster mitlaufen
vec3 charSurf(vec3 c, float m, out float spec, out float emis){
  spec = 0.0; emis = 0.0;
  vec3 an = abs(vNo);
  vec2 uv = an.y > 0.5 ? vO.xz : (an.x > 0.5 ? vO.zy : vO.xy);
  float far = smoothstep(7.0, 28.0, length(vW - uCam));
  float n = vn(uv * 26.0);
  if (m < 30.5) { float wr = vn(uv * vec2(6.0, 13.0)); return c * mix(0.84 + 0.09 * n + 0.13 * wr, 0.95, far); }
  if (m < 31.5) {
    float k = vn(uv * 7.0 + 3.1) * 0.62 + vn(uv * 16.0 + 9.7) * 0.38;
    vec3 c2 = c * 0.56, c3 = mix(c, vec3(0.45, 0.43, 0.35), 0.45);
    vec3 r = k > 0.6 ? c2 : (k > 0.44 ? c3 : c);
    r *= 0.92 + 0.08 * n;
    return mix(r, (c + c2 + c3) * 0.34, far * 0.75); }
  if (m < 32.5) { spec = 0.1; return c * (0.94 + 0.08 * vn(uv * 9.0)); }
  if (m < 33.5) { spec = 0.2; return c * (0.86 + 0.16 * n); }
  float row = fract(uv.y / 0.05), cl = fract(uv.x / 0.065);
  float strap = smoothstep(0.1, 0.2, row) * (1.0 - smoothstep(0.5, 0.6, row));
  float tack = smoothstep(0.82, 0.9, cl) * strap;
  vec3 r = c * (0.78 + 0.24 * strap - 0.14 * tack) * (0.93 + 0.09 * n);
  return mix(r, c * 0.9, far);
}
// Raumschatten: vorberechnetes 3D-Gitter (Atlas aus y-Schichten), etwas vor der Fläche abgefragt
float aoSlice(vec2 q, float k){
  vec2 t = vec2(mod(k, uAOn4.w), floor(k / uAOn4.w));
  return texture2D(uAO, (t * uAOn4.xz + clamp(q, vec2(0.5), uAOn4.xz - 0.5)) * uAOs.yz).r;
}
float roomAO(vec3 P, vec3 N){
  vec3 q = (P + N * 0.3 - uAO0) * uAOs.x;
  if (q.x < 0.0 || q.z < 0.0 || q.x > uAOn4.x || q.z > uAOn4.z || q.y > uAOn4.y) return 1.0;
  float y = clamp(q.y - 0.5, 0.0, uAOn4.y - 1.001), k = floor(y);
  return mix(aoSlice(q.xz, k), aoSlice(q.xz, k + 1.0), y - k);
}
// Struktur der Flächen: Körnung, Risse, Schlieren, Maserung und Sockelschmutz; die Normale wird für das Licht leicht gekippt
vec2 joint(vec2 f, vec2 sz, float w){ // abgerundete Fugenkanten: xy = Neigung
  vec2 a = f * sz, b = sz - a;
  return smoothstep(vec2(0.0), vec2(w), a) - smoothstep(vec2(0.0), vec2(w), b);
}
vec3 detail(vec3 c, float m, vec3 P, inout vec3 N, float base){
  vec3 an = abs(N);
  vec2 uv = an.y > 0.5 ? P.xz : (an.x > 0.5 ? vec2(P.z, P.y) : vec2(P.x, P.y));
  vec4 t1 = texture2D(uD1, uv * 0.55), t0 = texture2D(uD1, uv * 0.083 + 0.37), t2 = texture2D(uD2, uv * 0.31);
  float gr = texture2D(uD2, uv * vec2(0.22, 0.6)).g, drip = texture2D(uD2, uv * vec2(0.17, 0.06)).a;
  float wall = 1.0 - step(0.5, an.y), near = 1.0 - smoothstep(14.0, 45.0, length(P - uCam));
  // g: Körnung, b: Unebenheit, k: Risse, s: Schlieren an Wänden, f: große Flecken
  float g = 0.07, b = 0.13, k = 0.0, s = 0.05, f = 0.06;
  vec2 j = vec2(0.0);
  if (m > 0.5) {
    if (m < 1.5) { g = 0.17; b = 0.36; f = 0.10; }
    else if (m < 2.5) { g = 0.08; b = 0.24; k = 0.21; s = 0.12; f = 0.08; }
    else if (m < 3.5) { g = 0.19; b = 0.48; s = 0.09; f = 0.13; vec2 bs = brickS(), q = uv / bs; q.x += mod(floor(q.y), 2.0) * 0.5; j = joint(fract(q), bs, 0.022) * 0.75; }
    else if (m < 4.5) { g = 0.13; b = 0.33; k = 0.35; s = 0.14; f = 0.15; vec2 z = vec2(3.0, 1.5); j = joint(fract(uv / z), z, 0.035) * 0.6; }
    else if (m < 5.5) { g = 0.28; b = 0.60; k = 0.42; f = 0.17; }
    else if (m < 6.5) { g = 0.07; b = 0.13; k = 0.14; f = 0.08; j = joint(fract(uv / 1.2), vec2(1.2), 0.03) * 0.5; }
    else if (m < 7.5) { g = 0.06; b = 0.18; s = 0.04; f = 0.07; c *= 0.82 + 0.36 * gr; j.y = joint(vec2(0.5, fract(uv.y / 0.3)), vec2(1.0, 0.3), 0.025).y * 0.6; }
    else if (m < 8.5) { g = 0.02; b = 0.04; s = 0.22; f = 0.11; }
    else if (m < 10.5) { if (m < 9.5) return c; g = 0.17; b = 0.48; k = 0.24; s = 0.10; f = 0.12; }
    else if (m < 11.5) { g = 0.04; b = 0.08; s = 0.24; f = 0.12; }
    else if (m < 12.5) { g = 0.28; b = 0.54; f = 0.17; }
    else if (m > 13.5 && m < 14.5) { g = 0.03; b = 0.05; s = 0.08; f = 0.04; }
    else if (m > 15.5) { g = 0.17; b = 0.30; k = 0.49; f = 0.13; } // Fahrbahnmarkierung: abgefahren
    else return c;
  }
  c *= 1.0 + (t1.b - 0.5) * 2.0 * g;
  c *= 1.0 + (t0.a - 0.5) * 2.0 * f;
  c *= 1.0 - t2.r * k * 0.7 * smoothstep(0.52, 0.75, t0.a);
  c *= 1.0 - wall * s * smoothstep(0.4, 1.0, drip) * smoothstep(0.25, 0.7, t0.a);
  if (wall > 0.5 && base > -0.6 && base < 0.3) { // Spritzschmutz am Sockel
    float h = P.y - base;
    c = mix(c, c * vec3(0.7, 0.65, 0.58), (1.0 - smoothstep(0.05, 0.45 + t0.a * 0.7, h)) * 0.75);
  }
  vec2 n2 = ((t1.rg - 0.5) * 2.0 * b + j) * near;
  vec3 T = an.x > 0.5 && an.y <= 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), B = an.y > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  N = normalize(N + T * n2.x + B * n2.y);
  return c;
}
vec3 aces(vec3 x){ return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  if (vMA.x > 9.2 && vMA.x < 9.4 && !gl_FrontFacing) discard; // einseitiges Glas (Cockpit): von innen durchsichtig
  vec3 N = normalize(vN);
  float spec, emis;
  vec3 base = vMA.x > 29.5 ? charSurf(vC, vMA.x, spec, emis) : vMA.x > 16.5 ? skinSurf(vC, vMA.x, spec, emis) : surf(vC, vMA.x, vW, N, spec, emis);
  vec3 N0 = N;
  if (uDet > 0.5 && vMA.x < 16.5) base = clamp(detail(base, vMA.x, vW, N, vMA.y), 0.0, 1.0);
  vec3 alb = pow(base, vec3(2.2));
  float ndl = max(dot(N, uSun), 0.0);
  float sh = shadowF();
  float ao = vMA.y < -50.0 ? 1.0 : (vMA.y < -0.5 ? 0.72 : mix(0.55, 1.0, smoothstep(0.0, 1.3, vW.y - vMA.y)));
  float room = 1.0;
  if (uAOn > 0.5) { room = roomAO(vW, N0); ao = room; }
  vec3 V = normalize(uCam - vW);
  vec3 amb = mix(uAmbB, uAmbT, N.y * 0.5 + 0.5);
  vec3 col = alb * (amb * ao + uSunCol * ndl * sh * mix(1.0, room, 0.35));
  if (spec > 0.0) {
    vec3 H = normalize(V + uSun);
    vec3 R = reflect(-V, N);
    vec3 env = pow(mix(uSkyH, uSkyZ, clamp(R.y, 0.0, 1.0)), vec3(2.2)) * (R.y < 0.0 ? 0.35 : 1.0);
    float fv = 1.0 - max(dot(N, V), 0.0);
    if (spec > 0.9 && spec < 0.99) { // Metall: Spiegelung in der eigenen Farbe
      col = col * 0.45 + alb * env * 1.3 + alb * uSunCol * pow(max(dot(N, H), 0.0), 60.0) * sh * 1.4;
    } else {
      col += uSunCol * pow(max(dot(N, H), 0.0), spec > 0.9 ? 140.0 : 40.0) * sh * spec * 0.5;
      float fr = spec > 0.9 ? 0.25 + 0.6 * fv * fv * fv : spec * 0.4 * fv * fv * fv * fv;
      col = mix(col, env, fr);
    }
  }
  if (uFlash.w > 0.0) { vec3 L = uFlash.xyz - vW; float d2 = dot(L, L); col += alb * vec3(1.0, 0.72, 0.38) * uFlash.w * max(dot(N, L * inversesqrt(d2 + 0.0001)), 0.0) / (1.0 + d2 * 0.35); }
  col = mix(col, alb * 2.4, max(emis, uEmis));
  col = pow(aces(col), vec3(1.0 / 2.2));
  float d = length(vW - uCam);
  col = mix(col, uFog, (1.0 - exp(-d * d * uFogD * uFogD)) * (1.0 - uEmis * 0.5));
  if (uHot > 0.5) col = vec3(0.8 + 0.2 * abs(dot(N, V)));
  gl_FragColor = vec4(col, uAlpha);
}`;
const PW = program(PWVS, PWFS, ['aPos', 'aNor', 'aCol', 'aMA']);
const PKFS = PREC + 'vec4 pk(float d){ vec4 e = fract(vec4(1.0, 255.0, 65025.0, 16581375.0) * d); return e - e.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0); }' +
  'void main(){ gl_FragColor = pk(gl_FragCoord.z); }';
const PSH = program(
  'attribute vec3 aPos; uniform mat4 uL, uM; void main(){ gl_Position = uL * uM * vec4(aPos, 1.0); }', PKFS, ['aPos']);
const PS = program(
  'attribute vec2 aQ; varying vec2 v; void main(){ v = aQ; gl_Position = vec4(aQ, 0.9999, 1.0); }',
  PREC + 'varying vec2 v; uniform vec3 uF, uR, uU, uSun, uZ, uH, uSC; uniform float uT, uCl;' + NOISE + `
void main(){ vec3 d = normalize(uF + v.x * uR + v.y * uU); float h = d.y;
  vec3 col = mix(uH, uZ, pow(clamp(h, 0.0, 1.0), 0.55));
  if (h < 0.0) col = uH * mix(1.0, 0.82, clamp(-h * 3.0, 0.0, 1.0));
  float s = max(dot(d, uSun), 0.0);
  if (h > 0.0) { vec2 p = d.xz / (h + 0.1) * 1.4 + vec2(uT * 0.012, uT * 0.004);
    float cl = smoothstep(1.0 - uCl * 0.9, 1.15 - uCl * 0.6, vn(p) * 0.55 + vn(p * 2.3) * 0.3 + vn(p * 5.1) * 0.15);
    vec3 cc = mix(vec3(1.0), uSC, 0.35) * (0.85 + 0.25 * s);
    col = mix(col, cc, cl * smoothstep(0.0, 0.2, h) * 0.85); }
  col += uSC * (pow(s, 600.0) * 2.0 + pow(s, 9.0) * 0.14);
  gl_FragColor = vec4(col, 1.0); }`, ['aQ']);
const PB = program(
  'attribute vec2 aQ; uniform mat4 uVP; uniform vec3 uC, uR, uU; uniform float uS; varying vec2 v;' + // uStar > 0: gezackter Stern (Mündungsfeuer), Wert = Drehung
  'void main(){ v = aQ; gl_Position = uVP * vec4(uC + (uR * aQ.x + uU * aQ.y) * uS, 1.0); }',
  PREC + 'varying vec2 v; uniform vec4 uCol; uniform float uSoft, uStar;' +
  'void main(){ float r = length(v); if (uStar > 0.0) { float w = atan(v.y, v.x) + uStar; r /= 0.34 + 0.4 * pow(abs(cos(w * 2.5)), 5.0) + 0.26 * pow(abs(cos(w * 3.5 + uStar * 3.0)), 9.0); } float a = 1.0 - smoothstep(uSoft, 1.0, r); gl_FragColor = vec4(uCol.rgb, uCol.a * a); }',
  ['aQ']);
// Einschusslöcher: Rechteck auf der Fläche; uK = Art (0 Stein/Putz, 1 Metall, 2 Holz, 3 Glas), uB = Abstand zu den Kanten des getroffenen Kastens
const PD = program(
  'attribute vec2 aQ; uniform mat4 uVP; uniform vec3 uC, uR, uU; uniform float uS; varying vec2 v; void main(){ v = aQ; gl_Position = uVP * vec4(uC + (uR * aQ.x + uU * aQ.y) * uS, 1.0); }',
  PREC + 'varying vec2 v; uniform vec4 uB; uniform float uS, uK, uSeed, uA;' + NOISE + `
void main(){
  vec2 p = v * uS; if (p.x < -uB.x || p.x > uB.y || p.y < -uB.z || p.y > uB.w) discard;
  float r = length(v), w = atan(v.y, v.x), n = vn(vec2(cos(w), sin(w)) * 2.6 + uSeed), n2 = vn(v * 7.0 + uSeed);
  vec3 c; float a;
  if (uK < 0.5) { // Krater mit heller Abplatzung und Staubrand
    float chip = 0.36 + 0.34 * n, hole = 1.0 - smoothstep(0.13, 0.2, r), rim = 1.0 - smoothstep(chip - 0.05, chip, r);
    c = mix(vec3(0.62, 0.59, 0.54) * (0.72 + 0.4 * n2 + 0.25 * v.y), vec3(0.05), max(hole, 0.55 * (1.0 - smoothstep(0.15, 0.34, r))));
    a = max(rim * 0.85, 0.3 * (1.0 - smoothstep(0.3, 1.0, r))); if (rim < 0.5) c = vec3(0.16, 0.15, 0.14);
  } else if (uK < 1.5) { // rundes Loch, blanker Rand
    float hole = 1.0 - smoothstep(0.2, 0.25, r), ring = smoothstep(0.2, 0.26, r) * (1.0 - smoothstep(0.34 + 0.08 * n, 0.44, r));
    c = mix(vec3(0.1), vec3(0.72, 0.73, 0.75) * (0.75 + 0.4 * v.y), ring); c = mix(c, vec3(0.03), hole);
    a = max(max(hole, ring * 0.9), 0.35 * (1.0 - smoothstep(0.35, 0.75, r)));
  } else if (uK < 2.5) { // längs der Maserung ausgerissen
    float q = length(v * vec2(0.62 + 0.25 * vn(vec2(v.y * 14.0, uSeed)), 1.5)), hole = 1.0 - smoothstep(0.14, 0.2, r);
    c = mix(vec3(0.8, 0.62, 0.4) * (0.7 + 0.45 * vn(vec2(v.x * 3.0, v.y * 22.0) + uSeed)), vec3(0.06, 0.04, 0.03), hole);
    a = max(hole, 0.9 * (1.0 - smoothstep(0.38, 0.5, q)));
  } else { // Glas: Loch mit Sprüngen
    float ray = pow(abs(cos(w * 4.5 + n * 3.0)), 60.0) * (1.0 - smoothstep(0.3, 1.0, r)), ring = (1.0 - smoothstep(0.0, 0.03, abs(r - 0.42 - 0.12 * n))) * 0.6;
    c = vec3(0.9, 0.95, 1.0); a = max(max(ray, ring) * 0.75, 1.0 - smoothstep(0.1, 0.16, r));
  }
  gl_FragColor = vec4(c * uA, a);
}`, ['aQ']);

// ---------------------------------------------------- Weltgeometrie
const FACES = (x0, y0, z0, x1, y1, z1) => [
  [1, 0, 0, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [-1, 0, 0, [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]],
  [0, 1, 0, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, -1, 0, [x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]],
  [0, 0, 1, [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]], [0, 0, -1, [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]
];
const worldBuf = gl.createBuffer();
let solidVerts = 0, allVerts = 0;
// ------------------------------------------- 3D-Modelle (Kenney City Kit, Quaternius Gun Pack, eigene AK47 und M4 aus tools/)
// assets/models.bin: 20 Byte je Vertex (f32 x,y,z | i8 Normale | u8 Flag | u8 r,g,b | 0), danach 2 Farbvarianten der Stadt
const MD = { ok: false, json: null, dv: null, gbuf: null, guns: {}, acc: {} };
function loadModels() {
  const base = window.BF_ASSETS || 'assets/', bar = $('loadbar');
  if (window.BF_ASSETS_JS) { // Variante als Skript (für Umgebungen, die keine .bin-Dateien ausliefern)
    bar.style.width = '40%';
    return new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = window.BF_ASSETS_JS; sc.onload = res; sc.onerror = () => rej(new Error('Skript')); document.head.appendChild(sc); })
      .then(() => { const M = window.BF_MODELS, b64 = x => { const raw = atob(x), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); return u.buffer; };
        initModels(M.json, b64(M.bin)); if (M.zbin && M.json.zombies) initZombies(M.json.zombies, b64(M.zbin)); })
      .catch(e => console.warn('3D-Modelle nicht geladen, nutze Ersatzgrafik:', e && e.message))
      .then(() => { bar.style.width = '100%'; bar.style.opacity = '0'; });
  }
  const bin = fetch(base + 'models.bin?v=' + S.VERSION).then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const total = +r.headers.get('content-length') || 0;
    if (!r.body || !r.body.getReader || !total) return r.arrayBuffer();
    // Fortschrittsbalken; Teile sammeln (Content-Length kann bei komprimierter Auslieferung kleiner sein)
    const rd = r.body.getReader(), parts = []; let got = 0;
    const pump = () => rd.read().then(({ done, value }) => {
      if (done) { const out = new Uint8Array(got); let o = 0; for (const c of parts) { out.set(c, o); o += c.length; } return out.buffer; }
      parts.push(value); got += value.length; bar.style.width = Math.min(100, got / total * 100).toFixed(1) + '%';
      return pump();
    });
    return pump();
  });
  return Promise.all([fetch(base + 'models.json?v=' + S.VERSION).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }), bin])
    .then(([j, b]) => {
      initModels(j, b);
      // animierte Zombies werden im Hintergrund nachgeladen (bis dahin Kastenfiguren)
      if (j.zombies) fetch(base + 'zombies.bin').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then(zb => initZombies(j.zombies, zb)).catch(e => console.warn('Zombie-Modelle nicht geladen:', e && e.message));
    })
    .catch(e => console.warn('3D-Modelle nicht geladen, nutze Ersatzgrafik:', e && e.message))
    .then(() => { bar.style.width = '100%'; bar.style.opacity = '0'; });
}
// Kammerstängel der Repetierer: Im Modell ist er fest mit dem Gehäuse verbunden. Beim Laden wird das Bauteil, das am weitesten
// nach rechts herausragt, als eigenes Teil 'bolt' abgetrennt (Dreiecke ans Ende des Bereichs 'main' sortiert), damit es sich drehen und zurückziehen lässt.
function splitBolts(j, data) {
  for (const k of ['scout', 'longbow']) {
    const g = j.guns[k]; if (!g || !g.parts.main || g.parts.bolt) continue;
    const s = g.parts.main[0], n = g.parts.main[1], nt = n / 3, par = new Map();
    const id = i => { const o = (s + i) * 11; return Math.round(data[o] * 1e4) + ',' + Math.round(data[o + 1] * 1e4) + ',' + Math.round(data[o + 2] * 1e4); };
    const find = a => { if (!par.has(a)) { par.set(a, a); return a; } let r = a; while (par.get(r) !== r) r = par.get(r); while (a !== r) { const nx = par.get(a); par.set(a, r); a = nx; } return r; };
    for (let t = 0; t < nt; t++) { const a = find(id(t * 3)); for (let v = 1; v < 3; v++) { const b = find(id(t * 3 + v)); if (b !== a) par.set(b, a); } }
    const root = new Array(nt), maxX = new Map();
    for (let t = 0; t < nt; t++) {
      const r = root[t] = find(id(t * 3));
      for (let v = 0; v < 3; v++) maxX.set(r, Math.max(maxX.has(r) ? maxX.get(r) : -9, data[(s + t * 3 + v) * 11]));
    }
    let best = null, bx = 0.03; for (const [r, x] of maxX) if (x > bx) { bx = x; best = r; }
    if (best === null) continue;
    const keep = [], bolt = [];
    for (let t = 0; t < nt; t++) (root[t] === best ? bolt : keep).push(t);
    if (!bolt.length || bolt.length > nt * 0.2) continue;
    const seg = data.slice(s * 11, (s + n) * 11); let o = s * 11;
    for (const t of keep.concat(bolt)) { data.set(seg.subarray(t * 33, t * 33 + 33), o); o += 33; }
    const nb = bolt.length * 3;
    g.parts.main = [s, n - nb]; g.parts.bolt = [s + n - nb, nb];
    // Drehpunkt = inneres Ende des Stängels (Laufachse), Griffpunkt = Knauf außen
    let x0 = 9; for (let i = s + n - nb; i < s + n; i++) x0 = Math.min(x0, data[i * 11]);
    const inn = [0, 0, 0], kn = [0, 0, 0]; let ni = 0, nk = 0;
    for (let i = s + n - nb; i < s + n; i++) {
      const x = data[i * 11], y = data[i * 11 + 1], z = data[i * 11 + 2];
      if (x < x0 + 0.012) { inn[1] += y; inn[2] += z; ni++; }
      if (x > bx - 0.01) { kn[0] += x; kn[1] += y; kn[2] += z; nk++; }
    }
    g.meta.boltC = [0, inn[1] / ni, inn[2] / ni]; g.meta.boltK = kn.map(v => v / nk);
  }
}
// Brute LMG: der fest angebaute Vordergriff wird ein eigenes Teil (ugrip) und weicht den Unterlauf-Aufsätzen
function splitGrip(j, data) {
  const g = j.guns.lmg; if (!g || g.parts.ugrip) return;
  const [s, n] = g.parts.main, keep = [], grip = [];
  for (let t = 0; t < n / 3; t++) {
    let inn = true;
    for (let v = 0; v < 3; v++) { const o = (s + t * 3 + v) * 11; if (data[o + 1] > 0.037 || data[o + 2] < -0.284 || data[o + 2] > -0.239) inn = false; }
    (inn ? grip : keep).push(t);
  }
  const src = data.slice(s * 11, (s + n) * 11); let o = s * 11;
  for (const t of keep.concat(grip)) { data.set(src.subarray(t * 33, t * 33 + 33), o); o += 33; }
  g.parts.main = [s, keep.length * 3]; g.parts.ugrip = [s + keep.length * 3, grip.length * 3];
}
function initModels(j, b) {
  const dv = new DataView(b), n = j.cityStart, data = new Float32Array(n * 11);
  for (let i = 0, o = 0; i < n; i++) {
    const q = i * 20, flag = dv.getUint8(q + 15);
    data[o++] = dv.getFloat32(q, true); data[o++] = dv.getFloat32(q + 4, true); data[o++] = dv.getFloat32(q + 8, true);
    data[o++] = dv.getInt8(q + 12) / 127; data[o++] = dv.getInt8(q + 13) / 127; data[o++] = dv.getInt8(q + 14) / 127;
    data[o++] = dv.getUint8(q + 16) / 255; data[o++] = dv.getUint8(q + 17) / 255; data[o++] = dv.getUint8(q + 18) / 255;
    data[o++] = 14; data[o++] = flag ? -200 : -100;
  }
  splitBolts(j, data); splitGrip(j, data);
  MD.gbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, MD.gbuf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
  MD.json = j; MD.dv = dv; MD.acc = j.acc;
  for (const k in j.guns) {
    const G = GUN[k], g = j.guns[k], m = g.meta; if (!G) continue;
    MD.guns[k] = g.parts;
    G.bbox = m.bbox; G.grip = m.grip;
    if (k === 'knife') continue;
    Object.assign(G, { sightY: m.sightY, irz: m.irz, rail: m.rail, muz: m.muz, under: m.under, hand: m.hand, magB: m.magB, scopeY: m.scopeY, magC: m.magC, cylC: m.cylC, magSize: m.magSize });
    if (m.boltC) { G.boltC = m.boltC; G.boltK = m.boltK; }
  }
  MD.ok = true;
}
// ------------------------------------- animierte Zombies (Quaternius Zombie Apocalypse Kit)
// zombies.bin: je Typ Vertices (28 B: f32 xyz | i8 Normale | u8 rgb | u8 Gelenke x4 | u8 Gewichte x4), u16-Indizes,
// Animationen als fertige Gelenkmatrizen (3x4) mit 15 Bildern/s. Gerechnet wird auf der Grafikkarte (Skinning im Vertex-Shader).
const ZM = { ok: false, t: {}, vbuf: null, ibuf: null, PZ: null, PZS: null, tmp: null };
function initZombies(J, b) {
  let nj = 0; for (const k in J) nj = Math.max(nj, J[k].nj);
  const maxU = gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS);
  if (maxU < nj * 3 + 24) { console.warn('Zu wenige Shader-Uniforms für animierte Zombies (' + maxU + ') – nutze Kastenfiguren'); return; }
  const skin = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute vec4 aJ; attribute vec4 aW;
uniform mat4 uVP, uM, uL; uniform float uNO; uniform vec4 uJ[${nj * 3}]; uniform vec3 uTint;
varying vec3 vW, vN, vC; varying vec2 vMA; varying vec4 vL; varying vec3 vO, vNo;
vec3 tr(int i, vec4 p){ return vec3(dot(uJ[i], p), dot(uJ[i + 1], p), dot(uJ[i + 2], p)); }
vec3 sk(vec4 p){
  int a = int(aJ.x + 0.5) * 3, b = int(aJ.y + 0.5) * 3, c = int(aJ.z + 0.5) * 3, d = int(aJ.w + 0.5) * 3;
  return (tr(a, p) * aW.x + tr(b, p) * aW.y + tr(c, p) * aW.z + tr(d, p) * aW.w) / max(dot(aW, vec4(1.0)), 0.001);
}`;
  try {
    ZM.PZ = program(skin + `
void main(){
  vec3 sp = sk(vec4(aPos, 1.0)), sn = sk(vec4(aNor, 0.0));
  vec4 w = uM * vec4(sp, 1.0); vec3 n = (uM * vec4(sn, 0.0)).xyz;
  vW = w.xyz; vN = n; vC = aCol * uTint; vMA = vec2(0.0, -100.0); vO = sp; vNo = sn;
  vL = uL * vec4(w.xyz + normalize(n) * uNO, 1.0);
  gl_Position = uVP * w;
}`, PWFS, ['aPos', 'aNor', 'aCol', 'aJ', 'aW']);
    ZM.PZS = program(skin + `
void main(){ gl_Position = uL * uM * vec4(sk(vec4(aPos, 1.0)), 1.0); vW = vN = vC = vO = vNo = vec3(0.0); vMA = vec2(0.0); vL = vec4(0.0); }`, PKFS, ['aPos', 'aNor', 'aCol', 'aJ', 'aW']);
  } catch (e) { console.warn('Zombie-Shader:', e.message); return; }
  // Indizes aller Typen in einen eigenen Puffer (ein Puffer darf nicht gleichzeitig Vertex- und Indexpuffer sein)
  let ni = 0; for (const k in J) ni += J[k].ni;
  const idx = new Uint16Array(ni); let io = 0;
  for (const k in J) {
    const e = J[k], src = new Uint16Array(b, e.io, e.ni);
    idx.set(src, io);
    const clips = {};
    for (const c in e.clips) { const C = e.clips[c]; clips[c] = { n: C.n, loop: C.loop, fps: C.fps, f: new Float32Array(b.slice(C.o, C.o + C.n * e.nj * 48)) }; }
    ZM.t[k] = { vo: e.vo, io: io * 2, ni: e.ni, nj: e.nj, scale: e.scale, clips };
    io += e.ni;
  }
  ZM.vbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ZM.vbuf); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
  ZM.ibuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ZM.ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
  ZM.tmp = new Float32Array(nj * 12); ZM.tmp2 = new Float32Array(nj * 12);
  ZM.H = { basic: 1.78, chubby: 1.82, ribcage: 1.62, arm: 2.4 };
  ZM.ok = true;
}
// Pose eines Clips zur Zeit tt (Sekunden) in out schreiben, zwischen Bildern linear überblenden
function zPose(T, clip, tt, out) {
  const c = T.clips[clip] || T.clips.walk, n = T.nj * 12;
  let f = Math.max(0, tt) * c.fps;
  if (c.loop) f %= c.n; else f = Math.min(c.n - 1, f);
  const i0 = Math.floor(f), i1 = c.loop ? (i0 + 1) % c.n : Math.min(c.n - 1, i0 + 1), a = f - i0, A = i0 * n, B = i1 * n, F = c.f;
  for (let i = 0; i < n; i++) out[i] = F[A + i] + (F[B + i] - F[A + i]) * a;
  return out;
}
function clipLen(T, clip) { const c = T.clips[clip]; return c ? c.n / c.fps : 1; }
// Zombie-Typ (Server: 0 Schlurfer, 1 Renner, 2 Brocken) -> Modell
function zModel(z) { return z.type === 1 ? 'ribcage' : z.type === 2 || z.type === 4 ? 'arm' : z.type === 3 ? 'chubby' : (Math.floor(z.seed * 3.7) % 3 === 0 ? 'chubby' : 'basic'); }
// welcher Clip gerade läuft (mit kurzer Überblendung beim Wechsel)
function zAnim(z, t, dead) {
  const T = ZM.t[zModel(z)];
  let clip, tt;
  if (dead) { clip = 'death'; tt = t - z.t0; }
  else if (t - z.atkT < Math.min(0.9, clipLen(T, 'attack'))) { clip = 'attack'; tt = t - z.atkT; }
  else if (t - (z.flash || -9) < 0.35) { clip = 'hit'; tt = t - z.flash; }
  else { clip = z.type === 1 || (z.spd || 0) > 2.6 ? 'run' : 'walk'; tt = z.ph / (Math.PI * 2) * clipLen(T, clip); }
  const A = z.anim || (z.anim = { c: clip, t0: t, pc: null });
  if (A.c !== clip) { A.pc = A.c; A.pt = A.lt; A.c = clip; A.t0 = t; }
  A.lt = tt;
  zPose(T, clip, tt, ZM.tmp);
  const k = Math.min(1, (t - A.t0) / 0.18);
  if (A.pc && k < 1) {
    zPose(T, A.pc, A.pt + (t - A.t0), ZM.tmp2);
    for (let i = 0, n = T.nj * 12; i < n; i++) ZM.tmp[i] = ZM.tmp2[i] + (ZM.tmp[i] - ZM.tmp2[i]) * k;
  }
  return T;
}
// alle Zombies und Leichen zeichnen; shadow = Schattenpass. U = Licht/Kamera-Werte des Bildes
function drawZombiesGL(t, shadow, U) {
  const P = shadow ? ZM.PZS : ZM.PZ, prev = curProg;
  gl.useProgram(P.p);
  if (shadow) gl.uniformMatrix4fv(P.u.uL, false, SH.L);
  else {
    gl.uniformMatrix4fv(P.u.uVP, false, U.vp); gl.uniformMatrix4fv(P.u.uL, false, SH.L);
    gl.uniform3fv(P.u.uCam, U.eye); gl.uniform3fv(P.u.uSun, U.env.sun); gl.uniform3fv(P.u.uSunCol, U.env.sunCol); gl.uniform3fv(P.u.uAmbT, U.env.ambT); gl.uniform3fv(P.u.uAmbB, U.env.ambB);
    gl.uniform3fv(P.u.uFog, U.env.fog); gl.uniform1f(P.u.uFogD, U.env.fogD); gl.uniform3fv(P.u.uSkyZ, U.env.skyZ); gl.uniform3fv(P.u.uSkyH, U.env.skyH);
    gl.uniform4f(P.u.uFlash, U.lp[0], U.lp[1], U.lp[2], U.flashI);
    gl.uniform1f(P.u.uShadowOn, U.shadows ? 1 : 0); gl.uniform1f(P.u.uShade, 1); gl.uniform1f(P.u.uSMS, U.shadows ? 0.75 / SH.size : 0); gl.uniform1f(P.u.uSMR, U.shadows ? SH.size : 1); gl.uniform1f(P.u.uNO, U.shadows ? 125 / SH.size : 0.06);
    gl.uniform1i(P.u.uSM, 0); gl.uniform1f(P.u.uAlpha, 1); gl.uniform1f(P.u.uHot, kcOv === 'thermal' || (overlayNow() && stOf(curKey()).sight === 'thermal') ? 1 : 0);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, ZM.vbuf); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ZM.ibuf);
  for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
  let lastVo = -1;
  const one = (z, dead) => {
    const T = zAnim(z, t, dead), mk = zModel(z), sc = T.scale * PLAYER.H * S.ZTYPES[z.type].s / ZM.H[mk];
    const sink = dead ? Math.max(0, t - z.t0 - 3.2) * 0.35 : 0;
    const m = M.mul(M.trans(z.pos[0], z.pos[1] - sink, z.pos[2]), M.box(M.rotY(z.yaw + Math.PI), 0, 0, 0, sc, sc, sc));
    if (T.vo !== lastVo) {
      lastVo = T.vo;
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, T.vo); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 28, T.vo + 12);
      gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, 28, T.vo + 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 28, T.vo + 20);
      gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 28, T.vo + 24);
    }
    gl.uniformMatrix4fv(P.u.uM, false, m);
    gl.uniform4fv(P.u['uJ[0]'], ZM.tmp.subarray(0, T.nj * 12));
    if (!shadow) {
      const h = (z.seed * 13.37) % 1, tint = 0.86 + h * 0.26;
      if (z.type === 3) gl.uniform3f(P.u.uTint, 1.35, 0.72, 0.42);      // Explodierer: aufgebläht, glühend
      else if (z.type === 4) gl.uniform3f(P.u.uTint, 0.85, 0.42, 0.4);  // Schlächter: dunkelrot
      else gl.uniform3f(P.u.uTint, tint, 0.9 + (1 - h) * 0.15, tint * 0.95);
      const glow = z.type === 3 && !dead ? 0.18 + 0.16 * Math.sin(t * 9 + z.seed) : 0;
      gl.uniform1f(P.u.uEmis, !dead && t - (z.flash || -9) < 0.08 ? 0.45 : glow);
    }
    gl.drawElements(gl.TRIANGLES, T.ni, gl.UNSIGNED_SHORT, T.io);
  };
  for (const z of ZB.list.values()) one(z, false);
  for (const c of ZB.corpses) one(c, true);
  gl.disableVertexAttribArray(4); gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(2);
  if (shadow) gl.disableVertexAttribArray(1);
  gl.useProgram(prev.p); curProg = prev; curEmis = curAlpha = -1;
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); if (!shadow) gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
}
// Ausschnitt [Start, Anzahl] aus dem Modellpuffer zeichnen (Würfelpuffer danach wiederherstellen)
function drawMesh(m, r, emis, F) {
  if (!r) return;
  gl.uniformMatrix4fv(curProg.u.uM, false, m);
  gl.bindBuffer(gl.ARRAY_BUFFER, MD.gbuf);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0);
  if (curProg === PW) {
    emis = emis || 0;
    if (emis !== curEmis) { gl.uniform1f(PW.u.uEmis, emis); curEmis = emis; }
    if (curAlpha !== 1) { gl.uniform1f(PW.u.uAlpha, 1); curAlpha = 1; }
    gl.enableVertexAttribArray(1);
    gl.uniform4f(PW.u.uSkin, F ? F.m : 0, F ? F.c[0] : 0, F ? F.c[1] : 0, F ? F.c[2] : 0);
    gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 44, 36);
  }
  gl.drawArrays(gl.TRIANGLES, r[0], r[1]);
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  if (curProg === PW) { gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3); }
}
// Stadtmodell in die Weltgeometrie schreiben (gedreht, skaliert, Farbvariante)
function writeProp(data, o, p, far) {
  const e = MD.json.city[p.m]; if (!e) return o;
  const dv = MD.dv, vo = p.v && e.vb !== undefined ? MD.json.varOffset[p.v - 1] + (e.vb - e.r[0]) * 4 : 0;
  const cx = p.org ? 0 : (e.min[0] + e.max[0]) / 2, cz = p.org ? 0 : (e.min[2] + e.max[2]) / 2, y0 = e.min[1];
  let sc = p.s || [1, 1, 1];
  if (p.f) { // Zielmaße [Breite, Höhe, Tiefe] im Modellraum; fehlende Achsen = Mittel der angegebenen
    const d = [0, 1, 2].map(k => Math.max(1e-3, e.max[k] - e.min[k])), q = p.f.map((v, k) => v == null ? null : v / d[k]), g = q.filter((v, k) => v != null && d[k] > 2e-3);
    const avg = g.length ? g.reduce((a, b) => a + b, 0) / g.length : 1; // flache Achsen (Teppich, Blut) zählen nicht mit
    sc = q.map(v => v == null ? avg : v);
  }
  const c = Math.cos(p.ry), s = Math.sin(p.ry), sx = sc[0], sy = sc[1], sz = sc[2];
  const glass = e.vb !== undefined;
  for (let i = e.r[0], end = e.r[0] + e.r[1]; i < end; i++) {
    const q = i * 20;
    const X = (dv.getFloat32(q, true) - cx) * sx, Y = (dv.getFloat32(q + 4, true) - y0) * sy, Z = (dv.getFloat32(q + 8, true) - cz) * sz;
    let nx = dv.getInt8(q + 12) / sx, ny = dv.getInt8(q + 13) / sy, nz = dv.getInt8(q + 14) / sz;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    let r, g, b;
    if (vo) { const k = vo + i * 4; r = dv.getUint8(k); g = dv.getUint8(k + 1); b = dv.getUint8(k + 2); }
    else { r = dv.getUint8(q + 16); g = dv.getUint8(q + 17); b = dv.getUint8(q + 18); }
    data[o++] = p.x + X * c + Z * s; data[o++] = p.y + Y; data[o++] = p.z - X * s + Z * c;
    data[o++] = nx * c + nz * s; data[o++] = ny; data[o++] = -nx * s + nz * c;
    data[o++] = r / 255; data[o++] = g / 255; data[o++] = b / 255;
    data[o++] = dv.getUint8(q + 15) === 2 ? 9.3 : glass && b > 150 && b > r + 30 && g > r ? 9 : 0; // Fensterglas (Kenney-Gebäude) spiegelt
    data[o++] = far || ny > 0.7 ? -100 : (ny < -0.7 ? -1 : p.y);
  }
  return o;
}
// Gelände als Low-Poly-Netz: je Dreieck eine Farbe und ein Material (T.paint entscheidet nach Lage, Höhe und Steigung)
function writeTerrain(data, o, T) {
  const nx = T.nx, h = T.h, cs = T.cs;
  const tri = (ax, az, bx, bz, cx, cz) => {
    const ay = h[az * nx + ax], by = h[bz * nx + bx], cy = h[cz * nx + cx];
    const A = [T.x0 + ax * cs, ay, T.z0 + az * cs], B = [T.x0 + bx * cs, by, T.z0 + bz * cs], C = [T.x0 + cx * cs, cy, T.z0 + cz * cs];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nX = uy * vz - uz * vy, nY = uz * vx - ux * vz, nZ = ux * vy - uy * vx; const l = Math.hypot(nX, nY, nZ) || 1; nX /= l; nY /= l; nZ /= l;
    if (nY < 0) { nX = -nX; nY = -nY; nZ = -nZ; }
    const mx = (A[0] + B[0] + C[0]) / 3, my = (A[1] + B[1] + C[1]) / 3, mz = (A[2] + B[2] + C[2]) / 3;
    const pt = T.paint(mx, my, mz, nY), c = pt.c, m = pt.m;
    for (const v of [A, B, C]) {
      data[o++] = v[0]; data[o++] = v[1]; data[o++] = v[2]; data[o++] = nX; data[o++] = nY; data[o++] = nZ;
      data[o++] = c[0]; data[o++] = c[1]; data[o++] = c[2]; data[o++] = m; data[o++] = -100;
    }
  };
  for (let j = 0; j < T.nz - 1; j++) for (let i = 0; i < T.nx - 1; i++) { tri(i, j, i + 1, j, i, j + 1); tri(i + 1, j, i + 1, j + 1, i, j + 1); }
  return o;
}
// ---------------------------------------- Oberflächendetails (kachelbare Texturen, beim ersten Bedarf berechnet)
// uD1: rg = Neigung der Körnung, b = Körnung, a = große Flecken · uD2: r = Risse, g = Maserung, b = frei, a = Schlieren
const DT = { d1: null, d2: null };
function buildDetailTex() {
  const N = 512, R = S.seeded(90210);
  // kachelbares Rauschen mit fx × fy Stützstellen
  const noise = (fx, fy) => {
    const g = new Float32Array(fx * fy), out = new Float32Array(N * N); for (let i = 0; i < g.length; i++) g[i] = R();
    for (let y = 0; y < N; y++) {
      const v = y / N * fy, y0 = Math.floor(v), ky = smooth(v - y0), r0 = y0 * fx, r1 = (y0 + 1) % fy * fx;
      for (let x = 0; x < N; x++) {
        const u = x / N * fx, x0 = Math.floor(u), kx = smooth(u - x0), x1 = (x0 + 1) % fx;
        const a = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * kx, b = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * kx;
        out[y * N + x] = a + (b - a) * ky;
      }
    }
    return out;
  };
  const sum = list => { const out = new Float32Array(N * N); for (const [fx, fy, w] of list) { const n = noise(fx, fy); for (let i = 0; i < out.length; i++) out[i] += n[i] * w; } return out; };
  const grain = sum([[48, 48, 0.3], [128, 128, 0.35], [256, 256, 0.35]]), blot = sum([[5, 5, 0.45], [11, 11, 0.3], [27, 27, 0.25]]);
  const crack = sum([[5, 5, 0.62], [23, 23, 0.2], [70, 70, 0.18]]), wood = sum([[5, 64, 0.5], [9, 170, 0.5]]), drip = sum([[34, 4, 0.4], [80, 6, 0.35], [190, 9, 0.25]]);
  const px = v => Math.max(0, Math.min(255, Math.round(v * 255))), con = (v, k) => (v - 0.5) * k + 0.5;
  const a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, o = i * 4, dx = grain[y * N + (x + 1) % N] - grain[y * N + (x + N - 1) % N], dy = grain[(y + 1) % N * N + x] - grain[(y + N - 1) % N * N + x];
    a[o] = px(0.5 - dx * 0.7); a[o + 1] = px(0.5 - dy * 0.7); a[o + 2] = px(con(grain[i], 1.7)); a[o + 3] = px(con(blot[i], 2.1));
    b[o] = px(1 - Math.abs(crack[i] - 0.5) / 0.008); b[o + 1] = px(con(wood[i], 1.6)); b[o + 2] = 0; b[o + 3] = px(con(drip[i], 2));
  }
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  const tex = d => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  };
  DT.d1 = tex(a); DT.d2 = tex(b);
}
// Raumschatten: Wie viel fester Raum liegt um einen Punkt? Kästen in ein Gitter eintragen (anteilig), weichzeichnen, als Helligkeit
// speichern. Ecken, Fugen unter Kisten und Vordächern werden dadurch dunkler – einmal je Karte berechnet, beim Zeichnen nur zwei Abfragen.
const AO = { tex: null, map: '' };
function buildAO() {
  if (AO.map === mapId + MD.ok) return;
  if (AO.tex) { gl.deleteTexture(AO.tex); AO.tex = null; }
  AO.map = mapId + MD.ok;
  const cs = 0.25, nx = Math.ceil((MAP.HX * 2 + 4) / cs), nz = Math.ceil((MAP.HZ * 2 + 4) / cs), ny = 40, x0 = -nx * cs / 2, z0 = -nz * cs / 2, y0 = -0.5;
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE), cols = Math.floor(Math.min(4096, max) / nx), rows = Math.ceil(ny / cols);
  if (!cols || rows * nz > max) return;
  let v = new Float32Array(nx * ny * nz);
  const add = (b, w) => {
    const i0 = Math.max(0, Math.floor((b.x0 - x0) / cs)), i1 = Math.min(nx - 1, Math.floor((b.x1 - x0) / cs)), j0 = Math.max(0, Math.floor((b.y0 - y0) / cs)), j1 = Math.min(ny - 1, Math.floor((b.y1 - y0) / cs));
    const k0 = Math.max(0, Math.floor((b.z0 - z0) / cs)), k1 = Math.min(nz - 1, Math.floor((b.z1 - z0) / cs)), part = (o, i, a, e) => Math.min(1, (e - o) / cs - i) - Math.max(0, (a - o) / cs - i);
    for (let j = j0; j <= j1; j++) { const wy = w * part(y0, j, b.y0, b.y1);
      for (let k = k0; k <= k1; k++) { const wz = wy * part(z0, k, b.z0, b.z1); for (let i = i0, o = (j * nz + k) * nx; i <= i1; i++) v[o + i] += wz * part(x0, i, b.x0, b.x1); } }
  };
  // Kästen unter 3D-Modellen und reine Kollisionskästen sind gröber als das sichtbare Teil und zählen deshalb nur zum Teil
  for (const b of MAP.boxes) if (!b.inv) add(b, b.nd || (MD.ok && b.h) ? 0.6 : 1);
  for (const b of MAP.deco) if (!b.inv && !(MD.ok && b.h)) add(b, 1);
  for (let i = 0; i < v.length; i++) if (v[i] > 1) v[i] = 1;
  // gleitender Mittelwert entlang einer Achse (st = Schrittweite, n = Länge), Rand wird fortgesetzt
  const blur = (src, st, n, r) => {
    const out = new Float32Array(src.length), q = 1 / (2 * r + 1);
    for (let s = 0; s < src.length; s++) {
      if (Math.floor(s / st) % n) { s += st * (n - 1) - 1; continue; }
      let a = src[s] * (r + 1); for (let i = 1; i <= r; i++) a += src[s + Math.min(n - 1, i) * st];
      for (let i = 0; i < n; i++) { out[s + i * st] = a * q; a += src[s + Math.min(n - 1, i + r + 1) * st] - src[s + Math.max(0, i - r) * st]; }
    }
    return out;
  };
  const tent = (a, r) => { for (let k = 0; k < 2; k++) { a = blur(a, 1, nx, r); a = blur(a, nx, nz, r); a = blur(a, nx * nz, ny, r); } return a; };
  const near = tent(v, 1), wide = tent(near, 3), W = cols * nx, H = rows * nz, px = new Uint8Array(W * H);
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0, o = (j * nz + k) * nx, d = (Math.floor(j / cols) * nz + k) * W + (j % cols) * nx; i < nx; i++) {
    // eine freie ebene Fläche liegt (0,3 m davor abgefragt) bei etwa 0,1 bzw. 0,38 – erst darüber wird es dunkler
    const n = Math.max(0, near[o + i] - 0.12) / 0.88, w = Math.max(0, wide[o + i] - 0.4) / 0.6;
    px[d + i] = Math.round(255 * Math.max(0.3, (1 - 0.75 * Math.min(1, n * 1.3)) * (1 - 0.7 * Math.min(1, w * 1.3))));
  }
  AO.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, AO.tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, W, H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, px); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q);
  AO.o = [x0, y0, z0]; AO.n = [nx, ny, nz, cols]; AO.s = [1 / cs, 1 / W, 1 / H];
}
// true, wenn die Karte Oberflächendetails hat und die Grafikstufe sie zeigt; baut fehlende Daten nach
function detailOn() {
  if (!MAP.env.detail || SET.q === 'niedrig') return false;
  if (!DT.d1) buildDetailTex();
  buildAO();
  return true;
}
function buildWorld() {
  const on = MD.ok, vis = b => !b.inv && !b.nd && !(on && b.h); // inv = unsichtbare Wand, nd = Kollision unter Deko/Modell (beide nie zeichnen)
  const boxes = MAP.boxes.filter(vis), deco = MAP.deco.filter(vis), props = on ? MAP.props || [] : [];
  const T = MAP.terrain, tris = MAP.tris || [];
  let nv = (boxes.length + deco.length) * 36 + tris.length * 3 + (T ? (T.nx - 1) * (T.nz - 1) * 6 : 0);
  for (const p of props) { const e = MD.json.city[p.m]; if (e) nv += e.r[1]; }
  const data = new Float32Array(nv * 11);
  let o = 0;
  const box = (b, isDeco) => {
    for (const f of FACES(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1)) {
      if (f[1] === -1 && b.y0 <= 0.01) continue;
      const ao = f[1] === 1 ? -100 : f[1] === -1 ? -1 : (isDeco ? -100 : b.y0);
      for (const v of [f[3], f[4], f[5], f[3], f[5], f[6]]) {
        data[o++] = v[0]; data[o++] = v[1]; data[o++] = v[2]; data[o++] = f[0]; data[o++] = f[1]; data[o++] = f[2];
        data[o++] = b.c[0]; data[o++] = b.c[1]; data[o++] = b.c[2]; data[o++] = b.m; data[o++] = ao;
      }
    }
  };
  // Reihenfolge: Schatten werfende Teile zuerst (Kästen, Gebäude), dann Deko und Ferne
  for (const b of boxes) box(b, false);
  if (T) o = writeTerrain(data, o, T);
  for (const q of tris) for (const v of q.p) { // schräge Flächen (Dächer, Bäume, Felsen)
    data[o++] = v[0]; data[o++] = v[1]; data[o++] = v[2]; data[o++] = q.n[0]; data[o++] = q.n[1]; data[o++] = q.n[2];
    data[o++] = q.c[0]; data[o++] = q.c[1]; data[o++] = q.c[2]; data[o++] = q.m; data[o++] = -100;
  }
  for (const p of props) if (!p.far) o = writeProp(data, o, p, false);
  solidVerts = o / 11;
  for (const b of deco) box(b, true);
  for (const p of props) if (p.far) o = writeProp(data, o, p, true);
  allVerts = o / 11;
  gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, o), gl.STATIC_DRAW);
}
const cubeData = [];
for (const f of FACES(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5)) for (const v of [f[3], f[4], f[5], f[3], f[5], f[6]]) cubeData.push(v[0], v[1], v[2], f[0], f[1], f[2]);
// Runde Grundformen für die Spielerfiguren (im selben Puffer hinter dem Würfel, Größe jeweils 1 wie der Würfel):
// sph = Kugel, cyl = Zylinder (Achse y), tcyl = nach oben verjüngter Zylinder, rbox = Kasten mit runden Kanten
const PRIM = {};
(function buildPrims() {
  const sp = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
  // Fläche aus Breiten-/Längengitter: f(u, v) -> [Position, Normale]
  const grid = (name, nu, nv, f) => {
    const s = cubeData.length / 6, P = [];
    for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(f(i / nu, j / nv)); }
    const put = q => cubeData.push(q[0][0], q[0][1], q[0][2], q[1][0], q[1][1], q[1][2]);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
      put(a); put(b); put(c); put(a); put(c); put(d);
    }
    PRIM[name] = [s, cubeData.length / 6 - s];
  };
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  // Kugel (Radius 0.5)
  grid('sph', 9, 14, (u, v) => { const la = -Math.PI / 2 + u * Math.PI, lo = v * Math.PI * 2, n = [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; return [[n[0] * 0.5, n[1] * 0.5, n[2] * 0.5], n]; });
  // Kasten mit runden Kanten (Superellipsoid)
  const e = 0.28;
  grid('rbox', 12, 20, (u, v) => {
    const la = -Math.PI / 2 + u * Math.PI, lo = -Math.PI + v * Math.PI * 2, cl = Math.cos(la), sl = Math.sin(la), co = Math.cos(lo), so = Math.sin(lo);
    return [[0.5 * sp(cl, e) * sp(co, e), 0.5 * sp(sl, e), 0.5 * sp(cl, e) * sp(so, e)], nrm([sp(cl, 2 - e) * sp(co, 2 - e), sp(sl, 2 - e), sp(cl, 2 - e) * sp(so, 2 - e)])];
  });
  // Zylinder mit Deckeln; k = Radius oben relativ zu unten
  const cyl = (name, k) => {
    const s = cubeData.length / 6, n = 14, r0 = 0.5, r1 = 0.5 * k, ny = (r0 - r1);
    for (let j = 0; j < n; j++) {
      const a0 = j / n * Math.PI * 2, a1 = (j + 1) / n * Math.PI * 2;
      const p = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], q = a => nrm([Math.sin(a), ny, Math.cos(a)]);
      const A = p(a0, r0, -0.5), B = p(a1, r0, -0.5), C = p(a1, r1, 0.5), D = p(a0, r1, 0.5);
      for (const [v, nn] of [[A, q(a0)], [B, q(a1)], [C, q(a1)], [A, q(a0)], [C, q(a1)], [D, q(a0)]]) cubeData.push(v[0], v[1], v[2], nn[0], nn[1], nn[2]);
      for (const v of [[0, 0.5, 0], D, C]) cubeData.push(v[0], v[1], v[2], 0, 1, 0);
      for (const v of [[0, -0.5, 0], B, A]) cubeData.push(v[0], v[1], v[2], 0, -1, 0);
    }
    PRIM[name] = [s, cubeData.length / 6 - s];
  };
  cyl('cyl', 1); cyl('tcyl', 0.78);
})();
const cubeBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cubeData), gl.STATIC_DRAW);
const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const IDENT = M.ident(), TMP = new Float32Array(16);

// ------------------------------------------------------- Schattenkarte
const SH = { size: 0, tex: null, fb: null, rb: null, L: M.ident(), on: false };
function setupShadow() {
  if (SH.tex) { gl.deleteTexture(SH.tex); gl.deleteFramebuffer(SH.fb); gl.deleteRenderbuffer(SH.rb); SH.tex = null; }
  SH.size = SET.q === 'hoch' ? 1024 : SET.q === 'mittel' ? 512 : 0;
  SH.on = false;
  if (!SH.size) return;
  SH.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, SH.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SH.size, SH.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  SH.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, SH.rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SH.size, SH.size);
  SH.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, SH.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, SH.tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, SH.rb);
  SH.on = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function setupLight(ctr) {
  if (MAP.big && !ctr) ctr = [0, 0, 0];
  if (MAP.big) { // große Karte: Schattenbereich (±55 m) folgt der Kamera, auf Texel gerastert gegen Flimmern
    const s = MAP.env.sun, R = 55, q = 2 * R / Math.max(256, SH.size || 512);
    const c = [Math.round(ctr[0] / q) * q, 6, Math.round(ctr[2] / q) * q], e = [c[0] + s[0] * 150, 6 + s[1] * 150, c[2] + s[2] * 150];
    const view = M.lookAt(e, c, Math.abs(s[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]);
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const x of [c[0] - R, c[0] + R]) for (const y of [-6, 40]) for (const z of [c[2] - R, c[2] + R]) {
      const p = M.pt(view, x, y, z);
      for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
    }
    SH.L = M.mul(M.ortho(mn[0], mx[0], mn[1], mx[1], -mx[2] - 1, -mn[2] + 1), view);
    return;
  }
  const s = MAP.env.sun, c = [0, 6, 0], e = [s[0] * 150, 6 + s[1] * 150, s[2] * 150];
  const view = M.lookAt(e, c, Math.abs(s[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  const pad = MD.ok && MAP.props && MAP.props.length ? 9 : 3, top = MD.ok && MAP.props && MAP.props.length ? 30 : 24;
  for (const x of [-MAP.HX - pad, MAP.HX + pad]) for (const y of [-1, top]) for (const z of [-MAP.HZ - pad, MAP.HZ + pad]) {
    const p = M.pt(view, x, y, z);
    for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
  }
  SH.L = M.mul(M.ortho(mn[0], mx[0], mn[1], mx[1], -mx[2] - 1, -mn[2] + 1), view);
}

// -------------------------------------------------------- Zeichnen
let curProg = PW, curEmis = -1, curAlpha = -1;
function drawBox(m, col, emis, alpha, mat) {
  gl.uniformMatrix4fv(curProg.u.uM, false, m);
  if (curProg === PW) {
    emis = emis || 0; alpha = alpha === undefined ? 1 : alpha;
    if (emis !== curEmis) { gl.uniform1f(PW.u.uEmis, emis); curEmis = emis; }
    if (alpha !== curAlpha) { gl.uniform1f(PW.u.uAlpha, alpha); curAlpha = alpha; }
    gl.vertexAttrib3f(2, col[0], col[1], col[2]);
    gl.vertexAttrib2f(3, mat || 0, -100);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 36);
}
// runde Grundform aus PRIM zeichnen (Würfelpuffer ist gebunden)
function drawPrim(m, pr, col, emis, mat) {
  gl.uniformMatrix4fv(curProg.u.uM, false, m);
  if (curProg === PW) {
    emis = emis || 0;
    if (emis !== curEmis) { gl.uniform1f(PW.u.uEmis, emis); curEmis = emis; }
    if (curAlpha !== 1) { gl.uniform1f(PW.u.uAlpha, 1); curAlpha = 1; }
    gl.vertexAttrib3f(2, col[0], col[1], col[2]);
    gl.vertexAttrib2f(3, mat || 0, -100);
  }
  gl.drawArrays(gl.TRIANGLES, pr[0], pr[1]);
}
// Glas eines Visiers: rund (Zylinder) oder eckig, leicht getönt
function drawGlass(L) {
  const p = L.round ? PRIM.cyl : [0, 36];
  gl.uniformMatrix4fv(PW.u.uM, false, L.m); gl.uniform1f(PW.u.uEmis, 0); gl.uniform1f(PW.u.uAlpha, 0.13); curEmis = 0; curAlpha = 0.13;
  gl.vertexAttrib3f(2, L.c[0], L.c[1], L.c[2]); gl.vertexAttrib2f(3, 9, -100);
  gl.drawArrays(gl.TRIANGLES, p[0], p[1]);
}
function part(parent, p, emis, dx, dy, dz) { drawBox(M.box(parent, p[0] + (dx || 0), p[1] + (dy || 0), p[2] + (dz || 0), p[3], p[4], p[5], TMP), p[6], emis, 1, p[8] || 0); }

// ====================================================== Waffenmodelle
const K = {
  dark: [0.13, 0.13, 0.15], dark2: [0.21, 0.21, 0.24], steel: [0.56, 0.58, 0.61], steel2: [0.42, 0.44, 0.48], wood: [0.46, 0.29, 0.15], olive: [0.31, 0.35, 0.22],
  gold: [0.96, 0.76, 0.2], skin: [0.86, 0.66, 0.5], green: [0.2, 0.33, 0.19], gray: [0.62, 0.64, 0.62], tan: [0.6, 0.52, 0.38], black: [0.06, 0.06, 0.07],
  glass: [0.35, 0.6, 0.8], glove: [0.2, 0.19, 0.17], brass: [0.85, 0.65, 0.25], shell: [0.7, 0.12, 0.1], red: [1, 0.12, 0.08], pants: [0.24, 0.26, 0.28], vest: [0.28, 0.3, 0.24]
};
// Teile: [cx, cy, cz, sx, sy, sz, Farbe, Tag]  – Lauf zeigt nach -z, Ursprung am Griff
// sightY: Visierlinie Kimme/Korn, irz: z der Kimme, rail: [y, z] Schiene für Optiken, muz: [y, z] Mündung,
// under: [y, z] Unterlauf-Halterung, hand: linke Hand, grip: rechte Hand, magB: Unterkante Magazin
const GUN = {
  pistol: { parts: [[0, 0.035, -0.07, 0.034, 0.04, 0.2, K.dark2, 'slide'], [0, 0.005, -0.06, 0.03, 0.026, 0.17, K.dark], [0, -0.05, 0.012, 0.032, 0.11, 0.05, K.dark],
    [0, -0.06, 0.012, 0.024, 0.1, 0.04, K.black, 'mag'], [0, 0.061, -0.16, 0.006, 0.012, 0.008, K.black, 'slide'], [0, 0.061, 0.02, 0.02, 0.012, 0.008, K.black, 'irear']],
    sightY: 0.066, irz: 0.02, rail: [0.055, -0.04], muz: [0.035, -0.17], under: [-0.008, -0.11], hand: [-0.012, -0.075, 0.03], grip: [-0.05, 0.015], magB: [-0.11, 0.012] },
  revolver: { parts: [[0, 0.04, -0.15, 0.026, 0.032, 0.2, K.steel], [0, 0.03, -0.02, 0.04, 0.065, 0.08, K.steel], [0, 0.028, -0.02, 0.054, 0.054, 0.06, K.steel2, 'cyl'],
    [0, -0.05, 0.045, 0.032, 0.1, 0.045, K.wood], [0, 0.064, -0.24, 0.006, 0.016, 0.01, K.black], [0, 0.066, 0.0, 0.018, 0.012, 0.01, K.black, 'irear']],
    sightY: 0.072, irz: 0.0, rail: [0.056, -0.12], muz: [0.04, -0.25], under: [0.024, -0.16], hand: [-0.012, -0.07, 0.06], grip: [-0.05, 0.05], magB: [0.028, -0.02] },
  smg: { parts: [[0, 0.02, -0.08, 0.05, 0.08, 0.32, K.dark2], [0, 0.03, -0.3, 0.022, 0.022, 0.12, K.black], [0, -0.1, -0.07, 0.03, 0.16, 0.045, K.dark, 'mag'],
    [0, 0.02, 0.15, 0.03, 0.04, 0.18, K.dark], [0, -0.06, 0.04, 0.03, 0.08, 0.04, K.dark], [0.03, 0.04, -0.12, 0.015, 0.015, 0.03, K.black, 'bolt'],
    [0, 0.075, -0.2, 0.006, 0.03, 0.01, K.black], [0, 0.075, 0.04, 0.024, 0.03, 0.01, K.black, 'irear']],
    sightY: 0.09, irz: 0.04, rail: [0.06, -0.06], muz: [0.03, -0.36], under: [-0.02, -0.2], hand: [0, -0.05, -0.2], grip: [-0.06, 0.04], magB: [-0.18, -0.07] },
  shotgun: { parts: [[0, 0.045, -0.34, 0.036, 0.036, 0.62, K.dark2], [0, 0.005, -0.32, 0.028, 0.028, 0.5, K.dark], [0, 0.0, -0.3, 0.054, 0.05, 0.2, K.wood, 'pump'],
    [0, 0.02, 0.0, 0.05, 0.09, 0.24, K.dark], [0, -0.012, 0.25, 0.04, 0.075, 0.24, K.wood], [0, -0.06, 0.07, 0.03, 0.08, 0.04, K.dark],
    [0, 0.069, -0.64, 0.008, 0.012, 0.008, K.steel], [0, 0.07, -0.06, 0.02, 0.014, 0.01, K.black, 'irear']],
    sightY: 0.076, irz: -0.06, rail: [0.065, -0.02], muz: [0.045, -0.65], under: [-0.025, -0.3], hand: [0, -0.04, -0.3], grip: [-0.06, 0.07], magB: [-0.03, 0.0] },
  m4: { parts: [[0, 0.02, -0.05, 0.05, 0.09, 0.36, K.dark2], [0, 0.03, -0.33, 0.056, 0.06, 0.26, K.dark], [0, 0.035, -0.52, 0.022, 0.022, 0.2, K.black],
    [0, -0.1, -0.07, 0.032, 0.16, 0.065, K.dark, 'mag'], [0, 0.01, 0.24, 0.04, 0.08, 0.2, K.dark], [0, -0.06, 0.06, 0.03, 0.09, 0.04, K.dark],
    [0, 0.072, -0.15, 0.022, 0.012, 0.4, K.black], [0, 0.085, -0.43, 0.008, 0.05, 0.01, K.black], [0, 0.092, 0.06, 0.026, 0.026, 0.03, K.black, 'irear'],
    [0, 0.068, 0.1, 0.03, 0.01, 0.03, K.black, 'bolt']],
    sightY: 0.105, irz: 0.06, rail: [0.078, -0.1], muz: [0.035, -0.62], under: [0, -0.34], hand: [0, -0.03, -0.34], grip: [-0.06, 0.06], magB: [-0.18, -0.07] },
  ak: { parts: [[0, 0.02, -0.05, 0.05, 0.085, 0.38, K.dark2], [0, 0.022, -0.32, 0.054, 0.058, 0.22, K.wood], [0, 0.065, -0.3, 0.03, 0.02, 0.24, K.dark],
    [0, 0.035, -0.54, 0.022, 0.022, 0.22, K.black], [0, -0.085, -0.08, 0.03, 0.12, 0.06, K.dark, 'mag'], [0, -0.17, -0.11, 0.03, 0.08, 0.06, K.dark, 'mag'],
    [0, 0, 0.26, 0.04, 0.075, 0.24, K.wood], [0, -0.06, 0.07, 0.03, 0.08, 0.04, K.wood], [0, 0.075, -0.62, 0.008, 0.035, 0.01, K.black],
    [0, 0.08, -0.14, 0.024, 0.025, 0.02, K.black, 'irear'], [0.03, 0.04, -0.02, 0.02, 0.015, 0.02, K.steel, 'bolt']],
    sightY: 0.092, irz: -0.14, rail: [0.0625, -0.04], muz: [0.035, -0.65], under: [-0.008, -0.32], hand: [0, -0.03, -0.3], grip: [-0.06, 0.07], magB: [-0.21, -0.11] },
  lmg: { parts: [[0, 0.02, -0.08, 0.065, 0.11, 0.5, K.dark2], [0, 0.035, -0.58, 0.03, 0.03, 0.5, K.black], [0, -0.1, -0.12, 0.12, 0.13, 0.15, K.olive, 'mag'],
    [0, 0.085, -0.08, 0.06, 0.02, 0.2, K.dark, 'cover'], [0, 0.01, 0.28, 0.045, 0.09, 0.24, K.dark], [0, -0.06, 0.09, 0.03, 0.08, 0.04, K.dark],
    [0, -0.05, -0.7, 0.09, 0.012, 0.012, K.steel], [0, 0.09, -0.8, 0.01, 0.08, 0.01, K.black], [0, 0.1, 0.1, 0.026, 0.06, 0.02, K.black, 'irear']],
    sightY: 0.128, irz: 0.1, rail: [0.095, -0.02], muz: [0.035, -0.83], under: [-0.03, -0.42], hand: [0, -0.05, -0.42], grip: [-0.06, 0.09], magB: [-0.165, -0.12] },
  scout: { parts: [[0, 0.02, -0.05, 0.045, 0.07, 0.42, K.olive], [0, 0.035, -0.55, 0.02, 0.02, 0.6, K.black], [0.035, 0.03, 0.04, 0.04, 0.015, 0.015, K.steel, 'bolt'],
    [0, -0.05, -0.06, 0.03, 0.06, 0.06, K.black, 'mag'], [0, 0, 0.27, 0.04, 0.085, 0.26, K.olive], [0, -0.05, 0.06, 0.028, 0.08, 0.045, K.olive]],
    sightY: 0.07, irz: -0.05, rail: [0.055, -0.05], muz: [0.035, -0.85], under: [-0.015, -0.3], hand: [0, -0.04, -0.3], grip: [-0.05, 0.06], magB: [-0.08, -0.06], boltC: [0, 0.03, 0.04], boltK: [0.055, 0.03, 0.04] },
  longbow: { parts: [[0, 0.02, -0.05, 0.06, 0.085, 0.5, K.tan], [0, 0.035, -0.68, 0.03, 0.03, 0.78, K.black], [0, 0.035, -1.08, 0.05, 0.045, 0.1, K.black],
    [0.04, 0.03, 0.06, 0.05, 0.018, 0.018, K.steel, 'bolt'], [0, -0.07, -0.08, 0.035, 0.08, 0.08, K.black, 'mag'], [0, 0, 0.3, 0.05, 0.1, 0.28, K.tan],
    [0, -0.07, 0.07, 0.035, 0.1, 0.05, K.dark]],
    sightY: 0.08, irz: -0.06, rail: [0.0625, -0.06], muz: [0.035, -1.13], under: [-0.025, -0.4], hand: [0, -0.05, -0.4], grip: [-0.07, 0.07], magB: [-0.11, -0.08], boltC: [0, 0.03, 0.06], boltK: [0.065, 0.03, 0.06] },
  bow: { parts: [[0, 0, 0.08, 0.03, 1.2, 0.2, K.wood], [0, 0, -0.45, 0.01, 0.01, 0.78, K.tan]], grip: [0, 0.17], hand: [0, 0, 0], sightY: 0.02, irz: 0, rail: [0.02, 0], muz: [0, -0.6], under: [0, 0], magB: [0, 0] },
  sword: { parts: [[0, 0, -0.42, 0.012, 0.22, 1.05, K.steel]], grip: [0, 0] },
  knife: { parts: [[0, 0.03, -0.17, 0.008, 0.042, 0.2, K.gold], [0, 0.005, -0.03, 0.026, 0.03, 0.1, K.dark], [0, 0.01, -0.085, 0.012, 0.07, 0.014, K.gold]],
    grip: [0.005, -0.03] },
  tomahawk: { parts: [[0, 0, -0.14, 0.034, 0.034, 0.5, K.wood], [0, 0.07, -0.37, 0.014, 0.14, 0.08, K.steel]], grip: [0, 0.03] }, // Modell: drawTomahawkModel
  he: { parts: [[0, 0, -0.04, 0.075, 0.09, 0.075, K.green], [0, 0.06, -0.04, 0.035, 0.03, 0.035, K.steel]], grip: [-0.02, -0.04] },
  flash: { parts: [[0, 0, -0.04, 0.06, 0.11, 0.06, K.gray], [0, 0.07, -0.04, 0.035, 0.03, 0.035, K.steel], [0, 0.0, -0.04, 0.064, 0.02, 0.064, [0.3, 0.5, 0.9]]], grip: [-0.02, -0.04] },
  smoke: { parts: [[0, 0, -0.04, 0.065, 0.13, 0.065, K.olive], [0, 0.08, -0.04, 0.035, 0.03, 0.035, K.steel], [0, 0.02, -0.04, 0.069, 0.02, 0.069, K.gray]], grip: [-0.02, -0.04] },
  // Werkzeuge (in der rechten Hand wie Granaten) und Raketenwerfer
  claymore: { parts: [[0, 0.02, -0.06, 0.14, 0.08, 0.03, K.olive], [0, 0.065, -0.06, 0.035, 0.015, 0.015, K.dark], [0, 0.02, -0.076, 0.09, 0.022, 0.004, K.tan]], grip: [-0.02, -0.04] },
  mine: { parts: [[0, 0, -0.06, 0.15, 0.035, 0.15, K.olive], [0, 0.025, -0.06, 0.05, 0.015, 0.05, K.dark]], grip: [-0.02, -0.04] },
  rpg: { parts: [[0, 0.02, -0.12, 0.085, 0.085, 0.95, K.olive], [0, 0.02, 0.38, 0.12, 0.12, 0.07, K.dark], [0, 0.02, -0.6, 0.1, 0.1, 0.04, K.dark],
    [0, 0.02, -0.72, 0.13, 0.13, 0.2, [0.3, 0.34, 0.22], 'war'], [0, 0.02, -0.86, 0.05, 0.05, 0.12, K.dark, 'war'],
    [0, -0.08, 0.03, 0.035, 0.11, 0.05, K.dark], [0, -0.08, -0.26, 0.035, 0.1, 0.05, K.dark], [0, 0.085, -0.18, 0.028, 0.05, 0.07, K.dark2], [0.05, 0.03, -0.05, 0.02, 0.05, 0.16, K.dark2]],
    sightY: 0.12, irz: -0.18, rail: [0.07, -0.1], muz: [0.02, -0.9], under: [-0.05, -0.26], hand: [0, -0.09, -0.26], grip: [-0.09, 0.03], magB: [0.02, -0.72] },
  // neue Werkzeuge: Form in drawToolModel, hier nur Griffe (rechte Hand grip = [y, z], linke Hand hand = [x, y, z])
  hook: { parts: [], tool: true, grip: [-0.055, 0.015], hand: [0, -0.06, -0.2], muz: [0.042, -0.35], sightY: 0.1, irz: -0.04, rail: [0.08, -0.1], under: [-0.02, -0.2], magB: [0, 0] },
  molotov: { parts: [], tool: true, grip: [-0.0, -0.04] },
  sensor: { parts: [], tool: true, grip: [-0.02, -0.05] },
  shield: { parts: [], tool: true, grip: [-0.02, -0.1] }
};
// Magazingröße für fallengelassene Magazine
for (const k in GUN) {
  const ms = GUN[k].parts.filter(p => p[7] === 'mag');
  if (!ms.length) continue;
  let y0 = 9, y1 = -9;
  for (const p of ms) { y0 = Math.min(y0, p[1] - p[4] / 2); y1 = Math.max(y1, p[1] + p[4] / 2); }
  GUN[k].magSize = [ms[0][3], y1 - y0, ms[0][5]];
}
// Optiken (Modelle: tools/attachments.py, Ursprung = Oberkante der Schiene). y: Höhe der Visierlinie, eye: Abstand der Optik
// vor dem Bezugspunkt des Auges (kleiner = näher), glass: Gläser [y, z, Breite, Höhe, rund], solid = von außen dunkel vergütet
const MMU = 0.00106;
const OPTIC = {
  reddot:  { y: 34, eye: -0.05, glass: [[34, -30, 33, 33, 1], [34, 27, 33, 33, 1]], coat: [0.75, 0.42, 0.38] },
  holo:    { y: 44, eye: -0.04, glass: [[44, -6, 37, 33, 0]], coat: [0.5, 0.68, 0.8] },
  mini:    { y: 24, eye: -0.05, riser: 7, glass: [[24, -15.5, 26, 27, 0]], coat: [0.45, 0.75, 0.62] },
  prism:   { y: 37, eye: -0.05, glass: [[37, -47, 33, 33, 1], [37, 36, 37, 37, 1]], coat: [0.55, 0.5, 0.85] },
  acog:    { y: 40, eye: 0.05, glass: [[40, -76, 38, 38, 1], [40, 60, 31, 31, 1]], coat: [0.62, 0.42, 0.2], solid: true },
  thermal: { y: 42, eye: 0.05, glass: [[42, -72, 37, 37, 1], [42, 64, 30, 30, 1]], coat: [0.42, 0.2, 0.5], solid: true },
  scope:   { y: 39, eye: 0.05, glass: [[39, -164, 47, 47, 1], [39, 140, 33, 33, 1]], coat: [0.25, 0.32, 0.6], solid: true }
};
// Höhe des Sockels unter dem Mini-Reflex: Pistolen tragen es direkt auf dem Schlitten
const riserY = (key, O) => O.riser && WEAPONS[key].cls !== 'pistol' ? O.riser : 0;
function sightY(key, sight) { const G = GUN[key], O = OPTIC[sight]; return O ? G.rail[0] + (O.y + riserY(key, O)) * MMU : G.sightY; }
// Längsausdehnung (für Vorschau und Glückspaket)
function gunZR(k) {
  const G = GUN[k]; if (MD.guns[k] && G.bbox) return [G.bbox[2], G.bbox[5]];
  let z0 = 0, z1 = 0; for (const p of G.parts) { z0 = Math.min(z0, p[2] - p[5] / 2); z1 = Math.max(z1, p[2] + p[5] / 2); }
  return [z0, z1];
}
const T4 = (P, x, y, z) => M.mul(P, M.trans(x, y, z));
// 3D-Modell einer Waffe zeichnen; bewegliche Teile (Magazin, Schlitten, Pumpe, Trommel) mit den Animationswerten
const DRUM = { smg: [-0.05, -0.0621], m4: [-0.05, -0.085], ak: [-0.028, -0.082] }; // Schachtunterkante [y, z] für das Trommelmagazin
// Magazin samt Magazin-Aufsatz; auch für weggeworfene Magazine
function drawMag(m, key, kind, emis, F) {
  const pr = MD.guns[key], G = GUN[key], A = MD.acc;
  if (kind === 'drum' && DRUM[key]) { drawMesh(T4(m, 0, DRUM[key][0] + 0.04, DRUM[key][1]), A.drum, emis, F); return; }
  if (kind === 'ext' && pr.magx) { drawMesh(m, pr.magx, emis, F); return; }
  if (kind === 'ext' && G.magC) { // ohne eigenes langes Modell: nach unten strecken
    const top = G.magC[1] + G.magSize[1] / 2;
    m = M.mul(M.box(m, 0, top, 0, 1, 1.4, 1), M.trans(0, -top, 0));
  }
  drawMesh(m, pr.mag, emis, F);
  if (kind === 'fast' && G.magSize) { // Doppelmagazin: zweites Magazin daneben, mit Klammern verbunden
    const w = G.magSize[0], h = G.magSize[1], d = w + 0.005, c = COUPLE[key] || [0, 0, 0.055];
    drawMesh(T4(m, d, -h * 0.12, 0), pr.mag, emis, F);
    for (const k of [0.02, -0.2]) drawMesh(M.box(m, d / 2, G.magC[1] + h * k - h * 0.06, G.magC[2] + c[0] + c[1] * k, (d + w + 0.004) / (100 * MMU), 0.75, c[2] / (100 * MMU), TMP), A.couple, emis);
  }
}
const COUPLE = { m4: [0.006, 0.05, 0.078], ak: [0.012, 0.12, 0.078] }; // Klammern: [Versatz z, Neigung, Tiefe]
function drawGunMesh(P, key, att, an, emis, F, optic) {
  const pr = MD.guns[key], G = GUN[key];
  drawMesh(P, pr.main, emis, F);
  if (pr.ugrip && !(att && att.under !== 'none')) drawMesh(P, pr.ugrip, emis, F);
  for (const tag of ['slide', 'pump', 'cyl', 'mag']) {
    if (!pr[tag]) continue;
    const o = an[tag]; if (o === 'hide') continue;
    const m = o ? T4(P, o[0], o[1], o[2]) : P;
    if (tag === 'mag') drawMag(m, key, att && att.mag, emis, F); else drawMesh(m, pr[tag], emis, F);
  }
  if (pr.bolt) { const o = an.bolt; drawMesh(o && o !== 'hide' ? boltM(P, G, o) : P, pr.bolt, emis, F); }
  if (pr.irear && !optic) drawMesh(P, pr.irear, emis, F);
}
// Kammerstängel: o = [dx, dy, dz, Drehung um die Laufachse]
function boltM(P, G, o) {
  const c = G.boltC || [0, 0, 0];
  let m = T4(P, c[0] + o[0], c[1] + o[1], c[2] + o[2]);
  if (o[3]) m = M.mul(m, M.rotZ(o[3]));
  return T4(m, -c[0], -c[1], -c[2]);
}
function sightZ(key, sight) { const G = GUN[key], O = OPTIC[sight]; return O ? G.rail[1] + O.eye : G.irz; }
const MUZL = { sup: 0.18, comp: 0.064, flash: 0.07, longb: 0.16 }; // Länge der Mündungsaufsätze
const muzK = key => WEAPONS[key].cls === 'pistol' ? 0.72 : 1;       // Pistolen tragen kleinere Aufsätze
function muzzleZ(key, att) { const G = GUN[key]; if (!G.muz) return 0; return G.muz[1] - (att && MUZL[att.muzzle] || 0) * muzK(key); }
// Unterlauf-Halterung [y, z]; beim LMG sitzen Aufsätze anstelle des Vordergriffs direkt am Gehäuse
function underAt(key, att) { return key === 'lmg' && att && att.under !== 'none' && MD.guns.lmg ? [0.022, -0.23] : GUN[key].under; }
function handPos(key, att) {
  const G = GUN[key]; if (!G.hand) return null;
  const u = underAt(key, att), k = att && att.under;
  if (k === 'vgrip') return [0, u[0] - 0.06, u[1]];
  if (k === 'agrip') return [0, u[0] - 0.04, u[1] + 0.01];
  if (k === 'stop') return [0, u[0] - 0.03, u[1] + 0.035];
  if (u !== G.under) return [0, u[0] - 0.03, u[1] + 0.05];
  return G.hand.slice();
}
// zeichnet eine Waffe samt Aufsätzen. an: Tag -> [dx,dy,dz] oder 'hide'. lenses: Liste für transparente Gläser
const SKINNABLE = new Set([K.dark2, K.dark, K.wood, K.olive, K.tan, K.steel, K.steel2, K.gold]);
function drawWeapon(P, key, att, an, emis, lenses, skin) {
  const G = GUN[key]; if (!G) return;
  an = an || {};
  const F = skin ? S.FINISHES[skin] : null;
  if (F && curProg === PW) gl.uniform3fv(PW.u.uCol2, F.c2);
  if (key === 'bow') { drawBowModel(P, an.draw || 0, an.arrow !== false, emis, F, an.vm); return; }
  if (G.tool) { drawToolModel(P, key, an, emis); return; }
  if (key === 'sword') { drawSwordModel(P, emis, F); return; }
  if (key === 'tomahawk') { if (an.toma !== 'hide') drawTomahawkModel(P, emis, F); return; }
  const mesh = !!MD.guns[key];
  let optic = att && att.sight && att.sight !== 'iron' ? att.sight : null;
  if (!att && WEAPONS[key].scope) optic = 'scope';
  if (mesh) drawGunMesh(P, key, att, an, emis, F, optic);
  else for (const p of G.parts) {
    const tag = p[7];
    if (tag === 'irear' && optic) continue;
    const o = tag ? an[tag] : null;
    if (o === 'hide') continue;
    let cy = p[1], sy = p[4];
    if (tag === 'irear') { // Kimme als offene Kerbe aus zwei Seitenteilen
      for (const sx of [-1, 1]) drawBox(M.box(P, p[0] + sx * (p[3] / 2 - 0.004), cy, p[2], 0.008, sy, p[5], TMP), p[6], emis);
      continue;
    }
    if (tag === 'mag' && att && att.mag === 'ext') { cy -= p[4] * 0.2; sy *= 1.4; }
    const sk = F && SKINNABLE.has(p[6]);
    if (tag === 'bolt' && o && o[3] !== undefined) { drawBox(M.box(boltM(P, G, o), p[0], cy, p[2], p[3], sy, p[5], TMP), sk ? F.c : p[6], emis, 1, sk ? F.m : 0); continue; }
    drawBox(M.box(P, p[0] + (o ? o[0] : 0), cy + (o ? o[1] : 0), p[2] + (o ? o[2] : 0), p[3], sy, p[5], TMP), sk ? F.c : p[6], emis, 1, sk ? F.m : 0);
    if (tag === 'mag' && att && att.mag === 'fast') drawBox(M.box(P, p[0] + p[3] + 0.006 + (o ? o[0] : 0), cy + (o ? o[1] : 0), p[2] + (o ? o[2] : 0), p[3], sy, p[5], TMP), K.olive, emis);
  }
  if (!MD.ok) return;
  if (optic) drawOptic(P, key, optic, emis, lenses);
  if (!att) return;
  const A = MD.acc, pistol = WEAPONS[key].cls === 'pistol', my = G.muz[0], mz = G.muz[1], mk = muzK(key);
  if (MUZL[att.muzzle]) drawMesh(M.box(P, 0, my, mz, mk, mk, mk, TMP), A[att.muzzle], emis);
  const pump = key === 'shotgun' && an.pump && an.pump !== 'hide' ? an.pump[2] : 0, ua = underAt(key, att), uy = ua[0], uz = ua[1] + pump;
  if (att.under === 'laser') { const k = pistol ? 0.66 : 0.9; drawMesh(M.box(P, 0, uy, uz - (pistol ? 0 : 0.03), k, k, k, TMP), A.laser, emis); drawBox(M.box(P, -9.5 * MMU * k, uy - 18 * MMU * k, uz - (pistol ? 0 : 0.03) - 44.6 * MMU * k, 0.005 * k, 0.005 * k, 0.001, TMP), K.red, 1); }
  else if (att.under === 'bipod') {
    const m = T4(P, 0, uy, uz - 0.05), k = an.bipod || 0; drawMesh(m, A.bipod, emis);
    for (const s of [-1, 1]) drawMesh(M.mul(M.mul(T4(m, s * 16.5 * MMU, -15 * MMU, 0), M.rotZ(s * 0.38 * k)), M.rotX(1.5 * (1 - k) + 0.12 * k)), A.bileg, emis);
  } else if (att.under !== 'none' && A[att.under]) drawMesh(T4(P, 0, uy, uz), A[att.under], emis);
}
// Visier samt Gläsern; att = null: nur die Optik (Waffen auf Karten und im Shop)
function drawOptic(P, key, optic, emis, lenses) {
  const O = OPTIC[optic], G = GUN[key], r = riserY(key, O), m = T4(P, 0, G.rail[0] + r * MMU, G.rail[1]);
  if (r) drawMesh(T4(P, 0, G.rail[0], G.rail[1]), MD.acc.riser, emis);
  drawMesh(m, MD.acc[optic], emis);
  for (const g of O.glass) {
    const L = T4(m, 0, g[0] * MMU, g[1] * MMU), w = g[2] * MMU, h = g[3] * MMU, q = g[4] ? M.mul(L, M.rotX(Math.PI / 2)) : L, l = { m: g[4] ? M.box(q, 0, 0, 0, w, 0.0008, h) : M.box(q, 0, 0, 0, w, h, 0.0008), round: g[4], c: O.coat };
    if (lenses && !O.solid) lenses.push(l); else { const c = O.solid ? O.coat.map(v => v * 0.45) : [0.2, 0.3, 0.38]; if (l.round) drawPrim(l.m, PRIM.cyl, c, emis, 9); else drawBox(l.m, c, emis, 1, 9); }
  }
}
const NADE_COL = { he: K.green, flash: K.gray, smoke: K.olive, molo: [0.35, 0.55, 0.3] };

// ================================================================ Sound
const Snd = (() => {
  let ac = null, master = null, nb = null;
  const engines = new Map(), rotors = new Map(), skids = new Map();
  const GUNS = { pistol: [0.16, 2600, 0.6, 150], revolver: [0.3, 1800, 0.95, 90], smg: [0.11, 3200, 0.5, 170], shotgun: [0.42, 1300, 1.1, 70], m4: [0.17, 2800, 0.68, 125], ak: [0.22, 2000, 0.82, 95], lmg: [0.2, 1700, 0.78, 85], scout: [0.45, 2300, 0.95, 100], longbow: [0.85, 1200, 1.3, 55] };
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = SET.vol;
    const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function setVol(v) { if (master) master.gain.value = v; }
  function out(pos, maxD) {
    let g = 1, pan = 0;
    if (pos) {
      const dx = pos[0] - cam.p[0], dy = pos[1] - cam.p[1], dz = pos[2] - cam.p[2], d = Math.hypot(dx, dy, dz);
      const k = d / (maxD || 60); if (k >= 1) return null;
      g = (1 - k) * (1 - k) / (1 + d * 0.06);
      if (d > 0.5) pan = clamp((dx * cam.r[0] + dz * cam.r[2]) / d, -1, 1) * 0.75;
    }
    const gn = ac.createGain(); gn.gain.value = g;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; gn.connect(p); p.connect(master); } else gn.connect(master);
    return gn;
  }
  function noise(dest, t0, dur, f0, f1, gain, type) {
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = type || 'lowpass';
    f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.03);
  }
  function tone(dest, t0, dur, f0, f1, gain, type) {
    const o = ac.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  const A = fn => (...a) => { if (!ac || ac.state !== 'running') return; try { fn(ac.currentTime, ...a); } catch (e) { /* egal */ } };
  const clk = (t, f0, f1, g, d) => noise(out(), t, d || 0.035, f0, f1, g, 'bandpass');
  return {
    init, setVol,
    shot: A((t, key, pos, sup) => {
      const o = out(pos, sup ? 30 : 120); if (!o) return; const p = GUNS[key] || GUNS.pistol;
      if (sup) { noise(o, t, 0.09, 1600, 400, p[2] * 0.45, 'lowpass'); noise(o, t, 0.03, 3500, 1800, p[2] * 0.25, 'bandpass'); return; }
      noise(o, t, p[0], p[1] * 2.2, p[1] * 0.25, p[2], 'lowpass'); tone(o, t, p[0] * 0.6, p[3] * 2, p[3] * 0.5, p[2] * 0.9, 'triangle');
      noise(o, t, 0.03, 6000, 3000, p[2] * 0.5, 'highpass');
    }),
    knife: A((t, pos) => { const o = out(pos, 20); if (o) noise(o, t, 0.16, 900, 4500, 0.35, 'bandpass'); }),
    saber: A((t, pos) => { const o = out(pos, 30); if (!o) return; tone(o, t, 0.32, 95, 150, 0.22, 'sawtooth'); tone(o, t, 0.3, 190, 300, 0.1, 'square'); noise(o, t, 0.25, 300, 1400, 0.12, 'bandpass'); }),
    saberOn: A(t => { const o = out(); tone(o, t, 0.45, 60, 130, 0.2, 'sawtooth'); noise(o, t, 0.35, 200, 2200, 0.1, 'bandpass'); }),
    sword: A((t, pos) => { const o = out(pos, 24); if (!o) return; noise(o, t, 0.28, 500, 3200, 0.42, 'bandpass'); tone(o, t + 0.02, 0.2, 2400, 1900, 0.03, 'sine'); }),
    bow: A((t, pos, k) => { const o = out(pos, 40); if (!o) return; k = k || 1; tone(o, t, 0.22, 210, 130, 0.35 * k, 'triangle'); noise(o, t, 0.12, 2600, 900, 0.22 * k, 'bandpass'); }),
    bowDraw: A(t => { const o = out(); noise(o, t, 0.45, 380, 760, 0.07, 'bandpass'); }),
    nock: A(t => { clk(t, 1600, 900, 0.25, 0.04); }),
    thunk: A((t, pos) => { const o = out(pos, 30); if (!o) return; noise(o, t, 0.09, 1200, 300, 0.35, 'lowpass'); tone(o, t, 0.08, 240, 120, 0.2, 'sine'); }),
    streak: A(t => { const o = out(); [523, 659, 784, 1046].forEach((f, i) => tone(o, t + i * 0.09, 0.22, f, f, 0.14, 'square')); }),
    drone: A(t => { const o = out(); tone(o, t, 2.4, 92, 88, 0.12, 'sawtooth'); noise(o, t, 2.4, 300, 260, 0.05, 'bandpass'); }),
    missile: A((t, pos) => { const o = out(pos, 120); if (!o) return; noise(o, t, 1.6, 600, 2400, 0.25, 'bandpass'); tone(o, t, 1.6, 180, 420, 0.06, 'sawtooth'); }),
    jet: A((t, pos) => { const o = out(pos, 200); if (!o) return; noise(o, t, 2.8, 250, 1400, 0.5, 'lowpass'); noise(o, t + 1.2, 1.8, 1400, 200, 0.45, 'lowpass'); }),
    siren: A((t, pos) => { const o = out(pos, 200); if (!o) return; for (let i = 0; i < 4; i++) tone(o, t + i * 0.35, 0.3, i & 1 ? 620 : 880, i & 1 ? 620 : 880, 0.07, 'square'); }),
    bigBoom: A((t, pos) => { const o = out(pos, 160); if (!o) return; noise(o, t, 1.6, 900, 60, 0.9, 'lowpass'); tone(o, t, 0.9, 70, 28, 0.6, 'sine'); }),
    emote: A((t, pos, i) => { const o = out(pos, 30); if (!o) return; const f = i ? 784 : 659; tone(o, t, 0.12, f, f, 0.12, 'square'); tone(o, t, 0.16, f / 2, f / 2, 0.1, 'triangle'); }),
    magout: A(t => { clk(t, 2200, 1200, 0.35); clk(t + 0.05, 900, 500, 0.25, 0.05); }),
    magin: A(t => { clk(t, 1800, 900, 0.45, 0.04); clk(t + 0.06, 3200, 2000, 0.35); }),
    charge: A(t => { clk(t, 2600, 1500, 0.4); clk(t + 0.12, 3600, 2400, 0.45); }),
    shellIn: A(t => { clk(t, 1400, 700, 0.35, 0.05); clk(t + 0.05, 2600, 1600, 0.2); }),
    pump: A(t => { clk(t, 1200, 600, 0.45, 0.06); clk(t + 0.14, 1600, 800, 0.5, 0.06); }),
    bolt: A(t => { clk(t, 2400, 1400, 0.4); clk(t + 0.18, 2000, 1100, 0.4); clk(t + 0.3, 3000, 2000, 0.35); }),
    boltOpen: A(t => { clk(t, 2400, 1400, 0.42); clk(t + 0.13, 1900, 1000, 0.42, 0.05); }),
    boltClose: A(t => { clk(t, 2100, 1200, 0.4, 0.04); clk(t + 0.12, 3200, 2100, 0.42); }),
    // Suchen & Zerstören, Rundenmodi, neue Werkzeuge
    climb: A(t => { const o = out(); noise(o, t, 0.22, 500, 1600, 0.22, 'bandpass'); noise(o, t + 0.12, 0.16, 300, 900, 0.18, 'lowpass'); tone(o, t + 0.05, 0.12, 160, 120, 0.08, 'triangle'); }),
    vault: A((t, dive) => { const o = out(); noise(o, t, dive ? 0.38 : 0.26, 1800, 500, 0.2, 'bandpass'); noise(o, t + (dive ? 0.3 : 0.2), 0.12, 600, 200, 0.28, 'lowpass'); }),
    wallJump: A(t => { const o = out(); noise(o, t, 0.08, 900, 300, 0.4, 'lowpass'); noise(o, t + 0.04, 0.18, 2200, 800, 0.12, 'bandpass'); }),
    hookHit: A((t, pos) => { const o = out(pos, 50) || out(); clk(t, 3200, 1800, 0.45, 0.05); noise(o, t, 0.1, 2600, 900, 0.25, 'bandpass'); }),
    beep: A((t, pos, hi) => { const o = out(pos, 45); if (!o) return; tone(o, t, 0.09, hi ? 1760 : 1320, hi ? 1760 : 1320, 0.16, 'square'); }),
    plantStart: A(t => { for (let i = 0; i < 7; i++) clk(t + i * 0.42, 2600, 1800, 0.22, 0.03); }),
    planted: A(t => { const o = out(); tone(o, t, 0.25, 880, 880, 0.14, 'square'); tone(o, t + 0.3, 0.4, 660, 660, 0.14, 'square'); }),
    defStart: A((t, kit) => { const o = out(); noise(o, t, kit ? 0.4 : 0.7, 800, 2400, 0.12, 'bandpass'); clk(t + 0.1, 3000, 2000, 0.2); }),
    defused: A(t => { const o = out(); [523, 784, 1046].forEach((f, i) => tone(o, t + i * 0.1, 0.2, f, f, 0.14, 'triangle')); }),
    roundStart: A(t => { const o = out(); tone(o, t, 0.18, 440, 440, 0.1, 'triangle'); tone(o, t + 0.2, 0.3, 660, 660, 0.1, 'triangle'); }),
    go: A(t => { const o = out(); tone(o, t, 0.35, 880, 880, 0.14, 'square'); }),
    lose: A(t => { const o = out(); [392, 330, 262].forEach((f, i) => tone(o, t + i * 0.16, 0.3, f, f * 0.98, 0.12, 'triangle')); }),
    sensor: A((t, pos) => { const o = out(pos, 60) || out(); tone(o, t, 0.12, 1900, 1900, 0.12, 'sine'); tone(o, t + 0.16, 0.12, 1900, 1900, 0.12, 'sine'); }),
    hook: A((t, pos) => { const o = out(pos, 40); if (!o) return; noise(o, t, 0.25, 600, 2800, 0.3, 'bandpass'); clk(t + 0.22, 2400, 1400, 0.35, 0.05); }),
    shield: A((t, pos) => { const o = out(pos, 40); if (!o) return; noise(o, t, 0.18, 900, 300, 0.4, 'lowpass'); tone(o, t, 0.2, 180, 120, 0.2, 'triangle'); }),
    glass: A((t, pos) => { const o = out(pos, 50); if (!o) return; noise(o, t, 0.3, 4200, 1800, 0.45, 'highpass'); tone(o, t, 0.12, 2800, 2300, 0.05, 'sine'); }),
    pickup: A((t, pos) => { const o = out(pos, 20); if (!o) return; tone(o, t, 0.08, 660, 660, 0.12, 'triangle'); tone(o, t + 0.08, 0.14, 990, 990, 0.12, 'triangle'); }),
    ignite: A((t, pos) => { const o = out(pos, 50); if (!o) return; noise(o, t, 0.6, 300, 1800, 0.35, 'bandpass'); noise(o, t + 0.1, 1.5, 900, 400, 0.12, 'lowpass'); }),
    boost: A(t => { const o = out(); noise(o, t, 0.5, 400, 2400, 0.25, 'bandpass'); tone(o, t, 0.4, 220, 520, 0.08, 'sawtooth'); }),
    ready: A(t => { const o = out(); tone(o, t, 0.05, 1500, 1500, 0.05, 'sine'); }),
    cylOpen: A(t => clk(t, 2800, 1800, 0.35)),
    cylClose: A(t => { clk(t, 3000, 1600, 0.45); }),
    dry: A(t => clk(t, 4000, 3000, 0.2, 0.02)),
    ads: A(t => noise(out(), t, 0.12, 700, 1600, 0.06, 'bandpass')),
    click: A(t => { noise(out(), t, 0.025, 4000, 2500, 0.2, 'highpass'); }),
    tink: A((t, pos) => { const o = out(pos, 12); if (o) tone(o, t, 0.04, rnd(3500, 5200), 3000, 0.04, 'sine'); }),
    hit: A((t, hs) => { const o = out(); tone(o, t, 0.07, hs ? 1900 : 1250, hs ? 1500 : 900, 0.22, 'square'); if (hs) tone(o, t + 0.05, 0.12, 2600, 2400, 0.16, 'sine'); }),
    kill: A(t => { const o = out(); tone(o, t, 0.09, 660, 660, 0.2, 'triangle'); tone(o, t + 0.09, 0.16, 990, 990, 0.2, 'triangle'); }),
    level: A(t => { const o = out();[523, 659, 784, 1047].forEach((f, i) => tone(o, t + 0.07 * i, 0.14, f, f, 0.16, 'triangle')); }),
    hurt: A(t => { const o = out(); noise(o, t, 0.12, 700, 250, 0.5, 'lowpass'); tone(o, t, 0.1, 180, 90, 0.3, 'sine'); }),
    death: A(t => { const o = out(); tone(o, t, 0.5, 220, 55, 0.35, 'sawtooth'); noise(o, t, 0.4, 600, 100, 0.4); }),
    step: A((t, pos, g) => { const o = out(pos, 26); if (o) noise(o, t, 0.06, 500, 180, g || 0.25, 'lowpass'); }),
    slide: A((t, pos, g) => { const o = out(pos, 30); if (!o) return; noise(o, t, 0.55, 1500, 260, 0.32 * (g || 1), 'lowpass'); noise(o, t, 0.35, 3200, 1400, 0.08 * (g || 1), 'bandpass'); }),
    throw_: A((t, pos) => { const o = out(pos, 25); if (o) noise(o, t, 0.2, 600, 2500, 0.2, 'bandpass'); }),
    bounce: A((t, pos) => { const o = out(pos, 30); if (o) tone(o, t, 0.05, 900, 500, 0.15, 'square'); }),
    boom: A((t, pos) => { const o = out(pos, 160); if (!o) return; noise(o, t, 1.1, 1400, 60, 1.6); tone(o, t, 0.5, 110, 30, 1.2, 'sine'); noise(o, t, 0.08, 7000, 2000, 0.8, 'highpass'); }),
    flash: A((t, pos, blind) => { const o = out(pos, 120); if (o) { noise(o, t, 0.25, 5000, 800, 1.0); tone(o, t, 0.1, 2000, 300, 0.5, 'square'); } if (blind > 0.2) tone(out(), t, 1 + blind * 2.2, 3400, 3300, 0.12 * blind, 'sine'); }),
    hiss: A((t, pos) => { const o = out(pos, 50); if (o) noise(o, t, 2.2, 3500, 1800, 0.35, 'bandpass'); }),
    heal: A(t => { const o = out(); tone(o, t, 0.12, 520, 780, 0.2, 'sine'); tone(o, t + 0.1, 0.2, 780, 1040, 0.2, 'sine'); }),
    tick: A(t => { const o = out(); tone(o, t, 0.03, 1900, 1400, 0.09, 'square'); }),
    groan: A((t, pos, deep) => { const o = out(pos, 30); if (!o) return; const f = deep ? 70 : rnd(95, 140); tone(o, t, rnd(0.6, 1.1), f, f * 0.7, 0.35, 'sawtooth'); noise(o, t, 0.8, 500, 200, 0.12, 'lowpass'); }),
    zatk: A((t, pos) => { const o = out(pos, 22); if (o) { noise(o, t, 0.18, 1800, 400, 0.4, 'bandpass'); tone(o, t, 0.25, 160, 80, 0.3, 'sawtooth'); } }),
    plank: A((t, pos) => { const o = out(pos, 30); if (!o) return; noise(o, t, 0.22, 700, 180, 0.6, 'lowpass'); tone(o, t, 0.12, 140, 90, 0.25, 'square'); }),
    hammer: A((t, pos) => { const o = out(pos, 25); if (!o) return; for (let i = 0; i < 2; i++) { tone(o, t + i * 0.13, 0.05, 900, 600, 0.25, 'square'); noise(o, t + i * 0.13, 0.05, 3000, 1500, 0.2, 'bandpass'); } }),
    power: A(t => { const o = out(); [392, 494, 587, 784, 988].forEach((f, i) => tone(o, t + 0.06 * i, 0.22, f, f * 1.01, 0.12, 'sine')); }),
    boxJingle: A((t, pos) => { const o = out(pos, 40); if (!o) return; [659, 784, 880, 1047, 880, 1319].forEach((f, i) => tone(o, t + 0.11 * i, 0.16, f, f, 0.1, 'triangle')); }),
    coin: A(t => { const o = out(); tone(o, t, 0.06, 1320, 1320, 0.08, 'square'); tone(o, t + 0.05, 0.1, 1760, 1760, 0.08, 'square'); }),
    pack: A(t => { const o = out(); noise(o, t, 0.5, 300, 2000, 0.2, 'bandpass'); tone(o, t + 0.1, 0.3, 440, 660, 0.12, 'triangle'); }),
    reveal: A((t, r) => {
      const o = out(), base = [392, 440, 523, 587, 659][r] || 392, n = 3 + r;
      for (let i = 0; i < n; i++) tone(o, t + 0.09 * i, 0.4, base * Math.pow(1.26, i), base * Math.pow(1.26, i), 0.14 + 0.03 * r, 'triangle');
      if (r >= 3) noise(o, t, 1.2, 8000, 3000, 0.12, 'highpass');
    }),
    win: A(t => { const o = out();[392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(o, t + 0.12 * i, 0.3, f, f, 0.18, 'triangle')); }),
    ach: A(t => { const o = out(); [587, 740, 880, 1175].forEach((f, i) => { tone(o, t + 0.08 * i, 0.28, f, f * 1.005, 0.14, 'triangle'); tone(o, t + 0.08 * i, 0.2, f * 2, f * 2, 0.04, 'sine'); }); }),
    armor: A((t, pos) => { const o = out(pos, 32) || out(); tone(o, t, 0.09, 2600, 1900, 0.22, 'square'); tone(o, t + 0.02, 0.12, 4100, 3200, 0.12, 'sine'); noise(o, t, 0.05, 3200, 1400, 0.2, 'bandpass'); }),
    door: A(t => { clk(t, 900, 400, 0.4, 0.06); clk(t + 0.08, 1500, 700, 0.3, 0.05); }),
    crash: A((t, pos) => { const o = out(pos, 50); if (!o) return; noise(o, t, 0.35, 1200, 120, 0.8, 'lowpass'); tone(o, t, 0.2, 160, 60, 0.4, 'square'); }),
    rocket: A((t, pos) => { const o = out(pos, 90); if (!o) return; noise(o, t, 0.5, 2200, 400, 0.9, 'lowpass'); noise(o, t + 0.05, 0.9, 900, 3000, 0.25, 'bandpass'); }),
    place: A((t, pos) => { const o = out(pos, 20); if (!o) return; noise(o, t, 0.12, 600, 300, 0.35, 'lowpass'); tone(o, t + 0.12, 0.06, 1800, 1800, 0.08, 'square'); }),
    beep: A((t, pos) => { const o = out(pos, 18); if (o) tone(o, t, 0.08, 2200, 2200, 0.12, 'square'); }),
    // Motor: ein Dauerton pro Fahrzeug, Tonhöhe folgt der Geschwindigkeit
    engine: (id, pos, spd, on) => {
      if (!ac || ac.state !== 'running') return;
      const E = engines.get(id);
      if (!on) { if (E) { E.g.gain.setTargetAtTime(0, ac.currentTime, 0.1); E.o.stop(ac.currentTime + 0.5); E.o2.stop(ac.currentTime + 0.5); engines.delete(id); } return; }
      let e = E;
      if (!e) {
        const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
        o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0;
        o.connect(f); o2.connect(f); f.connect(g); if (pn) { g.connect(pn); pn.connect(master); } else g.connect(master);
        o.start(); o2.start(); e = { o, o2, g, pn }; engines.set(id, e);
      }
      const dx = pos[0] - cam.p[0], dy = pos[1] - cam.p[1], dz = pos[2] - cam.p[2], d = Math.hypot(dx, dy, dz), k = Math.max(0, 1 - d / 70);
      const f0 = 38 + Math.abs(spd) * 4.2, tt = ac.currentTime;
      e.o.frequency.setTargetAtTime(f0, tt, 0.08); e.o2.frequency.setTargetAtTime(f0 * 0.5, tt, 0.08);
      e.g.gain.setTargetAtTime(k * k * (0.05 + Math.min(1, Math.abs(spd) / 15) * 0.06), tt, 0.1);
      if (e.pn && d > 0.5) e.pn.pan.setTargetAtTime(clamp((dx * cam.r[0] + dz * cam.r[2]) / d, -1, 1) * 0.7, tt, 0.1);
    },
    // Rotoren des Ospreys: tiefes Schlagen (Lautstärke schwankt im Takt der Blätter) und Turbinenrauschen
    rotor: (id, pos, rpm, tilt) => {
      if (!ac || ac.state !== 'running') return;
      let e = rotors.get(id); const dx = pos[0] - cam.p[0], dz = pos[2] - cam.p[2], d = Math.hypot(dx, pos[1] - cam.p[1], dz), k = Math.max(0, 1 - d / 260) ** 2 * rpm, tt = ac.currentTime;
      if (k < 0.002) { if (e) { e.g.gain.setTargetAtTime(0, tt, 0.15); for (const o of e.s) o.stop(tt + 0.8); rotors.delete(id); } return; }
      if (!e) {
        const n = ac.createBufferSource(), f = ac.createBiquadFilter(), ch = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), o = ac.createOscillator(), og = ac.createGain(), h = ac.createBiquadFilter(), hg = ac.createGain(), g = ac.createGain();
        n.buffer = nb; n.loop = true; f.type = 'lowpass'; f.frequency.value = 320; h.type = 'bandpass'; h.frequency.value = 2400; h.Q.value = 3; hg.gain.value = 0.1; ch.gain.value = 0.6; l.type = 'sawtooth'; lg.gain.value = 0.55; o.type = 'triangle'; og.gain.value = 0.3; g.gain.value = 0;
        l.connect(lg); lg.connect(ch.gain); n.connect(f); f.connect(ch); o.connect(og); og.connect(ch); ch.connect(g); n.connect(h); h.connect(hg); hg.connect(g); g.connect(master); n.start(); l.start(); o.start(); e = { g, l, o, f, s: [n, l, o] }; rotors.set(id, e);
      }
      e.l.frequency.setTargetAtTime(4 + rpm * 13, tt, 0.2); e.o.frequency.setTargetAtTime(28 + rpm * 24, tt, 0.2); e.f.frequency.setTargetAtTime(320 - 110 * tilt, tt, 0.3); e.g.gain.setTargetAtTime(k * (0.34 - 0.1 * tilt), tt, 0.1);
    },
    // Reifenquietschen: Rauschen, Lautstärke = Rutschen (0 … 1)
    skid: (id, pos, k) => {
      if (!ac || ac.state !== 'running') return;
      let e = skids.get(id);
      if (k <= 0.01) { if (e) { e.g.gain.setTargetAtTime(0, ac.currentTime, 0.06); if (!e.off) e.off = ac.currentTime; else if (ac.currentTime - e.off > 1) { e.s.stop(); skids.delete(id); } } return; }
      if (!e) {
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain();
        s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 4; f2.type = 'peaking'; f2.frequency.value = 2300; f2.gain.value = 8; g.gain.value = 0;
        s.connect(f); f.connect(f2); f2.connect(g); g.connect(master); s.start(); e = { s, g, f }; skids.set(id, e);
      }
      e.off = 0;
      const d = Math.hypot(pos[0] - cam.p[0], pos[1] - cam.p[1], pos[2] - cam.p[2]), a = Math.max(0, 1 - d / 60);
      e.g.gain.setTargetAtTime(a * a * 0.22 * k, ac.currentTime, 0.05); e.f.frequency.setTargetAtTime(950 + 500 * k, ac.currentTime, 0.1);
    },
    engineIds: () => [...engines.keys()]
  };
})();

// =========================================================== Spielzustand
const cam = { p: [0, 12, 30], r: [1, 0, 0], yaw: 0, pitch: -0.3 };
const players = new Map();
let myId = 0, joined = false, gameState = 'play', ws = null, rtt = 0, botSkill = 1;
let mapId = 'stadt', mode = 'gungame', dmLimit = 40, KPL = 2;
// Eroberung: Punktestand je Team und Zustand je Punkt [Besitzer, erobernes Team, Fortschritt 0..1, Spieler Blau, Spieler Rot]
const CP = { score: [0, 0], pts: [] };
const cpPt = i => CP.pts[i] || { owner: -1, cap: -1, prog: 0, n: [0, 0] };
const TEAMS = S.TEAMS, teamMode = () => !!(MODES[mode] && MODES[mode].teams);
const me = {
  streak: 0, ks: [], jugg: false, missile: null,
  p: [0, 0, 0], v: [0, 0, 0], yaw: 0, pitch: 0, onGround: true, crouch: false, alive: false, everSpawned: false, hp: 100, lvl: 0, prog: 0,
  slot: 0, lastSlot: 2, ammo: [0, 0], reload: null, nextFire: 0, switchT: 0, fireT: -9, cyc: null, swingT: -9, throwT: -9, autoBack: 0,
  nades: { he: 1, flash: 1, smoke: 1 }, adsWant: false, ads: 0, res: [0, 0], armor: 0, sprint: false, sprintT: 0, bloom: 0, recoilAcc: 0, visY: 0, eyeH: PLAYER.EYE,
  deadAt: 0, killerId: 0, loAt: 0, flashUntil: 0, flashDur: 1, shake: 0, stepPh: 0, bob: 0, protUntil: 0, spreadNow: 0, swayX: 0, swayY: 0,
  lo: savedLo, vmShade: 1
};
let items = MAP.items.map(() => true), APK = [], FIRES = [];
let nades = [], smokes = [], parts = [], tracers = [], decals = [], objs = [];
const keys = new Set();
let mouseDown = false, mouseEdge = false, locked = false, softLock = false, chatOpen = false, showSB = false, mouseX = 0.5;
const LO = { open: false, mode: 'spawn', draft: null, edit: null };
const PK = { open: false, phase: 'closed', reel: [], win: 0, item: null, t0: 0, dur: 6.2, dist: 0, lastIdx: -1, doneAt: 0 };
let inv = (parseJ(store.get('inv', '[]')) || []).filter(id => S.skinInfo(id));
function invAdd(id) { inv.push(id); store.set('inv', JSON.stringify(inv)); if (typeof achSyncSkins === 'function') achSyncSkins(); }
function invCount(id) { let n = 0; for (const x of inv) if (x === id) n++; return n; }

function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
function sendFast(o) {
  if (!ws || ws.readyState !== 1) return;
  const s = JSON.stringify(o);
  if (typeof ws.sendFast === 'function') ws.sendFast(s); else ws.send(s);
}
// Netcode-Telemetrie & adaptiver Jitter-Puffer (Dual-Channel, Sequenzen, Server-Zeitsync, Extrapolation)
const NETSTAT = {
  rtt: 0, jitter: 0, clockOff: 0, clockInit: false,
  lastSnapSeq: 0, lossWin: [], loss: 0,
  interp: 0.085, sSeq: 0, lastSent: null
};
function netReset() {
  NETSTAT.rtt = 0; NETSTAT.jitter = 0; NETSTAT.clockOff = 0; NETSTAT.clockInit = false;
  NETSTAT.lastSnapSeq = 0; NETSTAT.lossWin = []; NETSTAT.loss = 0;
  NETSTAT.interp = 0.085; NETSTAT.sSeq = 0; NETSTAT.lastSent = null;
}
function netUpdateInterp() {
  // Puffer passt sich an gemessenen Jitter (RFC 3550) und Paketverlust an: glatt bei hohem Jitter, reaktionsschnell im LAN
  const target = clamp(0.055 + (NETSTAT.jitter * 2.2) / 1000 + NETSTAT.loss * 0.12, 0.06, 0.165);
  const k = target > NETSTAT.interp ? 0.35 : 0.08;
  NETSTAT.interp = lerp(NETSTAT.interp, target, k);
}
function netSnapTime(st, localT) {
  if (typeof st !== 'number') return localT;
  const rawOff = localT - st / 1000;
  if (!NETSTAT.clockInit || Math.abs(rawOff - NETSTAT.clockOff) > 0.35) { NETSTAT.clockOff = rawOff; NETSTAT.clockInit = true; }
  else NETSTAT.clockOff = lerp(NETSTAT.clockOff, rawOff, 0.04);
  return clamp(st / 1000 + NETSTAT.clockOff, localT - 0.18, localT + 0.06);
}
function netIdly() { return Math.round(clamp(NETSTAT.interp * 1000, 40, 200)); }
function curKey(slot) { slot = slot === undefined ? me.slot : slot; return slot === 6 ? S.slotWeapon(mode, me.lvl, me.lo, 6) : slot >= 3 ? null : S.slotWeapon(mode, me.lvl, me.lo, slot, me.jugg); }
const stCache = new Map();
function stOf(key, lo) {
  lo = lo || me.lo;
  const a = lo.att[key], id = key + JSON.stringify(a || '');
  let s = stCache.get(id); if (!s) { s = S.stats(key, a); stCache.set(id, s); }
  return s;
}
function eyePos() { const v = me.ab && !me.veh ? VH.get(me.ab.v) : null; if (v) { const l = me.ab.l; return S.vehMat(v, l[0], l[1] + (me.ab.vo || 0) + me.eyeH, l[2]); } return [me.p[0], me.visY + me.eyeH, me.p[2]]; }
function overlayNow() { const k = curKey(); return !!(k && me.alive && me.ads > 0.9 && stOf(k).overlay); }

function setHue(p, hue) { const c = hsl(hue, 0.62, 0.46); p.hue = hue; p.col = c; p.colD = [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55]; p.css = 'hsl(' + hue + ',70%,55%)'; }
function addPlayer(i) {
  const c = hsl(i.hue, 0.62, 0.46);
  const p = { id: i.id, name: i.name, lvl: i.lvl, prog: i.prog || 0, team: i.team || 0, kills: i.kills, deaths: i.deaths, alive: i.alive, bot: i.bot, hue: i.hue, ping: i.ping || 0, lo: i.lo ? S.sanitizeLoadout(i.lo) : S.sanitizeLoadout(null),
    col: c, colD: [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55], css: 'hsl(' + i.hue + ',70%,55%)',
    snaps: [], pos: [0, -50, 0], yaw: 0, pitch: 0, fl: 0, slot: 0, phase: 0, speed: 0, prev: null, vel: [0, 0, 0], deadAt: -9, fireT: -9, protUntil: 0, rl: 0 };
  players.set(p.id, p); return p;
}
function setSlot(n, t) {
  if (!me.alive || n === me.slot) return;
  if (n === 6) { if (!toolCan() || (me.veh && mySeat() !== 'ride')) return; if (toolKey() !== 'rpg' && me.veh) return; }
  else if (n >= 3) { if (me.nades[NADE_KEYS[n - 3]] <= 0) return; }
  else { if (!curKey(n)) return; if (n === 2 && curKey(0) === 'knife') return; }
  if (me.emote) endEmote();
  if (S.slotWeapon(mode, me.lvl, me.lo, n) === 'sword' && me.lo && me.lo.skin && S.FINISHES[me.lo.skin.sword] && S.FINISHES[me.lo.skin.sword].laser) Snd.saberOn();
  me.lastSlot = me.slot; me.slot = n; me.switchT = t; me.reload = null; me.autoBack = 0; me.ads = 0; me.draw = 0; me.drawing = false; me.bowUp = 0;
  if (!SET.adsHold) me.adsWant = false;
  me.nextFire = Math.max(me.nextFire, t + 0.3);
  Snd.click();
}
function setLevel(lvl, t) {
  me.lvl = lvl;
  const k = curKey(0);
  me.ammo[0] = stOf(k).mag; me.reload = null; me.bloom = 0; me.ads = 0;
  me.slot = 0; me.switchT = t; me.nextFire = t + 0.3;
  buildLadder();
}
function resetMe(p, yaw, lvl, lo, t) {
  me.lo = S.sanitizeLoadout(lo || savedLo);
  me.p = [p[0], p[1], p[2]]; me.v = [0, 0, 0]; me.yaw = yaw; me.pitch = 0; me.onGround = true; me.crouch = false; me.slide = false; me.slideK = 0; me.slideCd = 0; me.emote = null; me.jugg = false; me.missile = null; me.draw = 0; me.drawing = false;
  me.alive = true; me.everSpawned = true; me.hp = 100; me.ab = null; me.chute = false; me.climb = null; me.hook = null; me.wjN = 0; me.visY = p[1]; me.eyeH = PLAYER.EYE; me.nades = { he: 1, flash: 1, smoke: 1 };
  me.recoilAcc = 0; me.flashUntil = 0; me.shake = 0; me.protUntil = t + 1.8; me.loAt = 0; me.adsWant = false; me.ads = 0; me.sa = null; me.cyc = null; me.tomaOut = 0;
  me.lastSlot = mode !== 'gungame' ? 1 : 2;
  const k1 = curKey(1);
  me.ammo[1] = k1 ? stOf(k1).mag : 0;
  setLevel(lvl, t);
  if (mode === 'zombies') { if (!curKey(0)) me.slot = 1; zFill(0); zFill(1); }
  if (mode === 'sd' && !curKey(0)) me.slot = 1;
  toolFill(); if (me.veh) { const v = VH.get(me.veh.id); if (v) v.local = false; } me.veh = null; me.mgHeat = 0;
  $('sub').textContent = '';
}

// ============================================================== Netzwerk
// Verbindung: eigener Server (WebSocket), Host im eigenen Browser (GitHub Pages) oder Beitritt per Code
let NETKIND = '', connecting = false;
const joinParam = Net.parseCode(new URLSearchParams(location.search).get('join') || '');
// Kennung dieses Tabs: damit erkennt der Host eine Wiederverbindung und gibt Kills/Stufe/Team zurück
const RID = (() => {
  const fresh = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
  let id = ''; try { id = sessionStorage.getItem('bf-rid') || ''; } catch (e) { /* egal */ }
  if (!/^[a-z0-9]{6,24}$/.test(id)) id = fresh();
  const R = { id, sure: false };
  const save = () => { try { sessionStorage.setItem('bf-rid', R.id); } catch (e) { /* egal */ } };
  save();
  try { // „Tab duplizieren“ kopiert sessionStorage – dann bekommt der neue Tab eine eigene Kennung
    const bc = new BroadcastChannel('bf-rid');
    bc.onmessage = e => { const d = e.data || {}; if (d.q === R.id) bc.postMessage({ a: R.id }); else if (d.a === R.id && !R.sure) { R.id = fresh(); save(); } };
    bc.postMessage({ q: R.id });
  } catch (e) { /* egal */ }
  setTimeout(() => { R.sure = true; }, 800);
  return R;
})();
// Wiederverbinden nach Abbruch (Beitreten per Code oder eigener Server)
const RC = { active: false, n: 0, max: 6, timer: 0, noRetry: false };
function netBanner(txt, cancel) {
  const el = $('netbanner'); if (!el) return;
  el.style.display = txt ? 'flex' : 'none';
  $('netbannertxt').textContent = txt || '';
  $('netbannerx').style.display = cancel ? '' : 'none';
}
function joinTry(code) { return Net.join(code, (n, max) => { if (n > 1 && !RC.active) $('netinfo').textContent = 'Verbinde mit dem Spiel deines Freundes … (Versuch ' + n + '/' + max + ')'; }); }
function connect(name, how, code) {
  connecting = true; menuBusy(how); RC.noRetry = false; netReset();
  const cqbMap = MAPS[code] && MAPS[code].cqb ? code : 'cqb1';
  const opts = how === 'luft' ? { map: 'insel', mode: 'luft', bots: 0, lobby: false, log: s => console.log('[Host] ' + s) }
    : how === 'flug' ? { map: 'flug', mode: 'flug', bots: 0, lobby: false, log: s => console.log('[Host] ' + s) }
    : how === 'range' ? { map: 'range', mode: 'range', bots: 0, log: s => console.log('[Host] ' + s) }
    : how === 'cqb' ? { map: cqbMap, mode: 'cqb', bots: 0, log: s => console.log('[Host] ' + s) }
    : { map: 'stadt', mode: 'gungame', bots: how === 'local' ? 4 : 2, log: s => console.log('[Host] ' + s) };
  const p = how === 'server' ? Net.server() : how === 'join' ? joinTry(code) : how === 'host' ? Net.host(opts) : Net.local(opts);
  p.then(sock => attach(sock, name, how, code), err => { connecting = false; menuBusy(null); $('err').textContent = err && err.message || 'Verbindung fehlgeschlagen.'; });
}
function attach(sock, name, how, code) {
  ws = sock;
  ws.onopen = () => { connecting = false; send({ t: 'join', name, lo: savedLo, rid: RID.id, v: S.VERSION }); refreshInvite(); };
  ws.onclose = () => {
    if (ws !== sock) return;
    connecting = false; menuBusy(null);
    const who = how === 'join' ? 'zum Host' : how === 'server' ? 'zum Server' : '';
    if ((joined || RC.active) && !leaving && !RC.noRetry && (how === 'join' || how === 'server')) return reconnect(name, how, code, who);
    if (joined) { joined = false; players.clear(); closeLoadout(); showMenu('Verbindung ' + who + ' verloren.' + (how === 'join' ? ' Der Host hat das Spiel vielleicht beendet.' : ' Seite neu laden, um wieder beizutreten.')); }
    else if (!$('err').textContent) $('err').textContent = 'Keine Verbindung ' + (who || 'möglich') + '.';
  };
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } const h = NET[m.t]; if (h) h(m, now()); };
}
function reconnect(name, how, code, who) {
  if (!RC.active) { // erster Abbruch: Spielzustand anhalten, Steuerung freigeben
    RC.active = true; RC.n = 0;
    joined = false; me.alive = false; me.reload = null; me.ads = 0; me.adsWant = false; keys.clear(); mouseDown = false;
    if (LO.open) closeLoadout(); closeShop(); releaseMouse();
    $('pause').classList.remove('on'); $('lobby').classList.remove('on');
    chatLine(null, 'Verbindung ' + who + ' unterbrochen – verbinde neu …');
  }
  if (RC.n >= RC.max) {
    RC.active = false; netBanner('');
    players.clear(); closeLoadout();
    showMenu('Verbindung ' + who + ' verloren – Neuverbinden hat nicht geklappt.' + (how === 'join' ? ' Läuft das Spiel beim Host noch? Dann einfach erneut „Beitreten“.' : ''));
    return;
  }
  RC.n++;
  netBanner('Verbindung ' + who + ' unterbrochen – verbinde neu (Versuch ' + RC.n + '/' + RC.max + ') …', true);
  clearTimeout(RC.timer);
  RC.timer = setTimeout(() => {
    if (leaving || !RC.active) return;
    connecting = true;
    const p = how === 'server' ? Net.server() : Net.join(code);
    p.then(sock => attach(sock, name, how, code), () => { connecting = false; if (RC.active && !leaving) reconnect(name, how, code, who); });
  }, RC.n === 1 ? 400 : Math.min(6000, 1200 * RC.n));
}
function menuBusy(how) {
  const txt = { host: 'Erstelle Spiel und verbinde mit dem Online-Dienst …', join: 'Verbinde mit dem Spiel deines Freundes …', local: 'Starte Spiel …', server: 'Verbinde …', cqb: 'Starte Häuserkampf …' };
  $('netinfo').textContent = how ? txt[how] || '' : '';
  for (const id of ['play', 'hostbtn', 'solobtn', 'joinbtn', 'rangebtn', 'rangebtn2', 'flugbtn', 'flugbtn2', 'luftbtn', 'luftbtn2', 'cqbbtn', 'cqbbtn2']) { const el = $(id); if (el) el.disabled = !!how; }
}
function setupMenu(kind) {
  NETKIND = kind;
  const srv = kind === 'server', off = !!window.BF_OFFLINE;
  $('play').style.display = srv ? '' : 'none';
  $('p2p').style.display = srv ? 'none' : '';
  $('linkbox').style.display = srv ? '' : 'none';
  $('rangebtn2').style.display = srv ? '' : 'none'; $('flugbtn2').style.display = $('luftbtn2').style.display = srv ? '' : 'none';
  if ($('cqbbtn2')) $('cqbbtn2').style.display = srv ? '' : 'none';
  if (off) { $('hostbtn').style.display = 'none'; document.querySelector('.joinrow').style.display = 'none'; $('solobtn').className = 'go'; $('solobtn').textContent = 'Spielen'; }
  if (joinParam && !srv && !off) {
    $('joincode').value = joinParam; $('joinbtn').className = 'go'; $('hostbtn').className = '';
    $('netinfo').textContent = 'Du wurdest eingeladen – Namen eingeben und „Beitreten“ drücken.';
  }
  refreshInvite();
}
function refreshInvite() {
  const l = Net.inviteLink(), srv = NETKIND === 'server';
  $('invite').textContent = srv ? location.origin + '/' : '';
  $('invite2').textContent = l || (Net.mode === 'local' ? 'Noch offline – „Online stellen“ drücken, dann kommen Freunde per Link dazu.' : '');
  $('copy2').style.display = l ? '' : 'none';
  $('online2').style.display = (Net.mode === 'local' || Net.mode === 'host') && mode !== 'range' && mode !== 'cqb' && !Net.online && !window.BF_OFFLINE ? '' : 'none';
  $('linkbox2').style.display = window.BF_OFFLINE ? 'none' : '';
}
function gunPos(pl) {
  const b = basis(pl.yaw, pl.pitch), y = pl.pos[1] + ((pl.fl & 1) ? 0.82 : 1.3);
  return [pl.pos[0] + b.f[0] * 0.75 + b.r[0] * 0.12, y + b.f[1] * 0.75, pl.pos[2] + b.f[2] * 0.75 + b.r[2] * 0.12];
}
function applyCfg(map, md, limit, kpl) {
  mapId = MAPS[map] ? map : 'stadt'; mode = MODES[md] ? md : 'gungame'; dmLimit = limit || 40; KPL = kpl || 2;
  Object.assign(CP, { owner: -1, cap: -1, prog: 0, score: [0, 0], n: [0, 0] });
  S.setMap(mapId); buildWorld(); setupLight();
  vehInit(); GADS.clear(); rockets = []; RAD.img = null; KC = null;
  nades = []; smokes = []; decals = []; objs = []; tracers = []; items = MAP.items.map(() => true); APK = []; FIRES = [];
  $('mapsel').value = mapId; $('modesel').value = mode;
  rangeReset();
  buildLadder();
  if (LO.open) renderLoadout();
}
// ================================================================ Fahrzeuge
// VH: alle Fahrzeuge der Karte. Andere Fahrzeuge kommen aus den Snapshots (Interpolation wie bei Spielern),
// das selbst gefahrene rechnet dieser Browser (Fahrphysik auf Gelände und Kästen) und schickt den Zustand mit 's'.
const VH = new Map(), RIDE = new Map(); // RIDE: Spieler-ID -> { v, s } (wer sitzt wo)
const vT = v => S.VEH[v.k];
function vehInit() {
  VH.clear(); RIDE.clear(); if (me.veh) me.veh = null;
  for (const d of MAP.vehicles || []) VH.set(d.id, { id: d.id, k: d.k, p: d.p.slice(), yaw: d.yaw, pitch: 0, roll: 0, spd: 0, seat: [0, 0], hp: 100, dead: false, ty: d.yaw, tp: 0, snaps: [], wph: 0, steer: 0, vy: 0, air: false, local: false, lastHit: {}, par: d.par, gi: d.gi });
  for (const v of VH.values()) { if (fly(v)) Object.assign(v, { vel: [0, 0, 0], tilt: 0, plane: 0, rpm: 0, gnd: 1, thr: 34, bk: 0, yr: 0 }); if (v.par) v.po = VH.get(v.par); }
  FLG.m = null; FLG.tr.clear(); FLG.tg = []; me.ab = null; me.chute = false;
}
function seatKind(v, s) { return vT(v).seats[s]; }
function vehM(v) { if (v.par) { const q = S.OSPREY.gun[v.gi]; return M.mul(M.mul(vehM(v.po), M.trans(q[0], q[1], q[2])), M.rotY(q[3])); } return M.mul(M.mul(M.mul(M.trans(v.p[0], v.p[1], v.p[2]), M.rotY(v.yaw)), M.rotX(v.pitch)), M.rotZ(v.roll)); }
function turretM(v) {
  const g = vT(v).gun;
  if (v.par) { const q = S.vehMat(v, g[0], g[1], g[2]); return M.mul(M.mul(M.trans(q[0], q[1], q[2]), M.rotY(v.ty)), M.rotX(v.tp)); } // am Osprey: zielt in Weltrichtung, auch wenn er kippt
  return M.mul(M.mul(M.mul(vehM(v), M.trans(g[0], g[1], g[2])), M.rotY(v.ty - v.yaw)), M.rotX(v.tp)); }
// Fußpunkt eines Sitzes (für Kollision/Treffer): Sitzende 0,5 m unter der Sitzfläche,
// der Schütze steht auf der Plattform hinter dem MG (dreht mit, bleibt aber auf der Plattform)
function gunStand(v) {
  const T = vT(v), g = T.gun, a = v.ty - v.yaw;
  if (T.fixed) return S.vehMat(v, g[0] + Math.sin(a) * 0.7, T.seat[1][1], g[2] + Math.cos(a) * 0.7);
  return S.vehMat(v, clamp(g[0] + Math.sin(a) * 0.55, -0.48, 0.48), T.seat[1][1], clamp(g[2] + Math.cos(a) * 0.55, 0.62, 1.5));
}
function seatBase(v, s) {
  if (seatKind(v, s) === 'gun') return gunStand(v);
  const sp = vT(v).seat[s], q = S.vehMat(v, sp[0], sp[1], sp[2]); return [q[0], q[1] - 0.5, q[2]];
}
// Pose für drawPlayer
function seatInfo(p) {
  const r = RIDE.get(p.id);
  if (!r && p.bot && p.abv && p.abl && !p.abv.dead && p.abl[1] > S.OSPREY.floor + 0.3 && Math.abs(p.abl[0]) > 1) return { kind: 'ride', yaw: p.yaw, m: M.mul(M.mul(vehM(p.abv), M.trans(p.abl[0], p.abl[1] + 0.02, p.abl[2])), M.rotY(p.yaw - p.abv.yaw)) }; // Bot auf der Sitzbank
  if (!r || r.v.dead) return null;
  const v = r.v, T = vT(v), kind = T.seats[r.s], sp = T.seat[r.s], VM = vehM(v);
  if (kind === 'gun') {
    const TM = turretM(v), b = gunStand(v);
    return { kind, yaw: v.ty, m: M.mul(M.trans(b[0], b[1], b[2]), M.rotY(v.ty)), grips: [M.pt(TM, -0.13, -0.06, 0.36), M.pt(TM, 0.13, -0.06, 0.36)] };
  }
  const m = M.mul(VM, M.trans(sp[0], sp[1], sp[2]));
  if (fly(v)) return { kind: 'drive', yaw: v.yaw, m, grips: [M.pt(VM, sp[0] - 0.12, 1.5, -6.58), M.pt(VM, sp[0] + 0.12, 1.5, -6.58)] };
  if (kind === 'drive') return { kind, yaw: v.yaw, m, grips: [M.pt(VM, -0.36, 1.25, -0.44), M.pt(VM, 0.36, 1.25, -0.44)] };
  return { kind, yaw: p.yaw, m: M.mul(m, M.rotY(p.yaw - v.yaw)) };
}
function vehSnap(r, t) {
  const v = VH.get(r[0]); if (!v) return;
  const was = v.dead; v.dead = !!r[1]; v.seat = [r[8], r[9]]; v.hp = r[10];
  if (v.local && !v.dead) return;
  if (was && !v.dead) v.snaps = [];
  v.snaps.push({ t, p: [r[2], r[3], r[4]], yaw: r[5], pitch: r[6], roll: r[7], ty: r[11], tp: r[12], spd: r[13], x: r.length > 20 ? r.slice(14, 21) : null });
  if (v.snaps.length > 30) v.snaps.shift();
}
function vehInterp(t, dt) {
  RIDE.clear(); S.setRigs(crafts());
  for (const v of VH.values()) {
    if (fly(v)) { craftInterp(v, t, dt); continue; }
    if (!v.local) {
      const s = v.snaps, rt = t - NETSTAT.interp;
      while (s.length > 2 && s[1].t <= rt) s.shift();
      if (s.length) {
        const a = s[0], b = s[1] || s[0], span = b.t - a.t;
        const k = span > 1e-4 ? clamp((rt - a.t) / span, 0, 1) : 1;
        const ang = (x, y) => { let d = y - x; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return x + d * k; };
        const ex = rt > b.t && span > 1e-4 ? Math.min(0.075, rt - b.t) : 0;
        const vx = span > 1e-4 ? (b.p[0] - a.p[0]) / span : 0, vy = span > 1e-4 ? (b.p[1] - a.p[1]) / span : 0, vz = span > 1e-4 ? (b.p[2] - a.p[2]) / span : 0;
        if (!v.par) v.p = [lerp(a.p[0], b.p[0], k) + vx * ex, lerp(a.p[1], b.p[1], k) + vy * ex, lerp(a.p[2], b.p[2], k) + vz * ex];
        if (!v.par) v.yaw = ang(a.yaw, b.yaw); v.pitch = lerp(a.pitch, b.pitch, k); v.roll = lerp(a.roll, b.roll, k); v.spd = b.spd;
        const mine = me.veh && me.veh.id === v.id && seatKind(v, me.veh.s) === 'gun';
        if (!mine) { v.ty = ang(a.ty, b.ty); v.tp = lerp(a.tp, b.tp, k); }
        const steer = clamp((ang(a.yaw, b.yaw) - a.yaw) * 4, -0.5, 0.5); v.steer = lerp(v.steer, steer, 0.2);
        // Querrutschen aus den Schnappschüssen schätzen (für Reifenqualm und Quietschen beim Drift anderer)
        if (span > 1e-4) { v.slipV = lerp(v.slipV || 0, vx * Math.cos(v.yaw) - vz * Math.sin(v.yaw), 0.25); }
      }
    }
    if (!v.seat[1] || v.dead) { v.ty = v.yaw; v.tp = 0; } // leeres MG ist starr und dreht mit dem Quad
    if (v.par) { v.spd = 0; if (!v.dead && v.seat[1]) RIDE.set(v.seat[1], { v, s: 1 }); continue; }
    v.wph += v.spd * dt / 0.34;
    if (v.dead && v.deadT && t - v.deadT < 12 && Math.random() < dt * 14) parts.push({ p: [v.p[0] + rnd(-0.5, 0.5), v.p[1] + 0.8, v.p[2] + rnd(-0.6, 0.6)], v: [rnd(-0.3, 0.3), rnd(1, 2), rnd(-0.3, 0.3)], life: rnd(1.5, 3), max: 3, s0: 0.4, s1: 1.8, c: [0.12, 0.11, 0.1], a: 0.55, soft: 0.3, g: -0.3 });
    if (v.dead && v.deadT && t - v.deadT < 5 && Math.random() < dt * 10) parts.push({ p: [v.p[0] + rnd(-0.4, 0.4), v.p[1] + 0.7, v.p[2] + rnd(-0.5, 0.5)], v: [0, rnd(0.8, 1.6), 0], life: 0.5, max: 0.5, s0: 0.35, s1: 0.1, c: [1, 0.55, 0.15], a: 0.9, add: true, soft: 0.3, g: 0 });
    Snd.engine(v.id, v.p, v.spd, !v.dead && !!v.seat[0] && Math.hypot(v.p[0] - cam.p[0], v.p[2] - cam.p[2]) < 70);
    // Drift: Reifenqualm an den Hinterrädern und Quietschen
    const slip = v.dead || v.air ? 0 : clamp((Math.abs(v.slipV || 0) - 1.8) / 4, 0, 1);
    Snd.skid(v.id, v.p, slip);
    if (slip > 0 && Math.random() < dt * 40 * slip) {
      const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), side = Math.random() < 0.5 ? -0.55 : 0.55, x = v.p[0] + side * c + 0.75 * sn, z = v.p[2] - side * sn + 0.75 * c;
      parts.push({ p: [x, v.p[1] + 0.12, z], v: [rnd(-0.6, 0.6), rnd(0.4, 1.2), rnd(-0.6, 0.6)], life: rnd(0.7, 1.3), max: 1.3, s0: 0.25, s1: rnd(0.9, 1.4),
        c: mapId === 'land' ? [0.62, 0.58, 0.5] : [0.75, 0.74, 0.72], a: 0.4 * slip + 0.1, soft: 0.6, g: -0.35 });
    }
    if (!v.dead) v.seat.forEach((id, s) => { if (id) RIDE.set(id, { v, s }); });
    if (!v.dead && Math.abs(v.spd) > 1 && Math.random() < dt * 8) parts.push({ p: [v.p[0] + rnd(-0.5, 0.5), v.p[1] + 0.15, v.p[2] + rnd(-0.5, 0.5)], v: [rnd(-0.5, 0.5), rnd(0.3, 1), rnd(-0.5, 0.5)], life: 0.6, max: 0.6, s0: 0.2, s1: 0.6, c: mapId === 'land' ? [0.55, 0.5, 0.42] : [0.6, 0.55, 0.48], a: 0.25 * Math.min(1, Math.abs(v.spd) / 8), soft: 0.5, g: -0.2 });
  }
}
// ---- Ein- und Aussteigen
function nearVeh(maxD) {
  let best = null, bd = maxD;
  const own = me.ab ? me.ab.v : 0;
  for (const v of VH.values()) {
    if (v.dead) continue;
    if (fly(v)) { // Cockpit: von innen am Sitz, von außen direkt neben dem gelandeten Osprey
      const l = S.rigLocal(v, me.p); let d = 99;
      if (own === v.id) { if (l[2] < -4.1) d = Math.max(0, l[2] + 5.2); } else if (!own && v.gnd && Math.abs(l[1]) < 2.5 && Math.abs(l[0]) < 5 && l[2] > -11 && l[2] < 2) d = 2.5;
      if (d < bd) { bd = d; best = v; } continue;
    }
    if (v.par && own !== v.par) continue;
    const d = Math.hypot(v.p[0] - me.p[0], v.p[2] - me.p[2]); if (vT(v).fixed && (d > 1.5 || Math.abs(v.p[1] - me.p[1]) > 0.6 || !S.losClear([me.p[0], me.p[1] + 1, me.p[2]], [v.p[0], v.p[1] + 1, v.p[2]]))) continue; if (d < bd && Math.abs(v.p[1] - me.p[1]) < 2.5) { bd = d; best = v; }
  }
  return best;
}
// Platzwahl: wer hinter dem Fahrzeug steht, bekommt zuerst den hinteren Platz (MG bzw. Beifahrer), sonst den Fahrersitz
function prefSeat(v) {
  if (!seatMine(v)) return -1;
  if (vT(v).fixed) return seatFree(v, 1) ? 1 : -1;
  if (fly(v)) return seatFree(v, 0) ? 0 : !v.seat[1] ? 1 : -1;
  const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), lz = (me.p[0] - v.p[0]) * sn + (me.p[2] - v.p[2]) * c;
  const order = lz > 0.55 ? [1, 0] : [0, 1];
  return order.find(i => !v.seat[i]) ?? -1;
}
function switchSeat(t) {
  const v = myVeh(); if (!v) return;
  if (craftOf(v)) { craftSwitch(); return; }
  if (vT(v).fixed) return;
  const to = 1 - me.veh.s;
  if (v.seat[to]) { announce('Platz besetzt', '', 1); return; }
  send({ t: 'vswitch' });
}
function useVehKey(t) {
  if (!me.alive || gameState !== 'play') return false;
  if (me.veh) { exitSeat(t, false); return true; }
  const v = nearVeh(3.3); if (!v) return false;
  const s = prefSeat(v);
  if (s < 0) { announce(seatMine(v) ? 'Besetzt' : 'Gehört dem Gegner', '', 1); return true; }
  send({ t: 'venter', id: v.id, s });
  return true;
}
function enterSeat(v, s, t) {
  if (me.emote) endEmote();
  const wasDrive = me.veh && me.veh.id === v.id && seatKind(v, me.veh.s) === 'drive', wasYaw = wasDrive ? v.yaw + (me.vcam || 0) : me.yaw;
  if (wasDrive) { v.local = false; v.spd = 0; v.snaps = [{ t, p: v.p.slice(), yaw: v.yaw, pitch: v.pitch, roll: v.roll, ty: v.ty, tp: v.tp, spd: 0 }]; }
  me.veh = { id: v.id, s }; me.slide = false; me.ads = 0; me.adsWant = false; me.reload = null; me.draw = 0; me.drawing = false; me.v = [0, 0, 0];
  const kind = seatKind(v, s);
  if (kind === 'drive') { v.local = true; v.vy = 0; v.air = false; v.spd = 0; v.vx = 0; v.vz = 0; v.yr = 0; v.str = 0; v.drift = 0; v.slipV = 0; me.vcam = 0; me.vcamT = t; me.pitch = -0.2; me.ramT = {}; }
  else { me.yaw = wasDrive ? wasYaw : v.yaw; if (kind === 'gun') { v.ty = me.yaw; me.pitch = 0; } }
  if (kind === 'ride' && me.slot > 2) me.slot = curKey(0) ? 0 : 1;
  me.mgHeat = 0; me.mgOver = false; me.ab = null; me.chute = false; me.seatT = t;
  Snd.door();
  if (fly(v)) {
    v.ry = v.yaw; me.pitch = -0.26; me.yaw = v.yaw; keys.delete('KeyC'); keys.delete('Space');
    if (!v.seat[0] || v.seat[0] === myId) { v.yr = v.yr || 0; v.bk = v.roll; }
    if (s === 0 && !v.gnd) announce('Pilot', 'Du fliegst', 2); else if (s === 0) announce('Pilot', TOUCH.on ? '„Steigen“ halten zum Abheben' : 'Leertaste halten zum Abheben', 3.5);
    else announce('Kopilot', TOUCH.on ? 'Umschauen durch Wischen' : 'V Ansicht · X Platz wechseln · E aufstehen', 2.4);
    return;
  }
  if (v.par) { v.po.ry = v.po.yaw; announce(SEATN(v, 1), TOUCH.on ? 'Wischen zielt · Feuer-Knopf schießt · Platz wechselt ins Cockpit' : 'Maus zielt · Linksklick feuert · X Platz wechseln · E loslassen', 2.6); return; }
  if (vT(v).fixed) announce(vT(v).n, TOUCH.on ? 'Wischen zielt · Feuer-Knopf schießt' : 'Maus zielt · Linksklick feuert · E loslassen', 2.4);
  else if (TOUCH.on) announce(kind === 'drive' ? 'Fahrer' : kind === 'gun' ? 'MG-Schütze' : 'Beifahrer', kind === 'drive' ? 'Stick: Gas und Lenken · Bremse + Lenken = Drift · Platz wechseln' : kind === 'gun' ? 'Wischen zielt · Feuer-Knopf schießt' : 'Du kannst mit deiner Waffe schießen', 2.4);
  else announce(kind === 'drive' ? 'Fahrer' : kind === 'gun' ? 'MG-Schütze' : 'Beifahrer', kind === 'drive' ? 'W/S Gas/Bremse · A/D lenken · Leertaste + Lenken = Drift · X Platz wechseln · E aussteigen' : kind === 'gun' ? 'Maus zielt · Linksklick feuert · X Platz wechseln · E aussteigen' : 'Du kannst mit deiner Waffe schießen · X Platz wechseln · E aussteigen', 2.4);
}
function exitSeat(t, fromServer) {
  const v = me.veh && VH.get(me.veh.id); const kind = v ? seatKind(v, me.veh.s) : '';
  if (v && v.local && fly(v)) { v.local = false; v.snaps = [craftState(v, t - NETSTAT.interp)]; }
  else if (v && v.local) { v.local = false; v.snaps = [{ t, p: v.p.slice(), yaw: v.yaw, pitch: v.pitch, roll: v.roll, ty: v.ty, tp: v.tp, spd: 0 }]; v.spd = 0; }
  me.veh = null; me.crouch = false;
  if (!fromServer) send({ t: 'vexit' });
  if (!v) return;
  if (craftOf(v)) { // im Osprey aufstehen: man steht im Laderaum und fliegt mit
    const c = craftOf(v), l = fly(v) ? [0, S.OSPREY.floor + 0.02, -4.6] : S.rigLocal(c, S.vehMat(v, 0, 0.02, 0.1));
    me.ab = { v: c.id, l, yaw: c.yaw, vo: 0 }; me.p = S.vehMat(c, l[0], l[1], l[2]); me.visY = me.p[1]; me.v = [0, 0, 0]; me.onGround = true; me.switchT = t; if (fly(v)) { me.yaw = c.yaw + Math.PI; me.pitch = 0; } Snd.door(); return;
  }
  if (vT(v).fixed) { const b = S.vehMat(v, 0, 0, 0.1); me.p = [b[0], b[1] + 0.02, b[2]]; me.visY = me.p[1]; me.v = [0, 0, 0]; me.switchT = t; Snd.door(); return; }
  // freien Platz neben dem Fahrzeug suchen (links, rechts, hinten, vorne)
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  for (const [lx, lz] of [[-1.5, 0], [1.5, 0], [0, 2.3], [0, -2.2], [-1.6, 1.4], [1.6, 1.4]]) {
    const x = v.p[0] + lx * c + lz * s, z = v.p[2] - lx * s + lz * c, y = S.groundAt(x, v.p[1] + 1.5, z);
    if (!S.collide(x, y + 0.05, z, PLAYER.H) && Math.abs(y - v.p[1]) < 2) { me.p = [x, y + 0.05, z]; me.visY = me.p[1]; break; }
  }
  me.v = [-Math.sin(v.yaw) * v.spd * 0.3, 1.5, -Math.cos(v.yaw) * v.spd * 0.3];
  if (kind === 'drive') me.yaw = v.yaw + (me.vcam || 0);
  me.pitch = 0; me.onGround = false; me.switchT = t;
  Snd.door();
}
// Fahrzeug blockiert Fußgänger (gedrehter Kasten)
function vehBlocks(x, y, z, h) {
  for (const v of VH.values()) {
    if (v.dead || vT(v).fixed || fly(v) || (me.veh && me.veh.id === v.id)) continue;
    const T = vT(v), c = Math.cos(v.yaw), s = Math.sin(v.yaw), rx = x - v.p[0], rz = z - v.p[2], lx = rx * c - rz * s, lz = rx * s + rz * c;
    if (Math.abs(lx) < S.VHALF + PLAYER.R && lz > T.len[0] - PLAYER.R && lz < T.len[1] + PLAYER.R && y < v.p[1] + 1.0 && y + h > v.p[1]) return true;
  }
  return false;
}
// ---- Fahrphysik (nur der Fahrer)
function vehGround(v, lx, lz) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), x = v.p[0] + lx * c + lz * s, z = v.p[2] - lx * s + lz * c;
  return S.groundAt(x, v.p[1] + 1.1, z);
}
// Fahrphysik mit Reifenhaftung: Die Geschwindigkeit ist ein echter Vektor (v.vx, v.vz). Die Reifen drehen ihn zur Fahrzeugachse hin
// (Haftung GRIP pro Sekunde) – bei normaler Fahrt fast sofort, im Drift nur langsam, dann rutscht das Quad quer.
// Drift: Handbremse (Leertaste) bei Tempo + Lenken. Gegenlenken fängt ihn ab, Gas hält ihn. Wer lange driftet, bekommt beim Abfangen einen Schub.
// Im Drift steuert die Lenkung den Driftwinkel (ANG je voller Einschlag, Handbremse +HB_ANG), die Bahn selbst biegt mit PATH * turn.
const DRIFT = { GRIP: 10, GRIP_FAST: 6, MIN: 6, PATH: 0.85, ANG: 0.62, HB_ANG: 0.22, K: 3.2, MAXB: 0.95, HB_DEC: 2.6, DRAG: 0.5, SCRUB: 2.4, BOOST_T: 1.0, BOOST: 3.2 };
function vehBlockedAt(v, x, z) {
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  for (const off of [-0.62, 0.62]) {
    const cx = x + fx * -off, cz = z + fz * -off, c = S.collide(cx, v.p[1] + 0.55, cz, 0.6, 0.62);
    if (c && !(c.terr && c.top - v.p[1] < 1.2) && c.top - v.p[1] > 0.5) return true;
  }
  for (const o of VH.values()) if (o !== v && !o.dead && !vT(o).fixed && !fly(o) && Math.hypot(o.p[0] - x, o.p[2] - z) < 2.0 && Math.abs(o.p[1] - v.p[1]) < 1.5) return true;
  return false;
}
function vehDrive(v, t, dt) {
  const T = vT(v), down = c => !chatOpen && locked && keys.has(c);
  const ts = TOUCH.on && !chatOpen && locked && Math.hypot(TOUCH.mx, TOUCH.my) > 0.2; // Touch-Stick: vor/zurück = Gas/Bremse, seitlich = lenken
  const fwd = down('KeyW') || down('ArrowUp') || (ts && TOUCH.my < -0.35), back = down('KeyS') || down('ArrowDown') || (ts && TOUCH.my > 0.35), hb = down('Space');
  const steerIn = ts && Math.abs(TOUCH.mx) > 0.15 ? clamp(-TOUCH.mx * 1.25, -1, 1) : ((down('KeyA') || down('ArrowLeft')) ? 1 : 0) - ((down('KeyD') || down('ArrowRight')) ? 1 : 0);
  // Lenkung mit Tastatur nicht schlagartig: Einschlag baut sich in ~0,2 s auf, zurück zur Mitte schneller
  const sr = (Math.abs(steerIn) < Math.abs(v.str || 0) || steerIn * (v.str || 0) < 0 ? 9 : 5.5) * dt;
  v.str = (v.str || 0) + clamp(steerIn - (v.str || 0), -sr, sr);
  const steer = v.str, oldYaw = v.yaw;
  let fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  const vFold = v.vx * fx + v.vz * fz;
  if (!v.air) {
    let vF = vFold, vL = -v.vx * fz + v.vz * fx;
    if (fwd) vF += (vF < -0.5 ? T.acc * 2.2 : T.acc) * dt;
    else if (back) vF -= (vF > 0.5 ? T.acc * 2.2 : T.acc * 0.7) * dt;
    else vF -= Math.sign(vF) * Math.min(Math.abs(vF), 2.8 * dt);
    if (hb && !v.drift && Math.abs(vF) > DRIFT.MIN && Math.abs(steer) > 0.3 && vF > 0) { v.drift = 1; v.driftT = 0; }
    if (hb) vF -= Math.sign(vF) * Math.min(Math.abs(vF), (v.drift ? DRIFT.HB_DEC : 13) * dt);
    vF -= Math.sin(v.gp || 0) * 9.8 * 0.55 * dt; // bergauf langsamer, bergab schneller
    const boost = (v.boostUntil || 0) > t;
    vF = clamp(vF, -T.rev, T.max * (boost ? 1.2 : 1));
    if (!boost && vF > T.max) vF = Math.max(T.max, vF - 6 * dt);
    const sp = Math.hypot(vF, vL), rev = vF < -0.3, b0 = Math.atan2(vL, rev ? -vF : vF);
    let b1, s1 = sp, yrT;
    if (v.drift) {
      // Bahn biegt mit der Lenkung, das Heck stellt sich auf den Driftwinkel ein (b = Rutschrichtung relativ zur Fahrzeugachse)
      const path = steer * T.turn * DRIFT.PATH * clamp(sp / 7, 0.4, 1);
      const bT = clamp(steer * DRIFT.ANG + (hb ? Math.sign(steer) * DRIFT.HB_ANG : 0), -DRIFT.MAXB, DRIFT.MAXB);
      b1 = clamp(b0 - path * dt, -DRIFT.MAXB, DRIFT.MAXB);
      yrT = path + DRIFT.K * (bT - b1);
      s1 = Math.max(0, sp - (DRIFT.DRAG + DRIFT.SCRUB * Math.abs(b1)) * dt);
      if (fwd) s1 = Math.min(T.max * 1.05, s1 + T.acc * 0.55 * dt); // Gas hält den Drift am Laufen
    } else {
      // normale Fahrt: Reifen drehen die Bewegung schnell zur Fahrzeugachse, Tempo bleibt fast erhalten
      const sf = clamp(Math.abs(vF) / 4, 0, 1) * (1 - 0.35 * clamp((Math.abs(vF) - 10) / 8, 0, 1));
      yrT = steer * T.turn * sf * (vF < 0 ? -1 : 1);
      const grip = lerp(DRIFT.GRIP, DRIFT.GRIP_FAST, clamp((Math.abs(vF) - 12) / 6, 0, 1));
      b1 = b0 * Math.exp(-grip * dt);
      s1 = sp * (1 - 0.03 * Math.abs(b0 - b1));
    }
    v.yr = lerp(v.yr || 0, yrT, Math.min(1, dt * (v.drift ? 14 : 12)));
    vF = (rev ? -1 : 1) * s1 * Math.cos(b1); vL = s1 * Math.sin(b1);
    // Drift endet: Handbremse los und wieder fast gerade, oder zu langsam
    if (v.drift) {
      v.driftT += dt;
      if ((!hb && Math.abs(b1) < 0.14) || s1 < 3.5) {
        if (v.driftT > DRIFT.BOOST_T && s1 > 5) { vF += Math.min(DRIFT.BOOST, v.driftT * 1.2); v.boostUntil = t + 1.4; Snd.boost(); announce('Drift-Boost!', v.driftT.toFixed(1) + ' s gedriftet', 1); achAdd('drifts', 1); }
        v.drift = 0;
      }
    }
    v.vx = fx * vF - fz * vL; v.vz = fz * vF + fx * vL;
    // Federung (nur Optik, geht mit an alle): Nase taucht beim Bremsen ein, Aufbau neigt sich in Kurven nach außen
    const acc = (vF - vFold) / Math.max(dt, 1e-3), lat = vF * v.yr;
    v.lp = lerp(v.lp || 0, clamp(acc * 0.006, -0.07, 0.05), Math.min(1, dt * 6));
    v.lr = lerp(v.lr || 0, clamp(-lat * 0.004 - vL * 0.008, -0.1, 0.1), Math.min(1, dt * 6));
    v.yaw += v.yr * dt;
    v.slipV = vL; v.spd = vF;
  } else {
    v.yaw += steer * 0.6 * dt; v.yr = 0; v.drift = 0; // in der Luft ein wenig drehen
    v.spd = vFold;
  }
  v.steer = lerp(v.steer, v.drift ? clamp(-Math.atan2(v.slipV || 0, Math.max(2, v.spd)) * 0.8, -0.5, 0.5) : steer * 0.45, Math.min(1, dt * 10)); // im Drift: Vorderräder zeigen in Rutschrichtung (Gegenlenken)
  fx = -Math.sin(v.yaw); fz = -Math.cos(v.yaw);
  const ox = v.p[0], oz = v.p[2], vx = v.vx, vz = v.vz;
  // Kollision mit Kästen und anderen Fahrzeugen (zwei Kreise vorne/hinten): an Wänden entlangrutschen statt stehen zu bleiben
  const nx = ox + vx * dt, nz = oz + vz * dt;
  if (vehBlockedAt(v, nx, nz)) {
    const sp0 = Math.hypot(vx, vz);
    if (!vehBlockedAt(v, nx, oz)) { v.p[0] = nx; v.vz *= -0.15; v.vx *= 0.97; }
    else if (!vehBlockedAt(v, ox, nz)) { v.p[2] = nz; v.vx *= -0.15; v.vz *= 0.97; }
    else { v.vx *= -0.2; v.vz *= -0.2; if (vehBlockedAt(v, ox, oz)) v.yaw = oldYaw; }
    const lost = sp0 - Math.hypot(v.vx, v.vz);
    if (lost > 6) { Snd.crash(v.p); me.shake = Math.max(me.shake, clamp(lost / 18, 0.25, 0.6)); }
    v.spd = v.vx * fx + v.vz * fz; v.drift = 0;
  } else { v.p[0] = nx; v.p[2] = nz; }
  // Boden unter den vier Rädern -> Höhe, Nicken, Rollen; über Kuppen abheben
  const fl = vehGround(v, -0.55, -0.75), fr = vehGround(v, 0.55, -0.75), bl = vehGround(v, -0.55, 0.75), br = vehGround(v, 0.55, 0.75);
  const gF = (fl + fr) / 2, gB = (bl + br) / 2, gc = Math.max((gF + gB) / 2, Math.min(fl, fr, bl, br) + 0.05);
  const tp = Math.atan2(gF - gB, 1.5), tr = Math.atan2((fr + br) / 2 - (fl + bl) / 2, 1.1);
  v.gp = tp;
  if (v.air) {
    v.vy -= PLAYER.G * dt; v.p[1] += v.vy * dt;
    v.pitch = lerp(v.pitch, clamp(Math.atan2(v.vy, Math.max(4, Math.hypot(v.vx, v.vz))) * 0.6, -0.6, 0.5), Math.min(1, dt * 3));
    v.roll = lerp(v.roll, 0, Math.min(1, dt * 2));
    if (v.p[1] <= gc) {
      const hard = v.vy < -9;
      if (v.vy < -6) { Snd.crash(v.p); me.shake = Math.max(me.shake, clamp(-v.vy / 20, 0.2, 0.6)); }
      v.p[1] = gc; v.vy = 0; v.air = false; v.vx *= hard ? 0.75 : 0.95; v.vz *= hard ? 0.75 : 0.95; v.spd = v.vx * fx + v.vz * fz;
    }
  } else {
    // Bodenhaftung: Fällt der Boden schneller weg, als das Quad fallen kann (Kuppe, Schanze), hebt es ab
    const prevY = v.p[1], pred = prevY + v.vy * dt - PLAYER.G * dt * dt;
    if (Math.hypot(v.vx, v.vz) > 5 && gc < pred - 0.04) { v.air = true; v.p[1] = pred; }
    else { v.vy = lerp(v.vy, clamp((gc - prevY) / dt, -8, 9), 0.5); v.p[1] = gc; }
    v.pitch = lerp(v.pitch, tp + (v.lp || 0), Math.min(1, dt * 10)); v.roll = lerp(v.roll, tr + (v.lr || 0), Math.min(1, dt * 10));
  }
  // Fußgänger überfahren
  if (Math.abs(v.spd) > 6) for (const p of players.values()) {
    if (p.id === myId || !p.alive || friendly(p.id) || RIDE.has(p.id)) continue;
    if (Math.hypot(p.pos[0] - v.p[0], p.pos[2] - v.p[2]) < 1.9 && Math.abs(p.pos[1] - v.p[1]) < 1.5 && t - (me.ramT[p.id] || 0) > 1) { me.ramT[p.id] = t; send({ t: 'vram', id: p.id }); }
  }
  // Kamera folgt nach einer Weile wieder dem Fahrzeug
  if (t - me.vcamT > 1.2 && Math.abs(v.spd) > 3) me.vcam *= 1 - Math.min(1, dt * 2.5);
}
// ---- Bord-MG (Schütze auf dem Militär-Quad)
function mgTick(t, dt, v) { if (!v.po) return mgTick0(t, dt, v); const o = S.setRigs(crafts().filter(c => c !== v.po)); try { mgTick0(t, dt, v); } finally { S.setRigs(o); } } // der eigene Rumpf fängt keine Kugeln ab
function mgTick0(t, dt, v) {
  me.mgHeat = Math.max(0, (me.mgHeat || 0) - dt * 0.42);
  if (me.mgOver && me.mgHeat < 0.35) me.mgOver = false;
  const T = vT(v), want = mouseDown && !me.mgOver && locked && !chatOpen;
  v.ty = me.yaw; v.tp = T.fixed ? me.pitch : clamp(me.pitch, -0.6, 0.8);
  if (T.fixed) { v.spool = clamp((v.spool || 0) + (want ? 4 : -2) * dt, 0, 1); if (v.spool < 1 && want) return; } // Läufe drehen erst hoch
  if (!want || t < me.nextFire) return;
  const w = WEAPONS[T.w]; me.nextFire = t + 60 / w.rpm; me.fireT = t; me.protUntil = 0;
  me.mgHeat += T.heat || (T.fixed ? 0.0155 : 0.034); if (me.mgHeat >= 1) { me.mgOver = true; Snd.dry(); }
  // Ziel: was unter dem Fadenkreuz liegt (Kamerastrahl), Schuss aus der Mündung dorthin
  const b = basis(me.yaw, me.pitch), e = T.fixed ? cam.p.map((c, i) => c + b.f[i] * 1.9) : cam.p; // vom Bordfenster aus: Zielstrahl beginnt draußen
  const R0 = MAP.flug ? 420 : 200, mh = S.rayBoxes(e[0], e[1], e[2], b.f[0], b.f[1], b.f[2], R0); let L = mh ? mh.t : R0;
  { const g = tgHit(e, b.f, L); if (g) L = g.t; }
  for (const p of players.values()) { if (p.id === myId || !p.alive) continue; const r = S.rayPlayer(e[0], e[1], e[2], b.f[0], b.f[1], b.f[2], p.pos, p.fl & 1); if (r && r.t < L) L = r.t; }
  const tgt = [e[0] + b.f[0] * L, e[1] + b.f[1] * L, e[2] + b.f[2] * L], o = v.k === 'flak' ? M.pt(turretM(v), (v.brl = -(v.brl || 1)) * 0.3, 0, -2.7) : M.pt(turretM(v), 0, 0.03, T.fixed ? -0.98 : -0.62); v.fireT = t;
  let dx = tgt[0] - o[0], dy = tgt[1] - o[1], dz = tgt[2] - o[2]; const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
  const sp = w.spread * (1 + me.mgHeat), an = Math.random() * 6.283, rr = sp * Math.random();
  dx += b.r[0] * Math.cos(an) * rr + b.u[0] * Math.sin(an) * rr; dy += b.u[1] * Math.sin(an) * rr; dz += b.r[2] * Math.cos(an) * rr + b.u[2] * Math.sin(an) * rr;
  const res = traceShot(o, [dx, dy, dz], R0, v.id);
  addTracer(o, res.end); if (res.hit && !res.hit.vid && !res.hit.tid) bloodFx(res.end); else impactFx(res.end, res.mh);
  Snd.shot('lmg', null, false); setFlash(o, t, 0.8);
  me.shake = Math.max(me.shake, 0.06);
  send({ t: 'shot', w: 9, o: o.map(x => Math.round(x * 100) / 100), e: [res.end.map(x => Math.round(x * 100) / 100)], hits: res.hit ? [res.hit] : [] });
}
// Strahl für einen Schuss: Welt, Spieler, Zombies, Fahrzeuge; skipV = eigenes Fahrzeug
function traceShot(o, d, maxT, skipV) {
  const mh = S.rayBoxes(o[0], o[1], o[2], d[0], d[1], d[2], maxT);
  let best = mh ? mh.t : maxT, hit = null;
  for (const p of players.values()) {
    if (p.id === myId || !p.alive) continue;
    const r = S.rayPlayer(o[0], o[1], o[2], d[0], d[1], d[2], p.pos, p.fl & 1);
    if (r && r.t < best) { best = r.t; hit = { id: p.id, z: r.zone }; }
  }
  for (const z of ZB.list.values()) {
    const sc = S.ZTYPES[z.type].s, o2 = [z.pos[0] + (o[0] - z.pos[0]) / sc, z.pos[1] + (o[1] - z.pos[1]) / sc, z.pos[2] + (o[2] - z.pos[2]) / sc];
    const r = S.rayPlayer(o2[0], o2[1], o2[2], d[0], d[1], d[2], z.pos, 0);
    if (r && r.t * sc < best) { best = r.t * sc; hit = { zid: z.id, z: r.zone }; }
  }
  for (const v of VH.values()) {
    if (v.dead || v.id === skipV) continue;
    const tt = S.rayVeh(o[0], o[1], o[2], d[0], d[1], d[2], v);
    if (tt >= 0 && tt < best) { best = tt; hit = { vid: v.id, z: 1 }; }
  }
  if (!hit && luft() && mh && mh.b && mh.b.rig) hit = { vid: mh.b.rig, z: 1 };
  { const g = tgHit(o, d, best); if (g) { best = g.t; hit = { tid: g.i + 1, z: 1 }; } }
  const end = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
  if (hit) hit.p = end.map(x => Math.round(x * 100) / 100);
  return { end, hit, mh: hit ? null : mh, t: best };
}
// ---- Modelle
const VCOL = { quad: [[0.75, 0.16, 0.12], [0.16, 0.36, 0.7], [0.85, 0.62, 0.12], [0.2, 0.5, 0.3]], mquad: [[0.32, 0.36, 0.22]] };
// Bord-Minigun: Säule am Fenster, Gehäuse, sechs Läufe auf drei Ringen, Munitionskasten, Griffe (Maße wie minigun() in tools/v22.py)
function drawMini(v, t) {
  const VM = vehM(v), TM = turretM(v), g = vT(v).gun, dark = [0.2, 0.21, 0.23], met = [0.5, 0.51, 0.53], black = [0.1, 0.1, 0.11];
  const firing = t - (v.fireT || -9) < 0.12;
  if (v.seat[1] !== myId) v.spool = clamp((v.spool || 0) + (firing ? 0.12 : -0.02), 0, 1);
  v.spin = ((v.spin || 0) + (v.spool || 0) * Math.min(0.1, Math.max(0, t - (v.spinT || t))) * 34) % 6.283; v.spinT = t;
  drawPrim(limbM(M.pt(VM, 0, 0, g[2] + 0.18), M.pt(VM, 0, g[1] - 0.16, g[2] + 0.18), 0.055), PRIM.cyl, dark, 0, 14);
  drawPrim(M.box(VM, 0, 0.03, g[2] + 0.18, 0.36, 0.06, 0.3, TMP), PRIM.rbox, dark, 0, 14); drawPrim(M.box(VM, 0, g[1] - 0.13, g[2] + 0.1, 0.16, 0.07, 0.3, TMP), PRIM.rbox, met, 0, 14);
  const R = (x, y, z, sx, sy, sz, c, m) => drawPrim(M.box(TM, x, y, z, sx, sy, sz, TMP), PRIM.rbox, c, 0, m || 14);
  R(0, 0, 0.02, 0.2, 0.2, 0.46, dark); R(v.yaw > 0 ? 0.2 : -0.2, -0.05, 0.08, 0.18, 0.26, 0.3, [0.33, 0.37, 0.22]);
  for (const s of [-1, 1]) { R(s * 0.13, 0.02, 0.32, 0.04, 0.04, 0.14, dark); R(s * 0.13, 0.02, 0.4, 0.04, 0.17, 0.04, black, 33); }
  for (let i = 0; i < 6; i++) { const a = v.spin + i * Math.PI / 3, x = Math.cos(a) * 0.055, y = Math.sin(a) * 0.055; drawPrim(limbM(M.pt(TM, x, y, -0.2), M.pt(TM, x, y, -1.0), 0.018), PRIM.cyl, met, 0, 14); }
  for (const z of [0.24, 0.62, 0.94]) drawPrim(limbM(M.pt(TM, 0, 0, -z), M.pt(TM, 0, 0, -z - 0.05), 0.085), PRIM.cyl, dark, 0, 14);
  if (t - (v.fireT || -9) < 0.035) drawPrim(M.box(TM, 0, 0, -1.08, 0.22, 0.22, 0.34, TMP), PRIM.sph, [1, 0.8, 0.4], 1, 0);
}
function drawVehicle(v, t) {
  if (fly(v)) { drawCraft(v, t); return; }
  if (v.par && v.dead) return;
  if (v.k === 'flak') { drawFlak(v, t); return; }
  if (vT(v).fixed) { drawMini(v, t); return; }
  if (v.dead && (!v.deadT || t - v.deadT > 12)) return; // Wrack bleibt ein paar Sekunden liegen
  const T = vT(v), VM = vehM(v), mil = v.k === 'mquad', burnt = v.dead, col = burnt ? [0.07, 0.065, 0.06] : mil ? VCOL.mquad[0] : VCOL.quad[v.id % VCOL.quad.length];
  const dark = burnt ? [0.05, 0.05, 0.05] : [0.12, 0.12, 0.13], gray = burnt ? [0.1, 0.1, 0.1] : [0.35, 0.36, 0.38];
  const R = (x, y, z, sx, sy, sz, c, m, e) => drawPrim(M.box(VM, x, y, z, sx, sy, sz, TMP), PRIM.rbox, c, e || 0, m);
  R(0, 0.55, 0.05, 0.86, 0.32, 1.9, dark, 33);                                    // Rahmen
  R(0, 0.8, -0.68, 1.22, 0.28, 0.78, col, 14); R(0, 0.82, mil ? 0.6 : 0.66, 1.22, 0.26, 0.84, col, 14); // Kotflügel
  R(0, 0.96, -0.25, 0.56, 0.3, 0.62, col, 14);                                    // Tank/Haube
  R(0, 1.0, mil ? 0.12 : 0.42, 0.46, 0.15, mil ? 0.6 : 1.0, [0.08, 0.08, 0.08], 33); // Sitzbank
  R(0, 0.72, -1.08, 0.9, 0.2, 0.12, dark, 14);                                    // Stoßfänger
  for (const s of [-1, 1]) drawPrim(M.box(VM, s * 0.27, 0.86, -1.06, 0.12, 0.1, 0.06, TMP), PRIM.sph, [1, 0.95, 0.75], 0.9, 0); // Scheinwerfer
  // Lenker
  const st = M.mul(M.mul(VM, M.trans(0, 1.0, -0.42)), M.rotY(v.steer || 0));
  drawPrim(limbM(M.pt(VM, 0, 0.95, -0.38), M.pt(st, 0, 0.24, -0.02), 0.03), PRIM.cyl, dark, 0, 14);
  drawPrim(limbM(M.pt(st, -0.38, 0.25, -0.02), M.pt(st, 0.38, 0.25, -0.02), 0.022), PRIM.cyl, dark, 0, 14);
  // Räder (vorne lenken), drehen sich mit der Geschwindigkeit
  const wr = mil ? 0.37 : 0.34, wz = mil ? [-0.72, 0.9] : [-0.72, 0.74];
  for (const z of wz) for (const s of [-1, 1]) {
    let m = M.mul(VM, M.trans(s * 0.62, wr, z));
    if (z < 0) m = M.mul(m, M.rotY(v.steer || 0));
    m = M.mul(m, M.rotX(-v.wph));
    drawPrim(M.box(M.mul(m, M.rotZ(Math.PI / 2)), 0, 0, 0, wr * 2, 0.27, wr * 2, TMP), PRIM.cyl, [0.09, 0.09, 0.09], 0, 33);
    drawPrim(M.box(M.mul(m, M.rotZ(Math.PI / 2)), 0, s * 0.02, 0, wr * 1.1, 0.29, wr * 1.1, TMP), PRIM.cyl, gray, 0, 14);
    drawPrim(M.box(m, 0, wr * 0.55, 0, 0.29, 0.05, 0.14, TMP), PRIM.rbox, [0.14, 0.14, 0.14], 0, 33); // Profilstollen (zeigt die Drehung)
  }
  if (!mil) { R(0, 1.12, 0.95, 0.9, 0.05, 0.5, gray, 14); return; }                   // Gepäckträger
  // Militär: Plattform mit Geländer und MG auf Drehkranz
  R(0, 0.93, 1.1, 1.18, 0.1, 0.95, [0.24, 0.26, 0.18], 14);
  for (const [x, z] of [[-0.56, 0.68], [0.56, 0.68], [-0.56, 1.52], [0.56, 1.52]]) drawPrim(limbM(M.pt(VM, x, 0.98, z), M.pt(VM, x, 1.55, z), 0.025), PRIM.cyl, dark, 0, 14);
  drawPrim(limbM(M.pt(VM, -0.56, 1.55, 1.52), M.pt(VM, 0.56, 1.55, 1.52), 0.022), PRIM.cyl, dark, 0, 14);
  { const g = T.gun; drawPrim(limbM(M.pt(VM, g[0], 0.98, g[2]), M.pt(VM, g[0], g[1] - 0.08, g[2]), 0.045), PRIM.cyl, dark, 0, 14); }
  const TM = turretM(v), TR = (x, y, z, sx, sy, sz, c, m) => drawPrim(M.box(TM, x, y, z, sx, sy, sz, TMP), PRIM.rbox, c, 0, m);
  TR(0, 0, -0.05, 0.13, 0.15, 0.72, dark, 14); TR(0, 0.02, 0.18, 0.1, 0.12, 0.25, gray, 14);
  drawPrim(limbM(M.pt(TM, 0, 0.03, -0.38), M.pt(TM, 0, 0.03, -0.95), 0.026), PRIM.cyl, dark, 0, 14);
  drawPrim(limbM(M.pt(TM, 0, 0.03, -0.62), M.pt(TM, 0, 0.03, -0.82), 0.04), PRIM.cyl, [0.18, 0.18, 0.2], 0, 14);
  TR(0.13, -0.06, -0.05, 0.12, 0.16, 0.22, [0.3, 0.33, 0.2], 14);                   // Munitionskasten
  TR(0, 0.1, -0.42, 0.62, 0.42, 0.04, [0.3, 0.33, 0.22], 14);                       // Schutzschild
  for (const s of [-1, 1]) drawPrim(limbM(M.pt(TM, s * 0.13, -0.12, 0.33), M.pt(TM, s * 0.13, 0.02, 0.36), 0.025), PRIM.cyl, dark, 0, 33);
  if (t - (v.fireT || -9) < 0.04) drawPrim(M.box(TM, 0, 0.03, -1.0, 0.18, 0.18, 0.3, TMP), PRIM.sph, [1, 0.8, 0.4], 1, 0);
}
// ================================================================ Werkzeug-Slot (Taste T)
/// Minen und Claymores werden vor dem Spieler abgelegt; der Host löst sie aus (oder sie explodieren bei Beschuss).
// Der Raketenwerfer schießt eine echte Rakete (Flugbahn mit leichter Schwerkraft), der Einschlag geht per 'rboom' an den Host.
const GADS = new Map(); let rockets = [], rocketId = 1;
const toolKey = () => S.toolOf(mode, me.lo);
function toolFill() { const k = toolKey(); me.toolN = k ? S.TOOLS[k].count : 0; me.ammo[6] = k === 'rpg' ? 1 : 0; }
function toolCan() { const k = toolKey(); return !!k && (me.toolN > 0 || (k === 'rpg' && me.ammo[6] > 0)); }
function placeGadget(t, k) {
  if (k === 'molotov') return throwMolo(t);
  if (k === 'hook') return fireHook(t);
  if (me.toolN <= 0 || me.veh || t < me.nextFire) return;
  const f = [-Math.sin(me.yaw), -Math.cos(me.yaw)], r2 = v => Math.round(v * 100) / 100;
  let x = me.p[0] + f[0] * 1.1, z = me.p[2] + f[1] * 1.1;
  if (S.collide(x, me.p[1] + 0.4, z, 0.4, 0.15)) { x = me.p[0] + f[0] * 0.4; z = me.p[2] + f[1] * 0.4; }
  const y = S.groundAt(x, me.p[1] + 0.6, z);
  me.toolN--; me.nextFire = t + 0.7; me.throwT = t; me.protUntil = 0;
  send({ t: 'gad', p: [r2(x), r2(y), r2(z)], yaw: Math.round(me.yaw * 1000) / 1000 });
  Snd.place(null);
  if (me.toolN <= 0) me.autoBack = t + 0.5;
}
function fireRocket(t, w) {
  me.ammo[6] = 0; me.toolN = Math.max(0, me.toolN - 1);
  me.nextFire = t + 60 / w.rpm; me.fireT = t; fx.vmFlash = t; me.protUntil = 0;
  const eye = eyePos(), b = lookBasis(), sp = me.spreadNow;
  let d = [b.f[0] + rnd(-sp, sp), b.f[1] + rnd(-sp, sp), b.f[2] + rnd(-sp, sp)]; const l = Math.hypot(d[0], d[1], d[2]); d = d.map(c => c / l);
  let o = [eye[0] + b.f[0] * 0.5 + b.r[0] * 0.12, eye[1] + b.f[1] * 0.5 - 0.06, eye[2] + b.f[2] * 0.5 + b.r[2] * 0.12];
  if (S.pointSolid(o[0], o[1], o[2], 0.1)) o = eye.slice();
  const r2 = v => Math.round(v * 100) / 100, V = d.map(c => r2(c * S.GAD.rocket.speed)), id = rocketId++;
  o = o.map(r2);
  rockets.push({ id, p: o.slice(), v: V.slice(), mine: true, t0: t, owner: myId });
  send({ t: 'shot', w: 6, o, e: [], hits: [], a: { id, v: V } });
  Snd.rocket(o); setFlash(o, t, 3); me.shake = Math.max(me.shake, 0.4);
  me.pitch = clamp(me.pitch + 0.05, -1.55, 1.55); me.recoilAcc += 0.05;
  // Rückstrahl nach hinten
  for (let i = 0; i < 10; i++) parts.push({ p: [eye[0] - b.f[0] * 0.8, eye[1] - 0.1, eye[2] - b.f[2] * 0.8], v: [-b.f[0] * rnd(3, 7) + rnd(-1, 1), rnd(0, 1.2), -b.f[2] * rnd(3, 7) + rnd(-1, 1)], life: rnd(0.6, 1.2), max: 1.2, s0: 0.3, s1: 1.4, c: [0.6, 0.58, 0.55], a: 0.45, soft: 0.4, g: -0.3 });
}
function stepRockets(t, dt) {
  const G = S.GAD.rocket;
  for (let i = rockets.length - 1; i >= 0; i--) {
    const R = rockets[i];
    R.v[1] -= G.g * dt;
    const sp = Math.hypot(R.v[0], R.v[1], R.v[2]), d = R.v.map(c => c / sp), L = sp * dt;
    let best = L, hit = false;
    const mh = S.rayBoxes(R.p[0], R.p[1], R.p[2], d[0], d[1], d[2], L); if (mh) { best = mh.t; hit = true; }
    if (t - R.t0 > 0.05) {
      for (const p of players.values()) {
        if (!p.alive || p.id === R.owner) continue;
        const r = S.rayPlayer(R.p[0], R.p[1], R.p[2], d[0], d[1], d[2], p.pos, p.fl & 1); if (r && r.t < best) { best = r.t; hit = true; }
      }
      if (R.owner !== myId && me.alive) { const r = S.rayPlayer(R.p[0], R.p[1], R.p[2], d[0], d[1], d[2], me.p, me.crouch ? 1 : 0); if (r && r.t < best) { best = r.t; hit = true; } }
      { const g = tgHit(R.p, d, best); if (g) { best = g.t; hit = true; } }
      for (const v of VH.values()) { if (v.dead) continue; const tt = S.rayVeh(R.p[0], R.p[1], R.p[2], d[0], d[1], d[2], v); if (tt >= 0 && tt < best) { best = tt; hit = true; } }
      for (const z of ZB.list.values()) if (Math.hypot(z.pos[0] - R.p[0], z.pos[2] - R.p[2]) < 1 + L && R.p[1] > z.pos[1] - 0.3 && R.p[1] < z.pos[1] + 2) { best = 0; hit = true; }
    }
    R.p = [R.p[0] + d[0] * best, R.p[1] + d[1] * best, R.p[2] + d[2] * best];
    if (Math.random() < dt * 60) parts.push({ p: R.p.slice(), v: [rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3)], life: rnd(0.8, 1.5), max: 1.5, s0: 0.15, s1: 0.8, c: [0.7, 0.68, 0.64], a: 0.4, soft: 0.4, g: -0.2 });
    if (hit || t - R.t0 > 6) {
      if (R.mine && hit) send({ t: 'rboom', a: R.id, p: R.p.map(c => Math.round(c * 100) / 100) });
      rockets.splice(i, 1);
    }
  }
}
function drawRockets(t) {
  for (const R of rockets) {
    const sp = Math.hypot(R.v[0], R.v[1], R.v[2]), d = R.v.map(c => c / sp);
    const a = [R.p[0] - d[0] * 0.55, R.p[1] - d[1] * 0.55, R.p[2] - d[2] * 0.55];
    drawPrim(limbM(a, R.p, 0.045), PRIM.cyl, [0.3, 0.34, 0.22], 0, 14);
    drawPrim(limbM(R.p, [R.p[0] + d[0] * 0.18, R.p[1] + d[1] * 0.18, R.p[2] + d[2] * 0.18], 0.06), PRIM.tcyl, [0.25, 0.27, 0.2], 0, 14);
    drawPrim(M.box(M.trans(a[0] - d[0] * 0.1, a[1] - d[1] * 0.1, a[2] - d[2] * 0.1), 0, 0, 0, 0.22 + Math.random() * 0.1, 0.22, 0.22, TMP), PRIM.sph, [1, 0.75, 0.35], 1, 0);
  }
}
// Abgelegte Werkzeuge
function drawGads(t) {
  const mT = myTeam();
  for (const g of GADS.values()) {
    if (Math.hypot(g.p[0] - cam.p[0], g.p[2] - cam.p[2]) > 120) continue;
    const m = M.mul(M.trans(g.p[0], g.p[1], g.p[2]), M.rotY(g.yaw)), own = g.owner === myId || (teamMode() && g.team === mT);
    if (g.k === 'mine') {
      drawPrim(M.box(m, 0, 0.04, 0, 0.36, 0.08, 0.36, TMP), PRIM.cyl, [0.25, 0.28, 0.2], 0, 14);
      drawPrim(M.box(m, 0, 0.09, 0, 0.12, 0.04, 0.12, TMP), PRIM.cyl, [0.15, 0.15, 0.15], 0, 14);
      const on = (t * 1.5 + g.id * 0.3) % 1 < 0.15;
      drawPrim(M.box(m, 0.1, 0.09, 0, 0.03, 0.03, 0.03, TMP), PRIM.sph, own ? [0.2, 1, 0.3] : [1, 0.15, 0.1], on ? 1 : 0.2, 0);
    } else if (g.k === 'sensor' || g.k === 'shield') drawTools(t, g, m, own);
    else if (g.k === 'claymore') {
      drawPrim(M.box(m, 0, 0.18, 0, 0.24, 0.13, 0.05, TMP), PRIM.rbox, [0.3, 0.33, 0.22], 0, 14);
      for (const s of [-1, 1]) drawPrim(limbM(M.pt(m, s * 0.08, 0.12, 0.01), M.pt(m, s * 0.11, 0, 0.05), 0.008), PRIM.cyl, [0.15, 0.15, 0.15], 0, 14);
      const armed = t - g.t0 > 1.5;
      if (armed) { // Stolperlaser fächerförmig nach vorne
        const L = S.GAD.claymore.r;
        for (const a of [-0.45, 0.45]) {
          const e = M.pt(m, Math.sin(a) * L, 0.2, -Math.cos(a) * L), o = M.pt(m, 0, 0.2, -0.03);
          const h = S.rayBoxes(o[0], o[1], o[2], e[0] - o[0], e[1] - o[1], e[2] - o[2], 1);
          const k = h ? h.t : 1;
          drawPrim(limbM(o, [o[0] + (e[0] - o[0]) * k, o[1] + (e[1] - o[1]) * k, o[2] + (e[2] - o[2]) * k], 0.0035), PRIM.cyl, own ? [0.2, 1, 0.3] : [1, 0.1, 0.06], 1, 0);
        }
      }
    }
  }
}
// ================================================================ V-22 Osprey: fliegen, mitfliegen, Cockpit
// Flugphysik steht in shared.js (flyStep). Der Pilot rechnet sie hier und schickt die Lage mit 's' (vh); ohne Piloten fliegt der Host weiter.
// Wer im Laderaum steht, wird in einem waagerechten Abbild des Ospreys bewegt (me.ab = { v, l }) und danach mit dessen Lage in die Welt gesetzt.
const FLG = { m: null, tr: new Map(), tg: [], chase: false, hintT: 0 };
const fly = v => !!vT(v).fly;
const crafts = () => { const l = []; for (const v of VH.values()) if (fly(v)) l.push(v); return l; };
const craftOf = v => !v ? null : fly(v) ? v : v.par ? v.po : null;
const myCraft = () => me.alive ? craftOf(myVeh()) || (me.ab && VH.get(me.ab.v)) || null : null;
const flying = () => { const v = myVeh(); return !!v && fly(v) && me.veh.s === 0; };
function wrapA(d) { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
// Richtung w aus dem aufrechten Blickraum in den geneigten Osprey drehen (nur Nicken und Rollen, Drehung bleibt)
function tiltDir(v, w) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw), x = c * w[0] - s * w[2], y = w[1], z = s * w[0] + c * w[2], R = S.rigRot(v); return [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z]; }
function tiltBasis(v, b) { return { f: tiltDir(v, b.f), r: tiltDir(v, b.r), u: tiltDir(v, b.u) }; }
function lookBasis() { const b = basis(me.yaw, me.pitch), v = me.ab && !me.veh ? VH.get(me.ab.v) : null; return v ? tiltBasis(v, b) : b; }
function gunFollow(g) { const q = S.OSPREY.gun[g.gi], o = g.po; g.p = S.vehMat(o, q[0], q[1], q[2]); g.yaw = o.yaw + q[3]; g.dead = o.dead; }
function craftState(v, t) { return { t, p: v.p.slice(), yaw: v.yaw, pitch: v.pitch, roll: v.roll, ty: v.ty, tp: v.tp, spd: v.spd, x: [v.tilt, (v.plane ? 1 : 0) | (v.gnd ? 2 : 0), v.rpm, v.vel[0], v.vel[1], v.vel[2], v.thr] }; }
function craftInterp(v, t, dt) {
  const s = v.snaps, rt = t - NETSTAT.interp;
  if (!v.local && s.length) {
    while (s.length > 2 && s[1].t <= rt) s.shift();
    const a = s[0], b = s[1] || s[0], span = b.t - a.t, k = span > 1e-4 ? clamp((rt - a.t) / span, 0, 1.6) : 1, L = (x, y) => x + (y - x) * k;
    v.p = [L(a.p[0], b.p[0]), L(a.p[1], b.p[1]), L(a.p[2], b.p[2])]; v.yaw = a.yaw + wrapA(b.yaw - a.yaw) * k; v.pitch = L(a.pitch, b.pitch); v.roll = L(a.roll, b.roll); v.spd = b.spd;
    if (a.x && b.x) { v.tilt = clamp(L(a.x[0], b.x[0]), 0, 1); v.plane = b.x[1] & 1; v.gnd = b.x[1] & 2 ? 1 : 0; v.rpm = b.x[2]; v.vel = [b.x[3], b.x[4], b.x[5]]; v.thr = b.x[6]; }
  }
  for (const g of VH.values()) if (g.po === v) gunFollow(g);
  if (v.dead) { Snd.rotor(v.id, v.p, 0, 0); if (v.deadT && t - v.deadT < 14 && Math.random() < dt * 30) parts.push({ p: [v.p[0] + rnd(-2, 2), v.p[1] + rnd(0, 1.5), v.p[2] + rnd(-4, 4)], v: [rnd(-0.4, 0.4), rnd(1.5, 3.5), rnd(-0.4, 0.4)], life: rnd(2, 4), max: 4, s0: 1, s1: 4, c: [0.12, 0.11, 0.1], a: 0.6, soft: 0.3, g: -0.3 }); return; }
  v.seat.forEach((id, i) => { if (id) RIDE.set(id, { v, s: i }); });
  v.rot = ((v.rot || 0) + v.rpm * 23 * dt) % 6.2832;
  Snd.rotor(v.id, v.p, v.rpm, v.tilt || 0);
  // Abwind: Staub (über Wasser Gischt) unter den Rotoren, solange sie senkrecht stehen
  if (v.rpm > 0.5 && v.tilt < 0.5 && Math.hypot(v.p[0] - cam.p[0], v.p[2] - cam.p[2]) < 130) {
    if (t > (v.agT || 0)) { v.agT = t + 0.15; v.gr = S.flyGround(v.p[0], v.p[1] + 0.4, v.p[2]); }
    const h = v.gr ? v.p[1] - v.gr.y : 99, k = clamp(1 - h / 14, 0, 1) * (v.gnd ? 0.55 : 1);
    if (Math.random() < dt * 45 * k) { const a = Math.random() * 6.283, sd = Math.random() < 0.5 ? 7.1 : -7.1, q = S.vehMat(v, sd, 0, 0), r = rnd(2, 5); parts.push({ p: [q[0] + Math.cos(a) * r, v.gr.y + 0.25, q[2] + Math.sin(a) * r], v: [Math.cos(a) * rnd(5, 10), rnd(0.2, 1.4), Math.sin(a) * rnd(5, 10)], life: rnd(0.7, 1.4), max: 1.4, s0: 0.5, s1: rnd(1.8, 3), c: v.gr.sea ? [0.85, 0.92, 0.95] : [0.66, 0.6, 0.48], a: 0.28, soft: 0.5, g: -0.3 }); }
  }
}
// ---- Pilot
function flyInput() {
  const down = c => !chatOpen && locked && keys.has(c), dz = x => Math.abs(x) < 0.14 ? 0 : (x - Math.sign(x) * 0.14) / 0.86, ax = (a, b) => (down(a) ? 1 : 0) - (down(b) ? 1 : 0), on = TOUCH.on && !chatOpen && locked;
  return { on: 1, fwd: clamp(ax('KeyW', 'KeyS') + ax('ArrowUp', 'ArrowDown') + (on ? dz(-TOUCH.my) : 0), -1, 1), turn: clamp(ax('KeyA', 'KeyD') - (on ? dz(TOUCH.mx) : 0), -1, 1), side: ax('ArrowRight', 'ArrowLeft'), up: clamp(ax('Space', 'KeyC') - (down('ControlLeft') ? 1 : 0), -1, 1) };
}
function flyDrive(v, t, dt) {
  const wasG = v.gnd, wasV = v.vel ? v.vel[1] : 0, hurt = S.flyStep(v, flyInput(), dt);
  for (const g of VH.values()) if (g.po === v) gunFollow(g);
  if (hurt > 0) { send({ t: 'vhurt', d: Math.round(hurt) }); Snd.crash(v.p); me.shake = Math.max(me.shake, clamp(hurt / 400, 0.3, 1.1)); announce(hurt > 400 ? 'Schwerer Aufprall!' : 'Berührung!', 'Schaden am Osprey', 1.4); }
  if (!wasG && v.gnd) { me.shake = Math.max(me.shake, clamp(-wasV / 9, 0.05, 0.3)); Snd.place(null); }
  if (v.edge && !v.edgeW) announce(luft() ? 'Rand des Einsatzgebiets' : 'Rand des Übungsgebiets', v.tilt > 0.4 ? 'Der Osprey dreht von selbst um' : '', 1.8);
  v.edgeW = v.edge;
}
function flyTilt() {
  const v = myVeh(); if (!flying()) return;
  if (v.gnd) { announce('Erst abheben', TOUCH.on ? '„Steigen“ gedrückt halten' : 'Leertaste halten', 1.5); return; }
  if (!v.plane && v.agl < 5) { announce('Zu niedrig', 'Rotoren erst ab 5 m Höhe kippen', 1.5); return; }
  v.plane = v.plane ? 0 : 1; Snd.door(); announce(v.plane ? 'Flugzeugmodus' : 'Schwebemodus', v.plane ? 'Rotoren kippen nach vorne' : 'Rotoren richten sich auf – der Osprey bremst ab', 1.6);
}
const craftSeats = v => { const g = [...VH.values()].filter(q => q.po === v); return [[v, 0], [g[0], 1], [g[1], 1], [v, 1]]; }; // Reihenfolge der Platz-Taste: Pilot, Minigun links, rechts, Kopilot
function craftSwitch() {
  const c = craftOf(myVeh()), L = craftSeats(c), i = L.findIndex(([v, s]) => me.veh.id === v.id && me.veh.s === s);
  for (let k = 1; k < 4; k++) { const [v, s] = L[(i + k) % 4]; if (seatFree(v, s)) { send({ t: 'vswitch', id: v.id, s }); return; } }
  announce('Alle Plätze besetzt', '', 1);
}
const SEATN = (v, s) => fly(v) ? (s ? 'Kopilot' : 'Pilot') : v.par ? 'Minigun ' + (v.gi ? 'rechts' : 'links') : vT(v).n;
// ---- im Laderaum stehen und gehen
function moveMe(t, dt) {
  if (me.veh) { const c0 = craftOf(myVeh()), y0 = c0 && c0.ry !== undefined ? c0.ry : null; if (c0 && y0 !== null && !flying()) me.yaw += wrapA(c0.yaw - y0); vehMove(t, dt); if (c0) c0.ry = c0.yaw; if (me.veh) return; }
  let v = me.ab ? VH.get(me.ab.v) : null; if (v && v.dead) v = null; if (!v) me.ab = null;
  if (!v) for (const c of crafts()) {
    if (c.dead || Math.abs(c.p[0] - me.p[0]) > 14 || Math.abs(c.p[2] - me.p[2]) > 14) continue;
    const l = S.rigLocal(c, me.p); if (!S.rigInside(l)) continue;
    me.ab = { v: c.id, l, yaw: c.yaw }; me.v[0] -= c.vel[0]; me.v[1] = Math.max(-4, me.v[1] - c.vel[1]); me.v[2] -= c.vel[2]; v = c; break;
  }
  if (!v) { walkMe(t, dt); airMe(t, dt); return; }
  const dy = wrapA(v.yaw - me.ab.yaw), c = Math.cos(dy), s = Math.sin(dy), vx = me.v[0], pi = v.pitch, ro = v.roll, vo = clamp(me.visY - me.p[1], -1, 1);
  me.yaw += dy; me.v[0] = vx * c + me.v[2] * s; me.v[2] = -vx * s + me.v[2] * c; me.ab.yaw = v.yaw; me.chute = false;
  v.pitch = v.roll = 0; me.p = S.vehMat(v, me.ab.l[0], me.ab.l[1], me.ab.l[2]); me.visY = me.p[1] + vo;
  walkMe(t, dt);
  const l = S.rigLocal(v, me.p), v2 = me.visY - me.p[1]; v.pitch = pi; v.roll = ro;
  me.p = S.vehMat(v, l[0], l[1], l[2]); me.visY = me.p[1] + v2; me.ab.vo = v2;
  if (S.rigInside(l)) me.ab.l = l; else { me.ab = null; for (let i = 0; i < 3; i++) me.v[i] += v.vel[i]; }
}
// Fallschirm nach dem Absprung, Schwimmen in der Bucht, Kartenrand
function airMe(t, dt) {
  if (!MAP.flug) return;
  if (me.onGround) me.chute = false;
  else if (me.v[1] < -12 && !me.chute) { me.chute = true; Snd.slide(null, 0.6); announce('Fallschirm', 'Laufrichtung steuert', 1.6); }
  if (me.chute) { me.v[1] = Math.max(me.v[1], me.v[1] < -7 ? me.v[1] + 40 * dt : -6); const w = lookBasis(), f = flyInput(), d = Math.exp(-dt * 0.9); me.v[0] = me.v[0] * d + (w.f[0] * f.fwd - w.r[0] * f.turn) * 7 * dt; me.v[2] = me.v[2] * d + (w.f[2] * f.fwd - w.r[2] * f.turn) * 7 * dt; }
  const sea = MAP.flug.sea - 1.05; if (me.p[1] < sea) { me.p[1] = sea; me.v[1] = Math.max(0, me.v[1]); me.onGround = true; me.chute = false; me.visY = lerp(me.visY, sea, 0.2); const k = Math.exp(-dt * 4); me.v[0] *= k; me.v[2] *= k; }
  for (const [i, h] of [[0, MAP.HX], [2, MAP.HZ]]) if (Math.abs(me.p[i]) > h - 0.6) { me.p[i] -= Math.sign(me.p[i]) * Math.min(Math.abs(me.p[i]) - h + 0.6, 12 * dt); if (me.v[i] * me.p[i] > 0) me.v[i] = 0; }
}
// ---- Kamera: aus dem Cockpit (kippt mit dem Osprey) oder Außenansicht (Taste V)
function craftCam(v) {
  const pilot = me.veh.s === 0, ly = pilot ? me.vcam : wrapA(me.yaw - v.yaw), sp = vT(v).seat[me.veh.s];
  if (FLG.chase) {
    const yaw = v.yaw + ly, pitch = clamp(me.pitch - 0.12, -1.2, 0.5), b = basis(yaw, pitch), tg = [v.p[0], v.p[1] + 4.2, v.p[2]], o = S.setRigs([]), h = S.rayBoxes(tg[0], tg[1], tg[2], -b.f[0], -b.f[1], -b.f[2], 24); S.setRigs(o);
    const d = h ? Math.max(3, h.t - 0.4) : 24; return { eye: [tg[0] - b.f[0] * d, tg[1] - b.f[1] * d, tg[2] - b.f[2] * d], yaw, pitch };
  }
  return { eye: S.vehMat(v, sp[0], 2.17, sp[2] - 0.12), yaw: v.yaw + ly, pitch: me.pitch, b: tiltBasis(v, basis(v.yaw + ly, me.pitch)) };
}
// ---- Modelle: Teile aus models.json als eigene Netze, damit sie sich frei bewegen lassen
const MESH = new Map();
function meshOf(key) {
  if (MESH.has(key)) return MESH.get(key);
  const e = MD.ok && MD.json.city[key]; if (!e) return null;
  const d = new Float32Array(e.r[1] * 11); writeProp(d, 0, { m: key, x: 0, y: 0, z: 0, ry: 0, org: true }, true);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
  const q = { buf, e }; MESH.set(key, q); return q;
}
function drawModel(q, list, shade) { // list: [[Matrix, erster Vertex, Anzahl], …]
  gl.bindBuffer(gl.ARRAY_BUFFER, q.buf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0);
  const W = curProg === PW;
  if (W) {
    if (curEmis !== 0) { gl.uniform1f(PW.u.uEmis, 0); curEmis = 0; } if (curAlpha !== 1) { gl.uniform1f(PW.u.uAlpha, 1); curAlpha = 1; }
    if (shade) gl.uniform1f(PW.u.uShade, shade);
    gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 44, 36);
  }
  for (const [m, a, n] of list) { gl.uniformMatrix4fv(curProg.u.uM, false, m); gl.drawArrays(gl.TRIANGLES, a, n); }
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  if (W) { if (shade) gl.uniform1f(PW.u.uShade, 1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3); }
}
const around = (m, p, r) => M.mul(M.mul(m, M.trans(p[0], p[1], p[2])), M.mul(r, M.trans(-p[0], -p[1], -p[2])));
function drawCraft(v, t) {
  const q = meshOf('bf:V22'); if (!q || (v.dead && (!v.deadT || t - v.deadT > 9))) return;
  const T = q.e.teile, D = q.e.dreh, r0 = q.e.r[0], m = M.mul(vehM(v), M.rotY(Math.PI)), L = [], add = (k, mm) => L.push([mm || m, T[k][0] - r0, T[k][1]]), tl = smooth(v.tilt || 0);
  add('rumpf'); add('rampe'); if (v.gnd || (v.agl !== undefined && v.local ? v.agl : 9) < 9 || (v.gr && v.p[1] - v.gr.y < 9) || v.tilt < 0.5) add('fahrwerk');
  for (const s of ['l', 'r']) {
    for (const k of ['klappe_innen_', 'klappe_aussen_']) add(k + s, tl > 0.01 ? around(m, D[k + s].p, M.rotX(-0.55 * tl)) : m); // Landeklappen fahren im Flugzeugmodus ein
    const g = around(m, D['gondel_' + s].p, M.rotX(tl * Math.PI / 2)); add('gondel_' + s, g); add('rotor_' + s, around(g, D['rotor_' + s].p, M.rotY((s === 'l' ? 1 : -1) * (v.rot || 0))));
  }
  drawModel(q, L, v.dead ? 0.22 : 0);
}
// ---- Anzeigen im Cockpit: drei Bildschirme je Sitz (Horizont, Rotoren, Karte) als eine Textur, rund 15-mal pro Sekunde neu gezeichnet
const PSC = program('attribute vec3 aPos; attribute vec2 aUV; uniform mat4 uVP, uM; varying vec2 v; void main(){ v = aUV; gl_Position = uVP * uM * vec4(aPos, 1.0); }', PREC + 'varying vec2 v; uniform sampler2D uT; void main(){ gl_FragColor = vec4(texture2D(uT, v).rgb * 1.15, 1.0); }', ['aPos', 'aUV']);
const SCR = { cv: null, tex: null, buf: null, n: 0, at: 0, map: '' };
function scrInit() {
  SCR.cv = document.createElement('canvas'); SCR.cv.width = 768; SCR.cv.height = 288; SCR.tex = gl.createTexture(); SCR.buf = gl.createBuffer();
  const d = [], fx = z => (z + 0.66) * 0.12 / 0.51 + 0.026; // Pultfläche wie cockpit() in tools/v22.py
  const quad = (x0, x1, k) => { const P = (x, z, u, w) => d.push(x, z + 1.98, fx(z) - 6.9, (k + u) / 3, w), a = [x0, -0.51], b = [x1, -0.22]; P(a[0], a[1], 0, 1); P(b[0], a[1], 1, 1); P(b[0], b[1], 1, 0); P(a[0], a[1], 0, 1); P(b[0], b[1], 1, 0); P(a[0], b[1], 0, 0); };
  for (const s of [1, -1]) { const R = (a, b, k) => quad(Math.min(s * a, s * b), Math.max(s * a, s * b), k); R(0.42, 0.68, 0); R(0.74, 1.0, 1); R(0.10, 0.36, 2); }
  SCR.n = d.length / 5; gl.bindBuffer(gl.ARRAY_BUFFER, SCR.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
}
function scrPaint(v, t) {
  const g = SCR.cv.getContext('2d'), G = '#7dff9a', DIM = '#2f6b46', AMB = '#ffb52e', TX = (s, x, y, f, c, al) => { g.font = 'bold ' + f + 'px system-ui, sans-serif'; g.fillStyle = c || G; g.textAlign = al || 'center'; g.fillText(s, x, y); };
  g.setTransform(1, 0, 0, 1, 0, 0); g.textBaseline = 'middle'; g.fillStyle = '#04100a'; g.fillRect(0, 0, 768, 288);
  const spd = Math.round(Math.hypot(v.vel[0], v.vel[2]) * 3.6), alt = Math.round(v.agl !== undefined && v.local ? v.agl : v.gr ? Math.max(0, v.p[1] - v.gr.y) : v.p[1]), vs = v.vel[1];
  // 1: Horizont, links Tempo, rechts Höhe über Grund, unten Steigrate
  g.save(); g.beginPath(); g.rect(0, 0, 256, 288); g.clip(); g.translate(128, 132); g.rotate(v.roll); g.translate(0, v.pitch * 260);
  g.fillStyle = '#2a78c8'; g.fillRect(-300, -500, 600, 500); g.fillStyle = '#8a5a2c'; g.fillRect(-300, 0, 600, 500); g.fillStyle = '#fff'; g.fillRect(-300, -2, 600, 4);
  for (const a of [-2, -1, 1, 2]) { g.fillRect(-26, -a * 45 - 1, 52, 3); } g.restore();
  g.strokeStyle = '#ffe14a'; g.lineWidth = 6; g.beginPath(); g.moveTo(70, 132); g.lineTo(106, 132); g.lineTo(114, 144); g.moveTo(186, 132); g.lineTo(150, 132); g.lineTo(142, 144); g.stroke(); g.fillStyle = '#ffe14a'; g.fillRect(125, 129, 6, 6);
  g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(0, 104, 66, 56); g.fillRect(190, 104, 66, 56); g.fillRect(0, 236, 256, 52); g.fillRect(0, 0, 256, 34);
  TX(spd, 33, 126, 32, '#fff'); TX('km/h', 33, 150, 13, '#bbb'); TX(alt, 223, 126, 32, alt < 8 && !v.gnd ? AMB : '#fff'); TX('m', 223, 150, 13, '#bbb');
  TX((vs >= 0 ? '▲ ' : '▼ ') + Math.abs(vs).toFixed(1) + ' m/s', 128, 262, 26, vs < -6 ? '#ff5a4a' : '#fff'); const hd = Math.round(((-v.yaw * 180 / Math.PI) % 360 + 360) % 360); TX(String(hd).padStart(3, '0') + '°', 128, 18, 24, '#fff');
  // 2: Gondeln von der Seite, Drehzahl, Zustand
  g.save(); g.translate(256, 0); g.beginPath(); g.rect(0, 0, 256, 288); g.clip();
  TX(v.gnd ? 'AM BODEN' : v.tilt > 0.97 ? 'FLUGZEUG' : v.tilt < 0.03 ? 'SCHWEBEN' : 'ÜBERGANG', 128, 24, 28, v.tilt > 0.03 && v.tilt < 0.97 ? AMB : G);
  g.strokeStyle = DIM; g.lineWidth = 4; g.beginPath(); g.arc(70, 160, 84, -Math.PI / 2, 0); g.stroke(); for (let i = 0; i <= 6; i++) { const a = -i * Math.PI / 12; g.beginPath(); g.moveTo(70 + Math.cos(a) * 76, 160 + Math.sin(a) * 76); g.lineTo(70 + Math.cos(a) * 92, 160 + Math.sin(a) * 92); g.stroke(); }
  const ta = -(1 - smooth(v.tilt || 0)) * Math.PI / 2; g.save(); g.translate(70, 160); g.rotate(ta); g.fillStyle = G; g.fillRect(-16, -9, 78, 18); g.fillRect(64, -40, 6, 80); g.restore(); g.fillStyle = DIM; g.fillRect(20, 168, 100, 8); TX(Math.round(90 - smooth(v.tilt || 0) * 90) + '°', 70, 200, 26);
  const bar = (x, k, n, c) => { g.strokeStyle = DIM; g.lineWidth = 3; g.strokeRect(x, 56, 30, 130); g.fillStyle = c; g.fillRect(x + 3, 183 - 124 * k, 24, 124 * k); TX(n, x + 15, 202, 16); };
  bar(180, v.rpm, 'RPM', v.rpm > 0.95 ? G : AMB); const hp = clamp(v.hp / 100, 0, 1); bar(220, hp, 'HP', hp > 0.5 ? G : hp > 0.25 ? AMB : '#ff5a4a');
  const fm = FLG.m, on = fm && fm[7] === v.id ? fm[2] : 0; TX('TRUPP', 20, 240, 18, DIM, 'left'); for (let i = 0; i < 6; i++) { g.fillStyle = i < on ? G : '#173323'; g.fillRect(100 + i * 24, 230, 18, 20); }
  TX(v.gnd || v.tilt < 0.5 ? 'FAHRWERK UNTEN' : 'FAHRWERK OBEN', 128, 270, 18, v.gnd || v.tilt < 0.5 ? G : DIM); g.restore();
  // 3: Karte, Flugrichtung oben
  if (!RAD.img || RAD.map !== mapId) radarBuild();
  const sc = 0.85; g.save(); g.beginPath(); g.rect(512, 0, 256, 288); g.clip(); g.fillStyle = '#16324a'; g.fillRect(512, 0, 256, 288); g.translate(640, 170); g.rotate(v.yaw); g.scale(sc / RAD.ppm, sc / RAD.ppm); g.drawImage(RAD.img, -(v.p[0] + MAP.HX) * RAD.ppm, -(v.p[2] + MAP.HZ) * RAD.ppm); g.restore();
  g.save(); g.beginPath(); g.rect(512, 0, 256, 288); g.clip(); const cs = Math.cos(v.yaw), sn = Math.sin(v.yaw), to = (x, z) => { const a = (x - v.p[0]) * sc, b = (z - v.p[2]) * sc; return [640 + a * cs - b * sn, 170 + a * sn + b * cs]; };
  for (const T of FLG.tg) if (T.hp > 0) { const q = to(T.p[0], T.p[2]); g.fillStyle = '#ff5a4a'; g.fillRect(q[0] - 3, q[1] - 3, 6, 6); }
  const go = flugGoal(); if (MAP.flug) MAP.flug.lz.forEach((Z, i) => { const q = to(Z.p[0], Z.p[2]), A = go && go.i === i, x = clamp(q[0], 528, 752), y = clamp(q[1], 18, 270); if (!A && (x !== q[0] || y !== q[1])) return; if (A) { g.strokeStyle = AMB; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(640, 170); g.lineTo(x, y); g.stroke(); g.setLineDash([]); } g.fillStyle = A ? AMB : '#dfe'; g.beginPath(); g.arc(x, y, 13, 0, 6.3); g.fill(); TX(Z.k, x, y + 1, 18, '#000'); });
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(640, 156); g.lineTo(650, 182); g.lineTo(640, 176); g.lineTo(630, 182); g.closePath(); g.fill();
  if (go) { g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(512, 0, 256, 30); TX(go.Z.n + '  ' + Math.round(Math.hypot(go.Z.p[0] - v.p[0], go.Z.p[2] - v.p[2])) + ' m', 640, 16, 20, AMB); } g.restore();
  g.fillStyle = '#04100a'; g.fillRect(254, 0, 4, 288); g.fillRect(510, 0, 4, 288);
}
function drawScreens(v, t, vp) {
  if (v.dead) return; const e = S.vehMat(v, 0, 1.6, -6.8); if (Math.hypot(e[0] - cam.p[0], e[1] - cam.p[1], e[2] - cam.p[2]) > 7) return;
  if (!SCR.cv) scrInit();
  gl.activeTexture(gl.TEXTURE0); const old = gl.getParameter(gl.TEXTURE_BINDING_2D); gl.bindTexture(gl.TEXTURE_2D, SCR.tex);
  if (t >= SCR.at || SCR.v !== v.id) { SCR.at = t + 1 / 15; SCR.v = v.id; scrPaint(v, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, SCR.cv); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }
  gl.useProgram(PSC.p); gl.uniformMatrix4fv(PSC.u.uVP, false, vp); gl.uniformMatrix4fv(PSC.u.uM, false, vehM(v)); gl.uniform1i(PSC.u.uT, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, SCR.buf); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
  gl.drawArrays(gl.TRIANGLES, 0, SCR.n);
  gl.bindTexture(gl.TEXTURE_2D, old); gl.useProgram(PW.p); curProg = PW; curEmis = curAlpha = -1;
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
}
// ---- Auftrag, Trupp und Ziele
function flugGoal() { const m = FLG.m; if (!m || !MAP.flug) return null; const i = m[1] === 0 ? m[3] : m[4]; return { i, Z: MAP.flug.lz[i], load: m[1] === 0 }; }
function flugSnap(f, t) {
  FLG.m = f.m;
  for (const r of f.tr) {
    let s = FLG.tr.get(r[0]); if (!s) { s = { id: -1 - r[0], hue: 95, name: '', alive: true, pitch: 0, fl: 0, slot: 0, phase: r[0], speed: 0, fireT: -9, protUntil: 0, rl: 0, lvl: 0, lo: S.sanitizeLoadout(null), col: [0.3, 0.36, 0.22], colD: [0.2, 0.24, 0.15], pos: [0, -50, 0], yaw: 0 }; s.lo.zp = null; FLG.tr.set(r[0], s); }
    const jump = s.v !== r[6] || !s.q || Math.hypot(s.q[0] - r[2], s.q[2] - r[4]) > 4; s.st = r[1]; s.v = r[6]; s.tq = [r[2], r[3], r[4]]; s.ty = r[5]; if (jump) { s.q = s.tq.slice(); s.qy = r[5]; }
  }
  f.tg.forEach((r, i) => { const d = MAP.flug && MAP.flug.targets[i]; if (!d) return; let g = FLG.tg[i]; if (!g) g = FLG.tg[i] = { k: d.k, hp: 0, p: [r[1], r[2], r[3]], yaw: r[4], deadT: -99 }; if (r[0] < g.hp) g.flash = t; if (g.hp <= 0 && r[0] > 0) { g.p = [r[1], r[2], r[3]]; g.yaw = r[4]; } g.hp = r[0]; g.tp = [r[1], r[2], r[3]]; g.tyaw = r[4]; });
}
function flugTick(t, dt) {
  if (!MAP.flug) return; const k = Math.min(1, dt * 12);
  for (const s of FLG.tr.values()) {
    if (!s.tq) continue; const o = s.q; s.q = lerp3(s.q, s.tq, k); s.qy += wrapA(s.ty - s.qy) * k; const sp = Math.hypot(s.q[0] - o[0], s.q[2] - o[2]) / dt; s.speed = lerp(s.speed, sp, 0.2); s.phase += s.speed * dt * 2.1;
    const v = s.v ? VH.get(s.v) : null; if (v) { s.pos = S.vehMat(v, s.q[0], s.q[1], s.q[2]); s.yaw = v.yaw + s.qy; } else { s.pos = s.q; s.yaw = s.qy; }
  }
  for (const g of FLG.tg) if (g && g.hp > 0) { g.p = lerp3(g.p, g.tp, k); g.yaw += wrapA(g.tyaw - g.yaw) * k; } else if (g && t - g.deadT < 9 && Math.random() < dt * 14) parts.push({ p: [g.p[0] + rnd(-0.8, 0.8), g.p[1] + 0.8, g.p[2] + rnd(-0.8, 0.8)], v: [rnd(-0.3, 0.3), rnd(1.5, 3), rnd(-0.3, 0.3)], life: rnd(1.5, 3), max: 3, s0: 0.6, s1: 2.6, c: [0.12, 0.11, 0.1], a: 0.5, soft: 0.3, g: -0.3 });
}
function tgHit(o, d, best) { let r = null; for (let i = 0; i < FLG.tg.length; i++) { const g = FLG.tg[i]; if (!g || g.hp <= 0) continue; const tt = S.rayTarget(o[0], o[1], o[2], d[0], d[1], d[2], g); if (tt >= 0 && tt < best) { best = tt; r = { i, t: tt }; } } return r; }
function drawFlug(t) {
  if (!MAP.flug || (!FLG.m && !MAP.luft)) return;
  const far = (p, d) => Math.hypot(p[0] - cam.p[0], p[1] - cam.p[1], p[2] - cam.p[2]) > d;
  for (const s of FLG.tr.values()) {
    if (!s.tq || far(s.pos, 170)) continue; const v = s.v ? VH.get(s.v) : null; if (v && (v.dead || (curProg === PSH && v.p[1] > 30))) continue;
    if (v) { const m = M.mul(M.mul(vehM(v), M.trans(s.q[0], s.q[1], s.q[2])), M.rotY(s.qy)); if (s.st === 2) drawPlayer(s, t, { kind: 'ride', yaw: s.yaw, m: M.mul(m, M.trans(0, 0.02, 0)) }); else { s.bm = m; drawPlayer(s, t, null); s.bm = null; } }
    else drawPlayer(s, t, null);
  }
  for (const g of FLG.tg) {
    if (!g || far(g.p, 420)) continue; const dead = g.hp <= 0, age = t - g.deadT; if (dead && (age > 9 || g.k === 'puppe' || g.k === 'tank')) continue;
    const m = M.mul(M.trans(g.p[0], g.p[1], g.p[2]), M.rotY(g.yaw)), c = (r, q, b) => dead ? [0.07, 0.065, 0.06] : [r, q, b], R = (x, y, z, sx, sy, sz, col, mt) => drawPrim(M.box(m, x, y, z, sx, sy, sz, TMP), PRIM.rbox, col, t - (g.flash || -9) < 0.08 ? 0.5 : 0, mt || 14);
    if (g.k === 'truck' || g.k === 'pickup') { const q = meshOf(g.k === 'truck' ? 'zv:Vehicle_Truck' : 'zv:Vehicle_Pickup'); if (q) drawModel(q, [[M.mul(m, M.rotY(Math.PI)), 0, q.e.r[1]]], dead ? 0.15 : 0); R(0, g.k === 'truck' ? 2.95 : 1.9, 0, 0.9, 0.06, 0.9, c(1, 0.35, 0.08)); }
    else if (g.k === 'boot') {
      const bob = dead ? -Math.min(1.6, age * 0.35) : Math.sin(t * 2 + g.p[0]) * 0.07, h = (x, y, z, a, b, d, col) => R(x, y + bob, z, a, b, d, col);
      h(0, 0.55, 0.5, 2.3, 0.8, 5.6, c(0.28, 0.32, 0.36)); h(0, 0.6, -2.8, 1.5, 0.7, 1.5, c(0.28, 0.32, 0.36)); h(0, 1.0, 0.5, 2.0, 0.1, 5.2, c(0.6, 0.6, 0.56)); h(0, 1.45, -0.2, 1.5, 0.9, 1.3, c(0.8, 0.8, 0.78)); h(0, 1.6, -0.88, 1.3, 0.4, 0.06, c(0.15, 0.25, 0.32)); h(0, 1.25, 2.9, 1.3, 0.7, 0.6, c(0.12, 0.12, 0.13)); h(0, 0.72, 0.5, 2.34, 0.18, 5.64, c(1, 0.35, 0.08));
      if (!dead && !far(g.p, 200) && curProg === PW && Math.random() < 0.3) parts.push({ p: [g.p[0] + Math.sin(g.yaw) * 3.4, MAP.flug.sea + 0.1, g.p[2] + Math.cos(g.yaw) * 3.4], v: [rnd(-0.6, 0.6), rnd(0.2, 0.9), rnd(-0.6, 0.6)], life: 1.2, max: 1.2, s0: 0.5, s1: 1.8, c: [0.9, 0.95, 0.98], a: 0.4, soft: 0.5, g: 0.2 });
    } else if (g.k === 'tank') { for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) { drawPrim(M.box(m, x, 0.95, z, 1.35, 1.9, 1.35, TMP), PRIM.cyl, [0.75, 0.16, 0.1], t - (g.flash || -9) < 0.08 ? 0.5 : 0, 14); drawPrim(M.box(m, x, 1.25, z, 1.38, 0.2, 1.38, TMP), PRIM.cyl, [0.92, 0.9, 0.84], 0, 14); } R(0, 2.1, 0, 0.5, 0.4, 0.5, [1, 0.75, 0.1]); }
    else { R(0, 0.5, 0, 0.08, 1, 0.08, [0.4, 0.3, 0.2]); R(0, 1.3, 0, 0.9, 1.2, 0.08, [0.92, 0.9, 0.84]); R(0, 1.3, 0, 0.55, 0.75, 0.1, [0.85, 0.12, 0.1]); R(0, 1.3, 0, 0.2, 0.28, 0.12, [0.95, 0.93, 0.9]); }
  }
  // Ring um die Landezone des Auftrags und Fallschirme
  if (curProg === PW) { const go = flugGoal(); if (go) { const Z = go.Z, c = go.load ? [0.3, 1, 0.5] : [1, 0.7, 0.2], r = go.i ? 15 : 0; if (r) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + t * 0.15; drawBox(M.box(M.mul(M.trans(Z.p[0] + Math.cos(a) * r, Z.p[1] + 0.35, Z.p[2] + Math.sin(a) * r), M.rotY(-a)), 0, 0, 0, 0.18, 0.18, 1.6, TMP), c, 0.9); } else for (const q of MAP.vehicles) if (q.k === 'v22') for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; drawBox(M.box(M.trans(q.p[0] + Math.cos(a) * 18, q.p[1] + 0.4, q.p[2] + Math.sin(a) * 18), 0, 0, 0, 0.5, 0.5, 0.5, TMP), c, 0.9); } } }
  const chute = (p, yaw) => { const m = M.mul(M.trans(p[0], p[1], p[2]), M.rotY(yaw)); for (let i = -3; i <= 3; i++) { const a = i * 0.32; drawPrim(M.box(M.mul(M.mul(m, M.trans(Math.sin(a) * 3.1, 2.6 + Math.cos(a) * 3.1, 0)), M.rotZ(-a)), 0, 0, 0, 1.05, 0.14, 1.9, TMP), PRIM.rbox, i & 1 ? [0.85, 0.42, 0.1] : [0.33, 0.38, 0.24], 0, 30); if (Math.abs(i) !== 2) drawPrim(limbM(M.pt(m, 0, 1.5, 0), M.pt(m, Math.sin(a) * 3.1, 2.55 + Math.cos(a) * 3.1, 0), 0.012), PRIM.cyl, [0.1, 0.1, 0.1], 0, 30); } };
  if (me.alive && me.chute) chute(me.p, me.yaw);
  for (const p of players.values()) if (p.id !== myId && p.alive && p.vel && !p.abv && !RIDE.has(p.id) && p.vel[1] < -3.5 && p.pos[1] - S.terrainH(p.pos[0], p.pos[2]) > 2.5) chute(p.pos, p.yaw);
}
// Markierungen auf dem Bildschirm: Auftrag immer (am Rand festgehalten), Ziele nur an der Minigun, Osprey wenn man zu Fuß ist
function flugMarks(vp, el) {
  const L = MAP.luft ? luftMarks() : [], go = flugGoal(), v = myVeh(), c = myCraft();
  if (go) L.push([go.Z.p[0], go.Z.p[1] + 9, go.Z.p[2], go.Z.k + ' ' + go.Z.n, go.load ? '#7dff9a' : '#ffb52e', 1]);
  if (!c && !MAP.luft) for (const q of crafts()) if (!q.dead && Math.hypot(q.p[0] - me.p[0], q.p[2] - me.p[2]) > 12) L.push([q.p[0], q.p[1] + 8.5, q.p[2], 'Osprey', '#cfe3ff', 0]);
  if (v && v.par) for (const g of FLG.tg) if (g && g.hp > 0 && g.k !== 'puppe' && Math.hypot(g.p[0] - cam.p[0], g.p[2] - cam.p[2]) < 330) L.push([g.p[0], g.p[1] + 4, g.p[2], S.TARGETS[g.k].n, '#ff8a7a', 0, Math.hypot(g.p[0] - cam.p[0], g.p[2] - cam.p[2])]);
  { const T = L.filter(q => q[6]).sort((a, b) => a[6] - b[6]); T.slice(1).forEach(q => { q[3] = '◆'; }); } // nur das nächste Ziel bekommt einen Namen
  while (el.children.length < L.length) mk('div', 'cpm', '', el); const put = [], top = luft() && TOUCH.on ? (c ? 132 : 104) : 64;
  for (let i = 0; i < el.children.length; i++) {
    const d = el.children[i], q = L[i]; if (!q) { d.style.display = 'none'; continue; }
    const [x, y, z, n, col, keep] = q; let cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13]; const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    let sx = (cx / Math.abs(cw) * 0.5 + 0.5) * innerWidth, sy = (1 - (cy / Math.abs(cw) * 0.5 + 0.5)) * innerHeight; const out = cw < 0.1 || sx < 70 || sx > innerWidth - 70 || sy < (luft() ? top : 60) || sy > innerHeight - 40;
    if (out && !keep) { d.style.display = 'none'; continue; }
    const MR = TOUCH.on ? 300 : 105;
    if (out) { if (cw < 0.1) { sx = cx > 0 ? innerWidth - MR : 105; sy = clamp(sy, innerHeight * 0.3, innerHeight * 0.6); } sx = clamp(sx, 105, innerWidth - MR); sy = clamp(sy, sx < 320 ? Math.min(250, innerHeight * 0.5) : top, innerHeight - 120); }
    if (luft()) { for (let k = 0; k < 6; k++) { const o = put.find(r => Math.abs(r[0] - sx) < 120 && Math.abs(r[1] - sy) < 21); if (!o) break; sy = o[1] + 22; } put.push([sx, sy]); } // Schilder nicht übereinander
    d.style.display = 'block'; d.style.left = sx + 'px'; d.style.top = sy + 'px'; const txt = (out ? (sx > innerWidth / 2 ? '▶ ' : '◀ ') : '') + n + (n === '◆' ? '' : '  ' + Math.round(Math.hypot(x - cam.p[0], z - cam.p[2])) + ' m'); if (d.textContent !== txt) d.textContent = txt; if (d.dataset.c !== col) { d.dataset.c = col; d.style.borderColor = d.style.color = col; }
  }
}
function craftClasses() {
  if (hc.luft !== luft()) { hc.luft = luft(); document.body.classList.toggle('luft', hc.luft); }
  const c = !!(me.alive && craftOf(myVeh())), cp = c && fly(myVeh()), k = (c ? 1 : 0) + (cp ? 2 : 0) + (cp && !FLG.chase ? 4 : 0); if (hc.cockpit !== k) { hc.cockpit = k; for (const [n, b] of [['osprey', 1], ['flieger', 2], ['cockpit', 4]]) document.body.classList.toggle(n, !!(k & b)); }
}
function flugTop() {
  craftClasses();
  const m = FLG.m; if (!m) { setTxt('topbar', 'Osprey-Übung'); return; }
  const go = flugGoal(), on = m[2], st = m[1] === 0 ? (on ? 'Trupp steigt ein ' + on + '/6' : 'Trupp aufnehmen: ' + go.Z.n) : m[1] === 1 ? 'Trupp absetzen: ' + go.Z.n : 'Trupp steigt aus';
  setTxt('topbar', st + '   ·   Abgesetzt ' + m[5] + '   ·   Ziele ' + m[6]);
}
function flyHud(v) { // Zeile für Piloten und Kopiloten
  const a = v.local && v.agl !== undefined ? v.agl : v.gr ? v.p[1] - v.gr.y : v.p[1];
  return Math.round(Math.hypot(v.vel[0], v.vel[2]) * 3.6) + ' km/h · ' + Math.max(0, Math.round(a)) + ' m · ' + (v.gnd ? (v.rpm < 0.95 ? 'Rotoren laufen an ' + Math.round(v.rpm * 100) + ' %' : 'bereit zum Abheben') : v.tilt > 0.97 ? 'Flugzeug' : v.tilt < 0.03 ? 'Schweben' : 'Rotoren ' + Math.round(90 - v.tilt * 90) + '°');
}
// ---- pro Frame: eigene Position folgt dem Sitz, Fahrer fährt
function vehMove(t, dt) {
  const v = VH.get(me.veh.id); if (!v || v.dead) { me.veh = null; return; }
  const kind = seatKind(v, me.veh.s);
  if (kind === 'drive') { if (fly(v)) flyDrive(v, t, dt); else vehDrive(v, t, dt); }
  const T = vT(v);
  if (T.fixed) { // Schwenkbereich des Bordfensters
    let d = (me.yaw - v.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    if (T.arc) me.yaw = v.yaw + clamp(d, -T.arc, T.arc); const sh = v.par ? (v.gi ? v.po.roll : -v.po.roll) : 0; me.pitch = clamp(me.pitch, T.pit[0] + sh - (v.par ? 0.3 : 0), T.pit[1] + sh); v.ty = me.yaw; v.tp = me.pitch;
  } else if (kind === 'gun') me.pitch = clamp(me.pitch, -0.6, 0.8);
  const b = seatBase(v, me.veh.s);
  me.p = b; me.visY = b[1]; me.v = [0, 0, 0]; me.onGround = true; me.sprint = false; me.sprintT = 0; me.slide = false; me.slideK = 0;
  me.crouch = kind !== 'gun'; me.eyeH = kind === 'gun' ? PLAYER.EYE : PLAYER.EYEC;
}
const myVeh = () => me.veh && me.alive ? VH.get(me.veh.id) : null;
const mySeat = () => { const v = myVeh(); return v ? seatKind(v, me.veh.s) : ''; };
// Kamera: Fahrer und Schütze in der dritten Person, Beifahrer schaut aus den eigenen Augen
function vehCam() {
  const v = myVeh(); if (!v) return null;
  const kind = seatKind(v, me.veh.s);
  if (kind === 'ride') return null;
  if (fly(v)) return craftCam(v);
  if (v.par) { const k = clamp((-0.4 - me.pitch + (v.gi ? v.po.roll : -v.po.roll)) / 0.5, 0, 1); return { eye: M.pt(turretM(v), 0, lerp(0.27, 0.34, k), lerp(0.72, 0.34, k)), yaw: me.yaw, pitch: me.pitch }; } // steil nach unten: Kopf durchs Fenster, sonst ist der Rahmen im Bild
  if (v.k === 'flak') return { eye: M.pt(turretM(v), 0, 0.5, 0.6), yaw: me.yaw, pitch: me.pitch }; // über die Rohre hinweg, damit das Ziel frei bleibt
  if (vT(v).fixed) return { eye: M.pt(turretM(v), 0, 0.27, 0.72), yaw: me.yaw, pitch: me.pitch }; // Ich-Ansicht über das Minigun
  let yaw, pitch, tg, dist;
  if (kind === 'drive') { yaw = v.yaw + me.vcam; pitch = me.pitch; tg = [v.p[0], v.p[1] + 1.75, v.p[2]]; dist = 5.4; }
  else { yaw = me.yaw; pitch = me.pitch; const g = gunStand(v), r = basis(yaw, 0).r; tg = [g[0] + r[0] * 0.8, g[1] + 2.4, g[2] + r[2] * 0.8]; dist = 2.9; }
  const bb = basis(yaw, pitch), h = S.rayBoxes(tg[0], tg[1], tg[2], -bb.f[0], -bb.f[1], -bb.f[2], dist), d = h ? Math.max(0.8, h.t - 0.25) : dist;
  return { eye: [tg[0] - bb.f[0] * d, tg[1] - bb.f[1] * d, tg[2] - bb.f[2] * d], yaw, pitch };
}
function vehHud(t) {
  const v = myVeh(), kind = v ? seatKind(v, me.veh.s) : '';
  setDisp('vhud', v ? 'block' : 'none');
  if (v) {
    setTxt('vhname', craftOf(v) ? 'V-22 Osprey · ' + SEATN(v, me.veh.s) : v.k === 'flak' ? vT(v).n : vT(v).n + ' · ' + (kind === 'drive' ? 'Fahrer' : kind === 'gun' ? 'MG-Schütze' : 'Beifahrer'));
    const cr = craftOf(v); setDisp('vhkeys', cr && t - (me.seatT || 0) > 25 ? 'none' : 'block'); if (cr) setTxt('vhspd', flyHud(cr)); else setTxt('vhspd', kind === 'drive' ? Math.round(Math.abs(v.spd) * 3.6) + ' km/h' + (v.drift ? '   ·   DRIFT ' + (v.driftT || 0).toFixed(1) + ' s' + ((v.driftT || 0) > DRIFT.BOOST_T ? ' ✦' : '') : (v.boostUntil || 0) > t ? '   ·   BOOST' : '') : '');
    const hp = clamp((cr || v).hp, 0, 100); if (hc.vhp !== hp) { hc.vhp = hp; const b = $('vhhp'); b.style.width = hp + '%'; b.style.background = hp > 50 ? '#7cd67c' : hp > 25 ? '#e6b84a' : '#e5533d'; }
    setDisp('vhheat', kind === 'gun' ? 'block' : 'none');
    if (kind === 'gun') { const h = Math.round(clamp(me.mgHeat || 0, 0, 1) * 100); if (hc.vheat !== h + (me.mgOver ? 'o' : '')) { hc.vheat = h + (me.mgOver ? 'o' : ''); const b = $('vhheatbar'); b.style.width = h + '%'; b.style.background = me.mgOver ? '#e5533d' : '#f0a640'; } }
    if (cr && fly(v)) setTxt('vhkeys', TOUCH.on ? (kind === 'drive' ? 'Stick: Tempo und Kurve · Steigen/Sinken halten' : 'Wischen: umschauen') : kind === 'drive' ? 'W/S Tempo · A/D drehen · Leertaste/C steigen/sinken · ←/→ seitwärts · R Rotoren · V Ansicht · X Platz · E aufstehen' : 'V Ansicht · X Platz · E aufstehen');
    else if (TOUCH.on) setTxt('vhkeys', kind === 'drive' ? 'Stick: Gas und Lenken · Bremse + Lenken = Drift · Platz · Aussteigen' : kind === 'gun' ? (me.mgOver ? 'ÜBERHITZT – kurz warten · ' : '') + 'Wischen zielt · Feuer · Platz · Aussteigen' : 'Eigene Waffe · Platz · Aussteigen');
    else setTxt('vhkeys', (kind === 'drive' ? 'W/S Gas · A/D lenken · Leertaste + Lenken = Drift' : kind === 'gun' ? (me.mgOver ? 'ÜBERHITZT – kurz warten · ' : '') + 'Linksklick feuern' : 'Eigene Waffe') + (v.seat[1 - me.veh.s] || vT(v).fixed ? (v.par ? ' · X Platz wechseln' : '') : ' · X ' + (seatKind(v, 1 - me.veh.s) === 'gun' ? 'ans MG' : seatKind(v, 1 - me.veh.s) === 'drive' ? 'ans Steuer' : 'nach hinten')) + (vT(v).fixed ? ' · E loslassen' : ' · E aussteigen'));
  }
  // Hinweis zum Einsteigen / Interagieren
  let pr = '';
  if (!v && me.alive && gameState === 'play') {
    const n = nearVeh(3.3);
    if (n && fly(n)) { const f = prefSeat(n); pr = f < 0 ? 'Cockpit – besetzt' : 'E – Osprey fliegen' + (f ? ' (Kopilot)' : ''); }
    else if (n && n.par) pr = prefSeat(n) < 0 ? 'Minigun – besetzt' : 'E – ' + SEATN(n, 1);
    else if (n && vT(n).fixed) pr = prefSeat(n) < 0 ? vT(n).n + ' – besetzt' : 'E – ' + vT(n).n;
    else if (n) { const f = prefSeat(n); pr = f < 0 ? vT(n).n + ' – besetzt' : 'E – ' + vT(n).n + ' (' + (f === 0 ? 'Fahrer' : seatKind(n, 1) === 'gun' ? 'MG-Schütze' : 'Beifahrer') + ')'; }
  }
  if (!pr && !v && me.alive && gameState === 'play' && mode === 'sd') pr = sdPrompt();
  if (!pr && !v && me.alive && gameState === 'play' && mode === 'zombies') { const n = zNear(); if (n) pr = n.k === 'box' ? 'E – Wunderkiste (' + S.ZBOX.cost + ' Coins)' : 'E halten – Barrikade nageln (+10 Coins)'; }
  if (!pr && !v && me.alive && gameState === 'play' && mode === 'range' && MAP.range && MAP.range.course) {
    const cs = MAP.range.course, ds = Math.hypot(me.p[0] - cs.start[0], me.p[2] - cs.start[2]), df = Math.hypot(me.p[0] - cs.finish[0], me.p[2] - cs.finish[2]);
    if (ds < 3.4) pr = RG.pk.st === 'run' ? 'E – Parcours neu starten' : 'E – Parkour & Häuserkampf starten';
    else if (df < 3.4 && RG.pk.st !== 'run') pr = 'E – Parkour & Häuserkampf nochmal starten';
  }
  setTxt('vprompt', pr); setDisp('vprompt', pr ? 'block' : 'none');
  // Werkzeug-Anzeige
  const tk = toolKey(), tt = tk ? 'T ' + S.TOOLS[tk].short + ' ×' + me.toolN : '';
  setTxt('toolbox', tt); setDisp('toolbox', tt ? 'block' : 'none');
  const cls = (me.slot === 6 ? 'sel' : '') + (tk && !toolCan() ? ' empty' : '');
  if (hc.tcls !== cls) { hc.tcls = cls; $('toolbox').className = cls; }
}
// ============================================================= Zombies (Client)
const ZB = { wave: 0, phase: 0, left: 0, next: 0, list: new Map(), corpses: [], turrets: new Map(), coins: 0, groanT: 0, insta: 0, dbl: 0, drops: [], bars: [], useT: 0 };
function zClear() { ZB.wave = 0; ZB.phase = 0; ZB.left = 0; ZB.list.clear(); ZB.corpses = []; ZB.turrets.clear(); ZB.drops = []; ZB.bars = []; ZB.insta = ZB.dbl = 0; }
function zFill(sl) { const k = curKey(sl); if (!k || WEAPONS[k].melee) { me.res[sl] = 0; return; } me.res[sl] = k === 'bow' ? 30 : stOf(k).mag * 5; }
const NET = {
  welcome(m, t) {
    netReset();
    applyCfg(m.map, m.mode, m.limit, m.kpl);
    myId = m.id; me.sw = 0; joined = true; gameState = m.state; botSkill = m.skill; $('skill').value = botSkill;
    if (gameState !== 'lobby') me.hp = 0; // noch nicht gespawnt (später Beitritt)
    if (m.v !== S.VERSION) setTimeout(() => chatLine(null, 'Achtung: Der Host spielt eine andere Version (' + (m.v || 'alt') + ') – bitte beide die Seite neu laden.'), 500);
    players.clear(); m.players.forEach(addPlayer);
    { const mine = players.get(myId); if (mine) { me.prog = mine.prog; me.lvl = mine.lvl || 0; buildLadder(); } }
    for (const q of m.pos) { const p = players.get(q[0]); if (p) { p.pos = [q[1], q[2], q[3]]; p.yaw = q[4]; p.snaps = [{ t, p: p.pos.slice(), yaw: q[4], pitch: 0, fl: 0, slot: 0 }]; } }
    items = m.items.map(v => !!v); APK = Array.isArray(m.apk) ? m.apk.slice() : [];
    smokes = m.smokes.map(s => mkSmoke(s.p, t - (NADES.smoke.duration - s.left)));
    GADS.clear(); for (const g of m.gads || []) { GADS.set(g.id, Object.assign({ t0: t - 5 }, g)); if (g.k === 'shield') S.dynSet(g.id, S.shieldBox(g)); }
    $('menu').classList.remove('on'); $('hud').style.display = 'block';
    const back = RC.active; RC.active = false; RC.n = 0; clearTimeout(RC.timer); netBanner('');
    chatLine(null, back ? 'Wieder verbunden.' : 'Willkommen! Esc = Menü (Grafik, Loadout, Lobby).');
    menuBusy(null); refreshInvite();
    if (Net.mode === 'host' && Net.code && !back) chatLine(null, 'Dein Spiel ist online. Code: ' + Net.code + ' – Einladungslink im Menü (Esc).');
    if (Net.mode === 'host' && !Net.online) chatLine(null, 'Online-Dienst nicht erreichbar (' + (Net.lastErr || 'unbekannt') + ') – in der Lobby „Online stellen“ drücken, um es erneut zu versuchen.');
    LB.host = m.host;
    if (gameState === 'lobby') updateScreens();
    else if (roundMode() && gameState === 'play') { if (!m.rj) announce('Runde läuft', 'Du steigst in der nächsten Runde ein – bis dahin schaust du zu (Klick = nächster Spieler)', 4); }
    else {
      openLoadout('spawn');
      if (gameState === 'end') announce('Runde vorbei', 'Gleich geht es zurück in die Lobby', 4);
      if (mode === 'range') chatLine(null, 'Schießstand: E = Zielscheiben-Challenge, B = Waffe wählen.');
      if (mode === 'cqb') chatLine(null, 'Häuserkampf: E = Zeitlauf starten, B = Loadout ändern, Esc = Level wechseln. Blendgranaten (5) betäuben aktive Schützen!');
    }
  },
  lobby(m) { Object.assign(LB, m); if (gameState === 'lobby') updateScreens(); },
  start(m, t) {
    zClear(); ZB.coins = 500; rdClear(); KC = null; VOTE.opts = null;
    gameState = 'play'; $('win').style.display = 'none';
    for (const p of players.values()) { p.alive = false; }
    if (roundMode() && LO.open) closeLoadout();
    // Rundenmodi: alle spawnen sofort. Den Mausfang darf der Browser nur nach einem Klick geben – ohne Klick (Freunde,
    // deren Spiel per Netz startet) bleibt das Pausemenü offen, „Weiterspielen“ bzw. ein Klick ins Bild fängt die Maus.
    updateScreens(); if (!roundMode()) openLoadout('spawn'); else { Snd.init(); if (!locked && navigator.userActivation && navigator.userActivation.isActive) lockMouse(); }
  },
  tolobby() {
    zClear(); closeShop(); rdClear(); KC = null; VOTE.opts = null; me.hook = null; GADS.clear(); S.dynClear();
    gameState = 'lobby'; me.alive = false; me.loAt = 0; me.reload = null; me.ads = 0; me.adsWant = false;
    $('win').style.display = 'none';
    if (LO.open) closeLoadout();
    for (const p of players.values()) p.alive = false;
    releaseMouse(); updateScreens();
  },
  cfg(m) { applyCfg(m.map, m.mode, m.limit, m.kpl); },
  teams(m) { for (const e of m.l) { const p = players.get(e[0]); if (p) { p.team = e[1]; setHue(p, e[2]); } } if (luft()) { luftTeamMsg(); return; } if (teamMode() && !roundMode()) { const mine = players.get(myId); if (mine) announce('Team ' + TEAMS[mine.team].n, MAP.points.length > 1 ? 'Erobert die Punkte A–E!' : 'Erobert den Punkt in der Mitte!', 3); } },
  cpcap(m) {
    const mine = players.get(myId), P = MAP.points[m.i | 0], nm = P && MAP.points.length > 1 ? 'Punkt ' + P[5] + ' – ' + P[4] : 'Punkt';
    if (mine) { if (m.team === mine.team) { announce(nm + ' erobert!', 'Haltet ihn, um zu punkten', 2); Snd.level(); } else announce(nm + ' verloren!', 'Team ' + TEAMS[m.team].n + ' hält ihn jetzt', 2); }
  },
  full() { RC.noRetry = true; RC.active = false; netBanner(''); $('err').textContent = 'Das Spiel ist voll.'; },
  // Host hat eine andere Spielversion: Beitritt abgelehnt -> Hinweis + Neu-laden-Knopf
  version(m) { RC.noRetry = true; RC.active = false; netBanner(''); showUpdate((m.v || '') > S.VERSION ? 'Der Host hat eine neuere Version von BLOCKFEUER. Lade die Seite neu, dann klappt das Beitreten.' : 'Der Host hat eine ältere Version von BLOCKFEUER – er sollte die Seite neu laden (Strg+F5).', (m.v || '') > S.VERSION); },
  join(m) { addPlayer(m.p); chatLine(null, m.p.name + ' ist beigetreten'); },
  leave(m) { const p = players.get(m.id); if (p) { chatLine(null, p.name + ' hat das Spiel verlassen'); players.delete(m.id); } },
  snap(m, t) {
    // Sequenznummern prüfen: verspätete/doppelte Pakete über den Fast-Channel verwerfen, Paketverlust schätzen
    if (typeof m.seq === 'number') {
      if (m.seq <= NETSTAT.lastSnapSeq) return;
      if (NETSTAT.lastSnapSeq > 0) {
        const gap = Math.min(20, m.seq - NETSTAT.lastSnapSeq - 1);
        for (let i = 0; i < gap; i++) NETSTAT.lossWin.push(0);
      }
      NETSTAT.lossWin.push(1);
      while (NETSTAT.lossWin.length > 40) NETSTAT.lossWin.shift();
      let ok = 0; for (const x of NETSTAT.lossWin) ok += x;
      NETSTAT.loss = NETSTAT.lossWin.length ? 1 - ok / NETSTAT.lossWin.length : 0;
      NETSTAT.lastSnapSeq = m.seq;
      netUpdateInterp();
    }
    const ts = netSnapTime(m.st, t);
    if (m.zs) {
      ZB.wave = m.zs[0]; ZB.phase = m.zs[1]; ZB.left = m.zs[2]; ZB.next = t + m.zs[3]; ZB.insta = m.zs[4] ? t + m.zs[4] : 0; ZB.dbl = m.zs[5] ? t + m.zs[5] : 0;
      if (m.zd) ZB.drops = m.zd; if (m.zb) ZB.bars = m.zb;
      const seen = new Set();
      for (const e of m.z || []) {
        seen.add(e[0]); let z = ZB.list.get(e[0]);
        if (!z) { z = { id: e[0], pos: [e[1], e[2], e[3]], yaw: e[4], type: e[5], ph: Math.random() * 6, hp: 100, flash: 0, atkT: -9, seed: e[0] * 7.31 }; ZB.list.set(e[0], z); }
        z.tp = [e[1], e[2], e[3]]; z.tyaw = e[4]; if (e[6] < z.hp) z.flash = t; z.hp = e[6]; z.stun = e[7];
      }
      for (const id of [...ZB.list.keys()]) if (!seen.has(id)) ZB.list.delete(id);
      const tu = new Set();
      for (const e of m.tu || []) { tu.add(e[0]); const u = ZB.turrets.get(e[0]) || { id: e[0], fireT: -9 }; u.p = [e[1], e[2], e[3]]; u.tyaw = e[4]; if (u.yaw === undefined) u.yaw = e[4]; u.heavy = e[5]; u.left = e[6]; u.owner = e[7]; ZB.turrets.set(e[0], u); }
      for (const id of [...ZB.turrets.keys()]) if (!tu.has(id)) ZB.turrets.delete(id);
    }
    if (m.rd) rdSnap(m.rd, t);
    if (m.cp && m.cp.s) { CP.score = m.cp.s; CP.pts = m.cp.p.map(q => ({ owner: q[0], cap: q[1], prog: q[2] / 100, n: [q[3], q[4]] })); }
    if (m.v) for (const r of m.v) vehSnap(r, ts);
    if (m.fl) flugSnap(m.fl, t);
    if (m.lf) { LF.left = m.lf[1]; LF.res = m.lf[2]; LF.ot = m.lf[3]; LF.fogTo = (m.lf[4] || 0) / 100; const b = m.lf[5]; LF.box = b ? { p: b[0], prog: b[1], tm: b[2], t0: LF.box && LF.box.p[0] === b[0][0] && LF.box.p[2] === b[0][2] ? LF.box.t0 : t - b[3] } : null; }
    for (const e of m.l) {
      if (e[0] === myId) continue;
      const p = players.get(e[0]); if (!p) continue;
      const last = p.snaps[p.snaps.length - 1];
      const stT = last && ts <= last.t ? last.t + 0.005 : ts;
      p.snaps.push({ t: stT, p: [e[1], e[2], e[3]], yaw: e[4], pitch: e[5], fl: e[6], slot: e[7], ab: e.length > 11 ? [e[8], e[9], e[10], e[11]] : null });
      if (p.snaps.length > 30) p.snaps.shift();
    }
  },
  spawn(m, t) {
    const p = players.get(m.id); if (!p) return;
    p.alive = true; p.lvl = m.lvl; p.protUntil = t + 1.8; p.prev = null; p.lo = S.sanitizeLoadout(m.lo);
    if (m.id === myId) {
      resetMe(m.p, m.yaw, m.lvl, m.lo, t); if (m.nd) me.nades = { he: m.nd.he || 0, flash: m.nd.flash || 0, smoke: m.nd.smoke || 0 };
      if (typeof m.tn === 'number' && roundMode()) me.toolN = m.tn; if (typeof m.ar === 'number') me.armor = m.ar;
      KC = null; SPEC.id = 0; me.kh = [];
      if (LO.open && (LO.mode === 'spawn' || roundMode())) { closeLoadout(); updateScreens(); }
    }
    else { p.snaps = [{ t, p: m.p.slice(), yaw: m.yaw, pitch: 0, fl: 0, slot: 0 }]; p.pos = m.p.slice(); p.yaw = m.yaw; }
  },
  shot(m, t) {
    const p = players.get(m.id); if (!p || !p.alive) return;
    p.fireT = t; p.protUntil = 0; const quiet = m.s === 1; if (!quiet) p.loudT = t; // m.s: 1 = Schalldämpfer, 2 = Feuerdämpfer (nur ohne Mündungsfeuer)
    const ks = p.kshots || (p.kshots = []); ks.push({ t, w: m.w, s: m.s, e: Array.isArray(m.e) ? m.e.slice(0, 9) : [] }); while (ks.length && t - ks[0].t > 6) ks.shift();
    if (m.a && m.a.tk && Array.isArray(m.a.o) && Array.isArray(m.a.v)) { addArrow(m.a.o, m.a.v, false, 0, p.id, '', 'toma'); Snd.sword(m.a.o); return; } // geworfener Tomahawk
    if (WEAPONS[m.w] && WEAPONS[m.w].melee) { if (m.w === 'sword') { const F = p.lo && p.lo.skin && S.FINISHES[p.lo.skin.sword]; if (F && F.laser) Snd.saber(p.pos); else Snd.sword(p.pos); } else if (m.w === 'tomahawk') Snd.sword(p.pos); else Snd.knife(p.pos); return; }
    if (m.a && m.a.rk && Array.isArray(m.a.o) && Array.isArray(m.a.v)) { rockets.push({ id: 0, p: m.a.o.slice(), v: m.a.v.slice(), mine: false, t0: t, owner: p.id }); Snd.rocket(m.a.o); setFlash(m.a.o, t, 2); return; }
    const rd = RIDE.get(p.id);
    if (WEAPONS[m.w] && WEAPONS[m.w].mounted && rd && vT(rd.v).w === m.w) { const o = rd.v.k === 'flak' ? M.pt(turretM(rd.v), (rd.v.brl = -(rd.v.brl || 1)) * 0.3, 0, -2.7) : M.pt(turretM(rd.v), 0, 0.03, -0.95); rd.v.fireT = t; for (const e of m.e) { addTracer(o, e); impactFx(e, surfAt(e, dirTo(o, e))); } Snd.shot('lmg', o, false); setFlash(o, t, 0.7); return; }
    if (m.a && Array.isArray(m.a.o) && Array.isArray(m.a.v)) {
      const sk = S.ARROWS[m.a.sk] ? m.a.sk : '';
      addArrow(m.a.o, m.a.v, false, 0, p.id, sk);
      if (sk === 'scatter' && Array.isArray(m.a.vs)) for (const v of m.a.vs.slice(0, 4)) if (Array.isArray(v)) addArrow(m.a.o, v, false, 0, p.id, sk);
      Snd.bow(m.a.o, 0.8); return;
    }
    const g = gunPos(p);
    for (const e of m.e) { if (!quiet) addTracer(g, e); impactFx(e, surfAt(e, dirTo(g, e))); }
    Snd.shot(m.w, g, quiet);
    if (!m.s) { parts.push({ p: g.slice(), v: [0, 0, 0], life: 0.05, max: 0.05, s0: 0.38, s1: 0.5, c: [1, 0.82, 0.45], a: 0.95, add: true, soft: 0.1, g: 0, star: rnd(0.1, 6) }); setFlash(g, t, 0.7); }
    const w = WEAPONS[m.w];
    if (w && w.rk === 'mag' && !w.bolt) { const b = basis(p.yaw, p.pitch); ejectCasing(g, b, [0, 0, 0], false); }
  },
  dmg(m) {
    const lost = me.hp - m.hp; me.hp = m.hp; if (m.ar !== undefined) me.armor = m.ar;
    fx.vign = clamp(0.35 + lost / 60, 0, 1); me.shake = Math.max(me.shake, 0.25);
    if (m.fp) { fx.dirYaw = Math.atan2(-(m.fp[0] - me.p[0]), -(m.fp[2] - me.p[2])); fx.dir = 1; }
    if (Array.isArray(m.kb) && !me.veh && me.alive) { me.v[0] += clamp(+m.kb[0] || 0, -8, 8); me.v[2] += clamp(+m.kb[1] || 0, -8, 8); if (me.onGround) me.v[1] = Math.max(me.v[1], 1.6); }
    Snd.hurt();
  },
  coins(m) { ZB.coins = m.c; if (m.add > 1) Snd.coin(); },
  zbuy(m) {
    if (!m.ok) { announce('Kauf nicht möglich', m.why || '', 1.6); return; }
    ZB.coins = m.coins; me.armor = m.armor || 0; Snd.coin();
    const it = S.ZSHOP.find(i => i.id === m.id), [kind] = m.id.split(':');
    if (m.nades) for (const k in m.nades) me.nades[k] = m.nades[k];
    if (kind === 'w' && m.lo) {
      const lo = S.sanitizeLoadout(m.lo); me.lo.zp = lo.zp; me.lo.zs = lo.zs;
      const sl = S.SECONDARY.indexOf(m.id.slice(2)) >= 0 ? 1 : 0, k = curKey(sl);
      me.ammo[sl] = stOf(k).mag; zFill(sl); me.reload = null; me.slot = -1; setSlot(sl, now());
    }
    if (kind === 'ammo') { zFill(0); zFill(1); }
    if (m.box) { const w = WEAPONS[m.id.slice(2)]; announce('Wunderkiste', w ? w.name : '', 2); } else announce('Gekauft', it ? it.n : '', 1.2);
    renderShop();
  },
  zbar(m) { ZB.bars[m.id] = m.hp; const b = MAP.zbars && MAP.zbars[m.id]; if (b) { const p = [b.p[0], 1, b.p[1]]; if (m.fix) Snd.hammer(p); else Snd.plank(p); } },
  zpow(m) { const P = S.ZPOW[m.k]; if (!P) return; const by = players.get(m.by); announce(P.n + '!', P.d + (by ? ' · eingesammelt von ' + (m.by === myId ? 'dir' : by.name) : ''), 2.4); Snd.power(); if (m.k === 'nuke') me.shake = Math.max(me.shake, 0.6); },
  zboxo(m) { const p = players.get(m.by); if (m.by !== myId && p && WEAPONS[m.w]) chatLine(null, p.name + ' zieht aus der Wunderkiste: ' + WEAPONS[m.w].name); if (MAP.zbox) { Snd.boxJingle([MAP.zbox[0], 1, MAP.zbox[1]]); for (let i = 0; i < 24; i++) parts.push({ p: [MAP.zbox[0] + rnd(-0.4, 0.4), 1, MAP.zbox[1] + rnd(-0.8, 0.8)], v: [rnd(-0.6, 0.6), rnd(1.5, 3.5), rnd(-0.6, 0.6)], life: 1, max: 1, s0: 0.08, s1: 0.02, c: [0.4, 0.8, 1], a: 0.9, add: true, soft: 0.3, g: 1 }); } },
  zwave(m) { announce('Welle ' + m.n, m.count + ' Zombies kommen!', 2.6); Snd.groan(null, true); },
  zbreak(m) { announce('Welle ' + m.n + ' überstanden!', '+' + m.bonus + ' Coins · 20 s Pause – B = Shop', 3.5); Snd.level(); achMax('zWave', m.n); },
  zdie(m, t) {
    const z = ZB.list.get(m.id); ZB.list.delete(m.id);
    const p = z ? z.pos : m.p;
    ZB.corpses.push({ pos: p.slice(), yaw: z ? z.yaw : 0, type: m.type, t0: t, seed: m.id * 7.31 });
    if (ZB.corpses.length > 24) ZB.corpses.shift();
    for (let i = 0; i < 10; i++) parts.push({ p: [p[0], p[1] + 1.1, p[2]], v: [rnd(-2, 2), rnd(0.5, 3), rnd(-2, 2)], life: 0.6, max: 0.6, s0: 0.1, s1: 0.04, c: [0.35, 0.05, 0.03], a: 0.95, soft: 0.5, g: 9 });
    if (m.by === myId) { Snd.kill(); fx.msgUntil = Math.max(fx.msgUntil, 0); $('dmgnum').textContent = '+' + m.c + ' Coins' + (m.hs ? ' · Kopfschuss' : ''); fx.dmgNum = 1; }
  },
  zatk(m, t) { const z = ZB.list.get(m.id); if (z) { z.atkT = t; Snd.zatk(z.pos); } },
  tshot(m, t) {
    const u = ZB.turrets.get(m.id); if (!u) return;
    u.fireT = t; const g = [u.p[0], u.p[1] + 1.05, u.p[2]];
    addTracer(g, m.e); impactFx(m.e, null); Snd.shot(m.k === 'heavy' ? 'longbow' : 'lmg', g, false); setFlash(g, t, 0.8);
  },
  tgone(m) { ZB.turrets.delete(m.id); },
  kst(m) { me.streak = m.n | 0; me.ks = Array.isArray(m.ks) ? m.ks.filter(k => S.STREAK_BY[k]) : []; },
  ks(m, t) {
    const p = players.get(m.id), name = p ? p.name : '?', R = S.STREAK_BY[m.k], mine = m.id === myId, fr = friendly(m.id);
    if (m.ev === 'earn') {
      if (mine) { announce(m.n + ' Kills in Folge!', R.name + ' bereit – Taste F', 2.8); Snd.streak(); if (m.n >= 5) achMax('streak5', 1); if (m.n >= 10) achMax('streak10', 1); } else feedSys(name + ': ' + m.n + 'er-Serie · ' + R.short);
    } else if (m.ev === 'end') {
      const v = players.get(m.v); feedSys(name + ' beendet die ' + m.n + 'er-Serie von ' + (v ? v.name : '?'));
      if (mine) { announce('Serie beendet!', 'Kopfgeld: +' + S.KS.bounty + ' Leben', 2.2); achAdd('bounty', 1); }
    } else if (m.ev === 'use' && R) {
      if (!mine) feedSys(name + ' setzt ' + R.name + ' ein');
      if (m.k === 'drone') { DRONES.push({ owner: m.id, team: m.team, until: t + (m.dur || 20), t0: t }); Snd.drone(); announce(fr ? 'Drohne aktiv' : 'Feindliche Drohne!', fr ? 'Gegner ' + (m.dur || 20) + ' s durch Wände sichtbar' : 'Du bist für die Gegner sichtbar', 2); }
      if (m.k === 'missile') { if (mine) startMissile(t); else if (!fr) { announce('Rakete im Anflug!', 'In Deckung gehen', 1.6); Snd.siren(); } }
      if (m.k === 'air') { AIRS.push({ p: m.p, d: m.d, t0: t, jet: false }); Snd.siren(m.p); if (mine) announce('Luftschlag angefordert', 'Bomber in drei Sekunden', 1.8); else if (!fr) announce('Luftschlag!', 'Sofort in Deckung', 1.8); }
      if (m.k === 'jugg' && mine) { me.jugg = true; me.reload = null; me.slot = -1; setSlot(0, t); me.ammo[0] = stOf('lmg').mag; announce('Juggernaut!', '300 Leben · MG mit endloser Munition', 2.4); Snd.streak(); achMax('jugg', 1); }
    }
  },
  kmis(m, t) {
    if (m.end) { KM.delete(m.id); return; }
    if (!Array.isArray(m.p)) return;
    const R = KM.get(m.id);
    if (R) { R.prev = R.p; R.p = m.p; R.tU = t; } else { KM.set(m.id, { p: m.p, prev: m.p, tU: t }); Snd.missile(m.p); }
  },
  veh(m, t) {
    const v = VH.get(m.id); if (!v || !Array.isArray(m.seat)) return;
    v.seat = m.seat.slice(0, 2); const s = v.seat.indexOf(myId);
    if (s >= 0 && me.alive && (!me.veh || me.veh.id !== v.id || me.veh.s !== s)) enterSeat(v, s, t);
    else if (s < 0 && me.veh && me.veh.id === v.id) { if (me.alive) exitSeat(t, true); else { v.local = false; me.veh = null; } }
  },
  vboom(m, t) {
    const v = VH.get(m.id); if (!v) return;
    v.dead = true; v.deadT = t; v.local = false; v.seat = [0, 0]; v.snaps = [];
    if (Array.isArray(m.p)) v.p = m.p.slice();
    if (me.veh && me.veh.id === v.id) me.veh = null;
    Snd.engine(v.id, v.p, 0, false);
    NET.boom({ id: -1, k: 'big', p: v.p, r: fly(v) ? 9 : 3.2 }, t);
    if (fly(v)) { v.gnd = 1; v.tilt = 0; v.rpm = 0; v.vel = [0, 0, 0]; const g = S.flyGround(v.p[0], v.p[1] + 2, v.p[2]); v.p[1] = Math.max(g.y - 0.3, MAP.flug ? MAP.flug.sea - 1.5 : -9); for (let i = 1; i < 4; i++) NET.boom({ id: -1, k: 'big', p: [v.p[0] + rnd(-5, 5), v.p[1] + 1, v.p[2] + rnd(-6, 6)], r: 5 }, t); feedSys('Ein Osprey ist abgestürzt'); if (me.ab && me.ab.v === v.id) me.ab = null; }
  },
  tboom(m, t) {
    const g = FLG.tg[m.i]; if (g) { g.hp = 0; g.deadT = t; g.p = m.p.slice(); }
    NET.boom({ id: -1, k: m.k === 'puppe' ? 'none' : 'big', p: m.p, r: m.k === 'tank' ? 7 : 4 }, t);
    const p = players.get(m.by); if (p) p.kills++;
    if (m.by === myId) { Snd.kill(); achAdd('kills', 1); }
  },
  fmsg(m) {
    const go = flugGoal(), nx = FLG.m && MAP.flug ? MAP.flug.lz[FLG.m[4]] : null, c = myCraft(), mine = c && FLG.m && FLG.m[7] === c.id;
    if (m.k === 'go' && mine) announce('Trupp kommt an Bord', 'Am Boden bleiben, bis alle sitzen', 2.2);
    else if (m.k === 'in' && mine) Snd.step(null, 0.3);
    else if (m.k === 'board') { announce('Trupp an Bord', nx ? 'Ziel: ' + nx.n : '', 3); Snd.level(); }
    else if (m.k === 'out') announce('Trupp steigt aus', 'Kurz am Boden bleiben', 2);
    else if (m.k === 'done') { announce('Trupp abgesetzt!', m.n + '. Auftrag geschafft', 3); Snd.streak(); }
    else if (m.k === 'next') setTimeout(() => { const g = flugGoal(); if (g && g.load) announce('Nächster Auftrag', 'Trupp aufnehmen: ' + g.Z.n, 2.6); }, 120);
    else if (m.k === 'lost') announce('Trupp verloren', 'Ein neuer Trupp wartet: ' + (go ? go.Z.n : ''), 3.5);
  },
  gad(m, t) { const g = { id: m.id, k: m.k, p: m.p, yaw: m.yaw, owner: m.owner, team: m.team, t0: t }; GADS.set(m.id, g); if (m.k === 'shield') { S.dynSet(m.id, S.shieldBox(g)); Snd.shield(m.p); } else if (m.owner !== myId) Snd.place(m.p); },
  gadx(m) {
    const g = GADS.get(m.id); GADS.delete(m.id);
    if (g && g.k === 'shield') { S.dynDel(m.id); if (m.brk) { Snd.crash(g.p); for (let i = 0; i < 14; i++) parts.push({ p: [g.p[0] + rnd(-0.6, 0.6), g.p[1] + rnd(0.2, 1.2), g.p[2] + rnd(-0.6, 0.6)], v: [rnd(-2, 2), rnd(0.5, 3), rnd(-2, 2)], life: 0.8, max: 0.8, s0: 0.1, s1: 0.06, c: [0.4, 0.45, 0.5], a: 1, soft: 0.6, g: 12 }); } }
  },
  ammo(m) {
    if (m.nd) me.nades = { he: m.nd.he || 0, flash: m.nd.flash || 0, smoke: m.nd.smoke || 0 };
    if (typeof m.tn === 'number') me.toolN = m.tn;
    if (mode === 'zombies') { zFill(0); zFill(1); }
    if (m.full) return; // Max. Munition: Ansage kommt mit 'zpow'
    Snd.magin(); announce('Munition aufgefüllt', m.owner && m.owner !== myId && players.get(m.owner) ? 'Paket von ' + players.get(m.owner).name : '', 1.2);
  },
  hp(m) { me.hp = m.hp; if (m.heal === 2) return; if (m.heal) { Snd.heal(); announce(mode === 'zombies' ? 'Geheilt' : '+50 HP', mode === 'zombies' ? 'Volle Gesundheit' : 'Medipack', 1.2); } },
  hitc(m) {
    fx.hit = 1; fx.dmgNum = 1; $('dmgnum').textContent = '-' + m.dmg; $('hit').className = 'hud' + (m.z === 0 ? ' hs' : '');
    Snd.hit(m.z === 0);
  },
  kill(m, t) {
    const k = players.get(m.k), v = players.get(m.v);
    if (v) { v.alive = false; v.deadAt = t; v.lvl = m.vl; v.deaths = m.vd; v.kills = m.vk; }
    if (k) { k.lvl = m.kl; k.kills = m.kk; k.prog = m.kp || 0; }
    if (v) v.prog = m.vp || 0;
    if (m.k === myId) { me.prog = m.kp || 0; me.streak = m.kst || 0; }
    if (m.v === myId) { me.streak = 0; me.jugg = false; me.missile = null; if (me.veh) { const vv = VH.get(me.veh.id); if (vv) vv.local = false; me.veh = null; } }
    if (m.v === myId) me.prog = m.vp || 0;
    feed(k, v, m.w, m.hs, m.k === myId || m.v === myId);
    if (v) for (let i = 0; i < 10; i++) parts.push({ p: [v.pos[0], v.pos[1] + 1.1, v.pos[2]], v: [rnd(-2, 2), rnd(0.5, 3.5), rnd(-2, 2)], life: 0.6, max: 0.6, s0: 0.09, s1: 0.04, c: [0.6, 0.03, 0.03], a: 0.95, soft: 0.5, g: 9 });
    if (m.v === myId) {
      me.alive = false; me.deadAt = t; me.killerId = m.k; me.sa = null; me.adsWant = false; me.ads = 0; me.reload = null; me.hp = 0; mouseDown = false; me.loAt = t + 1.4; me.hook = null; bactStop();
      if (kcStart(m.k, t, m.w, m.hs) || roundMode()) me.loAt = 0; // Loadout erst nach der Killcam (Rundenmodi: gar nicht, Zuschauen)
      const lost = mode === 'gungame' && m.vl < me.lvl; me.lvl = m.vl; buildLadder();
      Snd.death();
      if (mode === 'zombies') { me.loAt = 0; closeShop(); }
      if (m.w === 'zombie') announce('Von Zombies erwischt', 'Du kommst in der nächsten Pause zurück – hilf solange mit Zuschauen', 3); else
      announce(k && k !== v ? 'Getötet von ' + k.name : m.w === 'bomb' ? 'Von der Bombe erwischt' : 'Selbst ausgeschaltet', lost ? 'Eine Stufe verloren!' : (m.w === 'he' ? 'HE-Granate' : m.w === 'molotov' ? 'Molotow' : (WEAPONS[m.w] || S.STREAK_BY[m.w] || {}).name || ''), 2.4);
    }
    if (m.k === myId && m.v !== myId) {
      Snd.kill();
      achAdd('kills', 1);
      if (m.hs) achAdd('hs', 1);
      if (m.wb) achAdd('wallbang', 1);
      if (m.w === 'knife' || m.w === 'sword' || m.w === 'tomahawk') achAdd('melee', 1);
      if (m.w === 'bow') achAdd('bow', 1);
      if (m.w === 'he' || m.w === 'claymore' || m.w === 'mine' || m.w === 'molotov' || m.w === 'rpg') achAdd('expl', 1);
      if (mode === 'gungame' && m.kl > me.lvl) {
        setLevel(m.kl, t); Snd.level();
        const last = m.kl === LADDER.length - 1;
        announce(last ? 'Letzte Stufe!' : 'Stufe ' + (m.kl + 1), last ? 'Ein Tomahawk-Kill zum Sieg (Hieb oder Wurf)' : WEAPONS[LADDER[m.kl]].name, 2.2);
      } else if (v) announce('Kill', v.name + (roundMode() ? (sdMode() ? '  ·  +$' + S.SD.kill : '') : MODES[mode].ffa ? '  ·  ' + m.kk + '/' + dmLimit : mode === 'gungame' && m.kl < LADDER.length - 1 ? '  ·  noch ' + (KPL - (m.kp || 0)) + ' bis Stufe ' + (m.kl + 2) : ''), 1.4);
    }
  },
  nade(m, t) { nades.push({ id: m.id, k: m.k, p: m.o.slice(), v: m.v.slice(), t0: t, spin: Math.random() * 6, bounced: 0 }); Snd.throw_(m.o); },
  boom(m, t) {
    const i = nades.findIndex(n => n.id === m.id); if (i >= 0) nades.splice(i, 1);
    const p = m.p, d = Math.hypot(p[0] - cam.p[0], p[1] - cam.p[1], p[2] - cam.p[2]);
    if (m.k === 'he') {
      Snd.boom(p); me.shake = Math.max(me.shake, clamp(1.4 - d / 14, 0, 1.2)); setFlash([p[0], p[1] + 0.5, p[2]], t, 6);
      parts.push({ p: [p[0], p[1] + 0.4, p[2]], v: [0, 0, 0], life: 0.16, max: 0.16, s0: 1, s1: 5, c: [1, 0.92, 0.6], a: 1, add: true, soft: 0.2, g: 0 });
      for (let i = 0; i < 14; i++) parts.push({ p: [p[0], p[1] + 0.3, p[2]], v: [rnd(-6, 6), rnd(1, 8), rnd(-6, 6)], life: rnd(0.3, 0.6), max: 0.6, s0: rnd(0.5, 1), s1: 0.1, c: [1, rnd(0.4, 0.7), 0.1], a: 0.9, add: true, soft: 0.2, g: 6 });
      for (let i = 0; i < 12; i++) parts.push({ p: [p[0] + rnd(-1, 1), p[1] + rnd(0.2, 1.2), p[2] + rnd(-1, 1)], v: [rnd(-1.5, 1.5), rnd(0.6, 2.4), rnd(-1.5, 1.5)], life: rnd(1.2, 2.4), max: 2.4, s0: 0.8, s1: rnd(2, 3.2), c: [0.22, 0.2, 0.19], a: 0.6, soft: 0.25, g: -0.3 });
      for (let i = 0; i < 10; i++) parts.push({ p: [p[0], p[1] + 0.2, p[2]], v: [rnd(-8, 8), rnd(3, 10), rnd(-8, 8)], life: 0.9, max: 0.9, s0: 0.07, s1: 0.05, c: [0.3, 0.25, 0.2], a: 1, soft: 0.6, g: 16 });
      if (mode === 'cqb') cqbBoom('he', p, t);
    } else if (m.k === 'big') { // Rakete / Luftschlag
      const r = m.r || 7;
      Snd.boom(p); Snd.bigBoom(p); me.shake = Math.max(me.shake, clamp(1.8 - d / 22, 0, 1.6)); setFlash([p[0], p[1] + 1, p[2]], t, 10);
      parts.push({ p: [p[0], p[1] + 0.8, p[2]], v: [0, 0, 0], life: 0.22, max: 0.22, s0: 2, s1: r * 1.3, c: [1, 0.9, 0.55], a: 1, add: true, soft: 0.2, g: 0 });
      for (let i = 0; i < 26; i++) parts.push({ p: [p[0], p[1] + 0.5, p[2]], v: [rnd(-9, 9), rnd(2, 12), rnd(-9, 9)], life: rnd(0.4, 0.8), max: 0.8, s0: rnd(0.8, 1.6), s1: 0.2, c: [1, rnd(0.35, 0.65), 0.1], a: 0.9, add: true, soft: 0.2, g: 6 });
      for (let i = 0; i < 18; i++) parts.push({ p: [p[0] + rnd(-2, 2), p[1] + rnd(0.3, 2), p[2] + rnd(-2, 2)], v: [rnd(-2, 2), rnd(1, 3.5), rnd(-2, 2)], life: rnd(2, 3.5), max: 3.5, s0: 1.4, s1: rnd(3.5, 5.5), c: [0.2, 0.19, 0.18], a: 0.65, soft: 0.25, g: -0.3 });
      for (let i = 0; i < 16; i++) parts.push({ p: [p[0], p[1] + 0.3, p[2]], v: [rnd(-12, 12), rnd(4, 14), rnd(-12, 12)], life: 1.1, max: 1.1, s0: 0.1, s1: 0.07, c: [0.3, 0.25, 0.2], a: 1, soft: 0.6, g: 16 });
    } else if (m.k === 'flash') {
      setFlash([p[0], p[1] + 0.3, p[2]], t, 12);
      parts.push({ p: [p[0], p[1] + 0.2, p[2]], v: [0, 0, 0], life: 0.12, max: 0.12, s0: 2, s1: 7, c: [1, 1, 1], a: 1, add: true, soft: 0.1, g: 0 });
      let blind = 0;
      if (me.alive && joined) {
        const e = eyePos(), fp = [p[0], p[1] + 0.2, p[2]];
        if (S.losClear(e, fp) && !inSmoke(e, fp, t)) {
          const b = lookBasis(), dd = Math.max(d, 0.1);
          const dot = ((fp[0] - e[0]) * b.f[0] + (fp[1] - e[1]) * b.f[1] + (fp[2] - e[2]) * b.f[2]) / dd;
          blind = clamp(1.25 - d / 26, 0, 1) * (dot > 0.25 ? 1 : dot > -0.3 ? 0.55 : 0.25);
          if (blind > 0.05) { me.flashDur = 0.6 + blind * 3.2; me.flashUntil = Math.max(me.flashUntil, t + me.flashDur); }
        }
      }
      Snd.flash(p, blind);
      if (mode === 'cqb') cqbBoom('flash', p, t);
    } else if (m.k === 'smoke') { smokes.push(mkSmoke([p[0], p[1] + 1.2, p[2]], t)); Snd.hiss(p); }
    else if (m.k === 'molo') { Snd.glass(p); for (let i = 0; i < 8; i++) parts.push({ p: p.slice(), v: [rnd(-2, 2), rnd(0.5, 2.5), rnd(-2, 2)], life: 0.5, max: 0.5, s0: 0.05, s1: 0.03, c: [0.5, 0.7, 0.55], a: 0.9, soft: 0.5, g: 12 }); }
    else if (m.k === 'bomb') { // Bombe: riesige Explosion
      RDc.bs = 0; RDc.bp = null;
      NET.boom({ id: -1, k: 'big', p, r: 9 }, t);
      for (let i = 0; i < 30; i++) parts.push({ p: [p[0] + rnd(-3, 3), p[1] + rnd(0.5, 4), p[2] + rnd(-3, 3)], v: [rnd(-3, 3), rnd(2, 6), rnd(-3, 3)], life: rnd(2.5, 4.5), max: 4.5, s0: 2, s1: rnd(5, 8), c: [0.18, 0.17, 0.16], a: 0.7, soft: 0.25, g: -0.4 });
      me.shake = Math.max(me.shake, clamp(2.2 - d / 30, 0.3, 2));
    }
  },
  item(m) { items[m.id] = !!m.on; },
  // Spezialpfeile (Bogenmodus): Liegeplätze, eigener Vorrat, Brandflächen
  apks(m) { APK = Array.isArray(m.l) ? m.l.slice() : []; },
  apk(m) {
    APK[m.id] = m.k || '';
    const P = MAP.apick && MAP.apick[m.id];
    if (m.by && m.got && P) { Snd.pickup(P); if (m.by !== myId) { const by = players.get(m.by); if (by && Math.hypot(P[0] - me.p[0], P[2] - me.p[2]) < 25) announce(by.name + ': ' + S.ARROWS[m.got].n, '', 1.2); } }
  },
  sa(m) {
    const A = S.ARROWS[m.k]; me.sa = A && m.n > 0 ? { k: m.k, n: m.n | 0 } : null;
    if (A) announce(A.n + ' ×' + m.n, A.d + ' · ersetzt deine nächsten Pfeile', 2);
  },
  afire(m, t) {
    if (!Array.isArray(m.p)) return;
    if (m.off) { const F = FIRES.find(f => Math.hypot(f.p[0] - m.p[0], f.p[2] - m.p[2]) < 0.2); if (F) F.until = Math.min(F.until, t + 0.5); return; }
    FIRES.push({ p: m.p.slice(), t0: t, until: t + (+m.d || 5), r: +m.r || 0 }); if (FIRES.length > 16) FIRES.shift(); Snd.ignite(m.p);
  },
  win(m, t) {
    gameState = 'end'; if (luft()) closeShop(); me.adsWant = false; fx.msgUntil = 0;
    const rows = [...players.values()].sort((a, b) => mode !== 'gungame' ? b.kills - a.kills : (b.lvl - a.lvl || b.kills - a.kills)).slice(0, 3);
    const el = $('win'); el.textContent = '';
    if (m.zombie) {
      el.textContent = '';
      mk('h1', '', 'Überrannt!', el).style.color = '#7bd35a';
      mk('p', '', 'Ihr habt bis Welle ' + m.wave + ' durchgehalten · ' + m.kills + ' Zombies erledigt' + (m.wave >= 5 ? ' · Glückspaket für alle!' : ''), el);
      const ol2 = mk('ol', '', '', el);
      [...players.values()].filter(p => !p.bot).sort((a, b) => b.kills - a.kills).slice(0, 4).forEach((p, i) => mk('li', '', (i + 1) + '.  ' + p.name + '  ·  ' + p.kills + ' Zombies', ol2));
      mk('p', '', '', el).id = 'wincd';
      el.style.display = 'flex'; fx.winUntil = t + m.ms / 1000; Snd.death(); closeShop();
      return;
    }
    const mine = players.get(myId), myWin = m.team !== undefined ? !!(mine && mine.team === m.team) : m.id === myId;
    if (myWin) achAdd('wins', 1);
    const h1 = mk('h1', '', m.team !== undefined ? (myWin ? 'Dein Team gewinnt!' : m.name + ' gewinnt!') : (myWin ? 'Du gewinnst!' : m.name + ' gewinnt!'), el);
    if (m.team !== undefined) h1.style.color = TEAMS[m.team].css;
    if (Array.isArray(m.rw)) for (const [id, n] of m.rw) RDc.rw.set(id, n);
    mk('p', '', m.mode === 'sd' ? 'Blau ' + m.score[0] + ' : ' + m.score[1] + ' Rot – Runden gewonnen' : m.mode === 'luft' ? (m.team ? 'Der Stützpunkt hält: Blau hatte am Ende ' + m.zones + ' von vier nötigen Zonen' : 'Vier von fünf Zonen erobert') : m.mode === 'duel' ? (RDc.rw.get(m.id) || S.DUEL.win) + ' Runden gewonnen – Duell beendet' : m.mode === 'ctp' ? 'Blau ' + m.score[0] + ' : ' + m.score[1] + ' Rot – ' + (MAP.points.length > 1 ? 'Punkte gehalten' : 'Punkt gehalten') : MODES[m.mode] && MODES[m.mode].ffa ? dmLimit + ' Kills – Runde beendet' : 'Tomahawk-Kill – Runde beendet', el);
    const ol = mk('ol', '', '', el);
    const rows2 = m.mode === 'duel' ? [...players.values()].sort((a, b) => (RDc.rw.get(b.id) || 0) - (RDc.rw.get(a.id) || 0) || b.kills - a.kills).slice(0, 3) : rows;
    rows2.forEach((p, i) => mk('li', '', (i + 1) + '.  ' + p.name + '  ·  ' + (m.mode === 'duel' ? (RDc.rw.get(p.id) || 0) + ' Runden  ·  ' : mode !== 'gungame' ? '' : 'Stufe ' + (p.lvl + 1) + '  ·  ') + p.kills + ' Kills', ol));
    mk('div', '', '', el).id = 'vote'; VOTE.opts = Array.isArray(m.vote) ? m.vote : null; VOTE.c = []; VOTE.mine = -1; renderVote();
    mk('p', '', '', el).id = 'wincd';
    KC = null; bactStop();
    el.style.display = 'flex'; fx.winUntil = t + m.ms / 1000;
    Snd.win();
  },
  pack(m) {
    PK.reel = m.reel; PK.win = m.win; PK.item = m.item;
    setTimeout(openPack, 1600);
  },
  reset() {
    rdClear(); KC = null; me.hook = null; GADS.clear(); S.dynClear(); // Host räumt Werkzeuge beim Rundenstart ohne Einzelmeldung ab
    gameState = 'play'; $('win').style.display = 'none'; nades = []; smokes = []; decals = []; items = items.map(() => true); FIRES = [];
    CP.score = [0, 0]; CP.pts = []; me.prog = 0;
    for (const p of players.values()) { p.lvl = 0; p.prog = 0; p.kills = 0; p.deaths = 0; p.alive = false; p.deadAt = -9; }
    me.lvl = 0; buildLadder();
    me.streak = 0; me.ks = []; me.jugg = false; me.missile = null; DRONES = []; AIRS = []; KM.clear();
    $('feed').textContent = ''; if (!roundMode()) announce('Neue Runde', MODES[mode].n + ' · ' + MAPS[mapId].n, 2);
  },
  chat(m) { if (!m.id) return chatLine(null, m.m); const p = players.get(m.id); chatLine(p ? p.name : '?', m.m); },
  pings(m) { for (const e of m.l) { const p = players.get(e[0]); if (p) p.ping = e[1]; } },
  pong(m, t) {
    const d = Math.max(0, performance.now() - m.c);
    if (NETSTAT.rtt > 0) NETSTAT.jitter += (Math.abs(d - NETSTAT.rtt) - NETSTAT.jitter) / 8;
    NETSTAT.rtt = NETSTAT.rtt > 0 ? NETSTAT.rtt * 0.75 + d * 0.25 : d;
    rtt = NETSTAT.rtt;
    if (typeof m.st === 'number') {
      const off = t - (m.st + d / 2) / 1000;
      NETSTAT.clockOff = NETSTAT.clockInit ? lerp(NETSTAT.clockOff, off, 0.15) : off;
      NETSTAT.clockInit = true;
    }
    netUpdateInterp();
  },
  skill(m) { botSkill = m.n; $('skill').value = m.n; }
};
setInterval(() => { if (joined) sendFast({ t: 'ping', c: performance.now(), rtt: Math.round(NETSTAT.rtt) }); }, 1000);

// ============================================================== Effekte
const fx = { hit: 0, dmgNum: 0, vign: 0, dir: 0, dirYaw: 0, msgUntil: 0, winUntil: 0, vmFlash: -9, lightT: -9, lightP: [0, 0, 0], lightI: 0 };
function setFlash(p, t, i) { fx.lightT = t; fx.lightP = p.slice(); fx.lightI = i; }
function mkSmoke(p, t0) {
  const puffs = [];
  for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 2.3; puffs.push({ o: [Math.cos(a) * r, rnd(-1.0, 1.3), Math.sin(a) * r], s: rnd(1.5, 2.3), ph: Math.random() * 6, c: rnd(0.68, 0.8) }); }
  puffs.push({ o: [0, 0, 0], s: 2.4, ph: 0, c: 0.74 });
  return { p, t0, puffs };
}
function smokeFade(s, t) { const age = t - s.t0, D = NADES.smoke.duration; return age < 0 || age > D ? 0 : Math.min(1, age / 0.5) * (age > D - 2.5 ? (D - age) / 2.5 : 1); }
function inSmoke(a, b, t) { for (const s of smokes) if (smokeFade(s, t) > 0.4 && S.segSphere(a, b, s.p, NADES.smoke.radius * 0.9)) return true; return false; }
function addTracer(a, b) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(d[0], d[1], d[2]);
  if (len < 1.5) return;
  if (tracers.length > 80) tracers.shift();
  tracers.push({ a: a.slice(), d: [d[0] / len, d[1] / len, d[2] / len], len, t0: now() });
}
// Art des Einschlags je Material: 0 Stein/Putz, 1 Metall, 2 Holz, 3 Glas, 4 Erde/Sand/Gras
const HIT_KIND = { 0: 0, 1: 4, 7: 2, 8: 1, 9: 3, 12: 4, 13: 3, 14: 1 };
// Fläche an einem Trefferpunkt suchen (für Schüsse anderer, die nur den Endpunkt melden): kurzer Strahl entlang der Flugrichtung d
function surfAt(p, d) {
  const h = S.rayBoxes(p[0] - d[0] * 0.25, p[1] - d[1] * 0.25, p[2] - d[2] * 0.25, d[0], d[1], d[2], 0.5);
  return h && Math.abs(h.t - 0.25) < 0.2 ? h : null;
}
function dirTo(a, b) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; }
function addDecal(p, hit, kind) {
  const b = hit.b;
  if (kind === 4 || (b && (b.gid || b.rig || b.inv || b.nd || (MD.ok && b.h)))) return; // Erde, Schutzschild oder 3D-Modell: dort säße das Loch in der Luft
  if (decals.length > 120) decals.shift();
  const ax = hit.ax, q = p.slice(), R = ax === 0 ? [0, 0, 1] : [1, 0, 0], U = ax === 1 ? [0, 0, 1] : [0, 1, 0], ri = ax === 0 ? 2 : 0, ui = ax === 1 ? 2 : 1;
  const lo = b ? [b.x0, b.y0, b.z0] : null, hi = b ? [b.x1, b.y1, b.z1] : null;
  if (b) q[ax] = hit.sg > 0 ? hi[ax] : lo[ax]; // genau auf die Fläche (gemeldete Punkte sind gerundet)
  q[ax] += hit.sg * 0.006;
  const sun = MAP.env.sun, o = [q[0], q[1], q[2]]; o[ax] += hit.sg * 0.05;
  const lit = sun[ax] * hit.sg > 0 && !S.rayBoxes(o[0], o[1], o[2], sun[0], sun[1], sun[2], 80);
  decals.push({ p: q, R, U, k: kind, s: [0.1, 0.055, 0.085, 0.16][kind] * rnd(0.85, 1.2), r: Math.random() * 40, a: lit ? 1 : 0.42, b: b ? [q[ri] - lo[ri], hi[ri] - q[ri], q[ui] - lo[ui], hi[ui] - q[ui]] : [9, 9, 9, 9] });
}
// hit = Strahltreffer {ax, sg, b} oder null; kind erzwingt die Art (z. B. 1 = Metall bei Fahrzeugen)
function impactFx(p, hit, kind) {
  const b = hit && hit.b, k = kind !== undefined ? kind : b ? (b.m === 11 && Math.max(...b.c) - Math.min(...b.c) < 0.12 ? 1 : HIT_KIND[b.m] || 0) : // graues Dach-/Wandprofil = Blech
    hit && MAP.terrain ? 4 : 0;
  if (hit) addDecal(p, hit, k);
  const n = [0, 0, 0]; if (hit) n[hit.ax] = hit.sg; else n[1] = 0.4;
  const fly = (v, side) => [n[0] * v + rnd(-side, side), n[1] * v + rnd(-side, side) + 0.4, n[2] * v + rnd(-side, side)];
  const bc = b ? b.c : [0.75, 0.68, 0.55], dust = k === 4 && !b ? [0.42, 0.35, 0.25] : bc.map((v, i) => v * 0.55 + [0.34, 0.32, 0.29][i]);
  if (k === 1) {
    for (let i = 0; i < 7; i++) parts.push({ p: p.slice(), v: fly(rnd(1.5, 5), 2.6), life: rnd(0.12, 0.32), max: 0.32, s0: 0.013, s1: 0.006, c: [1, rnd(0.65, 0.9), 0.35], a: 1, add: true, soft: 0.3, g: 12, st: 0.03 });
    parts.push({ p: p.slice(), v: [0, 0, 0], life: 0.06, max: 0.06, s0: 0.12, s1: 0.05, c: [1, 0.8, 0.45], a: 0.8, add: true, soft: 0.05, g: 0 });
    return;
  }
  if (k === 2) for (let i = 0; i < 6; i++) parts.push({ p: p.slice(), v: fly(rnd(1, 3), 1.3), life: rnd(0.3, 0.6), max: 0.6, s0: 0.014, s1: 0.01, c: [bc[0] * rnd(0.9, 1.3), bc[1] * rnd(0.9, 1.3), bc[2]], a: 1, soft: 0.7, g: 10, st: 0.02 });
  else if (k === 3) for (let i = 0; i < 7; i++) parts.push({ p: p.slice(), v: fly(rnd(0.6, 2.4), 1.2), life: rnd(0.3, 0.6), max: 0.6, s0: 0.018, s1: 0.012, c: [0.8, 0.92, 1], a: 0.8, soft: 0.8, g: 11 });
  else for (let i = 0; i < 5; i++) parts.push({ p: p.slice(), v: fly(rnd(1, 3.2), 1.2), life: rnd(0.25, 0.5), max: 0.5, s0: rnd(0.012, 0.024), s1: 0.01, c: dust.map(v => v * 0.75), a: 1, soft: 0.8, g: 11 });
  if (k !== 3) for (let i = 0; i < 3; i++) parts.push({ p: p.slice(), v: [n[0] * rnd(0.3, 1.3) + rnd(-0.3, 0.3), n[1] * rnd(0.3, 1.3) + rnd(0, 0.5), n[2] * rnd(0.3, 1.3) + rnd(-0.3, 0.3)], life: rnd(0.4, 0.8), max: 0.8, s0: 0.05, s1: rnd(0.22, 0.38), c: dust, a: k === 2 ? 0.25 : 0.42, soft: 0.05, g: -0.1 });
}
function bloodFx(p) {
  for (let i = 0; i < 9; i++) parts.push({ p: p.slice(), v: [rnd(-1.6, 1.6), rnd(-0.2, 2), rnd(-1.6, 1.6)], life: rnd(0.25, 0.45), max: 0.45, s0: rnd(0.012, 0.028), s1: 0.01, c: [0.5, 0.02, 0.02], a: 1, soft: 0.6, g: 9, st: 0.02 });
  for (let i = 0; i < 2; i++) parts.push({ p: p.slice(), v: [rnd(-0.4, 0.4), rnd(0, 0.5), rnd(-0.4, 0.4)], life: 0.3, max: 0.3, s0: 0.06, s1: 0.2, c: [0.45, 0.03, 0.03], a: 0.4, soft: 0, g: 0 });
}
// Hülsen und Magazine: fallen auf den Boden darunter, springen einmal und bleiben liegen
function addObj(p, v, size, col, life) {
  if (objs.length > 70) objs.shift();
  objs.push({ p: p.slice(), v, size, col, life, max: life, ry: Math.random() * 6, rx: 0, spin: rnd(-14, 14), gy: S.groundAt(p[0], p[1], p[2]), bounces: 0 });
}
function ejectCasing(pos, b, vel, shell) {
  const v = [b.r[0] * rnd(1.8, 2.8) + b.u[0] * rnd(1, 2) + vel[0] * 0.8, b.r[1] * rnd(1.8, 2.8) + b.u[1] * rnd(1, 2) + 0.6, b.r[2] * rnd(1.8, 2.8) + b.u[2] * rnd(1, 2) + vel[2] * 0.8];
  addObj(pos, v, shell ? [0.022, 0.022, 0.06] : [0.012, 0.012, 0.03], shell ? K.shell : K.brass, 6);
}
function stepObjs(dt) {
  for (let i = objs.length - 1; i >= 0; i--) {
    const o = objs[i]; o.life -= dt;
    if (o.life <= 0) { objs.splice(i, 1); continue; }
    if (o.rest) continue;
    o.v[1] -= 16 * dt;
    o.p[0] += o.v[0] * dt; o.p[1] += o.v[1] * dt; o.p[2] += o.v[2] * dt;
    o.ry += o.spin * dt; o.rx += o.spin * 0.7 * dt;
    const floor = o.gy + o.size[1] / 2;
    if (o.p[1] <= floor) {
      o.p[1] = floor;
      if (o.bounces < 1 && Math.abs(o.v[1]) > 1.2) { o.v[1] = -o.v[1] * 0.35; o.v[0] *= 0.5; o.v[2] *= 0.5; o.spin *= 0.5; o.bounces++; if (o.size[2] < 0.05) Snd.tink(o.p); }
      else { o.rest = true; o.rx = Math.round(o.rx / (Math.PI / 2)) * (Math.PI / 2); }
    }
  }
}

// ================================================================ Waffen
function vmWorldPos(fwd, right, down) {
  const e = eyePos(), b = lookBasis();
  return [e[0] + b.f[0] * fwd + b.r[0] * right - b.u[0] * down, e[1] + b.f[1] * fwd + b.r[1] * right - b.u[1] * down, e[2] + b.f[2] * fwd + b.r[2] * right - b.u[2] * down];
}
function fireGun(t, key, w, st) {
  if (!me.jugg) me.ammo[me.slot]--;
  me.nextFire = t + 60 / w.rpm; me.fireT = t; fx.vmFlash = t; me.protUntil = 0;
  me.cyc = w.bolt || key === 'shotgun' ? { key, t0: t, iv: 60 / w.rpm, ev: {} } : null;
  const eye = eyePos(), b = lookBasis(), a = me.ads;
  const ends = [], hits = [], gadHit = new Set();
  const mz = vmWorldPos(0.75, 0.16 * (1 - a), 0.12 * (1 - a) + 0.05 * a);
  const spread = me.spreadNow;
  let rgHitThisShot = false;
  if (RG.st === 'run') RG.shots++;
  if (RG.pk.st === 'run') RG.pk.shots++;
  const rot0 = Math.random() * 6.283;
  for (let i = 0; i < w.pellets; i++) {
    // Schrotflinte: festes Muster (Mitte, innerer Ring 3, äußerer Ring 5) mit wenig Zufall – zuverlässig auf kurze Distanz
    const pr = w.pattern ? (i === 0 ? [0, 0.06] : i < 4 ? [rot0 + i * 2.094, 0.42] : [rot0 + 0.63 + i * 1.2566, 0.92]) : null;
    const an = pr ? pr[0] + rnd(-0.15, 0.15) : Math.random() * 6.283, r = pr ? spread * pr[1] * rnd(0.88, 1.12) : spread * (Math.random() + Math.random()) * 0.7;
    let dx = b.f[0] + (b.r[0] * Math.cos(an) + b.u[0] * Math.sin(an)) * r, dy = b.f[1] + (b.u[1] * Math.sin(an)) * r, dz = b.f[2] + (b.r[2] * Math.cos(an) + b.u[2] * Math.sin(an)) * r;
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    // Durchschuss: die Kugel geht durch dünne Wände/Kisten/Autos (je nach Waffe), der Host rechnet den Schaden nach
    const pt = S.penTrace(eye[0], eye[1], eye[2], dx, dy, dz, 300, w.pen || 0), mh = pt.hit;
    let best = pt.t, hit = null, zone = 1;
    for (const p of players.values()) {
      if (p.id === myId || !p.alive) continue;
      const rr = S.rayPlayer(eye[0], eye[1], eye[2], dx, dy, dz, p.pos, p.fl & 1);
      if (rr && rr.t < best) { best = rr.t; hit = p; zone = rr.zone; }
    }
    let zh = null;
    for (const z of ZB.list.values()) { // Zombie-Hitbox = Spieler-Hitbox, skaliert
      const sc = S.ZTYPES[z.type].s, o2 = [z.pos[0] + (eye[0] - z.pos[0]) / sc, z.pos[1] + (eye[1] - z.pos[1]) / sc, z.pos[2] + (eye[2] - z.pos[2]) / sc];
      const rr = S.rayPlayer(o2[0], o2[1], o2[2], dx, dy, dz, z.pos, 0);
      if (rr && rr.t * sc < best) { best = rr.t * sc; hit = null; zh = { z, zone: rr.zone }; }
    }
    const th = rangeRay(eye, dx, dy, dz, best);
    if (th) { best = th.t; hit = null; zh = null; }
    let vh = null; // Fahrzeuge fangen Kugeln ab (Insassen ragen oben heraus)
    for (const v of VH.values()) { if (v.dead || (me.veh && me.veh.id === v.id)) continue; const tt = S.rayVeh(eye[0], eye[1], eye[2], dx, dy, dz, v); if (tt >= 0 && tt < best) { best = tt; vh = v; hit = null; zh = null; } }
    let gh = null; // Claymores und Minen lassen sich anschießen und explodieren dabei
    for (const g of GADS.values()) { const tt = S.rayGad(eye[0], eye[1], eye[2], dx, dy, dz, g); if (tt >= 0 && tt < best) { best = tt; gh = g; vh = null; hit = null; zh = null; } }
    const tgx = tgHit(eye, [dx, dy, dz], best); if (tgx) { best = tgx.t; hit = null; zh = null; vh = null; gh = null; }
    const end = [eye[0] + dx * best, eye[1] + dy * best, eye[2] + dz * best];
    ends.push(end.map(v => Math.round(v * 100) / 100));
    if (tgx) { hits.push({ tid: tgx.i + 1, z: 1, p: end.map(v => Math.round(v * 100) / 100) }); impactFx(end, null, 1); }
    else if (gh) {
      if (!gadHit.has(gh.id)) { gadHit.add(gh.id); hits.push({ gid: gh.id, z: 1, p: end.map(v => Math.round(v * 100) / 100) }); fx.hit = 1; $('hit').className = 'hud'; Snd.hit(false); }
      impactFx(end, null); Snd.tink(end);
    } else if (vh) { hits.push({ vid: vh.id, z: 1, p: end.map(v => Math.round(v * 100) / 100) }); impactFx(end, null, 1); Snd.tink(end); }
    else if (zh) { hits.push({ zid: zh.z.id, z: zh.zone, p: end }); bloodFx(end); }
    else if (th) { if (i === 0 || !rgHitThisShot) rangeHit(th, t); rgHitThisShot = true; impactFx(end, th.g.fixed ? { ax: 2, sg: 1 } : null); }
    else if (hit) { hits.push({ id: hit.id, z: zone, p: end }); bloodFx(end); }
    else if (luft() && mh && mh.b && mh.b.rig) { hits.push({ vid: mh.b.rig, z: 1, p: end.map(v => Math.round(v * 100) / 100) }); impactFx(end, mh); Snd.tink(end); }
    else if (mh && mh.b && mh.b.gid) { hits.push({ gid: mh.b.gid, z: 1, p: end.map(v => Math.round(v * 100) / 100) }); impactFx(end, mh); Snd.tink(end); } // Schutzschild
    else if (mh) impactFx(end, mh);
    for (const wl of pt.walls) if (wl[0] < best - 0.02) { // Ein- und Austrittslöcher
      const en = wl.map(q => [eye[0] + dx * q, eye[1] + dy * q, eye[2] + dz * q]);
      impactFx(en[0], surfAt(en[0], [dx, dy, dz])); impactFx(en[1], surfAt(en[1], [-dx, -dy, -dz]));
    }
    if (!st.sup) addTracer(mz, end);
  }
  const rc = st.recoil * (st.bipod && me.crouch && me.onGround && !me.slide ? 0.5 : 1); // Zweibein stützt im Ducken
  const kick = w.kick * rc * (1 - 0.2 * a) * rnd(0.8, 1.2);
  me.pitch = clamp(me.pitch + kick, -1.55, 1.55); me.recoilAcc += kick;
  me.yaw += w.kick * rc * 0.4 * rnd(-1, 1) + (w.auto ? Math.sin(t * 2.2) * w.kick * 0.25 : 0);
  me.bloom = Math.min(me.bloom + w.bloom, w.bloom * 9);
  Snd.shot(key, null, st.sup);
  if (!st.sup && !st.noflash) setFlash(mz, t, w.pattern ? 2.6 : 1.6);
  if (w.pattern) { // Breacher: Rauchwolke vor der Mündung, kurzer Rumms in der Kamera
    me.shake = Math.max(me.shake || 0, 0.07);
    for (let i = 0; i < 5; i++) parts.push({ p: [mz[0] + b.f[0] * 0.25, mz[1] + b.f[1] * 0.25, mz[2] + b.f[2] * 0.25], v: [b.f[0] * rnd(1.5, 3.5) + rnd(-0.3, 0.3), b.f[1] * 2 + rnd(0.1, 0.5), b.f[2] * rnd(1.5, 3.5) + rnd(-0.3, 0.3)],
      life: rnd(0.4, 0.8), max: 0.8, s0: 0.1, s1: rnd(0.35, 0.55), c: [0.72, 0.72, 0.7], a: 0.32, soft: 0.6, g: -0.3 });
  }
  if (w.rk === 'mag' && !w.bolt) ejectCasing(vmWorldPos(0.3, 0.12, 0.06), b, me.v, false);
  netFlush(t);
  send({ t: 'shot', w: me.slot, o: eye, e: ends, hits, idly: netIdly() });
}
function knifeAttack(t, w) {
  me.nextFire = t + 60 / w.rpm; me.swingT = t; me.protUntil = 0;
  const sword = w.cls === 'sword';
  const saber = sword && me.lo && me.lo.skin && S.FINISHES[me.lo.skin.sword] && S.FINISHES[me.lo.skin.sword].laser;
  if (saber) Snd.saber(); else if (sword || w.cls === 'axe') Snd.sword(); else Snd.knife();
  const eye = eyePos(); let best = null, thBest = null;
  for (const off of sword ? [0, -0.16, 0.16, -0.32, 0.32, -0.48, 0.48] : [0, -0.14, 0.14, -0.28, 0.28]) {
    const b = basis(me.yaw + off, me.pitch);
    const mh = S.rayBoxes(eye[0], eye[1], eye[2], b.f[0], b.f[1], b.f[2], w.range);
    const lim = mh ? mh.t : w.range;
    for (const p of players.values()) {
      if (p.id === myId || !p.alive) continue;
      const rr = S.rayPlayer(eye[0], eye[1], eye[2], b.f[0], b.f[1], b.f[2], p.pos, p.fl & 1);
      if (rr && rr.t < lim && (!best || rr.t < best.t)) best = { t: rr.t, id: p.id, p: [eye[0] + b.f[0] * rr.t, eye[1] + b.f[1] * rr.t, eye[2] + b.f[2] * rr.t] };
    }
    if (!best || best.zid === undefined) for (const z of ZB.list.values()) {
      const sc = S.ZTYPES[z.type].s, o2 = [z.pos[0] + (eye[0] - z.pos[0]) / sc, z.pos[1] + (eye[1] - z.pos[1]) / sc, z.pos[2] + (eye[2] - z.pos[2]) / sc];
      const rr = S.rayPlayer(o2[0], o2[1], o2[2], b.f[0], b.f[1], b.f[2], z.pos, 0);
      if (rr && rr.t * sc < lim && (!best || rr.t * sc < best.t)) best = { t: rr.t * sc, zid: z.id, p: [eye[0] + b.f[0] * rr.t * sc, eye[1] + b.f[1] * rr.t * sc, eye[2] + b.f[2] * rr.t * sc] };
    }
    for (const g of GADS.values()) {
      const tt = S.rayGad(eye[0], eye[1], eye[2], b.f[0], b.f[1], b.f[2], g);
      if (tt >= 0 && tt < lim && (!best || tt < best.t)) best = { t: tt, gid: g.id, p: [eye[0] + b.f[0] * tt, eye[1] + b.f[1] * tt, eye[2] + b.f[2] * tt] };
    }
    if (!thBest) { const th = rangeRay(eye, b.f[0], b.f[1], b.f[2], lim); if (th) thBest = th; }
    if (best) break;
  }
  if (best && !best.gid) bloodFx(best.p);
  else if (best && best.gid) { impactFx(best.p, null); Snd.tink(best.p); }
  else if (thBest) { rangeHit(thBest, t); }
  netFlush(t);
  send({ t: 'shot', w: me.slot, o: eye, e: [], hits: best ? [best.gid ? { gid: best.gid, z: 1, p: best.p } : best.zid ? { zid: best.zid, z: 1, p: best.p } : { id: best.id, z: 1, p: best.p }] : [], idly: netIdly() });
}
// ------------------------------------------------------- Bogen und Pfeile
// Maus halten = spannen (0 … 1 in w.drawT Sekunden), loslassen = Pfeil. Der Pfeil fliegt als Geschoss mit Fallkurve;
// trifft er, meldet der Schütze den Treffer ('ahit'), der Host prüft ihn gegen die gemerkte Flugbahn.
const BOW = { BRACE: 0.15, PULL: 0.42 };
let arrows = [], arrowSeq = 0;
function addArrow(o, v, mine, id, owner, sk, kind) {
  if (arrows.length > 60) arrows.shift();
  const sp = Math.hypot(v[0], v[1], v[2]) || 1, toma = kind === 'toma';
  arrows.push({ p: o.slice(), v: v.slice(), d: [v[0] / sp, v[1] / sp, v[2] / sp], t0: now(), mine, id, owner, stuck: 0, sk: sk || '', toma, g: toma ? WEAPONS.tomahawk.throwG : S.ARROW_G });
}
// ------------------------------------------------------- Tomahawk werfen und aufheben
// Rechtsklick wirft (Flugbahn wie ein Pfeil, eigene Schwerkraft); der Tomahawk steckt dann in Wand/Boden bzw. fällt beim Opfer herunter.
// Drüberlaufen hebt ihn auf, nach throwBack Sekunden ist er ohnehin wieder da. Solange er fehlt, gibt es mit ihm keinen Hieb.
function throwToma(t, w) {
  const eye = eyePos(), b = lookBasis(), sp = w.throwV;
  let dx = b.f[0], dy = b.f[1] + 0.05, dz = b.f[2]; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
  const v = [dx * sp, dy * sp, dz * sp].map(x => Math.round(x * 100) / 100), id = ++arrowSeq;
  me.tomaOut = t; me.tomaThrowT = t; me.nextFire = t + 0.5; me.protUntil = 0;
  addArrow(eye, v, true, id, myId, '', 'toma');
  if (RG.st === 'run') RG.shots++;
  if (RG.pk.st === 'run') RG.pk.shots++;
  Snd.sword();
  netFlush(t);
  send({ t: 'shot', w: me.slot, o: eye, e: [], hits: [], a: { id, v }, idly: netIdly() });
  if (me.slot !== 0 && curKey(0) && curKey(0) !== 'tomahawk') { me.lastSlot = 0; me.autoBack = t + 0.45; } // zurück zur Hauptwaffe
}
function tomaTick(t) {
  if (!me.tomaOut) return;
  const A = arrows.find(a => a.toma && a.mine && a.stuck);
  const near = A && me.alive && Math.hypot(A.p[0] - me.p[0], A.p[2] - me.p[2]) < 1.6 && Math.abs(A.p[1] - (me.p[1] + 0.6)) < 1.9;
  const back = t - me.tomaOut > WEAPONS.tomahawk.throwBack;
  if (!near && !back) return;
  me.tomaOut = 0;
  for (let i = arrows.length - 1; i >= 0; i--) if (arrows[i].toma && arrows[i].mine) arrows.splice(i, 1);
  send({ t: 'tpick' });
  if (curKey() === 'tomahawk') me.switchT = t;
  if (near) { Snd.tink(A.p); $('dmgnum').textContent = 'Tomahawk aufgehoben'; fx.dmgNum = 1; }
}
function bowTick(t, dt, key, w, st, edge) {
  // Anlegen: beim Spannen kommt der Bogen hoch vors Auge (ohne Zoom – der kommt nur mit Rechtsklick), nach dem Schuss kurz oben bleiben
  const up = me.drawing || (mouseDown && me.ammo[me.slot] > 0 && !me.reload) || t - me.fireT < 0.35;
  me.bowUp = clamp((me.bowUp || 0) + (up ? dt / 0.16 : -dt / 0.32), 0, 1);
  if (me.reload) { me.draw = 0; me.drawing = false; return; }
  if (me.ammo[me.slot] <= 0) {
    me.draw = 0; me.drawing = false;
    if (mode !== 'zombies' || me.res[me.slot] > 0) startReload(t); else if (edge) { Snd.dry(); startReload(t); }
    return;
  }
  if (mouseDown) {
    if (!me.drawing) { me.drawing = true; Snd.bowDraw(); }
    me.draw = Math.min(1, (me.draw || 0) + dt / w.drawT);
  } else if (me.drawing) {
    if (me.draw >= 0.15) shootArrow(t, key, w, st); else { me.drawing = false; me.draw = 0; }
  }
}
function shootArrow(t, key, w, st) {
  const k = clamp(me.draw, 0.15, 1);
  me.ammo[me.slot]--; me.nextFire = t + 60 / w.rpm; me.fireT = t; me.protUntil = 0; me.draw = 0; me.drawing = false;
  const eye = eyePos(), b = lookBasis(), an = Math.random() * 6.283, r = me.spreadNow * (Math.random() + Math.random()) * 0.7;
  let dx = b.f[0] + (b.r[0] * Math.cos(an) + b.u[0] * Math.sin(an)) * r, dy = b.f[1] + (b.u[1] * Math.sin(an)) * r, dz = b.f[2] + (b.r[2] * Math.cos(an) + b.u[2] * Math.sin(an)) * r;
  const l = Math.hypot(dx, dy, dz), sp = w.arrow * (0.4 + 0.6 * k);
  const v = [dx / l * sp, dy / l * sp, dz / l * sp].map(x => Math.round(x * 100) / 100), id = ++arrowSeq;
  const sk = me.sa && me.sa.n > 0 && S.ARROWS[me.sa.k] ? me.sa.k : '';
  addArrow(eye, v, true, id, myId, sk);
  const a = { id, v, k: Math.round(k * 100) / 100 };
  if (sk) {
    a.sk = sk; me.sa.n--; if (me.sa.n <= 0) me.sa = null;
    if (sk === 'scatter') { // Fächer: vier weitere Pfeile links/rechts daneben (IDs fortlaufend)
      a.vs = [];
      const hy = Math.atan2(v[0], v[2]), hl = Math.hypot(v[0], v[2]);
      for (const o of [-2, -1, 1, 2]) {
        const yy = hy + o * S.ARROWS.scatter.fan + rnd(-0.008, 0.008), vy = v[1] + rnd(-0.4, 0.4) * sp * 0.012;
        const q = [Math.sin(yy) * hl, vy, Math.cos(yy) * hl].map(x => Math.round(x * 100) / 100);
        a.vs.push(q); addArrow(eye, q, true, ++arrowSeq, myId, sk);
      }
    }
  }
  if (RG.st === 'run') RG.shots++;
  if (RG.pk.st === 'run') RG.pk.shots++;
  Snd.bow(null, 0.6 + 0.4 * k);
  netFlush(t);
  send({ t: 'shot', w: me.slot, o: eye, e: [], hits: [], a, idly: netIdly() });
  startReload(t); // nächsten Pfeil einlegen
}
function stepArrows(t, dt) {
  for (let i = arrows.length - 1; i >= 0; i--) {
    const A = arrows[i];
    if (A.stuck) { if (t - A.stuck > (A.toma ? 12 : 8)) arrows.splice(i, 1); continue; }
    if (t - A.t0 > 6 || A.p[1] < -5) { arrows.splice(i, 1); continue; }
    A.v[1] -= (A.g || S.ARROW_G) * dt;
    const sp = Math.hypot(A.v[0], A.v[1], A.v[2]), step = sp * dt, d = [A.v[0] / sp, A.v[1] / sp, A.v[2] / sp], o = A.p;
    A.d = d;
    const mh = S.rayBoxes(o[0], o[1], o[2], d[0], d[1], d[2], step);
    let best = mh ? mh.t : step, hit = null, zone = 1, zh = null, gh = null;
    for (const p of players.values()) {
      if (p.id === A.owner || !p.alive) continue;
      const rr = S.rayPlayer(o[0], o[1], o[2], d[0], d[1], d[2], p.pos, p.fl & 1);
      if (rr && rr.t < best) { best = rr.t; hit = p; zone = rr.zone; }
    }
    if (A.mine) for (const z of ZB.list.values()) {
      const sc = S.ZTYPES[z.type].s, o2 = [z.pos[0] + (o[0] - z.pos[0]) / sc, z.pos[1] + (o[1] - z.pos[1]) / sc, z.pos[2] + (o[2] - z.pos[2]) / sc];
      const rr = S.rayPlayer(o2[0], o2[1], o2[2], d[0], d[1], d[2], z.pos, 0);
      if (rr && rr.t * sc < best) { best = rr.t * sc; hit = null; zh = { z, zone: rr.zone }; }
    }
    if (A.mine) for (const g of GADS.values()) {
      const tt = S.rayGad(o[0], o[1], o[2], d[0], d[1], d[2], g);
      if (tt >= 0 && tt < best) { best = tt; hit = null; zh = null; gh = g; }
    }
    const th = A.mine ? rangeRay(o, d[0], d[1], d[2], best) : null;
    if (th) { best = th.t; hit = null; zh = null; gh = null; }
    const end = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
    if (A.toma && (gh || hit || zh)) { // Tomahawk fällt beim Getroffenen herunter (zum Aufheben)
      if (gh) { impactFx(end, null); Snd.tink(end); } else bloodFx(end);
      A.p = [end[0], S.groundAt(end[0], end[1], end[2]) + 0.03, end[2]]; A.stuck = t; A.drop = 1;
      if (A.mine) send({ t: 'ahit', a: A.id, hits: [gh ? { gid: gh.id, z: 1, p: end.map(v => Math.round(v * 100) / 100) } : hit ? { id: hit.id, z: zone, p: end.map(v => Math.round(v * 100) / 100) } : { zid: zh.z.id, z: zh.zone, p: end.map(v => Math.round(v * 100) / 100) }], idly: netIdly() });
      continue;
    }
    if (gh) {
      impactFx(end, null); Snd.tink(end); arrows.splice(i, 1);
      if (A.mine) send({ t: 'ahit', a: A.id, hits: [{ gid: gh.id, z: 1, p: end.map(v => Math.round(v * 100) / 100) }], idly: netIdly() });
      continue;
    }
    if (hit || zh) {
      bloodFx(end); arrows.splice(i, 1);
      if (A.mine) send({ t: 'ahit', a: A.id, hits: [hit ? { id: hit.id, z: zone, p: end.map(v => Math.round(v * 100) / 100) } : { zid: zh.z.id, z: zh.zone, p: end.map(v => Math.round(v * 100) / 100) }], idly: netIdly() });
      continue;
    }
    if ((th || mh) && (A.sk === 'boom' || A.sk === 'fire')) { // Spezialpfeil: Einschlag melden, Effekt kommt vom Host
      arrows.splice(i, 1);
      if (A.mine) send({ t: 'aland', a: A.id, p: end.map(v => Math.round(v * 100) / 100) });
      if (A.sk === 'fire') { A.p = end; A.stuck = t; arrows.push(A); }
      continue;
    }
    if (th || mh) { // steckt in Wand oder Scheibe
      A.p = end; A.stuck = t;
      if (A.toma) { A.p = [end[0] - d[0] * 0.04, end[1] - d[1] * 0.04, end[2] - d[2] * 0.04]; if (mh && mh.ax === 1 && mh.sg > 0) A.drop = 1; } // auf dem Boden: flach liegend
      if (th) rangeHit(th, t); else impactFx(end, null);
      Snd.thunk(end);
      continue;
    }
    A.p = [o[0] + A.v[0] * dt, o[1] + A.v[1] * dt, o[2] + A.v[2] * dt];
  }
}
function drawArrows() {
  const t = now();
  for (const A of arrows) {
    if (!A.stuck && t - A.t0 < 0.04 && A.mine) continue; // nicht direkt vor der eigenen Linse
    if (A.toma) { drawTomaArrow(A, t); continue; }
    const d = A.d, tip = A.p, tail = [tip[0] - d[0] * 0.75, tip[1] - d[1] * 0.75, tip[2] - d[2] * 0.75];
    drawPrim(limbM(tail, tip, 0.006), PRIM.cyl, [0.62, 0.5, 0.33], 0, 30);
    drawPrim(limbM([tip[0] - d[0] * 0.03, tip[1] - d[1] * 0.03, tip[2] - d[2] * 0.03], [tip[0] + d[0] * 0.04, tip[1] + d[1] * 0.04, tip[2] + d[2] * 0.04], 0.012), PRIM.rbox, K.steel2, 0, 14);
    const SA = S.ARROWS[A.sk];
    drawPrim(limbM([tail[0] + d[0] * 0.02, tail[1] + d[1] * 0.02, tail[2] + d[2] * 0.02], [tail[0] + d[0] * 0.13, tail[1] + d[1] * 0.13, tail[2] + d[2] * 0.13], 0.016), PRIM.rbox, SA ? SA.col : [0.8, 0.16, 0.1], 0, 30);
    if (A.sk === 'boom') drawPrim(limbM([tip[0] - d[0] * 0.16, tip[1] - d[1] * 0.16, tip[2] - d[2] * 0.16], [tip[0] - d[0] * 0.05, tip[1] - d[1] * 0.05, tip[2] - d[2] * 0.05], 0.03), PRIM.cyl, [0.55, 0.12, 0.08], (t * 4 % 1) < 0.5 ? 0.9 : 0.1, 14);
    else if (A.sk === 'fire') drawPrim(limbM([tip[0] - d[0] * 0.14, tip[1] - d[1] * 0.14, tip[2] - d[2] * 0.14], [tip[0] - d[0] * 0.05, tip[1] - d[1] * 0.05, tip[2] - d[2] * 0.05], 0.022), PRIM.cyl, [1, 0.5, 0.12], 0.9, 0);
  }
}
// Geworfener Tomahawk: im Flug überschlagend, in der Wand mit der Schneide voran, am Boden flach; eigener mit Aufheb-Ring
function drawTomaArrow(A, t) {
  const d = A.d, yaw = Math.atan2(-d[0], -d[2]);
  let m = M.mul(M.trans(A.p[0], A.p[1], A.p[2]), M.rotY(yaw));
  const SC = 1.45; // im Spiel etwas größer, damit man ihn wiederfindet
  if (!A.stuck) m = M.mul(M.box(M.mul(m, M.rotX(-(t - A.t0) * 17)), 0, 0, 0, SC, SC, SC), M.trans(0, -0.03, 0.15));
  else if (A.drop) m = M.mul(M.box(M.mul(m, M.rotZ(Math.PI / 2)), 0, 0.02, 0, SC, SC, SC), M.trans(0.0, 0.0, 0.15));
  else m = M.mul(M.box(M.mul(m, M.rotX(-Math.PI / 2)), 0, 0, 0, SC, SC, SC), M.trans(0, -0.12, 0.37));
  drawTomahawkModel(m, 0, null);
  if (A.stuck && A.mine) {
    const rx = A.drop ? A.p[0] : A.p[0] - d[0] * 0.35, rz = A.drop ? A.p[2] : A.p[2] - d[2] * 0.35, g = S.groundAt(rx, A.p[1] + 0.3, rz), pulse = 0.5 + 0.35 * Math.sin(t * 5);
    for (const [w, h] of [[0.9, 0.05], [0.05, 0.9]]) drawBox(M.box(M.trans(rx, g + 0.03, rz), 0, 0, 0, w, 0.02, h, TMP), [1, 0.78, 0.25], pulse);
    const bm = M.mul(M.trans(A.p[0], A.p[1] + 0.55 + Math.sin(t * 3) * 0.06, A.p[2]), M.rotY(t * 2)); // schwebender Hinweis über dem Tomahawk
    drawBox(M.box(bm, 0, 0, 0, 0.12, 0.12, 0.12, TMP), [1, 0.78, 0.25], 0.9);
  }
}
// Spezialpfeile: Funken-/Flammenspur im Flug, Brandflächen am Boden
function arrowFx(t, dt) {
  for (const A of arrows) {
    if (!A.sk || A.sk === 'scatter' || Math.random() > dt * (A.stuck ? 10 : 50)) continue;
    if (A.stuck && (A.sk !== 'fire' || t - A.stuck > 5)) continue;
    const c = A.sk === 'boom' ? [1, 0.75, 0.4] : [1, rnd(0.4, 0.65), 0.1];
    parts.push({ p: A.p.slice(), v: [rnd(-0.3, 0.3), rnd(0.2, 0.8), rnd(-0.3, 0.3)], life: rnd(0.2, 0.4), max: 0.4, s0: 0.12, s1: 0.03, c, a: 0.9, add: true, soft: 0.2, g: 0 });
  }
  const R = S.ARROWS.fire.R;
  for (let i = FIRES.length - 1; i >= 0; i--) {
    const F = FIRES[i], left = F.until - t;
    if (left <= 0) { FIRES.splice(i, 1); continue; }
    const k = clamp(left / 0.8, 0, 1) * clamp((t - F.t0) / 0.3, 0, 1), n = dt * 70 * k * Math.pow((F.r || R) / R, 2);
    for (let j = 0; j < n || (j === 0 && Math.random() < n); j++) {
      const an = Math.random() * 6.283, r = (F.r || R) * Math.sqrt(Math.random()) * 0.95, x = F.p[0] + Math.cos(an) * r, z = F.p[2] + Math.sin(an) * r;
      parts.push({ p: [x, F.p[1] + 0.05, z], v: [rnd(-0.2, 0.2), rnd(1.2, 2.6), rnd(-0.2, 0.2)], life: rnd(0.35, 0.7), max: 0.7, s0: rnd(0.25, 0.45), s1: 0.05, c: [1, rnd(0.35, 0.6), 0.08], a: 0.85, add: true, soft: 0.3, g: -1 });
      if (Math.random() < 0.25) parts.push({ p: [x, F.p[1] + 0.6, z], v: [rnd(-0.3, 0.3), rnd(0.8, 1.6), rnd(-0.3, 0.3)], life: rnd(1, 1.8), max: 1.8, s0: 0.3, s1: rnd(0.9, 1.4), c: [0.16, 0.14, 0.13], a: 0.4, soft: 0.3, g: -0.3 });
    }
    if (Math.random() < dt * 3) setFlash([F.p[0], F.p[1] + 0.8, F.p[2]], t, 2.5 * k);
  }
}
// Liegende Spezialpfeile: schwebendes Bündel in der Farbe der Sorte, Ring am Boden
function drawApicks(t) {
  if (!MAP.apick) return;
  for (let i = 0; i < MAP.apick.length; i++) {
    const k = APK[i], A = S.ARROWS[k]; if (!A) continue;
    const P = MAP.apick[i], c = A.col, bob = Math.sin(t * 2 + i) * 0.08, pulse = 0.55 + 0.35 * Math.sin(t * 4 + i);
    for (const [w, h] of [[1.1, 0.12], [0.12, 1.1]]) drawBox(M.box(M.trans(P[0], P[1] + 0.03, P[2]), 0, 0, 0, w, 0.03, h, TMP), c, pulse * 0.8);
    drawBox(M.box(M.trans(P[0], P[1] + 2.2, P[2]), 0, 0, 0, 0.05, 2.6, 0.05, TMP), c, 1); // Leuchtsäule: von weitem zu sehen
    const m = M.mul(M.trans(P[0], P[1] + 0.75 + bob, P[2]), M.rotY(t * 1.4 + i));
    const n = k === 'scatter' ? 5 : 3;
    for (let j = 0; j < n; j++) {
      const a = (j - (n - 1) / 2) * (k === 'scatter' ? 0.22 : 0.35), tip = M.pt(m, Math.sin(a) * 0.32, 0.12 + Math.cos(a) * 0.3, 0), tail = M.pt(m, -Math.sin(a) * 0.32, 0.12 - Math.cos(a) * 0.3, 0);
      drawPrim(limbM(tail, tip, 0.018), PRIM.cyl, [0.62, 0.5, 0.33], 0.2, 30);
      drawPrim(limbM(tail, [tail[0] + (tip[0] - tail[0]) * 0.18, tail[1] + (tip[1] - tail[1]) * 0.18, tail[2] + (tip[2] - tail[2]) * 0.18], 0.032), PRIM.rbox, c, 0.5, 30);
      drawPrim(limbM([tip[0] + (tail[0] - tip[0]) * 0.08, tip[1] + (tail[1] - tip[1]) * 0.08, tip[2] + (tail[2] - tip[2]) * 0.08], tip, 0.03), PRIM.rbox, k === 'boom' ? [0.6, 0.12, 0.08] : k === 'fire' ? [1, 0.5, 0.12] : K.steel2, k === 'scatter' ? 0 : pulse, 14);
    }
  }
}
// Bogenmodell: Griffstück im Ursprung, Wurfarme nach oben/unten, Sehne hinten (+z), Pfeil zeigt nach -z
function drawBowModel(P, dr, arrow, emis, F, vm) {
  const wood = F ? F.c : [0.45, 0.27, 0.13], wm = F ? F.m : 30;
  const L = 0.6 - 0.05 * dr, zt = BOW.BRACE + 0.08 * dr, nz = BOW.BRACE + BOW.PULL * dr;
  const pt = (x, y, z) => M.pt(P, x, y, z), sc = Math.hypot(P[0], P[1], P[2]);
  drawPrim(M.box(P, 0, 0, 0.012, 0.034, 0.22, 0.048, TMP), PRIM.rbox, [0.24, 0.14, 0.07], emis, 30);
  drawPrim(M.box(P, 0, -0.01, 0.014, 0.042, 0.09, 0.056, TMP), PRIM.rbox, [0.13, 0.09, 0.07], emis, 33);
  for (const s of [-1, 1]) {
    let prev = pt(0, s * 0.09, 0.03);
    for (let i = 1; i <= 6; i++) {
      const u = i / 6, y = 0.09 + (L - 0.09) * u, z = 0.03 + (zt - 0.03) * Math.pow(u, 1.7) - 0.025 * Math.sin(u * Math.PI) * (1 - dr * 0.5);
      const cur = pt(0, s * y, z);
      drawPrim(limbM(prev, cur, (0.017 - 0.008 * u) * sc), PRIM.cyl, wood, emis, wm);
      prev = cur;
    }
    drawPrim(limbM(pt(0, s * L, zt), pt(0, 0.0, nz), 0.0024 * sc), PRIM.cyl, [0.86, 0.84, 0.76], emis, 0);
  }
  if (arrow) {
    const sk = typeof arrow === 'string' ? arrow : '', SA = S.ARROWS[sk], ax = 0.014;
    for (const fan of sk === 'scatter' ? [-1, 0, 1] : [0]) { // Streupfeile: drei Schäfte als Fächer auf der Sehne
      const ex = ax + fan * 0.045, ey = 0.01 + Math.abs(fan) * 0.008, n0 = pt(ax + fan * 0.006, 0.01, nz), n1 = pt(ex, ey, nz - 0.74);
      drawPrim(limbM(n0, n1, (vm ? 0.008 : 0.0045) * sc), PRIM.cyl, [0.62, 0.5, 0.33], emis, 30); // in der Ego-Ansicht dicker, sonst ist der Schaft kaum zu sehen
      drawPrim(limbM(pt(ex, ey, nz - 0.72), pt(ex, ey, nz - 0.8), 0.011 * sc), PRIM.rbox, K.steel2, emis, 14);
      drawPrim(limbM(pt(ax + fan * 0.006, 0.01, nz - 0.03), pt(ax + fan * 0.012, 0.01, nz - 0.13), 0.015 * sc), PRIM.rbox, SA ? SA.col : [0.8, 0.16, 0.1], emis, 30);
    }
    if (sk === 'boom') { // Sprengladung hinter der Spitze, Zünder blinkt
      drawPrim(limbM(pt(ax, 0.01, nz - 0.6), pt(ax, 0.01, nz - 0.71), 0.03 * sc), PRIM.cyl, [0.55, 0.12, 0.08], emis, 14);
      drawPrim(limbM(pt(ax, 0.028, nz - 0.64), pt(ax, 0.034, nz - 0.66), 0.008 * sc), PRIM.rbox, [1, 0.25, 0.1], (now() * 3 % 1) < 0.5 ? 1 : 0.2, 0);
    } else if (sk === 'fire') { // ölgetränkter Lappen, glüht
      drawPrim(limbM(pt(ax, 0.01, nz - 0.62), pt(ax, 0.01, nz - 0.71), 0.022 * sc), PRIM.cyl, [1, 0.5, 0.12], 0.7 + 0.3 * Math.sin(now() * 17), 0);
    }
  }
}
// Schwert: Griff im Ursprung, Klinge nach -z
function drawSwordModel(P, emis, F) {
  if (F && F.laser) { drawSaberModel(P, F); return; }
  const steel = F ? F.c : [0.8, 0.82, 0.86], sm = F ? F.m : 14, gold = [0.78, 0.6, 0.24];
  drawPrim(M.box(P, 0, 0, -0.5, 0.012, 0.055, 0.78, TMP), PRIM.rbox, steel, emis, sm);
  drawPrim(M.box(M.mul(M.mul(P, M.trans(0, 0, -0.89)), M.rotX(Math.PI / 4)), 0, 0, 0, 0.011, 0.039, 0.039, TMP), PRIM.rbox, steel, emis, sm);
  drawPrim(M.box(P, 0, 0, -0.43, 0.015, 0.012, 0.56, TMP), PRIM.rbox, [steel[0] * 0.6, steel[1] * 0.6, steel[2] * 0.62], emis, sm);
  drawPrim(M.box(P, 0, 0, -0.1, 0.036, 0.22, 0.032, TMP), PRIM.rbox, gold, emis, 14);
  drawPrim(M.box(M.mul(P, M.rotX(Math.PI / 2)), 0, 0.0, 0, 0.034, 0.17, 0.034, TMP), PRIM.cyl, [0.2, 0.12, 0.07], emis, 33);
  drawPrim(M.box(P, 0, 0, 0.1, 0.05, 0.05, 0.05, TMP), PRIM.sph, gold, emis, 14);
}
// Tomahawk: Holzstiel mit Lederwicklung, Stahlkopf mit Schneide (+y) und Dorn (−y), rotes Band; Kopf bei z ≈ −0,37
function drawTomahawkModel(P, emis, F) {
  const sc = Math.hypot(P[0], P[1], P[2]), pt = z => M.pt(P, 0, 0, z);
  const steel = F ? F.c : [0.62, 0.64, 0.68], edge = F ? F.c2 || [0.9, 0.92, 0.95] : [0.88, 0.9, 0.94], sm = F ? F.m : 14, wood = [0.58, 0.39, 0.2], leather = [0.3, 0.17, 0.09];
  drawPrim(limbM(pt(0.1), pt(-0.4), 0.016 * sc), PRIM.cyl, wood, emis, 33);
  for (const z of [0.07, 0.035, 0.0, -0.035]) drawPrim(limbM(pt(z + 0.014), pt(z - 0.014), 0.019 * sc), PRIM.cyl, leather, emis, 33);
  drawPrim(M.box(P, 0, 0, 0.11, 0.036, 0.036, 0.036, TMP), PRIM.sph, leather, emis, 33);
  drawPrim(M.box(P, 0, 0.005, -0.37, 0.032, 0.05, 0.07, TMP), PRIM.rbox, [steel[0] * 0.7, steel[1] * 0.7, steel[2] * 0.72], emis, sm);
  drawPrim(M.box(P, 0, 0.07, -0.37, 0.012, 0.09, 0.06, TMP), PRIM.rbox, steel, emis, sm);
  drawPrim(M.box(P, 0, 0.125, -0.37, 0.009, 0.04, 0.115, TMP), PRIM.rbox, edge, emis, sm);
  drawPrim(M.box(P, 0, -0.055, -0.37, 0.016, 0.065, 0.026, TMP), PRIM.rbox, [steel[0] * 0.8, steel[1] * 0.8, steel[2] * 0.82], emis, sm);
  drawPrim(M.box(P, 0, -0.095, -0.37, 0.01, 0.025, 0.014, TMP), PRIM.rbox, steel, emis, sm);
  drawPrim(M.box(P, 0.019, -0.01, -0.31, 0.006, 0.06, 0.016, TMP), PRIM.rbox, [0.72, 0.12, 0.1], emis, 33);
  drawPrim(M.box(P, 0.019, -0.05, -0.305, 0.005, 0.04, 0.012, TMP), PRIM.rbox, [0.9, 0.85, 0.75], emis, 33);
}
// Laserschwert: Metallgriff mit Rillen, leuchtende Klinge (farbiger Mantel, heller Kern), leichtes Flackern
function drawSaberModel(P, F) {
  const sc = Math.hypot(P[0], P[1], P[2]), pt = z => M.pt(P, 0, 0, z), chrome = [0.78, 0.8, 0.84], dark = [0.1, 0.1, 0.11];
  drawPrim(limbM(pt(0.13), pt(-0.15), 0.022 * sc), PRIM.cyl, chrome, 0, 19);
  for (const z of [0.08, 0.04, 0.0, -0.04]) drawPrim(limbM(pt(z + 0.012), pt(z - 0.012), 0.025 * sc), PRIM.cyl, dark, 0, 33);
  drawPrim(limbM(pt(-0.13), pt(-0.18), 0.028 * sc), PRIM.cyl, chrome, 0, 19);
  drawPrim(M.box(P, 0.026, 0, -0.08, 0.012, 0.03, 0.03, TMP), PRIM.rbox, [0.8, 0.12, 0.1], 0.6, 0);
  drawPrim(limbM(pt(0.13), pt(0.15), 0.019 * sc), PRIM.cyl, dark, 0, 33);
  const fl = 0.93 + 0.07 * Math.sin(now() * 61) * Math.sin(now() * 23), L = -1.02;
  drawPrim(limbM(pt(-0.18), pt(L), 0.03 * sc * fl), PRIM.cyl, F.c, 1, 0);
  drawPrim(limbM(pt(-0.18), pt(L - 0.01), 0.016 * sc), PRIM.cyl, F.c2, 1, 0);
  drawPrim(M.box(P, 0, 0, L, 0.06 * fl, 0.06 * fl, 0.06 * fl, TMP), PRIM.sph, F.c, 1, 0);
}
// Ego-Ansicht des Bogens: links gekantet gehalten, rechte Hand an der Sehne, beim Nachlegen holt sie einen Pfeil
function drawBowVM(t, camW) {
  const a = smooth(Math.max(me.ads, me.bowUp || 0)), d = smooth(me.draw || 0), sw = smooth((t - me.switchT) / 0.3), spr = smooth(me.sprintT) * (1 - a), sl = smooth(me.slideK || 0) * (1 - 0.8 * a);
  const hs = Math.hypot(me.v[0], me.v[2]) / PLAYER.RUN, bobK = 1 - 0.85 * a;
  // Ruhehaltung: Bogen tief und schräg an der Seite. Angelegt: vor dem Gesicht, Pfeil parallel zur Blickrichtung (zeigt so aufs Fadenkreuz)
  let x = lerp(-0.13, -0.062, a) + Math.sin(me.bob) * 0.008 * hs * bobK + me.swayX * (1 - 0.8 * a) - 0.03 * spr;
  let y = lerp(-0.19, -0.042, a) + Math.abs(Math.cos(me.bob)) * 0.009 * hs * bobK + me.swayY * (1 - 0.8 * a) - (1 - sw) * 0.3 - 0.07 * spr;
  const z = -0.62 + 0.03 * d;
  if (d > 0.98) { x += Math.sin(t * 23) * 0.0015; y += Math.sin(t * 17) * 0.0015; } // Zittern bei voller Spannung
  let m = M.mul(camW, M.trans(x, y, z));
  m = M.mul(M.mul(M.mul(m, M.rotZ(lerp(0.75, 0.16, a) + 0.25 * spr + 0.14 * sl)), M.rotY(lerp(0.38, 0, a))), M.rotX(lerp(-0.16, 0, a)));
  m = M.box(m, 0, 0, 0, VMS * 0.8, VMS * 0.8, VMS * 0.8);
  const r = me.reload, has = me.ammo[me.slot] > 0;
  const sk = me.sa && me.sa.n > 0 ? me.sa.k : '';
  let arrow = has ? sk || true : false, rh = [0.012, -0.005, BOW.BRACE + BOW.PULL * d + 0.02], inHand = 0;
  if (r && r.kind === 'arrow') { // Pfeil aus dem Köcher holen, nach vorn schwenken und einlegen
    const k = clamp((t - r.t0) / r.dur, 0, 1), out = Math.sin(clamp(k / 0.75, 0, 1) * Math.PI);
    rh = [0.012 + 0.12 * out, -0.005 - 0.3 * out, BOW.BRACE + 0.02 + 0.15 * out];
    arrow = k > 0.62 ? sk || true : false;
    if (k > 0.3 && k <= 0.62) inHand = smooth(seg(k, 0.3, 0.42));
  }
  const mine = players.get(myId), sleeve = mine ? mine.col : K.dark2;
  drawWeapon(m, 'bow', null, { draw: d, arrow, vm: true }, 0, null, me.lo.skin && me.lo.skin.bow);
  if (inHand > 0) { // Pfeil zwischen den Fingern, Spitze schwenkt nach vorn
    const h = M.pt(m, rh[0] - 0.01, rh[1] + 0.02, rh[2]), tp = M.pt(m, rh[0] + 0.05 * (1 - inHand), rh[1] + 0.02 - 0.25 * (1 - inHand), rh[2] - 0.72 * inHand + 0.2 * (1 - inHand)), sc = VMS * 0.8;
    drawPrim(limbM(h, tp, 0.008 * sc), PRIM.cyl, [0.62, 0.5, 0.33], 0, 30);
    drawPrim(limbM(h, [h[0] + (tp[0] - h[0]) * 0.13, h[1] + (tp[1] - h[1]) * 0.13, h[2] + (tp[2] - h[2]) * 0.13], 0.015 * sc), PRIM.rbox, S.ARROWS[sk] ? S.ARROWS[sk].col : [0.8, 0.16, 0.1], 0, 30);
  }
  bowArm(m, camW, [-0.005, -0.012, 0.016], [-0.26, -0.38, 0.06], sleeve);
  bowArm(m, camW, rh, [0.24, -0.36, 0.1], sleeve);
}
// Arm vom Handschuh bis zur Schulter (Schulter in Kamerakoordinaten, liegt hinter der Linse)
function bowArm(m, camW, hp, sh, sleeve) {
  const sc = Math.hypot(m[0], m[1], m[2]), sl = mixC(sleeve, [0.36, 0.36, 0.3], 0.28);
  drawPrim(M.box(m, hp[0], hp[1], hp[2], 0.066, 0.072, 0.095, TMP), PRIM.rbox, CH.glove, 0, 33);
  const w = M.pt(m, hp[0], hp[1], hp[2]), S0 = M.pt(camW, sh[0], sh[1], sh[2]);
  const dx = S0[0] - w[0], dy = S0[1] - w[1], dz = S0[2] - w[2], l = Math.hypot(dx, dy, dz) || 1, at = k => [w[0] + dx / l * k, w[1] + dy / l * k, w[2] + dz / l * k];
  drawPrim(limbM(at(0.035 * sc), at(0.075 * sc), 0.037 * sc), PRIM.cyl, CH.strap, 0, 33);
  drawPrim(limbM(S0, at(0.07 * sc), 0.05 * sc), PRIM.tcyl, sl, 0, 31);
}
// ------------------------------------------------------------ Killserien-Belohnungen
// Drohne: Gegner leuchten durch Wände (eigene Seite). Rakete: eigene Kamera, Maus lenkt, Klick = Turbo.
// Luftschlag: Bombenteppich entlang der Blickrichtung auf den Punkt im Fadenkreuz. Juggernaut: 300 Leben + MG.
let DRONES = [], AIRS = [];
const KM = new Map(); // Raketen anderer Spieler/Bots: id -> { p, prev, tU }
function myTeam() { const m = players.get(myId); return m ? m.team : -1; }
function friendly(id) { if (id === myId) return true; const p = players.get(id); return !!(MODES[mode].teams && p && p.team === myTeam()); }
function revealOn() {
  if (me.missile) return true;
  const t = now();
  return DRONES.some(d => t < d.until && (d.owner === myId || (d.team >= 0 && d.team === myTeam() && MODES[mode].teams)));
}
function feedSys(txt) {
  const d = mk('div', 'sys', txt), f = $('feed'); f.appendChild(d);
  while (f.children.length > 6) f.removeChild(f.firstChild);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 6000);
}
function useReward(t) {
  if (!me.alive || gameState !== 'play' || !me.ks.length || me.missile || chatOpen) return;
  const k = me.ks[me.ks.length - 1];
  if (k === 'jugg' && me.jugg) { announce('Du bist schon Juggernaut', '', 1.2); return; }
  if (me.emote) endEmote();
  if (k === 'air') {
    const e = eyePos(), b = lookBasis(), h = S.rayBoxes(e[0], e[1], e[2], b.f[0], b.f[1], b.f[2], 220);
    const d = h ? h.t : b.f[1] < -0.02 ? -e[1] / b.f[1] : -1;
    if (d < 0 || d > 220) { announce('Kein Ziel', 'Fadenkreuz auf den Boden oder ein Haus richten', 1.6); return; }
    send({ t: 'kuse', k, p: [e[0] + b.f[0] * d, e[1] + b.f[1] * d, e[2] + b.f[2] * d].map(v => Math.round(v * 100) / 100), d: [b.f[0], b.f[2]] });
    return;
  }
  send({ t: 'kuse', k });
}
function startMissile(t) {
  const e = eyePos(), b = lookBasis(), h = S.rayBoxes(e[0], e[1], e[2], b.f[0], b.f[1], b.f[2], 70);
  const dd = h ? h.t : 50, tg = [e[0] + b.f[0] * dd, e[1] + b.f[1] * dd, e[2] + b.f[2] * dd];
  const fl = Math.hypot(b.f[0], b.f[2]) || 1, p = [tg[0] - b.f[0] / fl * 28, 92, tg[2] - b.f[2] / fl * 28];
  const dx = tg[0] - p[0], dy = tg[1] - p[1], dz = tg[2] - p[2], l = Math.hypot(dx, dy, dz);
  me.missile = { p, yaw: Math.atan2(-dx, -dz), pitch: Math.asin(dy / l), t0: t, boost: false, sendT: 0 };
  me.ads = 0; me.adsWant = false; me.reload = null; me.draw = 0; me.drawing = false; mouseDown = false;
  Snd.missile();
}
function missileTick(t, dt) {
  const M = me.missile; if (!M) return;
  if (!me.alive || gameState !== 'play') { me.missile = null; return; }
  const sp = M.boost ? S.KS.mBoost : S.KS.mSpeed, f = basis(M.yaw, M.pitch).f, o = M.p, step = sp * dt;
  let best = step, hit = !!0;
  const mh = S.rayBoxes(o[0], o[1], o[2], f[0], f[1], f[2], step); if (mh) { best = mh.t; hit = true; }
  for (const p of players.values()) {
    if (p.id === myId || !p.alive || friendly(p.id)) continue;
    const r = S.rayPlayer(o[0], o[1], o[2], f[0], f[1], f[2], p.pos, p.fl & 1); if (r && r.t < best) { best = r.t; hit = true; }
  }
  for (const z of ZB.list.values()) if (Math.hypot(z.pos[0] - o[0], z.pos[1] + 1 - o[1], z.pos[2] - o[2]) < step + 1) { hit = true; best = Math.min(best, step); }
  const np = [o[0] + f[0] * best, o[1] + f[1] * best, o[2] + f[2] * best];
  if (hit || np[1] < -1 || t - M.t0 > S.KS.mTime) {
    send({ t: 'kboom', p: np.map(v => Math.round(v * 100) / 100) });
    me.missile = null; me.shake = Math.max(me.shake, 0.5);
    return;
  }
  M.p = np;
  if (t - M.sendT > 0.08) { M.sendT = t; send({ t: 'kmis', p: np.map(v => Math.round(v * 100) / 100) }); }
}
function airTick(t) {
  for (let i = AIRS.length - 1; i >= 0; i--) {
    const A = AIRS[i], k = t - A.t0;
    if (k > S.KS.airDelay + 3) { AIRS.splice(i, 1); continue; }
    if (k < S.KS.airDelay + 0.5 && Math.random() < 0.6) // rote Rauchmarkierung
      parts.push({ p: [A.p[0] + rnd(-0.2, 0.2), A.p[1] + 0.2, A.p[2] + rnd(-0.2, 0.2)], v: [rnd(-0.3, 0.3), rnd(1.5, 3), rnd(-0.3, 0.3)], life: 2, max: 2, s0: 0.3, s1: 1.6, c: [0.85, 0.15, 0.1], a: 0.55, soft: 0.4, g: -0.2 });
    if (!A.jet && k > S.KS.airDelay - 1.3) { A.jet = true; Snd.jet(A.p); }
  }
}
// Modelle: Drohne, Jet, Rakete; Umrisse der Gegner durch Wände
function drawKs(t) {
  for (const d of DRONES) {
    if (t >= d.until) continue;
    const a = (t - d.t0) * 0.35 + d.owner, c = [Math.sin(a) * 24, 44, Math.cos(a) * 24];
    const m = M.mul(M.mul(M.trans(c[0], c[1], c[2]), M.rotY(a + Math.PI / 2)), M.box(IDENT, 0, 0, 0, 2.2, 2.2, 2.2, new Float32Array(16)));
    drawPrim(M.box(m, 0, 0, 0, 0.7, 0.18, 1.0, TMP), PRIM.rbox, [0.22, 0.23, 0.25], 0, 14);
    drawPrim(M.box(m, 0, -0.12, -0.35, 0.16, 0.12, 0.16, TMP), PRIM.sph, [0.1, 0.1, 0.12], 0, 9);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      drawPrim(limbM(M.pt(m, 0, 0, 0), M.pt(m, sx * 0.62, 0.05, sz * 0.62), 0.05 * 2.2), PRIM.cyl, [0.2, 0.2, 0.22], 0, 14);
      const r = M.mul(M.mul(m, M.trans(sx * 0.62, 0.1, sz * 0.62)), M.rotY(t * 40 * sx));
      drawPrim(M.box(r, 0, 0, 0, 0.75, 0.015, 0.07, TMP), PRIM.rbox, [0.1, 0.1, 0.1], 0, 0);
    }
    drawPrim(M.box(m, 0, -0.08, 0.45, 0.07, 0.07, 0.07, TMP), PRIM.sph, (t * 2 % 1) < 0.5 ? [1, 0.1, 0.05] : [0.3, 0.05, 0.03], (t * 2 % 1) < 0.5 ? 1 : 0, 0);
  }
  for (const A of AIRS) {
    const k = t - A.t0 - S.KS.airDelay; if (k < -1.4 || k > 1.6) continue;
    const pos = [A.p[0] + A.d[0] * k * 110, Math.max(A.p[1], 0) + 34, A.p[2] + A.d[1] * k * 110];
    const m = M.mul(M.trans(pos[0], pos[1], pos[2]), M.rotY(Math.atan2(-A.d[0], -A.d[1])));
    const g = [0.42, 0.45, 0.48];
    drawPrim(M.box(m, 0, 0, 0, 1.3, 1.2, 10, TMP), PRIM.rbox, g, 0, 14);
    drawPrim(M.box(m, 0, 0.35, -3.2, 0.7, 0.5, 1.6, TMP), PRIM.sph, [0.15, 0.2, 0.25], 0, 9);
    drawPrim(M.box(m, 0, -0.1, 0.6, 11, 0.22, 3, TMP), PRIM.rbox, g, 0, 14);
    drawPrim(M.box(m, 0, 1.3, 4.2, 0.2, 2.4, 1.6, TMP), PRIM.rbox, g, 0, 14);
    drawPrim(M.box(m, 0, 0.2, 4.4, 4.2, 0.18, 1.4, TMP), PRIM.rbox, g, 0, 14);
    drawPrim(M.box(m, 0, 0, 5.1, 0.9, 0.9, 0.5, TMP), PRIM.sph, [1, 0.55, 0.2], 1, 0);
  }
  for (const [id, R] of KM) {
    if (t - R.tU > 1.5) { KM.delete(id); continue; }
    const k = clamp((t - R.tU) / 0.1, 0, 1.5);
    const ip = [R.prev[0] + (R.p[0] - R.prev[0]) * k, R.prev[1] + (R.p[1] - R.prev[1]) * k, R.prev[2] + (R.p[2] - R.prev[2]) * k];
    let dx = R.p[0] - R.prev[0], dy = R.p[1] - R.prev[1], dz = R.p[2] - R.prev[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    if (l < 0.01) { dx = 0; dy = -1; dz = 0; }
    const tail = [ip[0] - dx * 1.6, ip[1] - dy * 1.6, ip[2] - dz * 1.6];
    drawPrim(limbM(tail, ip, 0.13), PRIM.cyl, [0.82, 0.82, 0.8], 0, 14);
    drawPrim(limbM(ip, [ip[0] + dx * 0.25, ip[1] + dy * 0.25, ip[2] + dz * 0.25], 0.1), PRIM.sph, [0.75, 0.15, 0.1], 0, 14);
    drawPrim(limbM([tail[0] - dx * 0.25, tail[1] - dy * 0.25, tail[2] - dz * 0.25], tail, 0.16), PRIM.sph, [1, 0.6, 0.2], 1, 0);
    if (Math.random() < 0.8) parts.push({ p: tail.slice(), v: [rnd(-0.4, 0.4), rnd(-0.2, 0.4), rnd(-0.4, 0.4)], life: 1.6, max: 1.6, s0: 0.4, s1: 1.8, c: [0.75, 0.74, 0.72], a: 0.5, soft: 0.4, g: -0.2 });
  }
  const rev = revealOn(), spotAny = [...players.values()].some(p => (p.spotU || 0) > t);
  if (!rev && !spotAny) return;
  // Gegner-Umrisse nur dort, wo sie verdeckt sind (Tiefentest umgekehrt); Alarm-Sensor markiert einzelne Gegner
  gl.depthFunc(gl.GREATER); gl.depthMask(false);
  const red = [1, 0.18, 0.12];
  const ghost = (pos, yaw, cr, s) => {
    const m = M.mul(M.mul(M.trans(pos[0], pos[1], pos[2]), M.rotY(yaw)), M.box(IDENT, 0, 0, 0, s, s * (cr ? 0.72 : 1), s, new Float32Array(16)));
    drawPrim(M.box(m, 0, 0.45, 0, 0.38, 0.9, 0.26, TMP), PRIM.rbox, red, 1, 0);
    drawPrim(M.box(m, 0, 1.2, 0, 0.5, 0.6, 0.3, TMP), PRIM.rbox, red, 1, 0);
    drawPrim(M.box(m, 0, 1.63, 0, 0.27, 0.3, 0.28, TMP), PRIM.sph, red, 1, 0);
  };
  for (const p of players.values()) if (p.id !== myId && p.alive && !friendly(p.id) && (rev || (p.spotU || 0) > t)) ghost(p.pos, p.yaw, p.fl & 1, (p.fl & 64) ? 1.12 : 1);
  if (rev) for (const z of ZB.list.values()) ghost(z.pos, z.yaw || 0, 0, S.ZTYPES[z.type] ? S.ZTYPES[z.type].s : 1);
  if (me.missile) { // aus der Raketenperspektive: große Markierungen über den Gegnern, immer sichtbar
    gl.depthFunc(gl.ALWAYS);
    for (const p of players.values()) if (p.id !== myId && p.alive && !friendly(p.id)) {
      const dd = Math.hypot(p.pos[0] - me.missile.p[0], p.pos[1] - me.missile.p[1], p.pos[2] - me.missile.p[2]), sc = Math.max(1, dd / 30);
      const m = M.mul(M.trans(p.pos[0], p.pos[1] + 1.2 + 1.6 * sc, p.pos[2]), M.rotY(t * 2));
      drawPrim(M.box(m, 0, 0, 0, 0.9 * sc, 1.4 * sc, 0.9 * sc, TMP), PRIM.sph, red, 1, 0);
    }
  }
  gl.depthFunc(gl.LESS); gl.depthMask(true);
}
function ksHud() {
  const mul = S.streakMult(mode), el = $('ksbox');
  const show = !!mul && me.everSpawned && gameState === 'play';
  const ks = me.ks || [], key = show ? me.streak + '|' + ks.join(',') + '|' + mul + '|' + !!me.missile : '';
  if (hc.ks === key) return; hc.ks = key;
  el.style.display = show ? 'flex' : 'none'; if (!show) return;
  el.textContent = '';
  mk('span', 'kscount', 'Serie ' + (me.streak || 0), el);
  for (const s of S.STREAKS) {
    const n = s.n * mul, have = ks.includes(s.k);
    const c = mk('span', 'kschip' + (have ? ' have' : (me.streak || 0) >= n ? ' got' : ''), '', el);
    mk('b', '', String(n), c); c.appendChild(document.createTextNode(' ' + s.short));
  }
  if (ks.length && !me.missile) mk('span', 'ksuse', '[F] ' + S.STREAK_BY[ks[ks.length - 1]].name, el);
}
// ------------------------------------------------- Schnellangriff mit dem Messer (Taste V)
function quickKnife(t) {
  if (!me.alive || gameState !== 'play' || chatOpen || (me.veh && mySeat() !== 'ride')) return;
  if (!S.slotWeapon(mode, me.lvl, me.lo, 2)) { setSlot(me.slot === 1 ? 0 : 1, t); return; } // ohne Messer (Bogenschützen): zwischen Bogen und Schwert wechseln
  if (me.emote) endEmote();
  if (t - me.swingT < 0.5) return;
  if (me.slot !== 2 && curKey() !== 'knife') {
    me.lastSlot = me.slot; me.slot = 2; me.reload = null; me.ads = 0; me.draw = 0; me.drawing = false;
    me.autoBack = t + 0.45;
  }
  me.switchT = t - 0.3; // ohne Ziehanimation
  knifeAttack(t, WEAPONS.knife);
}
// ------------------------------------------------------------ 6-7-Emote (Taste 7)
// Beide Hände wippen im Wechsel auf und ab; die Kamera geht dafür nach außen (Maus dreht um die Figur).
const EMOTE = { DUR: 3.6, BPS: 3.2 };
function startEmote(t) {
  if (!me.alive || gameState !== 'play' || me.slide || !me.onGround || chatOpen) return;
  me.emote = { t0: t, yaw: me.yaw, pitch: me.pitch, b: -1 };
  me.yaw += Math.PI; me.pitch = -0.15;
  me.ads = 0; me.adsWant = false; me.reload = null; me.draw = 0; me.drawing = false; me.autoBack = 0;
}
function endEmote() {
  if (!me.emote) return;
  me.yaw = me.emote.yaw; me.pitch = me.emote.pitch; me.emote = null;
  const t = now(); me.switchT = t; me.nextFire = Math.max(me.nextFire, t + 0.2);
}
function emoteTick(t) {
  if (!me.alive) { me.emote = null; return; }
  const e = me.emote, k = t - e.t0;
  if (k > EMOTE.DUR) { endEmote(); return; }
  const b = Math.floor(k * EMOTE.BPS);
  if (b !== e.b) { e.b = b; Snd.emote(null, b & 1); announce(b & 1 ? '7' : '6', '', 0.3); }
}
function throwNade(t, k) {
  if (me.nades[k] <= 0) return;
  me.nades[k]--; me.nextFire = t + 0.5; me.throwT = t; me.autoBack = t + 0.35; me.protUntil = 0;
  const eye = eyePos(), b = lookBasis();
  let o = [eye[0] + b.f[0] * 0.45 + b.r[0] * 0.15, eye[1] + b.f[1] * 0.45 - 0.08, eye[2] + b.f[2] * 0.45 + b.r[2] * 0.15];
  if (S.pointSolid(o[0], o[1], o[2], 0.12)) o = eye;
  const v = [b.f[0] * 19 + me.v[0] * 0.6, b.f[1] * 19 + 3.6 + Math.max(0, me.v[1]) * 0.4, b.f[2] * 19 + me.v[2] * 0.6];
  send({ t: 'nade', k, o, v });
}
function startReload(t) {
  if (me.slot > 1 && !(me.slot === 6 && curKey() === 'rpg' && me.toolN > 0)) return;
  const key = curKey(); if (!key) return;
  const w = WEAPONS[key]; if (w.melee) return;
  const st = stOf(key);
  if (me.reload || me.ammo[me.slot] >= st.mag) return;
  if (mode === 'zombies' && me.slot < 6 && me.res[me.slot] <= 0) { Snd.dry(); announce('Keine Reservemunition', 'B = Shop → Munition', 1.4); return; }
  const empty = me.ammo[me.slot] === 0;
  const r = { key, slot: me.slot, t0: t, kind: w.rk, empty, ev: {} };
  if (w.rk === 'shell') { r.per = w.shell * st.reload / w.reload; r.next = t + 0.38 + r.per; }
  else r.dur = st.reload * (w.rk === 'mag' && !empty ? 0.82 : 1);
  me.reload = r;
  if (!SET.adsHold) me.adsWant = false;
}
function dropMag(key) {
  const G = GUN[key], sz = G.magSize || [0.024, 0.075, 0.06];
  const b = lookBasis(), p = vmWorldPos(0.35, 0.1, 0.3);
  addObj(p, [me.v[0] * 0.5 + b.r[0] * 0.3, -1.2, me.v[2] * 0.5 + b.r[2] * 0.3], sz.map(v => v * 1.1), K.dark, 10);
  if (MD.guns[key] && MD.guns[key].mag && G.magC) { const o = objs[objs.length - 1], a = stOf(key).att; o.mesh = key; o.mk = a && a.mag === 'fast' ? 'std' : a && a.mag; }
}
const RLB = [0.64, 0.93]; // Leer-Nachladen der Repetierer: Kammerstängel in diesem Abschnitt
function reloadTick(t) {
  const r = me.reload; if (!r) return;
  if (r.slot !== me.slot) { me.reload = null; return; }
  const cap = stOf(r.key).mag;
  if (r.kind === 'shell') {
    if (r.endAt) { if (r.pumpAt && t >= r.pumpAt) { r.pumpAt = 0; Snd.pump(); } if (t >= r.endAt) me.reload = null; return; }
    if (t >= r.next) {
      if (me.ammo[r.slot] < cap && (mode !== 'zombies' || me.res[r.slot] > 0)) { me.ammo[r.slot]++; if (mode === 'zombies') me.res[r.slot]--; Snd.shellIn(); }
      if (me.ammo[r.slot] >= cap || (mode === 'zombies' && me.res[r.slot] <= 0)) { r.endAt = t + 0.45; if (r.empty) r.pumpAt = t + 0.12; }
      else r.next += r.per;
    }
    return;
  }
  const k = (t - r.t0) / r.dur, u = k * (r.kind === 'mag' && !r.empty ? 0.76 : 1);
  const ev = (name, at, fn) => { if (u >= at && !r.ev[name]) { r.ev[name] = 1; fn(); } };
  if (r.kind === 'arrow') ev('n', 0.7, () => Snd.nock());
  if (r.kind === 'mag') {
    ev('out', 0.13, () => { Snd.magout(); dropMag(r.key); });
    ev('in', 0.6, () => Snd.magin());
    if (r.empty && WEAPONS[r.key].bolt) { ev('bo', lerp(RLB[0], RLB[1], 0.15), () => Snd.boltOpen()); ev('bc', lerp(RLB[0], RLB[1], 0.55), () => Snd.boltClose()); }
    else if (r.empty) ev('ch', 0.77, () => Snd.charge());
  } else if (r.kind === 'cyl') {
    ev('open', 0.08, () => Snd.cylOpen());
    ev('ej', 0.26, () => { const b = lookBasis(), p = vmWorldPos(0.3, 0.06, 0.12); for (let i = 0; i < 6; i++) addObj(p, [rnd(-0.5, 0.5), rnd(-1.5, 0), rnd(-0.5, 0.5)], [0.012, 0.012, 0.03], K.brass, 6); void b; });
    ev('in', 0.64, () => Snd.magin());
    ev('close', 0.82, () => Snd.cylClose());
  }
  if (k >= 1) {
    if (r.slot === 6) { me.ammo[6] = me.toolN > 0 ? 1 : 0; Snd.charge(); }
    else if (mode === 'zombies') { const take = Math.min(cap - me.ammo[r.slot], me.res[r.slot]); me.ammo[r.slot] += take; me.res[r.slot] -= take; }
    else me.ammo[r.slot] = cap;
    me.reload = null;
  }
}
// Zeitplan des Repetierens (Anteile des Schussabstands 60/rpm): Pumpe vor/zurück, Kammerstängel greifen … loslassen.
// Während der Stängel bewegt wird, geht das Zielfernrohr vom Auge weg – sobald es wieder da ist, ist die Waffe schussbereit.
const CYC = { PUMP: [0.14, 0.6], BOLT: [0.1, 0.8], ADS: [0.08, 0.7] };
function boltBusy(t, w) {
  const cy = me.cyc; if (!cy || !w || !w.bolt) return false;
  const ph = (t - cy.t0) / cy.iv; return ph > CYC.ADS[0] && ph < CYC.ADS[1];
}
// Kammerstängel-Pose für lp = 0 … 1: Hand greifen, hochdrehen, zurückziehen (Hülse fliegt), vorschieben, abklappen, Hand zurück.
// Schreibt an.bolt und die Waffenneigung in P, liefert die Zielposition der rechten Hand (Waffenkoordinaten) und deren Gewicht.
function boltPose(lp, G, P, an, a) {
  if (lp <= 0 || lp >= 1) return null;
  const hk = smooth(seg(lp, 0, 0.15)) * (1 - smooth(seg(lp, 0.85, 1)));
  const rot = smooth(seg(lp, 0.15, 0.29)) * (1 - smooth(seg(lp, 0.71, 0.85)));
  const pull = smooth(seg(lp, 0.29, 0.45)) * (1 - smooth(seg(lp, 0.55, 0.71)));
  const rz = 1.1 * rot, dz = 0.09 * pull;
  an.bolt = [0, 0, dz, rz];
  // Waffe kippt und schwenkt nach links, damit der Stängel (rechte Seite) zur Kamera zeigt; kleiner Ruck an den Anschlägen
  P.rz += 0.5 * hk * (1 - 0.6 * a); P.ry += 0.22 * hk; P.x -= 0.02 * hk; P.y -= 0.02 * hk; P.z -= 0.03 * hk; P.rx += 0.1 * hk;
  P.z += 0.01 * (Math.sin(seg(lp, 0.29, 0.47) * Math.PI) + Math.sin(seg(lp, 0.53, 0.71) * Math.PI));
  P.rx -= 0.03 * Math.sin(seg(lp, 0.7, 0.8) * Math.PI);
  const c = G.boltC || [0, 0, 0], k = G.boltK || [0.05, 0, 0], dx = k[0] - c[0], dy = k[1] - c[1], co = Math.cos(rz), si = Math.sin(rz);
  return { k: hk, p: [c[0] + dx * co - dy * si + 0.03, c[1] + dx * si + dy * co - 0.035, k[2] + dz + 0.05] }; // Hand greift von rechts unten, verdeckt den Stängel nicht
}
function weaponTick(t, dt) {
  const key = curKey(), w = key ? WEAPONS[key] : null, st = key ? stOf(key) : null;
  // Zielen (ADS)
  const canAds = me.alive && w && !w.melee && !me.emote && !me.reload && !boltBusy(t, w) && !(me.veh && mySeat() !== 'ride') && !me.sprint && t >= me.switchT + 0.2 && gameState === 'play' && locked;
  const rate = 1 / Math.max(0.05, st ? st.ads : 0.2), prev = me.ads;
  me.ads = clamp(me.ads + (canAds && me.adsWant ? rate : -rate * 1.4) * dt, 0, 1);
  if (prev < 0.05 && me.ads >= 0.05) Snd.ads();
  // Streuung für Schuss + Fadenkreuz
  if (w && !w.melee) {
    const sp = Math.hypot(me.v[0], me.v[2]) / PLAYER.RUN, a = me.ads;
    // beim Rutschen nur halbe Bewegungsstreuung – man soll dabei treffen können
    let s = w.spread + me.bloom + w.move * clamp((sp - 0.3) / 0.6, 0, 1) * (1 - 0.5 * a) * (me.slide ? 0.5 : 1);
    if (!me.onGround) s += w.move * 1.4 + 0.03;
    s += w.move * 0.8 * me.sprintT;
    if (w.cls === 'sniper') s += w.noscope * (1 - smooth(a));
    s *= lerp(st.hip, 1, a) * (1 - (w.cls === 'shotgun' ? 0.35 : 0.7) * a);
    if (me.crouch && me.onGround && !me.slide) s *= 0.75;
    if (w.cls === 'bow') s *= 1.6 - 0.6 * smooth(me.draw || 0);
    me.spreadNow = s;
  } else me.spreadNow = 0.004;
  me.bloom = Math.max(0, me.bloom - dt * 0.07);
  if (t - me.fireT > 0.14 && me.recoilAcc > 0) { const dec = me.recoilAcc * (1 - Math.exp(-7 * dt)); me.pitch -= dec * 0.7; me.recoilAcc -= dec; if (me.recoilAcc < 0.0005) me.recoilAcc = 0; }
  // Repetieren nach dem Schuss: Pumpe (Breacher) bzw. Kammerstängel (Repetierer). Ablauf und Zeiten in CYC; Waffenwechsel/Nachladen bricht ab.
  const cy = me.cyc;
  if (cy && (cy.key !== key || me.reload || !me.alive)) me.cyc = null;
  else if (cy) {
    const ph = (t - cy.t0) / cy.iv, ev = (n, at, fn) => { if (ph >= at && !cy.ev[n]) { cy.ev[n] = 1; fn(); } };
    if (key === 'shotgun') {
      ev('p', CYC.PUMP[0], () => Snd.pump());
      ev('e', lerp(CYC.PUMP[0], CYC.PUMP[1], 0.45), () => ejectCasing(vmWorldPos(0.3, 0.1, 0.06), lookBasis(), me.v, true));
    } else {
      const at = x => lerp(CYC.BOLT[0], CYC.BOLT[1], x);
      ev('o', at(0.15), () => Snd.boltOpen());
      ev('e', at(0.45), () => ejectCasing(vmWorldPos(0.25, 0.1, 0.02), lookBasis(), me.v, false));
      ev('c', at(0.55), () => Snd.boltClose());
    }
    if (ph >= 1) { me.cyc = null; if (w.bolt && me.ammo[me.slot] > 0) { fx.ready = t; Snd.ready(); } }
  }
  if (!me.alive || gameState !== 'play') { mouseEdge = false; return; }
  if (rdFrozen() || RDc.bactOn || me.climb || (me.hook && me.slot === 6)) { mouseEdge = false; return; } // Kaufzeit, Bombe legen/entschärfen, am Seil: nicht schießen
  if (me.autoBack && t >= me.autoBack) { me.autoBack = 0; me.slot = me.lastSlot < 3 && curKey(me.lastSlot) ? me.lastSlot : 0; me.switchT = t; me.nextFire = Math.max(me.nextFire, t + 0.25); }
  reloadTick(t);
  const edge = mouseEdge; mouseEdge = false;
  if (me.missile) return;
  if (me.emote) { if (edge || me.adsWant) endEmote(); return; }
  { const vk = mySeat(); if (vk === 'gun') { mgTick(t, dt, myVeh()); return; } if (vk === 'drive' || vk === 'co') return; }
  if (!locked || chatOpen) return;
  if (me.sprintT > 0.3) return; // aus dem Sprint heraus kurz nicht feuern
  if (!w) { if (me.slot === 6) { if (edge && !me.autoBack) placeGadget(t, toolKey()); return; } if (edge && t >= me.nextFire && !me.autoBack) throwNade(t, NADE_KEYS[me.slot - 3]); return; }
  if (t < me.nextFire) return;
  if (key === 'tomahawk') { // Rechtsklick (bzw. Zielen-Knopf) wirft, ohne Tomahawk in der Hand kein Hieb
    if (me.tomaOut) { me.adsWant = false; if (edge) Snd.dry(); return; }
    if (me.adsWant) { me.adsWant = false; throwToma(t, w); return; }
  }
  if (w.melee) { if (mouseDown) knifeAttack(t, w); return; }
  if (w.cls === 'bow') { bowTick(t, dt, key, w, st, edge); return; }
  if (w.cls === 'launcher') {
    if (me.reload) return;
    if (me.ammo[6] <= 0) { if (me.toolN > 0 && t >= me.nextFire - 0.6) startReload(t); else if (edge) Snd.dry(); return; }
    if (edge && t >= me.nextFire) fireRocket(t, w);
    return;
  }
  if (me.reload) { if (me.reload.kind === 'shell' && edge && me.ammo[me.slot] > 0 && !me.reload.endAt) me.reload.endAt = t + 0.25; return; }
  if (me.ammo[me.slot] <= 0) { if (edge) { Snd.dry(); startReload(t); } return; }
  if (w.auto ? mouseDown : edge) fireGun(t, key, w, st);
}

// ============================================================== Bewegung
function accel(wx, wz, wish, a, dt) {
  const cur = me.v[0] * wx + me.v[2] * wz, add = wish - cur;
  if (add <= 0) return;
  const k = Math.min(a * wish * dt, add);
  me.v[0] += wx * k; me.v[2] += wz * k;
}
function moveAxis(a, dt, h) {
  const old = me.p[a];
  me.p[a] = old + me.v[a] * dt;
  const c = S.collide(me.p[0], me.p[1], me.p[2], h);
  if (!c) { if (VH.size && vehBlocks(me.p[0], me.p[1], me.p[2], h)) { me.p[a] = old; me.v[a] = 0; } return; }
  const up = c.top - me.p[1];
  // niedrige Kanten (Bordstein, Stufe, Geländeanstieg) auch im Sprung übersteigen – sonst bleibt man bei der Landung an der Kante hängen und verliert den Schwung
  if (up > 0 && up <= PLAYER.STEP + 0.001 && !S.collide(me.p[0], c.top, me.p[2], h)) { me.p[1] = c.top; return; }
  me.p[a] = old; me.v[a] = 0;
}
// Rutschen: aus vollem Lauf (Sprint) Strg/C drücken -> flach über den Boden gleiten. Zielen und Schießen gehen dabei.
const SLIDE = { MIN: 6.6, START: 9.6, MAX: 11.2, DUR: 1.4, FRIC: 0.88, DEC: 1.85, END: 3.0, CD: 0.6 };
function startSlide(t, hs) {
  const d = hs > 0.01 ? [me.v[0] / hs, me.v[2] / hs] : [-Math.sin(me.yaw), -Math.cos(me.yaw)];
  const v = Math.min(SLIDE.MAX, Math.max(hs * 1.06, SLIDE.START));
  me.v[0] = d[0] * v; me.v[2] = d[1] * v;
  me.slide = true; me.slideT0 = t; me.slideReq = -9; me.crouch = true; me.sprint = false;
  me.sprintT = Math.min(me.sprintT, 0.3); // Waffe sofort wieder schussbereit
  Snd.slide(null, 1);
}
function endSlide(t) { if (!me.slide) return; me.slide = false; me.slideCd = t + SLIDE.CD; }
function slideDust(p, v, n) {
  const hs = Math.hypot(v[0], v[2]); if (hs < 2) return;
  const c = MAP.env.dust || (mapId === 'wueste' ? [0.78, 0.67, 0.5] : [0.55, 0.53, 0.5]);
  for (let i = 0; i < n; i++) parts.push({ p: [p[0] + rnd(-0.2, 0.2), p[1] + 0.06, p[2] + rnd(-0.2, 0.2)], v: [-v[0] * 0.08 + rnd(-0.4, 0.4), rnd(0.3, 1.1), -v[2] * 0.08 + rnd(-0.4, 0.4)],
    life: rnd(0.35, 0.7), max: 0.7, s0: rnd(0.08, 0.14), s1: rnd(0.3, 0.5), c, a: 0.35, soft: 0.5, g: -0.2 });
}
function walkMe(t, dt) {
  if (me.climb) { climbTick(t, dt); return; } // klettert / flankt gerade
  if (me.hook && hookMove(t, dt, me.crouch ? PLAYER.HC : PLAYER.H)) return; // Enterhaken zieht
  const key = curKey(), w = key ? WEAPONS[key] : null;
  const typing = chatOpen || !locked || !!me.missile;
  const down = c => !typing && keys.has(c);
  let sp = PLAYER.RUN * (w ? w.speed : 1) * (me.jugg ? S.KS.jugSpeed : 1);
  // Shift = Sprint (nur vorwärts, nicht beim Zielen/Schießen/Ducken), X = leise gehen, Strg/C = ducken (aus dem Sprint: rutschen)
  const walking = down('KeyX');
  const tm = TOUCH.on && !typing ? Math.hypot(TOUCH.mx, TOUCH.my) : 0, tOn = tm > 0.18; // Touch-Stick
  const fwd = down('KeyW') || down('ArrowUp') || (tOn && -TOUCH.my > 0.6 * tm);
  const crouchKey = down('ControlLeft') || down('ControlRight') || down('KeyC');
  if (crouchKey && !me.crouchHeld) me.slideReq = t; // Tastendruck merken (auch kurz vor der Landung)
  me.crouchHeld = crouchKey;
  me.sprint = (down('ShiftLeft') || down('ShiftRight') || (tm > 0.93 && -TOUCH.my > 0.85)) && fwd && !walking && !me.crouch && !me.adsWant && !mouseDown && me.alive && !me.slide;
  me.sprintT = clamp(me.sprintT + (me.sprint ? 6 : -7) * dt, 0, 1);
  if (walking) sp *= 0.52;
  if (me.sprint) sp *= 1.32;
  if (me.crouch) sp *= 0.42;
  if (MAP.luft && me.onGround && me.p[1] < MAP.flug.sea - 0.45) sp *= 0.62; // Waten durch die Lagune
  sp *= (1 - 0.32 * me.ads) * (1 - 0.25 * (me.draw || 0));
  const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw);
  let wx = 0, wz = 0;
  if (down('KeyW') || down('ArrowUp')) { wx -= sy; wz -= cy; }
  if (down('KeyS') || down('ArrowDown')) { wx += sy; wz += cy; }
  if (down('KeyD') || down('ArrowRight')) { wx += cy; wz -= sy; }
  if (down('KeyA') || down('ArrowLeft')) { wx -= cy; wz += sy; }
  if (tOn) { const f = -TOUCH.my, r = TOUCH.mx; wx = -sy * f + cy * r; wz = -cy * f - sy * r; sp *= clamp((tm - 0.18) / 0.62, 0.35, 1); } // analog: wenig auslenken = langsam
  const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
  if (me.emote && (wl > 0 || down('Space') || crouchKey)) endEmote();
  let jumped = false;
  const hs0 = Math.hypot(me.v[0], me.v[2]);
  // Sprungtaste: erst Kante/Hindernis/Fenster prüfen (klettern, flanken, hechten), in der Luft an der Wand abstoßen
  const jumpNow = down('Space'), jumpEdge = jumpNow && !me.jumpHeld; me.jumpHeld = jumpNow;
  if (me.onGround) me.wjN = 0;
  if (jumpNow && me.alive && !me.emote && t >= (me.climbCd || 0)) {
    const c = climbScan(!me.onGround, fwd || wl > 0 || hs0 > 1.5, false);
    if (c) { startClimb(c, t, hs0); return; }
    if (jumpEdge && !me.onGround) wallJump(t);
  }
  if (!me.slide && me.onGround && crouchKey && t - (me.slideReq || -9) < 0.3 && t >= (me.slideCd || 0) && hs0 >= SLIDE.MIN && me.alive && !me.jugg) startSlide(t, hs0);
  if (me.slide) {
    // Gleiten: kaum Reibung, leicht lenkbar; Loslassen von Strg/C, zu langsam oder zu lange beendet das Rutschen
    if (hs0 > 0.02) { const k = Math.max(0, hs0 - (hs0 * SLIDE.FRIC + SLIDE.DEC) * dt) / hs0; me.v[0] *= k; me.v[2] *= k; }
    if (wl > 0) accel(wx, wz, 2.2, 5, dt);
    if (down('Space')) { me.v[1] = PLAYER.JUMP * 0.95; me.onGround = false; jumped = true; endSlide(t); } // Slide-Sprung behält den Schwung
    else if (!crouchKey || hs0 < SLIDE.END || t - me.slideT0 > SLIDE.DUR) endSlide(t);
    if (me.slide && Math.random() < dt * 30) slideDust(me.p, me.v, 1);
  } else if (me.onGround) {
    const speed = hs0;
    if (speed > 0.02) { const k = Math.max(0, speed - Math.max(speed, 2.5) * 9 * dt) / speed; me.v[0] *= k; me.v[2] *= k; } else { me.v[0] = 0; me.v[2] = 0; }
    if (wl > 0) accel(wx, wz, sp, 11, dt);
    if (down('Space')) { me.v[1] = PLAYER.JUMP; me.onGround = false; jumped = true; }
  } else if (wl > 0) accel(wx, wz, Math.min(sp, 0.9), 45, dt);
  me.v[1] -= PLAYER.G * dt;
  if (crouchKey || me.slide) me.crouch = true;
  else if (me.crouch && !S.collide(me.p[0], me.p[1], me.p[2], PLAYER.H)) me.crouch = false;
  const h = me.crouch ? PLAYER.HC : PLAYER.H;
  const wasGround = me.onGround && !jumped;
  moveAxis(0, dt, h); moveAxis(2, dt, h);
  me.p[1] += me.v[1] * dt;
  const c = S.collide(me.p[0], me.p[1], me.p[2], h);
  if (c && c.terr && me.v[1] > 0) me.p[1] = c.top; // im Sprung über ansteigendes Gelände: nur anheben
  else if (c) {
    if (me.v[1] <= 0) { me.p[1] = c.top; me.onGround = true; } else me.p[1] = c.bot - h - 0.001;
    me.v[1] = 0;
  } else {
    me.onGround = false;
    if (wasGround && me.v[1] <= 0) { // Treppen hinunter am Boden bleiben
      const c2 = S.collide(me.p[0], me.p[1] - PLAYER.STEP, me.p[2], h);
      if (c2 && c2.top <= me.p[1] + 0.001) { me.p[1] = c2.top; me.onGround = true; me.v[1] = 0; }
    }
  }
  if (me.p[1] < -5) { me.p[1] = 0.2; me.v[1] = 0; }
  if (me.slide && !me.onGround) endSlide(t); // über eine Kante gerutscht
  me.visY = me.onGround ? lerp(me.visY, me.p[1], Math.min(1, dt * 16)) : me.p[1];
  if (Math.abs(me.visY - me.p[1]) > 1) me.visY = me.p[1];
  me.eyeH = lerp(me.eyeH, me.slide ? PLAYER.EYEC - 0.1 : me.crouch ? PLAYER.EYEC : PLAYER.EYE, Math.min(1, dt * (me.slide ? 18 : 14)));
  me.slideK = clamp((me.slideK || 0) + (me.slide ? 7 : -4) * dt, 0, 1);
  const hs = Math.hypot(me.v[0], me.v[2]);
  if (me.onGround && hs > 1 && !me.slide) { me.bob += hs * dt * 1.9; me.stepPh += hs * dt; if (me.stepPh > 3.3) { me.stepPh = 0; if (!walking && !me.crouch) Snd.step(null, 0.16); } }
}

// ============================================================ Klettern, Flanken, Fenstersprung, Wandsprung
// Sprungtaste vor einem Hindernis: Die Säule direkt hinter der Vorderkante wird abgetastet (fester Teil unten =
// Kante bzw. Brüstung, freie Lücke darüber, Tiefe). Tiefes Hindernis (Kiste, Container, Podest) -> hochziehen und
// oben stehen (bzw. geduckt, wenn es oben eng ist). Dünnes Hindernis (Mauer, Geländer, Fensterbrüstung) mit freiem
// Platz dahinter -> darüber flanken; ist die Lücke niedriger als der Körper (Fenster), hechtet man geduckt hindurch.
// In der Luft, an einer Wand: Sprungtaste stößt von der Wand ab (Wandsprung, höchstens zwei pro Sprung).
const CLIMB = { REACH: 2.3, REACH_AIR: 1.75, MIN: 0.62, AHEAD: 0.78, NEAR: 0.5, THIN: 1.1, GAP: 0.74, MAXY: 8.5, WJ_UP: 6.3, WJ_OUT: 5.4 };
function climbScan(air, intent, relaxed) {
  if (me.veh || me.jugg || me.emote || me.missile) return null;
  const r = PLAYER.R, x = me.p[0], y = me.p[1], z = me.p[2], f = [-Math.sin(me.yaw), -Math.cos(me.yaw)];
  const ahead = r + (intent || relaxed ? CLIMB.AHEAD : CLIMB.NEAR);
  let dHit = 99;
  for (const hy of [0.3, 0.7, 1.1, 1.5]) { const h = S.rayBoxes(x, y + hy, z, f[0], 0, f[1], ahead); if (h && h.t < dHit) dHit = h.t; }
  if (dHit > ahead || dHit < r - 0.05) return null;
  const qx = x + f[0] * (dHit + 0.1), qz = z + f[1] * (dHit + 0.1), sol = yy => S.pointSolid(qx, yy, qz, 0.025);
  const maxRel = relaxed ? 2.7 : air ? CLIMB.REACH_AIR : CLIMB.REACH;
  // unterer fester Teil (muss nahe am Boden beginnen) und seine Oberkante
  let yy = y + 0.04, start = -1, top = -1;
  for (; yy <= y + 1.2; yy += 0.04) if (sol(yy)) { start = yy; break; }
  if (start < 0) return null;
  for (; yy <= y + maxRel + 0.06; yy += 0.04) if (!sol(yy)) { top = yy; break; }
  if (top < 0) return null;
  { const ht = S.rayBoxes(qx, top + 0.02, qz, 0, -1, 0, 0.12); if (ht) top = top + 0.02 - ht.t; } // genaue Oberkante
  const rel = top - y;
  if (rel < (air || relaxed ? 0.3 : CLIMB.MIN) || rel > maxRel || top > CLIMB.MAXY) return null;
  let gap = 0;
  for (let g = top + 0.03; g <= top + 2.0; g += 0.04) { if (sol(g)) break; gap = g - top; }
  if (gap < CLIMB.GAP) return null;
  // Tiefe knapp unter der Oberkante
  let dd = 0.04;
  for (; dd <= 2.4; dd += 0.05) if (!S.pointSolid(x + f[0] * (dHit + dd), top - 0.05, z + f[1] * (dHit + dd), 0.015)) break;
  const inMap = p => Math.abs(p[0]) < MAP.HX - 0.35 && Math.abs(p[2]) < MAP.HZ - 0.35;
  const p0 = me.p.slice(), p1 = [x, top + 0.02, z];
  if (dd <= CLIMB.THIN) { // dünn: drüber bzw. durch die Öffnung
    const hp = Math.min(PLAYER.H, gap - 0.04); if (hp < 0.72) return null;
    const end = [x + f[0] * (dHit + dd + r + 0.14), top + 0.02, z + f[1] * (dHit + dd + r + 0.14)];
    if (!inMap(end) || S.collide(p1[0], p1[1], p1[2], hp, r)) return null;
    for (let k = 0.1; k <= 1.0001; k += 0.1) if (S.collide(lerp(p1[0], end[0], k), end[1], lerp(p1[2], end[2], k), hp, r * 0.82)) return null;
    const g = S.groundAt(end[0], top + 0.25, end[2]);
    return { kind: hp < PLAYER.HC + 0.05 ? 'dive' : 'vault', p0, p1, p2: end, hp, top, rel, dd, f, land: g };
  }
  // tief: hinauf und oben stehen (oder geduckt, wenn es eng ist)
  const end = [x + f[0] * (dHit + r + 0.14), top + 0.02, z + f[1] * (dHit + r + 0.14)];
  let hp = PLAYER.H;
  if (S.collide(end[0], end[1], end[2], hp, r)) { hp = PLAYER.HC; if (S.collide(end[0], end[1], end[2], hp, r)) return null; }
  if (!inMap(end) || S.collide(p1[0], p1[1], p1[2], Math.min(hp, gap - 0.02), r)) return null;
  return { kind: 'mantle', p0, p1, p2: end, hp, top, rel, dd, f, land: top };
}
function startClimb(c, t, hs0) {
  endSlide(t); if (me.emote) endEmote();
  const dA = 0.13 + 0.1 * Math.max(0, c.rel), dB = c.kind === 'mantle' ? 0.2 : c.kind === 'dive' ? 0.3 : 0.22;
  me.climb = Object.assign(c, { t0: t, dA, dB, spd: clamp(hs0, 3.6, 7.2) });
  me.v = [0, 0, 0]; me.onGround = false; me.adsWant = SET.adsHold ? me.adsWant : false;
  if (c.kind === 'dive') Snd.vault(true); else if (c.kind === 'vault') Snd.vault(false); else Snd.climb();
  achAdd('parkour', 1);
}
// pro Frame: Körper folgt dem Weg (hoch auf die Kante, dann vorwärts drüber/hindurch)
function climbTick(t, dt) {
  const C = me.climb, u = t - C.t0;
  if (u < C.dA) { const k = u / C.dA, e = 1 - (1 - k) * (1 - k); me.p = lerp3(C.p0, C.p1, e); }
  else if (u < C.dA + C.dB) { const k = smooth((u - C.dA) / C.dB); me.p = lerp3(C.p1, C.p2, k); if (C.kind === 'dive') me.p[1] = C.p1[1] + Math.sin(k * Math.PI) * 0.06; }
  else {
    me.p = C.p2.slice(); me.climb = null; me.climbCd = t + 0.2;
    me.crouch = C.hp < PLAYER.H - 0.01 || C.kind === 'dive';
    if (C.kind === 'mantle') { me.v = [0, 0, 0]; me.onGround = true; }
    else { me.v = [C.f[0] * C.spd, C.kind === 'dive' ? 0.5 : 1.2, C.f[1] * C.spd]; me.onGround = false; }
    Snd.step(null, 0.3);
  }
  // Augenhöhe: beim Hechten durch Fenster flach, beim Hochziehen etwas tiefer
  const inB = u >= C.dA, eyeT = C.kind === 'dive' && inB ? Math.min(PLAYER.EYEC, C.hp - 0.18) : C.kind === 'mantle' ? PLAYER.EYE - 0.25 : PLAYER.EYE - 0.12;
  me.eyeH = lerp(me.eyeH, me.climb ? eyeT : me.crouch ? PLAYER.EYEC : PLAYER.EYE, Math.min(1, dt * 16));
  me.visY = me.p[1]; me.sprintT = 0;
}
// Wandsprung: in der Luft von einer nahen Wand abstoßen
function wallJump(t) {
  if (me.onGround || t - (me.wjT || -9) < 0.32 || (me.wjN || 0) >= 2) return false;
  let best = null;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, d = [Math.sin(a), Math.cos(a)];
    for (const hy of [0.5, 1.2]) { const h = S.rayBoxes(me.p[0], me.p[1] + hy, me.p[2], d[0], 0, d[1], PLAYER.R + 0.4); if (h && h.ax !== 1 && (!best || h.t < best.t)) best = { t: h.t, n: h.ax === 0 ? [h.sg, 0] : [0, h.sg] }; }
  }
  if (!best) return false;
  const n = best.n, vd = me.v[0] * n[0] + me.v[2] * n[1];
  if (vd < 0) { me.v[0] -= n[0] * vd; me.v[2] -= n[1] * vd; } // Anteil in die Wand hinein weg
  const f = [-Math.sin(me.yaw), -Math.cos(me.yaw)], fa = f[0] * n[0] + f[1] * n[1];
  me.v[0] += n[0] * CLIMB.WJ_OUT + (f[0] - n[0] * fa) * 1.6; me.v[2] += n[1] * CLIMB.WJ_OUT + (f[1] - n[1] * fa) * 1.6;
  me.v[1] = CLIMB.WJ_UP; me.wjT = t; me.wjN = (me.wjN || 0) + 1; endSlide(t);
  Snd.wallJump(); me.shake = Math.max(me.shake, 0.08); achAdd('parkour', 1);
  for (let i = 0; i < 6; i++) parts.push({ p: [me.p[0] - n[0] * 0.3, me.p[1] + 0.6, me.p[2] - n[1] * 0.3], v: [n[0] * rnd(0.5, 1.5) + rnd(-0.4, 0.4), rnd(0, 1), n[1] * rnd(0.5, 1.5) + rnd(-0.4, 0.4)], life: 0.5, max: 0.5, s0: 0.12, s1: 0.4, c: [0.6, 0.57, 0.52], a: 0.4, soft: 0.5, g: 0.5 });
  return true;
}

// ============================================================ Enterhaken
// Schuss: Die Kralle fliegt am Seil (60 m/s) ins Ziel. Dann zieht das Seil: an einer Kante (Oberseite getroffen oder
// knapp unter der Oberkante) bis an die Kante und automatisch hinauf (Klettern); an einer Wand bis davor und kurz
// hängen bleiben (Sprung = abstoßen, Ducken = loslassen); während des Zugs: Sprung = loslassen mit Schwung.
const HOOK = { FLY: 60, PULL: 17, MAX: 2.2, HANG: 1.3 };
function hookLedge(h, p, n) {
  if (h.ax === 1 && h.sg > 0) return p[1];
  if (h.ax !== 1 && h.b && !h.b.inv && h.b.y1 - p[1] < 0.9 && h.b.y1 < CLIMB.MAXY && !S.pointSolid(p[0] - n[0] * 0.3, h.b.y1 + 0.6, p[2] - n[2] * 0.3, 0.12)) return h.b.y1;
  return null;
}
function fireHook(t) {
  if (me.toolN <= 0 || t < me.nextFire || me.veh || me.hook || me.climb) return;
  if (mode === 'cqb') { me.nextFire = t + 0.5; Snd.dry(); announce('Kein Enterhaken', 'Im Häuserkampf geht es nur durch das Gebäude', 1.0); return; }
  const e = eyePos(), b = lookBasis(), R = S.GAD.hook.range;
  const h = S.rayBoxes(e[0], e[1], e[2], b.f[0], b.f[1], b.f[2], R);
  me.nextFire = t + 0.35;
  if (!h || (h.b && h.b.inv)) { Snd.dry(); announce('Zu weit weg', 'Der Enterhaken reicht ' + R + ' m', 0.9); return; }
  const p = [e[0] + b.f[0] * (h.t - 0.03), e[1] + b.f[1] * (h.t - 0.03), e[2] + b.f[2] * (h.t - 0.03)];
  if (h.ax === 1 && h.sg > 0 && p[1] < me.p[1] + 0.4) { Snd.dry(); announce('Kein Halt', 'Ziel auf eine Wand, eine Kante oder ein Dach', 0.9); return; }
  const n = h.ax === 0 ? [h.sg, 0, 0] : h.ax === 1 ? [0, h.sg, 0] : [0, 0, h.sg];
  me.toolN--; me.fireT = t; me.protUntil = 0;
  me.hook = { p, n, ledge: hookLedge(h, p, n), t0: t, fly: Math.max(0.05, h.t / HOOK.FLY), ph: 'fly', stuck: 0 };
  send({ t: 'hook', p: p.map(x => Math.round(x * 100) / 100) }); Snd.hook(null); achAdd('parkour', 1);
}
function hookEnd(t, up) {
  if (!me.hook) return;
  me.hook = null; send({ t: 'hookx' });
  if (up) me.v[1] = Math.max(me.v[1], up);
  if (me.toolN <= 0) me.autoBack = t + 0.35;
}
// pro Frame (aus moveMe): true = der Haken steuert die Bewegung
function hookMove(t, dt, hgt) {
  const H = me.hook; if (!H) return false;
  if (H.ph === 'fly') { if (t - H.t0 < H.fly) return false; H.ph = 'pull'; H.tp = t; Snd.hookHit(H.p); endSlide(t); me.onGround = false; }
  const jumpNow = keys.has('Space') && locked && !chatOpen, jumpEdge = jumpNow && !me.jumpHeld; me.jumpHeld = jumpNow;
  if (keys.has('KeyC') || !me.alive || t - H.tp > HOOK.MAX + HOOK.HANG) { hookEnd(t, 0); return false; }
  const f = [-Math.sin(me.yaw), -Math.cos(me.yaw)];
  if (H.ph === 'hang') { // an der Wand hängen
    me.v = [0, 0, 0];
    if (jumpNow) { const c = climbScan(true, true, true); if (c) { hookEnd(t, 0); startClimb(c, t, 4); return true; } }
    if (jumpEdge) { hookEnd(t, 0); me.v = [H.n[0] * 5 + f[0] * 1.5, 6, H.n[2] * 5 + f[1] * 1.5]; Snd.wallJump(); return false; }
    if (t - H.th > HOOK.HANG) { hookEnd(t, 0); return false; }
    return true;
  }
  if (jumpEdge && t - H.tp > 0.15) { hookEnd(t, 5.5); return false; } // loslassen mit Schwung
  // Ziel: Brust an die Kante bzw. vor die Wand / unter die Decke
  const nh = Math.hypot(H.n[0], H.n[2]), chest = [me.p[0], me.p[1] + 1.0, me.p[2]];
  let T;
  if (H.ledge !== null) T = nh > 0.5 ? [H.p[0] + H.n[0] * 0.45, H.ledge - 0.1, H.p[2] + H.n[2] * 0.45] : [H.p[0], H.ledge + 0.3, H.p[2]];
  else T = [H.p[0] + H.n[0] * 0.5, H.p[1] - (H.n[1] < -0.5 ? 1.75 : 0.15), H.p[2] + H.n[2] * 0.5];
  const d = [T[0] - chest[0], T[1] - chest[1], T[2] - chest[2]], L = Math.hypot(d[0], d[1], d[2]) || 1e-3;
  if (H.ledge !== null && (L < 1.5 || H.stuck > 0.08) && H.ledge - me.p[1] < 2.7) { // Kante in Reichweite: hochziehen
    const c = climbScan(true, true, true);
    if (c) { hookEnd(t, 0); startClimb(c, t, 4.5); return true; }
  }
  if (L < 0.35 || H.stuck > 0.22) {
    if (H.ledge !== null && H.ledge - me.p[1] < 0.6) { hookEnd(t, 3); return false; } // schon oben angekommen
    H.ph = 'hang'; H.th = t; me.v = [0, 0, 0]; Snd.step(null, 0.25); return true;
  }
  const sp = Math.min(HOOK.PULL, 2.5 + L * 9);
  me.v = [d[0] / L * sp, d[1] / L * sp, d[2] / L * sp];
  const x0 = me.p[0], y0 = me.p[1], z0 = me.p[2];
  moveAxis(0, dt, hgt); moveAxis(2, dt, hgt);
  me.p[1] += me.v[1] * dt;
  const cc = S.collide(me.p[0], me.p[1], me.p[2], hgt);
  if (cc) { me.p[1] = me.v[1] > 0 ? y0 : Math.max(y0, cc.top); me.v[1] = 0; }
  const moved = Math.hypot(me.p[0] - x0, me.p[1] - y0, me.p[2] - z0);
  H.stuck = moved < sp * dt * 0.25 ? H.stuck + dt : 0;
  me.visY = me.p[1]; me.onGround = false;
  return true;
}
// Kralle: Schaft und drei gebogene Zinken. T: Punkt (lokal) -> Welt, tip = Spitze, d = Flugrichtung, s = Weltmaßstab
function drawClaw(T, tip, d, s, emis, col) {
  col = col || K.steel;
  const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(u[0], u[1], u[2]) || 1; u = u.map(c => c / ul);
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const at = (k, a, rr) => [tip[0] + d[0] * k + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * rr, tip[1] + d[1] * k + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * rr, tip[2] + d[2] * k + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * rr];
  drawPrim(limbM(T(at(-0.1, 0, 0)), T(at(0, 0, 0)), 0.011 * s), PRIM.cyl, col, emis, 14);
  drawPrim(M.box(M.trans(...T(at(0.005, 0, 0))), 0, 0, 0, 0.026 * s, 0.026 * s, 0.026 * s, TMP), PRIM.sph, col, emis, 14);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.4, p0 = at(-0.012, a, 0.008), p1 = at(-0.045, a, 0.042), p2 = at(-0.075, a, 0.036);
    drawPrim(limbM(T(p0), T(p1), 0.0065 * s), PRIM.cyl, col, emis, 14);
    drawPrim(limbM(T(p1), T(p2), 0.0055 * s), PRIM.tcyl, col, emis, 14);
  }
}
// Werkzeuge in der Hand (eigene Ansicht und Spielerfiguren): Enterhaken-Werfer, Molotow, Alarm-Sensor, Schutzschild
function drawToolModel(P, key, an, emis) {
  const sc = Math.hypot(P[0], P[1], P[2]);
  const B = (x, y, z, sx, sy, sz, c, m) => drawPrim(M.box(P, x, y, z, sx, sy, sz, TMP), PRIM.rbox, c, emis, m || 0);
  const L = (a, b, r, c, m, pr) => drawPrim(limbM(M.pt(P, a[0], a[1], a[2]), M.pt(P, b[0], b[1], b[2]), r * sc), pr || PRIM.cyl, c, emis, m === undefined ? 14 : m);
  if (key === 'hook') {
    B(0, 0.035, -0.11, 0.058, 0.072, 0.27, K.olive, 14);         // Gehäuse
    B(0, 0.078, -0.1, 0.026, 0.018, 0.17, K.dark, 14);           // Schiene
    B(0, 0.09, -0.04, 0.03, 0.018, 0.03, K.black, 14);           // Kimme
    L([0, 0.042, -0.24], [0, 0.042, -0.34], 0.025, K.dark2);     // Lauf
    L([0, 0.042, -0.332], [0, 0.042, -0.352], 0.031, K.steel);   // Mündungsring
    B(0, -0.05, 0.015, 0.034, 0.105, 0.05, K.dark, 33);          // Griff
    B(0, -0.012, -0.045, 0.012, 0.04, 0.058, K.dark2, 14);       // Abzugsbügel
    B(0, -0.02, -0.2, 0.03, 0.05, 0.07, K.dark, 33);             // Vordergriff
    const dx = 0.052, dy = 0.028, dz = -0.07;                     // Seiltrommel rechts, mit Seilwicklung
    L([dx - 0.02, dy, dz], [dx + 0.02, dy, dz], 0.042, K.dark2);
    L([dx - 0.015, dy, dz], [dx + 0.015, dy, dz], 0.046, [0.74, 0.62, 0.42], 0);
    L([dx + 0.02, dy, dz], [dx + 0.03, dy, dz], 0.012, K.steel);
    if (an.claw !== 'hide') drawClaw(q => M.pt(P, q[0], q[1], q[2]), [0, 0.042, -0.44], [0, 0, -1], sc, emis);
    return;
  }
  if (key === 'molotov') {
    const gl_ = [0.3, 0.5, 0.28];
    L([0, -0.035, -0.04], [0, 0.065, -0.04], 0.034, gl_, 9);
    L([0, 0.065, -0.04], [0, 0.1, -0.04], 0.033, gl_, 9, PRIM.tcyl);
    L([0, 0.098, -0.04], [0, 0.145, -0.04], 0.012, gl_, 9);
    L([0, -0.02, -0.04], [0, 0.03, -0.04], 0.03, [0.7, 0.46, 0.12], 0);   // Benzin
    B(0.004, 0.16, -0.04, 0.028, 0.045, 0.022, [0.8, 0.76, 0.64], 0);       // Lappen
    if (!an.noflame) { const fl = Math.sin(now() * 31) * 0.006; drawPrim(M.box(P, 0.004, 0.2 + fl, -0.04, 0.03, 0.055 + fl, 0.03, TMP), PRIM.sph, [1, 0.58, 0.14], 1, 0); }
    return;
  }
  if (key === 'sensor') {
    B(0, 0.005, -0.05, 0.072, 0.06, 0.092, K.dark2, 14);
    B(0, 0.005, -0.098, 0.05, 0.035, 0.006, [0.12, 0.14, 0.16], 9);
    L([0.022, 0.035, -0.06], [0.022, 0.13, -0.06], 0.0035, K.black);
    drawPrim(M.box(P, -0.016, 0.037, -0.085, 0.013, 0.013, 0.013, TMP), PRIM.sph, [0.25, 0.85, 1], (now() * 2) % 1 < 0.5 ? 1 : 0.3, 0);
    for (const s of [-1, 1]) L([s * 0.022, -0.025, -0.03], [s * 0.03, -0.09, -0.015], 0.0045, K.dark);
    return;
  }
  if (key === 'shield') {
    B(0, 0.02, -0.1, 0.034, 0.27, 0.34, [0.34, 0.37, 0.4], 8);
    B(-0.019, 0.08, -0.1, 0.004, 0.055, 0.13, [0.3, 0.55, 0.75], 9);
    for (const z of [-0.24, 0.04]) B(0, 0.02, z, 0.04, 0.28, 0.02, K.dark2, 14);
    B(0.024, -0.02, -0.1, 0.014, 0.03, 0.12, K.dark, 33);
  }
}
// Seil und Kralle in der Welt (eigener Haken und der der anderen)
function drawHooks(t) {
  for (const p of players.values()) {
    const mine = p.id === myId, H = mine ? me.hook : p.hook; if (!H || !p.alive) continue;
    if (!mine && t - H.t0 > S.GAD.hook.max + HOOK.HANG + 0.6) { p.hook = null; continue; }
    const a = mine ? vmWorldPos(0.52, 0.16, 0.13) : gunPos(p);
    const fly = mine ? H.fly : (H.fly || (H.fly = Math.hypot(H.p[0] - a[0], H.p[1] - a[1], H.p[2] - a[2]) / HOOK.FLY));
    const k = clamp((t - H.t0) / fly, 0, 1), c = lerp3(a, H.p, k);
    const d = [H.p[0] - a[0], H.p[1] - a[1], H.p[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1;
    // Seil: leicht durchhängend, solange die Kralle fliegt
    const sag = (1 - k) * 0.25 * Math.min(1, L / 10), mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - sag, (a[2] + c[2]) / 2];
    drawPrim(limbM(a, mid, 0.011), PRIM.cyl, [0.62, 0.52, 0.36], 0, 0); drawPrim(limbM(mid, c, 0.011), PRIM.cyl, [0.62, 0.52, 0.36], 0, 0);
    drawClaw(q => q, c, [d[0] / L, d[1] / L, d[2] / L], 1, 0);
  }
}
// Killcam: Waffe des Gegners aus seiner Sicht – Aufsätze, Skin, Arme in seiner Farbe; Rückstoß, Mündungsfeuer,
// Leuchtspuren und Schussgeräusche kommen aus den aufgezeichneten Schüssen (NET.shot -> p.kshots).
function kcView(t) {
  if (!KC || t < KC.t0) return null;
  const kp = players.get(KC.id), rt = kcRT(t), sm = kp && kcSample(kp.kh, rt); if (!sm) return null;
  const key = remoteKey(Object.assign({}, kp, { slot: sm.slot, fl: sm.fl }));
  if (!key || !GUN[key]) return null;
  const w = WEAPONS[key], st = w ? stOf(key, kp.lo) : null, ads = (sm.fl & 2) && w && !w.melee && key !== 'bow' ? 1 : 0;
  let ls = -9; for (const s of kp.kshots || []) if (s.t <= rt + 0.001 && s.t > ls) ls = s.t;
  return { kp, rt, sm, key, w, st, ads, ls, overlay: !!(ads && st && st.overlay), zoom: ads && st ? st.zoom : 1 };
}
function kcWeapon(t, camW, lenses, V) {
  if (!V || V.overlay) return null;
  const { kp, rt, key, w, st, ads, ls } = V, G = GUN[key], kick = Math.max(0, 1 - (rt - ls) * 10);
  const P = { x: 0.16, y: -0.16, z: -0.4, rx: 0, ry: 0, rz: 0 };
  if (ads && st) { P.x = 0; P.y = -sightY(key, st.sight) * VMS; P.z = -0.24 - sightZ(key, st.sight) * VMS; }
  if (w && !w.melee) { P.z += 0.045 * kick * (1 - 0.5 * ads) * (st ? st.recoil : 1); P.rx += 0.07 * kick * (1 - 0.6 * ads); }
  if (key === 'sword') { P.x += 0.09; P.y -= 0.08; P.z += 0.02; P.rx += 0.55; P.rz -= 0.35; }
  if (w && w.melee) { const k = (rt - ls) / (key === 'sword' ? 0.42 : 0.28); if (k >= 0 && k < 1) { const s = Math.sin(k * Math.PI); P.ry += s * 1.1; P.x -= s * 0.2; P.z -= s * 0.18; P.rz -= s * 0.6; } }
  if (key === 'bow') { P.x = -0.02; P.y = -0.12; P.z = -0.55; P.rz = 0.25; }
  let m = M.mul(camW, M.trans(P.x, P.y, P.z));
  if (P.rx) m = M.mul(m, M.rotX(P.rx)); if (P.ry) m = M.mul(m, M.rotY(P.ry)); if (P.rz) m = M.mul(m, M.rotZ(P.rz));
  m = M.box(m, 0, 0, 0, VMS, VMS, VMS);
  const att = st ? st.att : null;
  drawWeapon(m, key, att, key === 'bow' ? { draw: (V.sm.fl & 2) ? 0.8 : 0, vm: true } : null, 0, lenses, kp.lo && kp.lo.skin && kp.lo.skin[key]);
  if (key !== 'bow') { const gr = G.grip || [-0.05, 0.03]; drawArm(m, [0, gr[0], gr[1]], kp.col, true); const hp = handPos(key, att); if (hp && !(w && w.melee)) drawArm(m, hp, kp.col, false); }
  if (w && !w.melee && G.muz && rt - ls < 0.045 && !(st && (st.sup || st.noflash))) return M.pt(m, 0, G.muz[0], muzzleZ(key, att) - 0.05);
  return null;
}
// Schüsse des Gegners in der Killcam nachspielen (Leuchtspur, Einschlag, Geräusch)
function kcShots(t, V, eye, b) {
  if (!V || !KC) return; // Killcam kann im selben Bild schon beendet worden sein
  const prev = KC.lastRt === undefined ? V.rt - 0.001 : KC.lastRt; KC.lastRt = V.rt;
  for (const s of V.kp.kshots || []) {
    if (s.t <= prev || s.t > V.rt) continue;
    const w = WEAPONS[s.w]; if (!w) continue;
    if (w.melee) { if (s.w === 'sword') Snd.sword(null); else Snd.knife(null); continue; }
    const mz = [eye[0] + b.f[0] * 0.7 + b.r[0] * 0.14 * (1 - V.ads) - b.u[0] * 0.1, eye[1] + b.f[1] * 0.7 + b.r[1] * 0.14 * (1 - V.ads) - b.u[1] * 0.1, eye[2] + b.f[2] * 0.7 + b.r[2] * 0.14 * (1 - V.ads) - b.u[2] * 0.1];
    for (const e of s.e || []) { if (s.s !== 1) addTracer(mz, e); impactFx(e, null); }
    Snd.shot(s.w, null, s.s === 1); if (!s.s) setFlash(mz, t, w.pattern ? 2.6 : 1.6);
  }
}

// ================================================================ Eingabe
function setLocked(v) {
  locked = v;
  if (!v) { keys.clear(); mouseDown = false; showSB = false; closeChat(); touchReset(); }
  updateScreens(); touchVis();
}
function dlgOpen() { return !!(($('cqbdlg') && $('cqbdlg').open) || ($('achdlg') && $('achdlg').open)); }
function lockMouse() {
  if (!joined || LO.open || dlgOpen() || gameState === 'lobby') return;
  if (TOUCH.on) { softLock = false; setLocked(true); return; }
  let req = null;
  try { req = canvas.requestPointerLock(); } catch (e) { req = null; }
  if (req && req.catch) req.catch(() => enterSoft());
  setTimeout(() => { if (joined && !locked && !LO.open && !dlgOpen() && document.pointerLockElement !== canvas) enterSoft(); }, 450);
}
// Ersatz, falls der Browser die Maus nicht einfangen darf: Sicht folgt der Maus, am Bildrand dreht sie weiter
function enterSoft() { if (locked || LO.open || dlgOpen() || !joined) return; softLock = true; setLocked(true); }
function releaseMouse() { softLock = false; if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock(); setLocked(false); }
// ================================================================ Touch-Steuerung (iPad / Tablet)
// Linke Bildschirmhälfte: frei platzierbarer Stick (analog), rechte Hälfte: Wischen zum Umschauen.
// Knöpfe lösen dieselben Aktionen aus wie die Tasten (synthetische keydown/keyup), Feuer setzt mouseDown.
const TOUCH = { on: false, mx: 0, my: 0, ids: new Map(), stick: null };
function detectTouch() { try { return (navigator.maxTouchPoints || 0) > 1 && matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
function setCtl(v, save) {
  TOUCH.on = v === 'touch';
  document.body.classList.toggle('touch', TOUCH.on);
  $('ctlmouse').classList.toggle('on', !TOUCH.on); $('ctltouch').classList.toggle('on', TOUCH.on);
  $('ctlsel').value = TOUCH.on ? 'touch' : 'mouse';
  $('senslbl').textContent = TOUCH.on ? 'Wisch-Empfindlichkeit' : 'Maus-Empfindlichkeit';
  if (save) store.set('ctl', TOUCH.on ? 'touch' : 'mouse');
  if (TOUCH.on && softLock) softLock = false;
  touchVis();
}
function touchVis() {
  const on = TOUCH.on && joined && locked && !LO.open && !PK.open && !SHOP.open && !dlgOpen() && gameState !== 'lobby';
  $('touch').classList.toggle('on', on);
  document.body.classList.toggle('ingame', TOUCH.on && joined);
  if (!on) touchReset();
}
function touchReset() {
  for (const [, o] of TOUCH.ids) if (o.el) o.el.classList.remove('dn');
  TOUCH.ids.clear(); TOUCH.mx = 0; TOUCH.my = 0; TOUCH.stick = null;
  $('t_stick').classList.remove('on'); $('t_knob').style.transform = '';
  if (TOUCH.on) { mouseDown = false; keys.delete('Space'); }
}
function vKey(code, down) {
  window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
}
function touchAct(act, down, t) {
  if (act === 'fire') {
    if (down) { if (me.missile) { if (!me.missile.boost) { me.missile.boost = true; Snd.missile(); } } else { mouseDown = true; mouseEdge = true; } }
    else if (![...TOUCH.ids.values()].some(o => o.act === 'fire')) mouseDown = false;
  } else if (act === 'crouch' && flying()) { if (down) keys.add('KeyC'); else keys.delete('KeyC'); }
  else if (act === 'jump') { if (down) keys.add('Space'); else keys.delete('Space'); }
  else if (down && act === 'ads') me.adsWant = !me.adsWant;
  else if (down && act === 'crouch') { if (keys.has('KeyC')) keys.delete('KeyC'); else keys.add('KeyC'); }
  else if (down && act === 'swap') cycleSlot(1, true);
  else if (act === 'sb') { showSB = down; if (down) renderSB(); }
  else if (down && act === 'pause') releaseMouse();
  else if (down && act === 'chat') openChat();
  else if (act.startsWith('key:')) vKey(act.slice(4), down);
}
const touchEl = $('touch');
touchEl.addEventListener('touchstart', e => {
  e.preventDefault(); Snd.init();
  const t = now();
  for (const tc of e.changedTouches) {
    const b = tc.target.closest && tc.target.closest('[data-act]');
    if (b && !b.classList.contains('hid')) {
      const act = b.dataset.act; b.classList.add('dn');
      TOUCH.ids.set(tc.identifier, { act, el: b, x: tc.clientX, y: tc.clientY, look: act === 'fire' });
      touchAct(act, true, t);
    } else if (tc.clientX < innerWidth * 0.42 && tc.clientY > innerHeight * 0.22 && !TOUCH.stick) {
      TOUCH.stick = tc.identifier;
      TOUCH.ids.set(tc.identifier, { act: 'stick', x0: tc.clientX, y0: tc.clientY });
      const st = $('t_stick'); st.style.left = tc.clientX + 'px'; st.style.top = tc.clientY + 'px'; st.classList.add('on');
    } else TOUCH.ids.set(tc.identifier, { act: 'look', x: tc.clientX, y: tc.clientY, look: true });
  }
}, { passive: false });
touchEl.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const tc of e.changedTouches) {
    const o = TOUCH.ids.get(tc.identifier); if (!o) continue;
    if (o.act === 'stick') {
      const R = 58; let dx = (tc.clientX - o.x0) / R, dy = (tc.clientY - o.y0) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      TOUCH.mx = dx; TOUCH.my = dy; $('t_knob').style.transform = 'translate(' + (dx * R) + 'px,' + (dy * R) + 'px)';
    } else if (o.look && locked && joined) {
      const dx = tc.clientX - o.x, dy = tc.clientY - o.y; o.x = tc.clientX; o.y = tc.clientY;
      const k = 2.1 * (me.ads > 0.5 ? 0.75 : 1); // Finger bewegt sich weniger als eine Maus: stärker übersetzen, beim Zielen etwas feiner
      applyLook(dx * k, dy * k);
    }
  }
}, { passive: false });
function touchEnd(e) {
  e.preventDefault();
  const t = now();
  for (const tc of e.changedTouches) {
    const o = TOUCH.ids.get(tc.identifier); if (!o) continue;
    TOUCH.ids.delete(tc.identifier);
    if (o.act === 'stick') { TOUCH.stick = null; TOUCH.mx = 0; TOUCH.my = 0; $('t_knob').style.transform = ''; const st = $('t_stick'); st.classList.remove('on'); st.style.left = ''; st.style.top = ''; }
    else if (o.act !== 'look') { o.el.classList.remove('dn'); touchAct(o.act, false, t); }
  }
}
touchEl.addEventListener('touchend', touchEnd, { passive: false });
touchEl.addEventListener('touchcancel', touchEnd, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
// Knöpfe passend zur Lage: Fahrzeug, Werkzeug, Killserie, Schießstand/Shop
function touchHud() {
  if (!TOUCH.on || !$('touch').classList.contains('on')) return;
  const vk = mySeat(), inV = !!vk, w = curKey() ? WEAPONS[curKey()] : null;
  const prompt = $('vprompt').style.display === 'block' ? $('vprompt').textContent : '';
  const useTxt = inV ? (craftOf(myVeh()) ? 'Aufstehen' : 'Aussteigen') : prompt && !/besetzt/.test(prompt) ? prompt.replace(/^E( halten)? – /, '') : mode === 'cqb' ? 'Zeitlauf' : mode === 'range' ? (me.p[0] >= 13.5 ? 'Parcours' : 'Challenge') : '';
  const ksTxt = me.ks && me.ks.length && !me.missile && gameState === 'play' ? S.STREAK_BY[me.ks[me.ks.length - 1]].name : '';
  const key = [vk, flying(), useTxt, ksTxt, toolCan(), me.nades.he + me.nades.flash + me.nades.smoke, keys.has('KeyC'), me.adsWant, mode, !!w && w.melee].join('|');
  if (hc.touch === key) return; hc.touch = key;
  const set = (id, show, cls) => { const el = $(id); el.classList.toggle('hid', !show); if (cls !== undefined) el.classList.toggle('act', !!cls); };
  const foot = !inV, ride = vk === 'ride', gun = vk === 'gun', pil = flying(), cock = pil || vk === 'co';
  set('t_use', !!useTxt); $('t_usetxt').textContent = useTxt; $('t_use').classList.toggle('inv', inV);
  set('t_ks', !!ksTxt); $('t_kstxt').textContent = ksTxt;
  set('t_seat', inV && myVeh().k !== 'flak');
  set('t_fire', foot || ride || gun); set('t_fire2', foot || ride || gun);
  set('t_ads', foot || ride, me.adsWant); set('t_reload', foot || ride || pil); $('t_reload').lastChild.textContent = pil ? 'Rotoren' : 'Laden'; set('t_swap', foot || ride);
  set('t_crouch', foot || pil, !pil && keys.has('KeyC')); set('t_jump', foot || vk === 'drive');
  $('t_jump').lastChild.textContent = pil ? 'Steigen' : vk === 'drive' ? 'Bremse' : 'Sprung'; $('t_crouch').lastChild.textContent = pil ? 'Sinken' : 'Ducken';
  $('touch').classList.toggle('fly', cock); $('touch').classList.toggle('pil', pil); $('touch').classList.toggle('sit', inV);
  set('t_nade', (foot || ride) && !MODES[mode].arch); $('t_nade').classList.toggle('off', me.nades.he + me.nades.flash + me.nades.smoke <= 0);
  set('t_tool', (foot || ride) && !!toolKey()); $('t_tool').classList.toggle('off', !toolCan());
  set('t_knife', foot || cock); $('t_knife').lastChild.textContent = cock ? 'Ansicht' : 'Messer'; $('t_knife').firstChild.textContent = cock ? '◉' : '⟋'; set('t_emote', foot);
  $('t_shop').firstChild.textContent = luft() ? '⇄' : 'B';
  set('t_shop', mode === 'zombies' || (luft() && gameState === 'play') || mode === 'range' || mode === 'cqb' || (mode === 'sd' && sdBuyOpen()));
}
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) { softLock = false; setLocked(true); }
  else if (!softLock) setLocked(false);
});
// Umschauen: Maus (movementX/Y) und Wischen auf dem Touchscreen landen hier
function applyLook(dx, dy) {
  if (me.missile) { const M = me.missile, k2 = 0.0015 * SET.sens; M.yaw -= dx * k2; M.pitch = clamp(M.pitch - dy * k2, -1.52, -0.18); return; }
  const kst = curKey() ? stOf(curKey()) : null, adsK = me.ads > 0.5 && me.alive ? (kst && kst.overlay ? SET.scopeSens : SET.adsSens) : 1;
  const k = 0.0022 * SET.sens * (curFov / SET.fov) * adsK;
  if (flying()) { me.vcam = clamp(me.vcam - dx * k, FLG.chase ? -9 : -2.5, FLG.chase ? 9 : 2.5); me.pitch = clamp(me.pitch - dy * k, -1.2, 0.9); return; }
  if (mySeat() === 'drive') { me.vcam -= dx * k; me.vcamT = now(); me.pitch = clamp(me.pitch - dy * k, -0.9, 0.55); while (me.vcam > Math.PI) me.vcam -= 2 * Math.PI; while (me.vcam < -Math.PI) me.vcam += 2 * Math.PI; return; }
  me.yaw -= dx * k; me.pitch = clamp(me.pitch - dy * k, -1.55, 1.55);
  me.swayX = clamp(me.swayX - dx * 0.00018, -0.03, 0.03); me.swayY = clamp(me.swayY + dy * 0.00018, -0.03, 0.03);
}
document.addEventListener('mousemove', e => {
  mouseX = e.clientX / Math.max(1, innerWidth);
  if (!locked || !joined || TOUCH.on) return;
  applyLook(e.movementX, e.movementY);
});
canvas.addEventListener('mousedown', e => {
  if (!joined || LO.open || dlgOpen()) return;
  if (!locked) { lockMouse(); return; }
  if (me.missile) { if (e.button === 0 && !me.missile.boost) { me.missile.boost = true; Snd.missile(); } return; }
  if (!me.alive && KC && now() >= KC.t0) { kcEnd(now()); return; } // Klick überspringt die Killcam
  if (!me.alive && (roundMode() || mode === 'zombies') && gameState === 'play') { specNext(e.button === 2 ? -1 : 1); return; } // Zuschauen: nächster Spieler
  if (e.button === 0) { mouseDown = true; mouseEdge = true; }
  if (e.button === 2) me.adsWant = SET.adsHold ? true : !me.adsWant;
});
window.addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; if (e.button === 2 && SET.adsHold) me.adsWant = false; });
window.addEventListener('contextmenu', e => e.preventDefault());
function cycleSlot(dir, onlyGuns) {
  if (!locked || !me.alive) return;
  if (me.veh && mySeat() !== 'ride') return;
  const order = [0, 1, 2, 3, 4, 5, 6].filter(s => onlyGuns && s >= 3 ? false : s === 6 ? toolCan() && !me.veh : s >= 3 ? me.nades[NADE_KEYS[s - 3]] > 0 : !!curKey(s) && !(s === 2 && curKey(0) === 'knife'));
  if (!order.length) return;
  const i = Math.max(0, order.indexOf(me.slot)); setSlot(order[(i + (dir > 0 ? 1 : order.length - 1)) % order.length], now());
}
window.addEventListener('wheel', e => cycleSlot(e.deltaY > 0 ? 1 : -1), { passive: true });
window.addEventListener('keydown', e => {
  if (e.target === $('chatin') || e.target === $('name') || dlgOpen()) return;
  if (!joined) return;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (locked && (e.ctrlKey || e.code === 'ControlLeft' || e.code === 'ControlRight') && !chatOpen) e.preventDefault(); // Strg = Ducken
  if (PK.open) {
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { if (PK.phase === 'ready') startSpin(); else if (PK.phase === 'done') closePack(); }
    return;
  }
  if (SHOP.open) { if ((kcode(e.code) === 'KeyB' || e.code === 'Escape') && !e.repeat) closeShop(true); return; }
  if (KB.wait) return; // Tastenbelegung: nächste Taste wird im Menü abgefangen
  if (LO.open) {
    if ((e.code === 'Space' || e.code === 'Enter') && LO.mode === 'spawn' && !e.repeat) confirmLoadout();
    if (luft() && kcode(e.code) === 'KeyB' && gameState === 'play' && !e.repeat) { closeLoadout(); openShop(); return; }
    if (e.code === 'Escape' && LO.mode === 'edit') { closeLoadout(); updateScreens(); }
    return;
  }
  if (softLock && e.code === 'Escape') { releaseMouse(); return; }
  if (!locked || e.repeat) return;
  const code = kcode(e.code); if (!code) return;
  keys.add(code);
  const t = now();
  if (KC && (code === 'Space' || code === 'KeyE')) { kcEnd(t); return; } // Killcam überspringen
  if (gameState === 'end' && VOTE.opts && /^Digit[1-3]$/.test(e.code)) { const i = +e.code.slice(5) - 1; if (VOTE.opts[i]) { VOTE.mine = i; send({ t: 'vote', i }); renderVote(); } return; } // Kartenabstimmung
  switch (code) {
    case 'Digit1': setSlot(0, t); break;
    case 'Digit2': setSlot(mode !== 'gungame' ? 1 : 2, t); break;
    case 'Digit3': setSlot(2, t); break;
    case 'Digit4': setSlot(3, t); break;
    case 'Digit5': setSlot(4, t); break;
    case 'Digit6': setSlot(5, t); break;
    case 'KeyG': { const s = [3, 4, 5].find(s => me.nades[NADE_KEYS[s - 3]] > 0 && s !== me.slot); if (s) setSlot(s, t); break; }
    case 'KeyQ': setSlot(me.lastSlot, t); break;
    case 'KeyR': if (flying()) flyTilt(); else startReload(t); break;
    case 'KeyV': if (me.veh && fly(myVeh())) { FLG.chase = !FLG.chase; me.vcam = 0; me.pitch = FLG.chase ? -0.1 : -0.26; } else quickKnife(t); break;
    case 'KeyF': useReward(t); break;
    case 'Digit7': if (me.emote) endEmote(); else if (!me.veh) startEmote(t); break;
    case 'KeyE': if (useVehKey(t)) break; if (mode === 'range' || mode === 'cqb') rangeStart(t); else if (mode === 'zombies') { const n = zNear(); if (n && n.k === 'box') send({ t: 'zbox' }); else zUseTick(t); } else if (mode === 'sd') bactStart(t); break;
    case 'KeyT': setSlot(6, t); break;
    case 'KeyX': if (me.veh && me.alive) switchSeat(t); break;
    case 'KeyB': if (mode === 'range' || mode === 'cqb') openLoadout('edit'); else if (mode === 'zombies' || mode === 'sd' || luft()) openShop(); break;
    case 'Tab': showSB = true; renderSB(); break;
    case 'Enter': openChat(); e.preventDefault(); break;
  }
});
window.addEventListener('keyup', e => { const c = kcode(e.code); keys.delete(c); if (c === 'KeyE') bactStop(); if (e.code === 'Tab') showSB = false; });
window.addEventListener('blur', () => { keys.clear(); mouseDown = false; showSB = false; });
// Strg+W (Ducken + Vorwärts) würde den Tab schließen: im Spiel vorher nachfragen,
// im Vollbild sperrt der Browser die Tastenkombination ganz (Keyboard Lock)
window.addEventListener('beforeunload', e => { if (joined && !leaving) { e.preventDefault(); e.returnValue = ''; } });
function toggleFull() {
  const d = document;
  if (d.fullscreenElement) { d.exitFullscreen && d.exitFullscreen(); return; }
  const el = d.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  Promise.resolve(req.call(el)).then(() => { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyT', 'KeyN', 'KeyQ']).catch(() => { }); }).catch(() => { });
}
$('fullbtn').addEventListener('click', toggleFull);
document.addEventListener('fullscreenchange', () => { const b = $('fullbtn'); if (b) b.textContent = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild'; if (!document.fullscreenElement && navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); });

function openChat() { chatOpen = true; keys.clear(); mouseDown = false; const c = $('chatin'); c.style.display = 'block'; c.value = ''; c.focus(); }
function closeChat() { chatOpen = false; const c = $('chatin'); c.style.display = 'none'; c.blur(); }
$('chatin').addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter') { const v = $('chatin').value.trim(); if (v) send({ t: 'chat', m: v }); closeChat(); }
  else if (e.code === 'Escape') closeChat();
});
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
function chatLine(who, txt) {
  const d = mk('div');
  if (who) mk('b', '', who + ': ', d);
  d.appendChild(document.createTextNode(txt));
  if (!who) d.style.color = '#9aa3ad';
  const log = $('chatlog'); log.appendChild(d);
  while (log.children.length > 7) log.removeChild(log.firstChild);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 12000);
}

// ================================================================= Menüs
function updateScreens() {
  const lob = joined && gameState === 'lobby' && !LO.open && !PK.open;
  $('lobby').classList.toggle('on', lob);
  if (lob) { renderLobby(); $('hud').style.display = 'none'; }
  else if (joined && !LO.open) $('hud').style.display = 'block';
  const p = joined && !lob && gameState !== 'lobby' && !locked && !LO.open && !PK.open && !SHOP.open && !dlgOpen() && !$('keys').classList.contains('on');
  $('pause').classList.toggle('on', p); if (p) refreshPause();
  touchVis();
}
function showMenu(err) { $('lobby').classList.remove('on'); $('hud').style.display = 'none'; $('pause').classList.remove('on'); $('menu').classList.add('on'); $('err').textContent = err || ''; if (document.exitPointerLock) document.exitPointerLock(); }
function startGame(how, extra) {
  const name = $('name').value.trim() || 'Spieler';
  store.set('name', name); $('err').textContent = '';
  Snd.init();
  if (connecting || (ws && ws.readyState <= 1)) return;
  if (!NETKIND) return;
  if (!how) how = NETKIND === 'server' ? 'server' : window.BF_OFFLINE ? 'local' : $('joincode').value.trim() ? 'join' : 'host';
  connect(name, how, extra || $('joincode').value);
}
$('name').value = store.get('name', '');
$('name').addEventListener('keydown', e => { if (e.code === 'Enter') startGame(); });
$('joincode').addEventListener('keydown', e => { if (e.code === 'Enter') startGame('join'); });
$('play').addEventListener('click', () => startGame('server'));
$('hostbtn').addEventListener('click', () => startGame('host'));
$('solobtn').addEventListener('click', () => startGame('local'));
$('joinbtn').addEventListener('click', () => startGame('join'));
$('rangebtn').addEventListener('click', () => startGame('range'));
$('rangebtn2').addEventListener('click', () => startGame('range'));
$('flugbtn').addEventListener('click', () => startGame('flug')); $('flugbtn2').addEventListener('click', () => startGame('flug'));
for (const id of ['luftbtn', 'luftbtn2']) $(id).addEventListener('click', () => startGame('luft'));
if ($('cqbbtn')) $('cqbbtn').addEventListener('click', () => openCqbDialog());
if ($('cqbbtn2')) $('cqbbtn2').addEventListener('click', () => openCqbDialog());
if ($('cqblevelbtn')) $('cqblevelbtn').addEventListener('click', () => openCqbDialog());
if ($('achbtn')) $('achbtn').addEventListener('click', () => openAchDialog());
if ($('achbtn2')) $('achbtn2').addEventListener('click', () => openAchDialog());
$('online2').addEventListener('click', () => {
  $('online2').disabled = true; $('invite2').textContent = 'Verbinde mit dem Online-Dienst …';
  Net.goOnline().then(code => { $('online2').disabled = false; refreshInvite(); chatLine(null, 'Dein Spiel ist online. Code: ' + code + ' – Link unten im Menü teilen.'); },
    err => { $('online2').disabled = false; refreshInvite(); $('invite2').textContent = err.message; });
});
Promise.race([Net.detect(), new Promise(r => setTimeout(() => r(false), 2500))]).then(srv => setupMenu(srv ? 'server' : 'p2p'));
$('resume').addEventListener('click', () => { Snd.init(); lockMouse(); });
$('pause').addEventListener('mousedown', e => { if (e.target === $('pause')) { Snd.init(); lockMouse(); } }); // Klick neben das Menü = weiterspielen
$('ctlmouse').addEventListener('click', () => setCtl('mouse', true));
$('ctltouch').addEventListener('click', () => setCtl('touch', true));
$('ctlsel').addEventListener('change', () => setCtl($('ctlsel').value, true));
$('editlo').addEventListener('click', () => openLoadout('edit'));
function copyLink(btn) {
  const l = Net.inviteLink() || location.origin + '/';
  const ok = () => { btn.textContent = 'Kopiert ✓'; setTimeout(() => btn.textContent = 'Kopieren', 1500); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(l).then(ok, () => { });
}
$('copy').addEventListener('click', () => copyLink($('copy'))); $('copy2').addEventListener('click', () => copyLink($('copy2')));
for (const k in MAPS) mk('option', '', MAPS[k].n, $('mapsel')).value = k;
for (const k in MODES) mk('option', '', MODES[k].n, $('modesel')).value = k;
$('sens').value = SET.sens; $('vol').value = SET.vol; $('fov').value = SET.fov; $('qual').value = SET.q; $('adsmode').value = SET.adsHold ? 'halten' : 'umschalten';
function refreshPause() {
  const lead = LB.host === myId;
  $('tolobby').style.display = lead && mode !== 'range' && mode !== 'cqb' ? '' : 'none';
  if ($('cqblevelbtn')) $('cqblevelbtn').style.display = mode === 'cqb' ? '' : 'none';
  setTxt('pausehint', mode === 'cqb' ? 'B = Loadout · E = Zeitlauf starten · Blendgranate (5) betäubt Schützen' : mode === 'range' ? 'B = Waffe wählen · E = Challenge' : roundMode() && gameState === 'play' && (me.alive || RDc.ph === 1) ? 'Die Runde läuft – „Weiterspielen“ oder ins Bild klicken!' : lead ? '' : 'Nur der Host kann zurück in die Lobby.');
  $('sensv').textContent = SET.sens.toFixed(2); $('volv').textContent = Math.round(SET.vol * 100) + '%'; $('fovv').textContent = SET.fov + '°';
  refreshSettings();
  $('botn').textContent = [...players.values()].filter(p => p.bot).length + '';
}
$('sens').addEventListener('input', e => { SET.sens = +e.target.value; store.set('sens', SET.sens); refreshPause(); });
$('fov').addEventListener('input', e => { SET.fov = +e.target.value; store.set('fov', SET.fov); refreshPause(); });
$('vol').addEventListener('input', e => { SET.vol = +e.target.value; store.set('vol', SET.vol); Snd.setVol(SET.vol); refreshPause(); });
$('qual').addEventListener('change', e => { SET.q = e.target.value; store.set('q', SET.q); setupShadow(); });
$('adsmode').addEventListener('change', e => { SET.adsHold = e.target.value === 'halten'; store.set('ads', e.target.value); me.adsWant = false; });
let leaving = false;
$('tolobby').addEventListener('click', () => send({ t: 'tolobby' }));
$('quit').addEventListener('click', () => { leaving = true; location.href = location.pathname; });
$('netbannerx').addEventListener('click', () => { leaving = true; RC.active = false; location.href = location.pathname + (Net.mode === 'join' && Net.code ? '?join=' + Net.code : ''); });
$('applycfg').addEventListener('click', () => send({ t: 'cfg', map: $('mapsel').value, mode: $('modesel').value }));
$('botadd').addEventListener('click', () => { send({ t: 'bot', n: 1 }); setTimeout(refreshPause, 250); });
$('botdel').addEventListener('click', () => { send({ t: 'bot', n: -1 }); setTimeout(refreshPause, 250); });
$('skill').addEventListener('change', e => send({ t: 'skill', n: +e.target.value }));

// ---------------------------------------------------------------- Loadout
function editKeys() { return mode === 'bogen' ? ['bow', 'sword'] : mode === 'gungame' || mode === 'zombies' || mode === 'sd' || mode === 'duel' ? LADDER.filter(k => k !== 'knife') : [LO.draft.p, LO.draft.s]; }
// ----------------------------------------------------------- Glückspaket
const css = c => 'rgb(' + c.map(v => Math.round(clamp(v, 0, 1) * 255)).join(',') + ')';
function finishCss(F) {
  const c = css(F.c), c2 = css(F.c2), c3 = css(F.c.map((v, i) => (v + F.c2[i]) / 2));
  switch (F.m) {
    case 17: return 'radial-gradient(circle at 22% 30%, ' + c2 + ' 0 17%, transparent 18%), radial-gradient(circle at 72% 62%, ' + c2 + ' 0 21%, transparent 22%), radial-gradient(circle at 45% 82%, ' + c3 + ' 0 15%, transparent 16%), radial-gradient(circle at 85% 15%, ' + c3 + ' 0 14%, transparent 15%), ' + c;
    case 23: return 'linear-gradient(90deg, #333 0 22%, ' + c + ' 22% 30%, ' + c2 + ' 30% 92%, ' + c + ' 92%)';
    case 18: return 'repeating-linear-gradient(118deg, ' + c + ' 0 9px, ' + c2 + ' 9px 15px)';
    case 19: return 'linear-gradient(135deg, ' + c2 + ', ' + c + ' 38%, #fffc 50%, ' + c + ' 62%, ' + c2 + ')';
    case 20: return 'linear-gradient(100deg, ' + c + ', ' + c2 + ')';
    case 21: return 'repeating-conic-gradient(' + c + ' 0 25%, ' + c2 + ' 0 50%) 0 0 / 8px 8px';
    default: return 'radial-gradient(1px 1px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 60%, #fff, transparent), radial-gradient(1.5px 1.5px at 40% 75%, #fff, transparent), radial-gradient(circle at 60% 40%, ' + c2 + ', ' + c + ' 70%)';
  }
}
function skinCard(id, parent) {
  const inf = S.skinInfo(id), d = mk('div', 'pcard', '', parent);
  d.style.setProperty('--rc', inf.rarity.c);
  mk('div', 'sw', '', d).style.background = finishCss(inf.F);
  mk('b', '', WEAPONS[inf.w].short, d); mk('small', '', inf.F.n, d);
  return d;
}
function openPack() {
  if (!PK.reel.length) return;
  PK.open = true; PK.phase = 'ready'; PK.lastIdx = -1;
  releaseMouse(); closeChat(); if (LO.open) closeLoadout();
  $('hud').style.display = 'none'; $('pause').classList.remove('on');
  const reel = $('reel'); reel.textContent = ''; reel.style.transform = 'translateX(0px)';
  for (const id of PK.reel) skinCard(id, reel);
  $('pkresult').textContent = ''; $('pkresult').style.color = '';
  $('pksub').textContent = 'Glückwunsch zum Sieg! Darin steckt ein zufälliger Waffen-Skin.';
  $('pkopen').style.display = ''; $('pkequip').style.display = 'none'; $('pkclose').style.display = 'none';
  $('pack').classList.add('on');
  Snd.pack();
}
function startSpin() {
  if (PK.phase !== 'ready') return;
  Snd.init();
  PK.phase = 'spin'; PK.t0 = now(); PK.lastIdx = -1;
  const wrapW = $('reelwrap').clientWidth, cw = 138;
  PK.dist = PK.win * cw + 66 - wrapW / 2 + rnd(-52, 52);
  $('pkopen').style.display = 'none'; $('pksub').textContent = 'Viel Glück …';
}
function packTick(t) {
  if (PK.phase !== 'spin') return;
  const k = clamp((t - PK.t0) / PK.dur, 0, 1), e = 1 - Math.pow(1 - k, 4), x = PK.dist * e;
  $('reel').style.transform = 'translateX(' + (-x).toFixed(1) + 'px)';
  const idx = Math.floor((x + $('reelwrap').clientWidth / 2) / 138);
  if (idx !== PK.lastIdx) { PK.lastIdx = idx; Snd.tick(); }
  if (k >= 1) {
    PK.phase = 'done'; PK.doneAt = t;
    const inf = S.skinInfo(PK.item);
    invAdd(PK.item);
    const cards = $('reel').children; if (cards[PK.win]) cards[PK.win].classList.add('won');
    $('pkresult').textContent = inf.name; $('pkresult').style.color = inf.rarity.c;
    $('pksub').textContent = inf.rarity.n + ' · neu in deinem Inventar (' + invCount(PK.item) + '×)';
    $('pkequip').style.display = ''; $('pkequip').textContent = 'Ausrüsten'; $('pkclose').style.display = '';
    Snd.reveal(inf.r);
  }
}
function closePack() {
  PK.open = false; PK.phase = 'closed';
  $('pack').classList.remove('on');
  if (joined) $('hud').style.display = 'block';
  if (joined && me.alive) lockMouse(); else updateScreens();
}
$('pkopen').addEventListener('click', startSpin);
$('pkclose').addEventListener('click', closePack);
$('pkequip').addEventListener('click', () => {
  const inf = S.skinInfo(PK.item); if (!inf) return;
  savedLo.skin[inf.w] = inf.f; store.set('lo', JSON.stringify(savedLo)); send({ t: 'lo', lo: savedLo });
  $('pkequip').textContent = 'Ausgerüstet ✓ (ab nächstem Spawn)';
});
function openLoadout(m) {
  if (m === 'spawn' && gameState === 'lobby') return;
  LO.open = true; LO.mode = m; LO.draft = S.sanitizeLoadout(JSON.parse(JSON.stringify(savedLo)));
  const k = mode === 'bogen' ? 'bow' : mode === 'gungame' ? LADDER[Math.min(me.lvl, LADDER.length - 2)] : mode === 'zombies' || mode === 'sd' || mode === 'duel' ? (me.lo && me.lo.zp) || 'pistol' : LO.draft.p;
  LO.edit = k;
  releaseMouse(); closeChat();
  $('pause').classList.remove('on');
  $('loadout').classList.add('on'); $('lopreview').style.display = 'block'; $('hud').style.display = 'none';
  $('spawn').textContent = m === 'spawn' ? 'Spawnen' : 'Speichern'; $('lorole').style.display = luft() && gameState === 'play' ? '' : 'none';
  renderLoadout();
}
function closeLoadout() { LO.open = false; $('loadout').classList.remove('on'); $('lopreview').style.display = 'none'; if (joined) $('hud').style.display = 'block'; }
function confirmLoadout() {
  savedLo = S.sanitizeLoadout(LO.draft); store.set('lo', JSON.stringify(savedLo));
  send({ t: 'lo', lo: savedLo });
  const spawnMode = LO.mode === 'spawn';
  closeLoadout();
  if ((mode === 'range' || mode === 'cqb') && !spawnMode && me.alive) { // Schießstand / Häuserkampf: neue Waffen sofort in der Hand
    me.lo = S.sanitizeLoadout(savedLo);
    for (const sl of [0, 1]) { const k = curKey(sl); me.ammo[sl] = k ? stOf(k).mag : 0; }
    toolFill();
    me.reload = null; me.slot = 0; me.switchT = now(); Snd.init(); lockMouse(); return;
  }
  if (spawnMode) { send({ t: 'ready' }); Snd.init(); lockMouse(); }
  else updateScreens();
}
$('spawn').addEventListener('click', confirmLoadout);
$('loall').addEventListener('click', () => {
  const src = LO.draft.att[LO.edit]; if (!src) return;
  for (const k in LO.draft.att) { const c = S.compat(k); for (const s of S.ATT_SLOTS) if (c[s].indexOf(src[s]) >= 0) LO.draft.att[k][s] = src[s]; }
  renderLoadout();
  $('loall').textContent = 'Übernommen ✓'; setTimeout(() => $('loall').textContent = 'Aufsätze auf alle Waffen', 1200);
});
function weaponCard(parent, k, sel, onClick) {
  const w = WEAPONS[k], b = mk('button', 'wcard' + (sel ? ' sel' : ''), '', parent);
  mk('b', '', w.name, b); mk('small', '', S.CLASS_NAME[w.cls] + ' · ' + w.dmg + (w.pellets > 1 ? '×' + w.pellets : '') + ' Schaden', b);
  b.addEventListener('click', onClick);
}
function statBars(parent, k, a) {
  const w = WEAPONS[k], base = S.stats(k, {}), st = S.stats(k, a), grid = mk('div', 'bars', '', parent);
  const rows = [
    ['Schaden', (w.dmg * w.pellets) / 130, (w.dmg * w.pellets) / 130, w.dmg * w.pellets + ''],
    ['Feuerrate', w.rpm / 900, w.rpm / 900, w.rpm + '/min'],
    ['Reichweite', w.fe * base.range / 150, w.fe * st.range / 150, Math.round(w.fe * st.range) + ' m'],
    ['Kontrolle', 1 - w.kick * base.recoil / 0.065, 1 - w.kick * st.recoil / 0.065, Math.round((1 - st.recoil) * 100) ? Math.round((1 - st.recoil) * 100) + ' %' : '–'],
    ['Zielzeit', 1 - base.ads / 0.55, 1 - st.ads / 0.55, Math.round(st.ads * 1000) + ' ms'],
    ['Nachladen', 1 - base.reload / 5, 1 - st.reload / 5, st.reload.toFixed(1) + ' s'],
    ['Magazin', base.mag / 120, st.mag / 120, st.mag + '']
  ];
  for (const r of rows) {
    mk('span', '', r[0], grid);
    const bar = mk('div', 'bar', '', grid);
    mk('u', '', '', bar).style.width = clamp(r[1], 0.03, 1) * 100 + '%';
    const i = mk('i', '', '', bar); i.style.width = clamp(r[2], 0.03, 1) * 100 + '%';
    if (r[2] > r[1] + 0.005) i.style.background = 'var(--green)'; else if (r[2] < r[1] - 0.005) i.style.background = 'var(--red)';
    mk('span', 'mono', r[3], grid);
  }
}
function renderLoadout() {
  const d = LO.draft, body = $('lobody'); body.textContent = '';
  $('losub').textContent = MODES[mode].n + ' · ' + MAPS[mapId].n + (LO.mode === 'edit' ? ' · gilt ab dem nächsten Spawn' : '');
  if (mode === 'bogen') { mk('h3', '', 'Bogenschützen', body); mk('p', 'dim', 'Alle tragen den Jagdbogen (Primär) und das Langschwert (Sekundär) – sonst nichts. Bogen spannen (Linksklick halten) legt ihn an, Rechtsklick zoomt zusätzlich. Taste V wechselt schnell zwischen Bogen und Schwert.', body); }
  else if (mode !== 'gungame' && mode !== 'zombies' && mode !== 'sd' && mode !== 'duel') {
    mk('h3', '', 'Primärwaffe', body);
    const c1 = mk('div', 'cards', '', body);
    for (const k of S.PRIMARY) weaponCard(c1, k, d.p === k, () => { d.p = k; LO.edit = k; renderLoadout(); });
    mk('h3', '', 'Sekundärwaffe', body);
    const c2 = mk('div', 'cards', '', body);
    for (const k of S.SECONDARY) weaponCard(c2, k, d.s === k, () => { d.s = k; LO.edit = k; renderLoadout(); });
  } else mk('div', 'sub', mode === 'zombies' ? 'Zombies: Waffen kaufst du im Spiel mit Coins (Taste B). Rüste hier schon die Aufsätze für jede Waffe aus.' : mode === 'sd' ? 'Suchen & Zerstören: Waffen und Werkzeug kaufst du zu Rundenbeginn mit Geld (Taste ' + keyName('KeyB') + '). Rüste hier die Aufsätze für jede Waffe aus.' : mode === 'duel' ? 'Duell: Jede Runde bekommen alle dieselbe Zufallswaffe. Rüste hier die Aufsätze für jede Waffe aus.' : 'Gun Game: Deine Stufe bestimmt die Waffe. Rüste hier die Aufsätze für jede Stufe aus.', body);
  if (mode !== 'gungame' && mode !== 'bogen' && mode !== 'sd' && mode !== 'duel') { // Werkzeug-Slot
    mk('h3', '', 'Werkzeug (Taste T)', body);
    const c3 = mk('div', 'cards', '', body);
    for (const k of S.TOOL_KEYS) {
      const T = S.TOOLS[k], b = mk('button', 'wcard' + (d.t === k ? ' sel' : ''), '', c3);
      mk('b', '', T.n, b); mk('small', '', T.count + (k === 'rpg' ? ' Raketen' : '×') + ' · ' + T.d, b);
      b.addEventListener('click', () => { d.t = k; renderLoadout(); });
    }
  }
  const ks = editKeys(); if (ks.indexOf(LO.edit) < 0 && LO.edit !== 'knife') LO.edit = ks[0];
  mk('h3', '', 'Aufsätze', body);
  const chips = mk('div', 'chips', '', body);
  for (const k of ks.concat(ks.indexOf('knife') < 0 ? ['knife'] : [])) mk('button', LO.edit === k ? 'sel' : '', WEAPONS[k].short, chips).addEventListener('click', () => { LO.edit = k; renderLoadout(); });
  const k = LO.edit, c = S.compat(k), a = d.att[k] || {};
  if (c) for (const slot of S.ATT_SLOTS) {
    const row = mk('div', 'attrow', '', body); mk('span', '', S.ATT_SLOT_NAME[slot], row);
    const right = mk('div', '', '', row), opts = mk('div', 'opts', '', right);
    for (const o of c[slot]) mk('button', 'opt' + (a[slot] === o ? ' sel' : ''), ATT[slot][o].n, opts).addEventListener('click', () => { a[slot] = o; renderLoadout(); });
    mk('div', 'attdesc', ATT[slot][a[slot]].d, right);
  }
  {
    const row = mk('div', 'attrow', '', body); mk('span', '', 'Skin', row);
    const right = mk('div', '', '', row), opts = mk('div', 'opts', '', right);
    const owned = [...new Set(inv.filter(id => id.startsWith(k + ':')).concat(Object.keys(S.FINISHES).filter(f => S.FINISHES[f].free && S.FINISHES[f].only.includes(k)).map(f => k + ':' + f)))];
    const cur = d.skin[k];
    mk('button', 'opt' + (!cur ? ' sel' : ''), 'Standard', opts).addEventListener('click', () => { delete d.skin[k]; renderLoadout(); });
    for (const id of owned) {
      const inf = S.skinInfo(id), n = inf.F.free ? 0 : invCount(id);
      const b = mk('button', 'opt skinopt' + (cur === inf.f ? ' sel' : ''), '', opts);
      mk('i', 'sw', '', b).style.background = finishCss(inf.F);
      b.appendChild(document.createTextNode(inf.F.n + (n > 1 ? ' ×' + n : '')));
      b.style.borderBottomColor = inf.rarity.c;
      b.addEventListener('click', () => { d.skin[k] = inf.f; renderLoadout(); });
    }
    mk('div', 'attdesc', cur ? S.FINISHES[cur].n + ' · ' + S.RARITY[S.FINISHES[cur].r].n : owned.length ? '' : 'Noch keine Skins für diese Waffe – gewinne eine Runde für ein Glückspaket!', right);
  }
  mk('h3', '', 'Werte: ' + WEAPONS[k].name, body);
  if (c) statBars(body, k, a);
  $('lpname').textContent = WEAPONS[k].name + (d.skin[k] ? ' | ' + S.FINISHES[d.skin[k]].n : '');
  $('lpatt').textContent = !c ? '' : S.ATT_SLOTS.map(s => ATT[s][a[s]].n).filter((n, i) => i === 0 || (n !== 'Keine' && n !== 'Keiner' && n !== 'Standard')).join(' · ');
}

// =================================================================== HUD
function announce(big, small, dur) {
  const el = $('msg'); el.textContent = big;
  if (small) mk('small', '', small, el);
  el.style.opacity = 1; fx.msgUntil = now() + (dur || 2);
}
function feed(k, v, w, hs, mine) {
  const d = mk('div', mine ? 'me' : '');
  const a = mk('span', '', k && k !== v ? k.name : '', d); if (k) a.style.color = k.css;
  mk('span', 'w', '[' + (w === 'zombie' ? 'Zombie' : w === 'zbomb' ? 'Explodierer' : w === 'he' ? 'HE' : w === 'quad' ? 'Überfahren' : w === 'veh' ? 'Fahrzeug' : w === 'mine' ? 'Mine' : w === 'claymore' ? 'Claymore' : w === 'bomb' ? 'Bombe' : w === 'molotov' ? 'Molotow' : (WEAPONS[w] ? WEAPONS[w].short : S.STREAK_BY[w] ? S.STREAK_BY[w].short : w)) + ']', d);
  if (hs) mk('span', 'hs', 'KOPF', d);
  const b = mk('span', '', v ? v.name : '?', d); if (v) b.style.color = v.css;
  const f = $('feed'); f.appendChild(d);
  while (f.children.length > 6) f.removeChild(f.firstChild);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 6000);
}
// Punkt, auf dem man gerade steht (Index oder -1)
function cpHere() {
  if (!me.alive) return -1;
  for (let i = 0; i < MAP.points.length; i++) { const P = MAP.points[i]; if (Math.hypot(me.p[0] - P[0], me.p[2] - P[2]) < P[3] && Math.abs(me.p[1] - P[1]) < 3) return i; }
  return -1;
}
function cpHud(myTeam) {
  setTxt('cpa', String(CP.score[0])); setTxt('cpb', String(CP.score[1]));
  const multi = MAP.points.length > 1, here = cpHere(), i = multi ? here : 0, c = cpPt(Math.max(0, i));
  const nm = multi && i >= 0 ? MAP.points[i][5] + ' – ' + MAP.points[i][4] + ': ' : '';
  let st;
  if (multi && i < 0) { const own = [0, 0]; CP.pts.forEach(q => { if (q.owner >= 0) own[q.owner]++; }); st = 'Blau hält ' + own[0] + ' · Rot hält ' + own[1] + ' Punkte'; }
  else st = nm + (c.n[0] > 0 && c.n[1] > 0 ? 'Umkämpft!' : c.cap >= 0 && c.prog > 0 ? TEAMS[c.cap].n + ' erobert … ' + Math.round(c.prog * 100) + ' %' : c.owner < 0 ? 'neutral' : 'Team ' + TEAMS[c.owner].n);
  setTxt('cpst', st);
  const f = $('cpfill'), col = c.cap >= 0 ? TEAMS[c.cap].css : c.owner >= 0 ? TEAMS[c.owner].css : '#888';
  const w = multi && i < 0 ? 0 : (c.cap >= 0 ? c.prog : c.owner >= 0 ? 1 : 0) * 100;
  if (hc.cpw !== w + col) { hc.cpw = w + col; f.style.width = w + '%'; f.style.background = col; }
  // Kürzel aller Punkte in Besitzerfarbe (nur bei mehreren Punkten)
  const key = multi ? CP.pts.map(q => q.owner + ':' + q.cap + ':' + Math.round(q.prog * 10)).join(',') + '|' + here : '';
  if (hc.cppts !== key) {
    hc.cppts = key; const el = $('cppts'); el.textContent = ''; el.style.display = multi ? 'flex' : 'none';
    if (multi) MAP.points.forEach((P, k) => {
      const q = cpPt(k), d = mk('span', k === here ? 'on' : '', P[5], el);
      d.style.background = q.owner >= 0 ? TEAMS[q.owner].css : 'rgba(255,255,255,.18)';
      if (q.cap >= 0 && q.prog > 0) d.style.boxShadow = 'inset 0 -' + Math.round(q.prog * 22) + 'px 0 ' + TEAMS[q.cap].css;
      d.title = P[4];
    });
  }
  void myTeam;
}
// Bildschirm-Markierungen über den Punkten (Kürzel + Entfernung)
function cpMarks(vp) {
  const el = $('cpmarks'); if (MAP.flug && joined && gameState === 'play' && me.alive) { el.style.display = 'block'; flugMarks(vp, el); return; }
  const show = teamMode() && MAP.points.length > 1 && gameState === 'play' && joined;
  el.style.display = show ? 'block' : 'none'; if (!show) return;
  while (el.children.length < MAP.points.length) mk('div', 'cpm', '', el);
  MAP.points.forEach((P, i) => {
    const d = el.children[i], x = P[0], y = P[1] + 4, z = P[2];
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (cw < 0.1) { d.style.display = 'none'; return; }
    const sx = (cx / cw * 0.5 + 0.5) * innerWidth, sy = (1 - (cy / cw * 0.5 + 0.5)) * innerHeight;
    if (sx < -40 || sx > innerWidth + 40 || sy < -40 || sy > innerHeight + 40) { d.style.display = 'none'; return; }
    const q = cpPt(i), dist = Math.round(Math.hypot(x - cam.p[0], z - cam.p[2]));
    d.style.display = 'block'; d.style.left = sx + 'px'; d.style.top = sy + 'px';
    const txt = P[5] + (dist > 12 ? '  ' + dist + ' m' : '');
    if (d.textContent !== txt) d.textContent = txt;
    const col = q.n[0] > 0 && q.n[1] > 0 ? '#ffd36b' : q.owner >= 0 ? TEAMS[q.owner].css : '#ddd';
    if (d.style.color !== col) d.style.borderColor = d.style.color = col;
  });
}
// ========================================================== Schießstand & Häuserkampf (CQB)
// Schießstand: feste Scheiben, 45-s-Challenge sowie Ostbereich (Parkour & Übungshaus).
// Häuserkampf: 4 eigenständige Gebäude-Levels (Leicht bis Experte) mit beweglichen, gepanzerten, zeitbegrenzten und zurückschießenden Zielen.
const RG = {
  st: 'idle', t0: 0, end: 0, score: 0, shots: 0, hits: 0, best: +store.get('rangeBest', 0) || 0, tg: [], next: 0, fixed: [],
  pk: { st: 'idle', t0: 0, time: 0, best: +store.get('parkourBest', 0) || 0, tg: [], zones: new Set(), hits: 0, total: 0, hs: 0, civ: 0, shots: 0, hitsTaken: 0 }
};
function courseSpec() { return mode === 'cqb' ? MAP.cqb : (MAP.range && MAP.range.course); }
function cqbLevel() { return mode === 'cqb' ? S.CQB_LEVELS.find(l => l.id === mapId) || null : null; }
function cqbBest(id) { return +store.get('cqbBest_' + id, 0) || 0; }
function cqbMedal(id) { return store.get('cqbMed_' + id, '') || ''; }
const MEDAL_RANK = { '': 0, bronze: 1, silver: 2, gold: 3 };
const MEDAL_LABEL = { gold: '🥇 Gold', silver: '🥈 Silber', bronze: '🥉 Bronze', '': '' };
function courseMakeTargets(up0) {
  const cs = courseSpec();
  return cs ? cs.targets.map((o, i) => ({
    id: i, x: o.x, y: o.y, z: o.z, bx: o.x, bz: o.z, yaw: o.yaw, zone: o.zone, kind: o.kind,
    move: o.move || null, armor: !!o.armor, hp: o.armor ? 2 : 1, maxHp: o.armor ? 2 : 1,
    ttl: o.ttl || 0, shooter: !!o.shooter, charge: 0, fireCd: 0, stunUntil: 0, muzzleT: -9,
    act: up0 ? 1 : 0, up: up0 ? 1 : 0, upT: 0, hitT: 0, expired: 0, expT: 0
  })) : [];
}
function rangeReset() {
  RG.st = 'idle'; RG.tg = []; RG.score = 0; RG.shots = 0; RG.hits = 0;
  RG.fixed = MAP.range ? MAP.range.targets.map(([x, z]) => { const d = MAP.range.line - z; return { x, y: 1.45, z, r: d > 40 ? 0.75 : d > 20 ? 0.55 : 0.42, fixed: true, d }; }) : [];
  const pk = RG.pk;
  pk.st = 'idle'; pk.t0 = 0; pk.time = 0; pk.zones = new Set(); pk.hits = 0; pk.hs = 0; pk.civ = 0; pk.shots = 0; pk.hitsTaken = 0; pk.wp = 0;
  pk.best = mode === 'cqb' ? cqbBest(mapId) : (+store.get('parkourBest', 0) || 0);
  pk.tg = courseMakeTargets(true);
  pk.total = pk.tg.filter(g => g.kind === 'hostile').length;
}
function courseStart(t) {
  const cs = courseSpec(); if (!cs) return;
  RG.st = 'idle'; RG.tg = [];
  const pk = RG.pk;
  pk.st = 'count'; pk.t0 = t; pk.time = 0; pk.zones = new Set(); pk.hits = 0; pk.hs = 0; pk.civ = 0; pk.shots = 0; pk.hitsTaken = 0; pk.wp = 0;
  pk.best = mode === 'cqb' ? cqbBest(mapId) : (+store.get('parkourBest', 0) || 0);
  pk.tg = courseMakeTargets(false);
  pk.total = pk.tg.filter(g => g.kind === 'hostile').length;
  // Sauber an der Startlinie aufstellen, nach vorne blicken, Magazin & Ausrüstung voll
  me.p = cs.start.slice(); me.visY = cs.start[1]; me.v = [0, 0, 0]; me.yaw = cs.startYaw || 0; me.pitch = 0; me.slide = false; me.reload = null; me.hp = 100; me.flashUntil = 0;
  const k0 = curKey(0), k1 = curKey(1);
  if (k0 && !WEAPONS[k0].melee) me.ammo[0] = stOf(k0).mag;
  if (k1 && !WEAPONS[k1].melee) me.ammo[1] = stOf(k1).mag;
  if (mode === 'cqb') {
    me.nades = { he: 2, flash: 2, smoke: 1 };
    toolFill();
    send({ t: 'cqbrefill' });
    const lv = cqbLevel();
    announce(lv ? 'Level ' + lv.num + ': ' + lv.n : 'Häuserkampf bereit!', (lv ? lv.diffN + ' · Gold unter ' + lv.par.gold + ' s · ' : '') + 'Rot = treffen, Blau = Zivilist!', 1.8);
  } else {
    announce('Parcours bereit!', 'Hüpf-Parkour & Übungshaus · Rot = treffen, Blau = nicht schießen!', 1.6);
  }
}
function courseActivateZone(z, t) {
  const pk = RG.pk; if (pk.zones.has(z)) return;
  pk.zones.add(z);
  let popped = null;
  for (const g of pk.tg) if (g.zone === z && !g.act) { g.act = 1; g.upT = t; g.fireCd = t + 0.6; popped = g; }
  if (popped) Snd.tink([popped.x, popped.y + 1, popped.z]);
}
function rangeStart(t) {
  if ((mode !== 'range' && mode !== 'cqb') || !me.alive) return;
  if (mode === 'cqb') { courseStart(t); return; }
  if (me.p[0] >= 13.5 && MAP.range && MAP.range.course) { courseStart(t); return; }
  if (RG.st === 'count' || RG.st === 'run') return;
  // Klassische 45-s-Challenge auf den Schießbahnen; Parcours zurück ins freie Training
  if (RG.pk.st !== 'idle') { RG.pk.st = 'idle'; RG.pk.tg = courseMakeTargets(true); }
  RG.st = 'count'; RG.t0 = t; RG.tg = []; RG.score = 0; RG.shots = 0; RG.hits = 0;
  announce('Bereit?', 'Triff so viele Scheiben wie möglich – je weiter und je mittiger, desto mehr Punkte', 3);
}
function rangeSpawn(t) {
  const L = MAP.range.line, d = 8 + Math.random() * 40, z = L - d, r = d > 30 ? 0.62 : d > 16 ? 0.5 : 0.4;
  if (Math.random() < 0.6) { // fährt quer über die Bahn
    const dir = Math.random() < 0.5 ? 1 : -1, v = (1.6 + Math.random() * 2.6) * (0.7 + d / 45);
    RG.tg.push({ kind: 'slide', x: -12.3 * dir, x0: -12.3 * dir, vx: v * dir, y: 0.9 + Math.random() * 1.1, z, r, t0: t, d });
  } else { // klappt hoch, bleibt kurz stehen
    RG.tg.push({ kind: 'pop', x: -10 + Math.random() * 20, y: 1.35, z, r, t0: t, life: 1.5 + Math.random() * 0.8, d });
  }
}
function cqbBoom(kind, p, t) {
  if (mode !== 'cqb') return;
  const pk = RG.pk;
  const bp = [p[0], p[1] + 0.35, p[2]];
  if (kind === 'he') {
    for (const g of pk.tg) {
      if (g.hitT || g.expired || g.up < 0.5) continue;
      const d = Math.hypot(g.x - p[0], (g.y + 0.8) - p[1], g.z - p[2]);
      if (d < 6.5 && S.losClear(bp, [g.x, g.y + 0.9, g.z])) rangeHit({ g, course: true, hs: false, blast: true }, t);
    }
  } else if (kind === 'flash') {
    let n = 0;
    for (const g of pk.tg) {
      if (!g.shooter || g.hitT || g.expired || g.up < 0.5) continue;
      const d = Math.hypot(g.x - p[0], (g.y + 1) - p[1], g.z - p[2]);
      if (d < 10.5 && S.losClear(bp, [g.x, g.y + 1.05, g.z])) { g.stunUntil = t + 3.8; g.charge = 0; n++; }
    }
    if (n > 0) { $('dmgnum').textContent = n + (n === 1 ? ' Schütze geblendet!' : ' Schützen geblendet!'); fx.dmgNum = 1; }
  }
}
function rangeTick(t, dt) {
  if (mode !== 'range' && mode !== 'cqb') return;
  if (mode === 'range') {
    if (RG.st === 'count' && t >= RG.t0 + 3) { RG.st = 'run'; RG.t0 = t; RG.end = t + 45; RG.next = t + 0.3; Snd.level(); announce('Los!', '', 0.8); }
    if (RG.st === 'run') {
      if (t >= RG.next && RG.tg.filter(g => !g.hitT).length < 5) { rangeSpawn(t); RG.next = t + 0.55 + Math.random() * 0.6; }
      if (t >= RG.end) {
        RG.st = 'done'; RG.tg = [];
        const acc = RG.shots ? Math.round(RG.hits / RG.shots * 100) : 0, rec = RG.score > RG.best;
        if (rec) { RG.best = RG.score; store.set('rangeBest', RG.best); }
        achMax('rangeBest', RG.score);
        announce(rec ? 'Neuer Rekord!' : 'Zeit um!', RG.score + ' Punkte · ' + RG.hits + ' Treffer · ' + acc + ' % Genauigkeit  ·  E = nochmal', 5);
        if (rec) Snd.win(); else Snd.level();
      }
    }
    for (const g of RG.tg) {
      if (g.hitT) continue;
      if (g.kind === 'slide') g.x = g.x0 + g.vx * (t - g.t0);
      else { const a = t - g.t0; g.up = a < 0.18 ? a / 0.18 : a > g.life ? Math.max(0, 1 - (a - g.life) / 0.18) : 1; }
    }
    RG.tg = RG.tg.filter(g => (g.hitT ? t - g.hitT < 0.6 : g.kind === 'slide' ? Math.abs(g.x) < 12.6 : t - g.t0 < g.life + 0.2));
  }
  // ---- Parkour & Häuserkampf (CQB)
  const cs = courseSpec(), pk = RG.pk;
  if (!cs) return;
  if (pk.st === 'count') {
    me.p = cs.start.slice(); me.visY = cs.start[1]; me.v = [0, 0, 0];
    if (t >= pk.t0 + 1.5) {
      pk.st = 'run'; pk.t0 = t; courseActivateZone(0, t); Snd.level();
      announce('Los!', mode === 'cqb' ? 'Räume das Gebäude und erreiche das grüne Ziel!' : 'Ab über den Parkour ins Übungshaus!', 1.2);
    }
  }
  if (pk.st === 'run') {
    pk.time = t - pk.t0;
    const x = me.p[0], y = me.p[1], z = me.p[2];
    // Geführte Route: nächster Wegpunkt (auch wenn einer übersprungen wurde)
    if (Array.isArray(cs.route)) {
      for (let k = cs.route.length - 1; k >= (pk.wp || 0); k--) {
        const w = cs.route[k];
        if (Math.hypot(x - w[0], z - w[2]) < 1.5 && Math.abs(y - w[1]) < 1.7) { pk.wp = k + 1; break; }
      }
    }
    if (Array.isArray(cs.zones)) {
      for (const Z of cs.zones) {
        if (x >= Z.x0 && x <= Z.x1 && z >= Z.z0 && z <= Z.z1 && y >= Z.y0 && y <= Z.y1) courseActivateZone(Z.id, t);
      }
    } else {
      if (x > 14 && z < -3.5) courseActivateZone(1, t);
      if (x > 25.0 && z < -6.0) courseActivateZone(2, t);
      if (x < 27.0 && z < -13.6) courseActivateZone(3, t);
      if (z < -23.0) courseActivateZone(4, t);
    }
    const yOk = !cs.finish || Math.abs(y - cs.finish[1]) < 2.3;
    if (yOk && Math.hypot(x - cs.finish[0], z - cs.finish[2]) < cs.finishR) {
      const miss = pk.total - pk.hits, pen = miss * 3 + pk.civ * 3 + (pk.hitsTaken || 0) * 2 - pk.hs * 0.5;
      const fin = Math.max(1, Math.round((pk.time + pen) * 10) / 10);
      const rec = !pk.best || fin < pk.best;
      pk.st = 'done'; pk.time = fin;
      if (mode === 'cqb') {
        const lv = cqbLevel();
        if (rec) { pk.best = fin; store.set('cqbBest_' + cs.id, fin); }
        let med = '';
        if (lv) {
          if (fin <= lv.par.gold) med = 'gold';
          else if (fin <= lv.par.silver) med = 'silver';
          else if (fin <= lv.par.bronze) med = 'bronze';
          const prevMed = cqbMedal(lv.id);
          if (MEDAL_RANK[med] > MEDAL_RANK[prevMed]) store.set('cqbMed_' + lv.id, med);
          achMax(lv.id, 1);
          if (miss === 0 && pk.civ === 0) achMax('cqbClean', 1);
          if (med === 'gold') achMax('cqbGold', 1);
          const goldCount = S.CQB_LEVELS.filter(l => cqbMedal(l.id) === 'gold').length;
          achMax('cqbGoldSet', goldCount);
        }
        const partsTxt = [fin.toFixed(1) + ' s', pk.hits + '/' + pk.total + ' Ziele'];
        if (med) partsTxt.unshift(MEDAL_LABEL[med]);
        if (pk.hs) partsTxt.push(pk.hs + ' Kopftreffer (−' + (pk.hs * 0.5).toFixed(1) + ' s)');
        if (miss) partsTxt.push(miss + ' verpasst (+' + (miss * 3) + ' s)');
        if (pk.civ) partsTxt.push(pk.civ + ' Zivilist (+' + (pk.civ * 3) + ' s)');
        if (pk.hitsTaken) partsTxt.push(pk.hitsTaken + '× getroffen (+' + (pk.hitsTaken * 2) + ' s)');
        partsTxt.push('E = nochmal · Esc = Level wechseln');
        announce(rec ? 'Neuer Rekord!' : (lv ? lv.n + ' geschafft!' : 'Einsatz geschafft!'), partsTxt.join(' · '), 6.5);
        if (med === 'gold' || rec || (miss === 0 && pk.civ === 0)) Snd.win(); else Snd.level();
      } else {
        if (rec) { pk.best = fin; store.set('parkourBest', fin); }
        const partsTxt = [fin.toFixed(1) + ' s', pk.hits + '/' + pk.total + ' Ziele'];
        if (pk.hs) partsTxt.push(pk.hs + ' Kopftreffer (−' + (pk.hs * 0.5).toFixed(1) + ' s)');
        if (miss) partsTxt.push(miss + ' verpasst (+' + (miss * 3) + ' s)');
        if (pk.civ) partsTxt.push(pk.civ + ' Zivilist (+' + (pk.civ * 3) + ' s)');
        partsTxt.push('E = nochmal');
        announce(rec ? 'Neuer Parcours-Rekord!' : 'Parcours geschafft!', partsTxt.join(' · '), 6);
        if (rec || (miss === 0 && pk.civ === 0)) Snd.win(); else Snd.level();
      }
    }
  }
  const eye = eyePos();
  for (const g of pk.tg) {
    if (g.act && !g.expired && g.up < 1) g.up = Math.min(1, (t - g.upT) / 0.16);
    if (g.move && g.act && !g.hitT && !g.expired) {
      const off = Math.sin(t * g.move.spd + (g.move.ph || 0)) * g.move.amp;
      if (g.move.ax === 'x') g.x = g.bx + off; else g.z = g.bz + off;
    }
    if (g.ttl && pk.st === 'run' && g.act && !g.hitT && !g.expired && t - g.upT > g.ttl) {
      g.expired = 1; g.expT = t;
    }
    // Aktive Gegenfeuer-Ziele (Level 4 Experte): laden auf bei Sichtlinie, Blendgranate betäubt sie
    if (g.shooter && pk.st === 'run' && g.act && !g.hitT && !g.expired && g.up >= 0.95 && me.alive) {
      if (t < g.stunUntil) {
        g.charge = 0;
      } else {
        const gp = [g.x, g.y + 1.12, g.z], dd = Math.hypot(eye[0] - gp[0], eye[1] - gp[1], eye[2] - gp[2]);
        if (dd < 24 && t >= g.fireCd && S.losClear(gp, eye) && !inSmoke(gp, eye, t)) {
          g.charge = Math.min(1, g.charge + dt / 2.5);
          if (g.charge >= 1) {
            g.charge = 0; g.fireCd = t + 2.2; g.muzzleT = t;
            addTracer(gp, [me.p[0] + rnd(-0.15, 0.15), me.visY + 1.1, me.p[2] + rnd(-0.15, 0.15)]);
            Snd.shot('smg', gp, false); setFlash(gp, t, 1.3);
            me.hp = Math.max(0, me.hp - 22);
            fx.vign = clamp(0.65, 0, 1); me.shake = Math.max(me.shake, 0.28);
            fx.dirYaw = Math.atan2(-(g.x - me.p[0]), -(g.z - me.p[2])); fx.dir = 1;
            Snd.hurt();
            pk.hitsTaken = (pk.hitsTaken || 0) + 1;
            $('dmgnum').textContent = 'Gegenfeuer! −22 HP · +2 s'; fx.dmgNum = 1;
            if (me.hp <= 0) {
              pk.st = 'idle'; pk.tg = courseMakeTargets(true);
              me.hp = 100; me.p = cs.start.slice(); me.visY = cs.start[1]; me.v = [0, 0, 0]; me.yaw = cs.startYaw || 0;
              me.nades = { he: 2, flash: 2, smoke: 1 }; toolFill(); send({ t: 'cqbrefill' });
              announce('Ausgeschaltet!', 'Gegenfeuer hat dich erwischt – Blendgranate (5) betäubt Schützen · E = Neustart', 4);
              Snd.death();
              break;
            }
          }
        } else {
          g.charge = Math.max(0, g.charge - dt * 0.7);
        }
      }
    } else if (g.shooter && g.charge > 0) {
      g.charge = Math.max(0, g.charge - dt * 1.5);
    }
    if (g.hitT && (pk.st === 'idle' || pk.st === 'done') && t - g.hitT > 2.6) {
      g.hitT = 0; g.up = 0; g.act = 1; g.upT = t; g.hp = g.maxHp; g.expired = 0; g.charge = 0;
    }
  }
}
// Strahl gegen Zielscheiben (Schießbahnen + gedrehte Klappziele im Parkour/Häuserkampf)
function rangeRay(o, dx, dy, dz, maxT) {
  if (mode !== 'range' && mode !== 'cqb') return null;
  let best = null;
  if (mode === 'range' && dz < -1e-4) for (const g of RG.fixed.concat(RG.tg)) {
    if (g.hitT || (g.kind === 'pop' && g.up < 0.8)) continue;
    const t = (g.z - o[2]) / dz; if (t <= 0 || t >= maxT || (best && t >= best.t)) continue;
    const ex = o[0] + dx * t - g.x, ey = o[1] + dy * t - g.y;
    if (Math.abs(ex) < g.r && Math.abs(ey) < g.r) best = { t, g, ring: Math.min(5, 1 + Math.floor((1 - Math.max(Math.abs(ex), Math.abs(ey)) / g.r) * 5)) };
  }
  for (const g of RG.pk.tg) {
    if (g.hitT || g.expired || g.up < 0.7) continue;
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw), rx = o[0] - g.x, rz = o[2] - g.z;
    const lx = rx * c - rz * s, lz = rx * s + rz * c, ldx = dx * c - dz * s, ldz = dx * s + dz * c;
    if (Math.abs(ldz) < 1e-4) continue;
    const tt = -lz / ldz; if (tt <= 0 || tt >= maxT || (best && tt >= best.t)) continue;
    const hx = lx + ldx * tt, hy = o[1] + dy * tt - g.y;
    const head = Math.abs(hx) < 0.19 && hy >= 1.05 && hy <= 1.44;
    const body = Math.abs(hx) < 0.34 && hy >= 0.24 && hy < 1.05;
    if (head || body) best = { t: tt, g, course: true, hs: head, ring: head ? 5 : 4 };
  }
  return best;
}
function rangeHit(h, t) {
  const g = h.g;
  if (h.course) {
    // Gepanzerte Ziele (Level 3 & 4): Körpertreffer sprengt zuerst die Platte weg, Kopfschuss / HE erledigt sofort
    if (g.kind !== 'civil' && g.armor && g.hp > 1 && !h.hs && !h.blast) {
      g.hp--;
      fx.hit = 0.85; fx.dmgNum = 1;
      $('hit').className = 'hud';
      $('dmgnum').textContent = 'Panzerung getroffen!';
      Snd.armor([g.x, g.y + 0.8, g.z]);
      for (let i = 0; i < 6; i++) parts.push({ p: [g.x, g.y + 0.75, g.z], v: [rnd(-2, 2), rnd(0.5, 2.5), rnd(-2, 2)], life: 0.35, max: 0.35, s0: 0.06, s1: 0.02, c: [1, 0.85, 0.4], a: 0.95, add: true, soft: 0.2, g: 8 });
      return;
    }
    g.hitT = t; g.hp = 0; g.charge = 0;
    fx.hit = 1; fx.dmgNum = 1;
    if (g.kind === 'civil') {
      $('hit').className = 'hud hs';
      $('dmgnum').textContent = RG.pk.st === 'run' ? 'Zivilist! +3 s' : 'Zivilist – nicht schießen!';
      Snd.dry();
      if (RG.pk.st === 'run') RG.pk.civ++;
    } else {
      $('hit').className = 'hud' + (h.hs ? ' hs' : '');
      $('dmgnum').textContent = h.hs ? (RG.pk.st === 'run' ? 'Kopftreffer −0,5 s' : 'Kopftreffer!') : h.blast ? 'Ziel gesprengt!' : 'Ziel getroffen';
      Snd.hit(h.hs);
      if (RG.pk.st === 'run') {
        RG.pk.hits++; if (h.hs) RG.pk.hs++;
        // Abschnitt geräumt? (alle feindlichen Ziele der Zone getroffen)
        const cs = courseSpec(), zn = cs && Array.isArray(cs.zones) && g.zone ? cs.zones.find(Z => Z.id === g.zone) : null;
        if (zn && zn.n && !RG.pk.tg.some(o => o.zone === g.zone && o.kind !== 'civil' && !o.hitT && !o.expired)) { $('dmgnum').textContent = zn.n + ' geräumt ✓'; fx.dmgNum = 1.4; }
      }
    }
    return;
  }
  const pts = Math.round(h.ring * 10 * (1 + g.d / 30) * (g.kind === 'slide' ? 1.3 : 1));
  fx.hit = 1; fx.dmgNum = 1; $('hit').className = 'hud' + (h.ring === 5 ? ' hs' : '');
  $('dmgnum').textContent = g.fixed ? h.ring + ' Ring · ' + Math.round(g.d) + ' m' : '+' + pts + (h.ring === 5 ? ' Volltreffer' : '');
  Snd.hit(h.ring === 5);
  if (!g.fixed && RG.st === 'run') { g.hitT = t; RG.hits++; RG.score += pts; }
}
function drawTarget(g, t) {
  let m = M.trans(g.x, 0, g.z);
  const up = g.kind === 'pop' ? (g.up || 0) : 1, fall = g.hitT ? Math.min(1, (t - g.hitT) / 0.35) : 0;
  if (!g.fixed && g.kind === 'slide') drawBox(M.box(m, 0, g.y - g.r - 0.45, 0, 0.06, 0.9, 0.06, TMP), [0.3, 0.3, 0.32], 0);
  if (g.fixed) drawBox(M.box(m, 0, (g.y - g.r) / 2, 0.03, 0.08, g.y - g.r, 0.08, TMP), [0.45, 0.33, 0.2], 0, 1, 7);
  // Scheibe klappt um die Unterkante (Hochklappen bzw. Umfallen nach Treffer)
  const piv = M.mul(M.trans(0, g.y - g.r, 0), M.rotX(-(1 - up) * 1.5 - fall * 1.4));
  m = M.mul(m, piv);
  const rings = [[1, [0.94, 0.93, 0.88]], [0.8, [0.12, 0.12, 0.13]], [0.6, [0.94, 0.93, 0.88]], [0.4, [0.85, 0.16, 0.12]], [0.2, [0.98, 0.8, 0.15]]];
  rings.forEach(([k, c], i) => drawBox(M.box(m, 0, g.r, 0.012 * i, 2 * g.r * k, 2 * g.r * k, 0.03, TMP), c, g.fixed ? 0.05 : 0.15));
}
// Interaktive Klappziele im Parkour & Häuserkampf (Standard, Zivilist, Schiene, Gepanzert, Zeit-Ziel, Gegenfeuer)
function drawCourseTarget(g, t) {
  if (g.move) { // Fahrschiene am Boden für bewegliche Ziele
    const railL = g.move.amp * 2 + 0.6;
    const rm = M.trans(g.bx, g.y + 0.015, g.bz);
    drawBox(M.box(rm, 0, 0, 0, g.move.ax === 'x' ? railL : 0.14, 0.03, g.move.ax === 'z' ? railL : 0.14, TMP), [0.28, 0.3, 0.34], 0, 1, 8);
  }
  const base = M.mul(M.trans(g.x, g.y, g.z), M.rotY(g.yaw));
  drawBox(M.box(base, 0, 0.025, 0, 0.56, 0.05, 0.32, TMP), [0.22, 0.23, 0.25], 0, 1, 8);
  const up = g.up || 0;
  const fall = g.hitT ? Math.min(1, (t - g.hitT) / 0.28) : g.expired ? Math.min(1, (t - g.expT) / 0.25) : 0;
  const m = M.mul(base, M.mul(M.trans(0, 0.05, 0), M.rotX(-(1 - up) * 1.52 - fall * 1.5)));
  const civ = g.kind === 'civil', armOn = g.armor && g.hp > 1;
  const main = civ ? [0.18, 0.48, 0.88] : g.shooter ? [0.72, 0.12, 0.18] : [0.84, 0.17, 0.14], trim = civ ? [0.94, 0.96, 0.98] : [0.98, 0.82, 0.18];
  drawBox(M.box(m, 0, 0.16, 0, 0.07, 0.32, 0.05, TMP), [0.3, 0.31, 0.33], 0, 1, 8);             // Ständer
  drawBox(M.box(m, 0, 0.64, 0, 0.62, 0.76, 0.045, TMP), main, 0.12);                             // Torso
  drawBox(M.box(m, 0, 1.21, 0, 0.32, 0.36, 0.045, TMP), main, 0.12);                             // Kopf
  if (civ) { // Weißes Schutz-Kreuz auf beiden Seiten
    for (const sg of [-1, 1]) {
      drawBox(M.box(m, 0, 0.68, sg * 0.028, 0.32, 0.1, 0.012, TMP), trim, 0.35);
      drawBox(M.box(m, 0, 0.68, sg * 0.028, 0.1, 0.32, 0.012, TMP), trim, 0.35);
    }
  } else {
    for (const sg of [-1, 1]) {
      if (armOn) { // Taktische Stahl-Panzerplatte auf der Brust (Kopf bleibt Schwachpunkt!)
        drawBox(M.box(m, 0, 0.68, sg * 0.036, 0.48, 0.52, 0.022, TMP), [0.22, 0.25, 0.3], 0.08, 1, 14);
        drawBox(M.box(m, 0, 0.68, sg * 0.048, 0.32, 0.06, 0.01, TMP), [0.58, 0.64, 0.72], 0.25);
        drawBox(M.box(m, 0, 0.82, sg * 0.048, 0.24, 0.05, 0.01, TMP), [0.58, 0.64, 0.72], 0.25);
      } else {
        drawBox(M.box(m, 0, 0.68, sg * 0.028, 0.34, 0.34, 0.012, TMP), [0.95, 0.94, 0.9], 0.2);
        drawBox(M.box(m, 0, 0.68, sg * 0.036, 0.16, 0.16, 0.012, TMP), trim, 0.35);
      }
      drawBox(M.box(m, 0, 1.22, sg * 0.028, 0.16, 0.18, 0.012, TMP), [0.96, 0.94, 0.9], 0.3);
    }
    // Zeit-Ziel: bernsteinfarbener Restzeit-Balken über dem Kopf
    if (g.ttl && g.act && !g.hitT && !g.expired && RG.pk.st === 'run') {
      const rem = clamp(1 - (t - g.upT) / g.ttl, 0, 1);
      if (rem > 0) drawBox(M.box(m, 0, 1.5, 0, 0.48 * rem, 0.05, 0.03, TMP), rem < 0.3 ? [1, 0.25, 0.15] : [1, 0.78, 0.18], 0.95);
    }
    // Aktives Gegenfeuer-Ziel: montierter Lauf + pulsierende Warnlampe (bzw. Cyan-Betäubung nach Blendgranate)
    if (g.shooter && !g.hitT && !g.expired) {
      drawBox(M.box(m, 0.34, 0.92, 0.12, 0.08, 0.1, 0.42, TMP), [0.16, 0.17, 0.2], 0.05, 1, 14);
      const stunned = t < g.stunUntil;
      if (stunned) {
        const sm = M.mul(m, M.mul(M.trans(0, 1.54, 0), M.rotY(t * 7)));
        drawBox(M.box(sm, 0.18, 0, 0, 0.09, 0.09, 0.09, TMP), [0.35, 0.9, 1], 1);
        drawBox(M.box(sm, -0.18, 0, 0, 0.09, 0.09, 0.09, TMP), [0.35, 0.9, 1], 1);
      } else {
        const pulse = g.charge > 0 ? 0.5 + 0.5 * Math.sin(t * (10 + g.charge * 18)) : 0.3;
        const glowCol = g.charge > 0.65 ? [1, 0.15, 0.08] : [1, 0.52, 0.1];
        drawBox(M.box(m, 0.34, 1.04, 0.12, 0.11, 0.11, 0.11, TMP), glowCol, 0.35 + 0.65 * Math.max(g.charge, pulse * 0.4));
        if (g.charge > 0.05) drawBox(M.box(m, 0, 1.48, 0, 0.5 * g.charge, 0.06, 0.035, TMP), [1, 0.22, 0.12], 1);
      }
      if (t - g.muzzleT < 0.09) drawBox(M.box(m, 0.34, 0.92, 0.38, 0.18, 0.18, 0.18, TMP), [1, 0.9, 0.45], 1);
    }
  }
}
function drawCourseMarkers(t) {
  const cs = courseSpec(); if (!cs) return;
  const bob = Math.sin(t * 2.4) * 0.14;
  // Schwebender Marker über START (Orange) und ZIEL (Grün)
  const sm = M.mul(M.trans(cs.start[0], cs.start[1] + 2.5 + bob, cs.start[2]), M.mul(M.rotY(t * 1.4), M.rotZ(0.785)));
  drawBox(M.box(sm, 0, 0, 0, 0.36, 0.36, 0.36, TMP), [1, 0.65, 0.12], 0.9);
  const fm = M.mul(M.trans(cs.finish[0], cs.finish[1] + 2.3 + bob, cs.finish[2]), M.mul(M.rotY(-t * 1.6), M.rotZ(0.785)));
  drawBox(M.box(fm, 0, 0, 0, 0.42, 0.42, 0.42, TMP), [0.22, 0.95, 0.35], 0.95);
  // Nächster Wegpunkt der Route: schwebender Pfeil nach unten + Bodenring (Cyan)
  const pk = RG.pk, wp = pk.st === 'run' && Array.isArray(cs.route) ? cs.route[pk.wp || 0] : null;
  if (wp) {
    const y = wp[1] + 1.75 + bob * 0.8, wm = M.mul(M.trans(wp[0], y, wp[2]), M.rotY(t * 2.2));
    drawBox(M.box(wm, 0, 0.16, 0, 0.1, 0.32, 0.1, TMP), [0.3, 0.9, 1], 0.95);
    drawBox(M.box(wm, 0, -0.04, 0, 0.36, 0.08, 0.08, TMP), [0.3, 0.9, 1], 0.95);
    drawBox(M.box(wm, 0, -0.12, 0, 0.2, 0.08, 0.08, TMP), [0.3, 0.9, 1], 0.95);
    drawBox(M.box(wm, 0, -0.2, 0, 0.07, 0.08, 0.08, TMP), [0.3, 0.9, 1], 0.95);
    const rm = M.trans(wp[0], wp[1] + 0.03, wp[2]), pulse = 0.55 + 0.25 * Math.sin(t * 5);
    for (const [ox, oz, sx, sz] of [[0, -0.5, 1.0, 0.06], [0, 0.5, 1.0, 0.06], [-0.5, 0, 0.06, 1.0], [0.5, 0, 0.06, 1.0]]) drawBox(M.box(rm, ox, 0, oz, sx, 0.02, sz, TMP), [0.3, 0.9, 1], pulse);
  }
}

// ================================================== Häuserkampf-Auswahl & Erfolge (Native Dialogs + Popover-Toasts)
function wireDialog(dlg) {
  if (!dlg) return;
  // Safari-Fallback für closedby="any" (Backdrop-Klick außerhalb des Dialog-Inhalts)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dlg.addEventListener('click', e => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
  }
  dlg.addEventListener('close', () => { updateScreens(); flushAchToasts(); });
}
wireDialog($('cqbdlg'));
wireDialog($('achdlg'));

function renderCqbDialog() {
  const grid = $('cqbgrid'); if (!grid) return;
  grid.textContent = '';
  for (const lv of S.CQB_LEVELS) {
    const best = cqbBest(lv.id), med = cqbMedal(lv.id);
    const btn = mk('button', 'cqbcard' + (joined && mode === 'cqb' && mapId === lv.id ? ' cur' : ''), '', grid);
    btn.type = 'button';
    const top = mk('div', 'cqbtop', '', btn);
    mk('b', '', 'Level ' + lv.num + ': ' + lv.n, top);
    mk('span', 'cqbbadge ' + lv.diff, '★'.repeat(lv.stars) + ' ' + lv.diffN, top);
    mk('div', 'cqbdesc', lv.d, btn);
    const tags = mk('div', 'cqbtags', '', btn);
    for (const f of lv.features) mk('span', '', f, tags);
    const meta = mk('div', 'cqbmeta', '', btn);
    mk('span', 'mono', 'Gold ≤ ' + lv.par.gold + ' s · Silber ≤ ' + lv.par.silver + ' s', meta);
    const r = mk('span', 'cqbmed ' + med, best ? (med ? MEDAL_LABEL[med] + ' · ' : '') + best.toFixed(1) + ' s' : 'Noch offen', meta);
    void r;
    btn.addEventListener('click', () => {
      $('cqbdlg').close();
      if (joined && mode === 'cqb') {
        send({ t: 'cfg', map: lv.id, mode: 'cqb' });
        Snd.init(); lockMouse();
      } else if (!joined) {
        startGame('cqb', lv.id);
      }
    });
  }
}
function openCqbDialog() {
  const dlg = $('cqbdlg'); if (!dlg) return;
  if (joined) releaseMouse();
  renderCqbDialog();
  if (!dlg.open) dlg.showModal();
}

// ---- Erfolge (Achievements): dauerhaft im Browser gespeichert, Popover-Toasts & Dialog
const ACH = {
  got: parseJ(store.get('ach_got', '{}')) || {},
  stat: parseJ(store.get('ach_stat', '{}')) || {},
  cat: 'all',
  queue: [],
  active: []
};
function achSave() {
  store.set('ach_got', JSON.stringify(ACH.got));
  store.set('ach_stat', JSON.stringify(ACH.stat));
}
function achUpdateButtons() {
  const n = S.ACHIEVEMENTS.filter(a => !!ACH.got[a.id]).length, tot = S.ACHIEVEMENTS.length;
  const lbl = '🏆 Erfolge (' + n + '/' + tot + ')';
  if ($('achbtn')) $('achbtn').textContent = lbl;
  if ($('achbtn2')) $('achbtn2').textContent = lbl;
}
function achSyncSkins(silent) {
  const uniq = new Set(inv).size;
  achMax('skins', uniq, silent);
}
function achCheck(silent) {
  let unlocked = [];
  for (const a of S.ACHIEVEMENTS) {
    if (ACH.got[a.id]) continue;
    if ((ACH.stat[a.stat] || 0) >= a.goal) {
      ACH.got[a.id] = Date.now();
      unlocked.push(a);
    }
  }
  if (unlocked.length) {
    achSave();
    achUpdateButtons();
    if ($('achdlg') && $('achdlg').open) renderAchDialog();
    if (!silent) {
      Snd.ach();
      for (const a of unlocked) ACH.queue.push(a);
      flushAchToasts();
    }
  }
}
function achAdd(stat, delta) {
  ACH.stat[stat] = (ACH.stat[stat] || 0) + (delta || 1);
  achSave();
  achCheck(false);
}
function achMax(stat, val, silent) {
  if ((ACH.stat[stat] || 0) >= val) return;
  ACH.stat[stat] = val;
  achSave();
  achCheck(!!silent);
}
function achLayoutToasts() {
  let y = 16;
  for (const item of ACH.active) {
    item.el.style.setProperty('--ty', y + 'px');
    y += (item.el.offsetHeight || 76) + 10;
  }
}
function achAnnounceSR(txt) {
  if (typeof document.ariaNotify === 'function') {
    try { document.ariaNotify(txt, { priority: 'normal' }); return; } catch (e) { /* Fallback unten */ }
  }
  const lr = $('achlive'); if (lr) { lr.textContent = ''; setTimeout(() => { lr.textContent = txt; }, 30); }
}
function flushAchToasts() {
  if (dlgOpen()) return; // Keine Toasts über offenen modalen Dialogen stapeln
  const host = $('achtoasts'); if (!host) return;
  while (ACH.queue.length && ACH.active.length < 3) {
    const a = ACH.queue.shift();
    const el = document.createElement('div');
    el.className = 'achtoast';
    const hasPop = typeof el.showPopover === 'function';
    if (hasPop) el.setAttribute('popover', 'manual');
    mk('div', 'tico', a.icon, el);
    const mid = mk('div', '', '', el);
    mk('div', 'tlbl', 'Erfolg freigeschaltet', mid);
    mk('div', 'tnm', a.n, mid);
    mk('div', 'tdesc', a.d, mid);
    const xbtn = mk('button', 'toastx', '×', el);
    xbtn.type = 'button'; xbtn.setAttribute('aria-label', 'Benachrichtigung schließen');
    host.appendChild(el);
    const item = { el, timer: 0, left: 5500, started: Date.now() };
    const dismiss = () => {
      clearTimeout(item.timer);
      const idx = ACH.active.indexOf(item);
      if (idx >= 0) ACH.active.splice(idx, 1);
      if (hasPop) { try { el.hidePopover(); } catch (e) { /* egal */ } }
      else el.classList.remove('show');
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); achLayoutToasts(); flushAchToasts(); }, 260);
    };
    const startTimer = () => { item.started = Date.now(); item.timer = setTimeout(dismiss, item.left); };
    const pauseTimer = () => { clearTimeout(item.timer); item.left = Math.max(800, item.left - (Date.now() - item.started)); };
    xbtn.addEventListener('click', dismiss);
    el.addEventListener('mouseenter', pauseTimer);
    el.addEventListener('mouseleave', startTimer);
    el.addEventListener('focusin', pauseTimer);
    el.addEventListener('focusout', startTimer);
    ACH.active.push(item);
    if (hasPop) { try { el.showPopover(); } catch (e) { el.classList.add('show'); } }
    else requestAnimationFrame(() => el.classList.add('show'));
    achLayoutToasts();
    achAnnounceSR('Erfolg freigeschaltet: ' + a.n + ' – ' + a.d);
    startTimer();
  }
}
function renderAchDialog() {
  const grid = $('achgrid'); if (!grid) return;
  const gotN = S.ACHIEVEMENTS.filter(a => !!ACH.got[a.id]).length, tot = S.ACHIEVEMENTS.length;
  const pct = Math.round(gotN / Math.max(1, tot) * 100);
  if ($('achsum')) $('achsum').textContent = gotN + ' / ' + tot + ' freigeschaltet';
  if ($('achpct')) $('achpct').textContent = pct + ' %';
  if ($('achbarfill')) $('achbarfill').style.width = pct + '%';
  grid.textContent = '';
  const list = ACH.cat === 'all' ? S.ACHIEVEMENTS : S.ACHIEVEMENTS.filter(a => a.cat === ACH.cat);
  for (const a of list) {
    const ts = ACH.got[a.id], cur = Math.min(a.goal, ACH.stat[a.stat] || 0);
    const card = mk('div', 'achcard' + (ts ? ' got' : ''), '', grid);
    mk('div', 'achico', a.icon, card);
    const info = mk('div', 'achinfo', '', card);
    mk('b', '', a.n, info);
    mk('small', '', a.d, info);
    const mini = mk('div', 'achmini', '', info);
    if (ts) {
      const dt = new Date(ts);
      mk('span', '', '✓ Freigeschaltet' + (dt.getTime() ? ' · ' + dt.toLocaleDateString('de-DE') : ''), mini);
    } else {
      const bar = mk('div', 'bar', '', mini);
      mk('i', '', '', bar).style.width = Math.round(cur / Math.max(1, a.goal) * 100) + '%';
      mk('span', 'mono', cur + ' / ' + a.goal, mini);
    }
  }
}
function openAchDialog() {
  const dlg = $('achdlg'); if (!dlg) return;
  if (joined) releaseMouse();
  renderAchDialog();
  if (!dlg.open) dlg.showModal();
}
if ($('achtabs')) {
  $('achtabs').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[data-cat]');
    if (!b) return;
    ACH.cat = b.dataset.cat;
    for (const ch of $('achtabs').children) ch.classList.toggle('on', ch === b);
    renderAchDialog();
  });
}
// Bestehende Bestwerte beim Start still mit den Erfolgen abgleichen
achMax('rangeBest', RG.best, true);
achSyncSkins(true);
{
  let gCnt = 0;
  for (const lv of S.CQB_LEVELS) {
    if (cqbBest(lv.id) > 0) achMax(lv.id, 1, true);
    if (cqbMedal(lv.id) === 'gold') { achMax('cqbGold', 1, true); gCnt++; }
  }
  if (gCnt > 0) achMax('cqbGoldSet', gCnt, true);
}
achUpdateButtons();

// Barrikaden (Bretter je nach Zustand) und Power-ups auf dem Boden
function drawZWorld(t) {
  const bars = MAP.zbars || [];
  bars.forEach((b, i) => {
    const hp = ZB.bars[i] === undefined ? 6 : ZB.bars[i], out = Math.sign(b.ax === 'x' ? b.p[1] : b.p[0]) * 0.18;
    for (let k = 0; k < hp; k++) {
      const y = 0.32 + k * 0.36, tilt = ((i * 7 + k * 13) % 9 - 4) * 0.035;
      const m = b.ax === 'x' ? M.mul(M.trans(b.p[0], y, b.p[1] + out), M.rotZ(tilt)) : M.mul(M.mul(M.trans(b.p[0] + out, y, b.p[1]), M.rotY(Math.PI / 2)), M.rotZ(tilt));
      drawPrim(M.box(m, 0, 0, 0, 3.5, 0.2, 0.06, TMP), PRIM.rbox, k % 2 ? [0.5, 0.36, 0.22] : [0.44, 0.31, 0.19], 0, 7);
      drawPrim(M.box(m, -1.3, 0, 0.035, 0.05, 0.05, 0.02, TMP), PRIM.rbox, [0.6, 0.6, 0.62], 0, 14);
      drawPrim(M.box(m, 1.3, 0, 0.035, 0.05, 0.05, 0.02, TMP), PRIM.rbox, [0.6, 0.6, 0.62], 0, 14);
    }
  });
  const KEYS = ['max', 'insta', 'double', 'nuke'];
  for (const d of ZB.drops) {
    const P = S.ZPOW[KEYS[d[1]]]; if (!P) continue;
    const y = d[3] + 0.9 + Math.sin(t * 3 + d[0]) * 0.12, m = M.mul(M.trans(d[2], y, d[4]), M.rotY(t * 2 + d[0]));
    if (d[1] === 0) { drawPrim(M.box(m, 0, 0, 0, 0.5, 0.32, 0.32, TMP), PRIM.rbox, [0.3, 0.36, 0.22], 0.2, 0); drawPrim(M.box(m, 0, 0.17, 0, 0.3, 0.04, 0.2, TMP), PRIM.rbox, P.c, 1, 0); }
    else if (d[1] === 1) { drawPrim(M.box(m, 0, 0, 0, 0.42, 0.4, 0.38, TMP), PRIM.sph, [0.92, 0.9, 0.84], 0.4, 0); for (const s of [-1, 1]) drawPrim(M.box(m, s * 0.09, 0.02, -0.18, 0.1, 0.1, 0.04, TMP), PRIM.sph, P.c, 1, 0); }
    else if (d[1] === 2) { for (const s of [-1, 1]) drawPrim(M.box(M.mul(m, M.rotX(Math.PI / 2)), s * 0.13, 0, 0, 0.32, 0.06, 0.32, TMP), PRIM.cyl, P.c, 0.8, 19); }
    else { drawPrim(M.box(m, 0, 0, 0, 0.32, 0.5, 0.32, TMP), PRIM.sph, [0.25, 0.27, 0.2], 0.2, 14); drawPrim(M.box(m, 0, 0.05, 0, 0.34, 0.08, 0.34, TMP), PRIM.cyl, P.c, 1, 0); }
    drawPrim(limbM([d[2], d[3] + 0.02, d[4]], [d[2], d[3] + 2.6, d[4]], 0.03), PRIM.cyl, P.c, 1, 0); // Lichtsäule
    if (Math.random() < 0.3) parts.push({ p: [d[2] + rnd(-0.3, 0.3), d[3] + 0.3, d[4] + rnd(-0.3, 0.3)], v: [0, 1.2, 0], life: 0.8, max: 0.8, s0: 0.07, s1: 0.02, c: P.c, a: 0.9, add: true, soft: 0.3, g: 0 });
  }
}
// Interaktion im Zombiemodus: E an einer Barrikade (halten = nageln) oder an der Wunderkiste
function zNear() {
  if (mode !== 'zombies' || !me.alive || !MAP.zbars) return null;
  if (MAP.zbox && Math.hypot(me.p[0] - MAP.zbox[0], me.p[2] - MAP.zbox[1]) < 2.2) return { k: 'box' };
  let best = null, bd = 2.4;
  MAP.zbars.forEach((b, i) => { const d = Math.hypot(me.p[0] - b.p[0], me.p[2] - b.p[1]); if (d < bd && (ZB.bars[i] === undefined ? 6 : ZB.bars[i]) < 6) { bd = d; best = { k: 'bar', i }; } });
  return best;
}
function zUseTick(t) {
  if (mode !== 'zombies' || !locked || chatOpen || !keys.has('KeyE')) return;
  const n = zNear(); if (!n) return;
  if (n.k === 'bar' && t - ZB.useT > 0.6) { ZB.useT = t; send({ t: 'zfix' }); }
}
// Zombie: Kastenfigur mit Schlurfgang, ausgestreckten Armen, glühenden Augen; c = Leiche (kippt um)
const ZSKIN = [[0.42, 0.55, 0.32], [0.55, 0.6, 0.42], [0.33, 0.43, 0.27], [0.7, 0.45, 0.25], [0.45, 0.2, 0.2]], ZCLOTH = [[0.35, 0.3, 0.42], [0.45, 0.25, 0.2], [0.25, 0.32, 0.4], [0.4, 0.38, 0.28], [0.3, 0.3, 0.3]];
function zTickClient(t, dt) {
  const k = 1 - Math.exp(-12 * dt);
  for (const z of ZB.list.values()) {
    if (!z.tp) continue;
    const ox = z.pos[0], oz = z.pos[2];
    for (let i = 0; i < 3; i++) z.pos[i] += (z.tp[i] - z.pos[i]) * k;
    let dy = z.tyaw - z.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; z.yaw += dy * k;
    const sp = Math.hypot(z.pos[0] - ox, z.pos[2] - oz) / Math.max(dt, 1e-3);
    z.ph += sp * dt * 2.2 / S.ZTYPES[z.type].s;
    z.spd = (z.spd || 0) + (sp - (z.spd || 0)) * Math.min(1, dt * 6);
  }
  ZB.corpses = ZB.corpses.filter(c => t - c.t0 < 6);
  for (const u of ZB.turrets.values()) { let dy = u.tyaw - u.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; u.yaw += dy * Math.min(1, dt * 10); }
  if (ZB.list.size && t > ZB.groanT) { ZB.groanT = t + rnd(1.2, 3); const arr = [...ZB.list.values()], z = arr[Math.floor(Math.random() * arr.length)]; Snd.groan(z.pos, z.type === 2); }
}
function drawZombie(z, t, dead) {
  const T = S.ZTYPES[z.type], sc = T.s, thin = z.type === 1 ? 0.82 : 1, sk = ZSKIN[z.type], cl = ZCLOTH[Math.floor(z.seed) % ZCLOTH.length];
  let m = M.mul(M.trans(z.pos[0], z.pos[1] - (dead ? Math.max(0, t - z.t0 - 3) * 0.3 : 0), z.pos[2]), M.rotY(z.yaw));
  if (dead) { const f = Math.min(1, (t - z.t0) / 0.5); m = M.mul(m, M.rotX(f * f * 1.45)); }
  m = M.mul(m, M.box(M.ident(), 0, 0, 0, sc * thin, sc, sc * thin));
  const emis = !dead && t - (z.flash || -9) < 0.08 ? 0.6 : 0;
  const ph = dead ? 0 : z.ph, sw = Math.sin(ph) * 0.55, stun = !dead && z.stun ? Math.sin(t * 9) * 0.15 : 0;
  const atk = dead ? 0 : Math.max(0, 1 - (t - z.atkT) / 0.35);
  const pants = [cl[0] * 0.6, cl[1] * 0.6, cl[2] * 0.7];
  // Beine
  for (const sd of [-1, 1]) { const lm = M.mul(M.mul(m, M.trans(sd * 0.12, 0.85, 0)), M.rotX(sw * sd)); drawBox(M.box(lm, 0, -0.42, 0, 0.17, 0.85, 0.2, TMP), pants, emis); }
  // Oberkörper leicht nach vorn gebeugt
  const body = M.mul(M.mul(m, M.trans(0, 0.85, 0)), M.mul(M.rotX(-0.22 + stun), M.rotZ(Math.sin(ph * 0.5) * 0.08)));
  drawBox(M.box(body, 0, 0.32, 0, 0.5, 0.64, 0.28, TMP), cl, emis);
  drawBox(M.box(body, 0.1, 0.42, -0.145, 0.16, 0.2, 0.02, TMP), [0.35, 0.06, 0.05], emis); // Blutfleck
  // Kopf
  const hd = M.mul(M.trans(0, 0.78, -0.04), M.rotZ(Math.sin(ph * 0.7 + z.seed) * 0.2));
  const hm = M.mul(body, hd);
  drawBox(M.box(hm, 0, 0.12, 0, 0.28, 0.3, 0.28, TMP), sk, emis);
  for (const sd of [-1, 1]) drawBox(M.box(hm, sd * 0.07, 0.15, -0.142, 0.06, 0.04, 0.01, TMP), [1, 0.15, 0.08], dead ? 0 : 1);
  drawBox(M.box(hm, 0, 0.04, -0.142, 0.12, 0.03, 0.01, TMP), [0.15, 0.05, 0.04], emis);
  // Arme nach vorn, beim Angriff schlagen sie nach unten
  for (const sd of [-1, 1]) {
    const am = M.mul(M.mul(body, M.trans(sd * 0.31, 0.58, 0)), M.rotX(-1.35 + atk * 1.1 + Math.sin(ph + sd) * 0.12));
    drawBox(M.box(am, 0, -0.3, 0, 0.13, 0.6, 0.13, TMP), sd > 0 ? sk : cl, emis);
    drawBox(M.box(am, 0, -0.65, 0, 0.12, 0.14, 0.12, TMP), sk, emis);
  }
}
function drawTurret(u, t) {
  const base = M.trans(u.p[0], u.p[1], u.p[2]), dark = [0.18, 0.19, 0.21], olive = u.heavy ? [0.32, 0.34, 0.26] : [0.28, 0.32, 0.3];
  for (let i = 0; i < 3; i++) { const lm = M.mul(M.mul(base, M.rotY(i * 2.094)), M.rotX(0.35)); drawBox(M.box(lm, 0, 0.35, -0.12, 0.06, 0.75, 0.06, TMP), dark, 0); }
  drawBox(M.box(base, 0, 0.78, 0, 0.18, 0.12, 0.18, TMP), dark, 0);
  const kick = Math.max(0, 1 - (t - u.fireT) * 12);
  const hd = M.mul(M.mul(base, M.trans(0, 1.0, 0)), M.rotY(u.yaw));
  drawBox(M.box(hd, 0, 0, 0.05, u.heavy ? 0.38 : 0.3, u.heavy ? 0.3 : 0.24, u.heavy ? 0.7 : 0.5, TMP), olive, 0);
  drawBox(M.box(hd, 0, 0.02, -0.45 + kick * 0.06, u.heavy ? 0.09 : 0.05, u.heavy ? 0.09 : 0.05, u.heavy ? 0.8 : 0.6, TMP), dark, 0);
  if (!u.heavy) drawBox(M.box(hd, 0.17, -0.06, 0.05, 0.08, 0.14, 0.2, TMP), [0.45, 0.4, 0.2], 0); // Munitionskasten
  drawBox(M.box(hd, 0, 0.17, 0.12, 0.08, 0.04, 0.08, TMP), u.left > 10 ? [0.2, 1, 0.3] : [1, 0.3, 0.1], 1);   // Laufzeit-Lampe
  if (kick > 0.5) drawBox(M.box(hd, 0, 0.02, -0.9, 0.12, 0.12, 0.12, TMP), [1, 0.85, 0.4], 1);
}

// ================================================================== Shop
const SHOP = { open: false };
function openShop() {
  if ((mode !== 'zombies' && mode !== 'sd' && !luft()) || !joined || gameState !== 'play') return;
  if (mode === 'sd' && !sdBuyOpen()) { announce('Kaufzeit vorbei', 'Kaufen geht nur zu Rundenbeginn', 1.2); return; }
  SHOP.open = true; releaseMouse(); $('shop').classList.add('on'); renderShop(); updateScreens();
}
function closeShop(relock) { if (!SHOP.open) return; SHOP.open = false; $('shop').classList.remove('on'); if (relock && (me.alive || (luft() && KC))) lockMouse(); else if (relock && luft() && gameState === 'play') openLoadout('spawn'); updateScreens(); }
function renderShop() {
  if (!SHOP.open) return;
  $('shtitle').textContent = luft() ? 'PLATZ TAUSCHEN' : 'SHOP'; if (luft()) { renderRoles(); return; }
  const body = $('shbody'); body.textContent = ''; body.className = mode === 'sd' ? 'four' : '';
  if (mode === 'sd') { renderSdShop(body); return; }
  $('shhead').textContent = 'Coins: ' + ZB.coins + ' · ' + keyName('KeyB') + ' oder Esc = zurück ins Spiel (das Spiel läuft weiter!)';
  const cats = {};
  for (const it of S.ZSHOP) (cats[it.cat] = cats[it.cat] || []).push(it);
  for (const c in cats) {
    const col = mk('div', 'shcol', '', body); mk('h3', '', c, col);
    for (const it of cats[c]) {
      const [kind, arg] = it.id.split(':');
      const owned = kind === 'w' && (me.lo.zp === arg || me.lo.zs === arg);
      const b = mk('button', 'shitem' + (owned ? ' owned' : ''), '', col);
      mk('b', '', it.n, b); mk('span', 'pr', owned ? 'Besitzt du' : it.c + ' C', b); mk('small', '', it.d, b);
      b.disabled = owned || ZB.coins < it.c || (!me.alive && it.id !== 'ammo');
      b.addEventListener('click', () => send({ t: 'zbuy', id: it.id }));
    }
  }
}
$('shclose').addEventListener('click', () => closeShop(true));

// ================================================================== Luftangriff (Modus 'luft'): Plätze tauschen, Anzeigen
// LF: Stand vom Host. Die Rollen-Übersicht (Taste B) nutzt das Shop-Fenster; die Zeilen bleiben stehen und werden nur neu beschriftet,
// damit ein Tipp während der Aktualisierung nicht ins Leere geht.
const LF = { left: 0, res: 0, ot: 0, fog: 0, fogTo: 0, box: null }, luft = () => mode === 'luft';
const lzNear = (p, L) => { let b = -1, bd = 1e9; for (const i of L || MAP.points.map((_, k) => k)) { const d = Math.hypot(MAP.points[i][0] - p[0], MAP.points[i][2] - p[2]); if (d < bd) { bd = d; b = i; } } return b; }; // nächste Zone
const lzOf = tm => MAP.points.map((_, i) => i).filter(i => (cpPt(i).owner === 0 ? 0 : 1) === tm), lzKeys = L => L.map(i => MAP.points[i][5]).join(' · ');
const lzAim = () => lzNear(me.p, lzOf(1)); // nächste rote Zone
const lzMain = tm => lzOf(tm).filter(i => i < MAP.luft.n), lzCamp = tm => lzOf(tm).filter(i => i >= MAP.luft.n), lzName = i => (i < MAP.luft.n ? 'Zone ' : 'Lager ') + MAP.points[i][5]; // Punkte ab luft.n sind die Feldlager der Angreifer
const LZONE = i => MAP.points[i] ? (i < MAP.luft.n ? MAP.points[i][5] + ' – ' : '') + MAP.points[i][4] : '';
const seatFree = (v, s) => { const p = players.get(v.seat[s]); return !v.seat[s] || (luft() && !!p && p.bot); }; // im Luftangriff löst man Bots ab
const seatMine = v => { const d = luft() && MAP.vehicles.find(q => q.id === (v.par || v.id)); return !d || d.team === undefined || d.team < 0 || d.team === myTeam(); };
const luftFlaks = () => [...VH.values()].filter(v => v.k === 'flak');
const flakName = v => { const z = lzNear(v.p), l = luftFlaks().filter(q => !q.dead && lzNear(q.p) === z); return 'Flak ' + MAP.points[z][5] + (l.length > 1 ? l.indexOf(v) + 1 : ''); };
function luftRole(p) { // [Rang, Rolle, wo]
  const where = () => { const q = p.id === myId ? me.p : p.pos, sh = MAP.luft.ship; if (q[2] > sh[2] - 30 && q[1] > sh[1] - 3) return 'auf dem Schiff'; let b = 0, bd = 1e9; MAP.points.forEach((P, i) => { const d = Math.hypot(P[0] - q[0], P[2] - q[2]); if (d < bd) { bd = d; b = i; } }); return (bd < 32 ? '' : Math.round(bd) + ' m vor ') + lzName(b); };
  for (const v of VH.values()) { const s = v.seat.indexOf(p.id); if (s < 0) continue; if (v.k === 'flak') return [0, 'Flak', flakName(v)]; if (v.k === 'mquad') return [s ? 4.5 : 4, s ? 'MG-Schütze' : 'Fahrer', 'Militär-Quad']; return fly(v) ? [s ? 3 : 0, s ? 'Kopilot' : 'Pilot', 'V-22 Osprey'] : [1 + v.gi, 'Bordschütze ' + (v.gi ? 'rechts' : 'links'), 'V-22 Osprey']; }
  return [5, 'Soldat', (p.id === myId ? me.ab : p.abv) ? 'an Bord' : where()];
}
function renderRoles() {
  $('shhead').textContent = 'Tausche den Platz mit einem Bot, auch auf der anderen Seite. Das Spiel läuft weiter.';
  const body = $('shbody'); body.className = 'two';
  if (!body.querySelector('.rlrow')) {
    body.textContent = '';
    for (const tm of [0, 1]) {
      const col = mk('div', 'shcol', '', body); mk('h3', '', tm ? 'Verteidiger · Rot' : 'Angreifer · Blau', col).style.color = TEAMS[tm].css;
      const box = mk('div', 'rlbox', '', col); box.dataset.tm = tm;
      for (let i = 0; i < 30; i++) { const b = mk('button', 'rlrow', '', box); mk('b', '', '', b); mk('small', '', '', b); mk('span', 'pr', '', b); b.addEventListener('click', () => { const id = +b.dataset.id; if (id) send({ t: 'swap', id }); }); }
    }
  }
  for (const box of body.querySelectorAll('.rlbox')) {
    const L = [...players.values()].filter(p => p.team === +box.dataset.tm).map(p => ({ p, r: luftRole(p) })).sort((a, b) => a.r[0] - b.r[0] || a.p.id - b.p.id);
    [...box.children].forEach((b, i) => {
      const e = L[i]; b.style.display = e ? '' : 'none'; if (!e) { b.dataset.id = 0; return; }
      const own = e.p.id === myId, up = own ? me.alive : e.p.alive, set = (el, x) => { if (el.textContent !== x) el.textContent = x; };
      set(b.children[0], up ? e.r[1] : 'Soldat'); set(b.children[1], e.p.name + (up ? ' · ' + e.r[2] : '')); set(b.children[2], own ? 'Du' : !e.p.bot ? 'Spieler' : up ? 'Übernehmen' : 'ausgeschaltet');
      b.dataset.id = !own && e.p.bot && up ? e.p.id : 0; b.disabled = b.dataset.id === '0'; b.classList.toggle('own', own);
    });
  }
}
function luftTeamMsg() {
  const mine = players.get(myId); if (!mine) return;
  announce(mine.team ? 'Verteidiger' : 'Angreifer', mine.team ? 'Haltet die Zonen, holt die Ospreys vom Himmel und überfallt die Lager am Strand' : 'Haltet vier der fünf Zonen gleichzeitig, mit dem Osprey oder über die Sandbänke', 3.4);
}
function luftTop(mine, t) {
  craftClasses(); setDisp('rangehud', 'none');
  const tm = mine ? mine.team : 0, left = Math.max(0, LF.left), B = lzMain(0), R = lzMain(1), CB = lzCamp(0), CR = lzCamp(1), con = i => cpPt(i).n[0] > 0 && cpPt(i).n[1] > 0;
  setTxt('topbar', (tm ? (B.length ? 'Hole zurück: ' + lzKeys(B) + '   ·   Halte: ' : 'Halte: ') + lzKeys(R) + (CB.length ? '   ·   Überfalle: Lager ' + lzKeys(CB) : '') : 'Erobere: ' + lzKeys(R) + (CR.length ? '   ·   Lager ' + lzKeys(CR) + ' verloren' : '') + (B.length ? '   ·   Nachschub vorne: ' + LF.res : '')) + (TOUCH.on ? '' : '   ·   ' + keyName('KeyB') + ' = Platz tauschen'));
  setTxt('cpa', String(B.length)); setTxt('cpb', String(R.length));
  // im Blick: die Zone, in der ich stehe, sonst die, um die gerade am meisten gekämpft wird
  let z = -1, zs = 0; MAP.points.forEach((P, i) => { const c = cpPt(i), s = c.prog + (con(i) ? 0.5 : 0) + (me.alive && Math.hypot(me.p[0] - P[0], me.p[2] - P[2]) < P[3] ? 2 : 0); if (s > zs) { zs = s; z = i; } });
  const c = cpPt(Math.max(0, z)), k = c.cap < 0 ? 1 - (c.owner === 0 ? 0 : 1) : c.cap, nm = z >= 0 ? (z < MAP.luft.n ? '' : 'Lager ') + MAP.points[z][5] : '', pr = z >= 0 ? c.prog : 0;
  setTxt('cpst', (LF.ot ? 'Verlängerung' : fmtT(left)) + '  ·  ' + (z < 0 ? 'Blau hält ' + B.length + ' von ' + S.LUFT.need : con(z) ? nm + ' umkämpft!' : pr > 0 ? TEAMS[k].n + ' erobert ' + nm + ' … ' + Math.round(pr * 100) + ' %' : TEAMS[c.owner === 0 ? 0 : 1].n + ' hält ' + nm));
  const f = $('cpfill'), w = Math.round(pr * 100), col = TEAMS[k].css; if (hc.cpw !== w + col) { hc.cpw = w + col; f.style.width = w + '%'; f.style.background = col; }
  const key = 'L' + MAP.points.map((_, i) => (cpPt(i).owner === 0 ? 0 : 1) + (cpPt(i).n[0] && cpPt(i).n[1] || cpPt(i).prog ? 'x' : '') + (i === z ? 'z' : '')).join(); if (hc.cppts !== key) { hc.cppts = key; const el = $('cppts'); el.textContent = ''; el.style.display = 'flex'; MAP.points.forEach((P, i) => { const e = mk('span', i === z || cpPt(i).prog ? 'on' : '', P[5], el); e.style.background = TEAMS[cpPt(i).owner === 0 ? 0 : 1].css; if (i >= MAP.luft.n) { e.style.transform = 'scale(.78)'; if (i === MAP.luft.n) e.style.marginLeft = '8px'; } }); }
  if (SHOP.open && t > (hc.shopT || 0)) { hc.shopT = t + 0.3; renderRoles(); }
}
function luftMarks() { // Markierungen: Zone, Landeplätze, Flak, Osprey
  const L = [], a = myTeam() === 0, c = myCraft(), v = myVeh(), R = lzOf(1);
  const far = p => Math.hypot(p[0] - cam.p[0], p[2] - cam.p[2]), aim = a ? lzAim() : -1, guns = luftFlaks().filter(f => !f.dead && f.seat[1]);
  if (!(a && c)) MAP.points.forEach((P, i) => { const q = cpPt(i), hot = (q.n[0] && q.n[1]) || q.prog > 0; if (i >= MAP.luft.n && !hot && far(P) > 160 && i !== aim) return; L.push([P[0], P[1] + 7, P[2], lzName(i) + (hot ? '!' : ''), hot ? '#ffd36b' : q.owner === 0 ? '#8fc1ff' : '#ff8a7a', hot || i === aim || (!a && lzNear(me.p) === i) ? 1 : 0]); });
  if (a && c && !c.dead) { // Absetzstellen: die drei besten am Rand festgehalten; grün = gerade kein besetztes Geschütz in der Nähe
    const Z = MAP.luft.lz.map(z => { const u = guns.some(f => Math.hypot(f.p[0] - z.p[0], f.p[2] - z.p[2]) < 62), d = Math.min(...R.map(i => Math.hypot(MAP.points[i][0] - z.p[0], MAP.points[i][2] - z.p[2]))), o = z.pad !== undefined && cpPt(z.pad).owner === 0; return { z, u, d, s: d + (u ? 45 : 0), o }; }).filter(q => q.d < 85 || q.o).sort((p, q) => p.s - q.s);
    Z.forEach((q, i) => L.push([q.z.p[0], q.z.p[1] + 9, q.z.p[2], q.z.n + (q.o ? ' (eigener)' : ''), q.o ? '#8fc1ff' : q.u ? '#ffb52e' : '#7dff9a', i < 3 ? 1 : 0]));
  }
  if (LF.box) L.push([LF.box.p[0], LF.box.p[1] + 4, LF.box.p[2], 'Nachschubkiste' + (LF.box.prog ? ' ' + LF.box.prog + ' %' : ''), '#ffe08a', c ? 0 : far(LF.box.p) < 110 ? 1 : 0]);
  if (a && !c) for (const q of crafts()) if (!q.dead && far(q.p) > 14) L.push([q.p[0], q.p[1] + 8.5, q.p[2], 'Osprey', '#cfe3ff', me.p[2] > MAP.luft.ship[2] - 30 && me.p[1] > MAP.luft.ship[1] - 3 ? 1 : 0]);
  if (!a && v && v.k === 'flak') for (const q of crafts()) if (!q.dead && q.p[2] < MAP.luft.ship[2] - 20) L.push([q.p[0], q.p[1] + 8 + far(q.p) * 0.09, q.p[2], 'Osprey', '#8fc1ff', 1]);
  for (const f of luftFlaks()) if (!f.dead && (a ? far(f.p) < 260 : !f.seat[1] && far(f.p) < 70 && !v)) L.push([f.p[0], f.p[1] + 3.4, f.p[2], a ? flakName(f) : 'Flak frei', a ? '#ff8a7a' : '#ddd', 0, far(f.p)]);
  return L;
}
// Flak: Zwillingsgeschütz auf Drehkranz, der Schütze steht hinter dem Schild
function drawFlak(v, t) {
  const VM = vehM(v), TM = turretM(v), g = vT(v).gun, burnt = v.dead, c = q => burnt ? [0.06, 0.055, 0.05] : q, ol = c([0.3, 0.34, 0.24]), dark = c([0.17, 0.18, 0.19]), met = c([0.42, 0.43, 0.45]);
  const YM = M.mul(M.mul(VM, M.trans(0, 0, 0)), M.rotY(v.ty - v.yaw)), T2 = burnt ? M.mul(M.mul(YM, M.trans(0, g[1] - 0.25, 0)), M.rotX(-0.35)) : TM;
  const B = (x, y, z, sx, sy, sz, col, m) => drawPrim(M.box(YM, x, y, z, sx, sy, sz, TMP), PRIM.rbox, col, 0, m || 14), R = (x, y, z, sx, sy, sz, col, m) => drawPrim(M.box(T2, x, y, z, sx, sy, sz, TMP), PRIM.rbox, col, 0, m || 14);
  const P = (x, y, z, sx, sy, sz, col) => drawBox(M.box(T2, x, y, z, sx, sy, sz, TMP), col, 0);
  drawPrim(M.box(VM, 0, 0.12, 0, 1.7, 0.24, 1.7, TMP), PRIM.cyl, dark, 0, 14); drawPrim(M.box(VM, 0, 0.3, 0, 1.25, 0.16, 1.25, TMP), PRIM.cyl, met, 0, 14);
  for (const s of [-1, 1]) { B(s * 0.52, 0.95, 0.05, 0.14, 1.3, 0.5, ol); drawPrim(limbM(M.pt(YM, s * 0.52, 0.45, 0.5), M.pt(YM, s * 0.52, 1.4, 0.05), 0.05), PRIM.cyl, dark, 0, 14); }
  const k = clamp(1 - (t - (v.fireT || -9)) / 0.09, 0, 1);
  for (const s of [-1, 1]) {
    const on = (v.brl || 1) === s, r = on ? k * 0.14 : 0;
    R(s * 0.3, -0.06, 0.1, 0.24, 0.28, 0.95, dark); drawPrim(limbM(M.pt(T2, s * 0.3, 0, -0.3 + r), M.pt(T2, s * 0.3, 0, -2.5 + r), 0.055), PRIM.cyl, met, 0, 14); drawPrim(limbM(M.pt(T2, s * 0.3, 0, -0.35 + r), M.pt(T2, s * 0.3, 0, -1.0 + r), 0.09), PRIM.cyl, dark, 0, 14); drawPrim(limbM(M.pt(T2, s * 0.3, 0, -2.45 + r), M.pt(T2, s * 0.3, 0, -2.72 + r), 0.085), PRIM.cyl, dark, 0, 14);
    drawPrim(M.box(M.mul(T2, M.mul(M.trans(s * 0.56, -0.02, 0.1), M.rotZ(Math.PI / 2))), 0, 0, 0, 0.5, 0.24, 0.5, TMP), PRIM.cyl, ol, 0, 14); // Munitionstrommel
    P(s * 0.74, 0.1, -0.5, 0.66, 0.9, 0.04, ol);
    if (on && t - (v.fireT || -9) < 0.04) drawPrim(M.box(T2, s * 0.3, 0, -2.95, 0.4, 0.4, 0.7, TMP), PRIM.sph, [1, 0.8, 0.4], 1, 0);
  }
  P(0, -0.36, -0.5, 0.82, 0.22, 0.04, ol); // Schild unten, in der Mitte frei für die Sicht
  if (!burnt) { R(0, 0.1, -0.46, 0.02, 0.6, 0.02, met); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, b = (i + 1) / 10 * 6.283; for (const q of [0.1]) drawPrim(limbM(M.pt(T2, Math.cos(a) * q, 0.5 + Math.sin(a) * q, -0.46), M.pt(T2, Math.cos(b) * q, 0.5 + Math.sin(b) * q, -0.46), 0.006), PRIM.cyl, dark, 0, 14); } }
  else if (Math.random() < 0.2) parts.push({ p: [v.p[0] + rnd(-0.4, 0.4), v.p[1] + 1.2, v.p[2] + rnd(-0.4, 0.4)], v: [rnd(-0.3, 0.3), rnd(1.4, 2.6), rnd(-0.3, 0.3)], life: rnd(1.5, 3), max: 3, s0: 0.4, s1: 2, c: [0.12, 0.11, 0.1], a: 0.5, soft: 0.3, g: -0.3 });
}
// Nebel (Ereignis): Dichte und Himmel der Karte werden weich verschoben
function luftFog(dt) {
  const e = MAP.env; if (!MAP.luft || !e) return; const b = e.klar || (e.klar = { fogD: e.fogD, skyZ: e.skyZ, skyH: e.skyH, sunCol: e.sunCol });
  LF.fog = luft() ? lerp(LF.fog, LF.fogTo, Math.min(1, dt * 1.5)) : 0; const k = LF.fog < 0.005 ? 0 : LF.fog, mix = (p, q, w) => p.map((v, i) => v + (q[i] - v) * w);
  e.fogD = b.fogD + 0.0135 * k; e.skyZ = mix(b.skyZ, e.fog, 0.9 * k); e.skyH = mix(b.skyH, e.fog, 0.9 * k); e.sunCol = mix(b.sunCol, [1, 1, 1], 0.6 * k);
}
// Nachschubkiste: sechs Sekunden am Fallschirm, dann steht sie mit Ring am Boden
function drawLuftBox(t) {
  const B = LF.box; if (!B || !luft()) return; const fall = Math.max(0, 6 - (t - B.t0)) / 6, m = M.mul(M.trans(B.p[0], B.p[1] + fall * 45, B.p[2]), M.rotY(0.5 + fall * 2)), W = [0.42, 0.34, 0.2], K2 = [0.24, 0.27, 0.19];
  drawPrim(M.box(m, 0, 0.6, 0, 1.5, 1.1, 1.1, TMP), PRIM.rbox, W, 0, 30); for (const x of [-0.55, 0, 0.55]) drawPrim(M.box(m, x, 0.6, 0, 0.12, 1.16, 1.16, TMP), PRIM.rbox, K2, 0, 14); drawPrim(M.box(m, 0, 1.2, 0, 0.3, 0.1, 0.3, TMP), PRIM.cyl, [1, 0.75, 0.2], (t * 2 % 1) < 0.5 ? 1 : 0.15, 14);
  if (fall > 0) { for (let i = -3; i <= 3; i++) { const a = i * 0.32; drawPrim(M.box(M.mul(M.mul(m, M.trans(Math.sin(a) * 3.1, 2.6 + Math.cos(a) * 3.1, 0)), M.rotZ(-a)), 0, 0, 0, 1.05, 0.14, 2.4, TMP), PRIM.rbox, i & 1 ? [0.85, 0.42, 0.1] : [0.9, 0.88, 0.8], 0, 30); if (i & 1) drawPrim(limbM(M.pt(m, 0, 1.2, 0), M.pt(m, Math.sin(a) * 3.1, 2.55 + Math.cos(a) * 3.1, 0), 0.015), PRIM.cyl, [0.1, 0.1, 0.1], 0, 30); } return; }
  const c = B.prog ? B.tm === 1 ? [1, 0.31, 0.27] : [0.31, 0.55, 1] : [1, 0.85, 0.5], n = 24, r = S.LUFT.box; for (let i = 0; i < n; i++) { const a = (i + t * 0.3) / n * 6.283, x = B.p[0] + Math.cos(a) * r, z = B.p[2] + Math.sin(a) * r; drawPrim(M.box(M.mul(M.trans(x, B.p[1] + 0.25, z), M.rotY(-a)), 0, 0, 0, 0.08, 0.12, 0.55, TMP), PRIM.rbox, c, 0.8, 14); }
}
Object.assign(NET, {
  lmsg(m) {
    const a = myTeam() === 0, c = myCraft(), by = players.get(m.by), nm = by ? by.name : '';
    if (m.k === 'zone') { const own = m.tm === myTeam(); announce(lzName(m.i) + (own ? (m.tm === 1) === (m.i < MAP.luft.n) ? ' zurückgeholt!' : ' erobert!' : ' verloren!'), m.n >= S.LUFT.need ? '' : m.i >= MAP.luft.n ? (m.tm ? 'Blau verliert Zeit und Nachschub' : 'Hier geht es wieder an Land') : m.tm === 0 ? (a ? 'Neuer Landeplatz frei · es fehlen noch ' + (S.LUFT.need - m.n) : 'Holt sie zurück, ihre Flak ist weg') : 'Blau hält noch ' + m.n + ' von ' + S.LUFT.need, 3.2); if (own) Snd.level(); else Snd.death(); feedSys(TEAMS[m.tm].n + ' erobert ' + (m.i < MAP.luft.n ? 'Zone ' : '') + LZONE(m.i)); }
    else if (m.k === 'raid') { announce('Gegenstoß', 'Ein Trupp überfällt ' + lzName(m.i) + ' am Strand, geh mit', 3); Snd.streak(); }
    else if (m.k === 'gun') { feedSys('Neue Flak bei Zone ' + MAP.points[m.i][5]); if (!a) announce('Neue Flak', 'Steht bei Zone ' + MAP.points[m.i][5], 2); }
    else if (m.k === 'fog') announce('Nebel zieht auf', a ? 'Gute Zeit für einen Anflug, die Flak sieht weniger weit' : 'Die Flak sieht jetzt weniger weit', 3);
    else if (m.k === 'box') { announce('Nachschubkiste', (a ? 'Fällt nahe ' + lzName(m.i) + ': holt sechs Plätze für vorne' : 'Fällt nahe ' + lzName(m.i) + ': bringt sofort eine neue Flak'), 3); Snd.streak(); }
    else if (m.k === 'boxed') feedSys(TEAMS[m.tm].n + ' sichert die Nachschubkiste');
    else if (m.k === 'divert') announce('Zu viel Beschuss', 'Neues Ziel: ' + m.n, 2.4);
    else if (m.k === 'craft') { announce('Osprey abgeschossen', a ? 'In 14 Sekunden steht ein neuer auf dem Schiff' : 'Der nächste Anflug kommt später', 2.6); if (nm) feedSys(nm + ' holt den Osprey vom Himmel'); }
    else if (m.k === 'flak') { const f = VH.get(m.i); feedSys((f ? flakName(f) : 'Flak') + ' zerstört' + (nm ? ' von ' + nm : '')); if (a) announce('Flak ausgeschaltet', 'Der Anflug ist sicherer', 2); if (by) by.kills++; }
    else if (m.k === 'res' && a) { announce('Nachschub gelandet', m.n + ' Angreifer können vorne einsteigen', 2.6); Snd.streak(); }
    else if (m.k === 'go' && a && c) announce('Abflug', 'Ziel: ' + m.n, 2.4);
    else if (m.k === 'out') announce('Trupp steigt aus', 'Kurz am Boden bleiben', 2);
    else if (m.k === 'nodrop') announce('Hier steigt niemand aus', 'Von hier kommt der Trupp nicht zur Zone', 2.4);
  },
  noswap(m) { announce(m.why === 'real' ? 'Echter Spieler' : m.why === 'side' ? 'Seite gerade erst gewechselt' : 'Bot ist ausgeschaltet', m.why === 'real' ? 'Diesen Platz kannst du nicht übernehmen' : m.why === 'side' ? 'Mit anderen Spielern geht das alle 15 Sekunden' : 'Such dir einen anderen aus', 1.8); },
  swap(m, t) { // Mensch m.h und Bot m.b haben die Körper getauscht
    for (const r of m.r) { const p = players.get(r[0]); if (!p) continue; p.team = r[1]; setHue(p, r[2]); p.alive = !!r[3]; p.prev = null; p.kh = []; p.snaps = []; p.abv = null; p.abl = null; }
    const b = players.get(m.b), h = players.get(m.h); if (b && m.pb) { b.pos = m.pb.slice(); b.snaps = [{ t, p: m.pb.slice(), yaw: b.yaw, pitch: 0, fl: 0, slot: 0 }]; }
    if (m.h !== myId) { if (h) { h.pos = m.p.slice(); h.yaw = m.yaw; h.snaps = [{ t, p: m.p.slice(), yaw: m.yaw, pitch: 0, fl: 0, slot: 0 }]; } for (const q of m.vs) { const v = VH.get(q[0]); if (v) v.seat = [q[1], q[2]]; } return; }
    const was = myVeh(); if (was && was.local) { was.local = false; was.snaps = [fly(was) ? craftState(was, t - NETSTAT.interp) : { t, p: was.p.slice(), yaw: was.yaw, pitch: was.pitch, roll: was.roll, ty: was.ty, tp: was.tp, spd: 0 }]; }
    me.veh = null; KC = null; SPEC.id = 0; mouseDown = false; if (LO.open) closeLoadout();
    resetMe(m.p, m.yaw, 0, m.lo, t); me.hp = m.hp; me.protUntil = 0; me.toolN = m.tn; me.nades = { he: m.nd.he || 0, flash: m.nd.flash || 0, smoke: m.nd.smoke || 0 }; me.sw = m.sw; me.kh = []; me.streak = 0;
    for (const q of m.vs) { const v = VH.get(q[0]); if (v) v.seat = [q[1], q[2]]; }
    const ca = m.ab ? VH.get(m.ab[0]) : null, v = [...VH.values()].find(q => q.seat.includes(myId));
    if (ca) { me.ab = { v: ca.id, l: m.ab.slice(1), yaw: ca.yaw, vo: 0 }; me.p = S.vehMat(ca, m.ab[1], m.ab[2], m.ab[3]); me.visY = me.p[1]; }
    SHOP.open = false; $('shop').classList.remove('on'); fx.flashIn = t; Snd.init(); lockMouse();
    if (v) enterSeat(v, v.seat.indexOf(myId), t); else announce('Soldat', ca ? 'Du bist an Bord' : myTeam() ? 'Halte die Zonen ' + lzKeys(lzOf(1)) : 'Nächste rote Zone: ' + LZONE(lzAim()), 2);
    updateScreens();
  }
});
$('lorole').addEventListener('click', () => { closeLoadout(); openShop(); });

// =============================================================== Lobby
const LB = { host: 0, map: 'stadt', mode: 'gungame', skill: 1, bots: 0, maxBots: 8 };
function fillSel(el, obj, skip) { if (el.options.length) return; for (const k in obj) if (!skip(obj[k])) mk('option', '', obj[k].n, el).value = k; }
function renderLobby() {
  const lead = LB.host === myId, hostP = players.get(LB.host);
  fillSel($('lbmode'), MODES, x => x.practice); fillSel($('lbmap'), MAPS, x => x.hidden);
  { const MM = MODES[LB.mode] && MODES[LB.mode].maps; for (const o of $('lbmap').options) o.disabled = !!(MM && !MM.includes(o.value)); }
  $('lbmode').value = LB.mode; $('lbmap').value = LB.map; $('lbskill').value = LB.skill; $('lbbots').textContent = LB.bots;
  const coop = !!(MODES[LB.mode] && MODES[LB.mode].coop);
  for (const id of ['lbmode', 'lbmap', 'lbskill', 'lbbotadd', 'lbbotdel']) $(id).disabled = !lead;
  $('lbbotadd').disabled = !lead || coop || LB.bots >= LB.maxBots || players.size >= 12; $('lbbotdel').disabled = !lead || coop || LB.bots <= 0;
  const fixed = !!(MODES[LB.mode] && MODES[LB.mode].map);
  $('lbmap').disabled = !lead || coop || fixed; $('lbskill').disabled = !lead || coop;
  if ((coop || fixed) && ![...$('lbmap').options].some(o => o.value === LB.map)) mk('option', '', MAPS[LB.map].n, $('lbmap')).value = LB.map;
  $('lbmap').value = LB.map;
  $('lbdesc').textContent = (MODES[LB.mode] || MODES.gungame).d + (coop ? ' Bots spielen in diesem Modus nicht mit.' : '') + (LB.mode === 'sd' ? ' Tipp: Seid ihr wenige, füllt beide Teams mit Bots auf.' : '');
  $('lbsub').textContent = lead ? 'Du bist Host – stelle das Spiel ein und starte, wenn alle da sind.' : 'Host: ' + (hostP ? hostP.name : '—') + ' – warte auf den Start.';
  // Code / Link
  const l = Net.inviteLink(), srv = NETKIND === 'server';
  $('lbcodebox').style.display = window.BF_OFFLINE ? 'none' : 'flex';
  const hosting = Net.mode === 'local' || Net.mode === 'host';
  $('lbcode').textContent = Net.code ? Net.code : srv ? location.host : 'offline';
  $('lblink').textContent = l || (hosting ? (Net.lastErr ? Net.lastErr + ' Die Lobby läuft schon – „Erneut versuchen“ stellt sie online.' : 'Noch offline – „Online stellen“, damit Freunde beitreten können.') : '');
  $('lbcopy').style.display = l ? '' : 'none';
  $('lbonline').style.display = hosting && !Net.online && !window.BF_OFFLINE ? '' : 'none';
  $('lbonline').textContent = Net.lastErr ? 'Erneut versuchen' : 'Online stellen';
  const ns = $('lbnet'), rec = Net.online && Net.status === 'reconnecting';
  ns.style.display = rec ? '' : 'none';
  ns.textContent = rec ? 'Verbindung zum Online-Dienst unterbrochen – melde mich neu an … Wer schon da ist, bleibt verbunden; neue Spieler können gleich wieder beitreten.' : '';
  // Spieler
  const ul = $('lbplayers'); ul.textContent = '';
  const list = [...players.values()].sort((a, b) => (a.bot - b.bot) || (teamMode() ? a.team - b.team : 0) || a.id - b.id);
  for (const p of list) {
    const li = mk('li', p.id === myId ? 'me' : '', '', ul);
    mk('span', 'dot', '', li).style.background = teamMode() ? TEAMS[p.team].css : p.css;
    li.appendChild(document.createTextNode(p.name));
    mk('span', 'tagx', (p.id === LB.host ? 'Host' : p.bot ? 'Bot' : 'Spieler') + (teamMode() ? ' · ' + TEAMS[p.team].n : ''), li);
  }
  $('lbcount').textContent = '(' + list.filter(p => !p.bot).length + ' Spieler, ' + list.filter(p => p.bot).length + ' Bots)';
  $('lbstart').style.display = lead ? '' : 'none';
  $('lbwait').textContent = lead ? '' : 'Warte, bis der Host das Spiel startet …';
}
Net.onStatus = (s) => {
  if (joined && gameState === 'lobby') renderLobby();
  refreshInvite();
  if (!joined) return;
  if (s === 'reconnecting' && !RC.hostNote) { RC.hostNote = true; chatLine(null, 'Online-Dienst kurz weg – neue Spieler können gerade nicht beitreten. Ich melde das Spiel automatisch neu an.'); }
  if (s === 'online' && RC.hostNote) { RC.hostNote = false; chatLine(null, 'Spiel ist wieder online – Code ' + Net.code + ' funktioniert wieder.'); }
};
const lset = o => send(Object.assign({ t: 'lset' }, o));
$('lbmode').addEventListener('change', e => lset({ mode: e.target.value }));
$('lbmap').addEventListener('change', e => lset({ map: e.target.value }));
$('lbskill').addEventListener('change', e => lset({ skill: +e.target.value }));
$('lbbotadd').addEventListener('click', () => lset({ bots: LB.bots + 1 }));
$('lbbotdel').addEventListener('click', () => lset({ bots: LB.bots - 1 }));
$('lbstart').addEventListener('click', () => { Snd.init(); send({ t: 'start' }); });
$('lblo').addEventListener('click', () => { openLoadout('edit'); });
$('lbleave').addEventListener('click', () => { leaving = true; location.href = location.pathname; });
$('lbcopy').addEventListener('click', () => copyLink($('lbcopy')));
$('lbonline').addEventListener('click', () => {
  $('lbonline').disabled = true; $('lblink').textContent = 'Verbinde mit dem Online-Dienst …';
  Net.goOnline().then(() => { $('lbonline').disabled = false; refreshInvite(); renderLobby(); }, err => { $('lbonline').disabled = false; $('lblink').textContent = err.message; });
});

function buildLadder() {
  const el = $('ladder'); el.textContent = '';
  el.style.display = mode === 'gungame' ? 'flex' : 'none';
  LADDER.forEach((k, i) => mk('span', i < me.lvl ? 'done' : i === me.lvl ? 'cur' : '', WEAPONS[k].short, el));
}
function renderSB() {
  const el = $('sb'); el.textContent = '';
  const h = mk('h2', '', MODES[mode].n.toUpperCase(), el);
  mk('span', '', players.size + ' Spieler · ' + MAPS[mapId].n + ' · ' + (mode === 'sd' ? 'Runde ' + RDc.round + ' · wer zuerst ' + S.SD.win + ' Runden gewinnt' : mode === 'duel' ? 'Runde ' + RDc.round + ' · wer zuerst ' + S.DUEL.win + ' Runden gewinnt' : mode === 'zombies' ? 'Welle ' + ZB.wave + ' · gemeinsam überleben' : mode === 'range' ? 'Übung' : mode === 'ctp' ? 'Ziel: ' + dmLimit + ' Punkte' : MODES[mode].ffa ? 'Ziel: ' + dmLimit + ' Kills' : 'Ziel: Stufe ' + LADDER.length + ' + Tomahawk-Kill (' + KPL + ' Kills je Stufe)'), h);
  if (teamMode()) { // zwei Tabellen, eine pro Team
    [0, 1].forEach(tm => {
      const hd = mk('h3', 'sbteam', 'Team ' + TEAMS[tm].n + '  ·  ' + (sdMode() ? RDc.score[tm] + ' Runden  ·  ' + (tm === RDc.att ? 'Angriff' : 'Verteidigung') : CP.score[tm] + ' Punkte' + (MAP.points.length > 1 ? '  ·  hält ' + CP.pts.filter(q => q.owner === tm).length + ' Punkte' : cpPt(0).owner === tm ? '  ·  hält den Punkt' : '')), el); hd.style.color = TEAMS[tm].css;
      const tb = mk('table', '', '', el), hr = mk('tr', '', '', tb);
      [['SPIELER', ''], ['KILLS', 'n'], ['TODE', 'n'], ['K/D', 'n'], ['PING', 'n']].forEach(c => mk('th', c[1], c[0], hr));
      [...players.values()].filter(p => p.team === tm).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths).forEach(p => {
        const tr = mk('tr', (p.id === myId ? 'me ' : '') + (p.alive ? '' : 'dead'), '', tb);
        const n = mk('td', '', '', tr); mk('span', 'dot', '', n).style.background = p.css; n.appendChild(document.createTextNode(p.name + (p.alive ? '' : '  ✝')));
        [p.kills, p.deaths, (p.kills / Math.max(1, p.deaths)).toFixed(2), p.bot ? 'BOT' : p.ping].forEach(v => mk('td', 'n mono', String(v), tr));
      });
    });
    return;
  }
  const tb = mk('table', '', '', el), hr = mk('tr', '', '', tb);
  const cols = mode === 'duel' ? [['SPIELER', ''], ['RUNDEN', 'n'], ['KILLS', 'n'], ['TODE', 'n'], ['PING', 'n']] : mode !== 'gungame' ? [['SPIELER', ''], ['KILLS', 'n'], ['TODE', 'n'], ['K/D', 'n'], ['PING', 'n']] : [['SPIELER', ''], ['STUFE', ''], ['KILLS', 'n'], ['TODE', 'n'], ['PING', 'n']];
  cols.forEach(c => mk('th', c[1], c[0], hr));
  [...players.values()].sort((a, b) => mode === 'duel' ? ((RDc.rw.get(b.id) || 0) - (RDc.rw.get(a.id) || 0) || b.kills - a.kills) : mode !== 'gungame' ? (b.kills - a.kills || a.deaths - b.deaths) : (b.lvl - a.lvl || b.kills - a.kills || a.deaths - b.deaths)).forEach(p => {
    const tr = mk('tr', (p.id === myId ? 'me ' : '') + (p.alive ? '' : 'dead'), '', tb);
    const n = mk('td', '', '', tr); mk('span', 'dot', '', n).style.background = p.css; n.appendChild(document.createTextNode(p.name + (p.alive ? '' : '  ✝')));
    const vals = mode === 'duel' ? [RDc.rw.get(p.id) || 0, p.kills, p.deaths, p.bot ? 'BOT' : p.ping] : mode !== 'gungame' ? [p.kills, p.deaths, (p.kills / Math.max(1, p.deaths)).toFixed(2), p.bot ? 'BOT' : p.ping] : [p.kills, p.deaths, p.bot ? 'BOT' : p.ping];
    if (mode === 'gungame') mk('td', 'lv', (p.lvl + 1) + ' · ' + WEAPONS[LADDER[p.lvl]].short + (p.lvl < LADDER.length - 1 ? '  ' + '●'.repeat(p.prog || 0) + '○'.repeat(Math.max(0, KPL - (p.prog || 0))) : ''), tr);
    vals.forEach(v => mk('td', 'n mono', String(v), tr));
  });
}
const hc = {}; let sbTimer = 0, fpsN = 0, fpsT = 0, fps = 0;
function setTxt(id, v) { if (hc[id] !== v) { hc[id] = v; $(id).textContent = v; } }
function setDisp(id, v) { if (hc['d' + id] !== v) { hc['d' + id] = v; $(id).style.display = v; } }
function setCls(id, v) { if (hc['c' + id] !== v) { hc['c' + id] = v; $(id).className = 'hud ' + v; } }
function setVar(id, k, v) { if (hc['v' + id + k] !== v) { hc['v' + id + k] = v; $(id).style.setProperty(k, v); } }
function setOp(id, v) { v = Math.round(v * 100) / 100; if (hc['o' + id] !== v) { hc['o' + id] = v; $(id).style.opacity = v; } }
function hud(t, dt) {
  const key = curKey(), w = key ? WEAPONS[key] : null, st = key ? stOf(key) : null, a = me.ads;
  if (hc.hp !== me.hp) { hc.hp = me.hp; $('hpnum').firstChild.nodeValue = Math.max(0, Math.round(me.hp)); const b = $('hpbar').firstElementChild; b.style.width = clamp(me.hp / (me.jugg ? S.KS.jugHp : 100) * 100, 0, 100) + '%'; b.style.background = me.jugg ? '#4aa3ff' : me.hp > 50 ? 'var(--green)' : me.hp > 25 ? 'var(--acc)' : 'var(--red)'; }
  const vk = mySeat(), tk = me.slot === 6 ? toolKey() : null, nk = me.slot === 6 ? null : NADE_KEYS[me.slot - 3];
  const am = vk === 'gun' ? '∞' : vk === 'drive' || vk === 'co' ? '' : w ? (w.melee ? '–' : me.ammo[me.slot]) : tk ? me.toolN : nk ? me.nades[nk] : '–';
  if (hc.am !== am) { hc.am = am; $('ammo').firstChild.nodeValue = am; }
  const resTxt = vk === 'gun' || vk === 'drive' || vk === 'co' ? '' : w && w.cls === 'launcher' ? '/ ' + Math.max(0, me.toolN - me.ammo[6]) : tk ? '' : mode === 'zombies' && w && !w.melee ? '/ ' + me.res[me.slot] : '/ ∞';
  if (hc.res !== resTxt) { hc.res = resTxt; $('ammo').lastChild.textContent = resTxt; }
  setDisp('zinfo', (mode === 'zombies' || mode === 'sd') && gameState !== 'lobby' ? 'block' : 'none');
  if (mode === 'zombies') { setTxt('zcoins', String(ZB.coins)); setTxt('zcur', 'Coins'); setTxt('zarmor', me.armor > 0 ? 'Weste ' + me.armor : ''); }
  if (mode === 'sd') { setTxt('zcoins', '$' + RDc.money); setTxt('zcur', ''); setTxt('zarmor', (me.armor > 0 ? 'Weste ' + me.armor : '') + (RDc.kit ? (me.armor > 0 ? ' · ' : '') + 'Entschärfer-Set' : '') + (RDc.bs === 1 && RDc.carrier === myId ? (me.armor > 0 || RDc.kit ? ' · ' : '') + 'BOMBE' : '')); }
  setTxt('wname', vk === 'gun' ? WEAPONS[vT(myVeh()).w].name : vk === 'drive' || vk === 'co' ? '' : w ? w.name : tk ? S.TOOLS[tk].n : nk ? NADES[nk].name : '');
  setTxt('watt', vk === 'drive' || vk === 'co' ? '' : vk === 'gun' ? 'Überhitzt bei Dauerfeuer' : !w && tk ? S.TOOLS[tk].d : key === 'tomahawk' ? (me.tomaOut ? 'Geworfen – aufheben oder ' + Math.max(0, Math.ceil(WEAPONS.tomahawk.throwBack - (t - me.tomaOut))) + ' s warten' : 'Linksklick = Hieb · Rechtsklick = Werfen') : w && w.cls === 'launcher' ? 'Rakete · Explosion trifft auch Fahrzeuge' : w && w.cls === 'bow' ? (me.sa ? S.ARROWS[me.sa.k].n + ' ×' + me.sa.n + '   ·   ' : '') + (me.draw > 0 ? 'Spannung ' + Math.round(me.draw * 100) + ' %' : 'Maus halten = spannen') : w && !w.melee && st.att ? S.ATT_SLOTS.map(s => ATT[s][st.att[s]].n).filter((n, i) => i === 0 || (n !== 'Keine' && n !== 'Keiner' && n !== 'Standard')).join(' · ') : '');
  const ns = me.slot + ':' + me.nades.he + me.nades.flash + me.nades.smoke;
  if (hc.ns !== ns) { hc.ns = ns; [...$('nades').children].forEach((el, i) => { el.className = (me.slot === i + 3 ? 'sel ' : '') + (me.nades[NADE_KEYS[i]] > 0 ? '' : 'empty'); }); }
  setDisp('reload', me.reload && me.alive && me.reload.kind !== 'arrow' ? 'block' : 'none');
  // Fadenkreuz / Absehen
  const showCross = me.alive && gameState === 'play' && !(w && w.cls === 'sniper') && !me.emote && !me.missile && mySeat() !== 'drive' && mySeat() !== 'co';
  vehHud(t); touchHud();
  ksHud();
  setDisp('kmview', me.missile ? 'block' : 'none');
  if (me.missile) setTxt('kmtxt', 'GELENKTE RAKETE · Maus lenkt · Klick = Turbo' + (me.missile.boost ? ' (AKTIV)' : '') + ' · ' + Math.max(0, Math.ceil(S.KS.mTime - (now() - me.missile.t0))) + ' s');
  setDisp('cross', showCross ? 'block' : 'none');
  setOp('cross', w && w.cls === 'bow' ? 1 : clamp(1 - a * 3, 0, 1));
  if (showCross) { const gap = Math.round(3 + SET.cross.gap + (SET.cross.dyn ? Math.tan(me.spreadNow) / Math.tan(curFov * Math.PI / 360) * innerHeight / 2 : 4)); if (hc.gap !== gap) { hc.gap = gap; $('cross').style.setProperty('--gap', gap + 'px'); } }
  // Bombe legen / entschärfen: Fortschrittsbalken (auch für Mitspieler sichtbar, wer gerade legt)
  { const pr = sdMode() && (RDc.plant > 0 || RDc.def > 0) ? (RDc.def > 0 ? RDc.def : RDc.plant) : 0, who = players.get(RDc.who), mineB = RDc.who === myId;
    const show = pr > 0 && (mineB || (who && (friendly(RDc.who) || RDc.def > 0)));
    setDisp('bactbar', show ? 'block' : 'none');
    if (show) { setTxt('bacttxt', (RDc.def > 0 ? 'Entschärfen' : 'Bombe legen') + (mineB ? '' : ' – ' + (who ? who.name : '')) + ' · ' + pr + ' %'); setVar('bactbar', '--p', (pr / 100).toFixed(2)); } }
  // Killcam / Zuschauen
  { const kcs = KC && t >= KC.t0, kp = kcs ? players.get(KC.id) : null, sp = !kcs && !me.alive && !KC && (t - me.deadAt > 1.2 || !me.everSpawned) && gameState === 'play' ? specCam(0) : null;
    setDisp('kcbar', kcs || sp ? 'block' : 'none');
    if (kcs) setTxt('kcbar', 'KILLCAM  ·  ' + (kp ? kp.name : '?') + '  ·  ' + (WEAPONS[KC.w] ? WEAPONS[KC.w].name : KC.w === 'he' ? 'HE-Granate' : KC.w) + (KC.hs ? '  ·  Kopfschuss' : '') + '   —   Leertaste/Klick = überspringen');
    else if (sp) setTxt('kcbar', 'ZUSCHAUEN  ·  ' + sp.p.name + (sp.p.hp ? '' : '') + '   —   Klick = nächster Spieler'); }
  drawRadar(t);
  if (SHOP.open && mode === 'sd' && t > (hc.shopT || 0)) { hc.shopT = t + 0.5; renderShop(); }
  // Repetier-Ring (Scharfschützengewehre): füllt sich bis zur Schussbereitschaft, blitzt grün auf, wenn sie erreicht ist
  const cyN = me.cyc && w && w.bolt && me.alive && !me.reload ? clamp((t - me.cyc.t0) / me.cyc.iv, 0, 1) : -1, rdy = t - (fx.ready || -9);
  if (cyN >= 0) { setOp('cyc', 0.95); setCls('cyc', ''); setVar('cyc', '--p', Math.round(cyN * 50) / 50); }
  else if (rdy < 0.4 && me.alive) { setOp('cyc', 1 - rdy / 0.4); setCls('cyc', 'ok'); }
  else setOp('cyc', 0);
  const ov = overlayNow() || !!kcOv, sightNow = kcOv || (st && st.sight);
  setDisp('scope', ov && sightNow === 'scope' ? 'block' : 'none');
  setDisp('acog', ov && sightNow === 'acog' ? 'block' : 'none');
  setDisp('thermal', ov && sightNow === 'thermal' ? 'block' : 'none');
  if ((ov && sightNow === 'thermal') !== hc.heat) { hc.heat = ov && sightNow === 'thermal'; canvas.style.filter = hc.heat ? 'grayscale(1) brightness(.72) contrast(1.15)' : ''; }
  setDisp('br', KC && t >= KC.t0 ? 'none' : 'block');
  for (const k of ['reddot', 'mini', 'holo', 'prism']) setOp('r_' + k, me.alive && st && st.sight === k ? clamp((a - 0.6) / 0.35, 0, 1) : 0);
  fx.hit = Math.max(0, fx.hit - dt * 4); setOp('hit', fx.hit);
  fx.dmgNum = Math.max(0, fx.dmgNum - dt * 1.6); setOp('dmgnum', Math.min(1, fx.dmgNum * 2)); $('dmgnum').style.transform = 'translateY(' + (-(1 - fx.dmgNum) * 26) + 'px)';
  fx.vign = Math.max(me.alive && me.hp < 30 ? 0.3 : 0, fx.vign - dt * 1.2); setOp('vign', fx.vign);
  fx.dir = Math.max(0, fx.dir - dt * 0.9); setOp('dmgdir', Math.min(1, fx.dir * 2));
  if (fx.dir > 0) $('dmgdir').style.transform = 'rotate(' + (-(fx.dirYaw - me.yaw)) + 'rad)';
  const fl = me.alive ? clamp((me.flashUntil - t) / (me.flashDur * 0.55), 0, 1) : 0; setOp('flash', fl);
  let so = 0; for (const s of smokes) { const d = Math.hypot(cam.p[0] - s.p[0], cam.p[1] - s.p[1], cam.p[2] - s.p[2]); so = Math.max(so, clamp((NADES.smoke.radius - d) / 0.8, 0, 1) * smokeFade(s, t) * 0.94); }
  setOp('smokeov', so);
  if (t > fx.msgUntil) setOp('msg', Math.max(0, 1 - (t - fx.msgUntil) * 3));
  if (!me.alive && gameState === 'play' && roundMode()) setTxt('sub', RDc.ph === 4 ? 'Nächste Runde gleich …' : me.everSpawned ? 'Ausgeschieden – du spielst in der nächsten Runde wieder mit' : 'Du steigst in der nächsten Runde ein');
  else if (!me.alive && gameState === 'play' && me.everSpawned) setTxt('sub', LO.open || KC ? '' : 'Respawn in ' + Math.max(0, (luft() ? myTeam() ? 9 : 3 : 2.5) - (t - me.deadAt)).toFixed(1) + ' s' + (luft() ? '  ·  ' + keyName('KeyB') + ' = Bot übernehmen' : ''));
  else if (rdFrozen() && me.alive) setTxt('sub', sdMode() ? 'Kaufzeit – ' + keyName('KeyB') + ' = Kaufmenü' : 'Gleich geht es los …');
  else setTxt('sub', t < me.protUntil && me.alive ? 'Spawnschutz' : '');
  if (gameState === 'end') { const c = $('wincd'); if (c) c.textContent = 'Nächste Runde in ' + Math.max(0, Math.ceil(fx.winUntil - t)) + ' s'; }
  let lead = null;
  for (const p of players.values()) if (!lead || (MODES[mode].ffa ? p.kills > lead.kills : (p.lvl > lead.lvl || (p.lvl === lead.lvl && p.kills > lead.kills)))) lead = p;
  const mine = players.get(myId), myKills = mine ? mine.kills : 0;
  if (mode === 'zombies') {
    const nx = Math.max(0, Math.ceil(ZB.next - t));
    const pw = (ZB.insta > t ? '   ·   INSTA-KILL ' + Math.ceil(ZB.insta - t) + ' s' : '') + (ZB.dbl > t ? '   ·   DOPPELTE COINS ' + Math.ceil(ZB.dbl - t) + ' s' : '');
    setTxt('topbar', ZB.phase === 1 ? 'Welle ' + ZB.wave + (ZB.wave % 5 === 0 ? ' (Boss)' : '') + '   ·   Zombies übrig: ' + ZB.left + '   ·   B = Shop' + pw : ZB.phase === 2 ? (ZB.wave ? 'Welle ' + ZB.wave + ' geschafft – ' : 'Macht euch bereit – ') + 'nächste Welle in ' + nx + ' s   ·   B = Shop' : 'Zombies');
  } else if (mode === 'flug') { flugTop(); setDisp('rangehud', 'none');
  } else if (luft()) { luftTop(mine, t);
  } else if (mode === 'cqb') {
    const pk = RG.pk, lv = cqbLevel(), pkAct = pk.st !== 'idle', pkRun = pk.st === 'run', pkCnt = pk.st === 'count';
    const title = lv ? 'Level ' + lv.num + ': ' + lv.n + ' (' + lv.diffN + ')' : 'Häuserkampf';
    setTxt('topbar', pkCnt ? title + '   ·   Start in ' + Math.ceil(pk.t0 + 1.5 - t) + ' …'
      : pkRun ? title + (MAP.cqb && MAP.cqb.route ? '   ·   ➜ ' + ((MAP.cqb.route[pk.wp || 0] || [0, 0, 0, 'Ziel'])[3]) : '') + '   ·   Rot = treffen, Blau = Zivilist   ·   E = Neustart'
      : pk.st === 'done' ? title + ' beendet   ·   E = nochmal   ·   B = Loadout   ·   Esc = Level wechseln'
      : title + '   ·   E = Zeitlauf starten   ·   B = Loadout   ·   Esc = Level wechseln');
    setDisp('rangehud', 'flex');
    setTxt('rg1l', 'Zeit'); setTxt('rg2l', 'Ziele'); setTxt('rg3l', 'Bonus/Strafe'); setTxt('rg4l', pk.best ? 'Rekord' : 'Gold-Ziel');
    setTxt('rgtime', pkAct ? (pkCnt ? '0.0 s' : pk.time.toFixed(1) + ' s') : '—');
    setTxt('rgscore', pk.hits + '/' + pk.total);
    const net = pk.civ * 3 + (pk.hitsTaken || 0) * 2 - pk.hs * 0.5;
    setTxt('rghits', pkAct ? (net > 0 ? '+' : net < 0 ? '−' : '') + Math.abs(net).toFixed(1) + ' s' : (lv ? lv.diffN : '—'));
    setTxt('rgbest', pk.best ? pk.best.toFixed(1) + ' s' : (lv ? '≤ ' + lv.par.gold + ' s' : '—'));
  } else if (mode === 'range') {
    const pk = RG.pk, pkAct = pk.st !== 'idle', pkRun = pk.st === 'run', pkCnt = pk.st === 'count', inEast = me.p[0] >= 13.5;
    if (pkAct) {
      setTxt('topbar', pkCnt ? 'Parcours startet in ' + Math.ceil(pk.t0 + 1.5 - t) + ' …' : pkRun ? 'Parkour & Häuserkampf   ·   Rot = treffen, Blau = Zivilist   ·   E = Neustart' : 'Parcours beendet   ·   E = nochmal starten   ·   B = Waffe wählen');
      setDisp('rangehud', 'flex');
      setTxt('rg1l', 'Zeit'); setTxt('rg2l', 'Ziele'); setTxt('rg3l', 'Bonus/Strafe'); setTxt('rg4l', 'Rekord');
      setTxt('rgtime', pkCnt ? '0.0 s' : pk.time.toFixed(1) + ' s');
      setTxt('rgscore', pk.hits + '/' + pk.total);
      const net = pk.civ * 3 - pk.hs * 0.5;
      setTxt('rghits', (net > 0 ? '+' : net < 0 ? '−' : '') + Math.abs(net).toFixed(1) + ' s');
      setTxt('rgbest', pk.best ? pk.best.toFixed(1) + ' s' : '—');
    } else {
      const run = RG.st === 'run', cnt = RG.st === 'count';
      setTxt('topbar', cnt ? 'Challenge startet in ' + Math.ceil(RG.t0 + 3 - t) + ' …' : run ? 'Zielscheiben-Challenge läuft' : inEast ? 'Parkour & Häuserkampf   ·   E = Parcours starten   ·   B = Waffe wählen   ·   Rot = treffen, Blau = Zivilist' : 'Schießstand   ·   E = Challenge starten   ·   Durchgang rechts = Parkour & Übungshaus   ·   B = Waffe wählen');
      setDisp('rangehud', RG.st !== 'idle' ? 'flex' : 'none');
      if (RG.st !== 'idle') {
        setTxt('rg1l', 'Zeit'); setTxt('rg2l', 'Punkte'); setTxt('rg3l', 'Treffer'); setTxt('rg4l', 'Rekord');
        setTxt('rgtime', run ? String(Math.max(0, Math.ceil(RG.end - t))) : cnt ? '45' : '0');
        setTxt('rgscore', String(RG.score)); setTxt('rghits', RG.hits + '/' + RG.shots); setTxt('rgbest', String(RG.best));
      }
    }
  } else if (sdMode()) {
    setDisp('rangehud', 'none');
    const att = myAtt(), ph = RDc.ph, tm = ph === 3 ? Math.max(0, Math.ceil(RDc.bombMs / 1000 - (t - RDc.plantedAt))) : RDc.left;
    const role = att ? (RDc.bs === 1 && RDc.carrier === myId ? 'Du trägst die Bombe – ' + keyName('KeyE') + ' auf ' + MAP.sd.sites.map(q => q[3]).join('/') + ' halten' : 'Angriff') : 'Verteidigung';
    setTxt('topbar', 'Runde ' + RDc.round + '   ·   ' + role + (ph === 1 ? '   ·   Kaufzeit ' + RDc.left + ' s – ' + keyName('KeyB') + ' = Kaufmenü' : ''));
    setTxt('cpa', String(RDc.score[0])); setTxt('cpb', String(RDc.score[1]));
    setTxt('cpst', ph === 3 ? 'BOMBE ' + siteName(RDc.site) + ' · ' + fmtT(tm) : ph === 4 ? 'Runde vorbei' : ph === 1 ? 'Kaufzeit · ' + fmtT(tm) : fmtT(tm) + '  ·  Angreifer: Team ' + TEAMS[RDc.att].n);
    const f = $('cpfill'), w = ph === 3 ? clamp(tm / (RDc.bombMs / 1000), 0, 1) * 100 : 0, col = '#ff5a4a';
    if (hc.cpw !== w + col) { hc.cpw = w + col; f.style.width = w + '%'; f.style.background = col; }
    if (hc.cppts !== 'sd') { hc.cppts = 'sd'; $('cppts').style.display = 'none'; }
  } else if (roundMode()) {
    setDisp('rangehud', 'none');
    const mineW = RDc.rw.get(myId) || 0, alive = [...players.values()].filter(p => p.alive).length;
    setTxt('topbar', 'Duell · Runde ' + RDc.round + '   ·   Waffe: ' + (WEAPONS[RDc.weapon] ? WEAPONS[RDc.weapon].name : '–') + '   ·   Deine Siege ' + mineW + '/' + S.DUEL.win + '   ·   ' + alive + ' übrig   ·   ' + fmtT(RDc.left));
  } else if (teamMode()) {
    setDisp('rangehud', 'none');
    const myTeam = mine ? mine.team : 0, hp = cpHere();
    setTxt('topbar', 'Ziel ' + dmLimit + ' Punkte   ·   Du bist Team ' + TEAMS[myTeam].n + (hp >= 0 ? '   ·   Du stehst auf ' + (MAP.points.length > 1 ? 'Punkt ' + MAP.points[hp][5] + ' (' + MAP.points[hp][4] + ')' : 'dem Punkt') : ''));
    cpHud(myTeam);
  } else {
    setDisp('rangehud', 'none');
    setTxt('topbar', (MODES[mode].ffa ? 'Kills ' + myKills + '/' + dmLimit : 'Stufe ' + (me.lvl + 1) + '/' + LADDER.length + (me.lvl < LADDER.length - 1 ? ' · ' + me.prog + '/' + KPL + ' Kills' : '')) +
      (lead ? '   ·   Führt: ' + (lead.id === myId ? 'DU' : lead.name) + ' (' + (MODES[mode].ffa ? lead.kills + ' Kills' : 'Stufe ' + (lead.lvl + 1)) + ')' : ''));
  }
  setDisp('cpbar', teamMode() && gameState !== 'lobby' ? 'flex' : 'none');
  let tag = '';
  if (me.alive && fl < 0.3) {
    const e = eyePos(), b = lookBasis(); let bd = 0.045;
    for (const p of players.values()) {
      if (p.id === myId || !p.alive) continue;
      const c = [p.pos[0], p.pos[1] + 1.1, p.pos[2]], dx = c[0] - e[0], dy = c[1] - e[1], dz = c[2] - e[2], d = Math.hypot(dx, dy, dz);
      if (d > 70 || d < 0.1) continue;
      const ang = Math.acos(clamp((dx * b.f[0] + dy * b.f[1] + dz * b.f[2]) / d, -1, 1));
      if (ang < Math.max(bd, Math.atan(0.5 / d)) && S.losClear(e, c) && !inSmoke(e, c, t)) { bd = ang; tag = p.name + (teamMode() ? (mine && p.team === mine.team ? '  ·  Mitspieler' : '  ·  Gegner') : mode === 'dm' ? '  ·  ' + p.kills + ' Kills' : '  ·  Stufe ' + (p.lvl + 1)); }
    }
  }
  if (hc.tag !== tag) { hc.tag = tag; const el = $('tag'); if (tag) el.textContent = tag; el.style.opacity = tag ? 1 : 0; }
  setDisp('sb', showSB && gameState !== 'end' ? 'block' : 'none');
  if (showSB && t > sbTimer) { sbTimer = t + 0.5; renderSB(); }
  if (LO.open) {
    const left = me.everSpawned ? Math.max(0, me.deadAt + 2.5 - t) : 0;
    setTxt('locount', LO.mode === 'edit' ? 'Esc = zurück' : gameState === 'end' ? 'Die Runde endet gleich …' : left > 0 ? 'Spawn möglich in ' + left.toFixed(1) + ' s' : 'Leertaste = Spawnen');
  }
  fpsN++;
  if (t - fpsT > 0.5) {
    fps = Math.round(fpsN / (t - fpsT)); fpsN = 0; fpsT = t;
    const jit = Math.round(NETSTAT.jitter), lossPct = Math.round(NETSTAT.loss * 100);
    const remote = Net.mode === 'join' || Net.mode === 'server';
    const extra = remote ? (jit > 1 ? ' ±' + jit : '') + (lossPct > 0 ? ' · ' + lossPct + '% Verlust' : '') + (Net.fastChannel ? ' · 2CH' : '') : '';
    setTxt('stats', fps + ' FPS  ·  ' + Math.round(rtt) + ' ms' + extra);
  }
}

// ============================================================ Rundenmodi (Suchen & Zerstören, Duell)
// Der Host schickt den Rundenstand im Snapshot (snap.rd) und Ereignisse (rstart, rlive, rend, bomb). Ein Leben pro Runde:
// wer stirbt, sieht die Killcam und schaut danach einem Mitspieler über die Schulter (Klick = nächster).
const RDc = { ph: 0, left: 0, att: 0, score: [0, 0], round: 0, carrier: 0, bs: 0, bp: null, plant: 0, def: 0, site: -1, who: 0, money: 0, kit: false, rw: new Map(), weapon: '', beepT: 0, bactOn: false, plantedAt: 0, bombMs: 40000 };
const roundMode = () => !!(MODES[mode] && MODES[mode].rounds), sdMode = () => mode === 'sd';
const rdFrozen = () => roundMode() && RDc.ph === 1 && gameState === 'play';
const myAtt = () => sdMode() && myTeam() === RDc.att;
function rdClear() { Object.assign(RDc, { ph: 0, left: 0, score: [0, 0], round: 0, carrier: 0, bs: 0, bp: null, plant: 0, def: 0, site: -1, who: 0, kit: false, bactOn: false, plantedAt: 0 }); RDc.rw.clear(); }
function siteHere(p) {
  if (!MAP.sd) return -1;
  return MAP.sd.sites.findIndex(q => Math.hypot(p[0] - q[0], p[2] - q[1]) < q[2] && Math.abs(p[1] - q[4]) < 3);
}
const siteName = i => MAP.sd && MAP.sd.sites[i] ? 'Platz ' + MAP.sd.sites[i][3] : 'Platz';
// Bombe legen / entschärfen: E gedrückt halten (der Host prüft Ort und Stillstand)
function bactCan() {
  if (!sdMode() || !me.alive || gameState !== 'play' || RDc.ph < 2 || RDc.ph > 3) return '';
  if (RDc.bs === 1 && RDc.carrier === myId && siteHere(me.p) >= 0) return 'plant';
  if (RDc.bs === 3 && !myAtt() && RDc.bp && Math.hypot(me.p[0] - RDc.bp[0], me.p[2] - RDc.bp[2]) < 1.7 && Math.abs(me.p[1] - RDc.bp[1]) < 2) return 'def';
  return '';
}
function bactStart(t) { const k = bactCan(); if (!k || RDc.bactOn) return; RDc.bactOn = k; me.v[0] = me.v[2] = 0; me.adsWant = false; send({ t: 'bact', on: 1 }); if (k === 'plant') Snd.plantStart(); else Snd.defStart(RDc.kit); void t; }
function bactStop() { if (!RDc.bactOn) return; RDc.bactOn = false; send({ t: 'bact', on: 0 }); }
function sdPrompt() {
  const k = bactCan();
  if (k === 'plant') return keyName('KeyE') + ' halten – Bombe legen (' + siteName(siteHere(me.p)) + ')';
  if (k === 'def') return keyName('KeyE') + ' halten – Bombe entschärfen' + (RDc.kit ? ' (Entschärfer-Set)' : '');
  return '';
}
const fmtT = s => Math.floor(s / 60) + ':' + String(Math.max(0, s % 60)).padStart(2, '0');
function rdSnap(r, t) {
  const ph0 = RDc.ph;
  RDc.ph = r[0]; RDc.left = r[1]; RDc.att = r[2]; RDc.score = [r[3], r[4]]; RDc.round = r[5]; RDc.carrier = r[6]; RDc.bs = r[7];
  RDc.bp = r[7] ? [r[8], r[9], r[10]] : null; RDc.plant = r[11]; RDc.def = r[12]; RDc.site = r[13]; RDc.who = r[14];
  if (RDc.ph === 3 && !RDc.plantedAt) { RDc.plantedAt = t - (RDc.bombMs / 1000 - RDc.left); }
  if (RDc.ph !== 3) RDc.plantedAt = 0;
  if (RDc.bactOn && !bactCan()) bactStop();
  if (ph0 === 1 && RDc.ph === 2 && SHOP.open && sdMode()) { /* Kaufmenü bleibt noch kurz offen (Kaufen in den ersten Sekunden) */ }
}
const rdNet = {
  rstart(m, t) {
    RDc.round = m.n; RDc.att = m.att; RDc.score = m.score || RDc.score; RDc.carrier = m.carrier || 0; RDc.weapon = m.w || ''; RDc.ph = 1; RDc.kit = false; RDc.plantedAt = 0; RDc.bactOn = false;
    if (Array.isArray(m.rw)) for (const [id, n] of m.rw) RDc.rw.set(id, n);
    KC = null; SPEC.id = 0; $('win').style.display = 'none';
    if (LO.open && LO.mode === 'spawn') closeLoadout();
    if (sdMode()) {
      const att = myAtt();
      announce((m.half ? 'Seitenwechsel! · ' : '') + 'Runde ' + m.n, (att ? 'Angriff: Bombe auf ' + MAP.sd.sites.map(q => q[3]).join(' oder ') + ' legen' : 'Verteidigung: Plätze halten') + ' · ' + keyName('KeyB') + ' = Kaufmenü', 3);
      if (m.carrier === myId) setTimeout(() => announce('Du trägst die Bombe', keyName('KeyE') + ' auf einem Bombenplatz gedrückt halten', 2.6), 3100);
    } else announce('Runde ' + m.n, 'Waffe für alle: ' + (WEAPONS[m.w] ? WEAPONS[m.w].name : '?') + ' · nur ein Leben', 2.6);
    Snd.roundStart();
  },
  rlive() { RDc.ph = 2; if (SHOP.open && sdMode()) setTimeout(() => { if (SHOP.open && RDc.ph !== 1) renderShop(); }, 50); announce(sdMode() ? 'Los!' : 'Kampf!', '', 0.9); Snd.go(); },
  rend(m) {
    RDc.ph = 4; bactStop();
    if (Array.isArray(m.rw)) for (const [id, n] of m.rw) RDc.rw.set(id, n);
    const why = { elim: 'Alle Gegner ausgeschaltet', time: 'Zeit abgelaufen', boom: 'Die Bombe ist explodiert', defuse: 'Bombe entschärft' }[m.why] || '';
    if (sdMode()) {
      RDc.score = m.score; const won = myTeam() === m.w;
      announce((won ? 'Runde gewonnen' : 'Runde verloren') + ' · ' + 'Blau ' + m.score[0] + ' : ' + m.score[1] + ' Rot', 'Team ' + TEAMS[m.w].n + ' – ' + why, 3.2);
      if (won) Snd.level(); else Snd.lose();
    } else {
      const w = players.get(m.w);
      announce(!w ? 'Unentschieden' : m.w === myId ? 'Runde gewonnen!' : w.name + ' gewinnt die Runde', why + (w ? ' · ' + (RDc.rw.get(m.w) || 0) + '/' + S.DUEL.win : ''), 3);
      if (m.w === myId) Snd.level(); else Snd.lose();
    }
  },
  bomb(m, t) {
    const p = players.get(m.id), nm = m.id === myId ? 'Du' : p ? p.name : '?';
    if (m.ev === 'drop') { RDc.carrier = 0; RDc.bs = 2; RDc.bp = m.p; feedSys('Die Bombe liegt am Boden'); if (myAtt()) announce('Bombe verloren!', 'Hol sie zurück – sie ist auf der Karte markiert', 1.8); }
    else if (m.ev === 'pick') { RDc.carrier = m.id; RDc.bs = 1; if (m.id === myId) announce('Du hast die Bombe', keyName('KeyE') + ' auf einem Bombenplatz gedrückt halten', 2.2); else feedSys(nm + ' hat die Bombe aufgehoben'); Snd.pickup(null); }
    else if (m.ev === 'plant') {
      RDc.bs = 3; RDc.bp = m.p; RDc.site = m.site; RDc.carrier = 0; RDc.plantedAt = t; RDc.bombMs = m.ms || 40000; RDc.ph = 3; if (m.id === myId) { bactStop(); achAdd('plants', 1); }
      announce('Bombe gelegt – ' + siteName(m.site), myAtt() ? 'Verteidigt die Bombe ' + Math.round(RDc.bombMs / 1000) + ' s lang' : 'Entschärfen! ' + keyName('KeyE') + ' an der Bombe halten', 2.6); Snd.planted();
    } else if (m.ev === 'defstart') { if (myAtt()) announce('Bombe wird entschärft!', nm + (m.kit ? ' (mit Set)' : ''), 1.4); Snd.defStart(m.kit); }
    else if (m.ev === 'defused') { RDc.bs = 0; RDc.bp = null; Snd.defused(); if (m.id === myId) achAdd('defuses', 1); }
  },
  money(m) { RDc.money = m.c; if (m.add > 0) { $('dmgnum').textContent = '+$' + m.add; fx.dmgNum = 1; Snd.coin(); } if (SHOP.open) renderShop(); },
  sbuy(m) {
    if (!m.ok) { announce('Kauf nicht möglich', m.why || '', 1.4); return; }
    RDc.money = m.money; me.armor = m.armor || 0; RDc.kit = !!m.kit; Snd.coin();
    if (m.nades) for (const k in m.nades) me.nades[k] = m.nades[k];
    const [kind, arg] = m.id.split(':');
    if (m.lo) { const lo = S.sanitizeLoadout(m.lo); me.lo.zp = lo.zp; me.lo.zs = lo.zs; me.lo.zt = lo.zt; }
    if (kind === 'w') { const sl = S.SECONDARY.indexOf(arg) >= 0 ? 1 : 0, k = curKey(sl); me.ammo[sl] = k ? stOf(k).mag : 0; me.reload = null; me.slot = -1; setSlot(sl, now()); }
    if (kind === 't') { me.toolN = m.tn | 0; me.ammo[6] = arg === 'rpg' ? 1 : 0; }
    const it = S.SDSHOP.find(i => i.id === m.id); announce('Gekauft', it ? it.n : '', 0.9);
    renderShop();
  },
  plo(m) { const p = players.get(m.id); if (p && m.lo) p.lo = S.sanitizeLoadout(m.lo); },
  votes(m) { VOTE.c = m.c || []; renderVote(); },
  spot(m, t) { // Alarm-Sensor: Gegner kurz markieren (nur für das eigene Team bzw. den Besitzer)
    const mine = m.owner === myId || (MODES[mode].teams && m.team === myTeam());
    if (!mine) return;
    for (const id of m.l || []) { const p = players.get(id); if (p) p.spotU = t + S.GAD.sensor.spot; }
    const g = GADS.get(m.id); if (g && t - (g.pingT || 0) > 1.2) { g.pingT = t; Snd.sensor(g.p); }
  },
  hook(m, t) { const p = players.get(m.id); if (!p) return; p.hook = m.off ? null : { p: m.p, t0: t }; if (!m.off) Snd.hook(p.pos); }
};
Object.assign(NET, rdNet);
// ---- Kartenabstimmung (Siegerbildschirm)
const VOTE = { opts: null, c: [], mine: -1 };
function renderVote() {
  const el = $('vote'); if (!el) return;
  if (!VOTE.opts) { el.style.display = 'none'; return; }
  el.style.display = 'flex'; el.textContent = '';
  mk('span', 'vt', 'Nächste Karte – Taste 1–3:', el);
  VOTE.opts.forEach((k, i) => {
    const b = mk('button', VOTE.mine === i ? 'sel' : '', (i + 1) + '  ' + (MAPS[k] ? MAPS[k].n : k) + (i === 0 ? ' (nochmal)' : '') + '  ·  ' + (VOTE.c[i] || 0) + (VOTE.c[i] === 1 ? ' Stimme' : ' Stimmen'), el);
    b.addEventListener('click', () => { VOTE.mine = i; send({ t: 'vote', i }); renderVote(); });
  });
}
// ---- Kaufmenü in Suchen & Zerstören (nutzt das Shop-Fenster)
function sdBuyOpen() { return sdMode() && me.alive && (RDc.ph === 1 || (RDc.ph === 2 && RDc.left > S.SD.live - S.SD.buyLive)); }
function renderSdShop(body) {
  const open = sdBuyOpen();
  $('shhead').textContent = open ? 'Geld: $' + RDc.money + ' · ' + (RDc.ph === 1 ? 'Kaufzeit noch ' + RDc.left + ' s' : 'Kaufen nur noch ' + Math.max(0, RDc.left - (S.SD.live - S.SD.buyLive)) + ' s') + ' · ' + keyName('KeyB') + ' oder Esc = schließen' : 'Kaufzeit vorbei – Geld: $' + RDc.money;
  const cats = {};
  for (const it of S.SDSHOP) (cats[it.cat] = cats[it.cat] || []).push(it);
  for (const c in cats) {
    const col = mk('div', 'shcol', '', body); mk('h3', '', c, col);
    for (const it of cats[c]) {
      const [kind, arg] = it.id.split(':');
      const owned = (kind === 'w' && (me.lo.zp === arg || me.lo.zs === arg)) || (kind === 'kit' && RDc.kit) || (kind === 'armor' && me.armor >= 100) || (kind === 'n' && (me.nades[arg] || 0) >= it.max) || (kind === 't' && me.lo.zt === arg && me.toolN >= S.TOOLS[arg].count);
      const nope = kind === 'kit' && myAtt();
      const b = mk('button', 'shitem' + (owned ? ' owned' : ''), '', col);
      mk('b', '', it.n, b); mk('span', 'pr', owned ? 'Hast du' : nope ? 'nur Verteidiger' : '$' + it.c, b); mk('small', '', it.d, b);
      b.disabled = !open || owned || nope || RDc.money < it.c;
      b.addEventListener('click', () => send({ t: 'sbuy', id: it.id }));
    }
  }
}
// ---- Bombe zeichnen (getragen, liegend, gelegt) + Piepen
function drawBomb(t) {
  if (!sdMode() || !RDc.bs) return;
  let m;
  if (RDc.bs === 1) {
    const c = players.get(RDc.carrier); if (!c || !c.alive || (c.id === myId && !(KC || me.emote || me.missile))) return;
    const b = basis(c.yaw, 0);
    m = M.mul(M.trans(c.pos[0] - b.f[0] * 0.27, c.pos[1] + ((c.fl & 1) ? 0.85 : 1.2), c.pos[2] - b.f[2] * 0.27), M.rotY(c.yaw));
  } else { if (!RDc.bp) return; m = M.mul(M.trans(RDc.bp[0], RDc.bp[1] + 0.07, RDc.bp[2]), M.rotY(0.6)); }
  drawPrim(M.box(m, 0, 0, 0, 0.36, 0.14, 0.24, TMP), PRIM.rbox, [0.2, 0.21, 0.19], 0, 14);
  for (const x of [-0.11, 0, 0.11]) drawPrim(M.box(m, x, 0.02, 0, 0.06, 0.15, 0.25, TMP), PRIM.cyl, [0.55, 0.45, 0.25], 0, 14);
  drawPrim(M.box(m, 0.03, 0.08, 0.06, 0.12, 0.02, 0.07, TMP), PRIM.rbox, [0.1, 0.25, 0.12], 0.4, 0);
  const planted = RDc.bs === 3, k = planted ? clamp((t - RDc.plantedAt) / (RDc.bombMs / 1000), 0, 1) : 0, rate = planted ? lerp(1, 7, k * k) : 0.5;
  const on = (t * rate) % 1 < 0.35;
  drawPrim(M.box(m, -0.1, 0.085, 0.07, 0.035, 0.035, 0.035, TMP), PRIM.sph, planted ? [1, 0.1, 0.05] : [0.2, 1, 0.3], on ? 1 : 0.15, 0);
  if (planted && t >= RDc.beepT) { RDc.beepT = t + 1 / rate; Snd.beep(RDc.bp, k > 0.85); }
  if (RDc.bs === 2 && myAtt()) { const p = RDc.bp; drawBox(M.box(M.mul(M.trans(p[0], p[1] + 1.4 + Math.sin(t * 3) * 0.1, p[2]), M.rotY(t)), 0, 0, 0, 0.22, 0.22, 0.22, TMP), [1, 0.82, 0.2], 1); }
}
// Bombenplätze: gelber Ring am Boden (Altstadt/Wüstendorf; im Werk sind sie aufgemalt) + Markierungen auf dem Bildschirm
function drawSites(t) {
  if (!sdMode() || !MAP.sd) return;
  for (const q of MAP.sd.sites) {
    if (mapId === 'werk') continue;
    const segs = 40;
    for (let i = 0; i < segs; i++) { const a = i / segs * Math.PI * 2, x = q[0] + Math.cos(a) * q[2], z = q[1] + Math.sin(a) * q[2]; drawBox(M.box(M.mul(M.trans(x, q[4] + 0.03, z), M.rotY(-a)), 0, 0, 0, 0.14, 0.05, q[2] * 2 * Math.PI / segs * 0.6, TMP), [0.95, 0.72, 0.12], 0.6); }
  }
  void t;
}
function sdMarks(vp) {
  const el = $('cpmarks'), show = sdMode() && MAP.sd && gameState === 'play' && joined;
  if (!show) return false;
  const marks = MAP.sd.sites.map(q => ({ p: [q[0], q[4] + 3, q[1]], txt: q[3], col: RDc.bs === 3 && RDc.site === MAP.sd.sites.indexOf(q) ? '#ff5a4a' : '#ffd36b' }));
  if (RDc.bp && (RDc.bs === 3 || (RDc.bs === 2 && myAtt()))) marks.push({ p: [RDc.bp[0], RDc.bp[1] + 1.2, RDc.bp[2]], txt: RDc.bs === 3 ? '💣' : 'Bombe', col: RDc.bs === 3 ? '#ff5a4a' : '#ffd36b' });
  el.style.display = 'block';
  while (el.children.length < marks.length) mk('div', 'cpm', '', el);
  [...el.children].forEach((d, i) => {
    const q = marks[i]; if (!q) { d.style.display = 'none'; return; }
    const [x, y, z] = q.p, cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (cw < 0.1) { d.style.display = 'none'; return; }
    const sx = clamp((cx / cw * 0.5 + 0.5) * innerWidth, 20, innerWidth - 20), sy = clamp((1 - (cy / cw * 0.5 + 0.5)) * innerHeight, 40, innerHeight - 40);
    const dist = Math.round(Math.hypot(x - cam.p[0], z - cam.p[2])), txt = q.txt + (dist > 8 ? '  ' + dist + ' m' : '');
    d.style.display = 'block'; d.style.left = sx + 'px'; d.style.top = sy + 'px';
    if (d.textContent !== txt) d.textContent = txt;
    if (d.style.color !== q.col) d.style.borderColor = d.style.color = q.col;
  });
  return true;
}
// ============================================================ Killcam & Zuschauen
// Jeder Client merkt sich die letzten Sekunden aller Spieler (Position, Blick, Haltung). Nach dem eigenen Tod wird
// daraus die Sicht des Gegners nachgespielt. In Rundenmodi schaut man danach lebenden Mitspielern zu.
let KC = null, kcOv = '';
const SPEC = { id: 0 };
const KC_BACK = 2.6, KC_AFTER = 0.5, KC_DELAY = 0.9;
function kcRecord(p, t, pos, yaw, pitch, fl, slot) {
  const h = p.kh || (p.kh = []);
  if (h.length && t - h[h.length - 1].t < 1 / 30) return;
  h.push({ t, pos: pos.slice(), yaw, pitch, fl, slot });
  while (h.length && t - h[0].t > 5) h.shift();
}
function kcSample(h, rt) {
  if (!h || !h.length || rt < h[0].t - 0.05 || rt > h[h.length - 1].t + 0.12) return null;
  let i = h.length - 1; while (i > 0 && h[i].t > rt) i--;
  const a = h[i], b = h[Math.min(h.length - 1, i + 1)], k = b.t > a.t ? clamp((rt - a.t) / (b.t - a.t), 0, 1) : 0;
  let dy = b.yaw - a.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
  return { pos: lerp3(a.pos, b.pos, k), yaw: a.yaw + dy * k, pitch: lerp(a.pitch, b.pitch, k), fl: b.fl, slot: b.slot };
}
function kcStart(killer, t, w, hs) {
  if (!SET.kc || !killer || killer === myId || mode === 'zombies' || mode === 'range') return false;
  const p = players.get(killer); if (!p || !p.kh || p.kh.length < 5) return false;
  KC = { id: killer, tD: t, t0: t + KC_DELAY, w, hs };
  return true;
}
function kcEnd(t) {
  if (!KC) return;
  KC = null;
  if (!roundMode() && !me.alive && gameState === 'play' && mode !== 'zombies') me.loAt = t; // danach Loadout / Respawn
}
const kcRT = t => KC.tD - KC_BACK + (t - KC.t0);
// Spieler für das Zeichnen auf den Killcam-Zeitpunkt setzen (und danach zurück)
const KCSAVE = new Map();
function kcApply(t) {
  KCSAVE.clear(); if (!KC || t < KC.t0) return;
  const rt = kcRT(t);
  for (const p of players.values()) {
    KCSAVE.set(p, { pos: p.pos, yaw: p.yaw, pitch: p.pitch, fl: p.fl, slot: p.slot, alive: p.alive });
    const sm = p.id === myId ? (rt < KC.tD ? kcSample(me.kh, rt) : null) : kcSample(p.kh, rt);
    if (!sm || p.id === KC.id) { p.alive = false; continue; }
    p.alive = true; p.pos = sm.pos; p.yaw = sm.yaw; p.pitch = sm.pitch; p.fl = sm.fl; p.slot = sm.slot;
  }
}
function kcRestore() { for (const [p, o] of KCSAVE) Object.assign(p, o); KCSAVE.clear(); }
function kcCam(t) {
  if (!KC || t < KC.t0) return null;
  const rt = kcRT(t);
  if (rt > KC.tD + KC_AFTER) { kcEnd(t); return null; }
  const sm = kcSample(players.get(KC.id) && players.get(KC.id).kh, rt);
  if (!sm) { if (rt > KC.tD) kcEnd(t); return null; }
  return { eye: [sm.pos[0], sm.pos[1] + ((sm.fl & 1) ? PLAYER.EYEC : PLAYER.EYE), sm.pos[2]], yaw: sm.yaw, pitch: sm.pitch };
}
// Zuschauen (Rundenmodi und Zombies): Schulterkamera hinter einem lebenden Mitspieler
function specList() {
  const l = [...players.values()].filter(p => p.alive && p.id !== myId);
  if (sdMode()) { const mt = l.filter(p => p.team === myTeam()); if (mt.length) return mt; }
  return l;
}
function specNext(dir) {
  const l = specList(); if (!l.length) { SPEC.id = 0; return; }
  const i = l.findIndex(p => p.id === SPEC.id);
  SPEC.id = l[(i + (dir || 1) + l.length) % l.length].id;
}
function specCam(dt) {
  if (me.alive || gameState !== 'play' || !(roundMode() || mode === 'zombies')) return null;
  let p = players.get(SPEC.id);
  if (!p || !p.alive) { specNext(1); p = players.get(SPEC.id); if (!p) return null; }
  const tg = [p.pos[0], p.pos[1] + ((p.fl & 1) ? 1.15 : 1.6), p.pos[2]], pit = clamp(p.pitch * 0.7, -0.9, 0.7), b = basis(p.yaw, pit);
  const off = [-b.f[0] * 2.6 + b.r[0] * 0.45, -b.f[1] * 2.6 + 0.25, -b.f[2] * 2.6 + b.r[2] * 0.45], L = Math.hypot(off[0], off[1], off[2]);
  const h = S.rayBoxes(tg[0], tg[1], tg[2], off[0] / L, off[1] / L, off[2] / L, L), k = h ? Math.max(0.15, (h.t - 0.25) / L) : 1;
  void dt;
  return { eye: [tg[0] + off[0] * k, tg[1] + off[1] * k, tg[2] + off[2] * k], yaw: p.yaw, pitch: pit, p };
}
// ============================================================ Minikarte (Radar oben links)
// Draufsicht der Kollisionskästen wird einmal pro Karte in eine Bildfläche gezeichnet und dann gedreht um den Spieler gezeigt.
const RAD = { img: null, ppm: 3, map: '' };
function radarBuild() {
  const ppm = MAP.big ? 1.6 : 3, W = Math.ceil(MAP.HX * 2 * ppm), H = Math.ceil(MAP.HZ * 2 * ppm);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(40,44,40,0.92)'; g.fillRect(0, 0, W, H);
  if (MAP.terrain) { // Gelände: Höhe als Farbe, Wasser blau
    const st = 2;
    for (let z = -MAP.HZ; z < MAP.HZ; z += st) for (let x = -MAP.HX; x < MAP.HX; x += st) {
      const h = S.terrainH(x, z);
      g.fillStyle = h < -0.9 ? 'rgba(40,80,120,0.95)' : 'rgb(' + Math.round(clamp(52 + h * 3, 30, 120)) + ',' + Math.round(clamp(66 + h * 3, 40, 130)) + ',' + Math.round(clamp(46 + h * 2, 30, 100)) + ')';
      g.fillRect((x + MAP.HX) * ppm, (z + MAP.HZ) * ppm, st * ppm + 1, st * ppm + 1);
    }
  }
  const bx = MAP.boxes.filter(b => !b.inv && b.y1 > 0.35 && b.y0 < 2.2 && (b.x1 - b.x0) * (b.z1 - b.z0) < MAP.HX * MAP.HZ * 2).sort((a, b) => a.y1 - b.y1);
  for (const b of bx) {
    const tall = b.y1 > 2.4; g.fillStyle = tall ? 'rgba(150,150,140,0.95)' : 'rgba(110,108,96,0.95)';
    g.fillRect((b.x0 + MAP.HX) * ppm, (b.z0 + MAP.HZ) * ppm, Math.max(1, (b.x1 - b.x0) * ppm), Math.max(1, (b.z1 - b.z0) * ppm));
  }
  RAD.img = c; RAD.ppm = ppm; RAD.map = mapId;
}
function drawRadar(t) {
  const cv = $('radar'), show = SET.radar && joined && gameState === 'play' && (me.everSpawned || (!me.alive && (roundMode() || mode === 'zombies'))) && mode !== 'range' && !LO.open;
  if (hc.radarV !== show) { hc.radarV = show; cv.style.display = show ? 'block' : 'none'; }
  if (!show) return;
  if (!RAD.img || RAD.map !== mapId) radarBuild();
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, R = W / 2;
  const sp = specCam(0), cp = sp ? sp.p.pos : KC ? (kcSample(players.get(KC.id) && players.get(KC.id).kh, kcRT(t)) || { pos: me.p }).pos : me.p;
  const cyaw = sp ? sp.yaw : me.yaw, range = myCraft() ? 150 : MAP.big ? 75 : 34, sc = R / range; // Meter -> Pixel
  g.clearRect(0, 0, W, H);
  g.save(); g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.clip();
  g.fillStyle = 'rgba(20,22,20,0.82)'; g.fillRect(0, 0, W, H);
  // Welt so drehen, dass die Blickrichtung oben ist
  g.translate(R, R); g.rotate(cyaw); g.scale(sc / RAD.ppm, sc / RAD.ppm);
  g.drawImage(RAD.img, -(cp[0] + MAP.HX) * RAD.ppm, -(cp[2] + MAP.HZ) * RAD.ppm);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const cs = Math.cos(cyaw), sn = Math.sin(cyaw);
  const toS = p => { const dx = (p[0] - cp[0]) * sc, dz = (p[2] - cp[2]) * sc; return [R + dx * cs - dz * sn, R + dx * sn + dz * cs]; };
  const inR = q => Math.hypot(q[0] - R, q[1] - R) < R - 6;
  const pin = (q) => { const dx = q[0] - R, dy = q[1] - R, l = Math.hypot(dx, dy), m = R - 9; return l > m ? [R + dx / l * m, R + dy / l * m] : q; };
  g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  // Eroberungspunkte / Bombenplätze
  if (teamMode() && !roundMode()) MAP.points.forEach((P, i) => { const q = pin(toS(P)), o = cpPt(i).owner; g.fillStyle = o >= 0 ? TEAMS[o].css : '#ddd'; g.fillText(MAP.points.length > 1 ? P[5] : '◆', q[0], q[1]); });
  if (sdMode() && MAP.sd) MAP.sd.sites.forEach((q0, i) => { const q = pin(toS([q0[0], 0, q0[1]])); g.fillStyle = RDc.bs === 3 && RDc.site === i ? '#ff5a4a' : '#ffd36b'; g.font = 'bold 14px system-ui, sans-serif'; g.fillText(q0[3], q[0], q[1]); g.font = 'bold 11px system-ui, sans-serif'; });
  if (sdMode() && RDc.bp && (RDc.bs === 3 || (RDc.bs === 2 && myAtt()))) { const q = pin(toS(RDc.bp)); g.fillStyle = (t * 3) % 1 < 0.5 ? '#ff5a4a' : '#ffd36b'; g.fillRect(q[0] - 4, q[1] - 3, 8, 6); }
  if (MAP.luft) for (const v of luftFlaks()) if (!v.dead) { const q = toS(v.p); if (inR(q)) { g.fillStyle = '#ff5a4a'; g.fillRect(q[0] - 3, q[1] - 3, 6, 6); } }
  if (MAP.flug) { const go = flugGoal(); if (!MAP.luft) MAP.flug.lz.forEach((Z, i) => { const A = go && go.i === i, q = toS(Z.p), u = A ? pin(q) : q; if (!A && !inR(q)) return; g.fillStyle = A ? '#ffb52e' : '#cfe8d8'; g.font = 'bold ' + (A ? 15 : 12) + 'px system-ui, sans-serif'; g.fillText(Z.k, u[0], u[1]); }); for (const T of FLG.tg) if (T && T.hp > 0) { const q = toS(T.p); if (inR(q)) { g.fillStyle = '#ff5a4a'; g.fillRect(q[0] - 2, q[1] - 2, 4, 4); } } if (!myCraft()) for (const v of crafts()) if (!v.dead) { const q = pin(toS(v.p)); g.fillStyle = '#9fd0ff'; g.font = 'bold 13px system-ui, sans-serif'; g.fillText('✈', q[0], q[1]); } }
  // Spieler: Mitspieler immer, Gegner nur, wenn sie gerade laut geschossen haben, markiert oder von der Drohne aufgedeckt sind
  const rev = revealOn();
  for (const p of players.values()) {
    if (p.id === myId || !p.alive) continue;
    const fr = friendly(p.id), seen = fr || rev || (p.spotU || 0) > t || t - (p.loudT || -9) < 1.6;
    if (!seen) continue;
    const q = toS(p.pos); if (!inR(q) && !fr) continue;
    const qq = pin(q);
    g.fillStyle = fr ? (MODES[mode].teams ? TEAMS[p.team].css : p.css) : '#ff4433';
    g.beginPath(); g.arc(qq[0], qq[1], fr ? 3.6 : 4, 0, Math.PI * 2); g.fill();
    if (sdMode() && RDc.bs === 1 && RDc.carrier === p.id && fr) { g.strokeStyle = '#ffd36b'; g.lineWidth = 2; g.stroke(); }
  }
  // man selbst: Pfeil nach oben
  if (me.alive || sp) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(R, R - 7); g.lineTo(R + 5, R + 5); g.lineTo(R, R + 2); g.lineTo(R - 5, R + 5); g.closePath(); g.fill(); }
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.stroke();
}
// ============================================================ Neue Werkzeuge (Molotow, Sensor, Schild, Enterhaken)
function throwMolo(t) {
  if (me.toolN <= 0 || t < me.nextFire) return;
  me.toolN--; me.nextFire = t + 0.6; me.throwT = t; me.protUntil = 0; if (me.toolN <= 0) me.autoBack = t + 0.45;
  const eye = eyePos(), b = lookBasis(), sp = S.GAD.molotov.speed;
  let o = [eye[0] + b.f[0] * 0.45 + b.r[0] * 0.15, eye[1] + b.f[1] * 0.45 - 0.08, eye[2] + b.f[2] * 0.45 + b.r[2] * 0.15];
  if (S.pointSolid(o[0], o[1], o[2], 0.12)) o = eye;
  const v = [b.f[0] * sp + me.v[0] * 0.6, b.f[1] * sp + 3.2 + Math.max(0, me.v[1]) * 0.4, b.f[2] * sp + me.v[2] * 0.6];
  send({ t: 'nade', k: 'molo', o: o.map(x => Math.round(x * 100) / 100), v: v.map(x => Math.round(x * 100) / 100) });
}
function drawTools(t, g, m, own) { // Sensor und Schild (in drawGads aufgerufen)
  if (g.k === 'sensor') {
    drawPrim(M.box(m, 0, 0.12, 0, 0.18, 0.24, 0.18, TMP), PRIM.cyl, [0.22, 0.24, 0.26], 0, 14);
    drawPrim(M.box(m, 0, 0.27, 0, 0.1, 0.1, 0.1, TMP), PRIM.sph, own ? [0.2, 0.8, 1] : [1, 0.2, 0.1], (t * 1.2 + g.id * 0.37) % 1 < 0.2 ? 1 : 0.25, 0);
    if (own && (t - (g.pingT || -9)) < 0.6) { const k = (t - g.pingT) / 0.6, r = S.GAD.sensor.r * k; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; drawBox(M.box(M.trans(g.p[0] + Math.cos(a) * r, g.p[1] + 0.1, g.p[2] + Math.sin(a) * r), 0, 0, 0, 0.12, 0.04, 0.12, TMP), [0.3, 0.85, 1], 1, 1 - k); } }
  } else if (g.k === 'shield') {
    const b = S.shieldBox(g), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    drawBox(M.box(IDENT, cx, b.y0 + (b.y1 - b.y0) / 2, cz, b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, TMP), [0.34, 0.37, 0.4], 0, 1, 8);
    const ax = (b.x1 - b.x0) > (b.z1 - b.z0);
    drawBox(M.box(IDENT, cx, b.y1 - 0.38, cz, ax ? 0.5 : b.x1 - b.x0 + 0.02, 0.14, ax ? b.z1 - b.z0 + 0.02 : 0.5, TMP), [0.3, 0.55, 0.75], 0.2, 1, 9);
    for (const s of [-1, 1]) { const ox = ax ? s * ((b.x1 - b.x0) / 2 - 0.08) : 0, oz = ax ? 0 : s * ((b.z1 - b.z0) / 2 - 0.08); drawBox(M.box(IDENT, cx + ox, b.y0 + 0.65, cz + oz, 0.1, 1.3, 0.1 + (ax ? b.z1 - b.z0 : 0), TMP), [0.2, 0.21, 0.22], 0, 1, 8); }
  }
}
// ============================================================ Fadenkreuz & Tastenbelegung (Pausemenü)
function applyCross() {
  const C = SET.cross;
  for (const el of [$('cross'), $('xprev')]) {
    el.style.setProperty('--cl', C.len + 'px'); el.style.setProperty('--cw', C.thick + 'px'); el.style.setProperty('--cc', C.col);
    el.classList.toggle('noout', !C.out); el.classList.toggle('dot', !!C.dot);
  }
  $('xprev').style.setProperty('--gap', Math.max(0, 3 + C.gap + (C.dyn ? 3 : 4)) + 'px');
  hc.gap = -1; store.set('cross', JSON.stringify(C));
}
function refreshSettings() {
  const C = SET.cross;
  $('adss').value = SET.adsSens; $('adssv').textContent = SET.adsSens.toFixed(2); $('scos').value = SET.scopeSens; $('scosv').textContent = SET.scopeSens.toFixed(2);
  $('kcsel').value = SET.kc ? 'an' : 'aus'; $('radsel').value = SET.radar ? 'an' : 'aus';
  $('xcol').value = C.col; $('xlen').value = C.len; $('xlenv').textContent = C.len; $('xthick').value = C.thick; $('xthickv').textContent = C.thick; $('xgap').value = C.gap; $('xgapv').textContent = C.gap;
  $('xdot').checked = !!C.dot; $('xout').checked = !!C.out; $('xdyn').checked = !!C.dyn;
}
$('adss').addEventListener('input', e => { SET.adsSens = +e.target.value; store.set('adss', SET.adsSens); refreshSettings(); });
$('scos').addEventListener('input', e => { SET.scopeSens = +e.target.value; store.set('scos', SET.scopeSens); refreshSettings(); });
$('kcsel').addEventListener('change', e => { SET.kc = e.target.value === 'an'; store.set('kc', e.target.value); });
$('radsel').addEventListener('change', e => { SET.radar = e.target.value === 'an'; store.set('radar', e.target.value); });
$('xcol').addEventListener('change', e => { SET.cross.col = e.target.value; applyCross(); });
for (const [id, k] of [['xlen', 'len'], ['xthick', 'thick'], ['xgap', 'gap']]) $(id).addEventListener('input', e => { SET.cross[k] = +e.target.value; applyCross(); refreshSettings(); });
for (const [id, k] of [['xdot', 'dot'], ['xout', 'out'], ['xdyn', 'dyn']]) $(id).addEventListener('change', e => { SET.cross[k] = e.target.checked; applyCross(); });
$('keysbtn').addEventListener('click', () => { $('pause').classList.remove('on'); $('keys').classList.add('on'); KB.wait = null; renderKeys(); });
$('keysok').addEventListener('click', () => { KB.wait = null; $('keys').classList.remove('on'); updateScreens(); });
$('keysreset').addEventListener('click', () => { for (const [d] of ACTIONS) BIND[d] = d; store.set('binds', JSON.stringify(BIND)); buildRemap(); renderKeys(); });
applyCross(); refreshSettings();
const KB = { wait: null };
function renderKeys() {
  const el = $('kblist'); el.textContent = '';
  for (const [d, n] of ACTIONS) {
    mk('span', '', n, el);
    const b = mk('button', KB.wait === d ? 'wait' : '', KB.wait === d ? 'Taste drücken …' : keyLabel(BIND[d]), el);
    b.addEventListener('click', () => { KB.wait = d; renderKeys(); });
  }
}
window.addEventListener('keydown', e => {
  if (!KB.wait) return;
  e.preventDefault(); e.stopPropagation();
  const a = KB.wait; KB.wait = null;
  if (e.code !== 'Escape' && !['Tab', 'Enter', 'NumpadEnter', 'ControlLeft', 'ControlRight', 'MetaLeft', 'MetaRight'].includes(e.code)) {
    const other = ACTIONS.map(x => x[0]).find(d => d !== a && BIND[d] === e.code);
    if (other) BIND[other] = BIND[a]; // Tausch: die andere Aktion bekommt die alte Taste
    BIND[a] = e.code; store.set('binds', JSON.stringify(BIND)); buildRemap();
  }
  renderKeys();
}, true);

// ============================================================== Rendern
function resize() {
  const dpr0 = window.devicePixelRatio || 1, dpr = SET.q === 'hoch' ? Math.min(dpr0, 1.5) : SET.q === 'mittel' ? Math.min(dpr0, 1) * 0.85 : 0.7;
  const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function viewMatrix(e, b) {
  const r = b.r, u = b.u, f = b.f;
  return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0,
    -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), f[0] * e[0] + f[1] * e[1] + f[2] * e[2], 1]);
}
function remoteKey(p) { return p.slot === 6 ? S.toolOf(mode, p.lo) || 'claymore' : p.slot >= 3 ? NADE_KEYS[p.slot - 3] : (S.slotWeapon(mode, p.lvl, p.lo, p.slot, p.fl & 64) || 'knife'); }
// ------------------------------------------------------- Spielerfiguren
// Figur aus runden Grundformen: Stiefel, Beine mit Knien, Tarnhose, Tarnjacke in der Spielerfarbe, Plattenträger mit
// Magazintaschen, Funkgerät, Rucksack, Armbinde, Helm mit Schutzbrille und Halstuch. Beine und Arme werden per
// Zwei-Gelenk-IK gestellt: Füße laufen im Schrittzyklus, die Hände greifen an Griff und Handschutz der Waffe.
const CH = {
  pants: [0.3, 0.31, 0.3], boot: [0.17, 0.14, 0.11], glove: [0.12, 0.12, 0.12], vest: [0.43, 0.39, 0.3], strap: [0.22, 0.21, 0.18],
  pad: [0.16, 0.17, 0.18], gaiter: [0.27, 0.27, 0.25], gog: [0.2, 0.32, 0.4], metal: [0.5, 0.5, 0.48],
  skins: [[0.86, 0.66, 0.52], [0.74, 0.53, 0.39], [0.56, 0.39, 0.28], [0.92, 0.75, 0.62], [0.66, 0.47, 0.34]]
};
const mixC = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const LIMB = new Float32Array(16);
// Matrix für eine Grundform, die von a nach b reicht (Länge = Abstand, Dicke 2r)
function limbM(a, b, r, o) {
  const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], L = Math.hypot(ax, ay, az) || 1e-4, y0 = ax / L, y1 = ay / L, y2 = az / L;
  const h = Math.abs(y1) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let x0 = h[1] * y2 - h[2] * y1, x1 = h[2] * y0 - h[0] * y2, x2 = h[0] * y1 - h[1] * y0; const xl = Math.hypot(x0, x1, x2) || 1; x0 /= xl; x1 /= xl; x2 /= xl;
  const z0 = x1 * y2 - x2 * y1, z1 = x2 * y0 - x0 * y2, z2 = x0 * y1 - x1 * y0, d = 2 * r;
  o = o || LIMB;
  o[0] = x0 * d; o[1] = x1 * d; o[2] = x2 * d; o[3] = 0; o[4] = ax; o[5] = ay; o[6] = az; o[7] = 0;
  o[8] = z0 * d; o[9] = z1 * d; o[10] = z2 * d; o[11] = 0; o[12] = (a[0] + b[0]) / 2; o[13] = (a[1] + b[1]) / 2; o[14] = (a[2] + b[2]) / 2; o[15] = 1;
  return o;
}
// Zwei-Gelenk-IK: Schulter/Hüfte s, Ziel h, Längen l1/l2, pole = Richtung, in die Ellbogen/Knie zeigen -> [Gelenk, Endpunkt]
function ik2(s, h, l1, l2, pole) {
  const dx = h[0] - s[0], dy = h[1] - s[1], dz = h[2] - s[2], D = Math.hypot(dx, dy, dz) || 1e-4, dir = [dx / D, dy / D, dz / D];
  const st = Math.min(1.15, Math.max(1, D / ((l1 + l2) * 0.98))); l1 *= st; l2 *= st; // lieber etwas strecken als eine Lücke
  const Dc = clamp(D, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.999);
  const a = (l1 * l1 - l2 * l2 + Dc * Dc) / (2 * Dc), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const pd = pole[0] * dir[0] + pole[1] * dir[1] + pole[2] * dir[2];
  let p0 = pole[0] - dir[0] * pd, p1 = pole[1] - dir[1] * pd, p2 = pole[2] - dir[2] * pd; const pl = Math.hypot(p0, p1, p2) || 1; p0 /= pl; p1 /= pl; p2 /= pl;
  const e = [s[0] + dir[0] * a + p0 * hh, s[1] + dir[1] * a + p1 * hh, s[2] + dir[2] * a + p2 * hh];
  const r = Math.min(D, l1 + l2);
  return [e, [s[0] + dir[0] * r, s[1] + dir[1] * r, s[2] + dir[2] * r]];
}
function drawPlayer(p, t, seat) {
  const dead = !p.alive; let base;
  if (seat === undefined) seat = dead ? null : seatInfo(p); // sitzt auf einem Fahrzeug?
  if (dead) {
    const age = t - p.deadAt; if (age > 3.5 || age < 0) return;
    const k = Math.min(1, age / 0.4);
    base = M.mul(M.mul(M.trans(p.pos[0], p.pos[1] + 0.13 * k, p.pos[2]), M.rotY(p.yaw)), M.rotX(k * k * 1.5));
  } else if (seat) base = seat.kind === 'gun' ? seat.m : M.mul(seat.m, M.trans(0, -0.5, 0));
  else if (p.bm) base = p.bm;
  else if (p.abv && p.abl) base = M.mul(M.mul(vehM(p.abv), M.trans(p.abl[0], p.abl[1], p.abl[2])), M.rotY(p.yaw - p.abv.yaw));
  else base = M.mul(M.trans(p.pos[0], p.pos[1], p.pos[2]), M.rotY(p.yaw));
  const sit = !!seat && seat.kind !== 'gun', byaw = seat ? seat.yaw : p.yaw;
  const jg = !dead && (p.fl & 64); // Juggernaut: größer, gepanzert
  if (jg) base = M.mul(base, M.box(IDENT, 0, 0, 0, 1.12, 1.12, 1.12, new Float32Array(16)));
  const em = t < p.protUntil && !dead ? 0.45 : 0;
  const P3 = (m, x, y, z) => M.pt(m, x, y, z), o0 = P3(base, 0, 0, 0);
  // Kleinteile nur aus der Nähe und nicht im Schattenpass zeichnen
  const det = curProg === PW && Math.hypot(o0[0] - cam.p[0], o0[1] - cam.p[1], o0[2] - cam.p[2]) < 24;
  const dirB = (x, y, z) => { const q = P3(base, x, y, z); return [q[0] - o0[0], q[1] - o0[1], q[2] - o0[2]]; };
  const R = (m, x, y, z, sx, sy, sz, c, mt) => drawPrim(M.box(m, x, y, z, sx, sy, sz, TMP), PRIM.rbox, c, em, mt);
  const SP = (m, x, y, z, sx, sy, sz, c, mt) => drawPrim(M.box(m, x, y, z, sx, sy, sz, TMP), PRIM.sph, c, em, mt);
  const LB = (a, b, r, pr, c, mt) => drawPrim(limbM(a, b, r), pr, c, em, mt);
  // Pose: ducken, rutschen, springen, laufen (weich überblendet)
  const slK = dead || seat ? 0 : smooth(p.slK || 0), airK = dead || seat ? 0 : smooth(p.airK || 0) * (1 - slK);
  const clK = dead || seat ? 0 : smooth(p.clK || 0); // klettert / flankt: Knie hoch, Hände auf der Kante
  const crK = Math.max((dead || seat ? 0 : smooth(p.crK != null ? p.crK : (p.fl & 1 ? 1 : 0))) * (1 - slK), 0.8 * clK);
  const mv = dead || seat ? 0 : Math.min(1, p.speed / 5) * (1 - slK) * (1 - 0.7 * airK), ph = p.phase;
  const emo = !dead && (p.fl & 32) && p.emT0 ? t - p.emT0 : -1, eph = emo * EMOTE.BPS * Math.PI; // 6-7-Emote: Hände wippen im Wechsel
  const hipY = sit ? 0.5 : 0.92 - 0.5 * crK - 0.56 * slK - 0.1 * airK - Math.abs(Math.cos(ph)) * 0.035 * mv - (emo >= 0 ? 0.025 * Math.abs(Math.sin(eph)) : 0);
  const lean = seat ? (seat.kind === 'drive' ? 0.2 : seat.kind === 'gun' ? 0.12 : 0.02) : 0.07 * mv * (1 - crK) + 0.33 * crK - 0.3 * slK + 0.25 * clK;
  const U = M.mul(M.trans(0, hipY, 0), M.rotX(-lean)), UB = M.mul(base, U);
  // Farben
  const skin = CH.skins[Math.abs(p.id | 0) % CH.skins.length];
  const jacket = jg ? mixC([0.2, 0.21, 0.23], p.col, 0.22) : mixC(p.col, [0.36, 0.36, 0.3], 0.28), helmet = jg ? [0.17, 0.17, 0.18] : mixC(p.colD, [0.3, 0.3, 0.25], 0.3), pants = jg ? [0.18, 0.19, 0.2] : mixC(CH.pants, p.col, 0.12);
  const vestC = jg ? [0.27, 0.28, 0.3] : CH.vest, vm = jg ? 14 : 34;
  // ---- Beine
  const legP = [];
  for (const s of [-1, 1]) {
    const th = s * Math.sin(ph) * 0.55 * mv, bend = mv * (0.12 + 0.85 * Math.max(0, s * Math.cos(ph))), L = 0.43;
    const walk = [s * 0.11, hipY - L * Math.cos(th) - L * Math.cos(th - bend), -L * Math.sin(th) - L * Math.sin(th - bend)];
    const crouch = s < 0 ? [-0.14, 0.07, -0.24] : [0.15, 0.07, 0.17];
    const slide = s < 0 ? [-0.1, 0.1, -0.76] : [0.03, 0.06, -0.3];
    const air = [s * 0.12, hipY - 0.6, 0.1 + s * 0.05];
    let a = mixC(walk, crouch, crK); a = mixC(a, slide, slK); a = mixC(a, air, airK);
    if (sit) a = [s * 0.24, 0.16, -0.38]; // Füße vorne auf den Trittbrettern
    const pole = slK > 0.5 && s > 0 ? dirB(0.8, -0.2, -0.6) : dirB(s * 0.18, 0.1, -1);
    const hip = P3(UB, s * 0.1, -0.01, 0), [knee, ank] = ik2(hip, P3(base, a[0], a[1], a[2]), L, L, pole);
    legP.push([s, hip, knee, ank]);
  }
  for (const [s, hip, knee, ank] of legP) {
    SP(IDENT, hip[0], hip[1], hip[2], 0.19, 0.19, 0.19, pants, 31);
    LB(hip, knee, 0.088, PRIM.tcyl, pants, 31);
    LB(knee, ank, 0.07, PRIM.tcyl, pants, 31);
    const kd = dirB(0, 0, -1), kp = [knee[0] + kd[0] * 0.05, knee[1] + kd[1] * 0.05, knee[2] + kd[2] * 0.05];
    if (det) SP(IDENT, kp[0], kp[1], kp[2], 0.12, 0.13, 0.1, CH.pad, 33);
    // Stiefel: im Rutschen zeigt die Spitze des vorderen Fußes nach oben
    const fm = M.mul(M.mul(M.trans(ank[0], ank[1], ank[2]), M.mul(M.rotY(byaw), dead ? M.rotX(Math.min(1, (t - p.deadAt) / 0.4) ** 2 * 1.5) : IDENT)), M.rotX(slK * (s < 0 ? 1.0 : 0.25) + airK * -0.3));
    R(fm, 0, 0.0, -0.035, 0.125, 0.15, 0.27, CH.boot, 33);
    if (det) R(fm, 0, -0.06, -0.035, 0.135, 0.04, 0.29, CH.pad, 33);
  }
  // ---- Rumpf (Hüfte bis Schultern) – Rahmen U; Oberkörper leicht zur Waffe gedreht
  const key = dead || emo >= 0 || (seat && seat.kind !== 'ride') || clK > 0.55 ? null : remoteKey(p), w = key ? WEAPONS[key] : null, long = w && !w.melee && w.cls !== 'pistol' && w.cls !== 'bow' && p.slot < 3;
  const C = M.mul(UB, M.rotY(long ? 0.2 : 0.05));
  R(UB, 0, 0.08, 0.005, 0.36, 0.2, 0.24, pants, 31);
  R(UB, 0, 0.17, 0, 0.4, 0.07, 0.27, CH.strap, 33);
  if (det) { R(UB, 0, 0.17, -0.135, 0.07, 0.05, 0.02, CH.metal, 14); for (const s of [-1, 1]) R(UB, s * 0.19, 0.12, 0.05, 0.07, 0.11, 0.1, CH.vest, 30); }
  R(C, 0, 0.27, 0, 0.35, 0.22, 0.23, jacket, 31);
  R(C, 0, 0.44, 0, 0.46, 0.26, 0.27, jacket, 31);
  // Plattenträger mit Gurtband, Magazintaschen, Funkgerät
  R(C, 0, 0.3, 0, 0.41, 0.13, 0.26, vestC, vm);
  R(C, 0, 0.42, -0.12, 0.36, 0.29, 0.07, vestC, vm);
  R(C, 0, 0.43, 0.12, 0.36, 0.31, 0.07, vestC, vm);
  if (det) {
    for (const x of [-0.095, 0, 0.095]) { R(C, x, 0.33, -0.165, 0.078, 0.12, 0.05, CH.vest, 30); R(C, x, 0.4, -0.165, 0.05, 0.03, 0.035, K.dark, 0); }
    R(C, -0.11, 0.5, -0.16, 0.08, 0.09, 0.04, CH.strap, 33);
    for (const s of [-1, 1]) R(C, s * 0.12, 0.565, 0, 0.08, 0.035, 0.27, vestC, vm);
  }
  if (jg) { // Panzerplatten: Schulterschutz, Brust- und Rückenplatte
    for (const s of [-1, 1]) R(C, s * 0.27, 0.5, 0, 0.22, 0.14, 0.3, vestC, 14);
    R(C, 0, 0.36, -0.15, 0.42, 0.42, 0.06, vestC, 14); R(C, 0, 0.36, 0.15, 0.42, 0.42, 0.06, vestC, 14);
  }
  // Rucksack in Spielerfarbe, Antenne
  R(C, 0, 0.41, 0.2, 0.29, 0.32, 0.11, p.colD, 30);
  if (det) R(C, 0, 0.5, 0.26, 0.24, 0.06, 0.02, CH.strap, 33);
  if (det) LB(P3(C, -0.1, 0.55, 0.22), P3(C, -0.1, 0.92, 0.27), 0.006, PRIM.cyl, K.black, 0);
  // ---- Kopf: aufrecht (Rumpfneigung nicht mitmachen), nickt mit dem Blick
  const nk = P3(UB, 0, 0.58, 0), pitch = dead ? 0 : p.pitch;
  let Hd = M.mul(M.mul(M.mul(M.trans(nk[0], nk[1], nk[2]), M.rotY(p.yaw)), dead ? M.rotX(Math.min(1, (t - p.deadAt) / 0.4) ** 2 * 1.5) : IDENT), M.rotX(pitch * 0.55 + (emo >= 0 ? 0.08 * Math.sin(eph * 2) : 0)));
  if (emo >= 0) Hd = M.mul(Hd, M.rotZ(0.1 * Math.sin(eph)));
  drawPrim(M.box(Hd, 0, 0.0, 0, 0.13, 0.1, 0.13, TMP), PRIM.cyl, skin, em, 32);
  drawPrim(M.box(Hd, 0, -0.005, 0, 0.17, 0.08, 0.17, TMP), PRIM.cyl, CH.gaiter, em, 30);
  SP(Hd, 0, 0.1, 0, 0.205, 0.25, 0.225, skin, 32);
  R(Hd, 0, 0.04, -0.03, 0.2, 0.1, 0.19, CH.gaiter, 30);
  if (det) { SP(Hd, 0, 0.115, -0.1, 0.05, 0.06, 0.05, skin, 32); drawPrim(M.box(Hd, 0, 0.14, 0.005, 0.226, 0.028, 0.246, TMP), PRIM.cyl, CH.strap, em, 33); }
  R(Hd, 0, 0.14, -0.1, 0.19, 0.068, 0.055, K.black, 33);
  R(Hd, 0, 0.14, -0.126, 0.165, 0.048, 0.012, CH.gog, 9);
  if (jg) { // geschlossener Helm mit leuchtendem Sehschlitz
    SP(Hd, 0, 0.13, -0.005, 0.27, 0.31, 0.29, helmet, 14);
    drawPrim(M.box(Hd, 0, 0.14, -0.137, 0.18, 0.036, 0.02, TMP), PRIM.rbox, [1, 0.32, 0.08], 1, 0);
  }
  // Helm mit Rand, Gehörschutz und Nachtsichtaufnahme
  SP(Hd, 0, 0.205, 0.012, 0.268, 0.2, 0.288, helmet, 31);
  drawPrim(M.box(Hd, 0, 0.165, 0.012, 0.272, 0.025, 0.292, TMP), PRIM.cyl, helmet, em, 31);
  if (det) {
    for (const s of [-1, 1]) drawPrim(M.mul(M.mul(Hd, M.trans(s * 0.115, 0.1, 0.005)), M.box(M.rotZ(Math.PI / 2), 0, 0, 0, 0.085, 0.035, 0.085, LIMB)), PRIM.cyl, CH.pad, em, 33);
    R(Hd, 0, 0.24, -0.135, 0.06, 0.045, 0.03, K.dark, 33);
  }
  // ---- Waffe und Arme
  const sh = P3(U, 0.2, 0.49, 0), rec = dead ? 0 : Math.max(0, 1 - (t - p.fireT) * 9) * 0.06;
  let am = M.mul(M.mul(base, M.trans(0, sh[1] - 0.1, sh[2])), M.rotX(pitch));
  if (p.rl > 0.01) am = M.mul(M.mul(am, M.rotZ(0.5 * p.rl)), M.rotX(-0.35 * p.rl + Math.sin(t * 9) * 0.05 * p.rl));
  if (w && w.melee) { // Hieb: Arm schwingt quer und nach unten
    const k = (t - p.fireT) / (key === 'sword' ? 0.42 : key === 'tomahawk' ? 0.34 : 0.28);
    if (k >= 0 && k < 1) { const sw = Math.sin(k * Math.PI); am = M.mul(M.mul(am, M.rotY(sw * (key === 'tomahawk' ? 0.4 : 0.9))), M.rotX(-sw * (key === 'sword' ? 1.3 : key === 'tomahawk' ? 1.5 : 0.6))); }
  }
  const pistol = w && w.cls === 'pistol', bow = key === 'bow';
  let WP = M.mul(am, M.trans(bow ? -0.06 : pistol ? 0.04 : 0.11, bow ? 0.04 : pistol ? 0.08 : -0.02, (bow ? -0.5 : pistol ? -0.44 : long ? -0.3 : -0.32) + rec));
  if (bow) WP = M.mul(WP, M.rotZ(0.25)); else if (key === 'sword') WP = M.mul(WP, M.rotX(0.75)); else if (key === 'tomahawk') WP = M.mul(WP, M.rotX(0.6));
  const G = key ? GUN[key] : null;
  let gripR = G && G.grip ? P3(WP, 0, G.grip[0], G.grip[1]) : P3(C, 0.17, 0.3, -0.18);
  const hp = key ? handPos(key, p.lo && p.lo.att[key]) : null;
  let gripL = hp ? P3(WP, hp[0], hp[1], hp[2]) : P3(C, -0.16, 0.34, -0.17);
  if (bow) gripR = P3(WP, 0.012, 0, BOW.BRACE + BOW.PULL * ((p.fl & 2) ? 0.7 : 0));
  if (w && w.bolt && !dead && p.rl < 0.01) { // Repetieren: rechte Hand an den Kammerstängel, zurück und wieder vor
    const lp = seg((t - p.fireT) / (60 / w.rpm), CYC.BOLT[0], CYC.BOLT[1]), hk = Math.sin(lp * Math.PI), pull = Math.sin(seg(lp, 0.25, 0.75) * Math.PI);
    if (hk > 0) gripR = lerp3(gripR, P3(WP, 0.07, 0.03 + 0.02 * pull, 0.03 + 0.09 * pull), Math.min(1, hk * 1.6));
  }
  if (seat && seat.grips) { gripL = seat.grips[0]; gripR = seat.grips[1]; } // Lenker bzw. MG-Griffe
  if (emo >= 0) { const a = 0.13 * Math.min(1, emo * 4), sn = Math.sin(eph); gripR = P3(C, 0.26, 0.36 + a * sn, -0.34); gripL = P3(C, -0.26, 0.36 - a * sn, -0.34); }
  if (clK > 0.01) { gripR = lerp3(gripR, P3(C, 0.22, 0.58, -0.44), clK); gripL = lerp3(gripL, P3(C, -0.22, 0.58, -0.44), clK); }
  for (const s of [-1, 1]) {
    const S0 = P3(C, s * 0.2, 0.49, 0), tg = s > 0 ? gripR : gripL;
    const [el, hd] = ik2(S0, tg, 0.3, 0.28, dirB(s * 0.65, -1, 0.25));
    SP(IDENT, S0[0], S0[1], S0[2], 0.15, 0.15, 0.15, jacket, 31);
    LB(S0, el, 0.064, PRIM.tcyl, jacket, 31);
    const b0 = [S0[0] + (el[0] - S0[0]) * 0.3, S0[1] + (el[1] - S0[1]) * 0.3, S0[2] + (el[2] - S0[2]) * 0.3], b1 = [S0[0] + (el[0] - S0[0]) * 0.52, S0[1] + (el[1] - S0[1]) * 0.52, S0[2] + (el[2] - S0[2]) * 0.52];
    LB(b0, b1, 0.067, PRIM.cyl, p.col, 30); // Armbinde in Spielerfarbe
    if (det) SP(IDENT, el[0], el[1], el[2], 0.115, 0.115, 0.115, CH.pad, 33);
    LB(el, hd, 0.054, PRIM.tcyl, jacket, 31);
    const fx = hd[0] - el[0], fy = hd[1] - el[1], fz = hd[2] - el[2], fl = Math.hypot(fx, fy, fz) || 1;
    LB([hd[0] - fx / fl * 0.02, hd[1] - fy / fl * 0.02, hd[2] - fz / fl * 0.02], [hd[0] + fx / fl * 0.085, hd[1] + fy / fl * 0.085, hd[2] + fz / fl * 0.085], 0.046, PRIM.rbox, CH.glove, 33);
  }
  if (!dead && key) drawWeapon(WP, key, p.lo && p.lo.att[key], bow ? { draw: (p.fl & 2) ? 0.7 : 0 } : { bipod: p.crK || 0 }, em, null, p.lo && p.lo.skin && p.lo.skin[key]);
}
// Pose und Animation der eigenen Waffe
function vmPose(t) {
  const key = curKey(), mk_ = key || (me.slot === 6 ? toolKey() : NADE_KEYS[me.slot - 3]), G = GUN[mk_], st = key ? stOf(key) : null, w = key ? WEAPONS[key] : null;
  const P = { x: 0.16, y: -0.16, z: -0.4, rx: 0, ry: 0, rz: 0 }, an = {};
  let hand = key ? handPos(key, st && st.att) : null, gripHide = false, rhand = null, extra = null;
  if (st && st.bipod) an.bipod = smooth(seg(me.eyeH, PLAYER.EYE, PLAYER.EYEC));
  const a = smooth(me.ads);
  if (st && a > 0 && !w.melee) { P.x = lerp(P.x, 0, a); P.y = lerp(P.y, -sightY(key, st.sight) * VMS, a); P.z = lerp(P.z, -0.24 - sightZ(key, st.sight) * VMS, a); }
  const hs = Math.hypot(me.v[0], me.v[2]) / PLAYER.RUN, bobK = 1 - 0.85 * a;
  P.x += Math.sin(me.bob) * 0.008 * hs * bobK + me.swayX * (1 - 0.8 * a);
  P.y += Math.abs(Math.cos(me.bob)) * 0.009 * hs * bobK + me.swayY * (1 - 0.8 * a);
  if (!me.onGround) P.y += clamp(me.v[1] * 0.004, -0.03, 0.03) * bobK;
  const spr = smooth(me.sprintT);
  if (spr > 0) { P.x -= 0.03 * spr; P.y -= 0.05 * spr + Math.abs(Math.sin(me.bob)) * 0.012 * spr; P.rx -= 0.28 * spr; P.ry += 0.55 * spr; P.rz -= 0.18 * spr; }
  const sl = smooth(me.slideK || 0) * (1 - 0.8 * a);
  if (sl > 0) { P.rz += 0.16 * sl; P.x -= 0.015 * sl; P.y -= 0.012 * sl; P.rx += 0.04 * sl; }
  const sw = smooth((t - me.switchT) / 0.3);
  P.y -= (1 - sw) * 0.3; P.rx -= (1 - sw) * 0.7;
  const kick = Math.max(0, 1 - (t - me.fireT) * 10);
  if (w && !w.melee) { const sg = w.pattern ? 1.7 : 1; P.z += 0.045 * sg * kick * (1 - 0.5 * a) * (st ? st.recoil : 1); P.rx += 0.07 * sg * kick * (1 - 0.6 * a); }
  // Schlitten bleibt hinten, wenn die Pistole leer ist
  if (key === 'pistol' && me.ammo[me.slot] === 0) an.slide = [0, 0, 0.035];
  else if (key === 'pistol' && kick > 0.4) an.slide = [0, 0, 0.035 * kick];
  // Repetieren nach dem Schuss (Zeitplan CYC): Pumpe mit der linken Hand, Kammerstängel mit der rechten Hand
  const cy = me.cyc;
  if (w && cy && cy.key === key && !me.reload) {
    const ph = (t - cy.t0) / cy.iv;
    if (key === 'shotgun') {
      const c = Math.sin(seg(ph, CYC.PUMP[0], CYC.PUMP[1]) * Math.PI);
      if (c > 0) { an.pump = [0, 0, 0.11 * c]; if (hand) hand[2] += 0.11 * c; P.rz -= 0.07 * c * (1 - 0.6 * a); P.z += 0.015 * c; P.y -= 0.008 * c; }
    } else if (w.bolt) rhand = boltPose(seg(ph, CYC.BOLT[0], CYC.BOLT[1]), G, P, an, a);
  }
  const r = me.reload;
  if (r && r.kind === 'mag' && G) {
    const k = clamp((t - r.t0) / r.dur, 0, 1), u = k * (r.empty ? 1 : 0.76), bolt = w && w.bolt;
    const tin = smooth(seg(u, 0, 0.12)), tout = r.empty ? smooth(seg(u, bolt ? 0.93 : 0.88, 1)) : smooth(seg(u, 0.66, 0.76)), tilt = tin * (1 - tout);
    P.rz += 0.62 * tilt; P.rx += 0.05 * tilt; P.ry += 0.25 * tilt; P.y += 0.06 * tilt; P.x -= 0.07 * tilt;
    let mdy = 0, hide = false;
    if (u >= 0.12 && u < 0.28) mdy = -0.42 * Math.pow(seg(u, 0.12, 0.28), 2);
    else if (u >= 0.28 && u < 0.44) hide = true;
    else if (u >= 0.44 && u < 0.62) mdy = -0.3 * (1 - smooth(seg(u, 0.44, 0.6)));
    if (hide) an.mag = 'hide'; else if (mdy) an.mag = [0, mdy, 0];
    const mb = G.magB, atMag = [0, mb[0] - 0.02 + (hide ? -0.45 : mdy), mb[1] + 0.01];
    const hk = u < 0.1 ? smooth(seg(u, 0.03, 0.1)) : u < 0.62 ? 1 : 1 - smooth(seg(u, 0.62, 0.72));
    if (hand) hand = lerp3(hand, atMag, hk); else hand = atMag;
    // Modelle ohne eigenes Magazin-Teil (Repetierer): Magazin in der Hand mitzeichnen
    if (MD.guns[key] && !MD.guns[key].mag && u > 0.12 && u < 0.6) extra = { mag: [0, mb[0] + 0.035 + (hide ? -0.45 : mdy), mb[1]] };
    // Magazin einschlagen: kurzer Ruck nach oben
    const sl = Math.sin(seg(u, 0.58, 0.68) * Math.PI); P.y += 0.016 * sl; P.rx -= 0.07 * sl;
    if (r.empty && bolt) rhand = boltPose(seg(u, RLB[0], RLB[1]), G, P, an, a);
    else if (r.empty && key !== 'pistol') { // Spannhebel mit der linken Hand zurückziehen und losschnellen lassen
      const ch = CHG[key] || [0, 0.06, 0.08], h2 = smooth(seg(u, 0.68, 0.74)) * (1 - smooth(seg(u, 0.84, 0.9)));
      const pull = smooth(seg(u, 0.74, 0.79)) * (1 - seg(u, 0.8, 0.815));
      hand = lerp3(hand, [ch[0] + (ch[0] > 0 ? 0.02 : ch[0] < 0 ? -0.02 : 0), ch[1] + 0.01, ch[2] + 0.02 + 0.05 * pull], h2);
      an.bolt = [0, 0, 0.06 * pull]; P.rz -= 0.12 * h2 * (ch[0] < 0 ? -1 : 1); P.z += 0.012 * pull;
      P.rx -= 0.04 * Math.sin(seg(u, 0.8, 0.86) * Math.PI);
    }
    if (key === 'pistol' && r.empty) { // Schlitten fängt, Fanghebel löst
      an.slide = u < 0.8 ? [0, 0, 0.035] : [0, 0, 0.035 * (1 - seg(u, 0.8, 0.83))];
      const j = Math.sin(seg(u, 0.8, 0.88) * Math.PI); P.rx -= 0.08 * j; P.z += 0.012 * j;
    }
  } else if (r && r.kind === 'shell') {
    const up = smooth(seg(t - r.t0, 0, 0.3)), down = r.endAt ? smooth(seg(t, r.endAt - 0.4, r.endAt - 0.05)) : 0, tilt = up * (1 - down);
    P.rz -= 0.55 * tilt; P.rx += 0.12 * tilt; P.y -= 0.03 * tilt;
    const port = [0, G.magB[0] - 0.03, G.magB[1] + 0.02], low = [0.06, -0.32, 0.12];
    if (!r.endAt) {
      const ph = 1 - clamp((r.next - t) / r.per, 0, 1);
      const dn = ph < 0.4 ? smooth(ph / 0.4) : ph < 0.82 ? 1 - smooth((ph - 0.4) / 0.42) : 0;
      const hp = lerp3(port, low, dn); hp[2] -= ph > 0.82 ? (ph - 0.82) / 0.18 * 0.05 : 0;
      hand = lerp3(hand, hp, up);
      // Patrone zwischen den Fingern, bis sie im Ladefenster verschwindet; Waffe wippt beim Eindrücken
      if (ph > 0.3 && ph < 0.95 && up > 0.5) extra = { shell: [hand[0] + 0.006, hand[1] + 0.048, hand[2] - 0.02] };
      const j = Math.sin(seg(ph, 0.84, 0.98) * Math.PI); P.y += 0.008 * j; P.rz -= 0.03 * j;
    } else if (r.empty) {
      const c = Math.sin(seg(t, r.endAt - 0.33, r.endAt - 0.05) * Math.PI);
      an.pump = [0, 0, 0.11 * c]; if (hand) hand[2] += 0.11 * c; P.z += 0.012 * c;
    }
  } else if (r && r.kind === 'cyl') {
    const k = clamp((t - r.t0) / r.dur, 0, 1);
    const open = smooth(seg(k, 0.05, 0.18)) * (1 - smooth(seg(k, 0.78, 0.88)));
    an.cyl = [-0.058 * open, 0, 0];
    const up = smooth(seg(k, 0.18, 0.28)) * (1 - smooth(seg(k, 0.36, 0.46)));
    P.rx += 0.8 * up; P.rz += 0.35 * open; P.y += 0.04 * open; P.x -= 0.04 * open;
    const cylP = G.cylC ? [-0.07, G.cylC[1], G.cylC[2]] : [-0.07, 0.028, 0.02], low = [-0.05, -0.3, 0.1];
    const hk = smooth(seg(k, 0.4, 0.58)) * (1 - smooth(seg(k, 0.72, 0.8)));
    hand = lerp3(hand, lerp3(low, cylP, hk), smooth(seg(k, 0.36, 0.45)) * (1 - smooth(seg(k, 0.8, 0.92))));
    // Schnelllader mit sechs Patronen in der Hand; Trommel zuklappen mit Ruck
    if (k > 0.4 && k < 0.66) extra = { rounds: [hand[0] - 0.005, hand[1] + 0.03, hand[2] - 0.02] };
    const j = Math.sin(seg(k, 0.82, 0.9) * Math.PI); P.rz -= 0.1 * j; P.y += 0.01 * j;
  } else if (r && r.kind === 'rocket') { // neue Rakete vorne aufstecken
    const k = clamp((t - r.t0) / r.dur, 0, 1), dip = Math.sin(k * Math.PI);
    P.rx += 0.35 * dip; P.y -= 0.07 * dip; P.rz += 0.25 * dip; P.x -= 0.03 * dip;
    const slideIn = -0.45 * (1 - smooth(seg(k, 0.45, 0.8)));
    an.war = k < 0.42 ? 'hide' : [0, 0, slideIn];
    const hk = smooth(seg(k, 0.15, 0.4)) * (1 - smooth(seg(k, 0.82, 0.95)));
    hand = lerp3(hand || [0, -0.09, -0.26], [0, k < 0.42 ? -0.25 : 0.02, k < 0.42 ? -0.55 : -0.8 + slideIn], hk);
  }
  if (key === 'rpg' && !r && me.ammo[6] <= 0) an.war = 'hide';
  if (key === 'sword') { // Schwert schräg nach oben gehalten, Hieb von rechts oben nach links unten
    const k = (t - me.swingT) / 0.42; hand = null;
    P.x += 0.09; P.y -= 0.08; P.z += 0.02; P.rx += 0.55; P.rz -= 0.35;
    if (k >= 0 && k < 1) { const s = Math.sin(k * Math.PI), u = smooth(k); P.rx -= 1.6 * s; P.ry += 0.5 * s + 0.4 * u * (1 - u); P.x -= 0.28 * s; P.z -= 0.14 * s; P.rz -= 0.7 * s; }
  }
  if (key === 'tomahawk') { // schräg nach oben gehalten, Hieb von oben nach unten; Wurf holt aus und lässt los
    hand = null;
    P.x += 0.05; P.y -= 0.03; P.z += 0.04; P.rx += 0.55; P.rz -= 0.18;
    const k = (t - me.swingT) / 0.34;
    if (k >= 0 && k < 1) { const s = Math.sin(k * Math.PI), u = smooth(k); P.rx -= 1.5 * s; P.y -= 0.05 * s; P.z -= 0.16 * s; P.x -= 0.1 * s * u; P.rz += 0.3 * s; }
    const q = (t - (me.tomaThrowT || -9)) / 0.32;
    if (q >= 0 && q < 1) { const wind = Math.sin(clamp(q / 0.4, 0, 1) * Math.PI / 2), rel = smooth(seg(q, 0.4, 1)); P.rx += 0.9 * wind - 2.2 * rel; P.y += 0.06 * wind - 0.1 * rel; P.z += 0.08 * wind - 0.25 * rel; }
    if (me.tomaOut && q >= 0.45) { gripHide = true; an.toma = 'hide'; }
  }
  if (key === 'knife') {
    const k = (t - me.swingT) / 0.28; hand = null;
    if (k >= 0 && k < 1) { const s = Math.sin(k * Math.PI); P.ry = s * 1.1; P.x -= s * 0.2; P.z -= s * 0.18; P.rz = -s * 0.6; }
    P.x += 0.04;
  }
  if (!key && mk_ === 'hook') {
    hand = GUN.hook.hand.slice(); P.x -= 0.02; P.y += 0.01;
    const kk = Math.max(0, 1 - (t - me.fireT) * 7); P.z += 0.06 * kk; P.rx += 0.16 * kk;
    if (me.hook || me.toolN <= 0) an.claw = 'hide';
    if (me.hook && me.hook.ph !== 'fly') { P.rx += 0.12; P.y += 0.02; }
  } else if (!key) {
    const k = (t - me.throwT) / 0.3;
    if (k >= 0 && k < 1.2) { P.z -= Math.sin(clamp(k, 0, 1) * Math.PI) * 0.3; P.y += k * 0.1; if (k > 0.35) gripHide = true; }
    P.y += 0.02;
    if (mk_ === 'molotov' && me.toolN <= 0) gripHide = true;
  }
  if (me.climb) { const c = me.climb, k = Math.sin(clamp((t - c.t0) / (c.dA + c.dB), 0, 1) * Math.PI); P.y -= 0.22 * k; P.rx -= 0.7 * k; P.rz += 0.3 * k; }
  return { key, mk: mk_, G, st, P, an, hand, rhand, extra, hide: gripHide };
}
// Spannhebel (Waffenkoordinaten) für das Leer-Nachladen: M4 oben hinten, AR-47 rechts, Viper und Brute links
const CHG = { smg: [-0.03, 0.035, -0.1], m4: [-0.025, 0.061, 0.1], ak: [0.03, 0.045, -0.1], lmg: [-0.03, 0.06, -0.1] };
function drawArm(m, hp, sleeve, right) {
  // Handschuh mit Knöcheln, Bündchen und Tarnärmel (Ärmel als verjüngte Röhre vom Handgelenk zum Ellbogen)
  const sc = Math.hypot(m[0], m[1], m[2]), sl = mixC(sleeve, [0.36, 0.36, 0.3], 0.28);
  drawPrim(M.box(m, hp[0], hp[1] - 0.004, hp[2] + 0.006, 0.066, 0.072, 0.095, TMP), PRIM.rbox, CH.glove, 0, 33);
  drawPrim(M.box(m, hp[0] + (right ? -0.03 : 0.03), hp[1] + 0.012, hp[2] - 0.01, 0.03, 0.05, 0.07, TMP), PRIM.rbox, CH.pad, 0, 33);
  const ex = right ? 0.012 : -0.07, ey = right ? -0.06 : -0.05, ez = right ? 0.2 : 0.17, len = right ? 0.34 : 0.32;
  const w0 = M.pt(m, hp[0] + ex * 0.15, hp[1] + ey * 0.15 - 0.004, hp[2] + 0.04), w1 = M.pt(m, hp[0] + ex * 0.3, hp[1] + ey * 0.3, hp[2] + 0.075);
  const e1 = M.pt(m, hp[0] + ex * 2, hp[1] + ey * 2, hp[2] + ez - len / 2 + len);
  drawPrim(limbM(w0, w1, 0.037 * sc), PRIM.cyl, CH.strap, 0, 33);
  drawPrim(limbM(e1, w1, 0.047 * sc), PRIM.tcyl, sl, 0, 31);
  const b0 = M.pt(m, hp[0] + ex * 1.6, hp[1] + ey * 1.6, hp[2] + 0.36), b1 = M.pt(m, hp[0] + ex * 1.75, hp[1] + ey * 1.75, hp[2] + 0.42);
  drawPrim(limbM(b0, b1, 0.05 * sc), PRIM.cyl, sleeve, 0, 30);
}
function drawViewmodel(t, camW, lenses) {
  if (!me.alive || overlayNow() || me.emote || me.missile || (me.veh && mySeat() !== 'ride')) return null;
  if (curKey() === 'bow') { drawBowVM(t, camW); return null; }
  const V = vmPose(t), P = V.P;
  if (V.hide || !V.G) return null;
  let m = M.mul(camW, M.trans(P.x, P.y, P.z));
  if (P.rx) m = M.mul(m, M.rotX(P.rx)); if (P.ry) m = M.mul(m, M.rotY(P.ry)); if (P.rz) m = M.mul(m, M.rotZ(P.rz));
  m = M.box(m, 0, 0, 0, VMS, VMS, VMS);
  const att = V.st ? V.st.att : null;
  drawWeapon(m, V.mk, att, V.an, 0, lenses, me.lo.skin && me.lo.skin[V.mk]);
  const mine = players.get(myId), sleeve = mine ? mine.col : K.dark2, gr = V.G.grip || [-0.05, 0.03];
  const rh = V.rhand ? lerp3([0, gr[0], gr[1]], V.rhand.p, V.rhand.k) : [0, gr[0], gr[1]];
  drawArm(m, rh, sleeve, true);
  if (V.hand) drawArm(m, V.hand, sleeve, false);
  const X = V.extra;
  if (X && X.mag) drawBox(M.box(m, X.mag[0], X.mag[1], X.mag[2], 0.024, 0.075, 0.058, TMP), K.dark, 0);
  if (X && X.shell) { const p = X.shell; drawBox(M.box(m, p[0], p[1], p[2], 0.024, 0.024, 0.062, TMP), [0.72, 0.12, 0.1], 0); drawBox(M.box(m, p[0], p[1], p[2] + 0.036, 0.026, 0.026, 0.014, TMP), K.brass, 0, 1, 14); }
  if (X && X.rounds) for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283, p = X.rounds; drawBox(M.box(m, p[0] + Math.cos(an) * 0.012, p[1] + Math.sin(an) * 0.012, p[2], 0.009, 0.009, 0.03, TMP), K.brass, 0, 1, 14); }
  if (V.key && V.key !== 'knife' && t - fx.vmFlash < 0.045 && !V.st.sup && !V.st.noflash) return M.pt(m, 0, V.G.muz[0], muzzleZ(V.key, att) - 0.05);
  return null;
}
function drawPreview(t, camW, asp, lenses) {
  if (!LO.open || innerWidth < 900) return;
  const k = LO.edit, a = LO.draft.att[k];
  const ds = 1.0, x = Math.tan(28 * Math.PI / 180) * ds * asp * 0.42;
  let m = M.mul(camW, M.trans(x, -0.04, -ds));
  m = M.mul(m, M.rotY(-Math.PI / 2 + Math.sin(t * 0.6) * 0.45));
  m = M.mul(m, M.rotX(0.12));
  let [z0, z1] = gunZR(k);
  z0 = Math.min(z0, muzzleZ(k, a));
  const sc = clamp(0.5 / (z1 - z0), 0.4, 1.3);
  m = M.box(m, 0, 0, -(z0 + z1) / 2 * sc, sc, sc, sc);
  drawWeapon(m, k, a, null, 0, lenses, LO.draft.skin && LO.draft.skin[k]);
}
// Glückspaket: Kiste bzw. gezogene Waffe groß in der Bildmitte
function drawShowcase(t, camW, lenses) {
  let m = M.mul(camW, M.trans(0, 0.1, -1.05));
  if (PK.phase !== 'done') {
    const shake = PK.phase === 'spin' ? Math.sin(t * 40) * 0.02 * (1 - clamp((t - PK.t0) / PK.dur, 0, 1)) : 0;
    m = M.mul(M.mul(m, M.rotY(t * 0.8 + shake * 4)), M.rotX(0.25 + Math.sin(t * 1.3) * 0.06 + shake));
    const gold = [1, 0.78, 0.25];
    drawBox(M.box(m, 0, 0, 0, 0.34, 0.22, 0.22, TMP), [0.14, 0.15, 0.18], 0, 1, 14);
    drawBox(M.box(m, 0, 0.115, 0, 0.36, 0.02, 0.24, TMP), [0.2, 0.21, 0.25], 0, 1, 14);
    for (const x of [-0.12, 0.12]) drawBox(M.box(m, x, 0, 0, 0.03, 0.235, 0.235, TMP), gold, 0, 1, 14);
    drawBox(M.box(m, 0, 0, 0, 0.345, 0.03, 0.235, TMP), gold, 0, 1, 14);
    drawBox(M.box(m, 0, 0.02, -0.115, 0.06, 0.07, 0.02, TMP), [1, 0.9, 0.5], 0.8);
    return;
  }
  const inf = S.skinInfo(PK.item); if (!inf) return;
  const k = inf.w, a = savedLo.att[k] || null;
  const [z0, z1] = gunZR(k);
  const sc = clamp(0.62 / (z1 - z0), 0.4, 1.6), age = t - PK.doneAt, pop = 0.6 + 0.4 * smooth(age / 0.5);
  m = M.mul(m, M.rotY(-Math.PI / 2 + Math.sin(t * 0.7) * 0.5));
  m = M.mul(m, M.rotX(0.1));
  m = M.box(m, 0, 0, -(z0 + z1) / 2 * sc * pop, sc * pop, sc * pop, sc * pop);
  drawWeapon(m, k, a, null, 0, lenses, inf.f);
}
let lastT = now(), curFov = SET.fov;
function frame() {
  requestAnimationFrame(frame);
  const t = now(); let dt = t - lastT; lastT = t; if (dt > 0.05) dt = 0.05; if (dt <= 0) return;
  // --- Simulation
  for (const p of players.values()) {
    if (p.id === myId) {
      p.pos = me.p; p.yaw = me.emote ? me.emote.yaw : me.yaw; p.alive = me.alive;
      if (!me.emote && !me.missile && p.fl === 32) p.fl = 0;
      if (me.veh && me.alive && !me.emote && !me.missile) { const v = myVeh(), vk = mySeat(); Object.assign(p, { yaw: vk === 'drive' ? v.yaw + clamp(me.vcam, -1.2, 1.2) : me.yaw, pitch: me.pitch, fl: 1 | (me.jugg ? 64 : 0), speed: 0, crK: 0, slK: 0, airK: 0, rl: 0, slot: vk === 'ride' ? me.slot : 0, lvl: me.lvl, lo: me.lo, protUntil: me.protUntil }); }
      if (me.emote || me.missile) Object.assign(p, { pitch: 0, fl: (me.emote ? 32 : 0) | (me.jugg ? 64 : 0), emT0: me.emote ? me.emote.t0 : 0, speed: 0, crK: 0, slK: 0, airK: 0, rl: 0, slot: me.slot, lvl: me.lvl, lo: me.lo, protUntil: me.protUntil });
      if (me.alive) { const h = me.kh || (me.kh = []); if (!h.length || t - h[h.length - 1].t >= 1 / 30) { h.push({ t, pos: me.p.slice(), yaw: me.yaw, pitch: me.pitch, fl: me.crouch ? 1 : 0, slot: me.slot }); while (t - h[0].t > 5) h.shift(); } }
      continue;
    }
    const s = p.snaps, rt = t - NETSTAT.interp;
    while (s.length > 2 && s[1].t <= rt) s.shift();
    if (s.length && p.alive) {
      const a = s[0], b = s[1] || s[0], span = b.t - a.t;
      const k = span > 1e-4 ? clamp((rt - a.t) / span, 0, 1) : 1;
      if (span > 1e-4) {
        p.vel = [(b.p[0] - a.p[0]) / span, (b.p[1] - a.p[1]) / span, (b.p[2] - a.p[2]) / span];
      }
      const ex = rt > b.t && p.vel ? Math.min(0.075, rt - b.t) : 0;
      const vx = p.vel ? clamp(p.vel[0], -14, 14) : 0, vy = p.vel ? clamp(p.vel[1], -14, 14) : 0, vz = p.vel ? clamp(p.vel[2], -14, 14) : 0;
      p.pos = [lerp(a.p[0], b.p[0], k) + vx * ex, lerp(a.p[1], b.p[1], k) + vy * ex, lerp(a.p[2], b.p[2], k) + vz * ex];
      let dy = b.yaw - a.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      p.yaw = a.yaw + dy * k; p.pitch = lerp(a.pitch, b.pitch, k); p.fl = b.fl; p.slot = b.slot;
      p.rl = clamp(p.rl + ((p.fl & 8) ? 5 : -5) * dt, 0, 1);
      // Posen weich überblenden: ducken, rutschen, in der Luft
      p.crK = clamp((p.crK || 0) + ((p.fl & 1) && !(p.fl & 16) ? 7 : -7) * dt, 0, 1);
      p.slK = clamp((p.slK || 0) + ((p.fl & 16) ? 9 : -5) * dt, 0, 1);
      p.airK = clamp((p.airK || 0) + ((p.fl & 4) ? 6 : -9) * dt, 0, 1);
      p.clK = clamp((p.clK || 0) + ((p.fl & 128) ? 9 : -6) * dt, 0, 1);
      if ((p.fl & 16) && !p.wasSl) Snd.slide(p.pos, 0.8);
      p.wasSl = !!(p.fl & 16);
      if (p.fl & 32) { if (!p.emT0) p.emT0 = t; const b = Math.floor((t - p.emT0) * EMOTE.BPS); if (b !== p.emB) { p.emB = b; Snd.emote(p.pos, b & 1); } } else p.emT0 = 0;
      if (p.wasSl && Math.random() < dt * 25) slideDust(p.pos, [(p.pos[0] - (p.prev || p.pos)[0]) / dt, 0, (p.pos[2] - (p.prev || p.pos)[2]) / dt], 1);
      const cv = b.ab && VH.get(b.ab[0]), lo = p.abl; p.abv = cv || null; p.abl = null;
      if (cv) { const q = a.ab && a.ab[0] === b.ab[0] ? a.ab : b.ab; p.abl = [lerp(q[1], b.ab[1], k), lerp(q[2], b.ab[2], k), lerp(q[3], b.ab[3], k)]; p.pos = S.vehMat(cv, p.abl[0], p.abl[1], p.abl[2]); p.prev = lo ? S.vehMat(cv, lo[0], lo[1], lo[2]) : p.pos; }
      if (p.prev) { const sp = Math.hypot(p.pos[0] - p.prev[0], p.pos[2] - p.prev[2]) / dt; p.speed = lerp(p.speed, sp, 0.2); const ph = p.phase; p.phase += p.speed * dt * 2.1; if (p.speed > 4.2 && Math.floor(ph / Math.PI) !== Math.floor(p.phase / Math.PI)) Snd.step(p.pos, 0.3); }
      p.prev = p.pos;
      kcRecord(p, t, p.pos, p.yaw, p.pitch, p.fl, p.slot);
    }
  }
  vehInterp(t, dt);
  for (const p of players.values()) if (p.id !== myId && p.abv && p.abl) p.pos = S.vehMat(p.abv, p.abl[0], p.abl[1], p.abl[2]);
  flugTick(t, dt); luftFog(dt);
  if (joined) {
    if (me.alive && gameState === 'play' && !rdFrozen() && !RDc.bactOn) moveMe(t, dt); else { me.v = [0, 0, 0]; if (rdFrozen() && me.alive) me.sprintT = 0; }
    weaponTick(t, dt);
    rangeTick(t, dt);
    if (mode === 'zombies') { zTickClient(t, dt); zUseTick(t); }
    netSend(t);
    if (!me.alive && me.loAt && t >= me.loAt && !PK.open && !(SHOP.open && luft()) && gameState !== 'lobby') { me.loAt = 0; if (!LO.open) openLoadout('spawn'); }
    if (PK.open) packTick(t);
    if (softLock && locked) { const e = 0.12; let r = 0; if (mouseX < e) r = (e - mouseX) / e; else if (mouseX > 1 - e) r = -(mouseX - (1 - e)) / e; me.yaw += r * 2.6 * dt; }
  }
  me.swayX *= Math.exp(-dt * 8); me.swayY *= Math.exp(-dt * 8);
  for (let i = nades.length - 1; i >= 0; i--) { const n = nades[i], b0 = n.bounced; S.stepNade(n, dt); if (n.bounced !== b0) Snd.bounce(n.p); if (t - n.t0 > 4) nades.splice(i, 1); }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; } p.v[1] -= p.g * dt; p.p[0] += p.v[0] * dt; p.p[1] += p.v[1] * dt; p.p[2] += p.v[2] * dt; }
  if (parts.length > 500) parts.splice(0, parts.length - 500);
  stepObjs(dt);
  stepArrows(t, dt); arrowFx(t, dt); tomaTick(t);
  stepRockets(t, dt);
  missileTick(t, dt); airTick(t);
  DRONES = DRONES.filter(d => t < d.until);
  if (me.emote) emoteTick(t);
  for (let i = smokes.length - 1; i >= 0; i--) if (t - smokes[i].t0 > NADES.smoke.duration) smokes.splice(i, 1);
  me.shake = Math.max(0, me.shake - dt * 2.2);

  // --- Kamera
  resize();
  const W = canvas.width, H = canvas.height, asp = W / H;
  let eye, yaw, pitch, camB = null;
  const key = curKey(), st = key && me.alive ? stOf(key) : null;
  curFov = SET.fov / (st ? lerp(1, st.zoom, smooth(me.ads)) : 1) + (me.alive ? 6 * smooth(me.slideK || 0) * (1 - smooth(me.ads)) : 0);
  const KV = !me.alive && KC ? kcView(t) : null; // Killcam: Sicht und Waffe des Gegners
  kcOv = KV && KV.overlay ? KV.st.sight : '';
  if (KV && KV.zoom > 1) curFov = SET.fov / KV.zoom;
  if (me.alive && me.missile) curFov = 78;
  const specOnly = joined && !me.everSpawned && !me.alive && gameState === 'play' && (roundMode() || mode === 'zombies') ? specCam(dt) : null;
  if (specOnly) { eye = specOnly.eye; yaw = specOnly.yaw; pitch = specOnly.pitch; }
  else if (joined && me.everSpawned) {
    if (me.alive && me.missile) { eye = me.missile.p.slice(); yaw = me.missile.yaw; pitch = me.missile.pitch; }
    else if (me.alive && me.emote) {
      me.pitch = clamp(me.pitch, -0.75, 0.45);
      const tg = [me.p[0], me.visY + 1.1, me.p[2]], bb = basis(me.yaw, me.pitch);
      const h = S.rayBoxes(tg[0], tg[1], tg[2], -bb.f[0], -bb.f[1], -bb.f[2], 2.5), dist = h ? Math.max(0.7, h.t - 0.25) : 2.2;
      eye = [tg[0] - bb.f[0] * dist, tg[1] - bb.f[1] * dist, tg[2] - bb.f[2] * dist]; yaw = me.yaw; pitch = me.pitch;
    } else if (me.alive && me.veh && mySeat() !== 'ride') { const vc = vehCam() || { eye: eyePos(), yaw: me.yaw, pitch: me.pitch }; eye = vc.eye; yaw = vc.yaw; pitch = vc.pitch; camB = vc.b || null; }
    else if (me.alive) { eye = eyePos(); yaw = me.yaw; pitch = me.pitch; if (me.ab && VH.get(me.ab.v)) camB = lookBasis(); }
    else if (kcCam(t)) { const c = kcCam(t); eye = c.eye; yaw = c.yaw; pitch = c.pitch; }
    else if (!KC && t - me.deadAt > 1.2 && specCam(dt)) { const c = specCam(dt); eye = c.eye; yaw = c.yaw; pitch = c.pitch; }
    else {
      const age = t - me.deadAt, k = smooth(age / 0.8);
      eye = [me.p[0], me.p[1] + lerp(me.eyeH, 0.45, k), me.p[2]];
      const kp = players.get(me.killerId);
      if (kp && kp.id !== myId && kp.alive) { let ty = Math.atan2(-(kp.pos[0] - me.p[0]), -(kp.pos[2] - me.p[2])) - me.yaw; while (ty > Math.PI) ty -= 2 * Math.PI; while (ty < -Math.PI) ty += 2 * Math.PI; me.yaw += ty * Math.min(1, dt * 3); }
      yaw = me.yaw; pitch = lerp(me.pitch, 0.1, k);
    }
    yaw += (Math.random() - 0.5) * me.shake * 0.05; pitch += (Math.random() - 0.5) * me.shake * 0.05;
  } else { const a = t * 0.05, R = MAP.HX * 0.9; eye = [Math.sin(a) * R, MAP.HX * 0.42, Math.cos(a) * R * 0.85]; yaw = a; pitch = -0.38; }
  const b = camB || basis(yaw, pitch), fovR = curFov * Math.PI / 180;
  if (me.alive && me.slideK > 0) { // beim Rutschen kippt die Kamera leicht zur Seite
    const rl = 0.075 * smooth(me.slideK) * (1 - 0.6 * smooth(me.ads)), c = Math.cos(rl), s = Math.sin(rl), r = b.r, u = b.u;
    b.r = [r[0] * c + u[0] * s, r[1] * c + u[1] * s, r[2] * c + u[2] * s]; b.u = [u[0] * c - r[0] * s, u[1] * c - r[1] * s, u[2] * c - r[2] * s];
  }
  cam.p = eye; cam.r = b.r; cam.yaw = yaw; cam.pitch = pitch;
  const kcOn = !!(KC && t >= KC.t0);
  if (KV) kcShots(t, KV, eye, b);
  const selfVis = kcOn || (me.alive && (me.emote || me.missile || (me.veh && mySeat() !== 'ride' && !vT(myVeh()).fixed && !(fly(myVeh()) && !FLG.chase))));
  const proj = M.persp(fovR, asp, 0.06, MAP.big ? 900 : 500), view = viewMatrix(eye, b), vp = M.mul(proj, view);
  if (!sdMarks(vp)) cpMarks(vp);
  const env = MAP.env, sun = env.sun;
  const flashI = Math.max(0, 1 - (t - fx.lightT) / 0.07) * fx.lightI;
  // --- Schattenpass
  const shadows = SH.on && SET.q !== 'niedrig';
  if (MAP.big && shadows) setupLight(eye);
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
  if (shadows) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, SH.fb); gl.viewport(0, 0, SH.size, SH.size);
    gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(PSH.p); curProg = PSH;
    gl.uniformMatrix4fv(PSH.u.uL, false, SH.L); gl.uniformMatrix4fv(PSH.u.uM, false, IDENT);
    gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf);
    gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0);
    gl.drawArrays(gl.TRIANGLES, 0, solidVerts);
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    kcApply(t);
    for (const p of players.values()) { if ((p.id === myId && !selfVis) || (!p.alive && kcOn)) continue; drawPlayer(p, t); }
    kcRestore();
    for (const v of VH.values()) if (Math.hypot(v.p[0] - eye[0], v.p[2] - eye[2]) < 160) drawVehicle(v, t);
    drawFlug(t); drawLuftBox(t);
    if (mode === 'zombies') {
      if (ZM.ok) drawZombiesGL(t, true); else { for (const z of ZB.list.values()) drawZombie(z, t, 0); for (const c of ZB.corpses) drawZombie(c, t, 1); }
      for (const u of ZB.turrets.values()) drawTurret(u, t);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  gl.viewport(0, 0, W, H);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  // --- Himmel
  gl.disable(gl.DEPTH_TEST); gl.useProgram(PS.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const th = Math.tan(fovR / 2);
  gl.uniform3fv(PS.u.uF, b.f); gl.uniform3f(PS.u.uR, b.r[0] * th * asp, b.r[1] * th * asp, b.r[2] * th * asp); gl.uniform3f(PS.u.uU, b.u[0] * th, b.u[1] * th, b.u[2] * th);
  gl.uniform3fv(PS.u.uSun, sun); gl.uniform3fv(PS.u.uZ, env.skyZ); gl.uniform3fv(PS.u.uH, env.skyH); gl.uniform3fv(PS.u.uSC, env.sunC);
  gl.uniform1f(PS.u.uT, t); gl.uniform1f(PS.u.uCl, env.clouds);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  // --- Welt
  gl.enable(gl.DEPTH_TEST); gl.useProgram(PW.p); curProg = PW; curEmis = curAlpha = -1;
  gl.uniformMatrix4fv(PW.u.uVP, false, vp); gl.uniformMatrix4fv(PW.u.uL, false, SH.L);
  gl.uniform3fv(PW.u.uCam, eye); gl.uniform3fv(PW.u.uSun, sun); gl.uniform3fv(PW.u.uSunCol, env.sunCol); gl.uniform3fv(PW.u.uAmbT, env.ambT); gl.uniform3fv(PW.u.uAmbB, env.ambB);
  gl.uniform3fv(PW.u.uFog, env.fog); gl.uniform1f(PW.u.uFogD, env.fogD * (me.missile && me.alive ? 0.35 : 1)); gl.uniform3fv(PW.u.uSkyZ, env.skyZ); gl.uniform3fv(PW.u.uSkyH, env.skyH);
  gl.uniform4f(PW.u.uFlash, fx.lightP[0], fx.lightP[1], fx.lightP[2], flashI);
  gl.uniform1f(PW.u.uShadowOn, shadows ? 1 : 0); gl.uniform1f(PW.u.uShade, 1); gl.uniform1f(PW.u.uSMS, shadows ? 0.75 / SH.size : 0); gl.uniform1f(PW.u.uSMR, shadows ? SH.size : 1); gl.uniform1f(PW.u.uNO, shadows ? 125 / SH.size : 0.06);
  const det = detailOn();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadows ? SH.tex : null); gl.uniform1i(PW.u.uSM, 0);
  gl.uniform1i(PW.u.uD1, 1); gl.uniform1i(PW.u.uD2, 2); gl.uniform1i(PW.u.uAO, 3);
  gl.uniform1f(PW.u.uDet, det ? 1 : 0); gl.uniform1f(PW.u.uAOn, det && AO.tex ? 1 : 0);
  if (det) {
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, DT.d1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, DT.d2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, AO.tex);
    if (AO.tex) { gl.uniform3fv(PW.u.uAO0, AO.o); gl.uniform4fv(PW.u.uAOn4, AO.n); gl.uniform3fv(PW.u.uAOs, AO.s); }
    gl.activeTexture(gl.TEXTURE0);
  }
  gl.uniformMatrix4fv(PW.u.uM, false, IDENT); gl.uniform1f(PW.u.uEmis, 0); gl.uniform1f(PW.u.uAlpha, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 44, 12);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 44, 36);
  gl.drawArrays(gl.TRIANGLES, 0, allVerts);
  // --- bewegliche Objekte (ohne Oberflächenstruktur: die liegt in Weltkoordinaten und würde über sie hinweggleiten)
  gl.uniform1f(PW.u.uDet, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  curEmis = curAlpha = -1;
  kcApply(t);
  const heat = (kcOv || (overlayNow() && st && st.sight)) === 'thermal';
  if (heat) gl.uniform1f(PW.u.uHot, 1);
  for (const p of players.values()) if ((p.id !== myId || selfVis) && (p.alive || !kcOn)) drawPlayer(p, t);
  if (heat) gl.uniform1f(PW.u.uHot, 0);
  kcRestore();
  for (const v of VH.values()) if (Math.hypot(v.p[0] - eye[0], v.p[2] - eye[2]) < (fly(v) ? 700 : 260)) drawVehicle(v, t);
  drawFlug(t); drawLuftBox(t); for (const v of crafts()) drawScreens(v, t, vp);
  drawGads(t); drawRockets(t); if (mode === 'zombies') drawZWorld(t);
  drawBomb(t); drawSites(t); drawHooks(t);
  drawArrows(); drawApicks(t);
  drawKs(t);
  for (let i = 0; i < items.length && !roundMode(); i++) {
    if (!items[i] || !MAP.items[i]) continue; const ip = MAP.items[i];
    const m = M.mul(M.trans(ip[0], ip[1] + 0.45 + Math.sin(t * 2 + i) * 0.08, ip[2]), M.rotY(t * 1.2));
    drawBox(M.box(m, 0, 0, 0, 0.42, 0.28, 0.42, TMP), [0.95, 0.95, 0.95], 0.35);
    drawBox(M.box(m, 0, 0, 0, 0.3, 0.3, 0.1, TMP), [0.1, 0.75, 0.2], 0.6); drawBox(M.box(m, 0, 0, 0, 0.1, 0.3, 0.3, TMP), [0.1, 0.75, 0.2], 0.6);
    drawBox(M.box(m, 0, 0, 0, 0.44, 0.1, 0.1, TMP), [0.1, 0.75, 0.2], 0.6); drawBox(M.box(m, 0, 0, 0, 0.1, 0.1, 0.44, TMP), [0.1, 0.75, 0.2], 0.6);
  }
  if (mode === 'range') { for (const g of RG.fixed) drawTarget(g, t); for (const g of RG.tg) drawTarget(g, t); for (const g of RG.pk.tg) drawCourseTarget(g, t); drawCourseMarkers(t); }
  if (mode === 'cqb') { for (const g of RG.pk.tg) drawCourseTarget(g, t); drawCourseMarkers(t); }
  if (mode === 'zombies') {
    if (ZM.ok) drawZombiesGL(t, false, { vp, eye, env, lp: fx.lightP, flashI, shadows }); else { for (const z of ZB.list.values()) drawZombie(z, t, 0); for (const c of ZB.corpses) drawZombie(c, t, 1); }
    for (const u of ZB.turrets.values()) drawTurret(u, t);
  }
  if (teamMode() && !roundMode()) MAP.points.forEach((P, pi) => {
    const q = cpPt(pi), own = q.owner, cc = own >= 0 ? hsl(TEAMS[own].hue, 0.75, 0.5) : [0.85, 0.85, 0.85];
    if (Math.hypot(P[0] - eye[0], P[2] - eye[2]) > 160) return;
    const segs = Math.max(28, Math.round(P[3] * 4));
    for (let i = 0; i < segs; i++) {
      const a = i / segs * Math.PI * 2, x = P[0] + Math.cos(a) * P[3], z = P[2] + Math.sin(a) * P[3];
      const gy = MAP.terrain ? Math.max(P[1], S.terrainH(x, z)) : P[1];
      const m = M.mul(M.trans(x, gy + 0.04, z), M.rotY(-a));
      drawBox(M.box(m, 0, 0, 0, 0.18, 0.08, P[3] * 2 * Math.PI / segs * 0.62, TMP), cc, 0.8);
    }
    // Fortschritt als zweiter Ring in der Farbe des erobernden Teams
    if (q.cap >= 0 && q.prog > 0) {
      const c2 = hsl(TEAMS[q.cap].hue, 0.8, 0.55), n = Math.round(segs * q.prog);
      for (let i = 0; i < n; i++) { const a = i / segs * Math.PI * 2 - Math.PI / 2, x = P[0] + Math.cos(a) * (P[3] - 0.35), z = P[2] + Math.sin(a) * (P[3] - 0.35);
        const gy = MAP.terrain ? Math.max(P[1], S.terrainH(x, z)) : P[1];
        drawBox(M.box(M.mul(M.trans(x, gy + 0.06, z), M.rotY(-a)), 0, 0, 0, 0.14, 0.1, P[3] * 2 * Math.PI / segs * 0.55, TMP), c2, 1); }
    }
    const hy = P[1] + 8.5 + Math.sin(t * 1.6 + pi) * 0.25, mm = M.mul(M.trans(P[0], hy, P[2]), M.mul(M.rotY(t * 0.9), M.rotZ(0.785)));
    drawBox(M.box(mm, 0, 0, 0, 0.9, 0.9, 0.9, TMP), cc, 0.9);
  });
  for (const n of nades) { const m = M.mul(M.mul(M.trans(n.p[0], n.p[1], n.p[2]), M.rotY(n.spin + t * 9)), M.rotX(t * 7)); drawBox(M.box(m, 0, 0, 0, 0.12, 0.16, 0.12, TMP), NADE_COL[n.k], 0.1); }
  for (const o of objs) {
    const m = M.mul(M.mul(M.trans(o.p[0], o.p[1], o.p[2]), M.rotY(o.ry)), M.rotX(o.rx));
    if (o.mesh) { const c = GUN[o.mesh].magC; drawMag(M.box(m, -c[0] * 1.1, -c[1] * 1.1, -c[2] * 1.1, 1.1, 1.1, 1.1), o.mesh, o.mk, 0, null); }
    else drawBox(M.box(m, 0, 0, 0, o.size[0], o.size[1], o.size[2], TMP), o.col, 0, 1, 14);
  }
  // Leuchtspuren
  const beam = (a, d, len, wd, col, alpha) => {
    let ux = -d[2], uz = d[0]; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    const vx = d[1] * uz, vy = d[2] * ux - d[0] * uz, vz = -d[1] * ux;
    TMP.set([ux * wd, 0, uz * wd, 0, vx * wd, vy * wd, vz * wd, 0, d[0] * len, d[1] * len, d[2] * len, 0, a[0] + d[0] * len / 2, a[1] + d[1] * len / 2, a[2] + d[2] * len / 2, 1]);
    drawBox(TMP, col, 1, alpha);
  };
  for (let i = tracers.length - 1; i >= 0; i--) {
    const tr = tracers[i], head = (t - tr.t0) * 260, tail = Math.max(0, head - 9);
    if (tail >= tr.len) { tracers.splice(i, 1); continue; }
    const h2 = Math.min(head, tr.len);
    beam([tr.a[0] + tr.d[0] * tail, tr.a[1] + tr.d[1] * tail, tr.a[2] + tr.d[2] * tail], tr.d, h2 - tail, 0.014, [1, 0.9, 0.55], 1);
  }
  // Laser
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
  const dots = [];
  const laserFrom = (o, d) => {
    const h = S.rayBoxes(o[0], o[1], o[2], d[0], d[1], d[2], 80); let L = h ? h.t : 80;
    for (const p of players.values()) { if (!p.alive || (p.id === myId)) continue; const r = S.rayPlayer(o[0], o[1], o[2], d[0], d[1], d[2], p.pos, p.fl & 1); if (r && r.t < L && r.t > 0.3) L = r.t; }
    beam(o, d, L, 0.006, [1, 0.1, 0.06], 0.55);
    if (L < 80) dots.push({ p: [o[0] + d[0] * L - d[0] * 0.03, o[1] + d[1] * L - d[1] * 0.03, o[2] + d[2] * L - d[2] * 0.03], s: 0.05, c: [1, 0.15, 0.1], a: 1, soft: 0.1, add: true });
  };
  if (me.alive && st && st.laser && me.slot <= 1 && !me.reload && joined) { const bb = lookBasis(); laserFrom(vmWorldPos(0.55, 0.13 * (1 - me.ads), 0.16 * (1 - me.ads) + 0.06 * me.ads), bb.f); }
  for (const p of players.values()) {
    if (p.id === myId || !p.alive || p.slot > 1) continue;
    const k = remoteKey(p); if (!WEAPONS[k] || WEAPONS[k].melee || !p.lo || !stOf(k, p.lo).laser || p.rl > 0.3) continue;
    const bb = basis(p.yaw, p.pitch), g = gunPos(p); laserFrom([g[0] - bb.u[0] * 0.05, g[1] - bb.u[1] * 0.05, g[2] - bb.u[2] * 0.05], bb.f);
  }
  // Partikel / Rauch
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  drawDecals(vp, eye);
  const bb = dots;
  for (const p of parts) { const k = 1 - p.life / p.max; bb.push({ p: p.p, s: lerp(p.s0, p.s1, k), c: p.c, a: p.a * (1 - k * k), soft: p.soft, add: p.add, star: p.star, dir: p.st ? p.v : null, st: p.st }); }
  if (env.snow) snowfall(t, eye, bb);
  for (const s of smokes) {
    const age = t - s.t0, grow = Math.min(1, age / 1.3), fade = smokeFade(s, t);
    for (const q of s.puffs) bb.push({ p: [s.p[0] + q.o[0] * grow + Math.sin(t * 0.4 + q.ph) * 0.15, s.p[1] + q.o[1] * grow, s.p[2] + q.o[2] * grow + Math.cos(t * 0.35 + q.ph) * 0.15], s: q.s * (0.35 + 0.65 * grow), c: [q.c, q.c + 0.01, q.c - 0.01], a: 0.9 * fade, soft: 0.45 });
  }
  if (bb.length) {
    for (const q of bb) q.d = (q.p[0] - eye[0]) * b.f[0] + (q.p[1] - eye[1]) * b.f[1] + (q.p[2] - eye[2]) * b.f[2];
    bb.sort((x, y) => y.d - x.d);
    drawBillboards(bb, vp, b);
  }
  // --- eigene Waffe bzw. Vorschau im Loadout
  if (joined) {
    gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(PW.p); curProg = PW;
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const vmFov = (56 - 10 * (KV ? KV.ads : smooth(me.ads))) * Math.PI / 180, vmVP = M.mul(M.persp(vmFov, asp, 0.02, 10), view);
    gl.uniformMatrix4fv(PW.u.uVP, false, vmVP); curEmis = curAlpha = -1;
    // Liegt die eigene Position im Schatten? (CPU-Strahl Richtung Sonne)
    const inShade = S.rayBoxes(eye[0], eye[1], eye[2], sun[0], sun[1], sun[2], 120) ? 0.3 : 1;
    me.vmShade = lerp(me.vmShade, inShade, Math.min(1, dt * 6));
    gl.uniform1f(PW.u.uShadowOn, 0); gl.uniform1f(PW.u.uShade, LO.open || PK.open ? 1 : me.vmShade); gl.uniform1f(PW.u.uFogD, 0); gl.uniform1f(PW.u.uAOn, 0);
    const camW = new Float32Array([b.r[0], b.r[1], b.r[2], 0, b.u[0], b.u[1], b.u[2], 0, -b.f[0], -b.f[1], -b.f[2], 0, eye[0], eye[1], eye[2], 1]);
    const lenses = [];
    if (PK.open) drawShowcase(t, camW, lenses);
    else if (LO.open) drawPreview(t, camW, asp, lenses);
    const mz = LO.open || PK.open ? null : KV ? kcWeapon(t, camW, lenses, KV) : drawViewmodel(t, camW, lenses);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const L of lenses) drawGlass(L);
    if (mz) { const star = rnd(0.1, 6), sz = rnd(0.09, 0.14); // gezackte Flamme mit hellem Kern
      drawBillboards([{ p: mz, s: sz, c: [1, 0.55, 0.16], a: 0.8, soft: 0.1, add: true, star }, { p: mz, s: sz * 0.62, c: [1, 0.86, 0.5], a: 1, soft: 0.1, add: true, star: star + 0.6 }, { p: mz, s: sz * 0.22, c: [1, 1, 0.9], a: 1, soft: 0.1, add: true }], vmVP, b); }
    hud(t, dt);
  }
  gl.depthMask(true);
}
function drawDecals(vp, eye) {
  if (!decals.length) return;
  gl.useProgram(PD.p); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.uniformMatrix4fv(PD.u.uVP, false, vp);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
  for (const d of decals) {
    if (Math.hypot(d.p[0] - eye[0], d.p[1] - eye[1], d.p[2] - eye[2]) > 70) continue;
    gl.uniform3fv(PD.u.uC, d.p); gl.uniform3fv(PD.u.uR, d.R); gl.uniform3fv(PD.u.uU, d.U); gl.uniform1f(PD.u.uS, d.s); gl.uniform4fv(PD.u.uB, d.b);
    gl.uniform1f(PD.u.uK, d.k); gl.uniform1f(PD.u.uSeed, d.r); gl.uniform1f(PD.u.uA, d.a);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.useProgram(PW.p); gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
}
// Schneefall (env.snow): Flocken in einem Würfel um die Kamera, der beim Laufen mitwandert. Unter Dächern fällt kein Schnee –
// dafür wird je Karte einmal die Dachhöhe in einem 1-m-Raster gemerkt.
const SNOW = { map: '', roof: null, w: 0, h: 0, fl: [] };
function snowfall(t, eye, out) {
  if (SNOW.map !== mapId) {
    const w = Math.ceil(MAP.HX * 2), h = Math.ceil(MAP.HZ * 2), roof = new Float32Array(w * h).fill(-99);
    for (const b of MAP.boxes) {
      if (b.inv || b.y0 < 2 || (b.x1 - b.x0) * (b.z1 - b.z0) < 3) continue;
      for (let z = Math.max(0, Math.floor(b.z0 + MAP.HZ)); z < Math.min(h, b.z1 + MAP.HZ); z++) for (let x = Math.max(0, Math.floor(b.x0 + MAP.HX)); x < Math.min(w, b.x1 + MAP.HX); x++) roof[z * w + x] = Math.max(roof[z * w + x], b.y1);
    }
    Object.assign(SNOW, { map: mapId, roof, w, h });
  }
  if (!SNOW.fl.length) for (let i = 0; i < 240; i++) SNOW.fl.push([rnd(0, 26), rnd(0, 14), rnd(0, 26), rnd(0.8, 1.5), rnd(0, 6.3), rnd(0.018, 0.04)]);
  const n = SET.q === 'niedrig' ? 90 : 240, wrap = (v, c, s) => c - s / 2 + (((v - c + s / 2) % s) + s) % s;
  for (let i = 0; i < n; i++) {
    const f = SNOW.fl[i], x = wrap(f[0] + t * 0.45 + Math.sin(t * 0.8 + f[4]) * 0.35, eye[0], 26), y = wrap(f[1] - t * f[3], eye[1] + 2, 14), z = wrap(f[2] + t * 0.2 + Math.cos(t * 0.7 + f[4]) * 0.35, eye[2], 26);
    const gx = Math.floor(x + MAP.HX), gz = Math.floor(z + MAP.HZ);
    if (gx >= 0 && gz >= 0 && gx < SNOW.w && gz < SNOW.h && y < SNOW.roof[gz * SNOW.w + gx]) continue;
    if (Math.hypot(x - eye[0], z - eye[2]) < 0.9) continue;
    out.push({ p: [x, y, z], s: f[5], c: [0.97, 0.98, 1], a: 0.85, soft: 0.45 });
  }
}
function drawBillboards(list, vp, b) {
  gl.useProgram(PB.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.uniformMatrix4fv(PB.u.uVP, false, vp); gl.uniform3fv(PB.u.uR, b.r); gl.uniform3fv(PB.u.uU, b.u);
  let add = null, turned = false;
  for (const q of list) {
    if (!!q.add !== add) { add = !!q.add; gl.blendFunc(gl.SRC_ALPHA, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); }
    if (q.dir) { // Streifen entlang der Flugrichtung (Funken, Splitter): Länge = Weg in q.st Sekunden
      const d = q.dir, l = Math.hypot(d[0], d[1], d[2]) || 1, k = Math.max(1, l * q.st / q.s / 2), e = [d[0] / l, d[1] / l, d[2] / l], f = b.f;
      let w = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const wl = Math.hypot(w[0], w[1], w[2]);
      w = wl > 0.05 ? w.map(v => v / wl) : b.r;
      gl.uniform3f(PB.u.uR, e[0] * k, e[1] * k, e[2] * k); gl.uniform3fv(PB.u.uU, w); turned = true;
    } else if (turned) { gl.uniform3fv(PB.u.uR, b.r); gl.uniform3fv(PB.u.uU, b.u); turned = false; }
    gl.uniform1f(PB.u.uStar, q.star || 0);
    gl.uniform3fv(PB.u.uC, q.p); gl.uniform1f(PB.u.uS, q.s); gl.uniform4f(PB.u.uCol, q.c[0], q.c[1], q.c[2], q.a); gl.uniform1f(PB.u.uSoft, q.soft);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(PW.p); curProg = PW;
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf); gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
}
let lastSend = 0;
function buildStateMsg() {
  const r = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, v = myVeh(), vk = v ? seatKind(v, me.veh.s) : '';
  const m = { t: 's', q: ++NETSTAT.sSeq, p: [r(me.p[0]), r(me.p[1]), r(me.p[2])], y: r3(me.emote ? me.emote.yaw : vk === 'drive' ? v.yaw + clamp(me.vcam, -1.2, 1.2) : me.yaw), x: me.emote ? 0 : r3(me.pitch), f: (me.emote ? 32 : 0) | (me.crouch ? 1 : 0) | (me.ads > 0.5 || me.drawing ? 2 : 0) | (me.onGround ? 0 : 4) | (me.reload ? 8 : 0) | (me.slide ? 16 : 0) | (me.climb ? 128 : 0), w: vk && vk !== 'ride' ? 0 : me.slot };
  if (vk === 'drive') m.vh = [r(v.p[0]), r(v.p[1]), r(v.p[2]), r3(v.yaw), r3(v.pitch), r3(v.roll), r(v.spd)];
  if (me.sw) m.sw = me.sw;
  if (flying()) m.vh.push(r3(v.tilt), (v.plane ? 1 : 0) | (v.gnd ? 2 : 0), r3(v.rpm), r(v.vel[0]), r(v.vel[1]), r(v.vel[2]), r(v.thr));
  { const c = myCraft(); if (c && vk !== 'drive' && vk !== 'co') { const l = me.veh ? S.rigLocal(c, me.p) : me.ab.l; m.ab = [c.id, r(l[0]), r(l[1]), r(l[2])]; } }
  if (vk === 'gun') m.ta = [r3(v.ty), r3(v.tp)];
  return m;
}
function netStateChanged(m) {
  const o = NETSTAT.lastSent;
  if (!o) return true;
  if (m.f !== o.f || m.w !== o.w || !!m.vh !== !!o.vh || !!m.ta !== !!o.ta) return true;
  if (Math.abs(m.p[0] - o.p[0]) > 0.005 || Math.abs(m.p[1] - o.p[1]) > 0.005 || Math.abs(m.p[2] - o.p[2]) > 0.005) return true;
  if (Math.abs(m.y - o.y) > 0.003 || Math.abs(m.x - o.x) > 0.003) return true;
  return !!(m.vh || m.ta || (m.ab && !myCraft().gnd));
}
function netSend(t, force) {
  if (!me.alive) return;
  const elapsed = t - lastSend;
  if (!force && elapsed < 1 / 30) return;
  const m = buildStateMsg();
  // Im Stillstand Bandbreite sparen (5 Hz Heartbeat), bei Bewegung/Aktion volle 30 Hz über den Fast-Channel
  if (!force && !netStateChanged(m) && elapsed < 0.2) { NETSTAT.sSeq--; return; }
  lastSend = t;
  NETSTAT.lastSent = m;
  sendFast(m);
}
function netFlush(t) { netSend(t, true); }
window.addEventListener('error', e => { if (!joined) $('err').textContent = 'Fehler: ' + e.message; });
// ---- Update-Hinweis: version.txt wird ohne Cache geladen; weicht sie ab, läuft hier noch eine alte Version aus dem Browser-Cache
function reloadFresh() { leaving = true; const q = new URLSearchParams(location.search); q.set('r', Date.now().toString(36)); location.href = location.pathname + '?' + q.toString(); }
function showUpdate(txt, canFix) {
  const el = $('upd'); el.style.display = 'flex'; $('updtxt').textContent = txt; $('updbtn').style.display = canFix === false ? 'none' : '';
  if (joined) { joined = false; players.clear(); closeLoadout(); }
  showMenu('');
}
$('updbtn').addEventListener('click', reloadFresh);
function checkVersion() {
  if (location.protocol === 'file:') return;
  fetch('version.txt?c=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(v => {
    v = (v || '').trim();
    if (v && v !== S.VERSION && !joined) showUpdate('Es gibt eine neue Version von BLOCKFEUER (' + v + '). Bitte neu laden – sonst passt dein Spiel nicht zu dem deiner Freunde.');
  }).catch(() => { });
}
checkVersion(); setInterval(() => { if (!joined) checkVersion(); }, 120000);

// Start
applyCfg('stadt', 'gungame', 25);
setupShadow();
loadModels().then(() => { if (MD.ok) { buildWorld(); setupLight(); } });
// Testzugriff für die Konsole
// News-Feed im Hauptmenü. NEWS enthält jedes Update einzeln (neueste zuerst, bei jedem Update oben einfügen).
// Angezeigt werden Bündel: Updates, die höchstens NEWS_BUNDLE_DAYS Tage auseinanderliegen (0 = am selben Tag),
// erscheinen als ein gemeinsames Update. Gezeigt werden die letzten NEWS_SHOW Bündel; ältere Einträge dürfen bleiben.
// k: n = Neu, v = Verbessert, f = Behoben
const NEWS_BUNDLE_DAYS = 0, NEWS_SHOW = 2;
const NEWS = [
  { t: 'Neuer Modus „Luftangriff“', d: '01.01.2027', items: [
    ['n', 'Im Menü „Luftangriff“ (oder in der Lobby mit Freunden): Blau fliegt mit dem V-22 Osprey vom Schiff aus an, setzt Trupps ab und gewinnt, sobald es vier der fünf Zonen der Kraterinseln gleichzeitig hält. Die Reihenfolge ist frei, und Rot kann Zonen zurückholen. Jede eroberte Zone wird zum Landeplatz für Nachschub.'],
    ['n', 'Die Kraterinseln liegen um eine flache Lagune: Vulkan, Steilklippen, Schluchten, Hafen und Steinbruch, verbunden durch Sandbänke. Durch das Wasser kann man waten, aber nur langsam und ohne Deckung. Blau kommt mit zwei Ospreys, zu Fuß oder mit dem Quad von zwei Lagern am Strand. Rot kann diese Lager überfallen und Blau so Zeit und Nachschub nehmen.'],
    ['n', 'Keine Runde läuft wie die andere: Die Flak steht jedes Mal woanders, Bot-Piloten wählen Weg und Landestelle nach der Lage, Trupps kommen über die Flanke, und mal zieht Nebel auf oder eine Nachschubkiste fällt zwischen die Zonen.'],
    ['n', 'Rot verteidigt mit Infanterie, Flak und Militär-Quads. Die Geschütze lassen sich zu Fuß ausschalten, dann wird der Anflug sicherer.'],
    ['n', 'Platz tauschen: Mit B (Touch: Knopf „⇄“) übernimmst du jederzeit den Platz eines Bots, als Pilot, Bordschütze, Flakschütze oder Soldat, auf beiden Seiten. Der Bot macht auf deinem Platz weiter. Plätze echter Spieler sind tabu.'],
    ['n', 'Bots füllen alle 40 Plätze und können jetzt den Osprey fliegen, die Bord-Miniguns und die Flak bedienen. Der Modus geht also auch ganz allein.']
  ] },
  { t: 'Osprey fliegen: neue Übungskarte „Fliegerhorst“', d: '01.01.2027', items: [
    ['n', 'Im Menü „Osprey fliegen“ (oder als Modus „Osprey-Übung“ in der Lobby, auch zusammen mit Freunden): Der V-22 Osprey hebt senkrecht ab, kippt im Flug die Rotoren nach vorne und fliegt dann wie ein Flugzeug.'],
    ['n', 'Trupps am Stützpunkt aufnehmen und in den Landezonen Bergplateau, Dorf, Strand und Frachter absetzen: aufsetzen genügt, die Soldaten laufen selbst über die Rampe.'],
    ['n', 'Cockpit mit laufenden Anzeigen für Lage, Tempo, Höhe, Rotorstellung, Zustand, Trupp und Karte. Mit X wechselst du zwischen Pilotensitz, beiden Bord-Miniguns und Kopilot. Ohne Pilot schwebt oder kreist der Osprey von selbst weiter.'],
    ['n', 'Bewegliche und feste Ziele auf dem Schießplatz und in der Bucht für die Bord-Miniguns. Wer im Flug aussteigt, landet am Fallschirm.'],
    ['v', 'Touch-Steuerung: eigene Knöpfe zum Fliegen und ein engeres Layout für Handys im Querformat.']
  ] },
  { t: 'V-22 Osprey auf Küstenland', d: '01.01.2027', items: [
    ['n', 'In beiden Stützpunkten auf Küstenland steht ein V-22 Osprey mit gekippten Rotoren. Er ist begehbar: hinten über die Rampe oder durch die Öffnungen hinter dem Cockpit, durch den Laderaum bis nach vorne zu den Pilotensitzen.'],
    ['n', 'Links und rechts ist je eine schwenkbare Minigun montiert. Mit E übernimmst du sie, die Maus schwenkt, Linksklick feuert. Dauerfeuer überhitzt die Läufe.']
  ] },
  { t: 'Zwei neue Karten: Bergstation & Dschungeltempel', d: '23.12.2026', items: [
    ['n', 'Neue Karte „Bergstation“: verschneites Bergdorf mit Schneefall, Christbaum und Marktständen auf dem Dorfplatz, Talstation mit Gondel (Platz A), Holzhof mit Pistenraupe (Platz B), Skiverleih, Pension, Eisplatz und einem Gasthof mit zwei Etagen und Balkon.'],
    ['n', 'Neue Karte „Dschungeltempel“: überwucherte Ruinenstadt mit Stufenpyramide in der Mitte – unten eine Kammer mit vier Gängen, oben ein Schrein mit Blick über die Karte. Dazu Bäche, Wasserfälle, Säulenhallen und ein steinerner Riesenkopf.'],
    ['v', 'Beide Karten gibt es in allen Kampfmodi: Gun Game, Deathmatch, Suchen & Zerstören, Duell, Bogenschützen und Punkt erobern.']
  ] },
  { t: 'Neue Visiere und Aufsätze', d: '23.12.2026', items: [
    ['n', 'Drei neue Visiere: Mini-Reflex mit grünem Punkt (auch für Pistolen), Prisma 2× mit Hufeisen-Absehen und Wärmebild, in dem Gegner weiß leuchten.'],
    ['n', 'Fünf neue Aufsätze: Feuerdämpfer, Langer Lauf, Handstopp, Zweibein (LMG und Scharfschützengewehre, wirkt im Ducken) und Trommelmagazin (Viper, M4, AR-47).'],
    ['v', 'Alle bisherigen Visiere und Aufsätze haben neue 3D-Modelle im Stil von AR-47 und M4: Rotpunkt, Holo, ACOG, Zielfernrohr, Schalldämpfer, Kompensator, Griffe, Laser und Magazine. Dazu neue Absehen in allen Visieren.']
  ] },
  { t: 'Schönere Oberflächen auf der Karte Werk', d: '23.12.2026', items: [
    ['v', 'Werk: Beton, Asphalt, Ziegel, Holz und Blech haben jetzt Körnung, Fugen, Risse, Maserung und Schmutz am Sockel. In Raumecken, unter Dächern und neben Kisten liegen weiche Schatten (Grafik „Mittel“ und „Hoch“).'],
    ['v', 'Alle Karten: Einschusslöcher passen zum Material (Putz, Blech, Holz, Glas), Metall sprüht Funken, Holz splittert, Stein staubt. Auch Schüsse anderer Spieler hinterlassen Löcher. Neues Mündungsfeuer und feinere Treffer-Effekte.']
  ] },
  { t: 'Neue Modelle für AR-47 und M4', d: '22.12.2026', items: [
    ['v', 'Die AR-47 hat ein komplett neues 3D-Modell: taktische Ausführung mit Picatinny-Schienen, Optikhalterung und Schubschaft – Schaft, Griff, Magazin und Handschutz in Sandfarbe.'],
    ['v', 'Auch der M4 Karabiner ist neu: Schienen-Handschutz mit Abdeckungen, durchgehende Picatinny-Schiene, Klappvisier mit Lochkimme, sandfarbenes Unterteil und Schubschaft, Magazin mit schwarzem Griffband.']
  ] },
  { t: 'Gutshof: Zinnen zum Durchschießen', d: '21.12.2026', items: [
    ['f', 'Gutshof: Auf den Türmen und Dachterrassen wurden Schüsse zwischen den Zinnen von einer unsichtbaren Wand aufgehalten. Die Lücken zwischen den Zinnen sind jetzt frei, die Zinnen selbst sind massiv und geben Deckung (geduckt versteckt man sich hinter der Brüstung).']
  ] },
  { t: 'Gutshof: Treppen repariert', d: '21.12.2026', items: [
    ['f', 'Gutshof: Die Treppen in Scheune, Gasthaus, Bauernhaus und Wehrturm waren nicht begehbar, weil die Decke über der Treppe zu früh begann – man stieß mit dem Kopf an eine „unsichtbare“ Wand. Die Deckenöffnungen sind jetzt lang genug, alle Heuböden, Obergeschosse, Balkone und das Turmdach sind zu Fuß erreichbar.'],
    ['f', 'Gutshof: Auf den Öffnungen lagen dünne Bretter- und Pflasterflächen quer über der Treppe, jetzt sind sie ausgespart. Die Tür am Fuß der Turmtreppe ist höher, sodass man dort wieder hinunterkommt.'],
    ['v', 'Gutshof: Die schmalen Treppen sind auf 1,5 m verbreitert, man bleibt nicht mehr an den Seiten hängen.']
  ] },
  { t: 'Neue Karte: Gutshof', d: '21.12.2026', items: [
    ['n', 'Neue kleine Karte „Gutshof“ für Punkt erobern: ein ummauerter Hof mit überdachtem Brunnen in der Mitte, Scheune mit zwei Heuböden, zweistöckigem Gasthaus mit Laubengang, Wehrturm, Wachhäusern, Bauernhaus und Schmiede. Der Punkt liegt im Brunnenhof und ist von allen Seiten gut zu verteidigen.'],
    ['n', 'Viel Deckung und Höhe: Sandsäcke, Heuwagen, Mauern und Kisten im Hof, Treppen auf Wehrturm, Wachhaus- und Schmiede-Dach, begehbare Obergeschosse mit Balkonen und Fenstern als Schießscharten. Jede Seite hat einen eigenen Spawnhof mit mehreren Ausgängen, die Karte ist spiegelsymmetrisch und damit fair für beide Teams.']
  ] },
  { t: 'Zwei neue Häuserkampf-Levels: Hotel & Frachtschiff', d: '18.12.2026', items: [
    ['n', 'Häuserkampf Level 5 „Hotel Imperial“ (Experte): Vorfahrt mit Portier, Marmor-Lobby, Hotelbar, Restaurant, Hotelküche, Personaltreppe, Hotelflur mit Verbindungstür zwischen den Zimmern, Präsidentensuite und Dachterrasse.'],
    ['n', 'Häuserkampf Level 6 „Frachtschiff Nordstern“ (neue Stufe Elite ★★★★★): Über die Gangway aufs Vorschiff, durch die Ladeluke in den Laderaum, durchs Schott in den Maschinenraum und über Kombüse, Messe und Kabinendeck bis auf die Brücke.'],
    ['n', 'Neue Erfolge „Zimmerservice“ und „Enterkommando“; „Elite-Einheit“ verlangt jetzt Gold in allen sechs Levels.'],
    ['f', 'Bürokomplex: Ein Ziel hinter der Kantinenscheibe war nicht zu treffen – es steht jetzt im Flur.']
  ] },
  { t: 'Tomahawk & geführte Häuserkampf-Routen', d: '18.12.2026', items: [
    ['v', 'Alle vier Häuserkampf-Levels neu gebaut: Jedes Level ist jetzt ein geführter Einsatz mit fester Raumfolge – ein Eingang, verschlossene Türen und Glasfenster statt Abkürzungen, Absperrungen außen herum.'],
    ['n', 'Wegmarkierung im Häuserkampf: Ein Pfeil zeigt den nächsten Raum, oben steht sein Name, Pfeile am Boden zeigen die Laufrichtung. „Raum geräumt ✓“, sobald alle Gegner darin getroffen sind.'],
    ['v', 'Viel mehr Details wie im Werk: Fußleisten, Lampen, Heizkörper, Vorhänge, Fensterläden, Küchen, Bäder, Regale, Serverräume, Hochregallager, Maschinen, Laufstege und belebte Straßen.'],
    ['n', 'Neue Zweitwaffe Tomahawk: Linksklick = Hieb, Rechtsklick = Werfen (tödlich). Der geworfene Tomahawk bleibt stecken – drüberlaufen hebt ihn auf, sonst ist er nach 9 Sekunden zurück.'],
    ['v', 'Gun Game: Die letzte Stufe ist jetzt der Tomahawk statt des Messers – ein Tomahawk-Kill (Hieb oder Wurf) gewinnt. Ein Messer-Kill klaut weiterhin eine Stufe.'],
    ['v', 'Neuigkeiten fassen Updates vom selben Tag zu einem Eintrag zusammen.']
  ] },
  { t: 'Häuserkampf-Levels, Netcode-Upgrade & Erfolge', d: '18.12.2026', items: [
    ['n', 'Vier Häuserkampf-Levels (Leicht bis Experte): Vorstadthaus, Stadthaus & Ladenzeile, Bürokomplex und Industrie-Festung – mit Bestzeiten und Medaillen (Gold/Silber/Bronze).'],
    ['n', 'Steigende CQB-Mechaniken: bewegliche Schienenziele ab Level 2, gepanzerte Ziele (2 Körpertreffer oder 1 Kopfschuss) & Zeit-Ziele ab Level 3 sowie zurückschießende Gegner in Level 4 (Blendgranate betäubt, HE räumt Räume).'],
    ['v', 'Netcode deutlich verbessert: Dual-Channel-WebRTC (schneller, unzuverlässiger Kanal für 30-Hz-Snapshots ohne Head-of-Line-Blocking), adaptiver Jitter-Puffer mit Extrapolation, geduckter Hitbox-Lag-Ausgleich und Live-Telemetrie im HUD.'],
    ['n', 'Erfolge-System (28 Erfolge): Fortschritt in Kampf, Häuserkampf, Modi und Bewegung wird dauerhaft gespeichert – mit Übersichtsdialog, Fortschrittsbalken und Toast-Benachrichtigungen beim Freischalten.']
  ] },
  { t: 'Multiplayer-Fix, Fenstersprung & neues Werk', d: '17.12.2026', items: [
    ['f', 'Suchen & Zerstören mit Freunden: Wer kurz nach dem Start beitritt oder noch im Loadout steht, startet jetzt sofort in der Kaufphase – niemand hängt mehr in der Lobby oder in der Vogelperspektive. Wer später kommt, schaut einem Mitspieler zu.'],
    ['f', 'Hat ein Freund noch eine alte Version im Browser-Cache, erscheint ein Hinweis mit „Jetzt neu laden“ statt eines kaputten Spiels.'],
    ['n', 'Mehr Bewegung: an Kanten hochziehen, über niedrige Hindernisse flanken, durch Fenster hechten (vor dem Fenster springen) und Wandsprung in der Luft (bis zu zweimal).'],
    ['v', 'Enterhaken überarbeitet: eigener Werfer mit Kralle und Seiltrommel, sichtbares Seil, hochziehen an Kanten, an Wänden hängen (Springen = abstoßen, C = loslassen). Molotow, Sensor und Schild sieht man jetzt in der Hand.'],
    ['n', 'Die Killcam zeigt die Waffe des Gegners in seiner Hand – mit Rückstoß, Mündungsfeuer, Zielfernrohr und Schussspuren.'],
    ['v', 'Karte Werk komplett überarbeitet: begehbare Lagerhalle mit Hochregalen und Kran, Werkstätten und Pförtnerhaus mit Fenstern, Güterzug mit begehbarem Waggon, Tanklager, Wasserturm, Portalkran, Lkw, Container und Wegweiser zu A und B.']
  ] },
  { t: 'Suchen & Zerstören, Duell & Killcam', d: '17.12.2026', items: [
    ['n', 'Neuer Modus Suchen & Zerstören: Bombe legen oder entschärfen, Kaufmenü mit Geld, ein Leben pro Runde, Seitenwechsel nach 6 Runden.'],
    ['n', 'Neuer Modus Duell: alle mit derselben Zufallswaffe, ein Leben, wer zuerst 5 Runden gewinnt.'],
    ['n', 'Karte Werk, Killcam & Zuschauen, Minikarte und Kartenabstimmung am Rundenende.'],
    ['n', 'Kugeln gehen durch dünne Wände (Wallbang). Neue Werkzeuge: Molotow, Alarm-Sensor, Schutzschild und Enterhaken.'],
    ['v', 'Einstellungen für Fadenkreuz, Empfindlichkeit beim Zielen und freie Tastenbelegung; Lag-Ausgleich für Treffer.']
  ] },
  { t: 'Schießstand-Parcours', d: '12.12.2026', items: [
    ['n', 'Schießstand mit Hüpf-Parkour und Übungshaus (Klappziele rot/blau, Zeit, Kopftreffer-Bonus, Rekord).'],
    ['v', 'Claymores und Panzerminen lassen sich anschießen (Kettenreaktionen).']
  ] }
];
function newsDay(d) { const q = String(d).split('.').map(Number); return Date.UTC(q[2], q[1] - 1, q[0]) / 864e5; }
function newsBundles() {
  const out = [];
  for (const u of NEWS) { // NEWS ist nach Datum absteigend sortiert
    const day = newsDay(u.d), B = out[out.length - 1];
    if (B && B.from - day <= NEWS_BUNDLE_DAYS) { B.list.push(u); B.from = day; B.d0 = u.d; }
    else out.push({ list: [u], from: day, d0: u.d, d1: u.d });
  }
  return out;
}
function renderNews() {
  const el = $('news'); if (!el) return;
  el.textContent = '';
  mk('h2', '', 'Neuigkeiten', el);
  newsBundles().slice(0, NEWS_SHOW).forEach((B, i) => {
    const box = mk('div', 'upd', '', el), h = mk('div', 'uhead', '', box);
    mk('b', '', B.list.map(u => u.t).join(' · '), h); // Titel des Bündels: Einzeltitel, neuestes zuerst if (i === 0) mk('span', 'new', 'NEU', h);
    mk('div', 'date', (B.d0 === B.d1 ? 'Update vom ' + B.d1 : 'Updates vom ' + B.d0.slice(0, 6) + ' bis ' + B.d1) + (B.list.length > 1 ? ' · ' + B.list.length + ' Updates zusammengefasst' : ''), box);
    const ul = mk('ul', '', '', box);
    // Einträge nach Art sortiert (Neu, Besser, Behoben), innerhalb einer Art das neueste Update zuerst
    const items = [];
    for (const k of ['n', 'v', 'f']) for (const u of B.list) for (const it of u.items) if (it[0] === k) items.push(it);
    for (const [k, txt] of items) { const li = mk('li', '', '', ul); mk('i', k, k === 'n' ? 'Neu' : k === 'v' ? 'Besser' : 'Behoben', li); mk('span', '', txt, li); }
  });
}
renderNews();
// Steuerung: gespeicherte Wahl, sonst Touch auf Geräten ohne Maus (iPad)
setCtl(store.get('ctl', '') || (detectTouch() ? 'touch' : 'mouse'), false);
window.BF = { climbScan, RDc, SPEC, kc: () => KC, BIND, SET, VOTE, drawRadar, me, players, VH, GADS, rockets: () => rockets, useVehKey, mySeat, vehCam, arrows: () => arrows, KM, LO, PK, NET, NETSTAT, fx: { impactFx, surfAt, bloodFx, decals: () => decals }, ACH, achAdd, achMax, openCqbDialog, openAchDialog, courseStart, SH, gl, PW, MD, ZM, GUN, verts: () => [solidVerts, allVerts], RG, ZB, rangeRay, eyePos, setT: (k, v) => { me[k] = v; }, state: () => ({ joined, gameState, locked, softLock, myId, mode, mapId }), send, sendFast, debugLock(v) { setLocked(v); }, startReload, openLoadout, confirmLoadout, stOf, cam, startGame };
requestAnimationFrame(frame);
})();
