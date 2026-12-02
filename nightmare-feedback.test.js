const test=require('node:test'),assert=require('node:assert/strict'),{DamageFeedback}=require('./nightmare-feedback'),{Game}=require('./nightmare-engine');
test('only confirmed damage to the viewed player triggers the flash and shake',()=>{
 const g=new Game({seed:12,randomSpawns:false}),a=g.agents[0],f=new DamageFeedback();f.reset(g.events,a.id);assert.equal(f.frame(g.events,a.id,0).opacity,0);g.hit(g.agents[1]);assert.equal(f.frame(g.events,a.id,1).opacity,0);assert.equal(g.hit(a),true);const hit=f.frame(g.events,a.id,2);assert.ok(hit.opacity>.8);assert.ok(Math.abs(hit.x)>1);assert.equal(g.hit(a),false);const faded=f.frame(g.events,a.id,2.2);assert.ok(faded.opacity<hit.opacity,'immune attacks must not restart the feedback');assert.equal(a.hp,1);
});
test('shake stops quickly and the red gradient fully clears without another hit',()=>{
 const event={type:'hit',agent:'F1'},f=new DamageFeedback();f.reset([],'F1');const peak=f.frame([event],'F1',10);assert.ok(peak.opacity>0);const stillRed=f.frame([event],'F1',10.4);assert.ok(stillRed.opacity>0);assert.equal(stillRed.scale,1);assert.equal(stillRed.x,0);const done=f.frame([event],'F1',11);assert.deepEqual(done,{opacity:0,x:0,y:0,angle:0,scale:1});
});
test('switching views and restarting do not replay old damage',()=>{
 const f=new DamageFeedback(),events=[{type:'hit',agent:'F1'}];f.reset([],'F1');f.frame(events,'F1',0);assert.equal(f.frame(events,'F2',.1).opacity,0);assert.equal(f.frame(events,'F1',.2).opacity,0);f.reset(events,'F1');assert.equal(f.frame(events,'F1',.3).opacity,0);
});
test('reduced-motion preference keeps the red flash while suppressing camera shake',()=>{
 const f=new DamageFeedback();f.reset([],'F1');const hit=f.frame([{type:'hit',agent:'F1'}],'F1',0,true);assert.ok(hit.opacity>.8);assert.equal(hit.x,0);assert.equal(hit.y,0);assert.equal(hit.angle,0);assert.equal(hit.scale,1);
});
