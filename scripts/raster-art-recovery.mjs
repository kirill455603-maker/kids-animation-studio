import {checkRaster,dimensions} from './rgba-png.mjs';
const fail=m=>{throw new RangeError(m);};
function check(p){
 if(!p||!p.rect||!p.pivot||typeof p.id!=='string')fail('Invalid part');
 const r=p.rect;checkRaster({width:r.width,height:r.height,rgba:p.rgba});
 if(!Number.isSafeInteger(r.x)||!Number.isSafeInteger(r.y)||r.x<0||r.y<0||!Number.isFinite(p.pivot.x)||!Number.isFinite(p.pivot.y))fail('Invalid bounds');
}
function index(p,x,y){const r=p.rect;return x<r.x||y<r.y||x>=r.x+r.width||y>=r.y+r.height?-1:((y-r.y)*r.width+x-r.x)*4;}
/** Recover only explicitly removed feature pixels by nearest known face material.
 * This is a bounded technical approximation, not an anatomically authored face.
 */
export function recoverFaceBase(base,features){
 check(base);if(!Array.isArray(features)||!features.length)fail('Missing features');
 const {width:w,height:h}=base.rect,n=w*h,mask=new Uint8Array(n),rgba=new Uint8Array(base.rgba);
 for(const f of features){
  check(f);if(f.parentId!==base.id)fail('Unrelated feature');
  const r=f.rect;
  if(r.x<base.rect.x||r.y<base.rect.y||r.x+r.width>base.rect.x+w||r.y+r.height>base.rect.y+h)fail('Feature outside base');
  for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
   if(!f.rgba[(y*r.width+x)*4+3])continue;
   const i=index(base,r.x+x,r.y+y);if(!rgba[i+3])mask[i/4]=1;
  }
 }
 const queue=new Int32Array(n),seen=new Uint8Array(n);
 let head=0,tail=0,filledPixels=0,required=0;
 for(let p=0;p<n;p++){
  if(mask[p])required++;
  else if(rgba[p*4+3]>=16){queue[tail++]=p;seen[p]=1;}
 }
 while(head<tail){
  const p=queue[head++],x=p%w,y=Math.floor(p/w);
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
   const a=x+dx,b=y+dy;if(a<0||b<0||a>=w||b>=h)continue;
   const q=b*w+a;if(!mask[q]||seen[q])continue;
   seen[q]=1;rgba.set(rgba.subarray(p*4,p*4+4),q*4);queue[tail++]=q;filledPixels++;
  }
 }
 if(required!==filledPixels)fail('Unfillable feature mask');
 return {part:{...base,rect:{...base.rect},pivot:{...base.pivot},rgba},filledPixels};
}
/** Extend child with bounded parent pixels at the joint. Original child pixels win. */
export function recoverJointOverlap(parent,child,width,height,radius){
 check(parent);check(child);dimensions(width,height);
 if(child.parentId!==parent.id||!Number.isSafeInteger(radius)||radius<1||radius>256)fail('Invalid joint relationship or radius');
 for(const p of [parent,child])if(p.rect.x+p.rect.width>width||p.rect.y+p.rect.height>height)fail('Part outside canvas');
 const {x:px,y:py}=child.pivot;
 if(px<0||px>=width||py<0||py>=height)fail('Joint outside canvas');
 const r=child.rect,x=Math.max(0,Math.min(r.x,Math.floor(px-radius))),y=Math.max(0,Math.min(r.y,Math.floor(py-radius)));
 const right=Math.min(width,Math.max(r.x+r.width,Math.ceil(px+radius))),bottom=Math.min(height,Math.max(r.y+r.height,Math.ceil(py+radius)));
 const w=right-x,h=bottom-y;dimensions(w,h);const rgba=new Uint8Array(w*h*4);
 let addedPixels=0;
 for(let gy=y;gy<bottom;gy++)for(let gx=x;gx<right;gx++){
  const j=((gy-y)*w+gx-x)*4,c=index(child,gx,gy);
  if(c>=0&&child.rgba[c+3]){rgba.set(child.rgba.subarray(c,c+4),j);continue;}
  if((gx+.5-px)**2+(gy+.5-py)**2>radius**2)continue;
  const p=index(parent,gx,gy);if(p<0||parent.rgba[p+3]<16)continue;
  rgba.set(parent.rgba.subarray(p,p+4),j);addedPixels++;
 }
 if(!addedPixels)fail('No parent material near joint');
 return {part:{...child,rect:{x,y,width:w,height:h},pivot:{...child.pivot},localPivotPx:{x:px-x,y:py-y},rgba},addedPixels};
}
