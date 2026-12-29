import assert from 'node:assert/strict';
import {test} from 'node:test';
import {settlingTracks,sourceForCell,sourceCount} from '../src/geometry.js';

test('opposite gravity segments use independent sources and preserve order',()=>{
  const level={width:2,height:4,waterline:2};
  assert.equal(sourceCount(level),4);
  assert.deepEqual(settlingTracks(level,new Set([0,2,3,4,5,7])),[
    {from:null,fromRow:-1,to:2},{from:null,fromRow:-2,to:0},
    {from:1,fromRow:0,to:3},{from:null,fromRow:-1,to:1},
    {from:6,fromRow:3,to:4},{from:null,fromRow:4,to:6},
    {from:null,fromRow:4,to:5},{from:null,fromRow:5,to:7},
  ]);
});

test('every possible small clear mask compacts each segment independently',()=>{
  for(const level of [{width:2,height:4},{width:2,height:4,waterline:1},{width:2,height:4,waterline:2},{width:2,height:4,waterline:3}]){
    const {width,height,waterline=height}=level;
    for(let mask=0;mask<1<<(width*height);mask++){
      const hits=new Set(Array.from({length:width*height},(_,i)=>i).filter(i=>mask&(1<<i)));
      const tracks=settlingTracks(level,hits);
      assert.equal(tracks.length,width*height);
      assert.equal(new Set(tracks.map(t=>t.to)).size,tracks.length);
      for(let col=0;col<width;col++){
        for(const wet of level.waterline===undefined?[false]:[false,true]){
          const indices=Array.from({length:height},(_,r)=>r*width+col).filter(c=>(c>=waterline*width)===wet);
          const survivors=indices.filter(c=>!hits.has(c));
          const holes=indices.length-survivors.length;
          // Independent array packing: prepend refills for air, append for water.
          const expected=wet?[...survivors,...Array(holes).fill(null)]:[...Array(holes).fill(null),...survivors];
          const ts=indices.map(to=>tracks.find(t=>t.to===to));
          assert.deepEqual(ts.map(t=>t.from),expected);
          const refills=ts.filter(t=>t.from===null);
          assert.deepEqual(refills.map(t=>t.fromRow),Array.from({length:holes},(_,i)=>wet?height+i:i-holes));
          for(const t of ts){assert.equal(sourceForCell(level,t.to),col+(wet?width:0));}
        }
      }
    }
  }
});
