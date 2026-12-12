import {compileRig,compileMotion,sampleMotion,type CompiledRig,type CompiledMotion,type MotionInput,type FrameAudit} from './rig-motion.ts';
const fail=(m:string):never=>{throw new RangeError(m);};
export interface MotionLibrary {readonly rig:CompiledRig;readonly clips:readonly CompiledMotion[];}
export function compileMotionLibrary(rig:CompiledRig,clips:readonly MotionInput[]):MotionLibrary{
 if(!Array.isArray(clips as unknown)||clips.length<1||clips.length>256)fail('Invalid clip library');
 const snapshot=compileRig(rig.joints),seen=new Set<string>();
 const result=clips.map(clip=>{
  const c=compileMotion(snapshot,clip);
  if(seen.has(c.id))fail('Duplicate motion id');
  seen.add(c.id);return c;
 });
 result.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return Object.freeze({rig:snapshot,clips:Object.freeze(result)});
}
export function getMotion(library:MotionLibrary,id:string):CompiledMotion{
 return library.clips.find(c=>c.id===id)??fail('Unknown motion: '+id);
}
/** Parallel clips must agree on duration and own distinct tracks. */
export function combineMotions(library:MotionLibrary,id:string,names:readonly string[]):CompiledMotion{
 if(!Array.isArray(names as unknown)||!names.length||new Set(names).size!==names.length)fail('Invalid parallel selection');
 const clips=names.map(name=>getMotion(library,name)),durationFrames=clips[0]!.durationFrames;
 if(clips.some(c=>c.durationFrames!==durationFrames))fail('Parallel duration mismatch');
 return compileMotion(library.rig,{id,durationFrames,tracks:clips.flatMap(c=>c.tracks)});
}
interface SequenceItem {readonly motion:CompiledMotion;readonly startFrame:number;readonly endFrame:number;}
export interface MotionSequence {readonly rig:CompiledRig;readonly items:readonly SequenceItem[];readonly durationFrames:number;readonly transitionSteps:number;}
/** Transition steps measure distance between the old last frame and new first frame. */
export function compileSequence(library:MotionLibrary,names:readonly string[],transitionSteps:number):MotionSequence{
 if(!Array.isArray(names as unknown)||!names.length||names.length>256||!Number.isSafeInteger(transitionSteps)||transitionSteps<1||transitionSteps>36000)fail('Invalid sequence');
 const items:SequenceItem[]=[];let start=0;
 for(const id of names){
  const motion=getMotion(library,id),end=start+motion.durationFrames-1;
  if(end>=36000)fail('Sequence too long');
  items.push(Object.freeze({motion,startFrame:start,endFrame:end}));start=end+transitionSteps;
 }
 return Object.freeze({rig:library.rig,items:Object.freeze(items),durationFrames:items[items.length-1]!.endFrame+1,transitionSteps});
}
export function sampleSequence(sequence:MotionSequence,frame:number):Readonly<Record<string,number>>{
 if(!Number.isFinite(frame)||frame<0||frame>sequence.durationFrames-1)fail('Frame outside sequence');
 for(let i=0;i<sequence.items.length;i++){
  const item=sequence.items[i]!;
  if(frame>=item.startFrame&&frame<=item.endFrame)return sampleMotion(item.motion,frame-item.startFrame);
  const next=sequence.items[i+1];
  if(next&&frame>item.endFrame&&frame<next.startFrame){
   const a=sampleMotion(item.motion,item.motion.durationFrames-1),b=sampleMotion(next.motion,0);
   const t=(frame-item.endFrame)/(next.startFrame-item.endFrame),s=t*t*(3-2*t);
   return Object.freeze(Object.fromEntries(sequence.rig.joints.map(j=>[j.id,a[j.id]!*(1-s)+b[j.id]!*s])));
  }
 }
 return fail('Unresolved sequence frame');
}
export function auditSequence(sequence:MotionSequence,check:(angles:Readonly<Record<string,number>>,frame:number)=>readonly string[]):FrameAudit{
 const failures:{readonly frame:number;readonly issues:readonly string[]}[]=[];
 for(let frame=0;frame<sequence.durationFrames;frame++){
  const issues=check(sampleSequence(sequence,frame),frame);
  if(!Array.isArray(issues as unknown)||issues.some(i=>typeof i!=='string'||!i))fail('Invalid frame audit evidence');
  if(issues.length)failures.push(Object.freeze({frame,issues:Object.freeze([...issues])}));
 }
 return Object.freeze({passed:failures.length===0,checkedFrames:sequence.durationFrames,failures:Object.freeze(failures)});
}
