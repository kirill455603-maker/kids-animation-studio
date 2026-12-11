import test from 'node:test';
import assert from 'node:assert/strict';
const load=()=>import('../../scripts/raster-joint-prep.mjs');
function sample(w=12,h=12){return {width:w,height:h,rgba:new Uint8Array(w*h*4)};}
function set(r,x,y,a=255){r.rgba.set([160,100,60,a],(y*r.width+x)*4);}
const alpha=(r,x,y)=>r.rgba[(y*r.width+x)*4+3];
test('cleanup retains dominant connected silhouette and neighboring soft edges without mutating input',async()=>{const {cleanSilhouette}=await load();const r=sample();for(let y=3;y<9;y++)for(let x=3;x<9;x++)set(r,x,y);set(r,2,5,7);set(r,0,0,255);set(r,11,11,4);const out=cleanSilhouette(r);assert.equal(alpha(out,4,4),255);assert.equal(alpha(out,2,5),7);assert.equal(alpha(out,0,0),0);assert.equal(alpha(out,11,11),0);assert.equal(alpha(r,0,0),255);});
test('cleanup rejects empty or entirely faint image',async()=>{const {cleanSilhouette}=await load();const r=sample();set(r,4,4,2);assert.throws(()=>cleanSilhouette(r),RangeError);});
test('joint patch extends a wrist above its cut using reflected source pixels, keeping original untouched',async()=>{const {extendTopJoint}=await load();const r=sample(16,12);for(let y=0;y<12;y++)for(let x=4;x<12;x++)set(r,x,y);const p=extendTopJoint(r,8,4,4);assert.equal(p.width,16);assert.equal(p.height,16);assert.equal(alpha(p,8,3),255);assert.equal(alpha(p,0,3),0);assert.equal(alpha(p,8,0),0);assert.deepEqual(p.rgba.slice(16*4*4),r.rgba);});
test('joint patch refuses invalid pivots, extent and empty seam',async()=>{const {extendTopJoint}=await load();const r=sample(16,12);for(const args of [[-1,4,4],[8,0,4],[8,4,13],[8,4,4]])assert.throws(()=>extendTopJoint(r,...args),RangeError);});
