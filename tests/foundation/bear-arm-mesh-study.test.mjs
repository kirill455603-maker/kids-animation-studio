import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig,compileMotion,sampleMotion} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
const study=JSON.parse(readFileSync(new URL('../../assets/characters/bear/arm-mesh-study-v1.json',import.meta.url),'utf8'));
const rig=()=>compileRig([{id:'shoulder',parentId:null,pivot:{x:study.shoulder[0],y:study.shoulder[1]},limit:[0,0]},{id:'elbow',parentId:'shoulder',pivot:{x:study.elbow[0],y:study.elbow[1]},limit:[0,90]}]);
function mesh(width){
 const [sx,sy]=study.shoulder,[ex,ey]=study.elbow,dist=Math.hypot(ex-sx,ey-sy),dx=(ex-sx)/dist,dy=(ey-sy)/dist,g=study.grid;
 const raw=[];for(const [start,count] of g.activeTriangleRuns)for(let k=start;k<start+count;k++){const cell=Math.floor(k/2),row=Math.floor(cell/(g.columns-1)),col=cell%(g.columns-1),a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push(k%2?[b,d,c]:[a,b,c]);}
 const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,i)=>[id,i]));
 const vertices=ids.map(id=>{const t=g.startAlong+Math.floor(id/g.columns)*g.step,s=g.startAcross+(id%g.columns)*g.step,x=sx+dx*t+dy*s,y=sy+dy*t-dx*s,u=Math.max(0,Math.min(1,(t-dist+width/2)/width)),w=u*u*(3-2*u);return {x,y,u:x/study.canvas.width,v:y/study.canvas.height,weights:w===0?[{jointId:'shoulder',weight:1}]:w===1?[{jointId:'elbow',weight:1}]:[{jointId:'shoulder',weight:1-w},{jointId:'elbow',weight:w}]};});
 return compileMesh(rig(),{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
}
const bounds={left:0,top:0,right:study.canvas.width,bottom:study.canvas.height};
const area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const minRatio=(m,p)=>Math.min(...m.triangles.map(([a,b,c])=>area(p[a],p[b],p[c])/area(m.vertices[a],m.vertices[b],m.vertices[c])));
test('measured bear arm: selected topology and weights agree with independent art experiment',()=>{
 const m=mesh(96);assert.equal(m.vertices.length,325);assert.equal(m.triangles.length,551);
 for(const a of [0,30,60,90]){const p=skinMesh(m,{elbow:a});assert.deepEqual(auditMeshPose(m,p,bounds),[]);const expected=study.localArtworkStudy.measurements.find(q=>q.width===96&&q.angle===a).minRatio;assert(Math.abs(minRatio(m,p)-expected)<1e-8);}
});
test('measured bear arm: reject narrow blend at 90 degrees and near-collapse of wide blend',()=>{
 const narrow=mesh(64),wide=mesh(96);assert.equal(auditMeshPose(narrow,skinMesh(narrow,{elbow:90}),bounds).filter(x=>x.code==='inverted-triangle').length,6);
 assert(minRatio(wide,skinMesh(wide,{elbow:90}))<.02);
});
test('measured bear arm: bounded 25-frame gesture has no flipped triangles and returns exactly',()=>{
 const m=mesh(96),clip=compileMotion(m.rig,{id:'arm-bend',durationFrames:25,tracks:[{jointId:'elbow',keys:[{frame:0,angle:0},{frame:12,angle:60},{frame:24,angle:0}]}]});
 for(let frame=0;frame<25;frame++){const p=skinMesh(m,sampleMotion(clip,frame));assert.deepEqual(auditMeshPose(m,p,bounds),[]);assert(minRatio(m,p)>.30);}
 assert.deepEqual(skinMesh(m,sampleMotion(clip,0)),skinMesh(m,sampleMotion(clip,24)));
});
