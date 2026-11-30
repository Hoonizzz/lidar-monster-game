/* Original heartbeat plus item pickup feedback. No repeating clue beeps. */
(function(root){'use strict';
function profile(distance){const danger=Math.max(0,Math.min(1,1-distance/14));return {danger,bpm:Math.round(62+danger*112)}}
class HeartbeatClock{
 constructor(){this.reset()}
 reset(){this.phase=1}
 advance(dt,bpm){this.phase+=Math.max(0,dt)*bpm/60;if(this.phase<1)return false;this.phase%=1;return true}
}
function playHeartbeat(ctx,danger){
 if(!ctx||ctx.state!=='running')return;
 function thump(t,freq,vol){
  const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';
  osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(Math.max(28,freq*.52),t+.14);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(vol,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.2);
  osc.connect(gain).connect(ctx.destination);osc.onended=()=>{osc.disconnect();gain.disconnect()};osc.start(t);osc.stop(t+.22);
 }
 const t=ctx.currentTime+.01;
 thump(t,70,Math.min(.95,(.06+danger*.19)*6));thump(t+.14,49,Math.min(.8,(.035+danger*.12)*6));
}
function playPickup(ctx){
 if(!ctx||ctx.state!=='running')return;
 for(const [i,hz] of [660,880,1320].entries()){
  const oscillator=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+.01+i*.065;
  oscillator.type='sine';oscillator.frequency.setValueAtTime(hz,t);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.18,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+.15);
  oscillator.connect(gain).connect(ctx.destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};oscillator.start(t);oscillator.stop(t+.16);
 }
}
root.NightmareAudio={profile,HeartbeatClock,playHeartbeat,playPickup};
if(typeof module!=='undefined')module.exports=root.NightmareAudio;
})(typeof globalThis!=='undefined'?globalThis:window);
