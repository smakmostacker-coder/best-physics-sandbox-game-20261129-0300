// Tumbleyard physics: a small verlet engine written for this game.
// Bodies are clouds of point masses tied together by distance constraints;
// a box is four corner points plus its diagonals, a ball is a hub with a ring,
// a plank is two points with a thick skin. Constraints that stretch past their
// breaking strain snap, so towers really do collapse and bridges really fail.
import { GROUND_Y, STEP_DT } from './config.js';

export function createWorld(width, height) {
  return {
    width,
    height,
    gravity: 980,
    time: 0,
    particles: [],
    constraints: [],
    bodies: [],
    statics: [], // solid rectangles: {x, y, w, h, material} — the platform, cliffs, hills
    nextBodyId: 1,
    impacts: [], // {x, y, strength} filled each step for sound + sparks
    breaks: [], // {x, y} filled each step when a constraint snaps
    drag: null, // {particle, x, y} while the mouse holds a part
    iterations: 3,
  };
}

// A solid, immovable rectangle the parts rest on: the platform under the
// tower, the cliffs under the bridge, the hills on the buggy's road. A
// rectangle has one unambiguous push-out direction per face, so a crate
// stacked on it stays stacked — a rod edge cannot say the same.
export function addStaticBox(world, x, y, w, h, material = 'metal') {
  const box = { x, y, w, h, material };
  world.statics.push(box);
  return box;
}

export function addParticle(world, x, y, options = {}) {
  const p = {
    x, y, px: x, py: y,
    invMass: options.pinned ? 0 : 1 / (options.mass ?? 1),
    radius: options.radius ?? 5,
    pinned: !!options.pinned,
    friction: options.friction ?? 0.5,
    bounce: options.bounce ?? 0.2,
    bodyId: options.bodyId ?? 0,
    kind: options.kind ?? 'point',
  };
  world.particles.push(p);
  return p;
}

export function addConstraint(world, a, b, options = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const c = {
    a, b,
    rest: options.rest ?? Math.hypot(dx, dy),
    stiffness: options.stiffness ?? 1,
    breakAt: options.breakAt ?? Infinity, // stretch multiple of rest that snaps it
    bodyId: options.bodyId ?? 0,
    kind: options.kind ?? 'rod',
  };
  world.constraints.push(c);
  return c;
}

export function removeBody(world, body) {
  world.particles = world.particles.filter((p) => p.bodyId !== body.id);
  world.constraints = world.constraints.filter(
    (c) => c.bodyId !== body.id && c.a.bodyId !== body.id && c.b.bodyId !== body.id,
  );
  world.bodies = world.bodies.filter((b) => b !== body);
  if (world.drag && world.drag.particle.bodyId === body.id) world.drag = null;
}

export function bodyCenter(body) {
  let x = 0;
  let y = 0;
  for (const p of body.particles) { x += p.x; y += p.y; }
  const n = Math.max(1, body.particles.length);
  return { x: x / n, y: y / n };
}

export function bodySpeed(body) {
  let s = 0;
  for (const p of body.particles) {
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    s = Math.max(s, Math.hypot(vx, vy));
  }
  return s;
}

// One fixed step. Substeps keep fast balls from tunnelling through planks.
export function stepWorld(world, dt = STEP_DT) {
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    integrateParticles(world, h);
    solveConstraints(world);
    collideParticles(world);
    collideRods(world);
    collideStatics(world);
    settleSlowParticles(world);
  }
  world.time += dt;
}

// Solid rectangles: push a point out along the face it penetrated least.
// A point resting on top is supported, like on the floor.
function collideStatics(world) {
  for (const p of world.particles) {
    if (p.pinned) continue;
    for (const s of world.statics) {
      const left = s.x - p.radius;
      const right = s.x + s.w + p.radius;
      const top = s.y - p.radius;
      const bottom = s.y + s.h + p.radius;
      if (p.x <= left || p.x >= right || p.y <= top || p.y >= bottom) continue;
      const pushLeft = p.x - left;
      const pushRight = right - p.x;
      const pushUp = p.y - top;
      const pushDown = bottom - p.y;
      const min = Math.min(pushLeft, pushRight, pushUp, pushDown);
      const before = Math.hypot(p.y - p.py, p.x - p.px);
      if (min === pushUp) {
        p.supported = true;
        p.y = top;
        if (before > 3.5) world.impacts.push({ x: p.x, y: p.y, strength: Math.min(1, before / 22) });
        p.py = p.y + (p.y - p.py) * p.bounce;
        p.px = p.x - (p.x - p.px) * (1 - p.friction * 0.25);
      } else if (min === pushDown) {
        p.y = bottom;
      } else if (min === pushLeft) {
        p.x = left;
      } else {
        p.x = right;
      }
    }
  }
}

// Resting parts should rest. A supported point creeping slower than a crawl
// has its leftover velocity mostly bled off each substep, so a stack of
// crates settles instead of jittering itself apart one contact at a time.
// Only points something is actually holding up are damped — a falling part
// is never supported, so it accelerates freely.
function settleSlowParticles(world) {
  for (const p of world.particles) {
    if (p.pinned || !p.supported) continue;
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    if (Math.hypot(vx, vy) < 0.6) {
      p.px = p.x - vx * 0.2;
      p.py = p.y - vy * 0.2;
    }
  }
}

function integrateParticles(world, h) {
  const g = world.gravity * h * h;
  for (const p of world.particles) {
    p.supported = false;
    if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
    const vx = (p.x - p.px) * 0.995;
    const vy = (p.y - p.py) * 0.995;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + g;
  }
  // The mouse drag is a spring from a pinned point to the grabbed particle.
  if (world.drag) {
    const d = world.drag;
    const p = d.particle;
    if (!p.pinned) {
      p.x += (d.x - p.x) * 0.35;
      p.y += (d.y - p.y) * 0.35;
    }
  }
}

function solveConstraints(world) {
  const dead = [];
  for (let i = 0; i < world.iterations; i++) {
    for (const c of world.constraints) {
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      if (dist > c.rest * c.breakAt) { dead.push(c); continue; }
      const diff = ((dist - c.rest) / dist) * c.stiffness;
      const w = c.a.invMass + c.b.invMass;
      if (w === 0) continue;
      const fa = (c.a.invMass / w) * diff;
      const fb = (c.b.invMass / w) * diff;
      c.a.x += dx * fa;
      c.a.y += dy * fa;
      c.b.x -= dx * fb;
      c.b.y -= dy * fb;
    }
  }
  if (dead.length > 0) {
    for (const c of dead) {
      world.breaks.push({ x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 });
      // A snapped rod leaves its body too, so the body knows it broke.
      const owner = world.bodies.find((b) => b.id === c.bodyId);
      if (owner) owner.constraints = owner.constraints.filter((x) => x !== c);
    }
    world.constraints = world.constraints.filter((c) => !dead.includes(c));
  }
}

// Rod collision: a plank or a box edge is a real surface, not just two points.
// Every loose particle is pushed out of the capsule around each edge rod of
// another body, so balls rest on planks and crates stack on their edges.
function collideRods(world) {
  const byId = new Map(world.bodies.map((b) => [b.id, b]));
  const rods = world.constraints.filter((c) => {
    const body = byId.get(c.bodyId);
    // Only real surfaces: box and chassis edges and plank rods. A box's
    // diagonals run through its interior and must never shove other parts.
    return body && (body.kind === 'box' || body.kind === 'plank' || body.kind === 'car')
      && (c.kind === 'edge' || c.kind === 'rod');
  });
  // A point bolted to a rod's end (two deck planks joined end to end) rests
  // exactly on that rod: the rod must not shove it to one side or the deck
  // tears itself apart on the first step.
  const linked = new Set();
  for (const c of world.constraints) linked.add(pairKey(c.a, c.b));
  for (const p of world.particles) {
    if (p.pinned) continue;
    for (const c of rods) {
      if (c.a.bodyId === p.bodyId || c.b.bodyId === p.bodyId) continue;
      if (linked.has(pairKey(p, c.a)) || linked.has(pairKey(p, c.b))) continue;
      const body = byId.get(c.bodyId);
      const rodR = body.kind === 'plank' ? 5 : 3;
      const abx = c.b.x - c.a.x;
      const aby = c.b.y - c.a.y;
      const len2 = abx * abx + aby * aby;
      if (len2 === 0) continue;
      let t = ((p.x - c.a.x) * abx + (p.y - c.a.y) * aby) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = c.a.x + abx * t;
      const cy = c.a.y + aby * t;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const min = p.radius + rodR;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      // A point resting exactly on a rod has no well-defined push direction:
      // use the rod's normal (up by default, or the side the point came
      // from) instead of dividing by a near-zero distance.
      let dist = Math.sqrt(d2);
      let nx;
      let ny;
      if (dist < 0.5) {
        const len = Math.sqrt(len2);
        nx = -aby / len;
        ny = abx / len;
        // Point the normal toward the side the particle came from; when
        // that is ambiguous, push upward (the usual case for stacking).
        const side = (p.px - cx) * nx + (p.py - cy) * ny;
        if (side < 0 || (Math.abs(side) < 0.001 && ny > 0)) { nx = -nx; ny = -ny; }
        dist = 0.5;
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }
      const push = min - dist;
      const before = Math.hypot(p.y - p.py, p.x - p.px);
      p.supported = true;
      p.x += nx * push;
      p.y += ny * push;
      // Grip: bleed off the part of the velocity that slides along the rod,
      // so crates stack instead of skating off each other.
      const len = Math.sqrt(len2);
      const tx = abx / len;
      const ty = aby / len;
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      const vt = vx * tx + vy * ty;
      p.px += tx * vt * 0.4;
      p.py += ty * vt * 0.4;
      // A hard hit on a surface makes a sound, like the floor does.
      if (before > 3.5) {
        world.impacts.push({ x: p.x, y: p.y, strength: Math.min(1, before / 22) });
      }
    }
  }
}

function collideParticles(world) {
  const ground = GROUND_Y;
  for (const p of world.particles) {
    // Floor.
    if (p.y + p.radius > ground) {
      p.supported = true;
      const vy = p.y - p.py;
      p.y = ground - p.radius;
      if (Math.abs(vy) > 2.2) world.impacts.push({ x: p.x, y: ground, strength: Math.min(1, Math.abs(vy) / 26) });
      p.py = p.y + vy * p.bounce;
      p.px = p.x - (p.x - p.px) * (1 - p.friction * 0.25);
    }
    // Side walls.
    if (p.x - p.radius < 0) { p.x = p.radius; p.px = p.x + (p.x - p.px) * p.bounce; }
    if (p.x + p.radius > world.width) { p.x = world.width - p.radius; p.px = p.x + (p.x - p.px) * p.bounce; }
    // Ceiling, soft.
    if (p.y - p.radius < 64) { p.y = 64 + p.radius; }
  }
  collidePairs(world);
}

// Particle-particle collisions through a coarse grid, so a few hundred
// points stay cheap. Only points of different bodies push each other apart.
function collidePairs(world) {
  const cell = 28;
  const grid = new Map();
  for (const p of world.particles) {
    const key = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
    let bucket = grid.get(key);
    if (!bucket) { bucket = []; grid.set(key, bucket); }
    bucket.push(p);
  }
  // Points already tied by a rod (bolted plank ends, rope links) must not
  // also shove each other apart, or the joint explodes.
  const linked = new Set();
  for (const c of world.constraints) linked.add(pairKey(c.a, c.b));
  const seen = new Set();
  for (const p of world.particles) {
    const cx = Math.floor(p.x / cell);
    const cy = Math.floor(p.y / cell);
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const bucket = grid.get(`${gx},${gy}`);
        if (!bucket) continue;
        for (const q of bucket) {
          if (q === p || q.bodyId === p.bodyId) continue;
          const key = pairKey(p, q);
          if (seen.has(key) || linked.has(key)) continue;
          seen.add(key);
          pushApart(world, p, q);
        }
      }
    }
  }
}

let pairCounter = 0;
const pairIds = new WeakMap();
function pairKey(a, b) {
  let ia = pairIds.get(a);
  if (ia === undefined) { ia = ++pairCounter; pairIds.set(a, ia); }
  let ib = pairIds.get(b);
  if (ib === undefined) { ib = ++pairCounter; pairIds.set(b, ib); }
  return ia < ib ? `${ia}:${ib}` : `${ib}:${ia}`;
}

function pushApart(world, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = a.radius + b.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return;
  // Push direction: from a to b. Coincident points (two crates sharing a
  // corner) have no direction from their positions, so use the direction
  // they were moving apart in; if they are also at rest relative to each
  // other, leave them — a fixed +x shove here ratchets a whole tower
  // sideways one contact at a time.
  let dist = Math.sqrt(d2);
  let ux;
  let uy;
  if (dist < 1) {
    ux = b.px - a.px;
    uy = b.py - a.py;
    const ul = Math.hypot(ux, uy);
    if (ul < 0.5) return;
    ux /= ul;
    uy /= ul;
    dist = 0.5;
  } else {
    ux = dx / dist;
    uy = dy / dist;
  }
  const overlap = min - dist;
  const w = a.invMass + b.invMass;
  if (w === 0) return;
  a.supported = true;
  b.supported = true;
  const fa = (a.invMass / w) * overlap;
  const fb = (b.invMass / w) * overlap;
  a.x -= ux * fa;
  a.y -= uy * fa;
  b.x += ux * fb;
  b.y += uy * fb;
  const impact = Math.abs((b.x - b.px) - (a.x - a.px)) + Math.abs((b.y - b.py) - (a.y - a.py));
  if (impact > 3.5) {
    world.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, impact / 22) });
  }
}

// Spin a wheel body: push each rim point sideways around the hub.
export function driveWheel(world, wheel, power, dt) {
  const hub = wheel.particles[0];
  const accel = power * 2600 * dt;
  for (let i = 1; i < wheel.particles.length; i++) {
    const p = wheel.particles[i];
    const dx = p.x - hub.x;
    const dy = p.y - hub.y;
    const len = Math.hypot(dx, dy) || 1;
    // Tangential direction (perpendicular to the spoke).
    const tx = -dy / len;
    const ty = dx / len;
    p.x += tx * accel * p.invMass;
    p.y += ty * accel * p.invMass;
  }
}
