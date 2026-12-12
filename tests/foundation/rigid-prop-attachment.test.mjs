import test from 'node:test';
import assert from 'node:assert/strict';
const load=()=>import('../../src/animation/rigid-prop-attachment.ts');
const p=(x,y)=>({x,y});
const close=(a,b)=>assert(Math.abs(a-b)<1e-8);
test('rigid prop attachment: bind pose and translation preserve anchor',async()=>{const {resolveRigidAttachment}=await load();const bind=[p(2,3),p(6,3)];assert.deepEqual(resolveRigidAttachment(bind,bind,p(4,5)),{x:4,y:5,angle:0});assert.deepEqual(resolveRigidAttachment(bind,[p(12,13),p(16,13)],p(4,5)),{x:14,y:15,angle:0});});
test('rigid prop attachment: rotation around grip markers preserves rigid offset',async()=>{const {resolveRigidAttachment}=await load();const bind=[p(2,3),p(6,3)],a=resolveRigidAttachment(bind,[p(10,20),p(10,24)],p(4,5));close(a.x,8);close(a.y,22);close(a.angle,90);const b=resolveRigidAttachment(bind,[p(10,20),p(10,16)],p(4,5));close(b.x,12);close(b.y,18);close(b.angle,-90);});
test('rigid prop attachment: rejects stretched, collapsed and malformed grip markers',async()=>{const {resolveRigidAttachment}=await load();const bind=[p(2,3),p(6,3)];for(const pair of [[p(0,0),p(5,0)],[p(0,0),p(0,0)],[p(0,0),p(NaN,0)],[p(0,0)]])assert.throws(()=>resolveRigidAttachment(bind,pair,p(4,5)),RangeError);assert.throws(()=>resolveRigidAttachment(bind,bind,p(0,Infinity)),RangeError);});
