// Tumbleyard preset scenes: four starting yards the player picks from the
// toolbar. Each one sets up a little physics puzzle — a tower to knock down,
// a bridge to load until it breaks, a buggy to drive to the flag — and reports
// its own goal, so the yard always shows the player something to beat.
import { GROUND_Y } from './config.js';
import { addConstraint, addParticle, addStaticBox, bodyCenter } from './physics.js';
import {
  boltBodies, spawnBall, spawnBox, spawnCar, spawnPlank, spawnRope,
  spawnWheel, spawnWrecker,
} from './bodies.js';

const BALL_COLORS = ['#e4572e', '#2e86e4', '#43aa4d', '#f2b705', '#8e44ad'];

export function clearScene(world) {
  world.particles = [];
  world.constraints = [];
  world.bodies = [];
  world.statics = [];
  world.drag = null;
  world.breaks = [];
  world.impacts = [];
  world.nextBodyId = 1;
}

function scatterBalls(world, spots) {
  spots.forEach(([x, y, r], i) => {
    spawnBall(world, x, y, r ?? 20, 'ball', BALL_COLORS[i % BALL_COLORS.length]);
  });
}

// --- Tower Siege -----------------------------------------------------------
export function buildTowerScene(world) {
  clearScene(world);
  // A platform of steel to build on, and a crate tower: 4 rows, aligned,
  // with a 10px gap between crates so neighbouring corners never overlap
  // and shove each other sideways.
  addStaticBox(world, 240, GROUND_Y - 24, 360, 24, 'metal');
  const size = 46;
  const pitch = size + 10;
  const platformTop = GROUND_Y - 24;
  for (let row = 0; row < 4; row++) {
    const y = platformTop - 10 - size / 2 - row * pitch;
    const count = row === 3 ? 2 : 4;
    const x0 = 420 - ((count - 1) * pitch) / 2;
    for (let i = 0; i < count; i++) {
      spawnBox(world, x0 + i * pitch, y, size, 'wood');
    }
  }
  // A crown ball on top, worth knocking off.
  const topRowY = platformTop - 10 - size / 2 - 3 * pitch;
  spawnBall(world, 420, topRowY - size / 2 - 8 - 22, 22, 'ball', '#f2b705');
  // The wrecking ball, hung from a beam, ready to be swung.
  const w = spawnWrecker(world, 780, 330);
  // Give the ball a sideways shove so the scene is already in motion.
  for (const p of w.ball.particles) { p.px = p.x - 3.2; }
  scatterBalls(world, [[1050, 620, 20], [1120, 660, 24], [120, 660, 18]]);
  return {
    id: 'tower',
    title: 'Tower Siege',
    goal: 'Knock the crates off the platform — the crown ball counts double.',
    score(world) {
      let down = 0;
      let total = 0;
      let crown = false;
      for (const b of world.bodies) {
        if (b.static) continue;
        if (b.kind !== 'box' && b.kind !== 'ball') continue;
        const c = bodyCenter(b);
        // Off the platform sideways, or down on the ground (a box standing
        // on the platform has its centre at y 667; on the ground, at 697).
        if (b.kind === 'box') {
          total++;
          if (c.y > 690 || c.x < 230 || c.x > 610) down++;
        }
        if (b.kind === 'ball' && b.color === '#f2b705' && c.y > 690) crown = true;
      }
      return { text: `Crates down: ${down} / ${total}${crown ? '  •  Crown ball down!' : ''}`, value: down + (crown ? 2 : 0) };
    },
  };
}

// --- Bridge Test -----------------------------------------------------------
export function buildBridgeScene(world) {
  clearScene(world);
  // Two cliffs with a gap between them; planks bolted across the gap.
  addStaticBox(world, 140, GROUND_Y - 180, 320, 180, 'metal');
  addStaticBox(world, 820, GROUND_Y - 180, 320, 180, 'metal');
  const deckY = GROUND_Y - 180;
  const planks = [];
  const gap = 660;
  const n = 6;
  const seg = gap / n;
  // The deck is built with its working sag already in it — a shallow arc,
  // 28px at the middle — so it settles gently instead of dropping flat and
  // shocking its own rods on the first frames.
  const sagAt = (x) => deckY + 28 * Math.sin((Math.PI * (x - (640 - gap / 2))) / gap);
  for (let i = 0; i < n; i++) {
    const x1 = 640 - gap / 2 + i * seg;
    planks.push(spawnPlank(world, x1, sagAt(x1), x1 + seg + 4, sagAt(x1 + seg + 4), 'wood', { breakAt: Infinity }));
  }
  // Bolt each plank end to the next, and the outer ends to the cliffs.
  // The joints are the weak point: they snap at 15% stretch, so an
  // overloaded deck comes apart at its joints and drops into the gap.
  const deckJoints = [];
  const anchorL = addParticle(world, 640 - gap / 2, deckY, { pinned: true, radius: 4 });
  const anchorR = addParticle(world, 640 + gap / 2, deckY, { pinned: true, radius: 4 });
  deckJoints.push(boltBodies(world, anchorL, planks[0].particles[0]));
  for (let i = 0; i < n - 1; i++) {
    deckJoints.push(boltBodies(world, planks[i].particles[1], planks[i + 1].particles[0], { breakAt: 3.0 }));
    // Truss diagonal: the far end of the next plank back to this plank's
    // start. Triangles, not a chain — the deck holds its shape until the
    // joints give way.
    deckJoints.push(boltBodies(world, planks[i].particles[0], planks[i + 1].particles[1], { breakAt: 1.3 }));
  }
  deckJoints.push(boltBodies(world, planks[n - 1].particles[1], anchorR));
  // Three heavy balls already resting on the deck, one more dropping in
  // from just above it.
  spawnBall(world, 560, deckY - 40, 20, 'metal');
  spawnBall(world, 640, deckY - 40, 20, 'metal');
  spawnBall(world, 720, deckY - 40, 20, 'metal');
  const falling = spawnBall(world, 640, deckY - 160, 24, 'ball', '#e4572e');
  for (const p of falling.particles) { p.py = p.y - 1; }
  scatterBalls(world, [[120, 660, 18], [1160, 660, 22]]);
  return {
    id: 'bridge',
    title: 'Bridge Test',
    goal: 'Drop balls on the bridge (tool 2) — how many can you keep on it before they roll off?',
    score(world) {
      const planks = world.bodies.filter((b) => b.kind === 'plank');
      // The bridge fails at its joints: if any deck joint has snapped out
      // of the world's constraints, the deck has come apart.
      const broken = deckJoints.some((c) => !world.constraints.includes(c));
      // The deck sags under load: measure where it actually is, not where
      // it started, and count the balls resting on it.
      let deckYAvg = deckY;
      if (planks.length > 0) {
        deckYAvg = planks.reduce((s, b) => s + bodyCenter(b).y, 0) / planks.length;
      }
      let onDeck = 0;
      for (const b of world.bodies) {
        if (b.kind !== 'ball') continue;
        const c = bodyCenter(b);
        if (Math.abs(c.y - (deckYAvg - 24)) < 45 && c.x > 300 && c.x < 980) onDeck++;
      }
      return {
        text: broken
          ? `BRIDGE COLLAPSED — it held ${onDeck} balls`
          : `Balls on the bridge: ${onDeck}  •  Bridge holding`,
        value: onDeck,
      };
    },
  };
}

// --- Drive the Buggy -------------------------------------------------------
export function buildCarScene(world) {
  clearScene(world);
  // A jump ramp on the left, rolling hills of pinned crates, a flag at the end.
  const ramp = spawnPlank(world, 240, GROUND_Y, 470, GROUND_Y - 130, 'wood');
  for (const p of ramp.particles) { p.pinned = true; p.invMass = 0; }
  ramp.static = true;
  addStaticBox(world, 590, GROUND_Y - 50, 220, 50, 'metal');
  addStaticBox(world, 850, GROUND_Y - 80, 200, 80, 'metal');
  const car = spawnCar(world, 130, GROUND_Y - 60);
  // A few balls to shove out of the way on the road.
  scatterBalls(world, [[560, 640, 18], [830, 620, 20], [1080, 640, 18]]);
  const flag = { x: 1210, y: GROUND_Y };
  return {
    id: 'car',
    title: 'Drive the Buggy',
    goal: 'Hold A / D (or ← / →) to drive the buggy to the red flag.',
    flag,
    car,
    score(world) {
      const c = bodyCenter(car);
      const dist = Math.max(0, Math.round((c.x - 130) / 10));
      const won = c.x >= flag.x - 30;
      return {
        text: won ? `FLAG REACHED — ${dist} m driven!` : `Distance: ${dist} m  •  Flag at 108 m`,
        value: dist,
      };
    },
  };
}

// --- Free Build ------------------------------------------------------------
export function buildFreeScene(world) {
  clearScene(world);
  // A half-built yard: a little plank house, a rope swing, a wheel and balls.
  const houseBase = GROUND_Y - 4 - 30; // crate resting on the ground
  spawnBox(world, 300, houseBase, 60, 'wood');
  spawnBox(world, 300, houseBase - 70, 60, 'wood');
  const roofBase = houseBase - 70 - 30 - 8; // top edge of the upper crate, clear of it
  const roofL = spawnPlank(world, 252, roofBase, 300, roofBase - 28, 'wood');
  const roofR = spawnPlank(world, 300, roofBase - 28, 348, roofBase, 'wood');
  boltBodies(world, roofL.particles[1], roofR.particles[0]);
  // Rope swing from a beam, with a ball tied on as the seat.
  const beam = spawnPlank(world, 560, 150, 760, 150, 'metal');
  for (const p of beam.particles) { p.pinned = true; p.invMass = 0; }
  const swing = spawnRope(world, 660, 150, 660, 320, 8);
  const seat = spawnBall(world, 660, 348, 20, 'ball', '#f2b705');
  const swingEnd = swing.particles[swing.particles.length - 1];
  const seatHub = seat.particles[0];
  const seatTie = addConstraint(world, swingEnd, seatHub, { bodyId: seat.id, stiffness: 1 });
  seat.constraints.push(seatTie);
  spawnWheel(world, 900, GROUND_Y - 26, 26);
  // A little crate stack to knock over on the right.
  spawnBox(world, 1010, GROUND_Y - 27, 46, 'wood');
  spawnBox(world, 1010, GROUND_Y - 83, 46, 'wood');
  scatterBalls(world, [
    [140, 660, 20], [1080, 620, 24], [1150, 660, 18], [500, 660, 20],
  ]);
  return {
    id: 'free',
    title: 'Free Build',
    goal: 'Build anything — crates, beams, ropes, wheels — then break it.',
    score(world) {
      const parts = world.bodies.filter((b) => !b.static).length;
      return { text: `Parts in the yard: ${parts}`, value: parts };
    },
  };
}

export const SCENE_BUILDERS = {
  tower: buildTowerScene,
  bridge: buildBridgeScene,
  car: buildCarScene,
  free: buildFreeScene,
};
