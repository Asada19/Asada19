import { T, PAD, LOOK, renderFloors, paint, sprite } from './art.js';

const $ = id => document.getElementById(id);
const map = await (await fetch('map.json')).json();
const floors = renderFloors(map.floors);
const EMOTES = ['👋', '❤️', '😂', '☕️', '🔥', '👍'];
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const STEP_MS = 135, WAVE_RADIUS = 3;

// --- профиль -------------------------------------------------------------
let profile = null;
try { profile = JSON.parse(localStorage.getItem('planet')); } catch {}
if (!profile?.token) {
  profile = { token: [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join(''),
              name: '', look: LOOK.map(([, n]) => Math.floor(Math.random() * n)) };
}
const save = () => { try { localStorage.setItem('planet', JSON.stringify(profile)); } catch {} };

function drawPreview() {
  const g = $('preview').getContext('2d');
  g.clearRect(0, 0, 16, 22); g.drawImage(sprite(profile.look, 'down', 0), -1, -1);
}
LOOK.forEach(([label, n], i) => {
  const row = document.createElement('div');
  const btn = (text, d) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, ariaLabel: `${label}: ${d < 0 ? 'назад' : 'вперёд'}` });
    b.onclick = () => { profile.look[i] = (profile.look[i] + d + n) % n; drawPreview(); };
    return b;
  };
  row.append(btn('‹', -1), Object.assign(document.createElement('span'), { textContent: label }), btn('›', 1));
  $('look').append(row);
});
function openSetup() { $('name').value = profile.name; drawPreview(); held.clear(); path = []; $('setup').showModal(); }
$('edit').onclick = openSetup;
$('setup').addEventListener('cancel', e => { if (!profile.name) e.preventDefault(); });
$('setupForm').onsubmit = e => {
  e.preventDefault();
  const name = $('name').value.trim();
  if (!name) return;
  profile.name = name; save(); $('setup').close(); connect();
};

// --- сеть ----------------------------------------------------------------
let ws, retry, players = new Map(), meId = null, inside = false, view = 0;
const send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const me = () => players.get(meId);
const spawn = p => ({ ...p, px: p.x, py: p.y, moved: 0 });

function connect() {
  clearTimeout(retry);
  if (ws) { ws.onclose = null; ws.close(); }
  setPresence(false, null, 'Подключаемся…');
  const sock = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  sock.onopen = () => { send({ t: 'hello', token: profile.token, name: profile.name, look: profile.look }); sendGeo(); };
  sock.onmessage = e => { if (sock === ws) receive(JSON.parse(e.data)); };
  sock.onclose = () => {
    if (sock !== ws) return;
    setPresence(false, null, 'Нет связи, переподключаемся…');
    retry = setTimeout(connect, 2000);
  };
}

function receive(m) {
  const p = players.get(m.id);
  if (m.t === 'presence') setPresence(m.inside, m.reason);
  else if (m.t === 'state') { meId = m.me; players = new Map(m.players.map(q => [q.id, spawn(q)])); view = me().floor; }
  else if (m.t === 'join') players.set(m.p.id, spawn(m.p));
  else if (m.t === 'leave') players.delete(m.id);
  else if (m.t === 'replaced') { ws.onclose = null; setPresence(false, null, 'Открыто в другой вкладке'); }
  else if (!p) return;
  else if (m.t === 'pos') {
    if (Math.abs(m.x - p.x) + Math.abs(m.y - p.y) > 1 || m.floor !== p.floor) { p.px = m.x; p.py = m.y; }
    Object.assign(p, { x: m.x, y: m.y, floor: m.floor, dir: m.dir });
    if (m.id === meId) { if (view !== p.floor) path = []; view = p.floor; }
  }
  else if (m.t === 'chat') p.say = { text: m.text, until: performance.now() + 3000 + m.text.length * 60 };
  else if (m.t === 'emote') p.emote = { text: m.e, until: performance.now() + 2500 };
  else if (m.t === 'wave') {
    p.emote = { text: '👋', until: performance.now() + 2500 };
    if (m.to === meId) p.say = { text: `Привет, ${me().name}!`, until: performance.now() + 3500 };
  }
  updateUi();
}

function setPresence(isIn, reason, note) {
  inside = isIn;
  if (!isIn) { players.clear(); path = []; }
  $('away').hidden = isIn || !!note || !profile.name;
  $('bar').hidden = !isIn;
  $('status').dataset.note = note || '';
  $('status').dataset.reason = reason || '';
  updateUi();
}
function updateUi() {
  const s = $('status'), n = players.size;
  $('floorName').textContent = `${view + 1} этаж · ${map.floors[view].name}`;
  s.textContent = s.dataset.note || (inside
    ? `${{ wifi: 'Ты в сети Planet', geo: 'Ты в Planet по геолокации', dev: 'Режим разработки' }[s.dataset.reason]} · внутри ${n}`
    : 'Тебя нет в коворкинге');
  const p = me();
  $('floors').hidden = !(inside && p && map.floors[p.floor].rows[p.y][p.x] === 'S');
  [...$('floors').children].forEach((b, i) => b.setAttribute('aria-current', i === view));
}

// --- геолокация: только с разрешения, координаты уходят лишь на проверку ---
let watching = false, lastGeo = null;
const awayText = 'Аватар появится сам, когда ты подключишься к Wi-Fi коворкинга или окажешься рядом по геолокации.';
$('awayText').textContent = awayText;
function sendGeo() {
  if (lastGeo && Date.now() - lastGeo.timestamp < 120000) {
    const { latitude: lat, longitude: lon, accuracy: acc } = lastGeo.coords;
    send({ t: 'geo', lat, lon, acc });
  }
}
function pollGeo() {
  navigator.geolocation.getCurrentPosition(pos => {
    lastGeo = pos; sendGeo();
    $('awayText').textContent = pos.coords.accuracy > 150
      ? 'Координаты слишком неточные. Включи точную геолокацию или подключись к Wi-Fi коворкинга.'
      : awayText;
  }, err => {
    if (err.code === 1) watching = false;
    $('awayText').textContent = err.code === 1
      ? 'Доступ к геолокации запрещён. Разреши его в настройках браузера или подключись к Wi-Fi коворкинга.'
      : 'Не получилось определить место. Попробуй ещё раз или подключись к Wi-Fi коворкинга.';
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
}
function watchGeo() { watching = true; pollGeo(); }
setInterval(() => { if (watching) pollGeo(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && watching) pollGeo(); });
if (!navigator.geolocation || !isSecureContext) $('geo').hidden = true;
$('geo').onclick = () => { $('awayText').textContent = 'Определяем место…'; watchGeo(); };
navigator.permissions?.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted') watchGeo(); }).catch(() => {});

// --- управление ----------------------------------------------------------
const held = new Set();
let path = [], nextStep = 0;
addEventListener('keydown', e => {
  if ($('setup').open || e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur(); return; }
  if (KEYS[e.code]) { held.delete(KEYS[e.code]); held.add(KEYS[e.code]); path = []; e.preventDefault(); }
  else if (e.code === 'Enter' && e.target === document.body && inside) { $('text').focus(); e.preventDefault(); }
  else if (e.code === 'KeyE') waveNearest();
});
addEventListener('keyup', e => held.delete(KEYS[e.code]));
addEventListener('blur', () => held.clear());
$('text').onfocus = () => held.clear();
$('chat').onsubmit = e => {
  e.preventDefault();
  if ($('text').value.trim()) send({ t: 'chat', text: $('text').value });
  $('text').value = ''; $('text').blur();
};
EMOTES.forEach(e => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: e, ariaLabel: `Реакция ${e}` });
  b.onclick = () => { send({ t: 'emote', e }); b.blur(); };
  $('emotes').append(b);
});
map.floors.forEach((f, i) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: `${i + 1} ${f.name}` });
  b.onclick = () => { send({ t: 'floor', to: i }); b.blur(); };
  $('floors').append(b);
});
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const others = () => [...players.values()].filter(p => p.id !== meId && p.floor === me()?.floor);
function waveNearest() {
  const p = others().filter(o => dist(o, me()) <= WAVE_RADIUS).sort((a, b) => dist(a, me()) - dist(b, me()))[0];
  if (p) send({ t: 'wave', to: p.id });
}
const walkable = (x, y) => map.walkable.includes(map.floors[view].rows[y]?.[x] || ' ') && map.floors[view].rows[y]?.[x] !== undefined;
function findPath(from, to) {
  if (!walkable(to.x, to.y)) return [];
  const key = (x, y) => x + y * 100, seen = new Map([[key(from.x, from.y), null]]), q = [[from.x, from.y]];
  for (const [x, y] of q) {
    if (x === to.x && y === to.y) break;
    for (const d in DIRS) {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (walkable(nx, ny) && !seen.has(key(nx, ny))) { seen.set(key(nx, ny), [x, y, d]); q.push([nx, ny]); }
    }
  }
  const out = [];
  for (let s = seen.get(key(to.x, to.y)); s; s = seen.get(key(s[0], s[1]))) out.unshift(s[2]);
  return out;
}
$('world').onpointerdown = e => {
  $('text').blur();
  if (!me()) return;
  const x = Math.floor((e.clientX * dpr / zoom + cam.x) / T), y = Math.floor((e.clientY * dpr / zoom + cam.y) / T);
  const hit = others().find(p => p.x === x && (p.y === y || p.y - 1 === y));
  if (hit && dist(hit, me()) <= WAVE_RADIUS) send({ t: 'wave', to: hit.id });
  else path = findPath(me(), { x, y });
};

// --- отрисовка -----------------------------------------------------------
const cv = $('world'), g = cv.getContext('2d'), cam = { x: 0, y: 0 };
let zoom = 3, dpr = 1, last = 0;
function resize() {
  dpr = devicePixelRatio || 1; cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  zoom = Math.max(2, Math.round(1.7 * dpr), Math.round(Math.min(cv.width / 560, cv.height / 330)));
}
addEventListener('resize', resize); resize();

function label(text, x, y, { bg = '#14151fcc', fg = '#fff', size = 12, wrap = 0 } = {}) {
  size *= dpr; g.font = `${size}px ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace`;
  const lines = [''];
  for (const word of wrap ? text.match(/\S{1,22}\s*/g) || [] : [text]) {
    if (wrap && lines.at(-1) && (lines.at(-1) + word).length > wrap) lines.push('');
    lines[lines.length - 1] += word;
  }
  const w = Math.max(...lines.map(l => g.measureText(l.trimEnd()).width)) + size, lh = size * 1.35, h = lh * lines.length + size * .4;
  x = Math.round(Math.max(4, Math.min(cv.width - w - 4, x - w / 2))); y = Math.round(y - h);
  g.fillStyle = bg; g.fillRect(x, y, w, h);
  g.fillStyle = fg; g.textBaseline = 'top';
  lines.forEach((l, i) => g.fillText(l.trimEnd(), x + size / 2, y + size * .35 + i * lh));
  return y;
}

function tick(now) {
  const dt = Math.min(50, now - last); last = now;
  const mine = me();
  if (mine && now >= nextStep) {
    const dir = [...held].at(-1) || path.shift();
    if (dir) {
      nextStep = now + STEP_MS;
      mine.dir = dir;
      const nx = mine.x + DIRS[dir][0], ny = mine.y + DIRS[dir][1];
      if (walkable(nx, ny)) { mine.x = nx; mine.y = ny; updateUi(); }   // сразу двигаем, сервер поправит
      send({ t: 'move', dir });
    }
  }
  for (const p of players.values()) {
    const s = dt / STEP_MS;
    for (const [a, b] of [['px', 'x'], ['py', 'y']]) {
      const d = p[b] - p[a];
      if (d) { p.moved = now; p[a] += Math.sign(d) * Math.min(Math.abs(d), s * Math.max(1, Math.abs(d))); }
    }
  }
  const img = floors[view], vw = cv.width / zoom, vh = cv.height / zoom;
  const focus = mine ? { x: mine.px * T + 8, y: mine.py * T } : { x: img.width / 2, y: img.height / 2 };
  const clamp = (v, size, screen) => screen >= size + PAD * 2 ? (size - screen) / 2 : Math.max(-PAD, Math.min(size - screen + PAD, v - screen / 2));
  cam.x = Math.round(clamp(focus.x, img.width, vw) * zoom) / zoom;
  cam.y = Math.round(clamp(focus.y, img.height, vh) * zoom) / zoom;
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
  g.fillStyle = '#14151f'; g.fillRect(0, 0, cv.width, cv.height);
  const sx = x => (x - cam.x) * zoom, sy = y => (y - cam.y) * zoom;
  g.setTransform(zoom, 0, 0, zoom, Math.round(-cam.x * zoom), Math.round(-cam.y * zoom));
  const here = [...players.values()].filter(p => p.floor === view).sort((a, b) => a.py - b.py);
  const people = here.map(p => ({
    base: p.py * T + 15,
    draw() {
      const frame = now - p.moved < 80 ? 1 + Math.floor(now / 130) % 2 : 0, x = Math.round(p.px * T * zoom) / zoom, y = Math.round(p.py * T * zoom) / zoom;
      g.fillStyle = '#0004'; g.fillRect(x + 2, y + 12, 12, 3); g.fillRect(x + 4, y + 11, 8, 5);
      g.drawImage(sprite(p.look, p.dir, frame), x - 1, y - 9);
    },
  }));
  paint(g, img, people, now, { x: cam.x, y: cam.y, w: vw, h: vh });
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const [x, y, text] of map.floors[view].zones) {      // подписи только рядом, чтобы не закрывать карту
    if (mine && Math.max(Math.abs(mine.px - x - 2), Math.abs(mine.py - y)) < 9) label(text, sx(x * T) + text.length * 4 * dpr, sy(y * T + 4), { size: 11, bg: '#14151fb0' });
  }
  const tops = here.map(p => label(p.name, sx(p.px * T + 8), sy(p.py * T - 8), p.id === meId ? { bg: '#e8a33d', fg: '#1b1408' } : {}) - 4 * dpr);
  here.forEach((p, i) => {   // реплики поверх всех имён
    let y = tops[i];
    if (p.say?.until > now) y = label(p.say.text, sx(p.px * T + 8), y, { bg: '#fbf6e9', fg: '#1b1c26', size: 13, wrap: 24 }) - 4 * dpr;
    if (p.emote?.until > now) label(p.emote.text, sx(p.px * T + 8), y, { bg: '#0000', size: 22 });
  });
  if (!inside) { g.fillStyle = '#14151f80'; g.fillRect(0, 0, cv.width, cv.height); }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
updateUi();
if (profile.name) connect(); else openSetup();
