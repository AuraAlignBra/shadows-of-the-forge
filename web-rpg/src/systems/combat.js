import {ENEMIES,SKILLS} from '../data/content.js';
import {sfx} from '../core/audio.js';
export function makeEnemy(id){const d=ENEMIES[id];return {id,...d,maxHp:d.hp,hp:d.hp,maxPosture:id==='boss'?120:id==='knight'?72:48,posture:0,turns:0,lastHeavy:false,enraged:false,phase:1};}
export function bossPhase(enemy){if(!enemy||enemy.id!=='boss')return 1;const ratio=enemy.hp/Math.max(1,enemy.maxHp);return ratio<=.33?3:ratio<=.66?2:1;}
function applyPlayerHit(e,raw,postureGain,crit=false,multiplier=1){
 const dmg=Math.max(1,Math.floor(raw*(crit?1.7:1)*multiplier)-e.def);
 e.hp=Math.max(0,e.hp-dmg);const postureMax=e.maxPosture||100;e.posture=Math.min(postureMax,(e.posture||0)+postureGain);const staggered=e.posture>=postureMax;if(staggered)e.posture=0;sfx.hit();return {dmg,crit,dead:e.hp<=0,staggered,posture:e.posture,postureMax};
}
export function playerAttack(p,e,skill=null,combo=1,bonus=1){
 const raw=skill?Math.floor(p.atk*skill.power):p.atk+Math.floor(Math.random()*5);
 const crit=!skill&&Math.random()<.13;
 const chain=skill?1:([1,1.08,1.18,1.38][Math.max(1,Math.min(4,combo))-1]||1);
 return applyPlayerHit(e,raw,skill?26:14,crit,chain*bonus);
}
export function playerHeavyAttack(p,e){
 return applyPlayerHit(e,Math.floor(p.atk*1.65),34,false);
}
export function playerForgeAscension(p,e){
 return applyPlayerHit(e,Math.floor(p.atk*2.65),72,false);
}
export function enemyAttack(p,e,guard=false){const turn=e.turns++;e.phase=bossPhase(e);e.lastHeavy=(e.id==='boss'?(e.phase===3?turn%2===1:turn%3===2):(e.id==='husk'||e.id==='knight')&&turn%3===2);e.lastDrain=e.id==='wisp'&&turn%2===1;e.lastDrainAmount=0;e.enraged=e.id==='boss'&&e.phase>=2;let raw=Math.max(1,e.atk-p.def+Math.floor(Math.random()*3));if(e.lastHeavy)raw=Math.ceil(raw*(e.id==='boss'?(e.phase===3?1.9:1.65):e.id==='knight'?1.5:1.35));if(e.enraged)raw=Math.ceil(raw*1.2);if(e.lastDrain){e.lastDrainAmount=Math.min(p.mp||0,3);p.mp=Math.max(0,(p.mp||0)-e.lastDrainAmount);}const dmg=guard?Math.max(1,Math.floor(raw*.4)):raw;p.hp=Math.max(0,p.hp-dmg);sfx.hit();return dmg;}
export {SKILLS};
export function resolveParry(enemy){if(!enemy)return 0;enemy.turns=(enemy.turns||0)+1;return enemy.id==='boss'?.62:1.1;}

export function playerMend(p){
 const skill=SKILLS.mend;
 if((p.mp||0)<skill.cost)return {healed:0,reason:'mp'};
 if(p.hp>=p.maxHp)return {healed:0,reason:'full'};
 p.mp-=skill.cost;const healed=Math.min(skill.heal,p.maxHp-p.hp);p.hp+=healed;
 return {healed,mpSpent:skill.cost,reason:null};
}


export function tickEnemyStagger(combat, dt) {
  if (!combat) return false;
  const elapsed = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const remaining = Number.isFinite(combat.enemyStaggerTimer) ? combat.enemyStaggerTimer : 0;
  combat.enemyStaggerTimer = Math.max(0, remaining - elapsed);
  return combat.enemyStaggerTimer > 0;
}
