import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.js';
import {createProgress} from '../src/progress.js';

test('best clears persist independently, never downgrade, and ignore stale revisions', () => {
  const [one,two] = LEVELS;
  const values = new Map();
  const storage = { getItem:key=>values.get(key), setItem:(key,value)=>values.set(key,value) };
  const progress = createProgress(storage,LEVELS);
  assert.equal(progress.best(one),null);
  assert.equal(progress.record(one,8),true);
  assert.equal(progress.record(one,9),false);
  assert.equal(progress.record(one,3),true);
  assert.equal(progress.record(two,6),true);
  assert.equal(progress.record(two,11),false);
  assert.equal(progress.record(two,-1),false);
  const reloaded = createProgress(storage,LEVELS);
  assert.equal(reloaded.best(one),3);
  assert.equal(reloaded.best(two),6);
  const revised = {...one,revision:2};
  assert.equal(createProgress(storage,[revised,two]).best(revised),null);
});

test('malformed or unavailable storage never prevents play', () => {
  const [one] = LEVELS;
  for (const storage of [undefined,
    {getItem:()=>'{',setItem:()=>{throw new Error('blocked')}},
    {getItem:()=>'{"test-1@1":-10}',setItem:()=>{throw new Error('blocked')}},
    {getItem:()=>{throw new Error('blocked')},setItem:()=>{throw new Error('blocked')}}]) {
    const progress = createProgress(storage,LEVELS);
    assert.equal(progress.best(one),null);
    assert(progress.record(one,3));
    assert.equal(progress.best(one),3);
  }
});

test('revising the heart puzzle resets only its previous revision medal', () => {
  const values = new Map([['cascade:best:v1',JSON.stringify({
    'test-1@1':3,'test-2@1':6,'test-3@1':7,'test-4@1':4,
  })]]);
  const storage = {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const progress = createProgress(storage,LEVELS);
  const [one,two,three,four] = LEVELS;
  assert.deepEqual([one,two,three,four].map(progress.best),[3,6,7,null]);
  assert(progress.record(four,3));
  assert.deepEqual([one,two,three,four].map(createProgress(storage,LEVELS).best),[3,6,7,3]);
});

test('former level 11 keeps its best when displayed as level 12, new opener starts unplayed',()=>{
  const values=new Map([['cascade:best:v1',JSON.stringify({'test-11@1':4,'test-10@1':3})]]);
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const progress=createProgress(storage,LEVELS);
  const opener=LEVELS.find(level=>level.id==='frost-intro');
  const former=LEVELS.find(level=>level.id==='test-11');
  assert.equal(opener.title,'level 11');
  assert.equal(former.title,'level 12');
  assert.equal(former.id,'test-11');
  assert.equal(progress.best(opener),null);
  assert.equal(progress.best(former),4);
  assert(progress.record(opener,opener.medals.gold));
  assert.equal(createProgress(storage,LEVELS).best(former),4);
  assert.equal(createProgress(storage,LEVELS).best(opener),opener.medals.gold);
});

test('redesigned levels 9–11 ignore stale scores; adjacent unchanged puzzles keep theirs',()=>{
  const values=new Map([['cascade:best:v1',JSON.stringify({'test-8@2':4,'test-9@1':3,'test-10@1':3,'test-10@2':4,'frost-intro@1':3,'test-11@1':4})]]);
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const progress=createProgress(storage,LEVELS);
  const nearby=['test-8','test-9','test-10','frost-intro','test-11'].map(id=>LEVELS.find(level=>level.id===id));
  assert.deepEqual(nearby.map(progress.best),[4,null,null,null,4]);
  for(const level of nearby.slice(1,4))assert(progress.record(level,level.medals.gold));
  assert.deepEqual(nearby.map(createProgress(storage,LEVELS).best),[4,4,4,5,4]);
});


test('revised levels 5, 8 and 10 ignore old records while unchanged chapter levels retain theirs',()=>{
  const values=new Map([['cascade:best:v1',JSON.stringify({
    'test-4@2':3,'test-5@1':4,'test-6@1':4,'test-7@1':4,'test-8@1':4,
    'test-9@2':4,'test-10@1':3,'test-10@2':4,'frost-intro@2':5,'test-11@1':4,'test-13@1':4,
  })]]);
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const progress=createProgress(storage,LEVELS);
  const selected=['test-4','experiment-05-five','test-6','test-7','test-8','test-9','test-10','frost-intro','test-11','test-13'].map(id=>LEVELS.find(level=>level.id===id));
  assert.deepEqual(selected.map(progress.best),[3,null,4,4,null,4,null,5,4,4]);
  for(const id of ['experiment-05-five','test-8','test-10']){
    const level=LEVELS.find(level=>level.id===id);
    assert(progress.record(level,level.medals.gold));
  }
  assert.deepEqual(selected.map(createProgress(storage,LEVELS).best),[3,4,4,4,4,4,4,5,4,4]);
});


test('recording a current best preserves plausible archived records without showing them as current',()=>{
  const values=new Map([['cascade:best:v1',JSON.stringify({
    'test-8@1':4,'test-10@1':3,'test-10@3':99,
    'test-1@1':8,'future-puzzle@1':5,
    'invalid-count@2':0,'missing-revision':2,'bad-revision@01':5,
    'bad-count@3':2.5,'huge-revision@9007199254740992':6,
  })]]);
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const level=LEVELS.find(l=>l.id==='test-8'),old={...level,revision:1,medals:{gold:4,silver:8,bronze:12}};
  const progress=createProgress(storage,LEVELS);
  assert.equal(progress.best(level),null);
  assert.equal(progress.best(old),null);
  assert.equal(progress.record(old,4),false,'archive revisions cannot be written before admission to catalog');
  assert.equal(progress.best(LEVELS[9]),null,'out-of-range current record remains invalid');
  assert(progress.record(level,4));
  const saved=JSON.parse(values.get('cascade:best:v1'));
  assert.deepEqual(saved,{'test-8@1':4,'test-10@1':3,'test-1@1':8,'future-puzzle@1':5,'test-8@2':4});
  const reloaded=createProgress(storage,LEVELS);
  assert.equal(reloaded.best(level),4);
  assert.equal(reloaded.best(old),null);
  // If a future archive admits the original version, its preserved best is
  // visible independently and validated against the original medal limits.
  assert.equal(createProgress(storage,[...LEVELS,old]).best(old),4);
});

test('a stale open tab merges other tabs’ medals without losing or downgrading them',()=>{
  const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const [one,two]=LEVELS,a=createProgress(storage,LEVELS),b=createProgress(storage,LEVELS);
  assert(a.record(one,3));
  assert(b.record(two,4));
  assert.equal(b.record(one,6),false);
  assert.equal(a.record(two,7),false);
  const restored=createProgress(storage,LEVELS);
  assert.deepEqual([restored.best(one),restored.best(two)],[3,4]);
  assert.deepEqual(JSON.parse(values.get('cascade:best:v1')),{'test-1@1':3,'test-2@1':4});
});
