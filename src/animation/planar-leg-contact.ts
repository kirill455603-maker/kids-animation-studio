/** A projected two-bone contact solve. Angles are bind-relative, compatible with
 * the existing rotation-only rig; translation is applied once to the whole pose.
 * This is not a 3D or balance/contact simulation. */
export interface LegPoint {readonly x:number;readonly y:number}
export interface LegRest {readonly hip:LegPoint;readonly knee:LegPoint;readonly ankle:LegPoint}
export interface LegContactOptions {readonly bendSide?:-1|1;readonly footAngle?:number}
export interface LegContactSolution {readonly angles:Readonly<{hip:number;knee:number;ankle:number}>;readonly translation:LegPoint;readonly knee:LegPoint}
const EPS=1e-8;
const fail=(message:string):never=>{throw new RangeError(message)};
const valid=(p:LegPoint)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const len=(a:LegPoint,b:LegPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const arg=(a:LegPoint,b:LegPoint)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
const wrap=(a:number)=>((a+180)%360+360)%360-180;
const same=(a:LegPoint,b:LegPoint)=>a.x===b.x&&a.y===b.y;
const point=(x:number,y:number):LegPoint=>Object.freeze({x,y});

export function solvePlanarLegContact(rest:LegRest,hipTarget:LegPoint,ankleTarget:LegPoint,options:LegContactOptions={}):LegContactSolution{
 if(!rest||!valid(rest.hip)||!valid(rest.knee)||!valid(rest.ankle)||!valid(hipTarget)||!valid(ankleTarget)||!options)fail('Invalid leg or target');
 const {hip,knee,ankle}=rest,l1=len(hip,knee),l2=len(knee,ankle),d=len(hipTarget,ankleTarget);
 const foot=options.footAngle??0;if(!Number.isFinite(foot)||Math.abs(foot)>360)fail('Invalid foot rotation');
 if(![l1,l2,d].every(Number.isFinite)||l1<=EPS||l2<=EPS||d<=EPS||d>l1+l2+EPS||d<Math.abs(l1-l2)-EPS)fail('Unreachable or singular leg');
 const cross=(ankle.x-hip.x)*(knee.y-hip.y)-(ankle.y-hip.y)*(knee.x-hip.x);
 const side=options.bendSide??Math.sign(cross);
 if(side!==-1&&side!==1)fail('Bend branch must be specified');
 if(!Number.isFinite(cross))fail('Invalid reference branch');
 const translation=point(hipTarget.x-hip.x,hipTarget.y-hip.y);
 if(same(hip,hipTarget)&&same(ankle,ankleTarget)&&(side===Math.sign(cross)||cross===0)){
  return Object.freeze({angles:Object.freeze({hip:0,knee:0,ankle:foot}),translation,knee:point(knee.x,knee.y)});
 }
 const dx=(ankleTarget.x-hipTarget.x)/d,dy=(ankleTarget.y-hipTarget.y)/d;
 const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const k=point(hipTarget.x+along*dx-side*height*dy,hipTarget.y+along*dy+side*height*dx);
 if(!valid(k)||Math.abs(len(hipTarget,k)-l1)>EPS*Math.max(1,l1)||Math.abs(len(k,ankleTarget)-l2)>EPS*Math.max(1,l2))fail('Invalid leg solution');
 const ha=wrap(arg(hipTarget,k)-arg(hip,knee)),ka=wrap(arg(k,ankleTarget)-arg(knee,ankle)-ha),aa=foot-ha-ka;
 return Object.freeze({angles:Object.freeze({hip:ha,knee:ka,ankle:aa}),translation,knee:k});
}
