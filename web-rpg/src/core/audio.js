let ctx,muted=false;
export function setMuted(value){muted=!!value;}
export function tone(freq=440,duration=.09,type='sine',volume=.035){
 if(muted)return;
 try{ctx ||= new (window.AudioContext||window.webkitAudioContext)(); if(ctx.state==='suspended')ctx.resume(); const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(volume,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+duration);}catch{}
}
export const sfx={hit(){tone(115,.12,'sawtooth');},heal(){tone(620,.18);tone(880,.22);},coin(){tone(920,.07);tone(1240,.12);},win(){[440,554,659,880].forEach((n,i)=>setTimeout(()=>tone(n,.24),i*130));},step(){tone(180,.025,'triangle',.008);}};