import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultDraft,normalizeDraft,withWinningKey,loadDraft,saveDraft} from '../src/creator.js';
import {createGame,validateLevel,solved} from '../src/engine.js';
import {LEVELS} from '../src/levels.js';

test('creator drafts are opt-in, preserve exact seeded streams and allow authored openings',()=>{
 const draft=defaultDraft();
 assert.throws(()=>validateLevel(draft));
 const game=createGame(normalizeDraft(draft),{allowDraft:true});
 const board=game.start().board;
 const copy={...draft,initialBoard:[...board],refillPrefixes:Array.from({length:draft.width},(_,i)=>i===0?['star']:[])};
 const override=createGame(normalizeDraft(copy),{allowDraft:true});
 assert.deepEqual(override.start().board,board);
 assert.equal(override.refillAt(0,0),'star');
 for(let i=1;i<220;i++)assert.equal(override.refillAt(0,i),game.refillAt(0,i));
 assert.throws(()=>normalizeDraft({...draft,initialBoard:Array(25).fill('circle')}));
 assert.throws(()=>normalizeDraft({...draft,refillPrefixes:[['star']]}));
});
test('custom key captured from actual winning play and validated on import',()=>{
 const official=LEVELS[0],draft=normalizeDraft({...official,solution:undefined,medals:{gold:12,silver:20,bronze:40}});
 const config=withWinningKey(draft,official.solution);
 assert.equal(config.medals.gold,official.solution.length);
 assert.equal(config.id,'custom-draft');
 let game=createGame(config),state=game.start();
 for(const pair of config.solution)state=game.step(state,...pair).state;
 assert(solved(state));
 assert.throws(()=>normalizeDraft({...config,solution:config.solution.map(()=>[0,1])}));
});
test('draft persists locally and strips unexpected fields on validated import',()=>{
 const map=new Map(),storage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)};
 const draft={...defaultDraft(),title:'Saved level',width:10,height:8,targets:[{cell:79,hits:1}],medals:{gold:20,silver:30,bronze:50}};
 saveDraft(storage,draft);assert.deepEqual(loadDraft(storage),draft);
 assert.equal(normalizeDraft({...draft,unexpected:'ignored'}).unexpected,undefined);
});
