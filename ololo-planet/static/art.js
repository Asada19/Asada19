// Вся графика рисуется кодом: 16×16 пикселей на клетку, без внешних картинок.
// Этаж = плоская основа (пол, ковры, стулья) + высокие предметы, которые сортируются с людьми по глубине + свет.
export const T = 16, PAD = 80;
const UP = 34, SIDE = 10;            // запас холста вокруг предмета
const SKIN = ['#f6d3b3', '#e8b98f', '#c98f62', '#94603d', '#5f3b27'];
const HAIR = ['#2a1d1a', '#5b3823', '#a5662d', '#e2b75a', '#b8432f', '#7d86c9'];
const SHIRT = ['#e8a33d', '#d9534a', '#3f8fc4', '#4d9e5f', '#8a5fb5', '#f0ece0', '#30323f', '#ea8fb1'];
const PANTS = ['#2f3a5c', '#3b3b42', '#7a5b3e', '#54705a', '#8d8f9c'];
export const LOOK = [['Кожа', 5], ['Причёска', 6], ['Цвет волос', 6], ['Верх', 8], ['Низ', 5]];
// cap/face — верх и лицо стен, carpet — ковролин офисов, dark — общий полумрак, поверх которого горят лампы
const THEMES = {
  water: { cap: '#24506b', face: '#e4e9e8', trim: '#1d86b8', carpet: '#5d7186', dark: '#aebfd0' },
  earth: { cap: '#4b3327', face: '#a9583b', trim: '#6b3423', carpet: '#7d6a58', dark: '#c3ac98', brick: true },
  forest: { cap: '#33443a', face: '#e9e6da', trim: '#5b7a52', carpet: '#5f7a5e', dark: '#b9c0a8' },
  sky: { cap: '#9db4cc', face: '#fbfcfe', trim: '#2f58c4', carpet: '#a9bcd4', dark: '#d3dcee' },
  space: { cap: '#8f97b8', face: '#ffffff', trim: '#c5cbe0', carpet: '#c9cede', dark: '#cdd0ea' },
};
const WOOD = { oak: ['#d9ab6c', '#c08f51', '#8a5f33'], white: ['#ffffff', '#e3e8ef', '#a8b2c2'], glass: ['#dff3f6', '#b9dde4', '#7fb0bb'] };
const POT = { white: ['#ffffff', '#cfd4d8'], grey: ['#9a9da3', '#6f7278'], navy: ['#34407a', '#222b57'], terra: ['#d2683f', '#9c4526'] };
const CHAIR = { black: ['#33343e', '#1f2028'], green: ['#6a9a5b', '#47703f'], white: ['#d9e0ec', '#7d89a3'], wood: ['#e5b163', '#b27c36'], hall: ['#2b2c36', '#6c6f7c'], velvet: ['#8a3f4d', '#5e2834'], rattan: ['#5b626d', '#e0dccf'] };

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const rnd = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const isWall = c => c === '#' || c === 'l';
const isGlass = c => c === 'w' || c === 'G' || c === 'E';

function pen(g, ox, oy) {
  const r = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(ox + x, oy + y, w, h); };
  const e = (col, cx, cy, rx, ry) => {          // пиксельный эллипс
    for (let y = -ry; y < ry; y++) { const w = Math.round(rx * Math.sqrt(1 - ((y + .5) / ry) ** 2)); r(col, cx - w, cy + y, w * 2, 1); }
  };
  const ring = (col, cx, cy, rx, ry) => {
    for (let i = 0; i < 4 * (rx + ry); i++) { const a = i / (4 * (rx + ry)) * Math.PI * 2; r(col, Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)); }
  };
  return { r, e, ring, up: n => pen(g, ox, oy - n) };
}

// --- пол -------------------------------------------------------------------
function planks(r, x, y, cols, line) {
  for (let i = 0; i < 4; i++) {
    const Y = y * 4 + i, start = Math.floor((x * 16 + Y * 23) / 48);
    r(cols[Math.floor(rnd(start, Y) * cols.length)], 0, i * 4, 16, 4);
    r(line, 0, i * 4 + 3, 16, 1);
    const off = ((-(Y * 23) % 48) + 48) % 48 - (x * 16) % 48;
    for (const s of [off, off + 48]) if (s >= 0 && s < 16) r(line, s, i * 4, 1, 4);
    if (rnd(x, Y, 3) > .6) r('#0000000c', Math.floor(rnd(x, Y, 4) * 8), i * 4 + 1, 7, 1);
  }
}
function speckle(r, x, y, cols, n) {
  for (let i = 0; i < n; i++) r(cols[Math.floor(rnd(x, y, i) * cols.length)], Math.floor(rnd(x, y, i + 20) * 16), Math.floor(rnd(x, y, i + 40) * 16));
}
function ground(g, c, x, y, theme, th) {
  const { r } = pen(g, x * T, y * T);
  if (c === 'o') { r('#a97c50', 0, 0, 16, 16); for (let i = 0; i < 4; i++) { r(rnd(x >> 1, y * 4 + i) > .5 ? '#b58a5c' : '#9c7148', 0, i * 4, 16, 3); r('#6d4a2a', 0, i * 4 + 3, 16, 1); } return; }
  if (c === 't') { r('#dfe6ea', 0, 0, 16, 16); r(th.trim + '55', 0, 0, 16, 1); r(th.trim + '55', 0, 8, 16, 1); r(th.trim + '55', 0, 0, 1, 16); r(th.trim + '55', 8, 0, 1, 16); return; }
  if (c === '_') return planks(r, x, y, ['#7d5636', '#74502f', '#866040'], '#54371f');
  if (c === ';') { r(th.carpet, 0, 0, 16, 16); if ((x + y) % 2) r('#ffffff0c', 0, 0, 16, 16); speckle(r, x, y, ['#ffffff1c', '#0000001c'], 14); return; }
  if (c === ',' && theme === 'forest') {      // камни под стеклянным полом
    r('#3a4246', 0, 0, 16, 16);
    for (let i = 0; i < 9; i++) { const a = Math.floor(rnd(x, y, i) * 13), b = Math.floor(rnd(x, y, i + 9) * 13), k = ['#7b8589', '#98a1a3', '#5c676b', '#b3b7b2'][i % 4]; r(k, a, b, 4, 3); r('#ffffff30', a, b, 3, 1); r('#0004', a, b + 3, 4, 1); }
    r('#9fd8d822', 0, 0, 16, 16); r('#dff', 0, 0, 16, 1); r('#ffffff30', (y * 5) % 16, 0, 2, 16); return;
  }
  if (c === ',') { r('#5b6b8e', 0, 0, 16, 16); speckle(r, x, y, ['#7484a6', '#48577a', '#6b7a9d'], 26); return; }
  if (theme === 'forest') return planks(r, x, y, ['#cf9d5f', '#c39052', '#d8a96c', '#b98648'], '#99693a');
  if (theme === 'water') {                    // полированный бетон с бликами от витрин
    r('#a9b6b3', 0, 0, 16, 16); speckle(r, x, y, ['#b8c4c1', '#98a6a3', '#c5cfcc'], 16);
    if ((x + 2 * y) % 9 < 2) r('#ffffff1f', 0, 0, 16, 16);
    if (x % 6 === 0) r('#0000001a', 0, 0, 1, 16); if (y % 6 === 0) r('#0000001a', 0, 0, 16, 1); return;
  }
  if (theme === 'earth') {
    r('#b7a68e', 0, 0, 16, 16); speckle(r, x, y, ['#c6b69e', '#a4937b', '#d2c3ad', '#978469'], 20);
    if (rnd(x >> 2, y >> 2) > .55) r('#8b6f4d14', 0, 0, 16, 16);
    if (rnd(x, y, 7) > .93) for (let i = 0; i < 14; i++) r('#8c7a63', i, 5 + Math.floor(rnd(x, i) * 3) + (i >> 2)); return;
  }
  if (theme === 'sky') { r('#eef0f2', 0, 0, 16, 16); speckle(r, x, y, ['#cfd5dc', '#dfe3e8', '#b9c3d0', '#fff'], 20); return; }
  r((x + 3 * y) % 8 < 3 ? '#fafbff' : '#f0f2fb', 0, 0, 16, 16);
  if (x % 4 === 0) r('#d3d8ec', 0, 0, 1, 16); if (y % 4 === 0) r('#d3d8ec', 0, 0, 16, 1);
}

// --- стены: рисуются полосами по рядам, чтобы человек мог зайти за стену -----
function wallStrip(rows, y, theme, th) {
  const row = rows[y];
  if (![...row].some(c => isWall(c) || isGlass(c))) return null;
  const c = canvas(row.length * T, 24), g = c.getContext('2d'), at = (a, b) => rows[b]?.[a] ?? '#';
  [...row].forEach((ch, x) => {
    const { r } = pen(g, x * T, 8), last = y === rows.length - 1;
    if (isWall(ch)) {
      if (last || isWall(at(x, y + 1))) {
        r(th.cap, 0, -8, 16, 24);
        if (last) { r('#ffffff30', 0, -8, 16, 2); if (x % 3) r('#8fd0e8', 0, -4, 16, 5); }
        else { if (!isWall(at(x - 1, y)) && x) r('#ffffff30', 0, -8, 2, 24); if (!isWall(at(x + 1, y))) r('#0003', 14, -8, 2, 24); }
        return;
      }
      r(th.face, 0, -2, 16, 18); r(th.cap, 0, -8, 16, 6); r('#ffffff38', 0, -8, 16, 1);
      if (th.brick) for (let i = 0; i < 6; i++) { r('#d9a58a55', 0, i * 3 - 2, 16, 1); r('#d9a58a55', ((i % 2) * 4 + 2), i * 3 - 2, 1, 3); r('#d9a58a55', ((i % 2) * 4 + 10), i * 3 - 2, 1, 3); if (rnd(x, y, i) > .6) r('#5a241433', (i * 5) % 11, i * 3 - 1, 5, 2); }
      r('#0002', 0, -2, 16, 2); r(th.trim, 0, 14, 16, 2);
      if (y === 0 && x % 4 !== 0) {            // окна на улицу
        const night = theme === 'space';
        r('#39424f', 0, 0, 16, 11); r(night ? '#161a3d' : '#a7dcf2', 1, 1, 14, 9);
        if (night) for (let i = 0; i < 4; i++) r('#fff', 2 + Math.floor(rnd(x, i) * 12), 2 + Math.floor(rnd(i, x) * 7));
        else { r('#e6f7ff', 2 + x % 5, 2, 6, 2); r('#7fae73', 1, 8, 14, 2); r('#ffffff88', 11, 1, 2, 9); }
      }
      if (ch === 'l') { r('#59616c', 1, -1, 14, 17); r('#c7ced6', 2, 1, 6, 15); r('#c7ced6', 8, 1, 6, 15); r('#7f8993', 7, 1, 1, 15); r('#ffffff80', 3, 1, 1, 15); r('#e8a33d', 6, -1, 4, 1); }
      return;
    }
    if (!isGlass(ch)) return;
    if (ch === 'E') { r('#cfe9f2aa', 0, -8, 16, 24); r('#2b3a47', 0, -8, 16, 2); r('#2b3a47', 0, -8, 1, 24); r('#ffffff80', 4, -4, 2, 16); r(['#e8408a', '#1c74d8', '#35c0a0', '#1c74d8', '#7a3fd0'][x % 5] + '99', 2, -6, 13, 7); return; }
    const side = c2 => isGlass(c2) || isWall(c2) || c2 === 'D';
    const horiz = isGlass(at(x - 1, y)) || isGlass(at(x + 1, y)) || !side(at(x, y - 1));
    if (ch === 'G') {                          // стеклоблоки
      r('#6fa3b8', 0, -8, 16, 24); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { r(rnd(x * 4 + i, y * 6 + j) > .5 ? '#bfe6f2' : '#a3d3e4', i * 4, j * 4 - 8, 3, 3); r('#fff9', i * 4, j * 4 - 8, 1, 1); } return;
    }
    const tint = { water: '#8fd8ee', earth: '#d8b98a', forest: '#9ed8b4', sky: '#c5dcf5', space: '#d5dcff' }[theme];
    if (horiz) {
      r(tint + '66', 0, -6, 16, 21); r('#3b4654', 0, -8, 16, 2); r('#3b4654', 0, 14, 16, 2); if (x % 2) r('#3b4654', 0, -8, 1, 24);
      r('#ffffff70', 5, -5, 2, 18); r('#ffffff40', 9, -5, 1, 18);
      if (theme === 'earth') { r('#a87c4e', 0, 6, 16, 8); r('#c99e6b', 0, 6 + x % 3, 16, 2); r('#7d5733', 0, 11, 16, 1); }                // песок между стёклами
      if (theme === 'forest') for (let i = 0; i < 3; i++) { const a = Math.floor(rnd(x, y, i) * 12), b = Math.floor(rnd(y, x, i) * 14) - 3; r('#a8742f', a, b, 3, 2); r('#8a5a20', a + 1, b - 1, 1, 4); }  // сухие листья
      if (theme === 'sky') r('#ffffff88', 0, 1, 16, 8);
    }
    if (isGlass(at(x, y + 1)) || isWall(at(x, y + 1)) || !horiz) { r(tint + '99', 5, -8, 6, 24); r('#3b4654', 5, -8, 1, 24); r('#ffffff90', 7, -8, 1, 24); if (theme === 'earth') r('#a87c4e', 8, -8, 3, 24); }
  });
  return c;
}

// --- предметы --------------------------------------------------------------
const UNDER = new Set(['rug', 'mat', 'skylight', 'halo']);           // лежит под всем остальным
const ON_WALL = new Set(['suzani', 'doors', 'bottles', 'painting', 'portrait']);
const FLAT = new Set(['chair', 'bag', 'armchair', 'sofa', 'bench', 'egg']);

const leaf = ['#1f5c36', '#2f7a45', '#48995a', '#7cc06c'];
function foliage(p, cx, cy, rx, ry, n, seed) {
  for (let i = 0; i < n; i++) {
    const a = rnd(seed, i) * 6.283, d = Math.sqrt(rnd(i, seed, 1)), k = leaf[Math.min(3, Math.floor(i / n * 4))];
    const x = Math.round(cx + Math.cos(a) * d * rx), y = Math.round(cy + Math.sin(a) * d * ry - i / n * 3);
    p.r(k, x - 2, y, 4, 2); p.r(k, x - 1, y - 1, 2, 4);
  }
}
function pot(p, cx, base, kind, w = 10, h = 11) {
  const [a, b] = POT[kind] || POT.white;
  p.r('#0003', cx - w / 2 - 1, base - 1, w + 3, 2); p.r(b, cx - w / 2, base - h, w, h); p.r(a, cx - w / 2, base - h, w - 3, h); p.r('#2e2119', cx - w / 2 + 1, base - h, w - 2, 2);
  if (kind === 'white') for (let i = 3; i < h; i += 3) p.r('#cfd4d8', cx - w / 2, base - h + i, w, 1);
}
function monitor(p, x, y) { p.r('#1d2030', x, y, 11, 7); p.r('#79c7dd', x + 1, y + 1, 9, 5); p.r('#d8f4fb', x + 2, y + 2, 4, 1); p.r('#d8f4fb', x + 2, y + 4, 6, 1); p.r('#1d2030', x + 4, y + 7, 3, 2); }
function table(p, W, H, [a, b, c], lift = 6) { p.r('#0003', 1, H - 1, W, 3); p.r(c, 1, H - lift, 2, lift); p.r(c, W - 3, H - lift, 2, lift); p.r(b, 0, H - lift - 3, W, 3); p.r(a, 0, -lift, W, H - 3); }
function cup(p, x, y) { p.r('#fff', x, y, 3, 3); p.r('#6b4226', x, y, 3, 1); }
const kilim = (p, x, y, w, h, bg = '#a3262f', line = '#f0a63c', dot = '#49b6d6') => {                   // красный кыргызский узор
  p.r('#4a1420', x, y, w, h); p.r(bg, x + 1, y + 1, w - 2, h - 2);
  for (let i = 0; i < w - 2; i++) for (let j = 0; j < h - 2; j++) {
    const a = Math.abs((i % 14) - 7), b = Math.abs((j % 14) - 7), d = a + b;
    if (d === 6) p.r(line, x + 1 + i, y + 1 + j); else if (d === 3) p.r('#1c2a4d', x + 1 + i, y + 1 + j); else if (d < 2) p.r(dot, x + 1 + i, y + 1 + j);
  }
};
const DRAW = {
  chair(p, W, H, [face, kind]) {
    if (face === 'n') p = p.up(5);
    const [a, b] = CHAIR[kind] || CHAIR.black;
    p.r('#0003', 3, 12, 11, 3); p.r(b, 4, 11, 1, 3); p.r(b, 11, 11, 1, 3);
    p.r(a, 3, 4, 10, 8); p.r('#ffffff22', 4, 5, 8, 2);
    if (face === 'n') { p.r(b, 3, 9, 10, 4); p.r(a, 4, 8, 8, 3); }
    if (face === 's') { p.r(b, 3, 0, 10, 5); p.r(a, 4, 1, 8, 3); }
    if (face === 'e') p.r(b, 2, 1, 3, 11);
    if (face === 'w') p.r(b, 11, 1, 3, 11);
    if (kind === 'wood') { p.r('#8a5c22', 5, 7, 6, 1); }
  },
  desk(p, W, H, v) {
    table(p, W, H, WOOD[v] || WOOD.oak);
    for (let i = 0; i < W / T; i++) { monitor(p, i * T + 2, -11); p.r('#fff', i * T + 4, 2, 7, 2); if (i % 2) cup(p, i * T + 13, 0); else p.r('#e2574c', i * T + 13, 1, 2, 3); }
  },
  longdesk(p, W) {
    table(p, W, T, WOOD.oak, 5);
    for (let i = 0; i < W; i += 32) p.r('#b98a4e', i, -5, 1, 13);
    for (let i = 0; i < W / T; i++) { const x = i * T + 3; if (i % 3 !== 2) { p.r('#b9bfc8', x, -4, 9, 5); p.r('#5f6673', x + 1, -3, 7, 3); } else { cup(p, x, -3); p.r('#f4e9c8', x + 5, -3, 5, 4); } p.r('#fff', x + 2, 4, 6, 2); }
    p.r('#2f7a45', W / 2 - 3, -11, 6, 7); p.r('#7cc06c', W / 2 - 1, -13, 3, 5);
  },
  round(p, W, H, v) {                                                 // большой круглый стол кухни
    p.e('#0003', 17, 26, 17, 7); p.r('#4b4e55', 9, 14, 14, 12); p.r('#6d7178', 10, 14, 5, 12);
    p.e('#8a5f33', 16, 12, 19, 14); p.e('#dcae70', 16, 9, 19, 14); p.e('#cf9d5c', 16, 9, 15, 10); p.e('#dcae70', 16, 9, 13, 8);
    for (let i = -2; i < 3; i++) p.r('#c08f51', 16 + i * 7, -2, 1, 5);
    p.e('#33363d', 16, 9, 6, 4);
    if (v) foliage(p, 16, 4, 8, 6, 22, W + v); else { p.e('#6d7178', 16, 9, 4, 2); p.r('#1d1f26', 8, 7, 3, 2); p.r('#1d1f26', 21, 7, 3, 2); p.r('#1d1f26', 15, 14, 3, 2); }
    cup(p, 3, 5); p.r('#fff', 24, 12, 5, 3); p.r('#e2574c', 25, 12, 3, 1);
  },
  oval(p, W, H) { p.e('#0003', W / 2 + 1, H - 3, W / 2 - 2, 8); for (const x of [10, W - 13]) p.r('#2450c0', x, 14, 3, H - 16); p.e('#b9c2d0', W / 2, 13, W / 2, 14); p.e('#fff', W / 2, 10, W / 2, 14); p.r('#b9bfc8', 12, 5, 9, 5); p.r('#b9bfc8', W - 22, 10, 9, 5); foliage(p, W / 2, 4, 5, 4, 14, 3); cup(p, 27, 14); },
  mosaic(p, W, H) {                                                   // стол, склеенный из осколков
    table(p, W, H, ['#d9ab6c', '#3a3b40', '#55575e']);
    const k = ['#f4f1e8', '#b8433a', '#2f6f86', '#e0b04a', '#e9e5da', '#7c8a90', '#20232b'];
    for (let y = 0; y < H - 9; y += 3) for (let x = 6; x < W - 7; x += 3) { const d = (Math.abs((x % 30) - 15) + Math.abs(y - 9)) % 12; p.r(d < 3 ? k[1 + Math.floor(x / 30) % 3] : k[Math.floor(rnd(x, y) * 7)], x, y - 3, 3, 2 + (x % 2)); }
    for (let x = 20; x < W; x += 30) p.r('#15161b', x, 4, 6, 3);
  },
  square(p, W, H, v) { p.r('#0003', 1, 14, 14, 3); p.r('#4a3a2e', 6, 6, 4, 9); p.r(v ? '#b98a4e' : '#5e3a22', 0, 6, 16, 3); p.r(v ? '#e0b679' : '#8a5a36', 0, -4, 16, 10); p.r('#ffe08a', 7, -4, 2, 4); p.r('#fff', 2, 0, 4, 3); cup(p, 11, 0); },
  coffee(p, W) { p.r('#0003', 2, 14, W - 2, 3); p.r('#5b3a22', 1, 3, W - 2, 11); p.r('#a8743f', 1, 1, W - 2, 9); p.r('#fff', 5, 3, 6, 4); cup(p, W - 9, 3); },
  bar(p, W) {
    p.r('#33211a', 0, -26, W, 26); for (let j = 0; j < 2; j++) { p.r('#7a5233', 0, -14 + j * 10, W, 2); for (let i = 2; i < W - 2; i += 4) p.r(['#6fb36a', '#d99a3c', '#e8e3d2', '#a9413a', '#5fa9c4'][Math.floor(rnd(i, j) * 5)], i, -21 + j * 10, 2, 7); }
    p.r('#5a3a24', 0, 4, W, 13); for (let i = 0; i < W; i += 6) p.r('#734d31', i, 5, 4, 11); p.r('#e2c08d', 0, 0, W, 5); cup(p, 12, 0); cup(p, 60, 0); p.r('#c9ced6', 30, -7, 14, 9); p.r('#6d7480', 32, -4, 10, 3);
  },
  plant(p, W, H, [v, k]) {
    const s = p.seed;
    if (v === 0) { pot(p, 8, 14, k); foliage(p, 8, -6, 8, 10, 30, s); }
    if (v === 1) { pot(p, 8, 14, k); p.r('#7a5a38', 7, -6, 2, 9); for (let i = 0; i < 11; i++) { const a = -Math.PI * i / 10, n = 9 + i % 3; for (let t = 0; t < n; t++) p.r(leaf[1 + i % 3], Math.round(7 + Math.cos(a) * t), Math.round(-7 + Math.sin(a) * t + t * t / 22), 2, 1); } }
    if (v === 2) { pot(p, 8, 14, k, 12, 9); foliage(p, 8, -1, 9, 7, 34, s); }
  },
  palm(p) {
    pot(p, 8, 14, 'grey', 12, 8); for (let i = 0; i < 20; i++) p.r(i % 3 ? '#8a6238' : '#6c4a28', 7 + (i > 10 ? 1 : 0), 6 - i, 3, 1);
    for (let i = 0; i < 9; i++) { const a = -Math.PI * (i / 8 * 1.2 - .1), n = 14; for (let t = 1; t < n; t++) { const x = Math.round(8 + Math.cos(a) * t), y = Math.round(-15 + Math.sin(a) * t * .8 + t * t / 15); p.r(leaf[i % 3], x, y, 2, 2); p.r(leaf[1 + i % 3], x, y + 2, 1, 2); } }
  },
  shrub(p) { p.r('#0003', 1, 13, 15, 3); p.r('#7b6b58', 0, 5, 16, 9); p.r('#93826c', 0, 5, 16, 2); foliage(p, 8, 0, 9, 7, 34, p.seed); p.r('#e88bb0', 4, -3, 2, 2); p.r('#f4d25c', 11, 0, 2, 2); },
  reeds(p, W) { p.r('#3a4a52', 0, 8, W, 8); p.r('#5b6d76', 0, 8, W, 2); for (let i = 1; i < W; i += 2) { const h = 14 + rnd(i, 1) * 16; p.r(i % 3 ? '#8f9a52' : '#c0aa62', i, 9 - h, 1, h); if (i % 3 === 0) p.r('#6b4226', i, 7 - h, 2, 6); } },
  stage(p, W, H) { p.r('#223056', 0, -14, 16, H + 14); p.r('#fbfdff', 3, -8, 11, H); p.r('#0b0c12', 14, -8, 1, H); ['#e8408a', '#f0a63c', '#35c0a0', '#1c74d8', '#7a3fd0'].forEach((k, i) => { const y = 12 + i * 9; if (i % 2) p.r(k, 6, y, 5, 3); else { p.r(k, 5, y, 7, 6); p.r('#fbfdff', 7, y + 2, 3, 2); } }); },
  wave(p, W) {                                                        // стойка из стеклоблоков со светящейся волной
    p.r('#0003', 1, 15, W, 3); p.r('#7fb3c4', 0, -2, W, 18); for (let x = 0; x < W; x += 5) for (let y = 0; y < 16; y += 5) { p.r('#c5e7ef', x, y, 4, 4); p.r('#fff', x, y, 1, 1); }
    p.r('#e8d9b8', -1, -7, W + 2, 6); p.r('#b7a27a', -1, -2, W + 2, 1); monitor(p, 12, -17); p.r('#2f7a45', 74, -14, 6, 8); p.r('#7cc06c', 76, -16, 3, 5); p.r('#fff', 40, -6, 8, 3); p.r('#e8a33d', 56, -8, 3, 3);
  },
  column(p, W, H, v) {
    const [a, b, c] = { blue: ['#1f9fd4', '#0e6b9b', '#8fe3fa'], concrete: ['#a3a5a6', '#7d8082', '#c3c5c5'], white: ['#ffffff', '#c9cfdf', '#ffffff'] }[v];
    p.r('#0004', 1, 13, 16, 4); p.r(b, 1, -30, 14, 45); p.r(a, 1, -30, 10, 45); p.r(c, 3, -30, 2, 45); p.r(b, 1, -8, 14, 1); p.r('#ffffff66', 1, -30, 14, 2);
    if (v === 'concrete') { speckle((k, x, y) => p.r(k, 2 + x * .8 | 0, y - 12), 3, 1, ['#8b8e90', '#b5b7b7'], 20); p.r('#bfe6f255', 0, -30, 16, 45); }
  },
  screens(p, W) { for (let i = 0; i < 4; i++) { const x = i * 20; p.r('#11131c', x, -20, 19, 28); p.r(['#1c74d8', '#35c0a0', '#e8408a', '#f0a63c'][i], x + 1, -18, 17, 23); p.r('#ffffff44', x + 1, -18, 17, 9); p.r('#fff8', x + 5, -6, 8, 8); p.r('#3a2c28', x + 7, -9, 5, 5); } p.r('#0004', 0, 13, W, 3); p.r('#2b2f3a', 6, 8, 3, 6); p.r('#2b2f3a', W - 9, 8, 3, 6); },
  rings(p, W, H) { p.r('#4b5560', 0, H - 7, W, 6); p.r('#6d7883', 0, H - 7, W, 2); },
  lowwall(p, W) { p.r('#0003', 0, 15, W, 3); p.r('#0f86ad', 0, -4, W, 20); p.r('#22a9d2', 0, -4, W, 3); for (let i = 0; i < W; i += 8) p.r('#0b6f92', i, 0, 1, 16); foliage(p, 14, -7, 9, 3, 14, 2); foliage(p, W - 16, -7, 9, 3, 14, 4); },
  stained(p, W, H) { p.r('#c7d0d6', 0, -28, 16, H + 28); const k = ['#1257c9', '#2f9fe0', '#e6f3f8', '#0b8f8a', '#7a3fd0', '#1c74d8', '#d6429a']; for (let y = 0; y < H + 24; y += 11) { const n = 5 + (y * 3) % 6; p.r(k[(y / 11) % 7], 1, y - 27, n, 10); p.r(k[(y / 11 + 3) % 7], n + 2, y - 27, 13 - n, 10); } p.r('#ffffff55', 3, -27, 1, H + 26); },
  armchair(p, W, H, k) { p.r('#0003', 1, 13, 15, 3); p.r('#22242c', 1, 1, 14, 13); p.r(k, 3, 0, 10, 12); p.r('#ffffff33', 4, 4, 8, 6); p.r('#e9e3d2', 5, 1, 6, 4); },
  sofa(p, W, H, k) { p.r('#0003', 1, 14, W, 3); p.r(k, 0, -4, W, 18); p.r('#0003', 0, -4, W, 1); p.r('#ffffff26', 3, 4, W - 6, 8); for (let i = 32; i < W; i += 32) p.r('#0003', i, 3, 1, 10); p.r('#0002', 0, 2, 3, 12); p.r('#0002', W - 3, 2, 3, 12); p.r('#f0c25c', 6, 0, 7, 6); p.r('#e9e3d2', W - 14, 0, 7, 6); },
  bag(p, W, H, k) { p.e('#0003', 8, 12, 9, 4); p.e(k, 8, 7, 8, 7); p.e('#ffffff22', 7, 5, 5, 4); p.r('#0003', 8, 1, 1, 5); },
  egg(p) { p.e('#0002', 8, 12, 9, 4); p.e('#d3d8e6', 8, 7, 8, 7); p.e('#fff', 7, 6, 7, 5); p.r('#b9c0d4', 1, 7, 14, 1); },
  bench(p, W) { p.r('#0003', 1, 13, W, 3); for (const x of [2, W - 5]) p.r('#1d1f26', x, 2, 3, 13); for (let i = 0; i < 3; i++) p.r(i % 2 ? '#a8703c' : '#b98149', 0, 1 + i * 4, W, 3); },
  suzani(p, W) { kilim(p, 0, -26, W, 40, '#a81f35'); for (let i = 0; i < 22; i++) p.r(['#ffe08a', '#7be0f2', '#f58fb8', '#b7e36a'][i % 4], 3 + Math.floor(rnd(i, 5) * (W - 8)), -23 + Math.floor(rnd(i, 9) * 33), 3, 3); },
  mat(p, W, H) { p.r('#33415f', 0, 0, W, H); p.r('#41527a', 1, 1, W - 2, H - 3); for (let i = 37; i < W; i += 37) p.r('#2a3550', i, 0, 1, H); },
  rug(p, W, H, k) {
    if (k === 'dark') { p.r('#3a3436', 0, 0, W, H); for (let i = 0; i < H; i += 4) p.r('#4a4345', 2, i + 1, W - 4, 1); return; }
    if (k === 'kids') { for (let i = 0; i < W / T; i++) for (let j = 0; j < H / T; j++) p.r(['#f2c14e', '#6bb4d8', '#e8786b', '#7cc06c'][(i + j) % 4], i * T, j * T, T, T); return; }
    p.r('#e8dcc4', 0, 1, W, H - 2); if (k === 'felt') { kilim(p, 2, 0, W - 4, H, '#e6dcc6', '#2f6f86', '#b8433a'); return; } kilim(p, 2, 0, W - 4, H, '#8f2a30', '#b9623c', '#d9b98a'); p.r('#6b1b28', 6, 4, W - 12, 1); p.r('#6b1b28', 6, H - 5, W - 12, 1);
  },
  skylight(p, W, H) { for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { p.r('#6fd0ea55', x + 1, y + 1, 14, 14); for (let i = 0; i < 5; i++) p.r('#ffffff66', x + 1 + Math.floor(rnd(x, y, i) * 8), y + 2 + i * 3, 5, 1); } },
  bottlewave() {},
  lantern(p) { p.r('#0003', 2, 14, 13, 3); p.r('#3a2417', 3, -14, 11, 29); p.r('#ffe9b0', 4, -12, 9, 25); p.r('#fff6d8', 5, -8, 5, 14); for (const y of [-6, 1, 7]) p.r('#3a2417', 4, y, 9, 1); p.r('#3a2417', 8, -12, 1, 25); },
  halo(p, W, H) { for (let i = 0; i < 3; i++) p.ring(['#fff', '#fff3c9', '#ffffff'][i], W / 2, H / 2, W / 2 - 3 - i, H / 2 - 3 - i); },
  bottles(p, W) { p.r('#dce9ee', 0, -2, W, 16); for (let j = 0; j < 2; j++) { p.r('#8aa6b1', 0, 5 + j * 8, W, 1); for (let i = 2; i < W; i += 4) p.r(['#3f8f5a', '#e0a13a', '#c5483f', '#2f86b3', '#f7f3e4'][Math.floor(rnd(i, j, 2) * 5)], i, -1 + j * 8, 2, 6); } },
  doors(p, W) { for (let i = 0; i < W; i += 12) { p.r(['#4f8a8b', '#8f5a35', '#c9b48a', '#6e7f52'][(i / 12) % 4], i, -4, 11, 19); p.r('#0003', i + 2, -2, 7, 6); p.r('#0003', i + 2, 6, 7, 7); p.r('#f0d38a', i + 9, 5, 1, 2); } },
  painting(p, W, H, v) { p.r('#3a2c20', 2, -1, 13, 13); p.r(v ? '#8fa8a0' : '#6fae3a', 3, 0, 11, 11); if (v) { p.r('#d8dcd0', 4, 2, 9, 2); p.r('#4a5a55', 5, 7, 7, 3); } else { p.r('#d9534a', 6, 3, 4, 5); p.r('#f0c9a0', 7, 1, 2, 2); } },
  portrait(p) { for (const x of [1, 17]) { p.r('#2b2523', x, -3, 14, 16); for (let i = 0; i < 40; i++) p.r(['#c49a72', '#8a6242', '#e2c39c', '#5a4030'][Math.floor(rnd(i, x) * 4)], x + 1 + (i % 8) * 1.5 | 0, -2 + Math.floor(i / 8) * 3, 2, 3); p.r('#1d1614', x + 3, 3, 2, 1); p.r('#1d1614', x + 8, 3, 2, 1); p.r(x === 1 ? '#efe9df' : '#a33a3a', x + 1, -2, 12, 3); } },
  books(p, W) { p.r('#4b2f1c', 0, -30, W, 46); for (let j = 0; j < 4; j++) { p.r('#2b1a10', 2, -28 + j * 11, W - 4, 9); for (let i = 3; i < W - 4; i += 2) { const q = rnd(i, j); if (i % 24 > 2 && q > .12) p.r(['#b8433a', '#d9a441', '#2f6f86', '#e9e0c8', '#4f7a4a', '#7b4f8a', '#d9703a'][Math.floor(q * 7)], i, -20 + j * 11 - 5 - Math.floor(q * 40) % 4, 2, 6 + Math.floor(q * 40) % 4); } for (let i = 1; i < W; i += 24) p.r('#6b4529', i, -30, 2, 46); } p.r('#e23b3b', W / 2 - 5, -13, 10, 8); },
  timber(p, W) { p.r('#0003', 0, 14, W, 3); for (let i = 0; i < 6; i++) { p.r(['#7a5b3f', '#8d6b4a', '#66492f'][i % 3], (i % 2) * 2, -24 + i * 6, W - 3, 5); p.r('#4a3322', (i * 13) % W, -23 + i * 6, 3, 3); } p.r('#e9e0c8', 20, -19, 22, 16); p.r('#b8433a', 23, -16, 16, 10); p.r('#f0c25c', 28, -13, 6, 5); },
  printer(p) { p.r('#0003', 1, 14, 15, 3); p.r('#d9dde3', 0, -6, 16, 21); p.r('#8b93a0', 0, 2, 16, 1); p.r('#2b2f3a', 2, -8, 12, 5); p.r('#fff', 3, -3, 10, 4); p.r('#4fd07a', 12, -5, 2, 1); },
  kitchen(p, W) {                                                     // зелёная плитка, тёмное дерево, два холодильника
    p.r('#5b3a2a', 0, -32, W, 48); for (let x = 20; x < W - 20; x += 16) { p.r('#3a2419', x, -30, 14, 13); p.r('#7a5039', x, -24, 14, 1); for (let i = 0; i < 4; i++) p.r(['#fff', '#d9534a', '#8fc7e0', '#f0c25c'][(x + i) % 4], x + 1 + i * 3, -27 + (i % 2) * 6, 2, 3); }
    p.r('#ffe9a0', 20, -16, W - 40, 1); p.r('#0f5a3c', 20, -15, W - 40, 14); for (let j = 0; j < 4; j++) for (let x = 20 + (j % 2) * 4; x < W - 21; x += 8) p.r(rnd(x, j) > .5 ? '#1c7a52' : '#17694a', x, -14 + j * 3.5 | 0, 7, 2);
    p.r('#e2c08d', 18, -1, W - 36, 5); p.r('#6b4634', 18, 4, W - 36, 12); for (let x = 18; x < W - 18; x += 16) p.r('#4a2f22', x, 4, 1, 12);
    p.r('#aeb6bf', 58, -10, 9, 10); p.r('#6b727b', 60, -12, 5, 2); p.r('#23252e', 92, -9, 14, 8); p.r('#5c6370', 93, -8, 8, 6); p.r('#c9ced6', 40, -2, 10, 4);
    for (const x of [1, W - 18]) { p.r('#1b1c22', x, -30, 17, 46); p.r('#fff', x + 1, -29, 15, 5); ['#e8408a', '#f0a63c', '#35c0a0', '#1c74d8', '#7a3fd0'].forEach((k, i) => p.r(k, x + 2 + i * 3, -28, 2, 3)); p.r('#cfe6ee', x + 2, -22, 13, 34); for (let i = 0; i < 12; i++) p.r(['#f6e36a', '#f58fb8', '#8fd98a', '#f0a63c'][i % 4], x + 3 + (i % 3) * 4, -20 + Math.floor(i / 3) * 6, 3, 3); }
  },
  glow(p, W) {                                                        // стойка со светящимся ololo
    p.r('#0003', 0, 15, W, 3); p.r('#b9a56b', 0, -4, W, 20); for (let x = 0; x < W; x += 6) for (let y = -4; y < 16; y += 5) p.r('#e6d9a4', x, y, 5, 4);
    p.r('#c89358', -1, -9, W + 2, 6); p.r('#8a5f33', -1, -4, W + 2, 1);
    const s = (x, o) => { if (o) { p.ring('#fff', x, 6, 7, 7); p.ring('#fffbe0', x, 6, 6, 6); } else { p.r('#fff', x - 1, -1, 3, 15); } };
    [[18, 1], [32, 0], [48, 1], [64, 0], [80, 1]].forEach(a => s(...a));
    for (const x of [6, W - 14]) { p.r('#fff', x, -13, 7, 5); foliage(p, x + 3, -17, 6, 5, 16, x); }
  },
  minikitchen(p, W, H, v) {
    const [a, b, c] = { earth: ['#6b4a34', '#a9793f', '#e8d6b8'], sky: ['#1f45b0', '#2f58d0', '#fff'], space: ['#e6e9f6', '#c5cbe0', '#fff'] }[v];
    p.r(a, 0, -30, W, 46); p.r(v === 'sky' ? '#9fb4ff' : '#ffffff55', 0, -30, W, 1); p.r(c, 4, -22, W - 8, 20); if (v === 'sky') { p.r('#7f8cff', 3, -23, W - 6, 1); p.r('#7f8cff', 3, -23, 1, 21); p.r('#7f8cff', W - 4, -23, 1, 21); }
    p.r(b, 0, 2, W, 14); p.r('#0002', 0, 14, W, 2); for (let x = 16; x < W; x += 16) p.r('#0003', x, 3, 1, 12); p.r('#f3f4f6', 0, -3, W, 5);
    p.r('#3a3e48', 8, -14, 12, 12); p.r('#b9c0ca', 10, -12, 8, 4); p.r('#d9534a', 16, -7, 2, 1); p.r('#c9ced6', 26, -11, 7, 9); p.r('#8a919c', 28, -13, 3, 2); for (let i = 0; i < 4; i++) cup(p, 38 + i * 5, -5); p.r('#a9793f', 6, -18, W - 12, 1);
  },
  booth(p, W, H, v) { const k = { earth: '#8a5a3a', sky: '#2f58c4', space: '#aab2cf' }[v]; p.r('#0003', 0, 14, 17, 3); p.r(k, 0, -28, 16, 44); p.r('#ffffff40', 0, -28, 16, 2); p.r('#fff4cf', 2, -24, 12, 38); p.r('#cfe6ee99', 2, -24, 12, 38); p.r('#3a3e48', 3, -6, 9, 3); p.r('#3a3e48', 4, 4, 7, 7); p.r('#ffffffaa', 4, -23, 2, 30); p.r(k, 12, -6, 1, 5); },
  capsule(p, W) { p.r('#bfe0f055', 0, -10, W, 26); p.r('#ffffffcc', 0, -10, W, 2); p.r('#eef8ff99', 0, -2, W, 7); for (const x of [0, 31, W - 2]) p.r('#8fb0c8', x, -10, 2, 26); p.r('#ffffffaa', 8, -8, 2, 22); p.r('#ffffffaa', 44, -8, 2, 22); },
  board(p, W) { p.r('#0003', 0, 14, W, 3); p.r('#2b2f3a', 2, 4, 2, 11); p.r('#2b2f3a', W - 4, 4, 2, 11); p.r('#8b93a0', 0, -24, W, 30); p.r('#fff', 1, -23, W - 2, 27); for (let i = 0; i < 9; i++) p.r(['#2f58c4', '#d9534a', '#35a060', '#1d2030'][i % 4], 4 + (i * 17) % (W - 16), -20 + (i * 7) % 20, 5 + (i * 3) % 7, 1); p.r('#f6e36a', 8, -8, 6, 6); p.r('#f58fb8', W - 16, -18, 6, 6); p.ring('#d9534a', W / 2, -8, 5, 4); },
  pullup(p, W) { p.r('#0003', 2, 14, W - 4, 2); for (const x of [2, W - 5]) p.r('#3a3e48', x, -30, 3, 46); p.r('#e8a33d', 0, -30, W, 3); },
  swing(p) { p.r('#8a919c', 7, -34, 1, 12); p.e('#c9cfdf', 8, -7, 9, 16); p.e('#6b7396', 8, -6, 7, 12); p.e('#fff', 8, 2, 7, 5); p.e('#0002', 8, 14, 7, 2); },
  animal(p, W, H, v) { const [a, b] = v ? ['#e8a33d', '#b87320'] : ['#6f8fd8', '#4a66ad']; p.r('#0003', 1, 14, 30, 3); for (const x of [5, 10, 20, 25]) p.r(b, x, 4, 3, 11); p.r(a, 4, -6, 25, 11); p.r('#ffffff33', 6, -5, 20, 2); p.r(a, 24, -20, 5, 15); p.r(a, 24, -22, 9, 6); p.r('#1d1614', 29, -20, 1, 1); p.r(b, 24, -26, 2, 4); p.r(b, 2, -5, 2, 7); if (v) { p.r(b, 10, -10, 6, 5); p.r(b, 18, -10, 5, 5); } },
  pingpong(p, W, H) { p.r('#0003', 2, H - 2, W, 4); for (const x of [3, W - 6]) p.r('#2b2f3a', x, H - 8, 3, 8); p.r('#174c8c', 0, H - 9, W, 3); p.r('#2467b8', 0, -5, W, H - 4); p.r('#fff', 0, -5, W, 1); p.r('#fff', 0, H - 10, W, 1); p.r('#fff', 0, 8, W, 1); p.r('#e6ecf2', W / 2 - 1, -11, 2, H + 1); p.r('#d9534a', 10, 14, 5, 5); p.r('#fff', 40, 2, 2, 2); },
  blocks(p) { p.r('#d9534a', 1, 6, 7, 8); p.r('#3f8fc4', 9, 7, 7, 7); p.r('#f2c14e', 5, -1, 7, 7); },
  wc(p) { p.r('#0002', 3, 12, 12, 3); p.r('#c9d3da', 11, -4, 5, 15); p.r('#fff', 10, -5, 5, 14); p.e('#c9d3da', 7, 8, 6, 5); p.e('#fff', 7, 6, 6, 5); p.e('#a9d3e6', 7, 6, 3, 2); },
  sink(p) { p.r('#9fd3e6', 1, -18, 14, 12); p.r('#fff9', 3, -16, 2, 8); p.r('#c9d3da', 1, 4, 14, 5); p.r('#fff', 1, -1, 14, 6); p.r('#a9d3e6', 4, 0, 8, 3); p.r('#7d8791', 7, -4, 2, 4); },
};

function outside(g, theme, W, H) {                                    // что видно за стенами
  const p = pen(g, 0, 0), FW = W + PAD * 2, FH = H + PAD * 2, bottom = H + PAD;
  if (theme === 'space') {
    p.r('#0d0f2b', 0, 0, FW, FH); for (let i = 0; i < 420; i++) p.r(['#fff', '#9fb4ff', '#ffd9a0', '#6b74b8'][i % 4], rnd(i, 1) * FW | 0, rnd(i, 2) * FH | 0, i % 17 ? 1 : 2, i % 17 ? 1 : 2);
    p.e('#d97b4a', 34, 120, 22, 22); p.e('#eaa06c', 29, 114, 14, 12); p.ring('#f4d9a8', 34, 121, 33, 8); p.e('#4f86d8', FW - 32, bottom - 60, 20, 20); p.e('#7cc06c', FW - 38, bottom - 66, 8, 6); p.e('#7cc06c', FW - 26, bottom - 52, 6, 5); return;
  }
  if (theme === 'sky') { p.r('#8fc9ee', 0, 0, FW, FH); for (let i = 0; i < 26; i++) { const x = rnd(i, 3) * FW | 0, y = rnd(i, 4) * FH | 0; p.e('#ffffffcc', x, y, 26, 8); p.e('#fff', x - 6, y - 5, 14, 8); p.e('#fff', x + 9, y - 3, 11, 6); } return; }
  p.r('#7fae5c', 0, 0, FW, FH); for (let i = 0; i < 1600; i++) p.r(i % 2 ? '#8fbd6a' : '#6f9d4e', rnd(i, 5) * FW | 0, rnd(i, 6) * FH | 0, 2, 1);
  p.r('#c9c4ba', 0, bottom, FW, 40); for (let x = 0; x < FW; x += 12) p.r('#b3aea4', x, bottom, 1, 40); for (let y = 10; y < 40; y += 10) p.r('#b3aea4', 0, bottom + y, FW, 1);
  p.r('#4b4e57', 0, bottom + 40, FW, 40); for (let x = 0; x < FW; x += 26) p.r('#e9e4d0', x, bottom + 60, 14, 2);
  if (theme === 'water') { const x = PAD + 23 * T; for (let i = 0; i < 4; i++) p.r(i % 2 ? '#8b8f97' : '#a7abb2', x - i * 6, bottom + i * 4, 7 * T + i * 12, 4); }
  [[40, 0], [200, 1], [560, 0], [820, 1]].forEach(([x, v]) => { p.r('#0004', x, bottom + 74, 40, 3); p.r(v ? '#d9534a' : '#e8e8ec', x, bottom + 56, 40, 17); p.r('#9fd3e6', x + 8, bottom + 58, 24, 7); p.r('#1d1f26', x + 5, bottom + 71, 7, 5); p.r('#1d1f26', x + 28, bottom + 71, 7, 5); });
  const tree = (x, y, s) => { p.e('#0002', x + 3, y + 3, 11, 5); if (s % 2) for (let i = 0; i < 5; i++) { p.r(leaf[i % 2], x - 10 + i * 2, y - i * 6, 20 - i * 4, 7); p.r(leaf[2], x - 9 + i * 2, y - i * 6, 6 - i, 2); } else { p.r('#6b4a2c', x - 2, y - 6, 4, 9); foliage(p, x, y - 14, 13, 11, 60, x + y); } };
  for (let i = 0; i < 26; i++) { tree(18 + i * 40, 34 + (i * 13) % 26, i); }
  for (let y = 100; y < bottom; y += 44) { tree(24 + y % 26, y, y / 4); tree(FW - 26 - y % 22, y + 14, y / 4 + 1); }
}

const glowSprites = new Map();
function glow(color, r) {
  const k = color + r; if (glowSprites.has(k)) return glowSprites.get(k);
  const c = canvas(r * 2, r * 2), g = c.getContext('2d'), q = g.createRadialGradient(r, r, 0, r, r, r);
  q.addColorStop(0, color); q.addColorStop(1, color.slice(0, 7) + '00'); g.fillStyle = q; g.fillRect(0, 0, r * 2, r * 2); glowSprites.set(k, c); return c;
}

function renderFloor(floor, below) {
  const { rows, theme } = floor, th = THEMES[theme], W = rows[0].length * T, H = rows.length * T;
  const base = canvas(W + PAD * 2, H + PAD * 2), g = base.getContext('2d'), at = (x, y) => rows[y]?.[x] ?? '#';
  outside(g, theme, W, H);
  g.translate(PAD, PAD); g.fillStyle = '#0003'; g.fillRect(4, 4, W + 2, H + 4);
  const near = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => at(x + a, y + b)).find(c => '._,;ot'.includes(c)) || '.';
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const X = x * T, Y = y * T, { r } = pen(g, X, Y);
    if (ch === 'v') {
      if (below) { g.drawImage(below, X + PAD, Y + PAD, T, T, X, Y, T, T); r('#0b1026', 0, 0, 0, 0); r('#0b10268c', 0, 0, 16, 16); }
      if (at(x, y - 1) !== 'v') r('#0006', 0, 0, 16, 14); return;
    }
    if (ch === 'S') {
      r('#77747d', 0, 0, 16, 16); for (let i = 0; i < 16; i += 4) { r(theme === 'earth' ? '#c9b190' : '#d5d3da', 0, i, 16, 2); r('#a7a4ae', 0, i + 2, 16, 1); }
      if (at(x - 1, y) !== 'S') { r('#2b2f3a', 0, 0, 2, 16); r(th.trim, 0, 0, 1, 16); } if (at(x + 1, y) !== 'S') { r('#2b2f3a', 14, 0, 2, 16); r(th.trim, 15, 0, 1, 16); } return;
    }
    ground(g, 'XDwGE#l'.includes(ch) ? near(x, y) : ch, x, y, theme, th);
    if (ch === 'D') { r('#0002', 0, 0, 16, 16); r('#e8a33d88', 2, 6, 12, 4); }
    if (isWall(at(x, y - 1)) && !isWall(ch)) { r('#0003', 0, 0, 16, 3); r('#0001', 0, 3, 16, 3); }
    if (isWall(at(x - 1, y)) && !isWall(ch)) r('#0002', 0, 0, 3, 16);
  }));
  const tall = [], anims = [];
  const objs = [...floor.objects].sort((a, b) => UNDER.has(b[0]) - UNDER.has(a[0]));
  for (const [kind, x, y, w, h, v] of objs) {
    const X = x * T, Y = y * T, draw = (g2, ox, oy) => DRAW[kind](Object.assign(pen(g2, ox, oy), { seed: x * 7 + y * 13 }), w * T, h * T, v);
    if (['wave', 'glow', 'rings', 'screens', 'skylight', 'halo', 'bottlewave'].includes(kind)) anims.push({ kind, X, Y, W: w * T, H: h * T });
    if (UNDER.has(kind) || FLAT.has(kind)) { draw(g, X, Y); continue; }
    const c = canvas(w * T + SIDE * 2, h * T + UP + 6); draw(c.getContext('2d'), SIDE, UP);
    tall.push({ img: c, x: X - SIDE, y: Y - UP, base: Y + h * T - 1 + (ON_WALL.has(kind) ? 2 : 0) });
  }
  rows.forEach((_, y) => { const img = wallStrip(rows, y, theme, th); if (img) tall.push({ img, x: 0, y: y * T - 8, base: y * T + 15 }); });
  tall.sort((a, b) => a.base - b.base);
  // свет: общий тон, на котором лампы высветляют пятна; умножается поверх картинки
  const light = canvas(base.width / 2, base.height / 2), q = light.getContext('2d');
  q.fillStyle = theme === 'space' || theme === 'sky' ? '#fff' : '#f2f2f2'; q.fillRect(0, 0, light.width, light.height); q.scale(.5, .5); q.translate(PAD, PAD);
  q.beginPath(); q.rect(0, -8, W, H + 8); q.clip(); q.fillStyle = th.dark; q.fillRect(0, -8, W, H + 8);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'o') { q.fillStyle = '#fff'; q.fillRect(x * T, y * T, T, T); } }));
  q.globalCompositeOperation = 'lighter';
  for (const [x, y, r, col] of floor.lights) { const R = Math.round(r * T); q.globalAlpha = theme === 'space' || theme === 'sky' ? .32 : .55; q.drawImage(glow(col, R), x * T - R, y * T - R); }
  if (theme !== 'space') { const s = q.createLinearGradient(0, H, 0, H - 130); s.addColorStop(0, '#fff6d8aa'); s.addColorStop(1, '#fff6d800'); q.globalAlpha = .5; q.fillStyle = s; q.fillRect(0, H - 130, W, 130); }
  return { base, tall, light, anims, width: W, height: H };
}

// живые детали: волна на стойке, экраны, кольца, блики
export function animate(g, floor, now) {
  const t = now / 1000;
  for (const { kind, X, Y, W, H } of floor.anims) {
    const { r } = pen(g, X, Y);
    if (kind === 'wave') for (let k = 0; k < 3; k++) for (let x = 0; x < W; x += 2) r(['#1ec8ff', '#7be6ff', '#1a9be8'][k], x, Math.round(9 + k * 2 + Math.sin(x / 9 + t * (1.4 + k * .4) + k * 2) * 3), 2, 1);
    if (kind === 'screens') for (let i = 0; i < 4; i++) r('#ffffff33', i * 20 + 1, -18 + Math.floor((t * 9 + i * 6) % 22), 17, 1);
    if (kind === 'bottlewave') for (let row = 0; row < 5; row++) for (let x = (row % 2) * 2; x < W; x += 4) {   // волна из пластиковых бутылок под потолком зала
      const y = Math.round(row * 4 - 14 + Math.sin(x / 26 + row * .5 + t * .7) * 5); r(['#1477c9', '#2596e0', '#49b4f0', '#1c86d4', '#7fd0fa'][(x / 2 + row) % 5 | 0], x, y, 3, 3); r('#d8f3ff', x, y); if ((x * 7 + row * 13) % 37 === 0) r('#fff', x, y, 3, 3);
    }
    if (kind === 'rings') for (let k = 0; k < 5; k++) {
      const p = pen(g, X, Y), rx = 10 + k * 4, ry = 9 + k * 2; p.ring(k % 2 ? '#fff3c4' : '#ffd67a', Math.round(W / 2 + Math.sin(t * .6 + k) * 4), Math.round(2 + Math.cos(t * .5 + k * 1.7) * 3), rx, ry);
    }
    g.globalCompositeOperation = 'lighter';
    if (kind === 'skylight') for (let i = 0; i < W * H / 500; i++) { g.globalAlpha = .12 + .12 * Math.sin(t * 1.3 + i * 2); r('#bff2ff', Math.floor(rnd(i, 1) * (W - 14) + Math.sin(t * .7 + i) * 3), Math.floor(rnd(i, 2) * (H - 3)), 12, 2); }
    const G = { wave: ['#1ec8ff', 46], glow: ['#ffd97a', 60], rings: ['#ffd27a', 56] }[kind];
    if (G) { g.globalAlpha = .2 + .05 * Math.sin(t * 1.6); g.drawImage(glow(G[0], G[1]), X + W / 2 - G[1] * 1.5, Y + 8 - G[1], G[1] * 3, G[1] * 2); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
}

// people: [{ base, draw() }] вставляются между предметами по глубине; координаты — пиксели карты
export function paint(g, floor, people, now, box) {
  g.drawImage(floor.base, -PAD, -PAD);
  const list = floor.tall.filter(o => !box || (o.x < box.x + box.w && o.x + o.img.width > box.x && o.y < box.y + box.h && o.y + o.img.height > box.y));
  let i = 0;
  for (const p of [...people].sort((a, b) => a.base - b.base)) {
    for (; i < list.length && list[i].base <= p.base; i++) g.drawImage(list[i].img, list[i].x, list[i].y);
    p.draw();
  }
  for (; i < list.length; i++) g.drawImage(list[i].img, list[i].x, list[i].y);
  g.globalCompositeOperation = 'multiply'; g.drawImage(floor.light, -PAD, -PAD, floor.base.width, floor.base.height); g.globalCompositeOperation = 'source-over';
  animate(g, floor, now);
}
export function snapshot(floor) {
  const c = canvas(floor.base.width, floor.base.height), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(PAD, PAD); paint(g, floor, [], 0); return c;
}
export function renderFloors(list) {
  const out = []; let below = null;
  for (const f of list) { const r = renderFloor(f, below); out.push(r); below = snapshot(r); }     // сквозь атриум виден этаж ниже
  return out;
}

const cache = new Map();
export function sprite(look, dir, frame) {
  const key = look + dir + frame;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(16, 22), g = c.getContext('2d');
  const r = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const [skin, hair, shirt, pants] = [SKIN[look[0]], HAIR[look[2]], SHIRT[look[3]], PANTS[look[4]]];
  const style = look[1], side = dir === 'left' || dir === 'right', back = dir === 'up';
  if (dir === 'left') { g.translate(16, 0); g.scale(-1, 1); }
  const l = frame === 1 ? 1 : 0, q = frame === 2 ? 1 : 0;
  r(pants, 5, 16, 3, 4 - l); r(pants, 8, 16, 3, 4 - q);
  r('#1d1d24', 5, 20 - l, 3, 1); r('#1d1d24', 8, 20 - q, 3, 1);
  r(shirt, 4, 11, 8, 6); r('#0002', 4, 15, 8, 2);
  if (side) { r('#0002', 7, 12, 3, 4); r(skin, 7 + l - q, 15, 3, 2); }
  else { r(shirt, 3, 12, 1, 3); r(shirt, 12, 12, 1, 3); r(skin, 3, 15 - l, 1, 2); r(skin, 12, 15 - q, 1, 2); }
  r(skin, 4, 3, 8, 8);
  if (!back) {
    if (side) r('#1d1d24', 10, 6, 1, 2);
    else { r('#1d1d24', 6, 6, 1, 2); r('#1d1d24', 9, 6, 1, 2); r('#c4705f', 7, 9, 2, 1); }
  }
  if (style !== 5) {                       // 5 = без волос
    r(hair, 4, 1, 8, 3); r(hair, 3, 3, side ? 4 : 1, 3); if (!side) r(hair, 12, 3, 1, 3);
    if (back) r(hair, 4, 3, 8, 6);
    if (style === 1) { r(hair, 3, 3, side ? 4 : 1, 9); if (!side) r(hair, 12, 3, 1, 9); if (back) r(hair, 4, 3, 8, 9); }
    if (style === 2) r(hair, 6, 0, 4, 1);
    if (style === 3) { r(hair, 2, 1, 12, 5); if (!back) r(skin, side ? 7 : 5, 5, side ? 5 : 6, 1); }
    if (style === 4) { r(shirt, 3, 1, 10, 3); if (!back) r(shirt, side ? 11 : 4, 4, side ? 4 : 8, 1); }
  }
  const o = canvas(18, 24), q2 = o.getContext('2d');       // тёмный контур, чтобы людей было видно на белом полу
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) q2.drawImage(c, dx, dy);
  q2.globalCompositeOperation = 'source-in'; q2.fillStyle = '#1b1c2a'; q2.fillRect(0, 0, 18, 24);
  q2.globalCompositeOperation = 'source-over'; q2.drawImage(c, 1, 1);
  cache.set(key, o);
  return o;
}
