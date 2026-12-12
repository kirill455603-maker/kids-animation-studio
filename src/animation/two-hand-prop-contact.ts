import {solvePlanarLegContact} from './planar-leg-contact.ts';
import type {AttachmentPoint,RigidAttachment} from './rigid-prop-attachment.ts';
export interface ArmContactRest {
 readonly shoulder:AttachmentPoint;
 readonly elbow:AttachmentPoint;
 readonly grip:AttachmentPoint;
 readonly wrist?:Readonly<{pivot:AttachmentPoint;angle:number}>;
}
export interface HandContact {
 readonly shoulder:number;
 readonly elbow:number;
 readonly wrist:number;
 readonly target:AttachmentPoint;
}
const valid=(p:AttachmentPoint)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function rotate(p:AttachmentPoint,c:AttachmentPoint,deg:number):AttachmentPoint{
 const a=deg*Math.PI/180,x=p.x-c.x,y=p.y-c.y;
 return {x:c.x+x*Math.cos(a)-y*Math.sin(a),y:c.y+x*Math.sin(a)+y*Math.cos(a)};
}
/** Projected two-arm IK for a rigid prop with two authored grip points.
 * Wrist rotation is prescribed, not inferred. No collision, finger, or depth simulation. */
export function solveTwoHandPropContact(arms:readonly [ArmContactRest,ArmContactRest],bind:readonly [AttachmentPoint,AttachmentPoint],anchor:AttachmentPoint,target:RigidAttachment):readonly [HandContact,HandContact]{
 if(!Array.isArray(arms)||arms.length!==2||!Array.isArray(bind)||bind.length!==2||!bind.every(valid)||!valid(anchor)||!valid(target)||!Number.isFinite(target.angle)||Math.abs(target.angle)>360||Math.hypot(bind[1].x-bind[0].x,bind[1].y-bind[0].y)<=1e-8)throw new RangeError('Invalid two-hand contact');
 function solve(arm:ArmContactRest,marker:AttachmentPoint):HandContact{
  if(!arm||!valid(arm.shoulder)||!valid(arm.elbow)||!valid(arm.grip)||(arm.wrist&&(!valid(arm.wrist.pivot)||!Number.isFinite(arm.wrist.angle)||Math.abs(arm.wrist.angle)>360)))throw new RangeError('Invalid arm contact chain');
  const q=rotate(marker,anchor,target.angle),p=Object.freeze({x:q.x-anchor.x+target.x,y:q.y-anchor.y+target.y});
  const wrist=arm.wrist?.angle??0,grip=arm.wrist?rotate(arm.grip,arm.wrist.pivot,wrist):arm.grip;
  const s=solvePlanarLegContact({hip:arm.shoulder,knee:arm.elbow,ankle:grip},arm.shoulder,p);
  return Object.freeze({shoulder:s.angles.hip,elbow:s.angles.knee,wrist,target:p});
 }
 return Object.freeze([solve(arms[0],bind[0]),solve(arms[1],bind[1])] as const);
}
