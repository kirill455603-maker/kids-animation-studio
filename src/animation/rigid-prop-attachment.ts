export interface AttachmentPoint {readonly x:number;readonly y:number}
export interface RigidAttachment extends AttachmentPoint {readonly angle:number}
const valid=(p:AttachmentPoint)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
/** A rigid projected attachment from two bind/posed grip markers. Rejects
 * deformation of their separation; no inferred grasp or depth semantics. */
export function resolveRigidAttachment(bind:readonly [AttachmentPoint,AttachmentPoint],posed:readonly [AttachmentPoint,AttachmentPoint],anchor:AttachmentPoint):RigidAttachment{
 if(!Array.isArray(bind)||bind.length!==2||!Array.isArray(posed)||posed.length!==2||!bind.every(valid)||!posed.every(valid)||!valid(anchor))throw new RangeError('Invalid grip markers');
 const [a,b]=bind,[c,d]=posed,ux=b.x-a.x,uy=b.y-a.y,vx=d.x-c.x,vy=d.y-c.y,l=Math.hypot(ux,uy),m=Math.hypot(vx,vy);
 if(!Number.isFinite(l)||!Number.isFinite(m)||l<=1e-8||m<=1e-8||Math.abs(l-m)>1e-8*Math.max(1,l))throw new RangeError('Grip separation is not rigid');
 const cos=(ux/l)*(vx/m)+(uy/l)*(vy/m),sin=(ux/l)*(vy/m)-(uy/l)*(vx/m),x=anchor.x-a.x,y=anchor.y-a.y,px=c.x+x*cos-y*sin,py=c.y+x*sin+y*cos,angle=Math.atan2(sin,cos)*180/Math.PI;
 if(![px,py,angle].every(Number.isFinite))throw new RangeError('Invalid attachment transform');
 return Object.freeze({x:px,y:py,angle:angle===0?0:angle});
}
