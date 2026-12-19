export const CUTSCENE_STATES=Object.freeze({IDLE:'IDLE',INTRO:'INTRO',ACTIVE:'ACTIVE',TRANSITION:'TRANSITION',COMPLETE:'COMPLETE',SKIPPED:'SKIPPED'});
export function createCutsceneFSM(hooks={}){
 let state=CUTSCENE_STATES.IDLE,current=null,elapsed=0,subtitleIndex=-1;
 const blocking=()=>[CUTSCENE_STATES.INTRO,CUTSCENE_STATES.ACTIVE,CUTSCENE_STATES.TRANSITION].includes(state);
 const finish=terminal=>{if(!current)return;const id=current.id??null;state=terminal;current=null;elapsed=0;subtitleIndex=-1;hooks.onSubtitle?.(null);hooks.onUnlockInput?.();if(terminal===CUTSCENE_STATES.COMPLETE)hooks.onComplete?.(id);else hooks.onSkip?.(id);};
 return {
  getState:()=>state,isBlocking:blocking,
  play(sequence){if(!sequence||!Number.isFinite(sequence.duration)||sequence.duration<=0)throw new TypeError('Cutscene requires a positive duration');if(current)finish(CUTSCENE_STATES.SKIPPED);current=sequence;elapsed=0;subtitleIndex=-1;state=CUTSCENE_STATES.INTRO;hooks.onLockInput?.();hooks.onEnter?.(sequence);},
  skip(){if(current)finish(CUTSCENE_STATES.SKIPPED);},
  update(rawDt){if(!current)return;const dt=Math.min(.05,Math.max(0,Number(rawDt)||0));elapsed+=dt;const total=current.duration,introEnd=current.introDuration??.6,outroStart=Math.max(introEnd,total-(current.outroDuration??.6));state=elapsed<introEnd?CUTSCENE_STATES.INTRO:elapsed<outroStart?CUTSCENE_STATES.ACTIVE:elapsed<total?CUTSCENE_STATES.TRANSITION:CUTSCENE_STATES.COMPLETE;
   const subs=current.subtitles||[];for(let i=subtitleIndex+1;i<subs.length;i++){if(elapsed>=subs[i].at){subtitleIndex=i;hooks.onSubtitle?.(subs[i]);}else break;}
   current.onTick?.(Math.min(1,elapsed/total),elapsed,dt,state);if(elapsed>=total)finish(CUTSCENE_STATES.COMPLETE);
  }
 };
}
