// TOPPLE TOWN — the world: bodies, springs, fans, particles and the three
// challenges. The physics engine moves the bodies; this file decides what the
// world holds, what a win looks like and what the scene is made of.
import {
  CANVAS_WIDTH, GROUND_Y, GAP_LEFT, GAP_RIGHT, WORLD_LEFT, WORLD_RIGHT,
  MATERIALS, MAX_BODIES, KILL_Y, CHALLENGES,
} from './config.js';
import { makeBox, makeCircle, makeSpring, makeFan, explode, stepWorld } from './physics.js';
import { mulberry32, range } from './random.js';

export function createWorld(seed = 7) {
  const world = {
    bodies: [], springs: [], fans: [], particles: [],
    rng: mulberry32(seed), seed,
    time: 0, score: 0, shake: 0, paused: false,
    challenge: 'free', challengeState: null, won: false, winTime: 0,
    bombsLeft: 0, ballsLeft: 0,
    onImpact: null, onSound: null,
    clouds: [], birds: [],
  };
  // Static ground: a left ledge, a right ledge and a river between them.
  const groundMat = MATERIALS.stone;
  world.bodies.push(makeBox((WORLD_LEFT + GAP_LEFT) / 2, GROUND_Y + 40, GAP_LEFT - WORLD_LEFT, 80, groundMat, { static: true, materialName: 'stone', tag: 'ground' }));
  world.bodies.push(makeBox((GAP_RIGHT + WORLD_RIGHT) / 2, GROUND_Y + 40, WORLD_RIGHT - GAP_RIGHT, 80, groundMat, { static: true, materialName: 'stone', tag: 'ground' }));
  world.bodies.push(makeBox(12, CANVAS_WIDTH / 2, 24, 900, groundMat, { static: true, materialName: 'stone', tag: 'wall' }));
  world.bodies.push(makeBox(1268, CANVAS_WIDTH / 2, 24, 900, groundMat, { static: true, materialName: 'stone', tag: 'wall' }));
  // A few drifting clouds, placed by the seeded rng so shots are identical.
  for (let i = 0; i < 6; i++) {
    world.clouds.push({
      x: range(world.rng, 0, CANVAS_WIDTH), y: range(world.rng, 40, 180),
      s: range(world.rng, 0.6, 1.5), v: range(world.rng, 3, 9),
    });
  }
  return world;
}

/** Remove every dynamic body, spring and fan, and reset the challenge. */
export function clearDynamic(world) {
  world.bodies = world.bodies.filter((b) => b.static);
  world.springs = [];
  world.fans = [];
  world.particles = [];
  world.won = false; world.winTime = 0; world.score = 0;
  world.challengeState = null;
}

/** Add a body if the world has room; returns the body or null. */
export function addBody(world, body) {
  const dynamic = world.bodies.filter((b) => !b.static).length;
  if (dynamic >= MAX_BODIES) return null;
  world.bodies.push(body);
  return body;
}

/** Spawn one toolbar part at (x, y) with the given rotation. */
export function spawnPart(world, partId, x, y, angle = 0) {
  const defs = {
    ball: () => makeCircle(x, y, 22, MATERIALS.rubber, { angle, materialName: 'rubber' }),
    box: () => makeBox(x, y, 52, 52, MATERIALS.wood, { angle, materialName: 'wood' }),
    metal: () => makeBox(x, y, 52, 52, MATERIALS.metal, { angle, materialName: 'metal' }),
    plank: () => makeBox(x, y, 120, 16, MATERIALS.wood, { angle, materialName: 'wood' }),
    wheel: () => makeCircle(x, y, 30, MATERIALS.rubber, { angle, materialName: 'rubber', color: '#3a3f46' }),
  };
  if (partId === 'bomb') {
    if (world.challenge === 'tower' && world.bombsLeft <= 0) return null;
    if (world.challenge === 'tower') world.bombsLeft -= 1;
    const bomb = makeCircle(x, y, 20, MATERIALS.stone, { angle, materialName: 'stone', color: '#22242a', tag: 'bomb' });
    bomb.fuse = 3;
    return addBody(world, bomb);
  }
  if (partId === 'fan') {
    const fan = makeFan(x, y, angle);
    world.fans.push(fan);
    const base = makeBox(x, y + 8, 46, 30, MATERIALS.metal, { static: true, materialName: 'metal', tag: 'fan' });
    addBody(world, base);
    return base;
  }
  if (partId === 'spring') return null; // springs attach two bodies; see attachSpring
  const make = defs[partId];
  if (!make) return null;
  return addBody(world, make());
}

/** Link two bodies with a spring, anchored at the given points. */
export function attachSpring(world, a, b) {
  if (!a || !b || a === b) return null;
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  const spring = makeSpring(a, b, Math.max(rest, 40));
  world.springs.push(spring);
  return spring;
}

/** Blow up the bomb body: impulse, particles, shake and sound. */
export function detonate(world, bomb) {
  bomb.dead = true;
  const hit = explode(world, bomb.x, bomb.y, 170, 520);
  spawnBurst(world, bomb.x, bomb.y, 26, ['#ff9d2e', '#ff5a2e', '#ffd76a', '#5a5a5a']);
  world.shake = Math.max(world.shake, 14);
  world.onSound?.('boom');
  return hit;
}

// ---- particles: dust, splashes, confetti, smoke ----

export function spawnBurst(world, x, y, count, colors) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const speed = range(world.rng, 40, 320);
    world.particles.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 60,
      life: range(world.rng, 0.4, 0.9), maxLife: 0.9,
      size: range(world.rng, 3, 8), color: colors[Math.floor(world.rng() * colors.length)],
      gravity: 500, kind: 'spark',
    });
  }
}

export function spawnDust(world, x, y, strength) {
  const n = Math.min(10, Math.floor(strength / 40));
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x: x + range(world.rng, -8, 8), y: y + range(world.rng, -4, 4),
      vx: range(world.rng, -50, 50), vy: range(world.rng, -90, -10),
      life: range(world.rng, 0.3, 0.7), maxLife: 0.7,
      size: range(world.rng, 3, 7), color: '#c9b18a', gravity: 120, kind: 'dust',
    });
  }
}

export function spawnConfetti(world, x, y) {
  const colors = ['#e2483d', '#ffd76a', '#3f8fd2', '#5da244', '#b07a3e', '#9fd8e8'];
  for (let i = 0; i < 80; i++) {
    world.particles.push({
      x: x + range(world.rng, -30, 30), y: y + range(world.rng, -10, 10),
      vx: range(world.rng, -160, 160), vy: range(world.rng, -320, -60),
      life: range(world.rng, 0.8, 1.6), maxLife: 1.6,
      size: range(world.rng, 4, 8), color: colors[i % colors.length],
      gravity: 420, kind: 'confetti', spin: range(world.rng, -9, 9), angle: 0,
    });
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.spin !== undefined) p.angle += p.spin * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

// ---- the starter scenes ----

/** Free play: a little tower, a cart and some balls to knock about. */
export function setupFreePlay(world) {
  clearDynamic(world);
  world.challenge = 'free';
  const wood = MATERIALS.wood, metal = MATERIALS.metal, rubber = MATERIALS.rubber;
  // A small tower on the right ledge. Pitch is box (52) + plank (16) = 68,
  // so every part touches exactly: no overlap to shove apart, no gap to drop.
  addBody(world, makeBox(980, GROUND_Y - 26, 52, 52, wood, { materialName: 'wood' }));
  addBody(world, makeBox(980, GROUND_Y - 60, 120, 16, wood, { materialName: 'wood' }));
  addBody(world, makeBox(980, GROUND_Y - 86, 52, 52, wood, { materialName: 'wood' }));
  addBody(world, makeBox(980, GROUND_Y - 120, 120, 16, wood, { materialName: 'wood' }));
  addBody(world, makeBox(952, GROUND_Y - 146, 52, 52, wood, { materialName: 'wood' }));
  addBody(world, makeBox(1008, GROUND_Y - 146, 52, 52, wood, { materialName: 'wood' }));
  addBody(world, makeBox(980, GROUND_Y - 180, 120, 16, wood, { materialName: 'wood' }));
  addBody(world, makeCircle(980, GROUND_Y - 200, 20, rubber, { materialName: 'rubber' }));
  // A cart: two wheels and a plank bed, held together by springs.
  const wheelA = addBody(world, makeCircle(340, GROUND_Y - 30, 30, rubber, { materialName: 'rubber', color: '#3a3f46' }));
  const wheelB = addBody(world, makeCircle(460, GROUND_Y - 30, 30, rubber, { materialName: 'rubber', color: '#3a3f46' }));
  const bed = addBody(world, makeBox(400, GROUND_Y - 78, 150, 16, wood, { materialName: 'wood' }));
  const crate = addBody(world, makeBox(400, GROUND_Y - 112, 52, 52, wood, { materialName: 'wood' }));
  if (wheelA && bed) attachSpring(world, wheelA, bed);
  if (wheelB && bed) attachSpring(world, wheelB, bed);
  if (crate && bed) attachSpring(world, crate, bed);
  // Loose balls on the left.
  addBody(world, makeCircle(180, GROUND_Y - 22, 22, rubber, { materialName: 'rubber' }));
  addBody(world, makeCircle(230, GROUND_Y - 22, 22, metal, { materialName: 'metal', color: '#8d9aa8' }));
}

/** Bridge the Gap: a steel ball on the left ledge, a flag on the right. */
export function setupBridge(world) {
  clearDynamic(world);
  world.challenge = 'bridge';
  const metal = MATERIALS.metal;
  const ball = addBody(world, makeCircle(180, GROUND_Y - 22, 22, metal, { materialName: 'metal', color: '#8d9aa8', tag: 'hero' }));
  world.challengeState = { hero: ball, goalX: 1080, goalY: GROUND_Y - 60, goalR: 46, holdTime: 0 };
  // A hint: two planks already leaning on the left edge, showing the idea.
  addBody(world, makeBox(520, GROUND_Y - 40, 120, 16, MATERIALS.wood, { angle: 0.35, materialName: 'wood' }));
}

/** Topple the Tower: a tall tower and a small arsenal. */
export function setupTower(world) {
  clearDynamic(world);
  world.challenge = 'tower';
  const wood = MATERIALS.wood;
  const blocks = [];
  const baseX = 980;
  // A single column of eight boxes with a cap plank on top. A two-column
  // tower with planks turned out to be a fortress: the planks spread every
  // impact across both columns and the sleeping bodies absorbed it, so even
  // a steel ball at 1600 px/s could not move a single block. A single column
  // has no redundancy — knock the base box out and the whole column comes
  // down, which is the topple the challenge is about. A straight vertical
  // stack is also the most stable shape for the engine, so it stands quietly
  // until the player means to knock it down. The cap is a plank, not a ball:
  // a ball on top is a single-point contact that rolls off at the slightest
  // tilt and shakes the tall column over on its own.
  for (let row = 0; row < 8; row++) {
    const y = GROUND_Y - 26 - row * 52;
    blocks.push(addBody(world, makeBox(baseX, y, 52, 52, wood, { materialName: 'wood', tag: 'tower' })));
  }
  blocks.push(addBody(world, makeBox(baseX, GROUND_Y - 26 - 8 * 52 - 8, 120, 16, wood, { materialName: 'wood', tag: 'tower' })));
  world.challengeState = {
    blocks: blocks.filter(Boolean).map((b) => ({ body: b, x: b.x, y: b.y })),
    // Five of nine blocks is a real topple: a ball at the top box or the cap
    // plank does it, and so does a bomb at the base. A ball at the base box
    // does not — the whole column's weight pins it, which is honest physics
    // (aim high, or use a bomb).
    needed: 5,
  };
  world.bombsLeft = 3;
  world.ballsLeft = 3;
}

/** Roll Home: a ball high on the left, a basket on the ground right. */
export function setupRamp(world) {
  clearDynamic(world);
  world.challenge = 'ramp';
  const rubber = MATERIALS.rubber, wood = MATERIALS.wood;
  const ball = addBody(world, makeCircle(120, 200, 22, rubber, { materialName: 'rubber', tag: 'hero' }));
  // A starting shelf the ball sits on.
  addBody(world, makeBox(120, 260, 140, 16, wood, { static: true, materialName: 'wood', tag: 'shelf' }));
  world.challengeState = { hero: ball, goalX: 1080, goalY: GROUND_Y - 40, goalR: 52, holdTime: 0 };
}

/** Switch the challenge and build its scene. */
export function setChallenge(world, id) {
  if (id === 'free') setupFreePlay(world);
  else if (id === 'bridge') setupBridge(world);
  else if (id === 'tower') setupTower(world);
  else if (id === 'ramp') setupRamp(world);
  world.won = false; world.winTime = 0;
}

/** Check the current challenge's win condition; call once per step. */
export function checkWin(world) {
  if (world.won || !world.challengeState) return false;
  const s = world.challengeState;
  if (world.challenge === 'bridge' || world.challenge === 'ramp') {
    const hero = s.hero;
    if (!hero || hero.dead) return false;
    const d = Math.hypot(hero.x - s.goalX, hero.y - s.goalY);
    if (d < s.goalR) {
      s.holdTime += 1 / 60;
      if (s.holdTime > 0.6) return declareWin(world);
    } else s.holdTime = 0;
  } else if (world.challenge === 'tower') {
    let fallen = 0;
    for (const rec of s.blocks) {
      if (rec.body.dead) { fallen += 1; continue; }
      const moved = Math.hypot(rec.body.x - rec.x, rec.body.y - rec.y);
      if (moved > 46) fallen += 1;
    }
    if (fallen >= s.needed) return declareWin(world);
  }
  return false;
}

function declareWin(world) {
  world.won = true;
  world.winTime = world.time;
  world.score += 1000;
  const gx = world.challengeState.goalX ?? 640;
  const gy = world.challengeState.goalY ?? 300;
  spawnConfetti(world, gx, gy);
  world.onSound?.('win');
  return true;
}

/** One world tick: physics, bombs, win checks, particles, clouds. */
export function tickWorld(world, dt) {
  world.time += dt;
  stepWorld(world, dt);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  for (const c of world.clouds) {
    c.x += c.v * dt;
    if (c.x > CANVAS_WIDTH + 120) c.x = -120;
  }
  // Bomb fuses tick down; a spent fuse detonates.
  for (const b of [...world.bodies]) {
    if (b.tag === 'bomb' && !b.dead) {
      b.fuse -= dt;
      if (b.fuse <= 0) detonate(world, b);
    }
  }
  // Bodies that fell away are gone.
  for (const b of world.bodies) {
    if (!b.static && !b.dead && b.y > KILL_Y) {
      b.dead = true;
      if (b.x > GAP_LEFT && b.x < GAP_RIGHT) {
        spawnBurst(world, b.x, GROUND_Y + 30, 10, ['#3f8fd2', '#9fd8e8', '#ffffff']);
        world.onSound?.('splash');
      }
    }
  }
  world.bodies = world.bodies.filter((b) => !b.dead || b.static);
  world.springs = world.springs.filter((s) => !s.a.dead && !s.b.dead);
  checkWin(world);
  stepParticles(world, dt);
}

export { CHALLENGES };
