// Boot: size the canvas, wire up the mouse and keys, and keep the garden
// drawing itself. Also answers ?shot= (staged screenshots) and ?selftest=
// (a headless rules check that writes its verdict into the page).

import { VIEW } from './config.js';
import { freshGarden, endDay, seasonName } from './world.js';
import { render } from './render.js';
import { freshUI, handleClick, handleKey, plotAt } from './input.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';
import { runSelfTest } from './selftest.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;

let garden;
let ui = freshUI();
if (params.get('shot')) {
  garden = stageShot(params.get('shot'), seed);
} else {
  garden = freshGarden(seed);
}

const mouse = { x: 0, y: 0, inside: false };
let lastMessage = '';

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.width = VIEW.w;
  canvas.height = VIEW.h;
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}

function toCanvas(event) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - r.left) / r.width) * VIEW.w,
    y: ((event.clientY - r.top) / r.height) * VIEW.h,
  };
}

function doEndDay() {
  if (garden.over) return;
  const res = endDay(garden);
  if (!res) return;
  garden.water = 12; // a fresh can every morning, like a fresh start
  if (res.festival) sfx.festival();
  else sfx.dawn();
}

function doRestart() {
  garden = freshGarden((Date.now() % 2147483647));
  ui = freshUI();
}

canvas.addEventListener('mousemove', (event) => {
  const p = toCanvas(event);
  mouse.x = p.x;
  mouse.y = p.y;
  mouse.inside = true;
  ui.hoverPlot = plotAt(p.x, p.y);
});

canvas.addEventListener('mouseleave', () => {
  mouse.inside = false;
  ui.hoverPlot = -1;
});

canvas.addEventListener('click', (event) => {
  const p = toCanvas(event);
  handleClick(garden, ui, p.x, p.y, doEndDay, doRestart);
});

window.addEventListener('keydown', (event) => {
  if (event.key === ' ' || event.key.startsWith('Arrow')) event.preventDefault();
  handleKey(garden, ui, event.key, doEndDay, doRestart);
});

window.addEventListener('resize', fitCanvas);
fitCanvas();

// The loop: draw, and keep the screen-reader line in step.
let start = performance.now();
function frame(now) {
  const t = (now - start) / 1000;
  render(ctx, garden, ui, mouse, t);
  const line = `Day ${garden.day}, ${seasonName(garden.day)}. ${garden.coins} coins. ${garden.message}`;
  if (line !== lastMessage) {
    statusEl.textContent = line;
    lastMessage = line;
  }
  requestAnimationFrame(frame);
}

// A headless rules check: ?selftest=1 runs the garden through planting,
// watering, growing, harvesting and a whole year, and writes PASS/FAIL
// lines into the page (and the title) for the screenshot tool to read.
if (params.get('selftest')) {
  const results = runSelfTest();
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = results.join('\n');
  document.body.appendChild(pre);
  document.title = results.every((r) => r.startsWith('PASS')) ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  // Still draw one frame behind it, so a screenshot shows the garden too.
  render(ctx, garden, ui, mouse, 1.5);
} else {
  requestAnimationFrame(frame);
}
