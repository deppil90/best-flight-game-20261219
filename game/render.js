// Chase-view renderer: sky, sea, islands, the dock ring, the mail plane
// and a lit instrument panel. Pure canvas, no images, no network.

import { WORLD, projectPoint, compassLabel } from './world.js';
import { currentDock, distanceToDock, bearingToDock, MISSION_COUNT } from './flight.js';

export function drawScene(ctx, sortie, view) {
  drawSky(ctx, sortie, view);
  drawSea(ctx, sortie, view);
  drawIslands(ctx, sortie, view);
  drawDockRing(ctx, sortie, view);
  drawClouds(ctx, sortie, view);
  drawPlane(ctx, sortie, view);
  drawHud(ctx, sortie, view);
  if (sortie.phase === 'title') drawTitle(ctx, view);
  if (sortie.phase === 'splashed' || sortie.phase === 'done') drawEndCard(ctx, sortie, view);
}

function drawSky(ctx, sortie, view) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.horizon + 60);
  grad.addColorStop(0, '#2b7bbb');
  grad.addColorStop(0.55, '#7ec8e8');
  grad.addColorStop(1, '#ffe3b3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, view.horizon + 60);
  // Low sun, fixed bearing so turns swing it across the sky.
  const rel = wrapAngle(0.7 - sortie.plane.heading);
  const sunX = view.width / 2 + Math.tan(rel) * view.height;
  if (sunX > -160 && sunX < view.width + 160) {
    const glow = ctx.createRadialGradient(sunX, view.horizon - 150, 8, sunX, view.horizon - 150, 190);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,214,140,0.55)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, view.horizon - 350, 400, 400);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sunX, view.horizon - 150, 34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSea(ctx, sortie, view) {
  const grad = ctx.createLinearGradient(0, view.horizon, 0, view.height);
  grad.addColorStop(0, '#3fa7c4');
  grad.addColorStop(0.4, '#1d7fa8');
  grad.addColorStop(1, '#0b4a73');
  ctx.fillStyle = grad;
  ctx.fillRect(0, view.horizon, view.width, view.height - view.horizon);
  // Whitecap streaks scrolling under the plane sell the speed.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  const p = sortie.plane;
  for (let i = 0; i < 90; i += 1) {
    const wx = Math.sin(i * 127.1) * 2600 + Math.round(p.x / 260) * 260;
    const wz = Math.cos(i * 311.7) * 2600 + Math.round(p.z / 260) * 260;
    const pt = projectPoint(p, wx, 0, wz, view);
    if (!pt || pt.y > view.height) continue;
    const len = Math.max(3, pt.scale * 14);
    ctx.beginPath();
    ctx.moveTo(pt.x - len, pt.y);
    ctx.lineTo(pt.x + len, pt.y);
    ctx.stroke();
  }
}

function drawIslands(ctx, sortie, view) {
  const p = sortie.plane;
  const visible = [];
  for (const island of WORLD.islands) {
    const d = Math.hypot(island.x - p.x, island.z - p.z);
    if (d < 5200) visible.push({ island, d });
  }
  visible.sort((a, b) => b.d - a.d);
  for (const { island } of visible) drawIsland(ctx, p, island, view);
}

function drawIsland(ctx, plane, island, view) {
  const base = projectPoint(plane, island.x, 0, island.z, view);
  if (!base) return;
  const peak = projectPoint(plane, island.x, island.height, island.z, view);
  if (!peak) return;
  const halfWidth = island.radius * base.scale;
  if (halfWidth < 2 || base.x < -halfWidth || base.x > view.width + halfWidth) return;
  // Sandy rim, then green cone, then a darker cliff face on the shade side.
  ctx.fillStyle = '#ecd29a';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, halfWidth * 1.04, halfWidth * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(base.x - halfWidth, peak.y, base.x + halfWidth, base.y);
  grad.addColorStop(0, '#4d9e57');
  grad.addColorStop(0.55, '#2f7d46');
  grad.addColorStop(1, '#1d5c33');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - halfWidth, base.y);
  ctx.quadraticCurveTo(base.x - halfWidth * 0.35, peak.y + (base.y - peak.y) * 0.25, peak.x, peak.y);
  ctx.quadraticCurveTo(base.x + halfWidth * 0.4, peak.y + (base.y - peak.y) * 0.3, base.x + halfWidth, base.y);
  ctx.closePath();
  ctx.fill();
  // Palms as little starbursts near the shore.
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = Math.max(1, base.scale * 2.2);
  for (let i = 0; i < island.palms; i += 1) {
    const a = (island.seed + i * 137) % 628 / 100;
    const px = island.x + Math.cos(a) * island.radius * 0.72;
    const pz = island.z + Math.sin(a) * island.radius * 0.72;
    const trunk = projectPoint(plane, px, island.height * 0.22, pz, view);
    if (!trunk) continue;
    const frond = Math.max(2, trunk.scale * 13);
    for (let f = 0; f < 5; f += 1) {
      const fa = -Math.PI / 2 + (f - 2) * 0.55;
      ctx.beginPath();
      ctx.moveTo(trunk.x, trunk.y);
      ctx.lineTo(trunk.x + Math.cos(fa) * frond, trunk.y + Math.sin(fa) * frond * 0.7 + frond * 0.25);
      ctx.stroke();
    }
  }
}

function drawDockRing(ctx, sortie, view) {
  if (sortie.phase !== 'flying') return;
  const dock = currentDock(sortie);
  const p = sortie.plane;
  const pulse = 1 + Math.sin(sortie.clock * 3.2) * 0.08;
  // Glowing ring floating over the dock water, plus a light pillar.
  const centre = projectPoint(p, dock.x, 46, dock.z, view);
  if (centre) {
    const r = Math.max(10, 95 * centre.scale * pulse);
    const pillar = ctx.createLinearGradient(0, centre.y - r * 2.4, 0, centre.y + r);
    pillar.addColorStop(0, 'rgba(255,209,102,0)');
    pillar.addColorStop(1, 'rgba(255,209,102,0.35)');
    ctx.fillStyle = pillar;
    ctx.fillRect(centre.x - r * 0.32, centre.y - r * 2.4, r * 0.64, r * 3.4);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(3, centre.scale * 7);
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1.5, centre.scale * 2.5);
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, r * 0.78, r * 0.33, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff8e1';
    ctx.font = '700 ' + Math.max(15, Math.min(30, centre.scale * 42)) + 'px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dock.name, centre.x, centre.y - r * 0.62);
  }
  // Edge arrow when the dock is off-screen.
  const rel = wrapAngle(bearingToDock(sortie) - p.heading);
  if (Math.abs(rel) > 0.85) {
    const ax = rel > 0 ? view.width - 64 : 64;
    const ay = view.height * 0.42;
    ctx.fillStyle = 'rgba(255,209,102,0.92)';
    ctx.beginPath();
    ctx.moveTo(ax + (rel > 0 ? 26 : -26), ay);
    ctx.lineTo(ax + (rel > 0 ? -14 : 14), ay - 20);
    ctx.lineTo(ax + (rel > 0 ? -14 : 14), ay + 20);
    ctx.closePath();
    ctx.fill();
  }
}

function drawClouds(ctx, sortie, view) {
  const p = sortie.plane;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (const cloud of WORLD.clouds) {
    const pt = projectPoint(p, cloud.x, cloud.y, cloud.z, view);
    if (!pt || pt.ahead > 4200) continue;
    const r = cloud.puff * pt.scale;
    if (r < 4 || pt.x < -r * 2 || pt.x > view.width + r * 2) continue;
    for (let i = 0; i < 4; i += 1) {
      const off = ((cloud.seed + i * 71) % 100) / 100 - 0.5;
      ctx.beginPath();
      ctx.ellipse(pt.x + off * r * 1.5, pt.y + Math.abs(off) * r * 0.22, r * (0.55 - Math.abs(off) * 0.3), r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlane(ctx, sortie, view) {
  const p = sortie.plane;
  const cx = view.width / 2;
  const cy = view.height * 0.66 + Math.sin(sortie.clock * 2.1) * 4 - p.pitch * 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.55);
  const s = view.height / 720;
  ctx.scale(s, s);
  // Wake shadow on the sea far below.
  ctx.fillStyle = 'rgba(4,47,71,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 118 + p.y * 0.22, 120, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wings with red tips, tail, fuselage, floats and a parcel crate.
  ctx.fillStyle = '#f4f1e6';
  ctx.strokeStyle = '#8a7f63';
  ctx.lineWidth = 3;
  wing(ctx, -238, 6, 226, 34);
  wing(ctx, 238, 6, -226, 34);
  ctx.fillStyle = '#d64541';
  ctx.fillRect(-244, -2, 26, 20);
  ctx.fillRect(218, -2, 26, 20);
  ctx.fillStyle = '#e8e2cf';
  ctx.beginPath();
  ctx.moveTo(-16, 26);
  ctx.quadraticCurveTo(-20, -66, 0, -96);
  ctx.quadraticCurveTo(20, -66, 16, 26);
  ctx.quadraticCurveTo(0, 44, -16, 26);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d64541';
  ctx.beginPath();
  ctx.moveTo(-52, 58);
  ctx.lineTo(52, 58);
  ctx.lineTo(30, 38);
  ctx.lineTo(-30, 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-7, 30, 14, 44);
  // Canopy glass with a pilot silhouette.
  ctx.fillStyle = '#9fd8ef';
  ctx.beginPath();
  ctx.ellipse(0, -34, 15, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5b4636';
  ctx.beginPath();
  ctx.arc(0, -42, 8, 0, Math.PI * 2);
  ctx.fill();
  // Parcel crate strapped behind the canopy.
  ctx.fillStyle = '#c98d4b';
  ctx.fillRect(-24, 2, 48, 34);
  ctx.strokeStyle = '#8a5a24';
  ctx.strokeRect(-24, 2, 48, 34);
  ctx.beginPath();
  ctx.moveTo(-24, 19);
  ctx.lineTo(24, 19);
  ctx.moveTo(0, 2);
  ctx.lineTo(0, 36);
  ctx.stroke();
  // Floats and struts.
  ctx.strokeStyle = '#6b6250';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, 30);
    ctx.lineTo(side * 62, 84);
    ctx.moveTo(side * 8, 52);
    ctx.lineTo(side * 62, 84);
    ctx.stroke();
    ctx.fillStyle = '#d64541';
    ctx.beginPath();
    ctx.ellipse(side * 66, 92, 52, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spinning prop blur at the nose.
  ctx.strokeStyle = 'rgba(40,40,40,0.35)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, -100, 64, 9, Math.sin(sortie.clock * 22) * 0.16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function wing(ctx, tipX, tipY, rootX, chord) {
  ctx.beginPath();
  ctx.moveTo(rootX, -chord / 2);
  ctx.lineTo(tipX, tipY - 8);
  ctx.lineTo(tipX, tipY + 10);
  ctx.lineTo(rootX, chord / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, sortie, view) {
  const p = sortie.plane;
  const headingDeg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
  // Top strip: mission, score, clock.
  ctx.fillStyle = 'rgba(4,32,51,0.55)';
  ctx.fillRect(0, 0, view.width, 52);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 21px Trebuchet MS, sans-serif';
  ctx.textAlign = 'left';
  const dock = currentDock(sortie);
  ctx.fillText('Parcel ' + Math.min(sortie.delivered + 1, MISSION_COUNT) + '/' + MISSION_COUNT +
    '  →  ' + dock.name + '  ' + Math.round(distanceToDock(sortie)) + ' m', 18, 34);
  ctx.textAlign = 'center';
  ctx.fillText('SCORE ' + sortie.score, view.width / 2, 34);
  ctx.textAlign = 'right';
  const mins = Math.max(0, Math.floor(sortie.timeLeft / 60));
  const secs = Math.max(0, Math.floor(sortie.timeLeft % 60));
  ctx.fillText('⏱ ' + mins + ':' + String(secs).padStart(2, '0'), view.width - 18, 34);

  // Instrument panel: three lit gauges plus fuel and hull bars.
  const panelY = view.height - 118;
  ctx.fillStyle = 'rgba(10,26,38,0.82)';
  roundRect(ctx, view.width / 2 - 330, panelY, 660, 104, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  gauge(ctx, view.width / 2 - 228, panelY + 52, 42, p.speed / 130, Math.round(p.speed * 1.94) + '', 'KNOTS');
  gauge(ctx, view.width / 2 - 84, panelY + 52, 42, p.y / 420, Math.round(p.y * 3.28) + '', 'FEET');
  gauge(ctx, view.width / 2 + 60, panelY + 52, 42, headingDeg / 360,
    String(Math.round(headingDeg)).padStart(3, '0') + '° ' + compassLabel(headingDeg), 'HEADING');
  bar(ctx, view.width / 2 + 138, panelY + 26, 150, 'FUEL', sortie.fuel / 100, '#ffd166');
  bar(ctx, view.width / 2 + 138, panelY + 62, 150, 'HULL', sortie.hull / 100, '#7be495');

  if (sortie.message && sortie.clock < sortie.messageUntil && sortie.phase === 'flying') {
    ctx.font = '700 24px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,32,51,0.65)';
    const w = ctx.measureText(sortie.message).width + 44;
    roundRect(ctx, view.width / 2 - w / 2, 66, w, 42, 12);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.fillText(sortie.message, view.width / 2, 95);
  }
}

function gauge(ctx, x, y, r, frac, value, label) {
  ctx.fillStyle = '#0e2c42';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  const angle = Math.PI * 0.75 + clamp01(frac) * Math.PI * 1.5;
  ctx.strokeStyle = '#ff6b5e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle) * (r - 9), y + Math.sin(angle) * (r - 9));
  ctx.stroke();
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 16px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(value, x, y + r - 7);
  ctx.font = '700 10px Trebuchet MS, sans-serif';
  ctx.fillStyle = '#9fd8ef';
  ctx.fillText(label, x, y - r + 13);
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.fillStyle = '#9fd8ef';
  ctx.font = '700 12px Trebuchet MS, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 44, y - 8, w - 44, 14, 7);
  ctx.fill();
  ctx.fillStyle = frac < 0.22 ? '#ff6b5e' : colour;
  if (frac > 0) {
    roundRect(ctx, x + 44, y - 8, Math.max(10, (w - 44) * clamp01(frac)), 14, 7);
    ctx.fill();
  }
}

function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(4,32,51,0.42)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3c4';
  ctx.font = '900 76px Trebuchet MS, sans-serif';
  ctx.fillText('KIRIM PAKET', view.width / 2, view.height * 0.30);
  ctx.fillText('ANTAR-PULAU', view.width / 2, view.height * 0.30 + 82);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 27px Trebuchet MS, sans-serif';
  ctx.fillText('Island mail flight — deliver 5 parcels before the tide turns', view.width / 2, view.height * 0.30 + 140);
  ctx.font = '400 22px Trebuchet MS, sans-serif';
  ctx.fillText('Arrows / WASD fly · Shift & Ctrl throttle · drag mouse to steer', view.width / 2, view.height * 0.30 + 188);
  ctx.fillText('Land gently on the water inside the golden dock ring', view.width / 2, view.height * 0.30 + 222);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 34px Trebuchet MS, sans-serif';
  ctx.fillText('Press ENTER or tap to take off', view.width / 2, view.height * 0.30 + 292);
}

function drawEndCard(ctx, sortie, view) {
  ctx.fillStyle = 'rgba(4,32,51,0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = sortie.phase === 'done' && sortie.delivered >= MISSION_COUNT ? '#7be495' : '#ffd166';
  ctx.font = '900 64px Trebuchet MS, sans-serif';
  ctx.fillText(sortie.phase === 'done' ? 'SORTIE COMPLETE' : 'SPLASHDOWN', view.width / 2, view.height * 0.34);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 28px Trebuchet MS, sans-serif';
  ctx.fillText(sortie.splashReason, view.width / 2, view.height * 0.34 + 58);
  ctx.font = '400 25px Trebuchet MS, sans-serif';
  ctx.fillText('Parcels delivered: ' + sortie.delivered + '/' + MISSION_COUNT +
    '   ·   Score: ' + sortie.score, view.width / 2, view.height * 0.34 + 112);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 30px Trebuchet MS, sans-serif';
  ctx.fillText('Press ENTER to fly again', view.width / 2, view.height * 0.34 + 178);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
