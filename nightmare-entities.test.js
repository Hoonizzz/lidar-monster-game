const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const E=require('./nightmare-entities'),{Game}=require('./nightmare-engine');
const read=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
const monster=E.parseGLB(read('lidar_monster.glb')),blueprint=E.parseGLB(read('forgotten_blueprint.glb'));
monster.samples=E.attachSamples(monster,E.parseNPY(read('lidar_monster_points.npy')));blueprint.samples=E.samplesFromMesh(blueprint,1000);
test('provided GLBs retain all 12 monster and 7 blueprint parts; PLY and NPY agree',()=>{
 assert.equal(monster.parts.length,12);assert.equal(blueprint.parts.length,7);assert.ok(monster.parts.some(p=>p.name==='crest'));assert.equal(monster.parts.filter(p=>/claw/.test(p.name)).length,6);
 const a=E.parseNPY(read('lidar_monster_points.npy')),b=E.parsePLY(read('lidar_monster.ply'));assert.equal(a.length,42000);assert.equal(b.length,a.length);for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<1e-5);
});
test('actual mesh rays preserve openings rather than filling the body with spheres',()=>{
 const m=new E.Entity(monster,'S','monster').pose({x:0,y:0,z:0,yaw:0},0);let hits=0,gaps=0,crest=0;
 for(let y=.15;y<1.85;y+=.03)for(let x=-.55;x<.55;x+=.025){const hit=m.raycast(x,y,-2,0,0,1,4);if(hit){hits++;if(y>1.55)crest++}else if(Math.abs(x)<.23&&y>.3&&y<1.4)gaps++}
 assert.ok(hits>200);assert.ok(gaps>30);assert.ok(crest>10);assert.equal(m.raycast(0,3,-2,0,0,1,4),null);
});
test('transforms preserve world distances, narrow arms retract and blueprint surface is scannable',()=>{
 const a={x:7,y:4,z:11,yaw:1.3},m=new E.Entity(monster,'S','monster').pose(a,2,1),p=E.matrix({x:3,y:4,z:9,yaw:.7,tilt:.2,sx:.4,sy:1.4,sz:.9}),v=[.4,1.2,-.3],out=E.point(E.inverse(p),...E.point(p,...v));out.forEach((x,i)=>assert.ok(Math.abs(x-v[i])<1e-5));
 const arm=m.parts.find(p=>p.name==='arm1'),width=Math.hypot(arm.matrix[0],arm.matrix[2]);m.pose({...a,armRetraction:.35},2,1);assert.ok(Math.hypot(arm.matrix[0],arm.matrix[2])<width*.36);
 const b=new E.Entity(blueprint,'paper1','blueprint').pose({x:0,y:0,z:0},0);let count=0;for(const p of b.nextSamples(1000)){const d=Math.hypot(p[0],p[1]-1,p[2]+2),hit=b.raycast(0,1,-2,p[0]/d,(p[1]-1)/d,(p[2]+2)/d,3);if(hit){assert.equal(hit.itemId,'paper1');count++}}assert.ok(count>900);
});
test('bounded monster trails stay at sampled world positions and expire after three seconds',()=>{
 const c=new E.TrailCloud(2);c.add(1,2,3,0);c.add(4,5,6,1);c.add(7,8,9,2);assert.equal(c.count,2);assert.equal(c.pack(2)[0],4);assert.equal(c.pack(4).length,8);assert.equal(c.pack(5).length,0);
});
test('clues raise aggression, trigger final pursuit and retain last known position',()=>{
 const g=new Game({seed:42,randomSpawns:false}),a=g.agents[0];for(const p of g.papers){Object.assign(a,{x:p.x,z:p.z,y:p.y||0});p.revealed=true;a.memory.objects.set(p.id,{...p});g.interact(a,.1,true)}assert.equal(g.collected,3);assert.equal(g.santa.aggression,3);assert.equal(g.finalPursuit,true);assert.equal(g.open,true);assert.ok(g.events.some(e=>e.type==='final-pursuit'));const last={...g.santa.lastSeen};a.x+=10;assert.equal(g.santa.lastSeen.x,last.x);
});
test('monster transitions through idle, patrol, investigate, chase and last-seen search',()=>{
 const g=new Game({seed:12,randomSpawns:false}),s=g.santa,a=g.agents[0];for(const b of g.agents)if(b!==s)b.state='escaped';g.santaThink();assert.equal(s.monsterState,'idle');g.time=2;g.santaThink();assert.equal(s.monsterState,'patrol');
 Object.assign(s,{x:15,z:15,yaw:0,lastSeen:null});Object.assign(a,{x:18,z:15,state:'healthy',track:[{x:17.7,z:15},{x:18,z:15}]});g.santaThink();assert.equal(s.monsterState,'investigate');g.time+=.3;g.santaThink();assert.equal(s.monsterState,'investigate');
 s.yaw=Math.PI/2;g.santaThink();assert.equal(s.monsterState,'chase');a.x=2;a.z=2;g.time+=.3;g.santaThink();assert.equal(s.monsterState,'search');assert.equal(s.lastSeen.x,18);
});
