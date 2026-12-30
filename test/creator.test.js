import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultDraft,normalizeDraft,withWinningKey,loadDraft,saveDraft,createDraftHistory} from '../src/creator.js';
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

test('multiple portals exchange simultaneously and preserve frost and cargo',()=>{
 const config=normalizeDraft({...defaultDraft(),seed:1,targets:[{cell:0,hits:30}],portals:[{entry:6,exit:14},{entry:1,exit:15}],frostedCells:[14],delivery:{start:15,destination:20}});
 const game=createGame(config,{allowDraft:true}),state=game.start(),move=game.step(state,5,6);
 const waves=move.waves.filter(w=>w.kind==='portal');
 assert.equal(waves.length,1);
 assert.equal(waves[0].shifts.length,4);
 for(const {from,to} of waves[0].shifts)assert.equal(waves[0].after.board[to],waves[0].before.board[from]);
 assert.deepEqual(waves[0].before.used,waves[0].after.used);
 assert.equal(waves[0].after.delivery.cell,waves[0].shifts.find(s=>s.from===waves[0].before.delivery.cell)?.to??waves[0].before.delivery.cell);
 for(const c of waves[0].before.frostedCells)assert(waves[0].after.frostedCells.includes(waves[0].shifts.find(s=>s.from===c)?.to??c));
 assert.deepEqual(game.step(game.start(),5,6),move);
 for(const portals of [null,[{entry:1,exit:2},{entry:2,exit:3}],[{entry:0,exit:0}]]) assert.throws(()=>normalizeDraft({...config,portals}),/Invalid portal pair/);
 assert.throws(()=>normalizeDraft({...config,portal:{entry:0,exit:2}}),/Invalid portal pair/);
});

test('portal cascades arm unused pairs but cannot rearm the pair that just fired',()=>{
 const config=normalizeDraft({...defaultDraft(),seed:1,targets:[{cell:0,hits:30}],portals:[{entry:6,exit:17},{entry:3,exit:20}]});
 const game=createGame(config,{allowDraft:true}),state=game.start(),move=game.step(state,5,6),w=move.waves;
 assert.deepEqual(w.map(wave=>wave.kind??'match'),['match','portal','match','match','portal']);
 assert(w[2].hits.has(6)); // previously fired pair cannot arm again
 assert(w[3].hits.has(3)); // different pair arms from cascade after the first
 assert.deepEqual(w[1].shifts,[{from:6,to:17},{from:17,to:6}]);
 assert.deepEqual(w[4].shifts,[{from:3,to:20},{from:20,to:3}]);
 assert.equal(game.step(state,5,6,{recordWaves:false}).state.moves,move.state.moves);
 assert.deepEqual(game.step(state,5,6,{recordWaves:false}).state,move.state);
});


test('successive destructive changes retain exact, reload-safe draft snapshots',()=>{
 const map=new Map(),storage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)};
 const draft={...defaultDraft(),title:'Painted',width:10,height:8,targets:[{cell:79,hits:2}],freeSwapCells:[4],
   portals:[{entry:2,exit:3},{entry:5,exit:6}],refillPrefixes:Array.from({length:10},()=>['circle']),
   initialBoard:Array(80).fill('square'),solution:[[0,1]]}; // intentionally unfinished or invalid drafts are retained verbatim.
 const official='cascade:best:v1';map.set(official,'{"test-1@1":3}');
 const original=JSON.parse(JSON.stringify(draft)),history=createDraftHistory(storage);
 assert(history.remember(draft,'Before resize'));
 draft.width=11;draft.targets=[];delete draft.initialBoard;delete draft.refillPrefixes;delete draft.freeSwapCells;delete draft.portals;delete draft.solution;
 assert(history.remember(draft,'Before resize'));
 draft.width=10;saveDraft(storage,draft);
 const reloaded=createDraftHistory(storage);assert.equal(reloaded.entries().length,2);
 const restored=reloaded.restore(1,draft);assert.deepEqual(restored,original);saveDraft(storage,restored);
 assert.deepEqual(loadDraft(storage),original);
 assert.deepEqual(createDraftHistory(storage).entries()[1].draft,draft);
 assert.equal(map.get(official),'{"test-1@1":3}');
 for(let i=0;i<20;i++)history.remember({...draft,seed:i},'Before seed change');
 assert.equal(history.entries().length,8);
});
test('recovery remains session-local if storage is blocked and cancellation leaves current draft intact',()=>{
 const storage={getItem(){throw Error('denied')},setItem(){throw Error('denied')}};
 const history=createDraftHistory(storage),draft=defaultDraft();
 assert.equal(history.remember(draft,'Before resize'),false);
 const current={...draft,seed:12};
 assert.equal(history.restore(0,current,()=>false),null);
 assert.deepEqual(history.entries()[0].draft,draft);
 assert.deepEqual(history.restore(0,current,()=>true),draft);
 assert.deepEqual(history.entries()[0].draft,current);
});
