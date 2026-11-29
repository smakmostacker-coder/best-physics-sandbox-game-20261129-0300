// Tumbleyard part factory: every thing the player can spawn, built from the
// physics engine's points and rods. A body is just a named bundle of particles
// and constraints plus the numbers the renderer needs to draw it.
import { MATERIALS } from './config.js';
import { addConstraint, addParticle } from './physics.js';

function newBody(world, kind, material, extra = {}) {
  const body = {
    id: world.nextBodyId++,
    kind,
    material,
    color: MATERIALS[material].color,
    particles: [],
    constraints: [],
    ...extra,
  };
  world.bodies.push(body);
  return body;
}

function link(world, body, a, b, options = {}) {
  const c = addConstraint(world, a, b, { ...options, bodyId: body.id });
  body.constraints.push(c);
  return c;
}

function point(world, body, x, y, options = {}) {
  const m = MATERIALS[body.material];
  const p = addParticle(world, x, y, {
    bodyId: body.id,
    radius: options.radius ?? 5,
    mass: options.mass ?? m.density,
    friction: m.friction,
    bounce: m.bounce,
    pinned: options.pinned ?? false,
    kind: options.kind ?? 'point',
  });
  body.particles.push(p);
  return p;
}

// A crate: four corners, four edges, both diagonals, so it holds its shape
// but can rack and fold when it is hit hard enough.
export function spawnBox(world, cx, cy, size = 46, material = 'wood') {
  const body = newBody(world, 'box', material, { size });
  const h = size / 2;
  const corners = [
    point(world, body, cx - h, cy - h, { radius: 4 }),
    point(world, body, cx + h, cy - h, { radius: 4 }),
    point(world, body, cx + h, cy + h, { radius: 4 }),
    point(world, body, cx - h, cy + h, { radius: 4 }),
  ];
  for (let i = 0; i < 4; i++) link(world, body, corners[i], corners[(i + 1) % 4], { stiffness: 1, kind: 'edge' });
  link(world, body, corners[0], corners[2], { stiffness: 1, kind: 'diag' });
  link(world, body, corners[1], corners[3], { stiffness: 1, kind: 'diag' });
  return body;
}

// A bouncy ball: hub plus a ring of rim points, spokes and ring rods.
export function spawnBall(world, cx, cy, radius = 22, material = 'ball', color = null) {
  const body = newBody(world, 'ball', material, { radius });
  if (color) body.color = color;
  const hub = point(world, body, cx, cy, { radius: 4, mass: 0.6 });
  const rim = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    rim.push(point(world, body, cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, { radius: 5 }));
  }
  for (let i = 0; i < n; i++) {
    link(world, body, hub, rim[i], { stiffness: 1 });
    link(world, body, rim[i], rim[(i + 1) % n], { stiffness: 0.9 });
  }
  return body;
}

// A beam: two end points and one rod. Long beams sag and snap under load.
// A deck plank is built unbreakable (breakAt Infinity): the bridge fails at
// its joints, not by its beams shattering on the first settle.
export function spawnPlank(world, x1, y1, x2, y2, material = 'wood', options = {}) {
  const body = newBody(world, 'plank', material, { thickness: 10 });
  const a = point(world, body, x1, y1, { radius: 5 });
  const b = point(world, body, x2, y2, { radius: 5 });
  // Wood snaps when stretched 12% past its length; metal holds to 25%.
  const breakAt = options.breakAt ?? (material === 'metal' ? 1.25 : 1.12);
  link(world, body, a, b, { stiffness: 1, breakAt });
  return body;
}

// A wheel: hub, rim and spokes, built to be driven by driveWheel().
export function spawnWheel(world, cx, cy, radius = 26) {
  const body = newBody(world, 'wheel', 'rubber', { radius, motor: 0 });
  const hub = point(world, body, cx, cy, { radius: 5, mass: 0.8 });
  const rim = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    rim.push(point(world, body, cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, { radius: 6 }));
  }
  for (let i = 0; i < n; i++) {
    link(world, body, hub, rim[i], { stiffness: 1 });
    link(world, body, rim[i], rim[(i + 1) % n], { stiffness: 1 });
  }
  return body;
}

// A rope: a chain of light points, pinned at its anchor end. The last point
// can be tied to a ball to make a wrecking ball, or left loose as a swing.
export function spawnRope(world, x1, y1, x2, y2, segments = 10) {
  const body = newBody(world, 'rope', 'wood', { segments });
  body.color = '#c9a86a';
  let prev = null;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = point(world, body, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, {
      radius: 3,
      mass: 0.25,
      pinned: i === 0,
    });
    if (prev) link(world, body, prev, p, { stiffness: 1 });
    prev = p;
  }
  return body;
}

// A wrecking ball: a rope pinned to a beam above, with a heavy steel ball
// tied to its free end. Give it a push and it swings.
export function spawnWrecker(world, x, y) {
  const anchorY = 92;
  const rope = spawnRope(world, x, anchorY, x, y - 30, 9);
  const ball = spawnBall(world, x, y, 30, 'metal');
  const end = rope.particles[rope.particles.length - 1];
  const hub = ball.particles[0];
  const tie = addConstraint(world, end, hub, { bodyId: ball.id, stiffness: 1 });
  ball.constraints.push(tie);
  // A beam across the top so the rope visibly hangs from something.
  const beam = spawnPlank(world, x - 90, anchorY, x + 90, anchorY, 'metal');
  for (const p of beam.particles) { p.pinned = true; p.invMass = 0; }
  return { rope, ball, beam };
}

// A drivable buggy: a wooden chassis box on two driven wheels, held to the
// wheels by short axle rods. Hold A / D (or arrow keys) to drive.
export function spawnCar(world, x, y) {
  const body = newBody(world, 'car', 'wood', { length: 96 });
  const hw = 48;
  const hh = 16;
  const corners = [
    point(world, body, x - hw, y - hh, { radius: 5 }),
    point(world, body, x + hw, y - hh, { radius: 5 }),
    point(world, body, x + hw, y + hh, { radius: 5 }),
    point(world, body, x - hw, y + hh, { radius: 5 }),
  ];
  for (let i = 0; i < 4; i++) link(world, body, corners[i], corners[(i + 1) % 4], { stiffness: 1, kind: 'edge' });
  link(world, body, corners[0], corners[2], { stiffness: 1, kind: 'diag' });
  link(world, body, corners[1], corners[3], { stiffness: 1, kind: 'diag' });

  const wheelR = 24;
  const rear = spawnWheel(world, x - hw + 8, y + hh + wheelR - 4, wheelR);
  const front = spawnWheel(world, x + hw - 8, y + hh + wheelR - 4, wheelR);
  rear.motor = 1;
  front.motor = 1;
  // Axles: chassis corners to wheel hubs.
  const axle1 = addConstraint(world, corners[3], rear.particles[0], { bodyId: body.id, stiffness: 0.9 });
  const axle2 = addConstraint(world, corners[2], front.particles[0], { bodyId: body.id, stiffness: 0.9 });
  body.constraints.push(axle1, axle2);
  body.wheels = [rear, front];
  return body;
}

// Bolt two parts together at the two points the player clicked.
export function boltBodies(world, a, b, options = {}) {
  const c = addConstraint(world, a, b, {
    stiffness: 0.9,
    rest: options.rest ?? Math.max(2, Math.hypot(b.x - a.x, b.y - a.y)),
    breakAt: options.breakAt ?? Infinity,
  });
  c.kind = 'bolt';
  return c;
}
