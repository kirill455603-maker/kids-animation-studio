import {checkRaster,dimensions} from './rgba-png.mjs';
const fail=m=>{throw new RangeError(m);};
function resize(src,w,h){
 const sw=src.rect.width,sh=src.rect.height;
 checkRaster({width:sw,height:sh,rgba:src.rgba});dimensions(w,h);
 if(sw===w&&sh===h)return new Uint8Array(src.rgba);
 const out=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const sx=Math.max(0,Math.min(sw-1,(x+.5)*sw/w-.5)),sy=Math.max(0,Math.min(sh-1,(y+.5)*sh/h-.5));
  const x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(sw-1,x0+1),y1=Math.min(sh-1,y0+1);
  const u=sx-x0,v=sy-y0,weights=[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v],offsets=[(y0*sw+x0)*4,(y0*sw+x1)*4,(y1*sw+x0)*4,(y1*sw+x1)*4];
  let alpha=0,red=0,green=0,blue=0;
  for(let k=0;k<4;k++){const i=offsets[k],a=weights[k]*src.rgba[i+3];alpha+=a;red+=a*src.rgba[i];green+=a*src.rgba[i+1];blue+=a*src.rgba[i+2];}
  const j=(y*w+x)*4,rounded=Math.round(alpha);
  if(rounded){out[j]=Math.round(red/alpha);out[j+1]=Math.round(green/alpha);out[j+2]=Math.round(blue/alpha);out[j+3]=rounded;}
 }
 return out;
}
/** Register independent artwork in logical scene pixels. Array order is paint order, not tree order. */
export function registerAtlasLayers(parts,layout,canvas){
 if(!canvas)fail('Missing canvas');dimensions(canvas.width,canvas.height);
 if(!Array.isArray(parts)||!Array.isArray(layout)||!parts.length||parts.length!==layout.length)fail('Missing or mismatched layers');
 const sources=new Map(),entries=new Map();
 for(const p of parts){if(!p||typeof p.id!=='string'||!p.id||!p.rect||sources.has(p.id))fail('Invalid source ID');checkRaster({width:p.rect.width,height:p.rect.height,rgba:p.rgba});sources.set(p.id,p);}
 for(const l of layout){if(!l||typeof l.id!=='string'||!sources.has(l.id)||entries.has(l.id)||!l.pivot)fail('Invalid layout ID');entries.set(l.id,l);}
 if(layout.filter(l=>l.parentId===null).length!==1)fail('Expected one root');
 for(const l of layout){
  const seen=new Set();let id=l.id;
  while(id!==null){if(seen.has(id)||!entries.has(id))fail('Invalid hierarchy');seen.add(id);id=entries.get(id).parentId;}
 }
 return layout.map(l=>{
  const p=sources.get(l.id),sw=p.rect.width,sh=p.rect.height;
  if(l.atlasRect&&(sw!==l.atlasRect.width||sh!==l.atlasRect.height))fail('Measured source dimensions differ: '+l.id);
  if(!Number.isSafeInteger(l.width)||l.width<1||!Number.isSafeInteger(l.x)||!Number.isSafeInteger(l.y))fail('Invalid placement');
  const w=l.width,h=Math.round(w*sh/sw);dimensions(w,h);
  const x=l.x,y=l.y,px=l.pivot.x,py=l.pivot.y;
  if(x<0||y<0||x+w>canvas.width||y+h>canvas.height||!Number.isFinite(px)||!Number.isFinite(py)||px<x||px>=x+w||py<y||py>=y+h)fail('Invalid placement or pivot: '+l.id);
  return {id:l.id,parentId:l.parentId,rect:{x,y,width:w,height:h},pivot:{x:px,y:py},localPivotPx:{x:px-x,y:py-y},sourcePivotPx:{x:(px-x)*sw/w,y:(py-y)*sh/h},rgba:resize(p,w,h)};
 });
}
function alphaAt(p,x,y){const r=p.rect,a=Math.floor(x-r.x),b=Math.floor(y-r.y);return a<0||b<0||a>=r.width||b>=r.height?0:p.rgba[(b*r.width+a)*4+3];}
/** One-point alpha evidence, not proof of contour continuity throughout motion. */
export function measureJointSupport(parts){
 const map=new Map(parts.map(p=>[p.id,p]));
 return parts.map(p=>{const {x,y}=p.pivot,childAlpha=alphaAt(p,x,y),parent=p.parentId===null?null:map.get(p.parentId);if(p.parentId!==null&&!parent)fail('Missing joint parent');const parentAlpha=parent?alphaAt(parent,x,y):null;return {id:p.id,childAlpha,parentAlpha,supported:childAlpha>=16&&(parentAlpha===null||parentAlpha>=16)};});
}
