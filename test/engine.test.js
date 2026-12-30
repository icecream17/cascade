import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {LEVELS} from '../src/levels.js';
import {EXPERIMENTS} from '../src/experiments.js';
import {createGame,validateLevel,matched,solved,failed,medalFor,adjacent,targetHit,CLASSIC_SHAPES,frostExposed,cargoCannotRise,collectionClearsAtLeastThree} from '../src/engine.js';
import {search} from '../tools/solve.js';

// Earlier public revisions are also playable in the separate archive.
const RETIRED_LEVELS=JSON.parse(readFileSync(new URL('../src/retired-levels.json',import.meta.url),'utf8'));
// Stable IDs/revisions, not catalog order: moving a level must not silently
// change the fixture a historical engine regression is exercising.
function fixture(id,revision,levels=LEVELS){
  const level=levels.find(l=>l.id===id&&l.revision===revision);
  assert(level,'missing fixture '+id+'@'+revision);
  return level;
}
const one=fixture('test-1',1),two=fixture('test-2',1),three=fixture('test-3',1),four=fixture('test-4',2);
const fiveR2=fixture('test-5',2,RETIRED_LEVELS),six=fixture('test-6',1),seven=fixture('test-7',1),eightR2=fixture('test-8',2);
const nineR2=fixture('test-9',2),tenR3=fixture('test-10',3),elevenR2=fixture('frost-intro',2),twelve=fixture('test-11',1);
const retired=(id,revision)=>fixture(id,revision,RETIRED_LEVELS);
const nine=retired('test-9',1),ten=retired('test-10',1),eleven=retired('frost-intro',1);
const eight=retired('test-8',1),five=retired('test-5',1),tenR2=retired('test-10',2);

// Independent closed-form identity oracle: count cleared cells downstream,
// ignoring the other half of the waterline, rather than using engine tracks.
function expectedLanding(level,cell,hits){
  const {width,height,waterline=height}=level,boundary=waterline*width;
  const wet=cell>=boundary;
  const count=[...hits].filter(hit=>hit%width===cell%width&&
    (wet?hit>=boundary&&hit<cell:hit<boundary&&hit>cell)).length;
  return cell+(wet?-count:count)*width;
}
function fixtureSource(level,{col,side='top'}){return col+(side==='bottom'?level.width:0);}
function play(level, path) {
  const game = createGame(level);
  let state = game.start();
  for (const move of path) {
    const before = structuredClone(state), result = game.step(state,...move);
    assert(result, 'expected legal move '+move);
    assert.deepEqual(state,before);
    state = result.state;
    assert.equal(matched(level,state.board).size,0);
    assert.deepEqual(game.step(before,...move,{recordWaves:false}).state,state);
    if (before.frostedCells) {
      // Independently track every surviving frost coating by its identity.
      let coat=new Set(before.frostedCells.map(i=>i===move[0]?move[1]:i===move[1]?move[0]:i));
      for(const wave of result.waves) {
        assert.deepEqual(new Set(wave.before.frostedCells),coat);
        if (wave.kind === 'thaw') {
          const thawed=[...coat].filter(cell=>level.warmCells.includes(cell));
          assert.deepEqual(new Set(wave.thawed),new Set(thawed));
          coat=new Set([...coat].filter(cell=>!thawed.includes(cell)));
          assert.deepEqual(new Set(wave.after.frostedCells),coat);
          assert.deepEqual(wave.before.board,wave.after.board);
          assert.deepEqual(wave.before.used,wave.after.used);
          assert.deepEqual(wave.before.delivery,wave.after.delivery);
          assert.equal(wave.before.pendingFrost,wave.after.pendingFrost);
          continue;
        }
        if (wave.kind === 'track' || wave.kind === 'portal') {
          const rotation=wave.kind==='track'? new Map(level.track.map((cell,i)=>[cell,level.track[(i+1)%level.track.length]])) :
            new Map([[level.portal.entry,level.portal.exit],[level.portal.exit,level.portal.entry]]);
          coat=new Set([...coat].map(cell=>rotation.get(cell)??cell));
          assert.deepEqual(new Set(wave.after.frostedCells),coat);
          assert.equal(wave.before.pendingFrost,wave.after.pendingFrost);
          continue;
        }
        const next=new Set();
        for(const cell of coat) if(!wave.hits.has(cell)){
          const landing=expectedLanding(level,cell,wave.hits);
          next.add(landing);
          assert.equal(wave.before.board[cell],wave.after.board[landing]);
        }
        for(let source=0;source<wave.after.used.length;source++){
          const consumed=wave.after.used[source]-wave.before.used[source],col=source%level.width,wet=source>=level.width;
          for(let n=0;n<consumed;n++){
            if((level.frostedRefills??[]).some(r=>fixtureSource(level,r)===source&&r.index===wave.before.used[source]+n)){
              const row=wet?level.height-consumed+n:consumed-1-n;
              next.add(row*level.width+col);
            }
          }
        }
        assert.deepEqual(new Set(wave.after.frostedCells),next);
        if (level.frostedRefills?.length) {
          const pending=level.frostedRefills.filter(r=>r.index>=wave.after.used[fixtureSource(level,r)]).length;
          assert.equal(wave.after.pendingFrost,pending);
          assert.equal(wave.before.frostedCells.length+wave.before.pendingFrost-
            wave.after.frostedCells.length-pending,[...wave.hits].filter(c=>coat.has(c)).length);
        }
        coat=next;
      }
      assert.deepEqual(new Set(state.frostedCells),coat);
    }
    if (before.delivery) {
      let tracked=before.delivery.cell;
      const shape=before.board[tracked];
      if (tracked===move[0]) tracked=move[1];
      else if (tracked===move[1]) tracked=move[0];
      for (const wave of result.waves) {
        assert.equal(wave.before.delivery.cell,tracked);
        if(tracked!==null){
          if (wave.kind === 'portal') {
            tracked=tracked===level.portal.entry?level.portal.exit:tracked===level.portal.exit?level.portal.entry:tracked;
          } else if (wave.kind === 'track') {
            const index=level.track.indexOf(tracked);
            if(index>=0)tracked=level.track[(index+1)%level.track.length];
          } else if(wave.hits.has(tracked)) tracked=null;
          else tracked=expectedLanding(level,tracked,wave.hits);
        }
        assert.equal(wave.after.delivery.cell,tracked);
        if(tracked!==null) assert.equal(wave.after.board[tracked],shape);
      }
      assert.equal(state.delivery.cell,tracked);
    }
    for (const wave of result.waves) {
      const expected = new Set();
      for (const [cell,remaining] of wave.before.remaining.entries()) {
        const target = level.targets.find(t => t.cell === cell);
        // Independent coordinate calculation, not the engine's targetHit helper.
        const hit = remaining > 0 && [...wave.hits].some(i => {
          const distance = Math.abs(Math.floor(i / level.width) - Math.floor(cell / level.width)) +
            Math.abs(i % level.width - cell % level.width);
          return distance === 0 || (target.mode === 'nearby' && distance === 1);
        });
        if (hit) expected.add(cell);
        assert.equal(wave.after.remaining[cell],remaining - Number(hit));
      }
      assert.deepEqual(wave.targetHits,expected);
      if (level.protectedCells?.length) {
        assert.deepEqual(new Set(wave.after.breachedCells),
          new Set([...wave.before.breachedCells,...level.protectedCells.filter(i=>wave.hits.has(i))]));
      }
      for (const [index,goal] of (level.collections ?? []).entries()) {
        const count = [...wave.hits].filter(i => wave.before.board[i] === goal.shape).length;
        const rest = wave.before.collectionRemaining[index]-count;
        assert.equal(wave.after.collectionRemaining[index],goal.mode === 'exact' ? rest : Math.max(0,rest));
      }
    }
  }
  return state;
}

for (const level of LEVELS) {
  test(level.title + ': deterministic opening, swap validity and verified gold key', () => {
    const game = createGame(level), initial = game.start(), other = createGame(level);
    assert.equal(matched(level,initial.board).size,0);
    assert.deepEqual(initial,other.start());
    assert.equal(game.step(initial,-1,0),null);
    assert.equal(game.step(initial,0,level.width*level.height-1),null);
    assert.equal(game.step(initial,0,0),null);
    const edges = [];
    for (let i=0;i<initial.board.length;i++) for (let j=i+1;j<initial.board.length;j++) {
      if (adjacent(level,i,j) && game.step(initial,i,j,{recordWaves:false})) edges.push([i,j]);
    }
    assert.deepEqual(game.legalSwaps(initial),edges);
    const copy = structuredClone(initial);
    for (const move of edges) game.step(initial,...move);
    assert.deepEqual(initial,copy);
    assert.deepEqual(game.start(),copy);
    const final = play(level,level.solution);
    assert(solved(final));
    assert.equal(final.moves,level.medals.gold);
    assert.equal(medalFor(level,final.moves),'gold');
    assert.equal(game.step(final,0,1),null);
    assert.equal(game.step({...initial,moves:level.medals.bronze},...edges[0]),null);
    // Access order beyond the original 200-item prefix doesn't alter refills.
    const a = game.refillAt(0,720), b = game.refillAt(1,310);
    assert.equal(other.refillAt(1,310),b);
    assert.equal(other.refillAt(0,720),a);
  });
}

test('level 2 is a four-move minimum with twenty gold histories', () => {
  const {counts,wins} = search(two,4);
  assert.deepEqual(counts.map(({nonwinning,winning}) => [nonwinning,winning]),
    [[8,0],[49,0],[271,0],[1864,20]]);
  assert(wins.some(path => JSON.stringify(path) === JSON.stringify(two.solution)));
  const game = createGame(two);
  let state = game.step(game.start(),...two.solution[0]).state;
  assert.equal(state.remaining[12],2);
  const result = game.step(state,...two.solution[1]);
  assert.deepEqual(result.waves.map(w => w.after.remaining[12]),[1,0,0]);
  state=result.state;
  for(const move of two.solution.slice(2,-1))state=game.step(state,...move).state;
  const finale=game.step(state,...two.solution.at(-1));
  assert.deepEqual(finale.waves.map(w=>[...w.targetHits].sort((a,b)=>a-b)),[[24],[6,18],[]]);
  assert(solved(finale.state));
  // The original guide remains a valid route as well.
  assert(solved(play(two,[[11,12],[16,17],[13,18],[17,22]])));
  // Requiring a second hit is meaningful, not just decoration.
  const oneLayer = {...two,targets:two.targets.map(t => ({...t,hits:1}))};
  assert(search(oneLayer,3).wins.length > 0);
});

test('intersecting horizontal and vertical matches inflict one hit per wave', () => {
  const fixture = {...one,seed:65,targets:[{cell:12,hits:4}]};
  const game = createGame(fixture);
  const {waves} = game.step(game.start(),12,17);
  assert.deepEqual([...waves[0].hits].sort((a,b)=>a-b),[2,7,10,11,12]);
  assert.equal(waves[0].before.remaining[12],4);
  assert.equal(waves[0].after.remaining[12],3);
});

test('every move count from gold through bronze is reachable in every published level', () => {
  const routes=JSON.parse(readFileSync(new URL('./medal-routes.json',import.meta.url),'utf8'));
  for (const level of [...LEVELS,...RETIRED_LEVELS.filter(l=>l.revision===2&&['test-5','test-25'].includes(l.id))]) {
    for(let moves=level.medals.gold;moves<=level.medals.bronze;moves++){
      const route=routes[level.id][moves];
      assert(route, level.id+' missing exact '+moves+'-move witness');
      const state=play(level,route);
      assert(solved(state));
      assert.equal(state.moves,moves);
      const expected=moves<=level.medals.gold?'gold':moves<=level.medals.silver?'silver':'bronze';
      assert.equal(medalFor(level,state.moves),expected);
    }
  }
  assert.equal(medalFor(one,11),null);
  assert.equal(medalFor(one,0),null);
});

test('geometry, palette and targets are level-local, without a 32-cell bitmap limit', () => {
  const fixture={...one,width:7,height:6,shapes:['star','circle','square'],solution:[[0,1],[1,2],[2,3]],targets:[{cell:41,hits:3}]};
  const game = createGame(fixture);
  const state = game.start();
  assert.equal(state.board.length,42);
  assert.equal(state.remaining[41],3);
  assert(state.board.every(shape => fixture.shapes.includes(shape)));
  assert.equal(matched(fixture,state.board).size,0);
  const board = state.board.slice();
  board.fill('star',39,42);
  assert(matched(fixture,board).has(41));
  assert.throws(()=>validateLevel({...fixture,targets:[{cell:42,hits:1}]}));
  assert.throws(()=>validateLevel({...fixture,targets:[{cell:41,hits:1},{cell:41,hits:2}]}));
  assert.throws(()=>validateLevel({...fixture,shapes:['star','unknown','circle']}));
  assert.throws(()=>validateLevel({...fixture,targets:[{cell:41,hits:1,mode:'unknown'}]}));
});

test('level 3 is five-move minimum and the nearby targets matter', () => {
  const {counts,wins} = search(three,5);
  assert.deepEqual(counts.map(({nonwinning,winning}) => [nonwinning,winning]),
    [[6,0],[22,0],[97,0],[534,0],[3312,26]]);
  assert(wins.some(path => JSON.stringify(path) === JSON.stringify(three.solution)));
  const exactOnly = {...three,targets:three.targets.map(({cell,hits}) => ({cell,hits}))};
  assert.equal(search(exactOnly,5).counts.at(-1).winning,4);
  const game = createGame(three);
  let state = game.start();
  const nearby = new Set(three.targets.filter(t => t.mode === 'nearby').map(t => t.cell));
  const indirect = new Set(), direct = new Set();
  for (const move of three.solution) {
    const result = game.step(state,...move);
    for (const wave of result.waves) {
      for (const cell of nearby) {
        if (wave.hits.has(cell)) direct.add(cell);
        if (wave.targetHits.has(cell) && !wave.hits.has(cell)) indirect.add(cell);
      }
    }
    state = result.state;
  }
  assert(solved(state));
  assert.deepEqual(indirect,nearby);
  assert.equal(direct.size,0);
});

test('nearby targets use orthogonal neighbors, not diagonals or row wrapping', () => {
  const corner = {cell:4,hits:1,mode:'nearby'};
  assert(targetHit(three,corner,new Set([4])));
  assert(targetHit(three,corner,new Set([3])));
  assert(targetHit(three,corner,new Set([9])));
  assert(!targetHit(three,corner,new Set([5,8])));
  assert(!targetHit(three,{cell:0,hits:1,mode:'nearby'},new Set([6])));
  assert(!targetHit(three,{cell:4,hits:1},new Set([3,9])));
  const fixture = {...one,seed:65,targets:[{cell:6,hits:2,mode:'nearby'}]};
  const game = createGame(fixture);
  const wave = game.step(game.start(),12,17).waves[0];
  assert(!wave.hits.has(6));
  assert(wave.hits.has(7));
  assert(wave.hits.has(11));
  assert.deepEqual(wave.targetHits,new Set([6]));
  assert.equal(wave.after.remaining[6],1,'multiple adjacent hits in one wave count once');
});

test('hearts match on both diagonal orientations, ordinary pieces do not', () => {
  const board = Array.from({length:25},(_,i) => String(i));
  const withPieces = (cells,shape) => board.map((x,i) => cells.includes(i) ? shape : x);
  assert.deepEqual(matched(four,withPieces([2,6,10],'heart')),new Set([2,6,10]));
  assert.deepEqual(matched(four,withPieces([0,6,12],'heart')),new Set([0,6,12]));
  assert.equal(matched(four,withPieces([0,6,12],'circle')).size,0);
  assert.equal(matched(four,withPieces([2,6,10],'triangle')).size,0);
  assert.equal(matched(four,withPieces([0,4,8],'heart')).size,0,'no edge wrap');
  assert.deepEqual(matched(four,withPieces([2,6,10,7,12],'heart')),new Set([2,7,12,6,10]));
  assert.deepEqual(matched(four,withPieces([6,8,12,16,18],'heart')),new Set([6,8,12,16,18]));
  assert.equal(matched(four,withPieces([4,10,16],'heart')).size,0,'falling diagonal cannot wrap');
  // Adding a piece to the catalog must not silently expand old palettes.
  for (const level of [one,two,three]) assert.deepEqual(level.shapes,CLASSIC_SHAPES);
});

test('collection goals count distinct matched hearts and start unsolved without targets', () => {
  const game = createGame({...four,seed:19});
  const initial = game.start();
  assert(!solved(initial));
  assert(initial.remaining.every(count => count === 0));
  const wave = game.step(initial,16,21).waves[1];
  assert.deepEqual(new Set([...wave.hits].filter(i=>wave.before.board[i]==='heart')),new Set([6,12,18,16,20]));
  // Two crossing diagonals share their center; five distinct hearts, not six.
  assert.equal(wave.before.collectionRemaining[0],18);
  assert.equal(wave.after.collectionRemaining[0],13);
  assert.throws(()=>validateLevel({...four,collections:[]}));
  assert.throws(()=>validateLevel({...four,collections:[{shape:'star',count:3}]}));
  assert.throws(()=>validateLevel({...four,collections:[{shape:'heart',count:0}]}));
  assert.throws(()=>validateLevel({...four,collections:[{shape:'heart',count:3},{shape:'heart',count:4}]}));
});

test('revised level 4 has a three-move minimum and uses both diagonals', () => {
  assert.equal(four.revision,2);
  const result = search(four,3);
  assert.deepEqual(result.counts.map(({nonwinning,winning}) => [nonwinning,winning]),[[7,0],[41,0],[316,10]]);
  assert(result.wins.some(path => JSON.stringify(path) === JSON.stringify(four.solution)));
  // Counterfactual identical opening/queue with ordinary stars instead of hearts.
  const plain = {...four,shapes:[...CLASSIC_SHAPES],collections:[{shape:'star',count:18}]};
  const rename = board => board.map(shape => shape === 'heart' ? 'star' : shape);
  const game = createGame(four), ordinary = createGame(plain);
  assert.deepEqual(rename(game.start().board),ordinary.start().board);
  for (let col=0;col<four.width;col++) for(let index=0;index<200;index++) {
    assert.equal(rename([game.refillAt(col,index)])[0],ordinary.refillAt(col,index));
  }
  assert.deepEqual(search(plain,5).counts.map(({winning}) => winning),[0,0,0,0,74]);
  let state = game.start();
  const diagonalDirections = new Set();
  for (const move of four.solution) {
    const result = game.step(state,...move);
    const wave = result.waves[0];
    if (!matched(plain,rename(wave.before.board)).size) {
      const cells = [...wave.hits].sort((a,b)=>a-b);
      assert.equal(cells.length,3);
      const delta = cells[1]-cells[0];
      assert.equal(cells[2]-cells[1],delta);
      diagonalDirections.add(delta);
    }
    state = result.state;
  }
  assert(solved(state));
  assert.deepEqual(diagonalDirections,new Set([four.width+1,four.width-1]));
  // No spontaneous matches when a new shape has an extra orientation.
  for (let seed=0;seed<64;seed++) {
    const level = {...four,seed};
    assert.equal(matched(level,createGame(level).start().board).size,0);
  }
});

test('level 5 is a six-column four-row precision puzzle with a four-move optimum', () => {
  const game = createGame(five);
  const initial = game.start();
  assert.equal(initial.board.length,24);
  assert.equal(initial.used.length,6);
  assert(!adjacent(five,5,6),'a row boundary is not an adjacent swap');
  assert(adjacent(five,0,6));
  const {counts,wins} = search(five,4);
  assert.deepEqual(counts.map(({nonwinning,winning,overshot,impossible}) => [nonwinning,winning,overshot,impossible]),
    [[3,0,1,2],[9,0,6,1],[32,0,6,3],[118,9,53,0]]);
  assert(wins.some(path => JSON.stringify(path) === JSON.stringify(five.solution)));
  const relaxed = {...five,collections:five.collections.map(({shape,count})=>({shape,count}))};
  const relaxedGame = createGame(relaxed);
  assert.deepEqual(relaxedGame.start(),initial);
  // The exact restriction matters: the same board has a one-move
  // clear under ordinary (at-least) collection goals.
  assert.equal(search(relaxed,1).counts[0].winning,1);
});

test('exact collection tracks overshoot through the whole cascade rather than capping or winning early', () => {
  const game = createGame(five), start = game.start();
  const result = game.step(start,8,9);
  assert.deepEqual(result.state.collectionRemaining,[-1,0]);
  assert.equal(matched(five,result.state.board).size,0);
  assert.deepEqual(play(five,[[8,9]]),result.state);
  assert(failed(result.state));
  assert(!solved(result.state));
  assert.deepEqual(game.legalSwaps(result.state),[]);
  assert.equal(game.step(result.state,2,8),null);
  assert.deepEqual(game.start(),start);
  assert.deepEqual(start.collectionRemaining,[6,6]);
  // For default at-least mode, the identical move clears normally.
  const loose = {...five,collections:five.collections.map(({shape,count})=>({shape,count}))};
  const other = createGame(loose), clear = other.step(other.start(),8,9);
  assert(solved(clear.state));
  assert(!failed(clear.state));
  assert.deepEqual(clear.state.collectionRemaining,[0,0]);
  assert.deepEqual(clear.state.board,result.state.board);
  assert.throws(()=>validateLevel({...five,collections:[{shape:'circle',count:6,mode:'unknown'}]}));
});


test('settled exact residual of one or two is an irreversible match-only failure',()=>{
  const level=LEVELS.find(l=>l.id==='experiment-05-five'),game=createGame(level),initial=game.start();
  for(const [move,rest] of [[[4,9],2],[[12,17],1],[[6,7],2]]){
    const result=game.step(initial,...move);
    assert.equal(result.state.collectionRemaining[0],rest);
    assert.deepEqual(result.state.impossibleCollections,[0]);
    assert(result.state.collectionRemaining.every(n=>n>=0),'not an overshoot');
    assert(result.waves.every(w=>!w.after.impossibleCollections),'only mark settled state, never interrupt a cascade');
    assert(failed(result.state));
    assert(!solved(result.state));
    assert.deepEqual(game.legalSwaps(result.state),[]);
    assert.equal(game.step(result.state,...move),null);
    assert.deepEqual(game.step(initial,...move,{recordWaves:false}).state,result.state);
    assert.deepEqual(game.start(),initial);
  }
  const loose={...level,collections:level.collections.map(({shape,count})=>({shape,count}))};
  const other=createGame(loose),result=other.step(other.start(),4,9);
  assert.equal(result.state.collectionRemaining[0],2);
  assert(!failed(result.state));
  assert(other.legalSwaps(result.state).length>0);
  assert(solved(play(level,level.solution)),'exact zero is success, not impossible');
});

test('initial impossible exact counts are marked, but singleton clear mechanics are exempt',()=>{
  for(const count of [1,2]) {
    const goal={shape:'circle',count,mode:'exact'};
    const plain={...one,collections:[goal]};
    // These mechanics move occupants or clear matches, but do not clear a
    // singleton; consequently they cannot rescue a match-only residual.
    for(const mechanics of [{},{waterline:2},{track:[0,1,6,5]},{portal:{entry:0,exit:1}},
      {freeSwapCells:[0]},{squareBlocks:true},{frostedCells:[0],warmCells:[0]},
      {shapes:['circle','square','triangle','heart']}]){
      const level={...plain,...mechanics},game=createGame(level);
      assert(collectionClearsAtLeastThree(level));
      assert.deepEqual(game.start().impossibleCollections,[0]);
      assert(failed(game.start()));
      assert.deepEqual(game.legalSwaps(game.start()),[]);
    }
    const loose=createGame({...plain,collections:[{shape:'circle',count}]});
    assert(!failed(loose.start()));
    const heavy={...plain,shapes:['circle','square','triangle','trapezoid']};
    assert(!collectionClearsAtLeastThree(heavy));
    assert(!failed(createGame(heavy).start()));
    const wish={...plain,wishwell:{cell:0,wishes:[{shape:'circle',count:1}]}};
    assert(!collectionClearsAtLeastThree(wish));
    assert(!failed(createGame(wish).start()));
  }
  // Real recovery, not just an exception to the predicate.
  const heavy=LEVELS.find(l=>l.id==='test-13');
  assert(solved(play(heavy,heavy.solution)));
  const well=LEVELS.find(l=>l.id==='test-22');
  const level={...well,collections:[{shape:'circle',count:1,mode:'exact'}]};
  const game=createGame(level),initial=game.start();
  assert(!failed(initial));
  const result=game.step(initial,2,7);
  assert(result.waves.some(w=>w.kind==='well'&&w.offered==='circle'));
  assert.deepEqual(result.state.collectionRemaining,[0]);
  assert(!failed(result.state));
});

test('an exact goal reached midway through a cascade can still be lost', () => {
  const game = createGame(five);
  let state = game.start();
  for (const move of [[2,8],[4,10],[7,8]]) state = game.step(state,...move).state;
  const result = game.step(state,13,14);
  assert.deepEqual(result.waves.map(w => w.after.collectionRemaining),[[0,3],[0,0],[0,0],[-3,0]]);
  assert(solved(result.waves[1].after), 'a transient exact total is not a settled win');
  assert(failed(result.state));
  assert(!solved(result.state));
  assert.equal(matched(five,result.state.board).size,0);
});

test('level 6 conservation has a four-move optimum; removing protection permits three', () => {
  const {counts,wins} = search(six,4);
  assert.deepEqual(counts.map(({nonwinning,winning,breached})=>[nonwinning,winning,breached]),
    [[6,0,4],[30,0,23],[159,0,84],[726,8,435]]);
  assert(wins.some(path=>JSON.stringify(path)===JSON.stringify(six.solution)));
  assert(solved(play(six,[[5,10],[11,12],[1,2],[13,14]])));
  // Steven's alternate key deliberately sets up a follow-on four-star run,
  // then clears the full bottom row without touching the protected center.
  const replay=createGame(six);
  let here=replay.start();
  const replayTurns=six.solution.map(move=>{const turn=replay.step(here,...move);here=turn.state;return turn;});
  assert.deepEqual(replayTurns[1].waves.map(w=>w.hits.size),[3,4]);
  assert.deepEqual(replayTurns[2].waves[0].hits,new Set([20,21,22,23,24]));
  assert(solved(here));
  const relaxed = {...six,protectedCells:[]};
  assert.deepEqual(search(relaxed,3).counts.map(c=>c.winning),[0,0,7]);
  const game = createGame(six), initial=game.start();
  // A swap across the protected position is legal if it doesn't match there.
  const safe=game.step(initial,11,12);
  assert(!failed(safe.state));
  assert.deepEqual(safe.state.breachedCells,[]);
  // An initially innocuous match can breach protection in a subsequent wave.
  const loss=game.step(initial,16,21);
  assert(!loss.waves[0].hits.has(12));
  assert(loss.waves[1].hits.has(12));
  assert.deepEqual(loss.waves.map(w=>w.after.breachedCells),[[],[12],[12]]);
  assert(failed(loss.state));
  assert(!solved(loss.state));
  assert.deepEqual(game.legalSwaps(loss.state),[]);
  assert.equal(game.step(loss.state,0,5),null);
  assert.deepEqual(game.start(),initial);
  assert.deepEqual(initial.breachedCells,[]);
  assert.throws(()=>validateLevel({...six,protectedCells:[0]}));
  assert.throws(()=>validateLevel({...six,protectedCells:[12,12]}));
  assert.throws(()=>validateLevel({...six,protectedCells:[25]}));
  assert.throws(()=>validateLevel({...six,protectedCells:null}));
});

test('protection can fail after the last positive target was cleared in the same move', () => {
  const game=createGame(six);
  let state=game.start();
  for(const move of [[2,7],[13,14],[16,17],[3,4],[18,23]]) {
    state=game.step(state,...move).state;
    assert(!failed(state)&&!solved(state));
  }
  const result=game.step(state,13,14);
  assert(result.waves.some(w=>solved(w.after)));
  assert(result.state.remaining.every(n=>n===0));
  assert(failed(result.state));
  assert(!solved(result.state));
  assert.equal(matched(six,result.state.board).size,0);
});

test('level 5 exhaustive uncapped histories prove every length 4 through 11 exists and no longer clear does',()=>{
  const generous={...five,medals:{...five.medals,bronze:30}};
  const result=search(generous,30,{keepWins:0});
  assert.deepEqual(result.counts.map(c=>c.winning),[0,0,0,9,146,961,2870,4539,4167,1576,317]);
  assert.equal(result.counts.at(-1).nonwinning,0);
  assert.equal(result.counts.at(-1).depth,11);
});

test('level 7 needs four moves with heavy trapezoids, five with ordinary stars',()=>{
  const result=search(seven,4);
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning]),[[13,0],[96,0],[705,0],[5453,5]]);
  assert(result.wins.some(path=>JSON.stringify(path)===JSON.stringify(seven.solution)));
  const plain={...seven,shapes:[...CLASSIC_SHAPES]};
  const rename=b=>b.map(s=>s==='trapezoid'?'star':s);
  const heavy=createGame(seven), ordinary=createGame(plain);
  assert.deepEqual(rename(heavy.start().board),ordinary.start().board);
  for(let col=0;col<seven.width;col++)for(let i=0;i<200;i++){
    assert.equal(rename([heavy.refillAt(col,i)])[0],ordinary.refillAt(col,i));
  }
  assert.deepEqual(search(plain,5).counts.map(c=>c.winning),[0,0,0,0,6]);
  const opening=heavy.step(heavy.start(),14,18);
  assert.deepEqual(opening.waves.map(w=>w.after.remaining[26]),[1,0]);
  assert.deepEqual(opening.waves[1].impactSources,new Set([22]));
  assert.deepEqual(opening.waves[1].hits,new Set([26]));
  assert.equal(opening.waves[1].before.board[26],'trapezoid');
});

test('impact phases use only on-board falling heavies after matches, independent of refill or scan order',()=>{
  const game=createGame(seven);
  let checked=0,multiple=0;
  for(const move of game.legalSwaps(game.start())) {
    const result=game.step(game.start(),...move);
    for(const [i,wave] of result.waves.entries()){
      if(wave.kind==='impact') {
        const last=result.waves[i-1];
        assert(last && last.kind!=='impact','impact never immediately retriggers impact');
        // Independent calculation: for every surviving heavy, its distance
        // fallen equals the number of cleared cells below it in its column.
        const expected=new Set();
        for(const [cell,shape] of last.before.board.entries()){
          if(shape!=='trapezoid'||last.hits.has(cell))continue;
          const below=[...last.hits].filter(hit=>hit>cell&&hit%seven.width===cell%seven.width).length;
          const landing=cell+below*seven.width;
          if(below>0&&landing+seven.width<seven.width*seven.height)expected.add(landing);
        }
        assert.deepEqual(wave.impactSources,expected);
        assert.deepEqual(wave.hits,new Set([...expected].map(cell=>cell+seven.width)));
        assert([...expected].every(cell=>wave.before.board[cell]==='trapezoid'));
        checked++;
        if(expected.size>1)multiple++;
      } else {
        assert.deepEqual(wave.hits,matched(seven,wave.before.board));
        const expected=new Set();
        for(const [cell,shape] of wave.before.board.entries()){
          if(shape!=='trapezoid'||wave.hits.has(cell))continue;
          const below=[...wave.hits].filter(hit=>hit>cell&&hit%seven.width===cell%seven.width).length;
          const landing=cell+below*seven.width;
          if(below>0&&landing+seven.width<seven.width*seven.height)expected.add(landing);
        }
        assert.equal(result.waves[i+1]?.kind==='impact',expected.size>0);
      }
      assert.deepEqual(wave.after.board, /* verify compaction and queue ordering independently */
        Array.from({length:seven.width},(_,col)=>{
          const kept=wave.before.board.filter((_,cell)=>cell%seven.width===col&&!wave.hits.has(cell));
          const refill=Array.from({length:seven.height-kept.length},(_,k)=>game.refillAt(col,wave.before.used[col]+k)).reverse();
          return [...refill,...kept];
        }).reduce((board,column,col)=>{column.forEach((shape,row)=>board[row*seven.width+col]=shape);return board;},[]));
    }
    assert.equal(matched(seven,result.state.board).size,0);
  }
  assert(checked>0&&multiple>0);
});

test('impact-only clears count for layers, bubbles, collection and protection',()=>{
  // The first match touches 9,10,11; the single crushed circle at 14
  // also pops the bubble at 18 below it and counts toward collection.
  const goals={...seven,targets:[{cell:14,hits:1},{cell:18,hits:1,mode:'nearby'}],collections:[{shape:'circle',count:4,mode:'exact'}]};
  const game=createGame(goals), result=game.step(game.start(),6,10);
  assert.deepEqual(result.waves.map(w=>w.after.collectionRemaining),[[1],[0]]);
  assert.deepEqual(result.waves[1].targetHits,new Set([14,18]));
  assert(solved(result.state));
  const protectedLevel={...seven,protectedCells:[14]};
  const p=createGame(protectedLevel), loss=p.step(p.start(),6,10);
  assert(!loss.waves[0].hits.has(14));
  assert.deepEqual(loss.state.breachedCells,[14]);
  assert(failed(loss.state));
});

test('retired level 8 combines established rules and each special ability independently saves a move',()=>{
  const combined=search(eight,4);
  assert.deepEqual(combined.counts.map(c=>[c.nonwinning,c.winning]),[[8,0],[55,0],[430,0],[3776,17]]);
  assert(combined.wins.some(path=>JSON.stringify(path)===JSON.stringify(eight.solution)));
  const game=createGame(eight);
  for(const [shape,ordinary,wins] of [['heart','triangle',21],['trapezoid','star',1]]){
    const plain={...eight,shapes:eight.shapes.map(s=>s===shape?ordinary:s)};
    const rename=board=>board.map(s=>s===shape?ordinary:s);
    const other=createGame(plain);
    assert.deepEqual(rename(game.start().board),other.start().board);
    for(let col=0;col<eight.width;col++)for(let i=0;i<200;i++){
      assert.equal(rename([game.refillAt(col,i)])[0],other.refillAt(col,i));
    }
    assert.deepEqual(search(plain,5).counts.map(c=>c.winning),[0,0,0,0,wins]);
  }
  const opening=game.step(game.start(),...eight.solution[0]);
  const first=opening.waves[0],impact=opening.waves[1];
  assert.deepEqual(first.hits,new Set([10,16,22]),'diagonal-only match');
  assert([...first.hits].every(i=>first.before.board[i]==='heart'));
  assert.equal(first.targetHits.size,0);
  assert.equal(impact.kind,'impact');
  assert.deepEqual(impact.hits,new Set([10,21]));
  assert.equal(impact.hits.has(20),false,'the bubble is popped indirectly');
  assert.deepEqual(impact.targetHits,new Set([20]));
  assert.equal(impact.before.remaining[20],1);
  assert.equal(impact.after.remaining[20],0);
  assert(solved(play(eight,eight.solution)));
});

test('retired level 9 transport minimum is three moves, with two routes and deliberate lateral movement',()=>{
  const result=search(nine,3);
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning,c.cargoLost]),[[9,0,3],[77,0,12],[502,2,117]]);
  assert(result.wins.some(path=>JSON.stringify(path)===JSON.stringify(nine.solution)));
  const game=createGame(nine), initial=game.start();
  assert(!solved(initial));
  assert.equal(initial.delivery.cell,2);
  assert.equal(initial.delivery.destination,21);
  assert.equal(initial.board[2],'square');
  let state=initial;
  const locations=[];
  for(const move of nine.solution){
    const result=game.step(state,...move);
    state=result.state;locations.push(state.delivery.cell);
    assert.equal(state.board[state.delivery.cell],'square');
  }
  assert.deepEqual(locations,[1,6,21]);
  assert(solved(state));
  assert.deepEqual(game.legalSwaps(state),[]);
  assert.deepEqual(game.start(),initial);
  assert.deepEqual(initial.delivery,{cell:2,destination:21});
  assert.throws(()=>validateLevel({...nine,delivery:{start:2,destination:2}}));
  assert.throws(()=>validateLevel({...nine,delivery:{start:25,destination:21}}));
  assert.throws(()=>validateLevel({...nine,delivery:{start:2,destination:-1}}));
  assert.throws(()=>validateLevel({...nine,delivery:null}));
  assert.throws(()=>validateLevel({...nine,delivery:undefined}));
});

test('cargo can be destroyed immediately or later in the same cascade and never reappears',()=>{
  const game=createGame(nine),initial=game.start();
  const direct=game.step(initial,12,17),late=game.step(initial,11,12);
  assert.deepEqual(direct.waves.map(w=>w.after.delivery.cell),[null]);
  assert.deepEqual(late.waves.map(w=>w.after.delivery.cell),[7,null]);
  assert(failed(direct.state)&&failed(late.state));
  for(const state of [direct.state,late.state]){
    assert.equal(state.delivery.cell,null);
    assert(!solved(state));
    assert.deepEqual(game.legalSwaps(state),[]);
    assert.equal(game.step(state,1,2),null);
  }
  assert.deepEqual(game.start(),initial);
  // Impact destruction is also a clear, even though it isn't a match.
  const fixture={...seven,delivery:{start:14,destination:24}};
  const heavy=createGame(fixture),impact=heavy.step(heavy.start(),6,10);
  assert.equal(impact.waves[0].after.delivery.cell,14);
  assert.equal(impact.waves[1].kind,'impact');
  assert.equal(impact.state.delivery.cell,null);
  assert(failed(impact.state));
});

test('a cargo temporarily at the flag but destroyed before settling does not win',()=>{
  const game=createGame(nine);
  let state=game.start();
  for(const move of [[16,21],[18,23],[8,9],[14,19],[6,7],[14,19]]) {
    state=game.step(state,...move).state;
    assert(!solved(state)&&!failed(state));
  }
  const result=game.step(state,21,22);
  assert(result.waves.some(w=>solved(w.after)));
  assert.equal(result.state.delivery.cell,null);
  assert(failed(result.state));
  assert(!solved(result.state));
  assert.equal(matched(nine,result.state.board).size,0);
});

test('retired level 10 has a three-move minimum; protection prevents a one-move double bubble clear',()=>{
  const result=search(ten,3);
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning,c.breached]),[[4,0,2],[17,0,21],[89,4,63]]);
  assert(result.wins.some(path=>JSON.stringify(path)===JSON.stringify(ten.solution)));
  const unprotected={...ten,protectedCells:[]};
  assert.deepEqual(search(unprotected,1).wins,[[[20,26]]]);
  const game=createGame(ten),initial=game.start();
  const trap=game.step(initial,20,26);
  // An apparently spectacular double-pop is invalid because protection fails.
  assert.deepEqual(trap.waves[0].targetHits,new Set([24,29]));
  assert.deepEqual(trap.waves[0].after.breachedCells,[28]);
  assert(trap.state.remaining.every(n=>n===0));
  assert(failed(trap.state));
  assert(!solved(trap.state));
  const late=game.step(initial,26,27);
  assert.deepEqual(late.waves[0].after.breachedCells,[]);
  assert.deepEqual(late.waves[1].after.breachedCells,[12]);
  assert(failed(late.state));
  assert.deepEqual(game.start(),initial);
});

test('retired level 10 geometry forces each bubble to be popped by an indirect horizontal match',()=>{
  const {width,height}=ten, forbidden=new Set(ten.protectedCells);
  // Enumerate all straight triples in this classic palette. Longer matches
  // contain such triples, so the only safe ways to pop a corner bubble
  // include the horizontal triple immediately above it.
  const triples=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(x+2<width)triples.push([y*width+x,y*width+x+1,y*width+x+2]);
    if(y+2<height)triples.push([y*width+x,(y+1)*width+x,(y+2)*width+x]);
  }
  for(const [i,target] of ten.targets.entries()){
    const safe=triples.filter(cells=>!cells.some(c=>forbidden.has(c))&&targetHit(ten,target,new Set(cells)));
    assert.deepEqual(safe,[[18,19,20],[21,22,23]].slice(i,i+1));
  }
  const game=createGame(ten);
  let state=game.start();
  const popped=new Set();
  for(const move of ten.solution){
    const result=game.step(state,...move);
    for(const wave of result.waves){
      for(const cell of wave.targetHits){
        assert(!wave.hits.has(cell));
        popped.add(cell);
      }
      assert(!wave.after.breachedCells.length);
    }
    state=result.state;
  }
  assert(solved(state));
  assert.deepEqual(popped,new Set([24,29]));
});

test('level 12 cargo, bubbles and heavy impacts interact without new rules',()=>{
  const result=search(twelve,4);
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning,c.cargoLost]),[[6,0,1],[31,0,14],[157,0,86],[854,5,374]]);
  assert(result.wins.some(path=>JSON.stringify(path)===JSON.stringify(twelve.solution)));
  const ordinary={...twelve,shapes:[...CLASSIC_SHAPES]}, plain=createGame(ordinary), heavy=createGame(twelve);
  const rename=board=>board.map(x=>x==='trapezoid'?'star':x);
  assert.deepEqual(rename(heavy.start().board),plain.start().board);
  for(let col=0;col<twelve.width;col++)for(let i=0;i<200;i++){
    assert.equal(rename([heavy.refillAt(col,i)])[0],plain.refillAt(col,i));
  }
  assert.deepEqual(search(ordinary,5).counts.map(c=>c.winning),[0,0,0,0,14]);
  assert.equal(search({...twelve,targets:[]},4).counts.at(-1).winning,11);
  const opening=heavy.step(heavy.start(),...twelve.solution[0]);
  assert.deepEqual(opening.waves[0].targetHits,new Set([24]));
  const second=heavy.step(opening.state,...twelve.solution[1]);
  const impact=second.waves[1];
  assert.equal(impact.kind,'impact');
  assert.equal(impact.before.delivery.cell,7);
  assert.equal(impact.after.delivery.cell,12);
  assert.deepEqual(impact.targetHits,new Set([16]));
  assert(!impact.hits.has(16),'bubble is popped indirectly by the same impact that moves the cargo');
  assert.deepEqual(second.state.remaining.filter(Boolean),[]);
  assert(!solved(second.state),'both bubbles popped, but cargo still in transit');
  assert(solved(play(twelve,twelve.solution)));
});

test('retired level 11 frost intro has a three-move minimum and eight gold routes',()=>{
  const result=search(eleven,3);
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning]),[[9,0],[87,0],[753,8]]);
  assert(result.wins.some(path=>JSON.stringify(path)===JSON.stringify(eleven.solution)));
  const game=createGame(eleven),initial=game.start(),frost=new Set(initial.frostedCells);
  assert.deepEqual([...frost].filter(i=>!frostExposed(eleven,frost,i)),[23,24]);
  const pair=[18,23],swap=initial.board.slice();
  [swap[18],swap[23]]=[swap[23],swap[18]];
  assert(matched(eleven,swap).size>0,'without frost the swap would create a match');
  assert.equal(game.step(initial,...pair),null);
  assert(!game.legalSwaps(initial).some(m=>m.join(',')===pair.join(',')));
  const first=game.step(initial,11,12);
  assert.deepEqual(new Set(first.state.frostedCells),new Set([18,19,23,24]));
  assert(frostExposed(eleven,new Set(first.state.frostedCells),23));
  assert(!frostExposed(eleven,new Set(first.state.frostedCells),24));
  const second=game.step(first.state,...pair);
  assert(second,'the formerly trapped swap is now allowed');
  assert.deepEqual(new Set(second.state.frostedCells),new Set([23,24]));
  assert(second.state.frostedCells.every(i=>frostExposed(eleven,new Set(second.state.frostedCells),i)));
  assert(solved(game.step(second.state,21,22).state));
  assert.deepEqual(game.start(),initial);
  assert(!frostExposed(eleven,new Set([4,3,9]),4),'outside board and row wrap are not exposure');
  assert(!frostExposed(eleven,new Set([24,19,23]),24),'diagonal neighbor is not exposure');
  assert(frostExposed(eleven,new Set([24,19]),24));
  assert.throws(()=>validateLevel({...eleven,frostedCells:[24,24]}));
  assert.throws(()=>validateLevel({...eleven,frostedCells:[25]}));
  assert.throws(()=>validateLevel({...eleven,frostedCells:[]}));
});

test('revised level 9 requires staging before moving the cargo; no lucky opening clears',()=>{
  const result=search(nineR2,4);
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning]),[[4,0],[16,0],[66,0],[258,4]]);
  assert(result.wins.every(path=>JSON.stringify(path.slice(0,2))==='[[13,14],[15,16]]'));
  const game=createGame(nineR2),initial=game.start();
  const first=game.step(initial,...nineR2.solution[0]);
  assert.equal(first.state.delivery.cell,initial.delivery.cell,'a preparatory move, not cargo progress');
  assert.deepEqual([...first.waves[0].hits].sort((a,b)=>a-b),[4,8,9,13,14,18]);
  // Only after this double vertical clear does the row beneath the cargo
  // offer a horizontal triple in the required place.
  assert.equal(game.step(initial,...nineR2.solution[1]),null);
  const locations=[],waves=[];
  let state=initial;
  for(const move of nineR2.solution){
    const r=game.step(state,...move);
    locations.push(r.state.delivery.cell);
    waves.push(r.waves.length);
    state=r.state;
  }
  assert.deepEqual(locations,[2,7,12,17]);
  assert.deepEqual(waves,[1,1,1,1]);
  assert(solved(state));
});

test('retired level 10 revision 2 forces both corner bubbles to be reached by diagonal hearts',()=>{
  const result=search(tenR2,4,{keepWins:30});
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning,c.breached]),[[2,0,3],[10,0,12],[40,0,60],[188,11,226]]);
  assert(result.wins.every(path=>path[0].join(',')==='10,11'));
  assert.equal(search({...tenR2,protectedCells:[]},1).counts[0].winning,2);
  const {width,height}=tenR2, forbidden=new Set(tenR2.protectedCells);
  // Independent geometry check: ordinary triples cannot reach either
  // bubble without clearing a protected position. Only the diagonal
  // through each corner is possible. Longer lines contain a triple.
  const orthogonal=[],diagonal=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    for(const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){
      if(x+2*dx<0||x+2*dx>=width||y+2*dy>=height)continue;
      const cells=Array.from({length:3},(_,n)=>(y+n*dy)*width+x+n*dx);
      (dx&&dy?diagonal:orthogonal).push(cells);
    }
  }
  for(const target of tenR2.targets){
    const safe=triples=>triples.filter(cells=>!cells.some(c=>forbidden.has(c))&&targetHit(tenR2,target,new Set(cells)));
    assert.deepEqual(safe(orthogonal),[]);
    assert.deepEqual(safe(diagonal),target.cell===20?[[12,16,20]]:[[12,18,24]]);
  }
  const game=createGame(tenR2),initial=game.start();
  let state=initial;
  const popped=[];
  for(const move of tenR2.solution){
    const r=game.step(state,...move);
    for(const wave of r.waves)for(const cell of wave.targetHits){
      assert(wave.hits.has(cell));
      assert.equal(wave.before.board[cell],'heart');
      popped.push(cell);
    }
    state=r.state;
  }
  assert.deepEqual(popped,[24,20]);
  assert(solved(state));
});

test('revised frost bank requires a five-move setup and unlocks a previously trapped double-row clear',()=>{
  const {counts,wins}=search(elevenR2,5);
  assert.deepEqual(counts.map(c=>[c.nonwinning,c.winning]),[[5,0],[27,0],[145,0],[878,0],[5908,11]]);
  assert(wins.every(path=>path.some(move=>move.join(',')==='15,20')));
  const game=createGame(elevenR2),start=game.start(),pair=[15,20];
  assert.deepEqual(start.frostedCells.filter(i=>!frostExposed(elevenR2,new Set(start.frostedCells),i)),[20,21,22,23,24]);
  assert.equal(game.step(start,...pair),null);
  const swap=start.board.slice();
  [swap[18],swap[23]]=[swap[23],swap[18]];
  assert(matched(elevenR2,swap).size>0,'the tempting swap matches but frost blocks it');
  assert.equal(game.step(start,18,23),null);
  const first=game.step(start,...elevenR2.solution[0]);
  assert.equal(first.state.frostedCells.length,10,'the first move creates a setup without directly removing frost');
  const second=game.step(first.state,...elevenR2.solution[1]);
  assert.equal(second.state.frostedCells.length,8);
  assert(frostExposed(elevenR2,new Set(second.state.frostedCells),20));
  const third=game.step(second.state,...pair);
  assert(third);
  assert.equal(third.waves.length,1);
  assert.equal(third.waves[0].hits.size,6,'two rows match simultaneously');
  assert.equal(third.state.frostedCells.length,4);
  assert(solved(play(elevenR2,elevenR2.solution)));
});

test('level 13 has a unique four-move gold and a genuine single-circle heavy-impact constraint',()=>{
  const level=LEVELS.find(level=>level.id==='test-13');
  const result=search(level,8,{keepWins:100});
  assert.deepEqual(result.counts.map(c=>c.winning),[0,0,0,1,6,8,8,2]);
  assert.equal(result.counts.at(-1).nonwinning,0);
  assert.deepEqual(result.wins.filter(path=>path.length===4),[level.solution]);
  // Verify every winning route through the cap. Ordinary circle matches
  // necessarily clear at least three, so the only circle must be an impact.
  const game=createGame(level);
  for(const path of result.wins){
    let state=game.start(),circleClears=0;
    for(const move of path){
      const step=game.step(state,...move);
      for(const wave of step.waves){
        const hits=[...wave.hits].filter(cell=>wave.before.board[cell]==='circle');
        if(hits.length){
          assert.equal(wave.kind,'impact');
          assert.equal(hits.length,1);
          circleClears+=hits.length;
        }
      }
      state=step.state;
    }
    assert(solved(state));
    assert.equal(circleClears,1);
  }
  const initial=game.start();
  const tempting=game.step(initial,8,12);
  assert.deepEqual(tempting.state.collectionRemaining,[0,3]);
  assert(!failed(tempting.state),'immediate visible progress is a viable but non-gold decoy');
  let state=initial,totalSquares=0;
  const goalHistories=[],waveCounts=[];
  for(const move of level.solution){
    const step=game.step(state,...move);
    for(const wave of step.waves)totalSquares+=[...wave.hits].filter(cell=>wave.before.board[cell]==='square').length;
    state=step.state;
    goalHistories.push(state.collectionRemaining);
    waveCounts.push(step.waves.length);
  }
  assert.deepEqual(goalHistories,[[1,6],[1,6],[0,2],[0,0]]);
  assert.deepEqual(waveCounts,[1,1,2,3]);
  assert(totalSquares>6,'minimum square goal intentionally accepts extra clears');
  assert(solved(state));
});

test('revised level 8 has a readable gold route: diagonal hearts trigger a double-hit heavy clear and pop a bubble',()=>{
  const result=search(eightR2,4);
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning]),[[4,0],[13,0],[65,0],[210,4]]);
  assert(result.wins.some(path=>JSON.stringify(path)===JSON.stringify(eightR2.solution)));
  const game=createGame(eightR2),start=game.start();
  let state=start;
  const remaining=[],waves=[];
  for(const move of eightR2.solution){
    const r=game.step(state,...move);
    waves.push(r.waves);
    state=r.state;
    remaining.push(state.remaining.reduce((a,b)=>a+b,0));
  }
  assert.deepEqual(waves.map(w=>w.length),[1,1,2,1]);
  assert.deepEqual(remaining,[4,4,1,0]);
  assert.deepEqual(waves[2][0].hits,new Set([8,13,18]),'deliberate diagonal-only heart match');
  assert.deepEqual(waves[2][0].targetHits,new Set([18]));
  assert.equal(waves[2][1].kind,'impact');
  assert.deepEqual(waves[2][1].impactSources,new Set([8,14]));
  assert.deepEqual(waves[2][1].hits,new Set([12,18]));
  assert.deepEqual(waves[2][1].targetHits,new Set([18,16]),'double-hit layer and adjacent bubble from impact');
  assert(solved(state));
  for(const [shape,wins] of [['heart',2],['trapezoid',20]]){
    const plain={...eightR2,shapes:eightR2.shapes.map(s=>s===shape?'star':s)};
    const other=createGame(plain),rename=s=>s===shape?'star':s;
    assert.deepEqual(start.board.map(rename),other.start().board);
    for(let c=0;c<eightR2.width;c++)for(let i=0;i<200;i++)assert.equal(rename(game.refillAt(c,i)),other.refillAt(c,i));
    assert.deepEqual(search(plain,5,{keepWins:0}).counts.map(c=>c.winning),[0,0,0,0,wins]);
  }
});

test('revised level 5 needs an exact four-circle line instead of repeating triples',()=>{
  const result=search({...fiveR2,medals:{...fiveR2.medals,bronze:10}},10,{keepWins:1000});
  assert.deepEqual(result.counts.map(c=>c.winning),[0,0,0,5,36,101,151,100,40]);
  assert.equal(result.counts.at(-1).nonwinning,0,'early impossibility prunes all remaining branches by nine turns');
  assert(result.wins.some(path=>JSON.stringify(path)===JSON.stringify(fiveR2.solution)));
  const game=createGame(fiveR2);
  let state=game.start(),keyWaves=[];
  for(const move of fiveR2.solution){
    const r=game.step(state,...move);
    keyWaves.push(r.waves);
    state=r.state;
  }
  assert.deepEqual(keyWaves.map(w=>w.length),[2,1,1,1]);
  assert.deepEqual(keyWaves[0].at(-1).after.collectionRemaining,[4,3]);
  assert.deepEqual(keyWaves[1].at(-1).after.collectionRemaining,[4,3],'a deliberate setup move');
  assert.deepEqual(keyWaves[2].at(-1).after.collectionRemaining,[4,0]);
  assert.deepEqual(keyWaves[3][0].hits,new Set([13,14,15,16]));
  assert([...keyWaves[3][0].hits].every(cell=>keyWaves[3][0].before.board[cell]==='circle'));
  assert(solved(state));
  const atLeast={...fiveR2,collections:fiveR2.collections.map(({shape,count})=>({shape,count}))};
  assert.deepEqual(search(atLeast,2,{keepWins:0}).counts.map(c=>c.winning).slice(0,1),[0]);
  assert(search(atLeast,2,{keepWins:0}).counts[1].winning>0);
  const relaxCircles={...fiveR2,collections:[{shape:'circle',count:4},fiveR2.collections[1]]};
  assert.deepEqual(search(relaxCircles,3,{keepWins:0}).counts.map(c=>Boolean(c.winning)),[false,false,true]);
});

test('level 10 revision 3 makes heart diagonals, bubbles and protection cooperate in a short cascade',()=>{
  const result=search(tenR3,5,{keepWins:1000});
  assert.deepEqual(result.counts.map(c=>[c.nonwinning,c.winning,c.breached]),[[4,0,6],[15,0,15],[55,0,69],[213,4,297],[799,43,1232]]);
  assert.equal(new Set(result.wins.filter(p=>p.length===4).map(p=>p[0].join(','))).size,2);
  assert.equal(new Set(result.wins.map(p=>p[0].join(','))).size,4,'all safe opening moves admit gold+1');
  const game=createGame(tenR3);
  let state=game.start(),keyWaves=[];
  for(const move of tenR3.solution){
    const r=game.step(state,...move);
    keyWaves.push(r.waves);
    state=r.state;
  }
  assert.deepEqual(keyWaves.map(w=>w.length),[1,1,1,2]);
  assert.deepEqual(keyWaves[0][0].hits,new Set([5,10,15]));
  assert.deepEqual(keyWaves[0][0].targetHits,new Set([0,20]),'one vertical match pops both left bubbles');
  assert.deepEqual(keyWaves[1][0].hits,new Set([10,11,12,13]),'four-piece preparatory match');
  assert.deepEqual(keyWaves[2][0].hits,new Set([7,11,15]));
  assert.equal(keyWaves[2][0].targetHits.size,0);
  assert(solved(play(tenR3,[[7,12],[7,8],[0,5],[8,9]])));
  assert.deepEqual(keyWaves[3][0].hits,new Set([2,8,14]),'diagonal-only heart match');
  assert([...keyWaves[3][0].hits].every(i=>keyWaves[3][0].before.board[i]==='heart'));
  assert.deepEqual(keyWaves[3][1].hits,new Set([9,14,19]));
  assert.deepEqual(keyWaves[3][1].targetHits,new Set([4,24]),'one vertical match pops both corner bubbles indirectly');
  assert(solved(state));
  const unprotected=search({...tenR3,protectedCells:[]},2,{keepWins:0});
  assert.deepEqual(unprotected.counts.map(c=>c.winning),[0,1]);
  assert.deepEqual(search({...tenR3,targets:tenR3.targets.map(({cell,hits})=>({cell,hits}))},5,{keepWins:0}).counts.map(c=>c.winning),[0,0,0,0,0]);
});

test('queued frost is finite, visible before entry, and required for victory',()=>{
  const level=LEVELS.find(l=>l.id==='test-14'),game=createGame(level),initial=game.start();
  assert.equal(initial.pendingFrost,2);
  assert.deepEqual(initial.frostedCells,[2,3,6,7]);
  assert(!solved({...initial,frostedCells:[]}), 'undelivered frost still counts');
  const copy=structuredClone(initial);
  for(let col=0;col<level.width;col++)for(let n=0;n<20;n++){
    assert.equal(game.refillFrostAt(col,n),(col===2||col===3)&&n===0);
    game.refillAt(col,n);
  }
  assert.deepEqual(game.start(),copy,'previewing does not consume frost or pieces');
  let state=initial;
  const remaining=[],waves=[];
  for(const move of level.solution){
    const r=game.step(state,...move);
    waves.push(r.waves);
    state=r.state;
    remaining.push([state.frostedCells.length,state.pendingFrost]);
  }
  assert.deepEqual(remaining,[[4,2],[6,0],[2,0],[0,0]]);
  assert.deepEqual(waves.map(w=>w.length),[1,1,2,2]);
  assert(!frostExposed(level,new Set(waves[1][0].after.frostedCells),11),'entering pieces can enlarge the trapped bank');
  assert(waves[2][0].hits.has(11),'clear the trapped tile without swapping it');
  assert(solved(state));
  assert.deepEqual(play(level,level.solution),state);
  assert.deepEqual(game.start(),copy,'reset restores the queue as well as the board');
  const r=search(level,4,{keepWins:100});
  assert.deepEqual(r.counts.map(c=>[c.nonwinning,c.winning]),[[5,0],[25,0],[128,0],[666,2]]);
  assert.deepEqual(search({...level,frostedRefills:[]},3,{keepWins:0}).counts.map(c=>c.winning),[0,0,1]);
  for(const frost of [null,[null],[{col:-1,index:0}],[{col:4,index:0}],[{col:2,index:-1}],
      [{col:2,index:0},{col:2,index:0}],[{col:1,index:1.5}]]){
    assert.throws(()=>validateLevel({...level,frostedRefills:frost}),/Invalid frosted refills/);
  }
});

test('a queue-only frost objective can clear an arrival later in the same move',()=>{
  // Existing level 1 seed guarantees a match that uses the first refill
  // of column zero in wave 2. No starting coating or target is required.
  const level={...LEVELS[0],targets:[],frostedRefills:[{col:0,index:0}]};
  const game=createGame(level),start=game.start();
  assert.deepEqual(start.frostedCells,[]);
  assert.equal(start.pendingFrost,1);
  assert(!solved(start));
  const r=game.step(start,11,16);
  assert.deepEqual(r.waves[0].after.frostedCells,[0]);
  assert.equal(r.waves[0].after.pendingFrost,0);
  assert(!solved(r.waves[0].after));
  assert(r.waves[1].hits.has(0));
  assert.deepEqual(r.waves[1].after.frostedCells,[]);
  assert(solved(r.state));
  assert.deepEqual(game.start(),start);
  assert.throws(()=>validateLevel({...level,frostedRefills:[]}),/Invalid level collection goals/);
});

test('level 15 prepares a heart diagonal that clears a still-trapped coated piece',()=>{
  const level=LEVELS.find(l=>l.id==='test-15'),game=createGame(level);
  const initial=game.start();
  assert.equal(initial.board[11],'heart');
  assert(!frostExposed(level,new Set(initial.frostedCells),11));
  assert.equal(game.step(initial,11,15),null);
  const first=game.step(initial,...level.solution[0]);
  assert.equal(first.state.frostedCells.length,7);
  assert(!frostExposed(level,new Set(first.state.frostedCells),11));
  const second=game.step(first.state,...level.solution[1]);
  assert.deepEqual(second.waves[0].hits,new Set([11,14,17]));
  assert([...second.waves[0].hits].every(i=>second.waves[0].before.board[i]==='heart'));
  assert(!level.solution[1].includes(11),'the trapped heart never has to be swapped');
  assert.equal(second.state.frostedCells.length,4);
  const third=game.step(second.state,...level.solution[2]);
  assert.equal(third.state.frostedCells.length,3);
  const last=game.step(third.state,...level.solution[3]);
  assert(solved(last.state));
  assert.deepEqual([first,second,third,last].map(r=>r.waveCount),[1,2,1,2]);
  assert.deepEqual(play(level,level.solution),last.state);
  const r=search(level,4,{keepWins:100});
  assert.deepEqual(r.counts.map(c=>[c.nonwinning,c.winning]),[[4,0],[11,0],[39,0],[212,1]]);
  assert.deepEqual(r.wins,[level.solution]);
});

test('square blocks are opt-in, require a complete 2×2, and merge intersecting matches',()=>{
  const square='square', circle='circle', triangle='triangle', star='star';
  const board=[square,square,circle,square,square,triangle,circle,triangle,star];
  assert.deepEqual(matched({width:3,height:3},board),new Set());
  assert.deepEqual(matched({width:3,height:3,squareBlocks:true},board),new Set([0,1,3,4]));
  const incomplete=board.slice();incomplete[4]=star;
  assert.deepEqual(matched({width:3,height:3,squareBlocks:true},incomplete),new Set());
  // In a larger test fixture below we verify the exact union. Other shape
  // blocks never cause a match by themselves.
  assert.deepEqual(matched({width:3,height:3,squareBlocks:true},[
    circle,circle,square,circle,circle,triangle,star,triangle,square]),new Set());
  const overlapping=[square,square,triangle,square,square,circle,square,square,star];
  assert.deepEqual(matched({width:3,height:3,squareBlocks:true},overlapping),new Set([0,1,3,4,6,7]));
  // Swapping the center with the square beneath it completes a block
  // AND a horizontal triple, simultaneously. The shared center counts once.
  const level={...one,width:3,height:3,squareBlocks:true,solution:[[0,1],[1,2],[4,7]],
    targets:[{cell:4,hits:3}],collections:[{shape:square,count:20}]};
  const game=createGame(level);
  const initial={...game.start(),board:[square,square,circle,square,circle,square,triangle,square,star]};
  assert.deepEqual(matched(level,initial.board),new Set());
  assert(game.legalSwaps(initial).some(move=>move[0]===4&&move[1]===7));
  const {waves}=game.step(initial,4,7);
  assert.deepEqual(waves[0].hits,new Set([0,1,3,4,5]));
  assert.equal(waves[0].after.remaining[4],2);
  assert.equal(waves[0].after.collectionRemaining[0],15);
});

test('square-block generation starts settled and does not change classic levels',()=>{
  const level=LEVELS.find(l=>l.id==='test-16');
  const off={...level,squareBlocks:false},enabled=createGame(level),disabled=createGame(off);
  assert.deepEqual(enabled.start(),disabled.start());
  for(let c=0;c<level.width;c++)for(let i=0;i<250;i++)assert.equal(enabled.refillAt(c,i),disabled.refillAt(c,i));
  for (const [width,height] of [[4,5],[5,5],[5,6]]) for (let seed=0;seed<100;seed++) {
    const sample={...level,width,height,seed,solution:Array.from({length:5},()=>[0,1])};
    assert.equal(matched(sample,createGame(sample).start().board).size,0);
  }
  for (const invalid of [null,1,'true',{}]) assert.throws(()=>validateLevel({...level,squareBlocks:invalid}),/Invalid level geometry/);
  assert.throws(()=>validateLevel({...level,shapes:['circle','triangle','star']}),/Invalid level geometry/);
});

test('level 16 uses two deliberately staged blocks, not one direct lucky match',()=>{
  const level=LEVELS.find(l=>l.id==='test-16'),game=createGame(level),off={...level,squareBlocks:false};
  const initial=game.start(), plain=createGame(off);
  assert.deepEqual(initial,plain.start());
  assert.equal(plain.step(initial,0,1),null);
  assert(game.legalSwaps(initial).some(move=>move[0]===0&&move[1]===1));
  const first=game.step(initial,...level.solution[0]);
  assert.deepEqual(first.waves[0].hits,new Set([1,2,5,6]));
  assert.equal(matched(off,first.waves[0].before.board).size,0);
  assert.deepEqual(first.state.remaining,initial.remaining);
  const second=game.step(first.state,...level.solution[1]);
  assert.deepEqual(second.state.remaining,initial.remaining);
  let state=second.state;
  for(const move of level.solution.slice(2,-1))state=game.step(state,...move).state;
  assert.equal(state.remaining[16],2);
  const final=game.step(state,...level.solution.at(-1));
  assert.deepEqual(final.waves[0].hits,new Set([12,13,16,17]));
  assert.equal(matched(off,final.waves[0].before.board).size,0);
  assert.deepEqual(final.waves.map(w=>w.after.remaining[16]),[1,0]);
  assert(solved(final.state));
  assert.deepEqual(search(level,5,{keepWins:100}).counts.map(c=>[c.nonwinning,c.winning]),
    [[7,0],[11,0],[31,0],[93,0],[294,2]]);
  assert.deepEqual(search(off,6,{keepWins:100}).counts.map(c=>c.winning),[0,0,0,0,0,8]);
  assert.deepEqual(play(level,level.solution),final.state);
});

test('moving track is an opt-in closed orthogonal loop and moves only on a legal swap',()=>{
  const level=LEVELS.find(l=>l.id==='test-17'),off={...level,track:[]};
  for(const track of [null,{},[6,7],[6,7,12,7],[6,8,13,11],[6,7,12,17],[-1,0,5,4],[4,5,10,9]]) {
    assert.throws(()=>validateLevel({...level,track}),/Invalid track loop/);
  }
  const game=createGame(level),plain=createGame(off),initial=game.start();
  const plainStart=plain.start();
  assert(plainStart.delivery.pastGoal&&failed(plainStart),'without a track the uphill destination is impossible');
  delete plainStart.delivery.pastGoal;
  assert.deepEqual(initial,plainStart);
  // No refill consumed and no board advance when an invalid move is attempted.
  assert.equal(game.step(initial,0,1),null);
  assert.deepEqual(game.start(),initial);
  for(let c=0;c<5;c++)for(let i=0;i<250;i++)assert.equal(game.refillAt(c,i),plain.refillAt(c,i));
  assert.deepEqual(plain.legalSwaps(plain.start()),[]);
  const downhill={...off,delivery:{...off.delivery,destination:19}},downGame=createGame(downhill);
  assert.deepEqual(game.legalSwaps(initial),downGame.legalSwaps(downGame.start()));
});

test('a track advances once after ordinary cascades, preserves physical identities and makes new matches',()=>{
  const level=LEVELS.find(l=>l.id==='test-17'),game=createGame(level);
  let state=game.start(),trips=[],tracks=[],waveCounts=[];
  for(const move of level.solution){
    const r=game.step(state,...move);
    const events=r.waves.filter(w=>w.kind==='track');
    assert.equal(events.length,1);
    assert.equal(r.waveCount,r.waves.length-1);
    const wave=events[0], t=r.waves.indexOf(wave);
    assert(t>=1);
    assert.equal(matched(level,wave.before.board).size,0,'the first cascade has settled');
    assert.deepEqual(wave.shifts,level.track.map((from,i)=>({from,to:level.track[(i+1)%level.track.length]})));
    assert(!wave.hits.size&&!wave.targetHits.size);
    assert.deepEqual(wave.after.used,wave.before.used);
    assert.deepEqual(wave.after.remaining,wave.before.remaining);
    const destinations=new Map(wave.shifts.map(({from,to})=>[to,from]));
    for(let to=0;to<state.board.length;to++)assert.equal(wave.after.board[to],wave.before.board[destinations.get(to)??to]);
    tracks.push([wave.before.delivery.cell,wave.after.delivery.cell]);
    trips.push(r.waves.length-1-t);
    waveCounts.push(r.waveCount);
    state=r.state;
  }
  assert.deepEqual(tracks,[[17,16],[16,11],[11,6],[11,6],[6,7]]);
  assert.deepEqual(trips,[0,0,1,2,0]);
  assert.deepEqual(waveCounts,[1,2,2,3,1]);
  assert(solved(state));
  assert.deepEqual(play(level,level.solution),state);
  const r=search(level,5,{keepWins:100});
  assert.deepEqual(r.counts.map(c=>[c.nonwinning,c.winning,c.cargoLost]),[[5,0,2],[6,0,29],[21,0,18],[78,0,109],[328,3,235]]);
  assert(search({...level,track:[]},5,{keepWins:0}).counts.every(c=>!c.winning));
});

test('track carries frost through the same physical permutation without consuming refills',()=>{
  const base=LEVELS.find(l=>l.id==='test-17');
  const level={...base,frostedCells:[17,16,11],frostedRefills:[{col:4,index:0}]};
  const game=createGame(level),initial=game.start();
  const r=game.step(initial,12,13),w=r.waves.find(w=>w.kind==='track');
  assert(w);
  const map=new Map(w.shifts.map(({from,to})=>[from,to]));
  assert.deepEqual(new Set(w.after.frostedCells),new Set(w.before.frostedCells.map(i=>map.get(i)??i)));
  assert.equal(w.before.pendingFrost,w.after.pendingFrost);
  assert.equal(w.after.delivery.cell,16);
});

test('a transient delivery before the track advances does not earn a win',()=>{
  const base=LEVELS.find(l=>l.id==='test-17');
  const level={...base,delivery:{...base.delivery,destination:6}},game=createGame(level);
  let state=game.start();
  for(const move of level.solution.slice(0,-1))state=game.step(state,...move).state;
  assert.equal(state.delivery.cell,6);
  assert(!solved(state),'left layer is still required');
  const result=game.step(state,...level.solution.at(-1)),track=result.waves.at(-1);
  assert.equal(track.kind,'track');
  assert(solved(track.before),'would be a win if evaluated before movement');
  assert.equal(track.after.delivery.cell,7);
  assert(!solved(result.state));
});

test('level 18 is a deliberately forgiving cascade spectacle without changing the rules',()=>{
  const level=LEVELS.find(l=>l.id==='test-18'),game=createGame(level),initial=game.start();
  assert.deepEqual(level.shapes,['circle','heart','trapezoid']);
  assert.equal(initial.remaining.filter(n=>n>0).length,24);
  assert.equal(level.targets.filter(t=>t.mode!=='nearby').reduce((n,t)=>n+t.hits,0),14);
  assert.equal(level.targets.filter(t=>t.mode==='nearby').reduce((n,t)=>n+t.hits,0),20);
  assert.deepEqual(level.medals,{gold:1,silver:2,bronze:6});
  const outcomes=game.legalSwaps(initial).map(move=>({move,...game.step(initial,...move)}));
  assert.equal(outcomes.length,14);
  assert.equal(outcomes.filter(r=>solved(r.state)).length,13);
  assert(outcomes.every(r=>!failed(r.state)));
  const other=outcomes.find(r=>!solved(r.state));
  assert(game.legalSwaps(other.state).some(move=>solved(game.step(other.state,...move,{recordWaves:false}).state)));
  const result=game.step(initial,...level.solution[0]);
  assert.equal(result.waveCount,8);
  assert.equal(result.waves.filter(w=>w.kind==='impact').length,4);
  assert.deepEqual(result.waves.map(w=>w.after.remaining.reduce((sum,n)=>sum+n,0)),[24,14,3,3,1,1,0,0]);
  assert(solved(result.state));
  assert.deepEqual(play(level,level.solution),result.state);
});

test('level 19 makes the track a readable hazard and a helpful tool',()=>{
  const level=LEVELS.find(l=>l.id==='test-19'),game=createGame(level),s=game.start();
  const starts=game.legalSwaps(s).map(move=>({move,...game.step(s,...move)}));
  assert.equal(starts.length,6);
  const unsafe=starts.filter(r=>failed(r.state));
  assert.deepEqual(unsafe.map(r=>r.move),[[1,5],[2,6]]);
  for(const r of unsafe){
    const idx=r.waves.findIndex(w=>w.kind==='track');
    assert(idx>=1);
    assert(!failed(r.waves[idx].before));
    assert(!failed(r.waves[idx].after));
    const first=r.waves[idx+1];
    assert.deepEqual(first.hits,new Set([1,5,9]));
    assert(failed(first.after));
  }
  assert(unsafe[0].waves[0].targetHits.has(6),'tempting double-layer progress precedes the hazard');
  let state=s;const progress=[],waveCounts=[];
  for(const move of level.solution){
    const r=game.step(state,...move);assert(r);assert(!failed(r.state));
    waveCounts.push(r.waveCount);progress.push(r.state.remaining.reduce((n,h)=>n+h,0));state=r.state;
    if(move===level.solution.at(-1)){
      assert(r.waves[0].targetHits.has(16));
      const track=r.waves.findIndex(w=>w.kind==='track');
      assert(r.waves[track+1].targetHits.has(6));
    }
  }
  assert.deepEqual(waveCounts,[1,1,1,1,3]);
  assert.deepEqual(progress,[2,2,2,2,0]);
  assert(solved(state));
  const exact=search(level,5,{keepWins:100});
  assert.deepEqual(exact.counts.map(c=>[c.winning,c.nonwinning,c.breached]),[[0,4,2],[0,4,11],[0,17,16],[0,38,60],[5,80,108]]);
  assert.equal(exact.wins.filter(path=>{
    let state=game.start();
    return path.every(move=>{const r=game.step(state,...move,{recordWaves:false});state=r.state;return r.waveCount===1;});
  }).length,2);
  assert.deepEqual(search({...level,protectedCells:[]},3).counts.map(c=>c.winning),[0,0,4]);
  assert(search({...level,track:[]},5,{keepWins:0}).counts.every(c=>!c.winning));
  assert.deepEqual(play(level,level.solution),state);
});

test('swap pads allow local nonmatching swaps, unchanged goals and no phantom refills',()=>{
  const level=LEVELS.find(l=>l.id==='test-20'),off={...level,freeSwapCells:[]};
  for(const freeSwapCells of [null,{},[10,10],[-1],[16],[1.5],['10']]){
    assert.throws(()=>validateLevel({...level,freeSwapCells}),/Invalid free-swap cells/);
  }
  const game=createGame(level),plain=createGame(off),initial=game.start();
  assert.deepEqual(initial,plain.start());
  for(let c=0;c<4;c++)for(let i=0;i<250;i++)assert.equal(game.refillAt(c,i),plain.refillAt(c,i));
  const pads=game.legalSwaps(initial),old=plain.legalSwaps(initial);
  assert.equal(pads.length,8);assert.equal(old.length,5);
  for(const m of old)assert.deepEqual(game.step(initial,...m),plain.step(initial,...m));
  const [i,j]=level.solution[0];
  assert.equal(plain.step(initial,i,j),null);
  const result=game.step(initial,i,j),expected=structuredClone(initial);
  [expected.board[i],expected.board[j]]=[expected.board[j],expected.board[i]];
  expected.moves++;
  assert.equal(result.waveCount,0);
  assert.deepEqual(result.waves,[]);
  assert.deepEqual(result.swapState,expected);
  assert.deepEqual(result.state,expected);
  assert.deepEqual(game.step(initial,i,j,{recordWaves:false}),{state:expected,waves:[],waveCount:0});
  const back=game.step(result.state,j,i);
  assert.deepEqual(back.state,{...initial,moves:2});
  assert.equal(game.step(initial,0,1),plain.step(initial,0,1));
  assert.equal(game.step(initial,10,0),null);
  const equal=structuredClone(initial);equal.board[9]=equal.board[10];
  assert.equal(game.step(equal,9,10),null);
});

test('a nonmatching pad swap composes with moving identities and track motion',()=>{
  const base=LEVELS.find(l=>l.id==='test-20');
  const direct={...base,targets:[],delivery:{start:9,destination:10},frostedCells:[9]};
  const game=createGame(direct),s=game.start(),r=game.step(s,9,10);
  assert.equal(r.swapState.delivery.cell,10);
  assert.deepEqual(r.swapState.frostedCells,[10]);
  assert.equal(r.waveCount,0);
  // All frosting remains, so the combined goal is not yet satisfied.
  assert(!solved(r.state));
  const cargoOnly=createGame({...direct,frostedCells:[]});
  assert(solved(cargoOnly.step(cargoOnly.start(),9,10).state));
  const tracked={...direct,track:[5,6,10,9]};
  const tg=createGame(tracked),tr=tg.step(tg.start(),9,10);
  assert.equal(tr.waves[0].kind,'track');
  assert.deepEqual(tr.waves[0].before,tr.swapState);
  assert.equal(tr.waves[0].after.delivery.cell,9);
  assert.deepEqual(tr.waves[0].after.frostedCells,[9]);
  assert.deepEqual(tr.waves[0].after.used,tr.swapState.used);
  assert.deepEqual(tr.state,tg.step(tg.start(),9,10,{recordWaves:false}).state);
  const trapped=createGame({...base,frostedCells:[5,6,8,9,10,13]});
  assert.equal(trapped.step(trapped.start(),9,10),null);
});

test('level 20 rewards a nonmatching setup rather than a direct match',()=>{
  const level=LEVELS.find(l=>l.id==='test-20'),game=createGame(level);
  let state=game.start();const waveCounts=[],remaining=[];
  for(const move of level.solution){
    const r=game.step(state,...move);assert(r);waveCounts.push(r.waveCount);state=r.state;
    remaining.push(state.remaining.reduce((sum,n)=>sum+n,0));
  }
  assert.deepEqual(waveCounts,[0,1,1,2]);
  assert.deepEqual(remaining,[3,3,2,0]);
  assert(solved(state));
  assert.deepEqual(play(level,level.solution),state);
  const r=search(level,5,{keepWins:200});
  assert.deepEqual(r.counts.map(c=>c.winning),[0,0,0,5,78]);
  const gold=r.wins.filter(path=>path.length===4);
  assert(gold.every(path=>JSON.stringify(path.slice(0,2))===JSON.stringify(level.solution.slice(0,2))));
  assert.deepEqual(search({...level,freeSwapCells:[]},5,{keepWins:0}).counts.map(c=>c.winning),[0,0,0,0,5]);
});

test('level 21 combines swap pad preparation with a final square-block payoff',()=>{
  const level=LEVELS.find(l=>l.id==='test-21'),game=createGame(level),initial=game.start();
  for(const variant of [{...level,freeSwapCells:[]},{...level,squareBlocks:false}]){
    const other=createGame(variant);
    assert.deepEqual(other.start(),initial);
    for(let c=0;c<level.width;c++)for(let i=0;i<250;i++)assert.equal(other.refillAt(c,i),game.refillAt(c,i));
    assert(search(variant,4,{keepWins:0}).counts.every(c=>!c.winning));
  }
  assert.equal(search({...level,freeSwapCells:[]},5,{keepWins:0}).counts[4].winning,29);
  assert.equal(search({...level,squareBlocks:false},5,{keepWins:0}).counts[4].winning,48);
  let state=initial;const waveCounts=[],progress=[];
  for(const move of level.solution){
    const r=game.step(state,...move);assert(r);
    state=r.state;waveCounts.push(r.waveCount);progress.push(state.remaining.reduce((sum,n)=>sum+n,0));
    if(move===level.solution.at(-1)){
      assert.deepEqual(r.waves.map(w=>[...w.targetHits]),[[0,3],[15]]);
      assert.deepEqual(r.waves[1].hits,new Set([10,11,14,15]));
      assert.equal(matched({...level,squareBlocks:false},r.waves[1].before.board).size,0);
    }
  }
  assert.deepEqual(waveCounts,[0,1,1,2]);
  assert.deepEqual(progress,[3,3,3,0]);
  assert(solved(state));
  const exact=search(level,5,{keepWins:100});
  assert.deepEqual(exact.counts.map(c=>c.winning),[0,0,0,3,63]);
  assert.equal(new Set(exact.wins.map(path=>path[0].join())).size,7);
  const gold=exact.wins.filter(path=>path.length===4);
  assert(gold.every(path=>path.at(-1).join()==='2,3'));
  for(const path of gold){
    let state=initial;
    for(const move of path.slice(0,-1)){state=game.step(state,...move).state;assert.deepEqual(state.remaining,initial.remaining);}
  }
});

test('wishwell validation and one intake per valid settled move',()=>{
  const level=LEVELS.find(l=>l.id==='test-22');
  for(const wishwell of [null,{}, {cell:-1,wishes:[{shape:'circle',count:1}]},{cell:20,wishes:[{shape:'circle',count:1}]},
    {cell:13,wishes:[]},{cell:13,wishes:[null]},{cell:13,wishes:[{shape:'heart',count:1}]},
    {cell:13,wishes:[{shape:'circle',count:0}]},{cell:13,wishes:[{shape:'circle',count:1},{shape:'circle',count:2}]}]){
    assert.throws(()=>validateLevel({...level,wishwell}),/Invalid wishwell/);
  }
  const game=createGame(level),initial=game.start();
  assert(!solved(initial));assert.deepEqual(initial.wellRemaining,[1,1,1,1]);
  assert.equal(game.step(initial,0,19),null);
  assert.equal(game.step(initial,3,4),null); // equal stars
  const plainLevel={...level,wishwell:undefined,targets:[{cell:0,hits:99}]};
  const sameWithWell={...plainLevel,wishwell:level.wishwell};
  const plain=createGame(plainLevel),well=createGame(sameWithWell);
  for(let c=0;c<5;c++)for(let i=0;i<250;i++)assert.equal(plain.refillAt(c,i),well.refillAt(c,i));
  assert.deepEqual(plain.legalSwaps(plain.start()),well.legalSwaps(well.start()));
  for(const move of well.legalSwaps(well.start())){
    const r=well.step(well.start(),...move),p=plain.step(plain.start(),...move);
    const intakes=r.waves.filter(w=>w.kind==='well');
    assert.equal(intakes.length,1);
    const intake=intakes[0],{wellRemaining,...beforeIntake}=intake.before;
    assert.deepEqual(beforeIntake,p.state,'ordinary settling finishes before intake');
    assert.deepEqual(wellRemaining,[1,1,1,1]);
    assert.equal(matched(level,intake.before.board).size,0);
    assert.deepEqual(intake.hits,new Set([13]));
    assert.equal(intake.offered,intake.before.board[13]);
    const expect=wellRemaining.slice();expect[level.wishwell.wishes.findIndex(w=>w.shape===intake.offered)]--;
    assert.deepEqual(intake.after.wellRemaining,expect);
    for(const w of r.waves.filter(w=>w.kind!=='well'))assert.deepEqual(w.before.wellRemaining,w.after.wellRemaining);
    assert.deepEqual(r.state,well.step(well.start(),...move,{recordWaves:false}).state);
  }
});

test('wishwell consumes after tracks and supports nonmatching pad swaps and identities',()=>{
  const base=LEVELS.find(l=>l.id==='test-20'),wishwell={cell:10,wishes:[{shape:'star',count:2}]};
  const level={...base,targets:[],wishwell,delivery:{start:9,destination:10},frostedCells:[9]};
  const game=createGame(level),s=game.start(),r=game.step(s,9,10);
  assert(r.swapState);assert.equal(r.waves[0].kind,'well');
  assert.deepEqual(r.waves[0].before,r.swapState);
  assert.equal(r.waves[0].offered,'star');
  assert.deepEqual(r.waves[0].after.wellRemaining,[1]);
  assert.equal(r.waves[0].after.delivery.cell,null);
  assert(!r.waves[0].after.frostedCells.length);
  assert(failed(r.state));
  const tracked={...level,track:[5,6,10,9],wishwell:{cell:9,wishes:[{shape:'star',count:2}]}};
  const tg=createGame(tracked),tr=tg.step(tg.start(),9,10);
  assert.equal(tr.waves[0].kind,'track');
  const wi=tr.waves.findIndex(w=>w.kind==='well');assert(wi>0);
  assert.equal(tr.waves.filter(w=>w.kind==='well').length,1);
  assert.equal(matched(tracked,tr.waves[wi].before.board).size,0);
  assert.deepEqual(tr.state,tg.step(tg.start(),9,10,{recordWaves:false}).state);
});

test('wishwell intake is a real clear but is not a direct heavy impact trigger',()=>{
  const base=LEVELS.find(l=>l.id==='test-7'),wishwell={cell:25,wishes:[{shape:'trapezoid',count:9}]};
  const level={...base,wishwell},game=createGame(level);let demonstrated=false;
  for(const move of game.legalSwaps(game.start())){
    const r=game.step(game.start(),...move),i=r.waves.findIndex(w=>w.kind==='well'),w=r.waves[i];assert(w);
    assert.deepEqual(w.hits,new Set([25]));
    assert.notEqual(r.waves[i+1]?.kind,'impact');
    if(w.before.board[21]==='trapezoid'){assert.equal(w.after.board[25],'trapezoid');demonstrated=true;}
    assert.equal(r.waves.filter(w=>w.kind==='well').length,1);
  }
  assert(demonstrated,'existing heavy falls after the intake, not from an ordinary match');
});

test('level 22 requires deliberate diverse offerings and resolves matches after intake',()=>{
  const level=LEVELS.find(l=>l.id==='test-22'),game=createGame(level);let state=game.start();
  const offers=[],waveCounts=[],remaining=[];
  for(const move of level.solution){
    const r=game.step(state,...move);assert(r);
    const intakes=r.waves.filter(w=>w.kind==='well');assert.equal(intakes.length,1);
    offers.push(intakes[0].offered);waveCounts.push(r.waveCount);state=r.state;
    remaining.push(state.wellRemaining.reduce((a,b)=>a+b,0));
  }
  assert.deepEqual(offers,['circle','square','triangle','star']);
  assert.deepEqual(waveCounts,[3,3,2,2]);assert.deepEqual(remaining,[3,2,1,0]);assert(solved(state));
  assert.deepEqual(play(level,level.solution),state);
  const r=search(level,5,{keepWins:500});
  assert.deepEqual(r.counts.map(c=>c.winning),[0,0,0,2,269]);
  assert.equal(new Set(r.wins.map(p=>p[0].join())).size,7);
});

test('level 23 makes a quiet pad move both an offering and a preparation',()=>{
  const level=LEVELS.find(l=>l.id==='test-23'),game=createGame(level),initial=game.start();
  const first=game.step(initial,...level.solution[0]);
  assert(first.swapState);
  assert.deepEqual(first.waves.map(w=>w.kind),['well']);
  assert.equal(first.waves[0].offered,'square');
  assert.equal(first.state.board[13],'star');
  assert.deepEqual(first.state.wellRemaining,[1,1]);
  assert(!level.solution[0].includes(level.wishwell.cell),'quiet setup need not swap the well');
  const second=game.step(first.state,...level.solution[1]);
  assert(second.swapState);
  assert.deepEqual(second.waves.map(w=>w.kind),['well']);
  assert.equal(second.waves[0].offered,'star');
  assert.deepEqual(second.state.wellRemaining,[1,0]);
  const final=game.step(second.state,...level.solution[2]);
  assert.equal(final.swapState,undefined);
  assert.deepEqual(final.waves.map(w=>w.kind??'match'),['match','well']);
  assert.equal(final.waves[1].offered,'square');
  assert(solved(final.state));
  assert.deepEqual(play(level,level.solution),final.state);
  const off={...level,freeSwapCells:[]},plain=createGame(off);
  assert.deepEqual(plain.start(),initial);
  for(let c=0;c<level.width;c++)for(let i=0;i<250;i++)assert.equal(plain.refillAt(c,i),game.refillAt(c,i));
  assert.deepEqual(search(off,4,{keepWins:0}).counts.map(c=>c.winning),[0,0,0,151]);
  const exact=search(level,4,{keepWins:1000});
  assert.deepEqual(exact.counts.map(c=>c.winning),[0,0,4,386]);
  const gold=exact.wins.filter(path=>path.length===3);
  assert(gold.every(path=>path[0].join()==='9,13'));
  assert.equal(new Set(exact.wins.map(path=>path[0].join())).size,9);
});

test('impossible seed fails explicitly rather than producing an undefined shape',()=>{
  const level={...one,width:5,height:5,seed:60,shapes:['circle','square','heart'],squareBlocks:true};
  assert.throws(()=>createGame(level),/Seed cannot generate a match-free board at cell 22/);
  assert.equal(matched({width:3,height:3},Array(9).fill(undefined)).size,0);
  for(const level of LEVELS)assert(createGame(level).start().board.every(shape=>level.shapes.includes(shape)));
});

test('waterline and bottom refill schema explicitly constrain future mechanics',()=>{
  const level=LEVELS.find(l=>l.id==='test-24');
  for(const waterline of [0,6,2.5,null])assert.throws(()=>validateLevel({...level,waterline}),/Invalid waterline/);
  assert.throws(()=>validateLevel({...level,shapes:[...CLASSIC_SHAPES,'trapezoid']}),/Invalid waterline/);
  assert.throws(()=>validateLevel({...level,waterline:undefined}),/Invalid frosted refills/);
  assert.throws(()=>validateLevel({...level,frostedRefills:[{col:1,index:0,side:null}]}),/Invalid frosted refills/);
  assert.throws(()=>validateLevel({...level,frostedRefills:[{col:1,index:0,side:'bottom'},{col:1,index:0,side:'bottom'}]}),/Invalid frosted refills/);
  const both=createGame({...level,frostedRefills:[{col:1,index:0},{col:1,index:0,side:'bottom'}]});
  assert(both.refillFrostAt(1,0));
  assert(both.refillFrostAt(5,0));
  assert(!both.refillFrostAt(1,1));
  assert(!both.refillFrostAt(5,1));
});

test('level 24 melts surface frost and raises two distinct frozen water refills',()=>{
  const level=LEVELS.find(l=>l.id==='test-24'),game=createGame(level);
  let state=game.start();
  assert.deepEqual(state.used,Array(8).fill(0));
  assert(game.refillFrostAt(5,0)&&game.refillFrostAt(5,1));
  assert(!game.refillFrostAt(1,0));
  const counts=[],waves=[],pending=[];
  for(const move of level.solution){
    const r=game.step(state,...move);assert(r);state=r.state;
    waves.push(r.waveCount);counts.push(state.frostedCells.length);pending.push(state.pendingFrost);
    for(const w of r.waves){
      for(let source=0;source<8;source++){
        const from=source%4,wet=source>=4;
        const hits=[...w.hits].filter(c=>c%4===from&&(c>=12)===wet).length;
        assert.equal(w.after.used[source]-w.before.used[source],hits);
      }
    }
  }
  assert.deepEqual(waves,[1,2,1,2]);
  assert.deepEqual(counts,[4,2,3,0]);
  assert.deepEqual(pending,[2,1,0,0]);
  assert(solved(state));
  assert.deepEqual(play(level,level.solution),state);
  const exact=search(level,5,{keepWins:500});
  assert.deepEqual(exact.counts.map(c=>c.winning),[0,0,0,2,143]);
  assert.equal(new Set(exact.wins.map(p=>p[0].join())).size,6);
});


test('warm tile thaws the physical cargo only after a complete valid move',()=>{
  const level=retired('test-25',1),game=createGame(level);
  const initial=game.start(),first=game.step(initial,...level.solution[0]);
  assert.deepEqual(initial.frostedCells,[2]);
  assert.deepEqual(first.state.frostedCells,[6]);
  assert.equal(first.state.delivery.cell,6);
  const second=game.step(first.state,...level.solution[1]);
  assert.equal(second.waveCount,1);
  const thaw=second.waves.at(-1);
  assert.equal(thaw.kind,'thaw');
  assert.deepEqual(thaw.thawed,[10]);
  assert.deepEqual(thaw.before.frostedCells,[10]);
  assert.deepEqual(thaw.after.frostedCells,[]);
  assert.equal(thaw.after.delivery.cell,10);
  assert.deepEqual(thaw.after.board,thaw.before.board);
  assert.deepEqual(thaw.after.used,thaw.before.used);
  assert.equal(thaw.hits.size,0);
  assert.equal(thaw.targetHits.size,0);
  assert(!solved(second.state));
  assert(solved(play(level,level.solution)));
  const noWarm={...level,warmCells:[]};
  assert.equal(search(noWarm,4).wins.length,0);
  assert.equal(search(level,2).wins.length,0);
  assert.equal(search(level,3).wins.length,1);
  for(const warmCells of [[10,10],[-1],[16],[1.5],null])assert.throws(()=>validateLevel({...level,warmCells}),/Invalid warm cells/);
  // Initially sitting on a warm tile does not mutate a seeded starting board.
  assert.deepEqual(createGame({...level,warmCells:[level.delivery.start]}).start().frostedCells,[2]);
});


test('revised level 25 requires landing at the sun instead of merely travelling across it',()=>{
  const level=fixture('test-25',2,RETIRED_LEVELS),game=createGame(level),initial=game.start();
  assert.equal(initial.delivery.cell,6);
  const bait=game.step(initial,10,11);
  assert.equal(bait.waveCount,1);
  assert.deepEqual([...bait.waves[0].hits],[10,14,18]);
  // A three-position fall crosses the warm cell, but never settles there.
  assert.equal(bait.state.delivery.cell,18);
  assert.deepEqual(bait.state.frostedCells,[18]);
  assert(!bait.waves.some(w=>w.kind==='thaw'));
  assert(failed(bait.state));
  assert(bait.state.delivery.pastGoal);
  assert.deepEqual(game.legalSwaps(bait.state),[]);
  assert.equal(game.step(bait.state,0,1),null);
  const opening=game.legalSwaps(initial).map(move=>game.step(initial,...move));
  assert.equal(opening.length,6);
  assert(opening.every(r=>r.state.delivery.cell!==null&&r.state.frostedCells.length===1));
  assert.equal(opening.filter(r=>r.state.delivery.pastGoal).length,1);
  const r=search(level,5,{keepWins:100});
  assert.deepEqual(r.counts.map(c=>c.winning),[0,0,0,3,18]);
  for(const path of r.wins.filter(p=>p.length===4)){
    const prepare=game.step(initial,...path[0]);
    assert.equal(prepare.state.delivery.cell,6);
    assert(!path[1].includes(6),'the thaw must result from a fall, not a cargo swap');
    const land=game.step(prepare.state,...path[1]);
    const thaw=land.waves.at(-1);
    assert.equal(thaw.kind,'thaw');
    assert.deepEqual(thaw.thawed,[10]);
    assert.equal(thaw.before.delivery.cell,10);
    assert.deepEqual(thaw.before.frostedCells,[10]);
    assert.deepEqual(thaw.after.frostedCells,[]);
    assert.equal(thaw.after.delivery.cell,10);
    assert.deepEqual(thaw.after.board,thaw.before.board);
    assert.deepEqual(thaw.after.used,thaw.before.used);
  }
  let s=initial;
  for(const [index,move] of level.solution.entries()){
    const r=game.step(s,...move);s=r.state;
    assert.equal(r.waveCount,1,'single clear wave at move '+(index+1));
    assert.equal(s.delivery.cell,[6,10,11,15][index]);
  }
  assert(solved(s));
  assert.equal(search({...level,warmCells:[]},5).wins.length,0);
});


test('a surviving matched upward cargo swap falls back; free pads can really lift it',()=>{
  const level={...one,width:3,height:3,seed:1,targets:[],delivery:{start:7,destination:6},
    solution:[[0,1],[0,1],[0,1]]};
  const game=createGame(level);
  let state={...game.start(),board:['square','triangle','star','square','circle','star','circle','square','circle']};
  assert.equal(matched(level,state.board).size,0);
  const upward=game.step(state,4,7);
  assert(upward&&!failed(upward.state));
  assert.equal(upward.waves[0].before.delivery.cell,4);
  assert(upward.waves[0].hits.has(7));
  assert.equal(upward.waves[0].after.delivery.cell,7);
  assert.equal(upward.state.delivery.cell,7);
  // Reaching another column on the same flag row is still possible.
  assert(!upward.state.delivery.pastGoal);
  const pad={...level,delivery:{start:7,destination:4},freeSwapCells:[4]},padGame=createGame(pad);
  state={...padGame.start(),board:['square','triangle','star','square','circle','star','triangle','square','circle']};
  assert(!failed(state));
  const carried=padGame.step(state,4,7);
  assert.equal(carried.waveCount,0);
  assert(solved(carried.state));
  assert.equal(carried.state.delivery.cell,4);
  assert(failed(createGame({...pad,freeSwapCells:[]}).start()));
  assert(cargoCannotRise(level));
  assert(!cargoCannotRise(pad));
  for(const mechanics of [{waterline:1},{track:[0,1,4,3]},{portal:{entry:7,exit:4}}]){
    const lift={...level,delivery:{start:7,destination:4},...mechanics};
    assert(!cargoCannotRise(lift));
    assert(!failed(createGame(lift).start()),'do not preclude uphill delivery with '+Object.keys(mechanics));
  }
});

test('water can lift cargo to an uphill flag by gravity',()=>{
  const level={...one,width:3,height:4,seed:1,targets:[],delivery:{start:6,destination:3},waterline:1,
    solution:[[0,1],[0,1],[0,1]]};
  const game=createGame(level);
  const state={...game.start(),board:['star','triangle','star','circle','square','circle','square','circle','triangle','triangle','star','square']};
  assert(!failed(state));assert.equal(matched(level,state.board).size,0);
  // The match just above the cargo is in water, so it floats into the
  // vacated flag cell without itself participating in the manual swap.
  const result=game.step(state,4,7);
  assert.deepEqual([...result.waves[0].hits],[3,4,5]);
  assert.equal(result.waves[0].before.delivery.cell,6);
  assert.equal(result.state.delivery.cell,3);
  assert(solved(result.state));
});

test('level 26 portal exchanges physical identities after a clear, not just a swap or reset',()=>{
  const level=fixture('test-26',1),game=createGame(level),initial=game.start();
  assert.deepEqual(level.portal,{entry:17,exit:3});
  assert(!failed(initial));assert(failed(createGame({...level,portal:undefined}).start()));
  assert.equal(game.step(initial,0,0),null);
  const first=game.step(initial,...level.solution[0]);
  assert(!first.waves.some(w=>w.kind==='portal'));
  const second=game.step(first.state,...level.solution[1]),warp=second.waves.find(w=>w.kind==='portal');
  assert(warp);
  assert(second.waves[0].hits.has(level.portal.entry));
  assert.equal(matched(level,warp.before.board).size,0);
  assert.deepEqual(warp.shifts,[{from:17,to:3},{from:3,to:17}]);
  assert.equal(warp.before.delivery.cell,17);
  assert.equal(warp.after.delivery.cell,3);
  assert.equal(warp.before.board[17],warp.after.board[3]);
  assert.equal(warp.before.board[3],warp.after.board[17]);
  assert.deepEqual(warp.before.used,warp.after.used);
  assert.deepEqual(warp.before.remaining,warp.after.remaining);
  assert(!warp.hits.size&&!warp.targetHits.size);
  const result=search(level,5,{keepWins:1000});
  assert.deepEqual(result.counts.slice(0,4).map(c=>c.winning),[0,0,0,3]);
  assert(solved(play(level,level.solution)));
  for(const portal of [null,{}, {entry:17,exit:17},{entry:-1,exit:3},{entry:17,exit:20}]){
    assert.throws(()=>validateLevel({...level,portal}),/Invalid portal pair/);
  }
  // A physical frost coating follows the exchange even when two shapes
  // happen to have identical names. No extra refills, hits or thaw.
  const frosted={...level,frostedCells:[13]},coldGame=createGame(frosted);
  const prepared=coldGame.step(coldGame.start(),...level.solution[0]);
  const carried=coldGame.step(prepared.state,...level.solution[1]);
  const coldWarp=carried.waves.find(w=>w.kind==='portal');
  assert(coldWarp.before.frostedCells.includes(17));
  assert(coldWarp.after.frostedCells.includes(3));
  assert.deepEqual(coldWarp.before.used,coldWarp.after.used);
  // At most one exchange per turn even if the resulting cascade also hits the entry.
  let alternate=initial,turn;
  for(const move of [[0,1],[6,10],[6,10],[12,13]]){
    turn=game.step(alternate,...move);alternate=turn.state;
  }
  const index=turn.waves.findIndex(w=>w.kind==='portal');
  assert(index>0);
  assert(turn.waves.slice(index+1).some(w=>w.hits.has(level.portal.entry)));
  assert.equal(turn.waves.filter(w=>w.kind==='portal').length,1);
  assert.equal(matched(level,alternate.board).size,0);
});
