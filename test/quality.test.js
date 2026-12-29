import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {LEVELS} from '../src/levels.js';
import {measureQuality} from '../tools/quality.js';

test('quality diagnostics distinguish a difficult-to-forecast gold from a tightly staged route',()=>{
  const retired=JSON.parse(readFileSync(new URL('../src/retired-levels.json',import.meta.url),'utf8'));
  const eight=measureQuality(retired.find(l=>l.id==='test-8'&&l.revision===1));
  assert.deepEqual([eight.opening,eight.goldOpening,eight.goldPlusOneOpening,eight.goldRoutes],[8,6,8,17]);
  assert.equal(eight.minGoldPeakWaves,8);
  assert.equal(eight.minGoldTotalWaves,19);
  const revisedEight=measureQuality(LEVELS.find(l=>l.id==='test-8'));
  assert.deepEqual(revisedEight.keyWaves,[1,1,2,1]);
  assert.equal(revisedEight.minGoldPeakWaves,2);
  assert.equal(revisedEight.minGoldTotalWaves,5);
  const nine=measureQuality(LEVELS.find(l=>l.id==='test-9'));
  assert.deepEqual(nine.keyWaves,[1,1,1,1]);
  assert.equal(nine.goldOpening,1);
  const thirteen=measureQuality(LEVELS.find(l=>l.id==='test-13'));
  assert.deepEqual(thirteen.keyWaves,[1,1,2,3]);
  assert.equal(thirteen.goldRoutes,1);
  assert.throws(()=>measureQuality(LEVELS[0],{keepWins:1}),/Winning-route bound/);
});
