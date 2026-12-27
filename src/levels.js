// Each published level is a self-contained, versioned puzzle. Do not change an
// existing seed/board/rules/targets without increasing its revision.
import {SHAPES} from './engine.js';

export const LEVELS = [
  {
    id: 'test-1', revision: 1, title: 'test level 1',
    width: 5, height: 5, seed: 9, shapes: [...SHAPES],
    targets: [0,4,12,20,24].map(cell => ({cell,hits:1})),
    medals: {gold:3,silver:5,bronze:10},
    solution: [[16,21],[17,22],[12,13]],
  },
  {
    id: 'test-2', revision: 1, title: 'test level 2',
    width: 5, height: 5, seed: 25, shapes: [...SHAPES],
    targets: [{cell:6,hits:1},{cell:12,hits:2},{cell:18,hits:1},{cell:24,hits:1}],
    medals: {gold:4,silver:6,bronze:10},
    solution: [[11,12],[16,17],[13,18],[17,22]],
  },
];
