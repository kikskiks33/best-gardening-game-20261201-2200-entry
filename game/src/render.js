// Everything the eye sees: the sky, the beds, the plants at every stage,
// the seed box, the basket, the calendar and the little creatures that
// visit. Pure drawing — it reads the garden, it never changes it.

import { VIEW, BEDS, PLOTS_PER_BED, CROPS, SEASONS, DAYS_PER_SEASON, TOTAL_DAYS, CAN_CAPACITY, FESTIVAL_GOAL } from './config.js';
import { cropById, seasonOf, dayInSeason, stageOf, isReady, neighbours, hasFriendNextDoor } from './world.js';
import { isMuted } from './audio.js';

// --- layout (the canvas is always 1280x800, scaled by the page) ---
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 66 },
  garden: { x: 24, y: 120, w: 872, h: 524 },
  panel: { x: 920, y: 84, w: 336, h: 632 },
  bottomBar: { x: 24, y: 660, w: 872, h: 56 },
  pond: { x: 36, y: 668, w: 150, h: 40 },
  endDay: { x: 720, y: 668, w: 176, h: 40 },
};

// Plot rectangles, computed once per frame from the layout.
export function plotRect(index) {
  const bed = Math.floor(index / PLOTS_PER_BED);
  const pos = index % PLOTS_PER_BED;
  const g = LAYOUT.garden;
  const bedH = g.h / BEDS;
  const bedY = g.y + bed * bedH;
  const plotW = (g.w - 20) / PLOTS_PER_BED;
  const plotH = bedH - 34; // room for the bed's wooden edge and label
  return {
    x: g.x + 10 + pos * plotW + 5,
    y: bedY + 26,
    w: plotW - 10,
    h: plotH,
    cx: g.x + 10 + pos * plotW + plotW / 2,
    cy: bedY + 26 + plotH / 2,
    bed, pos,
  };
}

export function bedRect(bed) {
  const g = LAYOUT.garden;
  const bedH = g.h / BEDS;
  return { x: g.x, y: g.y + bed * bedH, w: g.w, h: bedH - 8 };
}

// --- little helpers ---
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- particles: water drops, sparkles, petals. Fire and forget. ---
const particles = [];
export function burst(x, y, kind, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 20 + Math.random() * 60;
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.5 + Math.random() * 0.4, age: 0, kind,
      size: 2 + Math.random() * 3,
    });
  }
}
export function stepParticles(dt) {
  for (const p of particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 140 * dt;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].age >= particles[i].life) particles.splice(i, 1);
  }
}
function drawParticles(ctx) {
  for (const p of particles) {
    const a = 1 - p.age / p.life;
    if (p.kind === 'water') ctx.fillStyle = `rgba(80,160,255,${a})`;
    else if (p.kind === 'spark') ctx.fillStyle = `rgba(255,220,80,${a})`;
    else ctx.fillStyle = `rgba(255,150,200,${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- the sky: sun, moon, clouds, and whatever the season drops ---
let clouds = null;
function drawSky(ctx, garden, t) {
  const season = SEASONS[seasonOf(garden.day)];
  const grad = ctx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, season.skyTop);
  grad.addColorStop(1, season.sky);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, 340);

  if (!clouds) {
    clouds = [
      { x: 120, y: 92, s: 0.9, v: 6 }, { x: 380, y: 82, s: 0.65, v: 9 },
      { x: 620, y: 98, s: 0.8, v: 5 }, { x: 800, y: 86, s: 0.7, v: 8 },
    ];
  }
  // Sun by day, moon by night (winter nights are when moonpetals glow).
  // It sits in the sky band between the top bar and the beds.
  const winter = seasonOf(garden.day) === 3;
  const sunX = 860, sunY = 96;
  ctx.save();
  if (winter) {
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = season.skyTop;
    ctx.beginPath();
    ctx.arc(sunX - 9, sunY - 5, 18, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,223,107,0.8)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.05;
      ctx.beginPath();
      ctx.moveTo(sunX + Math.cos(a) * 31, sunY + Math.sin(a) * 31);
      ctx.lineTo(sunX + Math.cos(a) * 41, sunY + Math.sin(a) * 41);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of clouds) {
    const x = ((c.x + t * c.v) % 1400) - 100;
    ellipse(ctx, x, c.y, 42 * c.s, 16 * c.s);
    ctx.fill();
    ellipse(ctx, x + 26 * c.s, c.y + 4, 30 * c.s, 13 * c.s);
    ctx.fill();
    ellipse(ctx, x - 26 * c.s, c.y + 5, 26 * c.s, 12 * c.s);
    ctx.fill();
  }
}

// Weather that falls over the whole scene, beds and all: rain, snow, or
// autumn leaves, depending on the season and the day's weather.
function weatherOverlay(ctx, garden, t) {
  if (garden.weather === 'rainy') {
    ctx.strokeStyle = 'rgba(120,170,230,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 60; i++) {
      const x = ((i * 137 + t * 220) % 1320) - 20;
      const y = ((i * 89 + t * 420) % 820) - 10;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 14);
      ctx.stroke();
    }
  } else if (seasonOf(garden.day) === 2) {
    ctx.fillStyle = 'rgba(214,138,42,0.75)';
    for (let i = 0; i < 16; i++) {
      const x = ((i * 173 + t * 30) % 1300) - 10;
      const y = ((i * 61 + t * 55) % 800) - 10;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t + i);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
  } else if (seasonOf(garden.day) === 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 50; i++) {
      const x = ((i * 151 + t * 18) % 1300) - 10;
      const y = ((i * 97 + t * 34) % 820) - 10;
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- plants: one recognisable silhouette per crop, per stage ---
function drawPlant(ctx, crop, stage, x, y, t, ready) {
  const s = 1 + stage * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const bob = ready ? Math.sin(t * 3) * 1.5 : 0;
  ctx.translate(0, bob);
  switch (crop.id) {
    case 'pea': {
      // A climbing vine on a little stick.
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
      ctx.strokeStyle = crop.color;
      ctx.lineWidth = 2.5;
      if (stage >= 1) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-8, -14, -4, -26); ctx.stroke(); }
      if (stage >= 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(9, -16, 5, -30); ctx.stroke(); }
      if (stage >= 2) { leaf(ctx, -4, -12, 12, -0.9, crop.color); leaf(ctx, 5, -16, 12, 0.9, crop.color); }
      if (stage >= 3) { leaf(ctx, -5, -24, 13, -0.7, '#6db84a'); leaf(ctx, 6, -26, 13, 0.7, '#6db84a'); }
      if (stage >= 4) { ctx.fillStyle = crop.fruit; ellipse(ctx, -7, -28, 4, 5); ctx.fill(); ellipse(ctx, 7, -30, 4, 5); ctx.fill(); }
      if (stage >= 5) { ctx.fillStyle = crop.fruit; ellipse(ctx, -8, -28, 5.5, 7); ctx.fill(); ellipse(ctx, 8, -31, 5.5, 7); ctx.fill(); ellipse(ctx, 0, -22, 5, 6.5); ctx.fill(); }
      break;
    }
    case 'lettuce': {
      const r = 8 + stage * 4;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        leaf(ctx, Math.cos(a) * r * 0.45, -r * 0.5 + Math.sin(a) * r * 0.3, r * 0.9, a, i % 2 ? '#9bd96a' : crop.color);
      }
      ctx.fillStyle = '#c9ec9a';
      ellipse(ctx, 0, -r * 0.45, r * 0.42, r * 0.35);
      ctx.fill();
      break;
    }
    case 'tomato': {
      ctx.strokeStyle = '#3f7d2c';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(3, -18, 0, -30 - stage * 2); ctx.stroke();
      if (stage >= 2) { leaf(ctx, -3, -14, 13, -1.0, '#4da33d'); leaf(ctx, 4, -20, 13, 1.0, '#4da33d'); }
      if (stage >= 3) { leaf(ctx, -4, -26, 13, -0.8, '#57b347'); leaf(ctx, 5, -28, 12, 0.8, '#57b347'); }
      const fruits = stage >= 5 ? 3 : stage >= 4 ? 2 : stage >= 3 ? 1 : 0;
      const spots = [[-9, -18], [9, -24], [0, -32]];
      for (let i = 0; i < fruits; i++) {
        ctx.fillStyle = stage >= 5 ? crop.fruit : '#7fae4e';
        ctx.beginPath(); ctx.arc(spots[i][0], spots[i][1], stage >= 5 ? 6.5 : 4.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'sunflower': {
      const h = 14 + stage * 9;
      ctx.strokeStyle = '#3f7d2c';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -h / 2, 2, -h); ctx.stroke();
      if (stage >= 2) { leaf(ctx, -2, -h * 0.5, 14, -1.0, '#4da33d'); leaf(ctx, 4, -h * 0.7, 13, 1.0, '#57b347'); }
      if (stage >= 3) {
        const hx = 2, hy = -h - 4;
        ctx.fillStyle = crop.fruit;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          ellipse(ctx, hx + Math.cos(a) * 10, hy + Math.sin(a) * 10, 5, 3.4);
          ctx.fill();
          ctx.save(); ctx.translate(hx + Math.cos(a) * 10, hy + Math.sin(a) * 10); ctx.rotate(a); ctx.fillRect(-5, -3.4, 10, 6.8); ctx.restore();
        }
        ctx.fillStyle = '#7a4a21';
        ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5d3a1a';
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(hx - 4 + i * 2, hy - 3 + (i % 2) * 5, 1.2, 0, Math.PI * 2); ctx.fill(); }
      }
      break;
    }
    case 'pumpkin': {
      ctx.strokeStyle = '#3f7d2c';
      ctx.lineWidth = 3;
      if (stage >= 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-12, -8, -18, -4); ctx.stroke(); }
      if (stage >= 2) { leaf(ctx, -10, -8, 15, -0.6, '#4da33d'); leaf(ctx, 8, -6, 13, 0.9, '#57b347'); }
      if (stage >= 3) {
        ctx.fillStyle = stage >= 5 ? crop.fruit : '#c98a3d';
        const r = 9 + stage * 2.2;
        ellipse(ctx, 0, -r * 0.4, r, r * 0.8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,60,10,0.5)';
        ctx.lineWidth = 1.5;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.4, Math.abs(i) * r * 0.45 + 2, r * 0.8, 0, -Math.PI / 2.4, Math.PI / 2.4);
          ctx.stroke();
        }
        ctx.strokeStyle = '#3f7d2c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -r * 1.15); ctx.quadraticCurveTo(3, -r * 1.5, 6, -r * 1.4); ctx.stroke();
      }
      break;
    }
    case 'carrot': {
      if (stage >= 1) {
        ctx.strokeStyle = '#3f7d2c';
        ctx.lineWidth = 2.5;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(i * 6, -12 - stage * 3, i * 9, -20 - stage * 3);
          ctx.stroke();
        }
      }
      if (stage >= 3) {
        // The orange shoulder peeking out of the soil.
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.moveTo(-6, -2);
        ctx.quadraticCurveTo(-8, 8, 0, 10);
        ctx.quadraticCurveTo(8, 8, 6, -2);
        ctx.closePath();
        ctx.fill();
      }
      if (stage >= 5) {
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.moveTo(-7, -4);
        ctx.quadraticCurveTo(-9, 10, 0, 14);
        ctx.quadraticCurveTo(9, 10, 7, -4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,60,10,0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(4, 4); ctx.moveTo(-3, 7); ctx.lineTo(3, 9); ctx.stroke();
      }
      break;
    }
    case 'moonpetal': {
      // Silver-blue, and it glows when it is ready — winter's little lantern.
      const glow = stage >= 4 ? 0.5 + 0.3 * Math.sin(t * 2.5) : 0;
      if (glow > 0) {
        const g = ctx.createRadialGradient(0, -16, 2, 0, -16, 30);
        g.addColorStop(0, `rgba(200,180,255,${glow})`);
        g.addColorStop(1, 'rgba(200,180,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, -16, 30, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#7a6fc0';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-3, -14, 0, -24 - stage * 2); ctx.stroke();
      if (stage >= 2) { leaf(ctx, -3, -12, 12, -1.0, '#8a7fd0'); leaf(ctx, 3, -16, 12, 1.0, '#9a8fe0'); }
      if (stage >= 3) {
        ctx.fillStyle = crop.fruit;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          ellipse(ctx, Math.cos(a) * 7, -26 - stage * 2 + Math.sin(a) * 7, 5, 3);
          ctx.fill();
        }
        ctx.fillStyle = '#fff7c0';
        ctx.beginPath(); ctx.arc(0, -26 - stage * 2, 4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    default: {
      if (stage >= 1) { leaf(ctx, 0, -8, 12, -0.7, crop.color); leaf(ctx, 2, -8, 12, 0.7, crop.color); }
    }
  }
  ctx.restore();
}

// A weed: spiky, grey-green, and clearly in the way.
function drawWeed(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#5a6b4a';
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i++) {
    const sway = Math.sin(t * 1.5 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(i * 5 + sway, -12, i * 8 + sway, -20 - Math.abs(i));
    ctx.stroke();
  }
  ctx.restore();
}

// --- the beds ---
function drawBeds(ctx, garden, hover, t) {
  const g = LAYOUT.garden;
  // Grass under everything.
  ctx.fillStyle = '#79b657';
  ctx.fillRect(g.x - 8, g.y - 8, g.w + 16, g.h + 16);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 40; i++) {
    const x = g.x + ((i * 173) % g.w);
    const y = g.y + ((i * 97) % g.h);
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }

  const names = ['North Bed', 'Herb Bed', 'Sun Bed', 'Moon Bed'];
  for (let b = 0; b < BEDS; b++) {
    const r = bedRect(b);
    // Wooden frame.
    ctx.fillStyle = '#8a5a33';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.fillStyle = '#a06b3d';
    roundRect(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 6);
    ctx.fill();
    // Bed name tag.
    ctx.fillStyle = '#f7ead0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(names[b], r.x + 10, r.y + 13);

    for (let p = 0; p < PLOTS_PER_BED; p++) {
      const idx = b * PLOTS_PER_BED + p;
      const plot = garden.plots[idx];
      const pr = plotRect(idx);
      // Soil: darker when damp.
      ctx.fillStyle = plot.moisture > 0 ? '#5d3a22' : '#7a5230';
      roundRect(ctx, pr.x, pr.y, pr.w, pr.h, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(pr.x + 10 + i * ((pr.w - 20) / 4), pr.y + pr.h - 12, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Moisture drops.
      if (plot.moisture > 0) {
        ctx.fillStyle = '#6db3f2';
        ctx.beginPath();
        ctx.arc(pr.x + pr.w - 12, pr.y + 12, 3.5, 0, Math.PI * 2);
        ctx.fill();
        if (plot.moisture > 1) { ctx.beginPath(); ctx.arc(pr.x + pr.w - 22, pr.y + 12, 3.5, 0, Math.PI * 2); ctx.fill(); }
      }
      // The crop itself.
      if (plot.crop) {
        const crop = cropById[plot.crop];
        const stage = stageOf(plot.growth);
        if (stage === 0) {
          // Seeds: three little dots in a row.
          ctx.fillStyle = '#e8d8a8';
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath(); ctx.arc(pr.cx + i * 9, pr.cy + 8, 3, 0, Math.PI * 2); ctx.fill();
          }
        } else {
          drawPlant(ctx, crop, stage, pr.cx, pr.cy + pr.h * 0.32, t, isReady(plot));
        }
        // Ready to pick: a gentle golden ring and a bright tag.
        if (isReady(plot)) {
          ctx.strokeStyle = `rgba(255,215,80,${0.6 + 0.4 * Math.sin(t * 3)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pr.cx, pr.cy, 30 + Math.sin(t * 3) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffd94d';
          roundRect(ctx, pr.cx - 26, pr.y + pr.h - 17, 52, 14, 7);
          ctx.fill();
          ctx.fillStyle = '#3a2a12';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('READY', pr.cx, pr.y + pr.h - 9);
          ctx.textBaseline = 'alphabetic';
        } else if (stage >= 2) {
          // Growth bar, small and out of the way.
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(pr.x + 8, pr.y + pr.h - 8, pr.w - 16, 4);
          ctx.fillStyle = '#9be15d';
          ctx.fillRect(pr.x + 8, pr.y + pr.h - 8, (pr.w - 16) * (plot.growth / 100), 4);
        }
        // A friend next door gets a tiny heart.
        if (hasFriendNextDoor(garden, idx)) {
          ctx.fillStyle = '#ff6b81';
          ctx.font = '13px system-ui, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('♥', pr.x + pr.w - 4, pr.y + 16);
        }
        // The bee's blessing sparkles.
        if (plot.sparkle > 0) {
          ctx.fillStyle = `rgba(255,220,80,${0.5 + 0.4 * Math.sin(t * 4)})`;
          ctx.font = '14px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('✦', pr.x + 4, pr.y + 16);
        }
      }
      if (plot.weed) drawWeed(ctx, pr.cx + 18, pr.cy + 14, t);
      // Hover ring.
      if (hover === idx) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2.5;
        roundRect(ctx, pr.x - 2, pr.y - 2, pr.w + 4, pr.h + 4, 9);
        ctx.stroke();
      }
    }
  }
}

// The bee, bumbling between sunflowers.
function drawBee(ctx, garden, t) {
  if (!garden.bee) return;
  const pr = plotRect(garden.bee.plot);
  const bx = pr.cx + Math.sin(t * 2.2) * 26;
  const by = pr.cy - 44 + Math.cos(t * 3.1) * 10;
  ctx.save();
  ctx.translate(bx, by);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ellipse(ctx, -4, -7, 7, 4);
  ctx.fill();
  ellipse(ctx, 4, -7, 7, 4);
  ctx.fill();
  ctx.fillStyle = '#f2b705';
  ellipse(ctx, 0, 0, 8, 6);
  ctx.fill();
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(-2, -6, 2.5, 12);
  ctx.fillRect(3, -6, 2.5, 12);
  ctx.restore();
}

// --- top bar: title, purse, the season calendar, weather ---
function drawTopBar(ctx, garden) {
  const bar = LAYOUT.topBar;
  ctx.fillStyle = '#3d2b1a';
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.fillStyle = '#5a4128';
  ctx.fillRect(0, bar.h - 4, bar.w, 4);

  // Title.
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌻 Bramble & Bloom', 20, 26);
  ctx.fillStyle = '#c8a878';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('a year in the garden', 22, 50);

  // The purse.
  ctx.fillStyle = '#2c1e10';
  roundRect(ctx, 268, 12, 118, 42, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(290, 33, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a87800';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('¢', 290, 34);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(garden.coins), 308, 34);

  // The season calendar: 28 dots in four season blocks, today ringed.
  const calX = 420;
  const calY = 10;
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${garden.day} of ${TOTAL_DAYS} — ${SEASONS[seasonOf(garden.day)].name}`, calX, calY + 9);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#c8a878';
  ctx.fillText('the season’s calendar', calX, calY + 26);
  let x = calX + 235;
  const seasonColors = ['#7ec850', '#f2b705', '#e07b1f', '#9db8d8'];
  for (let s = 0; s < 4; s++) {
    ctx.fillStyle = seasonColors[s];
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(SEASONS[s].short, x + 3.5 * 12, calY + 40);
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      const day = s * DAYS_PER_SEASON + d + 1;
      const cx = x + d * 12;
      const cy = calY + 16;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      if (day < garden.day) { ctx.fillStyle = seasonColors[s]; ctx.fill(); }
      else if (day === garden.day) { ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.5; ctx.stroke(); }
      else { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    x += DAYS_PER_SEASON * 12 + 14;
  }

  // Weather, top right.
  const wx = 1150;
  const icon = garden.weather === 'rainy' ? '🌧' : garden.weather === 'cloudy' ? '☁' : '☀';
  ctx.font = '26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(icon, wx, 30);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(garden.weather, wx, 52);

  // Mute button.
  ctx.fillStyle = '#2c1e10';
  roundRect(ctx, 1200, 14, 60, 38, 9);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(isMuted() ? '🔇' : '🔊', 1230, 34);
}

// --- right panel: tools, seeds, basket ---
function drawPanel(ctx, garden, ui) {
  const p = LAYOUT.panel;
  ctx.fillStyle = '#f7ead0';
  roundRect(ctx, p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#c8a878';
  ctx.lineWidth = 2;
  roundRect(ctx, p.x, p.y, p.w, p.h, 14);
  ctx.stroke();

  let y = p.y + 14;
  ctx.fillStyle = '#3d2b1a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Tools: the can and the trowel.
  ctx.fillText('Tools', p.x + 16, y + 8);
  y += 30;
  const tools = [
    { id: 'can', label: `Watering can (${garden.water}/${CAN_CAPACITY})`, icon: '🚿', key: 'C' },
    { id: 'trowel', label: 'Trowel — pull weeds', icon: '⛏', key: 'T' },
  ];
  ui.toolRects = [];
  for (const tool of tools) {
    const r = { x: p.x + 14, y, w: p.w - 28, h: 34 };
    const active = ui.tool === tool.id;
    ctx.fillStyle = active ? '#ffd94d' : '#fff8e8';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? '#a87800' : '#d8c8a0';
    ctx.lineWidth = active ? 2.5 : 1.5;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    ctx.fillStyle = '#3d2b1a';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(tool.icon, r.x + 10, r.y + 18);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(tool.label, r.x + 34, r.y + 18);
    ctx.fillStyle = '#a8885a';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`[${tool.key}]`, r.x + r.w - 10, r.y + 18);
    ui.toolRects.push({ ...r, id: tool.id });
    y += 40;
  }
  // Water level in the can.
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(p.x + 14, y, p.w - 28, 6);
  ctx.fillStyle = '#5aa8f0';
  ctx.fillRect(p.x + 14, y, (p.w - 28) * (garden.water / CAN_CAPACITY), 6);
  y += 20;

  // Seed packets.
  ctx.fillStyle = '#3d2b1a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🌱 Seed box — click a packet, then a plot', p.x + 16, y + 8);
  y += 28;
  ui.seedRects = [];
  for (const crop of CROPS) {
    const r = { x: p.x + 14, y, w: p.w - 28, h: 30 };
    const selected = ui.tool === 'seed' && ui.seed === crop.id;
    const owned = garden.seeds[crop.id] || 0;
    ctx.fillStyle = selected ? '#ffd94d' : owned > 0 ? '#fff8e8' : '#efe6d0';
    roundRect(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    ctx.strokeStyle = selected ? '#a87800' : '#d8c8a0';
    ctx.lineWidth = selected ? 2.5 : 1;
    roundRect(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.stroke();
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.arc(r.x + 14, r.y + 15, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d2b1a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${crop.name}  ×${owned}`, r.x + 28, r.y + 16);
    ctx.fillStyle = '#a8885a';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`[${crop.key}]`, r.x + 128, r.y + 16);
    // Buy one more, right-aligned.
    const buy = { x: r.x + r.w - 66, y: r.y + 4, w: 58, h: 22, crop: crop.id };
    ctx.fillStyle = garden.coins >= crop.seedCost ? '#7ec850' : '#c8c0b0';
    roundRect(ctx, buy.x, buy.y, buy.w, buy.h, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`+1 · ${crop.seedCost}¢`, buy.x + buy.w / 2, buy.y + 12);
    ui.seedRects.push({ ...r, id: crop.id, buy });
    y += 34;
  }

  // Harvest basket.
  y += 6;
  ctx.fillStyle = '#3d2b1a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🧺 Harvest basket', p.x + 16, y + 8);
  y += 28;
  let any = false;
  for (const crop of CROPS) {
    const n = garden.harvest[crop.id] || 0;
    if (n === 0) continue;
    any = true;
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.arc(p.x + 24, y + 8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d2b1a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${crop.name} ×${n}  (${n * crop.sell}¢ earned)`, p.x + 36, y + 9);
    y += 22;
  }
  if (!any) {
    ctx.fillStyle = '#a8885a';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Nothing picked yet — ripe crops are money.', p.x + 16, y + 9);
    y += 22;
  }
  y += 4;
  ctx.fillStyle = '#3d2b1a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`Festival goal: ${garden.earnedTotal} / ${FESTIVAL_GOAL}¢ earned`, p.x + 16, y + 8);
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(p.x + 16, y + 20, p.w - 32, 8);
  ctx.fillStyle = garden.earnedTotal >= FESTIVAL_GOAL ? '#7ec850' : '#f2b705';
  ctx.fillRect(p.x + 16, y + 20, (p.w - 32) * Math.min(1, garden.earnedTotal / FESTIVAL_GOAL), 8);
}

// --- bottom bar: the garden's voice, the pond, end day ---
function drawBottomBar(ctx, garden, ui) {
  const b = LAYOUT.bottomBar;
  ctx.fillStyle = '#f7ead0';
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#c8a878';
  ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.stroke();

  ctx.fillStyle = '#3d2b1a';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(garden.message, b.x + 200, b.y + 16);
  ctx.fillStyle = '#a8885a';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(garden.hint, b.x + 200, b.y + 38);

  // The pond: click it to refill the can.
  const pond = LAYOUT.pond;
  ctx.fillStyle = '#5aa8f0';
  ellipse(ctx, pond.x + pond.w / 2, pond.y + pond.h / 2, pond.w / 2, pond.h / 2);
  ctx.fill();
  ctx.fillStyle = '#8ec8f8';
  ellipse(ctx, pond.x + pond.w / 2 - 18, pond.y + pond.h / 2 - 6, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('💧 Pond — refill', pond.x + pond.w / 2, pond.y + pond.h / 2 + 1);

  // End Day button.
  const e = LAYOUT.endDay;
  ctx.fillStyle = garden.over ? '#c8c0b0' : '#e07b1f';
  roundRect(ctx, e.x, e.y, e.w, e.h, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(garden.over ? 'Festival! 🎉' : 'End Day →  [Space]', e.x + e.w / 2, e.y + e.h / 2 + 1);
  ui.endDayRect = e;
  ui.pondRect = pond;
  ui.muteRect = { x: 1200, y: 14, w: 60, h: 38 };
}

// --- the festival overlay ---
function drawFestival(ctx, garden) {
  ctx.fillStyle = 'rgba(30,20,10,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 560, h = 380;
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = '#fff8e8';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#e07b1f';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3d2b1a';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('🎉 The Harvest Festival!', VIEW.w / 2, y + 58);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`You earned ${garden.earnedTotal} coins from ${garden.harvestedTotal} harvests.`, VIEW.w / 2, y + 100);
  ctx.fillText(`The festival asked for ${FESTIVAL_GOAL} — ${garden.earnedTotal >= FESTIVAL_GOAL ? 'you did it!' : 'so close!'}`, VIEW.w / 2, y + 126);
  ctx.font = '44px system-ui, sans-serif';
  const stars = '★'.repeat(garden.stars) + '☆'.repeat(3 - garden.stars);
  ctx.fillStyle = '#f2b705';
  ctx.fillText(stars, VIEW.w / 2, y + 190);
  ctx.fillStyle = '#3d2b1a';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(
    garden.stars === 3 ? 'A legendary year — the garden sang from spring to snow.'
      : garden.stars === 2 ? 'A fine year. The neighbours are already asking your secrets.'
      : garden.stars === 1 ? 'A modest year, honestly earned.'
      : 'The garden tried its best. Water more, mind the weeds, plant with friends.',
    VIEW.w / 2, y + 236,
  );
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Press R to plant a new year', VIEW.w / 2, y + 300);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#a8885a';
  ctx.fillText('Companion planting, rainy luck and one brave moonpetal — that is the whole game.', VIEW.w / 2, y + 330);
}

// --- the watering can that follows the mouse ---
function drawCursor(ctx, ui, mouse) {
  if (!mouse.inside) return;
  ctx.save();
  ctx.translate(mouse.x, mouse.y);
  if (ui.tool === 'can') {
    // A little can, tipped forward, with a drop falling from the spout.
    ctx.fillStyle = '#5a8fc0';
    roundRect(ctx, -14, -8, 26, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#4a7fb0';
    ctx.fillRect(12, -4, 16, 5);
    ctx.beginPath();
    ctx.moveTo(28, -4); ctx.lineTo(36, 2); ctx.lineTo(28, 4); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4a7fb0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-14, 1, 8, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = '#6db3f2';
    ctx.beginPath(); ctx.arc(34, 10, 3, 0, Math.PI * 2); ctx.fill();
  } else if (ui.tool === 'seed' && ui.seed) {
    const crop = cropById[ui.seed];
    ctx.fillStyle = '#fff8e8';
    roundRect(ctx, -12, -16, 24, 30, 4);
    ctx.fill();
    ctx.strokeStyle = '#c8a878';
    ctx.lineWidth = 1.5;
    roundRect(ctx, -12, -16, 24, 30, 4);
    ctx.stroke();
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.arc(0, -2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d2b1a';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(crop.name.slice(0, 6), 0, 10);
  } else if (ui.tool === 'trowel') {
    ctx.strokeStyle = '#8a8a8a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-8, 10); ctx.lineTo(6, -6); ctx.stroke();
    ctx.fillStyle = '#b8b8b8';
    ctx.beginPath();
    ctx.moveTo(6, -6); ctx.lineTo(16, -14); ctx.lineTo(20, -4); ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// --- one frame ---
export function render(ctx, garden, ui, mouse, t) {
  stepParticles(1 / 60);
  drawSky(ctx, garden, t);
  drawBeds(ctx, garden, ui.hoverPlot, t);
  drawBee(ctx, garden, t);
  drawParticles(ctx);
  weatherOverlay(ctx, garden, t);
  drawTopBar(ctx, garden);
  drawPanel(ctx, garden, ui);
  drawBottomBar(ctx, garden, ui);
  drawCursor(ctx, ui, mouse);
  if (garden.over) drawFestival(ctx, garden);
}
