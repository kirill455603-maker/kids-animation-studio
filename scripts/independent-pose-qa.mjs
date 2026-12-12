import {composeRasterPose} from './raster-pose-compose.mjs';
const fail=m=>{throw new RangeError(m);};
function ids(parts){if(!Array.isArray(parts))fail('Invalid parts');const map=new Map();for(const p of parts){if(!p||typeof p.id!=='string'||!p.id||map.has(p.id))fail('Duplicate or invalid ID');map.set(p.id,p);}return map;}
export function validatePoseLimits(parts,limits,angles={}){
 const map=ids(parts);if(!limits||typeof limits!=='object'||Array.isArray(limits)||!angles||typeof angles!=='object'||Array.isArray(angles))fail('Invalid limits or pose');
 for(const [id,r] of Object.entries(limits))if(!map.has(id)||!Array.isArray(r)||r.length!==2||!r.every(Number.isFinite)||r[0]>0||r[1]<0)fail('Invalid range');
 const violations=[];
 for(const [id,angle] of Object.entries(angles)){
  if(!map.has(id)||!Number.isFinite(angle))fail('Unknown joint or invalid angle');
  const range=Object.hasOwn(limits,id)?limits[id]:null;
  if(!range&&angle!==0)violations.push({id,code:'locked-joint',angle});
  else if(range&&(angle<range[0]||angle>range[1]))violations.push({id,code:'angle-out-of-range',angle,min:range[0],max:range[1]});
 }
 return {valid:violations.length===0,violations};
}
/** Pixel overlap uses the same sampling and hierarchical transforms as the draft compositor.
 * It measures projected 2D overlap, not physical collision in 3D.
 */
export function measurePoseOverlap(width,height,parts,angles,pairs){
 const map=ids(parts);
 if(!Array.isArray(pairs)||pairs.length>512)fail('Invalid pair list');
 const cache=new Map();
 // Validate the entire input once, including unused parents and angles.
 composeRasterPose(width,height,parts,angles);
 function mask(id){
  if(cache.has(id))return cache.get(id);
  const target=map.get(id);if(!target)fail('Unknown part');
  const chain=[target];let parent=target.parentId;
  while(parent!==null){const p=map.get(parent);if(!p)fail('Missing parent');chain.push({...p,rgba:new Uint8Array(p.rgba.length)});parent=p.parentId;}
  const selected=Object.fromEntries(chain.filter(p=>Object.hasOwn(angles,p.id)).map(p=>[p.id,angles[p.id]]));
  const rendered=composeRasterPose(width,height,chain.reverse(),selected);
  const bits=new Uint8Array(width*height);let count=0;
  for(let i=0;i<bits.length;i++)if(rendered.rgba[i*4+3]>=128){bits[i]=1;count++;}
  const m={bits,count};cache.set(id,m);return m;
 }
 const seen=new Set();
 return pairs.map(pair=>{
  if(!Array.isArray(pair)||pair.length!==2||pair[0]===pair[1]||!map.has(pair[0])||!map.has(pair[1]))fail('Invalid pair');
  const [a,b]=pair,key=JSON.stringify([a,b].sort());if(seen.has(key))fail('Duplicate pair');seen.add(key);
  const u=mask(a),v=mask(b);let pixels=0;
  for(let i=0;i<u.bits.length;i++)if(u.bits[i]&&v.bits[i])pixels++;
  const smaller=Math.min(u.count,v.count);
  return {a,b,pixels,fractionOfSmaller:smaller?pixels/smaller:0};
 });
}
export function evaluateOverlapRules(baseline,pose,rules){
 if(!Array.isArray(baseline)||!Array.isArray(pose)||!Array.isArray(rules))fail('Invalid rules');
 const key=(a,b)=>JSON.stringify([a,b].sort());
 function index(values){const m=new Map();for(const v of values){if(!v||typeof v.a!=='string'||typeof v.b!=='string'||v.a===v.b||!Number.isSafeInteger(v.pixels)||v.pixels<0||m.has(key(v.a,v.b)))fail('Invalid overlap');m.set(key(v.a,v.b),v.pixels);}return m;}
 const a=index(baseline),b=index(pose),out=[],seen=new Set();
 for(const rule of rules){
  if(!rule||typeof rule.a!=='string'||typeof rule.b!=='string'||rule.a===rule.b||!Number.isSafeInteger(rule.minPixels)||rule.minPixels<0||!Number.isSafeInteger(rule.maxIncrease)||rule.maxIncrease<0)fail('Invalid rule');
  const k=key(rule.a,rule.b);if(seen.has(k)||!a.has(k)||!b.has(k))fail('Duplicate or missing pair');seen.add(k);
  const neutral=a.get(k),pixels=b.get(k);
  if(pixels<rule.minPixels)out.push({a:rule.a,b:rule.b,code:'joint-overlap-lost',pixels,minimum:rule.minPixels});
  if(pixels-neutral>rule.maxIncrease)out.push({a:rule.a,b:rule.b,code:'collision-increase',pixels,neutral,maximum:neutral+rule.maxIncrease});
 }
 return out;
}
