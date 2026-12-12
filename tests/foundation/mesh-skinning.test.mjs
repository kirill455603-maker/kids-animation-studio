import test from 'node:test';
import assert from 'node:assert/strict';
import {compileRig,compileMotion,sampleMotion} from '../../src/animation/rig-motion.ts';
const load=()=>import('../../src/animation/mesh-skinning.ts');
const rig=()=>compileRig([{id:'shoulder',parentId:null,pivot:{x:0,y:0},limit:[-90,90]},{id:'elbow',parentId:'shoulder',pivot:{x:10,y:0},limit:[-90,90]}]);
const v=(x,y,w=0)=>({x,y,u:x/20,v:(y+2)/4,weights:w===0?[{jointId:'shoulder',weight:1}]:w===1?[{jointId:'elbow',weight:1}]:[{jointId:'shoulder',weight:1-w},{jointId:'elbow',weight:w}]});
const input=()=>({vertices:[v(0,-2),v(10,-2,.5),v(20,-2,1),v(0,2),v(10,2,.5),v(20,2,1)],triangles:[[0,1,3],[1,4,3],[1,2,4],[2,5,4]]});
const near=(a,b)=>assert(Math.abs(a-b)<1e-8, a+' != '+b);
test('mesh neutral pose preserves positions and UV exactly, and snapshots mutable input',async()=>{
 const {compileMesh,skinMesh}=await load();const src=input(),m=compileMesh(rig(),src);src.vertices[0].x=100;src.vertices[0].weights[0].weight=0;src.triangles[0][0]=5;
 const out=skinMesh(m,{});assert.deepEqual(out,input().vertices.map(({x,y,u,v})=>({x,y,u,v})));assert(Object.isFrozen(m.vertices[0].weights[0]));assert.deepEqual(m.triangles,input().triangles);
});
test('mesh blends both bones at a shared elbow vertex, inherits shoulder rotation and keeps UV',async()=>{
 const {compileMesh,skinMesh}=await load();const m=compileMesh(rig(),input());const p=skinMesh(m,{elbow:90});near(p[1].x,11);near(p[1].y,-1);near(p[2].x,12);near(p[2].y,10);assert.equal(p[1].u,.5);assert.equal(p[1].v,0);
 const q=skinMesh(m,{shoulder:90,elbow:90});near(q[2].x,-10);near(q[2].y,12);
});
test('mesh rejects bad indices, repeated vertices, degenerate rest triangles, UV and weights',async()=>{
 const {compileMesh}=await load();for(const change of [s=>s.triangles[0]=[0,1,99],s=>s.triangles[0]=[0,0,1],s=>s.triangles[0]=[0,1,2],s=>s.vertices[0].u=-.1,s=>s.vertices[0].x=Infinity,s=>s.vertices[0].weights[0].weight=.5,s=>s.vertices[0].weights[0].jointId='missing',s=>s.vertices[1].weights[1].jointId='shoulder',s=>s.vertices[0].weights[0].weight=-1]){const s=input();change(s);assert.throws(()=>compileMesh(rig(),s),RangeError);}
});
test('mesh QA detects inverted, collapsed and out-of-canvas vertices',async()=>{
 const {compileMesh,skinMesh,auditMeshPose}=await load();const m=compileMesh(rig(),input());const p=skinMesh(m,{});assert.deepEqual(auditMeshPose(m,p,{left:0,top:-2,right:20,bottom:2}),[]);
 const q=p.map(x=>({...x}));q[0].y=5;q[2].x=q[1].x;q[2].y=q[1].y;const issues=auditMeshPose(m,q,{left:0,top:-2,right:20,bottom:2});assert(issues.some(x=>x.code==='inverted-triangle'));assert(issues.some(x=>x.code==='degenerate-triangle'));assert(issues.some(x=>x.code==='out-of-bounds'));
});
test('mesh consumes existing smoothstep motion without changing rig and returns deterministically to neutral',async()=>{
 const {compileMesh,skinMesh}=await load();const r=rig(),m=compileMesh(r,input());const clip=compileMotion(r,{id:'bend',durationFrames:9,tracks:[{jointId:'elbow',keys:[{frame:0,angle:0},{frame:4,angle:60},{frame:8,angle:0}]}]});const frames=Array.from({length:9},(_,i)=>skinMesh(m,sampleMotion(clip,i)));assert.deepEqual(frames[0],frames[8]);assert.notDeepEqual(frames[0],frames[4]);assert.deepEqual(frames[4],skinMesh(m,sampleMotion(clip,4)));assert.throws(()=>skinMesh(m,{elbow:91}),RangeError);assert.throws(()=>skinMesh(m,{unknown:0}),RangeError);
});
