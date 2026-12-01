// The garden itself: every plot, the seed box, the harvest basket, the
// coins, the calendar and the weather. No drawing here — render.js does
// that. The rules live here so they can be tested without a browser.

import {
  BEDS, PLOTS_PER_BED, PLOT_COUNT, DAYS_PER_SEASON, SEASONS, TOTAL_DAYS,
  START_COINS, FESTIVAL_GOAL, CAN_CAPACITY, CROPS, START_SEEDS,
  WEED_CHANCE_EMPTY, WEED_CHANCE_PLANTED, RAIN_CHANCE, CLOUD_CHANCE,
  dailyGrowth,
} from './config.js';
import { mulberry32, weightedPick, shuffled } from './random.js';

export const cropById = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// A plot: empty soil, or a crop growing in it, with moisture and maybe a weed.
export function emptyPlot() {
  return { crop: null, growth: 0, moisture: 0, weed: false, sparkle: 0 };
}

export function freshGarden(seed = (Date.now() % 2147483647)) {
  const rng = mulberry32(seed);
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i++) plots.push(emptyPlot());
  return {
    rng,
    seed,
    day: 1, // 1..28
    weather: 'sunny', // sunny | rainy | cloudy
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    harvest: Object.fromEntries(CROPS.map((c) => [c.id, 0])),
    harvestedTotal: 0,
    earnedTotal: 0,
    water: CAN_CAPACITY,
    plots,
    bee: null, // {x, y, tx, ty, timer} in garden pixels, or null
    message: 'Welcome to Bramble & Bloom! Plant a seed, water it, and watch it grow.',
    hint: 'Tip: click a seed packet, then a plot. Keys 1–7 pick seeds, C is the can.',
    over: false,
    stars: 0,
    log: [],
  };
}

export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function seasonName(day) {
  return SEASONS[seasonOf(day)].name;
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function seasonIndex(day) {
  return seasonOf(day);
}

// Growth stage from 0..100: 0 seed, 1 sprout, 2 growing, 3 almost there, 4 ready.
export function stageOf(growth) {
  if (growth <= 0) return 0;
  if (growth < 25) return 1;
  if (growth < 50) return 2;
  if (growth < 75) return 3;
  if (growth < 100) return 4;
  return 5;
}

export function isReady(plot) {
  return plot.crop !== null && plot.growth >= 100;
}

// Neighbours of a plot: left/right inside its bed only — beds are separated
// by wooden paths, so friendship doesn't jump the path.
export function neighbours(index) {
  const bed = Math.floor(index / PLOTS_PER_BED);
  const pos = index % PLOTS_PER_BED;
  const out = [];
  if (pos > 0) out.push(bed * PLOTS_PER_BED + pos - 1);
  if (pos < PLOTS_PER_BED - 1) out.push(bed * PLOTS_PER_BED + pos + 1);
  return out;
}

export function hasFriendNextDoor(garden, index) {
  const plot = garden.plots[index];
  if (!plot.crop) return null;
  const crop = cropById[plot.crop];
  for (const n of neighbours(index)) {
    const other = garden.plots[n];
    if (other.crop && crop.friends.includes(other.crop)) return other.crop;
  }
  return null;
}

// How fast this plot grows tonight: season love, a friend next door, and
// the bee's blessing all stack.
export function growthRate(garden, index) {
  const plot = garden.plots[index];
  if (!plot.crop) return 0;
  const crop = cropById[plot.crop];
  let rate = dailyGrowth(crop);
  const home = crop.home === seasonOf(garden.day);
  rate *= home ? 1.5 : 0.5;
  if (hasFriendNextDoor(garden, index)) rate *= 1.5;
  if (plot.sparkle > 0) rate *= 1.5;
  return rate;
}

function say(garden, text, hint = null) {
  garden.message = text;
  if (hint !== null) garden.hint = hint;
  garden.log.push(`Day ${garden.day}: ${text}`);
  if (garden.log.length > 40) garden.log.shift();
}

// --- player actions (each returns true when it did something) ---

export function plantSeed(garden, index, cropId) {
  const plot = garden.plots[index];
  const crop = cropById[cropId];
  if (!crop) return false;
  if (plot.crop) { say(garden, 'Something already grows there.', 'Harvest it first, or pick another plot.'); return false; }
  if (plot.weed) { say(garden, 'A weed is squatting there. Pull it out first!', 'Click the weed with the trowel — or any tool — to clear it.'); return false; }
  if ((garden.seeds[cropId] || 0) <= 0) {
    say(garden, `No ${crop.name} seeds left — buy more in the shop.`, 'Seeds cost coins. Harvests earn them back.');
    return false;
  }
  garden.seeds[cropId] -= 1;
  plot.crop = cropId;
  plot.growth = 0;
  plot.moisture = Math.max(plot.moisture, 1);
  const home = crop.home === seasonOf(garden.day);
  say(
    garden,
    `Planted ${crop.name}. ${home ? 'It loves this season — expect quick growth!' : 'It will grow slowly out of season.'}`,
    crop.blurb,
  );
  return true;
}

export function waterPlot(garden, index) {
  const plot = garden.plots[index];
  if (garden.water <= 0) {
    say(garden, 'The can is empty! Click the pond to refill it.', 'The pond is the blue patch at the garden’s edge.');
    return false;
  }
  if (plot.weed) { say(garden, 'Watering a weed? Pull it out instead.', null); return false; }
  if (!plot.crop && plot.moisture >= 2) { say(garden, 'That soil is soaked already.', null); return false; }
  garden.water -= 1;
  plot.moisture = 2;
  say(garden, plot.crop ? `Watered the ${cropById[plot.crop].name}. It drinks happily.` : 'Watered the bare soil. Ready for a seed now.');
  return true;
}

export function pullWeed(garden, index) {
  const plot = garden.plots[index];
  if (!plot.weed) return false;
  plot.weed = false;
  say(garden, 'Weed pulled! The bed breathes again.', 'Weeds sneak in overnight — check the beds each morning.');
  return true;
}

export function harvestPlot(garden, index) {
  const plot = garden.plots[index];
  if (!isReady(plot)) return false;
  const crop = cropById[plot.crop];
  const inSeason = crop.home === seasonOf(garden.day);
  const count = inSeason ? 2 : 1; // an in-season harvest is a double one
  garden.harvest[crop.id] += count;
  garden.harvestedTotal += count;
  const earned = crop.sell * count;
  garden.coins += earned;
  garden.earnedTotal += earned;
  garden.plots[index] = emptyPlot();
  say(
    garden,
    `Harvested ${count} ${crop.name}${count > 1 ? 's' : ''} (+${earned} coins)${inSeason ? ' — in-season bonus!' : ''}.`,
    `Sold for ${earned} coins. ${garden.coins} in the purse.`,
  );
  return true;
}

export function buySeeds(garden, cropId, n = 1) {
  const crop = cropById[cropId];
  if (!crop) return false;
  const cost = crop.seedCost * n;
  if (garden.coins < cost) {
    say(garden, `Not enough coins for ${crop.name} seeds (${cost} needed).`, 'Harvest something first — ripe crops are money.');
    return false;
  }
  garden.coins -= cost;
  garden.seeds[cropId] = (garden.seeds[cropId] || 0) + n;
  say(garden, `Bought ${n} ${crop.name} seed${n > 1 ? 's' : ''} for ${cost} coins.`, null);
  return true;
}

export function refillCan(garden) {
  if (garden.water >= CAN_CAPACITY) {
    say(garden, 'The can is already full.', null);
    return false;
  }
  garden.water = CAN_CAPACITY;
  say(garden, 'Can refilled at the pond. Splish splash.', 'A full can waters twelve plots.');
  return true;
}

// --- the night: growth, drying, weeds, weather, the bee ---

function rollWeather(garden) {
  const roll = garden.rng();
  garden.weather = roll < RAIN_CHANCE ? 'rainy' : roll < RAIN_CHANCE + CLOUD_CHANCE ? 'cloudy' : 'sunny';
  return garden.weather;
}

function growOvernight(garden) {
  let grew = 0;
  let ripened = 0;
  for (let i = 0; i < PLOT_COUNT; i++) {
    const plot = garden.plots[i];
    if (!plot.crop) continue;
    if (plot.weed) continue; // choked: no growth until the weed goes
    if (plot.moisture <= 0 && garden.weather !== 'rainy') continue; // thirsty plants wait
    const before = plot.growth;
    plot.growth = Math.min(100, plot.growth + growthRate(garden, i));
    if (plot.growth > before) grew++;
    if (before < 100 && plot.growth >= 100) ripened++;
    plot.sparkle = 0;
  }
  return { grew, ripened };
}

function drySoil(garden) {
  for (const plot of garden.plots) {
    if (garden.weather === 'rainy') plot.moisture = 2;
    else if (garden.weather === 'cloudy') { /* grey skies hold the damp: nothing dries */ }
    else plot.moisture = Math.max(0, plot.moisture - 1);
  }
}

function sproutWeeds(garden) {
  let count = 0;
  for (let i = 0; i < PLOT_COUNT; i++) {
    const plot = garden.plots[i];
    if (plot.weed) continue;
    const chance = plot.crop ? WEED_CHANCE_PLANTED : WEED_CHANCE_EMPTY;
    if (garden.rng() < chance) {
      plot.weed = true;
      count++;
    }
  }
  return count;
}

// The bee visits a sunflower if there is one, and blesses its neighbours.
function beeVisit(garden) {
  const sunny = [];
  for (let i = 0; i < PLOT_COUNT; i++) {
    if (garden.plots[i].crop === 'sunflower' && garden.plots[i].growth >= 50) sunny.push(i);
  }
  if (sunny.length === 0 || garden.rng() < 0.25) {
    garden.bee = null;
    return null;
  }
  const target = sunny[Math.floor(garden.rng() * sunny.length)];
  for (const n of [target, ...neighbours(target)]) {
    garden.plots[n].sparkle = 1;
  }
  garden.bee = { plot: target, timer: 0 };
  return target;
}

export function endDay(garden) {
  if (garden.over) return null;
  const weather = rollWeather(garden);
  const { grew, ripened } = growOvernight(garden);
  drySoil(garden);
  const weeds = sproutWeeds(garden);
  const beeAt = beeVisit(garden);
  garden.day += 1;

  const bits = [];
  if (weather === 'rainy') bits.push('Rain fell overnight — every bed is watered.');
  else if (weather === 'cloudy') bits.push('A grey morning. The soil stays damp.');
  else bits.push('A bright morning.');
  if (ripened > 0) bits.push(`${ripened} crop${ripened > 1 ? 's' : ''} ripened — ready to pick!`);
  if (weeds > 0) bits.push(`${weeds} weed${weeds > 1 ? 's' : ''} crept in overnight.`);
  if (beeAt !== null) bits.push('A bee danced on a sunflower — its neighbours will grow faster today.');
  if (grew === 0 && ripened === 0) bits.push('Nothing grew — thirsty plants need water.');

  if (garden.day > TOTAL_DAYS) {
    garden.over = true;
    garden.stars = garden.earnedTotal >= FESTIVAL_GOAL ? 3
      : garden.earnedTotal >= 140 ? 2
      : garden.earnedTotal >= 80 ? 1 : 0;
    say(garden, `The Harvest Festival is here! You earned ${garden.earnedTotal} coins.`, garden.stars === 3
      ? 'Three stars — the garden sang all year. A legendary harvest!'
      : garden.stars === 2 ? 'Two stars — a fine year in the garden.'
      : garden.stars === 1 ? 'One star — the garden gave what it could.'
      : 'The garden tried its best. Next year, water more and mind the weeds!');
    return { weather, grew, ripened, weeds, beeAt, festival: true };
  }
  say(
    garden,
    `Day ${garden.day} — ${seasonName(garden.day)}. ${bits.join(' ')}`,
    garden.day === 8 ? 'Summer now: tomatoes and sunflowers are in their element.'
      : garden.day === 15 ? 'Autumn: pumpkins and carrots take the stage.'
      : garden.day === 22 ? 'Winter: only the moonpetal truly loves the cold.'
      : null,
  );
  return { weather, grew, ripened, weeds, beeAt, festival: false };
}

// Score line for the festival screen.
export function festivalSummary(garden) {
  return {
    earned: garden.earnedTotal,
    harvested: garden.harvestedTotal,
    goal: FESTIVAL_GOAL,
    stars: garden.stars,
    met: garden.earnedTotal >= FESTIVAL_GOAL,
  };
}
