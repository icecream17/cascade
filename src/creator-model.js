// Pure draft editing helpers. Keep the engine's compatibility adapter at
// import boundaries, and never persist intermediate pointer gestures.
export const copy=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
export const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function canonicalPortals(raw){
  const config={...raw};
  if(config.portal!==undefined){
    if(config.portals!==undefined||!config.portal)throw Error('Invalid portal pair: use portals array or legacy portal, not both.');
    config.portals=[config.portal];
  }
  delete config.portal;
  return config;
}
// Preserve a malformed unfinished legacy draft for repair instead of
// discarding it. Valid old singleton drafts become canonical on load.
export function migrateDraft(raw){try{return canonicalPortals(raw);}catch{return raw;}}
export const markFields={protect:'protectedCells',frost:'frostedCells',warm:'warmCells',pad:'freeSwapCells'};
export const pairBrush=brush=>brush==='cargo'||brush==='portal';

// Integer center-to-center trace handles pointer events skipping cells.
export function traceCells(from,to,width){
  let x=from%width,y=Math.floor(from/width),ex=to%width,ey=Math.floor(to/width);
  const dx=Math.abs(ex-x),dy=-Math.abs(ey-y),sx=x<ex?1:-1,sy=y<ey?1:-1;
  let err=dx+dy;const cells=[];
  while(true){
    cells.push(y*width+x);if(x===ex&&y===ey)return cells;
    const twice=2*err;if(twice>=dy){err+=dy;x+=sx;}if(twice<=dx){err+=dx;y+=sy;}
  }
}
function filterField(draft,field,keep){
  if(Array.isArray(draft[field])){
    const remaining=draft[field].filter(keep);
    if(remaining.length!==draft[field].length)draft[field]=remaining;
  }
}
function erase(draft,i){
  filterField(draft,'targets',g=>g.cell!==i);
  filterField(draft,'pattern',g=>g.cell!==i);
  for(const field of Object.values(markFields))filterField(draft,field,v=>v!==i);
  if(draft.delivery&&[draft.delivery.start,draft.delivery.destination].includes(i))delete draft.delivery;
  filterField(draft,'portals',p=>p.entry!==i&&p.exit!==i);
  if(draft.track?.includes(i))delete draft.track; // a broken track is not a loop
  if(draft.wishwell?.cell===i)delete draft.wishwell;
}

export function createBoardStroke(original,opening,brush,start,pending=null,hits=1){
  const base=copy(original),draft=copy(original),seen=new Set();
  let nextPending=pending?.kind===brush?copy(pending):null;
  let message='',pair=null;
  const field=markFields[brush],add=field&&!base[field]?.includes(start);
  if(pairBrush(brush)){
    const pairs=brush==='cargo'?(base.delivery?[base.delivery]:[]):(base.portals??[]);
    const keys=brush==='cargo'?['start','destination']:['entry','exit'];
    if(nextPending)pair={anchor:nextPending.cell,pairs,keys,index:null,side:null,hadPending:true};
    else {
      const index=pairs.findIndex(p=>keys.some(key=>p[key]===start));
      if(index>=0){
        const side=keys.find(key=>pairs[index][key]===start);
        pair={anchor:pairs[index][keys.find(k=>k!==side)],pairs,keys,index,side,hadPending:false};
      }else pair={anchor:start,pairs,keys,index:null,side:null,hadPending:false};
    }
  }
  function setPairs(pairs){
    if(brush==='cargo'){
      if(pairs[0])draft.delivery=pairs[0];else delete draft.delivery;
    }else{
      if(pairs.length||base.portals!==undefined)draft.portals=pairs;else delete draft.portals;
    }
  }
  function visitPair(i,first){
    const {anchor,pairs,keys,index,side,hadPending}=pair;
    const relocating=index!==null, originalEndpoint=relocating?pairs[index][side]:null;
    // Rebuild from the original pair list on every preview: one gesture
    // can never append multiple portals or accidentally chain endpoints.
    setPairs(copy(pairs));
    if(relocating&&i===originalEndpoint){
      nextPending=null;message='Drag this endpoint to move it.';return;
    }
    if(i===anchor){
      nextPending=relocating||hadPending&&first?null:{kind:brush,cell:anchor};
      message=nextPending?'Select or drag to the '+(brush==='cargo'?'flag.':'portal exit.'):'Pair placement cancelled.';return;
    }
    if(brush==='portal'&&pairs.some((p,n)=>n!==index&&keys.some(k=>p[k]===i))){
      nextPending=relocating?null:{kind:brush,cell:anchor};
      message='Portal endpoint occupied. Choose a different tile.';return;
    }
    const result=copy(pairs);
    if(relocating)result[index][side]=i;
    else if(brush==='cargo')result.splice(0,result.length,{start:anchor,destination:i});
    else result.push({entry:anchor,exit:i});
    setPairs(result);nextPending=null;
    message=brush==='cargo'?'Cargo and flag placed.':'Portal pair placed.';
  }
  function visit(i){
    if(!Number.isInteger(i)||i<0||i>=base.width*base.height)return false;
    if(pair){visitPair(i,seen.size===0);seen.add(i);return true;}
    if(seen.has(i))return false;
    seen.add(i);nextPending=null;
    if(brush.startsWith('shape:')){
      const shape=brush.slice(6),current=draft.initialBoard??opening;
      if(current[i]!==shape){if(!draft.initialBoard)draft.initialBoard=[...opening];draft.initialBoard[i]=shape;}
    }else if(brush==='layer'||brush==='bubble'){
      const mode=brush==='bubble'?'nearby':'exact',old=draft.targets.find(g=>g.cell===i);
      if(old?.hits!==hits||(old.mode??'exact')!==mode){
        draft.targets=draft.targets.filter(g=>g.cell!==i);draft.targets.push({cell:i,hits,mode});
      }
    }else if(brush==='erase')erase(draft,i);
    else if(field){
      const current=draft[field]??[];
      if(add&&!current.includes(i))draft[field]=[...current,i];
      if(!add&&current.includes(i))draft[field]=current.filter(v=>v!==i);
    }
    return true;
  }
  visit(start);
  return {draft,visit,get pending(){return nextPending;},get message(){return message;},get changed(){return !same(base,draft);}};
}

// Water has two independent source families. A dry-to-wet edit creates
// empty bottom prefixes; a wet-to-dry edit only removes bottom data after
// the caller preserves the draft and confirms loss.
export function hasBottomAuthoring(draft){
  return Boolean(draft.frostedRefills?.some(r=>r.side==='bottom')||
    draft.refillPrefixes?.slice(draft.width).some(prefix=>prefix.length));
}
export function withWaterline(draft,waterline){
  const next=copy(draft);
  if(waterline!==undefined){
    if(!Number.isInteger(waterline)||waterline<1||waterline>=draft.height)throw Error('Water needs both air and submerged rows.');
    if(draft.shapes.includes('trapezoid'))throw Error('Water and heavy trapezoids cannot be used together yet. Remove trapezoids first.');
    if(draft.waterline===undefined&&next.refillPrefixes)
      next.refillPrefixes=[...next.refillPrefixes,...Array.from({length:next.width},()=>[])];
    next.waterline=waterline;
  }else{
    delete next.waterline;
    if(next.refillPrefixes)next.refillPrefixes=next.refillPrefixes.slice(0,next.width);
    if(next.frostedRefills)next.frostedRefills=next.frostedRefills.filter(r=>r.side!=='bottom');
  }
  return next;
}
export function toggleRefillFrost(draft,col,index,side='top'){
  if(!Number.isInteger(col)||col<0||col>=draft.width||!Number.isSafeInteger(index)||index<0||
    !['top','bottom'].includes(side)||side==='bottom'&&draft.waterline===undefined)throw Error('Inactive refill source.');
  const entries=draft.frostedRefills??[];
  const isSlot=r=>r.col===col&&r.index===index&&(r.side??'top')===side;
  return {...draft,frostedRefills:entries.some(isSlot)?entries.filter(r=>!isSlot(r)):[...entries,{col,index,side}]};
}
