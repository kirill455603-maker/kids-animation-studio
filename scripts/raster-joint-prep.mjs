import {checkRaster} from './rgba-png.mjs';
const fail=m=>{throw new RangeError(m);};
/** Keep largest 8-connected alpha>=16 component and its 2-pixel soft fringe. */
export function cleanSilhouette(r){
 checkRaster(r);const {width:w,height:h,rgba}=r,n=w*h;
 const labels=new Int32Array(n),queue=new Int32Array(n);
 let label=0,best=0,bestCount=0;
 for(let p=0;p<n;p++){
  if(labels[p]||rgba[p*4+3]<16)continue;
  label++;let head=0,tail=1;queue[0]=p;labels[p]=label;
  while(head<tail){
   const q=queue[head++],x=q%w,y=Math.floor(q/w);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const a=x+dx,b=y+dy;if(a<0||a>=w||b<0||b>=h)continue;
    const k=b*w+a;if(!labels[k]&&rgba[k*4+3]>=16){labels[k]=label;queue[tail++]=k;}
   }
  }
  if(tail>bestCount){bestCount=tail;best=label;}
 }
 if(!best)fail('No solid silhouette');
 const out=new Uint8Array(rgba.length);
 for(let p=0;p<n;p++){
  if(!rgba[p*4+3])continue;
  let keep=labels[p]===best;
  if(!keep&&rgba[p*4+3]<16){
   const x=p%w,y=Math.floor(p/w);
   for(let dy=-2;dy<=2&&!keep;dy++)for(let dx=-2;dx<=2;dx++){
    const a=x+dx,b=y+dy;
    if(a>=0&&a<w&&b>=0&&b<h&&labels[b*w+a]===best){keep=true;break;}
   }
  }
  if(keep)out.set(rgba.subarray(p*4,p*4+4),p*4);
 }
 return {width:w,height:h,rgba:out};
}
/** Provisional tapered reflected texture above a horizontal cut; not anatomical inpainting. */
export function extendTopJoint(r,pivotX,radius,depth){
 checkRaster(r);const {width:w,height:h,rgba}=r;
 if(!Number.isSafeInteger(pivotX)||pivotX<0||pivotX>=w||!Number.isSafeInteger(radius)||radius<1||radius>w||!Number.isSafeInteger(depth)||depth<2||depth>h||w*(h+depth)>4000000)fail('Invalid joint extension');
 if(!rgba[pivotX*4+3])fail('Empty seam at pivot');
 const out=new Uint8Array(w*(h+depth)*4);out.set(rgba,depth*w*4);
 for(let y=1;y<depth;y++){
  const sourceY=depth-1-y,half=radius*Math.sqrt(1-((depth-y)/depth)**2);
  for(let x=Math.max(0,Math.ceil(pivotX-half));x<=Math.min(w-1,Math.floor(pivotX+half));x++){
   const src=(sourceY*w+x)*4,dst=(y*w+x)*4;out.set(rgba.subarray(src,src+4),dst);
  }
 }
 return {width:w,height:h+depth,rgba:out};
}
