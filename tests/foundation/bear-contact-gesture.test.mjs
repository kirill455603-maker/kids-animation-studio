import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig,compileMotion,sampleMotion} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
const read=n=>JSON.parse(readFileSync(new URL('../../assets/characters/bear/'+n,import.meta.url),'utf8'));
const gesture=read('threequarter-contact-gesture-v1.json'),study=read(gesture.baseUpper),p=study.parameters,g=study.grid;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const point=([x,y])=>({x,y}),bounds={left:0,top:0,right:640,bottom:768},area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const layers=study.meshes.map((l,i)=>{
 const arm=i===0?null:p[i===1?'near':'far'],names=['body','torso','shoulder','elbow'];
 const rig=compileRig([{id:'body',parentId:null,pivot:point(p.torsoPivot),limit:[0,0]},{id:'torso',parentId:'body',pivot:point(p.torsoPivot),limit:[-5,5]},...(arm?[{id:'shoulder',parentId:'torso',pivot:point(arm.shoulder),limit:[-40,20]},{id:'elbow',parentId:'shoulder',pivot:point(arm.elbow),limit:[-45,10]}]:[])]);
 const raw=[];for(const [row,ints] of l.rows)for(let j=0;j<ints.length;j+=2)for(let col=ints[j];col<ints[j+1];col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
 const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,j)=>[id,j]));
 const vertices=ids.map(id=>{const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step;let w;
 if(!arm){const t=smooth((p.torsoFade[1]-y)/(p.torsoFade[1]-p.torsoFade[0]));w=[[names[0],1-t],[names[1],t]];}
 else{const [sx,sy]=arm.shoulder,[ex,ey]=arm.elbow,dist=Math.hypot(ex-sx,ey-sy),along=((x-ex)*(ex-sx)+(y-ey)*(ey-sy))/dist,el=smooth((along+arm.elbowWidth/2)/arm.elbowWidth),h=smooth((y-arm.anchor[0])/(arm.anchor[1]-arm.anchor[0])),v=h*(1+el),lo=Math.min(1,Math.floor(v));w=[[names[1+lo],1-(v-lo)],[names[2+lo],v-lo]];}
 return {x,y,u:x/640,v:y/768,weights:w.filter(([,weight])=>weight>0).map(([jointId,weight])=>({jointId,weight}))};});
 return compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
});

const m=layers[1],torso=layers[0],cfg=gesture.motion;
const clip=compileMotion(m.rig,{id:'near-arm-contact',durationFrames:cfg.frames,tracks:[['shoulder',cfg.nearShoulder],['elbow',cfg.nearElbow]].map(([jointId,angle])=>({jointId,keys:[{frame:0,angle:0},{frame:cfg.peakFrame,angle},{frame:cfg.frames-1,angle:0}]}))});
const pose=i=>skinMesh(m,sampleMotion(clip,i));
const ratio=(q,[a,b,c])=>area(q[a],q[b],q[c])/area(m.vertices[a],m.vertices[b],m.vertices[c]);
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b);
test('bear contact gesture: reuse existing continuous arm topology and preserved waist layer',()=>{assert.equal(m.vertices.length,338);assert.equal(m.triangles.length,578);assert.deepEqual(gesture.paintOrder,read(gesture.baseWaist).layer.paintOrder);assert.deepEqual(pose(0),skinMesh(m,{}));assert.deepEqual(pose(24),pose(0));});
test('bear contact gesture: all 25 samples preserve geometry and reject excessive elbow compression',()=>{let min=Infinity,max=0;for(let i=0;i<cfg.frames;i++){const q=pose(i);assert.deepEqual(auditMeshPose(m,q,bounds),[]);for(const t of m.triangles){const r=ratio(q,t);assert(r>=cfg.minimumAllowedRatio);min=Math.min(min,r);max=Math.max(max,r);}}close(min,cfg.minAreaRatio);close(max,cfg.maxAreaRatio);const stress=skinMesh(m,{shoulder:cfg.stress.shoulder,elbow:cfg.stress.elbow});close(Math.min(...m.triangles.map(t=>ratio(stress,t))),cfg.stress.minAreaRatio);assert(cfg.stress.minAreaRatio<cfg.minimumAllowedRatio);});
test('bear contact gesture: hand enters projected torso region and leaves it again',()=>{const [left,top,right,bottom]=gesture.rasterEvidence.torsoRegion;
const hand=m.vertices.flatMap((v,i)=>v.y>=456&&v.y<=520&&v.x>=184&&v.x<=232?[i]:[]);assert(hand.length>0);
const inside=q=>hand.filter(i=>q[i].x>left&&q[i].x<right&&q[i].y>top&&q[i].y<bottom).length;
assert.equal(inside(pose(0)),0);assert(inside(pose(12))>0);assert.equal(inside(pose(24)),0);
assert.deepEqual(skinMesh(torso,{}),torso.vertices.map(({x,y,u,v})=>({x,y,u,v})));});
test('bear contact gesture: recorded raster evidence shows intentional foreground overlap, not a rejected collision',()=>{const e=gesture.rasterEvidence;assert.equal(e.handTorsoOverlapByFrame.length,cfg.frames);assert.equal(e.handTorsoOverlapByFrame[0],0);assert.equal(e.handTorsoOverlapByFrame[24],0);assert.equal(Math.max(...e.handTorsoOverlapByFrame),4400);assert.deepEqual(e.handTorsoOverlapByFrame,[...e.handTorsoOverlapByFrame].reverse());assert.equal(e.frontMismatches,0);assert.equal(e.connectedFrames,25);assert(e.minimumWaistAlpha>=240);});
