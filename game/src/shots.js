// Tumbleyard screenshot mode: `?shot=<name>` builds one scene, runs the
// physics a fixed number of steps, and freezes it — so every screenshot is a
// real render of the game, taken the same way every time, with the action
// caught mid-flight. No randomness: the same shot always looks the same.
import { STEP_DT } from './config.js';
import { spawnBall } from './bodies.js';
import { driveWheel, stepWorld } from './physics.js';
import { SCENE_BUILDERS } from './scenes.js';

function runSteps(game, count, perStep = null) {
  for (let i = 0; i < count; i++) {
    if (perStep) perStep(i);
    stepWorld(game.world, STEP_DT);
    game.world.impacts.length = 0;
    game.world.breaks.length = 0;
  }
}

const SHOTS = {
  // The cover: the wrecking ball has swung into the tower and crates are
  // tumbling off the platform.
  cover(game) {
    game.loadScene('tower');
    // Two extra balls dropped onto the tower's left side for more chaos.
    spawnBall(game.world, 300, 200, 22, 'ball', '#2e86e4');
    spawnBall(game.world, 520, 140, 20, 'ball', '#43aa4d');
    runSteps(game, 165);
  },
  // The bridge, sagging under four balls, one more still falling onto it.
  bridge(game) {
    game.loadScene('bridge');
    spawnBall(game.world, 600, 150, 20, 'metal');
    spawnBall(game.world, 690, 120, 20, 'metal');
    runSteps(game, 150);
  },
  // The buggy, driven off the ramp and caught mid-air over the hills.
  car(game) {
    game.loadScene('car');
    const car = game.scene.car;
    // Drive for most of the run, then let go: the buggy is caught just
    // past the second hill, mid-air and heading for the flag.
    runSteps(game, 72, (i) => {
      if (i < 68 && car.wheels) {
        for (const w of car.wheels) driveWheel(game.world, w, 1, STEP_DT);
      }
    });
  },
  // Free build: the rope swing mid-swing, balls rolling, house standing.
  free(game) {
    game.loadScene('free');
    spawnBall(game.world, 760, 200, 22, 'ball', '#f2b705');
    runSteps(game, 90);
  },
};

export function applyShot(game, name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  game.state.tool = 'grab';
  shot(game);
  game.state.paused = true;
  game.shotMode = true;
  return true;
}

export function shotNames() {
  return Object.keys(SHOTS);
}
