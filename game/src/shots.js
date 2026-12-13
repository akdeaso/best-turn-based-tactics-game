// Lowtide Banner — deterministic screenshot states (?shot=cover|danger|boss|victory).
// Each state is a real mid-battle position rendered by the game's own code:
// the cover shows move tiles, a strike forecast and the turn order at once.
import { turnOrder, forecast, dangerTiles } from './engine.js';

function place(G, name, x, y, hp, level) {
  const u = G.units.find(v => v.name === name);
  if (!u) return null;
  u.x = x; u.y = y;
  if (hp != null) u.hp = hp;
  if (level != null) { u.level = level; u.atk += level - 1; u.maxHp += (level - 1) * 3; }
  return u;
}

function activate(G, api, unit) {
  G.queue = turnOrder(G);
  G.qi = G.queue.indexOf(unit.id);
  G.active = unit;
  G.selected = unit;
  G.moved = false; G.acted = false; G.mode = 'move'; G.busy = false;
  api.refreshOverlays();
  api.updateHint();
}

export function applyShot(G, shot, api) {
  G.frozen = true;
  G.phase = 'battle';

  if (shot === 'cover') {
    // Emberwood Crossing, round 2: the tide warns, Wren lines up a shot.
    api.loadMap(1, false);
    G.round = 2; G.kills = 5;
    place(G, 'Ser Kael', 4, 2, 27, 2);
    const wren = place(G, 'Wren', 3, 3, 19, 3);
    place(G, 'Ilsa', 3, 5, 17, 2);
    place(G, 'Noor', 2, 6, 24, 2);
    place(G, 'Fen', 5, 5, 21, 3);
    // Enemy roster on this map: brute, skirm, hexer, husk, skirm, hexer, brute.
    const foes = G.units.filter(u => u.side === 'enemy');
    const spots = [[9, 3, 24], [6, 3, 15], [10, 2, 20], [8, 5, 18], [9, 6, 22], [10, 5, 13], [9, 1, 30]];
    foes.forEach((e, i) => { e.x = spots[i][0]; e.y = spots[i][1]; e.hp = spots[i][2]; });
    G.log = [
      'Fen slips across the tideflat.',
      'The tide warns: flats flood next round.',
      'Ser Kael holds the crossing.',
      'Wren draws on the Reef Skirmisher.',
    ];
    activate(G, api, wren);
    api.hoverUpdate(6, 3); // forecast: Wren -> skirmisher
    G.path = [{ x: 3, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 4 }];
    G.footer = 'Blue: move 5 · Red: in bow range 2–3 · Amber sand floods next round';
  } else if (shot === 'danger') {
    // The Shallows, round 3: the tide is in and the danger zone is lit.
    api.loadMap(0, false);
    G.round = 3; G.kills = 2;
    const kael = place(G, 'Ser Kael', 3, 3, 29, 2);
    place(G, 'Wren', 1, 5, 22, 2);
    place(G, 'Ilsa', 2, 6, 15, 1);
    place(G, 'Noor', 3, 6, 24, 2);
    place(G, 'Fen', 6, 6, 18, 2);
    const foes = G.units.filter(u => u.side === 'enemy');
    const spots = [[7, 3, 26], [6, 4, 22], [8, 6, 12], [9, 2, 20], [8, 5, 17]];
    foes.forEach((e, i) => { e.x = spots[i][0]; e.y = spots[i][1]; e.hp = spots[i][2]; });
    G.log = [
      'THE TIDE TURNS — the flats flood!',
      'The flood catches a Tide Husk (-4 HP).',
      'Noor mends Ilsa (+12 HP).',
      'Ser Kael checks the danger zone.',
    ];
    G.showDanger = true;
    activate(G, api, kael);
    G.danger = dangerTiles(G);
    api.hoverUpdate(7, 3);
    G.forecast = null;
    G.hintTitle = 'DANGER ZONE (D)';
    G.hint = 'Every dotted tile is somewhere an enemy can strike next activation. Blue is still Ser Kael\u2019s move — pick ground the flood and the foe cannot both reach.';
    G.footer = 'Flooded tideflats are deep water · D toggles the danger zone';
  } else if (shot === 'boss') {
    // The Drowned Throne: Ilsa's Ember Nova over the Warden's guard.
    api.loadMap(2, false);
    G.round = 5; G.kills = 17;
    place(G, 'Ser Kael', 4, 5, 24, 4);
    place(G, 'Wren', 2, 5, 16, 3);
    const ilsa = place(G, 'Ilsa', 5, 6, 18, 4);
    place(G, 'Noor', 6, 6, 21, 3);
    place(G, 'Fen', 7, 5, 19, 4);
    const foes = G.units.filter(u => u.side === 'enemy');
    const spots = [[5, 2, 38], [2, 2, 14], [8, 2, 20], [4, 3, 22], [6, 3, 26], [1, 4, 15], [9, 4, 22], [5, 4, 9]];
    foes.forEach((e, i) => { e.x = spots[i][0]; e.y = spots[i][1]; e.hp = spots[i][2]; });
    G.log = [
      'The Drowned Warden rises from the throne.',
      'Fen crits the Tide Husk for 14!',
      'The tide warns over the throne room.',
      'Ilsa gathers embers — Ember Nova ready.',
    ];
    activate(G, api, ilsa);
    G.mode = 'ability';
    G.abilityTiles = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      G.abilityTiles.push({ x: 5 + dx, y: 3 + dy });
    }
    G.hover = { x: 5, y: 3 };
    const warden = foes[0];
    G.forecast = { attacker: ilsa, target: warden, label: 'EMBER NOVA — 3×3 BLAST',
      f: forecast(G, ilsa, warden, { mult: 0.8, noCounter: true }) };
    api.updateHint();
    G.footer = 'Ember Nova blasts a 3×3 area · the Warden counters at range 1–2';
  } else if (shot === 'victory') {
    api.loadMap(2, false);
    G.round = 9; G.kills = 20;
    place(G, 'Ser Kael', 4, 3, 21, 4);
    place(G, 'Wren', 3, 4, 14, 4);
    place(G, 'Ilsa', 5, 5, 12, 4);
    place(G, 'Noor', 6, 5, 19, 3);
    place(G, 'Fen', 7, 4, 16, 4);
    for (const e of G.units) if (e.side === 'enemy') e.hp = 0;
    G.queue = turnOrder(G);
    G.phase = 'campaign';
    G.banner = null;
    G.log = ['The Drowned Warden sinks.', 'The banner stands dry.'];
  } else {
    G.phase = 'title';
    G.frozen = false;
  }
}
