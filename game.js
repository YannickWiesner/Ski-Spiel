'use strict';
/* =====================================================================
   SCHUSSFAHRT – Pixel-Ski-Rennen (Browser, Einzel- & Mehrspieler)
   - Platz 1 baut nach jeder Runde ein Streckenteil ein (beliebige Stelle)
   - Platz 2 platziert Items & Hindernisse (Items gelten nur 1 Runde)
   - Ohne Absperrung kann man abstürzen -> raus bis zur nächsten Runde
   - Multiplayer per Raumcode/Link (WebRTC über PeerJS, läuft auf GitHub Pages)
   ===================================================================== */
(() => {
const $ = id => document.getElementById(id);

// ===================== Konfiguration =====================
const GAME_URL = 'https://yannickwiesner.github.io/Ski-Spiel/';
const PEER_PREFIX = 'schussfahrt-pixel-v3-';
const SEG_LEN = 260, START_LEN = 130, START_Y = 95, BASE_W = 56;
const BUILD_ITEMS_EXTRA = 10, FINISH_GRACE = 20;
const PLAYER_R = 5, LANCE_RANGE = 24;
const RS = 2; // Render-Auflösung pro Welt-Pixel (feinerer Pixel-Look)
const COLORS = ['#e43b44', '#3b5dc9', '#38b764', '#ef7d57', '#9b5de5', '#ff77a8', '#41a6f6', '#ffcd75'];
const BOT_NAMES = ['FRANZ', 'HEIDI', 'SEPP', 'VRONI', 'TONI', 'RESI', 'BERTL', 'GITTI'];

const SEG = {
  gerade:   { name: 'Gerade',          desc: 'Schuss!',                 dx: 0,    w: 56 },
  links:    { name: 'Linkskurve',      desc: 'Sanft nach links',        dx: -95,  w: 56 },
  rechts:   { name: 'Rechtskurve',     desc: 'Sanft nach rechts',       dx: 95,   w: 56 },
  scharfL:  { name: 'Scharf links',    desc: 'Mit Rampe abkürzen?',     dx: -215, w: 50 },
  scharfR:  { name: 'Scharf rechts',   desc: 'Mit Rampe abkürzen?',     dx: 215,  w: 50 },
  schlange: { name: 'Schlangenlinie',  desc: 'Links-rechts-links',      dx: 0,    w: 52, wig: 70 },
  zickzack: { name: 'Zickzack',        desc: 'Schnell hin und her',     dx: 0,    w: 42, wig: 75, wf: 2 },
  eng:      { name: 'Engpass',         desc: 'Nur 1–2 passen durch',    dx: 0,    w: 26 },
  breit:    { name: 'Weite Piste',     desc: 'Platz zum Überholen',     dx: 0,    w: 94 },
  steil:    { name: 'Steilhang',       desc: 'Hier wird man schneller', dx: 0,    w: 56, steep: true },
  luecke:   { name: 'Schanzen-Lücke',  desc: 'Mit Tempo drüber!',       dx: 0,    w: 56, kick: [0.40, 0.47], gap: [0.55, 0.68], minSp: 35, fenceAlways: true },
  riesen:   { name: 'Riesenschanze',   desc: 'Nur mit Vollgas!',        dx: 0,    w: 60, kick: [0.14, 0.22], gap: [0.32, 0.70], minSp: 120, fenceAlways: true, steepStart: true },
  eis:      { name: 'Eispassage',      desc: 'Keine Lenkung',           dx: 0,    w: 60, ice: true },
  buckel:   { name: 'Buckelpiste',     desc: 'Hoppel-hoppel',           dx: 0,    w: 60, bumps: true },
  gabel:    { name: 'Gabelung',        desc: 'Links oder rechts?',      dx: 0,    w: 86, isl: [{ off: 0, size: 0.5, type: 'void' }] },
  zweig:    { name: 'Abkürzung',       desc: 'Schmal & schnell oder breit?', dx: 0, w: 92, isl: [{ off: -0.2, size: 0.38, type: 'void' }] },
  dreispur: { name: 'Dreispur',        desc: 'Drei Wege, eine Piste',   dx: 0,    w: 98, isl: [{ off: -0.42, size: 0.13, type: 'void' }, { off: 0.42, size: 0.13, type: 'void' }] },
  huette:   { name: 'Hüttengaudi',     desc: 'Après-Ski-Hütte mittig',  dx: 0,    w: 86, isl: [{ off: 0, size: 0.5, type: 'hut' }], fenceAlways: true },
  wackel:   { name: 'Wackelbrücke',    desc: 'Schwingt hin und her!',   dx: 0,    w: 30, sway: 42, bridge: true },
  gummi:    { name: 'Gummipiste',      desc: 'Wird breit und schmal',   dx: 0,    w: 62, breathe: 0.55 },
  wander:   { name: 'Wanderkurve',     desc: 'Die Kurve wandert!',      dx: 0,    w: 50, wander: 75 },
  serpent:  { name: 'Serpentinen',     desc: 'Wilde Kurvenorgie',       dx: 0,    w: 46, wig: 120, wf: 1.5 },
  bogen:    { name: 'Riesenbogen',     desc: 'Riesiger Bogen – abkürzen?', dx: 0, w: 50, wig: 210, wf: 0.5 },
  tunnel:   { name: 'Tunnel',          desc: 'Stockdunkel!',            dx: 0,    w: 48, tunnel: true, fenceAlways: true },
};
const OBJ = {
  baum:       { name: 'Baum',        desc: 'Aufprall = Stopp',          kind: 'h', r: 5 },
  fels:       { name: 'Felsen',      desc: 'Langer Sturz',              kind: 'h', r: 7 },
  busch:      { name: 'Busch',       desc: 'Bremst etwas',              kind: 'h', r: 7 },
  ski:        { name: 'Ski-Paar',    desc: 'Stolperfalle',              kind: 'h', r: 5 },
  verletzt:   { name: 'Verletzter',  desc: 'Bloß nicht drüber!',        kind: 'h', r: 8 },
  schneemann: { name: 'Schneemann',  desc: 'Durchfahren = langsam',     kind: 'h', r: 6 },
  loch:       { name: 'Loch',        desc: 'Reinfallen = raus',         kind: 'h', r: 9 },
  rampe:      { name: 'Rampe',       desc: 'Springen & abkürzen',       kind: 'h', r: 9 },
  booster:    { name: 'Booster',     desc: 'Turbo-Streifen',            kind: 'h', r: 9 },
  baer:       { name: 'Bär',         desc: 'Läuft quer über die Piste', kind: 'h', r: 7 },
  graben:     { name: 'Gletscherspalte', desc: 'Quer über die Piste – springen!', kind: 'h', r: 22 },
  sprung:     { name: 'Schanze + Loch', desc: 'Rampe mit Loch dahinter',  kind: 'h', r: 9 },
  lift:       { name: 'Skilift',     desc: 'Gondel nimmt dich mit',     kind: 'h', r: 8 },
  bier:       { name: 'Bier',        desc: 'Unbesiegbar, rempeln',      kind: 'i', r: 7 },
  fluegel:    { name: 'Flügel',      desc: 'Rettet beim Absturz',       kind: 'i', r: 7 },
  angel:      { name: 'Angel',       desc: 'Holt Gegner zu dir',        kind: 'i', r: 7 },
  lanze:      { name: 'Lanze',       desc: 'Gegner aufspießen',         kind: 'i', r: 7 },
  ruestung:   { name: 'Rüstung',     desc: 'Schützt vor 1 Angriff',     kind: 'i', r: 7 },
  ball:       { name: 'Luftball',    desc: 'Bounct Gegner weg',         kind: 'i', r: 7 },
  invert:     { name: 'Verdreher',   desc: 'Platz 1 lenkt verkehrt',    kind: 'i', r: 7 },
  joint:      { name: 'Joint',       desc: 'Leichter Schwindel',        kind: 'i', r: 7 },
};
const OBST_POOL = ['baum', 'baum', 'fels', 'busch', 'ski', 'verletzt', 'schneemann', 'loch', 'rampe', 'rampe', 'booster', 'booster', 'baer', 'lift', 'graben', 'sprung', 'sprung'];
const ITEM_POOL = ['bier', 'bier', 'fluegel', 'angel', 'lanze', 'ruestung', 'ball', 'invert', 'joint'];
const DIR_SPEED = { down: 175, left: 110, right: 110, brake: 0 };
const DIR_ANG = { down: 0, left: -0.9, right: 0.9, brake: 0 };
const CRASHERS = { baum: 1.0, fels: 1.5, ski: 0.6, verletzt: 1.1, baer: 1.2 };
const ATTACKS = { crash: 1, pull: 1, invert: 1, skewer: 1, bounce: 1 };

// ----- Einstellungen (vom Host, gelten für alle) -----
const POWER_KEYS = [
  ['bier', 'Bier: Dauer'], ['joint', 'Joint: Dauer'], ['angel', 'Angel: Reichweite'], ['lanze', 'Lanze: Mitnahme-Zeit'],
  ['ball', 'Luftball: Dauer'], ['invert', 'Verdreher: Dauer'], ['booster', 'Booster: Stärke'], ['rampe', 'Rampe: Sprungweite'],
  ['lift', 'Skilift: Mitnahme-Zeit'], ['baer', 'Bär: Tempo'], ['bots', 'Bot-Stärke']];
function defaultCfg() {
  const enabled = {};
  for (const k of [...Object.keys(OBJ), ...Object.keys(SEG)]) enabled[k] = true;
  const power = {}; for (const [k] of POWER_KEYS) power[k] = 100;
  return { target: 8, itemSteps: 2, obstSteps: 2, buildTime: 30, openChance: 28, power, enabled };
}
let CFG = defaultCfg();
function loadCfg() {
  try { const c = JSON.parse(lsGet('skiCfg') || 'null'); if (c) { const d = defaultCfg(); CFG = { ...d, ...c, power: { ...d.power, ...c.power }, enabled: { ...d.enabled, ...c.enabled } }; } } catch (e) { CFG = defaultCfg(); }
}
function saveCfg() { lsSet('skiCfg', JSON.stringify(CFG)); }
const pw = k => (CFG.power[k] == null ? 100 : CFG.power[k]) / 100;

// ----- Ränge -----
const RANKS = [[0, 'Pistenneuling', '#c9d8ea'], [60, 'Pflugfahrer', '#d9a066'], [180, 'Kurvenkratzer', '#a7f070'], [400, 'Carving-Profi', '#73eff7'],
  [750, 'Buckelpisten-Ass', '#c49ce6'], [1300, 'Schanzenkönig', '#ef7d57'], [2200, 'Pistengott', '#ffcd75']];
function rankOf(xp) { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; return i; }
function rankChip(xp) { const r = RANKS[rankOf(xp || 0)]; return `<span class="rk" style="background:${r[2]}">${esc(r[1])}</span>`; }
function myXp() { return +(lsGet('skiXp') || 0); }
function addXp(n) {
  const before = rankOf(myXp()); const xp = myXp() + n; lsSet('skiXp', xp);
  const after = rankOf(xp);
  if (after > before) setTimeout(() => bigText('RANG-AUFSTIEG!<small>' + esc(RANKS[after][1]) + '</small>', 3000), 600);
  renderRankBox();
}

// ===================== Hilfsfunktionen =====================
const rnd = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(rnd() * a.length)];
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
const fmtTime = t => t == null ? '–' : t.toFixed(2) + 's';
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* egal */ } }
function cleanName(n) { n = String(n || '').trim().slice(0, 12); return n || 'SKIFAHRER'; }
function hash2(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return (h ^ (h >>> 16)) >>> 0; }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255), g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255), b = clamp(Math.round((n & 255) * f), 0, 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// ===================== Pixel-Grafik =====================
const PAL = { k: '#1a1c2c', m: '#5d275d', r: '#b13e53', o: '#ef7d57', y: '#ffcd75', l: '#a7f070', g: '#38b764', G: '#257179',
  n: '#29366f', N: '#3b5dc9', L: '#41a6f6', q: '#73eff7', w: '#f4f4f4', x: '#94b0c2', X: '#566c86', z: '#333c57',
  b: '#8b5a2b', B: '#5d3a1a', p: '#f4c09a', s: '#c9d8ea', Y: '#e8a33c', R: '#e43b44', h: '#4b2c14',
  T: '#d9a066', V: '#8b7fd8', P: '#d9a07a', Q: '#bff6fa' };

const SPR = {
  skD: ['...kkkk...', '..kcCCck..', '..khpphk..', '.kcccccck.', 'xkcCccCckx', 'x.kcccck.x', 'x.kCkkCk.x', 'x.kk..kk.x',
    '...n..n...', '...n..n...', '...n..n...', '...n..n...', '...c..c...'],
  skR: ['...kkkk...', '..kcCCck..', '..khpphk..', '.kcccccck.', 'xkcCccCckx', '.xkcccck.x', '..kCkkCk.x', '..kk.kk...',
    '...n..n...', '....n..n..', '.....n..n.', '......n..n', '......c..c'],
  skFall: ['n..........n', '.n........n.', '..nkkkkkkn..', '.kccccccppk.', '.kcCccCcppk.', '..kkkkkkkk..', '..n......n..', '.n........n.', 'n..........n'],
  tree: ['......k......', '.....kwk.....', '....kwgwk....', '....kgggk....', '...kwgggwk...', '...kggggGk...', '..kwgggggwk..', '..kgggggGGk..',
    '.kwgggggggwk.', '.kggggggGGGk.', 'kwgggggggggwk', 'kgggggggGGGGk', '.kkkkkbkkkkk.', '.....kbk.....', '.....kBk.....', '.....kkk.....'],
  bush: ['...kkk.kk...', '..kwwgkwgk..', '.kglggggggk.', 'kgglgggggGgk', 'kggggggGGGgk', 'kgggggGGGGGk', '.kkkkkkkkkk.'],
  rock: ['....kkkk....', '..kkwwwwkk..', '.kxxwxxxxXk.', '.kxxxxxxXXk.', 'kxxxxxxXXXXk', 'kxxxxxXXXXXk', 'kXxxxXXXXXzk', '.kkkkkkkkkk.'],
  snowman: ['...kkkk...', '...kzzk...', '..kkkkkk..', '..kwwwwk..', '..kzwwzk..', '..kwwoook.', '..krrrrk..', '.kwwwwwwk.',
    'kwwwzwwwsk', 'kwwwwwwwsk', 'kwwwzwwssk', '.kwwwwssk.', '..kkkkkk..'],
  skis: ['k........k', 'rk......kr', '.rk....kr.', '..rk..kr..', '...rkkr...', '....kk....', '...rkkr...', '..rk..kr..', '.rk....kr.', '.ssswwsss.', '..ssssss..'],
  hurt: ['....kkkkkk....', '..kkLLLLLLkkk.', 'kkwwLLLLLLkppk', 'kwwwLLLLLLkppk', 'kkwwLLLLLLkkk.', '..kkkkkkkkk...'],
  cross: ['kkkkk', 'kwRwk', 'kRRRk', 'kwRwk', 'kkkkk'],
  ramp: ['kkkkkkkkkkkkkkkk', 'kwwwwwwwwwwwwwwk', 'kbbbbbbbbbbbbbbk', 'kBBBBBBBBBBBBBBk', 'kbbbbbbbbbbbbbbk', 'kBBBBBBBBBBBBBBk',
    'kbbbbbbbbbbbbbbk', 'kBBBBBBBBBBBBBBk', 'kyyyyyyyyyyyyyyk', 'kkkkkkkkkkkkkkkk'],
  bear: ['..kk..kk..........', '.kbbkkbbk.........', 'kbbbbbbbbkkkkkkk..', 'kbkbbbbbbbbbbbbbk.', 'kpbbbbbbbbbbbbbbbk', 'kkbbbbbbbbbbbbbbbk',
    '.kkbbbbbbbbbbbbbbk', '..kbbbbBbbbbbbBbbk', '..kbbk.kbbk.kbbkk.', '..kkkk.kkkk.kkkk..'],
  bear2: ['..kk..kk..........', '.kbbkkbbk.........', 'kbbbbbbbbkkkkkkk..', 'kbkbbbbbbbbbbbbbk.', 'kpbbbbbbbbbbbbbbbk', 'kkbbbbbbbbbbbbbbbk',
    '.kkbbbbbbbbbbbbbbk', '..kbbbbBbbbbbbBbbk', '...kbbkkbbk.kbbk..', '...kkkkkkkk.kkkk..'],
  gondel: ['.....kk.....', '.....kk.....', '....kxxk....', '.....kk.....', '..kkkkkkkk..', '.kLLLLLLLLk.', 'kLqqLqqLqqLk', 'kLqwLqwLqwLk',
    'kLLLLLLLLLLk', 'kRRRRRRRRRRk', 'kRRRRRRRRRRk', '.kkkkkkkkkk.'],
  mast: ['kxxk', 'kxxk', 'kXXk', 'kxxk', 'kxxk', 'kXXk', 'kxxk', 'kkkk'],
  hut: ['..........kkkkkk..........', '........kkwwwwwwkk........', '......kkwwwwwwwwwwkk......', '....kkwwwwwwwwwwwwwwkk....',
    '..kkwwwwwwwwwwwwwwwwwwkk..', 'kkwwwwwwwwwwwwwwwwwwwwwwkk', 'kBBBBBBBBBBBBBBBBBBBBBBBBk', '.kbbbbbbbbbbbbbbbbbbbbbbk.',
    '.kbkkkkbbbbbbbbbbbkkkkbbk.', '.kbkyykbbbkkkkbbbbkyykbbk.', '.kbkyykbbbkhhkbbbbkyykbbk.', '.kbkkkkbbbkhhkbbbbkkkkbbk.',
    '.kbbbbbbbbkhhkbbbbbbbbbbk.', '.kkkkkkkkkkkkkkkkkkkkkkkk.'],
  bier: ['..wwwww...', '.wwwwwww..', '.kwwwwwk..', '.kyyyyyk..', '.kyYyyykkk', '.kyYyyyk.k', '.kyYyyyk.k', '.kyyyyykkk', '.kyyyyyk..', '..kkkkk...'],
  fluegel: ['kk........kk', 'kwk......kwk', 'kwwk....kwwk', 'kwwwk..kwwwk', '.kwwwkkwwwk.', '.kswwkkwwsk.', '..kssskssk..', '...kk..kk...'],
  angel: ['........kk', '.......kbk', '......kbk.', '.....kbk.x', '....kbk..x', '...kbk...x', '..kbk....x', '.kkk.....x', 'kXk......x', '.k.....kRk'],
  lanze: ['...........k', '..........kw', '.........kwk', '........kxk.', '.......kxk..', '......kxk...', '.....kxk....', '..kkkxk.....', '..kRRk......', '.kRRk.......', 'kbk.........', 'kk..........'],
  ruestung: ['....RR.....', '...kkRkk...', '..kxxxxxk..', '.kxwxxxxXk.', '.kxxxxxxXk.', '.kkkkkkkkk.', '.kxkxkxkXk.', '.kxxxxxxXk.', '..kxxxxXk..', '...kkkkk...'],
  ball: ['...kkkkk...', '.kkRRwLLkk.', 'kRRRRwLLLLk', 'kRRRRwLLLLk', 'kwwwwwwwwwk', 'kyyyywggggk', 'kyyyywggggk', '.kkyywggkk.', '...kkkkk...'],
  invert: ['..k.......', '.kRkkkkkk.', 'kRRRRRRRRk', '.kRkkkkkk.', '..k....k..', '.kkkkkkLk.', 'kLLLLLLLLk', '.kkkkkkLk.', '.......k..'],
  joint: ['.........x..', '..........x.', '.........x..', 'kkkkkkkkkk..', 'kywwwwwwwkRo', 'kywwwwwwwkok', 'kkkkkkkkkk..', '..l.........', '.lll........', 'lllll.......', '..l.........'],
};
// Detaillierte Sprites in doppelter Auflösung (1 Zeichen = halber Welt-Pixel)
const SPR_HD = {"skD":["........kkkkkk........","......kkCCCCCCkk......",".....kCCccccccCCk.....","....kCccccccccccCk....","....kCcwwccccwwcCk....","....kCccccccccccCk....","....kkkkkkkkkkkkkk....","....kqqqLLkkLLqqqk....","....kqwqqLkkLqqwqk....","....kkkkkkkkkkkkkk....","....hkppppppppppkh....","...hhkppppppppppkhh...","...hhkppprrrrpppkhh...","...hhhkkppppppkkhhh...","...hhkkwwwwwwwwkkhh...","..kkkcccccccccccckkk..",".kcccccccCwwCccccccck.","kccCcccccCwwCcccccCcck","kcCkccccccwwcccccckCck","kcCkcccccCwwCccccckCck","kkxkCcccccwwcccccCkxkk","x.k.kCccccCCccccCk.k.x","x...knnnnnnnnnnnnk...x","x...knnnnk..knnnnk...x","x...knnNnk..knNnnk...x","x...kzzzzk..kzzzzk...x","x...kzzzzk..kzzzzk...x","x...kRRRRk..kRRRRk...x","x...kRRRRk..kRRRRk...x","....kkkkkk..kkkkkk...."],"skR":["..........kkkkkk............","........kkCCCCCCkk..........",".......kCCccccccCCk.........","......kCccccccccccCk........","......kCcwwccccwwcCk........","......kCccccccccccCk........","......kkkkkkkkkkkkkk........","......kqqqLLkkLLqqqk........","......kqwqqLkkLqqwqk........","......kkkkkkkkkkkkkk........","......hkppppppppppkh........",".....hhkppppppppppkhh.......",".....hhkppprrrrpppkhh.......",".....hhhkkppppppkkhhh.......",".....hhkkwwwwwwwwkkhh.......","....kkkcccccccccccckkk......","...kcccccccCwwCccccccck.....","..kccCcccccCwwCcccccCcck....","..kcCkccccccwwcccccckCck....","..kcCkcccccCwwCccccckCck....","..kkxkCcccccwwcccccCkxkk....",".xx.k.kCccccCCccccCk.k.xx...",".x......knnnnnnnnnnnnk..x...",".x......knnnnk..knnnnk..x...","..x.....knnNnk..knNnnk...x..","..x.....kzzzzk..kzzzzk...x..","..x....RkzzzzkR.kzzzzk...x..","...x...kRR....kRR.........x.","...x....kkRR...kkRR.......x.","...x......kkRR...kkRR.....x.","....x.......kkRR...kkRR....x","..............kkR....kkR....","................k......k....","............................"],"skL":["............kkkkkk..........","..........kkCCCCCCkk........",".........kCCccccccCCk.......","........kCccccccccccCk......","........kCcwwccccwwcCk......","........kCccccccccccCk......","........kkkkkkkkkkkkkk......","........kqqqLLkkLLqqqk......","........kqwqqLkkLqqwqk......","........kkkkkkkkkkkkkk......","........hkppppppppppkh......",".......hhkppppppppppkhh.....",".......hhkppprrrrpppkhh.....",".......hhhkkppppppkkhhh.....",".......hhkkwwwwwwwwkkhh.....","......kkkcccccccccccckkk....",".....kcccccccCwwCccccccck...","....kccCcccccCwwCcccccCcck..","....kcCkccccccwwcccccckCck..","....kcCkcccccCwwCccccckCck..","....kkxkCcccccwwcccccCkxkk..","...xx.k.kCccccCCccccCk.k.xx.","...x..knnnnnnnnnnnnk......x.","...x..knnnnk..knnnnk......x.","..x...knnNnk..knNnnk.....x..","..x...kzzzzk..kzzzzk.....x..","..x...kzzzzk.RkzzzzkR....x..",".x.........RRk....RRk...x...",".x.......RRkk...RRkk....x...",".x.....RRkk...RRkk......x...","x....RRkk...RRkk.......x....","....Rkk....Rkk..............","....k......k................","............................"],"skFall":[".xxxxxxxxkkkk.................",".........kccck................","........kxCCcck...............",".........kkkCckhhhh...........","kkkkkkkkkCcccckhhhhhkkkkkkk...","kRRzznnnCcccccckhkkkkqqkCCCk..","kRRzznnnccccccckkpppkwqkcccCk.","kRRzzNnncccccccwkpppkqqkcwcCk.","kRRzznnncccccccwppppkqLkcwccCk","kkkkkkknccCcCCcwprppkLLkccccCk",".......nCwwwwwcwprppkkkkccccCk",".......nCwwwwwcwprppkkkkccccCk","kkkkkkknccCcCCcwprppkLLkccccCk","kRRzznnncccccccwppppkqLkcwccCk","kRRzzNnncccccccwkpppkqqkcwcCk.","kRRzznnnccccccckkpppkwqkcccCk.","kRRzznnnCcccccckhkkkkqqkCCCk..","kkkkkkkkkCcccckhhhhhkkkkkkk...",".........kkkCckhhhh...........","........kxCCcck...............",".........kccck................",".xxxxxxxxkkkk................."],"gondel":["..........kkkk..........","..........kxxk..........","..........kxxk..........","..........kkkk..........","....kkkkkkkkkkkkkkkk....","...kNNNNNNNNNNNNNNNNk...","..kNLLLLLLLLLLLLLLLLNk..","..kNkqqqkkqqqqkkqqqkNk..","..kNkqwqkkqwwqkkqwqkNk..","..kNkqqqkkqqqqkkqqqkNk..","..kNkkkkkkkkkkkkkkkkNk..","..kNNNNNNNNNNNNNNNNNNk..","..kRRRRRRRRRRRRRRRRRRk..","..kRRRRRRRRRRRRRRRRRRk..","..kNNNNNNNNNNNNNNNNNNk..","...kkkkkkkkkkkkkkkkkk..."],"wheel":[".kkkk.","kVVVVk","kVwVVk","kVVVVk",".kkkk."],"mast":["kkkkkkkk","..kxxk..","..kxxk..","..kXXk..","..kxxk..","..kxxk..","..kXXk..","..kxxk..","..kxxk..","..kXXk..","..kxxk..","..kxxk..",".kkkkkk.","kxxxxxxk","kkkkkkkk"],"bear":["..kkk.kkk...................",".kbbbkbbbk..................",".kbBbbbBbk..kkkkkkkkkk......","kbbbbbbbbbkkbbbbbbbbbbkk....","kbkwbbbbbbbbbbbbbbbbbbbbk...","kbkkbbbbbbbbbbbbbbbbbbbbbk..","kTTTbbbbbbbbbbbbbbbbbbbbbbk.","kkTTbbbbbbbbbbbbbbbbbbbbbbk.",".kkkbbbbbbbbbbbbbbbbbbbbbbbk","...kbbbbbbbbbbbbbbbbbbbbbbbk","...kbbbbBbbbbbbbbbbbbBbbbbbk","...kbbbBBbbbbbbbbbbbBBbbbbk.","...kbbk.kbbk.....kbbk.kbbk..","...kbbk.kbbk.....kbbk.kbbk..","...kBBk.kBBk.....kBBk.kBBk..","...kkkk.kkkk.....kkkk.kkkk.."],"bear2":["..kkk.kkk...................",".kbbbkbbbk..................",".kbBbbbBbk..kkkkkkkkkk......","kbbbbbbbbbkkbbbbbbbbbbkk....","kbkwbbbbbbbbbbbbbbbbbbbbk...","kbkkbbbbbbbbbbbbbbbbbbbbbk..","kTTTbbbbbbbbbbbbbbbbbbbbbbk.","kkTTbbbbbbbbbbbbbbbbbbbbbbk.",".kkkbbbbbbbbbbbbbbbbbbbbbbbk","...kbbbbbbbbbbbbbbbbbbbbbbbk","...kbbbbBbbbbbbbbbbbbBbbbbbk","...kbbbBBbbbbbbbbbbbBBbbbbk.","....kbbkbbk.......kbbkbbk...","....kbbkbbk.......kbbkbbk...","....kBBkBBk.......kBBkBBk...","....kkkkkkk.......kkkkkkk..."],"tree":["..........kk..........",".........kwwk.........","........kwwwwk........","........kgwwgk........",".......kggggggk.......","......kwggggggwk......","......kGggggggGk......",".....kwwggggggwwk.....",".....kGGggggggGGk.....","....kwwggggggggwwk....","....kkGGggggggGGkk....","...kwwgGggggggGgwwk...","...kGGGggggggggGGGk...","..kwwwgGggggggGgwwwk..","..kkGGGggggggggGGGkk..",".kwwgGGggggggggGGgwwk.",".kGGGGggggggggggGGGGk.","kwwwgGGggggggggGGgwwwk","kGGGGGGggggggggGGGGGGk",".kkkkkkkkkkkkkkkkkkkk.","........kbbbbk........","........kbBBbk........","........kbBBbk........","........kkkkkk........"],"snowman":["....kkkkkkkk....","....kzzzzzzk....","....kzzzzzzk....","...kkRRRRRRkk...","..kkkkkkkkkkkk..","...kwwwwwwwwk...","..kwwwwwwwwwwk..","..kwkwwwwwwkwk..","..kwwwwoowwwwk..","..kwwwwwwwwwwk..","...kRRRRRRRRk...","b.kRRRRRRRRRRk.b",".bkwwwwwwwwwwkb.","kwbwwwwkkwwwwbwk","kswwwwwwwwwwwwsk","kswwwwwkkwwwwwsk","ksswwwwwwwwwwssk",".ksswwwwwwwwssk.","..kkkkkkkkkkkk.."],"bier":["...wwwwwwww.......","..wwwwwwwwww......",".kwwwwwwwwwwk.....",".kwwywwwwwwwk.....",".kyyyyyyyyyyk.....",".kyYyyyyyyyykkkk..",".kyYyyyyyyyyk..k..",".kyYyyyyyyyyk..k..",".kyYyyyyyyyyk..k..",".kyYyyyyyyyyk..k..",".kyYyyyyyyyykkkk..",".kyyyyyyyyyyk.....",".kwyyyyyyyywk.....",".kwwwwwwwwwwk.....","..kkkkkkkkkk......"],"fluegel":["kk......................kk","kwk....................kwk","kwwk..................kwwk","kwwwkk..............kkwwwk","kswwwwk............kwwwwsk",".kswwwwkk........kkwwwwsk.",".ksswwwwwk......kwwwwwssk.","..ksswwwwwk....kwwwwwssk..","..kssswwwwwk..kwwwwwsssk..","...kssswwwwkkkkwwwwsssk...","....ksssswwk..kwwssssk....",".....kkssswk..kwssskk.....",".......kkkk....kkkk......."],"ruestung":["........RRRR........",".......kRRRRk.......","......kkkkkkkk......",".....kxxxxxxxxk.....","....kxwxxxxxxwxk....","....kxxxxxxxxxxk....","....kkkkkkkkkkkk....","....kxkxkxxkxkxk....","....kxxxxxxxxxxk....",".....kXxxxxxxXk.....","...kkkkkkkkkkkkkk...",".kkxxxxxxxxxxxxxxkk.","kxwxkxxxxxxxxxxkxwxk","kxxxkxwxxxxxxwxkxxxk","kXxkkxxxxxxxxxxkkxXk",".kk.kxxxxxxxxxxk.kk.","....kXxxxxxxxxXk....","....kXXxxxxxxXXk....",".....kkkkkkkkkk....."],"helm":[".....RR.....","....kRRk....","...kkkkkk...","..kxxxxxxk..",".kxwxxxxwxk.",".kxxxxxxxxk.",".kkkkkkkkkk.",".kxkxkkxkxk.",".kxxxxxxxxk.","..kXxxxxXk..","...kkkkkk..."],"lanze":["........................",".....................k..","....................kRk.","...................kwk..","..................kRk...","................kkRk....","...............kwwk.....","..............kRRwk.....",".............kRRRk......","...........kkwwRk.......","..........kRRwwk........",".........kwRRRk.........",".......kkwwwRRk.........","....kkkRRRwwwk..........","...kxxwwRRRwk...........","...kxxxwwRRk............","....kxxxwwRk............","....kbxxxwk.............","...kbbbxxxk.............","..kbbbkkxxk.............",".kBbbk..kk..............",".kBBk...................","..kk....................","........................"],"angel":["....................","....................","....................",".................Bw.","................B.w.","...............B..w.","..............B...w.",".............B....w.","............B.....w.","...........B......w.","..........B.......w.",".........B........w.","........B.........w.",".......B..........w.","......k...........R.","....kXx..........kRk","...kb.X...........w.","..kb................",".kb.................","...................."],"ball":["........................",".........qqqqqq.........","......qqqqQ.Q.qqqq......",".....qqQ.w.Q.Q.Q.qq.....","....qqQww.Q.Q.Q.Q.qq....","...qqwwQ.Q.Q.Q.Q.Q.qq...","..qqQwQ.Q.Q.Q.Q.Q.Q.qq..","..qQwQ.Q.Q.Q.Q.Q.Q.Q.q..","..qww.Q.Q.Q.Q.Q.Q.Q.Qq..",".qqQ.Q.Q.Q.ppQ.Q.Q.Q.qq.",".qQ.Q.Q.Q.Qpp.Q.Q.Q.Q.q.",".q.Q.Q.Q.QRRRR.Q.Q.Q.Qq.",".qQ.Q.Q.QpQRR.p.Q.Q.Q.q.",".q.Q.Q.Q.Q.nnQ.Q.Q.Q.Qq.",".qq.Q.Q.Q.n.QnQ.Q.Q.Qqq.","..qQ.Q.Q.Q.Q.Q.Q.Q.Q.q..","..q.Q.Q.Q.Q.Q.Q.Q.Q.Qq..","..qq.Q.Q.Q.Q.Q.Q.Q.Qqq..","...qq.Q.Q.Q.Q.Q.Q.Qqq...","....qq.Q.Q.Q.Q.Q.Qqq....",".....qq.Q.Q.Q.Q.Qqq.....","......qqqq.Q.Qqqqq......",".........qqqqqq.........","........................"],"joint":["..............x.x...","...............x....","..............x.....","kkkkkkkkkkkkkkkk....","kYwwwwwwwwwwwwwkRo..","kYwwwwswwwwswwwkoR..","kkkkkkkkkkkkkkkk....","....................","...................."]};
function mirror(rows) { return rows.map(r => [...r].reverse().join('')); }
SPR.skL = mirror(SPR.skR);
function padRows(rows) { const w = Math.max(...rows.map(r => r.length)); return rows.map(r => r.padEnd(w, '.')); }
// EPX/Scale2x: verdoppelt Pixel-Art und glättet Diagonalen
function scale2x(rows) {
  const h = rows.length, w = rows[0].length, out = [];
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? '.' : rows[y][x];
  for (let y = 0; y < h; y++) {
    let r1 = '', r2 = '';
    for (let x = 0; x < w; x++) {
      const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), Cc = at(x - 1, y), D = at(x, y + 1);
      let e1 = P, e2 = P, e3 = P, e4 = P;
      if (Cc === A && Cc !== D && A !== B) e1 = A;
      if (A === B && A !== Cc && B !== D) e2 = B;
      if (D === Cc && D !== B && Cc !== A) e3 = Cc;
      if (B === D && B !== A && D !== Cc) e4 = D;
      r1 += e1 + e2; r2 += e3 + e4;
    }
    out.push(r1, r2);
  }
  return out;
}
const sprCache = new Map();
function sprite(name, color) {
  const key = name + (color || '');
  let s = sprCache.get(key);
  if (s) return s;
  const hd = SPR_HD[name];
  const base = hd ? null : padRows(SPR[name]);
  const rows = hd ? padRows(hd) : scale2x(base);
  const c = document.createElement('canvas');
  c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext('2d');
  const col = color || '#e43b44', dark = shade(col, 0.65);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = ch === 'c' ? col : ch === 'C' ? dark : (PAL[ch] || '#f0f');
    g.fillRect(x, y, 1, 1);
  }));
  s = { c, w: rows[0].length / 2, h: rows.length / 2 };
  sprCache.set(key, s);
  return s;
}
function spriteImg(name, scale, color) {
  const s = sprite(name, color);
  return `<img class="spr" src="${s.c.toDataURL()}" width="${s.w * scale}" height="${s.h * scale}" alt="">`;
}

// 3x5-Pixelschrift
const FONT = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'], Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '##.'], '!': ['.#.', '.#.', '.#.', '...', '.#.'], '?': ['##.', '..#', '.#.', '...', '.#.'],
  '.': ['...', '...', '...', '...', '.#.'], ':': ['...', '.#.', '...', '.#.', '...'], '-': ['...', '...', '###', '...', '...'],
  '+': ['...', '.#.', '###', '.#.', '...'], '/': ['..#', '..#', '.#.', '#..', '#..'], ' ': ['...', '...', '...', '...', '...'], '>': ['#..', '.#.', '..#', '.#.', '#..'],
};
function normText(s) { return String(s).toUpperCase().replace(/Ä/g, 'A').replace(/Ö/g, 'O').replace(/Ü/g, 'U').replace(/ß/g, 'SS'); }
// Schrift in Render-Pixeln (halbe Welt-Pixel) -> feiner
function pixText(g, s, x, y, color, outline, big) {
  s = normText(s);
  const u = big ? 1 : 0.5; // Größe eines Schrift-Pixels in Welt-Einheiten
  const w = (s.length * 4 - 1) * u;
  const x0 = Math.round((x - w / 2) * RS) / RS; y = Math.round(y * RS) / RS;
  const pass = (col, dx, dy) => {
    g.fillStyle = col;
    for (let i = 0; i < s.length; i++) {
      const gl = FONT[s[i]] || FONT['?'];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (gl[r][c] === '#') g.fillRect(x0 + (i * 4 + c) * u + dx, y + r * u + dy, u, u);
    }
  };
  if (outline) { pass(outline, u, u); pass(outline, 0, u); pass(outline, u, 0); }
  pass(color, 0, 0);
}

// ===================== Strecken-Geometrie =====================
let geom = null;
let TCLOCK = 0; // Uhr für bewegliche Streckenteile
function buildGeom(track) {
  const segs = []; let y = START_LEN, cx = 0, w = BASE_W;
  for (const sd of track.segs) {
    const T = SEG[sd.t] || SEG.gerade;
    const s = { t: sd.t, fence: !!sd.fence, y0: y, cx0: cx, cx1: cx + T.dx, w0: w, w1: T.w, wig: T.wig || 0, wf: T.wf || 1,
      steep: !!T.steep, ice: !!T.ice, gap: T.gap || null, kick: T.kick || null, minSp: T.minSp || 0, bumps: !!T.bumps,
      isl: T.isl || null, tunnel: !!T.tunnel, steepStart: !!T.steepStart, sway: T.sway || 0, breathe: T.breathe || 0,
      wander: T.wander || 0, bridge: !!T.bridge };
    s.dyn = !!(s.sway || s.wander);
    segs.push(s); y += SEG_LEN; cx = s.cx1; w = s.w1;
  }
  const g = { segs, finishY: y, endCx: cx, endW: w, objs: [] };
  for (const o of track.objs) {
    const s = segs[o.seg]; if (!s) continue;
    const yy = s.y0 + o.ly;
    g.objs.push({ id: o.id, t: o.t, x: trackAtG(g, yy).cx + o.rx, y: yy, rot: o.rot || 0, rx: o.rx, dyn: s.dyn });
  }
  return g;
}
function trackAtG(g, y) {
  if (y < START_LEN || !g.segs.length) return { cx: 0, w: BASE_W, fence: true, seg: -1, isls: [] };
  const i = Math.floor((y - START_LEN) / SEG_LEN);
  if (i >= g.segs.length) return { cx: g.endCx, w: Math.min(Math.max(g.endW, 90), g.endW + (y - g.finishY) * 0.7), fence: true, seg: g.segs.length, runout: true, isls: [] };
  const s = g.segs[i], t = (y - s.y0) / SEG_LEN, e = (1 - Math.cos(Math.PI * t)) / 2, env = Math.sin(Math.PI * t);
  let cx = s.cx0 + (s.cx1 - s.cx0) * e + s.wig * Math.sin(2 * Math.PI * t * s.wf);
  let w = s.w0 + (s.w1 - s.w0) * e;
  if (s.sway) cx += s.sway * Math.sin(TCLOCK * 1.3 + s.y0 * 0.013) * env;
  if (s.wander) cx += s.wander * Math.sin(2 * Math.PI * t + TCLOCK * 1.1) * env;
  if (s.breathe) w *= 1 + s.breathe * Math.sin(TCLOCK * 1.7 + s.y0 * 0.02) * env;
  const isls = [];
  if (s.isl && t > 0.12 && t < 0.88) {
    const k = Math.sin(Math.PI * (t - 0.12) / 0.76);
    for (const q of s.isl) isls.push({ c: cx + q.off * s.w1, hw: q.size * s.w1 * k, type: q.type });
  }
  return { cx, w, steep: s.steep || (s.steepStart && t < 0.14), ice: s.ice, fence: s.fence, gap: !!(s.gap && t >= s.gap[0] && t <= s.gap[1]),
    seg: i, t, s, isls, tunnel: s.tunnel, bridge: s.bridge };
}
const trackAt = y => trackAtG(geom, y);
function islandAt(t, x) { for (const q of t.isls) if (Math.abs(x - q.c) < q.hw) return q; return null; }
// befahrbare Abschnitte einer Zeile (ohne Abgrund- und Hütten-Inseln)
function intervals(t) {
  let res = [[t.cx - t.w, t.cx + t.w]];
  for (const q of t.isls) {
    const a = q.c - q.hw, b = q.c + q.hw, nxt = [];
    for (const [l, r] of res) { if (b <= l || a >= r) nxt.push([l, r]); else { if (a > l) nxt.push([l, a]); if (b < r) nxt.push([b, r]); } }
    res = nxt;
  }
  return res;
}
function nearestLane(t, x) {
  let best = t.cx, bd = 1e9;
  for (const [l, r] of intervals(t)) { if (r - l < 2) continue; const c = clamp(x, l + Math.min(4, (r - l) / 2), r - Math.min(4, (r - l) / 2)), d = Math.abs(c - x); if (d < bd) { bd = d; best = c; } }
  return best;
}
function onSurface(x, y) {
  const t = trackAt(y); if (t.gap) return false;
  if (Math.abs(x - t.cx) > t.w) return false;
  const q = islandAt(t, x);
  return !(q && q.type === 'void');
}
function setClock(t) {
  TCLOCK = t;
  if (geom) for (const o of geom.objs) if (o.dyn) o.x = trackAtG(geom, o.y).cx + o.rx;
}

let objIdCounter = 1;
function newTrack() {
  const track = { segs: [{ t: 'gerade', fence: true }, { t: 'rechts', fence: true }, { t: 'links', fence: false }, { t: 'steil', fence: true }], objs: [] };
  const start = [['baum', 0, 120, -25], ['schneemann', 1, 150, 15], ['booster', 2, 90, 0], ['busch', 2, 200, 30]];
  for (const [t, seg, ly, rx] of start) track.objs.push({ id: objIdCounter++, t, seg, ly, rx });
  return track;
}
function segOptions() {
  let keys = Object.keys(SEG).filter(k => CFG.enabled[k] !== false); if (!keys.length) keys = ['gerade'];
  const res = []; const used = new Set();
  for (let n = 0; res.length < 3 && n < 60; n++) {
    const t = pick(keys);
    const fence = SEG[t].fenceAlways ? true : rnd() * 100 >= CFG.openChance;
    const k = t + fence; if (used.has(k) && n < 50) continue; used.add(k);
    res.push({ t, fence });
  }
  return res;
}
function itemOptions(kind) {
  let pool = (kind === 'i' ? ITEM_POOL : OBST_POOL).filter(k => CFG.enabled[k] !== false);
  if (!pool.length) pool = (kind === 'i' ? OBST_POOL : ITEM_POOL).filter(k => CFG.enabled[k] !== false);
  if (!pool.length) pool = ['baum'];
  const res = new Set();
  for (let n = 0; res.size < 3 && n < 40; n++) res.add(pick(pool));
  return shuffle([...res]);
}

// ===================== Bewegliche Hindernisse =====================
function clockFor(r) { return (r && H.bots.has(r.id)) ? H.raceT : C.raceTime; }
function bearPos(o, t) {
  const tg = trackAt(o.y); const span = tg.w * 2 + 50;
  const u = ((t * 24 * pw('baer') + o.id * 37) % span + span) % span;
  return { x: tg.cx + tg.w + 25 - u, y: o.y };
}
function liftLine(o) {
  const tg = trackAt(o.y); const a = clamp(o.rot || 0, -60, 60) * Math.PI / 180;
  const ux = Math.cos(a), uy = Math.sin(a);
  const hl = (tg.w + 26) / Math.max(ux, 0.45);
  const cx = tg.cx;
  return { x0: cx - ux * hl, y0: o.y - uy * hl, x1: cx + ux * hl, y1: o.y + uy * hl, ux, uy, len: hl * 2 };
}
function gondolas(o, t) {
  const L = liftLine(o);
  const n = Math.max(2, Math.round(L.len / 55)); const res = [];
  for (let i = 0; i < n; i++) { const s = (((t * 32 + i * L.len / n + o.id * 13) % L.len) + L.len) % L.len; res.push({ i, x: L.x0 + L.ux * s, y: L.y0 + L.uy * s }); }
  return { line: L, list: res };
}

// ===================== Fahrer-Physik =====================
function makeRacer(id, x, y) {
  return { id, x, y, ang: 0, speed: 0, dir: 'down', crash: 0, inv: 0, air: 0, airMax: 1, boost: 0, beer: 0, dizzy: 0,
    invert: 0, item: null, armor: false, ball: 0, finished: false, time: 0, dead: false, falling: 0, fly: null, pull: null,
    carry: null, lift: null, kx: 0, ky: 0, onS: true, hit: new Set(), lastBump: -999, mul: 1, ramCd: {} };
}
function setAir(r, t) { if (t > r.air) { r.air = t; r.airMax = t; } }
function isMe(r) { return r === C.me; }
function startFall(r) {
  if (r.falling > 0 || r.dead) return;
  if (r.item === 'fluegel') {
    r.item = null;
    let ty = r.y + 40, t = trackAt(ty);
    if (t.gap) { ty += 70; t = trackAt(ty); }
    const tx = nearestLane(t, r.x);
    r.fly = { sx: r.x, sy: r.y, x: tx, y: ty, t: 0, dur: 1.1 };
    r.speed = Math.min(r.speed, 100); r.carry = null; r.lift = null; r.kx = r.ky = 0;
    if (isMe(r)) { toast('Flügel! Zurück auf die Piste'); updateItemUi(); }
    return;
  }
  r.falling = 0.9; r.speed *= 0.5; r.armor = false; r.ball = 0; r.carry = null; r.lift = null;
  if (isMe(r)) { vibrate(200); updateItemUi(); }
}
function snapOntoTrack(r) {
  const t = trackAt(r.y);
  if (t.gap) { r.y = t.s.y0 + t.s.gap[1] * SEG_LEN + 4; }
  const t2 = trackAt(r.y);
  r.x = clamp(r.x, t2.cx - t2.w + 4, t2.cx + t2.w - 4);
  r.x = nearestLane(t2, r.x);
  r.onS = true;
}
function posOf(r, id) {
  if (H.bots.has(r.id)) { const b = H.bots.get(id); if (b) return { x: b.x, y: b.y, v: b.speed }; const p = H.poses.get(id); return p ? { x: p.x, y: p.y, v: p.v } : null; }
  if (C.me && id === C.myId) return { x: C.me.x, y: C.me.y, v: C.me.speed };
  const o = C.remote.get(id); return o ? { x: o.x, y: o.y, v: o.p.v } : null;
}
function updateRacer(r, dt, raceTime) {
  if (r.dead) return;
  if (r.falling > 0) {
    r.falling -= dt; r.y += r.speed * 0.4 * dt;
    if (r.falling <= 0) { r.dead = true; r.falling = 0; onDeath(r); }
    return;
  }
  r.inv = Math.max(0, r.inv - dt); r.air = Math.max(0, r.air - dt); r.boost = Math.max(0, r.boost - dt);
  r.beer = Math.max(0, r.beer - dt); r.dizzy = Math.max(0, r.dizzy - dt); r.wallCd = Math.max(0, (r.wallCd || 0) - dt); r.ball = Math.max(0, r.ball - dt); r.invert = Math.max(0, r.invert - dt);
  if (r.fly) {
    const f = r.fly; f.t += dt; const k = Math.min(1, f.t / f.dur), e = k * k * (3 - 2 * k);
    r.x = f.sx + (f.x - f.sx) * e; r.y = f.sy + (f.y - f.sy) * e;
    if (k >= 1) { r.fly = null; snapOntoTrack(r); r.inv = 0.6; }
    return;
  }
  if (r.pull) {
    const p = r.pull; p.t += dt; const k = Math.min(1, p.t / p.dur);
    r.x = p.sx + (p.x - p.sx) * k; r.y = p.sy + (p.y - p.sy) * k;
    if (k >= 1) { r.pull = null; r.speed *= 0.3; if (!onSurface(r.x, r.y)) snapOntoTrack(r); r.onS = true; }
    return;
  }
  if (r.carry) { // aufgespießt: kurz mitgenommen
    r.carry.t -= dt; const p = posOf(r, r.carry.from);
    if (p && r.carry.t > 0) { r.x = p.x + 7; r.y = p.y + 9; r.speed = p.v || r.speed; r.ang = 0; return; }
    r.carry = null; r.inv = 0.5; if (!onSurface(r.x, r.y)) snapOntoTrack(r); r.onS = true;
  }
  if (r.lift) { // in der Gondel
    r.lift.t -= dt;
    const o = geom.objs.find(q => q.id === r.lift.oid);
    if (o && r.lift.t > 0) { const gd = gondolas(o, clockFor(r)).list[r.lift.i]; if (gd) { r.x = gd.x; r.y = gd.y + 1; } r.speed = 0; return; }
    r.lift = null; r.inv = 0.8; snapOntoTrack(r); r.speed = 40;
  }
  if (r.crash > 0) {
    r.crash -= dt; r.speed = Math.max(0, r.speed - 400 * dt);
    if (r.crash <= 0) { r.crash = 0; r.inv = 0.7; }
    return;
  }
  const g = trackAt(r.y);
  let dir = r.finished ? 'down' : r.dir;
  if (r.invert > 0) dir = dir === 'left' ? 'right' : dir === 'right' ? 'left' : dir;
  let target = r.finished ? 50 : DIR_SPEED[dir];
  if (g.steep) target *= 1.3;
  if (r.boost > 0) target *= 1 + 0.6 * pw('booster');
  if (r.beer > 0) target *= 1.1;
  target *= r.mul;
  if (r.speed < target) r.speed = Math.min(target, r.speed + (dir === 'down' ? 150 : 110) * (g.steep ? 1.4 : 1) * dt);
  else if (r.air <= 0) r.speed = Math.max(target, r.speed - (dir === 'brake' ? 260 : 120) * dt);
  let ta = DIR_ANG[dir];
  if (r.dizzy > 0) ta += Math.sin(time * 2.6 + r.x * 0.05) * 0.45;
  if (!(g.ice && r.air <= 0)) r.ang += (ta - r.ang) * Math.min(1, dt * (r.air > 0 ? 3 : 9));
  r.x += Math.sin(r.ang) * r.speed * dt + r.kx * dt;
  r.y += Math.cos(r.ang) * r.speed * dt + r.ky * dt;
  const kd = Math.exp(-dt * 6); r.kx *= kd; r.ky *= kd;
  if (!r.finished) interact(r, dt);
  if (!r.finished && r.y >= geom.finishY && !r.dead && r.falling <= 0) { r.finished = true; r.time = raceTime; }
}
function bounceOff(r, ox, oy, rad) {
  const dx = r.x - ox, dy = r.y - oy, d = Math.hypot(dx, dy) || 1;
  r.x = ox + dx / d * (rad + PLAYER_R + 1.5); r.y = oy + dy / d * (rad + PLAYER_R + 1.5);
  r.ang = clamp(-r.ang + (dx >= 0 ? 0.5 : -0.5), -0.9, 0.9); r.speed *= 0.75; r.inv = 0.25;
  if (isMe(r)) { shake = 0.1; vibrate(20); }
}
// An der Bande abprallen: Stoß nach innen, Richtung spiegeln, nur ab und zu bremsen
function wallBounce(r, dirX) {
  r.kx = dirX * 100;
  r.ang = clamp(-r.ang * 0.5 + dirX * 0.3, -0.9, 0.9);
  if (!(r.wallCd > 0)) { r.speed *= 0.82; r.wallCd = 0.35; if (isMe(r)) { shake = 0.15; vibrate(25); } }
}
function interact(r, dt) {
  const g = trackAt(r.y);
  // Eingebaute Schanzen / Buckel
  if (r.air <= 0 && g.s) {
    if (g.s.kick && g.t >= g.s.kick[0] && g.t < g.s.kick[1] && r.speed > g.s.minSp) {
      const dist = (g.s.gap[1] - g.t) * SEG_LEN + 18;
      setAir(r, clamp(dist / Math.max(r.speed * Math.cos(r.ang), 30), 0.35, 2.6) + 0.06);
    }
    if (g.s.bumps && ((r.y - g.s.y0) % 42) < 3 && r.y - r.lastBump > 20) { r.lastBump = r.y; setAir(r, 0.2); }
  }
  // Hütte in der Mitte = Wand
  const hut = islandAt(g, r.x);
  if (hut && hut.type === 'hut') {
    const side = r.x >= hut.c ? 1 : -1;
    r.x = hut.c + side * (hut.hw + 0.5); wallBounce(r, side);
  }
  // Pistenrand / Absturz
  const on = onSurface(r.x, r.y);
  if (r.air <= 0 && !on) {
    if (r.onS && g.fence && !g.gap) {
      const d = r.x - g.cx;
      if (Math.abs(d) > g.w) { r.x = g.cx + Math.sign(d) * (g.w - 1.5); wallBounce(r, -Math.sign(d)); }
      else { const q = islandAt(g, r.x); if (q) { const sd = Math.sign(r.x - q.c) || 1; r.x = q.c + sd * (q.hw + 1.5); wallBounce(r, sd); } }
    } else { startFall(r); return; }
  }
  if (r.air > 0) { if (r.airMax > 0.3) r.onS = false; } else r.onS = onSurface(r.x, r.y);
  const clk = clockFor(r);
  for (const o of geom.objs) {
    const dy0 = o.y - r.y; if ((dy0 > 24 || dy0 < -40) && o.t !== 'lift') continue;
    if (o.t === 'graben' || o.t === 'sprung') {
      if (o.t === 'sprung' && Math.hypot(o.x - r.x, o.y - r.y) < 9 + PLAYER_R && r.air <= 0 && r.speed > 30 && !r.hit.has(o.id)) { r.hit.add(o.id); setAir(r, (0.45 + r.speed / 330) * pw('rampe')); }
      const hy = o.t === 'graben' ? o.y : o.y + 30, hw = o.t === 'graben' ? 22 : 14;
      if (r.air <= 0 && Math.abs(r.x - o.x) < hw && Math.abs(r.y - hy) < 4.5) { startFall(r); return; }
      continue;
    }
    const T = OBJ[o.t];
    if (o.t === 'lift') {
      if (r.air > 0 || r.inv > 0 || Math.abs(dy0) > 160) continue;
      for (const gd of gondolas(o, clk).list) {
        if (Math.abs(gd.x - r.x) > 8 || Math.abs(gd.y - r.y) > 6) continue;
        if (r.armor) { r.armor = false; r.inv = 0.8; if (isMe(r)) { toast('Rüstung hat dich vor der Gondel geschützt!'); updateItemUi(); } break; }
        if (r.ball > 0) { bounceOff(r, gd.x, gd.y, 6); break; }
        r.lift = { oid: o.id, i: gd.i, t: 0.6 * pw('lift') }; r.speed = 0;
        if (isMe(r)) toast('Huch – ab in die Gondel!');
        return;
      }
      continue;
    }
    let ox = o.x, oy = o.y;
    if (o.t === 'baer') { const p = bearPos(o, clk); ox = p.x; oy = p.y; }
    const d = Math.hypot(ox - r.x, oy - r.y);
    if (d > T.r + PLAYER_R - 1) continue;
    if (T.kind === 'i') { pickup(r, o); continue; }
    if (o.t === 'booster') { if (r.air <= 0) { r.boost = 1.4; r.speed = Math.max(r.speed, 175 + 40 * pw('booster')); } continue; }
    if (o.t === 'rampe') { if (r.air <= 0 && r.speed > 30 && !r.hit.has(o.id)) { r.hit.add(o.id); setAir(r, (0.45 + r.speed / 330) * pw('rampe')); } continue; }
    if (r.air > 0) continue;
    if (o.t === 'loch') { if (d < T.r - 1) startFall(r); continue; }
    if (r.beer > 0 || r.inv > 0) continue;
    if (r.ball > 0) { if (o.t !== 'busch' && o.t !== 'schneemann') bounceOff(r, ox, oy, T.r); continue; }
    if (o.t === 'schneemann') { if (!r.hit.has(o.id)) { r.hit.add(o.id); r.speed *= 0.35; if (isMe(r)) { shake = 0.15; vibrate(40); } } continue; }
    if (o.t === 'busch') { r.speed = Math.max(Math.min(r.speed, 70), r.speed - 500 * dt); continue; }
    const dur = CRASHERS[o.t]; if (!dur) continue;
    r.crash = dur; r.speed = 0;
    const dx = r.x - ox, dyy = r.y - oy, dd = Math.hypot(dx, dyy) || 1;
    r.x = ox + dx / dd * (T.r + PLAYER_R + 1); r.y = oy + dyy / dd * (T.r + PLAYER_R + 1);
    if (isMe(r)) { shake = 0.3; vibrate(90); if (o.t === 'baer') toast('Der Bär hat dich umgehauen!'); }
    return;
  }
}
function isTaken(r, id) { return (H.bots.has(r.id) ? H.taken : C.taken).has(id); }
function claim(r, id) {
  if (isMe(r)) { C.taken.add(id); sendToHost({ type: 'take', id }); }
  else if (net.isHost && H.bots.has(r.id)) hostTake(r.id, id);
}
function pickup(r, o) {
  if (r.hit.has(o.id) || isTaken(r, o.id)) return;
  const me = isMe(r);
  switch (o.t) {
    case 'bier': r.hit.add(o.id); claim(r, o.id); r.beer = 5 * pw('bier'); if (me) toast('PROST! Unbesiegbar'); break;
    case 'joint': r.hit.add(o.id); claim(r, o.id); r.dizzy = 6 * pw('joint'); if (me) toast('Uiii … alles dreht sich'); break;
    case 'invert': r.hit.add(o.id); claim(r, o.id); requestInvert(r.id); break;
    case 'ball': r.hit.add(o.id); claim(r, o.id); r.ball = 8 * pw('ball'); if (me) toast('Luftball! Gegner werden weggebounct'); break;
    case 'ruestung':
      if (r.armor) return; // erst wieder nach Angriff/Absturz
      r.hit.add(o.id); claim(r, o.id); r.armor = true; if (me) { toast('Rüstung an! Schützt vor 1 Angriff'); updateItemUi(); } break;
    case 'fluegel': case 'angel': case 'lanze':
      if (r.item) return;
      r.hit.add(o.id); claim(r, o.id); r.item = o.t;
      if (me) { updateItemUi(); toast(o.t === 'angel' ? 'Angel! LEERTASTE zum Angeln' : o.t === 'lanze' ? 'Lanze! Nah ran + LEERTASTE' : 'Flügel! Retten dich beim Absturz'); }
      break;
  }
}
function requestInvert(byId) { if (byId === C.myId) sendToHost({ type: 'invert' }); else if (net.isHost) hostInvert(byId); }
function applyEffectTo(r, kind, d) {
  if (!r || r.dead || r.falling > 0 || r.finished) return;
  const me = isMe(r);
  if (ATTACKS[kind] && r.armor) { r.armor = false; r.inv = Math.max(r.inv, 0.4); if (me) { toast('Rüstung hat den Angriff abgewehrt!'); updateItemUi(); vibrate(60); } return; }
  if (kind === 'crash') { if (r.beer > 0 || r.air > 0) return; r.crash = 1.0; r.speed = 0; if (me) { shake = 0.3; vibrate(90); toast('Umgerempelt!'); } }
  if (kind === 'pull') { r.crash = 0; r.fly = null; r.carry = null; r.lift = null; r.pull = { sx: r.x, sy: r.y, x: d.x, y: d.y, t: 0, dur: 0.45 }; if (me) toast('Du wurdest geangelt!'); }
  if (kind === 'invert') { r.invert = 12 * pw('invert'); if (me) { toast('Steuerung VERDREHT!'); vibrate(120); } }
  if (kind === 'skewer') { if (r.air > 0) return; r.crash = 0; r.lift = null; r.carry = { from: d.from, t: d.t }; if (me) { toast('Aufgespießt!'); vibrate(80); } }
  if (kind === 'bounce') { if (r.air > 0) return; r.kx = d.vx; r.ky = d.vy; r.speed *= 0.6; if (me) { shake = 0.2; vibrate(60); toast('BOING!'); } }
}
// Zusammenstöße zwischen Fahrern (jeder rechnet nur für sich selbst)
function racerCollide(r, others, act) {
  if (r.air > 0 || r.falling > 0 || r.dead || r.fly || r.pull || r.carry || r.lift) return;
  for (const o of others) {
    if (o.id === r.id || o.d || o.fa || o.j || o.f || o.k) continue;
    const dx = r.x - o.x, dy = r.y - o.y, d = Math.hypot(dx, dy);
    if (d >= PLAYER_R * 2 || d === 0) continue;
    const cdOk = () => { if (r.ramCd[o.id] && time - r.ramCd[o.id] < 1.2) return false; r.ramCd[o.id] = time; return true; };
    if (r.beer > 0 && !o.s) { if (cdOk()) act('ram', o.id, {}); continue; }
    if (r.ball > 0 && !o.b && !o.s) { if (cdOk()) { act('bounce', o.id, { vx: Math.round(-dx / d * 170), vy: Math.round(-dy / d * 60 + 20) }); r.ball = 0; if (isMe(r)) toast('BOING! Weggebounct'); } continue; }
    if (o.s || o.b) continue;
    const push = (PLAYER_R * 2 - d) + 0.5;
    r.x += dx / d * push; r.y += dy / d * push * 0.5; r.speed *= 0.92;
  }
}
function pack(r) {
  return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, a: Math.round(r.ang * 100) / 100,
    c: r.crash > 0 ? 1 : 0, j: (r.air > 0 || r.fly) ? Math.round(airLift(r)) : 0, s: r.beer > 0 ? 1 : 0, f: r.finished ? 1 : 0,
    d: r.dead ? 1 : 0, fa: r.falling > 0 ? Math.round(r.falling * 10) / 10 : 0, w: r.fly ? 1 : 0, z: r.dizzy > 0 ? 1 : 0,
    i: r.invert > 0 ? 1 : 0, it: r.item || 0, ar: r.armor ? 1 : 0, b: r.ball > 0 ? 1 : 0, k: (r.carry || r.lift) ? 1 : 0, v: Math.round(r.speed) };
}
function airLift(r) { if (r.fly) return 14; if (r.air <= 0) return 0; const k = 1 - r.air / r.airMax; return Math.sin(Math.PI * k) * Math.min(18, 5 + r.airMax * 8); }

// ===================== Bots =====================
function botThink(b, dt, others) {
  b.think -= dt; if (b.think > 0) return;
  b.think = 0.07 + rnd() * 0.1;
  if (b.finished || b.dead) { b.dir = 'down'; return; }
  const look = b.y + 55;
  const g = trackAt(look);
  const margin = Math.min(14, g.w * 0.45);
  let tx = clamp(g.cx + b.lane * g.w * 0.45, g.cx - g.w + margin, g.cx + g.w - margin);
  if (g.isls.length) { const lanes = intervals(g); const li = clamp(Math.floor((b.lane + 1) / 2 * lanes.length), 0, lanes.length - 1); tx = (lanes[li][0] + lanes[li][1]) / 2; }
  const gk = trackAt(b.y + 70);
  if (gk.s && gk.s.kick) tx = gk.cx; // Schanze mittig anfahren
  if (b.smart) {
    for (const o of geom.objs) {
      if (o.t !== 'booster' && OBJ[o.t].kind !== 'i') continue;
      if (o.t === 'joint' || (o.t === 'invert' && rnd() < 0.5)) continue;
      const dy = o.y - b.y; if (dy > 15 && dy < 80 && Math.abs(o.x - b.x) < 35 && !b.hit.has(o.id) && !H.taken.has(o.id) && onSurface(o.x, o.y)) { tx = o.x; break; }
    }
  }
  const clk = H.raceT;
  for (const o of geom.objs) {
    if (!(CRASHERS[o.t] || o.t === 'loch' || o.t === 'graben' || o.t === 'schneemann' || o.t === 'busch' || o.t === 'joint')) continue;
    let ox = o.x; if (o.t === 'baer') ox = bearPos(o, clk + 0.5).x;
    const dy = o.y - b.y; if (dy < 2 || dy > 85) continue;
    const R = OBJ[o.t].r + 11;
    if (Math.abs(ox - tx) < R || Math.abs(ox - b.x) < R) {
      const gg = trackAt(o.y);
      const leftRoom = (ox - R) - (gg.cx - gg.w), rightRoom = (gg.cx + gg.w) - (ox + R);
      tx = leftRoom > rightRoom ? ox - R - 6 : ox + R + 6;
      break;
    }
  }
  const gNow = trackAt(b.y + 12);
  const dx = tx - b.x;
  const thr = gNow.ice ? 30 : 8;
  b.dir = dx > thr ? 'right' : dx < -thr ? 'left' : 'down';
  if (!gNow.fence) { if (b.x > gNow.cx + gNow.w - 12) b.dir = 'left'; if (b.x < gNow.cx - gNow.w + 12) b.dir = 'right'; }
  if (rnd() < b.err) b.dir = pick(['left', 'right']);
  if (b.item === 'angel' || b.item === 'lanze') {
    const range = b.item === 'angel' ? 70 * pw('angel') : LANCE_RANGE;
    for (const o of others) {
      if (o.id === b.id || o.d || o.f || o.fa || o.k) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y);
      if ((b.item === 'angel' ? o.y > b.y + 10 : true) && d < range) {
        const it = b.item; b.item = null;
        if (it === 'angel') hostPull(b.id, o.id, b.x, b.y); else hostSkewer(b.id, o.id);
        break;
      }
    }
  }
}

// ===================== Netzwerk =====================
const net = { isHost: false, offline: false, peer: null, conns: new Map(), hostConn: null };
function sendToHost(msg) {
  if (net.isHost) hostHandle(C.myId, msg);
  else if (net.hostConn && net.hostConn.open) { try { net.hostConn.send(msg); } catch (e) { /* egal */ } }
}
function broadcast(msg) {
  for (const c of net.conns.values()) if (c.open) { try { c.send(msg); } catch (e) { /* egal */ } }
  clientHandle(msg);
}
function sendTo(id, msg) {
  if (id === C.myId) { clientHandle(msg); return; }
  const c = net.conns.get(id); if (c && c.open) { try { c.send(msg); } catch (e) { /* egal */ } }
}

// ===================== Host-Logik =====================
const H = { taken: new Set(), players: new Map(), phase: 'lobby', round: 0, track: null, racers: [], finish: [], dead: new Map(), endAt: 0,
  poses: new Map(), bots: new Map(), build: null, deadline: 0, poseT: 0, ranking: [], botN: 0, built: 0, info: null, raceT: 0 };

function playerList() { return [...H.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, score: p.score, xp: p.xp || 0 })); }
function settingsMsg() { return { target: CFG.target, built: H.built }; }
function broadcastPlayers() { broadcast({ type: 'players', players: playerList(), settings: settingsMsg(), cfg: CFG }); }
function hostAddPlayer(id, name, bot, xp) {
  const used = new Set([...H.players.values()].map(p => p.color));
  H.players.set(id, { id, name, color: COLORS.find(c => !used.has(c)) || pick(COLORS), bot: !!bot, score: 0, xp: bot ? Math.floor(rnd() * 900) : (xp || 0) });
  broadcastPlayers();
}
function hostAddBot() {
  if (H.players.size >= 8) { toast('Maximal 8 Fahrer'); return; }
  const name = BOT_NAMES[H.botN % BOT_NAMES.length];
  H.botN++;
  hostAddPlayer('bot' + H.botN, name, true);
}
function hostHandle(from, msg) {
  if (!msg || typeof msg !== 'object') return;
  const racing = H.phase === 'race';
  switch (msg.type) {
    case 'join':
      if (H.players.has(from)) return;
      if (H.players.size >= 8) { sendTo(from, { type: 'full' }); return; }
      sendTo(from, { type: 'welcome', id: from, phase: H.phase, code: C.roomCode, track: H.track, cfg: CFG });
      hostAddPlayer(from, cleanName(msg.name), false, clamp(+msg.xp || 0, 0, 1e7));
      break;
    case 'pos': if (racing && msg.p) H.poses.set(from, msg.p); break;
    case 'finish': hostFinish(from, +msg.time); break;
    case 'dead': hostDead(from, +msg.y); break;
    case 'ram': if (racing) { hostEffect(msg.target, 'crash', {}); broadcast({ type: 'fx', kind: 'ram', from, to: msg.target }); } break;
    case 'bounce': if (racing) { hostEffect(msg.target, 'bounce', { vx: clamp(+msg.vx || 0, -250, 250), vy: clamp(+msg.vy || 0, -250, 250) }); broadcast({ type: 'fx', kind: 'boing', from, to: msg.target }); } break;
    case 'pull': if (racing) hostPull(from, msg.target, +msg.x, +msg.y); break;
    case 'skewer': if (racing) hostSkewer(from, msg.target); break;
    case 'invert': if (racing) hostInvert(from); break;
    case 'take': if (racing) hostTake(from, msg.id); break;
    case 'buildTrack': if (H.phase === 'buildTrack' && from === H.build.builderId) applyBuildTrack(msg.opt, msg.at); break;
    case 'placeItem': if (H.phase === 'buildItems') applyPlaceItem(from, msg.step, msg.t, +msg.x, +msg.y, +msg.rot || 0); break;
  }
}
function hostDrop(id) {
  net.conns.delete(id);
  const p = H.players.get(id); if (!p) return;
  H.players.delete(id); H.poses.delete(id);
  broadcastPlayers();
  broadcast({ type: 'note', text: p.name + ' hat das Spiel verlassen' });
  if (H.phase === 'race') hostCheckDone();
  if (H.phase === 'buildTrack' && H.build.builderId === id) autoBuildTrack();
  if (H.phase === 'buildItems' && H.build.tasks[id]) autoPlaceRest(id);
}
function hostTake(by, id) {
  if (H.taken.has(id)) return;
  H.taken.add(id);
  broadcast({ type: 'taken', id, by });
}
function hostEffect(target, kind, data) {
  const b = H.bots.get(target);
  if (b) applyEffectTo(b, kind, data);
  else sendTo(target, { type: 'effect', kind, ...data });
}
function hostPull(from, target, x, y) {
  if (!H.racers.includes(target) || !isFinite(x) || !isFinite(y)) return;
  hostEffect(target, 'pull', { x: x + (rnd() < 0.5 ? -9 : 9), y: y - 6 });
  broadcast({ type: 'fx', kind: 'angel', from, to: target });
  const a = H.players.get(from), b = H.players.get(target);
  if (a && b) broadcast({ type: 'note', text: a.name + ' angelt ' + b.name + '!' });
}
function hostSkewer(from, target) {
  if (!H.racers.includes(target)) return;
  const t = 0.8 * pw('lanze');
  hostEffect(target, 'skewer', { from, t });
  broadcast({ type: 'fx', kind: 'lanze', from, to: target, dur: t });
  const a = H.players.get(from), b = H.players.get(target);
  if (a && b) broadcast({ type: 'note', text: a.name + ' spießt ' + b.name + ' auf!' });
}
function hostInvert(from) {
  let best = null, by = -1e9;
  for (const id of H.racers) {
    if (id === from || !H.players.has(id) || H.dead.has(id) || H.finish.some(f => f.id === id)) continue;
    const p = H.poses.get(id); if (p && p.y > by) { by = p.y; best = id; }
  }
  if (!best) return;
  hostEffect(best, 'invert', {});
  const a = H.players.get(from), b = H.players.get(best);
  if (a && b) broadcast({ type: 'note', text: a.name + ' verdreht ' + b.name + ' die Steuerung!' });
}
function hostStartRace() {
  H.phase = 'race'; H.round++; H.finish = []; H.dead = new Map(); H.endAt = 0; H.poses.clear(); H.bots.clear();
  H.racers = [...H.players.keys()];
  const order = shuffle(H.racers); const n = order.length; const starts = {};
  order.forEach((id, i) => {
    const x = -BASE_W + 10 + (i + 0.5) * (BASE_W * 2 - 20) / n;
    starts[id] = [Math.round(x), Math.round(30 + rnd() * 40)];
  });
  const bs = pw('bots');
  H.racers.forEach(id => {
    const p = H.players.get(id); if (!p.bot) return;
    const b = makeRacer(id, starts[id][0], starts[id][1]);
    b.mul = clamp((0.80 + rnd() * 0.12) * (0.85 + 0.15 * bs), 0.6, 1.05); b.err = clamp((0.005 + rnd() * 0.02) / bs, 0, 0.08);
    b.lane = rnd() * 1.6 - 0.8; b.think = 0; b.smart = rnd() < 0.4 + 0.25 * bs;
    H.bots.set(id, b); H.poses.set(id, pack(b));
  });
  H.raceT = 0; H.taken = new Set();
  broadcast({ type: 'start', track: H.track, round: H.round, racers: H.racers, starts, players: playerList(), info: H.info, settings: settingsMsg(), cfg: CFG });
  H.info = null;
}
function hostFinish(id, time) {
  if (H.phase !== 'race' || !H.racers.includes(id) || H.finish.some(f => f.id === id) || H.dead.has(id) || !isFinite(time)) return;
  H.finish.push({ id, time });
  if (H.finish.length === 1) H.endAt = performance.now() + FINISH_GRACE * 1000;
  broadcast({ type: 'finished', id, time, first: H.finish.length === 1, grace: FINISH_GRACE });
  hostCheckDone();
}
function hostDead(id, y) {
  if (H.phase !== 'race' || !H.racers.includes(id) || H.dead.has(id) || H.finish.some(f => f.id === id)) return;
  H.dead.set(id, isFinite(y) ? y : 0);
  const p = H.players.get(id);
  if (p) broadcast({ type: 'note', text: p.name + ' ist abgestürzt!' });
  hostCheckDone();
}
function hostCheckDone() {
  const active = H.racers.filter(id => H.players.has(id));
  if (active.every(id => H.finish.some(f => f.id === id) || H.dead.has(id))) hostEndRace();
}
function hostEndRace() {
  if (H.phase !== 'race') return;
  H.phase = 'result';
  const has = id => H.players.has(id);
  const fin = H.finish.filter(f => has(f.id)).sort((a, b) => a.time - b.time).map(f => ({ id: f.id, time: f.time }));
  const alive = H.racers.filter(id => has(id) && !H.dead.has(id) && !fin.some(f => f.id === id))
    .sort((a, b) => ((H.poses.get(b) || {}).y || 0) - ((H.poses.get(a) || {}).y || 0)).map(id => ({ id, time: null }));
  const dead = [...H.dead.entries()].filter(([id]) => has(id)).sort((a, b) => b[1] - a[1]).map(([id]) => ({ id, time: null, dead: true }));
  const ranking = [...fin, ...alive, ...dead];
  ranking.forEach((r, i) => { const p = H.players.get(r.id); r.pts = r.dead ? 0 : Math.max(0, 3 - i); p.score += r.pts; r.name = p.name; r.color = p.color; r.xp = p.xp; });
  H.ranking = ranking;
  H.track = { ...H.track, objs: H.track.objs.filter(o => OBJ[o.t].kind !== 'i') };
  const final = H.built >= CFG.target;
  broadcast({ type: 'result', ranking, players: playerList(), round: H.round, final, settings: settingsMsg() });
  if (final) { H.phase = 'gameover'; return; }
  setTimeout(hostBeginBuildTrack, 5000);
}
function rolePlayer(idx) {
  const ids = H.ranking.map(r => r.id).filter(id => H.players.has(id));
  if (!ids.length) return [...H.players.keys()][0];
  return ids[Math.min(idx, ids.length - 1)];
}
function hostBeginBuildTrack() {
  if (H.phase !== 'result' || !H.players.size) return;
  const builder = rolePlayer(0);
  H.build = { builderId: builder, opts: segOptions() };
  H.phase = 'buildTrack'; H.deadline = performance.now() + CFG.buildTime * 1000;
  broadcast({ type: 'buildTrack', builderId: builder, opts: H.build.opts, seconds: CFG.buildTime, itemP: rolePlayer(1), obstP: rolePlayer(2) });
  if (H.players.get(builder).bot) setTimeout(() => { if (H.phase === 'buildTrack') autoBuildTrack(); }, 2200 + rnd() * 1500);
}
function autoBuildTrack() { if (H.phase === 'buildTrack') applyBuildTrack(Math.floor(rnd() * H.build.opts.length), Math.floor(rnd() * (H.track.segs.length + 1))); }
function applyBuildTrack(optIdx, at) {
  if (H.phase !== 'buildTrack') return;
  H.phase = 'trackBuilt'; // genau EIN Teil pro Runde
  optIdx = clamp(Math.floor(+optIdx) || 0, 0, H.build.opts.length - 1);
  at = Math.floor(+at); if (!isFinite(at)) at = H.track.segs.length; at = clamp(at, 0, H.track.segs.length);
  const sd = H.build.opts[optIdx];
  const segs = [...H.track.segs]; segs.splice(at, 0, { t: sd.t, fence: sd.fence });
  const objs = H.track.objs.map(o => (o.seg >= at ? { ...o, seg: o.seg + 1 } : o));
  H.track = { ...H.track, segs, objs };
  H.built++;
  const b = H.players.get(H.build.builderId);
  H.info = { builder: b ? b.name : '?', seg: sd.t, fence: sd.fence, at, items: [], obst: [] };
  broadcast({ type: 'track', track: H.track, settings: settingsMsg(), at });
  setTimeout(hostBeginBuildItems, 1300);
}
function hostBeginBuildItems() {
  if (H.phase !== 'trackBuilt') return;
  const itemP = rolePlayer(1), obstP = rolePlayer(2);
  const tasks = {};
  const add = (id, kind, n) => { for (let i = 0; i < n; i++) (tasks[id] = tasks[id] || []).push({ kind, opts: itemOptions(kind) }); };
  add(itemP, 'i', CFG.itemSteps); add(obstP, 'h', CFG.obstSteps);
  const placed = {}; for (const id in tasks) placed[id] = 0;
  H.build = { tasks, placed, itemP, obstP };
  if (H.info) { const a = H.players.get(itemP), c = H.players.get(obstP); H.info.itemP = a ? a.name : '?'; H.info.obstP = c ? c.name : '?'; }
  if (!Object.keys(tasks).length) { H.phase = 'starting'; setTimeout(hostStartRace, 600); return; }
  H.phase = 'buildItems'; H.deadline = performance.now() + (CFG.buildTime + BUILD_ITEMS_EXTRA) * 1000;
  broadcast({ type: 'buildItems', tasks, placed, itemP, obstP, seconds: CFG.buildTime + BUILD_ITEMS_EXTRA });
  for (const id in tasks) { const p = H.players.get(id); if (p && p.bot) botPlaceLoop(id); }
}
function botPlaceLoop(id) {
  setTimeout(() => {
    if (H.phase !== 'buildItems' || !H.build.tasks[id]) return;
    const st = H.build.placed[id]; const task = H.build.tasks[id][st]; if (!task) return;
    const t = pick(task.opts);
    const pos = randomPlacement(t); applyPlaceItem(id, st, t, pos.x, pos.y, pick([-45, -30, -15, 0, 15, 30, 45]));
    if (H.phase === 'buildItems') botPlaceLoop(id);
  }, 1200 + rnd() * 900);
}
const hostGeom = () => buildGeom(H.track);
function randomPlacement(t) {
  const g = hostGeom();
  for (let k = 0; k < 50; k++) {
    const y = START_LEN + 40 + rnd() * (g.finishY - START_LEN - 60);
    const x = trackAtG(g, y).cx + (rnd() * 2 - 1) * (trackAtG(g, y).w - 10);
    if (validPlaceG(g, x, y) || k > 45) return { x, y };
  }
  return { x: 0, y: START_LEN + 60 };
}
function validPlaceG(g, x, y) {
  if (y < START_LEN + 10 || y > g.finishY - 12) return false;
  const tg = trackAtG(g, y);
  if (tg.gap || Math.abs(x - tg.cx) > tg.w - 4) return false;
  if (tg.isls.some(q => Math.abs(x - q.c) < q.hw + 4)) return false;
  return !g.objs.some(o => Math.hypot(o.x - x, o.y - y) < 10);
}
function applyPlaceItem(from, step, t, x, y, rot) {
  if (H.phase !== 'buildItems') return;
  const tasks = H.build.tasks[from]; if (!tasks || step !== H.build.placed[from] || !tasks[step]) return;
  if (!tasks[step].opts.includes(t)) t = tasks[step].opts[0];
  const g = hostGeom();
  if (!isFinite(x) || !isFinite(y) || !validPlaceG(g, x, y)) { const p = randomPlacement(t); x = p.x; y = p.y; }
  const seg = clamp(Math.floor((y - START_LEN) / SEG_LEN), 0, H.track.segs.length - 1);
  const s = g.segs[seg];
  const obj = { id: objIdCounter++, t, seg, ly: Math.round(y - s.y0), rx: Math.round(x - trackAtG(g, y).cx) };
  if (t === 'lift') obj.rot = clamp(Math.round((isFinite(rot) ? rot : 0) / 15) * 15, -60, 60);
  H.track = { ...H.track, objs: [...H.track.objs, obj] };
  H.build.placed[from]++;
  if (H.info) (OBJ[t].kind === 'i' ? H.info.items : H.info.obst).push(t);
  broadcast({ type: 'track', track: H.track, settings: settingsMsg(), placed: H.build.placed });
  const done = Object.keys(H.build.tasks).every(id => H.build.placed[id] >= H.build.tasks[id].length);
  if (done) { H.phase = 'starting'; setTimeout(hostStartRace, 900); }
}
function autoPlaceRest(only) {
  for (const id of Object.keys(H.build.tasks)) {
    if (only && id !== only) continue;
    while (H.phase === 'buildItems' && H.build.placed[id] < H.build.tasks[id].length) {
      const st = H.build.placed[id]; const t = pick(H.build.tasks[id][st].opts); const p = randomPlacement(t);
      applyPlaceItem(id, st, t, p.x, p.y, pick([-30, 0, 30]));
    }
  }
}
function hostNewGame() {
  for (const p of H.players.values()) p.score = 0;
  H.round = 0; H.built = 0; H.track = newTrack(); H.phase = 'lobby';
  broadcast({ type: 'lobby', players: playerList(), settings: settingsMsg(), cfg: CFG });
  if (net.offline) hostStartRace();
}
function hostTick(dt) {
  const now = performance.now();
  if (H.phase === 'race') {
    if (C.phase === 'race') H.raceT += dt;
    const others = [...H.poses.entries()].map(([id, p]) => ({ id, ...p }));
    if (C.phase === 'race') setClock(H.raceT);
    for (const b of H.bots.values()) {
      if (C.phase === 'race') {
        botThink(b, dt, others);
        updateRacer(b, dt, H.raceT);
        racerCollide(b, others, (kind, tid, d) => {
          if (kind === 'ram') { hostEffect(tid, 'crash', {}); broadcast({ type: 'fx', kind: 'ram', from: b.id, to: tid }); }
          if (kind === 'bounce') { hostEffect(tid, 'bounce', d); broadcast({ type: 'fx', kind: 'boing', from: b.id, to: tid }); }
        });
        if (b.finished && !b.sent) { b.sent = true; hostFinish(b.id, b.time); }
      }
      H.poses.set(b.id, pack(b));
    }
    H.poseT -= dt;
    if (H.poseT <= 0 && H.phase === 'race') { H.poseT = 1 / 15; broadcast({ type: 'poses', list: [...H.poses], t: H.raceT }); }
    if (H.phase === 'race' && ((H.endAt && now > H.endAt) || H.raceT > 300)) hostEndRace();
  }
  if (H.phase === 'buildTrack' && now > H.deadline) autoBuildTrack();
  if (H.phase === 'buildItems' && now > H.deadline) autoPlaceRest();
}
function onDeath(r) {
  if (isMe(r)) { sendToHost({ type: 'dead', y: r.y }); bigText('ABGESTÜRZT!<small>Nächste Runde bist du wieder dabei</small>', 2600); }
  else if (net.isHost && H.bots.has(r.id)) hostDead(r.id, r.y);
}

// ===================== Client =====================
const C = { taken: new Set(), phase: 'menu', myId: null, roomCode: '', players: [], settings: { target: 8, built: 0 }, track: null, racers: [],
  me: null, remote: new Map(), countdown: 0, cdShown: 0, raceTime: 0, endAt: 0, round: 0,
  bt: null, step: 0, choice: null, insertAt: 0, ghost: null, buildCamY: 0, buildEnd: 0, fx: [] };
const input = { dir: 'down' };
let shake = 0;
const playerById = id => C.players.find(p => p.id === id);
const nameOf = id => { const p = playerById(id); return p ? p.name : '?'; };
function applyRemoteCfg(c) { if (c && !net.isHost) { const d = defaultCfg(); CFG = { ...d, ...c, power: { ...d.power, ...c.power }, enabled: { ...d.enabled, ...c.enabled } }; } }

function clientHandle(msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.cfg) applyRemoteCfg(msg.cfg);
  switch (msg.type) {
    case 'welcome':
      C.myId = msg.id; if (msg.code) C.roomCode = msg.code;
      if (msg.track) { C.track = msg.track; geom = buildGeom(C.track); }
      clearTimeout(joinTimer);
      showLobby(msg.phase !== 'lobby');
      break;
    case 'players':
      C.players = msg.players || []; if (msg.settings) C.settings = msg.settings;
      renderLobby();
      for (const id of [...C.remote.keys()]) if (!playerById(id)) C.remote.delete(id);
      break;
    case 'lobby':
      C.players = msg.players; C.settings = msg.settings; if (!net.offline) showLobby(false);
      break;
    case 'start': onStart(msg); break;
    case 'poses':
      if (!net.isHost && isFinite(msg.t) && C.phase === 'race') C.raceTime += (msg.t - C.raceTime) * 0.1; // Uhr angleichen (Bär/Lift)
      for (const [id, p] of msg.list) {
        if (id === C.myId) continue;
        let r = C.remote.get(id);
        if (!r) { r = { id, x: p.x, y: p.y, p }; C.remote.set(id, r); }
        const jump = Math.hypot(p.x - r.x, p.y - r.y) > 80;
        r.tx = p.x; r.ty = p.y; r.p = p; if (jump) { r.x = p.x; r.y = p.y; }
      }
      break;
    case 'finished':
      if (msg.first) C.endAt = performance.now() + msg.grace * 1000;
      if (msg.id !== C.myId) toast(nameOf(msg.id) + ' ist im Ziel – ' + fmtTime(msg.time));
      break;
    case 'effect': if (C.me) applyEffectTo(C.me, msg.kind, msg); break;
    case 'fx': C.fx.push({ kind: msg.kind, from: msg.from, to: msg.to, t: msg.dur || 0.7 }); break;
    case 'note': toast(msg.text); break;
    case 'taken': if (C.taken) C.taken.add(msg.id); break;
    case 'result': onResult(msg); break;
    case 'buildTrack': onBuildTrack(msg); break;
    case 'buildItems': onBuildItems(msg); break;
    case 'track':
      C.track = msg.track; if (msg.settings) C.settings = msg.settings;
      if (!(C.phase === 'buildTrack' && C.bt && C.bt.builderId === C.myId && C.step < 3)) geom = buildGeom(C.track);
      if (msg.at != null && C.phase === 'buildTrack') C.buildCamY = START_LEN + msg.at * SEG_LEN + SEG_LEN / 2;
      if (msg.placed && C.bt) C.bt.placed = msg.placed;
      if (C.phase === 'buildItems') renderItemStep();
      break;
    case 'full': backToMenu('Der Raum ist voll (max. 8 Fahrer).'); break;
  }
}

function onStart(msg) {
  C.track = msg.track; geom = buildGeom(C.track);
  C.players = msg.players; C.racers = msg.racers; C.round = msg.round; C.settings = msg.settings || C.settings;
  C.remote.clear(); C.fx = []; trails.clear(); C.taken = new Set();
  const st = msg.starts[C.myId];
  C.me = st ? makeRacer(C.myId, st[0], st[1]) : null;
  for (const id of C.racers) {
    if (id === C.myId) continue;
    const s = msg.starts[id]; const r0 = makeRacer(id, s[0], s[1]);
    C.remote.set(id, { id, x: r0.x, y: r0.y, tx: r0.x, ty: r0.y, p: pack(r0) });
  }
  input.dir = 'down'; setTouchActive('down');
  C.phase = 'countdown'; C.countdown = 3; C.cdShown = 0; C.raceTime = 0; C.endAt = 0;
  C.bt = null; C.ghost = null; C.choice = null;
  hideAllScreens(); $('build').classList.add('hidden'); resize();
  $('hud').classList.remove('hidden'); $('btnQuit').classList.remove('hidden');
  if (isTouch) $('touch').classList.remove('hidden');
  updateItemUi();
  const info = msg.info;
  if (info) {
    const S = SEG[info.seg];
    const nm = list => (list || []).map(t => OBJ[t] ? OBJ[t].name : t).join(', ');
    const items = nm(info.items), obst = nm(info.obst);
    showBanner(`<b>${esc(info.builder)}</b> hat ${esc(S ? S.name : '')}${info.fence ? '' : ' (ohne Absperrung!)'} eingebaut` +
      (items ? `<br>🎁 <b>${esc(info.itemP || '')}</b>: ${esc(items)}` : '') + (obst ? `<br>🚧 <b>${esc(info.obstP || '')}</b>: ${esc(obst)}` : ''), 5500);
  } else if (!C.me) showBanner('Du schaust zu – nächste Runde fährst du mit!', 4000);
  else showBanner('Runde ' + C.round + ' – Streckenteile ' + C.settings.built + '/' + C.settings.target, 2500);
  if (C.me) { camX = C.me.x; camY = C.me.y; } else { camX = 0; camY = 60; }
}
function onResult(msg) {
  C.phase = 'result'; C.players = msg.players; if (msg.settings) C.settings = msg.settings; resize();
  $('touch').classList.add('hidden'); $('build').classList.add('hidden'); $('itemSlot').classList.add('hidden'); $('hud').classList.add('hidden');
  // XP für den eigenen Rang
  const idx = msg.ranking.findIndex(r => r.id === C.myId);
  let gained = 0;
  if (idx >= 0) {
    const r = msg.ranking[idx];
    gained = 2 + r.pts * 10 + (r.time != null ? 5 : 0) + (idx === 0 && msg.ranking.length > 1 ? 10 : 0);
    if (msg.final) { const best = [...msg.players].sort((a, b) => b.score - a.score)[0]; if (best && best.id === C.myId) gained += 40; }
    addXp(gained);
  }
  const medals = ['1.', '2.', '3.'];
  const winner = msg.ranking[0];
  if (msg.final) {
    const best = [...msg.players].sort((a, b) => b.score - a.score)[0];
    $('resTitle').innerHTML = 'ENDSTAND!<br>' + esc(best ? best.name : '') + ' GEWINNT 🏆';
  } else $('resTitle').innerHTML = 'RUNDE ' + msg.round + '<br>' + (winner ? (winner.id === C.myId ? 'DU GEWINNST!' : esc(winner.name) + ' GEWINNT!') : '');
  $('resList').innerHTML = msg.ranking.map((r, i) =>
    `<li><span>${medals[i] || (i + 1) + '.'}</span><span class="dot" style="background:${r.color}"></span>${esc(r.name)}${r.id === C.myId ? ' (du)' : ''}
     <span class="tag">${r.dead ? 'abgestürzt' : r.time == null ? 'nicht im Ziel' : fmtTime(r.time)}</span><span class="pts">+${r.pts}</span></li>`).join('');
  $('resScores').innerHTML = [...msg.players].sort((a, b) => b.score - a.score).map(p =>
    `<li><span class="dot" style="background:${p.color}"></span>${esc(p.name)}${p.id === C.myId ? ' (du)' : ''} ${rankChip(p.id === C.myId ? myXp() : p.xp)}<span class="pts">${p.score}</span></li>`).join('');
  const second = msg.ranking[1] || msg.ranking[0], third = msg.ranking[2] || second;
  $('resNext').innerHTML = (gained ? `<b>+${gained} XP</b> · ` : '') + (msg.final ? 'Alle ' + C.settings.target + ' Streckenteile sind verbaut.' :
    winner ? `🏗️ <b>${esc(winner.name)}</b> baut ein Streckenteil ein.<br>🎁 <b>${esc(second.name)}</b> platziert Items · 🚧 <b>${esc(third.name)}</b> platziert Hindernisse.` : '');
  $('btnNewGame').classList.toggle('hidden', !(msg.final && net.isHost));
  $('btnResMenu').classList.toggle('hidden', !msg.final);
  showScreen('result');
}

// ---------- Bau-Phase 1: Streckenteil einfügen ----------
function enterBuildView(seconds) {
  hideAllScreens(); trails.clear();
  $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('itemSlot').classList.add('hidden');
  $('build').classList.remove('hidden');
  C.buildEnd = performance.now() + seconds * 1000;
  resize();
}
function onBuildTrack(msg) {
  C.phase = 'buildTrack'; C.bt = msg; C.step = 1; C.choice = null; C.ghost = null;
  geom = buildGeom(C.track);
  C.insertAt = C.track.segs.length;
  C.buildCamY = geom.finishY - 60;
  enterBuildView(msg.seconds);
  const mine = msg.builderId === C.myId;
  $('buildTitle').textContent = mine ? '🏗️ STRECKENTEIL WÄHLEN' : '⏳ ' + nameOf(msg.builderId) + ' BAUT';
  $('buildSub').textContent = mine ? 'Du warst Erster! Wähle ein Teil – danach bestimmst du, wo es eingefügt wird (auch mitten rein).' :
    nameOf(msg.builderId) + ' fügt ein Streckenteil ein. Danach platziert ' + nameOf(msg.itemP) + ' Items und ' + nameOf(msg.obstP) + ' Hindernisse. (Ziehen = scrollen)';
  const box = $('buildCards'); box.innerHTML = '';
  box.classList.toggle('hidden', !mine);
  $('buildBar').classList.add('hidden');
  if (mine) msg.opts.forEach((o, i) => {
    const S = SEG[o.t];
    box.appendChild(optCard(segIcon(o), S.name, S.desc, o.fence ? null : ['warn', 'OHNE ABSPERRUNG'], () => chooseSeg(i)));
  });
}
function chooseSeg(i) {
  C.choice = i; C.step = 2;
  $('buildCards').classList.add('hidden');
  $('buildTitle').textContent = '📍 WO EINFÜGEN?';
  $('buildSub').textContent = 'Stelle mit den Pfeilen wählen – der Rest der Piste rückt automatisch nach.';
  const bar = $('buildBar'); bar.classList.remove('hidden');
  bar.innerHTML = '<span id="insLabel"></span><button id="bEarly">◀ Früher</button><button id="bLate">Später ▶</button><button id="bBack">Zurück</button><button id="bOk" class="primary">Einbauen ✓</button>';
  $('bEarly').onclick = () => { C.insertAt = Math.max(0, C.insertAt - 1); previewInsert(); };
  $('bLate').onclick = () => { C.insertAt = Math.min(C.track.segs.length, C.insertAt + 1); previewInsert(); };
  $('bBack').onclick = () => { geom = buildGeom(C.track); onBuildTrack({ ...C.bt, seconds: Math.max(1, (C.buildEnd - performance.now()) / 1000) }); };
  $('bOk').onclick = () => { sendToHost({ type: 'buildTrack', opt: C.choice, at: C.insertAt }); C.step = 3; bar.classList.add('hidden'); $('buildTitle').textContent = '✅ EINGEBAUT!'; $('buildSub').textContent = 'Jetzt werden Items platziert …'; };
  previewInsert();
}
function previewInsert() {
  const o = C.bt.opts[C.choice];
  const segs = [...C.track.segs]; segs.splice(C.insertAt, 0, { t: o.t, fence: o.fence });
  const objs = C.track.objs.map(ob => (ob.seg >= C.insertAt ? { ...ob, seg: ob.seg + 1 } : ob));
  geom = buildGeom({ ...C.track, segs, objs });
  geom.highlight = C.insertAt;
  C.buildCamY = START_LEN + C.insertAt * SEG_LEN + SEG_LEN / 2;
  const n = C.track.segs.length;
  $('insLabel').textContent = C.insertAt === n ? 'Position: ganz am Ende (vor dem Ziel)' : C.insertAt === 0 ? 'Position: ganz am Anfang (nach dem Start)' : 'Position: nach Teil ' + C.insertAt + ' von ' + n;
}
// ---------- Bau-Phase 2: Items/Hindernisse platzieren ----------
function onBuildItems(msg) {
  C.phase = 'buildItems'; C.bt = msg; C.step = 0; C.choice = null; C.ghost = null;
  geom = buildGeom(C.track);
  enterBuildView(msg.seconds);
  renderItemStep();
}
function myTasks() { return C.bt && C.bt.tasks ? C.bt.tasks[C.myId] || null : null; }
function renderItemStep() {
  const msg = C.bt; if (!msg || !msg.tasks) return;
  const tasks = myTasks();
  const placed = (msg.placed && msg.placed[C.myId]) || 0;
  const box = $('buildCards'); const bar = $('buildBar');
  const progress = id => ((msg.placed && msg.placed[id]) || 0) + '/' + ((msg.tasks[id] || []).length);
  const others = [];
  if (msg.itemP !== C.myId && msg.tasks[msg.itemP]) others.push('🎁 ' + nameOf(msg.itemP) + ' platziert Items (' + progress(msg.itemP) + ')');
  if (msg.obstP !== C.myId && msg.obstP !== msg.itemP && msg.tasks[msg.obstP]) others.push('🚧 ' + nameOf(msg.obstP) + ' platziert Hindernisse (' + progress(msg.obstP) + ')');
  if (!tasks || placed >= tasks.length) {
    $('buildTitle').textContent = tasks ? '✅ FERTIG – WARTE …' : '⏳ ES WIRD PLATZIERT';
    $('buildSub').textContent = (others.join(' · ') || 'Gleich geht’s los …') + ' (Ziehen = Piste anschauen)';
    box.classList.add('hidden'); bar.classList.add('hidden');
    return;
  }
  C.step = placed; C.choice = null; C.ghost = null;
  const task = tasks[placed];
  const ofKind = tasks.filter(t => t.kind === task.kind); const idxKind = tasks.slice(0, placed + 1).filter(t => t.kind === task.kind).length;
  $('buildTitle').textContent = (task.kind === 'i' ? '🎁 ITEM ' : '🚧 HINDERNIS ') + idxKind + '/' + ofKind.length;
  $('buildSub').textContent = (task.kind === 'i' ? 'Gilt nur diese Runde.' : 'Bleibt auf der Strecke.') + ' Wählen, dann auf die Piste tippen.' + (others.length ? ' · ' + others.join(' · ') : '');
  box.innerHTML = ''; box.classList.remove('hidden'); bar.classList.add('hidden');
  for (const t of task.opts) {
    const O = OBJ[t];
    box.appendChild(optCard(objIcon(t), O.name, O.desc, [O.kind, O.kind === 'i' ? 'ITEM' : 'HINDERNIS'], () => chooseItem(t)));
  }
}
function chooseItem(t) {
  C.choice = t; C.ghost = null;
  $('buildCards').classList.add('hidden'); $('buildSub').textContent = '';
  const bar = $('buildBar'); bar.classList.remove('hidden');
  C.rot = 0;
  bar.innerHTML = `<span id="placeHint">Tippe auf die Piste, um <b>${esc(OBJ[t].name)}</b> zu platzieren. Ziehen/Mausrad = scrollen.</span>` +
    (t === 'lift' ? `<button id="bRotL">↺ Drehen</button><button id="bRotR">Drehen ↻</button>` : '') +
    `<button id="bBack2">Zurück</button><button id="bOk2" class="primary hidden">Platzieren ✓</button>`;
  if (t === 'lift') { $('bRotL').onclick = () => rotateLift(-15); $('bRotR').onclick = () => rotateLift(15); }
  $('bBack2').onclick = renderItemStep;
  $('bOk2').onclick = () => {
    if (!C.ghost) return;
    sendToHost({ type: 'placeItem', step: C.step, t: C.choice, x: Math.round(C.ghost.x), y: Math.round(C.ghost.y), rot: C.choice === 'lift' ? C.rot : 0 });
    C.ghost = null; C.choice = null; bar.classList.add('hidden');
  };
}
function rotateLift(d) {
  C.rot = clamp((C.rot || 0) + d, -60, 60);
  const h = $('placeHint'); if (h) h.textContent = 'Skilift-Winkel: ' + C.rot + '°' + (C.ghost ? ' – bestätigen oder weiter drehen.' : ' – jetzt auf die Piste tippen.');
}
function optCard(iconHtml, name, desc, kd, onClick) {
  const b = document.createElement('button');
  b.className = 'opt';
  b.innerHTML = `${iconHtml}<span class="nm">${esc(name)}</span>${kd ? `<span class="kd ${kd[0]}">${kd[1]}</span>` : ''}<span class="ds">${esc(desc)}</span>`;
  b.addEventListener('click', onClick);
  return b;
}
const ICON_SPR = { baum: 'tree', fels: 'rock', busch: 'bush', ski: 'skis', verletzt: 'hurt', schneemann: 'snowman', rampe: 'ramp', baer: 'bear', lift: 'gondel',
  bier: 'bier', fluegel: 'fluegel', angel: 'angel', lanze: 'lanze', ruestung: 'ruestung', ball: 'ball', invert: 'invert', joint: 'joint' };
function objIcon(t) {
  if (ICON_SPR[t]) { const s = sprite(ICON_SPR[t]); return spriteImg(ICON_SPR[t], Math.max(2, Math.min(4, Math.floor(36 / Math.max(s.w, s.h))))); }
  const c = document.createElement('canvas'); c.width = 44; c.height = 44; const g = c.getContext('2d');
  g.scale(2, 2); g.fillStyle = PAL.w; g.fillRect(0, 0, 22, 22);
  if (t === 'loch') drawHole(g, 11, 11);
  else if (t === 'graben') drawCrevasse(g, 11, 11, 10);
  else if (t === 'sprung') { drawSpr(g, 'ramp', 11, 9, null, 0.8); drawCrevasse(g, 11, 17, 7); }
  else drawBooster(g, 11, 11);
  return `<img class="spr" src="${c.toDataURL()}" width="66" height="66" alt="">`;
}
function segIcon(o) {
  const S = SEG[o.t]; const c = document.createElement('canvas'); c.width = 80; c.height = 68; const g = c.getContext('2d');
  g.fillStyle = PAL.z; g.fillRect(0, 0, 80, 68);
  const fake = buildGeom({ segs: [{ t: o.t, fence: o.fence }], objs: [] });
  const k = 68 / SEG_LEN;
  const kx = Math.min(0.34, 36 / (Math.abs(S.dx) / 2 + (S.wig || 0) + (S.sway || 0) + (S.wander || 0) + S.w * (1 + (S.breathe || 0))));
  for (let yy = 0; yy < 68; yy++) {
    const t = trackAtG(fake, START_LEN + yy / k);
    if (t.gap) continue;
    const cx = 40 + (t.cx - S.dx / 2) * kx, w = Math.max(2, t.w * kx);
    g.fillStyle = S.tunnel ? '#9aa4b8' : t.ice ? '#bfe9ff' : PAL.w; g.fillRect(Math.round(cx - w), yy, Math.round(w * 2), 1);
    for (const q of t.isls) { g.fillStyle = q.type === 'void' ? PAL.z : PAL.b; g.fillRect(Math.round(40 + (q.c - S.dx / 2) * kx - q.hw * kx), yy, Math.round(q.hw * 2 * kx), 1); }
    if (t.bridge && yy % 3 === 0) { g.fillStyle = PAL.B; g.fillRect(Math.round(cx - w), yy, Math.round(w * 2), 1); }
    if ((S.sway || S.wander || S.breathe) && yy % 10 === 5) { g.fillStyle = PAL.y; g.fillRect(Math.round(cx - 1), yy, 2, 2); }
    g.fillStyle = o.fence ? PAL.o : PAL.X; g.fillRect(Math.round(cx - w) - 1, yy, 1, 1); g.fillRect(Math.round(cx + w), yy, 1, 1);
    if (t.steep && yy % 8 < 2) { g.fillStyle = PAL.s; g.fillRect(Math.round(cx - w), yy, Math.round(w * 2), 1); }
    if (S.bumps && yy % 8 === 0) { g.fillStyle = PAL.s; g.fillRect(Math.round(cx - 6), yy, 12, 2); }
    if (S.kick && t.t >= S.kick[0] && t.t < S.kick[1]) { g.fillStyle = PAL.b; g.fillRect(Math.round(cx - w), yy, Math.round(w * 2), 1); }
  }
  return `<img class="spr" src="${c.toDataURL()}" width="80" height="68" alt="">`;
}

// ===================== UI =====================
const isTouch = ('ontouchstart' in window) || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
const SCREENS = ['menu', 'lobby', 'result', 'settings'];
function showScreen(id) { SCREENS.forEach(s => $(s).classList.toggle('hidden', s !== id)); }
function hideAllScreens() { SCREENS.forEach(s => $(s).classList.add('hidden')); }
let toastT = 0, bannerT = 0, bigT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hidden'), 2600); }
function showBanner(html, ms) { const el = $('banner'); el.innerHTML = html; el.classList.remove('hidden'); clearTimeout(bannerT); bannerT = setTimeout(() => el.classList.add('hidden'), ms); }
function bigText(html, ms) { const el = $('bigText'); el.innerHTML = html; el.classList.remove('hidden'); clearTimeout(bigT); if (ms) bigT = setTimeout(() => el.classList.add('hidden'), ms); }
function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* egal */ } }
const ITEM_LABEL = { angel: 'ANGELN', lanze: 'LANZE', fluegel: 'FLÜGEL' };
function updateItemUi() {
  const m = C.me, it = m && m.item;
  const show = m && (C.phase === 'race' || C.phase === 'countdown');
  $('itemSlot').classList.toggle('hidden', !show || isTouch);
  $('itemBox').innerHTML = it ? spriteImg(it, 3) : '';
  const extra = m && m.armor ? ' · 🛡 Rüstung' : '';
  $('itemHint').textContent = (it === 'angel' ? 'LEERTASTE = angeln' : it === 'lanze' ? 'LEERTASTE = aufspießen' : it === 'fluegel' ? 'rettet beim Absturz' : 'kein Item') + extra;
  const tb = $('tItem');
  tb.classList.toggle('empty', !it);
  tb.innerHTML = it ? spriteImg(it, 2) + ITEM_LABEL[it] : (m && m.armor ? 'RÜSTUNG' : 'ITEM');
}
function useItem() {
  const r = C.me; if (!r || C.phase !== 'race' || r.dead || r.falling > 0) return;
  if (r.item !== 'angel' && r.item !== 'lanze') return;
  const range = r.item === 'angel' ? 70 * pw('angel') : LANCE_RANGE;
  let best = null, bd = 1e9;
  for (const [id, o] of C.remote) {
    if (o.p.d || o.p.f || o.p.fa || o.p.k) continue;
    const d = Math.hypot(o.x - r.x, o.y - r.y);
    if (d < range && d < bd) { bd = d; best = id; }
  }
  if (!best) { toast(r.item === 'lanze' ? 'Zu weit weg – ganz nah ran!' : 'Niemand in Reichweite!'); return; }
  const it = r.item; r.item = null; updateItemUi();
  if (it === 'angel') sendToHost({ type: 'pull', target: best, x: r.x, y: r.y });
  else sendToHost({ type: 'skewer', target: best });
}
function showLobby(midGame) {
  C.phase = 'lobby';
  showScreen('lobby');
  $('lobbyCode').textContent = C.roomCode;
  $('lobbyLink').value = inviteLink();
  $('hostCtrls').classList.toggle('hidden', !net.isHost);
  $('lobbyWait').classList.toggle('hidden', net.isHost);
  $('lobbyWait').textContent = midGame ? 'Es läuft gerade ein Rennen – du steigst in der nächsten Runde ein.' : 'Warte, bis der Host das Rennen startet …';
  renderLobby();
}
function renderLobby() {
  $('lobbyPlayers').innerHTML = C.players.map(p =>
    `<li><span class="dot" style="background:${p.color}"></span>${esc(p.name)}${p.id === C.myId ? ' (du)' : ''} ${rankChip(p.xp)}<span class="tag">${p.id === 'host' ? 'HOST' : p.bot ? 'BOT' : ''}</span></li>`).join('');
  $('lobbySettings').textContent = cfgSummary();
}
function cfgSummary() { return CFG.target + ' Streckenteile · ' + CFG.itemSteps + ' Items + ' + CFG.obstSteps + ' Hindernisse/Runde · ' + CFG.openChance + '% ohne Absperrung'; }
function inviteLink() {
  const onPages = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|192\.168\.)/.test(location.hostname);
  return (onPages ? location.origin + location.pathname : GAME_URL) + '?raum=' + C.roomCode;
}
function backToMenu(message) {
  if (message) { try { sessionStorage.setItem('skiMsg', message); } catch (e) { /* egal */ } }
  location.href = location.pathname;
}
function renderRankBox() {
  const xp = myXp(), i = rankOf(xp), r = RANKS[i], next = RANKS[i + 1];
  const pct = next ? Math.round((xp - r[0]) / (next[0] - r[0]) * 100) : 100;
  $('rankBox').innerHTML = `${rankChip(xp)}<div class="bar"><i style="width:${pct}%"></i></div><span>${xp} XP${next ? ' / ' + next[0] : ''}</span>`;
}

// ----- Einstellungs-Menü -----
let settingsReturn = 'menu';
function openSettings(from) {
  if (from === 'lobby' && !net.isHost) return;
  settingsReturn = from;
  const opt = (v, list) => list.map(x => `<option ${+v === x ? 'selected' : ''}>${x}</option>`).join('');
  const range = (id, label, v, min, max, step, unit) => `<div class="sRow"><label for="${id}">${label}</label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"><span class="val" id="${id}V">${v}${unit}</span></div>`;
  const chip = k => `<label class="chip"><input type="checkbox" data-en="${k}" ${CFG.enabled[k] !== false ? 'checked' : ''}>${esc((OBJ[k] || SEG[k]).name)}</label>`;
  const nums = []; for (let i = 3; i <= 30; i++) nums.push(i);
  $('settingsBody').innerHTML = `
    <div class="sGroup"><h3>SPIEL</h3>
      <div class="sRow"><label>Streckenteile bis zum Spielende</label><select id="cTarget">${opt(CFG.target, nums)}</select></div>
      <div class="sRow"><label>Items pro Runde (Platz 2)</label><select id="cSteps">${opt(CFG.itemSteps, [0, 1, 2, 3, 4, 5])}</select></div>
      <div class="sRow"><label>Hindernisse pro Runde (Platz 3)</label><select id="cObst">${opt(CFG.obstSteps, [0, 1, 2, 3, 4, 5])}</select></div>
      ${range('cBuild', 'Bauzeit', CFG.buildTime, 15, 60, 5, 's')}
      ${range('cOpen', 'Teile ohne Absperrung', CFG.openChance, 0, 100, 5, '%')}
    </div>
    <div class="sGroup"><h3>ITEM-STÄRKE</h3>
      ${POWER_KEYS.map(([k, label]) => range('p_' + k, label, CFG.power[k], 25, 200, 25, '%')).join('')}
    </div>
    <div class="sGroup"><h3>ITEMS ERLAUBT</h3><div class="chips">${[...new Set(ITEM_POOL)].map(chip).join('')}</div></div>
    <div class="sGroup"><h3>HINDERNISSE ERLAUBT</h3><div class="chips">${[...new Set(OBST_POOL)].map(chip).join('')}</div></div>
    <div class="sGroup"><h3>STRECKENTEILE ERLAUBT</h3><div class="chips">${Object.keys(SEG).map(chip).join('')}</div></div>`;
  const body = $('settingsBody');
  body.querySelectorAll('input[type=range]').forEach(inp => inp.addEventListener('input', () => { $(inp.id + 'V').textContent = inp.value + (inp.id === 'cBuild' ? 's' : '%'); readSettings(); }));
  body.querySelectorAll('select, input[type=checkbox]').forEach(inp => inp.addEventListener('change', readSettings));
  showScreen('settings');
}
function readSettings() {
  CFG.target = +$('cTarget').value; CFG.itemSteps = +$('cSteps').value; CFG.obstSteps = +$('cObst').value;
  CFG.buildTime = +$('cBuild').value; CFG.openChance = +$('cOpen').value;
  for (const [k] of POWER_KEYS) CFG.power[k] = +$('p_' + k).value;
  $('settingsBody').querySelectorAll('input[data-en]').forEach(c => { CFG.enabled[c.dataset.en] = c.checked; });
  saveCfg(); $('cfgSummary').textContent = cfgSummary();
}
function closeSettings() {
  if (settingsReturn === 'lobby') { broadcastPlayers(); showLobby(false); }
  else showScreen('menu');
}

// ===================== Start-Varianten =====================
function myName() { const n = cleanName($('inName').value); lsSet('skiName', n); return n; }
function resetHost() { H.players.clear(); H.phase = 'lobby'; H.round = 0; H.built = 0; H.botN = 0; H.track = newTrack(); }
function startSolo() {
  const name = myName();
  net.isHost = true; net.offline = true; C.myId = 'host';
  resetHost();
  hostAddPlayer('host', name, false, myXp());
  const n = +$('selBots').value; lsSet('skiBots', n);
  for (let i = 0; i < n; i++) hostAddBot();
  hostStartRace();
}
function genCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(rnd() * A.length)]; return s; }
function peerAvailable() {
  if (typeof Peer === 'undefined') { $('menuMsg').textContent = 'Multiplayer-Bibliothek konnte nicht geladen werden – bist du online?'; return false; }
  return true;
}
function startHost(attempt = 0) {
  const name = myName();
  if (!peerAvailable()) return;
  $('menuMsg').textContent = 'Raum wird erstellt …';
  const code = genCode();
  const peer = new Peer(PEER_PREFIX + code, { debug: 1 });
  net.peer = peer;
  peer.on('open', () => {
    net.isHost = true; C.myId = 'host'; C.roomCode = code;
    resetHost();
    hostAddPlayer('host', name, false, myXp());
    $('menuMsg').textContent = '';
    C.track = H.track; geom = buildGeom(C.track);
    showLobby(false);
  });
  peer.on('connection', conn => {
    conn.on('open', () => net.conns.set(conn.peer, conn));
    conn.on('data', msg => hostHandle(conn.peer, msg));
    conn.on('close', () => hostDrop(conn.peer));
    conn.on('error', () => hostDrop(conn.peer));
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* egal */ } });
  peer.on('error', err => {
    if (err.type === 'unavailable-id' && attempt < 3) { peer.destroy(); startHost(attempt + 1); return; }
    if (C.phase === 'menu') $('menuMsg').textContent = 'Fehler beim Erstellen: ' + err.type;
    else toast('Netzwerkfehler: ' + err.type);
  });
}
let joinTimer = 0;
function joinRoom(code) {
  code = String(code || '').trim().toUpperCase();
  if (code.length < 4) { $('menuMsg').textContent = 'Bitte einen gültigen Raumcode eingeben.'; return; }
  const name = myName();
  if (!peerAvailable()) return;
  $('menuMsg').textContent = 'Verbinde mit Raum ' + code + ' …';
  C.roomCode = code;
  const peer = new Peer({ debug: 1 });
  net.peer = peer;
  peer.on('open', id => {
    C.myId = id;
    const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
    net.hostConn = conn;
    conn.on('open', () => conn.send({ type: 'join', name, xp: myXp() }));
    conn.on('data', clientHandle);
    conn.on('close', () => { if (C.phase !== 'menu') backToMenu('Die Verbindung zum Host wurde getrennt.'); });
  });
  peer.on('error', err => {
    if (err.type === 'peer-unavailable') $('menuMsg').textContent = 'Raum ' + code + ' nicht gefunden. Code richtig? Ist der Host online?';
    else if (C.phase === 'menu') $('menuMsg').textContent = 'Verbindungsfehler: ' + err.type;
    else toast('Netzwerkfehler: ' + err.type);
  });
  clearTimeout(joinTimer);
  joinTimer = setTimeout(() => { if (C.phase === 'menu') $('menuMsg').textContent = 'Keine Antwort – evtl. blockiert dein Netzwerk die Verbindung. Nochmal versuchen.'; }, 15000);
}
async function shareLink(url, text) {
  if (navigator.share && isTouch) { try { await navigator.share({ title: 'Schussfahrt', text, url }); return; } catch (e) { /* weiter */ } }
  try { await navigator.clipboard.writeText(url); toast('Link kopiert!'); } catch (e) { toast(url); }
}

// ===================== Eingabe =====================
const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'brake', a: 'left', d: 'right', s: 'down', w: 'brake', A: 'left', D: 'right', S: 'down', W: 'brake' };
window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  const d = KEYMAP[e.key];
  if (d) { input.dir = d; setTouchActive(d); e.preventDefault(); }
  if (e.key === ' ' || e.key === 'e' || e.key === 'E') { useItem(); e.preventDefault(); }
  if (isBuild()) {
    if ((e.key === 'r' || e.key === 'R') && C.choice === 'lift') rotateLift(15);
    if (e.key === 'PageDown') C.buildCamY += 200;
    if (e.key === 'PageUp') C.buildCamY -= 200;
  }
});
function setTouchActive(d) { document.querySelectorAll('#touch button[data-dir]').forEach(b => b.classList.toggle('active', b.dataset.dir === d)); }
document.querySelectorAll('#touch button[data-dir]').forEach(b => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); input.dir = b.dataset.dir; setTouchActive(input.dir); vibrate(8); });
  b.addEventListener('contextmenu', e => e.preventDefault());
});
$('tItem').addEventListener('pointerdown', e => { e.preventDefault(); useItem(); });

const canvas = $('c');
let drag = null;
function isBuild() { return C.phase === 'buildTrack' || C.phase === 'buildItems'; }
canvas.addEventListener('pointerdown', e => {
  if (!isBuild()) return;
  drag = { y: e.clientY, x: e.clientX, camY: C.buildCamY, moved: false };
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  const dy = e.clientY - drag.y, dx = e.clientX - drag.x;
  if (Math.abs(dy) > 8 || Math.abs(dx) > 8) drag.moved = true;
  if (drag.moved) C.buildCamY = clamp(drag.camY - dy / PX, 0, geom.finishY + 100);
});
canvas.addEventListener('pointerup', e => {
  if (drag && !drag.moved && C.phase === 'buildItems' && C.choice && myTasks()) {
    const w = screenToWorld(e.clientX, e.clientY);
    if (validPlaceG(geom, w.x, w.y)) {
      C.ghost = { x: w.x, y: w.y };
      const ok = $('bOk2'); if (ok) ok.classList.remove('hidden');
      const h = $('placeHint'); if (h) h.textContent = 'Gute Stelle? Bestätigen – oder woanders hintippen.';
    } else toast('Bitte frei auf die Piste tippen');
  }
  drag = null;
});
canvas.addEventListener('wheel', e => { if (isBuild()) { C.buildCamY = clamp(C.buildCamY + e.deltaY / PX, 0, geom.finishY + 100); e.preventDefault(); } }, { passive: false });

$('btnSolo').addEventListener('click', startSolo);
$('btnHost').addEventListener('click', () => startHost());
$('btnJoin').addEventListener('click', () => joinRoom($('inCode').value));
$('inCode').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom($('inCode').value); });
$('btnJoinInvite').addEventListener('click', () => joinRoom(inviteCode));
$('btnAddBot').addEventListener('click', hostAddBot);
$('btnStart').addEventListener('click', () => { if (net.isHost && H.phase === 'lobby') hostStartRace(); });
$('btnLeave').addEventListener('click', () => backToMenu());
$('btnQuit').addEventListener('click', () => { if (confirm('Spiel verlassen?')) backToMenu(); });
$('btnNewGame').addEventListener('click', () => { if (net.isHost) hostNewGame(); });
$('btnResMenu').addEventListener('click', () => backToMenu());
$('btnSettings').addEventListener('click', () => openSettings('menu'));
$('btnLobbySettings').addEventListener('click', () => openSettings('lobby'));
$('btnCfgClose').addEventListener('click', closeSettings);
$('btnCfgReset').addEventListener('click', () => { CFG = defaultCfg(); saveCfg(); openSettings(settingsReturn); $('cfgSummary').textContent = cfgSummary(); });
$('btnCopy').addEventListener('click', () => shareLink(inviteLink(), 'Fahr mit mir Ski! Raum ' + C.roomCode));
$('btnShareGame').addEventListener('click', () => shareLink(GAME_URL, 'Schussfahrt – Pixel-Ski-Rennen'));

// Menü vorbereiten
loadCfg();
$('cfgSummary').textContent = cfgSummary();
if (lsGet('skiBots') != null) $('selBots').value = lsGet('skiBots');
$('inName').value = lsGet('skiName') || '';
$('logoImg').innerHTML = spriteImg('skD', 5, '#e43b44');
$('gameLinkLabel').textContent = GAME_URL.replace('https://', '');
renderRankBox();
const inviteCode = (new URLSearchParams(location.search).get('raum') || '').toUpperCase();
if (inviteCode) { $('joinBox').classList.remove('hidden'); $('joinCodeLabel').textContent = inviteCode; $('inCode').value = inviteCode; }
try { const m = sessionStorage.getItem('skiMsg'); if (m) { $('menuMsg').textContent = m; sessionStorage.removeItem('skiMsg'); } } catch (e) { /* egal */ }

// ===================== Rendering =====================
const ctx = canvas.getContext('2d');
const buf = document.createElement('canvas'); const bctx = buf.getContext('2d');
let W = 0, Hh = 0, CW = 0, CH = 0, PX = 3;
let camX = 0, camY = 0, time = 0, anchor = 0.3;
const trails = new Map();
function resize() {
  W = window.innerWidth; Hh = window.innerHeight;
  PX = clamp(Hh / (isTouch ? 300 : 250), 1.2, 7) / (isBuild() ? 2 : 1);
  if (PX < 0.75) PX = 0.75;
  CW = Math.ceil(W / PX * RS); CH = Math.ceil(Hh / PX * RS);
  canvas.width = buf.width = CW; canvas.height = buf.height = CH;
  ctx.imageSmoothingEnabled = false; bctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize); resize();
let OX = 0, OY = 0;
const VW = () => CW / RS, VH = () => CH / RS; // sichtbarer Bereich in Welt-Einheiten
function screenToWorld(sx, sy) { return { x: sx / PX - OX, y: sy / PX - OY }; }
const snap = v => Math.round(v * RS) / RS;

function drawSpr(g, name, x, y, color, scale) {
  const s = sprite(name, color); const k = scale || 1;
  g.drawImage(s.c, snap(x - s.w * k / 2), snap(y - s.h * k + 1), s.w * k, s.h * k);
}
function shadow(g, x, y, w) {
  g.fillStyle = 'rgba(41,54,111,.22)';
  g.fillRect(snap(x - w / 2), snap(y), snap(w), 1.5); g.fillRect(snap(x - w / 2 + 1), snap(y - 0.5), snap(w - 2), 0.5);
}
function drawHole(g, x, y) {
  x = snap(x); y = snap(y);
  for (let dy = -6; dy <= 5.5; dy += 0.5) {
    const hw = Math.sqrt(Math.max(0, 1 - (dy / 6.2) ** 2)) * 11;
    g.fillStyle = PAL.k; g.fillRect(snap(x - hw), y + dy, snap(hw * 2), 0.5);
    if (dy < -1.5) { g.fillStyle = PAL.z; g.fillRect(snap(x - hw + 1), y + dy, snap(hw * 2 - 2), 0.5); }
  }
  g.fillStyle = PAL.n; g.fillRect(x - 6, y - 4, 12, 1.5);
  g.fillStyle = PAL.s; g.fillRect(x - 11.5, y - 1, 1, 3); g.fillRect(x + 10.5, y - 1, 1, 3); g.fillRect(x - 4, y + 6, 8, 1);
}
function drawCrevasse(g, x, y, hw) {
  x = snap(x); y = snap(y);
  for (let dy = -5; dy <= 5; dy += 0.5) {
    const k = 1 - Math.abs(dy) / 6, w2 = hw * (0.75 + 0.25 * k) + Math.sin(dy * 3) * 1.5;
    g.fillStyle = Math.abs(dy) > 4 ? PAL.q : dy < -2 ? PAL.n : PAL.k;
    g.fillRect(snap(x - w2), y + dy, snap(w2 * 2), 0.5);
  }
  g.fillStyle = PAL.w; g.fillRect(x - hw * 0.6, y - 5, 4, 0.5); g.fillRect(x + hw * 0.2, y + 5, 5, 0.5);
}
function drawBooster(g, x, y) {
  x = snap(x); y = snap(y);
  g.fillStyle = PAL.k; g.fillRect(x - 8, y - 11, 16, 22);
  g.fillStyle = PAL.n; g.fillRect(x - 7, y - 10, 14, 20);
  const off = (Math.floor(time * 48) % 14) / 2;
  for (let i = -2; i < 3; i++) {
    const yy = y - 9 + i * 7 + off; if (yy < y - 10 || yy > y + 6) continue;
    g.fillStyle = (i + 5) % 2 ? PAL.y : PAL.o;
    for (let k = 0; k < 5; k += 0.5) { g.fillRect(x - 5 + k, yy + k, 1.5, 0.5); g.fillRect(x + 3.5 - k, yy + k, 1.5, 0.5); }
  }
}
function drawItemBubble(g, o) {
  const bob = Math.round(Math.sin(time * 4 + o.x) * 3) / 2;
  const x = snap(o.x), y = snap(o.y);
  shadow(g, x, y + 2, 10);
  g.fillStyle = PAL.k; g.fillRect(x - 8, y - 17 + bob, 16, 16);
  g.fillStyle = Math.floor(time * 3) % 2 ? PAL.y : PAL.w; g.fillRect(x - 7, y - 16 + bob, 14, 14);
  const s = sprite(ICON_SPR[o.t]); const k = Math.min(1, 12 / Math.max(s.w, s.h));
  g.drawImage(s.c, snap(x - s.w * k / 2), snap(y - 9 + bob - s.h * k / 2), s.w * k, s.h * k);
}
function drawLift(g, o, clk, ghost, isGhost) {
  const gs = gondolas(o, ghost ? time : clk), L = gs.line;
  drawSpr(g, 'mast', L.x0, L.y0 + 2); drawSpr(g, 'mast', L.x1, L.y1 + 2);
  line(g, L.x0, L.y0 - 6, L.x1, L.y1 - 6, PAL.k, 0.5); line(g, L.x0, L.y0 - 5, L.x1, L.y1 - 5, PAL.z, 0.5);
  for (const gd of [...gs.list].sort((a, b) => a.y - b.y)) {
    drawSpr(g, 'wheel', gd.x - 2, gd.y - 4.5); drawSpr(g, 'wheel', gd.x + 2, gd.y - 4.5);
    drawSpr(g, 'gondel', gd.x, gd.y + 3);
  }
  if (isGhost) pixText(g, 'R = DREHEN', (L.x0 + L.x1) / 2, o.y + 10, PAL.y, PAL.k);
}
function drawObj(g, o, alpha, clk) {
  if (alpha != null) g.globalAlpha = alpha;
  const T = OBJ[o.t];
  switch (o.t) {
    case 'baum': shadow(g, o.x + 2, o.y, 12); drawSpr(g, 'tree', o.x, o.y + 1, null, 1.35); break;
    case 'fels': shadow(g, o.x + 1, o.y, 13); drawSpr(g, 'rock', o.x, o.y + 2); break;
    case 'busch': shadow(g, o.x, o.y, 12); drawSpr(g, 'bush', o.x, o.y + 2); break;
    case 'ski': shadow(g, o.x, o.y, 10); drawSpr(g, 'skis', o.x, o.y + 2); break;
    case 'verletzt': shadow(g, o.x, o.y + 1, 14); drawSpr(g, 'hurt', o.x, o.y + 2); drawSpr(g, 'cross', o.x - 8, o.y - 6);
      if (Math.floor(time * 2) % 2) pixText(g, '!', o.x + 6, o.y - 14, PAL.R, PAL.w, true); break;
    case 'schneemann':
      if (C.me && C.me.hit.has(o.id) && !isBuild()) { g.fillStyle = PAL.s; g.fillRect(snap(o.x - 7), snap(o.y - 1), 14, 3); g.fillStyle = PAL.w; g.fillRect(snap(o.x - 5), snap(o.y - 2), 4, 2); g.fillRect(snap(o.x + 2), snap(o.y - 1), 3, 2); g.fillStyle = PAL.o; g.fillRect(snap(o.x), snap(o.y - 3), 3, 1); }
      else { shadow(g, o.x + 1, o.y, 10); drawSpr(g, 'snowman', o.x, o.y + 2); }
      break;
    case 'loch': drawHole(g, o.x, o.y); break;
    case 'graben': drawCrevasse(g, o.x, o.y, 22); break;
    case 'sprung': drawCrevasse(g, o.x, o.y + 30, 14); shadow(g, o.x, o.y + 6, 16); drawSpr(g, 'ramp', o.x, o.y + 5); break;
    case 'rampe': shadow(g, o.x, o.y + 6, 16); drawSpr(g, 'ramp', o.x, o.y + 5); break;
    case 'booster': drawBooster(g, o.x, o.y); break;
    case 'baer': {
      const p = isBuild() || alpha != null ? { x: o.x, y: o.y } : bearPos(o, clk);
      shadow(g, p.x, p.y + 1, 16); drawSpr(g, Math.floor(time * 6) % 2 ? 'bear' : 'bear2', p.x, p.y + 2);
      break;
    }
    case 'lift': drawLift(g, o, clk, isBuild() || alpha != null, alpha != null); break;
    default:
      if (T && T.kind === 'i') { if (isBuild() || !(C.taken && C.taken.has(o.id))) drawItemBubble(g, o); }
  }
  g.globalAlpha = 1;
}
function drawBubble(g, x, y, r) {
  for (let dy = -r; dy <= r; dy += 0.5) {
    const hw = Math.sqrt(Math.max(0, r * r - dy * dy));
    g.fillStyle = 'rgba(191,246,250,.22)'; g.fillRect(snap(x - hw), snap(y + dy), snap(hw * 2), 0.5);
    g.fillStyle = 'rgba(115,239,247,.95)'; g.fillRect(snap(x - hw), snap(y + dy), 0.5, 0.5); g.fillRect(snap(x + hw) - 0.5, snap(y + dy), 0.5, 0.5);
  }
  g.fillStyle = 'rgba(115,239,247,.95)'; g.fillRect(snap(x - 2), snap(y - r), 4, 0.5); g.fillRect(snap(x - 2), snap(y + r), 4, 0.5);
  g.fillStyle = 'rgba(244,244,244,.9)';
  for (let a = 3.6; a < 4.5; a += 0.08) g.fillRect(snap(x + Math.cos(a) * (r - 2)), snap(y + Math.sin(a) * (r - 2)), 1, 0.5);
}
function drawSkier(g, x, y, a, color, name, st, isMe2) {
  const lift = st.j || 0;
  let scale = 1;
  if (st.fa) scale = clamp(st.fa / 0.9, 0.1, 1);
  if (!st.fa) shadow(g, x, y + 1, lift ? 9 : 12);
  const nm = st.c ? 'skFall' : a < -0.3 ? 'skL' : a > 0.3 ? 'skR' : 'skD';
  const s = sprite(nm, color);
  const bx = snap(x), by = snap(y - lift);
  const yOff = nm === 'skD' ? 0 : nm === 'skFall' ? 1 : 2; // Füße auf Höhe y
  if (st.w) { const flap = Math.floor(time * 10) % 2; drawSpr(g, 'fluegel', bx, by - 7 - flap); }
  if (st.inv && Math.floor(time * 12) % 2) g.globalAlpha = 0.4;
  const w = s.w * scale, h = s.h * scale;
  g.drawImage(s.c, snap(bx - w / 2), snap(by - h + 1 + yOff * scale + (1 - scale) * 6), w, h);
  g.globalAlpha = 1;
  const headY = by - 14 + (nm === 'skFall' ? 9 : 0);
  if (st.ar && !st.fa) drawSpr(g, 'helm', bx + (nm === 'skFall' ? 5 : 0), headY + 5.5);
  if (st.b && !st.fa) drawBubble(g, bx, by - 7, 11 + Math.sin(time * 6) * 0.4);
  if (st.s) for (let i = 0; i < 4; i++) { const aa = time * 6 + i * Math.PI / 2; g.fillStyle = i % 2 ? PAL.y : PAL.w; g.fillRect(snap(bx + Math.cos(aa) * 10), snap(by - 7 + Math.sin(aa) * 9), 1.5, 1.5); }
  if (st.c) for (let i = 0; i < 3; i++) { const aa = time * 5 + i * 2.1; g.fillStyle = PAL.y; g.fillRect(snap(bx + Math.cos(aa) * 8), snap(by - 14 + Math.sin(aa) * 2), 1.5, 1.5); }
  if (st.z) for (let i = 0; i < 3; i++) { const aa = -time * 4 + i * 2.1; g.fillStyle = PAL.l; g.fillRect(snap(bx + Math.cos(aa) * 7), snap(by - 17 + Math.sin(aa) * 2), 1, 1); }
  if (st.i) pixText(g, '?', bx + 8, by - 21, PAL.m, PAL.w, true);
  if (!st.fa) pixText(g, (isMe2 ? '>' : '') + name, bx, by - 24, isMe2 ? PAL.y : color, PAL.k, true);
}
function line(g, x0, y0, x1, y1, col, w) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * RS);
  g.fillStyle = col;
  for (let i = 0; i <= n; i++) { const k = i / Math.max(1, n); g.fillRect(snap(x0 + (x1 - x0) * k), snap(y0 + (y1 - y0) * k), w || 0.5, w || 0.5); }
}
function racerPos(id) {
  if (C.me && id === C.myId) return { x: C.me.x, y: C.me.y };
  const r = C.remote.get(id); return r ? { x: r.x, y: r.y } : null;
}
function rowColor(t) { return t.bridge ? '#b98a56' : t.tunnel ? '#a9b2c6' : t.ice ? '#bfe9ff' : PAL.w; }

function drawScene(g) {
  const vw = VW(), vh = VH();
  OX = Math.round((vw / 2 - camX) * RS) / RS; OY = Math.round((vh * anchor - camY) * RS) / RS;
  let sx = 0, sy = 0; if (shake > 0) { sx = Math.round((rnd() - 0.5) * 24 * shake) / 2; sy = Math.round((rnd() - 0.5) * 24 * shake) / 2; }
  const ox = OX + sx, oy = OY + sy;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // Abgrund mit Tal weit unten (Parallaxe)
  g.fillStyle = PAL.z; g.fillRect(0, 0, CW, CH);
  g.setTransform(RS, 0, 0, RS, 0, 0);
  const P1 = 0.45, cell = 14;
  const px0 = camX * P1, py0 = camY * P1;
  for (let cy = Math.floor((py0 - vh) / cell); cy <= (py0 + vh) / cell; cy++) for (let cx = Math.floor((px0 - vw) / cell); cx <= (px0 + vw) / cell; cx++) {
    const h = hash2(cx, cy);
    const X = Math.round(cx * cell + (h % 9) - px0 + vw / 2), Y = Math.round(cy * cell + ((h >> 5) % 9) - py0 + vh * anchor);
    if (X < -4 || X > vw + 4 || Y < -6 || Y > vh + 4) continue;
    const k = h % 7;
    if (k < 3) { g.fillStyle = PAL.G; g.fillRect(X, Y, 1, 1); g.fillRect(X - 1, Y + 1, 3, 1); g.fillRect(X - 1.5, Y + 2, 4, 1); g.fillStyle = PAL.n; g.fillRect(X, Y + 3, 1, 1); }
    else if (k === 3) { g.fillStyle = PAL.X; g.fillRect(X, Y, 3, 0.5); }
  }
  const P2 = 0.8;
  for (let cy = Math.floor((camY * P2 - vh) / 60); cy <= (camY * P2 + vh) / 60; cy++) for (let cx = Math.floor((camX * P2 - vw) / 80) - 1; cx <= (camX * P2 + vw) / 80 + 1; cx++) {
    const h = hash2(cx * 7 + 3, cy * 13 + 1); if (h % 3) continue;
    const X = Math.round(cx * 80 + (h % 40) - camX * P2 + vw / 2 + time * 4 % 80), Y = Math.round(cy * 60 + ((h >> 6) % 30) - camY * P2 + vh * anchor);
    g.fillStyle = 'rgba(244,244,244,.16)'; g.fillRect(X, Y, 22, 4); g.fillRect(X + 4, Y - 3, 12, 3); g.fillRect(X + 2, Y + 4, 16, 2);
  }
  // Piste als Scanlines (in Render-Auflösung = weiche Kanten)
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let s = 0; s < CH; s++) {
    const wy = s / RS - oy; const t = trackAt(wy);
    if (t.gap) continue;
    const L = Math.round((t.cx - t.w + ox) * RS), R = Math.round((t.cx + t.w + ox) * RS);
    const wyr = Math.floor(wy);
    const tile = (l, r) => {
      g.fillStyle = PAL.X; g.fillRect(l - 2, s, r - l + 4, 1);
      g.fillStyle = rowColor(t); g.fillRect(l, s, r - l, 1);
      if (t.bridge && ((wyr % 4) + 4) % 4 === 0) { g.fillStyle = PAL.B; g.fillRect(l, s, r - l, 1); }
      if (t.steep && ((wyr % 16) + 16) % 16 < 2) { g.fillStyle = '#dfe9f5'; g.fillRect(l + 6, s, r - l - 12, 1); }
      if (t.ice && ((wyr * 7) % 23 + 23) % 23 === 0) { g.fillStyle = PAL.w; g.fillRect(l + ((wyr * 13) % Math.max(1, r - l - 20) + 10), s, 16, 1); }
      if (t.s && t.s.bumps) { const u = (((wy - t.s.y0) % 42) + 42) % 42; if (u < 4) { g.fillStyle = u < 2 ? PAL.w : PAL.s; g.fillRect(l + 4, s, r - l - 8, 1); } }
      const h = hash2(wyr * 2 + (s & 1), 77);
      if (h % 4 === 0) { g.fillStyle = PAL.s; g.fillRect(l + (h >> 4) % Math.max(1, r - l), s, 2, 1); }
    };
    const edge = (x, side) => {
      if (t.tunnel) { g.fillStyle = PAL.X; g.fillRect(side < 0 ? x - 6 : x, s, 6, 1); if (((wyr % 30) + 30) % 30 < 2) { g.fillStyle = PAL.y; g.fillRect(side < 0 ? x - 4 : x + 1, s, 3, 1); } return; }
      if (t.fence) {
        g.fillStyle = PAL.o; g.fillRect(side < 0 ? x - 2 : x, s, 2, 1);
        if (((wyr % 12) + 12) % 12 < 2) { g.fillStyle = PAL.k; g.fillRect(side < 0 ? x - 4 : x, s, 4, 1); }
      } else { g.fillStyle = PAL.s; g.fillRect(side < 0 ? x : x - 2, s, 2, 1); g.fillStyle = PAL.z; g.fillRect(side < 0 ? x - 6 : x + 2, s, 4, 1); }
    };
    const voids = t.isls.filter(q => q.type === 'void');
    if (voids.length) {
      intervals({ ...t, isls: voids }).forEach(([a, b]) => {
        const l = Math.round((a + ox) * RS), r = Math.round((b + ox) * RS);
        if (r - l < 1) return;
        tile(l, r); edge(l, -1); edge(r, 1);
      });
    } else {
      tile(L, R);
      for (const q of t.isls) if (q.type === 'hut') { const IL = Math.round((q.c - q.hw + ox) * RS), IR = Math.round((q.c + q.hw + ox) * RS); g.fillStyle = '#d5e0ec'; g.fillRect(IL, s, IR - IL, 1); g.fillStyle = PAL.b; g.fillRect(IL, s, 2, 1); g.fillRect(IR - 2, s, 2, 1); }
      edge(L, -1); edge(R, 1);
    }
  }
  g.setTransform(RS, 0, 0, RS, ox * RS, oy * RS);
  const top = -oy - 30, bot = -oy + vh + 30;
  const clk = C.phase === 'race' ? C.raceTime : time;
  // Schanzen, Hütten, Warnschilder
  const deco = [];
  for (const sg of geom.segs) {
    if (sg.y0 + SEG_LEN < top || sg.y0 > bot) continue;
    if (sg.kick) {
      const ry = sg.y0 + sg.kick[0] * SEG_LEN, len = (sg.kick[1] - sg.kick[0]) * SEG_LEN;
      for (let yy = 0; yy < len; yy += 0.5) { const tt = trackAt(ry + yy); g.fillStyle = (Math.floor(yy) % 3) ? PAL.b : PAL.B; g.fillRect(snap(tt.cx - tt.w), snap(ry + yy), snap(tt.w * 2), 0.5); }
      const t = trackAt(ry + len); g.fillStyle = PAL.y; g.fillRect(snap(t.cx - t.w), snap(ry + len - 1), snap(t.w * 2), 1);
      pixText(g, sg.t === 'riesen' ? 'RIESENSCHANZE!' : 'SPRUNG!', t.cx, ry + 3, PAL.y, PAL.k, true);
    }
    if (sg.isl && sg.isl[0].type === 'hut') {
      const hy = sg.y0 + SEG_LEN * 0.5, t = trackAt(hy);
      deco.push({ y: hy + 12, f: () => { shadow(g, t.cx, hy + 12, 50); drawSpr(g, 'hut', t.cx, hy + 12, null, 2); pixText(g, 'APRES SKI', t.cx, hy - 19, PAL.y, PAL.k); } });
      for (const dy of [-70, 70]) { const tt = trackAt(hy + dy); if (tt.isls.length && tt.isls[0].hw > 14) deco.push({ y: hy + dy, f: () => drawSpr(g, 'tree', tt.cx, hy + dy, null, 1.35) }); }
    }
    if (sg.sway || sg.wander || sg.breathe) {
      const t = trackAt(sg.y0 + 8);
      pixText(g, sg.bridge ? 'WACKELBRUCKE!' : sg.breathe ? 'GUMMIPISTE!' : 'ACHTUNG BEWEGUNG!', t.cx, sg.y0 + 4, PAL.y, PAL.k, true);
    }
    if (sg.tunnel) {
      const t = trackAt(sg.y0 + 4);
      g.fillStyle = PAL.X; g.fillRect(snap(t.cx - t.w - 8), sg.y0 - 6, snap(t.w * 2 + 16), 8);
      g.fillStyle = PAL.k; g.fillRect(snap(t.cx - t.w), sg.y0 - 2, snap(t.w * 2), 2);
      pixText(g, 'TUNNEL', t.cx, sg.y0 - 5, PAL.y);
    }
    if (!sg.fence) {
      const t = trackAt(sg.y0 + 6);
      for (const side of [-1, 1]) {
        const x = Math.round(t.cx + side * (t.w - 6));
        g.fillStyle = PAL.k; g.fillRect(x - 4, sg.y0 - 1, 9, 9); g.fillStyle = PAL.y; g.fillRect(x - 3, sg.y0, 7, 7);
        g.fillStyle = PAL.k; g.fillRect(x, sg.y0 + 1, 1, 3); g.fillRect(x, sg.y0 + 5, 1, 1);
      }
    }
  }
  if (geom.highlight != null) {
    const sg = geom.segs[geom.highlight];
    if (sg) {
      g.fillStyle = Math.floor(time * 4) % 2 ? PAL.L : PAL.N;
      for (let yy = sg.y0; yy < sg.y0 + SEG_LEN; yy += 3) { const t = trackAt(yy); g.fillRect(snap(t.cx - t.w - 7), yy, 2, 2); g.fillRect(snap(t.cx + t.w + 5), yy, 2, 2); }
      pixText(g, 'NEU', trackAt(sg.y0 + 20).cx, sg.y0 + 12, PAL.L, PAL.k, true);
    }
  }
  if (START_Y > top && START_Y < bot) {
    g.fillStyle = PAL.R; g.fillRect(-BASE_W, START_Y, BASE_W * 2, 2);
    pixText(g, 'START', 0, START_Y + 5, PAL.R, PAL.w, true);
  }
  const fy = geom.finishY;
  if (fy > top - 40 && fy < bot + 40) {
    const t = trackAt(fy - 1); const l = snap(t.cx - t.w);
    for (let i = 0; i < Math.ceil(t.w * 2 / 4); i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? PAL.k : PAL.w; g.fillRect(l + i * 4, fy - 8 + j * 4, 4, 4); }
    g.fillStyle = PAL.r; g.fillRect(l - 4, fy - 30, 3, 30); g.fillRect(snap(t.cx + t.w) + 1, fy - 30, 3, 30);
    g.fillStyle = PAL.k; g.fillRect(l - 4, fy - 40, snap(t.w * 2) + 8, 11);
    g.fillStyle = PAL.y; g.fillRect(l - 3, fy - 39, snap(t.w * 2) + 6, 9);
    pixText(g, 'ZIEL', t.cx, fy - 37, PAL.r, null, true);
  }
  // Spuren
  g.fillStyle = PAL.s;
  for (const tr of trails.values()) for (const p of tr) if (p && p.y > top && p.y < bot) { g.fillRect(snap(p.x) - 2, snap(p.y), 0.5, 0.5); g.fillRect(snap(p.x) + 2, snap(p.y), 0.5, 0.5); }
  // Angel-Reichweite / Lanzen-Reichweite
  if (C.me && (C.me.item === 'angel' || C.me.item === 'lanze') && !C.me.dead && C.phase === 'race') {
    const R = C.me.item === 'angel' ? 70 * pw('angel') : LANCE_RANGE;
    g.fillStyle = Math.floor(time * 4) % 2 ? PAL.y : PAL.o;
    const n = Math.round(R * 1.2);
    for (let i = 0; i < n; i++) { const aa = i / n * Math.PI * 2 + time * 0.5; g.fillRect(snap(C.me.x + Math.cos(aa) * R), snap(C.me.y + Math.sin(aa) * R * 0.8), 1.5, 0.5); }
    for (const o of C.remote.values()) if (!o.p.d && !o.p.f && Math.hypot(o.x - C.me.x, o.y - C.me.y) < R) { g.fillStyle = PAL.R; g.fillRect(snap(o.x - 6), snap(o.y + 3), 12, 1); }
  }
  // Objekte & Fahrer nach Tiefe
  const items = [...deco];
  for (const o of geom.objs) {
    if (o.y < top - 30 || o.y > bot + 30) continue;
    if (o.t === 'loch' || o.t === 'booster' || o.t === 'graben') drawObj(g, o, null, clk); else items.push({ y: o.y + (o.t === 'lift' ? 3 : 0), f: () => drawObj(g, o, null, clk) });
  }
  if (!isBuild()) {
    for (const [id, r] of C.remote) {
      const p = playerById(id); if (!p || r.p.d) continue;
      items.push({ y: r.y, f: () => drawSkier(g, r.x, r.y, r.p.a || 0, p.color, p.name, r.p, false) });
    }
    if (C.me && !C.me.dead) {
      const p = playerById(C.myId) || { color: PAL.R, name: 'DU' }; const m = C.me;
      items.push({ y: m.y, f: () => drawSkier(g, m.x, m.y, m.ang, p.color, p.name, { c: m.crash > 0, j: airLift(m), s: m.beer > 0, inv: m.inv > 0, fa: m.falling, w: !!m.fly, z: m.dizzy > 0, i: m.invert > 0, ar: m.armor, b: m.ball > 0 }, true) });
    }
  }
  if (C.ghost && C.choice) items.push({ y: C.ghost.y, f: () => drawObj(g, { t: C.choice, x: C.ghost.x, y: C.ghost.y, id: -1, rot: C.rot || 0 }, Math.floor(time * 6) % 2 ? 0.9 : 0.5, clk) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.f();
  for (const fx of C.fx) {
    const a = racerPos(fx.from), b = racerPos(fx.to); if (!a || !b) continue;
    if (fx.kind === 'angel') line(g, a.x, a.y - 8, b.x, b.y - 8, PAL.w);
    if (fx.kind === 'lanze') { line(g, a.x + 3, a.y - 8, b.x, b.y - 6, PAL.x, 1); pixText(g, 'PIEKS!', b.x, b.y - 30, PAL.y, PAL.k, true); }
    if (fx.kind === 'ram') pixText(g, 'BAM!', b.x, b.y - 30, PAL.R, PAL.w, true);
    if (fx.kind === 'boing') pixText(g, 'BOING!', b.x, b.y - 30, PAL.q, PAL.k, true);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // Tunnel-Dunkelheit
  const focus = C.me && !C.me.dead ? C.me : null;
  if (focus && (C.phase === 'race' || C.phase === 'countdown') && trackAt(focus.y).tunnel) {
    const fx = (focus.x + ox) * RS, fyy = (focus.y + oy) * RS;
    const gr = g.createRadialGradient(fx, fyy, 30 * RS, fx, fyy, 75 * RS);
    gr.addColorStop(0, 'rgba(10,10,20,0)'); gr.addColorStop(1, 'rgba(10,10,20,.93)');
    g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
  }
}
function drawMinimap(g) {
  g.setTransform(RS, 0, 0, RS, 0, 0);
  const vh = VH(), x = VW() - 6, y0 = 30, y1 = vh - (isTouch ? 75 : 14);
  if (y1 - y0 < 40) return;
  g.fillStyle = 'rgba(26,28,44,.6)'; g.fillRect(x - 2, y0 - 2, 5, y1 - y0 + 4);
  g.fillStyle = PAL.w; g.fillRect(x, y0, 1, y1 - y0);
  for (const sg of geom.segs) if (!sg.fence) { const yy = y0 + (sg.y0 / geom.finishY) * (y1 - y0); g.fillStyle = PAL.o; g.fillRect(x, yy, 1, Math.max(1, SEG_LEN / geom.finishY * (y1 - y0))); }
  g.fillStyle = PAL.y; g.fillRect(x - 2, y1, 5, 2);
  const toY = yy => y0 + clamp(yy / geom.finishY, 0, 1) * (y1 - y0);
  for (const [id, r] of C.remote) { const p = playerById(id); if (p && !r.p.d) { g.fillStyle = p.color; g.fillRect(x - 1.5, toY(r.y) - 1.5, 3, 3); } }
  if (C.me && !C.me.dead) { const p = playerById(C.myId); g.fillStyle = PAL.w; g.fillRect(x - 2.5, toY(C.me.y) - 2.5, 5, 5); g.fillStyle = p ? p.color : PAL.R; g.fillRect(x - 1.5, toY(C.me.y) - 1.5, 3, 3); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
function render() {
  if (!geom) return;
  setClock(C.phase === 'race' || C.phase === 'countdown' ? C.raceTime : time);
  drawScene(bctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const dizzy = C.me && C.me.dizzy > 0 && C.phase === 'race';
  if (dizzy) {
    ctx.fillStyle = PAL.z; ctx.fillRect(0, 0, CW, CH);
    const amp = (2 + Math.min(2, C.me.dizzy)) * RS;
    for (let y = 0; y < CH; y++) ctx.drawImage(buf, 0, y, CW, 1, Math.round(Math.sin(y * 0.035 + time * 3) * amp), y, CW, 1);
    ctx.fillStyle = `hsla(${(time * 60) % 360},80%,60%,.12)`; ctx.fillRect(0, 0, CW, CH);
  } else ctx.drawImage(buf, 0, 0);
  if (C.phase === 'race' || C.phase === 'countdown') drawMinimap(ctx);
  if (isBuild()) $('buildTimer').textContent = Math.max(0, Math.ceil((C.buildEnd - performance.now()) / 1000)) + 's';
}

// ===================== HUD =====================
let hudT = 0;
function updateHud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  if (C.phase !== 'race' && C.phase !== 'countdown') return;
  $('hudTime').textContent = fmtTime(C.me && C.me.finished ? C.me.time : C.raceTime);
  $('hudRound').innerHTML = 'Runde ' + C.round + '<br>Teile ' + C.settings.built + '/' + C.settings.target;
  if (C.me) {
    const val = (y, f, d, t) => d ? -1e9 + y : f ? 1e9 - (t || 0) : y;
    const list = [{ id: C.myId, v: val(C.me.y, C.me.finished, C.me.dead, C.me.time) }];
    for (const [id, r] of C.remote) list.push({ id, v: val(r.y, r.p.f, r.p.d) });
    list.sort((a, b) => b.v - a.v);
    let txt = C.me.dead ? 'Abgestürzt' : 'Platz ' + (list.findIndex(l => l.id === C.myId) + 1) + '/' + list.length;
    if (C.endAt && !C.me.finished && !C.me.dead) { const left = Math.ceil((C.endAt - performance.now()) / 1000); if (left >= 0) txt += ' · noch ' + left + 's'; }
    $('hudRank').textContent = txt;
    const st = [];
    if (C.me.invert > 0) st.push('VERDREHT'); if (C.me.armor) st.push('🛡'); if (C.me.ball > 0) st.push('BALL ' + Math.ceil(C.me.ball));
    $('hudSpeed').textContent = Math.round(C.me.speed * 0.45) + ' km/h' + (st.length ? ' · ' + st.join(' ') : '');
  } else { $('hudRank').textContent = 'Zuschauer'; $('hudSpeed').textContent = ''; }
}

// ===================== Hauptschleife =====================
let last = performance.now();
function addTrail(id, x, y, skip) {
  let tr = trails.get(id); if (!tr) { tr = []; trails.set(id, tr); }
  const lp = tr[tr.length - 1];
  if (skip) { if (lp) tr.push(null); return; }
  if (!lp || Math.hypot(lp.x - x, lp.y - y) > 2) { tr.push({ x, y }); if (tr.length > 160) tr.shift(); }
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  shake = Math.max(0, shake - dt);
  if (C.phase === 'countdown') {
    C.countdown -= dt;
    const n = Math.ceil(C.countdown);
    if (n !== C.cdShown && n > 0) { C.cdShown = n; bigText(String(n), 0); }
    if (C.countdown <= 0) { C.phase = 'race'; C.cdShown = 0; bigText('LOS!', 700); }
  }
  if (C.phase === 'race') {
    C.raceTime += dt;
    setClock(C.raceTime);
    const m = C.me;
    if (m) {
      m.dir = input.dir;
      const before = (m.item || '') + m.armor;
      updateRacer(m, dt, C.raceTime);
      const others = [...C.remote.values()].map(r => ({ ...r.p, id: r.id, x: r.x, y: r.y }));
      racerCollide(m, others, (kind, tid, d) => sendToHost({ type: kind, target: tid, ...d }));
      if ((m.item || '') + m.armor !== before) updateItemUi();
      if (m.finished && !m.sentFinish) { m.sentFinish = true; sendToHost({ type: 'finish', time: m.time }); bigText('ZIEL!<small>' + fmtTime(m.time) + '</small>', 2500); }
      m.posT = (m.posT || 0) - dt;
      if (m.posT <= 0) { m.posT = 1 / 15; sendToHost({ type: 'pos', p: pack(m) }); }
    }
  }
  if (net.isHost) hostTick(dt);
  for (const fx of C.fx) fx.t -= dt;
  C.fx = C.fx.filter(f => f.t > 0);
  for (const [id, r] of C.remote) {
    if (r.tx == null) continue;
    const k = Math.min(1, dt * 12);
    r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k;
    addTrail(id, r.x, r.y, r.p.j || r.p.fa || r.p.d || r.p.w || r.p.k);
  }
  if (C.me && (C.phase === 'race' || C.phase === 'countdown')) addTrail(C.myId, C.me.x, C.me.y, C.me.air > 0 || C.me.falling > 0 || C.me.dead || C.me.fly || C.me.carry || C.me.lift);
  if (isBuild()) {
    anchor = 0.55;
    camY += (C.buildCamY - camY) * Math.min(1, dt * 8);
    camX += (trackAt(camY).cx - camX) * Math.min(1, dt * 6);
  } else if (C.phase === 'menu' || C.phase === 'lobby') {
    anchor = 0.4;
    camY += 60 * dt; if (camY > geom.finishY + 60) camY = 0;
    camX += (trackAt(camY + 60).cx - camX) * Math.min(1, dt * 2);
  } else if (C.phase === 'race' || C.phase === 'countdown') {
    anchor = isTouch ? 0.24 : 0.3;
    let tx = camX, ty = camY;
    if (C.me && !C.me.dead) { tx = C.me.x; ty = C.me.y; }
    else { let best = null; for (const r of C.remote.values()) if (!r.p.d && !r.p.f && (!best || r.y > best.y)) best = r; if (best) { tx = best.x; ty = best.y; } }
    camX += (tx - camX) * Math.min(1, dt * 5);
    camY += (ty - camY) * Math.min(1, dt * 10);
  }
  updateHud(dt);
  render();
  requestAnimationFrame(frame);
}

C.track = newTrack(); geom = buildGeom(C.track); camY = 0;
requestAnimationFrame(frame);
window.__ski = { C, H, net, input, get geom() { return geom; }, get CFG() { return CFG; }, SEG, OBJ,
  debugStart(segs, objs) { H.track = { segs, objs }; hostStartRace(); }, give(k, v) { if (C.me) { C.me[k] = v; updateItemUi(); } } };
})();
