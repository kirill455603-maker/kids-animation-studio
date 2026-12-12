import {checkRaster} from './rgba-png.mjs';
export const BEAR_ATLAS_IDS=Object.freeze([
 'head_shell','torso','pelvis','muzzle','ear_l','ear_r','upper_arm_l','upper_arm_r',
 'forearm_l','forearm_r','hand_l','hand_r','thigh_l','thigh_r','shin_l','shin_r',
 'shoe_l','shoe_r','eye_l','eye_r','brow_l','brow_r','nose','mouth'
]);
/** Extract independent components, not fixed grid crops. IDs are image-left/image-right. */
export function extractBearAtlas(r){
 return extractIndependentAtlas(r,{columns:4,rows:6,ids:BEAR_ATLAS_IDS});
}
/** Grid is a registration contract, not a crop boundary. */
export function extractIndependentAtlas(r,spec){
 checkRaster(r);
 const {columns,rows,ids}=spec??{};
 if(!Number.isSafeInteger(columns)||!Number.isSafeInteger(rows)||columns<1||rows<1||columns*rows>64||!Array.isArray(ids)||ids.length!==columns*rows||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[a-z0-9][a-z0-9_-]*$/.test(id)))throw new RangeError('Invalid atlas schema');const {width:w,height:h,rgba}=r,n=w*h;
 const labels=new Int32Array(n),queue=new Int32Array(n),components=[];
 for(let p=0;p<n;p++){
  if(labels[p]||rgba[p*4+3]<16)continue;
  const id=components.length+1;let head=0,tail=1;queue[0]=p;labels[p]=id;
  let minX=w,minY=h,maxX=-1,maxY=-1,sx=0,sy=0;
  while(head<tail){
   const q=queue[head++],x=q%w,y=Math.floor(q/w);
   minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);sx+=x;sy+=y;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const a=x+dx,b=y+dy;if(a<0||a>=w||b<0||b>=h)continue;
    const k=b*w+a;if(!labels[k]&&rgba[k*4+3]>=16){labels[k]=id;queue[tail++]=k;}
   }
  }
  components.push({id,count:tail,minX,minY,maxX,maxY,cx:sx/tail,cy:sy/tail});
 }
 const major=components.filter(c=>c.count>=Math.max(4,Math.floor(n/20000)));
 if(major.length!==ids.length)throw new RangeError('Expected exactly '+ids.length+' substantial isolated components; found '+major.length);
 major.sort((a,b)=>a.cy-b.cy);
 const ordered=[];
 for(let row=0;row<rows;row++){
  const group=major.slice(row*columns,(row+1)*columns).sort((a,b)=>a.cx-b.cx);
  if(group.some((c,i)=>Math.abs(c.cx-(i+.5)*w/columns)>w/(2*columns)||Math.abs(c.cy-(row+.5)*h/rows)>h/(2*rows)))throw new RangeError('Atlas component centroid outside expected slot');
  ordered.push(...group);
 }
 const byId=new Map(ordered.map(c=>[c.id,c]));
 const owner=new Int32Array(n);
 for(let p=0;p<n;p++){
  if(!rgba[p*4+3])continue;
  let id=labels[p];
  if(!id&&rgba[p*4+3]<16){
   const x=p%w,y=Math.floor(p/w);let near=0,ambiguous=false;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const a=x+dx,b=y+dy;if(a<0||a>=w||b<0||b>=h)continue;
    const k=labels[b*w+a];if(!byId.has(k))continue;
    if(near&&near!==k)ambiguous=true;near=k;
   }
   if(!ambiguous)id=near;
  }
  const c=byId.get(id);if(!c)continue;
  owner[p]=id;const x=p%w,y=Math.floor(p/w);
  c.minX=Math.min(c.minX,x);c.minY=Math.min(c.minY,y);c.maxX=Math.max(c.maxX,x);c.maxY=Math.max(c.maxY,y);
 }
 const parts=ordered.map((c,i)=>{const rect={x:c.minX,y:c.minY,width:c.maxX-c.minX+1,height:c.maxY-c.minY+1};return {id:ids[i],rect,solidPixels:c.count,rgba:new Uint8Array(rect.width*rect.height*4)};});
 const resultMap=new Map(ordered.map((c,i)=>[c.id,parts[i]]));
 for(let p=0;p<n;p++){const q=resultMap.get(owner[p]);if(!q)continue;const x=p%w,y=Math.floor(p/w),t=q.rect;q.rgba.set(rgba.subarray(p*4,p*4+4),((y-t.y)*t.width+x-t.x)*4);}
 return parts;
}
