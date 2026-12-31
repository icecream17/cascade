import {UNRESOLVED_PREVIEW,createGame, validateLevel, adjacent, solved, failed, medalFor, frostExposed, cargoCannotRise, collectionClearsAtLeastThree, portalPairs} from './engine.js';
import {ALL_LEVELS,selectionKey,catalogGroups,catalogRoute,mechanicTags,neighborsOf} from './catalog.js';
import {createEditor} from './creator.js';
import {createProgress} from './progress.js';
import {createSettings} from './settings.js';
import {playReplayBatch} from './replay-motion.js';
import {hasWater,isUnderwater,refillSource,settlingTracks} from './geometry.js';

const $ = id => document.getElementById(id);
const MEDALS = ['bronze','silver','gold'];
const capitalize = str => str[0].toUpperCase() + str.slice(1);
const PREVIEW = 9;
let storage;
try { storage = window.localStorage; } catch {}
const progress = createProgress(storage, ALL_LEVELS);
const settings = createSettings(storage);

const ids = new Set();
for (const config of ALL_LEVELS) {
  validateLevel(config);
  if (ids.has(selectionKey(config))) throw new Error('Duplicate level key: ' + selectionKey(config));
  ids.add(selectionKey(config));
}

let level, game, state, cells, upcoming, targetByCell, protectedSet, collectionNodes, trackDest, freeSwapSet, wellNodes;
let selected = -1, busy = false, dead = false, turn = 0;
let customPlay=false, customConfig=null, playedPath=[];
let replay = null, activeMotion = null;
const REPLAY_CUE = 1000, REPLAY_PHASE = 550;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function labelCell(i) {
  return 'R' + (Math.floor(i / level.width)+1) + 'C' + (i % level.width+1);
}
function trackDirection(from,to) {
  const delta = to-from;
  return delta===1 ? ['→','right'] : delta===-1 ? ['←','left'] :
    delta===level.width ? ['↓','down'] : ['↑','up'];
}
const moveLabel = count => count + (count === 1 ? ' move' : ' moves');
function bestLabel(config) {
  const best = progress.best(config);
  return best === null ? 'Not cleared' : capitalize(medalFor(config,best)) + ' · ' + moveLabel(best);
}
function renderBest() {
  $('best').textContent = customPlay ? 'Playtest only · campaign medals unchanged' : 'Personal best: ' + bestLabel(level);
}
function groupSummary(group) {
  const cleared=group.levels.filter(config=>progress.best(config)!==null).length;
  const gold=group.levels.filter(config=>medalFor(config,progress.best(config))==='gold').length;
  return {cleared,gold,total:group.levels.length,text:cleared+' / '+group.levels.length+' cleared · '+gold+' gold'};
}
function openScreen(path) {
  const hash=path ? '#'+path : '';
  if(window.location.hash===hash) renderRoute();
  else window.location.hash=hash;
}
const levelHref = config => '#level='+encodeURIComponent(selectionKey(config));
function chapterOverview(group) {
  const section=element('section','chapter-overview');
  section.dataset.group=group.id;
  const header=element('div','chapter-overview-header');
  const title=element('h3',null,group.title);
  const summary=element('span','chapter-progress',groupSummary(group).text);
  const info=element('div','chapter-copy');
  info.append(title,summary);
  const details=element('a','chapter-details','Details ›');
  details.href='#'+group.id;
  details.setAttribute('aria-label',group.title+' details and mechanics');
  header.append(info,details);
  const grid=element('div','chapter-levels');
  for(const [index,config] of group.levels.entries()) {
    const card=element('a','level-tile');
    const best=progress.best(config),medal=medalFor(config,best);
    card.href=levelHref(config);
    card.dataset.level=selectionKey(config);
    card.dataset.medal=medal??'none';
    if(config===level) card.setAttribute('aria-current','true');
    card.setAttribute('aria-label',capitalize(config.title)+', '+bestLabel(config));
    card.title=capitalize(config.title)+' · '+mechanicTags(config).join(' · ')+' · '+bestLabel(config);
    card.append(element('strong',null,String(group.start+index)),element('span','tile-medal',medal?capitalize(medal):'–'));
    grid.append(card);
  }
  section.append(header,grid);
  return section;
}
function chapterCard(group) {
  const button=element('button','chapter-card');
  button.type='button';
  button.dataset.group=group.id;
  const {cleared,total,text}=groupSummary(group);
  const kind=group.id==='test'?'Test':group.id==='archive'?'Archive':null;
  const number=element('span','chapter-number',kind??group.id.slice(8));
  number.setAttribute('aria-hidden','true');
  const copy=element('div','chapter-copy');
  copy.append(element('strong',null,group.title),element('span','chapter-description',group.note??(group.start===group.end?'Level '+group.start:'Levels '+group.start+'–'+group.end)));
  const meter=element('span','chapter-meter');
  meter.setAttribute('aria-hidden','true');
  const fill=element('span');fill.style.width=(total?cleared/total*100:0)+'%';meter.append(fill);
  copy.append(meter,element('span','chapter-progress',text));
  const chevron=element('span','chapter-chevron','›');chevron.setAttribute('aria-hidden','true');
  button.append(number,copy,chevron);
  button.addEventListener('click',()=>openScreen(group.id));
  return button;
}
function renderCatalog(group) {
  const root=$('catalog-content');
  if(!group){
    const heading=element('h2','catalog-heading','Chapters');
    heading.tabIndex=-1;
    const groups=catalogGroups();
    const grid=element('div','chapter-overviews');
    grid.append(...groups.filter(g=>g.start!==undefined).map(chapterOverview));
    const labHeading=element('h2','catalog-lab-heading','Extra puzzles');
    const extras=element('div','chapter-grid extra-chapters');
    extras.append(...groups.filter(g=>g.start===undefined).map(chapterCard));
    const creatorCard=element('button','chapter-card creator-card');creatorCard.type='button';
    const creatorNumber=element('span','chapter-number','✎');creatorNumber.setAttribute('aria-hidden','true');
    const creatorCopy=element('div','chapter-copy');creatorCopy.append(element('strong',null,'Level creator'),element('span','chapter-description','Design and play your own levels'));
    const creatorChevron=element('span','chapter-chevron','›');creatorChevron.setAttribute('aria-hidden','true');
    creatorCard.append(creatorNumber,creatorCopy,creatorChevron);
    creatorCard.addEventListener('click',()=>openScreen('creator'));extras.append(creatorCard);
    root.replaceChildren(heading,grid,labHeading,extras);
    return heading;
  }
  const back=element('button','catalog-back','← Chapters');
  back.type='button';back.addEventListener('click',()=>openScreen(''));
  const title=element('h2','catalog-heading',group.title);title.tabIndex=-1;
  const summary=element('p','catalog-summary',groupSummary(group).text);
  const intro=element('div','catalog-group-intro');intro.append(title,summary);
  const grid=element('div','catalog-grid');
  for(const config of group.levels){
    const card=element('button','level-card');card.type='button';
    card.dataset.level=selectionKey(config);
    const best=progress.best(config),medal=medalFor(config,best);
    card.dataset.medal=medal??'none';
    if(config===level)card.setAttribute('aria-current','true');
    if(group.id==='test')card.append(element('span','card-origin',config.diagnostic?'Diagnostic test':'Alternative for level '+config.proposedFor));
    card.append(element('strong',null,capitalize(config.title)),element('span','card-tags',mechanicTags(config).join(' · ')),
      element('span','card-best',bestLabel(config)));
    card.addEventListener('click',()=>openScreen('level='+encodeURIComponent(selectionKey(config))));
    grid.append(card);
  }
  const contents=[back,intro];
  if(group.note)contents.push(element('p','catalog-note',group.note));
  if(group.levels.length)contents.push(grid);
  else contents.push(element('p','catalog-note','No puzzles here yet.'));
  root.replaceChildren(...contents);
  return title;
}
function renderRoute(initial=false) {
  closeSettings();
  if($('solution-confirm').open)$('solution-confirm').close();
  const route=catalogRoute(location.hash);
  const path=location.hash.slice(1);
  $('creator-screen').hidden=true;
  if(path==='creator'||path==='creator-play'){
    if(level&&busy)reset();
    $('level-catalog').hidden=true;
    if(path==='creator-play'){
      try{customConfig=customConfig??editor.getDraft();$('game-screen').hidden=false;selectLevel(customConfig);document.title='Cascade — Playtest';}
      catch{openScreen('creator');return;}
    }else{
      customConfig=null; $('game-screen').hidden=true; $('creator-screen').hidden=false; editor.show();document.title='Cascade — Level creator';
    }
    window.scrollTo(0,0);return;
  }
  if(route.level){
    $('level-catalog').hidden=true;
    $('game-screen').hidden=false;
    if(route.level!==level||customPlay)selectLevel(selectionKey(route.level));
    if(!initial)$('level-title').focus({preventScroll:true});
    document.title='Cascade — '+level.title;
  } else {
    // Leaving a live animation/replay cancels it. A completed ordinary
    // board stays intact if the player opens its card again in this visit.
    if(level&&busy)reset();
    $('game-screen').hidden=true;
    $('level-catalog').hidden=false;
    const heading=renderCatalog(route.group);
    if(!initial)heading.focus({preventScroll:true});
    document.title=route.group?'Cascade — '+route.group.title:'Cascade — Chapters';
  }
  window.scrollTo(0,0);
}
function renderLevelNav() {
  const adjacent=customPlay?{previous:null,next:null}:neighborsOf(level);
  for(const nav of [$('level-nav-top'),$('level-nav-end')]){
    nav.hidden=!adjacent.previous&&!adjacent.next;
    for(const link of nav.querySelectorAll('[data-step]')){
      const target=adjacent[link.dataset.step],previous=link.dataset.step==='previous';
      const direction=previous?'Previous':'Next';
      if(!target){
        link.hidden=true;
        link.removeAttribute('href');
        continue;
      }
      link.hidden=false;
      link.href=levelHref(target);
      link.setAttribute('aria-label',direction+': '+capitalize(target.title));
      link.title=direction+': '+capitalize(target.title);
      if(nav.id==='level-nav-end')link.textContent=(previous?'‹ ':'')+capitalize(target.title)+(previous?'':' ›');
    }
  }
}
function renderMedals() {
  const best = progress.best(level);
  $('medals').replaceChildren(...MEDALS.map(medal => {
    const card = element('div','medal');
    card.dataset.medal = medal;
    card.dataset.earned = String(best !== null && best <= level.medals[medal]);
    card.append(element('b',null,capitalize(medal)),element('span',null,'≤ ' + moveLabel(level.medals[medal])));
    return card;
  }));
}
const hasFrost = config => Boolean(config.frostedCells?.length || config.frostedRefills?.length);
const mixedCollections = config => (config.collections ?? []).some(goal=>goal.mode==='exact') &&
  (config.collections ?? []).some(goal=>goal.mode!=='exact');
function makeCollectionGoals() {
  const goals = level.collections ?? [];
  collectionNodes = goals.map(({shape,mode}) => {
    const item = element('span','collection-goal');
    item.dataset.exact = String(mode === 'exact');
    const icon = element('span','shape goal-icon');
    icon.dataset.kind = shape;
    icon.setAttribute('aria-hidden','true');
    const label = element('span');
    item.append(icon,label);
    return {item,label};
  });
  $('collection-goals').replaceChildren(...collectionNodes.map(goal => goal.item));
  $('collection-goals').hidden = !collectionNodes.length;
  $('collection-goals').dataset.multiple = String(collectionNodes.length > 1);
  $('collection-goals').dataset.mixed = String(mixedCollections(level));
}
function makeWellGoals() {
  const wishes = level.wishwell?.wishes ?? [];
  wellNodes = wishes.map(({shape})=>{
    const item=element('span','well-goal'),icon=element('span','shape goal-icon'),label=element('span');
    icon.dataset.kind=shape;
    icon.setAttribute('aria-hidden','true');
    item.append(icon,label);
    return {item,label};
  });
  const panel=$('well-goals');
  panel.replaceChildren(...(wellNodes.length ? [element('span','well-label','Wishes:'),...wellNodes.map(n=>n.item)] : []));
  panel.hidden=!wellNodes.length;
}
function makeBoard() {
  document.querySelector('main').dataset.tall = String(level.height > level.width + 1);
  document.querySelector('main').dataset.water = String(hasWater(level));
  $('board').style.setProperty('--columns',level.width);
  $('queues').style.setProperty('--columns',level.width);
  $('bottom-queues').style.setProperty('--columns',level.width);
  $('board').setAttribute('aria-label',level.width + ' by ' + level.height + ' puzzle board');
  cells = Array.from({length:level.width * level.height}, (_,i) => {
    const button = element('button','cell');
    button.type = 'button';
    button.dataset.cell = i;
    if(isUnderwater(level,i)){
      button.classList.add('underwater');
      if(Math.floor(i/level.width)===level.waterline)button.classList.add('water-surface');
    }
    const shape = element('span','shape'), count = element('span','target-count');
    count.setAttribute('aria-hidden','true');
    button.append(shape,count);
    if (trackDest.has(i)) {
      button.classList.add('track');
      const badge = element('span','track-badge',trackDirection(i,trackDest.get(i))[0]);
      badge.setAttribute('aria-hidden','true');
      button.append(badge);
    }
    if (freeSwapSet.has(i)) {
      button.classList.add('swap-pad');
      const badge=element('span','swap-pad-badge','↔');
      badge.setAttribute('aria-hidden','true');
      button.append(badge);
    }
    const pairs=portalPairs(level), pairIndex=pairs.findIndex(pair=>pair.entry===i||pair.exit===i);
    if (pairIndex>=0) {
      const entry=pairs[pairIndex].entry===i;
      button.classList.add('portal',entry?'portal-entry':'portal-exit');
      const badge=element('span','portal-badge',(entry?'IN':'OUT')+(pairs.length>1?pairIndex+1:''));
      badge.setAttribute('aria-hidden','true');
      button.append(badge);
    }
    if (level.wishwell?.cell === i) {
      button.classList.add('wishwell');
      const ring=element('span','well-ring'),badge=element('span','well-badge','✧');
      ring.setAttribute('aria-hidden','true');badge.setAttribute('aria-hidden','true');
      button.append(ring,badge);
    }
    if (level.warmCells?.includes(i)) {
      button.classList.add('warm-cell');
      const badge=element('span','warm-badge','☼');
      badge.setAttribute('aria-hidden','true');button.append(badge);
    }
    if (level.delivery?.destination === i) {
      const flag = element('span','destination-flag','⚑');
      flag.setAttribute('aria-hidden','true');
      button.append(flag);
    }
    const goal = level.pattern?.find(g=>g.cell===i);
    const patternBadge = goal ? element('span','pattern-badge') : null;
    if (patternBadge) {
      button.classList.add('pattern-cell');
      const desired = element('span','shape');
      desired.dataset.kind=goal.shape;
      patternBadge.setAttribute('aria-hidden','true');
      patternBadge.append(desired);
      button.append(patternBadge);
    }
    const frostBadge = hasFrost(level) ? element('span','frost-badge') : null;
    if (frostBadge) {
      frostBadge.setAttribute('aria-hidden','true');
      button.append(frostBadge);
    }
    return {button,shape,count,frostBadge,goal};
  });
  $('board').replaceChildren(...cells.map(cell => cell.button));
  upcoming = [];
  // Both edges use the same queue rendering. Physical stream id (rather
  // than visual column alone) identifies its consumption counter.
  function makeQueues(side, container) {
    const columns = [];
    for(let col=0;col<level.width;col++){
      const source=refillSource(level,col,side),column=element('div','queue');
      column.setAttribute('aria-label','Column '+(col+1)+' '+(side==='bottom'?'water refill queue, nearest first':'refill queue, furthest first'));
      columns.push(column);
      const tiles=Array.from({length:PREVIEW},()=>{
        const shape=element('span','shape');
        if(!level.frostedRefills?.length){column.append(shape);return {shape};}
        // A wrapper avoids clipping a snowflake on nonrectangular shapes.
        const slot=element('span','queue-slot'),badge=element('span','queue-frost-badge','❅');
        badge.setAttribute('aria-hidden','true');
        slot.append(shape,badge);column.append(slot);
        return {shape,slot,badge};
      });
      upcoming.push({source,side,tiles});
    }
    container.replaceChildren(...columns);
  }
  makeQueues('top',$('queues'));
  const water=hasWater(level);
  $('top-queue-caption').textContent=(water?'Air refills':'Refills')+' ↓ Next shape nearest the board (9 shown).';
  $('bottom-refills').hidden=!water;
  if(water)makeQueues('bottom',$('bottom-queues'));
  else $('bottom-queues').replaceChildren();
}

function draw(view = state, hits = new Set(), targetHits = new Set(), impactSources = new Set()) {
  const ended = solved(state) || failed(state) || state.moves >= level.medals.bronze || dead;
  const layered = level.targets.some(target => target.hits > 1);
  const frost = view.frostedCells ? new Set(view.frostedCells) : undefined;
  cells.forEach(({button,shape,count,frostBadge,goal},i) => {
    const remaining = view.remaining[i];
    const nearby = remaining > 0 && targetByCell.get(i)?.mode === 'nearby';
    const protectedCell = protectedSet.has(i);
    const breached = view.breachedCells?.includes(i);
    const cargo = view.delivery?.cell === i;
    const destination = view.delivery?.destination === i;
    const frosted = frost?.has(i) ?? false;
    const trapped = frosted && !frostExposed(level,frost,i);
    if (frostBadge) {
      frostBadge.hidden = !frosted;
      frostBadge.textContent = trapped ? '❅×' : '❅';
    }
    shape.dataset.kind = view.board[i];
    button.classList.toggle('pattern-correct',Boolean(goal && view.board[i]===goal.shape));
    count.hidden = remaining === 0 && !protectedCell;
    count.textContent = protectedCell ? (breached ? '!' : '◆') : nearby
      ? (remaining > 1 ? String(remaining) + '+' : '+')
      : (layered && remaining ? String(remaining) : '');
    button.classList.toggle('target',remaining > 0);
    button.classList.toggle('cargo',cargo);
    button.classList.toggle('frosted',frosted);
    button.classList.toggle('frost-trapped',trapped);
    button.classList.toggle('destination',destination);
    button.classList.toggle('protected',protectedCell);
    button.classList.toggle('breached',Boolean(breached));
    button.classList.toggle('layered',remaining > 1);
    button.classList.toggle('nearby',nearby);
    button.classList.toggle('target-hit',targetHits.has(i));
    button.classList.toggle('flash',hits.has(i));
    button.classList.toggle('impact-source',impactSources.has(i));
    button.classList.toggle('impact-hit',impactSources.size > 0 && hits.has(i));
    const replaySwap = replay?.pair?.includes(i) ?? false;
    button.classList.toggle('replay-swap',replaySwap);
    button.setAttribute('aria-label','Row '+(Math.floor(i / level.width)+1)+', column '+(i % level.width+1)+': '+view.board[i]+
      (remaining ? ', '+remaining+' '+(nearby ? (remaining === 1 ? 'bubble' : 'bubbles') : (remaining === 1 ? 'layer' : 'layers'))+' left' : '')+
      (protectedCell ? (breached ? ', protection broken' : ', protected tile') : '')+
      (trackDest.has(i) ? ', track moves '+trackDirection(i,trackDest.get(i))[1] : '')+
      (freeSwapSet.has(i) ? ', swap pad: match not required' : '')+
      portalPairs(level).map((pair,n)=>pair.entry===i?', portal '+(n+1)+' entrance: clearing it activates the pair':pair.exit===i?', portal '+(n+1)+' exit':'').join('')+
      (level.wishwell?.cell === i ? ', Wishwell: eats one piece per move' : '')+
      (level.warmCells?.includes(i) ? ', warm tile: thaws a piece resting here after a move' : '')+
      (hasWater(level) ? isUnderwater(level,i) ? ', underwater: floats up' : ', air: falls down' : '')+
      (goal ? ', pattern goal: '+goal.shape+(goal.shape===view.board[i]?', correct':', incorrect') : '')+(cargo ? ', cargo piece' : '')+(destination ? ', delivery destination' : '')+(replaySwap ? ', solution swap' : '')+(frosted ? (trapped ? ', frost: trapped' : ', frost: exposed') : ''));
    button.setAttribute('aria-pressed',String(i === selected));
    button.setAttribute('aria-disabled',String(busy || ended));
  });
  upcoming.forEach(({source,side,tiles}) => tiles.forEach(({shape:tile,slot,badge},k) => {
    // The first piece to enter is visibly closest to the board, at the
    // bottom of the top preview or the top of the bottom preview.
    const offset = side==='bottom'?k:PREVIEW-1-k;
    const index=view.used[source]+offset;
    const shape = game.refillAt(source,index);
    const coated=game.refillFrostAt(source,index);
    const label = (offset === 0 ? 'Next' : 'Refill '+(offset+1)) + ': ' + shape + (coated ? ', frost-coated' : '');
    if(slot){slot.classList.toggle('queue-frosted',coated);badge.hidden=!coated;}
    tile.dataset.kind = shape;
    tile.dataset.offset = offset;
    tile.title = label;
    tile.setAttribute('aria-label',label);
  }));
  $('moves').textContent = 'Moves: ' + view.moves + '/' + level.medals.bronze;
  for (const [id,label,nearby] of [['cleared','Layers',false],['bubbles','Bubbles',true]]) {
    const targets = level.targets.filter(t => (t.mode === 'nearby') === nearby);
    const total = targets.reduce((sum,t)=>sum+t.hits,0);
    const left = targets.reduce((sum,t)=>sum+view.remaining[t.cell],0);
    $(id).hidden = !total;
    $(id).textContent = label + ': ' + (total-left) + '/' + total;
  }
  $('pattern-status').hidden = view.patternRemaining===undefined;
  if(view.patternRemaining!==undefined) $('pattern-status').textContent='Pattern: '+(level.pattern.length-view.patternRemaining)+'/'+level.pattern.length;
  $('frost-status').hidden = !view.frostedCells || view.frostOptional;
  if (view.frostedCells && !view.frostOptional) {
    const total=(level.frostedCells?.length??0)+(level.frostedRefills?.length??0);
    const pending=view.pendingFrost??0;
    $('frost-status').textContent='Frost: '+(total-view.frostedCells.length-pending)+'/'+total+
      (level.frostedRefills?.length?' · '+pending+' queued':'');
  }
  else $('frost-status').textContent = '';
  $('delivery-status').hidden = !view.delivery;
  if (view.delivery) {
    const {cell,destination,pastGoal} = view.delivery;
    $('delivery-status').textContent = 'Cargo: ' + (cell === null ? 'lost' : pastGoal ? 'past flag' : cell === destination ? 'at flag' : 'en route');
    $('delivery-status').dataset.state = cell === null || pastGoal ? 'lost' : cell === destination ? 'arrived' : 'moving';
  } else {
    $('delivery-status').textContent = '';
    delete $('delivery-status').dataset.state;
  }
  $('protected-left').hidden = !protectedSet.size;
  const intact = protectedSet.size - (view.breachedCells?.length ?? 0);
  $('protected-left').textContent = 'Intact: ' + intact + '/' + protectedSet.size;
  $('protected-left').classList.toggle('breached',intact < protectedSet.size);
  wellNodes.forEach(({item,label},i)=>{
    const wish=level.wishwell.wishes[i],remaining=view.wellRemaining[i];
    label.textContent=(wish.count-remaining)+'/'+wish.count;
    item.dataset.status=remaining===0?'fulfilled':'pending';
    item.setAttribute('aria-label',capitalize(wish.shape)+': '+label.textContent+' offered');
  });
  collectionNodes.forEach(({item,label},i) => {
    const goal = level.collections[i], remaining = view.collectionRemaining[i];
    const mixed = mixedCollections(level);
    label.textContent = capitalize(goal.shape) + 's: ' + (goal.count-remaining) + '/' + goal.count + (mixed && goal.mode !== 'exact' ? '+' : '');
    const impossible = view.impossibleCollections?.includes(i);
    item.dataset.status = remaining < 0 ? 'overshot' : impossible ? 'impossible' : remaining === 0 ? 'fulfilled' : 'pending';
    if (goal.mode === 'exact') {
      item.setAttribute('aria-label',label.textContent +
        (remaining < 0 ? ', too many' : impossible ? ', impossible to clear only '+remaining+' more' : remaining === 0 ? ', exact goal reached' : ', exact goal'));
    }
  });
}
const say = text => { $('status').textContent = text; };
function failureMessage() {
  if (state.unresolvedCascade) return 'Cascade '+UNRESOLVED_PREVIEW+' / ? · Did not settle within '+state.unresolvedCascade+' waves. Reset to try again.';
  const goals = level.collections ?? [];
  const over = goals.filter((_,i) => state.collectionRemaining[i] < 0).map(goal => goal.shape + 's');
  const reasons = [];
  if (state.delivery?.cell === null) reasons.push('The cargo was cleared');
  if (state.delivery?.pastGoal) reasons.push('The cargo fell below the flag and cannot climb back up');
  if (state.breachedCells?.length) reasons.push('A protected tile was cleared');
  if (over.length) reasons.push('Too many ' + over.join(' and '));
  if (state.impossibleCollections?.length) {
    const rest = state.impossibleCollections.map(i => {
      const count = state.collectionRemaining[i];
      return count+' '+goals[i].shape+(count===1?'':'s');
    });
    reasons.push('Only '+rest.join(' and ')+' left to collect, but a match clears at least 3 of a shape');
  }
  return reasons.join('. ') + '. Reset to try again.';
}
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = () => delay(reducedMotion() ? 0 : settings.duration(180));
function renderReplayControls() {
  $('game-screen').dataset.replay=String(Boolean(replay));
  $('play-solution').hidden = Boolean(replay)||!level?.solution;
  $('solution-note').hidden = !level?.solution;
  $('creator-save-key').hidden = !(customPlay && !replay && state && solved(state) && playedPath.length===state.moves);
  $('play-solution').disabled = busy;
  $('replay-pause').hidden = !replay;
  $('replay-stop').hidden = !replay;
  $('replay-pause').textContent = replay?.paused ? 'Resume' : 'Pause';
}
// Reduced motion keeps static states visible long enough to understand
// the solution. A normal replay instead advances on animation completion.
async function replayWait(token,ms) {
  let remaining = settings.duration(ms,true);
  while (token === turn && replay && (remaining > 0 || replay.paused)) {
    const slice = remaining > 0 ? Math.min(50,remaining) : 50;
    await delay(slice);
    if (token !== turn || !replay) return false;
    if (!replay.paused) remaining = Math.max(0,remaining-slice);
  }
  return token === turn && Boolean(replay);
}
function replayUsesMotion(replayMode = true) {
  return !reducedMotion() && settings.duration(100,replayMode)>0 && typeof Element.prototype.animate === 'function';
}
function pieceAt(view,cell) {
  const frost = view.frostedCells ? new Set(view.frostedCells) : undefined;
  const frosted = frost?.has(cell) ?? false;
  return {shape:view.board[cell],cargo:view.delivery?.cell === cell,
    frost:frosted,trapped:frosted && !frostExposed(level,frost,cell)};
}
async function replayMotion(token, options, replayMode = true) {
  const batch = playReplayBatch({board:$('board'),cells,width:level.width,entries:[],...options,duration:settings.duration(options.duration,replayMode)});
  activeMotion = batch;
  batch.setPaused(Boolean(replay?.paused));
  await batch.finished;
  batch.dispose();
  if (activeMotion === batch) activeMotion = null;
  return token === turn && (!replayMode || Boolean(replay));
}
async function animateSwapPieces(result, pair, token, replayMode) {
  const [i,j] = pair;
  // Matching swaps have a first wave. Nonmatching pad swaps have an
  // explicit post-swap snapshot instead, including cargo/frost identities.
  draw(result.swapState ?? result.waves[0].before);
  return replayMotion(token,{kind:'swap',duration:replayMode ? 420 : 200,hidden:pair,entries:[
    {from:i,to:j,...pieceAt(state,i)},
    {from:j,to:i,...pieceAt(state,j)}
  ]},replayMode);
}
async function animateReplaySwap(result, pair, token) {
  if (!replayUsesMotion()) {
    if (!await replayWait(token,REPLAY_CUE)) return false;
    if (result.swapState) {
      draw(result.swapState);
      return replayWait(token,REPLAY_PHASE);
    }
    return true;
  }
  if (!await replayMotion(token,{cue:pair,duration:420})) return false;
  return animateSwapPieces(result,pair,token,true);
}
async function animateReplayWave(wave, token, replayMode = true) {
  if (!replayUsesMotion(replayMode)) {
    const wait=replayMode?()=>replayWait(token,REPLAY_PHASE):async()=>{await pause();return token===turn;};
    if (!await wait()) return false;
    draw(wave.after);
    return wait();
  }
  const cleared = [...wave.hits].map(to => ({to,...pieceAt(wave.before,to)}));
  const impacts = [...(wave.impactSources ?? [])].map(to => ({to,impact:true,...pieceAt(wave.before,to)}));
  const entries = [...cleared,...impacts];
  if (!await replayMotion(token,{kind:wave.kind === 'well' ? 'well' : 'clear',duration:wave.kind === 'well' ? 420 : wave.kind === 'impact' ? 440 : 330,
    entries,hidden:entries.map(({to})=>to)},replayMode)) return false;

  // Survivors fall by column, retaining their identity and badges; newly
  // generated pieces enter from above. We animate against the settled
  // snapshot, so the queue and cleared-target counters update together.
  const tracks = settlingTracks(level,wave.hits)
    .filter(track => track.from !== track.to);
  draw(wave.after);
  const entriesFalling = tracks.map(track => ({...track,
    ...pieceAt(track.from === null ? wave.after : wave.before,track.from ?? track.to)}));
  const maxDrop = Math.max(...tracks.map(({to,fromRow})=>Math.abs(Math.floor(to/level.width)-fromRow)));
  return replayMotion(token,{kind:'settle',duration:Math.min(680,300+maxDrop*65),
    entries:entriesFalling,hidden:tracks.map(({to})=>to)},replayMode);
}
// Tracks and portals transport identities rather than falling.
async function animateTransport(wave,token,replayMode) {
  if (!replayUsesMotion(replayMode)) {
    const wait = replayMode ? ()=>replayWait(token,REPLAY_PHASE) :
      async ()=>{await delay(settings.duration(280));return token===turn;};
    if (!await wait()) return false;
    draw(wave.after);
    return wait();
  }
  draw(wave.after);
  return replayMotion(token,{kind:wave.kind,duration:wave.kind==='portal'?640:480,
    entries:wave.shifts.map(shift=>({...shift,...pieceAt(wave.before,shift.from)})),
    hidden:wave.shifts.map(({to})=>to)},replayMode);
}
// One authoritative renderer for hand-play and demonstration. Reset, stop,
// or a level switch invalidates the token; no stale animation may draw.
async function animateWaves(result,token,replayMode = false) {
  let cascade = 0;
  for (const wave of result.waves) {
    const prefix = replayMode ? 'Solution move '+replay.move+'/'+replay.total+' · ' : '';
    if (wave.kind === 'thaw') {
      say(prefix+'Warmth melts the frost.');
      draw(wave.before);
      if (replayUsesMotion(replayMode)) {
        if (!await replayMotion(token,{kind:'thaw',duration:600,
          entries:wave.thawed.map(to=>({to,...pieceAt(wave.before,to)})),
          hidden:wave.thawed},replayMode)) return false;
      } else if(replayMode && !await replayWait(token,REPLAY_PHASE)) return false;
      draw(wave.after);
      if(replayMode&&!replayUsesMotion(replayMode)&&!await replayWait(token,REPLAY_PHASE))return false;
      continue;
    }
    if (wave.kind === 'track' || wave.kind === 'portal') {
      say(prefix+(wave.kind==='portal'?'Portal opens: marked tiles exchange pieces.':'Track advances one space.'));
      draw(wave.before);
      if (!await animateTransport(wave,token,replayMode)) return false;
      continue;
    }
    cascade++;
    say(wave.kind === 'well' ? prefix+'Wishwell receives '+wave.offered+'.' :
      prefix+'Cascade '+cascade+(result.unresolved?' / ?':' of '+result.waveCount)+(wave.kind === 'impact' ? ' · heavy impact' : ''));
    draw(wave.before,wave.hits,wave.targetHits,wave.impactSources);
    if (replayMode || ((wave.kind === 'well' || hasWater(level)) && replayUsesMotion(replayMode))) {
      if (!await animateReplayWave(wave,token,replayMode)) return false;
    } else {
      await pause();
      if (token !== turn) return false;
      draw(wave.after);
      await pause();
      if (token !== turn) return false;
    }
  }
  return true;
}
function reset() {
  turn++;
  if ($('solution-confirm').open) $('solution-confirm').close();
  activeMotion?.dispose();
  activeMotion = null;
  replay = null;
  state = game.start();
  playedPath=[];
  selected = -1;
  busy = false;
  dead = !failed(state) && game.legalSwaps(state).length === 0;
  renderReplayControls();
  draw();
  say(failed(state) ? failureMessage() : dead ? 'No legal moves. Reset or choose another level.' : 'Select a shape to begin.');
}
// Only explain mechanics that actually appear in the selected level. Keep
// the objective separate from the rules so neither is buried in small print.
function renderSpecialRules(config) {
  const rules = [];
  function addRule(kind,label,description) {
    const row = element('div','rule-row');
    row.dataset.rule = kind;
    const icon = element('span','rule-icon');
    icon.setAttribute('aria-hidden','true');
    if (kind === 'square') {
      // A miniature 2×2 diagram communicates the added geometry at a glance.
      for (let i = 0; i < 4; i++) {
        const square = element('span','shape');
        square.dataset.kind = 'square';
        icon.append(square);
      }
    } else if (kind === 'heart' || kind === 'trapezoid') {
      icon.classList.add('shape');
      icon.dataset.kind = kind;
    } else {
      icon.textContent = kind === 'nearby' ? '+' : kind === 'exact-collection' ? '=' : kind === 'protection' ? '◆' : kind === 'delivery' ? '◎' : kind === 'frost' ? '❅' : kind === 'track' ? '↻' : kind === 'swap-pad' ? '↔' : kind === 'well' ? '✧' : kind === 'water' ? '↕' : kind === 'warm' ? '☼' : kind === 'portal' ? '⇄' : kind === 'pattern' ? '▧' : '2';
    }
    const copy = element('div');
    copy.append(element('strong',null,label + ': '),document.createTextNode(description));
    row.append(icon,copy);
    rules.push(row);
  }
  if (config.targets.some(target => target.hits > 1 && target.mode !== 'nearby'))
    addRule('layers','Stacked layers','Number = layers left. A clear removes at most one layer per wave.');
  if (config.targets.some(target => target.mode === 'nearby'))
    addRule('nearby','Bubbles (+)','Clear this tile or a neighbor up/down/left/right to pop a bubble.' + (config.targets.some(target => target.mode === 'nearby' && target.hits > 1) ? ' Number = bubbles left; at most one per wave.' : ''));
  if ((config.collections ?? []).some(goal => goal.mode === 'exact'))
    addRule('exact-collection','Exact collection','Reach each exact count after the cascade. Too many ends the attempt.' + (collectionClearsAtLeastThree(config) ? ' Needing just 1 or 2 more is also impossible with matches alone.' : '') + ((config.collections ?? []).some(goal => goal.mode !== 'exact') ? ' Minimum counts (+) allow extra clears.' : ' Other shapes are unrestricted.'));
  if (hasWater(config))
    addRule('water','Waterline','Air pieces fall down, submerged pieces float up. Both settle toward the surface; refills enter from opposite edges. Swaps and matches can cross the surface.');
  if (hasFrost(config))
    addRule('frost','Frost','A coated piece can swap only if it has a bare neighbor (up/down/left/right). ❅× means trapped. Frost moves with a piece as it swaps or falls. Even trapped pieces can be cleared by a match.');
  if (config.frostedRefills?.length)
    addRule('frost','Frozen refills','❅ marked refills enter already coated.'+(config.requireFrostClear===false?' They may stay frozen.':' Bring them onto the board and '+(config.warmCells?.length?'remove their frost too.':'clear them too.')));
  if (config.pattern?.length)
    addRule('pattern','Pattern','Arrange the actual shapes to match the small corner symbols. Green borders mark correct tiles. All must be correct together after the move settles.');
  if (config.warmCells?.length)
    addRule('warm','Warmth','A piece resting on a sun-marked tile after the entire move settles loses its frost without being cleared. Passing through the tile does not thaw it.');
  if (config.delivery)
    addRule('delivery','Cargo','The ring follows that piece through swaps and gravity. Never clear the ringed piece. Reach the flag after the cascade settles.' + (cargoCannotRise(config) ? ' Falling below the flag row ends the attempt; the cargo cannot climb.' : ''));
  if (config.protectedCells?.length)
    addRule('protection','Protected tiles','Never clear a diamond-marked tile, even in a cascade. Swaps and falling pieces may pass through it.');
  if (config.shapes.includes('trapezoid'))
    addRule('trapezoid','Heavy trapezoid','After a match, a falling trapezoid crushes one piece below where it lands, clearing layers too. Refills and falls caused by a crush do not crush.');
  if (config.shapes.includes('heart'))
    addRule('heart','Heart','Matches 3+ in rows, columns and both diagonal directions.');
  if (config.track?.length)
    addRule('track','Moving track','After each valid swap and its cascades, arrows carry all pieces one step around the loop. Then any new matches clear. Only one advance per move' + (config.delivery ? '; cargo rides along.' : '.'));
  if (portalPairs(config).length)
    addRule('portal','Linked portals',portalPairs(config).length===1?'Clear the IN tile to activate the pair. Once the match cascades settle, IN and OUT exchange their occupants (once per move). New matches then clear.':'Clear an IN tile to arm the numbered pair. After matches and tracks settle, armed pairs exchange simultaneously. New matches can arm other pairs. Each pair fires at most once per move.');
  if (config.freeSwapCells?.length)
    addRule('swap-pad','Swap pad','Swap the piece on a marked tile with an adjacent different shape, even without a match. It still costs one move. The pad stays in place.');
  if (config.wishwell)
    addRule('well','Wishwell','After each valid move settles, the well swallows the piece on its ✧ tile, once. Only those offerings fill its wishes; extra pieces are fine. New matches settle afterward.');
  if (config.squareBlocks)
    addRule('square','Square','Still match 3+ in a row or column. A complete 2×2 block of squares also matches.');
  const panel = $('special-rules');
  panel.replaceChildren(...(rules.length ? [element('h2','rule-heading','Special rules'),...rules] : []));
  panel.hidden = rules.length === 0;
  document.querySelector('main').dataset.complex = String(hasWater(config) || rules.length >= 3 || Boolean(config.track?.length) || (rules.length >= 2 && hasFrost(config)) || mixedCollections(config) || Boolean(config.frostedRefills?.length));
}

function selectLevel(id) {
  customPlay=typeof id==='object';
  level = customPlay?id:ALL_LEVELS.find(config => selectionKey(config) === id);
  game = createGame(level,{allowDraft:customPlay});
  $('game-screen').dataset.custom=String(customPlay);
  $('game-screen').dataset.large=String(level.width>7);
  $('game-screen').style.setProperty('--board-min',level.width*35+'px');
  targetByCell = new Map(level.targets.map(target => [target.cell,target]));
  protectedSet = new Set(level.protectedCells ?? []);
  freeSwapSet = new Set(level.freeSwapCells ?? []);
  const track=level.track ?? [];
  trackDest=new Map(track.map((from,i)=>[from,track[(i+1)%track.length]]));
  $('level-title').textContent = level.title;
  const group=catalogGroups().find(group=>group.levels.includes(level));
  $('level-group').textContent=level.proposedFor ? 'Test · Alternative for level '+level.proposedFor : group?.title ?? 'Creator · Playtest';
  document.title = 'Cascade — ' + level.title;
  $('levels-open').textContent=customPlay?'← Creator':'← Levels';
  renderLevelNav();
  const instructions = [];
  const layers = level.targets.some(t=>t.mode !== 'nearby');
  const bubbles = level.targets.some(t=>t.mode === 'nearby');
  if (layers || bubbles) instructions.push((layers && bubbles ? 'Clear all layers and pop all bubbles.' :
    layers ? 'Clear all marked layers.' : 'Pop all marked bubbles.') + ' Marks stay in place.');
  if (hasFrost(level) && level.requireFrostClear===false) instructions.push('Frost need not be removed.');
  if (hasFrost(level) && level.requireFrostClear!==false) instructions.push(level.warmCells?.length
    ? 'Remove every frost coating'+(level.delivery ? ' without losing the cargo.' : '.')
    : level.frostedRefills?.length ? 'Clear every frost-coated piece, including those in the refill queues.' : 'Clear every frost-coated piece.');
  if (level.pattern?.length) instructions.push('Complete the marked pattern.');
  if (level.delivery) instructions.push('Bring the ringed cargo piece to the green flag.');
  if (level.wishwell) instructions.push('Fulfill the Wishwell’s wishes by feeding it the listed shapes, in any order.');
  if (protectedSet.size) instructions.push('Keep every protected tile intact.');
  const goals = level.collections ?? [];
  if (goals.length) {
    const allExact = goals.every(goal => goal.mode === 'exact');
    const someExact = goals.some(goal => goal.mode === 'exact');
    const amounts = goals.map(({shape,count,mode}) =>
      (someExact && !allExact ? (mode === 'exact' ? 'exactly ' : 'at least ') : '') +
      count + ' ' + shape + (count === 1 ? '' : 's'));
    instructions.push('Collect ' + (allExact ? 'exactly ' : '') + amounts.join(' and ') +
      ' by clearing them anywhere on the board.');
  }
  if(level.diagnostic) instructions.push(level.diagnostic);
  $('instructions').textContent = instructions.join(' ');
  renderSpecialRules(level);

  renderBest();
  renderMedals();
  makeBoard();
  makeCollectionGoals();
  makeWellGoals();
  reset();
}
async function choose(i) {
  if (busy || dead || solved(state) || failed(state) || state.moves >= level.medals.bronze) return;
  if (state.frostedCells && !frostExposed(level,new Set(state.frostedCells),i)) {
    selected = -1;
    say('Trapped by frost. Expose an edge first. Move not counted.');
    draw();
    return;
  }
  if (selected === i) {
    selected = -1;
    say('Select a shape.');
    draw();
    return;
  }
  if (selected === -1 || !adjacent(level,selected,i)) {
    selected = i;
    say('Select an adjacent shape to swap.');
    draw();
    return;
  }
  const pair = [selected,i];
  let result;
  try { result = game.step(state,...pair); }
  catch (error) {
    selected = -1;
    draw();
    say('This cascade could not be resolved. Reset to try again.');
    console.error(error);
    return;
  }
  selected = -1;
  if (!result) {
    say(freeSwapSet.size && state.board[pair[0]] === state.board[pair[1]] ? 'Choose two different shapes. Move not counted.' : 'No match. Move not counted.');
    draw();
    return;
  }
  const token = ++turn;
  busy = true;
  renderReplayControls();
  if (result.swapState) {
    say('Swap pad: no match required.');
    if (replayUsesMotion(false)) {
      if (!await animateSwapPieces(result,pair,token,false)) return;
    } else {
      draw(result.swapState);
    }
  }
  if (!await animateWaves(result,token)) return;
  state = result.state;
  if(customPlay)playedPath.push(pair);
  busy = false;
  renderReplayControls();
  if (solved(state)) {
    const personalBest = !customPlay && progress.record(level,state.moves);
    renderBest();
    renderMedals();
    say(capitalize(medalFor(level,state.moves)) + '! Solved in '+moveLabel(state.moves)+'.' + (personalBest ? ' New personal best.' : ''));
  } else if (failed(state)) {
    say(failureMessage());
  } else if (state.moves === level.medals.bronze) {
    say('Out of moves. Reset to try again.');
  } else if (game.legalSwaps(state).length === 0) {
    dead = true;
    say('No legal moves left. Reset to try again.');
  } else {
    const offering=result.waves.find(w=>w.kind==='well');
    say(offering ? 'Wishwell received '+offering.offered+'. Select your next swap.' :
      result.waveCount ? result.waveCount+' '+(result.waveCount === 1 ? 'cascade' : 'cascades')+'. Select your next swap.' : 'Swap pad move counted. Select your next swap.');
  }
  draw();
}
async function playSolution() {
  if (busy) return;
  // Always replay the authored key from the original seed, never from a
  // partially played board. Do not call choose() or progress.record().
  reset();
  const token = ++turn;
  replay = {paused:false,pair:null,move:0,total:level.solution.length};
  busy = true;
  renderReplayControls();
  $('replay-pause').focus({preventScroll:true});
  $('board').scrollIntoView({block:'nearest',behavior:'auto'});
  try {
    for (const [k,pair] of level.solution.entries()) {
      replay.move = k+1;
      replay.pair = pair;
      say('Solution move '+replay.move+'/'+replay.total+': swap '+labelCell(pair[0])+' ↔ '+labelCell(pair[1]));
      draw();
      const result = game.step(state,...pair);
      if (!result) throw new Error('Invalid saved solution move');
      if (!await animateReplaySwap(result,pair,token)) return;
      replay.pair = null;
      if (!await animateWaves(result,token,true)) return;
      state = result.state;
      if (result.unresolved) {
        replay = null;
        busy = false;
        renderReplayControls();
        draw();
        say(failureMessage());
        return;
      }
    }
    if (!solved(state)) throw new Error('Saved solution did not clear');
    const moves = state.moves;
    replay = null;
    busy = false;
    renderReplayControls();
    draw();
    say('Solution replay complete: '+moveLabel(moves)+'. Reset to play it yourself.');
  } catch (error) {
    if (token !== turn) return;
    reset();
    say('The saved solution could not be replayed. Reset to try again.');
    console.error(error);
  }
}
function requestSolution() {
  if (busy || replay || !level.solution) return;
  const prompt = $('solution-confirm');
  if (prompt.open) return;
  // Revealing a key is irreversible for the player. Keep the board and
  // selection unchanged until they explicitly confirm the separate action.
  if (typeof prompt.showModal === 'function') {
    prompt.showModal();
    $('solution-cancel').focus({preventScroll:true});
  } else if (window.confirm('Reveal the solution? This resets the board and plays the winning moves.')) {
    playSolution();
  }
}
function updateSpeedStyle(){
  // CSS clears use the regular speed, while animated replay batches carry
  // their own durations. Reduced motion still disables CSS transitions.
  document.documentElement.style.setProperty('--move-transition',settings.duration(120)+'ms');
  // During replay use its setting for the static clear frames too.
  document.documentElement.style.setProperty('--replay-transition',settings.duration(120,true)+'ms');
}
function closeSettings(){
  const dialog=$('settings-dialog');
  if(dialog.open)dialog.close();
}
function openSettings(){
  const dialog=$('settings-dialog');
  if(dialog.open)return;
  $('move-speed').value=settings.get('move');
  $('replay-speed').value=settings.get('replay');
  dialog.showModal();
}
for(const button of document.querySelectorAll('.settings-open'))button.addEventListener('click',openSettings);
$('settings-close').addEventListener('click',closeSettings);
for(const [id,key] of [['move-speed','move'],['replay-speed','replay']]){
  $(id).addEventListener('change',()=>{settings.set(key,$(id).value);updateSpeedStyle();});
}
updateSpeedStyle();
const editor=createEditor(storage,config=>{customConfig=config;openScreen('creator-play');},()=>{customConfig=null;openScreen('');});
$('levels-open').addEventListener('click',()=>{if(customPlay){customConfig=null;openScreen('creator');}else {const group=catalogGroups().find(g=>g.levels.includes(level));openScreen(group?.start===undefined?(group?.id??''):'');}});
$('creator-save-key').addEventListener('click',()=>{
  try{customConfig=editor.capture(level,playedPath);level=customConfig;game=createGame(level,{allowDraft:true});renderMedals();renderReplayControls();say('Winning key saved to your local draft. Return to creator to export JSON.');}catch(e){say(e.message);}
});
$('play-solution').addEventListener('click',requestSolution);
$('solution-cancel').addEventListener('click',()=> {
  if ($('solution-confirm').open) $('solution-confirm').close();
});
$('solution-reveal').addEventListener('click',()=> {
  if (!$('solution-confirm').open) return;
  $('solution-confirm').close();
  playSolution();
});
$('replay-pause').addEventListener('click',() => {
  if (!replay) return;
  replay.paused = !replay.paused;
  activeMotion?.setPaused(replay.paused);
  renderReplayControls();
});
$('replay-stop').addEventListener('click',() => {
  if (!replay) return;
  reset();
  say('Replay stopped. Select a shape to begin.');
});
$('board').addEventListener('click',event => {
  const cell = event.target.closest('[data-cell]');
  if (cell) choose(Number(cell.dataset.cell));
});
$('reset').addEventListener('click',reset);
window.addEventListener('hashchange',()=>renderRoute());
renderRoute(true);
