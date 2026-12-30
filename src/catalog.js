import {LEVELS} from './levels.js';
import retired from './retired-levels.json' with {type:'json'};

// Display order is separate from progress identity. Reordering never
// changes a seed, revision, or a saved medal.
export const CHAPTER_SIZES = [10,15,20,25,30];
export const ARCHIVE = retired.map(level => ({
  ...level,
  title: level.title.replace(/^test /,'') + ' (v'+level.revision+')',
})).sort((a,b)=>Number(a.title.match(/\d+/)[0])-Number(b.title.match(/\d+/)[0])||a.revision-b.revision);
export const ALL_LEVELS = [...LEVELS,...ARCHIVE];
const liveRevisions = new Map(LEVELS.map(config=>[config.id,config.revision]));
export const selectionKey = config => liveRevisions.get(config.id) === config.revision ? config.id : config.id+'@'+config.revision;
export function chapterGroups(levels=LEVELS) {
  const groups=[];
  let offset=0, i=0;
  while(offset<levels.length){
    const size=CHAPTER_SIZES[i]??100;
    groups.push({title:'Chapter '+(i+1),levels:levels.slice(offset,offset+size),start:offset+1,end:Math.min(offset+size,levels.length)});
    offset+=size;i++;
  }
  return groups;
}
export function mechanicTags(config) {
  const tags=[];
  if(config.targets.some(t=>t.mode!=='nearby'))tags.push('Layers');
  if(config.targets.some(t=>t.mode==='nearby'))tags.push('Bubbles');
  if(config.collections?.length)tags.push(config.collections.some(g=>g.mode==='exact')?'Exact counts':'Collection');
  if(config.protectedCells?.length)tags.push('Protection');
  if(config.delivery)tags.push('Cargo');
  if(config.frostedCells?.length||config.frostedRefills?.length)tags.push('Frost');
  if(config.warmCells?.length)tags.push('Warmth');
  if(config.shapes.includes('heart'))tags.push('Hearts');
  if(config.shapes.includes('trapezoid'))tags.push('Heavy');
  if(config.squareBlocks)tags.push('2×2 squares');
  if(config.track?.length)tags.push('Track');
  if(config.freeSwapCells?.length)tags.push('Swap pad');
  if(config.wishwell)tags.push('Wishwell');
  if(config.portal)tags.push('Portals');
  if(config.waterline!==undefined)tags.push('Water');
  return tags;
}
