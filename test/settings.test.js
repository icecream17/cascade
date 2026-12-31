import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSettings} from '../src/settings.js';
const mem=(initial={})=>{const records=new Map(Object.entries(initial));return {getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v)};};

test('default speeds preserve original duration for each animation mode',()=>{
  const s=createSettings();
  assert.equal(s.get('move'),'normal');
  assert.equal(s.get('replay'),'normal');
  assert.equal(s.duration(420),420);
  assert.equal(s.duration(550,true),550);
});
test('speeds persist independently without modifying progress or drafts',()=>{
  const storage=mem({'cascade:best:v1':'progress','cascade:creator:v1':'draft'});
  const s=createSettings(storage);
  assert(s.set('move','fast'));
  assert(s.set('replay','slow'));
  assert.equal(s.duration(420),210);
  assert.equal(s.duration(550,true),880);
  const again=createSettings(storage);
  assert.equal(again.get('move'),'fast');
  assert.equal(again.get('replay'),'slow');
  again.set('replay','instant');
  assert.equal(again.duration(420),210);
  assert.equal(again.duration(550,true),0);
  assert.equal(storage.getItem('cascade:best:v1'),'progress');
  assert.equal(storage.getItem('cascade:creator:v1'),'draft');
});
test('invalid settings and unavailable storage safely preserve usable defaults',()=>{
  for(const raw of ['null','{bad',JSON.stringify({move:'toString',replay:99})]){
    const s=createSettings(mem({'cascade:settings:v1':raw}));
    assert.equal(s.get('move'),'normal');
    assert.equal(s.get('replay'),'normal');
    assert(!s.set('move','unknown'));assert(!s.set('__proto__','fast'));
    assert.equal(s.duration(180),180);
  }
  const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
  const s=createSettings(denied);
  assert(s.set('move','instant'));
  assert.equal(s.duration(180),0);
});
