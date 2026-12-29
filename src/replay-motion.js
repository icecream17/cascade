// Visual trajectories derived from a recorded engine wave. Every surviving
// piece keeps its physical identity (even when adjacent shapes look alike).
// Refills start above their destination column in the same order as the
// engine's queue. This module never changes the simulation.
export function settlingTracks({width,height}, hits) {
  const tracks = [];
  for (let col = 0; col < width; col++) {
    let row = height - 1;
    for (let fromRow = height - 1; fromRow >= 0; fromRow--) {
      const from = fromRow * width + col;
      if (!hits.has(from)) tracks.push({from,fromRow,to:row-- * width + col});
    }
    const refillCount = row + 1;
    while (row >= 0) {
      tracks.push({from:null,fromRow:row-refillCount,to:row*width+col});
      row--;
    }
  }
  return tracks;
}

const translate = (x,y) => `translate(${x}px,${y}px)`;

// Each batch owns its own DOM elements and Animation objects, so stopping
// a replay can dispose immediately without leaving transforms on the board.
export function playReplayBatch({board,cells,width,entries,hidden = [],cue = [],duration,kind}) {
  const animations = [];
  const hiddenButtons = hidden.map(i => cells[i].button);
  let overlay;
  if (entries.length) {
    overlay = document.createElement('div');
    overlay.className = 'replay-motion';
    overlay.setAttribute('aria-hidden','true');
    board.append(overlay);
    const origin = overlay.getBoundingClientRect();
    const rects = cells.map(({button}) => button.getBoundingClientRect());
    const rowPitch = rects[width].top - rects[0].top;
    for (const {to,from,fromRow,shape,cargo,frost,trapped,impact} of entries) {
      const rect = rects[to];
      const piece = document.createElement('div');
      piece.className = 'motion-piece';
      if (cargo) piece.classList.add('motion-cargo');
      if (frost) piece.classList.add('motion-frost');
      piece.style.left = (rect.left-origin.left)+'px';
      piece.style.top = (rect.top-origin.top)+'px';
      piece.style.width = rect.width+'px';
      piece.style.height = rect.height+'px';
      const glyph = document.createElement('span');
      glyph.className = 'shape';
      glyph.dataset.kind = shape;
      piece.append(glyph);
      if (frost) {
        const badge = document.createElement('span');
        badge.className = 'frost-badge';
        badge.textContent = trapped ? '❅×' : '❅';
        piece.append(badge);
      }
      overlay.append(piece);
      let frames;
      if (kind === 'swap') {
        const x = rects[from].left-rect.left, y = rects[from].top-rect.top;
        const arc = rect.width*.15;
        frames = [
          {transform:translate(x,y)},
          {transform:translate(x/2-Math.sign(y)*arc,y/2+Math.sign(x)*arc),offset:.5},
          {transform:translate(0,0)}
        ];
      } else if (kind === 'track') {
        const x = rects[from].left-rect.left, y = rects[from].top-rect.top;
        frames = [{transform:translate(x,y)},{transform:translate(0,0)}];
      } else if (kind === 'well') {
        // Swirl down into the aperture rather than bursting like a match.
        frames = [{transform:'scale(1) rotate(0deg)',opacity:1},
          {transform:'scale(.55) rotate(60deg)',opacity:1,offset:.54},
          {transform:'scale(.04) rotate(150deg)',opacity:0}];
      } else if (kind === 'settle') {
        const y = (fromRow-Math.floor(to/width))*rowPitch;
        frames = [{transform:translate(0,y)},{transform:translate(0,0)}];
      } else {
        frames = impact ? [
          {transform:'translateY(0)'},
          {transform:'translateY(15%)',offset:.4},
          {transform:'translateY(0)'}
        ] : [
          {transform:'scale(1)',opacity:1},
          {transform:'scale(1.11)',opacity:1,offset:.27},
          {transform:'scale(.15)',opacity:0}
        ];
      }
      animations.push(piece.animate(frames,{duration,fill:'both',
        easing:kind === 'settle' ? 'cubic-bezier(.4,0,.8,1)' : 'ease-in-out'}));
    }
  }
  for (const i of cue) animations.push(cells[i].button.animate([
    {outlineOffset:'-3px'}, {outlineOffset:'-8px'}, {outlineOffset:'-3px'}
  ],{duration,easing:'ease-in-out'}));
  for (const button of hiddenButtons) button.classList.add('motion-hidden');

  // WAAPI promises reject on cancellation. Consume those rejections here;
  // the caller's turn token decides whether continuing is still allowed.
  const finished = Promise.all(animations.map(animation => animation.finished.catch(()=>{})));
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const animation of animations) animation.cancel();
    for (const button of hiddenButtons) button.classList.remove('motion-hidden');
    overlay?.remove();
  }
  return {
    finished, dispose,
    setPaused(paused) {
      if (disposed) return;
      for (const animation of animations) if (animation.playState !== 'finished') {
        if (paused) animation.pause();
        else animation.play();
      }
    },
  };
}
