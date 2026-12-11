import {checkRaster,dimensions} from './rgba-png.mjs';
const fail=m=>{throw new RangeError(m);};
function transform(m,x,y){return {x:m.c*x-m.s*y+m.tx,y:m.s*x+m.c*y+m.ty};}
/** Straight-alpha RGBA source-over. Keep exact source bytes on a transparent destination. */
function blend(dst,j,src,i){
 const sa=src[i+3];if(!sa)return;
 const da=dst[j+3];
 if(!da||sa===255){dst.set(src.subarray(i,i+4),j);return;}
 const n=sa*255+da*(255-sa);
 for(let k=0;k<3;k++)dst[j+k]=Math.round((src[i+k]*sa*255+dst[j+k]*da*(255-sa))/n);
 dst[j+3]=Math.round(n/255);
}
/** Draft CPU pose preview, nearest-neighbor sampling; angles in degrees, screen coordinates. */
export function composeRasterPose(width,height,parts,angles={}){
 dimensions(width,height);
 if(!Array.isArray(parts)||!angles||typeof angles!=='object'||Array.isArray(angles))fail('Invalid pose');
 const map=new Map(),matrices=new Map(),visiting=new Set();
 for(const p of parts){
  if(!p||typeof p.id!=='string'||!p.id||map.has(p.id)||!p.rect||!p.pivot)fail('Invalid or duplicate layer');
  const r=p.rect;checkRaster({width:r.width,height:r.height,rgba:p.rgba});
  if(!Number.isSafeInteger(r.x)||!Number.isSafeInteger(r.y)||r.x<0||r.y<0||r.x+r.width>width||r.y+r.height>height||!Number.isFinite(p.pivot.x)||!Number.isFinite(p.pivot.y))fail('Invalid layer bounds or pivot');
  map.set(p.id,p);
 }
 for(const [id,a] of Object.entries(angles))if(!map.has(id)||!Number.isFinite(a))fail('Unknown layer or invalid angle');
 const identity={c:1,s:0,tx:0,ty:0};
 function matrix(id){
  if(matrices.has(id))return matrices.get(id);
  if(visiting.has(id)||!map.has(id))fail('Cycle or missing parent');
  visiting.add(id);
  const p=map.get(id),parent=p.parentId===null?identity:matrix(p.parentId);
  const a=(Object.hasOwn(angles,id)?angles[id]%360:0)*Math.PI/180;
  const c=Math.cos(a),s=Math.sin(a),{x,y}=p.pivot;
  const local={c,s,tx:x-c*x+s*y,ty:y-s*x-c*y};
  const t=transform(parent,local.tx,local.ty);
  const m={c:parent.c*c-parent.s*s,s:parent.s*c+parent.c*s,tx:t.x,ty:t.y};
  if(Object.values(m).some(v=>!Number.isFinite(v)))fail('Invalid transform');
  matrices.set(id,m);visiting.delete(id);return m;
 }
 for(const id of map.keys())matrix(id);
 const rgba=new Uint8Array(width*height*4);
 for(const p of parts){
  const r=p.rect,m=matrices.get(p.id);
  if(m.c===1&&m.s===0&&m.tx===0&&m.ty===0){
   for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++)blend(rgba,((r.y+y)*width+r.x+x)*4,p.rgba,(y*r.width+x)*4);
   continue;
  }
  const corners=[transform(m,r.x,r.y),transform(m,r.x+r.width,r.y),transform(m,r.x,r.y+r.height),transform(m,r.x+r.width,r.y+r.height)];
  const minX=Math.max(0,Math.floor(Math.min(...corners.map(p=>p.x)))),maxX=Math.min(width,Math.ceil(Math.max(...corners.map(p=>p.x))));
  const minY=Math.max(0,Math.floor(Math.min(...corners.map(p=>p.y)))),maxY=Math.min(height,Math.ceil(Math.max(...corners.map(p=>p.y))));
  for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
   const dx=x+.5-m.tx,dy=y+.5-m.ty,sx=Math.floor(m.c*dx+m.s*dy-r.x),sy=Math.floor(-m.s*dx+m.c*dy-r.y);
   if(sx<0||sy<0||sx>=r.width||sy>=r.height)continue;
   blend(rgba,(y*width+x)*4,p.rgba,(sy*r.width+sx)*4);
  }
 }
 return {width,height,rgba};
}
