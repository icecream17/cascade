import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.js';
import {EXPERIMENTS} from '../src/experiments.js';
import {readFileSync} from 'node:fs';
import {ARCHIVE,ALL_LEVELS,selectionKey,chapterGroups,mechanicTags,catalogGroups,catalogRoute,neighborsOf} from '../src/catalog.js';
import {createProgress} from '../src/progress.js';
import {createGame,solved,failed} from '../src/engine.js';

test('chapter sizes and archive identity are independent of order',()=>{
  const groups=chapterGroups();
  assert.deepEqual(groups.map(g=>g.levels.length),[10,15,LEVELS.length-25]);
  assert.deepEqual(groups.flatMap(g=>g.levels),LEVELS);
  assert.deepEqual(groups.map(g=>[g.start,g.end]),[[1,10],[11,25],[26,LEVELS.length]]);
  assert.equal(new Set(ALL_LEVELS.map(selectionKey)).size,ALL_LEVELS.length);
  assert.equal(new Set(ALL_LEVELS.map(l=>l.id+'@'+l.revision)).size,ALL_LEVELS.length);
  assert(ARCHIVE.every(l=>/^level \d+ \(v\d+\)$/.test(l.title)));
  for(const level of ARCHIVE){
    const game=createGame(level);let s=game.start();
    for(const move of level.solution)s=game.step(s,...move).state;
    assert(solved(s),level.title);
  }
  assert.deepEqual(mechanicTags(LEVELS[24]),['Bubbles','Cargo','Frost','Warmth','Hearts','Water']);
  assert.deepEqual(mechanicTags(LEVELS.find(l=>l.id==='test-26')),['Cargo','Portals']);
});
test('earlier versions retain separate saved medals',()=>{
  let saved=JSON.stringify({'test-8@1':5,'test-8@2':4});
  const storage={getItem:()=>saved,setItem:(_,v)=>{saved=v;}};
  const progress=createProgress(storage,ALL_LEVELS);
  const current=LEVELS.find(l=>l.id==='test-8'),old=ARCHIVE.find(l=>l.id==='test-8');
  assert.equal(progress.best(current),4);
  assert.equal(progress.best(old),5);
  assert(progress.record(old,4));
  assert.equal(progress.best(current),4);
  assert.equal(progress.best(old),4);
});


test('promotions preserve experiment progress, archive both original revisions and legacy URLs',()=>{
  assert.equal(EXPERIMENTS.filter(l=>!l.diagnostic).length,14);
  for(const [n,id] of [[5,'experiment-05-five'],[25,'experiment-25-water-warmth']]){
    const current=LEVELS[n-1],old1=ARCHIVE.find(l=>l.id==='test-'+n&&l.revision===1),old2=ARCHIVE.find(l=>l.id==='test-'+n&&l.revision===2);
    assert.equal(current.id,id);assert.equal(current.revision,1);assert.equal(current.title,'level '+n);
    assert.equal(current.proposedFor,undefined);
    assert.equal(old1.title,'level '+n+' (v1)');assert.equal(old2.title,'level '+n+' (v2)');
    let saved=JSON.stringify({[id+'@1']:current.medals.gold,['test-'+n+'@1']:old1.medals.gold,['test-'+n+'@2']:old2.medals.silver});
    const progress=createProgress({getItem:()=>saved,setItem:(_,v)=>{saved=v;}},ALL_LEVELS);
    assert.equal(progress.best(current),current.medals.gold);assert.equal(progress.best(old1),old1.medals.gold);assert.equal(progress.best(old2),old2.medals.silver);
    assert.equal(catalogRoute('#level='+id).level,current);
    assert.equal(catalogRoute('#level=test-'+n).level,old2);
    assert.equal(catalogRoute('#level='+encodeURIComponent('test-'+n+'@1')).level,old1);
    assert.equal(catalogRoute('#level='+encodeURIComponent('test-'+n+'@2')).level,old2);
  }
});

test('test chapter is independent from main and archive medals and routes',()=>{
  const groups=catalogGroups(),testGroup=groups.find(g=>g.id==='test');
  assert.deepEqual(groups.map(g=>g.id),['chapter-1','chapter-2','chapter-3','test','archive']);
  assert.equal(groups[3].levels,EXPERIMENTS);
  assert.deepEqual(catalogRoute(''),{});
  assert.deepEqual(catalogRoute('#level=%ZZ'),{});
  assert.equal(catalogRoute('#chapter-2').group.start,11);
  const current=LEVELS[0],alternate=EXPERIMENTS.find(l=>l.proposedFor===1);
  assert.equal(catalogRoute('#level='+selectionKey(current)).level,current);
  assert.equal(catalogRoute('#level='+selectionKey(alternate)).level,alternate);
  assert.equal(catalogRoute('#level='+encodeURIComponent(selectionKey(ARCHIVE[0]))).level,ARCHIVE[0]);
  let saved=JSON.stringify({[current.id+'@'+current.revision]:current.medals.gold});
  const p=createProgress({getItem:()=>saved,setItem:(_,v)=>{saved=v;}},ALL_LEVELS);
  assert.equal(p.best(alternate),null);
  assert(p.record(alternate,alternate.medals.gold));
  assert.equal(p.best(current),current.medals.gold);
  assert.equal(p.best(alternate),alternate.medals.gold);
  assert.equal(JSON.parse(saved)[alternate.id+'@'+alternate.revision],alternate.medals.gold);
  assert.deepEqual(testGroup.levels,EXPERIMENTS);
});

for(const level of EXPERIMENTS) test('test chapter gold replay: '+level.id,()=>{
  assert(level.diagnostic||(Number.isInteger(level.proposedFor)&&level.proposedFor>=1&&level.proposedFor<=LEVELS.length));
  assert(!LEVELS.some(x=>x.id===level.id));
  const game=createGame(level);let s=game.start();
  assert.equal(level.solution.length,level.medals.gold);
  for (const move of level.solution) {
    assert(!solved(s),level.title+' already cleared');
    const step=game.step(s,...move);
    assert(step,level.title+' illegal move: '+move);
    s=step.state;
  }
  assert(solved(s),level.title);
});

const experimentRoutes=JSON.parse(readFileSync(new URL('./experiment-routes.json',import.meta.url),'utf8'));
for(const level of EXPERIMENTS) test('all test chapter medal lengths: '+level.id,()=>{
  const game=createGame(level);
  const routes=experimentRoutes[level.id];
  assert(routes,level.title+' has no medal fixtures');
  for(let n=level.medals.gold+1;n<=level.medals.bronze;n++){
    let s=game.start();
    const route=routes[n];
    assert.equal(route.length,n);
    for(const move of route){
      assert(!solved(s)&&!failed(s),level.title+' ended early at '+s.moves);
      const next=game.step(s,...move);
      assert(next,level.title+' illegal move '+move);
      s=next.state;
    }
    assert(solved(s)&&!failed(s),level.title+' not solved in '+n);
  }
});

test('adjacent navigation crosses campaign chapters but never collections',()=>{
  assert.deepEqual(neighborsOf(LEVELS[0]),{previous:null,next:LEVELS[1]});
  assert.deepEqual(neighborsOf(LEVELS[9]),{previous:LEVELS[8],next:LEVELS[10]});
  assert.deepEqual(neighborsOf(LEVELS[10]),{previous:LEVELS[9],next:LEVELS[11]});
  assert.deepEqual(neighborsOf(LEVELS[24]),{previous:LEVELS[23],next:LEVELS[25]});
  assert.deepEqual(neighborsOf(LEVELS.at(-1)),{previous:LEVELS.at(-2),next:null});
  for(const levels of [EXPERIMENTS,ARCHIVE]){
    assert.deepEqual(neighborsOf(levels[0]),{previous:null,next:levels[1]});
    assert.deepEqual(neighborsOf(levels.at(-1)),{previous:levels.at(-2),next:null});
  }
  assert.deepEqual(neighborsOf({...LEVELS[0]}),{previous:null,next:null});
});

test('retired drop-window level preserves gold, medal identity and plain legacy link',()=>{
  const old=ARCHIVE.find(l=>l.id==='test-29');
  assert(old);assert(!LEVELS.some(l=>l.id===old.id));assert.equal(LEVELS.at(-1).id,'test-29-heavy-return');
  assert.equal(catalogRoute('#level=test-29-heavy-return').level,LEVELS.at(-1));
  assert.equal(LEVELS.at(-1).revision,2);
  assert.equal(old.title,'level 29 (v1)');assert.equal(old.revision,1);
  assert.equal(catalogRoute('#level=test-29').level,old);
  assert.equal(catalogRoute('#level=test-29%401').level,old);
  assert(ARCHIVE.includes(catalogRoute('#level=test-29').level));
  const storage={getItem:()=>JSON.stringify({'test-29@1':9}),setItem:()=>{}};
  assert.equal(createProgress(storage,ALL_LEVELS).best(old),9);
  // The archive remains accessible without including it in campaign totals.
  assert(!chapterGroups().some(g=>g.levels.includes(old)));
});
