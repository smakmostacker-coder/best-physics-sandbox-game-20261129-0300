// Tumbleyard: shared constants for the whole game.
// One place for the canvas size, the ground line, the palette and the tool list,
// so the physics, the scenes and the renderer all agree on the same yard.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const TOOLBAR_HEIGHT = 64;
export const GROUND_Y = 724;
export const GRAVITY_NORMAL = 980;
export const GRAVITY_LOW = 300;
export const GRAVITY_HIGH = 1700;
export const STEP_DT = 1 / 60;

export const PALETTE = {
  skyTop: '#7fb6dd',
  skyBottom: '#e8f3fa',
  sun: '#ffd66b',
  cloud: 'rgba(255,255,255,0.85)',
  groundGrass: '#5da24a',
  groundDirt: '#8a5a33',
  groundDirtDark: '#6f4525',
  wood: '#b07a45',
  woodDark: '#8a5c2e',
  woodLight: '#d09a5f',
  metal: '#7d8ea3',
  metalDark: '#5b6b7d',
  rubber: '#2e2a26',
  rope: '#c9a86a',
  redBall: '#e4572e',
  blueBall: '#2e86e4',
  greenBall: '#43aa4d',
  yellowBall: '#f2b705',
  carBody: '#e4572e',
  carRoof: '#c7431f',
  toolbar: '#22303c',
  toolbarButton: '#31424f',
  toolbarButtonHot: '#f2b705',
  toolbarText: '#eef3f6',
  toolbarMuted: '#9fb2bf',
  hudPanel: 'rgba(20,30,38,0.82)',
  hudText: '#f4f8fa',
  hudAccent: '#ffd66b',
  flag: '#e4572e',
};

export const MATERIALS = {
  wood: { color: PALETTE.wood, dark: PALETTE.woodDark, light: PALETTE.woodLight, density: 1.0, friction: 0.6, bounce: 0.15 },
  metal: { color: PALETTE.metal, dark: PALETTE.metalDark, light: '#a8b8c9', density: 1.8, friction: 0.35, bounce: 0.25 },
  rubber: { color: PALETTE.rubber, dark: '#1c1917', light: '#4a443e', density: 1.2, friction: 0.9, bounce: 0.55 },
  ball: { color: PALETTE.redBall, dark: '#b23a1c', light: '#ff8a5c', density: 1.0, friction: 0.5, bounce: 0.5 },
};

// The build toolbar, in order. key = keyboard shortcut, id = tool id.
export const TOOLS = [
  { id: 'box', key: '1', label: 'Box', hint: 'Click to drop a crate' },
  { id: 'ball', key: '2', label: 'Ball', hint: 'Click to drop a ball' },
  { id: 'plank', key: '3', label: 'Plank', hint: 'Drag to lay a beam' },
  { id: 'wheel', key: '4', label: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'rope', key: '5', label: 'Rope', hint: 'Drag from a beam to hang a rope' },
  { id: 'joint', key: '6', label: 'Joint', hint: 'Click two parts to bolt them' },
  { id: 'grab', key: '7', label: 'Grab', hint: 'Drag parts around' },
  { id: 'delete', key: '8', label: 'Delete', hint: 'Click a part to remove it' },
  { id: 'wrecker', key: '9', label: 'Wrecker', hint: 'Click to drop a wrecking ball' },
];

export const SCENES = [
  { id: 'tower', key: 'T', label: 'Tower Siege' },
  { id: 'bridge', key: 'U', label: 'Bridge Test' },
  { id: 'car', key: 'C', label: 'Drive the Buggy' },
  { id: 'free', key: 'F', label: 'Free Build' },
];
