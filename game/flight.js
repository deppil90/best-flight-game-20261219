// Flight model and delivery missions for the island mail plane.
// Throttle, pitch and bank are the pilot's three decisions; fuel, the clock
// and the sea turn them into a sortie.

import { WORLD, islandHeightAt } from './world.js';

export const MISSION_COUNT = 5;

export function newSortie() {
  return {
    phase: 'title', // title | flying | splashed | done
    plane: {
      x: 0, y: 150, z: -600,
      heading: 0, pitch: 0, bank: 0,
      speed: 62, throttle: 0.55,
    },
    fuel: 100,
    hull: 100,
    clock: 0,
    timeLeft: 300,
    delivered: 0,
    score: 0,
    missionIndex: 0,
    message: '',
    messageUntil: 0,
    splashReason: '',
  };
}

export function currentDock(sortie) {
  return WORLD.docks[sortie.missionIndex % WORLD.docks.length];
}

export function distanceToDock(sortie) {
  const dock = currentDock(sortie);
  return Math.hypot(dock.x - sortie.plane.x, dock.z - sortie.plane.z);
}

export function bearingToDock(sortie) {
  const dock = currentDock(sortie);
  const dx = dock.x - sortie.plane.x;
  const dz = dock.z - sortie.plane.z;
  return Math.atan2(dx, dz);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function stepFlight(sortie, input, dt) {
  if (sortie.phase !== 'flying') return;
  const p = sortie.plane;
  sortie.clock += dt;
  sortie.timeLeft -= dt;

  // Throttle spools slowly; speed chases it, pitch trades speed for height.
  p.throttle = clamp(p.throttle + input.throttle * dt * 0.45, 0, 1);
  const targetSpeed = 26 + p.throttle * 92 - p.pitch * 34;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.8);
  p.speed = clamp(p.speed, 18, 128);

  // Pitch and bank ease toward the stick, and the stick centres itself.
  p.pitch = clamp(p.pitch + input.pitch * dt * 0.85, -0.62, 0.62);
  if (input.pitch === 0) p.pitch *= Math.max(0, 1 - dt * 0.7);
  p.bank = clamp(p.bank + input.bank * dt * 1.7, -1, 1);
  if (input.bank === 0) p.bank *= Math.max(0, 1 - dt * 1.6);
  p.heading += p.bank * dt * (0.55 + 26 / Math.max(p.speed, 20));

  const climb = Math.sin(p.pitch) * p.speed - (p.speed < 38 ? (38 - p.speed) * 0.55 : 0);
  p.y += climb * dt;
  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  if (p.y > WORLD.cruiseCeiling) p.y = WORLD.cruiseCeiling;

  sortie.fuel -= dt * (0.22 + p.throttle * 0.55);
  if (sortie.fuel <= 0) {
    sortie.fuel = 0;
    p.throttle = 0;
  }
  if (sortie.timeLeft <= 0) {
    sortie.phase = 'done';
    sortie.splashReason = 'The mail boat beat you home.';
    return;
  }

  // Touching down: gentle on water near the dock delivers the parcel;
  // hard, banked or on land costs hull, and the sea keeps the rest.
  const ground = islandHeightAt(p.x, p.z);
  const surface = Math.max(ground, 0);
  if (p.y <= surface + 4) {
    const gentle = climb > -16 && Math.abs(p.bank) < 0.45 && p.speed < 74;
    const nearDock = distanceToDock(sortie) < 190;
    if (ground < 6 && gentle && nearDock) {
      deliverParcel(sortie, climb);
      return;
    }
    if (gentle && ground < 6) {
      p.y = surface + 4;
      p.speed = Math.max(p.speed - dt * 30, 24);
      say(sortie, 'On the water — taxi toward the glowing dock ring, then lift off again.');
      return;
    }
    sortie.hull -= ground >= 6 ? 55 : 34;
    if (sortie.hull <= 0) {
      sortie.phase = 'splashed';
      sortie.splashReason = ground >= 6
        ? 'You parked the mail plane in a palm tree.'
        : 'That landing was more of a belly flop.';
      return;
    }
    p.y = surface + 26;
    p.pitch = 0.18;
    say(sortie, 'Ouch! Hull ' + Math.round(sortie.hull) + '% — climb away and come back slower.');
  }
}

function deliverParcel(sortie, climb) {
  const p = sortie.plane;
  const smooth = Math.max(0, 1 - Math.abs(climb) / 16);
  const points = 400 + Math.round(smooth * 300) + Math.round(sortie.timeLeft);
  sortie.score += points;
  sortie.delivered += 1;
  sortie.missionIndex += 1;
  sortie.fuel = Math.min(100, sortie.fuel + 34);
  if (sortie.delivered >= MISSION_COUNT) {
    sortie.phase = 'done';
    sortie.splashReason = 'Every parcel delivered before the tide turned.';
    return;
  }
  const dock = currentDock(sortie);
  say(sortie, 'Delivered! +' + points + ' — next parcel for ' + dock.name + '. Fuel topped up.');
  p.y = 90;
  p.pitch = 0.22;
  p.speed = Math.max(p.speed, 58);
}

export function say(sortie, text) {
  sortie.message = text;
  sortie.messageUntil = sortie.clock + 5;
}
