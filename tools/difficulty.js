// A reproducible *proxy*, not a model of human ability. Uniform legal moves
// give a baseline; a one-wave policy sees immediate matches and goals but
// doesn't simulate cascades, inspect the queue, or search future moves.
// The settled policy has exact single-move foresight, including refills and
// impacts, but still can't plan even one extra future move.
import {createGame, matched, targetHit, failed, solved} from '../src/engine.js';
import {settlingTracks} from '../src/geometry.js';
import {LEVELS} from '../src/levels.js';
import {pathToFileURL} from 'node:url';

function randomSource(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s,1664525)+1013904223) >>> 0) / 2**32);
}
function evaluateImmediate(level,state,[i,j]) {
  const board = state.board.slice();
  [board[i],board[j]] = [board[j],board[i]];
  const hits = matched(level,board);
  let progress = 0;
  let unsafe = (level.protectedCells ?? []).some(cell => hits.has(cell));
  for (const target of level.targets) {
    if (state.remaining[target.cell] > 0 && targetHit(level,target,hits)) progress++;
  }
  for (const [index,goal] of (level.collections ?? []).entries()) {
    const count = [...hits].filter(cell => board[cell] === goal.shape).length;
    const remaining = state.collectionRemaining[index];
    if (goal.mode === 'exact' && count > remaining) unsafe = true;
    progress += Math.min(remaining,count) / 3;
  }
  // Frost travels with swapped pieces; its removal is immediately visible.
  if (state.frostedCells && !state.frostOptional) {
    const frost = new Set(state.frostedCells.map(cell => cell === i ? j : cell === j ? i : cell));
    progress += [...hits].filter(cell => frost.has(cell)).length / 3;
  }
  const firstSettle=(state.delivery||level.wishwell)?settlingTracks(level,hits):null;
  if (state.delivery) {
    const {cell,destination} = state.delivery;
    const swapped = cell === i ? j : cell === j ? i : cell;
    const distance = p => Math.abs(p % level.width - destination % level.width) +
      Math.abs(Math.floor(p/level.width)-Math.floor(destination/level.width));
    if (hits.has(swapped)) unsafe = true;
    else {
      // Predict the survivor's landing from the shared first-wave plan;
      // later refills, matches, impact and track remain unknown.
      const landing=firstSettle.find(t=>t.from===swapped).to;
      progress += distance(cell)-distance(landing);
    }
  }
  if (level.wishwell) {
    // Predict a surviving occupant after the first clear, without refills,
    // later cascades, track motion or the subsequent intake itself.
    const {cell,wishes}=level.wishwell;
    const occupant=firstSettle.find(t=>t.to===cell).from;
    const shape=occupant===null?undefined:board[occupant];
    const index=wishes.findIndex(w=>w.shape===shape);
    if(index>=0&&state.wellRemaining[index]>0)progress++;
  }
  if(level.pattern?.length) {
    // Predict survivor landings, never assume an unknown refill is correct.
    const plan=settlingTracks(level,hits);
    progress+=level.pattern.reduce((sum,g)=>sum+(board[plan.find(p=>p.to===g.cell).from]===g.shape?1:0)-(state.board[g.cell]===g.shape?1:0),0);
  }
  return {unsafe,progress};
}

function evaluateSettled(level,state,move,game) {
  const next=game.step(state,...move,{recordWaves:false}).state;
  if (failed(next)) return {unsafe:true,progress:0,next};
  let progress=state.remaining.reduce((sum,n,i)=>sum+n-next.remaining[i],0);
  progress+=state.collectionRemaining.reduce((sum,n,i)=>sum+(n-next.collectionRemaining[i])/3,0);
  if(state.frostedCells && !state.frostOptional)progress+=(state.frostedCells.length+(state.pendingFrost??0)-next.frostedCells.length-(next.pendingFrost??0))/3;
  if(state.patternRemaining!==undefined)progress+=state.patternRemaining-next.patternRemaining;
  if(state.wellRemaining)progress+=state.wellRemaining.reduce((sum,n,i)=>sum+n-next.wellRemaining[i],0);
  if(state.delivery){
    const {destination}=state.delivery;
    const distance=p=>Math.abs(p%level.width-destination%level.width)+
      Math.abs(Math.floor(p/level.width)-Math.floor(destination/level.width));
    progress+=distance(state.delivery.cell)-distance(next.delivery.cell);
  }
  return {unsafe:false,progress,next};
}

export function measureDifficulty(level,{trials=1000,seed=20261227,policy='immediate'}={}) {
  if (!Number.isSafeInteger(trials) || trials < 1 || !['uniform','immediate','settled'].includes(policy)) throw new Error('Invalid difficulty options');
  const random = randomSource(seed), game = createGame(level), clears = [];
  let losses = 0, dead = 0, timedOut = 0;
  const pick = options => options[Math.floor(random()*options.length)];
  for (let trial=0;trial<trials;trial++) {
    let state = game.start();
    while (!solved(state) && !failed(state) && state.moves < level.medals.bronze) {
      const moves = game.legalSwaps(state);
      if (!moves.length) break;
      let choice, next;
      if (policy === 'uniform') choice = pick(moves);
      else {
        const evaluations = moves.map(move => ({move,...(policy==='settled'?evaluateSettled(level,state,move,game):evaluateImmediate(level,state,move))}));
        const safe = evaluations.filter(item => !item.unsafe);
        const pool = safe.length ? safe : evaluations;
        const best = Math.max(...pool.map(item => item.progress));
        // Mostly pursue immediately visible progress; occasionally explore
        // another apparently safe move rather than forcing greedy monotony.
        const chosen=pick(random() < 0.8 ? pool.filter(item => item.progress === best) : pool);
        choice=chosen.move; next=chosen.next;
      }
      state = next ?? game.step(state,...choice,{recordWaves:false}).state;
    }
    if (solved(state)) clears.push(state.moves);
    else if (failed(state)) losses++;
    else if (state.moves >= level.medals.bronze) timedOut++;
    else dead++;
  }
  clears.sort((a,b)=>a-b);
  const quantile = p => clears.length ? clears[Math.ceil(p*clears.length)-1] : null;
  const within = limit => clears.filter(moves => moves <= limit).length;
  return {policy,trials,clears:clears.length,losses,dead,timedOut,
    gold:within(level.medals.gold),silverOrBetter:within(level.medals.silver),
    medianClear:quantile(.5),p80Clear:quantile(.8)};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const selected = process.argv[2] ? LEVELS.filter(level => level.id === process.argv[2]) : LEVELS;
  if (!selected.length) throw new Error('Unknown level ID');
  for (const level of selected) console.log(level.id,JSON.stringify(['uniform','immediate','settled'].map(policy=>measureDifficulty(level,{policy}))));
}
