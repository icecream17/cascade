import {createGame, validateLevel, adjacent, solved, hitsLeft, medalFor} from './engine.js';
import {LEVELS} from './levels.js';
import {createProgress} from './progress.js';

const $ = id => document.getElementById(id);
const MEDALS = ['bronze','silver','gold'];
const capitalize = str => str[0].toUpperCase() + str.slice(1);
const PREVIEW = 9;
let storage;
try { storage = window.localStorage; } catch {}
const progress = createProgress(storage, LEVELS);

const ids = new Set();
for (const config of LEVELS) {
  validateLevel(config);
  if (ids.has(config.id)) throw new Error('Duplicate level id: ' + config.id);
  ids.add(config.id);
}

let level, game, state, cells, upcoming;
let selected = -1, busy = false, dead = false, turn = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function labelCell(i) {
  return 'R' + (Math.floor(i / level.width)+1) + 'C' + (i % level.width+1);
}
function bestLabel(config) {
  const best = progress.best(config);
  return best === null ? 'Not cleared' : capitalize(medalFor(config,best)) + ' · ' + best + ' moves';
}
function renderPicker() {
  const options = LEVELS.map(config => {
    const option = element('option',null,config.title + ' — ' + bestLabel(config));
    option.value = config.id;
    return option;
  });
  $('level-select').replaceChildren(...options);
  $('level-select').value = level.id;
  $('best').textContent = 'Personal best: ' + bestLabel(level);
}
function renderMedals() {
  const best = progress.best(level);
  $('medals').replaceChildren(...MEDALS.map(medal => {
    const card = element('div','medal');
    card.dataset.medal = medal;
    card.dataset.earned = String(best !== null && best <= level.medals[medal]);
    card.append(element('b',null,capitalize(medal)),element('span',null,'≤ ' + level.medals[medal] + ' moves'));
    return card;
  }));
}
function makeBoard() {
  $('board').style.setProperty('--columns',level.width);
  $('queues').style.setProperty('--columns',level.width);
  $('board').setAttribute('aria-label',level.width + ' by ' + level.height + ' puzzle board');
  cells = Array.from({length:level.width * level.height}, (_,i) => {
    const button = element('button','cell');
    button.type = 'button';
    button.dataset.cell = i;
    const shape = element('span','shape'), count = element('span','target-count');
    count.setAttribute('aria-hidden','true');
    button.append(shape,count);
    return {button,shape,count};
  });
  $('board').replaceChildren(...cells.map(cell => cell.button));
  const columns = [];
  upcoming = Array.from({length:level.width},(_,col) => {
    const column = element('div','queue');
    column.setAttribute('aria-label','Column ' + (col+1));
    columns.push(column);
    const tiles = Array.from({length:PREVIEW},() => element('span','shape'));
    column.append(...tiles);
    return tiles;
  });
  $('queues').replaceChildren(...columns);
}

function draw(view = state, hits = new Set()) {
  const ended = solved(state) || state.moves >= level.medals.bronze || dead;
  const layered = level.targets.some(target => target.hits > 1);
  cells.forEach(({button,shape,count},i) => {
    const remaining = view.remaining[i];
    shape.dataset.kind = view.board[i];
    count.hidden = remaining === 0;
    count.textContent = layered && remaining ? String(remaining) : '';
    button.classList.toggle('target',remaining > 0);
    button.classList.toggle('layered',remaining > 1);
    button.classList.toggle('flash',hits.has(i));
    button.setAttribute('aria-label','Row '+(Math.floor(i / level.width)+1)+', column '+(i % level.width+1)+': '+view.board[i]+
      (remaining ? ', '+remaining+' target '+(remaining === 1 ? 'hit' : 'hits')+' left' : ''));
    button.setAttribute('aria-pressed',String(i === selected));
    button.setAttribute('aria-disabled',String(busy || ended));
  });
  upcoming.forEach((column,col) => column.forEach((tile,k) => {
    const shape = game.refillAt(col,view.used[col]+k);
    tile.dataset.kind = shape;
    tile.title = shape;
    tile.setAttribute('aria-label',shape);
  }));
  $('moves').textContent = 'Moves: ' + view.moves + '/' + level.medals.bronze;
  $('cleared').textContent = 'Targets: ' + level.targets.filter(t => !view.remaining[t.cell]).length + '/' + level.targets.length;
  $('hits-left').hidden = !layered;
  $('hits-left').textContent = 'Hits left: ' + hitsLeft(view);
}
const say = text => { $('status').textContent = text; };
const pause = () => new Promise(resolve => setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180));
function reset() {
  turn++;
  state = game.start();
  selected = -1;
  busy = false;
  dead = game.legalSwaps(state).length === 0;
  draw();
  say(dead ? 'No legal moves. Reset or choose another level.' : 'Select a shape to begin.');
}
function selectLevel(id) {
  level = LEVELS.find(config => config.id === id) ?? LEVELS[0];
  game = createGame(level);
  $('level-title').textContent = level.title;
  document.title = 'Cascade — ' + level.title;
  $('instructions').textContent = level.targets.some(t => t.hits > 1)
    ? 'Clear every marked cell. Numbers show how many hits are left; each cascade wave removes one layer.'
    : 'Clear every marked cell at least once. Marks stay on their cells when shapes fall.';
  $('solution').open = false;
  $('solution-moves').replaceChildren(...level.solution.map(([i,j]) => element('li',null,labelCell(i)+' ↔ '+labelCell(j))));
  renderPicker();
  renderMedals();
  makeBoard();
  reset();
}
async function choose(i) {
  if (busy || dead || solved(state) || state.moves >= level.medals.bronze) return;
  if (selected === i) {
    selected = -1;
    say('Select a shape.');
    draw();
    return;
  }
  if (selected === -1 || !adjacent(level,selected,i)) {
    selected = i;
    say('Select an adjacent shape to swap.');
    draw();
    return;
  }
  let result;
  try { result = game.step(state,selected,i); }
  catch (error) {
    selected = -1;
    draw();
    say('This cascade could not be resolved. Reset to try again.');
    console.error(error);
    return;
  }
  selected = -1;
  if (!result) {
    say('No match. Move not counted.');
    draw();
    return;
  }
  const token = ++turn;
  busy = true;
  for (const [k,wave] of result.waves.entries()) {
    say('Cascade '+(k+1)+' of '+result.waves.length);
    draw(wave.before,wave.hits);
    await pause();
    if (token !== turn) return;
    draw(wave.after);
    await pause();
    if (token !== turn) return;
  }
  state = result.state;
  busy = false;
  if (solved(state)) {
    const personalBest = progress.record(level,state.moves);
    renderPicker();
    renderMedals();
    say(capitalize(medalFor(level,state.moves)) + '! Solved in '+state.moves+' moves.' + (personalBest ? ' New personal best.' : ''));
  } else if (state.moves === level.medals.bronze) {
    say('Out of moves. Reset to try again.');
  } else if (game.legalSwaps(state).length === 0) {
    dead = true;
    say('No legal moves left. Reset to try again.');
  } else {
    say(result.waveCount+' '+(result.waveCount === 1 ? 'cascade' : 'cascades')+'. Select your next swap.');
  }
  draw();
}
$('board').addEventListener('click',event => {
  const cell = event.target.closest('[data-cell]');
  if (cell) choose(Number(cell.dataset.cell));
});
$('level-select').addEventListener('change',event => selectLevel(event.target.value));
$('reset').addEventListener('click',reset);
selectLevel(LEVELS[0].id);
