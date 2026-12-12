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

import {solveSoleContact} from '../../src/animation/planar-sole-contact.ts';
const gait=read('threequarter-gait-contact-v1.json'),keys=gait.motion.keys;
function sampleGait(i){for(let j=1;j<keys.length;j++){const a=keys[j-1],b=keys[j];if(i<=b[0]){const t=smooth((i-a[0])/(b[0]-a[0])),mix=(x,y)=>x*(1-t)+y*t,vec=(x,y)=>x.map((v,k)=>mix(v,y[k]));return {root:vec(a[1],b[1]),feet:[2,4].map(k=>({offset:vec(a[k],b[k]),angle:mix(a[k+1],b[k+1])}))};}}throw RangeError('frame');}
function frame(i){const {root:[dx,dy],feet}=sampleGait(i);return layers.map((l,j)=>{const {offset,angle}=feet[j],mode=angle>0?'toe':angle<0?'heel':'flat',markers=gait.soleMarkers[j],rest={ankle:l.rest.ankle,heel:point(markers.heel),toe:point(markers.toe)},target=solveSoleContact(rest,point(offset),angle,mode),s=solvePlanarLegContact(l.rest,{x:l.rest.hip.x+dx,y:l.rest.hip.y+dy},target.ankle,{footAngle:angle}),pose=skinMesh(l.mesh,s.angles).map(v=>({...v,x:v.x+dx,y:v.y+dy}));return {pose,target,angle,offset,rest,s};});}
const near=(a,b)=>assert(Math.hypot(a.x-b.x,a.y-b.y)<1e-8);
const rotated=(v,anchor,target,deg)=>{const a=deg*Math.PI/180,x=v.x-anchor.x,y=v.y-anchor.y;return {x:target.x+x*Math.cos(a)-y*Math.sin(a),y:target.y+x*Math.sin(a)+y*Math.cos(a)}};
test('bear gait: 33 samples preserve measured geometry and shoe targets with alternating stance',()=>{let min=Infinity,max=0,knee=0;for(let i=0;i<33;i++){const fs=frame(i);for(const [j,l] of layers.entries()){const f=fs[j];assert.deepEqual(auditMeshPose(l.mesh,f.pose,bounds),[]);for(const v of l.shoe)near(f.pose[v],rotated(l.mesh.vertices[v],f.rest.ankle,f.target.ankle,f.angle));for(const [a,b,c] of l.mesh.triangles){const ratio=area(f.pose[a],f.pose[b],f.pose[c])/area(l.mesh.vertices[a],l.mesh.vertices[b],l.mesh.vertices[c]);assert(ratio>=gait.motion.provisionalMinimum);min=Math.min(min,ratio);max=Math.max(max,ratio);}knee=Math.max(knee,Math.abs(f.s.angles.knee));}for(const interval of gait.motion.stanceIntervals){if(i>=interval.start&&i<=interval.end){const f=fs[interval.leg];assert.equal(f.angle,0);near(f.target.ankle,{x:f.rest.ankle.x+interval.offset[0],y:f.rest.ankle.y+interval.offset[1]});}}}assert(Math.abs(min-gait.motion.minAreaRatio)<1e-8);assert(Math.abs(max-gait.motion.maxAreaRatio)<1e-8);assert(Math.abs(knee-gait.motion.maxKneeAngle)<1e-8);});
test('bear gait: intended heel and toe markers stay anchored during four roll intervals',()=>{for(const p of gait.motion.pivotIntervals)for(let i=p.start;i<=p.end;i++){const f=frame(i)[p.leg],marker=f.rest[p.mode],expected={x:marker.x+p.offset[0],y:marker.y+p.offset[1]};near(rotated(marker,f.rest.ankle,f.target.ankle,f.angle),expected);}});
test('bear gait: final geometry equals initial geometry plus cycle translation',()=>{const start=frame(0),end=frame(32),[dx,dy]=gait.motion.cycleTranslation;for(let j=0;j<2;j++)for(let i=0;i<start[j].pose.length;i++)near(end[j].pose[i],{x:start[j].pose[i].x+dx,y:start[j].pose[i].y+dy});});
