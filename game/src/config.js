// Lowtide Banner — static game data: terrain, unit classes and the three campaign maps.
// Every name, class and map here is original to this entry.

export const COLS = 11;
export const ROWS = 8;
export const TILE = 76;
export const BOARD_X = 24;
export const BOARD_Y = 104;

// Terrain legend for the map strings below.
//   . shore grass   f emberwood (cover)   h high ground   w deep water (blocked)
//   b plank bridge  s tide shrine (heals) r black rock (blocked)
//   t tideflat: dry, then warned, then flooded by the turning tide
export const TERRAIN = {
  '.': { name: 'Shore grass', move: 1, cover: 0 },
  'f': { name: 'Emberwood', move: 2, cover: 20 },
  'h': { name: 'High ground', move: 2, cover: 10, high: true },
  'w': { name: 'Deep water', move: 99, cover: 0, blocked: true },
  'b': { name: 'Plank bridge', move: 1, cover: 0 },
  's': { name: 'Tide shrine', move: 1, cover: 10, shrine: true },
  'r': { name: 'Black rock', move: 99, cover: 0, blocked: true },
  't': { name: 'Tideflat', move: 1, cover: 0, tide: true },
};

// Unit classes. range is [min, max] in Manhattan tiles; spd decides the turn order.
export const CLASSES = {
  knight: { label: 'Banner Knight', glyph: 'K', hp: 32, atk: 10, def: 4, move: 4, range: [1, 1], spd: 5,
            weapon: 'sword', cloak: '#1f6f8b', trim: '#e9c987',
            ability: { name: 'Banner Cleave', cd: 3, kind: 'cleave',
              text: 'Strike every adjacent enemy for 70% damage.' } },
  archer: { label: 'Reed Archer', glyph: 'A', hp: 22, atk: 9, def: 1, move: 5, range: [2, 3], spd: 8,
            weapon: 'bow', cloak: '#2e7d4f', trim: '#f2e3b3',
            ability: { name: 'Piercing Reed', cd: 3, kind: 'pierce',
              text: 'A shot that ignores cover and never misses.' } },
  mage:   { label: 'Ember Mage', glyph: 'M', hp: 20, atk: 12, def: 0, move: 4, range: [1, 2], spd: 6,
            weapon: 'staff', cloak: '#7a3b8f', trim: '#ffb35c',
            ability: { name: 'Ember Nova', cd: 3, kind: 'nova',
              text: 'Blast a 3x3 area at range 3 for 80% damage.' } },
  cleric: { label: 'Tide Cleric', glyph: 'C', hp: 24, atk: 7, def: 2, move: 4, range: [1, 2], spd: 7,
            weapon: 'bell', cloak: '#e8e3d5', trim: '#2a9d8f',
            ability: { name: 'Returning Tide', cd: 2, kind: 'mend',
              text: 'Heal an ally within 3 tiles for 12 HP.' } },
  scout:  { label: 'Fen Scout', glyph: 'S', hp: 24, atk: 9, def: 2, move: 6, range: [1, 1], spd: 10,
            weapon: 'daggers', cloak: '#31517d', trim: '#9fd8e8',
            ability: { name: 'Undertow Step', cd: 3, kind: 'step',
              text: 'Strike, then move again as the tide pulls you back.' } },
  brute:  { label: 'Salt Brute', glyph: 'B', hp: 30, atk: 11, def: 3, move: 4, range: [1, 1], spd: 4,
            weapon: 'club', cloak: '#8c3b34', trim: '#d8c9a3' },
  skirm:  { label: 'Reef Skirmisher', glyph: 'R', hp: 22, atk: 9, def: 1, move: 6, range: [1, 1], spd: 9,
            weapon: 'spear', cloak: '#a34a2e', trim: '#f0d9a8' },
  hexer:  { label: 'Drowned Hexer', glyph: 'H', hp: 20, atk: 11, def: 0, move: 4, range: [2, 3], spd: 6,
            weapon: 'orb', cloak: '#4a2b5c', trim: '#7fe0c3' },
  husk:   { label: 'Tide Husk', glyph: 'U', hp: 18, atk: 8, def: 1, move: 5, range: [1, 1], spd: 7,
            weapon: 'claws', cloak: '#54655a', trim: '#cfe8d8' },
  warden: { label: 'The Drowned Warden', glyph: 'W', hp: 52, atk: 14, def: 5, move: 4, range: [1, 2], spd: 6,
            weapon: 'trident', cloak: '#26355e', trim: '#e9c987', boss: true },
};

export const HEROES = [
  { cls: 'knight', name: 'Ser Kael' },
  { cls: 'archer', name: 'Wren' },
  { cls: 'mage', name: 'Ilsa' },
  { cls: 'cleric', name: 'Noor' },
  { cls: 'scout', name: 'Fen' },
];

// Three maps that end: rout the enemy force, then the banner moves on.
// The tide floods every tideflat (t) on every third round.
export const MAPS = [
  {
    name: 'I · The Shallows',
    objective: 'Rout the salt-raiders. Mind the tideflats when the tide turns.',
    rows: [
      '..f....f...',
      '.f...tt..h.',
      '....tt..f..',
      '..h.ttt....',
      '....bbbww..',
      '.f..tt..ww.',
      '....tt..s..',
      '..s....f...',
    ],
    heroes: [[1, 6], [0, 5], [1, 7], [2, 6], [0, 7]],
    enemies: [
      ['brute', 8, 2], ['skirm', 7, 4], ['husk', 9, 5],
      ['hexer', 10, 1], ['skirm', 8, 6],
    ],
  },
  {
    name: 'II · Emberwood Crossing',
    objective: 'Hold the bridge, break the hexers, and keep the banner dry.',
    rows: [
      '.ff...ww.f.',
      '.f.h..ww...',
      '....ttbb.h.',
      '..f.tt.wwf.',
      '.h..tt.ww..',
      '....ttbb.f.',
      '.f...tt..h.',
      '..s..tt..s.',
    ],
    heroes: [[1, 6], [0, 4], [1, 7], [2, 7], [0, 6]],
    enemies: [
      ['brute', 8, 3], ['skirm', 7, 2], ['hexer', 10, 2], ['husk', 8, 5],
      ['skirm', 9, 6], ['hexer', 10, 5], ['brute', 9, 1],
    ],
  },
  {
    name: 'III · The Drowned Throne',
    objective: 'Defeat the Drowned Warden before the tide takes the throne room.',
    rows: [
      '..f..s..f..',
      '.h..ttt..h.',
      '....ttt....',
      '.f.ttttt.f.',
      '....ttt....',
      '..r..t..r..',
      '.f...s...f.',
      '....h.h....',
    ],
    heroes: [[4, 7], [2, 6], [8, 6], [5, 7], [6, 7]],
    enemies: [
      ['warden', 5, 1], ['hexer', 2, 1], ['hexer', 8, 1], ['brute', 4, 3],
      ['brute', 6, 3], ['skirm', 1, 4], ['skirm', 9, 4], ['husk', 5, 4],
    ],
  },
];
