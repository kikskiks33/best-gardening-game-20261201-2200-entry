// Bramble & Bloom — everything tunable lives here, so balancing the game
// means editing this one file and not hunting through the drawing code.

export const VIEW = { w: 1280, h: 800 };

// The garden: four raised beds, six plots each. A plot is just an index;
// beds are only a visual grouping (and a handy way to talk about the garden).
export const BEDS = 4;
export const PLOTS_PER_BED = 6;
export const PLOT_COUNT = BEDS * PLOTS_PER_BED;

// A year is four seasons of seven days. Day 28 ends with the Harvest Festival.
export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { name: 'Spring', short: 'Spr', sky: '#bfe3c0', skyTop: '#a8d8e8', leaf: '#7ec850' },
  { name: 'Summer', short: 'Sum', sky: '#ffe9a8', skyTop: '#8fd0f0', leaf: '#4da33d' },
  { name: 'Autumn', short: 'Aut', sky: '#f7c98a', skyTop: '#c8a8d8', leaf: '#d88a2a' },
  { name: 'Winter', short: 'Win', sky: '#dfe8f2', skyTop: '#9db8d8', leaf: '#8aa8c8' },
];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length; // 28

// Coins: what a harvest is worth, and what the festival asks of you.
export const START_COINS = 24;
export const FESTIVAL_GOAL = 200;

// The can holds this much water; one click on a plot spends one.
export const CAN_CAPACITY = 12;

// Crops. `days` is how long it takes at full speed; `home` is the season
// it loves (growth x1.5 there, x0.5 anywhere else, except moonpetal which
// only truly wakes in winter). `friends` are the crops it grows faster
// next to — the companion-planting heart of the game.
export const CROPS = [
  {
    id: 'pea', name: 'Pea', key: '1',
    seedCost: 2, sell: 6, days: 3, home: 0,
    friends: ['carrot'], color: '#5da83c', fruit: '#7ed957',
    blurb: 'Climbs anything. Loves carrots next door.',
  },
  {
    id: 'lettuce', name: 'Lettuce', key: '2',
    seedCost: 1, sell: 4, days: 2, home: 0,
    friends: ['pumpkin'], color: '#8fce62', fruit: '#a8e07a',
    blurb: 'Quick and cheerful. Keeps pumpkins company.',
  },
  {
    id: 'tomato', name: 'Tomato', key: '3',
    seedCost: 3, sell: 10, days: 4, home: 1,
    friends: ['sunflower'], color: '#d94f30', fruit: '#e85d3d',
    blurb: 'Sun-hungry. Grows tall in a sunflower’s shade.',
  },
  {
    id: 'sunflower', name: 'Sunflower', key: '4',
    seedCost: 2, sell: 7, days: 3, home: 1,
    friends: ['tomato', 'moonpetal'], color: '#f2b705', fruit: '#ffcf3d',
    blurb: 'The bees’ favourite. Good company for tomatoes.',
  },
  {
    id: 'pumpkin', name: 'Pumpkin', key: '5',
    seedCost: 4, sell: 14, days: 5, home: 2,
    friends: ['lettuce'], color: '#e07b1f', fruit: '#f08c2e',
    blurb: 'Slow, fat and proud. Likes lettuce at its feet.',
  },
  {
    id: 'carrot', name: 'Carrot', key: '6',
    seedCost: 2, sell: 6, days: 3, home: 2,
    friends: ['pea'], color: '#e07840', fruit: '#f08a4d',
    blurb: 'Quiet underground worker. Peas make it braver.',
  },
  {
    id: 'moonpetal', name: 'Moonpetal', key: '7',
    seedCost: 5, sell: 20, days: 4, home: 3,
    friends: ['sunflower'], color: '#b9a8ff', fruit: '#d8ccff',
    blurb: 'Blooms silver on winter nights. Worth the wait.',
  },
];

// What you start with: enough to fill a bed and learn the ropes.
export const START_SEEDS = { pea: 4, lettuce: 4, tomato: 2, sunflower: 2, pumpkin: 2, carrot: 2, moonpetal: 1 };

// Odds, rolled once per night when the day ends.
export const WEED_CHANCE_EMPTY = 0.16;   // a weed moves into an empty plot
export const WEED_CHANCE_PLANTED = 0.07; // a weed chokes a planted plot
export const RAIN_CHANCE = 0.25;         // rain waters every plot for free
export const CLOUD_CHANCE = 0.15;        // cloudy: soil dries slower

// Growth points per day at full speed (100 = ready to pick).
export function dailyGrowth(crop) {
  return 100 / crop.days;
}
