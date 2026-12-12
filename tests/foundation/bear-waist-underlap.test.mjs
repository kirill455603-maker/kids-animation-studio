import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compileRig} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
const url=n=>new URL('../../assets/characters/bear/'+n,import.meta.url),read=n=>JSON.parse(readFileSync(url(n),'utf8'));
const study=read('threequarter-waist-underlap-v1.json'),support=read(study.basePath),stride=read(support.baseStride),l=study.layer,g=l.grid,e=study.rasterEvidence;
test('waist underlap: actual lossless artwork blob, crop dimensions, and back-to-front order',()=>{
 const bytes=readFileSync(url(l.file));assert.equal(bytes.length,l.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),l.sha256);
 assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,16),'WEBPVP8L');assert.equal(bytes[20],0x2f);
 const header=bytes.readUInt32LE(21);assert.equal((header&0x3fff)+1,l.crop.width);assert.equal(((header>>>14)&0x3fff)+1,l.crop.height);
 assert.equal((header>>>28)&1,1);assert.deepEqual(l.paintOrder,['waist-underlap','far-leg','near-leg','far-arm','torso','near-arm']);
 assert.equal(l.anchor,'pelvis-root-translation-only');assert.equal(l.opacity,1);
});
test('waist underlap: common root anchored grid covers the split across all gait samples',()=>{
 const raw=[];for(let row=g.rowStart;row<=g.rowEndInclusive;row++)for(let col=g.colStart;col<=g.colEndInclusive;col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
 const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,i)=>[id,i]));
 const vertices=ids.map(id=>({x:(id%g.columns)*g.step,y:Math.floor(id/g.columns)*g.step,u:(id%g.columns)*g.step/640,v:Math.floor(id/g.columns)*g.step/768,weights:[{jointId:'body',weight:1}]}));
 const mesh=compileMesh(compileRig([{id:'body',parentId:null,pivot:{x:320,y:510},limit:[0,0]}]),{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
 assert.equal(mesh.vertices.length,110);assert.equal(mesh.triangles.length,168);assert.equal(g.vertices,110);assert.equal(g.triangles,168);
 assert(l.crop.x>=Math.min(...vertices.map(v=>v.x)));assert(l.crop.x+l.crop.width<=Math.max(...vertices.map(v=>v.x)));assert(l.crop.y>=Math.min(...vertices.map(v=>v.y)));assert(l.crop.y+l.crop.height<=Math.max(...vertices.map(v=>v.y)));
 const start=skinMesh(mesh,{}),keys=stride.motion.keys;let end;
 for(let i=0;i<33;i++){const j=keys.findIndex((k,j)=>j>0&&i<=k[0]),a=keys[j-1],b=keys[j],t=(i-a[0])/(b[0]-a[0]),s=t*t*(3-2*t),dx=48*i/32+support.motion.rootXAmplitude*Math.sin(2*Math.PI*i/32),dy=a[1][1]*(1-s)+b[1][1]*s;const pose=start.map(v=>({...v,x:v.x+dx,y:v.y+dy}));assert.deepEqual(auditMeshPose(mesh,pose,{left:0,top:0,right:640,bottom:768}),[]);end=pose;}
 for(let i=0;i<start.length;i++){assert(Math.abs(end[i].x-start[i].x-48)<1e-8);assert(Math.abs(end[i].y-start[i].y-3)<1e-8);}
});
const over=(front,back)=>Math.round(front+back*(255-front)/255);
test('waist underlap: source-over reproduces fractional split-alpha defect and bounded repair',()=>{
 const a=over(126,127);assert.equal(a,190);assert(a<240);assert(over(a,253)>=254);
 assert.equal(e.samples.length,33);assert.equal(e.underlayMinAlphaByFrame.length,33);
 for(const [i,[count,before,after]] of e.samples.entries()){
  assert.equal(count>0,before<e.roi.alphaThreshold);
  const lower=over(before,e.underlayMinAlphaByFrame[i])-e.maximumSourceOverRoundingDifference;
  assert(lower>=e.roi.alphaThreshold);assert(after>=lower&&after>=254);
 }
 assert.equal(e.samples.reduce((sum,v)=>sum+v[0],0),2655);assert.equal(e.samples.filter(v=>v[0]>0).length,20);assert.equal(Math.min(...e.samples.map(v=>v[1])),187);assert.equal(Math.min(...e.samples.map(v=>v[2])),254);
 assert.equal(e.afterLowAlphaTotal,0);assert.equal(e.afterAffectedFrames,0);assert.equal(e.connectedFrames,e.frames);assert.equal(e.changedOutsideUnderlay,0);assert.equal(e.alphaDecreases,0);
});
