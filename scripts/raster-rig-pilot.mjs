import {checkRaster,dimensions} from './rgba-png.mjs';
const fail=m=>{throw new RangeError(m);};
// Coordinates are provisional and specific to the original 550x687 concept preview.
const design=[
 ['pelvis',null,275,445],['thigh_l','pelvis',218,470],['thigh_r','pelvis',332,470],
 ['shin_l','thigh_l',202,550],['shin_r','thigh_r',348,550],
 ['shoe_l','shin_l',192,607],['shoe_r','shin_r',347,609],
 ['torso','pelvis',275,430],['arm_l','torso',202,280],['arm_r','torso',348,280],
 ['hand_l','arm_l',132,410],['hand_r','arm_r',418,410],['head_shell','torso',275,240],
 ['eye_l','head_shell',231,143],['eye_r','head_shell',328,137],
 ['brow_l','head_shell',221,90],['brow_r','head_shell',328,83],['muzzle_composite','head_shell',284,197],
];
function ellipse(x,y,cx,cy,rx,ry){return ((x-cx)/rx)**2+((y-cy)/ry)**2<=1;}
function classify(id,x,y){
 if(id==='trousers'){
  if(y<470)return 'pelvis';
  return (y<550?'thigh_':'shin_')+(x<275?'l':'r');
 }
 if(id==='head_composite'){
  if(ellipse(x,y,231,143,29,25))return 'eye_l';
  if(ellipse(x,y,328,137,28,25))return 'eye_r';
  if(ellipse(x,y,221,90,25,17))return 'brow_l';
  if(ellipse(x,y,328,83,25,17))return 'brow_r';
  if(ellipse(x,y,284,197,60,49))return 'muzzle_composite';
  return 'head_shell';
 }
 return id;
}
function checkPart(p,w,h){
 if(!p||typeof p.id!=='string'||!p.id||!p.rect)fail('Invalid layer');
 const r=p.rect;checkRaster({width:r.width,height:r.height,rgba:p.rgba});
 if(!Number.isSafeInteger(r.x)||!Number.isSafeInteger(r.y)||r.x<0||r.y<0||r.x+r.width>w||r.y+r.height>h)fail('Layer outside canvas');
}
export function refineVisibleParts(width,height,parts){
 dimensions(width,height);
 const known=new Set(design.map(x=>x[0])),bounds=new Map(),ids=new Set();
 const walk=fn=>{
  for(const p of parts){
   const r=p.rect;
   for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
    const i=(y*r.width+x)*4;if(!p.rgba[i+3])continue;
    const gx=r.x+x,gy=r.y+y,id=classify(p.id,(gx+.5)*550/width,(gy+.5)*687/height);
    if(!known.has(id))fail('Unknown visible group: '+id);
    fn(id,gx,gy,p.rgba,i);
   }
  }
 };
 for(const p of parts){checkPart(p,width,height);if(ids.has(p.id))fail('Duplicate input layer');ids.add(p.id);}
 walk((id,x,y)=>{
  const b=bounds.get(id)??{x,y,maxX:x,maxY:y};
  b.x=Math.min(b.x,x);b.y=Math.min(b.y,y);b.maxX=Math.max(b.maxX,x);b.maxY=Math.max(b.maxY,y);bounds.set(id,b);
 });
 const refined=design.map(([id,parentId,x,y])=>{
  const b=bounds.get(id);if(!b)fail('Empty refined group: '+id);
  const rect={x:b.x,y:b.y,width:b.maxX-b.x+1,height:b.maxY-b.y+1};
  const pivot={x:Math.round(x*width/550),y:Math.round(y*height/687)};
  return {id,parentId,rect,pivot,localPivotPx:{x:pivot.x-rect.x,y:pivot.y-rect.y},rgba:new Uint8Array(rect.width*rect.height*4)};
 });
 const map=new Map(refined.map(p=>[p.id,p]));
 walk((id,x,y,rgba,i)=>{
  const p=map.get(id),r=p.rect,j=((y-r.y)*r.width+x-r.x)*4;
  if(p.rgba[j+3])fail('Duplicate visible pixel');p.rgba.set(rgba.subarray(i,i+4),j);
 });
 return refined;
}
export {composeRasterPose} from './raster-pose-compose.mjs';
