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
class Atmosphere{
 constructor(){this.positions=new Map();this.steps=new Map();this.lastDrone=-Infinity}
 reset(){this.positions.clear();this.steps.clear();this.lastDrone=-Infinity}
 update(ctx,game,listener,enabled){
  if(!ctx||ctx.state!=='running'||!enabled){this.positions.clear();return}
  const emit=(actor,hz,volume,duration,noise=false)=>{const dx=actor.x-listener.x,dz=actor.z-listener.z,dy=(actor.y||0)-(listener.y||0),distance=Math.hypot(dx,dy,dz);if(distance>15||distance<.05)return;
   const attenuation=1/(1+distance*.5)*(game.los(listener,actor)?1:.2),gain=ctx.createGain(),pan=ctx.createStereoPanner?.(),filter=ctx.createBiquadFilter(),t=ctx.currentTime;
   filter.type='lowpass';filter.frequency.value=noise?450:110;gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*attenuation),t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
   let source;if(noise){if(!this.noise){this.noise=ctx.createBuffer(1,ctx.sampleRate*.16,ctx.sampleRate);const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/data.length*5)}source=ctx.createBufferSource();source.buffer=this.noise}else{source=ctx.createOscillator();source.type='sine';source.frequency.value=hz}
   source.connect(filter).connect(gain);if(pan){pan.pan.value=Math.max(-1,Math.min(1,(dx*Math.cos(listener.yaw)+dz*Math.sin(listener.yaw))/Math.max(.01,distance)));gain.connect(pan).connect(ctx.destination)}else gain.connect(ctx.destination);
   source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();pan?.disconnect()};source.start(t);source.stop(t+duration+.02);
  };
  for(const a of game.agents){const prev=this.positions.get(a.id);this.positions.set(a.id,{x:a.x,y:a.y,z:a.z});if(a===listener||a.role==='santa'||!['healthy','injured'].includes(a.state)||!prev)continue;const d=Math.hypot(a.x-prev.x,a.z-prev.z);if(d>1)continue;const stride=(this.steps.get(a.id)||0)+d;if(stride>.95){emit(a,80,.2,.16,true);this.steps.set(a.id,0)}else this.steps.set(a.id,stride)}
  if(listener.role!=='santa'&&game.time-this.lastDrone>.6){this.lastDrone=game.time;emit(game.santa,38+(game.santa.pursuitBlend||0)*8,.08,.7)}
 }
}
root.NightmareAudio={profile,HeartbeatClock,playHeartbeat,playPickup,Atmosphere};
if(typeof module!=='undefined')module.exports=root.NightmareAudio;
})(typeof globalThis!=='undefined'?globalThis:window);
