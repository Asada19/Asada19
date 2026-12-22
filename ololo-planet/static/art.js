// Вся графика рисуется кодом: 16×16 пикселей на клетку, без внешних картинок.
export const T = 16;
const THEMES = {
  water: { a: '#b9c9c6', b: '#b4c4c1', wall: '#1d5f86', top: '#2f86b3', rug: '#5c6b7c', chair: '#2f3340', sofa: '#3f8fb0', below: '#16364a' },
  earth: { a: '#b99b78', b: '#b49672', wall: '#6d4b35', top: '#94694a', rug: '#a63a2c', chair: '#2c2a2b', sofa: '#8a6b4a', below: '#5f7f84' },
  forest: { a: '#d0a263', b: '#ca9b5b', wall: '#3b4a3c', top: '#5f7a5c', rug: '#4f8a4b', chair: '#e0a84c', sofa: '#d9b071', below: '#16364a' },
  sky: { a: '#eef2f5', b: '#e8edf1', wall: '#b4c3d1', top: '#d3dee8', rug: '#b9d3e6', chair: '#9aa6b2', sofa: '#8fb7d8', below: '#9b7a55' },
  space: { a: '#d5d6d8', b: '#cfd0d3', wall: '#23357f', top: '#2f49b5', rug: '#5a64b0', chair: '#f7f8fa', sofa: '#3a4fb0', below: '#8a6c4c' },
};
const SKIN = ['#f6d3b3', '#e8b98f', '#c98f62', '#94603d', '#5f3b27'];
const HAIR = ['#2a1d1a', '#5b3823', '#a5662d', '#e2b75a', '#b8432f', '#7d86c9'];
const SHIRT = ['#e8a33d', '#d9534a', '#3f8fc4', '#4d9e5f', '#8a5fb5', '#f0ece0', '#30323f', '#ea8fb1'];
const PANTS = ['#2f3a5c', '#3b3b42', '#7a5b3e', '#54705a', '#8d8f9c'];
export const LOOK = [['Кожа', 5], ['Причёска', 6], ['Цвет волос', 6], ['Верх', 8], ['Низ', 5]];

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function tile(g, c, x, y, th, at) {
  const X = x * T, Y = y * T;
  const r = (col, a, b, w, h) => { g.fillStyle = col; g.fillRect(X + a, Y + b, w, h); };
  if (c === ' ') return;
  if (c === '#') {
    const face = !['#', ' '].includes(at(x, y + 1));
    r(th.top, 0, 0, 16, 16);
    if (face) { r(th.wall, 0, 5, 16, 11); r('#0003', 0, 14, 16, 2); }
    return;
  }
  // пол: доски со сдвигом
  r((x + y) % 2 ? th.a : th.b, 0, 0, 16, 16);
  r('#0000000d', 0, 7, 16, 1); r('#0000000d', (y % 2) * 8, 0, 1, 7);
  if (['#', 'w'].includes(at(x, y - 1))) r('#0002', 0, 0, 16, 3);
  switch (c) {
    case 'D': r('#0002', 0, 5, 16, 6); r('#e8a33d', 0, 7, 16, 2); break;
    case 'o': r('#a9784c', 0, 0, 16, 16); for (let i = 3; i < 16; i += 4) r('#85592f', 0, i, 16, 1); break;
    case 'S': r('#8d8a92', 0, 0, 16, 16); for (let i = 0; i < 16; i += 4) { r('#c9c6cf', 0, i, 16, 2); r('#5f5c66', 0, i + 3, 16, 1); } break;
    case 'r': r(th.rug, 0, 0, 16, 16); r('#ffffff26', 3, 3, 2, 2); r('#ffffff26', 11, 11, 2, 2); break;
    case 'w': r('#bfe3ea', 0, 0, 16, 16); r('#8fc0cc', 0, 0, 16, 2); r('#8fc0cc', 0, 13, 16, 3); r('#ffffffaa', 4, 4, 2, 7); r('#ffffff66', 8, 4, 1, 7); break;
    case 'c': r('#0002', 4, 12, 9, 2); r(th.chair, 4, 3, 8, 9); r('#0003', 4, 3, 8, 3); break;
    case 's': r('#0002', 0, 14, 16, 2); r(th.sofa, 0, 2, 16, 12); r('#ffffff30', 1, 6, 14, 6); r('#0003', 0, 2, 16, 3); break;
    case 'd': r('#0002', 0, 14, 16, 2); r('#e9d2a4', 0, 3, 16, 9); r('#b08c58', 0, 12, 16, 2); r('#23263a', 3, 0, 10, 7); r('#7fd0e0', 4, 1, 8, 5); r('#fff', 4, 9, 7, 2); break;
    case 'm': r('#e9d2a4', 0, 0, 16, 13); r('#b08c58', 0, 13, 16, 3); if (th === THEMES.forest) { r('#c98f2e', (x * 5) % 9, 0, 1, 13); r('#c98f2e', 0, 5, 16, 1); } else r('#fff8', 5, 4, 5, 4); break;
    case 'k': r(th.wall, 0, 0, 16, 16); r('#e6ddc8', 0, 0, 16, 8); if (th === THEMES.water) { r('#5fd0f5', (x % 2) * 8, 11, 8, 2); r('#5fd0f5', 8 - (x % 2) * 8, 13, 8, 1); } if (x % 3 === 0) { r('#c9463d', 5, 1, 5, 5); r('#fff', 6, 2, 2, 2); } break;
    case 'e': r('#23263a', 0, 0, 16, 14); r('#f3f0ff', 0, 1, 16, 11); if (x % 2) r('#8fb7d8', 3, 4, 9, 2); break;
    case 'b': r(y % 2 ? '#b02a3e' : '#8f1f45', 0, 0, 16, 16); for (let i = 0; i < 8; i++) { r('#f0a63c', i, 8 + (i % 8), 1, 1); r('#f0a63c', 15 - i, 8 + i, 1, 1); r('#f0a63c', i, 7 - i, 1, 1); r('#f0a63c', 8 + i, i, 1, 1); } r('#4fc3e8', 6, 6, 4, 4); break;
    case 'v': r(th.below, 0, 0, 16, 16); r('#ffffff0d', (x % 2) * 8, (y % 2) * 8, 8, 8); if (at(x, y - 1) === 'w') r('#0005', 0, 0, 16, 6); break;
    case 'O': r('#0002', 1, 14, 14, 2); r('#a8743c', 1, 2, 14, 12); r('#d9a45c', 2, 1, 12, 11); r('#2f7a45', 5, 2, 6, 7); r('#6cbf68', 6, 1, 3, 4); break;
    case 'B': r('#5b3c26', 0, 0, 16, 16); for (let i = 0; i < 7; i++) { r(SHIRT[(x * 3 + i) % 6], 1 + i * 2, 2, 1, 5); r(SHIRT[(x + i * 2) % 6], 1 + i * 2, 9, 1, 5); } break;
    case 'x': r('#0002', 2, 14, 13, 2); r('#0f5d8c', 2, 0, 12, 15); r('#2fa3d6', 3, 0, 5, 14); r('#9be0f5', 4, 1, 1, 11); break;
    case 'l': r('#7d8791', 0, 0, 16, 16); r('#b9c3cc', 1, 1, 6, 14); r('#b9c3cc', 9, 1, 6, 14); break;
    case 'u': r('#fff', 4, 3, 10, 9); r('#b9d7e3', 6, 5, 6, 5); break;
    case 'L': r('#ffdc8a40', 0, 0, 16, 16); r('#3a2417', 4, 1, 8, 14); r('#ffe6a8', 5, 3, 6, 10); r('#3a2417', 5, 7, 6, 1); break;
    case 'p': r('#0002', 4, 14, 9, 2); r('#b5633c', 5, 10, 6, 5); r('#2f7a45', 3, 3, 10, 7); r('#58a85f', 5, 1, 4, 6); break;
    case 't': r('#0002', 2, 13, 12, 3); r('#6b4529', 6, 9, 4, 6); r('#256338', 1, 1, 14, 9); r('#3f8a4b', 3, 0, 8, 6); r('#74b867', 4, 1, 3, 2); break;
  }
}

export function renderFloor(floor) {
  const rows = floor.rows, c = canvas(rows[0].length * T, rows.length * T), g = c.getContext('2d');
  const at = (x, y) => rows[y]?.[x] ?? ' ';
  rows.forEach((row, y) => [...row].forEach((ch, x) => tile(g, ch, x, y, THEMES[floor.theme], at)));
  return c;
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
  r('#0003', 3, 20, 10, 2);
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
  cache.set(key, c);
  return c;
}
