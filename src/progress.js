import {medalFor} from './engine.js';

const KEY = 'cascade:best:v1';
const keyFor = level => level.id + '@' + level.revision;

// Only best clears are stored. The game and level selection remain usable
// even when browser storage is denied or a stored value is malformed.
export function createProgress(storage, levels) {
  const current = new Map(levels.map(level => [keyFor(level),level]));
  const records = new Map();
  function mergeSaved() {
    try {
      const saved = JSON.parse(storage?.getItem(KEY) ?? '{}');
      // Keep plausible records for unpublished/retired revisions so playing a
      // newer puzzle does not erase an old medal before an archive exists.
      // A record for a current revision must still satisfy its medal limits.
      for (const [key,moves] of Object.entries(saved ?? {})) {
        if (!Number.isSafeInteger(moves) || moves < 1) continue;
        const level = current.get(key);
        const revision = /^.+@([1-9][0-9]*)$/.exec(key);
        if (level ? medalFor(level,moves) : revision && Number.isSafeInteger(Number(revision[1]))) {
          records.set(key,Math.min(records.get(key)??Infinity,moves));
        }
      }
    } catch {}
  }
  mergeSaved();
  function best(level) {
    const key=keyFor(level);
    return current.has(key) ? records.get(key) ?? null : null;
  }
  function record(level,moves) {
    // Other open tabs may have earned medals since this instance loaded.
    // Merge the current validated records before comparing or writing.
    mergeSaved();
    const key=keyFor(level), config=current.get(key);
    if (!config || !Number.isSafeInteger(moves) || moves < 1 || !medalFor(config,moves) ||
        (best(config) !== null && best(config) <= moves)) return false;
    records.set(key,moves);
    try { storage?.setItem(KEY, JSON.stringify(Object.fromEntries(records))); } catch {}
    return true;
  }
  return {best,record};
}
