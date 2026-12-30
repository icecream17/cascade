import {createGame, solved, failed} from '../src/engine.js';

// Bounded search over legal histories (not merely distinct boards). A winning
// history stops at its first clear. Useful for authoring small puzzles.
export function search(level, depth, {game = createGame(level), keepWins = 30, maxHistories = 1000000} = {}) {
  let frontier = [{state:game.start(),path:[]}];
  const counts = [], wins = [];
  for (let d = 1; d <= depth; d++) {
    let won = 0, dead = 0, overshot = 0, impossible = 0, breached = 0, cargoLost = 0;
    const next = [];
    for (const {state,path} of frontier) {
      const swaps = game.legalSwaps(state);
      if (!swaps.length) dead++;
      for (const move of swaps) {
        const result = game.step(state,...move,{recordWaves:false});
        if (!result) throw new Error('Legal swap rejected');
        const route = [...path,move];
        if (solved(result.state)) {
          won++;
          if (wins.length < keepWins) wins.push(route);
        } else if (failed(result.state)) {
          if (result.state.breachedCells?.length) breached++;
          else if (result.state.delivery?.cell === null || result.state.delivery?.pastGoal) cargoLost++;
          else if (result.state.collectionRemaining.some(n=>n<0)) overshot++;
          else if (result.state.impossibleCollections?.length) impossible++;
        } else {
          next.push({state:result.state,path:route});
          if (next.length > maxHistories) throw new Error('Search bound reached');
        }
      }
    }
    counts.push({depth:d,nonwinning:next.length,winning:won,dead,overshot,impossible,breached,cargoLost});
    frontier = next;
    if (!frontier.length) break;
  }
  return {counts,wins};
}
