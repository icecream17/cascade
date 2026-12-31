import {createGame,validateLevel,SHAPES,CLASSIC_SHAPES,failed,solved,matched,portalPairs} from './engine.js';
import {sourceCount} from './geometry.js';

const KEY='cascade:creator:v1';
const HISTORY_KEY='cascade:creator-history:v1';
const MAX_HISTORY=8;
const advancedKeys=['squareBlocks','waterline','track','portal','portals','wishwell','frostedRefills','refillPrefixes','pattern','requireFrostClear'];
const allowedKeys=['id','title','revision','width','height','seed','shapes','targets','protectedCells','frostedCells','warmCells','freeSwapCells','delivery','collections','medals','solution','initialBoard',...advancedKeys];
const copy=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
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
      const restored=copy(records[index].draft),next=copy(records);
      next[index]={reason:'Before restore',draft:copy(current)};
      if(!write(next)&&!onStorageFailure())return null;
      records=next;return restored;
    },
  };
}

export const defaultDraft=()=>({id:'custom-draft',title:'My puzzle',revision:1,width:5,height:5,seed:9,shapes:[...CLASSIC_SHAPES],targets:[{cell:0,hits:1},{cell:24,hits:1}],medals:{gold:12,silver:20,bronze:40}});
export function normalizeDraft(value){
  if (!value || typeof value!=='object' || Array.isArray(value)) throw Error('Expected a level object.');
  const config=Object.fromEntries(allowedKeys.filter(k=>Object.hasOwn(value,k)).map(k=>[k,copy(value[k])]));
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
  try{const raw=JSON.parse(storage?.getItem(KEY));if(plausibleDraft(raw))return {...defaultDraft(),...raw,id:'custom-draft',revision:1};}catch{}
  return defaultDraft();
}
export function saveDraft(storage,draft){
  try{storage?.setItem(KEY,JSON.stringify(draft));}catch{}
}
const $=id=>document.getElementById(id);
function el(tag,text,cls){
  const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;
}
const toggle=(a,i)=>a.includes(i)?a.filter(x=>x!==i):[...a,i];
export function createEditor(storage,onPlay,onBack){
  let draft=loadDraft(storage),brush='layer',board=[];
  const history=createDraftHistory(storage);
  const form=$('creator-form'), advanced=$('creator-advanced'), json=$('creator-json');
  let pendingCargo=null,pendingPortal=null;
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
  function previewGame(){
    return createGame({id:'preview',title:'Preview',revision:1,width:draft.width,height:draft.height,seed:draft.seed,shapes:draft.shapes,targets:[{cell:0,hits:1}],medals:{gold:1,silver:2,bronze:3},squareBlocks:draft.squareBlocks??false,waterline:draft.waterline,refillPrefixes:draft.refillPrefixes},{allowDraft:true});
  }
  function renderBoard(focus){
    const root=$('creator-board'),queue=$('creator-queue');
    root.replaceChildren();queue.replaceChildren();
    try{
      const vg=previewGame();board=draft.initialBoard??vg.start().board;
      if(board.length!==draft.width*draft.height)throw Error('Board dimensions changed. Regenerate the board.');
      root.style.setProperty('--columns',draft.width);
      root.style.minWidth=(draft.width*32)+'px';
      board.forEach((shape,i)=>{
        const cell=el('button',undefined,'cell');cell.type='button';cell.dataset.creatorCell=i;
        const piece=el('span',undefined,'shape');piece.dataset.kind=shape;cell.append(piece);
        const target=draft.targets?.find(x=>x.cell===i),marks=[];
        const goal=draft.pattern?.find(g=>g.cell===i);if(goal){cell.classList.add('pattern-cell');const badge=el('span',undefined,'pattern-badge'),icon=el('span',undefined,'shape');icon.dataset.kind=goal.shape;badge.append(icon);cell.append(badge);}
        if(target){cell.classList.add('target');if(target.mode==='nearby')cell.classList.add('nearby');marks.push((target.mode==='nearby'?'B':'L')+target.hits);}
        if(draft.protectedCells?.includes(i)){cell.classList.add('protected');marks.push('◇');}
        if(draft.frostedCells?.includes(i)){cell.classList.add('frosted');marks.push('❄');}
        if(draft.warmCells?.includes(i))marks.push('☼');
        if(draft.freeSwapCells?.includes(i))marks.push('↔');
        if(draft.delivery?.start===i||pendingCargo===i)marks.push('○');
        if(draft.delivery?.destination===i)marks.push('⚑');
        if(draft.track?.includes(i))marks.push(String(draft.track.indexOf(i)+1));
        const pairs=portalPairs(draft);
        for(const [n,pair] of pairs.entries()){if(pair.entry===i)marks.push('IN'+(n+1));if(pair.exit===i)marks.push('OUT'+(n+1));}
        if(pendingPortal===i)marks.push('IN'+(pairs.length+1)+'?');
        if(draft.wishwell?.cell===i)marks.push('✧');
        if(draft.waterline!==undefined&&Math.floor(i/draft.width)>=draft.waterline)cell.classList.add('underwater');
        const marker=el('small',marks.join(' '),'creator-mark');cell.append(marker);
        cell.setAttribute('aria-label','Row '+(Math.floor(i/draft.width)+1)+', column '+(i%draft.width+1)+', '+shape+', '+marks.join(' ')+(goal?', goal '+goal.shape:''));
        root.append(cell);
      });
      for(let n=0;n<sourceCount(draft);n++){
        const line=el('div',undefined,'creator-refill');line.append(el('b',(n<draft.width?'Top ':'Bottom ')+(n%draft.width+1)));
        for(let j=0;j<9;j++){const piece=el('span',undefined,'shape');piece.dataset.kind=vg.refillAt(n,j);piece.title=piece.dataset.kind;line.append(piece);}
        queue.append(line);
      }
      if(focus!==undefined) root.querySelector('[data-creator-cell="'+focus+'"]')?.focus({preventScroll:true});
      if(matched(draft,board).size)status('Opening contains a match. Paint a different shape before playtesting.');
    }catch(e){status(e.message);}
  }
  function renderBrush(){
    const paint=$('creator-paint');paint.replaceChildren();
    for(const shape of draft.shapes){const button=el('button',undefined,'creator-brush');button.type='button';button.dataset.brush='shape:'+shape;const icon=el('span',undefined,'shape');icon.dataset.kind=shape;button.append(icon,el('span',shape));paint.append(button);}
    for(const button of form.querySelectorAll('[data-brush]'))button.setAttribute('aria-pressed',String(button.dataset.brush===brush));
    $('creator-brush-label').textContent='Brush: '+brush.replace('shape:','paint ');
  }
  function render(){
    for(const key of ['title','width','height','seed'])$('creator-'+key).value=draft[key];
    for(const key of ['gold','silver','bronze'])$('creator-'+key).value=draft.medals[key];
    const palette=$('creator-palette');palette.replaceChildren();
    for(const shape of SHAPES){const label=el('label'),input=el('input');input.type='checkbox';input.value=shape;input.checked=draft.shapes.includes(shape);label.append(input,document.createTextNode(shape));palette.append(label);}
    const fields=$('creator-collections');fields.replaceChildren();
    for(const shape of draft.shapes){const row=el('div',undefined,'creator-collection'),label=el('label',shape),count=el('input'),exact=el('input');count.type='number';count.min=0;count.max=999;count.value=draft.collections?.find(g=>g.shape===shape)?.count??0;count.dataset.collection=shape;count.setAttribute('aria-label',shape+' count');exact.type='checkbox';exact.dataset.exact=shape;exact.checked=draft.collections?.find(g=>g.shape===shape)?.mode==='exact';exact.setAttribute('aria-label',shape+' exact count');label.append(count);const check=el('label');check.append(exact,document.createTextNode('Exact'));row.append(label,check);fields.append(row);}
    advanced.value=JSON.stringify(Object.fromEntries(advancedKeys.filter(k=>draft[k]!==undefined).map(k=>[k,draft[k]])),null,2);
    $('creator-key').textContent=draft.solution?'Saved key: '+draft.solution.length+' moves':'No solution key yet';
    renderBrush();renderBoard();renderHistory();
  }
  form.addEventListener('change',e=>{
    const t=e.target;const key=t.id.replace('creator-','');
    if(['title','seed','width','height'].includes(key)){
      const next=key==='title'?t.value:Number(t.value);if(key!=='title'&&(!Number.isInteger(next)||next<Number(t.min)||next>Number(t.max))){status('Invalid '+key+'.');render();return;}
      if(next===draft[key])return;
      if(key==='width'||key==='height'){
        if(!confirm('Changing dimensions resets the opening, terrain and refill prefixes. Keep the previous draft in recovery history and continue?')||!protectDraft('Before resize')){render();return;}
        draft.targets=[];for(const field of ['initialBoard','refillPrefixes','frostedRefills','delivery','protectedCells','frostedCells','warmCells','freeSwapCells','portal','portals','track','wishwell','waterline','pattern'])delete draft[field];pendingCargo=pendingPortal=null;
      }
      if(key==='seed'&&!protectDraft('Before seed change')){render();return;}
      // A painted opening and the visible refill prefixes are explicit data,
      // not generated by the seed; changing the seed changes the seeded tail.
      draft[key]=next;if(key==='title')persist();else changed();render();if(key==='seed'&&draft.initialBoard)status('Seed changed; painted opening kept.',true);return;
    }
    if(['gold','silver','bronze'].includes(key)){draft.medals[key]=Number(t.value);if(key==='gold')changed();else persist();return;}
    if(t.closest('#creator-palette')){
      const shapes=[...$('creator-palette').querySelectorAll('input:checked')].map(i=>i.value);
      if(shapes.length<3){status('Choose at least three shapes.');render();return;}
      if(JSON.stringify(shapes)===JSON.stringify(draft.shapes))return;
      const incompatibleBoard=draft.initialBoard?.some(shape=>!shapes.includes(shape));
      const incompatiblePrefixes=draft.refillPrefixes?.some(prefix=>prefix.some(shape=>!shapes.includes(shape)));
      const removedCollections=draft.collections?.some(g=>!shapes.includes(g.shape))||draft.pattern?.some(g=>!shapes.includes(g.shape));
      const removedBlockRule=draft.squareBlocks&&!shapes.includes('square');
      if((incompatibleBoard||incompatiblePrefixes||removedCollections||removedBlockRule)&&!confirm('This palette removes shapes used in the draft. Incompatible opening, refills or collection goals will be cleared. Continue with a recovery backup?')){render();return;}
      if(!protectDraft('Before palette change')){render();return;}
      draft.shapes=shapes;if(incompatibleBoard)delete draft.initialBoard;if(incompatiblePrefixes)delete draft.refillPrefixes;draft.collections=(draft.collections??[]).filter(g=>shapes.includes(g.shape));if(draft.pattern)draft.pattern=draft.pattern.filter(g=>shapes.includes(g.shape));if(!shapes.includes('square'))delete draft.squareBlocks;brush='layer';changed();render();return;
    }
    if(t.closest('#creator-collections')){draft.collections=draft.shapes.map(shape=>({shape,count:Number([...$('creator-collections').querySelectorAll('[data-collection]')].find(i=>i.dataset.collection===shape).value),mode:[...$('creator-collections').querySelectorAll('[data-exact]')].find(i=>i.dataset.exact===shape).checked?'exact':'at-least'})).filter(g=>g.count>0);changed();}
  });
  form.addEventListener('click',e=>{
    const b=e.target.closest('[data-brush]');if(b){if(brush!==b.dataset.brush){pendingPortal=null;pendingCargo=null;}brush=b.dataset.brush;renderBrush();renderBoard();return;}
    const button=e.target.closest('[data-creator-cell]');if(!button)return;
    const i=Number(button.dataset.creatorCell);
    if(brush.startsWith('shape:')){draft.initialBoard=[...board];draft.initialBoard[i]=brush.slice(6);}
    else if(['layer','bubble'].includes(brush)){const hits=Number($('creator-hits').value);if(!Number.isInteger(hits)||hits<1||hits>99){status('Enter 1–99 hits.');return;}const mode=brush==='bubble'?'nearby':'exact';draft.targets=(draft.targets??[]).filter(x=>x.cell!==i);draft.targets.push({cell:i,hits,mode});}
    else if(brush==='erase'){if(draft.pattern)draft.pattern=draft.pattern.filter(g=>g.cell!==i);draft.targets=(draft.targets??[]).filter(x=>x.cell!==i);for(const k of ['protectedCells','frostedCells','warmCells','freeSwapCells'])draft[k]=(draft[k]??[]).filter(v=>v!==i);if(draft.delivery&&[draft.delivery.start,draft.delivery.destination].includes(i))delete draft.delivery;if(portalPairs(draft).some(pair=>[pair.entry,pair.exit].includes(i))){const pairs=portalPairs(draft).filter(pair=>![pair.entry,pair.exit].includes(i));delete draft.portal;delete draft.portals;if(pairs.length)draft.portals=pairs;}pendingCargo=pendingPortal=null;}
    else if(brush==='cargo'){if(pendingCargo===null){pendingCargo=i;status('Select cargo destination.');}else if(pendingCargo!==i){draft.delivery={start:pendingCargo,destination:i};pendingCargo=null;}}
    else if(brush==='portal'){
      const pairs=portalPairs(draft);
      if(pairs.some(pair=>pair.entry===i||pair.exit===i)){status('Portal endpoints must be distinct. Erase a pair to replace it.');return;}
      if(pendingPortal===null){pendingPortal=i;renderBoard(i);status('Select exit for portal '+(pairs.length+1)+'.');return;}
      if(pendingPortal===i){pendingPortal=null;renderBoard(i);status('Portal placement cancelled.');return;}
      draft.portals=[...pairs,{entry:pendingPortal,exit:i}];delete draft.portal;pendingPortal=null;status('Portal '+draft.portals.length+' added. Select another entrance to add a pair.',true);
    }
    else {const k={protect:'protectedCells',frost:'frostedCells',warm:'warmCells',pad:'freeSwapCells'}[brush];if(k)draft[k]=toggle(draft[k]??[],i);}
    changed();render();$('creator-board').querySelector('[data-creator-cell="'+i+'"]')?.focus({preventScroll:true});
  });
  $('creator-regenerate').onclick=()=>{if(!draft.initialBoard){status('Already using the seeded opening.',true);return;}if(!confirm('Replace the painted opening with a generated one? A recovery backup will be saved.')||!protectDraft('Before restoring seeded opening'))return;delete draft.initialBoard;changed();render();status('Restored the seeded opening.',true);};
  $('creator-new').onclick=()=>{if(!confirm('Replace the current local draft? A recovery backup will be saved.')||!protectDraft('Before new draft'))return;draft=defaultDraft();pendingCargo=pendingPortal=null;brush='layer';persist();render();status('New draft.',true);};
  $('creator-restore').onclick=()=>{const previous=history.restore(Number($('creator-history').value),draft,()=>confirm('Backup could not be saved across reloads. Restore anyway?'));if(previous){draft=previous;pendingCargo=pendingPortal=null;brush='layer';persist();render();status('Previous draft restored.',true);}};
  $('creator-apply').onclick=()=>{try{const obj=JSON.parse(advanced.value);if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).some(k=>!advancedKeys.includes(k)))throw Error('Use only the listed advanced fields.');if(!protectDraft('Before advanced rules'))return;for(const key of advancedKeys)delete draft[key];Object.assign(draft,obj);pendingPortal=null;changed();render();status('Advanced rules applied; playtest validates the full draft.',true);}catch(e){status(e.message);}};
  $('creator-export').onclick=()=>{try{const config=normalizeDraft(draft);json.value=JSON.stringify(config,null,2);json.focus();json.select();status('JSON ready to copy. '+(config.solution?'Winning key included.':'Draft has no winning key.'),true);}catch(e){status(e.message);}};
  $('creator-copy').onclick=async()=>{try{json.value=JSON.stringify(normalizeDraft(draft),null,2);await navigator.clipboard.writeText(json.value);status('Copied level JSON.',true);}catch(e){json.focus();json.select();status('Could not copy automatically. Use Export JSON and copy the selected text.');}};
  $('creator-import').onclick=()=>{try{const normalized=normalizeDraft(JSON.parse(json.value));if(!confirm('Replace the current draft with this import? A recovery backup will be saved.')||!protectDraft('Before import'))return;draft=normalized;pendingCargo=pendingPortal=null;brush='layer';persist();render();status('Imported into local draft.',true);}catch(e){status(e.message);}};
  $('creator-play').onclick=()=>{try{const config=normalizeDraft(draft),g=createGame(config,{allowDraft:true});if(failed(g.start())||!g.legalSwaps(g.start()).length)throw Error('This opening is already impossible or has no legal moves.');onPlay(config);}catch(e){status(e.message);}};
  $('creator-back').onclick=onBack;
  return {show(){render();}, getDraft(){return normalizeDraft(draft);},capture(config,path){draft=withWinningKey(config,path);persist();return copy(draft);}};
}
