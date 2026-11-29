// Tumbleyard: build it, break it, drive it.
// A 2D physics sandbox in a desktop browser: spawn crates, balls, beams,
// wheels and ropes, bolt them together, knock towers down, load a bridge
// until it snaps, and drive a buggy to the flag. Runs offline, no network.
import {
  GRAVITY_HIGH, GRAVITY_LOW, GRAVITY_NORMAL, STEP_DT, VIEW_HEIGHT, VIEW_WIDTH,
} from './config.js';
import { createWorld, driveWheel, stepWorld } from './physics.js';
import { SCENE_BUILDERS } from './scenes.js';
import { createInput } from './input.js';
import { renderGame } from './render.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const game = {
  world: createWorld(VIEW_WIDTH, VIEW_HEIGHT),
  state: { tool: 'grab', paused: false, gravity: GRAVITY_NORMAL },
  scene: null,
  sceneId: 'tower',
  effects: [],
  audio: createAudio(),
  input: null,
  shotMode: false,
  won: false,
};

game.selectTool = (tool) => {
  game.state.tool = tool;
  game.input.jointFirst = null;
};

game.loadScene = (sceneId) => {
  const build = SCENE_BUILDERS[sceneId];
  if (!build) return;
  game.sceneId = sceneId;
  game.scene = build(game.world);
  game.world.gravity = game.state.gravity;
  game.effects = [];
  game.won = false;
  game.state.paused = false;
};

game.togglePause = () => { game.state.paused = !game.state.paused; };
game.resetScene = () => game.loadScene(game.sceneId);
game.clearAll = () => {
  game.world.particles = [];
  game.world.constraints = [];
  game.world.bodies = [];
  game.world.statics = [];
  game.world.drag = null;
  game.effects = [];
};
game.setGravity = (g) => {
  game.state.gravity = g;
  game.world.gravity = g;
};
game.cycleGravity = () => {
  const g = game.state.gravity;
  game.setGravity(g === GRAVITY_NORMAL ? GRAVITY_LOW : g === GRAVITY_LOW ? GRAVITY_HIGH : GRAVITY_NORMAL);
};

game.input = createInput(game, canvas);
game.world.gravity = GRAVITY_NORMAL;
game.loadScene('tower');

// --- the loop ---------------------------------------------------------------
let last = performance.now();
let accumulator = 0;

function driveCar(dt) {
  if (!game.scene || game.scene.id !== 'car' || !game.scene.car) return;
  const keys = game.input.keys;
  const power = (keys.has('d') || keys.has('arrowright') ? 1 : 0)
    - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  if (power === 0) return;
  for (const w of game.scene.car.wheels) driveWheel(game.world, w, power, dt);
}

function drainImpacts() {
  const impacts = game.world.impacts;
  impacts.sort((a, b) => b.strength - a.strength);
  for (const hit of impacts.slice(0, 3)) {
    game.audio.thud(hit.strength);
    if (hit.strength > 0.45) game.effects.push({ kind: 'spark', x: hit.x, y: hit.y - 4, life: 0.35, maxLife: 0.35 });
  }
  impacts.length = 0;
  for (const b of game.world.breaks) {
    game.audio.crack();
    game.effects.push({ kind: 'puff', x: b.x, y: b.y, life: 0.5, maxLife: 0.5 });
  }
  game.world.breaks.length = 0;
}

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!game.state.paused) {
    accumulator += elapsed;
    while (accumulator >= STEP_DT) {
      accumulator -= STEP_DT;
      driveCar(STEP_DT);
      stepWorld(game.world, STEP_DT);
      drainImpacts();
      // The buggy reached the flag: cheer once.
      if (game.scene && game.scene.id === 'car' && !game.won) {
        const score = game.scene.score(game.world);
        if (score.text.startsWith('FLAG REACHED')) {
          game.won = true;
          game.audio.win();
        }
      }
    }
    for (const e of game.effects) e.life -= elapsed;
    game.effects = game.effects.filter((e) => e.life > 0);
  }
  renderGame(ctx, game);
  if (!game.shotMode) requestAnimationFrame(frame);
}

// --- screenshot mode: one frozen frame, no loop -----------------------------
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  if (applyShot(game, shot)) {
    renderGame(ctx, game);
    document.title = `Tumbleyard — shot ${shot}`;
  } else {
    requestAnimationFrame(frame);
  }
} else {
  requestAnimationFrame(frame);
}

// For headless play-testing: window.__game exposes the live state.
window.__game = game;
