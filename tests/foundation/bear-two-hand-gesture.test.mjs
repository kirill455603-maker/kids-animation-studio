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
 const rig=compileRig([{id:'body',parentId:null,pivot:point(p.torsoPivot),limit:[0,0]},{id:'torso',parentId:'body',pivot:point(p.torsoPivot),limit:[-5,5]},...(arm?[{id:'shoulder',parentId:'torso',pivot:point(arm.shoulder),limit:i===2?[-20,40]:[-40,20]},{id:'elbow',parentId:'shoulder',pivot:point(arm.elbow),limit:i===2?[-10,65]:[-45,10]},...(i===1?[{id:'wrist',parentId:'elbow',pivot:point(prop.wrist.pivot),limit:[-20,20]}]:[])]:[])]);
 const raw=[];for(const [row,ints] of l.rows)for(let j=0;j<ints.length;j+=2)for(let col=ints[j];col<ints[j+1];col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
 const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,j)=>[id,j]));
 const vertices=ids.map(id=>{const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step;let w;
 if(!arm){const t=smooth((p.torsoFade[1]-y)/(p.torsoFade[1]-p.torsoFade[0]));w=[[names[0],1-t],[names[1],t]];}
 else{const [sx,sy]=arm.shoulder,[ex,ey]=arm.elbow,dist=Math.hypot(ex-sx,ey-sy),along=((x-ex)*(ex-sx)+(y-ey)*(ey-sy))/dist,el=smooth((along+arm.elbowWidth/2)/arm.elbowWidth),h=smooth((y-arm.anchor[0])/(arm.anchor[1]-arm.anchor[0])),v=h*(1+el)+(i===1?smooth((along-prop.wrist.blendStartAlongShoulderElbowAxis)/prop.wrist.blendWidth):0),lo=Math.min(i===1?2:1,Math.floor(v));w=[[names[1+lo],1-(v-lo)],[names[2+lo],v-lo]];}
 return {x,y,u:x/640,v:y/768,weights:w.filter(([,weight])=>weight>0).map(([jointId,weight])=>({jointId,weight}))};});
 return compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
});



import {solveTwoHandPropContact} from '../../src/animation/two-hand-prop-contact.ts';
import {resolveRigidAttachment} from '../../src/animation/rigid-prop-attachment.ts';
const dual=read('threequarter-two-hand-gesture-v1.json'),cfg=dual.motion,meshes=layers.slice(1),anchor=point(dual.prop.anchor),bind=dual.prop.grips.map(point),origin=point(dual.prop.bindOrigin);
const rests=dual.arms.map((a,i)=>({shoulder:point(p[i===0?'near':'far'].shoulder),elbow:point(p[i===0?'near':'far'].elbow),grip:point(a.grip),...(i===0?{wrist:{pivot:point(prop.wrist.pivot),angle:a.wristAngle}}:{})}));
const gripIds=dual.arms.map((a,i)=>meshes[i].vertices.findIndex(v=>v.x===a.grip[0]&&v.y===a.grip[1]));
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function frame(i,raise=cfg.raise,tilt=cfg.tilt){
 const t=smooth(Math.min(i,cfg.frames-1-i)/cfg.peakFrame),target={x:anchor.x,y:anchor.y-raise*t,angle:tilt*t},s=solveTwoHandPropContact(rests,bind,anchor,target);
 const pose=meshes.map((m,j)=>skinMesh(m,{shoulder:s[j].shoulder,elbow:s[j].elbow,...(j===0?{wrist:s[j].wrist}:{})}));
 return {target,s,pose,grip:pose.map((q,j)=>q[gripIds[j]])};
}
const ratios=(m,q)=>m.triangles.map(([a,b,c])=>area(q[a],q[b],q[c])/area(m.vertices[a],m.vertices[b],m.vertices[c]));
test('bear two hands: both authored grip vertices use rigid influences and original topology',()=>{assert.equal(meshes[0].vertices.length,338);assert.equal(meshes[1].vertices.length,203);assert.deepEqual(meshes[0].vertices[gripIds[0]].weights,[{jointId:'wrist',weight:1}]);assert.deepEqual(meshes[1].vertices[gripIds[1]].weights,[{jointId:'elbow',weight:1}]);});
test('bear two hands: all 25 samples preserve both contacts and rigid card size',()=>{let min=[Infinity,Infinity],max=[0,0];for(let i=0;i<cfg.frames;i++){const f=frame(i);for(let j=0;j<2;j++){assert(dist(f.grip[j],f.s[j].target)<1e-8);assert.deepEqual(auditMeshPose(meshes[j],f.pose[j],bounds),[]);const r=ratios(meshes[j],f.pose[j]);min[j]=Math.min(min[j],...r);max[j]=Math.max(max[j],...r);assert(r.every(x=>x>=cfg.minimumAllowedRatio));}close(dist(...f.grip),80);const a=resolveRigidAttachment(bind,f.grip,anchor),b=resolveRigidAttachment(bind,f.grip,origin),c=resolveRigidAttachment(bind,f.grip,{x:origin.x+dual.prop.size[0],y:origin.y});close(a.x,f.target.x);close(a.y,f.target.y);close(a.angle,f.target.angle);close(dist(b,c),104);}close(min[0],cfg.nearMinRatio);close(min[1],cfg.farMinRatio);close(max[0],cfg.nearMaxRatio);close(max[1],cfg.farMaxRatio);assert.deepEqual(frame(0).pose,frame(24).pose);});
test('bear two hands: reject deeper lift for excessive compression even with reachable grips',()=>{const f=frame(12,cfg.stress.raise,cfg.stress.tilt);for(let j=0;j<2;j++)assert(dist(f.grip[j],f.s[j].target)<1e-8);const min=meshes.map((m,j)=>Math.min(...ratios(m,f.pose[j])));close(min[0],cfg.stress.nearMinRatio);close(min[1],cfg.stress.farMinRatio);assert(min.every(x=>x<cfg.minimumAllowedRatio));});
test('bear two hands: gesture-specific paint order preserves waist underlay and foreground grips',()=>{assert.deepEqual(dual.prop.paintOrder,['waist-underlap','far-leg','near-leg','torso','shape-card','far-arm','near-arm']);assert.equal(dual.prop.file,prop.prop.file);assert.equal(dual.rasterEvidence.connectedFrames,cfg.frames);assert(dual.rasterEvidence.minimumWaistAlpha>=240);});
