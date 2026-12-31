// Each published level is a self-contained, versioned puzzle. Do not change an
// existing seed/board/rules/targets without increasing its revision.
import {CLASSIC_SHAPES} from './engine.js';

export const LEVELS = [
  {
    id: 'test-1', revision: 1, title: 'level 1',
    width: 5, height: 5, seed: 9, shapes: [...CLASSIC_SHAPES],
    targets: [0,4,12,20,24].map(cell => ({cell,hits:1})),
    medals: {gold:3,silver:5,bronze:10},
    solution: [[16,21],[17,22],[12,13]],
  },
  {
    id: 'test-2', revision: 1, title: 'level 2',
    width: 5, height: 5, seed: 25, shapes: [...CLASSIC_SHAPES],
    targets: [{cell:6,hits:1},{cell:12,hits:2},{cell:18,hits:1},{cell:24,hits:1}],
    medals: {gold:4,silver:6,bronze:10},
    solution: [[13,14],[6,11],[20,21],[21,22]],
  },
  {
    id: 'test-3', revision: 1, title: 'level 3',
    width: 5, height: 5, seed: 67, shapes: [...CLASSIC_SHAPES],
    targets: [
      {cell:0,hits:1}, {cell:4,hits:1,mode:'nearby'},
      {cell:12,hits:2},
      {cell:20,hits:1,mode:'nearby'}, {cell:24,hits:1},
    ],
    medals: {gold:5,silver:7,bronze:12},
    solution: [[2,3],[15,20],[10,11],[16,17],[17,22]],
  },
  {
    id: 'test-4', revision: 2, title: 'level 4',
    width: 5, height: 5, seed: 46, shapes: ['circle','square','triangle','heart'],
    targets: [], collections: [{shape:'heart',count:18}],
    medals: {gold:3,silver:5,bronze:10},
    solution: [[10,15],[6,7],[6,11]],
  },
  {
    id: "experiment-05-five",
    revision: 1,
    title: 'level 5',
    width: 5,
    height: 5,
    seed: 7,
    shapes: ["circle","square","triangle","heart"],
    targets: [],
    collections: [{"shape":"heart","count":5,"mode":"exact"},{"shape":"square","count":6,"mode":"exact"}],
    medals: {"gold":4,"silver":6,"bronze":9},
    solution: [[6,11],[7,12],[2,7],[12,13]],
  },
  {
    id: 'test-6', revision: 1, title: 'level 6',
    width: 5, height: 5, seed: 16, shapes: [...CLASSIC_SHAPES],
    targets: [0,4,24].map(cell => ({cell,hits:1})),
    protectedCells: [12],
    medals: {gold:4,silver:7,bronze:10},
    solution: [[2,7],[8,13],[17,22],[3,4]],
  },
  {
    id: 'test-7', revision: 1, title: 'level 7',
    width: 4, height: 7, seed: 4, shapes: ['circle','square','triangle','trapezoid'],
    targets: [24,25,26,27].map(cell => ({cell,hits:2})),
    medals: {gold:4,silver:6,bronze:10},
    solution: [[14,18],[4,5],[21,25],[21,25]],
  },
  {
    id: 'test-8', revision: 2, title: 'level 8',
    width: 4, height: 5, seed: 594, shapes: ['circle','square','triangle','heart','trapezoid'],
    targets: [{cell:3,hits:1},{cell:18,hits:2},{cell:16,hits:1,mode:'nearby'}],
    medals: {gold:4,silver:6,bronze:10},
    solution: [[14,18],[6,7],[13,14],[10,11]],
  },
  {
    id: 'test-9', revision: 2, title: 'level 9',
    width: 5, height: 5, seed: 91, shapes: [...CLASSIC_SHAPES],
    targets: [], delivery: {start:2,destination:17},
    medals: {gold:4,silver:6,bronze:10},
    solution: [[13,14],[15,16],[6,11],[17,22]],
  },
  {
    id: 'test-10', revision: 3, title: 'level 10',
    width: 5, height: 5, seed: 581, shapes: ['circle','square','triangle','heart'],
    targets: [0,4,20,24].map(cell=>({cell,hits:1,mode:'nearby'})),
    protectedCells: [6,18],
    medals: {gold:4,silver:7,bronze:10},
    solution: [[15,20],[7,12],[7,8],[8,9]],
  },
  {
    id: 'frost-intro', revision: 2, title: 'level 11',
    width: 5, height: 5, seed: 4, shapes: [...CLASSIC_SHAPES],
    targets: [], frostedCells: [15,16,17,18,19,20,21,22,23,24],
    medals: {gold:5,silver:9,bronze:14},
    solution: [[11,12],[11,16],[15,20],[12,17],[13,14]],
  },
  {
    // Formerly displayed as test level 11. Retain its stable ID, seed,
    // revision and medal thresholds so players keep their personal bests.
    id: 'test-11', revision: 1, title: 'level 12',
    width: 5, height: 5, seed: 42, shapes: ['circle','square','triangle','trapezoid'],
    targets: [16,24].map(cell => ({cell,hits:1,mode:'nearby'})),
    delivery: {start:2,destination:23},
    medals: {gold:4,silver:7,bronze:12},
    solution: [[12,13],[9,14],[7,12],[22,23]],
  },
  {
    id: 'test-13', revision: 1, title: 'level 13',
    width: 4, height: 4, seed: 4139, shapes: ['circle','square','triangle','trapezoid'],
    targets: [], collections: [
      {shape:'circle',count:1,mode:'exact'},
      {shape:'square',count:6},
    ],
    medals: {gold:4,silver:6,bronze:8},
    solution: [[10,11],[6,7],[9,13],[8,12]],
  },
  {
    id: 'test-14', revision: 1, title: 'level 14',
    width: 4, height: 5, seed: 529, shapes: [...CLASSIC_SHAPES],
    targets: [], frostedCells: [2,3,6,7],
    frostedRefills: [{col:2,index:0},{col:3,index:0}],
    medals: {gold:4,silver:8,bronze:12},
    solution: [[8,9],[11,15],[18,19],[14,15]],
  },
  {
    id: 'test-15', revision: 1, title: 'level 15',
    width: 4, height: 5, seed: 773, shapes: ['circle','square','triangle','heart'],
    targets: [], frostedCells: [5,6,7,9,10,11,13,14,15],
    medals: {gold:4,silver:8,bronze:12},
    solution: [[8,9],[13,14],[13,14],[8,9]],
  },
  {
    id: 'test-16', revision: 1, title: 'level 16',
    width: 4, height: 5, seed: 531, shapes: [...CLASSIC_SHAPES], squareBlocks: true,
    targets: [{cell:3,hits:1},{cell:16,hits:2}],
    protectedCells: [10],
    medals: {gold:5,silver:8,bronze:12},
    solution: [[0,1],[5,6],[2,6],[13,17],[8,12]],
  },
  {
    id: 'test-17', revision: 1, title: 'level 17',
    width: 5, height: 5, seed: 402, shapes: [...CLASSIC_SHAPES],
    track: [6,7,8,13,18,17,16,11],
    targets: [{cell:15,hits:1},{cell:24,hits:1}],
    delivery: {start:17,destination:7},
    medals: {gold:5,silver:8,bronze:12},
    solution: [[12,13],[7,12],[7,12],[20,21],[15,16]],
  },
  {
    // Deliberate spectacle level: a densely marked board, but only three
    // shapes. The small palette makes hearts and heavy impacts cascade freely.
    id: 'test-18', revision: 1, title: 'level 18',
    width: 4, height: 7, seed: 156, shapes: ['circle','heart','trapezoid'],
    targets: [
      ...[4,5,6,7,12,13,14,15].map(cell=>({cell,hits:1,mode:'nearby'})),
      ...[8,9,10,11,24,27].map(cell=>({cell,hits:1})),
      ...[16,17,18,19].map(cell=>({cell,hits:2})),
      ...[20,21,22,23,25,26].map(cell=>({cell,hits:2,mode:'nearby'})),
    ],
    medals: {gold:1,silver:2,bronze:6},
    solution: [[22,23]],
  },
  {
    // Revisit the track as both an aid and a hazard, without new rules.
    id: 'test-19', revision: 1, title: 'level 19',
    width: 4, height: 5, seed: 964, shapes: [...CLASSIC_SHAPES],
    track: [5,6,10,14,13,9],
    targets: [{cell:6,hits:2},{cell:16,hits:1}],
    protectedCells: [9],
    medals: {gold:5,silver:8,bronze:12},
    solution: [[2,3],[4,5],[13,17],[11,15],[18,19]],
  },
  {
    // A swap pad makes a nonmatching preparatory swap possible.
    id: 'test-20', revision: 1, title: 'level 20',
    width: 4, height: 4, seed: 147, shapes: [...CLASSIC_SHAPES],
    freeSwapCells: [10],
    targets: [{cell:3,hits:1},{cell:12,hits:2}],
    medals: {gold:4,silver:7,bronze:12},
    solution: [[9,10],[8,9],[0,4],[9,13]],
  },
  {
    // Recombine the swap pad and 2×2 squares: three quiet setups lead to
    // one final swap that clears both top corners, then a lower square block.
    id: 'test-21', revision: 1, title: 'level 21',
    width: 4, height: 4, seed: 535, shapes: [...CLASSIC_SHAPES],
    squareBlocks: true, freeSwapCells: [6],
    targets: [0,3,15].map(cell=>({cell,hits:1})),
    medals: {gold:4,silver:7,bronze:12},
    solution: [[2,6],[8,9],[6,10],[2,3]],
  },
  {
    // A Wishwell is a new objective and a physical one-piece sink.
    id: 'test-22', revision: 1, title: 'level 22',
    width: 5, height: 4, seed: 1146, shapes: [...CLASSIC_SHAPES],
    targets: [],
    wishwell: {cell:13,wishes:CLASSIC_SHAPES.map(shape=>({shape,count:1}))},
    medals: {gold:4,silver:7,bronze:12},
    solution: [[2,7],[9,14],[12,13],[12,17]],
  },
  {
    // Feed via quiet preparation and direct local transport.
    id: 'test-23', revision: 1, title: 'level 23',
    width: 4, height: 5, seed: 50, shapes: [...CLASSIC_SHAPES],
    targets: [], freeSwapCells: [13],
    wishwell: {cell:14,wishes:[{shape:'square',count:2},{shape:'star',count:1}]},
    medals: {gold:3,silver:5,bronze:9},
    solution: [[9,13],[13,14],[12,16]],
  },
  {
    // Air falls and water rises toward a fixed surface. Two queued coats
    // enter from the water edge and must be brought back up to clear.
    id: 'test-24', revision: 1, title: 'level 24',
    width: 4, height: 6, waterline: 3, seed: 89, shapes: [...CLASSIC_SHAPES],
    targets: [], frostedCells: [9,10,12,13,14,15],
    frostedRefills: [{col:1,index:0,side:'bottom'},{col:1,index:1,side:'bottom'}],
    medals: {gold:4,silver:7,bronze:12},
    solution: [[9,10],[13,14],[8,12],[4,5]],
  },
  {
    id: "experiment-25-water-warmth",
    revision: 1,
    title: 'level 25',
    width: 6,
    height: 6,
    waterline: 3,
    seed: 10,
    shapes: ["circle","square","triangle","star","heart"],
    delivery: {"start":31,"destination":20},
    frostedCells: [31],
    warmCells: [25],
    targets: [{"cell":5,"hits":1,"mode":"nearby"}],
    medals: {"gold":6,"silver":8,"bronze":10},
    solution: [[4,5],[16,22],[7,8],[13,19],[6,7],[19,20]],
  },
  {
    // Chapter 3 opener: clear the entrance to exchange its settled
    // occupant with a distant exit, lifting the cargo toward the flag.
    id: 'test-26', revision: 1, title: 'level 26',
    width: 4, height: 5, seed: 97, shapes: [...CLASSIC_SHAPES],
    targets: [], delivery: {start:13,destination:6}, portals: [{entry:17,exit:3}],
    medals: {gold:4,silver:7,bronze:12},
    solution: [[6,10],[14,18],[9,13],[6,7]],
  },
  {
    // Build rather than destroy: the corner badges describe one final
    // pattern. A correct piece may need to leave its position temporarily.
    id: 'test-27', revision: 1, title: 'level 27',
    width: 6, height: 7, seed: 1,
    shapes: ['circle','square','triangle','star','heart','trapezoid'],
    targets: [],
    pattern: [26,27,28,32,33,34,38,39,40].map((cell,i)=>({cell,shape:i%2?'star':'circle'})),
    freeSwapCells: [26,28,33,38,40,21],
    medals: {gold:8,silver:12,bronze:18},
    solution: [[31,37],[20,21],[26,27],[26,32],[21,27],[22,28],[28,34],[22,28]],
  },
  {
    // A narrow bare passage limits access to lower layers. Most of the
    // surrounding frozen terrain is not an objective.
    id: 'test-28', revision: 1, title: 'level 28',
    width: 6, height: 7, seed: 209,
    shapes: ['circle','square','triangle','star','heart'],
    targets: [{cell:40,hits:2}],
    frostedCells: [0,1,3,4,5,6,7,9,10,11,12,13,15,16,17,18,19,21,22,23,24,25,27,28,29,30,31,33,34,35,36,37,39,40,41],
    requireFrostClear: false,
    medals: {gold:6,silver:9,bronze:13},
    solution: [[26,32],[31,37],[25,26],[38,39],[39,40],[38,39]],
  },
  {
    // Reuse one visible heavy as a tool: prepare two different falls and
    // send it between them through a portal. Authored refill prefixes
    // preserve the intended setup and allow slower legitimate recoveries.
    id: 'test-29-heavy-return', revision: 2, title: 'level 29',
    width: 5, height: 5, seed: 1120,
    shapes: ['circle','square','triangle','star','trapezoid'],
    targets: [{cell:20,hits:1},{cell:14,hits:1}],
    collections: [{shape:'star',count:1,mode:'exact'},{shape:'circle',count:1,mode:'exact'}],
    portals: [{entry:4,exit:20}],
    initialBoard: [
      "trapezoid","square","triangle","triangle","square",
      "star","triangle","square","square","star",
      "square","square","circle","triangle","circle",
      "square","triangle","square","star","triangle",
      "star","square","circle","circle","square",
    ],
    refillPrefixes: [
      ["triangle","star","star","square","triangle","square","triangle","square","square","triangle","square","star","square","triangle","square","triangle","triangle","circle","square","star","triangle","square","star","circle"],
      ["square","star","square","square","circle","square","square","triangle","triangle","star","triangle","square","triangle","square","triangle","star","star","square","triangle","triangle","circle","star","square","square"],
      ["star","triangle","square","circle","circle","triangle","square","square","square","circle","triangle","triangle","circle","triangle","square","square","square","square","triangle","star","square","circle","star","square"],
      ["circle","star","triangle","circle","circle","square","triangle","triangle","circle","star","square","circle","triangle","triangle","star","triangle","square","star","triangle","triangle","triangle","triangle","star","triangle"],
      ["square","triangle","circle","square","triangle","star","square","square","triangle","square","square","square","triangle","circle","triangle","circle","triangle","square","circle","circle","triangle","square","triangle","star"],
    ],
    medals: {gold:5,silver:7,bronze:9},
    solution: [[11,12],[13,18],[5,6],[13,14],[8,13]],
  },
];
