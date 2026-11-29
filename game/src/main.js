// TOPPLE TOWN — boot and game loop. In live play the loop steps the physics
// on a fixed clock and draws every frame; with ?shot=<name>&seed=<n> it stages
// one deterministic scene, draws it once and stops, so a screenshot is a real
// render of the game's own code at a fixed moment.
import { CANVAS_WIDTH, CANVAS_HEIGHT, STEP } from './config.js';
import { createWorld, setupFreePlay, tickWorld, spawnDust } from './world.js';
import { render } from './render.js';
import { createUi, bindInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;

const world = createWorld(seed);
const ui = createUi();
const audio = createAudio();
setupFreePlay(world);

// Impacts worth hearing and seeing: dust where bodies hit hard.
world.onImpact = (x, y, strength) => {
  spawnDust(world, x, y, strength);
  audio.thud(strength);
};
world.onSound = (name) => {
  if (name === 'boom') audio.boom();
  else if (name === 'splash') audio.splash();
  else if (name === 'win') audio.win();
};

bindInput(canvas, world, ui, audio);

if (shotName) {
  // A screenshot scene: fixed seed, fixed steps, one frame, no loop.
  stageShot(shotName, world, ui);
  render(ctx, world, ui);
  document.title = `TOPPLE TOWN — shot ${shotName}`;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!ui.paused) {
      acc += dt;
      while (acc >= STEP) {
        tickWorld(world, STEP);
        acc -= STEP;
      }
    }
    render(ctx, world, ui);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
