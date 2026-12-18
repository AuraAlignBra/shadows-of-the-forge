import {ITEMS} from '../data/content.js';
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
 if(player.hp!==undefined)player.hp=Math.min(player.hp,player.maxHp??100);
 if(player.mp!==undefined)player.mp=Math.min(player.mp,player.maxMp??28);
 if(typeof value.weapon==='string'&&ITEMS[value.weapon]?.type==='weapon')player.weapon=value.weapon;
 if(typeof value.armor==='string'&&ITEMS[value.armor]?.type==='armor')player.armor=value.armor;
 if(value.weapon===null)player.weapon=null;if(value.armor===null)player.armor=null;
 if(record(value.items)){
  player.items={};
  for(const [key,count] of Object.entries(value.items)){
   if(ITEMS[key]?.type==='consumable'&&Number.isFinite(count)&&count>=0)player.items[key]=Math.min(999,Math.floor(count));
  }
 }
 return player;
}
export function save(data){
 try{
  if(!record(data))return false;
  const player=sanitizePlayer(data.player);if(!player)return false;
  const safe={...data,player,map:MAPS.has(data.map)?data.map:'town',quest:QUESTS.has(data.quest)?data.quest:'none',sideQuest:QUESTS.has(data.sideQuest)?data.sideQuest:'none',hasKey:!!data.hasKey,wardenDead:!!data.wardenDead,deadObjects:Array.isArray(data.deadObjects)?data.deadObjects.filter(v=>typeof v==='string').slice(0,500):[],loreFound:Array.isArray(data.loreFound)?data.loreFound.filter(v=>typeof v==='string').slice(0,100):[]};
  localStorage.setItem(KEY,JSON.stringify(safe));return true;
 }
 catch{return false;}
}
export function load(){
 try{
  const raw=localStorage.getItem(KEY);if(!raw)return null;
  const value=JSON.parse(raw);if(!record(value))return null;
  const player=sanitizePlayer(value.player);if(!player)return null;
  return {
   ...value,version:value.version===2?2:undefined,player,map:MAPS.has(value.map)?value.map:'town',
   quest:QUESTS.has(value.quest)?value.quest:'none',
   sideQuest:QUESTS.has(value.sideQuest)?value.sideQuest:'none',
   hasKey:!!value.hasKey,wardenDead:!!value.wardenDead,
   deadObjects:Array.isArray(value.deadObjects)?value.deadObjects.filter(v=>typeof v==='string').slice(0,500):[],
   loreFound:Array.isArray(value.loreFound)?value.loreFound.filter(v=>typeof v==='string').slice(0,100):[]
  };
 }catch{return null;}
}
export function clear(){try{localStorage.removeItem(KEY);return true;}catch{return false;}}
