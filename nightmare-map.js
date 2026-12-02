/* Mesh acceleration and floor navigation shared by the OBJ converter and browser. */
(function(root){'use strict';
function buildBVH(input,leafSize=8){
 const count=input.length/9,ids=Uint32Array.from({length:count},(_,i)=>i),nodes=[],ordered=new Float32Array(input.length);let written=0;
 function build(start,end){
  const index=nodes.length/8,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let k=start;k<end;k++){const t=ids[k]*9;for(let j=0;j<9;j++){const a=j%3,v=input[t+j];lo[a]=Math.min(lo[a],v);hi[a]=Math.max(hi[a],v)}}
  nodes.push(...lo,...hi,0,0);
  if(end-start<=leafSize){nodes[index*8+6]=-written-1;nodes[index*8+7]=end-start;for(let k=start;k<end;k++){ordered.set(input.subarray(ids[k]*9,ids[k]*9+9),written*9);written++}return index}
  let axis=0;for(let a=1;a<3;a++)if(hi[a]-lo[a]>hi[axis]-lo[axis])axis=a;
  const split=(lo[axis]+hi[axis])/2;let a=start,b=end-1;
  while(a<=b){const t=ids[a]*9,center=(input[t+axis]+input[t+axis+3]+input[t+axis+6])/3;if(center<split)a++;else{const temp=ids[a];ids[a]=ids[b];ids[b--]=temp}}
  if(a===start||a===end)a=(start+end)>>1;
  const left=build(start,a),right=build(a,end);nodes[index*8+6]=left;nodes[index*8+7]=right;return index;
 }
 build(0,count);return {triangles:ordered,nodes:Float32Array.from(nodes)};
}
function encode(mesh){const out=new ArrayBuffer(16+mesh.triangles.byteLength+mesh.nodes.byteLength),header=new Uint32Array(out,0,4);header.set([0x4e4d4150,1,mesh.triangles.length/9,mesh.nodes.length/8]);new Float32Array(out,16,mesh.triangles.length).set(mesh.triangles);new Float32Array(out,16+mesh.triangles.byteLength).set(mesh.nodes);return out}
class Mesh{
 constructor(triangles,nodes){this.triangles=triangles;this.nodes=nodes}
 static decode(buffer){const h=new Uint32Array(buffer,0,4);if(h[0]!==0x4e4d4150||h[1]!==1||buffer.byteLength!==16+h[2]*36+h[3]*32)throw Error('Invalid map data');return new Mesh(new Float32Array(buffer,16,h[2]*9),new Float32Array(buffer,16+h[2]*36,h[3]*8))}
 raycast(ox,oy,oz,dx,dy,dz,max=Infinity,min=.001){
  let closest=max,result=null;const stack=[0],n=this.nodes,t=this.triangles;
  while(stack.length){const k=stack.pop()*8;let near=min,far=closest;
   for(let a=0;a<3;a++){const o=a===0?ox:a===1?oy:oz,d=a===0?dx:a===1?dy:dz;if(Math.abs(d)<1e-12){if(o<n[k+a]||o>n[k+a+3]){far=-1;break}}else{let v=(n[k+a]-o)/d,w=(n[k+a+3]-o)/d;if(v>w){const q=v;v=w;w=q}near=Math.max(near,v);far=Math.min(far,w)}}
   if(near>far)continue;const left=n[k+6],right=n[k+7];if(left>=0){stack.push(left,right);continue}
   const start=-left-1;
   for(let i=start;i<start+right;i++){
    const j=i*9,ax=t[j],ay=t[j+1],az=t[j+2],ux=t[j+3]-ax,uy=t[j+4]-ay,uz=t[j+5]-az,vx=t[j+6]-ax,vy=t[j+7]-ay,vz=t[j+8]-az;
    const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,det=ux*px+uy*py+uz*pz;if(Math.abs(det)<1e-9)continue;
    const inv=1/det,sx=ox-ax,sy=oy-ay,sz=oz-az,u=(sx*px+sy*py+sz*pz)*inv;if(u<-.00001||u>1.00001)continue;
    const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,v=(dx*qx+dy*qy+dz*qz)*inv;if(v<-.00001||u+v>1.00001)continue;
    const hit=(vx*qx+vy*qy+vz*qz)*inv;if(hit<min||hit>closest)continue;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);closest=hit;
    result={t:hit,x:ox+dx*hit,y:oy+dy*hit,z:oz+dz*hit,normalY:Math.abs(ny)/l,axis:Math.abs(ny)>=Math.max(Math.abs(nx),Math.abs(nz))?1:Math.abs(nx)>Math.abs(nz)?0:2};
   }
  }return result;
 }
 bodyBlocked(x,y,z,r=.32){
  if(this.raycast(x,y+.08,z,0,1,0,1.72,.03))return true;
  for(const h of [.35,1.1,1.65])for(let i=0;i<8;i++){const angle=i*Math.PI/4;if(this.raycast(x,y+h,z,Math.cos(angle),0,Math.sin(angle),r,.005))return true}
  return false;
 }
}
function largestComponent(walkable,n){let best=[],seen=new Uint8Array(walkable.length);for(let i=0;i<walkable.length;i++){if(!walkable[i]||seen[i])continue;let queue=[i],head=0;seen[i]=1;while(head<queue.length){const k=queue[head++],x=k%n,z=Math.floor(k/n);for(const j of [x>0?k-1:-1,x<n-1?k+1:-1,z>0?k-n:-1,z<n-1?k+n:-1])if(j>=0&&walkable[j]&&!seen[j]){seen[j]=1;queue.push(j)}}if(queue.length>best.length)best=queue}return best}
function bakeFloor(mesh,{size,height,grid=.5}){
 const n=Math.ceil(size/grid),walkable=new Uint8Array(n*n),heights=new Float32Array(n*n);
 for(let i=0;i<walkable.length;i++){const x=(i%n+.5)*grid,z=(Math.floor(i/n)+.5)*grid,hit=mesh.raycast(x,height+.18,z,0,-1,0,.38);if(!hit||hit.normalY<.85)continue;heights[i]=hit.y;if(!mesh.bodyBlocked(x,hit.y,z,.34))walkable[i]=1}
 const component=largestComponent(walkable,n),keep=new Set(component);for(let i=0;i<walkable.length;i++)if(!keep.has(i))walkable[i]=0;
 const edges=new Uint8Array(n*n),dirs=[[1,0],[-1,0],[0,1],[0,-1]];
 for(const i of component){const x=i%n,z=Math.floor(i/n);for(let d=0;d<4;d++){const xx=x+dirs[d][0],zz=z+dirs[d][1],j=zz*n+xx;if(xx<0||zz<0||xx>=n||zz>=n||!walkable[j]||Math.abs(heights[i]-heights[j])>.25)continue;const a={x:(x+.5)*grid,z:(z+.5)*grid},b={x:(xx+.5)*grid,z:(zz+.5)*grid},dist=grid;if(!mesh.raycast(a.x,heights[i]+1.2,a.z,(b.x-a.x)/dist,0,(b.z-a.z)/dist,dist,.01))edges[i]|=1<<d}}
 // Connectivity must include narrow mesh walls that lie between two free cells.
 let best=[],seen=new Uint8Array(n*n);for(const root of component){if(seen[root])continue;const q=[root];seen[root]=1;for(let head=0;head<q.length;head++){const i=q[head];for(let d=0;d<4;d++)if(edges[i]&(1<<d)){const j=i+dirs[d][0]+dirs[d][1]*n;if(!seen[j]){seen[j]=1;q.push(j)}}}if(q.length>best.length)best=q}
 const valid=new Set(best);for(let i=0;i<walkable.length;i++)if(!valid.has(i)){walkable[i]=0;edges[i]=0}
 return {height,grid,n,walkable:Array.from(walkable),heights:Array.from(heights),edges:Array.from(edges),area:best.length*grid*grid};
}
function chooseSpawns(floor){
 const {n,grid}=floor,cells=[];for(let i=0;i<floor.walkable.length;i++)if(floor.walkable[i])cells.push(i);if(cells.length<40)throw Error('No playable floor region');
 const point=i=>({x:(i%n+.5)*grid,z:(Math.floor(i/n)+.5)*grid});
 // Prefer clear cells, then distribute starts and objectives within one connected region.
 const clear=cells.filter(i=>{const x=i%n,z=Math.floor(i/n);return x>1&&z>1&&x<n-2&&z<n-2&&[-1,0,1].every(dz=>[-1,0,1].every(dx=>floor.walkable[i+dz*n+dx]))}),pool=clear.length>=20?clear:cells;
 const selected=[pool[Math.floor(pool.length/3)]];while(selected.length<10){let best=pool[0],score=-1;for(const i of pool){if(selected.includes(i))continue;const p=point(i),d=Math.min(...selected.map(j=>{const q=point(j);return (p.x-q.x)**2+(p.z-q.z)**2}));if(d>score){score=d;best=i}}selected.push(best)}
 return {starts:[point(selected[0]),point(selected[3]),point(selected[4]),point(selected[5]),point(selected[1])],papers:[point(selected[2]),point(selected[6]),point(selected[7])],exit:point(selected[8]),bin:point(selected[9])};
}
function moveOnMesh(mesh,a,dx,dz,r=.235,allowed=()=>true){const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.065));let hit=false;const attempt=(x,z)=>{const surface=mesh.raycast(x,a.y+.285,z,0,-1,0,.83,.005);if(!surface||surface.normalY<.65||surface.y-a.y>.281||a.y-surface.y>.5||mesh.bodyBlocked(x,surface.y,z,r)||!allowed(x,surface.y,z))return false;a.x=x;a.z=z;a.y=surface.y;return true};for(let i=0;i<count;i++){if(attempt(a.x+dx/count,a.z+dz/count))continue;hit=true;attempt(a.x+dx/count,a.z);attempt(a.x,a.z+dz/count)}return !hit}
function canTraverse(mesh,a,b){const actor={...a};moveOnMesh(mesh,actor,b.x-a.x,b.z-a.z);return Math.hypot(actor.x-b.x,actor.z-b.z)<.025&&Math.abs(actor.y-b.y)<.06}
class Navigation{
 static decode(buffer){const h=new Uint32Array(buffer,0,8);if(h[0]!==0x4e415631||h[1]!==1)throw Error('Invalid layered navigation');const count=h[2],edgeCount=h[3];if(buffer.byteLength!==32+count*12+(count+1)*4+edgeCount*4)throw Error('Incomplete navigation');const nav=new Navigation();nav.n=h[4];nav.grid=new Float32Array(buffer,20,1)[0];nav.positions=new Float32Array(buffer,32,count*3);nav.offsets=new Uint32Array(buffer,32+count*12,count+1);nav.edges=new Uint32Array(buffer,32+count*12+(count+1)*4,edgeCount);nav.count=count;nav.buckets=Array.from({length:nav.n*nav.n},()=>[]);for(let i=0;i<count;i++)nav.buckets[Math.floor(nav.positions[i*3+2]/nav.grid)*nav.n+Math.floor(nav.positions[i*3]/nav.grid)].push(i);return nav}
 point(i){return {x:this.positions[i*3],y:this.positions[i*3+1],z:this.positions[i*3+2]}}
 neighbors(i){return this.edges.subarray(this.offsets[i],this.offsets[i+1])}
 nodeAt(x,z,y){const xx=Math.floor(x/this.grid),zz=Math.floor(z/this.grid);if(xx<0||zz<0||xx>=this.n||zz>=this.n)return -1;let best=-1,score=Infinity;for(const i of this.buckets[zz*this.n+xx]){const d=Math.abs(this.positions[i*3+1]-y);if(d<score){best=i;score=d}}return best}
 nearby(a,range){const x=Math.floor(a.x/this.grid),z=Math.floor(a.z/this.grid),r=Math.ceil(range/this.grid),out=[];for(let zz=Math.max(0,z-r);zz<=Math.min(this.n-1,z+r);zz++)for(let xx=Math.max(0,x-r);xx<=Math.min(this.n-1,x+r);xx++)for(const i of this.buckets[zz*this.n+xx])if(Math.abs(this.positions[i*3+1]-(a.y||0))<=range)out.push(i);return out}
}
class ModelMap{
 constructor(mesh,meta,floorIndex=0,navigation=null){this.mesh=mesh;this.meta=meta;this.size=meta.size;this.height=meta.height;this.navigation=navigation;this.setFloor(floorIndex)}
 setFloor(index){this.floorIndex=index;this.floor=this.meta.floors[Math.max(0,index)];if(this.navigation){const nav=this.navigation;this.n=nav.n;this.grid=nav.grid;this.walkable=new Uint8Array(nav.count).fill(1);this.layout=this.layeredLayout(index);this.startHeight=this.layout.starts[0].y;this.floor=this.meta.floors.reduce((best,f)=>Math.abs(f.height-this.startHeight)<Math.abs(best.height-this.startHeight)?f:best,this.meta.floors[0]);return}this.layout=this.floor.layout;this.n=this.floor.n;this.grid=this.floor.grid;this.walkable=Uint8Array.from(this.floor.walkable)}
 layeredLayout(index){const nav=this.navigation,route=this.meta.navigation?.stairRoute||[],source=index<0&&route.length?nav.point(route[0]):{...this.meta.floors[Math.max(0,index)].layout.starts[0],y:this.meta.floors[Math.max(0,index)].height};let first=-1,score=Infinity;const pool=[];for(let i=0;i<nav.count;i++){const p=nav.point(i),d=Math.hypot(p.x-source.x,p.z-source.z,Math.abs(p.y-source.y)*4);if(d<score){score=d;first=i}if(Math.abs(p.y-source.y)<.3)pool.push(i)}const selected=[first],point=i=>nav.point(i),choose=(candidates,heightWeight=1)=>{let best=-1,max=-1;for(const i of candidates){if(selected.includes(i))continue;const p=point(i),s=Math.min(...selected.map(j=>{const q=point(j);return (p.x-q.x)**2+(p.z-q.z)**2+((p.y-q.y)*heightWeight)**2}));if(s>max){max=s;best=i}}selected.push(best<0?first:best);return point(best<0?first:best)};const starts=[point(first)];for(let i=0;i<3;i++)starts.push(choose(pool.length?pool:[first]));const all=Array.from({length:nav.count},(_,i)=>i);starts.push(choose(all,2));const papers=[choose(all,4),choose(all,4),choose(all,2)],exit=choose(pool.length?pool:all),bin=choose(all,2);if(route.length&&index<0){const next=nav.point(route[1]);starts[0].yaw=Math.atan2(next.x-starts[0].x,-(next.z-starts[0].z))}return {starts,papers,exit,bin}}
 index(x,z){const xx=Math.floor(x/this.grid),zz=Math.floor(z/this.grid);return xx<0||zz<0||xx>=this.n||zz>=this.n?-1:zz*this.n+xx}
 floorAt(x,z,y){if(this.navigation){if(Number.isFinite(y))return y;const i=this.navigation.nodeAt(x,z,this.startHeight);return i>=0?this.navigation.positions[i*3+1]:this.startHeight}const i=this.index(x,z);return i>=0&&this.walkable[i]?this.floor.heights[i]:this.floor.height}
 blocked(x,z,r=.27,y){if(this.navigation){y=this.floorAt(x,z,y);const i=this.navigation.nodeAt(x,z,y);return i<0||Math.abs(this.navigation.positions[i*3+1]-y)>.6||this.mesh.bodyBlocked(x,y,z,r)}const i=this.index(x,z);return i<0||!this.walkable[i]||this.mesh.bodyBlocked(x,this.floorAt(x,z),z,r)}
 moveActor(a,dx,dz,r=.235){return moveOnMesh(this.mesh,a,dx,dz,r,(x,y,z)=>{const id=this.navigation.nodeAt(x,z,y);return id>=0&&Math.abs(this.navigation.positions[id*3+1]-y)<.55&&(!this.characterCollider||this.characterCollider(a,x,y,z))})}
 connected(i,j){if(this.navigation)return this.navigation.neighbors(i).includes(j);const diff=j-i,dir=diff===1?0:diff===-1?1:diff===this.n?2:3;return !!(this.floor.edges[i]&(1<<dir))}
 los(a,b){const ox=a.x,oy=this.floorAt(a.x,a.z,a.y)+1.3,oz=a.z,dx=b.x-ox,dy=this.floorAt(b.x,b.z,b.y)+1.3-oy,dz=b.z-oz,d=Math.hypot(dx,dy,dz);return d<.01||!this.mesh.raycast(ox,oy,oz,dx/d,dy/d,dz/d,d-.015,.01)}
}
async function unpack(response){if(!response.ok)throw Error('Unable to load the map file.');let buffer=await response.arrayBuffer();if(new Uint8Array(buffer)[0]===0x1f&&new Uint8Array(buffer)[1]===0x8b){if(typeof DecompressionStream==='undefined')throw Error('A recent version of Chrome or Edge is required.');buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}return buffer}
async function load(base='asset/models/Map2'){
 const response=await fetch(base+'.json',{cache:'no-cache'});if(!response.ok)throw Error('Unable to load map metadata.');const meta=await response.json();const [mesh,nav]=await Promise.all([fetch(base+'.bin.gz').then(unpack).then(Mesh.decode),meta.navigation?fetch(base+'.nav.gz').then(unpack).then(Navigation.decode):null]);return new ModelMap(mesh,meta,nav?-1:0,nav);
}
root.NightmareMap={buildBVH,encode,Mesh,bakeFloor,chooseSpawns,moveOnMesh,canTraverse,Navigation,ModelMap,load};if(typeof module!=='undefined')module.exports=root.NightmareMap;
})(typeof globalThis!=='undefined'?globalThis:window);
