import {createGame,validateLevel,SHAPES,CLASSIC_SHAPES,failed,solved,matched} from './engine.js';
import {hasWater,isUnderwater} from './geometry.js';
import {copy,same,canonicalPortals,migrateDraft,createBoardStroke,pairBrush,traceCells,withWaterline,hasBottomAuthoring,toggleRefillFrost} from './creator-model.js';

const KEY='cascade:creator:v1';
const HISTORY_KEY='cascade:creator-history:v1';
const MAX_HISTORY=8;
const advancedKeys=['squareBlocks','waterline','track','portals','wishwell','frostedRefills','refillPrefixes','pattern','requireFrostClear'];
const acceptedAdvancedKeys=[...advancedKeys,'portal'];
const allowedKeys=['id','title','revision','width','height','seed','shapes','targets','protectedCells','frostedCells','warmCells','freeSwapCells','delivery','collections','medals','solution','initialBoard',...acceptedAdvancedKeys];
// Drafts, including unfinished/invalid openings, must be recoverable exactly.
// Never validate or normalize away in-progress work when saving a snapshot.
function plausibleDraft(raw){
  return raw && typeof raw==='object' && !Array.isArray(raw) &&
    Array.isArray(raw.shapes) && Array.isArray(raw.targets) && raw.medals &&
    Number.isInteger(raw.width) && raw.width>=3 && raw.width<=12 &&
    Number.isInteger(raw.height) && raw.height>=3 && raw.height<=12;
}
export function createDraftHistory(storage){
  let records=[];
  try{const saved=JSON.parse(storage?.getItem(HISTORY_KEY)??'[]');if(Array.isArray(saved))records=saved.filter(row=>typeof row?.reason==='string'&&plausibleDraft(row.draft)).slice(0,MAX_HISTORY);}catch{}
  function write(next){try{if(!storage)return false;storage.setItem(HISTORY_KEY,JSON.stringify(next));return true;}catch{return false;}}
  return {
    entries:()=>copy(records),
    remember(draft,reason){
      const snap=copy(draft),next=[{reason,draft:snap},...records.filter(row=>JSON.stringify(row.draft)!==JSON.stringify(snap))].slice(0,MAX_HISTORY);
      const durable=write(next);records=next;return durable;
    },
    restore(index,current,onStorageFailure=()=>true){
      if(!Number.isInteger(index)||!records[index])return null;
      const restored=migrateDraft(copy(records[index].draft)),next=copy(records);
      next[index]={reason:'Before restore',draft:copy(current)};
      if(!write(next)&&!onStorageFailure())return null;
      records=next;return restored;
    },
  };
}

export const defaultDraft=()=>({id:'custom-draft',title:'My puzzle',revision:1,width:5,height:5,seed:9,shapes:[...CLASSIC_SHAPES],targets:[{cell:0,hits:1},{cell:24,hits:1}],medals:{gold:12,silver:20,bronze:40}});
export function normalizeDraft(value){
  if (!value || typeof value!=='object' || Array.isArray(value)) throw Error('Expected a level object.');
  const config=canonicalPortals(Object.fromEntries(allowedKeys.filter(k=>Object.hasOwn(value,k)).map(k=>[k,copy(value[k])])));
  config.id='custom-draft'; config.revision=1;
  if (typeof config.title!=='string'||config.title.length>100)throw Error('Use a title of up to 100 characters.');
  if (!Number.isInteger(config.width)||!Number.isInteger(config.height)||config.width<3||config.height<3||config.width>12||config.height>12)throw Error('Dimensions must be 3–12.');
  if (!config.medals || config.medals.bronze>200)throw Error('Set bronze to at most 200 moves.');
  validateLevel(config,{allowDraft:true});
  const game=createGame(config,{allowDraft:true});
  if(config.solution){
    let state=game.start();
    for(const pair of config.solution){const result=game.step(state,...pair,{recordWaves:false});if(!result)throw Error('The supplied solution contains an illegal move.');state=result.state;}
    if(!solved(state))throw Error('The supplied solution does not solve this level.');
  }
  return config;
}
export function withWinningKey(config,path){
  const gold=path.length;
  return normalizeDraft({...config,solution:copy(path),medals:{gold,silver:Math.max(gold+1,config.medals.silver),bronze:Math.max(gold+2,config.medals.bronze)}});
}
export function loadDraft(storage){
  try{const raw=JSON.parse(storage?.getItem(KEY));if(plausibleDraft(raw)){const candidate={...defaultDraft(),...raw,id:'custom-draft',revision:1};const migrated=migrateDraft(candidate);if(!same(candidate,migrated))saveDraft(storage,migrated);return migrated;}}catch{}
  return defaultDraft();
}
export function saveDraft(storage,draft){
  try{storage?.setItem(KEY,JSON.stringify(draft));}catch{}
}
const $=id=>document.getElementById(id);
function el(tag,text,cls){
  const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;
}
export function createEditor(storage,onPlay,onBack){
  let draft=loadDraft(storage),brush='layer',board=[],pending=null,stroke=null,cellNodes=[];
  const history=createDraftHistory(storage);
  const form=$('creator-form'),advanced=$('creator-advanced'),json=$('creator-json');
  const root=$('creator-board'),scroll=$('creator-scroll'),queue=$('creator-queue');
  let preview=null,refillTap=null;
  const status=(text,ok=false)=>{$('creator-status').textContent=text;$('creator-status').dataset.ok=String(ok);};
  function persist(){saveDraft(storage,draft);}
  function changed(){delete draft.solution;persist();}
  function protectDraft(reason){return history.remember(draft,reason)||confirm('Backup could not be saved across reloads. Continue anyway?');}
  function renderHistory(){
    const select=$('creator-history'),records=history.entries();select.replaceChildren();
    if(!records.length)select.append(el('option','No previous drafts'));
    records.forEach((row,i)=>{const opt=el('option',row.reason+' · '+(row.draft.title||'Draft')+' · '+row.draft.width+'×'+row.draft.height);opt.value=String(i);select.append(opt);});
    select.disabled=$('creator-restore').disabled=!records.length;
  }
  function syncDraftControls(){
    advanced.value=JSON.stringify(Object.fromEntries(acceptedAdvancedKeys.filter(k=>draft[k]!==undefined).map(k=>[k,draft[k]])),null,2);
    $('creator-key').textContent=draft.solution?'Saved key: '+draft.solution.length+' moves':'No solution key yet';
    renderHistory();
  }
  function previewGame(config=draft,checkAdvanced=false){
    const spec={id:'preview',title:'Preview',revision:1,width:config.width,height:config.height,seed:config.seed,shapes:config.shapes,targets:[{cell:0,hits:1}],medals:{gold:1,silver:2,bronze:3},squareBlocks:config.squareBlocks??false,waterline:config.waterline,refillPrefixes:config.refillPrefixes};
    if(checkAdvanced)for(const key of advancedKeys)if(config[key]!==undefined)spec[key]=config[key];
    return createGame(spec,{allowDraft:true});
  }
  // The buttons remain stable throughout a stroke. Refresh only their
  // contents/marks, never regenerate seeded pieces or rebuild the editor.
  function renderCells(){
    const view=stroke?.model.draft??draft,marksPending=stroke?stroke.model.pending:pending;
    const opening=view.initialBoard??board,pairs=Array.isArray(view.portals)?view.portals:[];
    cellNodes.forEach(({cell,piece,marker,badge,desired},i)=>{
      const shape=opening[i];piece.dataset.kind=shape;
      const target=view.targets?.find(g=>g.cell===i),goal=view.pattern?.find(g=>g.cell===i),marks=[];
      cell.className='cell';badge.hidden=!goal;
      if(goal){cell.classList.add('pattern-cell');desired.dataset.kind=goal.shape;}
      if(target){cell.classList.add('target');if(target.mode==='nearby')cell.classList.add('nearby');marks.push((target.mode==='nearby'?'B':'L')+target.hits);}
      if(view.protectedCells?.includes(i)){cell.classList.add('protected');marks.push('◇');}
      if(view.frostedCells?.includes(i)){cell.classList.add('frosted');marks.push('❄');}
      if(view.warmCells?.includes(i))marks.push('☼');
      if(view.freeSwapCells?.includes(i))marks.push('↔');
      if(view.delivery?.start===i||marksPending?.kind==='cargo'&&marksPending.cell===i)marks.push('○');
      if(view.delivery?.destination===i)marks.push('⚑');
      if(view.track?.includes(i))marks.push(String(view.track.indexOf(i)+1));
      for(const [n,pair] of pairs.entries()){if(pair?.entry===i)marks.push('IN'+(n+1));if(pair?.exit===i)marks.push('OUT'+(n+1));}
      if(marksPending?.kind==='portal'&&marksPending.cell===i)marks.push('IN'+(pairs.length+1)+'?');
      if(view.wishwell?.cell===i)marks.push('✧');
      if(isUnderwater(view,i)){cell.classList.add('underwater');if(Math.floor(i/view.width)===view.waterline)cell.classList.add('water-surface');}
      marker.textContent=marks.join(' ');marker.hidden=!marks.length;
      cell.setAttribute('aria-label','Row '+(Math.floor(i/view.width)+1)+', column '+(i%view.width+1)+', '+shape+(marks.length?', '+marks.join(' '):'')+(goal?', goal '+goal.shape:''));
    });
  }
  function updatePan(){
    const pan=$('creator-pan'),max=Math.max(0,scroll.scrollWidth-scroll.clientWidth);
    $('creator-pan-label').hidden=max===0;pan.max=max;pan.value=scroll.scrollLeft;
  }
  $('creator-pan').oninput=()=>{scroll.scrollLeft=Number($('creator-pan').value);};
  scroll.addEventListener('scroll',updatePan,{passive:true});
  window.addEventListener('resize',updatePan);
  function renderQueue(){
    queue.replaceChildren();
    if(!preview)return;
    const coats=draft.frostedRefills??[],hiddenCoats=coats.filter(r=>r.index>=9).length;
    $('creator-queue-note').textContent='Click a refill to toggle frost. 1 is next; 9 is furthest.'+(hiddenCoats?' '+hiddenCoats+' additional frozen refill(s) beyond the preview remain in advanced JSON.':'');
    for(const side of hasWater(draft)?['top','bottom']:['top']){
      const group=el('section',undefined,'creator-queue-group');
      group.append(el('h3',side==='top'?'Top · falling ↓':'Bottom · floating ↑'));
      for(let col=0;col<draft.width;col++){
        const line=el('div',undefined,'creator-refill');line.append(el('b','Column '+(col+1)));
        for(let index=0;index<9;index++){
          const source=col+(side==='bottom'?draft.width:0),kind=preview.refillAt(source,index);
          const coated=coats.some(r=>r.col===col&&r.index===index&&(r.side??'top')===side);
          const button=el('button',undefined,'creator-refill-slot');button.type='button';
          Object.assign(button.dataset,{refillCol:col,refillIndex:index,refillSide:side});
          button.setAttribute('aria-pressed',String(coated));button.classList.toggle('queue-frosted',coated);
          button.setAttribute('aria-label',side+' column '+(col+1)+' refill '+(index+1)+(index===0?' (next)':'')+': '+kind+(coated?', frost-coated':', bare'));
          const shape=el('span',undefined,'shape');shape.dataset.kind=kind;
          const position=el('small',String(index+1));const badge=el('span','❅','queue-frost-badge');badge.hidden=!coated;badge.setAttribute('aria-hidden','true');
          button.append(position,shape,badge);line.append(button);
        }
        group.append(line);
      }
      queue.append(group);
    }
  }
  function renderBoard(focus){
    root.replaceChildren();queue.replaceChildren();cellNodes=[];preview=null;
    try{
      preview=previewGame();board=draft.initialBoard??preview.start().board;
      if(board.length!==draft.width*draft.height)throw Error('Board dimensions changed. Regenerate the board.');
      root.style.setProperty('--columns',draft.width);root.style.minWidth=(draft.width*32)+'px';
      cellNodes=board.map((_,i)=>{
        const cell=el('button',undefined,'cell');cell.type='button';cell.dataset.creatorCell=i;
        const piece=el('span',undefined,'shape'),marker=el('small','','creator-mark'),badge=el('span',undefined,'pattern-badge'),desired=el('span',undefined,'shape');
        badge.append(desired);cell.append(piece,badge,marker);root.append(cell);
        return {cell,piece,marker,badge,desired};
      });
      renderCells();renderQueue();updatePan();
      if(focus!==undefined)cellNodes[focus]?.cell.focus({preventScroll:true});
      if(matched(draft,board).size)status('Opening contains a match. Paint a different shape before playtesting.');
      if(draft.portal!==undefined)status('Legacy and current portal fields conflict. Resolve them in advanced JSON.');
    }catch(e){board=[];status(e.message);}
  }
  function renderBrush(rebuild=true){
    const paint=$('creator-paint');if(rebuild){paint.replaceChildren();
    for(const shape of draft.shapes){const button=el('button',undefined,'creator-brush');button.type='button';button.dataset.brush='shape:'+shape;const icon=el('span',undefined,'shape');icon.dataset.kind=shape;button.append(icon,el('span',shape));paint.append(button);}}
    for(const button of form.querySelectorAll('[data-brush]'))button.setAttribute('aria-pressed',String(button.dataset.brush===brush));
    const hints={cargo:'Tap start then flag, or drag from start to flag. Drag an existing endpoint to move it.',portal:'Tap entrance then exit, or drag between them. Drag an existing endpoint to move it; erase either to erase the pair.',erase:'Drag to erase marks. Erasing a portal endpoint or track tile removes the whole pair or loop.'};
    $('creator-brush-label').textContent='Brush: '+brush.replace('shape:','paint ')+' · '+(hints[brush]??(['protect','frost','warm','pad'].includes(brush)?'Drag to add or remove, based on the first tile.':'Tap or drag across tiles.'));
  }
  function renderWater(){
    const enabled=hasWater(draft),select=$('creator-waterline');
    $('creator-water').checked=enabled;select.replaceChildren();
    for(let row=1;row<draft.height;row++){const opt=el('option','After row '+row);opt.value=row;select.append(opt);}
    select.value=String(draft.waterline??Math.floor(draft.height/2));select.disabled=!enabled;
    $('creator-water-note').textContent=enabled?'Rows '+(draft.waterline+1)+'–'+draft.height+' are underwater. Top refills fall; bottom refills float up.':'Dry board: only top refills are active.';
  }
  function render(){
    for(const key of ['title','width','height','seed'])$('creator-'+key).value=draft[key];
    for(const key of ['gold','silver','bronze'])$('creator-'+key).value=draft.medals[key];
    const palette=$('creator-palette');palette.replaceChildren();
    for(const shape of SHAPES){const label=el('label'),input=el('input');input.type='checkbox';input.value=shape;input.checked=draft.shapes.includes(shape);label.append(input,document.createTextNode(shape));palette.append(label);}
    const fields=$('creator-collections');fields.replaceChildren();
    for(const shape of draft.shapes){const row=el('div',undefined,'creator-collection'),label=el('label',shape),count=el('input'),exact=el('input');count.type='number';count.min=0;count.max=999;count.value=draft.collections?.find(g=>g.shape===shape)?.count??0;count.dataset.collection=shape;count.setAttribute('aria-label',shape+' count');exact.type='checkbox';exact.dataset.exact=shape;exact.checked=draft.collections?.find(g=>g.shape===shape)?.mode==='exact';exact.setAttribute('aria-label',shape+' exact count');label.append(count);const check=el('label');check.append(exact,document.createTextNode('Exact'));row.append(label,check);fields.append(row);}
    syncDraftControls();renderBrush();renderWater();renderBoard();
  }
  function changeWater(waterline){
    if(waterline===draft.waterline)return;
    try{
      const next=withWaterline(draft,waterline);
      previewGame(next,true);
      if(waterline===undefined&&hasBottomAuthoring(draft)&&!confirm('Removing water removes authored bottom refill prefixes and frost. Keep a recovery copy and continue?')){renderWater();return;}
      if(!protectDraft('Before water change')){renderWater();return;}
      draft=next;pending=null;changed();render();
      status(waterline===undefined?'Water disabled; top refills preserved.':'Waterline updated; existing active refills preserved.',true);
    }catch(e){renderWater();status(e.message);}
  }
  form.addEventListener('change',e=>{
    const t=e.target,key=t.id.replace('creator-','');
    if(key==='water'){changeWater(t.checked?Number($('creator-waterline').value):undefined);return;}
    if(key==='waterline'){changeWater(Number(t.value));return;}
    if(['title','seed','width','height'].includes(key)){
      const next=key==='title'?t.value:Number(t.value);if(key!=='title'&&(!Number.isInteger(next)||next<Number(t.min)||next>Number(t.max))){status('Invalid '+key+'.');render();return;}
      if(next===draft[key])return;
      if(key==='width'||key==='height'){
        if(!confirm('Changing dimensions resets the opening, terrain and refill prefixes. Keep the previous draft in recovery history and continue?')||!protectDraft('Before resize')){render();return;}
        draft.targets=[];for(const field of ['initialBoard','refillPrefixes','frostedRefills','delivery','protectedCells','frostedCells','warmCells','freeSwapCells','portal','portals','track','wishwell','waterline','pattern'])delete draft[field];pending=null;
      }
      if(key==='seed'&&!protectDraft('Before seed change')){render();return;}
      draft[key]=next;if(key==='title')persist();else changed();render();if(key==='seed'&&draft.initialBoard)status('Seed changed; painted opening kept.',true);return;
    }
    if(['gold','silver','bronze'].includes(key)){draft.medals[key]=Number(t.value);if(key==='gold'){changed();syncDraftControls();}else persist();return;}
    if(t.closest('#creator-palette')){
      const checked=[...$('creator-palette').querySelectorAll('input:checked')].map(i=>i.value);
      const shapes=[...draft.shapes.filter(shape=>checked.includes(shape)),...checked.filter(shape=>!draft.shapes.includes(shape))];
      if(shapes.length<3){status('Choose at least three shapes.');render();return;}
      if(hasWater(draft)&&shapes.includes('trapezoid')){status('Disable water before adding heavy trapezoids.');render();return;}
      if(same(shapes,draft.shapes))return;
      const incompatibleBoard=draft.initialBoard?.some(shape=>!shapes.includes(shape));
      const incompatiblePrefixes=draft.refillPrefixes?.some(prefix=>prefix.some(shape=>!shapes.includes(shape)));
      const removedCollections=draft.collections?.some(g=>!shapes.includes(g.shape))||draft.pattern?.some(g=>!shapes.includes(g.shape))||draft.wishwell?.wishes?.some(g=>!shapes.includes(g.shape));
      const removedBlockRule=draft.squareBlocks&&!shapes.includes('square');
      if((incompatibleBoard||incompatiblePrefixes||removedCollections||removedBlockRule)&&!confirm('This palette removes shapes used in the draft. Incompatible opening, refills or goals will be cleared. Continue with a recovery backup?')){render();return;}
      if(!protectDraft('Before palette change')){render();return;}
      draft.shapes=shapes;if(incompatibleBoard)delete draft.initialBoard;if(incompatiblePrefixes)delete draft.refillPrefixes;draft.collections=(draft.collections??[]).filter(g=>shapes.includes(g.shape));if(draft.pattern)draft.pattern=draft.pattern.filter(g=>shapes.includes(g.shape));if(draft.wishwell){draft.wishwell.wishes=draft.wishwell.wishes.filter(g=>shapes.includes(g.shape));if(!draft.wishwell.wishes.length)delete draft.wishwell;}if(!shapes.includes('square'))delete draft.squareBlocks;brush='layer';pending=null;changed();render();return;
    }
    if(t.closest('#creator-collections')){draft.collections=draft.shapes.map(shape=>({shape,count:Number([...$('creator-collections').querySelectorAll('[data-collection]')].find(i=>i.dataset.collection===shape).value),mode:[...$('creator-collections').querySelectorAll('[data-exact]')].find(i=>i.dataset.exact===shape).checked?'exact':'at-least'})).filter(g=>g.count>0);changed();syncDraftControls();}
  });
  function beginStroke(i,pointerId=null){
    if(stroke||!cellNodes[i])return false;
    if(draft.portal!==undefined){status('Resolve conflicting portal fields in advanced JSON first.');return false;}
    const hits=Number($('creator-hits').value);
    if(['layer','bubble'].includes(brush)&&(!Number.isInteger(hits)||hits<1||hits>99)){status('Enter 1–99 hits.');return false;}
    stroke={model:createBoardStroke(draft,board,brush,i,pending,hits),pointerId,last:i};
    renderCells();return true;
  }
  function visitCell(i){
    if(!stroke||i===stroke.last)return;
    const cells=stroke.last===null||pairBrush(brush)?[i]:traceCells(stroke.last,i,draft.width);
    for(const cell of cells)stroke.model.visit(cell);
    stroke.last=i;renderCells();
  }
  function finishStroke(cancel=false){
    if(!stroke)return;
    const {model,pointerId,last}=stroke;stroke=null; // releasecapture must not re-enter cancellation
    if(pointerId!==null&&root.hasPointerCapture(pointerId))root.releasePointerCapture(pointerId);
    if(!cancel){
      pending=model.pending;
      if(model.changed){
        const durable=history.remember(draft,'Before '+brush.replace('shape:','paint ')+' stroke');
        draft=model.draft;changed();syncDraftControls();
        if(!durable)status('Edited; recovery history is session-local.',true);
        else if(model.message)status(model.message,true);
        else if(matched(draft,draft.initialBoard??board).size)status('Opening contains a match. Paint a different shape before playtesting.');
        else status('Draft saved.',true);
      }else if(model.message)status(model.message,true);
    }else status('Stroke cancelled; draft unchanged.',true);
    renderCells();
    if(last!==null)cellNodes[last]?.cell.focus({preventScroll:true});
  }
  function pointCell(event){
    const element=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-creator-cell]');
    if(element&&root.contains(element))return Number(element.dataset.creatorCell);
    return null;
  }
  root.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    const i=pointCell(e);if(i===null||!beginStroke(i,e.pointerId))return;
    e.preventDefault();try{root.setPointerCapture(e.pointerId);}catch{}
  });
  root.addEventListener('pointermove',e=>{
    if(!stroke||stroke.pointerId!==e.pointerId)return;
    e.preventDefault();
    const events=e.getCoalescedEvents?.()??[];
    for(const point of events.length?[...events,e]:[e]){
      const i=pointCell(point);
      if(i!==null)visitCell(i);
      else {
        const rect=root.getBoundingClientRect();
        if(point.clientX<rect.left||point.clientX>rect.right||point.clientY<rect.top||point.clientY>rect.bottom)stroke.last=null;
      }
    }
  });
  // Window fallback covers a browser that refuses capture.
  window.addEventListener('pointerup',e=>{
    if(!stroke||stroke.pointerId!==e.pointerId)return;
    const i=pointCell(e);if(i!==null)visitCell(i);finishStroke();
  });
  window.addEventListener('pointercancel',e=>{if(stroke?.pointerId===e.pointerId)finishStroke(true);});
  root.addEventListener('lostpointercapture',e=>{if(stroke?.pointerId===e.pointerId)finishStroke(true);});
  root.addEventListener('keydown',e=>{if(e.key==='Escape'){if(stroke)finishStroke(true);pending=null;renderCells();}});
  function editRefill(refill){
    const {refillCol,refillIndex,refillSide}=refill.dataset;
    const next=toggleRefillFrost(draft,Number(refillCol),Number(refillIndex),refillSide);
    const durable=history.remember(draft,'Before refill frost');draft=next;changed();syncDraftControls();renderQueue();
    queue.querySelector('[data-refill-col="'+refillCol+'"][data-refill-index="'+refillIndex+'"][data-refill-side="'+refillSide+'"]')?.focus({preventScroll:true});
    status(durable?'Refill frost updated.':'Refill frost updated; recovery history is session-local.',true);
  }
  // Touch browsers can omit the compatibility click after recent
  // gestures. Commit a stationary pointer tap directly, without blocking
  // scroll or toggling a queue slot during a pan.
  queue.addEventListener('pointerdown',e=>{
    const button=e.target.closest('[data-refill-index]');
    if(button&&e.isPrimary&&e.button===0)refillTap={button,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  });
  queue.addEventListener('pointermove',e=>{
    if(refillTap?.id===e.pointerId&&Math.hypot(e.clientX-refillTap.x,e.clientY-refillTap.y)>10)refillTap.moved=true;
  });
  window.addEventListener('pointerup',e=>{
    if(refillTap?.id!==e.pointerId)return;
    const tap=refillTap;refillTap=null;
    const under=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-refill-index]');
    if(!tap.moved&&under===tap.button&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=10)editRefill(tap.button);
  });
  window.addEventListener('pointercancel',e=>{if(refillTap?.id===e.pointerId)refillTap=null;});
  form.addEventListener('click',e=>{
    const b=e.target.closest('[data-brush]');if(b){if(brush!==b.dataset.brush){pending=null;brush=b.dataset.brush;renderBrush(false);renderCells();}return;}
    const refill=e.target.closest('[data-refill-index]');
    if(refill){if(e.detail===0)editRefill(refill);return;}
    // Keyboard/assistive activation uses click without a pointer gesture.
    // Pointer clicks have already been handled, so cannot toggle twice.
    const button=e.target.closest('[data-creator-cell]');
    if(button&&e.detail===0&&!stroke&&beginStroke(Number(button.dataset.creatorCell)))finishStroke();
  });
  $('creator-regenerate').onclick=()=>{if(!draft.initialBoard){status('Already using the seeded opening.',true);return;}if(!confirm('Replace the painted opening with a generated one? A recovery backup will be saved.')||!protectDraft('Before restoring seeded opening'))return;delete draft.initialBoard;changed();render();status('Restored the seeded opening.',true);};
  $('creator-new').onclick=()=>{if(!confirm('Replace the current local draft? A recovery backup will be saved.')||!protectDraft('Before new draft'))return;draft=defaultDraft();pending=null;brush='layer';persist();render();status('New draft.',true);};
  $('creator-restore').onclick=()=>{const previous=history.restore(Number($('creator-history').value),draft,()=>confirm('Backup could not be saved across reloads. Restore anyway?'));if(previous){draft=previous;pending=null;brush='layer';persist();render();status('Previous draft restored.',true);}};
  $('creator-apply').onclick=()=>{try{
    const obj=JSON.parse(advanced.value);
    if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).some(k=>!acceptedAdvancedKeys.includes(k)))throw Error('Use only the listed advanced fields.');
    const normalized=canonicalPortals(obj),next=copy(draft);
    for(const key of acceptedAdvancedKeys)delete next[key];
    Object.assign(next,normalized);
    previewGame(next,true);
    if(!protectDraft('Before advanced rules'))return;
    draft=next;pending=null;changed();render();status('Advanced rules applied; playtest validates the full draft.',true);
  }catch(e){status(e.message);}};
  $('creator-export').onclick=()=>{try{const config=normalizeDraft(draft);json.value=JSON.stringify(config,null,2);json.focus();json.select();status('JSON ready to copy. '+(config.solution?'Winning key included.':'Draft has no winning key.'),true);}catch(e){status(e.message);}};
  $('creator-copy').onclick=async()=>{try{json.value=JSON.stringify(normalizeDraft(draft));await navigator.clipboard.writeText(json.value);status('Copied level JSON.',true);}catch(e){json.focus();json.select();status('Could not copy automatically. Use Export JSON and copy the selected text.');}};
  $('creator-import').onclick=()=>{try{const normalized=normalizeDraft(JSON.parse(json.value));if(!confirm('Replace the current draft with this import? A recovery backup will be saved.')||!protectDraft('Before import'))return;draft=normalized;pending=null;brush='layer';persist();render();status('Imported into local draft.',true);}catch(e){status(e.message);}};
  $('creator-play').onclick=()=>{try{const config=normalizeDraft(draft),g=createGame(config,{allowDraft:true});if(failed(g.start())||!g.legalSwaps(g.start()).length)throw Error('This opening is already impossible or has no legal moves.');onPlay(config);}catch(e){status(e.message);}};
  $('creator-back').onclick=onBack;
  return {show(){render();},getDraft(){return normalizeDraft(draft);},capture(config,path){draft=withWinningKey(config,path);persist();return copy(draft);}};
}
