// TOPPLE TOWN — mouse, touch and keyboard. The toolbar is drawn on the
// canvas, so this file hit-tests the same rects render.js draws, and the
// pointer maps to canvas coordinates through the element's bounding box.
import { TOOLBAR_TOP, PARTS, CHALLENGE_ORDER } from './config.js';
import { toolbarLayout } from './render.js';
import { spawnPart, attachSpring, detonate, setChallenge, clearDynamic } from './world.js';
import { wakeNear } from './physics.js';

export function createUi() {
  return {
    selected: 'ball', // toolbar part id, or a tool id: grab | delete | spring
    ghost: null, // {x, y, angle, part} preview of the part about to be placed
    ghostAngle: 0,
    paused: false, muted: false, helpOpen: false,
    statusLine: 'Click a part, then click the field',
    dragging: null, // body being thrown around by the mouse
    springAnchor: null, // first body of a spring link, waiting for the second
    pointer: { x: 0, y: 0, down: false },
  };
}

function toCanvas(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.static || b.dead) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else {
      const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle);
      const lx = (x - b.x) * cos - (y - b.y) * sin;
      const ly = (x - b.x) * sin + (y - b.y) * cos;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}

function partDef(id) {
  return PARTS.find((p) => p.id === id);
}

function selectPart(ui, world, id) {
  ui.selected = id;
  ui.springAnchor = null;
  const part = partDef(id);
  ui.ghost = part ? { x: ui.pointer.x, y: ui.pointer.y, angle: ui.ghostAngle, part } : null;
  if (part) ui.statusLine = `Placing ${part.label} — Q / E rotates, click to drop`;
  else if (id === 'grab') ui.statusLine = 'Grab: drag any part to throw it';
  else if (id === 'delete') ui.statusLine = 'Delete: click a part to remove it';
  else if (id === 'spring') ui.statusLine = 'Spring: click one body, then another';
}

function toolbarHit(x, y) {
  if (y < TOOLBAR_TOP) return null;
  for (const item of toolbarLayout()) {
    if (x >= item.x && x <= item.x + item.w && y >= item.y && y <= item.y + item.h) return item;
  }
  return null;
}

function cycleChallenge(ui, world) {
  const i = CHALLENGE_ORDER.indexOf(world.challenge);
  const next = CHALLENGE_ORDER[(i + 1) % CHALLENGE_ORDER.length];
  setChallenge(world, next);
  ui.statusLine = `Challenge: ${next}`;
}

export function bindInput(canvas, world, ui, audio) {
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus();
    const { x, y } = toCanvas(canvas, event);
    ui.pointer = { x, y, down: true };
    if (event.button === 2) {
      const hit = bodyAt(world, x, y);
      if (hit) { hit.dead = true; wakeNear(world, hit.x, hit.y, 200); audio.click(); }
      return;
    }
    const tool = toolbarHit(x, y);
    if (tool) {
      if (tool.kind === 'part' || tool.kind === 'tool') {
        selectPart(ui, world, tool.id);
        audio.click();
      } else if (tool.id === 'challenge') cycleChallenge(ui, world);
      else if (tool.id === 'pause') { ui.paused = !ui.paused; }
      else if (tool.id === 'sound') { ui.muted = !ui.muted; audio.setMuted(ui.muted); }
      else if (tool.id === 'clear') { clearDynamic(world); setChallenge(world, world.challenge); }
      return;
    }
    if (ui.selected === 'grab') {
      const hit = bodyAt(world, x, y);
      if (hit) {
        ui.dragging = hit;
        world.drag = { body: hit, x, y };
      }
      return;
    }
    if (ui.selected === 'delete') {
      const hit = bodyAt(world, x, y);
      if (hit) { hit.dead = true; wakeNear(world, hit.x, hit.y, 200); audio.click(); }
      return;
    }
    if (ui.selected === 'spring') {
      const hit = bodyAt(world, x, y);
      if (!hit) return;
      if (!ui.springAnchor) {
        ui.springAnchor = hit;
        ui.statusLine = 'Spring: now click the second body';
      } else {
        attachSpring(world, ui.springAnchor, hit);
        ui.springAnchor = null;
        ui.statusLine = 'Spring linked!';
        audio.click();
      }
      return;
    }
    // Placing a part from the toolbar.
    const part = partDef(ui.selected);
    if (!part) return;
    if (part.id === 'spring') return;
    const placed = spawnPart(world, part.id, x, y, ui.ghostAngle);
    if (placed) {
      audio.click();
      if (part.id === 'bomb') ui.statusLine = 'Bomb armed — 3 seconds!';
    } else {
      ui.statusLine = 'No more of those — try another part';
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toCanvas(canvas, event);
    ui.pointer = { x, y, down: ui.pointer.down };
    if (world.drag) { world.drag.x = x; world.drag.y = y; }
    if (ui.ghost) { ui.ghost.x = x; ui.ghost.y = y; ui.ghost.angle = ui.ghostAngle; }
  });

  const endPointer = () => {
    ui.pointer.down = false;
    ui.dragging = null;
    world.drag = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    ui.ghostAngle += (event.deltaY > 0 ? 1 : -1) * Math.PI / 12;
    if (ui.ghost) ui.ghost.angle = ui.ghostAngle;
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    const part = PARTS.find((p) => p.key === event.key);
    if (part) { selectPart(ui, world, part.id); return; }
    if (key === 'g') selectPart(ui, world, 'grab');
    else if (key === 'x') selectPart(ui, world, 'delete');
    else if (key === 's') selectPart(ui, world, 'spring');
    else if (key === 'q') { ui.ghostAngle -= Math.PI / 12; if (ui.ghost) ui.ghost.angle = ui.ghostAngle; }
    else if (key === 'e') { ui.ghostAngle += Math.PI / 12; if (ui.ghost) ui.ghost.angle = ui.ghostAngle; }
    else if (key === ' ') { ui.paused = !ui.paused; event.preventDefault(); }
    else if (key === 'tab') { cycleChallenge(ui, world); event.preventDefault(); }
    else if (key === 'm') { ui.muted = !ui.muted; audio.setMuted(ui.muted); }
    else if (key === 'c') { clearDynamic(world); setChallenge(world, world.challenge); }
    else if (key === 'h') { ui.helpOpen = !ui.helpOpen; }
    else if (key === 'escape') { ui.helpOpen = false; ui.ghost = null; }
  });
}
