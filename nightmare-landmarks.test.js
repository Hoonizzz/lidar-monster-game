const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const E=require('./nightmare-entities'),L=require('./nightmare-landmarks'),{Game}=require('./nightmare-engine');
const b=fs.readFileSync('Exit_and_Bin.glb'),assets=L.splitAsset(E.parseGLB(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)));
test('provided GLB is split into centered exit and holding-area point-cloud icons',()=>{
 assert.deepEqual(assets.exit.parts.map(p=>p.name),['Door frame','Running figure','Head']);assert.equal(assets.bin.parts.length,3);for(const asset of Object.values(assets)){assert.equal(asset.samples.length,4000);let min=Infinity,max=-Infinity;for(const p of asset.parts)for(let i=1;i<p.triangles.length;i+=3){min=Math.min(min,p.triangles[i]);max=Math.max(max,p.triangles[i])}assert.ok(Math.abs(min)<1e-6);assert.ok(Math.abs(max-.9)<1e-6)}
});
test('icons are non-solid and every ray passes through them',()=>{
 for(const id of ['exit','bin']){const e=new L.Landmark(assets[id],id).pose({x:0,y:0,z:0},0,{x:0,y:1,z:3});assert.equal(e.solid,false);assert.equal(e.raycast(0,1,3,0,0,-1,10),null);assert.equal(e.points().length,12000)}
});
test('LiDAR discovery respects range, cone and physical occlusion, then persists per viewer',()=>{
 const eye={x:0,y:1.15,z:3},basis={forward:[0,0,-1],right:[1,0,0],up:[0,1,0]},e=new L.Landmark(assets.exit,'exit').pose({x:0,y:0,z:0},0,eye);assert.equal(e.scan(eye,basis,9,.25,()=>({t:1}),'F1'),false);assert.equal(e.scan(eye,basis,1,.25,()=>null,'F1'),false);assert.equal(e.scan(eye,basis,9,.25,()=>({t:10}),'F1'),true);assert.ok(e.discovered.has('F1'));assert.equal(e.discovered.has('F2'),false);assert.equal(e.scan(eye,basis,0,0,()=>({t:0}),'F1'),true);
});
test('exit state colors update and locked exits remain physically passable',()=>{
 const e=new L.Landmark(assets.exit,'exit'),p={x:2,y:0,z:2},eye={x:2,y:1,z:4};e.pose(p,0,eye,false);assert.deepEqual(e.color,L.COLORS.locked);e.pose(p,1,eye,true);assert.deepEqual(e.color,L.COLORS.open);const g=new Game({studio:true,randomSpawns:false,seed:12}),a=g.agents[0];Object.assign(a,{x:2,z:3,y:0});for(let i=0;i<16;i++){g.move(a,0,-1,.05,2.5);g.interact(a,.05,false)}assert.ok(a.z<g.exit.z-.5);assert.equal(a.state,'healthy');Object.assign(a,g.exit);g.open=true;g.interact(a,.1,false);assert.equal(a.state,'escaped');
});
