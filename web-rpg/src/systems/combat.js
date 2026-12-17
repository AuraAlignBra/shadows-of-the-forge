import {ENEMIES,SKILLS} from '../data/content.js';
import {sfx} from '../core/audio.js';
export function makeEnemy(id){const d=ENEMIES[id];return {id,...d,maxHp:d.hp,hp:d.hp};}
export function playerAttack(p,e,skill=null){
 const raw=skill?Math.floor(p.atk*skill.power):p.atk+Math.floor(Math.random()*5);
 const crit=!skill&&Math.random()<.13, dmg=Math.max(1,Math.floor(raw*(crit?1.7:1))-e.def);
 e.hp=Math.max(0,e.hp-dmg);sfx.hit();return {dmg,crit,dead:e.hp<=0};
}
export function enemyAttack(p,e,guard=false){const raw=Math.max(1,e.atk-p.def+Math.floor(Math.random()*3));const dmg=guard?Math.max(1,Math.floor(raw*.4)):raw;p.hp=Math.max(0,p.hp-dmg);sfx.hit();return dmg;}
export {SKILLS};