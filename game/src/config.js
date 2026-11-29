// TOPPLE TOWN — tunables for the whole game. One place for every number the
// physics, the parts and the challenges share, so a balance change is one edit.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const TOOLBAR_HEIGHT = 84;
export const TOOLBAR_TOP = CANVAS_HEIGHT - TOOLBAR_HEIGHT;
export const GRAVITY = 1400; // px/s^2, tuned so planks feel heavy and balls feel lively
export const STEP = 1 / 60; // fixed physics step, seconds
export const SUBSTEPS = 2; // solver passes per step, keeps tall stacks calm
export const SOLVER_ITERATIONS = 8;
export const MAX_BODIES = 140;
export const KILL_Y = 980; // a body below this line is gone (fell in the river or off the world)
export const DRAG_STIFFNESS = 9000; // mouse-joint spring, N per px of stretch
export const DRAG_DAMPING = 60;

// The river gap in the ground. The left ledge ends at GAP_LEFT, the right
// ledge starts at GAP_RIGHT; the bridge challenge spans exactly this gap.
export const GROUND_Y = 640;
export const GAP_LEFT = 560;
export const GAP_RIGHT = 720;
export const WORLD_LEFT = 24;
export const WORLD_RIGHT = 1256;

// Materials: density is kg per px^2 in the engine's units, restitution is
// bounciness, friction is grip. Wood is light and grippy, metal is heavy and
// slick, stone is heavy and dead, rubber bounces.
export const MATERIALS = {
  wood: { density: 0.0022, restitution: 0.12, friction: 0.75, color: '#b07a3e' },
  metal: { density: 0.006, restitution: 0.05, friction: 0.35, color: '#8d9aa8' },
  stone: { density: 0.005, restitution: 0.02, friction: 0.85, color: '#9a938a' },
  rubber: { density: 0.0016, restitution: 0.72, friction: 0.9, color: '#e2483d' },
  glass: { density: 0.002, restitution: 0.3, friction: 0.2, color: '#9fd8e8' },
};

// Parts the toolbar offers. kind is the shape the engine builds, size is
// [w, h] for a box or [r] for a ball, material picks the tuning above.
export const PARTS = [
  { id: 'ball', label: 'Ball', kind: 'circle', size: [22], material: 'rubber', key: '1' },
  { id: 'box', label: 'Wood Box', kind: 'box', size: [52, 52], material: 'wood', key: '2' },
  { id: 'metal', label: 'Steel Box', kind: 'box', size: [52, 52], material: 'metal', key: '3' },
  { id: 'plank', label: 'Plank', kind: 'box', size: [120, 16], material: 'wood', key: '4' },
  { id: 'wheel', label: 'Wheel', kind: 'circle', size: [30], material: 'rubber', key: '5' },
  { id: 'spring', label: 'Spring', kind: 'spring', size: [0], material: 'metal', key: '6' },
  { id: 'bomb', label: 'Bomb', kind: 'bomb', size: [20], material: 'stone', key: '7' },
  { id: 'fan', label: 'Fan', kind: 'fan', size: [46, 46], material: 'metal', key: '8' },
];

// The three challenges, in the order the toolbar cycles them. Each one names
// its goal line, the scene it builds and how a win is measured.
export const CHALLENGES = {
  free: {
    id: 'free', name: 'Free Play', goal: 'Build anything. Drag parts, stack them, knock them down.',
  },
  bridge: {
    id: 'bridge', name: 'Bridge the Gap', goal: 'Bridge the river so the steel ball rolls into the flag.',
  },
  tower: {
    id: 'tower', name: 'Topple the Tower', goal: 'Knock the tower down. 3 bombs, 3 balls — 5 blocks must fall. Aim high, or bomb the base.',
  },
  ramp: {
    id: 'ramp', name: 'Roll Home', goal: 'Guide the ball into the basket. Build ramps, mind the gap.',
  },
};
export const CHALLENGE_ORDER = ['free', 'bridge', 'tower', 'ramp'];

// Palette for the scene: a late-afternoon sky over a grassy field.
export const SKY = {
  top: '#7ec3e8', mid: '#a8d8f0', bottom: '#f6e3b8',
  sun: '#ffd76a', hillFar: '#8fb573', hillNear: '#6da055',
  grass: '#5da244', dirt: '#8a6a45', river: '#3f8fd2', riverDeep: '#2a6cb0',
};
