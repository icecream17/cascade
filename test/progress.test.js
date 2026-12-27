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
