// Tumbleyard renderer: everything the player sees, drawn on one canvas.
// Sky, ground, the parts, the toolbar and the HUD. Materials get grain, rivets
// and highlights so a pile of parts reads as wood, steel and rubber, not blobs.
import { GROUND_Y, PALETTE, SCENES, TOOLS, TOOLBAR_HEIGHT, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { bodyCenter } from './physics.js';
import {
  GRAVITY_SLIDER, actionButtonRect, sceneButtonRect, toolButtonRect,
} from './toolbar.js';

const CLOUDS = [
  { x: 180, y: 120, s: 1.0 },
  { x: 560, y: 96, s: 0.7 },
  { x: 900, y: 140, s: 1.2 },
  { x: 1150, y: 100, s: 0.6 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = PALETTE.cloud;
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y - 8 * s, 18 * s, 0, Math.PI * 2);
  ctx.arc(x + 48 * s, y, 20 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawBackground(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.75, PALETTE.skyBottom);
  sky.addColorStop(1, '#cfe3d8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Sun.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1120, 130, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,214,107,0.35)';
  ctx.beginPath();
  ctx.arc(1120, 130, 52, 0, Math.PI * 2);
  ctx.fill();
  for (const c of CLOUDS) drawCloud(ctx, c.x, c.y, c.s);
  // Distant hills.
  ctx.fillStyle = '#9db98a';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, GROUND_Y - 90, 480, GROUND_Y);
  ctx.quadraticCurveTo(760, GROUND_Y - 70, 1040, GROUND_Y);
  ctx.quadraticCurveTo(1180, GROUND_Y - 50, 1280, GROUND_Y);
  ctx.lineTo(1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  // Ground: dirt with a grass cap.
  ctx.fillStyle = PALETTE.groundDirt;
  ctx.fillRect(0, GROUND_Y, VIEW_WIDTH, VIEW_HEIGHT - GROUND_Y);
  ctx.fillStyle = PALETTE.groundDirtDark;
  for (let x = 20; x < VIEW_WIDTH; x += 90) {
    ctx.fillRect(x, GROUND_Y + 22, 34, 6);
    ctx.fillRect(x + 48, GROUND_Y + 52, 26, 5);
  }
  ctx.fillStyle = PALETTE.groundGrass;
  ctx.fillRect(0, GROUND_Y, VIEW_WIDTH, 12);
  ctx.fillStyle = '#4c8a3e';
  for (let x = 8; x < VIEW_WIDTH; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 12);
    ctx.lineTo(x + 4, GROUND_Y + 2);
    ctx.lineTo(x + 8, GROUND_Y + 12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBox(ctx, body) {
  const [a, b, c, d] = body.particles;
  const m = body.material === 'metal' ? PALETTE.metal : PALETTE.wood;
  const dark = body.material === 'metal' ? PALETTE.metalDark : PALETTE.woodDark;
  const light = body.material === 'metal' ? '#a8b8c9' : PALETTE.woodLight;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = m;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = dark;
  ctx.stroke();
  // Grain: a line across the middle, and a nail at each corner.
  const cx = (a.x + b.x + c.x + d.x) / 4;
  const cy = (a.y + b.y + c.y + d.y) / 4;
  ctx.beginPath();
  ctx.moveTo((a.x + d.x) / 2, (a.y + d.y) / 2);
  ctx.lineTo((b.x + c.x) / 2, (b.y + c.y) / 2);
  ctx.strokeStyle = light;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = dark;
  for (const p of body.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  void cx; void cy;
}

function drawBall(ctx, body) {
  const hub = body.particles[0];
  const rim = body.particles[1];
  const r = Math.hypot(rim.x - hub.x, rim.y - hub.y);
  const grad = ctx.createRadialGradient(hub.x - r * 0.35, hub.y - r * 0.35, r * 0.1, hub.x, hub.y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, body.color);
  grad.addColorStop(1, shade(body.color, -40));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.stroke();
  // A seam so spin is visible.
  ctx.beginPath();
  ctx.moveTo(hub.x, hub.y);
  ctx.lineTo(rim.x, rim.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPlank(ctx, body) {
  const [a, b] = body.particles;
  const t = body.thickness ?? 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = body.color;
  ctx.lineWidth = t;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.woodDark;
  for (const p of body.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWheel(ctx, body) {
  const hub = body.particles[0];
  const rim = body.particles[1];
  const r = Math.hypot(rim.x - hub.x, rim.y - hub.y);
  ctx.fillStyle = PALETTE.rubber;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b6b7d';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c7d2dc';
  ctx.lineWidth = 3;
  for (let i = 1; i < body.particles.length; i++) {
    const p = body.particles[i];
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd66b';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawRope(ctx, body) {
  ctx.beginPath();
  ctx.moveTo(body.particles[0].x, body.particles[0].y);
  for (let i = 1; i < body.particles.length; i++) ctx.lineTo(body.particles[i].x, body.particles[i].y);
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawCar(ctx, body) {
  drawBox(ctx, body);
  const c = bodyCenter(body);
  // A little cabin on top so the buggy reads as a vehicle, not a crate.
  ctx.fillStyle = PALETTE.carRoof;
  ctx.beginPath();
  ctx.moveTo(c.x - 26, c.y - 16);
  ctx.lineTo(c.x - 14, c.y - 34);
  ctx.lineTo(c.x + 18, c.y - 34);
  ctx.lineTo(c.x + 30, c.y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#bfe3f2';
  ctx.fillRect(c.x - 10, c.y - 31, 24, 14);
}

function drawBody(ctx, body) {
  if (body.kind === 'box') drawBox(ctx, body);
  else if (body.kind === 'ball') drawBall(ctx, body);
  else if (body.kind === 'plank') drawPlank(ctx, body);
  else if (body.kind === 'wheel') drawWheel(ctx, body);
  else if (body.kind === 'rope') drawRope(ctx, body);
  else if (body.kind === 'car') drawCar(ctx, body);
}

function drawStatics(ctx, world) {
  for (const s of world.statics) {
    ctx.fillStyle = PALETTE.metal;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = PALETTE.metalDark;
    ctx.fillRect(s.x, s.y, s.w, 4);
    ctx.fillRect(s.x, s.y, 4, s.h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, 3);
    // Rivets along the top edge.
    ctx.fillStyle = '#3d4a57';
    for (let x = s.x + 16; x < s.x + s.w - 8; x += 42) {
      ctx.beginPath();
      ctx.arc(x, s.y + 12, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBolts(ctx, world) {
  ctx.fillStyle = '#ffd66b';
  ctx.strokeStyle = '#8a6d1f';
  ctx.lineWidth = 1.5;
  for (const c of world.constraints) {
    if (c.kind !== 'bolt') continue;
    const mx = (c.a.x + c.b.x) / 2;
    const my = (c.a.y + c.b.y) / 2;
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawFlag(ctx, scene) {
  if (!scene || !scene.flag) return;
  const f = scene.flag;
  ctx.strokeStyle = '#5b6b7d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(f.x, f.y);
  ctx.lineTo(f.x, f.y - 92);
  ctx.stroke();
  const wave = Math.sin(Date.now() / 300) * 4;
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 92);
  ctx.lineTo(f.x + 44, f.y - 80 + wave);
  ctx.lineTo(f.x, f.y - 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#22303c';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLAG', f.x + 22, f.y - 98);
}

function drawEffects(ctx, game) {
  for (const e of game.effects) {
    const t = e.life / e.maxLife;
    if (e.kind === 'spark') {
      ctx.fillStyle = `rgba(255,214,107,${t})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 3 + (1 - t) * 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'puff') {
      ctx.fillStyle = `rgba(160,120,70,${t * 0.6})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 6 + (1 - t) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawDragPreview(ctx, game) {
  const input = game.input;
  const world = game.world;
  if (world.drag) {
    ctx.beginPath();
    ctx.moveTo(input.mouse.x, input.mouse.y);
    ctx.lineTo(world.drag.particle.x, world.drag.particle.y);
    ctx.strokeStyle = 'rgba(255,214,107,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (input.dragStart && (game.state.tool === 'plank' || game.state.tool === 'rope')) {
    ctx.beginPath();
    ctx.moveTo(input.dragStart.x, input.dragStart.y);
    ctx.lineTo(input.mouse.x, input.mouse.y);
    ctx.strokeStyle = game.state.tool === 'plank' ? 'rgba(176,122,69,0.7)' : 'rgba(201,168,106,0.9)';
    ctx.lineWidth = game.state.tool === 'plank' ? 10 : 3;
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (game.state.tool === 'joint' && input.jointFirst) {
    ctx.beginPath();
    ctx.arc(input.jointFirst.x, input.jointFirst.y, 10, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd66b';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawToolIcon(ctx, id, x, y) {
  ctx.strokeStyle = '#eef3f6';
  ctx.fillStyle = '#eef3f6';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  if (id === 'box') { ctx.strokeRect(x - 9, y - 9, 18, 18); }
  else if (id === 'ball') { ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke(); }
  else if (id === 'plank') {
    ctx.beginPath(); ctx.moveTo(x - 12, y + 8); ctx.lineTo(x + 12, y - 8); ctx.lineWidth = 5; ctx.stroke();
  } else if (id === 'wheel') {
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10); ctx.stroke();
  } else if (id === 'rope') {
    ctx.beginPath(); ctx.moveTo(x - 12, y - 10);
    ctx.quadraticCurveTo(x - 4, y + 6, x + 4, y - 6);
    ctx.quadraticCurveTo(x + 10, y + 8, x + 12, y - 4); ctx.stroke();
  } else if (id === 'joint') {
    ctx.beginPath(); ctx.arc(x - 7, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 7, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.stroke();
  } else if (id === 'grab') {
    ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x + 8, y + 2); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x + 2, y + 10); ctx.lineTo(x - 2, y + 10); ctx.lineTo(x - 2, y + 2); ctx.lineTo(x - 8, y + 2); ctx.closePath(); ctx.fill();
  } else if (id === 'delete') {
    ctx.beginPath(); ctx.moveTo(x - 8, y - 8); ctx.lineTo(x + 8, y + 8); ctx.moveTo(x + 8, y - 8); ctx.lineTo(x - 8, y + 8); ctx.lineWidth = 3; ctx.stroke();
  } else if (id === 'wrecker') {
    ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y + 6, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawToolbar(ctx, game) {
  ctx.fillStyle = PALETTE.toolbar;
  ctx.fillRect(0, 0, VIEW_WIDTH, TOOLBAR_HEIGHT);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, TOOLBAR_HEIGHT - 2, VIEW_WIDTH, 2);
  // Tool buttons.
  TOOLS.forEach((tool, i) => {
    const r = toolButtonRect(i);
    const selected = game.state.tool === tool.id;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fillStyle = selected ? '#f2b705' : PALETTE.toolbarButton;
    ctx.fill();
    if (selected) { ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    drawToolIcon(ctx, tool.id, r.x + r.w / 2, r.y + 20);
    ctx.fillStyle = selected ? '#22303c' : PALETTE.toolbarText;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tool.label, r.x + r.w / 2, r.y + 42);
    ctx.fillStyle = PALETTE.toolbarMuted;
    ctx.font = '9px sans-serif';
    ctx.fillText(`[${tool.key}]`, r.x + r.w / 2, r.y + 51);
  });
  // Scene buttons.
  SCENES.forEach((scene, i) => {
    const r = sceneButtonRect(i);
    const selected = game.scene && game.scene.id === scene.id;
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fillStyle = selected ? '#43aa4d' : PALETTE.toolbarButton;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${scene.label} [${scene.key}]`, r.x + r.w / 2, r.y + 16);
  });
  // Gravity slider.
  const s = GRAVITY_SLIDER;
  ctx.fillStyle = PALETTE.toolbarMuted;
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`GRAVITY ${(game.state.gravity / 980).toFixed(1)}×`, s.x, s.y - 1);
  ctx.fillStyle = '#31424f';
  roundRect(ctx, s.x, s.y + 2, s.w, 8, 4);
  ctx.fill();
  const t = gravityT(game.state.gravity);
  ctx.fillStyle = PALETTE.hudAccent;
  roundRect(ctx, s.x, s.y + 2, s.w * t, 8, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s.x + s.w * t, s.y + 6, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  // Action buttons.
  const actions = [
    { id: 'pause', label: game.state.paused ? '▶ Play' : '❚❚ Pause' },
    { id: 'reset', label: '↺ Reset' },
    { id: 'clear', label: '✕ Clear' },
  ];
  actions.forEach((a, i) => {
    const r = actionButtonRect(i);
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fillStyle = PALETTE.toolbarButton;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(a.label, r.x + r.w / 2, r.y + 15);
  });
}

function gravityT(g) {
  // Inverse of the slider mapping in input.js: 300..980..1700.
  if (g <= 980) return 0.5 * ((g - 300) / (980 - 300));
  return 0.5 + 0.5 * ((g - 980) / (1700 - 980));
}

function drawHud(ctx, game) {
  const scene = game.scene;
  // Score panel, top right under the toolbar.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, VIEW_WIDTH - 340, TOOLBAR_HEIGHT + 10, 328, 96, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(scene ? scene.title : 'Tumbleyard', VIEW_WIDTH - 326, TOOLBAR_HEIGHT + 30);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '12px sans-serif';
  const score = scene ? scene.score(game.world) : { text: '' };
  ctx.fillText(score.text, VIEW_WIDTH - 326, TOOLBAR_HEIGHT + 52);
  ctx.fillStyle = PALETTE.toolbarMuted;
  ctx.font = '11px sans-serif';
  if (scene) {
    // Wrap the goal over two lines so it never runs past the panel.
    const words = scene.goal.split(' ');
    const lines = [''];
    for (const w of words) {
      if ((lines[lines.length - 1] + ' ' + w).trim().length > 52) lines.push(w);
      else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
    }
    lines.slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, VIEW_WIDTH - 326, TOOLBAR_HEIGHT + 70 + i * 13);
    });
  }
  // Bottom hint bar.
  ctx.fillStyle = 'rgba(20,30,38,0.65)';
  roundRect(ctx, 12, VIEW_HEIGHT - 34, 620, 24, 8);
  ctx.fill();
  const tool = TOOLS.find((t) => t.id === game.state.tool);
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${tool ? tool.label : ''}: ${tool ? tool.hint : ''}   •   Space pause   •   R reset   •   C clear`,
    22, VIEW_HEIGHT - 17,
  );
  // Paused banner. Frozen screenshot frames never show it: the shot is
  // the game mid-action, not a pause screen.
  if (game.state.paused && !game.shotMode) {
    ctx.fillStyle = 'rgba(20,30,38,0.55)';
    ctx.fillRect(0, TOOLBAR_HEIGHT, VIEW_WIDTH, VIEW_HEIGHT - TOOLBAR_HEIGHT);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press Space to play', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  }
}

export function renderGame(ctx, game) {
  drawBackground(ctx);
  drawStatics(ctx, game.world);
  for (const body of game.world.bodies) drawBody(ctx, body);
  drawBolts(ctx, game.world);
  drawFlag(ctx, game.scene);
  drawEffects(ctx, game);
  drawDragPreview(ctx, game);
  drawToolbar(ctx, game);
  drawHud(ctx, game);
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}
