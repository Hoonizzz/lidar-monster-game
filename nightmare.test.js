const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {Game}=require('./nightmare-engine');
const source=fs.readFileSync('nightmare-game.js','utf8');
const solids=new Function(source.slice(source.indexOf('const MAP_SIZE='),source.indexOf('const clamp='))+'return solids;')();
const make=()=>new Game({solids,seed:185749,randomSpawns:false});
test('fixed 36m layout: all starts and objectives reachable; local knowledge stays private',()=>{
 const g=make();assert.equal(g.size,36);assert.equal(g.agents.length,5);assert.equal(g.agents.filter(a=>a.role==='finder').length,2);g.validate();
 const a=g.agents[0],b=g.agents[1];g.sense(a);assert.ok(a.memory.cells.size>0);assert.equal(b.memory.cells.size,0);assert.equal(a.memory.objects.has('paper3'),false);
 assert.equal(g.los({x:11,z:12},{x:13,z:12}),false);
 const path=g.pathTo(a,g.bin,true);assert.ok(path.length>0);assert.ok(path.length*.5>Math.hypot(g.bin.x-a.x,g.bin.z-a.z));
});
test('finder pulse respects cone, range, occlusion and finite charges; healer cannot reveal papers',()=>{
 const g=make(),a=g.agents[0],p=g.papers[0];Object.assign(a,{x:p.x,z:p.z+1,yaw:0});assert.equal(p.revealed,false);assert.equal(g.pulse(a),true);assert.equal(p.revealed,true);assert.equal(a.pulses,1);assert.equal(a.pulseUntil,3);assert.equal(g.pulse(a),false);
 const h=g.agents[2];Object.assign(h,{x:g.papers[1].x,z:g.papers[1].z+1,yaw:0});g.pulse(h);assert.equal(g.papers[1].revealed,false);
 const b=g.agents[1];Object.assign(b,{x:11,z:12,yaw:Math.PI/2});Object.assign(g.papers[2],{x:13,z:12});g.pulse(b);assert.equal(g.papers[2].revealed,false);
});
test('collect three papers, unlock exit, escape and record perfect victory',()=>{
 const g=make(),a=g.agents[0];for(const p of g.papers){p.revealed=true;a.memory.objects.set(p.id,{...p});a.x=p.x;a.z=p.z;g.interact(a,.1,true)}assert.equal(g.collected,3);assert.equal(g.open,true);
 for(const b of g.agents.slice(0,4)){b.x=g.exit.x;b.z=g.exit.z;g.interact(b,.1,true)}g.checkEnd();assert.match(g.reason,/Perfect victory/);assert.equal(g.ended,true);
});
test('damage has cooldown; second hit downs; Santa captures and deposits at the bin',()=>{
 const g=make(),a=g.agents[0],s=g.santa;Object.assign(a,{x:30,z:30});Object.assign(s,{x:30,z:31,yaw:0});assert.equal(g.hit(a),true);assert.equal(a.state,'injured');assert.equal(g.hit(a),false);g.time=3;g.hit(a);assert.equal(a.state,'downed');s.z=30.5;g.santaThink();assert.equal(a.state,'carried');assert.equal(s.carrying,a.id);s.x=g.bin.x;s.z=g.bin.z;g.tick(.1,'F1');assert.equal(a.state,'captive');assert.ok(a.deadline>g.time);
});
test('rescue requires continuous five seconds; interruption resets progress; rescued survivor is injured',()=>{
 const g=make(),a=g.agents[0],h=g.agents[2];Object.assign(g.santa,{x:3,z:3});Object.assign(a,{state:'captive',hp:0,x:g.bin.x,z:g.bin.z,deadline:30});Object.assign(h,{x:g.bin.x-1,z:g.bin.z});g.interact(h,2,true);assert.equal(a.rescueProgress,2);
 // With no interaction on the next tick, progress must be discarded.
 g.tick(.1,h.id,{scan:false});assert.equal(a.rescueProgress,0);for(let i=0;i<50;i++){g.time+=.1;g.interact(h,.101,true)}assert.equal(a.state,'injured');assert.equal(a.hp,1);assert.equal(h.stats.rescues,1);
});
test('healer potions: effective healing, 4s +30% boost, cooldown and no stacking',()=>{
 const g=make(),h=g.agents[2];Object.assign(h,{hp:1,state:'injured'});assert.equal(g.dropPotion(h,'heal'),true);assert.equal(g.dropPotion(h,'boost'),false);g.tick(1,h.id,{scan:false});assert.equal(h.hp,2);assert.equal(h.stats.healing,1);g.time=13;assert.equal(g.dropPotion(h,'boost'),true);g.tick(1,h.id,{scan:false});assert.equal(h.boostUntil,g.time+4);assert.equal(h.stats.boosts,1);const x=h.x;g.move(h,1,0,1,1);assert.ok(Math.abs(h.x-x-1.3)<1e-6);
});
test('Santa loses direct tracking behind walls and follows last observed position',()=>{
 const g=make(),s=g.santa,a=g.agents[0];for(const b of g.agents.slice(1,4))b.state='escaped';Object.assign(s,{x:10,z:12,yaw:Math.PI/2});Object.assign(a,{x:11,z:12});g.santaThink();assert.equal(s.detected,true);assert.equal(s.lastSeen.x,11);a.x=13;g.time=1;g.santaThink();assert.equal(s.detected,false);assert.equal(s.goal.x,11);assert.equal(g.rules.santaSpeed*g.rules.chaseMultiplier,.804);
});
test('candy cane stops at walls, has finite ammunition, and hits visible survivors',()=>{
 const g=make();g.santa.think=Infinity;for(const a of g.agents)a.think=Infinity;g.projectiles=[{x:11,z:12,dx:1,dz:0,life:2}];g.tick(.4,'F1');assert.equal(g.projectiles.length,0);
 const a=g.agents[0];Object.assign(a,{x:5,z:5});g.projectiles=[{x:4.3,z:5,dx:1,dz:0,life:2}];g.tick(.1,'F1');assert.equal(a.hp,1);assert.equal(g.santa.ammo,5);
});
test('timeout and reset work; depleted pulses do not cause defeat',()=>{
 const g=make();for(const a of g.agents.filter(a=>a.role==='finder'))a.pulses=0;g.checkEnd();assert.equal(g.ended,false);g.reset();assert.equal(g.ended,false);assert.equal(g.agents[0].pulses,2);assert.equal(g.santa.ammo,5);g.time=g.rules.matchTime;g.checkEnd();assert.equal(g.reason,'Monster victory');
});
test('all autonomous roles leave their starts without crossing geometry',()=>{
 const g=make(),starts=g.agents.map(a=>({x:a.x,z:a.z}));for(let i=0;i<300;i++)g.tick(.1,null);for(let i=0;i<g.agents.length;i++){const a=g.agents[i];assert.ok(Math.hypot(a.x-starts[i].x,a.z-starts[i].z)>1,a.id+' must move');assert.equal(g.blocked(a.x,a.z,.25),false,a.id+' remains outside walls');assert.ok(a.track.length>0)}
});
test('active bodies keep physical separation without entering a wall',()=>{
 const g=make(),a=g.agents[0],b=g.agents[1];Object.assign(a,{x:5,z:5});Object.assign(b,{x:5,z:5});g.separateAgents();assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=.539);assert.equal(g.blocked(a.x,a.z,.27),false);assert.equal(g.blocked(b.x,b.z,.27),false);
});
test('basic scan finds and collects paper with no pulses, and collection restores charge',()=>{
 const g=make(),a=g.agents[0],p=g.papers[0];Object.assign(a,{x:p.x,z:p.z+1,yaw:0,pulses:0,scanCharge:100});g.sense(a);assert.equal(p.revealed,true);assert.ok(a.memory.objects.has(p.id));g.interact(a,.1,true);assert.equal(p.collected,true);assert.equal(a.scanCharge,20100);assert.equal(a.pulses,0);
});
test('scan charge drains only on use, clamps at zero, and refills from potions up to capacity',()=>{
 const g=make(),a=g.agents[0],h=g.agents[2];g.tick(.1,a.id,{scan:false});assert.equal(a.scanCharge,60000);g.tick(1,a.id,{scan:true});assert.equal(a.scanCharge,59600);a.scanCharge=1;g.tick(.1,a.id,{scan:true});assert.equal(a.scanCharge,0);
 g.potions.push({id:'charge-test',type:'heal',x:a.x,z:a.z,owner:h.id,ready:0,expires:100});g.tick(.1,a.id,{scan:false});assert.equal(a.scanCharge,20000);assert.equal(a.hp,2);assert.equal(h.stats.healing,0);assert.equal(g.potions.some(p=>p.id==='charge-test'),false);
 a.scanCharge=59900;g.refillScan(a);assert.equal(a.scanCharge,60000);g.reset();assert.equal(g.agents[0].scanCharge,60000);
});
test('stalled followers avoid the failed edge and resume along another valid route',()=>{
 const g=make(),a=g.santa;Object.assign(a,{x:3.25,y:0,z:3.25});g.plan(a,{x:5.25,y:0,z:3.25},'Patrolling',true);const original=g.move;
 g.move=()=>{};for(let i=0;i<25;i++)g.follow(a,.1,.67);assert.ok(a.blockedEdges.size>0);assert.ok(g.events.some(e=>e.type==='repath'));assert.equal(a.x,3.25);assert.equal(a.z,3.25);
 g.move=original;for(let i=0;i<80;i++)g.follow(a,.1,.67);assert.ok(Math.hypot(a.x-3.25,a.z-3.25)>.5);assert.equal(g.blocked(a.x,a.z),false);
});
test('random starts are safe, separated and repeatable with an explicit seed',()=>{
 const a=new Game({solids,seed:12}),b=new Game({solids,seed:12}),c=new Game({solids,seed:13});const positions=g=>g.agents.map(a=>[a.x,a.y,a.z]);assert.deepEqual(positions(a),positions(b));assert.notDeepEqual(positions(a),positions(c));
 for(const agent of a.agents)assert.equal(a.blocked(agent.x,agent.z,.3,agent.y),false);for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)assert.ok(Math.hypot(a.agents[i].x-a.agents[j].x,a.agents[i].z-a.agents[j].z)>=2.5);
 const unseeded=new Game({solids}),first=positions(unseeded);unseeded.reset();assert.notDeepEqual(first,positions(unseeded));
});
