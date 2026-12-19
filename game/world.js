// The archipelago: a fixed, seeded scatter of islands, docks and cliffs.
// Everything here is deterministic, so every pilot flies the same sea.

function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const WORLD = {
  seaLevel: 0,
  cruiseCeiling: 420,
  islands: [],
  docks: [],
  clouds: [],
};

function buildArchipelago() {
  const rand = seededRandom(20261219);
  const names = [
    'Pulau Karang', 'Pulau Bakau', 'Pulau Cemara', 'Pulau Layar',
    'Pulau Ombak', 'Pulau Pinang', 'Pulau Serai', 'Pulau Tiram',
    'Pulau Ubur', 'Pulau Waringin', 'Pulau Yuyu', 'Pulau Zaitun',
  ];
  for (let i = 0; i < 46; i += 1) {
    const angle = rand() * Math.PI * 2;
    const distance = 500 + rand() * 5200;
    WORLD.islands.push({
      x: Math.cos(angle) * distance,
      z: Math.sin(angle) * distance,
      radius: 130 + rand() * 330,
      height: 26 + rand() * 120,
      palms: 3 + Math.floor(rand() * 9),
      seed: Math.floor(rand() * 100000),
    });
  }
  // Twelve named delivery docks, each on its own island shore.
  for (let i = 0; i < names.length; i += 1) {
    const angle = (i / names.length) * Math.PI * 2 + rand() * 0.3;
    const distance = 900 + i * 330 + rand() * 240;
    const island = {
      x: Math.cos(angle) * distance,
      z: Math.sin(angle) * distance,
      radius: 240 + rand() * 140,
      height: 40 + rand() * 55,
      palms: 8 + Math.floor(rand() * 8),
      seed: Math.floor(rand() * 100000),
    };
    WORLD.islands.push(island);
    WORLD.docks.push({
      name: names[i],
      x: island.x + island.radius * 0.92,
      z: island.z,
      island,
    });
  }
  for (let i = 0; i < 60; i += 1) {
    WORLD.clouds.push({
      x: (rand() - 0.5) * 9000,
      z: (rand() - 0.5) * 9000,
      y: 300 + rand() * 260,
      puff: 60 + rand() * 150,
      seed: Math.floor(rand() * 100000),
    });
  }
}

buildArchipelago();

export function islandHeightAt(x, z) {
  let best = 0;
  for (const island of WORLD.islands) {
    const dx = x - island.x;
    const dz = z - island.z;
    const d = Math.hypot(dx, dz);
    if (d < island.radius) {
      const t = 1 - d / island.radius;
      const h = island.height * t * t * (3 - 2 * t);
      if (h > best) best = h;
    }
  }
  return best;
}

// Project a world point into chase-view screen space.
// Returns null when the point is behind the camera.
export function projectPoint(plane, wx, wy, wz, view) {
  const dx = wx - plane.x;
  const dz = wz - plane.z;
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  const ahead = dx * sinH + dz * cosH;
  const side = dx * cosH - dz * sinH;
  if (ahead < 12) return null;
  const focal = view.height * 1.05;
  const scale = focal / ahead;
  return {
    x: view.width / 2 + side * scale,
    y: view.horizon + (plane.y - wy) * scale + plane.pitch * view.height * 0.55,
    scale,
    ahead,
  };
}

export function compassLabel(headingDeg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((headingDeg % 360) + 360) % 360 / 45) % 8;
  return points[idx];
}
