// config.js — levels, palettes and tuning for The Lantern Cartographer.

export const VIEW = { width: 1280, height: 800 };

export const TUNING = {
  stepMs: 118,            // ms per cell while walking (answers at once, still smooth)
  oilPerStep: 0.16,
  oilPerSecond: 0.22,
  compassOilCost: 6,
  compassMs: 2400,
  thornOilCost: 8,
  oilPickup: 34,
  scoreBase: 10000,
  scorePerSecond: 9,
  scorePerStep: 14,
  scorePerDeadEnd: 160,
  scorePerOilLeft: 18,
};

// Each depth is larger and harder for a stated reason, shown on its intro card.
export const LEVELS = [
  {
    name: 'The Dusk Garden',
    depth: 'DEPTH I',
    cols: 17, rows: 13, seed: 12012, keys: 1, oilFlasks: 3, thorns: 3,
    lantern: 3.4, braid: 0.10, shifting: false, parSeconds: 75,
    reason: 'One brass key. Learn the lantern, the chart, and the chalk.',
    palette: {
      sky: '#0d2b2e', panel: '#123a3c', panelEdge: '#2a6b63',
      floor: '#1d4a42', floorAlt: '#215349', exploredFloor: '#2a6b57',
      wall: '#0a2018', wallTop: '#3f8f5f', wallLeaf: '#57b877',
      ink: '#f4e8c8', dim: '#a8c8b8', accent: '#f2c14e', exit: '#7dff9a',
      danger: '#ff7a6b', trail: '#f2c14e',
    },
  },
  {
    name: 'The Flooded Crypt',
    depth: 'DEPTH II',
    cols: 21, rows: 15, seed: 90210, keys: 2, oilFlasks: 4, thorns: 6,
    lantern: 3.0, braid: 0.07, shifting: false, parSeconds: 130,
    reason: 'Two keys, thorn mire in the dead ends, and a shorter light.',
    palette: {
      sky: '#141a26', panel: '#1c2436', panelEdge: '#3d4c6e',
      floor: '#27334d', floorAlt: '#2c3a57', exploredFloor: '#3a4f75',
      wall: '#0d1220', wallTop: '#5a6f96', wallLeaf: '#8498bd',
      ink: '#f0e6cf', dim: '#a9b6cf', accent: '#ffb347', exit: '#8dffc8',
      danger: '#ff8a70', trail: '#ffb347',
    },
  },
  {
    name: 'The Shifting Hedge',
    depth: 'DEPTH III',
    cols: 25, rows: 17, seed: 777001, keys: 2, oilFlasks: 5, thorns: 9,
    lantern: 2.6, braid: 0.12, shifting: true, parSeconds: 190,
    reason: 'The hedge breathes: spare passages open and close. Trust your chart.',
    palette: {
      sky: '#241228', panel: '#331a38', panelEdge: '#6e3d72',
      floor: '#3d2145', floorAlt: '#45264e', exploredFloor: '#5c3468',
      wall: '#180a1e', wallTop: '#7a4a8f', wallLeaf: '#a878c4',
      ink: '#f6ead2', dim: '#cbb3d6', accent: '#ffd166', exit: '#9dffb0',
      danger: '#ff7d9c', trail: '#ffd166',
    },
  },
];

export const CONTROLS = [
  ['WASD / Arrows', 'walk the corridors'],
  ['Click a corridor', 'chart a route and walk it'],
  ['SPACE', 'compass pulse toward the gate (6 oil)'],
  ['C', 'chalk-mark this spot / rub it out'],
  ['R', 'restart this depth'],
  ['M', 'mute the lantern sounds'],
];
