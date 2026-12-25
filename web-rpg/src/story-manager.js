export const SAVE_KEY='shadows_of_the_forge_save_v1';
export const RPG_SAVE_KEY='shadows-forge-web-save-v1';
export const CHAPTER_GRAPH=Object.freeze({
 ch1_pantheon:{id:'ch1_pantheon',title:'Chapter I — Beneath the Watching Peaks',deityId:'dharmic_observer',cutsceneId:'pantheon_to_nimbus',bossId:'cinder_warden',next:'ch2_covenant'},
 ch2_covenant:{id:'ch2_covenant',title:'Chapter II — Scales of Ash',deityId:'abrahamic_judge',cutsceneId:'flight_corridor_judgment',bossId:'covenant_warden',next:'ch3_lineage'},
 ch3_lineage:{id:'ch3_lineage',title:'Chapter III — Echoes of the Soil',deityId:'african_ancestral',cutsceneId:'nimbus_descent_lineage',bossId:'lineage_guardian',next:null}
});
const clone=value=>value&&typeof value==='object'?JSON.parse(JSON.stringify(value)):{};
export function createStoryManager(existingSave={},storage=globalThis.localStorage){
 let loaded={},legacyRpgSave={};try{const raw=storage?.getItem(SAVE_KEY);if(raw){const parsed=JSON.parse(raw);if(parsed&&parsed.version===1)loaded=parsed;}}catch{}
 try{const raw=storage?.getItem(RPG_SAVE_KEY);if(raw){const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))legacyRpgSave=parsed;}}catch{}
 let state={...clone(legacyRpgSave),...clone(existingSave),...loaded,version:1,chapterId:loaded.chapterId||existingSave.chapterId||'ch1_pantheon',rpgSave:{...clone(legacyRpgSave),...clone(existingSave.rpgSave),...clone(loaded.rpgSave)},flags:{...clone(legacyRpgSave.flags),...clone(existingSave.flags),...clone(loaded.flags)},favor:{...clone(existingSave.favor),...clone(loaded.favor)},defeatedBosses:[...new Set([...(legacyRpgSave.defeatedBosses||[]),...(existingSave.defeatedBosses||[]),...(loaded.defeatedBosses||[])])]};
 const persist=()=>{try{storage?.setItem(SAVE_KEY,JSON.stringify(state));}catch{}};
 return {
  getChapter:()=>CHAPTER_GRAPH[state.chapterId]||CHAPTER_GRAPH.ch1_pantheon,
  getState:()=>clone(state),
  setFlag(key,value=true){state.flags[key]=value;persist();},
  addFavor(id,delta=1){state.favor[id]=(Number(state.favor[id])||0)+delta;persist();return state.favor[id];},
  recordBossDefeat(id){if(!state.defeatedBosses.includes(id))state.defeatedBosses.push(id);const ch=CHAPTER_GRAPH[state.chapterId];if(ch?.next)state.chapterId=ch.next;persist();return this.getChapter();},
  mergeExternalSave(patch){state={...state,...clone(patch),version:1,rpgSave:{...state.rpgSave,...clone(patch.rpgSave)},flags:{...state.flags,...clone(patch.flags)},favor:{...state.favor,...clone(patch.favor)}};persist();},
  persist
 };
}
