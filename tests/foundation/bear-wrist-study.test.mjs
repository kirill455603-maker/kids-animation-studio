import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig,compileMotion,sampleMotion} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
import {findRegionOverlaps} from '../../src/animation/mesh-region-overlap.ts';
const read=n=>JSON.parse(readFileSync(new URL('../../assets/characters/bear/'+n,import.meta.url),'utf8'));
const base=read('connected-joint-study-v1.json'),study=read('wrist-overlap-study-v1.json'),g=base.grid,p=base.weightProfile;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function interp(x,xs,ys){if(x<=xs[0])return ys[0];for(let i=1;i<xs.length;i++)if(x<=xs[i])return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]);return ys.at(-1);}
const rig=compileRig([...base.joints.map(j=>({...j,limit:j.id==='shoulder'?[-25,25]:j.id==='elbow'?[-60,60]:j.limit})),{id:'wrist',parentId:'elbow',pivot:study.wrist.pivot,limit:study.wrist.exploratoryLimit}]);
const raw=[];for(const [row,intervals] of g.activeCellRowIntervals.entries())for(let j=0;j<intervals.length;j+=2)for(let col=intervals[j];col<intervals[j+1];col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,i)=>[id,i]));
const s=base.joints[1].pivot,e=base.joints[2].pivot,k=base.joints[3].pivot,j=study.wrist.pivot,dist=Math.hypot(e.x-s.x,e.y-s.y),dx=(e.x-s.x)/dist,dy=(e.y-s.y)/dist,wd=Math.hypot(j.x-e.x,j.y-e.y),wx=(j.x-e.x)/wd,wy=(j.y-e.y)/wd;
const core=[],vertices=ids.map(id=>{
 const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step,t=(x-s.x)*dx+(y-s.y)*dy;
 const seam=interp(y,p.shoulderSeamY,p.shoulderSeamX),span=interp(y,p.spanY,p.spanX);
 const arm=smooth((seam+span/2-x)/span)*smooth((y-280)/48)*smooth((550-y)/20);
 const elbow=smooth((t-dist+p.elbowBlendWidth/2)/p.elbowBlendWidth),a=arm*(1+elbow);
 const knee=smooth((y-k.y+p.kneeBlendWidth/2)/p.kneeBlendWidth)*smooth((326-x)/30);
 core.push(knee>0?0:Math.min(a,1));let pairs;
 if(knee>0)pairs=[['body',1-knee],['knee',knee]];
 else {const w=smooth(((x-j.x)*wx+(y-j.y)*wy+study.wrist.blendWidth/2)/study.wrist.blendWidth),v=a+w*Math.max(0,Math.min(1,a-1)),q=Math.min(2,Math.floor(v)),names=['body','shoulder','elbow','wrist'];pairs=[[names[q],1-(v-q)],[names[q+1],v-q]];}
 return {x,y,u:x/base.canvas.width,v:y/base.canvas.height,weights:pairs.filter(([,weight])=>weight>0).map(([jointId,weight])=>({jointId,weight}))};
});
const mesh=compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
const arm=[],body=[];for(const [i,t] of mesh.triangles.entries()){const c=t.map(j=>core[j]);if(Math.min(...c)>.999)arm.push(i);if(Math.max(...c)<.001)body.push(i);}
const bounds={left:0,top:0,right:base.canvas.width,bottom:base.canvas.height},area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const angles=([shoulder,elbow,knee,wrist])=>({shoulder,elbow,knee,wrist});
function metrics(pose){const ratios=mesh.triangles.map(([a,b,c])=>area(pose[a],pose[b],pose[c])/area(mesh.vertices[a],mesh.vertices[b],mesh.vertices[c]));return {min:Math.min(...ratios),max:Math.max(...ratios),issues:auditMeshPose(mesh,pose,bounds)};}
test('bear wrist: measured weights and core regions, neutral is exact',()=>{assert.equal(vertices.filter(v=>v.weights.some(w=>w.jointId==='wrist')).length,study.affectedVertices);assert.equal(arm.length,study.coreTriangleCounts.arm);assert.equal(body.length,study.coreTriangleCounts.body);assert.deepEqual(skinMesh(mesh,{}),mesh.vertices.map(({x,y,u,v})=>({x,y,u,v})));});
test('bear wrist: reproduce measured poses, reject inverted wrist and inward overlap',()=>{for(const q of study.poses){const pose=skinMesh(mesh,angles(q.angles)),m=metrics(pose);assert(Math.abs(m.min-q.minRatio)<1e-8);assert(Math.abs(m.max-q.maxRatio)<1e-8);assert.equal(m.issues.filter(i=>i.code==='inverted-triangle').length,q.inverted);assert.equal(m.issues.length,q.inverted);const hits=findRegionOverlaps(pose,mesh.triangles,arm,body);assert.equal(hits.length>0,q.coreOverlapRasterPixels>0);}});
test('bear wrist: bounded four-joint gesture has no core overlap or invalid geometry in 25 frames',()=>{const clip=compileMotion(rig,{id:'wrist-study',durationFrames:25,tracks:Object.entries(angles(study.motion.peak)).map(([jointId,angle])=>({jointId,keys:[{frame:0,angle:0},{frame:12,angle},{frame:24,angle:0}]}))});let min=Infinity,max=0;for(let i=0;i<25;i++){const pose=skinMesh(mesh,sampleMotion(clip,i)),m=metrics(pose);assert.deepEqual(m.issues,[]);assert.deepEqual(findRegionOverlaps(pose,mesh.triangles,arm,body),[]);min=Math.min(min,m.min);max=Math.max(max,m.max);}assert(Math.abs(min-study.motion.minRatio)<1e-8);assert(Math.abs(max-study.motion.maxRatio)<1e-8);assert.deepEqual(skinMesh(mesh,sampleMotion(clip,0)),skinMesh(mesh,sampleMotion(clip,24)));});
