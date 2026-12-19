// Boot, input and the game loop. Keyboard, mouse drag and touch buttons
// all feed the same three controls: pitch, bank and throttle.

import { newSortie, stepFlight, bearingToDock, currentDock } from './flight.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
let sortie = newSortie();
const keys = new Set();
let dragSteer = null;

const params = new URLSearchParams(location.search);
const demo = params.get('demo');
if (demo) stageDemoScene(demo);

function stageDemoScene(name) {
  // Deterministic staged scenes so screenshots show the real game at work.
  sortie.phase = 'flying';
  sortie.clock = 42;
  sortie.score = 1450;
  sortie.delivered = 2;
  sortie.missionIndex = 2;
  sortie.fuel = 68;
  sortie.hull = 86;
  sortie.timeLeft = 187;
  const dock = currentDock(sortie);
  const p = sortie.plane;
  if (name === 'title') {
    sortie.phase = 'title';
    p.x = dock.x - Math.sin(0.6) * 1500;
    p.z = dock.z - Math.cos(0.6) * 1500;
    p.y = 170;
    p.heading = 0.6;
  } else if (name === 'ring') {
    p.x = dock.x - Math.sin(2.4) * 520;
    p.z = dock.z - Math.cos(2.4) * 520;
    p.y = 96;
    p.heading = 2.4;
    p.pitch = -0.08;
    p.bank = 0.35;
    p.speed = 64;
    sortie.message = 'Delivered! +820 — next parcel for ' + dock.name + '.';
    sortie.messageUntil = 999;
  } else if (name === 'low') {
    p.x = dock.x - Math.sin(-0.9) * 900;
    p.z = dock.z - Math.cos(-0.9) * 900;
    p.y = 58;
    p.heading = -0.9;
    p.pitch = 0.05;
    p.bank = -0.5;
    p.speed = 88;
    p.throttle = 0.8;
  } else {
    // Cover: high over the archipelago, dock ring ahead.
    p.x = dock.x - Math.sin(0.35) * 1250;
    p.z = dock.z - Math.cos(0.35) * 1250;
    p.y = 210;
    p.heading = 0.35;
    p.pitch = -0.04;
    p.bank = 0.22;
    p.speed = 84;
    p.throttle = 0.72;
  }
}

function readInput() {
  const input = { pitch: 0, bank: 0, throttle: 0 };
  if (keys.has('arrowup') || keys.has('w')) input.pitch += 1;
  if (keys.has('arrowdown') || keys.has('s')) input.pitch -= 1;
  if (keys.has('arrowleft') || keys.has('a')) input.bank -= 1;
  if (keys.has('arrowright') || keys.has('d')) input.bank += 1;
  if (keys.has('shift')) input.throttle += 1;
  if (keys.has('control')) input.throttle -= 1;
  if (dragSteer) {
    input.bank += dragSteer.x;
    input.pitch += dragSteer.y;
  }
  if (demo && sortie.phase === 'flying') {
    // Gentle autopilot holds the staged scene alive for screenshots.
    const rel = wrap(bearingToDock(sortie) - sortie.plane.heading);
    input.bank = Math.max(-0.6, Math.min(0.6, rel * 1.4));
    input.pitch = sortie.plane.y > 190 ? -0.25 : 0.18;
  }
  return input;
}

function wrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function startSortie() {
  sortie = newSortie();
  sortie.phase = 'flying';
  const dock = currentDock(sortie);
  sortie.plane.heading = Math.atan2(dock.x - sortie.plane.x, dock.z - sortie.plane.z);
}

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'enter' && sortie.phase !== 'flying') startSortie();
  keys.add(key);
  if (key.startsWith('arrow')) event.preventDefault();
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

canvas.addEventListener('pointerdown', (event) => {
  if (sortie.phase !== 'flying') {
    startSortie();
    return;
  }
  dragSteer = { x: 0, y: 0, startX: event.clientX, startY: event.clientY };
});
addEventListener('pointermove', (event) => {
  if (!dragSteer) return;
  dragSteer.x = Math.max(-1, Math.min(1, (event.clientX - dragSteer.startX) / 160));
  dragSteer.y = Math.max(-1, Math.min(1, (dragSteer.startY - event.clientY) / 160));
});
addEventListener('pointerup', () => { dragSteer = null; });

function bindTouch(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(key); });
  el.addEventListener('pointerup', () => keys.delete(key));
  el.addEventListener('pointerleave', () => keys.delete(key));
}
bindTouch('btn-left', 'arrowleft');
bindTouch('btn-right', 'arrowright');
bindTouch('btn-up', 'arrowup');
bindTouch('btn-down', 'arrowdown');
bindTouch('btn-throttle', 'shift');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (sortie.phase === 'flying') stepFlight(sortie, readInput(), dt);
  else sortie.clock += dt;
  const view = {
    width: canvas.width,
    height: canvas.height,
    horizon: canvas.height * 0.52 + sortie.plane.pitch * canvas.height * 0.35,
  };
  drawScene(ctx, sortie, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
