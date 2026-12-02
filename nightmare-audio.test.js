const test=require('node:test'),assert=require('node:assert/strict');
const {profile,HeartbeatClock,playHeartbeat}=require('./nightmare-audio');
const {Atmosphere}=require('./nightmare-audio');
test('spatial ambience pans toward the source, attenuates walls, and stays silent while paused',()=>{
 const pans=[],volumes=[],sources=[];const node=()=>({connect(){return this},disconnect(){}}),param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(v){volumes.push(v)}});
 const ctx={state:'running',currentTime:0,destination:{},createGain:()=>({...node(),gain:param()}),createBiquadFilter:()=>({...node(),frequency:param()}),createStereoPanner(){const p={...node(),pan:param()};pans.push(p);return p},createOscillator(){const s={...node(),frequency:param(),start(){sources.push(this)},stop(){}};return s}};
 const a={id:'F1',role:'finder',x:0,y:0,z:0,yaw:0,state:'healthy'},s={id:'S',role:'santa',x:4,y:0,z:0},game={time:0,agents:[a,s],santa:s,los:()=>true},sound=new Atmosphere();sound.update(ctx,game,a,false);assert.equal(sources.length,0);sound.update(ctx,game,a,true);assert.equal(sources.length,1);assert.equal(pans[0].pan.value,1);const clearVolume=Math.max(...volumes);volumes.length=0;game.time=1;s.x=-4;game.los=()=>false;sound.update(ctx,game,a,true);assert.equal(pans[1].pan.value,-1);assert.ok(Math.max(...volumes)<clearVolume*.3);game.time=2;sound.update(ctx,game,a,false);assert.equal(sources.length,2);sound.reset();assert.equal(sound.positions.size,0);
});
test('straight-line proximity raises heart rate from 62 to 174 BPM',()=>{
 assert.equal(profile(30).bpm,62);assert.equal(profile(14).bpm,62);
 assert.equal(profile(7).bpm,118);assert.equal(profile(0).bpm,174);
 for(let d=14;d>0;d-=.1)assert.ok(profile(d-.1).bpm>=profile(d).bpm);
});
test('audible and visual clock accelerates immediately with proximity',()=>{
 function count(bpm){const clock=new HeartbeatClock();let beats=0;for(let i=0;i<600;i++)beats+=clock.advance(1/60,bpm);return beats}
 assert.equal(count(62),11);assert.equal(count(174),30);
 const clock=new HeartbeatClock();clock.advance(0,62);clock.advance(.3,62);
 let delay=0;while(!clock.advance(.01,174)&&delay<1)delay+=.01;
 assert.ok(delay<.25,'approach updates the ongoing beat phase');
});
test('original heartbeat uses only 70Hz and 49Hz sine thumps, 140ms apart',()=>{
 const notes=[];const ctx={state:'running',currentTime:10,destination:{},createOscillator(){const n={};notes.push(n);return {set type(v){n.type=v},frequency:{setValueAtTime(v){n.hz=v},exponentialRampToValueAtTime(){}},connect(){return this},disconnect(){},start(t){n.start=t},stop(){}}},createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){return this},disconnect(){}}}};
 playHeartbeat(ctx,1,174);assert.deepEqual(notes.map(n=>n.hz),[70,49]);assert.ok(notes.every(n=>n.type==='sine'));assert.ok(Math.abs(notes[1].start-notes[0].start-.14)<1e-9);
 ctx.state='suspended';playHeartbeat(ctx,1);assert.equal(notes.length,2);
});
