import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.js';
import {EXPERIMENTS} from '../src/experiments.js';
import {readFileSync} from 'node:fs';
import {ARCHIVE,ALL_LEVELS,selectionKey,chapterGroups,mechanicTags,catalogGroups,catalogRoute} from '../src/catalog.js';
import {createProgress} from '../src/progress.js';
import {createGame,solved,failed} from '../src/engine.js';

test('chapter sizes and archive identity are independent of order',()=>{
  const groups=chapterGroups();
  assert.deepEqual(groups.map(g=>g.levels.length),[10,15,1]);
  assert.deepEqual(groups.flatMap(g=>g.levels),LEVELS);
  assert.deepEqual(groups.map(g=>[g.start,g.end]),[[1,10],[11,25],[26,26]]);
  assert.equal(new Set(ALL_LEVELS.map(selectionKey)).size,ALL_LEVELS.length);
  assert.equal(new Set(ALL_LEVELS.map(l=>l.id+'@'+l.revision)).size,ALL_LEVELS.length);
  assert(ARCHIVE.every(l=>/^level \d+ \(v\d+\)$/.test(l.title)));
  for(const level of ARCHIVE){
    const game=createGame(level);let s=game.start();
    for(const move of level.solution)s=game.step(s,...move).state;
    assert(solved(s),level.title);
  }
  assert.deepEqual(mechanicTags(LEVELS.find(l=>l.id==='test-25')),['Cargo','Frost','Warmth']);
  assert.deepEqual(mechanicTags(LEVELS.at(-1)),['Cargo','Portals']);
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


test('level 25 revision retains its original playable puzzle and separate best',()=>{
  const old=ARCHIVE.find(l=>l.id==='test-25'&&l.revision===1);
  const current=LEVELS.find(l=>l.id==='test-25');
  assert.equal(old.title,'level 25 (v1)');
  assert.equal(current.revision,2);
  assert.equal(selectionKey(old),'test-25@1');
  assert.equal(selectionKey(current),'test-25');
  let saved=JSON.stringify({'test-25@1':3});
  const progress=createProgress({getItem:()=>saved,setItem:(_,v)=>{saved=v;}},ALL_LEVELS);
  assert.equal(progress.best(old),3);
  assert.equal(progress.best(current),null);
  assert(progress.record(current,4));
  assert.equal(progress.best(old),3);
  assert.equal(progress.best(current),4);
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
  assert(Number.isInteger(level.proposedFor)&&level.proposedFor>=1&&level.proposedFor<=LEVELS.length);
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
