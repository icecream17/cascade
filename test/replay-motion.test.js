import {test} from 'node:test';
import assert from 'node:assert/strict';
import {settlingTracks} from '../src/replay-motion.js';
import {createGame} from '../src/engine.js';
import {LEVELS} from '../src/levels.js';

test('fall trajectories preserve survivors and queue order, including empty columns',()=>{
  assert.deepEqual(settlingTracks({width:2,height:3},new Set([0,2,3,4])),[
    {from:null,fromRow:-1,to:4},{from:null,fromRow:-2,to:2},{from:null,fromRow:-3,to:0},
    {from:5,fromRow:2,to:5},{from:1,fromRow:0,to:3},{from:null,fromRow:-1,to:1},
  ]);
});

for (const level of LEVELS) test(level.id+' replay trajectories preserve actual pieces, frost, cargo and refills',()=>{
  const game=createGame(level);
  let state=game.start();
  for(const pair of level.solution){
    const result=game.step(state,...pair);
    for(const wave of result.waves){
      const {before,after,hits}=wave;
      if(wave.kind==='thaw'){
        assert.deepEqual(after.board,before.board);
        assert.deepEqual(after.used,before.used);
        assert.deepEqual(after.delivery,before.delivery);
        assert.deepEqual(after.frostedCells,before.frostedCells.filter(cell=>!wave.thawed.includes(cell)));
        continue;
      }
      if(wave.kind==='track'||wave.kind==='portal'){
        const map=new Map(wave.shifts.map(({from,to})=>[to,from]));
        assert.equal(map.size,wave.kind==='track'?level.track.length:2);
        for(let to=0;to<before.board.length;to++){
          const from=map.get(to)??to;
          assert.equal(after.board[to],before.board[from]);
          assert.equal(after.delivery?.cell===to,before.delivery?.cell===from);
          assert.equal(after.frostedCells?.includes(to)??false,before.frostedCells?.includes(from)??false);
        }
        assert.deepEqual(after.used,before.used);
        continue;
      }
      const tracks=settlingTracks(level,hits);
      assert.equal(tracks.length,before.board.length);
      assert.equal(new Set(tracks.map(t=>t.to)).size,tracks.length);
      for(const track of tracks){
        const {from,fromRow,to}=track;
        const col=to%level.width,wet=Math.floor(to/level.width)>=(level.waterline??level.height),source=col+(wet?level.width:0);
        if(from!==null){
          assert(!hits.has(from));
          assert.equal(from%level.width,col);
          assert.equal(Math.floor(from/level.width)>=(level.waterline??level.height),wet);
          assert.equal(after.board[to],before.board[from]);
          assert.equal(after.delivery?.cell===to,before.delivery?.cell===from);
          assert.equal(after.frostedCells?.includes(to)??false,before.frostedCells?.includes(from)??false);
        } else {
          const offset=wet?fromRow-level.height:-fromRow-1;
          assert.equal(after.board[to],game.refillAt(source,before.used[source]+offset));
          assert.notEqual(after.delivery?.cell,to);
          assert.equal(after.frostedCells?.includes(to)??false,game.refillFrostAt(source,before.used[source]+offset));
        }
        assert(wet?fromRow>=Math.floor(to/level.width):fromRow<=Math.floor(to/level.width));
      }
    }
    state=result.state;
  }
});
