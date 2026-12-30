import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.js';
import {ARCHIVE,ALL_LEVELS,selectionKey,chapterGroups,mechanicTags} from '../src/catalog.js';
import {createProgress} from '../src/progress.js';
import {createGame,solved} from '../src/engine.js';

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
