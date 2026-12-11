import {validateScene,type SceneManifest} from './scene.ts';
import {localToWorld,sortLayers,type Point2D,type Transform2D,type LayerRef} from './spatial.ts';
import {compileTimeline,eventsAtFrame,type TimelineEvent} from './timeline.ts';

export interface Viewport { readonly width:number; readonly height:number; }
export interface CameraPose { readonly centerX:number; readonly centerY:number; readonly zoom:number; }
export interface CameraKey extends CameraPose { readonly frame:number; }
export interface CompositionLayer extends LayerRef {
  readonly transform:Transform2D;
  readonly eventId?:string;
}
export interface CompositionInput {
  readonly scene:SceneManifest;
  readonly viewport:Viewport;
  readonly cameraKeys:readonly CameraKey[];
  readonly layers:readonly CompositionLayer[];
  readonly events:readonly TimelineEvent[];
}
export interface ComposedLayer extends LayerRef {
  readonly screenPosition:Point2D;
  readonly scaleX:number; readonly scaleY:number;
  readonly rotationDeg:number; readonly pivotX:number; readonly pivotY:number;
}
export interface ComposedFrame {
  readonly sceneId:string;
  readonly frame:number;
  readonly camera:CameraPose;
  readonly activeEventIds:readonly string[];
  readonly layers:readonly ComposedLayer[];
}

function positiveInt(value:number):boolean {return Number.isSafeInteger(value)&&value>0;}
function finitePoint(point:Point2D):Point2D {
  if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)) throw new RangeError('Invalid point');
  return point;
}
function checkViewport(v:Viewport):void {
  if(!v||!positiveInt(v.width)||!positiveInt(v.height)) throw new RangeError('Invalid viewport');
}
function pose(c:CameraPose):CameraPose {
  if(!c||![c.centerX,c.centerY,c.zoom].every(Number.isFinite)||c.zoom<=0) throw new RangeError('Invalid camera pose');
  return {centerX:c.centerX,centerY:c.centerY,zoom:c.zoom};
}
function checkFrame(frame:number,duration:number):void {
  if(!positiveInt(duration)||!Number.isSafeInteger(frame)||frame<0||frame>=duration) throw new RangeError('Invalid scene frame');
}
export function worldToScreen(point:Point2D,camera:CameraPose,viewport:Viewport):Point2D {
  finitePoint(point);checkViewport(viewport);pose(camera);
  return finitePoint({x:(point.x-camera.centerX)*camera.zoom+viewport.width/2,y:(point.y-camera.centerY)*camera.zoom+viewport.height/2});
}
export function screenToWorld(point:Point2D,camera:CameraPose,viewport:Viewport):Point2D {
  finitePoint(point);checkViewport(viewport);pose(camera);
  return finitePoint({x:(point.x-viewport.width/2)/camera.zoom+camera.centerX,y:(point.y-viewport.height/2)/camera.zoom+camera.centerY});
}
export function sampleCamera(keys:readonly CameraKey[],frame:number,durationFrames:number):CameraPose {
  checkFrame(frame,durationFrames);
  if(!Array.isArray(keys as unknown)||keys.length===0) throw new RangeError('Camera requires keyframes');
  let previous=-1;
  for(const key of keys){
    if(!key)throw new RangeError('Invalid camera key');
    checkFrame(key.frame,durationFrames);pose(key);
    if(key.frame<=previous)throw new RangeError('Camera keys must be strictly ordered');
    previous=key.frame;
  }
  const first=keys[0];
  const last=keys[keys.length-1];
  if(!first||!last)throw new RangeError('Missing camera keys');
  if(frame<=first.frame)return pose(first);
  if(frame>=last.frame)return pose(last);
  for(let i=1;i<keys.length;i++){
    const a=keys[i-1],b=keys[i];
    if(!a||!b)throw new RangeError('Missing camera key');
    if(frame<=b.frame){
      const t=(frame-a.frame)/(b.frame-a.frame);
      const mix=(x:number,y:number)=>x*(1-t)+y*t;
      return pose({centerX:mix(a.centerX,b.centerX),centerY:mix(a.centerY,b.centerY),zoom:mix(a.zoom,b.zoom)});
    }
  }
  throw new RangeError('Camera sample not found');
}
export function composeFrame(input:CompositionInput,frame:number):ComposedFrame {
  if(!input||validateScene(input.scene).length)throw new RangeError('Invalid scene manifest');
  const {scene,viewport}=input;
  checkFrame(frame,scene.durationFrames);checkViewport(viewport);
  const camera=sampleCamera(input.cameraKeys,frame,scene.durationFrames);
  const timeline=compileTimeline(scene.durationFrames,input.events);
  const eventIds=new Set(timeline.events.map(event=>event.id));
  const activeEventIds=eventsAtFrame(timeline,frame).map(event=>event.id);
  const active=new Set(activeEventIds);
  const layers:ComposedLayer[]=[];
  for(const layer of sortLayers(input.layers)){
    if(layer.eventId!==undefined&&!eventIds.has(layer.eventId))throw new RangeError('Unknown layer event: '+layer.eventId);
    const t=layer.transform;
    if(!t)throw new RangeError('Missing layer transform');
    const pivot=localToWorld({x:t.pivotX,y:t.pivotY},t);
    const overlay=layer.band==='overlay';
    const zoom=overlay?1:camera.zoom;
    const screenPosition=overlay?pivot:worldToScreen(pivot,camera,viewport);
    const scaleX=t.scaleX*zoom,scaleY=t.scaleY*zoom;
    if(!Number.isFinite(scaleX)||!Number.isFinite(scaleY)||scaleX<=0||scaleY<=0)throw new RangeError('Invalid composed scale');
    if(layer.eventId!==undefined&&!active.has(layer.eventId))continue;
    layers.push({id:layer.id,band:layer.band,z:layer.z,screenPosition,scaleX,scaleY,rotationDeg:t.rotationDeg,pivotX:t.pivotX,pivotY:t.pivotY});
  }
  return {sceneId:scene.id,frame,camera,activeEventIds,layers};
}
