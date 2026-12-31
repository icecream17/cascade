// Explanations are presentation only. Active mechanics are derived from each
// level's config; no rule is based on what the player has previously opened.
import {cargoCannotRise,collectionClearsAtLeastThree,portalPairs} from './engine.js';
import {hasWater} from './geometry.js';

export function activeRules(config) {
  const rules=[];
  const add=(id,label,text,icon=id)=>rules.push({id,label,text,icon});
  const {targets,collections=[],shapes}=config;
  const frost=Boolean(config.frostedCells?.length||config.frostedRefills?.length);
  const mixed=collections.some(g=>g.mode==='exact')&&collections.some(g=>g.mode!=='exact');
  const exact=targets.some(g=>g.mode!=='nearby');
  add('basic','Matching','Swap different shapes up/down/left/right. Normally match 3+ in a row or column. Invalid swaps cost no move.','basic');
  if(!hasWater(config))add('refills','Gravity and refills','Pieces above clears fall. The next refill is nearest the board.','refills');
  if(shapes.includes('square')&&!config.squareBlocks)add('ordinary-square-reference','Ordinary squares','Squares match in lines only, not in 2×2 blocks.','basic');
  if(exact) add('layers','Layers','Clear a marked tile to remove a layer. Marks stay on their tiles.','layer');
  if(targets.some(g=>g.mode!=='nearby'&&g.hits>1))
    add('stacked-layers','Stacked layers','The number shows layers left. Each clear wave removes at most one from a tile.','layers');
  if(targets.some(g=>g.mode==='nearby'))
    add('nearby','Bubbles (+)','Clear this tile or an orthogonal neighbor to pop a bubble. Marks stay on their tiles.');
  if(targets.some(g=>g.mode==='nearby'&&g.hits>1))
    add('stacked-bubbles','Stacked bubbles','A number beside + shows bubbles left. Each wave pops at most one from a marked tile.','nearby');
  if(collections.some(g=>g.mode!=='exact'))
    add('collection','Collection','Clears anywhere on the board, including cascades, count toward minimum totals. Extra pieces are fine.','collection');
  if(collections.some(g=>g.mode==='exact'))
    add('exact-collection','Exact counts','Exact totals are checked after the whole cascade. Clearing too many loses the attempt.'+(collectionClearsAtLeastThree(config)?' With matches alone, needing only 1 or 2 more is also impossible.':''));
  if(mixed)
    add('mixed-counts','Mixed counts','Unmarked counts must be exact; too many loses the attempt. Counts with + are minimums, allowing extra clears.','exact-collection');
  if(hasWater(config))
    add('water','Waterline','Pieces in air fall down; underwater they float up. Refills enter from opposite edges. Swaps and matches may cross the surface.');
  if(frost)
    add('frost','Frost','Coated pieces can swap only at an exposed edge (a bare orthogonal neighbor). ❅× means trapped. Frost travels with the piece; even trapped pieces may clear in a match.');
  if(config.frostedRefills?.length)
    add('frozen-refills','Frozen refills','❅ refills arrive coated'+(config.frostedRefills.some(r=>r.side==='bottom')?' from the indicated queue, including underwater':'')+'. '+(config.requireFrostClear===false?'They may stay frozen.':config.warmCells?.length?'Bring them onto the board and remove their frost.':'Bring them onto the board and clear them.'),'frost');
  if(frost&&config.requireFrostClear===false)
    add('optional-frost','Frost is optional','Frost may remain'+(config.frostedRefills?.length?' on the board and in the queues':'')+'. Only the listed goals are required.','frost');
  if(config.pattern?.length)
    add('pattern','Pattern','Place pieces on matching corner symbols. Green borders mark correct tiles. All must match together after settling.');
  if(config.warmCells?.length)
    add('warm','Warmth','A piece resting on a sun tile at the end of a move thaws. Passing through does not thaw it.');
  if(config.delivery)
    add('delivery','Cargo','Keep the ringed piece alive; reach the flag after settling. The ring travels with that piece.'+(cargoCannotRise(config)?' Falling below the flag row loses the attempt; cargo cannot climb.':'')+(shapes.includes('trapezoid')?' Heavy impacts can destroy cargo.':''));
  if(config.protectedCells?.length)
    add('protection','Protection','Never clear a diamond-marked tile, even during a cascade. Pieces can swap or fall through it.');
  if(shapes.includes('trapezoid'))
    add('trapezoid','Heavy trapezoid','After a match, a falling trapezoid crushes one piece below its landing. Refills and falls caused by a crush do not crush.');
  if(shapes.includes('heart'))
    add('heart','Heart','Matches lines of 3+ horizontally, vertically and on both diagonals.');
  if(config.track?.length)
    add('track','Moving track','Once per valid move, after cascades, arrows shift pieces one step along the loop. New matches clear too.'+(config.delivery?' Cargo rides along.':'')+(config.protectedCells?.length?' Track-induced clears can breach protection.':''));
  if(portalPairs(config).length)
    add('portal','Linked portals',portalPairs(config).length===1
      ? 'Clear IN to arm its portal. After matches and any track movement settle, IN and OUT exchange pieces once. New matches clear too.'
      : 'Clear IN to arm its numbered portal. After matches and tracks settle, armed pairs exchange simultaneously. New matches may arm other pairs; each pair fires once per move.');
  if(config.freeSwapCells?.length)
    add('swap-pad','Swap pad','Swap a marked tile with an adjacent different shape even without a match. It costs one move; the pad stays in place.');
  if(config.wishwell)
    add('well','Wishwell','After each valid move and its cascades, the well swallows one piece on its ✧ tile. Only offerings count; extra pieces are fine. New matches settle afterward.');
  if(config.squareBlocks)
    add('square','2×2 squares','A 2×2 block of squares also matches. Lines of 3+ still work.');
  return rules;
}

// Focus identifies important interactions on a specific design, not a
// suggested move. New mechanics are inferred from campaign ordering; this
// small map is reserved for refinements, revisits and changes of assumptions.
const contextualFocus={
  'test-8':['heart','trapezoid'],
  'test-10':['protection','nearby'],
  'test-11':['delivery','trapezoid'],
  'test-13':['mixed-counts'],
  'test-15':['frost','heart'],
  'test-17':['ordinary-square'],
  'test-19':['track'],
  'test-21':['square','swap-pad'],
  'test-23':['well','swap-pad'],
  'test-24':['frozen-refills'],
  'experiment-25-water-warmth':['delivery'],
  'test-29':['track'],
  'test-29-heavy-return':['trapezoid','portal'],
};

export function explanationFor(config,campaign) {
  const rules=activeRules(config);
  const index=campaign.findIndex(l=>l.id===config.id&&l.revision===config.revision);
  const prior=campaign.slice(0,index<0?campaign.length:index);
  const known=new Set(prior.flatMap(l=>activeRules(l).map(rule=>rule.id)));
  const focus=[];
  const add=(id,tag)=>{
    const rule=rules.find(rule=>rule.id===id);
    if(rule&&!focus.some(f=>f.id===id)&&focus.length<2)focus.push({...rule,tag});
  };
  // Exceptions must not be buried, even outside the campaign.
  for(const id of ['optional-frost','mixed-counts'])add(id,'This level');
  if(index>=0){
    const newRules=rules.filter(r=>!known.has(r.id));
    // Most distinctive mechanics first; the basic move rule is the
    // introduction at level 1 and mundane counted totals follow heart.
    const priority=['basic','heart','water','warm','portal','track','swap-pad','pattern','square','well','frost','delivery','trapezoid','protection','exact-collection','nearby','stacked-layers','stacked-bubbles','frozen-refills','layers','collection'];
    for(const id of priority) if(newRules.some(r=>r.id===id)) {
      // Layers are a real positional rule on their first introduction.
      // Plain collection totals already appear in the objective.
      if(focus.length&&id==='collection')continue;
      add(id,'New rule');
    }
  }
  // A plain-square rule after the 2×2 mechanic is a real change of mode.
  // Use its own short statement instead of highlighting all basic rules.
  if(index>0&&campaign[index-1].squareBlocks&&!config.squareBlocks&&config.shapes.includes('square')){
    const rule=rules.find(r=>r.id==='ordinary-square-reference');
    rule.id='ordinary-square';
    add('ordinary-square','This level');
  }
  for(const id of contextualFocus[config.id]??[])add(id,'This level');
  // Alternatives are not presented as first introductions, but display
  // their unusual mechanisms if they don't already have explicit focus.
  if(index<0&&!focus.length){
    for(const id of ['pattern','portal','water','warm','track','well','square','swap-pad','frozen-refills','exact-collection','frost','delivery','protection','trapezoid','heart','nearby','stacked-layers'])add(id,'This level');
  }
  // Every active rule remains available in the reference disclosure. The
  // focus duplicates only its own explanation, not the objective prose.
  return {focus,reference:rules.filter(r=>!focus.some(f=>f.id===r.id)),all:rules};
}

export function objectiveText(level) {
  const objectives=[];
  const layers=level.targets.some(t=>t.mode!=='nearby'), bubbles=level.targets.some(t=>t.mode==='nearby');
  if(layers&&bubbles)objectives.push('Clear all layers and pop all bubbles.');
  else if(layers)objectives.push('Clear all marked layers.');
  else if(bubbles)objectives.push('Pop all marked bubbles.');
  const frost=Boolean(level.frostedCells?.length||level.frostedRefills?.length);
  if(frost&&level.requireFrostClear!==false)
    objectives.push('Remove all frost'+(level.frostedRefills?.length?' (including frozen refills).':'.'));
  if(level.pattern?.length)objectives.push('Complete the marked pattern.');
  if(level.delivery)objectives.push('Bring the ringed cargo to the flag.');
  if(level.wishwell)objectives.push('Fulfill the Wishwell’s listed wishes.');
  if(level.protectedCells?.length)objectives.push('Keep every protected tile intact.');
  const goals=level.collections??[];
  if(goals.length){
    const allExact=goals.every(g=>g.mode==='exact'),mixed=!allExact&&goals.some(g=>g.mode==='exact');
    const amounts=goals.map(({shape,count,mode})=>(mixed?(mode==='exact'?'exactly ':'at least '):'')+count+' '+shape+(count===1?'':'s'));
    objectives.push('Collect '+(allExact?'exactly ':'')+amounts.join(' and ')+'.');
  }
  if(level.diagnostic)objectives.push(level.diagnostic);
  return objectives.join(' ');
}
