// A headless check of the rules, with no browser tricks: plant every crop,
// water it, grow it, harvest it, run a whole year, and make sure the numbers
// come out sane. The page shows the lines when ?selftest=1 is in the URL.

import { CROPS, TOTAL_DAYS, FESTIVAL_GOAL } from './config.js';
import {
  freshGarden, plantSeed, waterPlot, harvestPlot, buySeeds, refillCan,
  endDay, stageOf, isReady, growthRate, hasFriendNextDoor, seasonOf,
} from './world.js';

function check(name, ok, detail = '') {
  return `${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`;
}

export function runSelfTest() {
  const out = [];
  const g = freshGarden(7);

  // 1. Every crop can be planted, watered, grown and harvested.
  for (const crop of CROPS) {
    const plot = CROPS.indexOf(crop); // one plot per crop, beds 0 and 1
    const planted = plantSeed(g, plot, crop.id);
    const watered = waterPlot(g, plot);
    out.push(check(`plant+water ${crop.id}`, planted && watered));
  }
  // 2. Nothing is ready on day one.
  out.push(check('nothing ripe on day 1', g.plots.every((p) => !isReady(p))));

  // 3. Grow everything: water daily, end days, count the harvests.
  let days = 0;
  let harvested = 0;
  while (days < 12) {
    for (let i = 0; i < 24; i++) {
      if (g.plots[i].crop) g.plots[i].moisture = 2;
      if (g.plots[i].weed) g.plots[i].weed = false; // the gardener pulls weeds
    }
    g.water = 12;
    endDay(g);
    days++;
    for (let i = 0; i < 24; i++) {
      if (isReady(g.plots[i])) {
        const before = g.coins;
        if (harvestPlot(g, i)) harvested++;
        if (g.coins <= before) out.push(check(`harvest pays ${i}`, false, 'coins did not rise'));
      }
    }
  }
  out.push(check('all seven crops harvested', harvested >= 7, `${harvested} harvested in ${days} days`));

  // 4. A friend next door grows the plot faster.
  const a = freshGarden(11);
  plantSeed(a, 0, 'pea');
  plantSeed(a, 1, 'carrot');
  plantSeed(a, 6, 'pea');
  const withFriend = growthRate(a, 0);
  const alone = growthRate(a, 6);
  out.push(check('companion bonus exists', withFriend > alone, `${withFriend.toFixed(1)} vs ${alone.toFixed(1)}`));
  out.push(check('pea+carrot are friends', hasFriendNextDoor(a, 0) === 'carrot'));

  // 5. The can empties and refills; seeds cost coins.
  const b = freshGarden(13);
  b.water = 1;
  waterPlot(b, 0);
  out.push(check('can empties', b.water === 0));
  out.push(check('empty can refuses', waterPlot(b, 0) === false));
  refillCan(b);
  out.push(check('pond refills can', b.water === 12));
  const coinsBefore = b.coins;
  buySeeds(b, 'tomato', 2);
  out.push(check('shop charges coins', b.coins === coinsBefore - 6 && b.seeds.tomato >= 2));

  // 6. A full year ends at the festival, on day 28, with a star rating.
  const c = freshGarden(17);
  let res = null;
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    // A simple gardener: plant whatever is in season, water it, harvest it.
    for (let i = 0; i < 24; i++) {
      const p = c.plots[i];
      if (!p.crop && !p.weed) {
        const inSeason = CROPS.filter((cr) => cr.home === seasonOf(c.day) && (c.seeds[cr.id] || 0) > 0);
        if (inSeason.length) plantSeed(c, i, inSeason[0].id);
      }
      if (p.crop) p.moisture = 2;
      if (p.weed) p.weed = false;
      if (isReady(p)) harvestPlot(c, i);
    }
    c.water = 12;
    res = endDay(c);
  }
  out.push(check('year ends at festival', c.over === true && res !== null && res.festival === true));
  out.push(check('festival gives stars', c.stars >= 0 && c.stars <= 3, `${c.stars} stars, ${c.earnedTotal}¢ earned (goal ${FESTIVAL_GOAL})`));
  out.push(check('festival is winnable', c.earnedTotal >= FESTIVAL_GOAL, `${c.earnedTotal}¢ from a simple gardener (goal ${FESTIVAL_GOAL})`));

  // 7. Determinism: the same seed deals the same nights.
  const d1 = freshGarden(42);
  const d2 = freshGarden(42);
  for (let i = 0; i < 5; i++) { endDay(d1); endDay(d2); }
  const same = JSON.stringify(d1.plots) === JSON.stringify(d2.plots) && d1.weather === d2.weather;
  out.push(check('same seed, same garden', same));

  // 8. Stages walk 0 → 5 as growth climbs.
  out.push(check(
    'stages in order',
    [0, 12, 34, 58, 82, 100].map(stageOf).join(',') === '0,1,2,3,4,5',
  ));

  return out;
}
