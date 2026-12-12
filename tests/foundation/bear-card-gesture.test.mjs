import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig,compileMotion,sampleMotion} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
const read=n=>JSON.parse(readFileSync(new URL('../../assets/characters/bear/'+n,import.meta.url),'utf8'));
const prop=read('threequarter-card-gesture-v1.json'),gesture=read(prop.baseGesture),study=read(gesture.baseUpper),p=study.parameters,g=study.grid;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const point=([x,y])=>({x,y}),bounds={left:0,top:0,right:640,bottom:768},area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const layers=study.meshes.map((l,i)=>{
 const arm=i===0?null:p[i===1?'near':'far'],names=['body','torso','shoulder','elbow','wrist'];
 const rig=compileRig([{id:'body',parentId:null,pivot:point(p.torsoPivot),limit:[0,0]},{id:'torso',parentId:'body',pivot:point(p.torsoPivot),limit:[-5,5]},...(arm?[{id:'shoulder',parentId:'torso',pivot:point(arm.shoulder),limit:[-40,20]},{id:'elbow',parentId:'shoulder',pivot:point(arm.elbow),limit:[-45,10]},...(i===1?[{id:'wrist',parentId:'elbow',pivot:point(prop.wrist.pivot),limit:[-20,20]}]:[])]:[])]);
 const raw=[];for(const [row,ints] of l.rows)for(let j=0;j<ints.length;j+=2)for(let col=ints[j];col<ints[j+1];col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
 const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,j)=>[id,j]));
 const vertices=ids.map(id=>{const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step;let w;
 if(!arm){const t=smooth((p.torsoFade[1]-y)/(p.torsoFade[1]-p.torsoFade[0]));w=[[names[0],1-t],[names[1],t]];}
 else{const [sx,sy]=arm.shoulder,[ex,ey]=arm.elbow,dist=Math.hypot(ex-sx,ey-sy),along=((x-ex)*(ex-sx)+(y-ey)*(ey-sy))/dist,el=smooth((along+arm.elbowWidth/2)/arm.elbowWidth),h=smooth((y-arm.anchor[0])/(arm.anchor[1]-arm.anchor[0])),v=h*(1+el)+(i===1?smooth((along-prop.wrist.blendStartAlongShoulderElbowAxis)/prop.wrist.blendWidth):0),lo=Math.min(i===1?2:1,Math.floor(v));w=[[names[1+lo],1-(v-lo)],[names[2+lo],v-lo]];}
 return {x,y,u:x/640,v:y/768,weights:w.filter(([,weight])=>weight>0).map(([jointId,weight])=>({jointId,weight}))};});
 return compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
});


import {resolveRigidAttachment} from '../../src/animation/rigid-prop-attachment.ts';
import {createHash} from 'node:crypto';
const m=layers[1],cfg=prop.motion,clip=compileMotion(m.rig,{id:'card-gesture',durationFrames:cfg.frames,tracks:['shoulder','elbow','wrist'].map((jointId,i)=>({jointId,keys:[{frame:0,angle:0},{frame:cfg.peakFrame,angle:cfg.peakAngles[i]},{frame:cfg.frames-1,angle:0}]}))});
const pose=i=>skinMesh(m,sampleMotion(clip,i)),ratio=(q,[a,b,c])=>area(q[a],q[b],q[c])/area(m.vertices[a],m.vertices[b],m.vertices[c]);
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ids=prop.prop.gripMarkers.map(([x,y])=>m.vertices.findIndex(v=>v.x===x&&v.y===y)),bind=ids.map(i=>m.vertices[i]),origin=point(prop.prop.bindOrigin);
test('bear card: measured wrist transition and fully rigid grip markers',()=>{assert.equal(m.vertices.length,338);assert.equal(m.triangles.length,578);assert.equal(m.vertices.filter(v=>v.weights.some(w=>w.jointId==='wrist')).length,prop.wrist.affectedVertices);assert.equal(m.vertices.filter(v=>v.weights.length===1&&v.weights[0].jointId==='wrist').length,prop.wrist.rigidVertices);for(const v of bind)assert.deepEqual(v.weights,[{jointId:'wrist',weight:1}]);assert.deepEqual(pose(0),pose(24));});
test('bear card: all 25 wrist samples preserve valid geometry and reject excessive negative bend',()=>{let min=Infinity,max=0;for(let i=0;i<cfg.frames;i++){const q=pose(i);assert.deepEqual(auditMeshPose(m,q,bounds),[]);for(const t of m.triangles){const r=ratio(q,t);assert(r>=cfg.minimumAllowedRatio);min=Math.min(min,r);max=Math.max(max,r);}}close(min,cfg.minAreaRatio);close(max,cfg.maxAreaRatio);const [shoulder,elbow,wrist]=cfg.stress.angles,q=skinMesh(m,{shoulder,elbow,wrist});close(Math.min(...m.triangles.map(t=>ratio(q,t))),cfg.stress.minAreaRatio);assert(cfg.stress.minAreaRatio<cfg.minimumAllowedRatio);});
test('bear card: rigid attachment follows grip and preserves card width and orientation across 25 frames',()=>{for(let i=0;i<cfg.frames;i++){const q=pose(i),grip=ids.map(j=>q[j]),a=resolveRigidAttachment(bind,grip,origin),b=resolveRigidAttachment(bind,grip,{x:origin.x+prop.prop.size[0],y:origin.y});close(dist(a,b),76);close(dist(grip[0],grip[1]),16);const angles=sampleMotion(clip,i);close(a.angle,angles.shoulder+angles.elbow+angles.wrist);if(i===12){close(grip[0].x,cfg.peakGrip[0]);close(grip[0].y,cfg.peakGrip[1]);close(a.angle,cfg.peakPropAngle);}if(i===0||i===24){close(a.x,origin.x);close(a.y,origin.y);close(a.angle,0);}}});
test('bear card: original vector asset and explicit foreground order',()=>{const bytes=readFileSync(new URL('../../assets/characters/bear/'+prop.prop.file,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),prop.prop.sha256);assert.deepEqual(prop.prop.paintOrder.filter(x=>x!=='shape-card'),gesture.paintOrder);assert.equal(prop.prop.paintOrder.indexOf('shape-card')+1,prop.prop.paintOrder.indexOf('near-arm'));});
