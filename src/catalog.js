import {portalPairs} from './engine.js';
import {LEVELS} from './levels.js';
import retired from './retired-levels.json' with {type:'json'};
import {EXPERIMENTS} from './experiments.js';

// Display order is separate from progress identity. Reordering never
// changes a seed, revision, or a saved medal.
export const CHAPTER_SIZES = [10,15,20,25,30];
export const ARCHIVE = retired.map(level => ({
  ...level,
  title: level.title.replace(/^test /,'') + ' (v'+level.revision+')',
})).sort((a,b)=>Number(a.title.match(/\d+/)[0])-Number(b.title.match(/\d+/)[0])||a.revision-b.revision);
export const ALL_LEVELS = [...LEVELS,...EXPERIMENTS,...ARCHIVE];
const liveRevisions = new Map([...LEVELS,...EXPERIMENTS].map(config=>[config.id,config.revision]));
export const selectionKey = config => liveRevisions.get(config.id) === config.revision ? config.id : config.id+'@'+config.revision;
export function chapterGroups(levels=LEVELS) {
  const groups=[];
  let offset=0, i=0;
  while(offset<levels.length){
    const size=CHAPTER_SIZES[i]??100;
    groups.push({id:'chapter-'+(i+1),title:'Chapter '+(i+1),levels:levels.slice(offset,offset+size),start:offset+1,end:Math.min(offset+size,levels.length)});
    offset+=size;i++;
  }
  return groups;
}
export function catalogGroups() {
  return [...chapterGroups(),
    {id:'test',title:'Test chapter',levels:EXPERIMENTS,note:'Playable alternative designs. These do not replace the main levels.'},
    {id:'archive',title:'Earlier versions',levels:ARCHIVE,note:'Retired designs. Their medals remain separate.'},
  ];
}
// Campaign navigation follows the published order across chapter boundaries.
// Extra puzzles stay in their own collections, and creator drafts never
// participate in campaign navigation.
export function neighborsOf(config) {
  const group=catalogGroups().find(g=>g.levels.includes(config));
  if(!group) return {previous:null,next:null};
  const levels=group.start===undefined?group.levels:LEVELS;
  const index=levels.indexOf(config);
  return {previous:levels[index-1]??null,next:levels[index+1]??null};
}
// A level URL always uses the version-aware selection key. Screen hashes
// are separate from level IDs and remain stable after a chapter reorder.
export function catalogRoute(hash) {
  const path=hash.replace(/^#/,'');
  const group=catalogGroups().find(g=>g.id===path);
  if(group) return {group};
  if(path.startsWith('level=')) {
    try {
      const key=decodeURIComponent(path.slice(6));
      // Plain links to these formerly live puzzles must still open the same
      // board, now retired. A promoted experiment keeps its original link.
      const legacy={ 'test-5':'test-5@2', 'test-25':'test-25@2', 'test-29':'test-29@1' };
      const config=ALL_LEVELS.find(l=>selectionKey(l)===(Object.hasOwn(legacy,key)?legacy[key]:key));
      if(config) return {level:config};
    } catch {}
  }
  return {};
}
export function mechanicTags(config) {
  const tags=[];
  if(config.targets.some(t=>t.mode!=='nearby'))tags.push('Layers');
  if(config.targets.some(t=>t.mode==='nearby'))tags.push('Bubbles');
  if(config.collections?.length)tags.push(config.collections.some(g=>g.mode==='exact')?'Exact counts':'Collection');
  if(config.protectedCells?.length)tags.push('Protection');
  if(config.delivery)tags.push('Cargo');
  if(config.pattern?.length)tags.push('Pattern');
  if(config.frostedCells?.length||config.frostedRefills?.length)tags.push('Frost');
  if(config.warmCells?.length)tags.push('Warmth');
  if(config.shapes.includes('heart'))tags.push('Hearts');
  if(config.shapes.includes('trapezoid'))tags.push('Heavy');
  if(config.squareBlocks)tags.push('2×2 squares');
  if(config.track?.length)tags.push('Track');
  if(config.freeSwapCells?.length)tags.push('Swap pad');
  if(config.wishwell)tags.push('Wishwell');
  if(portalPairs(config).length)tags.push('Portals');
  if(config.waterline!==undefined)tags.push('Water');
  return tags;
}
