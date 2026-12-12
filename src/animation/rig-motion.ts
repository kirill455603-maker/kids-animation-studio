/** Generic rotation-only rig, independent of character art and renderer. */
export interface JointInput {
 readonly id:string;
 readonly parentId:string|null;
 readonly pivot:Readonly<{x:number;y:number}>;
 readonly limit?:readonly [number,number];
}
export interface CompiledRig {readonly joints:readonly JointInput[];}
export interface AngleKey {readonly frame:number;readonly angle:number;}
export interface MotionTrack {readonly jointId:string;readonly keys:readonly AngleKey[];}
export interface MotionInput {readonly id:string;readonly durationFrames:number;readonly tracks:readonly MotionTrack[];}
export interface CompiledMotion extends MotionInput {readonly rig:CompiledRig;}
const fail=(message:string):never=>{throw new RangeError(message);};
function validId(id:unknown):id is string{return typeof id==='string'&&/^[a-z0-9][a-z0-9_-]*$/.test(id);}
export function compileRig(input:readonly JointInput[]):CompiledRig {
 if(!Array.isArray(input as unknown)||!input.length||input.length>256)fail('Invalid rig size');
 const byId=new Map<string,JointInput>();
 for(const joint of input){
  if(!joint||!validId(joint.id)||byId.has(joint.id)||!joint.pivot||!Number.isFinite(joint.pivot.x)||!Number.isFinite(joint.pivot.y)||!(joint.parentId===null||validId(joint.parentId)))fail('Invalid joint');
  const range=joint.limit;
  if(range!==undefined&&(!Array.isArray(range)||range.length!==2||!range.every(Number.isFinite)||range[0]>0||range[1]<0))fail('Invalid joint limits');
  const core={id:joint.id,parentId:joint.parentId,pivot:Object.freeze({x:joint.pivot.x,y:joint.pivot.y})};
  const copy:JointInput=range===undefined?Object.freeze(core):Object.freeze({...core,limit:Object.freeze([range[0],range[1]] as const)});
  byId.set(joint.id,copy);
 }
 if(input.filter(j=>j.parentId===null).length!==1)fail('Expected one rig root');
 const ordered:JointInput[]=[],seen=new Set<string>(),visiting=new Set<string>();
 function visit(id:string):void {
  if(seen.has(id))return;
  const joint=byId.get(id);
  if(!joint||visiting.has(id))return fail('Missing parent or cyclic rig');
  visiting.add(id);
  if(joint.parentId!==null)visit(joint.parentId);
  visiting.delete(id);seen.add(id);ordered.push(joint);
 }
 for(const id of [...byId.keys()].sort())visit(id);
 return Object.freeze({joints:Object.freeze(ordered)});
}
export function compileMotion(rig:CompiledRig,input:MotionInput):CompiledMotion {
 if(!input||!validId(input.id)||!Number.isSafeInteger(input.durationFrames)||input.durationFrames<1||input.durationFrames>36000||!Array.isArray(input.tracks as unknown))fail('Invalid clip');
 const snapshot=compileRig(rig.joints),byId=new Map(snapshot.joints.map(j=>[j.id,j])),seen=new Set<string>(),tracks:MotionTrack[]=[];
 for(const track of input.tracks){
  const joint=byId.get(track?.jointId);
  if(!joint||seen.has(track.jointId)||!Array.isArray(track.keys as unknown)||!track.keys.length)return fail('Invalid track');
  seen.add(track.jointId);
  let prev=-1;const keys:AngleKey[]=[];
  for(const key of track.keys){
   if(!key||!Number.isSafeInteger(key.frame)||key.frame<=prev||key.frame>=input.durationFrames||!Number.isFinite(key.angle))fail('Invalid keyframe');
   const [min,max]=joint.limit??[0,0];
   if(key.angle<min||key.angle>max)fail('Keyframe outside joint range');
   keys.push(Object.freeze({frame:key.frame,angle:key.angle}));prev=key.frame;
  }
  tracks.push(Object.freeze({jointId:track.jointId,keys:Object.freeze(keys)}));
 }
 tracks.sort((a,b)=>a.jointId<b.jointId?-1:a.jointId>b.jointId?1:0);
 return Object.freeze({id:input.id,durationFrames:input.durationFrames,rig:snapshot,tracks:Object.freeze(tracks)});
}
/** Smoothstep interpolation, endpoint hold, and neutral for absent tracks. */
export function sampleMotion(motion:CompiledMotion,frame:number):Readonly<Record<string,number>> {
 if(!Number.isFinite(frame)||frame<0||frame>motion.durationFrames-1)fail('Frame outside clip');
 const values:Record<string,number>=Object.fromEntries(motion.rig.joints.map(j=>[j.id,0]));
 for(const track of motion.tracks){
  const first=track.keys[0]!,last=track.keys[track.keys.length-1]!;
  if(frame<=first.frame){values[track.jointId]=first.angle;continue;}
  if(frame>=last.frame){values[track.jointId]=last.angle;continue;}
  let lo=0,hi=track.keys.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(track.keys[mid]!.frame<=frame)lo=mid;else hi=mid;}
  const a=track.keys[lo]!,b=track.keys[hi]!,t=(frame-a.frame)/(b.frame-a.frame),s=t*t*(3-2*t);
  values[track.jointId]=a.angle*(1-s)+b.angle*s;
 }
 return Object.freeze(values);
}
export interface FrameAudit {readonly passed:boolean;readonly checkedFrames:number;readonly failures:readonly {readonly frame:number;readonly issues:readonly string[]}[];}
/** Exhaustive discrete-frame audit. Callback evaluates renderer-specific geometry. */
export function auditMotionFrames(motion:CompiledMotion,check:(angles:Readonly<Record<string,number>>,frame:number)=>readonly string[]):FrameAudit {
 const failures:{readonly frame:number;readonly issues:readonly string[]}[]=[];
 for(let frame=0;frame<motion.durationFrames;frame++){
  const issues=check(sampleMotion(motion,frame),frame);
  if(!Array.isArray(issues as unknown)||issues.some(i=>typeof i!=='string'||!i))fail('Invalid frame audit evidence');
  if(issues.length)failures.push(Object.freeze({frame,issues:Object.freeze([...issues])}));
 }
 return Object.freeze({passed:failures.length===0,checkedFrames:motion.durationFrames,failures:Object.freeze(failures)});
}
