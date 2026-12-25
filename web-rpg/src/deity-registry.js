export const DEITY_MOODS = Object.freeze({ WATCHING:'WATCHING', JUDGMENT:'JUDGMENT', WRATH:'WRATH', FAVOR:'FAVOR' });
export const DEITY_REGISTRY = Object.freeze([
 {id:'dharmic_observer',tradition:'Celestial Myth',name:'The Colossus Watches',title:'The Watcher Beyond Heaven',teaching:'The mountain remembers every oath; only the living may break the seal.',palette:{primary:0xffbe4f,rim:0xff9b38,fogTint:0x14110d},peak:{x:0,y:68,z:-260,scale:1.45}},
 {id:'abrahamic_judge',tradition:'Abrahamic',name:'Pillar of Covenant',title:'Keeper of the Measure',teaching:'Justice demands accountability; mercy tempers the edge of law.',palette:{primary:0xf4e4bc,rim:0xc9a24d,fogTint:0x11141c},peak:{x:-115,y:56,z:-235,scale:1.12}},
 {id:'african_ancestral',tradition:'Indigenous African / Ubuntu',name:'Inkosi yezizwe',title:'Root of the Lineage',teaching:'I am because we are; no crown stands unbroken without its soil.',palette:{primary:0xe07a3f,rim:0x9e3b24,fogTint:0x170f0c},peak:{x:115,y:56,z:-235,scale:1.12}},
 {id:'tao_void',tradition:'Taoist / Non-Dual',name:'Wu-Wei Sovereign',title:'Unmoving Pivot',teaching:'Yield to force until it spends itself; the empty vessel holds the sky.',palette:{primary:0x8ecae6,rim:0x4895ef,fogTint:0x0c131a},peak:{x:0,y:82,z:-290,scale:1.25}}
]);
export function createDeityMoodController(entries=[]){
 let mood=DEITY_MOODS.WATCHING,intensity=.35;
 const config={
  WATCHING:{speed:3.2,opacity:.06,emissive:.45},
  JUDGMENT:{speed:5,opacity:.11,emissive:.75},
  WRATH:{speed:8.5,opacity:.16,emissive:1.15},
  FAVOR:{speed:2.4,opacity:.09,emissive:.65}
 };
 return {
  setMood(next,value=.6){if(config[next])mood=next;intensity=Math.max(0,Math.min(1,Number(value)||0));},
  getState(){return {mood,intensity};},
  update(time){const c=config[mood];entries.forEach((entry,i)=>{const pulse=.5+.5*Math.sin(time*c.speed+i*1.3);if(entry.eyeMat){entry.eyeMat.emissiveIntensity=c.emissive*(.6+pulse*.6)*(.6+intensity*.6);}if(entry.coneMat)entry.coneMat.opacity=c.opacity*(.65+pulse*.35);if(entry.cone)entry.cone.rotation.z=Math.sin(time*.35+i*1.4)*(.16+intensity*.14);if(entry.light)entry.light.intensity=(entry.baseLight||1)*(.65+pulse*.7);});}
 };
}
