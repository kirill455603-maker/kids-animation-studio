import test from 'node:test';
import assert from 'node:assert/strict';
const load=()=>import('../../src/animation/planar-sole-contact.ts');
const p=(x,y)=>({x,y}),near=(a,b)=>{assert(Math.hypot(a.x-b.x,a.y-b.y)<1e-8)};
const ankle=p(0,0),heel=p(-2,3),toe=p(4,3);
test('sole contact: rolling around toe preserves toe target at 90 degrees',async()=>{const {solveSoleContact}=await load();const s=solveSoleContact({ankle,heel,toe},p(10,20),90,'toe');near(s.ankle,p(17,19));near(s.contact,p(14,23));});
test('sole contact: rolling around heel preserves heel target at minus 90 degrees',async()=>{const {solveSoleContact}=await load();const s=solveSoleContact({ankle,heel,toe},p(10,20),-90,'heel');near(s.ankle,p(5,21));near(s.contact,p(8,23));});
test('sole contact: neutral translates the ankle exactly; swing pivots about ankle',async()=>{const {solveSoleContact}=await load();assert.deepEqual(solveSoleContact({ankle,heel,toe},p(7,8),0,'flat'),{ankle:p(7,8),contact:null});assert.deepEqual(solveSoleContact({ankle,heel,toe},p(7,8),15,'swing'),{ankle:p(7,8),contact:null});});
test('sole contact: rejects malformed data, flat rotation and invalid modes',async()=>{const {solveSoleContact}=await load();for(const args of [[{ankle,heel,toe},p(0,0),2,'flat'],[{ankle,heel,toe},p(0,0),Infinity,'toe'],[{ankle,heel,toe},p(0,0),0,'unknown'],[{ankle,heel,toe:heel},p(0,0),0,'heel']])assert.throws(()=>solveSoleContact(...args),RangeError);});
