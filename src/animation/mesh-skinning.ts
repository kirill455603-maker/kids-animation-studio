import {compileRig} from './rig-motion.ts';
import type {CompiledRig} from './rig-motion.ts';

export interface MeshWeight {readonly jointId:string;readonly weight:number}
export interface MeshPoint {readonly x:number;readonly y:number;readonly u:number;readonly v:number}
export interface MeshVertex extends MeshPoint {readonly weights:readonly MeshWeight[]}
export type MeshTriangle=readonly [number,number,number];
export interface MeshInput {readonly vertices:readonly MeshVertex[];readonly triangles:readonly MeshTriangle[]}
export interface CompiledMesh extends MeshInput {readonly rig:CompiledRig}
export interface MeshBounds {readonly left:number;readonly top:number;readonly right:number;readonly bottom:number}
export type MeshIssue={readonly code:'out-of-bounds';readonly vertex:number}|{readonly code:'degenerate-triangle'|'inverted-triangle';readonly triangle:number};
type Transform={c:number;s:number;tx:number;ty:number};
const fail=(m:string):never=>{throw new RangeError(m);};
const EPS=1e-8;
const area=(a:MeshPoint,b:MeshPoint,c:MeshPoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const finitePoint=(v:MeshPoint)=>v&&[v.x,v.y,v.u,v.v].every(Number.isFinite);
const point=(v:MeshPoint):MeshPoint=>Object.freeze({x:v.x,y:v.y,u:v.u,v:v.v});

/** Immutable bind-pose triangle mesh. UV coordinates are normalized, independent of geometry. */
export function compileMesh(rig:CompiledRig,input:MeshInput):CompiledMesh {
 const snapshot=compileRig(rig.joints),ids=new Set(snapshot.joints.map(j=>j.id));
 if(!input||!Array.isArray(input.vertices)||input.vertices.length<3||input.vertices.length>65536||!Array.isArray(input.triangles)||!input.triangles.length||input.triangles.length>131072)fail('Invalid mesh size');
 const vertices:MeshVertex[]=[];
 for(const v of input.vertices){
  if(!finitePoint(v)||v.u<0||v.u>1||v.v<0||v.v>1||!Array.isArray(v.weights)||v.weights.length<1||v.weights.length>2)fail('Invalid vertex or weights');
  const weights:MeshWeight[]=[],used=new Set<string>();let sum=0;
  for(const w of v.weights){if(!w||!ids.has(w.jointId)||used.has(w.jointId)||!Number.isFinite(w.weight)||w.weight<=0||w.weight>1)fail('Invalid joint weight');used.add(w.jointId);sum+=w.weight;weights.push(Object.freeze({jointId:w.jointId,weight:w.weight}));}
  if(Math.abs(sum-1)>EPS)fail('Weights must sum to one');
  vertices.push(Object.freeze({...point(v),weights:Object.freeze(weights.map(w=>Object.freeze({jointId:w.jointId,weight:w.weight/sum})))}));
 }
 const triangles:MeshTriangle[]=[],seen=new Set<string>();
 for(const t of input.triangles){
  if(!Array.isArray(t)||t.length!==3||!t.every(i=>Number.isSafeInteger(i)&&i>=0&&i<vertices.length)||new Set(t).size!==3)fail('Invalid triangle indices');
  const key=[...t].sort((a,b)=>a-b).join(',');if(seen.has(key))fail('Duplicate triangle');seen.add(key);
  const a=area(vertices[t[0]]!,vertices[t[1]]!,vertices[t[2]]!);if(!Number.isFinite(a)||Math.abs(a)<=EPS)fail('Degenerate bind triangle');
  triangles.push(Object.freeze([t[0],t[1],t[2]] as const));
 }
 return Object.freeze({rig:snapshot,vertices:Object.freeze(vertices),triangles:Object.freeze(triangles)});
}

/** Forward skinning using the same parent-relative rotations and bind pivots as the existing rig. */
export function skinMesh(mesh:CompiledMesh,angles:Readonly<Record<string,number>>={}):readonly MeshPoint[]{
 if(!angles||typeof angles!=='object'||Array.isArray(angles))fail('Invalid pose');
 const ids=new Map(mesh.rig.joints.map(j=>[j.id,j]));
 for(const [id,a] of Object.entries(angles)){const j=ids.get(id);if(!j||!Number.isFinite(a))fail('Invalid joint angle');const [lo,hi]=j!.limit??[0,0];if(a<lo||a>hi)fail('Angle outside joint range');}
 if(Object.values(angles).every(a=>a===0))return Object.freeze(mesh.vertices.map(point));
 const transforms=new Map<string,Transform>();
 for(const joint of mesh.rig.joints){
  const parent=joint.parentId===null?{c:1,s:0,tx:0,ty:0}:transforms.get(joint.parentId);
  if(!parent)fail('Invalid rig order');const p=parent!;
  const a=(Object.hasOwn(angles,joint.id)?angles[joint.id]!:0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),{x,y}=joint.pivot;
  const tx=x-c*x+s*y,ty=y-s*x-c*y;
  const m={c:p.c*c-p.s*s,s:p.s*c+p.c*s,tx:p.c*tx-p.s*ty+p.tx,ty:p.s*tx+p.c*ty+p.ty};
  if(!Object.values(m).every(Number.isFinite))fail('Invalid transform');transforms.set(joint.id,m);
 }
 return Object.freeze(mesh.vertices.map(v=>{
  let x=0,y=0;
  for(const w of v.weights){const m=transforms.get(w.jointId)!;x+=w.weight*(m.c*v.x-m.s*v.y+m.tx);y+=w.weight*(m.s*v.x+m.c*v.y+m.ty);}
  if(!Number.isFinite(x)||!Number.isFinite(y))fail('Invalid skinned point');return point({x,y,u:v.u,v:v.v});
 }));
}

/** Geometry checks only: no claim about texture appearance, self-intersection or anatomy. */
export function auditMeshPose(mesh:CompiledMesh,pose:readonly MeshPoint[],bounds:MeshBounds):readonly MeshIssue[]{
 if(!bounds||![bounds.left,bounds.top,bounds.right,bounds.bottom].every(Number.isFinite)||bounds.left>=bounds.right||bounds.top>=bounds.bottom||!Array.isArray(pose)||pose.length!==mesh.vertices.length)fail('Invalid audit input');
 const issues:MeshIssue[]=[];
 for(let i=0;i<pose.length;i++){const p=pose[i]!;if(!finitePoint(p)||p.u!==mesh.vertices[i]!.u||p.v!==mesh.vertices[i]!.v)fail('Invalid pose point or UV drift');if(p.x<bounds.left-EPS||p.x>bounds.right+EPS||p.y<bounds.top-EPS||p.y>bounds.bottom+EPS)issues.push(Object.freeze({code:'out-of-bounds',vertex:i}));}
 for(let i=0;i<mesh.triangles.length;i++){const [a,b,c]=mesh.triangles[i]!;const rest=area(mesh.vertices[a]!,mesh.vertices[b]!,mesh.vertices[c]!),current=area(pose[a]!,pose[b]!,pose[c]!);if(!Number.isFinite(current))fail('Invalid pose area');if(Math.abs(current)<=EPS)issues.push(Object.freeze({code:'degenerate-triangle',triangle:i}));else if(Math.sign(rest)!==Math.sign(current))issues.push(Object.freeze({code:'inverted-triangle',triangle:i}));}
 return Object.freeze(issues);
}
