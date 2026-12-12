import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
import {solvePlanarLegContact} from '../../src/animation/planar-leg-contact.ts';
const read=n=>JSON.parse(readFileSync(new URL('../../assets/characters/bear/'+n,import.meta.url),'utf8'));
const study=read('threequarter-layered-step-v1.json'),base=read(study.basePath),p=study.weightProfile,g=study.grid;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const point=([x,y])=>({x,y}),names=['body','hip','knee','ankle'],bounds={left:0,top:0,right:640,bottom:768};
const area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const layers=study.layers.map((l,i)=>{
 const [hip,knee,ankle]=base.bindLegs[i].map(point),rest={hip,knee,ankle},rig=compileRig([{id:'body',parentId:null,pivot:hip,limit:[0,0]},...['hip','knee','ankle'].map((key,j)=>({id:key,parentId:names[j],pivot:rest[key],limit:[-90,90]}))]);
 const raw=[];for(const [row,ints] of l.rows.entries())for(let j=0;j<ints.length;j+=2)for(let col=ints[j];col<ints[j+1];col++){const a=(row+g.firstRow)*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
 const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,j)=>[id,j]));
 const vertices=ids.map(id=>{const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step,h=smooth((y-p.anchorStartY)/(p.anchorEndY-p.anchorStartY)),k=smooth((y-knee.y+p.kneeWidth/2)/p.kneeWidth),a=smooth((y-ankle.y+p.ankleStartOffset)/p.ankleWidth),v=h+k*h+a*h,lo=Math.min(2,Math.floor(v));return {x,y,u:x/640,v:y/768,weights:[[names[lo],1-(v-lo)],[names[lo+1],v-lo]].filter(([,w])=>w>0).map(([jointId,weight])=>({jointId,weight}))};});
 return {rest,mesh:compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))}),shoe:vertices.flatMap((v,j)=>v.y>=704?[j]:[])};
});
function sample(i){const keys=study.motion.keys;for(let j=1;j<keys.length;j++){const [a,sa,fa]=keys[j-1],[b,sb,fb]=keys[j];if(i<=b){const t=smooth((i-a)/(b-a)),mix=(x,y)=>x.map((v,k)=>v*(1-t)+y[k]*t);return [mix(sa,sb),mix(fa,fb)];}}throw RangeError('frame');}
test('layered step: separate measured topology and rigid shoe cores',()=>{for(const [i,l] of layers.entries()){assert.equal(l.mesh.vertices.length,study.layers[i].vertexCount);assert.equal(l.mesh.triangles.length,study.layers[i].triangleCount);assert.equal(l.shoe.length,study.layers[i].shoeCoreVertices);for(const j of l.shoe)assert.deepEqual(l.mesh.vertices[j].weights,[{jointId:'ankle',weight:1}]);assert.deepEqual(skinMesh(l.mesh,{}),l.mesh.vertices.map(({x,y,u,v})=>({x,y,u,v})));}});
test('layered step: all 25 samples hold stance shoe and swing target while preserving positive triangle areas',()=>{let min=Infinity,max=0;for(let i=0;i<25;i++){const [[dx,dy],foot]=sample(i);for(const [j,l] of layers.entries()){const [fx,fy]=j===0?foot:[0,0],{hip,ankle}=l.rest,s=solvePlanarLegContact(l.rest,{x:hip.x+dx,y:hip.y+dy},{x:ankle.x+fx,y:ankle.y+fy}),pose=skinMesh(l.mesh,s.angles).map(v=>({...v,x:v.x+dx,y:v.y+dy}));assert.deepEqual(auditMeshPose(l.mesh,pose,bounds),[]);for(const k of l.shoe){const v=l.mesh.vertices[k],q=pose[k];assert(Math.hypot(q.x-v.x-fx,q.y-v.y-fy)<1e-8);}for(const [a,b,c] of l.mesh.triangles){const ratio=area(pose[a],pose[b],pose[c])/area(l.mesh.vertices[a],l.mesh.vertices[b],l.mesh.vertices[c]);min=Math.min(min,ratio);max=Math.max(max,ratio);assert(ratio>=study.motion.provisionalMinimum);}}}assert(Math.abs(min-study.motion.minAreaRatio)<1e-8);assert(Math.abs(max-study.motion.maxAreaRatio)<1e-8);assert.deepEqual(sample(0),[[0,0],[0,0]]);assert.deepEqual(sample(24),[[8,5],[22,0]]);});
