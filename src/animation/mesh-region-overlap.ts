import type {MeshPoint,MeshTriangle} from './mesh-skinning.ts';
export interface RegionOverlap {readonly a:number;readonly b:number}
type Shape={id:number;points:readonly MeshPoint[];left:number;right:number;top:number;bottom:number};
const EPS=1e-8;
const fail=(m:string):never=>{throw new RangeError(m);};
function intersects(a:Shape,b:Shape):boolean{
 if(Math.min(a.right,b.right)-Math.max(a.left,b.left)<=EPS||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<=EPS)return false;
 for(const p of [a.points,b.points])for(let i=0;i<3;i++){
  const u=p[i]!,v=p[(i+1)%3]!,dx=v.x-u.x,dy=v.y-u.y,n=Math.hypot(dx,dy),nx=-dy/n,ny=dx/n;
  const x=a.points.map(q=>q.x*nx+q.y*ny),y=b.points.map(q=>q.x*nx+q.y*ny);
  if(Math.min(Math.max(...x),Math.max(...y))-Math.max(Math.min(...x),Math.min(...y))<=EPS)return false;
 }
 return true;
}
/** Positive projected triangle-area intersections between explicitly selected, disjoint
 * regions. Shared edges/points are not intersections. No alpha or depth semantics. */
export function findRegionOverlaps(pose:readonly MeshPoint[],triangles:readonly MeshTriangle[],groupA:readonly number[],groupB:readonly number[]):readonly RegionOverlap[]{
 if(!Array.isArray(pose)||!Array.isArray(triangles)||!Array.isArray(groupA)||!Array.isArray(groupB)||pose.length>65536||triangles.length>131072)fail('Invalid overlap input');
 const used=new Set<number>();
 function shapes(group:readonly number[]):Shape[]{return group.map(id=>{
  if(!Number.isSafeInteger(id)||id<0||id>=triangles.length||used.has(id))fail('Invalid or overlapping region membership');
  used.add(id);const t=triangles[id]!;
  if(!Array.isArray(t)||t.length!==3||!t.every(i=>Number.isSafeInteger(i)&&i>=0&&i<pose.length)||new Set(t).size!==3)fail('Invalid selected triangle');
  const p=t.map(i=>pose[i]!);if(p.some(q=>!q||!Number.isFinite(q.x)||!Number.isFinite(q.y)))fail('Invalid selected point');
  const [a,b,c]=p,area=(b!.x-a!.x)*(c!.y-a!.y)-(b!.y-a!.y)*(c!.x-a!.x);
  if(!Number.isFinite(area)||Math.abs(area)<=EPS)fail('Degenerate selected triangle');
  return {id,points:p,left:Math.min(...p.map(q=>q.x)),right:Math.max(...p.map(q=>q.x)),top:Math.min(...p.map(q=>q.y)),bottom:Math.max(...p.map(q=>q.y))};
 });}
 const a=shapes(groupA),b=shapes(groupB).sort((x,y)=>x.left-y.left||x.id-y.id),out:RegionOverlap[]=[];
 for(const x of a)for(const y of b){if(y.left>=x.right-EPS)break;if(y.right<=x.left+EPS||y.top>=x.bottom-EPS||y.bottom<=x.top+EPS)continue;if(intersects(x,y))out.push(Object.freeze({a:x.id,b:y.id}));}
 return Object.freeze(out.sort((x,y)=>x.a-y.a||x.b-y.b));
}
