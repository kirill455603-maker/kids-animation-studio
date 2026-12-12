import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig,compileMotion,sampleMotion} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
const read=n=>JSON.parse(readFileSync(new URL('../../assets/characters/bear/'+n,import.meta.url),'utf8'));
const study=read('leg-articulation-study-v1.json'),base=read(study.basePath),g=base.grid,p=study.weightProfile;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function interp(x,xs,ys){if(x<=xs[0])return ys[0];for(let i=1;i<xs.length;i++)if(x<=xs[i])return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]);return ys.at(-1);}
const raw=[];for(const [row,intervals] of g.activeCellRowIntervals.entries())for(let j=0;j<intervals.length;j+=2)for(let col=intervals[j];col<intervals[j+1];col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,i)=>[id,i]));
const rig=compileRig(study.joints),names=['body','hip','knee','ankle'];
const vertices=ids.map(id=>{const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step,seam=interp(y,p.seamY,p.seamX),span=interp(y,p.spanY,p.spanX),side=smooth((seam+span/2-x)/span);
 const h=smooth((y-study.joints[1].pivot.y+p.hipWidth/2)/p.hipWidth),k=smooth((y-study.joints[2].pivot.y+p.kneeWidth/2)/p.kneeWidth),a=smooth((y-study.joints[3].pivot.y+p.ankleWidth/2)/p.ankleWidth),v=side*(h+k+a),lo=Math.min(2,Math.floor(v));
 return {x,y,u:x/base.canvas.width,v:y/base.canvas.height,weights:[[names[lo],1-(v-lo)],[names[lo+1],v-lo]].filter(([,weight])=>weight>0).map(([jointId,weight])=>({jointId,weight}))};
});
const mesh=compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
const bounds={left:0,top:0,right:base.canvas.width,bottom:base.canvas.height},area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angles=([hip,knee,ankle])=>({hip,knee,ankle});
function metrics(pose){const ratios=mesh.triangles.map(([a,b,c])=>area(pose[a],pose[b],pose[c])/area(mesh.vertices[a],mesh.vertices[b],mesh.vertices[c]));return {min:Math.min(...ratios),max:Math.max(...ratios),issues:auditMeshPose(mesh,pose,bounds)};}
const shoe=vertices.flatMap((v,i)=>v.y>=696&&v.x<315?[i]:[]),staticCore=vertices.flatMap((v,i)=>v.x>=340||v.y<=480?[i]:[]);
test('bear leg study: three joint chain and rigid shoe weights preserve original neutral mesh',()=>{assert.equal(vertices.length,3406);assert.equal(mesh.triangles.length,6332);assert.equal(rig.joints.find(j=>j.id==='knee').parentId,'hip');assert.equal(rig.joints.find(j=>j.id==='ankle').parentId,'knee');assert.equal(shoe.length,141);for(const i of shoe)assert.deepEqual(vertices[i].weights,[{jointId:'ankle',weight:1}]);assert.deepEqual(skinMesh(mesh,{}),mesh.vertices.map(({x,y,u,v})=>({x,y,u,v})));});
test('bear leg study: reproduces measured poses and rejects excessive compression without inversion',()=>{for(const q of study.poses){const m=metrics(skinMesh(mesh,angles(q.angles)));assert(Math.abs(m.min-q.minRatio)<1e-8);assert(Math.abs(m.max-q.maxRatio)<1e-8);assert.deepEqual(m.issues,[]);assert.equal(m.min>=study.provisionalMinAreaRatio,q.acceptedGeometry);}});
test('bear leg study: 25-frame frontal step preserves shoe distances, upper body and neutral return',()=>{const clip=compileMotion(rig,{id:'leg-side-step',durationFrames:25,tracks:Object.entries(angles(study.motion.peak)).map(([jointId,angle])=>({jointId,keys:[{frame:0,angle:0},{frame:12,angle},{frame:24,angle:0}]}))});let min=Infinity,max=0,drift=0,staticDrift=0,lift=0;assert.equal(staticCore.length,2772);const restBottom=Math.max(...shoe.map(i=>vertices[i].y));
 for(let i=0;i<25;i++){const pose=skinMesh(mesh,sampleMotion(clip,i)),m=metrics(pose);assert.deepEqual(m.issues,[]);assert(m.min>=study.provisionalMinAreaRatio);min=Math.min(min,m.min);max=Math.max(max,m.max);for(const j of shoe)drift=Math.max(drift,Math.abs(dist(pose[j],pose[shoe[0]])-dist(vertices[j],vertices[shoe[0]])));for(const j of staticCore)staticDrift=Math.max(staticDrift,Math.abs(pose[j].x-vertices[j].x),Math.abs(pose[j].y-vertices[j].y));lift=Math.max(lift,restBottom-Math.max(...shoe.map(j=>pose[j].y)));}
 assert(Math.abs(min-study.motion.minRatio)<1e-8);assert(Math.abs(max-study.motion.maxRatio)<1e-8);assert(drift<1e-8);assert(staticDrift<.04);assert(Math.abs(lift-study.motion.maxShoeBottomLift)<1e-8);assert.deepEqual(skinMesh(mesh,sampleMotion(clip,0)),skinMesh(mesh,sampleMotion(clip,24)));});
