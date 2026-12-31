const KEY = 'cascade:settings:v1';
export const SPEEDS = Object.freeze({slow:1.6,normal:1,fast:.5,instant:0});
const DEFAULTS = Object.freeze({move:'normal',replay:'normal'});
const valid = value => typeof value==='string' && Object.hasOwn(SPEEDS,value);

// Presentation preferences are independent of medals and creator drafts.
export function createSettings(storage) {
  let saved;
  try { saved=JSON.parse(storage?.getItem(KEY)??'null'); } catch {}
  const choices={...DEFAULTS};
  for(const key of Object.keys(choices)) if(valid(saved?.[key])) choices[key]=saved[key];
  return {
    get:key=>choices[key],
    set(key,value) {
      if(!Object.hasOwn(choices,key)||!valid(value)) return false;
      choices[key]=value;
      try{storage?.setItem(KEY,JSON.stringify(choices));}catch{}
      return true;
    },
    duration:(ms,replay=false)=>Math.round(ms*SPEEDS[choices[replay?'replay':'move']]),
  };
}
