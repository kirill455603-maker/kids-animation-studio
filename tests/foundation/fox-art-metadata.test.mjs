import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BEAR_ATLAS_IDS} from '../../scripts/independent-atlas.mjs';
import {compileRig,compileMotion,sampleMotion,auditMotionFrames} from '../../src/animation/rig-motion.ts';
const read=name=>JSON.parse(readFileSync(new URL('../../assets/characters/fox/'+name,import.meta.url),'utf8'));
const layout=read('independent-atlas-layout-v1.json'), profile=read('pose-profile-v1.json');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
test('fox draft metadata: 25 unique measured atlas parts, canvas bounds, single root and tail parent',()=>{
 assert.equal(layout.approved,false);assert.equal(layout.assetStorage,'external-chat-bundle');
 assert.deepEqual(layout.atlas,{width:1254,height:1254});assert.equal(layout.layers.length,25);
 assert.deepEqual(layout.layers.map(x=>x.id).sort(),[...BEAR_ATLAS_IDS,'tail'].sort());
 assert.equal(layout.layers.find(x=>x.id==='tail').parentId,'pelvis');
 assert.equal(layout.layers.filter(x=>x.parentId===null).length,1);assert(hex(layout.sourceSha256));
 for(const l of layout.layers){const r=l.atlasRect,h=Math.round(l.width*r.height/r.width);
  assert(r.x>=0&&r.y>=0&&r.width>0&&r.height>0&&r.x+r.width<=layout.atlas.width&&r.y+r.height<=layout.atlas.height);
  assert(l.x>=0&&l.y>=0&&l.x+l.width<=layout.canvas.width&&l.y+h<=layout.canvas.height);
  assert(l.pivot.x>=l.x&&l.pivot.x<l.x+l.width&&l.pivot.y>=l.y&&l.pivot.y<l.y+h);assert(hex(l.externalPngSha256));
 }
});
test('fox draft metadata: shared rig compiles measured topology and six independent tracks',()=>{
 const rig=compileRig(layout.layers.map(l=>({id:l.id,parentId:l.parentId,pivot:l.pivot,limit:profile.limits[l.id]??[0,0]})));
 const m=compileMotion(rig,profile.clip);assert.equal(m.durationFrames,25);assert.equal(m.tracks.length,6);
 assert.equal(sampleMotion(m,12).tail,8);assert.equal(sampleMotion(m,12).ear_l,-4);assert.equal(sampleMotion(m,12).ear_r,4);
 assert.deepEqual(sampleMotion(m,0),sampleMotion(m,24));
 assert.equal(auditMotionFrames(m,(angles)=>Object.values(angles).every(Number.isFinite)?[]:['invalid angle']).checkedFrames,25);
});
test('fox external-art evidence: internally consistent record, not a CI image replay',()=>{
 assert.equal(profile.approved,false);assert.equal(profile.sourceSha256,layout.sourceSha256);assert.equal(profile.layoutRevision,layout.revision);
 assert.equal(profile.support.length,25);assert.deepEqual(profile.support.map(x=>x.id).sort(),layout.layers.map(x=>x.id).sort());
 assert(profile.support.every(x=>x.supported&&x.childAlpha>=16&&(x.parentAlpha===null||x.parentAlpha>=16)));
 assert.equal(profile.minimumAlpha,Math.min(...profile.support.flatMap(x=>[x.childAlpha,x.parentAlpha??255])));
 assert.equal(profile.rules.length,42);assert.equal(profile.pairChecks,profile.audit.checkedFrames*profile.rules.length);
 assert.equal(profile.audit.checkedFrames,25);assert.deepEqual(profile.audit.failures,[]);assert.equal(profile.audit.passed,true);
 assert.equal(profile.framePngSha256.length,25);assert(profile.framePngSha256.every(hex));assert.equal(profile.framePngSha256[0],profile.framePngSha256.at(-1));assert.notEqual(profile.framePngSha256[0],profile.framePngSha256[12]);
});
