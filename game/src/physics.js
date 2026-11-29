// TOPPLE TOWN — a small 2D rigid-body engine, written for this game. Circles
// and oriented boxes, gravity, friction, restitution, springs, fans and
// explosions. No library: every line below is the game's own physics, tuned
// so towers stand until you mean to knock them down.
import { GRAVITY, STEP, SUBSTEPS, SOLVER_ITERATIONS, DRAG_STIFFNESS, DRAG_DAMPING } from './config.js';

let nextBodyId = 1;

/** A circle body. angle and av still apply (wheels need to spin). */
export function makeCircle(x, y, r, material, opts = {}) {
  const density = material.density;
  const mass = density * Math.PI * r * r;
  return {
    id: nextBodyId++, shape: 'circle', x, y, angle: opts.angle ?? 0,
    vx: 0, vy: 0, av: 0, r,
    invMass: opts.static ? 0 : 1 / mass,
    invInertia: opts.static ? 0 : 1 / (0.5 * mass * r * r),
    restitution: material.restitution, friction: material.friction,
    material: opts.materialName ?? 'rubber', color: opts.color ?? material.color,
    static: !!opts.static, dead: false, asleep: 0, sleeping: false, tag: opts.tag ?? '',
  };
}

/** An oriented box body, w by h, centred on (x, y). */
export function makeBox(x, y, w, h, material, opts = {}) {
  const density = material.density;
  const mass = density * w * h;
  return {
    id: nextBodyId++, shape: 'box', x, y, angle: opts.angle ?? 0,
    vx: 0, vy: 0, av: 0, w, h,
    invMass: opts.static ? 0 : 1 / mass,
    invInertia: opts.static ? 0 : 1 / (mass * (w * w + h * h) / 12),
    restitution: material.restitution, friction: material.friction,
    material: opts.materialName ?? 'wood', color: opts.color ?? material.color,
    static: !!opts.static, dead: false, asleep: 0, sleeping: false, tag: opts.tag ?? '',
  };
}

/** Wake every body near a point (used when a body is deleted: anything that
 * was resting on it must start falling instead of floating in mid-air). */
export function wakeNear(world, x, y, radius) {
  for (const b of world.bodies) {
    if (b.static || b.dead || !b.sleeping) continue;
    if (Math.hypot(b.x - x, b.y - y) < radius) wakeBody(b);
  }
}

/** A spring link between two bodies (or a body and a fixed anchor). */
export function makeSpring(a, b, restLength, stiffness = 420, damping = 14) {
  return { a, b, restLength, stiffness, damping };
}

/** A fan: a static body that blows wind in a cone in front of it. */
export function makeFan(x, y, angle, power = 2600) {
  return { x, y, angle, power, range: 320, spread: 0.5 };
}

function rotate(px, py, cos, sin) {
  return [px * cos - py * sin, px * sin + py * cos];
}

/** The four corners of a box in world space. */
export function boxCorners(b) {
  const cos = Math.cos(b.angle), sin = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([lx, ly]) => {
    const [rx, ry] = rotate(lx, ly, cos, sin);
    return [b.x + rx, b.y + ry];
  });
}

/** Axis-aligned bounds of a body, for the broad phase. */
function bounds(b) {
  if (b.shape === 'circle') return [b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r];
  const cs = boxCorners(b);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of cs) {
    if (x < minX) minX = x; if (y < minY) minY = y;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

function velocityAt(b, px, py) {
  const rx = px - b.x, ry = py - b.y;
  return [b.vx - b.av * ry, b.vy + b.av * rx];
}

function applyImpulse(b, ix, iy, px, py) {
  if (b.invMass === 0) return;
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  const rx = px - b.x, ry = py - b.y;
  b.av += b.invInertia * (rx * iy - ry * ix);
}

/** Wake a body: it moves again, and its sleep counter restarts. */
export function wakeBody(b) {
  b.sleeping = false;
  b.asleep = 0;
}

// ---- narrow phase: one contact is {ax, ay, nx, ny, pen, a, b} ----

function circleCircle(a, b, contacts) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  contacts.push({
    ax: a.x + nx * a.r, ay: a.y + ny * a.r,
    nx, ny, pen: rr - d, a, b,
  });
}

function circleBox(circle, box, contacts) {
  const cos = Math.cos(-box.angle), sin = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const [lx, ly] = rotate(dx, dy, cos, sin);
  const hw = box.w / 2, hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let nx, ny, pen, px, py;
  if (cx === lx && cy === ly) {
    // Centre inside the box: push out along the shallowest axis.
    const pxPen = hw - Math.abs(lx), pyPen = hh - Math.abs(ly);
    if (pxPen < pyPen) {
      nx = lx > 0 ? 1 : -1; ny = 0; pen = pxPen + circle.r;
    } else {
      nx = 0; ny = ly > 0 ? 1 : -1; pen = pyPen + circle.r;
    }
    px = circle.x; py = circle.y;
  } else {
    const ddx = lx - cx, ddy = ly - cy;
    const d = Math.hypot(ddx, ddy);
    if (d >= circle.r) return;
    const [wx, wy] = rotate(ddx / d, ddy / d, Math.cos(box.angle), Math.sin(box.angle));
    nx = wx; ny = wy; pen = circle.r - d;
    const [qx, qy] = rotate(cx, cy, Math.cos(box.angle), Math.sin(box.angle));
    px = box.x + qx; py = box.y + qy;
  }
  contacts.push({ ax: px, ay: py, nx, ny, pen, a: box, b: circle });
}

function projectOnto(corners, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const [x, y] of corners) {
    const d = x * ax + y * ay;
    if (d < min) min = d; if (d > max) max = d;
  }
  return [min, max];
}

/** Clip a segment against the half-plane dot(p, n) <= c. Returns the kept points. */
function clipSegment(p1, p2, nx, ny, c) {
  const d1 = p1[0] * nx + p1[1] * ny - c;
  const d2 = p2[0] * nx + p2[1] * ny - c;
  const out = [];
  if (d1 <= 0) out.push(p1);
  if (d2 <= 0) out.push(p2);
  if ((d1 < 0 && d2 > 0) || (d1 > 0 && d2 < 0)) {
    const t = d1 / (d1 - d2);
    out.push([p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]);
  }
  return out;
}

function boxBox(a, b, contacts) {
  const before = contacts.length;
  const ca = boxCorners(a), cb = boxCorners(b);
  const axes = [];
  for (const body of [a, b]) {
    const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
    axes.push([cos, sin]);
    axes.push([-sin, cos]);
  }
  let minPen = Infinity, minAxis = null, refBody = null;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = projectOnto(ca, ax, ay);
    const [minB, maxB] = projectOnto(cb, ax, ay);
    const pen = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (pen <= 0) return;
    if (pen < minPen) {
      minPen = pen; minAxis = [ax, ay];
      refBody = (bodyOfAxis(a, b, ax, ay) === a) ? a : b;
    }
  }
  // The contact normal points from A to B, whatever the axis's own direction.
  let nx = minAxis[0], ny = minAxis[1];
  if (nx * (b.x - a.x) + ny * (b.y - a.y) < 0) { nx = -nx; ny = -ny; }
  // Reference face: the face of the axis's body nearest the other body.
  // Incident face: the face of the other body nearest the reference body.
  // Which extreme of the normal that is depends on whose axis it is: the
  // normal points from A to B, so A's nearest face is its maximum projection
  // and B's nearest face is its minimum projection.
  const refCorners = refBody === a ? ca : cb;
  const incCorners = refBody === a ? cb : ca;
  const refIsA = refBody === a;
  const proj = (p) => p[0] * nx + p[1] * ny;
  const refSorted = [...refCorners].sort((p, q) => refIsA ? proj(q) - proj(p) : proj(p) - proj(q));
  const incSorted = [...incCorners].sort((p, q) => refIsA ? proj(p) - proj(q) : proj(q) - proj(p));
  const refFace = [refSorted[0], refSorted[1]];
  const incFace = [incSorted[0], incSorted[1]];
  // Clip the incident segment to the reference face's span along its tangent.
  const refDir = [refFace[1][0] - refFace[0][0], refFace[1][1] - refFace[0][1]];
  const refLen = Math.hypot(refDir[0], refDir[1]) || 1;
  const tx = refDir[0] / refLen, ty = refDir[1] / refLen;
  const t0 = refFace[0][0] * tx + refFace[0][1] * ty;
  const t1 = refFace[1][0] * tx + refFace[1][1] * ty;
  const tMin = Math.min(t0, t1), tMax = Math.max(t0, t1);
  let pts = clipSegment(incFace[0], incFace[1], -tx, -ty, -tMin);
  if (pts.length === 2) pts = clipSegment(pts[0], pts[1], tx, ty, tMax);
  // A kept point's penetration is how far it sits behind the reference face
  // plane. The face's outward normal points toward the other body: that is
  // +n when the reference body is A and -n when it is B, so the sign of the
  // penetration flips with the reference body. (Getting this wrong drops
  // every contact whenever the separating axis belongs to B, and a stack
  // then falls straight through itself.)
  const refC = (refFace[0][0] + refFace[1][0]) / 2;
  const refCy = (refFace[0][1] + refFace[1][1]) / 2;
  const sign = refIsA ? -1 : 1;
  for (const [px, py] of pts) {
    const pen = sign * ((px - refC) * nx + (py - refCy) * ny);
    if (pen > 0) contacts.push({ ax: px, ay: py, nx, ny, pen, a, b });
  }
  if (contacts.length === before) {
    // Clipping kept nothing for this pair: fall back to one contact at the
    // midpoint of the two centres, so an overlapping pair is never left
    // contactless. (Checked against this pair's own count, not the whole
    // array, which already holds other pairs' contacts.)
    contacts.push({ ax: (a.x + b.x) / 2, ay: (a.y + b.y) / 2, nx, ny, pen: minPen, a, b });
  }
}

function bodyOfAxis(a, b, ax, ay) {
  const cosA = Math.cos(a.angle), sinA = Math.sin(a.angle);
  if ((Math.abs(ax - cosA) < 1e-6 && Math.abs(ay - sinA) < 1e-6) ||
      (Math.abs(ax + sinA) < 1e-6 && Math.abs(ay - cosA) < 1e-6)) return a;
  return b;
}

// ---- the world step ----

/** Advance the world one fixed step, in SUBSTEPS substeps for stability. */
export function stepWorld(world, dt = STEP) {
  const sub = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) stepOnce(world, sub);
}

function stepOnce(world, dt) {
  const bodies = world.bodies;
  // Gravity, fans, springs and the mouse joint are forces on velocities.
  // Sleeping bodies feel nothing: they are frozen until something wakes them.
  for (const b of bodies) {
    if (b.static || b.dead || b.sleeping) continue;
    b.vy += GRAVITY * dt;
  }
  for (const fan of world.fans) applyFan(world, fan, dt);
  for (const spring of world.springs) applySpring(spring, dt);
  if (world.drag) applyDrag(world, dt);
  // Integrate.
  for (const b of bodies) {
    if (b.static || b.dead || b.sleeping) continue;
    b.vx *= 0.9995; b.vy *= 0.9995; b.av *= 0.995;
    b.x += b.vx * dt; b.y += b.vy * dt; b.angle += b.av * dt;
  }
  // Collisions: broad phase, narrow phase, then the impulse solver.
  const contacts = [];
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.dead) continue;
    const ba = bounds(a);
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      if (b.dead) continue;
      if (a.static && b.static) continue;
      const bb = bounds(b);
      if (ba[2] < bb[0] || bb[2] < ba[0] || ba[3] < bb[1] || bb[3] < ba[1]) continue;
      if (a.shape === 'circle' && b.shape === 'circle') circleCircle(a, b, contacts);
      else if (a.shape === 'circle') circleBox(a, b, contacts);
      else if (b.shape === 'circle') circleBox(b, a, contacts);
      else boxBox(a, b, contacts);
    }
  }
  for (let it = 0; it < SOLVER_ITERATIONS; it++) {
    for (const c of contacts) solveContact(c, world);
  }
  // Push overlapping bodies apart so stacks do not sink.
  for (const c of contacts) correctPosition(c);
  // Impacts worth a thud and a puff of dust, for the renderer and the audio.
  for (const c of contacts) {
    const [vax, vay] = velocityAt(c.a, c.ax, c.ay);
    const [vbx, vby] = velocityAt(c.b, c.ax, c.ay);
    const vn = (vbx - vax) * c.nx + (vby - vay) * c.ny;
    if (vn < -120 && !c.counted) {
      c.counted = true;
      world.onImpact?.(c.ax, c.ay, -vn, c);
    }
  }
  // Resting bodies fall asleep so towers stop jittering: after 30 slow
  // substeps a body freezes outright — no gravity, no integration, and the
  // positional correction never teleports it (that would sink it). It still
  // carries its real mass in the velocity solver, so a hit cascades through
  // a stack instead of dying on the first sleeping body; the sleep update
  // zeroes its velocity again if the push was small, and wakes it if the
  // push leaves it faster than the freeze threshold.
  for (const b of bodies) {
    if (b.static || b.dead) continue;
    // A tall stack's resting jitter is tens of px/s (the solver's residual),
    // so the freeze threshold has to sit above it: 60 catches a stack that
    // has settled into its limit cycle, while a body in free fall passes
    // through 60 in a few substeps and never freezes mid-air.
    const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 20;
    if (speed < 60) {
      b.asleep += 1;
      if (b.asleep > 30) {
        b.sleeping = true;
        b.vx = 0; b.vy = 0; b.av = 0;
      }
    } else {
      b.asleep = 0;
      b.sleeping = false;
    }
  }
}

function solveContact(c, world) {
  const { a, b, nx, ny } = c;
  // A hard hit wakes a sleeping body before any impulse is sized: something
  // is landing on it, or something it holds up is being knocked away.
  let [vax, vay] = velocityAt(a, c.ax, c.ay);
  let [vbx, vby] = velocityAt(b, c.ax, c.ay);
  const vn0 = (vbx - vax) * nx + (vby - vay) * ny;
  if (vn0 < -40) {
    if (a.sleeping) wakeBody(a);
    if (b.sleeping) wakeBody(b);
  }
  const ra = [c.ax - a.x, c.ay - a.y], rb = [c.ax - b.x, c.ay - b.y];
  const rnA = ra[0] * ny - ra[1] * nx, rnB = rb[0] * ny - rb[1] * nx;
  // A sleeping body still has its real mass in the velocity solver: that is
  // what lets a hit cascade through a stack instead of dying on the first
  // sleeping body. The sleep update (end of stepOnce) zeroes a sleeping
  // body's velocity again if the push was small, so it stays frozen until a
  // real impact arrives; a push that leaves it faster than the sleep
  // threshold wakes it.
  const massSum = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (massSum === 0) return;
  // Normal impulse first, from the relative velocity along the normal.
  [vax, vay] = velocityAt(a, c.ax, c.ay);
  [vbx, vby] = velocityAt(b, c.ax, c.ay);
  let vn = (vbx - vax) * nx + (vby - vay) * ny;
  const e = Math.min(a.restitution, b.restitution);
  const rest = vn < -90 ? e : 0; // restitution only above a speed, or stacks bounce
  let jn = -(vn * (1 + rest)) / massSum;
  if (jn < 0) jn = 0;
  applyImpulse(a, -jn * nx, -jn * ny, c.ax, c.ay);
  applyImpulse(b, jn * nx, jn * ny, c.ax, c.ay);
  // Friction second, from the relative velocity AFTER the normal impulse:
  // the normal impulse at an off-centre point spins the body, which changes
  // the tangential velocity there. Using the stale velocity injects energy
  // and makes stacks slowly spread apart.
  [vax, vay] = velocityAt(a, c.ax, c.ay);
  [vbx, vby] = velocityAt(b, c.ax, c.ay);
  const tx = -ny, ty = nx;
  const vt = (vbx - vax) * tx + (vby - vay) * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -vt / massSum;
  const maxFriction = mu * jn;
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  applyImpulse(a, -jt * tx, -jt * ty, c.ax, c.ay);
  applyImpulse(b, jt * tx, jt * ty, c.ax, c.ay);
}

function correctPosition(c) {
  const { a, b, nx, ny, pen } = c;
  // Sleeping bodies are walls here (unlike in the velocity solver): this is
  // a positional teleport, and moving a sleeping body by teleport would sink
  // it a little every substep. The velocity solver still pushes it with its
  // real mass, and the sleep update wakes it if that push is a real hit.
  const imA = a.sleeping ? 0 : a.invMass, imB = b.sleeping ? 0 : b.invMass;
  const total = imA + imB;
  if (total === 0) return;
  const slop = 0.4;
  // A gentle push: positional correction teleports bodies apart without
  // touching their velocities, so a hard push pumps energy into a stack
  // (gravity pulls them back together, faster each time). 0.2 keeps a stack
  // from sinking while the solver's velocity work does the real holding.
  const push = Math.max(pen - slop, 0) * 0.2;
  if (push <= 0) return;
  a.x -= nx * push * (imA / total);
  a.y -= ny * push * (imA / total);
  b.x += nx * push * (imB / total);
  b.y += ny * push * (imB / total);
}

function applySpring(spring, dt) {
  const a = spring.a, b = spring.b;
  if (a.dead || b.dead) return;
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const nx = dx / dist, ny = dy / dist;
  const stretch = dist - spring.restLength;
  const relV = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  const force = -spring.stiffness * stretch - spring.damping * relV;
  const fx = force * nx, fy = force * ny;
  a.vx -= fx * a.invMass * dt; a.vy -= fy * a.invMass * dt;
  b.vx += fx * b.invMass * dt; b.vy += fy * b.invMass * dt;
}

function applyFan(world, fan, dt) {
  const dirX = Math.cos(fan.angle), dirY = Math.sin(fan.angle);
  for (const b of world.bodies) {
    if (b.static || b.dead) continue;
    const dx = b.x - fan.x, dy = b.y - fan.y;
    const along = dx * dirX + dy * dirY;
    if (along < 0 || along > fan.range) continue;
    const side = Math.abs(dx * -dirY + dy * dirX);
    if (side > 90) continue;
    const falloff = 1 - along / fan.range;
    b.vx += dirX * fan.power * falloff * dt * b.invMass * 60;
    b.vy += dirY * fan.power * falloff * dt * b.invMass * 60;
  }
}

function applyDrag(world, dt) {
  const drag = world.drag;
  const b = drag.body;
  if (!b || b.dead) { world.drag = null; return; }
  if (b.sleeping) wakeBody(b);
  const dx = drag.x - b.x, dy = drag.y - b.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const nx = dx / dist, ny = dy / dist;
  const stretch = Math.min(dist, 160);
  const force = DRAG_STIFFNESS * stretch;
  const relVx = b.vx, relVy = b.vy;
  const fx = force * nx - DRAG_DAMPING * relVx;
  const fy = force * ny - DRAG_DAMPING * relVy;
  b.vx += fx * b.invMass * dt;
  b.vy += fy * b.invMass * dt;
  b.asleep = 0;
}

/** Blow a bomb up: radial impulse, and a report for particles and sound. */
export function explode(world, x, y, radius, power) {
  const hit = [];
  for (const b of world.bodies) {
    if (b.static || b.dead) continue;
    const dx = b.x - x, dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius + 40) continue;
    const falloff = Math.max(0, 1 - d / (radius + 40));
    const nx = d > 0.01 ? dx / d : 0, ny = d > 0.01 ? dy / d : -1;
    const impulse = power * falloff;
    wakeBody(b); // an explosion wakes a sleeping body before it throws it
    b.vx += nx * impulse * b.invMass * 60;
    b.vy += ny * impulse * b.invMass * 60 - impulse * 0.4 * b.invMass * 60;
    b.av += (Math.random() - 0.5) * 6;
    hit.push(b);
  }
  return hit;
}
