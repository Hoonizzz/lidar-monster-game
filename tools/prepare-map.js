/* Local source OBJ stays untouched; only compact runtime artifacts are published. */
const fs=require('node:fs'),readline=require('node:readline'),path=require('node:path'),zlib=require('node:zlib');
const {buildBVH,encode,Mesh,bakeFloor,chooseSpawns}=require('../nightmare-map');
const input=process.argv[2]||'asset/models/Map2.obj',output=input.replace(/\.obj$/i,''),FEET_TO_METERS=.3048,QUANTUM=.06;
async function* lines(){yield* readline.createInterface({input:fs.createReadStream(input),crlfDelay:Infinity})}
(async()=>{
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let vertexCount=0,faceCount=0;
 for await(const line of lines())if(line.startsWith('v ')){const p=line.trim().split(/\s+/).slice(1,4).map(Number);p.forEach((v,i)=>{min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v)});vertexCount++}else if(line.startsWith('f '))faceCount+=line.trim().split(/\s+/).length-3;
 console.log({vertexCount,sourceTriangles:faceCount,min,max,units:'feet',up:'Y'});
 const raw=new Uint32Array(vertexCount),vertices=[],weld=new Map(),seen=new Set(),triangles=new Float32Array(faceCount*9),planes=new Map();let vi=0,ti=0;
 for await(const line of lines()){
  if(line.startsWith('v ')){const p=line.trim().split(/\s+/).slice(1,4).map((v,i)=>Math.round(((Number(v)-min[i])*FEET_TO_METERS+(i===1?0:1))/QUANTUM));const key=p.join(',');let id=weld.get(key);if(id===undefined){id=vertices.length/3;weld.set(key,id);vertices.push(...p.map(v=>v*QUANTUM))}raw[vi++]=id}
  else if(line.startsWith('f ')){const f=line.trim().split(/\s+/).slice(1).map(v=>{const i=parseInt(v);return raw[i<0?vi+i:i-1]});for(let j=1;j<f.length-1;j++){const ids=[f[0],f[j],f[j+1]];if(new Set(ids).size<3)continue;const key=ids.slice().sort((a,b)=>a-b).join(',');if(seen.has(key))continue;seen.add(key);const a=ids.map(i=>vertices.slice(i*3,i*3+3)),u=a[1].map((v,k)=>v-a[0][k]),v=a[2].map((v,k)=>v-a[0][k]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],area=Math.hypot(...normal)/2;if(area<1e-6)continue;triangles.set(a.flat(),ti*9);ti++;if(Math.abs(normal[1])/(area*2)>.98){const h=Math.round((a[0][1]+a[1][1]+a[2][1])/3/QUANTUM)*QUANTUM;planes.set(h,(planes.get(h)||0)+area)}}}
 }
 console.log({weldedVertices:vertices.length/3,triangles:ti});
 const built=buildBVH(triangles.subarray(0,ti*9)),mesh=new Mesh(built.triangles,built.nodes),size=Math.ceil(Math.max(max[0]-min[0],max[2]-min[2])*FEET_TO_METERS+2),height=(max[1]-min[1])*FEET_TO_METERS;
 const binary=Buffer.from(encode(built));fs.writeFileSync(output+'.bin',binary);fs.writeFileSync(output+'.bin.gz',zlib.gzipSync(binary,{level:9}));console.log({bytes:binary.length,downloadBytes:fs.statSync(output+'.bin.gz').size,nodes:built.nodes.length/8,size,height});
 const candidates=[...planes].filter(([,area])=>area>40).sort((a,b)=>b[1]-a[1]).slice(0,22),floors=[];
 for(const [y,area] of candidates){console.log('Baking floor',y.toFixed(2),'surface area',area.toFixed(1));const floor=bakeFloor(mesh,{size,height:y});console.log('Walkable area',floor.area);if(floor.area<20)continue;if(floors.some(f=>Math.abs(f.height-y)<.65))continue;floor.layout=chooseSpawns(floor);floors.push(floor)}
 floors.sort((a,b)=>b.area-a.area);if(!floors.length)throw Error('No connected floor with sufficient headroom found');
 const meta={version:1,source:path.basename(input),sourceUnits:'feet',metersPerSourceUnit:FEET_TO_METERS,upAxis:'Y',quantization:QUANTUM,sourceBounds:{min,max},size,width:(max[0]-min[0])*FEET_TO_METERS,depth:(max[2]-min[2])*FEET_TO_METERS,height,triangles:ti,sourceTriangles:faceCount,floors};
 fs.writeFileSync(output+'.json',JSON.stringify(meta));console.log('Prepared',output,{floors:floors.map(f=>({height:f.height,area:f.area})),metadataBytes:fs.statSync(output+'.json').size});
 await require('./bake-navigation').prepare(output);
})().catch(e=>{console.error(e);process.exitCode=1});
