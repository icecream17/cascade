import assert from 'node:assert/strict';
import {test} from 'node:test';
import {LEVELS} from '../src/levels.js';
import {measureDifficulty} from '../tools/difficulty.js';

test('difficulty trials are reproducible and partition outcomes',()=>{
  for(const level of LEVELS) for(const policy of ['uniform','immediate','settled']){
    const result=measureDifficulty(level,{trials:50,policy});
    assert.deepEqual(result,measureDifficulty(level,{trials:50,policy}));
    assert.equal(result.clears+result.losses+result.dead+result.timedOut,result.trials);
    assert(result.gold<=result.silverOrBetter&&result.silverOrBetter<=result.clears);
    if(result.clears){
      assert(result.medianClear>=level.medals.gold);
      assert(result.p80Clear>=result.medianClear&&result.p80Clear<=level.medals.bronze);
    }
  }
});
