import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig,compileMotion,sampleMotion} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
const study=JSON.parse(readFileSync(new URL('../../assets/characters/bear/connected-joint-study-v1.json',import.meta.url),'utf8'));
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function interp(x,xs,ys){if(x<=xs[0])return ys[0];for(let i=1;i<xs.length;i++)if(x<=xs[i])return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]);return ys.at(-1);}
const rig=compileRig(study.joints), g=study.grid, p=study.weightProfile, raw=[];
assert.equal(g.activeCellRowIntervals.length,g.rows-1);
for(const [row,intervals] of g.activeCellRowIntervals.entries())for(let j=0;j<intervals.length;j+=2)for(let col=intervals[j];col<intervals[j+1];col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,i)=>[id,i]));
const s=study.joints[1].pivot,e=study.joints[2].pivot,k=study.joints[3].pivot,dist=Math.hypot(e.x-s.x,e.y-s.y),dx=(e.x-s.x)/dist,dy=(e.y-s.y)/dist;
const vertices=ids.map(id=>{
 const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step,t=(x-s.x)*dx+(y-s.y)*dy;
 const seam=interp(y,p.shoulderSeamY,p.shoulderSeamX),span=interp(y,p.spanY,p.spanX);
 const arm=smooth((seam+span/2-x)/span)*smooth((y-280)/48)*smooth((550-y)/20);
 const elbow=smooth((t-dist+p.elbowBlendWidth/2)/p.elbowBlendWidth),a=arm*(1+elbow);
 const knee=smooth((y-k.y+p.kneeBlendWidth/2)/p.kneeBlendWidth)*smooth((326-x)/30);
 const weights=(knee>0?[['body',1-knee],['knee',knee]]:a<=1?[['body',1-a],['shoulder',a]]:[['shoulder',2-a],['elbow',a-1]]).filter(([,w])=>w>0).map(([jointId,weight])=>({jointId,weight}));
 return {x,y,u:x/study.canvas.width,v:y/study.canvas.height,weights};
});
const mesh=compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
const bounds={left:0,top:0,right:study.canvas.width,bottom:study.canvas.height};
const area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function metrics(pose){const ratios=mesh.triangles.map(([a,b,c])=>area(pose[a],pose[b],pose[c])/area(mesh.vertices[a],mesh.vertices[b],mesh.vertices[c]));return {min:Math.min(...ratios),max:Math.max(...ratios),issues:auditMeshPose(mesh,pose,bounds)};}
const angles=([shoulder,elbow,knee])=>({shoulder,elbow,knee});
test('connected bear mesh: measured full silhouette topology, UV and neutral pose',()=>{assert.equal(mesh.vertices.length,3406);assert.equal(mesh.triangles.length,6332);assert.deepEqual(skinMesh(mesh,{}),mesh.vertices.map(({x,y,u,v})=>({x,y,u,v})));});
test('connected bear mesh: reproduces all six measured poses and rejects stress inversions',()=>{for(const p of study.localArtworkStudy.poses){const m=metrics(skinMesh(mesh,angles(p.angles)));assert(Math.abs(m.min-p.minRatio)<1e-8);assert(Math.abs(m.max-p.maxRatio)<1e-8);assert.equal(m.issues.filter(i=>i.code==='inverted-triangle').length,p.inverted);assert.equal(m.issues.length,p.inverted);}});
test('connected bear mesh: 25-frame combined gesture preserves geometry and neutral return',()=>{const clip=compileMotion(rig,{id:'connected-study',durationFrames:25,tracks:Object.entries(angles(study.localArtworkStudy.motion.peak)).map(([jointId,angle])=>({jointId,keys:[{frame:0,angle:0},{frame:12,angle},{frame:24,angle:0}]}))});let min=Infinity,max=0;for(let i=0;i<25;i++){const m=metrics(skinMesh(mesh,sampleMotion(clip,i)));assert.deepEqual(m.issues,[]);min=Math.min(min,m.min);max=Math.max(max,m.max);}assert(Math.abs(min-study.localArtworkStudy.motion.minRatio)<1e-8);assert(Math.abs(max-study.localArtworkStudy.motion.maxRatio)<1e-8);assert.deepEqual(skinMesh(mesh,sampleMotion(clip,0)),skinMesh(mesh,sampleMotion(clip,24)));});
