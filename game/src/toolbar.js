// Tumbleyard toolbar layout: one source of truth for where every button sits,
// so the renderer draws them where the input handler expects the clicks.
// Left cluster: the nine spawn tools. Right cluster: scene buttons on the top
// row, gravity slider plus pause / reset / clear on the bottom row.
import { SCENES, TOOLS, TOOLBAR_HEIGHT } from './config.js';

export const TOOL_BUTTON_W = 76;
export const TOOL_BUTTON_H = 52;
export const TOOL_GAP = 8;
export const TOOL_X0 = 12;
export const TOOL_Y0 = 6;

export function toolButtonRect(index) {
  return {
    x: TOOL_X0 + index * (TOOL_BUTTON_W + TOOL_GAP),
    y: TOOL_Y0,
    w: TOOL_BUTTON_W,
    h: TOOL_BUTTON_H,
  };
}

export function toolAt(x, y) {
  if (y < TOOL_Y0 || y > TOOL_Y0 + TOOL_BUTTON_H) return null;
  for (let i = 0; i < TOOLS.length; i++) {
    const r = toolButtonRect(i);
    if (x >= r.x && x <= r.x + r.w) return TOOLS[i].id;
  }
  return null;
}

export const RIGHT_X0 = 780;
export const SCENE_BUTTON_W = 104;
export const SCENE_BUTTON_H = 24;
export const ACTION_BUTTON_W = 64;

export function sceneButtonRect(index) {
  return {
    x: RIGHT_X0 + index * (SCENE_BUTTON_W + 6),
    y: 6,
    w: SCENE_BUTTON_W,
    h: SCENE_BUTTON_H,
  };
}

export function sceneAt(x, y) {
  for (let i = 0; i < SCENES.length; i++) {
    const r = sceneButtonRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return SCENES[i].id;
  }
  return null;
}

// Gravity slider, bottom row, left of the action buttons.
export const GRAVITY_SLIDER = { x: RIGHT_X0, y: 36, w: 200, h: 22 };

export function gravitySliderHit(x, y) {
  const s = GRAVITY_SLIDER;
  return x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
}

export function gravitySliderValue(x) {
  const s = GRAVITY_SLIDER;
  return Math.min(1, Math.max(0, (x - s.x) / s.w));
}

const ACTION_NAMES = ['pause', 'reset', 'clear'];

export function actionButtonRect(index) {
  return {
    x: RIGHT_X0 + 212 + index * (ACTION_BUTTON_W + 6),
    y: 36,
    w: ACTION_BUTTON_W,
    h: 22,
  };
}

export function actionAt(x, y) {
  for (let i = 0; i < ACTION_NAMES.length; i++) {
    const r = actionButtonRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return ACTION_NAMES[i];
  }
  return null;
}

export function inToolbar(x, y) {
  return y >= 0 && y < TOOLBAR_HEIGHT;
}
