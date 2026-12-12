import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
import {solvePlanarLegContact} from '../../src/animation/planar-leg-contact.ts';
const study=JSON.parse(readFileSync(new URL('../../assets/characters/bear/threequarter-contact-study-v1.json',import.meta.url),'utf8'));
const g=study.grid,p=study.weightProfile,smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function interp(x,xs,ys){if(x<=xs[0])return ys[0];for(let i=1;i<xs.length;i++)if(x<=xs[i])return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]);return ys.at(-1);}
const point=([x,y])=>({x,y}),legs=study.bindLegs.map(l=>({hip:point(l[0]),knee:point(l[1]),ankle:point(l[2])}));
const names=['body','near-hip','near-knee','near-ankle','far-hip','far-knee','far-ankle'];
const rig=compileRig([{id:'body',parentId:null,pivot:{x:320,y:480},limit:[0,0]},...legs.flatMap((leg,i)=>['hip','knee','ankle'].map((key,j)=>({id:names[1+i*3+j],parentId:j===0?'body':names[i*3+j],pivot:leg[key],limit:[-90,90]})))]);
const raw=[];assert.equal(g.activeCellRowIntervals.length,g.rows-1);
for(const [row,intervals] of g.activeCellRowIntervals.entries())for(let j=0;j<intervals.length;j+=2)for(let col=intervals[j];col<intervals[j+1];col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,i)=>[id,i]));
const vertices=ids.map(id=>{
 const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step,seam=interp(y,p.seamY,p.seamX)+64,side=smooth((seam+p.seamWidth/2-x)/p.seamWidth),weights=Array(7).fill(0);
 for(let i=0;i<2;i++){
  const leg=legs[i],frac=i===0?side:1-side,gate0=i===0?smooth((x-64-166)/18):smooth((347+64-x)/20),gate=gate0+(1-gate0)*smooth((y-516)/35);
  const h=smooth((y-leg.hip.y+p.hipWidth/2)/p.hipWidth)*gate,k=smooth((y-leg.knee.y+p.kneeWidth/2)/p.kneeWidth)*gate,a=smooth((y-leg.ankle.y-p.ankleOffset+p.ankleWidth/2)/p.ankleWidth)*gate,v=h+k+a,lo=Math.min(2,Math.floor(v)),joint=[0,1+3*i,2+3*i,3+3*i];
  weights[joint[lo]]+=frac*(1-(v-lo));weights[joint[lo+1]]+=frac*(v-lo);
 }
 const top=weights.map((weight,j)=>({jointId:names[j],weight,j})).sort((a,b)=>Math.round(a.weight*1e12)-Math.round(b.weight*1e12)||a.j-b.j).slice(-2).filter(w=>w.weight>0),sum=top.reduce((a,b)=>a+b.weight,0);
 return {x,y,u:x/study.canvas.width,v:y/study.canvas.height,weights:top.map(({jointId,weight})=>({jointId,weight:weight/sum}))};
});
const mesh=compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
const bounds={left:0,top:0,right:640,bottom:768},area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const shoe=vertices.flatMap((v,i)=>v.y>=688?[i]:[]),upper=vertices.flatMap((v,i)=>v.y<=440?[i]:[]);
function solve([dx,dy]){
 const solutions=legs.map(l=>solvePlanarLegContact(l,{x:l.hip.x+dx,y:l.hip.y+dy},l.ankle)),angles=Object.fromEntries(solutions.flatMap((s,i)=>Object.entries(s.angles).map(([k,v])=>[names[1+i*3+['hip','knee','ankle'].indexOf(k)],v])));
 const pose=skinMesh(mesh,angles).map(v=>({...v,x:v.x+dx,y:v.y+dy})),ratios=mesh.triangles.map(([a,b,c])=>area(pose[a],pose[b],pose[c])/area(mesh.vertices[a],mesh.vertices[b],mesh.vertices[c]));
 return {solutions,pose,min:Math.min(...ratios),max:Math.max(...ratios),issues:auditMeshPose(mesh,pose,bounds)};
}
test('threequarter bear: measured topology and neutral skinning',()=>{assert.equal(vertices.length,2777);assert.equal(mesh.triangles.length,5180);assert.equal(shoe.length,293);assert.equal(upper.length,1610);assert.deepEqual(solve([0,0]).pose,mesh.vertices.map(({x,y,u,v})=>({x,y,u,v})));});
test('threequarter bear: solver matches measured knee flexion and rejects compression or inversion at deeper poses',()=>{for(const q of study.poses){const m=solve(q.shift);for(let i=0;i<2;i++)for(const [j,key] of ['hip','knee','ankle'].entries())assert(Math.abs(m.solutions[i].angles[key]-q.angles[i][j])<1e-8);assert(Math.abs(m.min-q.minRatio)<1e-8, 'shift '+q.shift+' min '+m.min+' expected '+q.minRatio);assert(Math.abs(m.max-q.maxRatio)<1e-8);assert.equal(m.issues.filter(i=>i.code==='inverted-triangle').length,q.inverted);assert.equal(m.issues.length,q.inverted);assert.equal(m.min>=study.provisionalMinAreaRatio,q.shift[1]<=study.motion.peakShift[1]);}});
test('threequarter bear: 25-frame planted flexion holds both shoes, original bone lengths and upper body translation',()=>{let min=Infinity,max=0;for(let i=0;i<25;i++){const u=Math.min(i,24-i)/12,dy=study.motion.peakShift[1]*smooth(u),m=solve([0,dy]);assert.deepEqual(m.issues,[]);assert(m.min>=study.provisionalMinAreaRatio,'frame '+i+' min '+m.min);min=Math.min(min,m.min);max=Math.max(max,m.max);
 for(const j of shoe)assert(dist(m.pose[j],vertices[j])<1e-8);for(const j of upper)assert(dist(m.pose[j],{x:vertices[j].x,y:vertices[j].y+dy})<1e-8);
 for(const [j,l] of legs.entries()){const k=m.solutions[j].knee;assert(Math.abs(dist(k,{x:l.hip.x,y:l.hip.y+dy})-dist(l.knee,l.hip))<1e-8);assert(Math.abs(dist(k,l.ankle)-dist(l.knee,l.ankle))<1e-8);}
 }assert(Math.abs(min-study.motion.minRatio)<1e-8);assert(Math.abs(max-study.motion.maxRatio)<1e-8);});
