const KEY='shadows-forge-web-save-v1';
const MAPS=new Set(['town','wilds','dungeon']);
const QUESTS=new Set(['none','accepted','done']);
const PLAYER_NUMBERS={
 x:[1.25,22.75],y:[1.25,15.75],hp:[0,9999],maxHp:[1,9999],mp:[0,9999],maxMp:[1,9999],
 atk:[1,999],def:[0,999],spd:[0.1,20],xp:[0,1e9],level:[1,999],gold:[0,1e9]
};
function record(value){return value!==null&&typeof value==='object'&&!Array.isArray(value);}
function boundedNumber(value,min,max){return Number.isFinite(value)?Math.min(max,Math.max(min,value)):null;}
function sanitizePlayer(value){
 if(!record(value))return null;
 const player={};
 for(const [key,[min,max]] of Object.entries(PLAYER_NUMBERS)){
  const n=boundedNumber(value[key],min,max);if(n!==null)player[key]=n;
 }
 if(player.maxHp!==undefined&&player.hp!==undefined)player.hp=Math.min(player.hp,player.maxHp);
 if(player.maxMp!==undefined&&player.mp!==undefined)player.mp=Math.min(player.mp,player.maxMp);
 for(const key of ['weapon','armor'])if(typeof value[key]==='string'||value[key]===null)player[key]=value[key];
 if(record(value.items)){
  player.items={};
  for(const [key,count] of Object.entries(value.items)){
   if(/^[a-z][a-z0-9_-]{0,39}$/i.test(key)&&Number.isFinite(count)&&count>=0)player.items[key]=Math.min(999,count);
  }
 }
 return player;
}
export function save(data){
 try{if(!record(data)||!sanitizePlayer(data.player))return false;localStorage.setItem(KEY,JSON.stringify(data));return true;}
 catch{return false;}
}
export function load(){
 try{
  const raw=localStorage.getItem(KEY);if(!raw)return null;
  const value=JSON.parse(raw);if(!record(value))return null;
  const player=sanitizePlayer(value.player);if(!player)return null;
  return {
   ...value,version:2,player,map:MAPS.has(value.map)?value.map:'town',
   quest:QUESTS.has(value.quest)?value.quest:'none',
   sideQuest:QUESTS.has(value.sideQuest)?value.sideQuest:'none',
   hasKey:!!value.hasKey,wardenDead:!!value.wardenDead,
   deadObjects:Array.isArray(value.deadObjects)?value.deadObjects.filter(v=>typeof v==='string').slice(0,500):[],
   loreFound:Array.isArray(value.loreFound)?value.loreFound.filter(v=>typeof v==='string').slice(0,100):[]
  };
 }catch{return null;}
}
export function clear(){try{localStorage.removeItem(KEY);return true;}catch{return false;}}
