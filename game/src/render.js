// Lowtide Banner — all drawing: the tide-washed battlefield, cloaked unit
// sprites, move/strike overlays, the turn-order ribbon and the command panel.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, CLASSES, TERRAIN } from './config.js';
import { key, tidePhase, isFlooded } from './engine.js';

export const PANEL_X = 884;
export const BUTTONS = {
  ability: { x: PANEL_X + 20, y: 382, w: 332, h: 42, label: 'Ability' },
  wait:    { x: PANEL_X + 20, y: 684, w: 104, h: 44, label: 'Wait  (W)' },
  danger:  { x: PANEL_X + 134, y: 684, w: 104, h: 44, label: 'Danger (D)' },
  sound:   { x: PANEL_X + 248, y: 684, w: 104, h: 44, label: 'Sound (M)' },
};

const INK = '#f4ead2';
const GOLD = '#e9c987';
const TEAL = '#39c2a5';
const RED = '#ff6b5e';

function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, size, color = INK, align = 'left', font = 'Georgia, serif', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
const sans = 'system-ui, sans-serif';

export function tileCenter(x, y) {
  return [BOARD_X + x * TILE + TILE / 2, BOARD_Y + y * TILE + TILE / 2];
}

// ---------------------------------------------------------------- terrain
function drawTile(ctx, G, x, y, t) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const kind = G.rows[y][x];
  const checker = (x + y) % 2 === 0;
  const bases = {
    '.': checker ? '#3d6b4f' : '#37634a', 'f': checker ? '#2c5741' : '#28503c',
    'h': checker ? '#7d7a52' : '#74714c', 'w': '#17456b', 'b': '#17456b',
    's': checker ? '#4a6b63' : '#436259', 'r': checker ? '#4c4f57' : '#45484f',
    't': checker ? '#8a7a55' : '#81704f',
  };
  ctx.fillStyle = bases[kind];
  ctx.fillRect(px, py, TILE, TILE);

  if (kind === '.' || kind === 'f' || kind === 's') {
    ctx.strokeStyle = 'rgba(190,230,170,0.35)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + hash(x, y, i) * 60, gy = py + 12 + hash(y, x, i + 9) * 56;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 7);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 8); ctx.stroke();
    }
  }
  if (kind === 'f') {
    for (const [ox, oy, s] of [[22, 30, 1], [50, 24, 0.8], [38, 52, 1.1]]) {
      ctx.fillStyle = '#5a4030'; ctx.fillRect(px + ox - 2, py + oy + 10 * s, 5, 10 * s);
      for (let i = 0; i < 3; i++) {
        const w = (26 - i * 6) * s, yy = py + oy + 12 * s - i * 11 * s;
        ctx.fillStyle = ['#173d2a', '#1e4d34', '#276544'][i];
        ctx.beginPath();
        ctx.moveTo(px + ox - w / 2, yy); ctx.lineTo(px + ox + w / 2, yy);
        ctx.lineTo(px + ox, yy - 20 * s); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,170,90,0.85)';
      ctx.beginPath(); ctx.arc(px + ox + 6 * s, py + oy - 2 * s, 2.2, 0, 7); ctx.fill();
    }
  }
  if (kind === 'h') {
    ctx.strokeStyle = 'rgba(240,230,190,0.55)'; ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 14 + i * 9, py + 52 - i * 12);
      ctx.lineTo(px + 38, py + 30 - i * 12);
      ctx.lineTo(px + 62 - i * 9, py + 52 - i * 12);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,244,200,0.9)';
    ctx.beginPath(); ctx.arc(px + 38, py + 16, 3, 0, 7); ctx.fill();
  }
  if (kind === 'w' || kind === 'b') {
    ctx.strokeStyle = 'rgba(150,220,255,0.5)'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const wy = py + 18 + i * 20, off = Math.sin(t * 1.6 + x + i * 2) * 5;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 8) {
        const yy = wy + Math.sin((wx + off * 4) / 11) * 2.6;
        wx === 0 ? ctx.moveTo(px + wx, yy) : ctx.lineTo(px + wx, yy);
      }
      ctx.stroke();
    }
  }
  if (kind === 'b') {
    ctx.fillStyle = '#8a6544'; ctx.fillRect(px, py + 14, TILE, TILE - 28);
    ctx.fillStyle = '#a37a52';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 3 + i * 15, py + 16, 11, TILE - 32);
    ctx.fillStyle = '#6d4e33';
    ctx.fillRect(px, py + 12, TILE, 5); ctx.fillRect(px, py + TILE - 17, TILE, 5);
  }
  if (kind === 's') {
    const glow = 0.55 + Math.sin(t * 2.4 + x) * 0.2;
    ctx.strokeStyle = `rgba(110,240,215,${glow})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px + 38, py + 40, 21, 0, 7); ctx.stroke();
    ctx.fillStyle = '#cfd8ce';
    for (const [ox, oy] of [[14, 18], [58, 18], [14, 54], [58, 54]]) {
      ctx.fillRect(px + ox, py + oy, 7, 16);
      ctx.fillRect(px + ox - 2, py + oy - 4, 11, 5);
    }
    text(ctx, '✦', px + 38, py + 40, 22, '#aef2e2', 'center');
  }
  if (kind === 'r') {
    for (const [ox, oy, s] of [[24, 48, 1], [50, 40, 0.75], [38, 58, 0.6]]) {
      ctx.fillStyle = '#33363d';
      ctx.beginPath();
      ctx.moveTo(px + ox - 17 * s, py + oy); ctx.lineTo(px + ox - 8 * s, py + oy - 26 * s);
      ctx.lineTo(px + ox + 6 * s, py + oy - 32 * s); ctx.lineTo(px + ox + 18 * s, py + oy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5d626d';
      ctx.beginPath();
      ctx.moveTo(px + ox - 8 * s, py + oy - 26 * s); ctx.lineTo(px + ox + 6 * s, py + oy - 32 * s);
      ctx.lineTo(px + ox + 4 * s, py + oy - 6 * s); ctx.lineTo(px + ox - 5 * s, py + oy - 6 * s);
      ctx.closePath(); ctx.fill();
    }
  }
  if (kind === 't') {
    ctx.strokeStyle = 'rgba(240,225,180,0.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + 14 + i * 24, py + 58, 11, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    if (tidePhase(G) === 1) {
      ctx.fillStyle = 'rgba(255,176,66,0.30)'; ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(255,196,90,0.9)'; ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]); ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6); ctx.setLineDash([]);
      text(ctx, '≈', px + 62, py + 15, 22, '#ffd98a', 'center');
    }
    if (isFlooded(G, x, y)) {
      ctx.fillStyle = 'rgba(23,90,140,0.82)'; ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(190,240,255,0.85)'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 2; i++) {
        const wy = py + 24 + i * 26, off = Math.sin(t * 2.2 + x * 2 + i) * 6;
        ctx.beginPath();
        for (let wx = 0; wx <= TILE; wx += 8) {
          const yy = wy + Math.sin((wx + off * 4) / 10) * 3;
          wx === 0 ? ctx.moveTo(px + wx, yy) : ctx.lineTo(px + wx, yy);
        }
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = 'rgba(6,24,20,0.45)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---------------------------------------------------------------- units
export function drawUnitSprite(ctx, u, cx, cy, scale = 1, t = 0) {
  const c = CLASSES[u.cls];
  const boss = !!c.boss;
  const s = scale * (boss ? 1.22 : 1);
  const bob = Math.sin(t * 2.2 + u.id * 1.7) * 1.6 * scale;
  cy += bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  // shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 27, 21, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? TEAL : RED; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 27, 22, 7.5, 0, 0, 7); ctx.stroke();
  // cloak
  const grad = ctx.createLinearGradient(0, -26, 0, 28);
  grad.addColorStop(0, c.cloak); grad.addColorStop(1, '#101820');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-8, -14); ctx.quadraticCurveTo(-19, 8, -16, 27);
  ctx.quadraticCurveTo(0, 21, 16, 27); ctx.quadraticCurveTo(19, 8, 8, -14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = c.trim; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -13); ctx.quadraticCurveTo(0, -7, 8, -13); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 24); ctx.stroke();
  // belt + emblem
  ctx.fillStyle = '#2b2118'; ctx.fillRect(-11, 8, 22, 5);
  ctx.fillStyle = c.trim; ctx.fillRect(-3, 8, 6, 5);
  // head / hood / horns
  if (u.side === 'enemy') {
    ctx.strokeStyle = '#e8ddc4'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-8, -24); ctx.quadraticCurveTo(-17, -30, -15, -38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -24); ctx.quadraticCurveTo(17, -30, 15, -38); ctx.stroke();
  }
  ctx.fillStyle = u.side === 'hero' ? '#eec39a' : '#b9c4a8';
  ctx.beginPath(); ctx.arc(0, -20, 9.5, 0, 7); ctx.fill();
  ctx.fillStyle = c.cloak;
  ctx.beginPath(); ctx.arc(0, -23, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-10.5, -24, 4, 12); ctx.fillRect(6.5, -24, 4, 12);
  ctx.fillStyle = '#1c242c';
  ctx.beginPath(); ctx.arc(-3.4, -19, 1.5, 0, 7); ctx.arc(3.4, -19, 1.5, 0, 7); ctx.fill();
  if (boss) {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(-9, -29); ctx.lineTo(-6, -38); ctx.lineTo(-2, -30); ctx.lineTo(2, -39);
    ctx.lineTo(6, -30); ctx.lineTo(9, -38); ctx.lineTo(9, -27); ctx.lineTo(-9, -27);
    ctx.closePath(); ctx.fill();
  }
  // weapon, by class
  ctx.lineCap = 'round';
  const steel = '#dfe7ee', wood = '#7a5a38';
  if (c.weapon === 'sword' || c.weapon === 'daggers') {
    ctx.strokeStyle = steel; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(13, 6); ctx.lineTo(27, -18); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(9, 2); ctx.lineTo(17, 10); ctx.stroke();
    if (c.weapon === 'daggers') {
      ctx.strokeStyle = steel; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-13, 8); ctx.lineTo(-24, -8); ctx.stroke();
    } else {
      // the banner itself, on the knight's back
      ctx.strokeStyle = wood; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-13, 24); ctx.lineTo(-13, -38); ctx.stroke();
      ctx.fillStyle = TEAL;
      ctx.beginPath(); ctx.moveTo(-13, -38); ctx.lineTo(6, -32); ctx.lineTo(-13, -25); ctx.closePath(); ctx.fill();
      text(ctx, '≈', -6, -31.5, 13, '#eafff8', 'center');
      ctx.fillStyle = '#274b63'; rr(ctx, -24, -2, 13, 20, 4); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; rr(ctx, -24, -2, 13, 20, 4); ctx.stroke();
    }
  } else if (c.weapon === 'bow') {
    ctx.strokeStyle = wood; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(14, -4, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(20, -22); ctx.lineTo(20, 14); ctx.stroke();
    ctx.strokeStyle = steel; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(30, -4); ctx.stroke();
  } else if (c.weapon === 'staff' || c.weapon === 'bell' || c.weapon === 'orb') {
    ctx.strokeStyle = wood; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(15, 24); ctx.lineTo(19, -26); ctx.stroke();
    const glow = c.weapon === 'staff' ? '#ffb35c' : c.weapon === 'bell' ? '#ffe9a8' : '#7fe0c3';
    ctx.fillStyle = glow;
    ctx.shadowColor = glow; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(19, -30, c.weapon === 'bell' ? 6 : 7, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  } else if (c.weapon === 'spear' || c.weapon === 'trident') {
    ctx.strokeStyle = wood; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(14, 26); ctx.lineTo(20, -30); ctx.stroke();
    ctx.strokeStyle = steel; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(20, -30); ctx.lineTo(20, -42); ctx.stroke();
    if (c.weapon === 'trident') {
      ctx.beginPath(); ctx.moveTo(13, -28); ctx.lineTo(13, -39);
      ctx.moveTo(27, -28); ctx.lineTo(27, -39); ctx.stroke();
    }
  } else if (c.weapon === 'club') {
    ctx.strokeStyle = '#6d4e33'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(13, 8); ctx.lineTo(26, -16); ctx.stroke();
    ctx.fillStyle = '#8a6544'; ctx.beginPath(); ctx.arc(27, -19, 8, 0, 7); ctx.fill();
  } else if (c.weapon === 'claws') {
    ctx.strokeStyle = '#e8f2e4'; ctx.lineWidth = 2.6;
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(sx * 13, 4 + i * 4);
      ctx.lineTo(sx * (23 + i * 2), -2 + i * 5); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, G, u, t) {
  const [cx, cy] = tileCenter(u.x, u.y);
  const px = cx + (u.ox || 0), py = cy + (u.oy || 0);
  const done = G.queue && G.queue.indexOf(u.id) < G.qi && u.side === 'hero';
  drawUnitSprite(ctx, u, px, py - 4, 1, G.frozen ? 0.6 : t);
  if (done) {
    ctx.fillStyle = 'rgba(8,18,24,0.45)';
    ctx.beginPath(); ctx.arc(px, py - 4, 30, 0, 7); ctx.fill();
    text(ctx, '✓', px, py - 34, 17, '#bfe8d8', 'center', sans);
  }
  // HP bar + number
  const w = 52, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(5,14,18,0.8)'; rr(ctx, px - w / 2, py + 27, w, 9, 4); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? '#ffb35c' : '#ff5e4d';
  if (frac > 0) { rr(ctx, px - w / 2 + 1, py + 28, (w - 2) * frac, 7, 3); ctx.fill(); }
  text(ctx, `${u.hp}`, px, py + 31.5, 10, '#ffffff', 'center', sans);
  // class glyph badge
  ctx.fillStyle = u.side === 'hero' ? '#14532d' : '#5c1f1a';
  ctx.beginPath(); ctx.arc(px - 27, py - 30, 10, 0, 7); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, CLASSES[u.cls].glyph, px - 27, py - 29.5, 12, '#fff6dd', 'center', sans);
  if (u.level > 1) text(ctx, 'Lv' + u.level, px + 30, py - 30, 11, GOLD, 'center', sans);
}

// ---------------------------------------------------------------- panels
function drawTopBar(ctx, G, t) {
  ctx.fillStyle = 'rgba(8,26,34,0.92)'; ctx.fillRect(0, 0, 1280, 92);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 92, 1280, 2);
  text(ctx, 'LOWTIDE BANNER', 24, 30, 24, GOLD, 'left');
  text(ctx, G.mapName, 24, 60, 16, '#bfe3d8', 'left', sans, 'normal');
  // round + tide pill
  const phase = tidePhase(G);
  const tideLabel = ['Tide: low water', 'Tide: RISING next round', 'Tide: FLOODED'][phase];
  const tideColor = ['#2a9d8f', '#e08a2e', '#2e7fc2'][phase];
  rr(ctx, 272, 14, 188, 30, 15); ctx.fillStyle = tideColor; ctx.fill();
  text(ctx, '≈ ' + tideLabel, 366, 29.5, 14.5, '#ffffff', 'center', sans);
  text(ctx, `Round ${G.round}   ·   Enemies left ${G.units.filter(u => u.side === 'enemy' && u.hp > 0).length}`,
    366, 64, 15, INK, 'center', sans, 'normal');
  // turn order ribbon
  text(ctx, 'TURN ORDER', 468, 20, 12, '#9fc6ba', 'left', sans);
  const ids = G.queue || [];
  const chipW = Math.min(62, 780 / Math.max(1, ids.length));
  ids.forEach((id, i) => {
    const u = G.units.find(v => v.id === id);
    if (!u) return;
    const x = 468 + i * chipW, y = 30;
    const active = i === G.qi, done = i < G.qi;
    ctx.fillStyle = active ? 'rgba(233,201,135,0.28)' : 'rgba(255,255,255,0.06)';
    rr(ctx, x + 2, y, chipW - 5, 54, 8); ctx.fill();
    ctx.strokeStyle = active ? GOLD : u.side === 'hero' ? 'rgba(57,194,165,0.7)' : 'rgba(255,107,94,0.7)';
    ctx.lineWidth = active ? 3 : 1.6; rr(ctx, x + 2, y, chipW - 5, 54, 8); ctx.stroke();
    ctx.save();
    if (done || u.hp <= 0) ctx.globalAlpha = 0.38;
    drawUnitSprite(ctx, u, x + chipW / 2, y + 24, 0.52, G.frozen ? 0.6 : t);
    ctx.restore();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x + 7, y + 45, chipW - 15, 5);
    ctx.fillStyle = u.side === 'hero' ? TEAL : RED;
    ctx.fillRect(x + 7, y + 45, (chipW - 15) * frac, 5);
    if (u.hp <= 0) text(ctx, '✕', x + chipW / 2, y + 24, 22, RED, 'center', sans);
    if (active) text(ctx, '▼', x + chipW / 2, y - 7, 13, GOLD, 'center', sans);
  });
}

function wrap(ctx, s, x, y, maxW, size, color, lh = 19) {
  ctx.font = `normal ${size}px ${sans}`;
  const words = s.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color, 'left', sans, 'normal');
      line = ''; yy += lh;
    }
    line += w + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color, 'left', sans, 'normal');
  return yy;
}

function drawPanel(ctx, G, t) {
  const x = PANEL_X, w = 372;
  ctx.fillStyle = 'rgba(9,30,40,0.94)'; rr(ctx, x, 104, w, 684, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(233,201,135,0.45)'; ctx.lineWidth = 1.6; rr(ctx, x, 104, w, 684, 12); ctx.stroke();

  text(ctx, 'OBJECTIVE', x + 20, 126, 13, GOLD, 'left', sans);
  wrap(ctx, G.objective, x + 20, 148, w - 40, 15.5, INK);

  const u = G.selected;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.moveTo(x + 20, 190); ctx.lineTo(x + w - 20, 190); ctx.stroke();
  if (u) {
    const c = CLASSES[u.cls];
    // portrait medallion
    ctx.fillStyle = u.side === 'hero' ? '#123c33' : '#3d1d22';
    ctx.beginPath(); ctx.arc(x + 58, 248, 44, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? TEAL : RED; ctx.lineWidth = 2.6; ctx.stroke();
    drawUnitSprite(ctx, u, x + 58, 252, 1.05, G.frozen ? 0.6 : t);
    text(ctx, u.name, x + 116, 222, 24, INK, 'left');
    text(ctx, `${c.label} · Lv ${u.level}`, x + 116, 248, 15, '#bfe3d8', 'left', sans, 'normal');
    const terrain = TERRAIN[G.rows[u.y][u.x]];
    text(ctx, `On: ${terrain.name}${terrain.cover ? `  (cover ${terrain.cover})` : ''}`,
      x + 116, 272, 14, '#9fc6ba', 'left', sans, 'normal');
    // HP bar
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 20, 302, w - 40, 18, 8); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? '#ffb35c' : '#ff5e4d';
    if (frac > 0) { rr(ctx, x + 21, 303, (w - 42) * frac, 16, 7); ctx.fill(); }
    text(ctx, `HP ${u.hp} / ${u.maxHp}`, x + w / 2, 311.5, 14, '#ffffff', 'center', sans);
    // stat chips
    const stats = [['ATK', u.atk], ['DEF', u.def], ['MOV', u.move],
                   ['RNG', c.range[0] === c.range[1] ? c.range[0] : c.range.join('–')], ['SPD', c.spd]];
    stats.forEach(([label, v], i) => {
      const sx = x + 20 + i * 68;
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(ctx, sx, 330, 62, 40, 8); ctx.fill();
      text(ctx, label, sx + 31, 342, 11, '#9fc6ba', 'center', sans);
      text(ctx, String(v), sx + 31, 359, 18, INK, 'center', sans);
    });
    // ability button
    const b = BUTTONS.ability;
    const ready = u.side === 'hero' && u.cd <= 0 && G.active === u && !G.acted;
    ctx.fillStyle = G.mode === 'ability' ? '#b7791f' : ready ? '#1f6f8b' : 'rgba(255,255,255,0.08)';
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = ready || G.mode === 'ability' ? GOLD : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.8; rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.stroke();
    const ab = c.ability;
    text(ctx, ab ? `✦ ${ab.name}${u.cd > 0 ? `  ·  ready in ${u.cd}` : '  (Q)'}` : 'No special ability',
      b.x + b.w / 2, b.y + 21.5, 17, ready || G.mode === 'ability' ? '#ffffff' : '#8fa8a0', 'center', sans);
  }

  // forecast / hint box
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; rr(ctx, x + 20, 438, w - 40, 112, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; rr(ctx, x + 20, 438, w - 40, 112, 10); ctx.stroke();
  if (G.forecast) {
    const { attacker, target, f, label } = G.forecast;
    text(ctx, label || 'COMBAT FORECAST', x + 36, 458, 12.5, GOLD, 'left', sans);
    text(ctx, `${attacker.name} → ${target.name}`, x + 36, 482, 18, INK, 'left');
    text(ctx, `${f.dmg} damage · ${f.hit}% hit${f.crit ? ` · ${f.crit}% crit` : ''}${f.kills ? ' · LETHAL' : ''}`,
      x + 36, 508, 17, f.kills ? '#ffd166' : '#bfe3d8', 'left', sans);
    text(ctx, f.counter ? `Counter: ${f.counter.dmg} damage · ${f.counter.hit}% hit` : 'No counterattack',
      x + 36, 532, 15, f.counter ? '#ffb3a8' : '#9fc6ba', 'left', sans, 'normal');
  } else {
    text(ctx, G.hintTitle || 'YOUR MOVE', x + 36, 458, 12.5, GOLD, 'left', sans);
    wrap(ctx, G.hint || '', x + 36, 484, w - 72, 15.5, INK, 21);
  }

  // battle log
  text(ctx, 'BATTLE LOG', x + 20, 572, 12.5, GOLD, 'left', sans);
  (G.log || []).slice(-4).forEach((line, i) => {
    text(ctx, '· ' + line, x + 20, 596 + i * 21, 14.5, i === 3 ? INK : '#a9c4ba', 'left', sans, 'normal');
  });

  for (const name of ['wait', 'danger', 'sound']) {
    const b = BUTTONS[name];
    const on = name === 'danger' && G.showDanger;
    ctx.fillStyle = on ? '#8c3b34' : 'rgba(255,255,255,0.09)';
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(233,201,135,0.5)'; ctx.lineWidth = 1.4; rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + 22.5, 15, INK, 'center', sans);
  }
  text(ctx, 'Click tiles & units · Arrow keys move cursor · Enter confirm', x + w / 2, 752, 13.5, '#9fc6ba', 'center', sans, 'normal');
  text(ctx, 'Q ability · W wait · D danger · Esc cancel · R restart', x + w / 2, 774, 13.5, '#9fc6ba', 'center', sans, 'normal');
}

// ---------------------------------------------------------------- overlays
function drawBanner(ctx, G) {
  if (!G.banner) return;
  const a = G.frozen ? 1 : Math.min(1, G.banner.ttl / 0.4, (G.banner.total - G.banner.ttl) / 0.25 + 0.2);
  ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.fillStyle = 'rgba(6,20,28,0.82)';
  rr(ctx, 190, 356, 520, 92, 14); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; rr(ctx, 190, 356, 520, 92, 14); ctx.stroke();
  text(ctx, G.banner.title, 450, 390, 34, GOLD, 'center');
  if (G.banner.sub) text(ctx, G.banner.sub, 450, 424, 16.5, INK, 'center', sans, 'normal');
  ctx.restore();
}

function drawOverlay(ctx, G, t) {
  if (G.phase === 'battle') return;
  ctx.fillStyle = 'rgba(4,14,20,0.62)'; ctx.fillRect(0, 0, 1280, 800);
  if (G.phase === 'title') {
    text(ctx, '⚑', 640, 150, 54, TEAL, 'center');
    text(ctx, 'LOWTIDE BANNER', 640, 224, 76, GOLD, 'center');
    text(ctx, 'Every third round, the tide takes the low ground.', 640, 278, 24, '#bfe3d8', 'center', 'Georgia, serif', 'italic');
    const lines = [
      'Five banner-bearers against the drowned host, across three maps that end.',
      'Move on blue tiles, strike red ones, read the forecast before you commit.',
      'Emberwood gives cover. High ground stretches bows. Shrines mend.',
      'When the tide warning shows, get off the tideflats — or drown standing.',
    ];
    lines.forEach((l, i) => text(ctx, l, 640, 348 + i * 34, 19, INK, 'center', sans, 'normal'));
    ctx.fillStyle = '#1f6f8b'; rr(ctx, 490, 530, 300, 58, 12); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; rr(ctx, 490, 530, 300, 58, 12); ctx.stroke();
    text(ctx, 'Raise the banner  (Enter)', 640, 560, 21, '#ffffff', 'center', sans);
    text(ctx, 'Mouse + keyboard · Q ability · W wait · D danger zone · M sound', 640, 640, 16, '#9fc6ba', 'center', sans, 'normal');
  } else if (G.phase === 'victory' || G.phase === 'campaign') {
    const last = G.phase === 'campaign';
    text(ctx, last ? 'THE BANNER STANDS' : 'MAP WON', 640, 210, 64, GOLD, 'center');
    text(ctx, last ? 'The Warden is drowned, the throne is dry, and the tide keeps your name.'
                  : `${G.mapName} is yours. The banner moves on.`,
      640, 268, 21, '#bfe3d8', 'center', 'Georgia, serif', 'italic');
    // surviving heroes in a row
    const heroes = G.units.filter(u => u.side === 'hero');
    heroes.forEach((u, i) => {
      const cx = 600 + (i - (heroes.length - 1) / 2) * 138;
      ctx.fillStyle = 'rgba(18,60,51,0.9)';
      ctx.beginPath(); ctx.arc(cx, 380, 56, 0, 7); ctx.fill();
      ctx.strokeStyle = u.hp > 0 ? TEAL : '#5c1f1a'; ctx.lineWidth = 3; ctx.stroke();
      ctx.save(); if (u.hp <= 0) ctx.globalAlpha = 0.35;
      drawUnitSprite(ctx, u, cx, 388, 1.35, G.frozen ? 0.6 : t);
      ctx.restore();
      text(ctx, u.name, cx, 462, 18, INK, 'center');
      text(ctx, u.hp > 0 ? `Lv ${u.level} · HP ${u.hp}/${u.maxHp}` : 'Fallen', cx, 488, 14.5, '#9fc6ba', 'center', sans, 'normal');
    });
    text(ctx, `Rounds ${G.round}   ·   Enemies routed ${G.kills}   ·   Heroes standing ${heroes.filter(u => u.hp > 0).length}/5`,
      640, 548, 19, INK, 'center', sans);
    ctx.fillStyle = '#1f6f8b'; rr(ctx, 490, 592, 300, 58, 12); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; rr(ctx, 490, 592, 300, 58, 12); ctx.stroke();
    text(ctx, last ? 'Play again  (Enter)' : 'Next map  (Enter)', 640, 622, 21, '#ffffff', 'center', sans);
  } else if (G.phase === 'defeat') {
    text(ctx, 'THE TIDE TAKES ALL', 640, 260, 62, RED, 'center');
    text(ctx, 'The banner sinks. The flats remember where it stood.', 640, 322, 21, '#bfe3d8', 'center', 'Georgia, serif', 'italic');
    text(ctx, `You fell on ${G.mapName} in round ${G.round}, routing ${G.kills} enemies.`,
      640, 390, 19, INK, 'center', sans, 'normal');
    ctx.fillStyle = '#8c3b34'; rr(ctx, 490, 470, 300, 58, 12); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; rr(ctx, 490, 470, 300, 58, 12); ctx.stroke();
    text(ctx, 'Raise it again  (Enter)', 640, 500, 21, '#ffffff', 'center', sans);
  }
}

// ---------------------------------------------------------------- main draw
export function drawGame(ctx, G, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#0d2b3a'); grad.addColorStop(1, '#07141d');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 800);

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, G, x, y, t);

  const overlay = (tiles, fill, stroke) => {
    for (const { x, y } of tiles) {
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      if (stroke) {
        ctx.strokeStyle = stroke; ctx.lineWidth = 2.4;
        ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      }
    }
  };
  if (G.showDanger && G.danger) {
    const tiles = [...G.danger].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; });
    overlay(tiles, 'rgba(255,60,50,0.10)', null);
    ctx.fillStyle = 'rgba(255,90,80,0.75)';
    for (const { x, y } of tiles) {
      const [cx, cy] = tileCenter(x, y);
      ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 7); ctx.fill();
    }
  }
  if (G.phase === 'battle' && G.active && G.active.side === 'hero' && !G.busy) {
    if (G.rangeTiles) overlay(G.rangeTiles, 'rgba(255,70,60,0.14)', null);
    if (G.mode === 'move' && G.reach) overlay([...G.reach.stops.values()], 'rgba(64,160,255,0.30)', 'rgba(170,220,255,0.85)');
    if (G.strike) overlay(G.strike, 'rgba(255,70,60,0.34)', 'rgba(255,170,160,0.85)');
    if (G.abilityTiles) overlay(G.abilityTiles, 'rgba(255,110,40,0.55)', '#ffe9c4');
  }
  // planned path
  if (G.path && G.path.length > 1) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.setLineDash([2, 10]);
    ctx.beginPath();
    G.path.forEach((p, i) => {
      const [cx, cy] = tileCenter(p.x, p.y);
      i === 0 ? ctx.moveTo(cx, cy) : ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const [ex, ey] = tileCenter(G.path[G.path.length - 1].x, G.path[G.path.length - 1].y);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(ex, ey, 15, 0, 7); ctx.stroke();
  }
  // hover + cursor
  if (G.hover && G.phase === 'battle') {
    const px = BOARD_X + G.hover.x * TILE, py = BOARD_Y + G.hover.y * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  // units, back row first
  const sorted = [...G.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnitOnBoard(ctx, G, u, t);
  // active marker
  if (G.active && G.active.hp > 0 && G.phase === 'battle') {
    const [cx, cy] = tileCenter(G.active.x, G.active.y);
    const pulse = G.frozen ? 0 : Math.sin(t * 4) * 3;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx, cy + 27, 30 + pulse, 11 + pulse * 0.4, 0, 0, 7); ctx.stroke();
    text(ctx, '▼', cx, cy - 52 + pulse, 19, GOLD, 'center', sans);
  }
  // particles + floaters
  for (const p of G.particles || []) {
    ctx.globalAlpha = Math.max(0, p.life / p.total);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters || []) {
    ctx.globalAlpha = Math.min(1, f.life / 0.35);
    text(ctx, f.text, f.x, f.y, f.size || 24, f.color, 'center', sans);
    ctx.globalAlpha = 1;
  }

  drawTopBar(ctx, G, t);
  drawPanel(ctx, G, t);
  // footer strip under the board
  text(ctx, G.footer || '', BOARD_X, 742, 16, '#bfe3d8', 'left', sans, 'normal');
  drawBanner(ctx, G);
  drawOverlay(ctx, G, t);
}
