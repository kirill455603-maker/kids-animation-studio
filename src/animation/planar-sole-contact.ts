import type {LegPoint} from './planar-leg-contact.ts';
export interface SoleRest {readonly ankle:LegPoint;readonly heel:LegPoint;readonly toe:LegPoint}
export type SoleMode='flat'|'swing'|'heel'|'toe';
export interface SoleSolution {readonly ankle:LegPoint;readonly contact:LegPoint|null}
const valid=(p:LegPoint)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const point=(x:number,y:number):LegPoint=>Object.freeze({x,y});
/** Rotation in the projected image plane around a specified sole marker.
 * Displacement is relative to the bind marker; caller owns its stance interval.
 * No ground or physical balance simulation is implied. */
export function solveSoleContact(rest:SoleRest,displacement:LegPoint,angle:number,mode:SoleMode):SoleSolution{
 if(!rest||!valid(rest.ankle)||!valid(rest.heel)||!valid(rest.toe)||!valid(displacement)||!Number.isFinite(angle)||Math.abs(angle)>360||!['flat','swing','heel','toe'].includes(mode)||Math.hypot(rest.heel.x-rest.toe.x,rest.heel.y-rest.toe.y)<=1e-8||(mode==='flat'&&angle!==0))throw new RangeError('Invalid projected sole contact');
 const a=rest.ankle;
 if(mode==='flat'||mode==='swing')return Object.freeze({ankle:point(a.x+displacement.x,a.y+displacement.y),contact:null});
 const p=rest[mode],dx=p.x-a.x,dy=p.y-a.y,r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r),target=point(p.x+displacement.x,p.y+displacement.y);
 return Object.freeze({ankle:point(target.x-(dx*c-dy*s),target.y-(dx*s+dy*c)),contact:target});
}
