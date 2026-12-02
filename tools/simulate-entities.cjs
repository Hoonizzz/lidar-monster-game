const fs=require('fs'),zlib=require('zlib'),{Mesh,Navigation,ModelMap}=require('../nightmare-map'),{Game,distance}=require('../nightmare-engine');
const E=require('../nightmare-entities'),colliders=Object.fromEntries(E.CHARACTERS.map(name=>{const b=fs.readFileSync('gsapp_characters/'+name+'.glb');return [name,new E.CharacterCollider(E.parseGLB(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))]}));
const decode=(f,Type)=>{const b=zlib.gunzipSync(fs.readFileSync(f));return Type.decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const meta=JSON.parse(fs.readFileSync('asset/models/Map2.json')),mesh=decode('asset/models/Map2.bin.gz',Mesh),nav=decode('asset/models/Map2.nav.gz',Navigation),report=[];
for(const seed of [42,185749,20261201]){
 const map=new ModelMap(mesh,meta,-1,nav);map.characterCollider=(a,x,y,z)=>!a.character||colliders[a.character].canOccupy(mesh,a,x,y,z);const g=new Game({map,seed,studio:true}),watch=new Map(g.agents.map(a=>[a.id,{p:{...a},t:0,max:0,moved:0}]));let violations=0;
 for(let i=0;i<1800&&!g.ended;i++){g.tick(.1,null);for(const a of g.agents){const w=watch.get(a.id),d=distance(a,w.p);if(d>.12){w.moved+=d;w.p={...a};w.t=0}else if(a.path.length&&['healthy','injured'].includes(a.state)&&a.monsterState!=='idle'){w.t+=.1;w.max=Math.max(w.max,w.t)}else w.t=0;
 if(i%10===0&&['healthy','injured'].includes(a.state)&&map.mesh.bodyBlocked(a.x,a.y,a.z,.22))violations++;
 }}
 const actors=Object.fromEntries([...watch].map(([id,w])=>[id,{distance:+w.moved.toFixed(2),longestStall:+w.max.toFixed(2)}]));const r={seed,seconds:+g.time.toFixed(1),collected:g.collected,violations,actors};report.push(r);console.log(JSON.stringify(r));
}
fs.writeFileSync('.qa-simulation.json',JSON.stringify(report,null,2));if(report.some(r=>r.violations||Object.values(r.actors).some(a=>a.longestStall>6)))process.exitCode=1;
