// Screenshot staging: ?shot=<name>&seed=<n> jumps the garden to a fixed,
// photogenic moment, so the screenshots are real renders of the game's own
// code in states a player can actually reach. The seed keeps the weather
// and weeds identical from run to run.

import { freshGarden, plantSeed, waterPlot } from './world.js';

// Plant a crop and water it, skipping the chatty messages.
function quickPlant(garden, index, cropId) {
  const plot = garden.plots[index];
  if (plot.crop || plot.weed) return;
  garden.seeds[cropId] = (garden.seeds[cropId] || 0) + 1;
  plantSeed(garden, index, cropId);
  waterPlot(garden, index);
  garden.message = 'Bramble & Bloom — a year in the garden.';
  garden.hint = 'Plant, water, harvest. Friends grow faster side by side.';
}

const SHOTS = {
  // Spring, day one: fresh beds, first seeds in, can in hand.
  start(garden) {
    garden.day = 1;
    quickPlant(garden, 0, 'pea');
    quickPlant(garden, 1, 'lettuce');
    quickPlant(garden, 2, 'pea');
    quickPlant(garden, 6, 'lettuce');
    quickPlant(garden, 7, 'carrot');
    quickPlant(garden, 12, 'tomato');
    // One sprout already up, so the bed shows two stages at once.
    garden.plots[0].growth = 30;
    garden.plots[6].growth = 12;
    garden.message = 'Spring, Day 1 — the first seeds are in. Water them and watch.';
    garden.hint = 'Click a seed packet, then a plot. The can waters. Space ends the day.';
  },

  // High summer: every bed busy, crops at every stage, a bee at work.
  summer(garden) {
    garden.day = 10;
    garden.coins = 86;
    garden.earnedTotal = 62;
    garden.harvest = { pea: 4, lettuce: 3, tomato: 2, sunflower: 1, pumpkin: 0, carrot: 2, moonpetal: 0 };
    garden.harvestedTotal = 12;
    const plan = [
      [0, 'tomato', 5], [1, 'sunflower', 5], [2, 'tomato', 4], [3, 'sunflower', 3],
      [4, 'tomato', 2], [5, 'lettuce', 1],
      [6, 'pea', 5], [7, 'carrot', 4], [8, 'pea', 3], [9, 'carrot', 5],
      [10, 'lettuce', 2], [11, 'pea', 1],
      [12, 'sunflower', 5], [13, 'tomato', 4], [14, 'sunflower', 2],
      [15, 'tomato', 5], [16, 'lettuce', 3], [17, 'carrot', 1],
      [18, 'pea', 2], [19, 'tomato', 3],
    ];
    for (const [i, crop, stage] of plan) {
      quickPlant(garden, i, crop);
      garden.plots[i].growth = [0, 12, 34, 58, 82, 100][stage];
      garden.plots[i].moisture = 2;
    }
    garden.plots[12].sparkle = 1;
    garden.bee = { plot: 12, timer: 0 };
    garden.weather = 'sunny';
    garden.message = 'Summer, Day 10 — tomatoes ripening, the bee on the sunflowers.';
    garden.hint = 'Friends grow faster side by side: tomatoes love sunflowers. ♥ means a good neighbour.';
  },

  // Autumn: pumpkins fattening, the basket full, the festival in sight.
  autumn(garden) {
    garden.day = 18;
    garden.coins = 132;
    garden.earnedTotal = 118;
    garden.harvest = { pea: 8, lettuce: 6, tomato: 5, sunflower: 4, pumpkin: 1, carrot: 6, moonpetal: 0 };
    garden.harvestedTotal = 30;
    const plan = [
      [0, 'pumpkin', 5], [1, 'lettuce', 4], [2, 'pumpkin', 3], [3, 'carrot', 5],
      [4, 'pumpkin', 2], [5, 'lettuce', 1],
      [6, 'carrot', 5], [7, 'pea', 3], [8, 'carrot', 4], [9, 'pumpkin', 4],
      [10, 'lettuce', 5], [11, 'carrot', 2],
      [12, 'pumpkin', 1], [13, 'tomato', 5], [14, 'sunflower', 3],
      [15, 'carrot', 1], [16, 'pumpkin', 5], [17, 'lettuce', 2],
    ];
    for (const [i, crop, stage] of plan) {
      quickPlant(garden, i, crop);
      garden.plots[i].growth = [0, 12, 34, 58, 82, 100][stage];
      garden.plots[i].moisture = 1;
    }
    garden.plots[3].weed = true;
    garden.weather = 'cloudy';
    garden.message = 'Autumn, Day 18 — pumpkins fattening, basket nearly full. 118/200¢.';
    garden.hint = 'A weed crept in — pull it before it chokes the carrots.';
  },

  // Winter night: moonpetals glowing in the snow, festival eve.
  winter(garden) {
    garden.day = 27;
    garden.coins = 148;
    garden.earnedTotal = 141;
    garden.harvest = { pea: 10, lettuce: 8, tomato: 7, sunflower: 5, pumpkin: 4, carrot: 9, moonpetal: 1 };
    garden.harvestedTotal = 44;
    const plan = [
      [0, 'moonpetal', 5], [1, 'sunflower', 3], [2, 'moonpetal', 4], [3, 'carrot', 2],
      [4, 'moonpetal', 5], [5, 'lettuce', 1],
      [6, 'carrot', 5], [7, 'moonpetal', 3], [8, 'pea', 2], [9, 'carrot', 4],
      [12, 'moonpetal', 5], [13, 'sunflower', 2], [14, 'moonpetal', 4],
      [18, 'pumpkin', 5], [19, 'carrot', 3],
    ];
    for (const [i, crop, stage] of plan) {
      quickPlant(garden, i, crop);
      garden.plots[i].growth = [0, 12, 34, 58, 82, 100][stage];
      garden.plots[i].moisture = 1;
    }
    garden.weather = 'sunny';
    garden.message = 'Winter, Day 27 — moonpetals glowing. One more day to the festival.';
    garden.hint = 'Moonpetals bloom silver on winter nights — and sell for 20¢ each.';
  },
};

export function stageShot(name, seed = 1) {
  const garden = freshGarden(seed);
  const fn = SHOTS[name];
  if (!fn) return garden;
  fn(garden);
  // Keep the can full and the tool on it, so the screenshots show the
  // watering can in hand exactly as a player would hold it.
  garden.water = 12;
  return garden;
}
