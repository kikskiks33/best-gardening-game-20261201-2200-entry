// Mouse and keyboard: what a click on a plot means depends on the tool
// in hand, and the panel is just rectangles you can click too.

import { CROPS } from './config.js';
import { plotRect, LAYOUT } from './render.js';
import { plantSeed, waterPlot, pullWeed, harvestPlot, buySeeds, refillCan, isReady } from './world.js';
import { sfx, toggleMute } from './audio.js';
import { burst } from './render.js';

function inside(r, x, y) {
  return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// Which plot, if any, sits under this canvas point.
export function plotAt(x, y) {
  for (let i = 0; i < 24; i++) {
    const r = plotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

// Do the thing the current tool does on a plot. Returns true if the garden changed.
function useToolOnPlot(garden, ui, index) {
  const plot = garden.plots[index];
  const pr = plotRect(index);
  if (plot.weed) {
    if (pullWeed(garden, index)) { sfx.weed(); burst(pr.cx, pr.cy, 'petal', 8); return true; }
    return false;
  }
  if (isReady(plot)) {
    if (harvestPlot(garden, index)) { sfx.harvest(); sfx.coin(); burst(pr.cx, pr.cy - 10, 'spark', 14); return true; }
    return false;
  }
  if (ui.tool === 'can') {
    if (waterPlot(garden, index)) { sfx.water(); burst(pr.cx, pr.cy, 'water', 12); return true; }
    sfx.error();
    return false;
  }
  if (ui.tool === 'seed' && ui.seed) {
    if (plantSeed(garden, index, ui.seed)) { sfx.plant(); burst(pr.cx, pr.cy + 8, 'petal', 8); return true; }
    sfx.error();
    return false;
  }
  if (ui.tool === 'trowel') {
    // The trowel on a planted plot just admires it.
    return false;
  }
  return false;
}

export function handleClick(garden, ui, x, y, onEndDay, onRestart) {
  // Panel first: tools, seed packets, buy buttons.
  if (ui.toolRects) {
    for (const r of ui.toolRects) {
      if (inside(r, x, y)) { ui.tool = r.id; ui.seed = null; return; }
    }
  }
  if (ui.seedRects) {
    for (const r of ui.seedRects) {
      if (r.buy && inside(r.buy, x, y)) { buySeeds(garden, r.buy.crop, 1); sfx.coin(); return; }
      if (inside(r, x, y)) { ui.tool = 'seed'; ui.seed = r.id; return; }
    }
  }
  if (ui.muteRect && inside(ui.muteRect, x, y)) { toggleMute(); return; }
  if (ui.pondRect && inside(ui.pondRect, x, y)) { if (refillCan(garden)) sfx.water(); return; }
  if (ui.endDayRect && inside(ui.endDayRect, x, y)) { onEndDay(); return; }

  // Then the beds.
  const index = plotAt(x, y);
  if (index >= 0) useToolOnPlot(garden, ui, index);
}

export function handleKey(garden, ui, key, onEndDay, onRestart) {
  const k = key.toLowerCase();
  if (k === ' ') { onEndDay(); return; }
  if (k === 'r') { onRestart(); return; }
  if (k === 'm') { toggleMute(); return; }
  if (k === 'c') { ui.tool = 'can'; ui.seed = null; return; }
  if (k === 't') { ui.tool = 'trowel'; ui.seed = null; return; }
  const crop = CROPS.find((c) => c.key === key);
  if (crop) { ui.tool = 'seed'; ui.seed = crop.id; }
}

// Fresh UI state: the can in hand, nothing hovered yet.
export function freshUI() {
  return {
    tool: 'can',
    seed: null,
    hoverPlot: -1,
    toolRects: [],
    seedRects: [],
    endDayRect: null,
    pondRect: null,
    muteRect: null,
  };
}
