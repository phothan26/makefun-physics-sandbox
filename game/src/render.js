// TOPPLE TOWN — everything the player sees: sky, hills, river, textured
// materials, particles, the build toolbar and the HUD. All of it is drawn on
// the one canvas, so a screenshot shows the whole game exactly as played.
import {
  CANVAS_WIDTH, CANVAS_HEIGHT, TOOLBAR_HEIGHT, TOOLBAR_TOP,
  GROUND_Y, GAP_LEFT, GAP_RIGHT, WORLD_LEFT, WORLD_RIGHT, SKY, PARTS,
} from './config.js';
import { hashNoise } from './random.js';

// ---- toolbar layout: render draws it, input hit-tests the same rects ----
export function toolbarLayout() {
  const items = [];
  let x = 16;
  for (const part of PARTS) {
    items.push({ id: part.id, label: part.label, key: part.key, x, y: TOOLBAR_TOP + 10, w: 76, h: 64, kind: 'part' });
    x += 84;
  }
  x += 10;
  for (const tool of [
    { id: 'grab', label: 'Grab', key: 'G' },
    { id: 'delete', label: 'Delete', key: 'X' },
    { id: 'spring', label: 'Spring', key: 'S' },
  ]) {
    items.push({ ...tool, x, y: TOOLBAR_TOP + 10, w: 64, h: 64, kind: 'tool' });
    x += 72;
  }
  const right = [
    { id: 'challenge', label: 'Challenge', key: 'Tab', w: 128 },
    { id: 'pause', label: 'Pause', key: 'P', w: 56 },
    { id: 'sound', label: 'Sound', key: 'M', w: 56 },
    { id: 'clear', label: 'Clear', key: 'C', w: 56 },
  ];
  let rx = CANVAS_WIDTH - 16;
  for (let i = right.length - 1; i >= 0; i--) {
    const item = right[i];
    rx -= item.w;
    items.push({ ...item, x: rx, y: TOOLBAR_TOP + 10, w: item.w, h: 64, kind: 'button' });
    rx -= 8;
  }
  return items;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * s, 18 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 28 * s, y + 6 * s, 28 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 30 * s, y + 6 * s, 30 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBackground(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  sky.addColorStop(0, SKY.top);
  sky.addColorStop(0.55, SKY.mid);
  sky.addColorStop(1, SKY.bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // Sun with a soft halo.
  const halo = ctx.createRadialGradient(1080, 96, 10, 1080, 96, 90);
  halo.addColorStop(0, 'rgba(255,215,106,0.9)');
  halo.addColorStop(1, 'rgba(255,215,106,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(980, 0, 200, 200);
  ctx.fillStyle = SKY.sun;
  ctx.beginPath(); ctx.arc(1080, 96, 34, 0, Math.PI * 2); ctx.fill();
  for (const c of world.clouds) drawCloud(ctx, c.x, c.y, c.s);
  // Far and near hills.
  ctx.fillStyle = SKY.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  for (let x = 0; x <= CANVAS_WIDTH; x += 40) ctx.lineTo(x, 560 - 46 * Math.sin(x / 260 + 1.2) - 18 * Math.sin(x / 90));
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT); ctx.lineTo(0, CANVAS_HEIGHT); ctx.fill();
  ctx.fillStyle = SKY.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 600);
  for (let x = 0; x <= CANVAS_WIDTH; x += 40) ctx.lineTo(x, 600 - 30 * Math.sin(x / 190 + 0.4));
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT); ctx.lineTo(0, CANVAS_HEIGHT); ctx.fill();
  // The river in the gap, with moving sparkles.
  ctx.fillStyle = SKY.riverDeep;
  ctx.fillRect(GAP_LEFT, GROUND_Y, GAP_RIGHT - GAP_LEFT, CANVAS_HEIGHT - GROUND_Y);
  ctx.fillStyle = SKY.river;
  ctx.fillRect(GAP_LEFT, GROUND_Y, GAP_RIGHT - GAP_LEFT, 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const sx = GAP_LEFT + 14 + ((world.time * 22 + i * 34) % (GAP_RIGHT - GAP_LEFT - 28));
    const sy = GROUND_Y + 22 + i * 9;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 16, sy); ctx.stroke();
  }
  // Ground: dirt body with a grassy top edge on each ledge.
  for (const [gx, gw] of [[WORLD_LEFT, GAP_LEFT - WORLD_LEFT], [GAP_RIGHT, WORLD_RIGHT - GAP_RIGHT]]) {
    ctx.fillStyle = SKY.dirt;
    ctx.fillRect(gx, GROUND_Y, gw, CANVAS_HEIGHT - GROUND_Y);
    ctx.fillStyle = SKY.grass;
    ctx.fillRect(gx, GROUND_Y, gw, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = gx + 12; x < gx + gw - 8; x += 34) {
      ctx.beginPath(); ctx.ellipse(x, GROUND_Y + 34, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawGoal(ctx, world) {
  const s = world.challengeState;
  if (!s || !s.goalX) return;
  const pulse = 1 + 0.06 * Math.sin(world.time * 4);
  ctx.save();
  ctx.translate(s.goalX, s.goalY);
  ctx.strokeStyle = 'rgba(255,215,106,0.9)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, s.goalR * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Flag pole and waving flag.
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -64); ctx.stroke();
  ctx.fillStyle = '#e2483d';
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.quadraticCurveTo(18, -60 + 4 * Math.sin(world.time * 6), 36, -64);
  ctx.lineTo(0, -48);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function speckles(ctx, body, n, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const fx = hashNoise(body.id * 7 + 1, i) - 0.5;
    const fy = hashNoise(body.id * 13 + 2, i) - 0.5;
    ctx.fillRect(fx * body.w * 0.8, fy * body.h * 0.8, 2.5, 2.5);
  }
}

function drawBoxBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  if (b.material === 'wood') {
    ctx.fillStyle = '#b07a3e';
    ctx.fillRect(-hw, -hh, b.w, b.h);
    ctx.strokeStyle = 'rgba(90,55,20,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-hw + 4, i * hh / 2);
      ctx.quadraticCurveTo(0, i * hh / 2 + (hashNoise(b.id, i + 3) - 0.5) * 6, hw - 4, i * hh / 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a3714';
    for (const [nx, ny] of [[-hw + 7, -hh + 7], [hw - 7, -hh + 7], [-hw + 7, hh - 7], [hw - 7, hh - 7]]) {
      ctx.beginPath(); ctx.arc(nx, ny, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (b.material === 'metal') {
    const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
    g.addColorStop(0, '#aeb9c6'); g.addColorStop(0.5, '#8d9aa8'); g.addColorStop(1, '#6e7a88');
    ctx.fillStyle = g;
    ctx.fillRect(-hw, -hh, b.w, b.h);
    ctx.fillStyle = '#4c565f';
    for (const [nx, ny] of [[-hw + 7, -hh + 7], [hw - 7, -hh + 7], [-hw + 7, hh - 7], [hw - 7, hh - 7]]) {
      ctx.beginPath(); ctx.arc(nx, ny, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-hw, -hh, b.w, 3);
  } else {
    ctx.fillStyle = '#9a938a';
    ctx.fillRect(-hw, -hh, b.w, b.h);
    speckles(ctx, b, 8, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-hw, -hh, b.w, 3);
  }
  ctx.strokeStyle = 'rgba(40,30,20,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw, -hh, b.w, b.h);
  ctx.restore();
}

function drawCircleBody(ctx, b, world) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.tag === 'bomb') {
    ctx.fillStyle = '#22242a';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, b.r - 2, 0, Math.PI * 2); ctx.stroke();
    // Fuse with a spark that hurries as the fuse runs down.
    const fuse = b.fuse ?? 3;
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -b.r + 2); ctx.quadraticCurveTo(8, -b.r - 8, 14, -b.r - 12); ctx.stroke();
    const spark = 2 + 2 * Math.sin(world.time * (fuse < 1 ? 30 : 12));
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(14, -b.r - 12, Math.max(1.5, spark), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  const g = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
  if (b.material === 'rubber') { g.addColorStop(0, '#ff7a6e'); g.addColorStop(1, '#c22f24'); }
  else { g.addColorStop(0, '#c3cedb'); g.addColorStop(1, '#77828f'); }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
  // A stripe that spins with the body so rolling reads at a glance.
  ctx.save();
  ctx.rotate(b.angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, b.r * 0.62, -0.5, 0.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(b.r * 0.62, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (b.tag === 'hero') {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / 5);
      const a2 = a + Math.PI / 5;
      ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.lineTo(Math.cos(a2) * 4, Math.sin(a2) * 4);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(40,30,20,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawSpring(ctx, spring) {
  const { a, b } = spring;
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist, ny = dy / dist;
  const px = -ny, py = nx;
  const coils = 7;
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i++) {
    const t = i / coils;
    const off = (i % 2 === 0 ? 1 : -1) * 8;
    ctx.lineTo(a.x + dx * t + px * off, a.y + dy * t + py * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = '#8d9aa8';
  for (const p of [a, b]) {
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFan(ctx, fan, world) {
  const blades = 3;
  ctx.save();
  ctx.translate(fan.x, fan.y);
  ctx.fillStyle = '#6e7a88';
  ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8d9aa8';
  ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a3f46';
  for (let i = 0; i < blades; i++) {
    const a = world.time * 9 + i * (Math.PI * 2 / blades);
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(10, 0, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Wind streaks in front of the fan.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const along = ((world.time * 260 + i * 80) % fan.range);
    const side = (i - 1.5) * 26;
    const dx = Math.cos(fan.angle), dy = Math.sin(fan.angle);
    const x = fan.x + dx * along - dy * side;
    const y = fan.y + dy * along + dx * side;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx * 26, y + dy * 26); ctx.stroke();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle ?? 0);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha + 1, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBodyShadow(ctx, b) {
  if (b.static) return;
  const gap = GROUND_Y - (b.y + (b.shape === 'circle' ? b.r : b.h / 2));
  if (gap < 0 || gap > 220) return;
  const alpha = 0.22 * (1 - gap / 220);
  ctx.fillStyle = `rgba(20,30,20,${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(b.x, GROUND_Y + 6, (b.shape === 'circle' ? b.r : b.w / 2) * 0.9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawToolbar(ctx, ui) {
  ctx.fillStyle = 'rgba(24,32,44,0.92)';
  ctx.fillRect(0, TOOLBAR_TOP, CANVAS_WIDTH, TOOLBAR_HEIGHT);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, TOOLBAR_TOP, CANVAS_WIDTH, 2);
  for (const item of toolbarLayout()) {
    const active = ui.selected === item.id || (item.kind === 'button' && item.id === 'pause' && ui.paused) ||
      (item.kind === 'button' && item.id === 'sound' && ui.muted);
    ctx.fillStyle = active ? '#ffd76a' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, item.x, item.y, item.w, item.h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#c9a13a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, item.x, item.y, item.w, item.h, 10);
    ctx.stroke();
    // A tiny icon for each part, drawn from the same shapes as the game.
    drawToolbarIcon(ctx, item);
    ctx.fillStyle = active ? '#3a2c00' : '#e8eef4';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.label, item.x + item.w / 2, item.y + item.h - 8);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = active ? '#6b5510' : 'rgba(232,238,244,0.55)';
    ctx.fillText(item.key, item.x + item.w - 10, item.y + 13);
  }
  // A live counter of what is in the world, at the toolbar's left edge.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(232,238,244,0.75)';
  ctx.font = '12px system-ui, sans-serif';
}

function drawToolbarIcon(ctx, item) {
  const cx = item.x + item.w / 2, cy = item.y + 28;
  ctx.save();
  ctx.translate(cx, cy);
  switch (item.id) {
    case 'ball': ctx.fillStyle = '#e2483d'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); break;
    case 'box': ctx.fillStyle = '#b07a3e'; ctx.fillRect(-12, -12, 24, 24); ctx.strokeStyle = '#5a3714'; ctx.strokeRect(-12, -12, 24, 24); break;
    case 'metal': ctx.fillStyle = '#8d9aa8'; ctx.fillRect(-12, -12, 24, 24); ctx.strokeStyle = '#4c565f'; ctx.strokeRect(-12, -12, 24, 24); break;
    case 'plank': ctx.fillStyle = '#b07a3e'; ctx.fillRect(-20, -4, 40, 8); break;
    case 'wheel': ctx.fillStyle = '#3a3f46'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8d9aa8'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); break;
    case 'spring': ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-9, -7); ctx.lineTo(0, 7); ctx.lineTo(9, -7); ctx.lineTo(18, 0); ctx.stroke(); break;
    case 'bomb': ctx.fillStyle = '#22242a'; ctx.beginPath(); ctx.arc(0, 2, 11, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(6, -10, 3, 0, Math.PI * 2); ctx.fill(); break;
    case 'fan': ctx.fillStyle = '#8d9aa8'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3a3f46'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); break;
    case 'grab': ctx.fillStyle = '#e8eef4'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✥', 0, 7); break;
    case 'delete': ctx.strokeStyle = '#e2483d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(8, 8); ctx.moveTo(8, -8); ctx.lineTo(-8, 8); ctx.stroke(); break;
    case 'pause': ctx.fillStyle = '#e8eef4'; ctx.fillRect(-7, -9, 5, 18); ctx.fillRect(3, -9, 5, 18); break;
    case 'sound': ctx.fillStyle = '#e8eef4'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center'; ctx.fillText('♪', 0, 6); break;
    case 'clear': ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(7, 7); ctx.stroke(); break;
    case 'challenge': ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', 0, 7); break;
    default: break;
  }
  ctx.restore();
}

function drawHud(ctx, world, ui) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(24,32,44,0.78)';
  roundRect(ctx, 14, 12, 300, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('TOPPLE TOWN', 26, 36);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(world.challenge === 'free' ? 'Free Play' : world.challenge, 26, 56);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(24,32,44,0.78)';
  roundRect(ctx, CANVAS_WIDTH - 314, 12, 300, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px system-ui, sans-serif';
  const dynamic = world.bodies.filter((b) => !b.static).length;
  ctx.fillText(`Score ${world.score}   •   Parts ${dynamic}`, CANVAS_WIDTH - 26, 34);
  ctx.fillStyle = '#cfe3f2';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(ui.statusLine, CANVAS_WIDTH - 26, 56);
  // The objective line under the title.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(24,32,44,0.6)';
  roundRect(ctx, 14, 74, 620, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 13px system-ui, sans-serif';
  const challenge = world.challenge;
  const goal = challenge === 'free' ? 'Build anything. Drag parts, stack them, knock them down.'
    : challenge === 'bridge' ? 'Bridge the river so the steel ball rolls into the flag.'
    : challenge === 'tower' ? `Knock the tower down — ${world.bombsLeft} bombs, ${world.ballsLeft} balls left.`
    : 'Guide the ball into the basket. Build ramps, mind the gap.';
  ctx.fillText(`★ ${goal}`, 26, 91);
  if (world.won) {
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, 250);
    ctx.fillStyle = 'rgba(24,32,44,0.88)';
    roundRect(ctx, -230, -52, 460, 104, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3;
    roundRect(ctx, -230, -52, 460, 104, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHALLENGE COMPLETE!', 0, -8);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(`+1000 points — press Tab for the next challenge`, 0, 22);
    ctx.restore();
  }
  if (ui.helpOpen) {
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, 330);
    ctx.fillStyle = 'rgba(24,32,44,0.94)';
    roundRect(ctx, -280, -130, 560, 260, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
    roundRect(ctx, -280, -130, 560, 260, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOW TO PLAY', 0, -96);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const lines = [
      'Pick a part below, then click the field to place it.',
      'Drag any part to throw it around. Right-click deletes.',
      'Q / E or the mouse wheel rotates the part you place.',
      'Spring: click one body, then another, to link them.',
      'Bomb: place it and run — it blows up after 3 seconds.',
      'Fan: blows a steady wind to the right. Rotate it with Q / E.',
      'Tab cycles the challenges. Space pauses. M mutes.',
    ];
    lines.forEach((line, i) => ctx.fillText('•  ' + line, -258, -62 + i * 26));
    ctx.restore();
  }
}

/** Draw the ghost preview of the part about to be placed. */
function drawGhost(ctx, ui) {
  if (!ui.ghost || ui.ghost.y > TOOLBAR_TOP - 20) return;
  const { x, y, angle, part } = ui.ghost;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (part.kind === 'circle') {
    ctx.fillStyle = part.material === 'rubber' ? '#e2483d' : '#8d9aa8';
    ctx.beginPath(); ctx.arc(0, 0, part.size[0], 0, Math.PI * 2); ctx.fill();
  } else if (part.kind === 'box') {
    ctx.fillStyle = part.material === 'wood' ? '#b07a3e' : '#8d9aa8';
    ctx.fillRect(-part.size[0] / 2, -part.size[1] / 2, part.size[0], part.size[1]);
  } else if (part.id === 'fan') {
    ctx.fillStyle = '#8d9aa8';
    ctx.fillRect(-23, -15, 46, 30);
  } else if (part.id === 'bomb') {
    ctx.fillStyle = '#22242a';
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (part.kind === 'circle' || part.id === 'bomb') {
    ctx.beginPath(); ctx.arc(0, 0, part.size[0] + 4, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.strokeRect(-part.size[0] / 2 - 4, -part.size[1] / 2 - 4, part.size[0] + 8, part.size[1] + 8);
  }
  ctx.restore();
}

/** Draw one frame of the game. */
export function render(ctx, world, ui) {
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world);
  drawGoal(ctx, world);
  for (const b of world.bodies) drawBodyShadow(ctx, b);
  for (const b of world.bodies) {
    if (b.static && b.tag === 'ground') continue;
    if (b.static && b.tag === 'wall') continue;
    if (b.shape === 'box') drawBoxBody(ctx, b);
    else drawCircleBody(ctx, b, world);
  }
  for (const spring of world.springs) drawSpring(ctx, spring);
  for (const fan of world.fans) drawFan(ctx, fan, world);
  drawParticles(ctx, world);
  drawGhost(ctx, ui);
  ctx.restore();
  drawToolbar(ctx, ui);
  drawHud(ctx, world, ui);
}
