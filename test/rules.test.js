import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.js';
import {ALL_LEVELS,ARCHIVE} from '../src/catalog.js';
import {activeRules,explanationFor,objectiveText} from '../src/rules.js';
import {defaultDraft,normalizeDraft} from '../src/creator.js';
const byId=id=>ALL_LEVELS.find(l=>l.id===id);
const explain=id=>explanationFor(byId(id),LEVELS);
test('every campaign, experimental, archived and creator board has a contextual, complete rule reference',()=>{
  for(const level of [...ALL_LEVELS,normalizeDraft(defaultDraft())]){
    const {focus,reference,all}=explanationFor(level,LEVELS);
    assert(focus.length<=2,level.id);
    const displayed=[...focus,...reference].map(r=>r.id);
    assert.equal(new Set(displayed).size,displayed.length);
    assert.deepEqual(new Set(displayed),new Set(all.map(r=>r.id)));
    assert(all.some(r=>r.id==='basic'));
    assert(objectiveText(level).length>0);
    for(const r of all){assert(r.label&&r.text&&r.icon);}
  }
});
test('first introductions follow campaign order, not visits or fixed numbering',()=>{
  const firsts={ 'test-1':'basic','test-2':'stacked-layers','test-3':'nearby','test-4':'heart','experiment-05-five':'exact-collection','test-6':'protection','test-7':'trapezoid','test-9':'delivery','frost-intro':'frost','test-14':'frozen-refills','test-16':'square','test-17':'track','test-18':'stacked-bubbles','test-20':'swap-pad','test-22':'well','test-24':'water','experiment-25-water-warmth':'warm','test-26':'portal','test-27':'pattern'};
  for(const [id,rule] of Object.entries(firsts))assert(explain(id).focus.some(r=>r.id===rule&&r.tag==='New rule'),id);
  assert(explain('test-1').focus.some(r=>r.id==='layers'&&r.tag==='New rule'));
  assert.deepEqual(explain('test-29-heavy-return').focus.map(r=>r.id),['trapezoid','portal']);
  const heart=byId('test-4'), other=byId('test-8');
  const reordered=[other,...LEVELS.filter(l=>l.id!==other.id)];
  assert(explanationFor(other,reordered).focus.some(r=>r.id==='heart'&&r.tag==='New rule'));
  assert(!explanationFor(heart,reordered).focus.some(r=>r.id==='heart'&&r.tag==='New rule'));
  for(const level of ARCHIVE)assert(!explanationFor(level,LEVELS).focus.some(r=>r.tag==='New rule'));
});
test('exceptions and interactions have focus even when the base mechanic is familiar',()=>{
  assert(explain('test-28').focus.some(r=>r.id==='optional-frost'&&r.tag==='This level'));
  assert(!objectiveText(byId('test-28')).includes('frost'));
  assert(explain('test-13').focus.some(r=>r.id==='mixed-counts'&&r.tag==='This level'));
  assert(explain('test-17').focus.some(r=>r.id==='ordinary-square'));
  assert(explain('test-19').focus.some(r=>r.id==='track'&&r.text.includes('breach protection')));
  assert(explain('test-24').all.some(r=>r.id==='frozen-refills'&&r.text.includes('underwater')));
  assert(explain('experiment-25-water-warmth').all.some(r=>r.id==='warm'));
  assert(explain('test-9').all.some(r=>r.id==='delivery'&&r.text.includes('cargo cannot climb')));
  assert(!explain('test-26').all.some(r=>r.id==='delivery'&&r.text.includes('cargo cannot climb')));
});
test('creator optional frost and multiple portals retain truthful explanations',()=>{
  const custom={...defaultDraft(),frostedCells:[1],requireFrostClear:false,portals:[{entry:0,exit:1},{entry:2,exit:3}],};
  const {focus,all}=explanationFor(custom,LEVELS);
  assert(focus.some(r=>r.id==='optional-frost'));assert(!focus.some(r=>r.tag==='New rule'));
  assert(all.some(r=>r.id==='portal'&&r.text.includes('simultaneously')));
  assert(!all.some(r=>r.id==='square'));
  assert(objectiveText(custom).includes('layers'));
});
