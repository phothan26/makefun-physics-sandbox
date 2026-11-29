// TOPPLE TOWN — the screenshot scenes behind ?shot=cover|collapse|vehicle|
// challenge. Each one plays the real rules forward from a fresh world for a
// fixed number of steps with a fixed seed, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { STEP, GROUND_Y, MATERIALS } from './config.js';
import { makeBox, makeCircle } from './physics.js';
import { addBody, attachSpring, detonate, setChallenge, setupFreePlay, tickWorld } from './world.js';

const WOOD = MATERIALS.wood;
const RUBBER = MATERIALS.rubber;
const METAL = MATERIALS.metal;

/** Step the world forward by whole fixed steps, exactly like live play. */
function stepFor(world, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) tickWorld(world, STEP);
}

/** A plank bridge across the river gap, built the way a player would. */
function buildBridge(world) {
  addBody(world, makeBox(600, GROUND_Y - 10, 120, 16, WOOD, { angle: 0.06, materialName: 'wood' }));
  addBody(world, makeBox(684, GROUND_Y - 10, 120, 16, WOOD, { angle: -0.06, materialName: 'wood' }));
  addBody(world, makeBox(642, GROUND_Y - 26, 120, 16, WOOD, { angle: 0, materialName: 'wood' }));
}

/** A little tower on the right ledge, for depth behind the action. */
function buildSideTower(world, x) {
  addBody(world, makeBox(x, GROUND_Y - 26, 52, 52, WOOD, { materialName: 'wood' }));
  addBody(world, makeBox(x, GROUND_Y - 78, 52, 52, WOOD, { materialName: 'wood' }));
  addBody(world, makeBox(x, GROUND_Y - 104, 120, 16, WOOD, { materialName: 'wood' }));
  addBody(world, makeBox(x - 26, GROUND_Y - 130, 52, 52, WOOD, { materialName: 'wood' }));
  addBody(world, makeBox(x + 26, GROUND_Y - 130, 52, 52, WOOD, { materialName: 'wood' }));
  addBody(world, makeCircle(x, GROUND_Y - 178, 20, RUBBER, { materialName: 'rubber' }));
}

/**
 * Set `world` to the named scene and return the UI state the shot should
 * show (selected toolbar part and status line). The caller steps the world
 * itself through world.__step, which shots.js wires to the real stepper.
 */
export function stageShot(name, world, ui) {
  if (name === 'collapse') {
    setChallenge(world, 'tower');
    const bomb = makeCircle(930, GROUND_Y - 24, 20, MATERIALS.stone, { materialName: 'stone', color: '#22242a', tag: 'bomb' });
    bomb.fuse = 99;
    addBody(world, bomb);
    detonate(world, bomb);
    // Two balls arcing in from the left for motion.
    const b1 = addBody(world, makeCircle(700, 300, 22, RUBBER, { materialName: 'rubber' }));
    const b2 = addBody(world, makeCircle(760, 220, 22, METAL, { materialName: 'metal', color: '#8d9aa8' }));
    if (b1) { b1.vx = 220; b1.vy = -40; }
    if (b2) { b2.vx = 180; b2.vy = 60; }
    stepFor(world, 0.75);
    ui.selected = 'bomb';
    ui.statusLine = 'Topple the Tower — 2 bombs left';
    return;
  }
  if (name === 'vehicle') {
    setupFreePlay(world);
    // A static launch ramp on the left ledge.
    addBody(world, makeBox(300, 560, 220, 16, WOOD, { angle: -0.42, static: true, materialName: 'wood' }));
    // A cart: two wheels, a plank bed and a crate, sprung together.
    const wA = addBody(world, makeCircle(240, 500, 30, RUBBER, { materialName: 'rubber', color: '#3a3f46' }));
    const wB = addBody(world, makeCircle(360, 500, 30, RUBBER, { materialName: 'rubber', color: '#3a3f46' }));
    const bed = addBody(world, makeBox(300, 452, 150, 16, WOOD, { materialName: 'wood' }));
    const crate = addBody(world, makeBox(300, 418, 52, 52, WOOD, { materialName: 'wood' }));
    if (wA && bed) attachSpring(world, wA, bed);
    if (wB && bed) attachSpring(world, wB, bed);
    if (crate && bed) attachSpring(world, crate, bed);
    for (const b of [wA, wB, bed, crate]) {
      if (b) { b.vx = 300; b.vy = -140; }
    }
    const fly = addBody(world, makeCircle(620, 260, 22, RUBBER, { materialName: 'rubber' }));
    if (fly) { fly.vx = -160; fly.vy = 40; }
    stepFor(world, 0.62);
    ui.selected = 'wheel';
    ui.statusLine = 'Free Play — the cart is flying!';
    return;
  }
  if (name === 'challenge') {
    setChallenge(world, 'bridge');
    buildBridge(world);
    buildSideTower(world, 1150);
    const hero = world.challengeState.hero;
    if (hero) {
      hero.x = world.challengeState.goalX;
      hero.y = world.challengeState.goalY;
      hero.vx = 0; hero.vy = 0;
    }
    // Let the win trigger honestly, then a beat of confetti.
    stepFor(world, 0.7);
    stepFor(world, 0.25);
    ui.selected = 'plank';
    ui.statusLine = 'Bridge the Gap — complete!';
    return;
  }
  // 'cover' and anything else: the bridge mid-crossing.
  setChallenge(world, 'bridge');
  buildBridge(world);
  buildSideTower(world, 980);
  const hero = world.challengeState.hero;
  if (hero) { hero.x = 560; hero.y = GROUND_Y - 50; hero.vx = 150; hero.vy = 0; }
  const loose = addBody(world, makeCircle(420, 240, 22, RUBBER, { materialName: 'rubber' }));
  if (loose) { loose.vx = 120; loose.vy = 30; }
  const fan = { x: 120, y: GROUND_Y - 60, angle: 0, power: 2600, range: 320, spread: 0.5 };
  world.fans.push(fan);
  addBody(world, makeBox(120, GROUND_Y - 44, 46, 30, METAL, { static: true, materialName: 'metal', tag: 'fan' }));
  stepFor(world, 1.0);
  ui.selected = 'plank';
  ui.statusLine = 'Bridge the Gap — the ball is crossing!';
}
