// Authoring diagnostics, not difficulty scores or a substitute for playtests.
// Track how many opening choices remain viable and how much motion must be
// forecast in an optimal route. A high wave count can hide the real puzzle.
import {createGame, failed} from '../src/engine.js';
import {LEVELS} from '../src/levels.js';
import {search} from './solve.js';
import {pathToFileURL} from 'node:url';

export function measureQuality(level,{maxHistories=1000000,keepWins=100000}={}) {
  const game=createGame(level),start=game.start(),opening=game.legalSwaps(start);
  const result=search(level,level.medals.gold+1,{game,maxHistories,keepWins});
  if(result.wins.length!==result.counts.reduce((sum,c)=>sum+c.winning,0))throw new Error('Winning-route bound reached');
  const gold=result.wins.filter(path=>path.length<=level.medals.gold);
  if(!gold.length)throw new Error('No gold route');
  const openingCount=paths=>new Set(paths.map(path=>path[0].join(','))).size;
  const wavesFor=path=>{
    let state=game.start();
    return path.map(move=>{
      const step=game.step(state,...move,{recordWaves:false});
      state=step.state;
      return step.waveCount;
    });
  };
  const metrics=gold.map(path=>{
    const waves=wavesFor(path);
    return {peak:Math.max(...waves),total:waves.reduce((a,b)=>a+b,0)};
  });
  const totals=metrics.map(m=>m.total).sort((a,b)=>a-b);
  return {
    opening:opening.length,
    safeOpening:opening.filter(move=>!failed(game.step(start,...move,{recordWaves:false}).state)).length,
    goldOpening:openingCount(gold), goldPlusOneOpening:openingCount(result.wins),
    goldRoutes:gold.length,
    minGoldPeakWaves:Math.min(...metrics.map(m=>m.peak)),
    minGoldTotalWaves:totals[0],
    medianGoldTotalWaves:(totals[Math.floor((totals.length-1)/2)]+totals[Math.floor(totals.length/2)])/2,
    keyWaves:wavesFor(level.solution),
  };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const selected=process.argv[2]?LEVELS.filter(level=>level.id===process.argv[2]):LEVELS;
  if(!selected.length)throw new Error('Unknown level ID');
  for(const level of selected)console.log(level.id,JSON.stringify(measureQuality(level)));
}
