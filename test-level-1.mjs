// Exhaustive bounded solver for the original test board, using the actual game's engine.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('index.html',import.meta.url),'utf8');
const engine=html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const {makeLevel,step,matched,adjacent,seed,W,N,goalMask}=new Function(engine+';return {makeLevel,step,matched,adjacent,seed,W,N,goalMask}')();
const {start,queues}=makeLevel(seed);
assert.deepEqual(start.board,[3,3,0,2,0,0,2,2,1,1,0,3,0,3,2,2,0,3,3,2,0,3,2,0,0]);
assert.equal(matched(start.board),0);
assert.equal(step(start,0,24,queues),null);
const before=JSON.stringify(start);
assert.equal(step(start,0,1,queues),null);
assert.equal(JSON.stringify(start),before);
const edges=Array.from({length:N},(_,i)=>[...(i%W<W-1?[[i,i+1]]:[]),...(i<N-W?[[i,i+W]]:[])]).flat();
assert(edges.every(([i,j])=>adjacent(i,j)));
let frontier=[{state:start,path:[]}];const counts=[],wins=[];
for(let d=1;d<=3;d++){
  const next=[];let won=0;
  for(const {state,path} of frontier)for(const e of edges){
    const copy=JSON.stringify(state);
    const result=step(state,...e,queues);
    assert.equal(JSON.stringify(state),copy,'engine mutated input');
    if(!result)continue;
    assert.equal(matched(result.state.board),0,'unresolved match');
    assert.equal(result.state.mask&state.mask,state.mask,'lost marked-cell progress');
    const moves=[...path,e];
    if(result.state.mask===goalMask){won++;wins.push(moves)}
    else next.push({state:result.state,path:moves});
  }
  counts.push({depth:d,nonwinning:next.length,winning:won});
  frontier=next;
}
assert.deepEqual(counts,[{depth:1,nonwinning:7,winning:0},{depth:2,nonwinning:64,winning:0},{depth:3,nonwinning:607,winning:3}]);
assert.deepEqual(wins,[[[16,21],[17,22],[6,11]],[[16,21],[17,22],[11,12]],[[16,21],[17,22],[12,13]]]);
let state=start;
for(const [index,e] of wins.at(-1).entries()){
  const r=step(state,...e,queues);state=r.state;
  assert.equal(state.mask,[0,27,31][index]);
  assert.equal(r.waves.length,[1,2,3][index]);
}
console.log('Exact shortest solution: 3 moves, three winning routes. All legal histories:',counts);
