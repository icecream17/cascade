import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultDraft,normalizeDraft,loadDraft,createDraftHistory} from '../src/creator.js';
import {createBoardStroke,traceCells,canonicalPortals,withWaterline,hasBottomAuthoring,toggleRefillFrost} from '../src/creator-model.js';
import {createGame,solved,portalPairs} from '../src/engine.js';
import {LEVELS} from '../src/levels.js';
const seed=defaultDraft(),opening=createGame(seed,{allowDraft:true}).start().board;
const stroke=(level,brush,start,rest=[],pending=null,hits=1)=>{
  const tx=createBoardStroke(level,opening,brush,start,pending,hits);
  for(const cell of rest)tx.visit(cell);
  return tx;
};
test('drag traces crossed cells and shape/layer/bubble brushes are one independent draft edit',()=>{
  assert.deepEqual(traceCells(0,4,5),[0,1,2,3,4]);
  assert.deepEqual(traceCells(0,24,5),[0,6,12,18,24]);
  assert.deepEqual(traceCells(24,4,5),[24,19,14,9,4]);
  const source=structuredClone(seed);
  const painted=stroke(seed,'shape:heart',0,[1,2,1,3]);
  assert.deepEqual(painted.draft.initialBoard.slice(0,4),Array(4).fill('heart'));
  assert.deepEqual(seed,source);assert(painted.changed);
  let layers=stroke(seed,'layer',0,[1,2,2,3],null,3).draft;
  assert.deepEqual(layers.targets.filter(t=>t.hits===3).map(t=>t.cell),[0,1,2,3]);
  layers=stroke(layers,'bubble',1,[2,3],null,2).draft;
  assert.deepEqual(layers.targets.filter(t=>t.mode==='nearby').map(t=>t.cell),[1,2,3]);
});
test('toggle strokes add or erase uniformly based on first cell, and never toggle on revisit',()=>{
  for(const [brush,field] of Object.entries({protect:'protectedCells',frost:'frostedCells',warm:'warmCells',pad:'freeSwapCells'})){
    let result=stroke({...seed,[field]:[2]},brush,0,[1,2,0,3,1]).draft;
    assert.deepEqual(new Set(result[field]),new Set([0,1,2,3]));
    result=stroke(result,brush,0,[1,2,0,3,4,1]).draft;
    assert.deepEqual(result[field],[]);
  }
});
test('portal drag is one pair; tap pair, relocation, invalid endpoints and erase work',()=>{
  const first=stroke(seed,'portal',0,[1,3,4,2]);
  assert.deepEqual(first.draft.portals,[{entry:0,exit:2}]);assert.equal(first.pending,null);
  const tap=stroke(first.draft,'portal',5);
  assert(!tap.changed);assert.deepEqual(tap.pending,{kind:'portal',cell:5});
  const second=stroke(tap.draft,'portal',7,[8,9],tap.pending);
  assert.deepEqual(second.draft.portals,[{entry:0,exit:2},{entry:5,exit:9}]);
  const moved=stroke(second.draft,'portal',2,[6,7,8]);
  assert.deepEqual(moved.draft.portals,[{entry:0,exit:8},{entry:5,exit:9}]);
  const invalid=stroke(moved.draft,'portal',8,[7,5]);
  assert(!invalid.changed);assert.deepEqual(invalid.draft.portals,moved.draft.portals);
  const erased=stroke(moved.draft,'erase',0,[8,5]);
  assert.deepEqual(erased.draft.portals,[]);
});
test('cargo drag replaces or moves exactly one endpoint; pending taps remain supported',()=>{
  const a=stroke(seed,'cargo',0);
  assert(!a.changed);assert.deepEqual(a.pending,{kind:'cargo',cell:0});
  const b=stroke(a.draft,'cargo',4,[5,9],a.pending);
  assert.deepEqual(b.draft.delivery,{start:0,destination:9});assert.equal(b.pending,null);
  const c=stroke(b.draft,'cargo',9,[8,7,6]);assert.deepEqual(c.draft.delivery,{start:0,destination:6});
  const d=stroke(c.draft,'cargo',0,[1,2]);assert.deepEqual(d.draft.delivery,{start:2,destination:6});
  const e=stroke(d.draft,'cargo',10,[11,12]);assert.deepEqual(e.draft.delivery,{start:10,destination:12});
});
test('erasing advanced marks clears entire track or portal, not a broken partial loop',()=>{
 const level={...seed,protectedCells:[0,1],frostedCells:[0],warmCells:[0],freeSwapCells:[0],track:[0,1,6,5],wishwell:{cell:0,wishes:[{shape:'circle',count:1}]},delivery:{start:0,destination:3},portals:[{entry:0,exit:4}],pattern:[{cell:0,shape:'circle'}]};
 const result=stroke(level,'erase',0).draft;
 assert.equal(result.delivery,undefined);assert.equal(result.track,undefined);assert.equal(result.wishwell,undefined);
 assert.deepEqual(result.portals,[]);assert.deepEqual(result.pattern,[]);assert.deepEqual(result.protectedCells,[1]);
 assert.deepEqual(result.frostedCells,[]);assert.deepEqual(result.warmCells,[]);assert.deepEqual(result.freeSwapCells,[]);
});
test('old singleton imports and stored drafts normalize to arrays without changing outcomes',()=>{
 const official=LEVELS.find(l=>l.id==='test-26'),legacy={...official,portals:undefined,portal:official.portals[0]};
 const normalized=normalizeDraft(legacy);
 assert.equal(normalized.portal,undefined);assert.deepEqual(normalized.portals,official.portals);
 let raw=JSON.stringify(legacy),storage={getItem:()=>raw,setItem:(_,value)=>raw=value};
 assert.deepEqual(loadDraft(storage).portals,official.portals);assert.equal(JSON.parse(raw).portal,undefined);
 assert.throws(()=>canonicalPortals({...official,portal:legacy.portal}),/Invalid portal pair/);
 const a=createGame(legacy),b=createGame(official);let s=a.start(),t=b.start();assert.deepEqual(s,t);
 for(const move of official.solution){const x=a.step(s,...move),y=b.step(t,...move);assert.deepEqual(x,y);s=x.state;t=y.state;}
 assert(solved(s));
});
test('water enable/change/disable preserves top streams and individual frosted addresses',()=>{
 const prefix=Array.from({length:seed.width},()=>['circle']);
 const dry={...seed,refillPrefixes:prefix,frostedRefills:[{col:1,index:0}]};
 const wet=withWaterline(dry,2);assert.equal(wet.refillPrefixes.length,10);assert.deepEqual(wet.refillPrefixes.slice(0,5),prefix);
 assert.deepEqual(wet.frostedRefills,dry.frostedRefills);assert(!hasBottomAuthoring(wet));
 const bottom=toggleRefillFrost(wet,1,0,'bottom');assert(hasBottomAuthoring(bottom));assert.equal(bottom.frostedRefills.length,2);
 const moved=withWaterline(bottom,3);assert.deepEqual(moved.frostedRefills,bottom.frostedRefills);assert.deepEqual(moved.refillPrefixes,bottom.refillPrefixes);
 const a=createGame(dry,{allowDraft:true}),b=createGame(moved,{allowDraft:true});
 for(let col=0;col<seed.width;col++)for(let idx=0;idx<20;idx++)assert.equal(a.refillAt(col,idx),b.refillAt(col,idx));
 assert(b.refillFrostAt(seed.width+1,0));
 const dried=withWaterline(moved,undefined);assert.deepEqual(dried.refillPrefixes,prefix);assert.deepEqual(dried.frostedRefills,dry.frostedRefills);assert.equal(dried.waterline,undefined);
 assert.deepEqual(toggleRefillFrost(dried,1,0,'top').frostedRefills,[]);
 assert.throws(()=>toggleRefillFrost(dried,1,0,'bottom'),/Inactive/);
 assert.throws(()=>withWaterline({...seed,shapes:[...seed.shapes,'trapezoid']},2),/trapezoids/);
});
