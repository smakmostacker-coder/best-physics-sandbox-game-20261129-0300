// Tumbleyard input: mouse and keyboard, and what each tool does with a click.
// The game object this wires up lives in main.js: { world, state, selectTool,
// loadScene, togglePause, resetScene, clearAll, setGravity, audio }.
import { GRAVITY_HIGH, GRAVITY_LOW, GRAVITY_NORMAL, SCENES, TOOLS } from './config.js';
import { boltBodies, spawnBall, spawnBox, spawnPlank, spawnRope, spawnWheel, spawnWrecker } from './bodies.js';
import { removeBody } from './physics.js';
import {
  actionAt, gravitySliderHit, gravitySliderValue, inToolbar, sceneAt, toolAt,
} from './toolbar.js';

const BALL_COLORS = ['#e4572e', '#2e86e4', '#43aa4d', '#f2b705', '#8e44ad'];
let ballColorIndex = 0;

export function createInput(game, canvas) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    keys: new Set(),
    dragStart: null, // {x, y} where a drag tool began
    jointFirst: null, // particle picked by the joint tool, awaiting the second
    sliderHeld: false,
  };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function nearestParticle(x, y, maxDist = 34) {
    let best = null;
    let bestD = maxDist;
    for (const p of game.world.particles) {
      if (p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function bodyAt(x, y) {
    let best = null;
    let bestD = 60;
    for (const b of game.world.bodies) {
      if (b.static) continue;
      for (const p of b.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = b; }
      }
    }
    return best;
  }

  function spawnAt(tool, x, y) {
    const world = game.world;
    switch (tool) {
      case 'box': return spawnBox(world, x, y, 46);
      case 'ball': {
        const c = BALL_COLORS[ballColorIndex++ % BALL_COLORS.length];
        return spawnBall(world, x, y, 20 + Math.random() * 8, 'ball', c);
      }
      case 'wheel': return spawnWheel(world, x, y, 26);
      case 'wrecker': return spawnWrecker(world, x, y).ball;
      default: return null;
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    game.audio.unlock();
    const { x, y } = toGameCoords(event);
    input.mouse.x = x; input.mouse.y = y; input.mouse.down = true;
    if (inToolbar(x, y)) {
      const tool = toolAt(x, y);
      if (tool) { game.selectTool(tool); return; }
      const scene = sceneAt(x, y);
      if (scene) { game.loadScene(scene); return; }
      const action = actionAt(x, y);
      if (action === 'pause') { game.togglePause(); return; }
      if (action === 'reset') { game.resetScene(); return; }
      if (action === 'clear') { game.clearAll(); return; }
      if (gravitySliderHit(x, y)) { input.sliderHeld = true; applyGravitySlider(x); return; }
      return;
    }
    if (game.state.paused) return;
    const tool = game.state.tool;
    if (tool === 'plank' || tool === 'rope') {
      input.dragStart = { x, y };
      return;
    }
    if (tool === 'grab') {
      const p = nearestParticle(x, y);
      if (p) game.world.drag = { particle: p, x, y };
      return;
    }
    if (tool === 'delete') {
      const b = bodyAt(x, y);
      if (b) { removeBody(game.world, b); game.audio.pop(); }
      return;
    }
    if (tool === 'joint') {
      const p = nearestParticle(x, y, 40);
      if (!p) { input.jointFirst = null; return; }
      if (!input.jointFirst) { input.jointFirst = p; return; }
      if (input.jointFirst !== p) {
        boltBodies(game.world, input.jointFirst, p);
        game.audio.click();
      }
      input.jointFirst = null;
      return;
    }
    const made = spawnAt(tool, x, y);
    if (made) game.audio.pop();
  });

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toGameCoords(event);
    input.mouse.x = x; input.mouse.y = y;
    if (input.sliderHeld) { applyGravitySlider(x); return; }
    if (game.world.drag) { game.world.drag.x = x; game.world.drag.y = y; }
  });

  canvas.addEventListener('pointerup', (event) => {
    const { x, y } = toGameCoords(event);
    input.mouse.down = false;
    if (input.sliderHeld) { input.sliderHeld = false; return; }
    if (game.world.drag) { game.world.drag = null; return; }
    if (!input.dragStart) return;
    const start = input.dragStart;
    input.dragStart = null;
    const tool = game.state.tool;
    const dist = Math.hypot(x - start.x, y - start.y);
    if (dist < 12) return;
    if (tool === 'plank') {
      spawnPlank(game.world, start.x, start.y, x, y, 'wood');
      game.audio.pop();
    } else if (tool === 'rope') {
      const segments = Math.max(4, Math.min(16, Math.round(dist / 18)));
      spawnRope(game.world, start.x, start.y, x, y, segments);
      game.audio.pop();
    }
  });

  canvas.addEventListener('pointerleave', () => {
    input.mouse.down = false;
    input.sliderHeld = false;
    if (game.world.drag) game.world.drag = null;
    input.dragStart = null;
  });

  function applyGravitySlider(x) {
    const t = gravitySliderValue(x);
    // Slider maps 0..1 onto low..high gravity, normal in the middle.
    const g = t < 0.5
      ? GRAVITY_LOW + (GRAVITY_NORMAL - GRAVITY_LOW) * (t / 0.5)
      : GRAVITY_NORMAL + (GRAVITY_HIGH - GRAVITY_NORMAL) * ((t - 0.5) / 0.5);
    game.setGravity(Math.round(g));
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const k = event.key.toLowerCase();
    input.keys.add(k);
    const tool = TOOLS.find((t) => t.key === k);
    if (tool) { game.selectTool(tool.id); return; }
    const scene = SCENES.find((s) => s.key.toLowerCase() === k);
    if (scene) { game.loadScene(scene.id); return; }
    if (k === ' ') { event.preventDefault(); game.togglePause(); }
    if (k === 'r') game.resetScene();
    if (k === 'c') game.clearAll();
    if (k === 'g') game.cycleGravity();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });

  return input;
}
