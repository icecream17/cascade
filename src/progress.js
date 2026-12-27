import {medalFor} from './engine.js';

const KEY = 'cascade:best:v1';
const keyFor = level => level.id + '@' + level.revision;

// Only best clears are stored. The game and level selection remain usable
// even when browser storage is denied or a stored value is malformed.
export function createProgress(storage, levels) {
  const records = new Map();
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? '{}');
    for (const level of levels) {
      const moves = saved?.[keyFor(level)];
      if (Number.isInteger(moves) && moves > 0 && medalFor(level,moves)) records.set(keyFor(level),moves);
    }
  } catch {}
  function best(level) {
    return records.get(keyFor(level)) ?? null;
  }
  function record(level,moves) {
    if (!Number.isInteger(moves) || moves < 1 || !medalFor(level,moves) ||
        (best(level) !== null && best(level) <= moves)) return false;
    records.set(keyFor(level),moves);
    try { storage?.setItem(KEY, JSON.stringify(Object.fromEntries(records))); } catch {}
    return true;
  }
  return {best,record};
}
