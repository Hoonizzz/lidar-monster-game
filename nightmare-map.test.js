const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const {Mesh,buildBVH,encode,Navigation,ModelMap,canTraverse}=require('./nightmare-map');
const {Game}=require('./nightmare-engine');
test('mesh BVH hits actual two-sided surfaces and respects scan range',()=>{
 const triangles=Float32Array.from([0,0,0,2,0,0,0,0,2, 2,0,0,2,0,2,0,0,2, 1,0,0,1,2,0,1,0,2, 1,2,0,1,2,2,1,0,2]);
 const mesh=Mesh.decode(encode(buildBVH(triangles)));
 const wall=mesh.raycast(.5,1,.5,1,0,0,9);assert.ok(Math.abs(wall.t-.5)<1e-6);assert.equal(wall.axis,0);
 assert.equal(mesh.raycast(.5,1,.5,1,0,0,.4),null);
 assert.ok(Math.abs(mesh.raycast(1.5,1,.5,-1,0,0,9).t-.5)<1e-6);
 assert.equal(mesh.raycast(.5,1,.5,0,-1,0,9).axis,1);
 assert.equal(mesh.bodyBlocked(.8,0,.5,.3),true);assert.equal(mesh.bodyBlocked(.5,0,.5,.3),false);
});
const meta=JSON.parse(fs.readFileSync('asset/models/Map2.json','utf8'));
const bytes=zlib.gunzipSync(fs.readFileSync('asset/models/Map2.bin.gz'));
const mesh=Mesh.decode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
test('source feet are converted to meters without changing the model proportions',()=>{
 assert.equal(meta.sourceUnits,'feet');assert.equal(meta.metersPerSourceUnit,.3048);assert.equal(meta.upAxis,'Y');
 assert.ok(Math.abs(meta.width-(meta.sourceBounds.max[0]-meta.sourceBounds.min[0])*.3048)<1e-8);
 assert.equal(mesh.triangles.length/9,meta.triangles);assert.ok(meta.triangles<meta.sourceTriangles);assert.ok(meta.floors[0].area>800);
});
test('all selectable model floors have connected, collision-free starts and objectives',()=>{
 for(let index=0;index<meta.floors.length;index++){if(meta.floors[index].area<100)continue;const map=new ModelMap(mesh,meta,index),g=new Game({map,seed:185749,randomSpawns:false});g.validate();for(const a of g.agents){assert.equal(map.blocked(a.x,a.z,.32),false);assert.ok(Number.isFinite(map.floorAt(a.x,a.z)))}assert.ok(g.pathTo(g.agents[0],g.exit,true).length>0)}
});
test('AI navigates the supplied model and collects objectives while staying outside mesh walls',()=>{
 const map=new ModelMap(mesh,meta),g=new Game({map,seed:185749,randomSpawns:false}),initial=g.agents.map(a=>({x:a.x,z:a.z}));
 for(let i=0;i<400&&!g.ended;i++)g.tick(.1,null);
 for(let i=0;i<g.agents.length;i++){const a=g.agents[i];assert.ok(Math.hypot(a.x-initial[i].x,a.z-initial[i].z)>1,a.id+' moves');assert.equal(map.blocked(a.x,a.z,.25),false,a.id+' avoids mesh');assert.ok(a.track.length>0)}
 assert.ok(g.collected>0,'basic scan discovers and collects paper in OBJ map');
});
const navBytes=zlib.gunzipSync(fs.readFileSync('asset/models/Map2.nav.gz'));
const nav=Navigation.decode(navBytes.buffer.slice(navBytes.byteOffset,navBytes.byteOffset+navBytes.byteLength));
test('real model navigation connects floors only through short physical steps',()=>{
 assert.ok(meta.navigation.maxHeight-meta.navigation.minHeight>20);assert.ok(meta.navigation.stairRoute.length>10);
 for(let a=0;a<nav.count;a++)for(const b of nav.neighbors(a)){const p=nav.point(a),q=nav.point(b);assert.ok(Math.abs(p.y-q.y)<=.421);assert.ok(Math.abs(Math.hypot(p.x-q.x,p.z-q.z)-.25)<1e-5)}
});
test('player climbs and descends the actual OBJ staircase without teleporting',()=>{
 const map=new ModelMap(mesh,meta,-1,nav),g=new Game({map,seed:185749,randomSpawns:false}),a=g.agents[0],route=meta.navigation.stairRoute.map(i=>nav.point(i)),start=a.y;
 for(const sequence of [route.slice(1),route.slice().reverse().slice(1)])for(const target of sequence){let frames=0;while(Math.hypot(a.x-target.x,a.z-target.z)>.025&&frames++<100){const before=a.y,dx=target.x-a.x,dz=target.z-a.z,d=Math.hypot(dx,dz),step=Math.min(.04,d);map.moveActor(a,dx/d*step,dz/d*step);assert.ok(Math.abs(a.y-before)<.281)}assert.ok(frames<100,'stair tread is traversable');if(target===route.at(-1))assert.ok(a.y-start>2.8)}assert.ok(Math.abs(a.y-start)<.03);
});
test('AI follows a planned 3D stair route and distant floors do not share item interactions',()=>{
 const map=new ModelMap(mesh,meta,-1,nav),g=new Game({map,seed:185749,randomSpawns:false}),a=g.agents[0],start=a.y;a.path=meta.navigation.stairRoute.slice(1).map(i=>nav.point(i));for(let i=0;i<240&&a.path.length;i++)g.follow(a,1/60,2.5);assert.ok(a.y-start>2.8);assert.ok(a.path.length<2);
 const paper=g.papers[0];paper.revealed=true;a.memory.objects.set(paper.id,{...paper});Object.assign(a,{x:paper.x,y:paper.y+3,z:paper.z});g.interact(a,.1,true);assert.equal(paper.collected,false);
});
test('Map2 randomizes every actor on safe, connected surfaces for each run',()=>{
 const map=new ModelMap(mesh,meta,-1,nav),observed=Array.from({length:5},()=>new Set());
 for(let seed=1;seed<=12;seed++){const g=new Game({map,seed});g.validate();for(let i=0;i<5;i++){const a=g.agents[i];assert.equal(map.blocked(a.x,a.z,.3,a.y),false);observed[i].add([a.x,a.y,a.z].join(','));for(let j=0;j<i;j++)assert.ok(Math.hypot(a.x-g.agents[j].x,a.y-g.agents[j].y,a.z-g.agents[j].z)>=2.5)}for(const a of g.agents.slice(0,4))assert.ok(Math.hypot(a.x-g.santa.x,a.y-g.santa.y,a.z-g.santa.z)>=10)}
 assert.ok(observed.every(s=>s.size>8),'all five roles change spawn positions');
 const g=new Game({map}),before=g.agents.map(a=>[a.x,a.y,a.z]);g.reset();assert.notDeepEqual(before,g.agents.map(a=>[a.x,a.y,a.z]));
});
test('certified Map2 graph edges can be crossed by the actual movement controller',()=>{
 for(let i=0;i<nav.count;i+=997)for(const j of nav.neighbors(i))assert.equal(canTraverse(mesh,nav.point(i),nav.point(j)),true,'edge '+i+'→'+j);
});
