import {bearFrontV4} from './bear-front-v4.ts';
import {createBearArtPack,type ArtLayer} from './modular-bear.ts';

export interface Point {readonly x:number;readonly y:number;}
export interface Rect extends Point {readonly width:number;readonly height:number;}
export interface RasterLayerInput {
  readonly id:string;
  readonly assetPath:string;
  readonly pixelWidth:number;
  readonly pixelHeight:number;
  readonly rect:Rect;
  readonly pivot:Point;
}
export interface RasterManifest {
  readonly schemaVersion:1;
  readonly characterId:'bear';
  readonly revision:number;
  readonly viewAngleDeg:0;
  readonly canvas:{readonly width:480;readonly height:640};
  readonly layers:readonly RasterLayerInput[];
}
export type HybridLayer =
  | (ArtLayer & {readonly kind:'svg'})
  | (RasterLayerInput & {readonly kind:'raster';readonly parentId:string|null;readonly localPivotPx:Point});
export interface BearRasterPilot {
  readonly characterId:'bear';readonly revision:number;readonly approved:false;
  readonly layers:readonly HybridLayer[];
}
function positiveInt(value:unknown):value is number {
  return typeof value==='number'&&Number.isSafeInteger(value)&&value>0;
}
function validPoint(p:Point):boolean {
  return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
}
function reject(message:string):never {throw new RangeError(message);}
function snapshot(layer:RasterLayerInput,original:ArtLayer):HybridLayer {
  const {rect,pivot,pixelWidth,pixelHeight,assetPath}=layer;
  if(typeof assetPath!=='string'||!/^assets\/characters\/bear\/raster\/[a-z0-9][a-z0-9_-]*\.png$/.test(assetPath))reject('Invalid local PNG path');
  if(!positiveInt(pixelWidth)||!positiveInt(pixelHeight))reject('Invalid pixel dimensions');
  if(!validPoint(rect)||!positiveInt(rect.width)||!positiveInt(rect.height)||rect.x<0||rect.y<0||rect.x+rect.width>480||rect.y+rect.height>640)reject('Invalid crop rectangle');
  if(!validPoint(pivot)||pivot.x!==original.pivot.x||pivot.y!==original.pivot.y)reject('Rig pivot mismatch');
  if(pivot.x<rect.x||pivot.y<rect.y||pivot.x>=rect.x+rect.width||pivot.y>=rect.y+rect.height)reject('Pivot outside crop');
  if(BigInt(pixelWidth)*BigInt(rect.height)!==BigInt(pixelHeight)*BigInt(rect.width))reject('Aspect ratio mismatch');
  const localPivotPx=Object.freeze({x:(pivot.x-rect.x)*(pixelWidth/rect.width),y:(pivot.y-rect.y)*(pixelHeight/rect.height)});
  return Object.freeze({kind:'raster',id:original.id,parentId:original.parentId,assetPath,pixelWidth,pixelHeight,rect:Object.freeze({x:rect.x,y:rect.y,width:rect.width,height:rect.height}),pivot:original.pivot,localPivotPx});
}
/** Compile a draft hybrid pack; does not decode or certify image files. */
export function compileBearRasterPilot(manifest:RasterManifest):BearRasterPilot {
  if(!manifest||manifest.schemaVersion!==1||manifest.characterId!=='bear'||manifest.viewAngleDeg!==0||!positiveInt(manifest.revision)||manifest.canvas?.width!==480||manifest.canvas?.height!==640||!Array.isArray(manifest.layers as unknown))reject('Invalid raster manifest');
  const baseline=createBearArtPack('baseline');
  const known=new Map(baseline.layers.map(layer=>[layer.id,layer]));
  const overrides=new Map<string,HybridLayer>();
  for(const entry of manifest.layers){
    if(!entry||typeof entry.id!=='string'||overrides.has(entry.id))reject('Invalid or duplicate layer id');
    const original=known.get(entry.id);
    if(!original)reject('Unknown layer id');
    overrides.set(entry.id,snapshot(entry,original));
  }
  const layers=baseline.layers.map((layer):HybridLayer=>overrides.get(layer.id)??Object.freeze({...layer,kind:'svg' as const}));
  if(layers.length!==bearFrontV4.paintOrder.length)throw new Error('Paint order mismatch');
  return Object.freeze({characterId:'bear',revision:manifest.revision,approved:false,layers:Object.freeze(layers)});
}
/** IHDR only, not a PNG decoder or alpha-content check. */
export function validateRgbaPngHeader(bytes:Uint8Array,width:number,height:number):void {
  const prefix=[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82];
  if(!(bytes instanceof Uint8Array)||bytes.length<33||prefix.some((v,i)=>bytes[i]!==v)||!positiveInt(width)||!positiveInt(height))reject('Invalid PNG header');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(16)!==width||view.getUint32(20)!==height||bytes[24]!==8||bytes[25]!==6||bytes[26]!==0||bytes[27]!==0||(bytes[28]!==0&&bytes[28]!==1))reject('Expected declared 8-bit RGBA PNG');
}
