// Pure board geometry. Every clear wave uses one settling plan, shared by
// simulation, animation, and the visible-progress authoring heuristic.
// Row-major positions and traditional top-stream indices are stable.
export const hasWater = level => level.waterline !== undefined;
export const isUnderwater = (level,cell) => hasWater(level) && Math.floor(cell/level.width) >= level.waterline;
export const sourceCount = level => level.width * (hasWater(level) ? 2 : 1);
export const refillSource = (level,col,side='top') => col + (side === 'bottom' ? level.width : 0);
export const sourceForCell = (level,cell) => refillSource(level,cell%level.width,isUnderwater(level,cell) ? 'bottom' : 'top');

export function gravitySegments(level) {
  const {width,height,waterline} = level;
  const top = Array.from({length:width},(_,col)=>({col,startRow:0,endRow:(waterline??height)-1,direction:1,source:col}));
  return hasWater(level)
    ? top.concat(Array.from({length:width},(_,col)=>({col,startRow:waterline,endRow:height-1,direction:-1,source:width+col})))
    : top;
}

// Each destination appears exactly once. Surviving pieces retain identity
// and order within a segment. A null source represents an upcoming refill;
// virtual source rows encode its animation path and order outside the board.
// The first queued piece always fills the furthest downstream vacancy.
export function settlingTracks(level,hits) {
  const {width} = level,tracks=[];
  for(const {col,startRow,endRow,direction} of gravitySegments(level)){
    const downstream=direction===1?endRow:startRow, upstream=direction===1?startRow:endRow;
    const inside=row=>row>=startRow&&row<=endRow;
    let write=downstream;
    for(let row=downstream;inside(row);row-=direction){
      const from=row*width+col;
      if(!hits.has(from)){
        tracks.push({from,fromRow:row,to:write*width+col});
        write-=direction;
      }
    }
    let offset=0;
    while(inside(write)){
      tracks.push({from:null,fromRow:upstream-direction*(++offset),to:write*width+col});
      write-=direction;
    }
  }
  return tracks;
}
