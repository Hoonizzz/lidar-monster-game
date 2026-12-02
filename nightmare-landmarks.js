/* Visual-only waypoint icons. Never enter raycast, depth-mesh or collision lists. */
(function(root){'use strict';
const E=typeof module!=='undefined'?require('./nightmare-entities'):root.NightmareEntities;
const COLORS=Object.freeze({locked:[1,.62,.2],open:[.2,1,.6],bin:[1,.3,.5]});
function splitAsset(source){const result={};for(const [kind,match]of [['exit',/^(Door frame|Running figure|Head)$/],['bin',/^(Bin with three recessed slots|Lid|Handle)$/]]){
 const original=source.parts.filter(p=>match.test(p.name));if(original.length!==3)throw Error('Missing '+kind+' icon parts in Exit_and_Bin.glb');const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of original)for(let i=0;i<p.triangles.length;i++){const axis=i%3;min[axis]=Math.min(min[axis],p.triangles[i]);max[axis]=Math.max(max[axis],p.triangles[i])}const center=[(min[0]+max[0])/2,min[1],(min[2]+max[2])/2],scale=.9/(max[1]-min[1]),parts=original.map(p=>({name:p.name,triangles:Float32Array.from(p.triangles,(v,i)=>(v-center[i%3])*scale)})),asset={parts};asset.samples=E.samplesFromMesh(asset,4000);result[kind]=asset;
 }return result}
class Landmark{
 constructor(asset,id){this.asset=asset;this.id=id;this.kind='landmark';this.solid=false;this.discovered=new Set();this.positions=new Float32Array(asset.samples.length*3);this.cursor=0;this.color=COLORS.bin}
 pose(location,time,eye,open=false){const yaw=Math.atan2(eye.x-location.x,eye.z-location.z);this.matrix=E.matrix({x:location.x,y:(location.y||0)+.7+.025*Math.sin(time*1.5),z:location.z,yaw});this.center=E.point(this.matrix,0,.45,0);this.color=this.id==='exit'?(open?COLORS.open:COLORS.locked):COLORS.bin;return this}
 discover(viewId){this.discovered.add(viewId)}
 raycast(){return null}
 points(){for(let i=0;i<this.asset.samples.length;i++){const s=this.asset.samples[i];this.positions.set(E.point(this.matrix,s.x,s.y,s.z),i*3)}return this.positions}
 scan(eye,basis,range,cone,raycast,viewId){if(this.discovered.has(viewId))return true;for(let i=0;i<96;i++){const s=this.asset.samples[this.cursor++%this.asset.samples.length],p=E.point(this.matrix,s.x,s.y,s.z),dx=p[0]-eye.x,dy=p[1]-eye.y,dz=p[2]-eye.z,d=Math.hypot(dx,dy,dz),forward=dx*basis.forward[0]+dy*basis.forward[1]+dz*basis.forward[2];if(d<.03||d>range||forward<=0||Math.hypot(dx*basis.right[0]+dy*basis.right[1]+dz*basis.right[2],dx*basis.up[0]+dy*basis.up[1]+dz*basis.up[2])>forward*cone)continue;const hit=raycast(eye.x,eye.y,eye.z,dx/d,dy/d,dz/d);if(!hit||hit.t>=d-.015){this.discover(viewId);return true}}return false}
}
async function load(){const r=await fetch('Exit_and_Bin.glb');if(!r.ok)throw Error('Unable to load exit and holding-area icons');return splitAsset(E.parseGLB(await r.arrayBuffer()))}
root.NightmareLandmarks={Landmark,splitAsset,COLORS,load};if(typeof module!=='undefined')module.exports=root.NightmareLandmarks;
})(typeof globalThis!=='undefined'?globalThis:window);
