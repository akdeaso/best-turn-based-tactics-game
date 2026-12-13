// Lowtide Banner — game state, turn flow, input and animation.
// Five heroes, three maps that end, and a tide that floods the low ground
// every third round. Mouse and keyboard; no network, no assets to load.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, CLASSES, HEROES, MAPS, TERRAIN } from './config.js';
import { makeRng, key, dist, unitAt, reachableTiles, pathTo, canHit, forecast,
         planEnemyActivation, dangerTiles, turnOrder, tidePhase, terrainAt, strikeTiles } from './engine.js';
import { drawGame, tileCenter, BUTTONS } from './render.js';
import { sfx, toggleMute, isMuted } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const G = {
  phase: 'title', mapIndex: 0, mapName: '', objective: '', rows: [],
  units: [], queue: [], qi: 0, round: 1, active: null, selected: null,
  mode: 'move', moved: false, acted: false, busy: false,
  reach: null, strike: null, abilityTiles: null, path: null,
  hover: null, forecast: null, hint: '', hintTitle: '', footer: '',
  log: [], floaters: [], particles: [], banner: null,
  showDanger: false, danger: null, kills: 0, frozen: false,
  rng: makeRng(Number(params.get('seed')) || 7),
  heroState: null, generation: 0,
};

let nextId = 1;
function makeUnit(cls, name, side, x, y, saved) {
  const c = CLASSES[cls];
  const u = {
    id: nextId++, cls, name, side, x, y, ox: 0, oy: 0,
    level: saved ? saved.level : 1, xp: saved ? saved.xp : 0,
    maxHp: saved ? saved.maxHp : c.hp, atk: saved ? saved.atk : c.atk,
    def: saved ? saved.def : c.def, move: c.move, cd: 0,
  };
  u.hp = saved ? Math.min(u.maxHp, Math.max(8, Math.round(saved.hp + u.maxHp * 0.6))) : u.maxHp;
  return u;
}

function loadMap(index, keepHeroes) {
  G.generation++;
  G.mapIndex = index;
  const map = MAPS[index];
  G.mapName = map.name;
  G.objective = map.objective;
  G.rows = map.rows;
  G.round = 1; G.qi = 0; G.kills = index === 0 ? 0 : G.kills;
  G.log = []; G.floaters = []; G.particles = []; G.banner = null;
  G.showDanger = false; G.danger = null; G.busy = false;
  nextId = 1;
  G.units = HEROES.map((h, i) =>
    makeUnit(h.cls, h.name, 'hero', map.heroes[i][0], map.heroes[i][1],
             keepHeroes && G.heroState ? G.heroState[i] : null));
  for (const [cls, x, y] of map.enemies) {
    G.units.push(makeUnit(cls, CLASSES[cls].label.replace(/^The /, ''), 'enemy', x, y));
  }
  G.queue = turnOrder(G);
  G.active = G.units.find(u => u.id === G.queue[0]);
  G.selected = G.active;
  G.hover = { x: G.active.x, y: G.active.y };
  log(`${map.name} — ${map.enemies.length} enemies hold the field.`);
  refreshOverlays();
  updateHint();
}

function saveHeroes() {
  G.heroState = G.units.filter(u => u.side === 'hero')
    .map(u => ({ level: u.level, xp: u.xp, maxHp: u.maxHp, atk: u.atk, def: u.def, hp: u.hp }));
}

function log(line) { G.log.push(line); if (G.log.length > 12) G.log.shift(); }
function banner(title, sub, ttl = 1.6) { G.banner = { title, sub, ttl, total: ttl }; }
function floater(x, y, text, color = '#ffffff', size = 24) {
  const [cx, cy] = tileCenter(x, y);
  G.floaters.push({ x: cx, y: cy - 44, text, color, size, life: 1.15 });
}
function burst(x, y, color, n = 16) {
  const [cx, cy] = tileCenter(x, y);
  for (let i = 0; i < n; i++) {
    const a = G.rng() * Math.PI * 2, v = 40 + G.rng() * 130;
    G.particles.push({ x: cx, y: cy - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
                       r: 2 + G.rng() * 3.4, color, life: 0.55 + G.rng() * 0.4, total: 0.9 });
  }
}
const sleep = ms => new Promise(r => setTimeout(r, G.frozen ? 0 : ms));

// ------------------------------------------------------------ overlays/hints
function refreshOverlays() {
  const u = G.active;
  G.path = null; G.forecast = null; G.abilityTiles = null;
  if (!u || u.side !== 'hero' || G.phase !== 'battle') { G.reach = null; G.strike = null; G.rangeTiles = null; return; }
  G.rangeTiles = G.acted ? null : strikeTiles(G, u);
  G.reach = G.moved ? null : reachableTiles(G, u);
  G.strike = G.acted ? null
    : G.units.filter(e => e.side === 'enemy' && e.hp > 0 && canHit(G, u, e))
             .map(e => ({ x: e.x, y: e.y }));
  if (G.showDanger) G.danger = dangerTiles(G);
}

function updateHint() {
  const u = G.active;
  if (!u || G.phase !== 'battle') { G.hint = ''; return; }
  if (u.side === 'enemy') {
    G.hintTitle = 'ENEMY TURN';
    G.hint = `${u.name} is moving. Watch the red tiles — that is where it can strike.`;
    return;
  }
  const ab = CLASSES[u.cls].ability;
  G.hintTitle = `${u.name.toUpperCase()} TO ACT`;
  if (G.mode === 'ability') {
    G.hint = `${ab.name}: ${ab.text} Click a highlighted target, Esc to cancel.`;
  } else if (!G.moved && !G.acted) {
    G.hint = `Blue tiles are ${u.name}'s move (${u.move}). Red enemies are in range ${CLASSES[u.cls].range.join('–')}. Move, strike, or use ${ab.name} (Q) — in any order.`;
  } else if (!G.acted) {
    G.hint = `Moved. Strike a red enemy, use ${ab.name} (Q), or Wait (W).`;
  } else if (!G.moved) {
    G.hint = `Struck. Now move on blue tiles, or Wait (W) to hold this ground.`;
  }
  const phase = tidePhase(G);
  G.footer = phase === 1 ? '≈ The tide rises next round — tideflats (pale sand) will flood for 4 damage.'
    : phase === 2 ? '≈ The tide is in: flooded tideflats are deep water this round.'
    : '≈ Low water. The tide warns next round and floods the round after.';
}

// ------------------------------------------------------------ turn flow
function startBattle() {
  G.phase = 'battle';
  banner(G.mapName, G.objective, 2.0);
  sfx.bell();
  beginActivation();
}

function beginActivation() {
  // Skip the fallen.
  while (G.qi < G.queue.length) {
    const u = G.units.find(v => v.id === G.queue[G.qi]);
    if (u && u.hp > 0) break;
    G.qi++;
  }
  if (G.qi >= G.queue.length) { nextRound(); return; }
  const u = G.units.find(v => v.id === G.queue[G.qi]);
  G.active = u; G.selected = u;
  G.moved = false; G.acted = false; G.mode = 'move';
  G.hover = { x: u.x, y: u.y };
  if (u.cd > 0) u.cd--;
  if (terrainAt(G, u.x, u.y).shrine && u.hp < u.maxHp) {
    const healed = Math.min(4, u.maxHp - u.hp);
    u.hp += healed;
    floater(u.x, u.y, `+${healed} shrine`, '#7fe0c3', 20);
    log(`${u.name} rests at the shrine (+${healed} HP).`);
  }
  refreshOverlays(); updateHint();
  if (u.side === 'enemy') enemyActivation(u);
}

function nextRound() {
  G.round++;
  G.queue = turnOrder(G);
  G.qi = 0;
  const phase = tidePhase(G);
  if (phase === 2) {
    banner('THE TIDE TURNS', 'The tideflats flood. Whoever stands low, pays.', 1.8);
    sfx.tide();
    for (const u of G.units) {
      if (u.hp > 0 && G.rows[u.y][u.x] === 't') {
        u.hp = Math.max(0, u.hp - 4);
        floater(u.x, u.y, '-4 tide', '#8fd8ff');
        burst(u.x, u.y, '#5db9e8', 18);
        log(`The flood catches ${u.name} (-4 HP).`);
        if (u.hp <= 0) onDeath(u, null);
      }
    }
  } else if (phase === 1) {
    banner('THE TIDE WARNS', 'Next round the tideflats flood. Move to high ground.', 1.5);
    sfx.tide();
  } else {
    banner(`ROUND ${G.round}`, 'Low water. The banner advances.', 1.2);
  }
  if (checkEnd()) return;
  beginActivation();
}

function endActivation() {
  G.qi++;
  G.mode = 'move';
  refreshOverlays();
  beginActivation();
}

function maybeEnd() {
  refreshOverlays(); updateHint();
  if (checkEnd()) return true;
  if (G.moved && G.acted) { endActivation(); return true; }
  return false;
}

function onDeath(u, killer) {
  burst(u.x, u.y, u.side === 'hero' ? '#39c2a5' : '#ff6b5e', 26);
  floater(u.x, u.y, u.side === 'hero' ? 'FALLEN' : 'ROUTED', u.side === 'hero' ? '#ff8a7a' : '#ffd166', 22);
  log(`${u.name} ${u.side === 'hero' ? 'falls' : 'is routed'}${killer ? ' by ' + killer.name : ''}.`);
  if (u.side === 'enemy') G.kills++;
  if (killer && killer.side === 'hero') gainXp(killer, 14);
}

function gainXp(u, amount) {
  u.xp += amount;
  if (u.xp >= 30 && u.level < 5) {
    u.xp -= 30; u.level++; u.atk += 1; u.maxHp += 3;
    u.hp = Math.min(u.maxHp, u.hp + 8);
    floater(u.x, u.y, `LEVEL ${u.level}!`, '#ffd166', 26);
    burst(u.x, u.y, '#ffd166', 22);
    sfx.level();
    log(`${u.name} reaches level ${u.level} (+1 ATK, +3 HP).`);
  }
}

function checkEnd() {
  if (G.phase !== 'battle') return true;
  const heroesAlive = G.units.some(u => u.side === 'hero' && u.hp > 0);
  const enemiesAlive = G.units.some(u => u.side === 'enemy' && u.hp > 0);
  if (!enemiesAlive) {
    saveHeroes();
    G.phase = G.mapIndex >= MAPS.length - 1 ? 'campaign' : 'victory';
    G.banner = null;
    sfx.victory();
    return true;
  }
  if (!heroesAlive) {
    G.phase = 'defeat'; G.banner = null;
    sfx.defeat();
    return true;
  }
  return false;
}

// ------------------------------------------------------------ combat
async function animateMove(u, path) {
  const gen = G.generation;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      if (gen !== G.generation) return;
      u.ox = (to.x - from.x) * TILE * (s / steps - 1);
      u.oy = (to.y - from.y) * TILE * (s / steps - 1);
      if (s === steps) { u.x = to.x; u.y = to.y; u.ox = 0; u.oy = 0; }
      await sleep(26);
    }
  }
}

async function strike(attacker, target, opts = {}) {
  const f = forecast(G, attacker, target, opts);
  const weapon = CLASSES[attacker.cls].weapon;
  // lunge toward the target
  attacker.ox = Math.sign(target.x - attacker.x) * 18;
  attacker.oy = Math.sign(target.y - attacker.y) * 14;
  if (weapon === 'bow' || weapon === 'spear') sfx.bow();
  else if (weapon === 'staff' || weapon === 'orb' || weapon === 'bell') sfx.magic();
  else sfx.sword();
  await sleep(170);
  attacker.ox = 0; attacker.oy = 0;
  const roll = G.rng() * 100;
  if (roll > f.hit) {
    floater(target.x, target.y, 'MISS', '#cfe3ea', 22);
    sfx.miss();
    log(`${attacker.name} misses ${target.name} (${f.hit}% to hit).`);
  } else {
    const crit = G.rng() * 100 < f.crit;
    const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
    target.hp = Math.max(0, target.hp - dmg);
    floater(target.x, target.y, crit ? `CRIT ${dmg}` : `-${dmg}`, crit ? '#ffd166' : '#ffffff', crit ? 30 : 26);
    burst(target.x, target.y, weapon === 'staff' || weapon === 'orb' ? '#ffb35c' : '#ff8a7a');
    sfx.hurt();
    log(`${attacker.name} hits ${target.name} for ${dmg}${crit ? ' (crit!)' : ''}.`);
    if (attacker.side === 'hero') gainXp(attacker, 6);
    if (target.hp <= 0) { onDeath(target, attacker); return; }
  }
  if (f.counter && target.hp > 0 && !opts.noCounter) {
    await sleep(240);
    await strike(target, attacker, { noCounter: true, mult: 0.7 });
  }
}

async function heroMove(u, x, y) {
  G.busy = true;
  const path = pathTo(G.reach, x, y);
  sfx.move();
  await animateMove(u, path);
  G.moved = true; G.busy = false;
  log(`${u.name} moves to ${TERRAIN[G.rows[y][x]].name.toLowerCase()}.`);
  maybeEnd();
}

async function heroAttack(u, target, opts = {}) {
  G.busy = true;
  G.acted = true; G.mode = 'move';
  await strike(u, target, opts);
  G.busy = false;
  maybeEnd();
}

async function useAbility(u, targetTile, targetUnit) {
  const ab = CLASSES[u.cls].ability;
  u.cd = ab.cd + 1; // decremented at the start of each own activation
  G.acted = true; G.mode = 'move'; G.busy = true;
  log(`${u.name} uses ${ab.name}!`);
  if (ab.kind === 'cleave') {
    sfx.sword();
    const foes = G.units.filter(e => e.side === 'enemy' && e.hp > 0 && dist(u, e) === 1);
    for (const foe of foes) await strike(u, foe, { mult: 0.7, noCounter: true });
  } else if (ab.kind === 'pierce') {
    await strike(u, targetUnit, { sure: true, ignoreCover: true });
  } else if (ab.kind === 'nova') {
    sfx.magic();
    burst(targetTile.x, targetTile.y, '#ffb35c', 40);
    floater(targetTile.x, targetTile.y, 'EMBER NOVA', '#ffb35c', 24);
    await sleep(260);
    const foes = G.units.filter(e => e.side === 'enemy' && e.hp > 0
      && Math.abs(e.x - targetTile.x) <= 1 && Math.abs(e.y - targetTile.y) <= 1);
    for (const foe of foes) {
      const dmg = Math.max(1, Math.round((u.atk - foe.def) * 0.8));
      foe.hp = Math.max(0, foe.hp - dmg);
      floater(foe.x, foe.y, `-${dmg}`, '#ffb35c', 26);
      burst(foe.x, foe.y, '#ffb35c');
      log(`Ember Nova scorches ${foe.name} for ${dmg}.`);
      if (foe.hp <= 0) onDeath(foe, u);
    }
    gainXp(u, 6);
  } else if (ab.kind === 'mend') {
    sfx.heal();
    const healed = Math.min(12, targetUnit.maxHp - targetUnit.hp);
    targetUnit.hp += healed;
    floater(targetUnit.x, targetUnit.y, `+${healed}`, '#7fe0c3', 28);
    burst(targetUnit.x, targetUnit.y, '#7fe0c3', 20);
    log(`Returning Tide mends ${targetUnit.name} (+${healed} HP).`);
    gainXp(u, 6);
  } else if (ab.kind === 'step') {
    await strike(u, targetUnit, {});
    G.moved = false; // the undertow pulls Fen back into motion
    floater(u.x, u.y, 'UNDERTOW', '#9fd8e8', 20);
  }
  G.busy = false;
  maybeEnd();
}

async function enemyActivation(u) {
  const gen = G.generation;
  G.busy = true;
  refreshOverlays(); updateHint();
  await sleep(520);
  if (gen !== G.generation || G.phase !== 'battle') { G.busy = false; return; }
  const plan = planEnemyActivation(G, u);
  if (plan && (plan.dest.x !== u.x || plan.dest.y !== u.y)) {
    sfx.move();
    await animateMove(u, pathTo(plan.reach, plan.dest.x, plan.dest.y));
  }
  if (gen !== G.generation || G.phase !== 'battle') { G.busy = false; return; }
  await sleep(220);
  if (plan && plan.target && plan.target.hp > 0 && canHit(G, u, plan.target)) {
    await strike(u, plan.target, {});
  } else {
    log(`${u.name} advances, watching the banner.`);
  }
  G.busy = false;
  if (!checkEnd()) endActivation();
}

// ------------------------------------------------------------ input
function abilityTargets(u) {
  const ab = CLASSES[u.cls].ability;
  if (!ab) return [];
  if (ab.kind === 'cleave') {
    return G.units.filter(e => e.side === 'enemy' && e.hp > 0 && dist(u, e) === 1)
      .map(e => ({ x: e.x, y: e.y }));
  }
  if (ab.kind === 'mend') {
    return G.units.filter(a => a.side === 'hero' && a.hp > 0 && dist(u, a) <= 3 && a.hp < a.maxHp)
      .map(a => ({ x: a.x, y: a.y }));
  }
  if (ab.kind === 'nova') {
    const tiles = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) tiles.push({ x, y });
    }
    return tiles;
  }
  // pierce / step: enemies in weapon range
  return G.units.filter(e => e.side === 'enemy' && e.hp > 0 && canHit(G, u, e))
    .map(e => ({ x: e.x, y: e.y }));
}

function startAbility() {
  const u = G.active;
  if (!u || u.side !== 'hero' || G.acted || G.busy || G.phase !== 'battle') return;
  const ab = CLASSES[u.cls].ability;
  if (!ab || u.cd > 0) return;
  if (ab.kind === 'cleave') {
    if (abilityTargets(u).length === 0) { log('No adjacent enemy to cleave.'); return; }
    useAbility(u, null, null);
    return;
  }
  G.mode = 'ability';
  G.abilityTiles = abilityTargets(u);
  sfx.select();
  updateHint();
}

function hoverUpdate(x, y) {
  G.hover = { x, y };
  const u = G.active;
  G.path = null; G.forecast = null;
  const occ = unitAt(G, x, y);
  const terrain = TERRAIN[G.rows[y][x]];
  G.footer = `${terrain.name}${terrain.cover ? ` — cover ${terrain.cover} (harder to hit)` : ''}` +
    `${terrain.high ? ' — +15% hit, +1 range for bows & staves' : ''}` +
    `${terrain.shrine ? ' — heals 4 at the start of a turn' : ''}` +
    `${G.rows[y][x] === 't' ? ' — floods every third round' : ''}` +
    (occ ? `  ·  ${occ.name}, HP ${occ.hp}/${occ.maxHp}` : '');
  if (!u || u.side !== 'hero' || G.busy || G.phase !== 'battle') return;
  if (G.mode === 'ability') {
    const ab = CLASSES[u.cls].ability;
    if (ab.kind === 'nova' && Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) {
      G.abilityTiles = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const tx = x + dx, ty = y + dy;
        if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) G.abilityTiles.push({ x: tx, y: ty });
      }
    }
    if (occ && occ.side === 'enemy' && (ab.kind === 'pierce' || ab.kind === 'step') && canHit(G, u, occ)) {
      G.forecast = { attacker: u, target: occ, label: ab.name.toUpperCase(),
        f: forecast(G, u, occ, ab.kind === 'pierce' ? { sure: true, ignoreCover: true } : {}) };
    }
    return;
  }
  if (!G.moved && G.reach && G.reach.stops.has(key(x, y)) && !(x === u.x && y === u.y)) {
    G.path = pathTo(G.reach, x, y);
  }
  if (!G.acted && occ && occ.side === 'enemy' && canHit(G, u, occ)) {
    G.forecast = { attacker: u, target: occ, f: forecast(G, u, occ) };
  }
}

function clickTile(x, y) {
  if (G.phase !== 'battle' || G.busy) return;
  const u = G.active;
  if (!u || u.side !== 'hero') return;
  const occ = unitAt(G, x, y);
  if (G.mode === 'ability') {
    const ab = CLASSES[u.cls].ability;
    if (ab.kind === 'nova' && Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) { useAbility(u, { x, y }, null); return; }
    if (ab.kind === 'mend' && occ && occ.side === 'hero' && dist(u, occ) <= 3) { useAbility(u, { x, y }, occ); return; }
    if ((ab.kind === 'pierce' || ab.kind === 'step') && occ && occ.side === 'enemy' && canHit(G, u, occ)) {
      useAbility(u, { x, y }, occ); return;
    }
    G.mode = 'move'; refreshOverlays(); updateHint();
    return;
  }
  if (!G.acted && occ && occ.side === 'enemy' && canHit(G, u, occ)) {
    G.selected = u;
    heroAttack(u, occ);
    return;
  }
  if (!G.moved && G.reach && G.reach.stops.has(key(x, y)) && !(x === u.x && y === u.y)) {
    G.selected = u;
    heroMove(u, x, y);
    return;
  }
  if (occ) { G.selected = occ; sfx.select(); }
}

function advanceOverlay() {
  if (G.phase === 'title') { startBattle(); return; }
  if (G.phase === 'victory') { loadMap(G.mapIndex + 1, true); startBattle(); return; }
  if (G.phase === 'campaign' || G.phase === 'defeat') {
    G.heroState = null; G.kills = 0;
    loadMap(0, false); startBattle();
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return [(event.clientX - rect.left) * (1280 / rect.width),
          (event.clientY - rect.top) * (800 / rect.height)];
}

canvas.addEventListener('mousemove', event => {
  const [mx, my] = canvasPos(event);
  const x = Math.floor((mx - BOARD_X) / TILE), y = Math.floor((my - BOARD_Y) / TILE);
  if (x >= 0 && y >= 0 && x < COLS && y < ROWS) hoverUpdate(x, y);
});

canvas.addEventListener('click', event => {
  const [mx, my] = canvasPos(event);
  if (G.phase !== 'battle') { advanceOverlay(); return; }
  for (const [name, b] of Object.entries(BUTTONS)) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      if (name === 'ability') startAbility();
      else if (name === 'wait') {
        if (G.active && G.active.side === 'hero' && !G.busy) { log(`${G.active.name} holds position.`); endActivation(); }
      } else if (name === 'danger') {
        G.showDanger = !G.showDanger;
        G.danger = G.showDanger ? dangerTiles(G) : null;
        sfx.select();
      } else if (name === 'sound') {
        log(toggleMute() ? 'Sound off.' : 'Sound on.');
      }
      return;
    }
  }
  const x = Math.floor((mx - BOARD_X) / TILE), y = Math.floor((my - BOARD_Y) / TILE);
  if (x >= 0 && y >= 0 && x < COLS && y < ROWS) clickTile(x, y);
});

window.addEventListener('keydown', event => {
  const k = event.key.toLowerCase();
  if (G.phase !== 'battle') {
    if (k === 'enter' || k === ' ') { event.preventDefault(); advanceOverlay(); }
    return;
  }
  const cursor = G.hover || { x: 0, y: 0 };
  if (k === 'arrowleft') hoverUpdate(Math.max(0, cursor.x - 1), cursor.y);
  else if (k === 'arrowright') hoverUpdate(Math.min(COLS - 1, cursor.x + 1), cursor.y);
  else if (k === 'arrowup') hoverUpdate(cursor.x, Math.max(0, cursor.y - 1));
  else if (k === 'arrowdown') hoverUpdate(cursor.x, Math.min(ROWS - 1, cursor.y + 1));
  else if (k === 'enter' || k === ' ') { event.preventDefault(); clickTile(cursor.x, cursor.y); }
  else if (k === 'q') startAbility();
  else if (k === 'w') {
    if (G.active && G.active.side === 'hero' && !G.busy) { log(`${G.active.name} holds position.`); endActivation(); }
  } else if (k === 'd') {
    G.showDanger = !G.showDanger;
    G.danger = G.showDanger ? dangerTiles(G) : null;
  } else if (k === 'm') log(toggleMute() ? 'Sound off.' : 'Sound on.');
  else if (k === 'escape') { G.mode = 'move'; G.selected = G.active; refreshOverlays(); updateHint(); }
  else if (k === 'r') { G.heroState = null; G.kills = 0; loadMap(0, false); startBattle(); }
});

// ------------------------------------------------------------ main loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.frozen) {
    if (G.banner) { G.banner.ttl -= dt; if (G.banner.ttl <= 0) G.banner = null; }
    for (const f of G.floaters) { f.y -= 34 * dt; f.life -= dt; }
    G.floaters = G.floaters.filter(f => f.life > 0);
    for (const p of G.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt;
    }
    G.particles = G.particles.filter(p => p.life > 0);
  }
  drawGame(ctx, G, now / 1000);
  requestAnimationFrame(frame);
}

loadMap(0, false);
G.phase = 'title';
const shot = params.get('shot');
if (shot) {
  applyShot(G, shot, { loadMap, refreshOverlays, updateHint, hoverUpdate, log, banner, floater, burst });
}
requestAnimationFrame(frame);
