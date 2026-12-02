/* Build layered walkable surfaces and stair connections from the supplied mesh. */
const fs=require('node:fs'),zlib=require('node:zlib');
const {Mesh,canTraverse}=require('../nightmare-map');
function stairRoute(coords,offsets,edges,meta){
 let start=-1,low=Infinity;for(let a=0;a<coords.length/3;a++){const y=coords[a*3+1];if(y<2||y>=low||!meta.floors.some(f=>f.area>150&&Math.abs(f.height-y)<.065))continue;for(let j=offsets[a];j<offsets[a+1];j++){const dy=coords[edges[j]*3+1]-y;if(dy>.1&&dy<.3){start=a;low=y;break}}}
 if(start<0)return [];
 const prev=new Int32Array(coords.length/3).fill(-1),queue=[start];prev[start]=start;let target=-1;
 for(let head=0;head<queue.length;head++){const a=queue[head];if(coords[a*3+1]>=low+2.8){target=a;break}for(let j=offsets[a];j<offsets[a+1];j++){const b=edges[j];if(prev[b]<0){prev[b]=a;queue.push(b)}}}
 if(target<0)return [];const path=[];for(let i=target;;i=prev[i]){path.push(i);if(i===start)break}return path.reverse();
}
async function prepare(base='asset/models/Map2'){
 const compressed=fs.readFileSync(base+'.bin.gz'),raw=zlib.gunzipSync(compressed),mesh=Mesh.decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
 const meta=JSON.parse(fs.readFileSync(base+'.json','utf8')),grid=.25,n=Math.ceil(meta.size/grid),positions=[],buckets=Array.from({length:n*n},()=>[]);
 let tested=0;
 for(let z=0;z<n;z++){
  for(let x=0;x<n;x++){
   const xx=(x+.5)*grid,zz=(z+.5)*grid;let top=meta.height+1,attempts=0;
   while(top>=-.02&&attempts++<70){const hit=mesh.raycast(xx,top,zz,0,-1,0,top+.1,.005);if(!hit)break;top=hit.y-.035;if(hit.normalY<.68)continue;tested++;
    if(mesh.bodyBlocked(xx,hit.y,zz,.235))continue;
    const id=positions.length/3;positions.push(xx,Math.round(hit.y*1000)/1000,zz);buckets[z*n+x].push(id);
   }
  }
  if(z%24===0)console.log('Layered surfaces',z+'/'+n,'nodes',positions.length/3);
 }
 const links=Array.from({length:positions.length/3},()=>[]);
 function clearEdge(a,b){const ax=positions[a*3],ay=positions[a*3+1],az=positions[a*3+2],bx=positions[b*3],by=positions[b*3+1],bz=positions[b*3+2],dx=bx-ax,dy=by-ay,dz=bz-az,d=Math.hypot(dx,dy,dz);if(Math.abs(dy)>.421)return false;
  for(const h of [.65,1.35])if(mesh.raycast(ax,ay+h,az,dx/d,dy/d,dz/d,d,.01))return false;
  return canTraverse(mesh,{x:ax,y:ay,z:az},{x:bx,y:by,z:bz})&&canTraverse(mesh,{x:bx,y:by,z:bz},{x:ax,y:ay,z:az});
 }
 for(let cell=0;cell<buckets.length;cell++){const x=cell%n,z=Math.floor(cell/n);for(const next of [x<n-1?cell+1:-1,z<n-1?cell+n:-1]){if(next<0)continue;for(const a of buckets[cell])for(const b of buckets[next])if(clearEdge(a,b)){links[a].push(b);links[b].push(a)}}}
 const seen=new Uint8Array(links.length),components=[];for(let i=0;i<links.length;i++){if(seen[i])continue;const q=[i];seen[i]=1;for(let k=0;k<q.length;k++)for(const j of links[q[k]])if(!seen[j]){seen[j]=1;q.push(j)}let low=Infinity,high=-Infinity;for(const j of q){low=Math.min(low,positions[j*3+1]);high=Math.max(high,positions[j*3+1])}components.push({ids:q,count:q.length,low,high})}
 components.sort((a,b)=>b.count-a.count);console.log('Components',components.slice(0,15).map(({count,low,high})=>({count,low,high,area:count*grid*grid})));
 // Prefer a genuine multi-floor connected component; never invent teleport links.
 const chosen=components.find(c=>c.high-c.low>2&&c.count>300)||components[0];if(!chosen)throw Error('No walkable model surfaces');
 const remap=new Int32Array(links.length).fill(-1);chosen.ids.forEach((id,i)=>remap[id]=i);
 const coords=new Float32Array(chosen.count*3),offsets=new Uint32Array(chosen.count+1),edges=[];
 for(let i=0;i<chosen.count;i++){const source=chosen.ids[i];coords.set(positions.slice(source*3,source*3+3),i*3);offsets[i]=edges.length;for(const j of links[source])if(remap[j]>=0)edges.push(remap[j])}offsets[chosen.count]=edges.length;
 const out=new ArrayBuffer(32+coords.byteLength+offsets.byteLength+edges.length*4),header=new Uint32Array(out,0,8);header.set([0x4e415631,1,chosen.count,edges.length,n]);new Float32Array(out,20,1)[0]=grid;new Float32Array(out,32,coords.length).set(coords);new Uint32Array(out,32+coords.byteLength,offsets.length).set(offsets);new Uint32Array(out,32+coords.byteLength+offsets.byteLength,edges.length).set(edges);
 fs.writeFileSync(base+'.nav.gz',zlib.gzipSync(Buffer.from(out),{level:9}));
 let stairEdges=0,example=null;for(let i=0;i<chosen.count;i++)for(let j=offsets[i];j<offsets[i+1];j++){const b=edges[j],dy=Math.abs(coords[i*3+1]-coords[b*3+1]);if(dy>.08){stairEdges++;if(!example)example=[i,b]}}
 meta.navigation={version:1,grid,nodeCount:chosen.count,edgeCount:edges.length,minHeight:chosen.low,maxHeight:chosen.high,stairEdges,example,stairRoute:stairRoute(coords,offsets,edges,meta),sourceSurfaceCount:positions.length/3,components:components.slice(0,12).map(({count,low,high})=>({count,low,high}))};
 fs.writeFileSync(base+'.json',JSON.stringify(meta));console.log('Layered navigation ready',meta.navigation,'compressed bytes',fs.statSync(base+'.nav.gz').size);return meta;
}
module.exports={prepare,stairRoute};if(require.main===module)prepare(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});
