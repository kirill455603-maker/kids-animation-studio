import {encodeRgbaPng,decodeRgbaPng,dimensions,checkRaster} from './rgba-png.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export {encodeRgbaPng,decodeRgbaPng};
const fail=m=>{throw new RangeError(m);};
export function normalizeTransparentPixels(r){
 checkRaster(r);const rgba=new Uint8Array(r.rgba);
 for(let i=0;i<rgba.length;i+=4)if(!rgba[i+3])rgba.fill(0,i,i+4);
 return {width:r.width,height:r.height,rgba};
}
// Provisional pixel partition of this specific front-view concept (550 x 687 preview).
const design=[
 ['trousers',null,275,445],['shoe_l','trousers',192,607],['shoe_r','trousers',347,609],
 ['torso','trousers',275,430],['arm_l','torso',202,280],['arm_r','torso',348,280],
 ['hand_l','arm_l',132,410],['hand_r','arm_r',418,410],['head_composite','torso',275,240],
];
function line(y,points){
 if(y<=points[0][0])return points[0][1];
 for(let i=1;i<points.length;i++){const [a,x]=points[i-1],[b,z]=points[i];if(y<=b)return x+(z-x)*(y-a)/(b-a);}
 return points.at(-1)[1];
}
function region(x,y){
 const dx=Math.abs(x-275),headBottom=245-Math.max(0,dx-48)*.24;
 if(y<headBottom||y<230)return 8;
 const left=x<275,side=left?x:550-x;
 const edge=line(y,[[245,195],[275,204],[320,210],[352,198],[390,184],[430,172],[490,158]]);
 if(y<490&&side<edge)return y>=410?(left?6:7):(left?4:5);
 if(y>=(left?607:609))return left?1:2;
 if(y>=445-Math.max(0,dx-18)*.15)return 0;
 return 3;
}
export function splitVisibleRaster(r){
 checkRaster(r);const {width,height,rgba}=r,owner=new Uint8Array(width*height);
 const bounds=design.map(()=>({minX:width,minY:height,maxX:-1,maxY:-1}));
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x;if(!rgba[p*4+3])continue;
  const k=region((x+.5)*550/width,(y+.5)*687/height),b=bounds[k];
  owner[p]=k+1;b.minX=Math.min(b.minX,x);b.minY=Math.min(b.minY,y);b.maxX=Math.max(b.maxX,x);b.maxY=Math.max(b.maxY,y);
 }
 const parts=design.map(([id],k)=>{
  const b=bounds[k];if(b.maxX<0)fail('Empty visible part: '+id);
  const rect={x:b.minX,y:b.minY,width:b.maxX-b.minX+1,height:b.maxY-b.minY+1};
  return {id,rect,rgba:new Uint8Array(rect.width*rect.height*4)};
 });
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x,k=owner[p];if(!k)continue;
  const part=parts[k-1],r=part.rect,j=((y-r.y)*r.width+x-r.x)*4;
  part.rgba.set(rgba.subarray(p*4,p*4+4),j);
 }
 return parts;
}
export function reassembleVisibleRaster(width,height,parts){
 dimensions(width,height);const rgba=new Uint8Array(width*height*4),seen=new Set();
 for(const part of parts){
  const r=part.rect;checkRaster({width:r.width,height:r.height,rgba:part.rgba});
  if(seen.has(part.id)||!Number.isSafeInteger(r.x)||!Number.isSafeInteger(r.y)||r.x<0||r.y<0||r.x+r.width>width||r.y+r.height>height)fail('Duplicate or invalid visible layer');
  seen.add(part.id);
  for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
   const i=(y*r.width+x)*4;if(!part.rgba[i+3])continue;
   const j=((y+r.y)*width+x+r.x)*4;if(rgba[j+3])fail('Overlapping visible pixels');
   rgba.set(part.rgba.subarray(i,i+4),j);
  }
 }
 return {width,height,rgba};
}
export function buildVisibleManifest(r,parts,sourceSha256){
 checkRaster(r);if(!/^[0-9a-f]{64}$/.test(sourceSha256))fail('Invalid source hash');
 return {schemaVersion:1,characterId:'bear',viewAngleDeg:0,status:'visible-only-draft',approved:false,hiddenAreasRestored:false,faceRigged:false,sourceSha256,canvas:{width:r.width,height:r.height},layers:design.map(([id,parentId,x,y])=>{
  const part=parts.find(p=>p.id===id);if(!part)fail('Missing visible part');
  const pivot={x:Math.round(x*r.width/550),y:Math.round(y*r.height/687)};
  return {id,parentId,file:id+'.png',rect:{...part.rect},pivot,localPivotPx:{x:pivot.x-part.rect.x,y:pivot.y-part.rect.y}};
 })};
}
function main(){
 const [input,output]=process.argv.slice(2);if(!input||!output)fail('Usage: node scripts/raster-cutout-pilot.mjs <concept.png> <new-output-dir>');
 const source=readFileSync(input),r=decodeRgbaPng(source),parts=splitVisibleRaster(r);
 const reconstruction=reassembleVisibleRaster(r.width,r.height,parts),expected=normalizeTransparentPixels(r);
 if(!Buffer.from(reconstruction.rgba).equals(Buffer.from(expected.rgba)))fail('Pixel reconstruction mismatch');
 const sha=createHash('sha256').update(source).digest('hex'),manifest=buildVisibleManifest(r,parts,sha);
 mkdirSync(output,{recursive:true});
 for(const part of parts)writeFileSync(join(output,part.id+'.png'),encodeRgbaPng({width:part.rect.width,height:part.rect.height,rgba:part.rgba}),{flag:'wx'});
 writeFileSync(join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 writeFileSync(join(output,'reassembled.png'),encodeRgbaPng(reconstruction),{flag:'wx'});
 console.log(JSON.stringify({sourceSha256:sha,width:r.width,height:r.height,layers:parts.length,pixelReconstruction:'exact-visible-rgba',approved:false}));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main();
