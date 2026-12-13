// Lowtide Banner — tactics engine: pathfinding, combat forecasts, the turning
// tide, and the enemy commander's scoring. Pure logic; rendering lives elsewhere.
import { COLS, ROWS, TERRAIN, CLASSES } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function terrainAt(G, x, y) { return TERRAIN[G.rows[y][x]]; }

// The tide turns on a three-round cycle: 0 low water, 1 the warning, 2 the flood.
export function tidePhase(G) { return (G.round - 1) % 3; }
export function isFlooded(G, x, y) {
  return G.rows[y][x] === 't' && tidePhase(G) === 2;
}

export function unitAt(G, x, y) {
  return G.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Enemies block the path; allies may be passed
// through but not stopped on. Flooded tideflats are deep water.
export function reachableTiles(G, unit) {
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = terrainAt(G, x, y);
      if (t.blocked || isFlooded(G, x, y)) continue;
      const occ = unitAt(G, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.move;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  // Tiles the unit may actually stop on.
  const stops = new Map();
  for (const [k, v] of best) {
    const occ = unitAt(G, v.x, v.y);
    if (!occ || occ === unit) stops.set(k, v);
  }
  return { all: best, stops };
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) {
    const node = reach.all.get(k);
    if (!node) return path.reverse();
    path.push({ x: node.x, y: node.y });
    k = node.from;
  }
  return path.reverse();
}

// Effective attack range: high ground stretches a ranged weapon by one tile.
export function rangeOf(G, unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = terrainAt(G, unit.x, unit.y).high && hi > 1 ? 1 : 0;
  return [lo, hi + bonus];
}

export function canHit(G, attacker, target) {
  const [lo, hi] = rangeOf(G, attacker);
  const d = dist(attacker, target);
  return d >= lo && d <= hi;
}

// Every tile a unit could strike from where it stands (for range overlays).
export function strikeTiles(G, unit) {
  const [lo, hi] = rangeOf(G, unit);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}

// Combat forecast: damage, hit chance, crit chance and the counterattack.
// Cover subtracts hit chance; high ground adds it; a much faster unit crits.
export function forecast(G, attacker, target, opts = {}) {
  const aCls = CLASSES[attacker.cls];
  const cover = opts.ignoreCover ? 0 : terrainAt(G, target.x, target.y).cover;
  const highBonus = terrainAt(G, attacker.x, attacker.y).high ? 15 : 0;
  const dmg = Math.max(1, Math.round((attacker.atk - target.def) * (opts.mult || 1)));
  const hit = opts.sure ? 100 : Math.max(35, Math.min(100, 88 + highBonus - cover));
  const crit = Math.max(0, (aCls.spd - CLASSES[target.cls].spd - 2) * 6);
  let counter = null;
  if (!opts.noCounter && target.hp > dmg && canHit(G, target, attacker)) {
    counter = {
      dmg: Math.max(1, Math.round((target.atk - attacker.def) * 0.7)),
      hit: Math.max(35, Math.min(100, 82 - terrainAt(G, attacker.x, attacker.y).cover)),
    };
  }
  return { dmg, hit, crit, counter, kills: dmg >= target.hp };
}

// Enemy commander: score every (destination, target) pair and take the best.
// Rewards kills and damage, prefers soft targets and cover, fears the flood.
export function planEnemyActivation(G, unit) {
  const reach = reachableTiles(G, unit);
  const heroes = G.units.filter(u => u.side === 'hero' && u.hp > 0);
  let best = null;
  for (const dest of reach.stops.values()) {
    const ghost = { ...unit, x: dest.x, y: dest.y };
    const cover = terrainAt(G, dest.x, dest.y).cover;
    const floodRisk = G.rows[dest.y][dest.x] === 't' && tidePhase(G) === 1 ? 26 : 0;
    const nearest = Math.min(...heroes.map(h => dist(ghost, h)));
    let score = cover * 0.35 - floodRisk - nearest * 2.2 - dest.cost * 0.4;
    let target = null;
    for (const h of heroes) {
      if (!canHit(G, ghost, h)) continue;
      const f = forecast(G, ghost, h);
      let s = f.dmg * (f.hit / 100) * 4 + (f.kills ? 90 : 0)
        + (h.cls === 'cleric' ? 14 : 0) + (h.hp <= 10 ? 18 : 0)
        - (f.counter ? f.counter.dmg * 1.6 : 0);
      if (!target || s > target.score) target = { unit: h, score: s };
    }
    if (target) score += target.score;
    if (!best || score > best.score) best = { dest, target: target ? target.unit : null, score, reach };
  }
  return best;
}

// Tiles any enemy could strike next activation (the danger overlay, key D).
export function dangerTiles(G) {
  const danger = new Set();
  for (const e of G.units) {
    if (e.side !== 'enemy' || e.hp <= 0) continue;
    const reach = reachableTiles(G, e);
    const [, hi] = CLASSES[e.cls].range;
    for (const dest of reach.stops.values()) {
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (Math.abs(x - dest.x) + Math.abs(y - dest.y) <= hi) danger.add(key(x, y));
      }
    }
  }
  return danger;
}

export function turnOrder(G) {
  return G.units
    .filter(u => u.hp > 0)
    .sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd
      || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1))
    .map(u => u.id);
}
