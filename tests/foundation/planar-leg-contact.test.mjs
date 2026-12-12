import test from 'node:test';
import assert from 'node:assert/strict';
const load=()=>import('../../src/animation/planar-leg-contact.ts');
const p=(x,y)=>({x,y});
const rest={hip:p(0,0),knee:p(3,4),ankle:p(0,8)};
const close=(a,b)=>assert(Math.abs(a-b)<1e-8, a+' != '+b);
const near=(a,b)=>{close(a.x,b.x);close(a.y,b.y)};
const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rot=(p,c,d)=>{const a=d*Math.PI/180,x=p.x-c.x,y=p.y-c.y;return {x:c.x+x*Math.cos(a)-y*Math.sin(a),y:c.y+x*Math.sin(a)+y*Math.cos(a)}};
test('planar leg contact: unchanged bind pose returns exact neutral local rotations',async()=>{
 const {solvePlanarLegContact}=await load();const s=solvePlanarLegContact(rest,rest.hip,rest.ankle);
 assert.deepEqual(s.angles,{hip:0,knee:0,ankle:0});assert.deepEqual(s.translation,{x:0,y:0});near(s.knee,rest.knee);
});
test('planar leg contact: pelvis movement keeps ankle target and shoe orientation using original bone lengths',async()=>{
 const {solvePlanarLegContact}=await load();const targetHip=p(1,2),targetAnkle=p(0,8),s=solvePlanarLegContact(rest,targetHip,targetAnkle);
 close(len(targetHip,s.knee),5);close(len(s.knee,targetAnkle),5);assert(s.knee.x>3);close(s.angles.hip+s.angles.knee+s.angles.ankle,0);
 const moved=rot(rot(rest.ankle,rest.knee,s.angles.knee),rest.hip,s.angles.hip);near(p(moved.x+s.translation.x,moved.y+s.translation.y),targetAnkle);
 const toe=p(2,8),t=rot(rot(rot(toe,rest.ankle,s.angles.ankle),rest.knee,s.angles.knee),rest.hip,s.angles.hip);near(p(t.x+s.translation.x,t.y+s.translation.y),toe);
});
test('planar leg contact: preserves bend branch when explicitly specified for collinear reference',async()=>{
 const {solvePlanarLegContact}=await load();const r={hip:p(0,0),knee:p(0,4),ankle:p(0,8)};
 assert.throws(()=>solvePlanarLegContact(r,r.hip,p(0,6)),RangeError);
 const a=solvePlanarLegContact(r,r.hip,p(0,6),{bendSide:1}),b=solvePlanarLegContact(r,r.hip,p(0,6),{bendSide:-1,footAngle:12});
 assert(a.knee.x<0&&b.knee.x>0);close(b.angles.hip+b.angles.knee+b.angles.ankle,12);
});
test('planar leg contact: rejects unreachable and singular or malformed chains without silently stretching',async()=>{
 const {solvePlanarLegContact}=await load();for(const args of [[rest,p(0,0),p(0,11)],[rest,p(0,0),p(0,0)],[{...rest,knee:rest.hip},p(0,0),p(0,8)],[rest,p(NaN,0),p(0,8)],[rest,p(0,0),p(0,8),{bendSide:0}],[rest,p(0,0),p(0,8),{footAngle:Infinity}]])assert.throws(()=>solvePlanarLegContact(...args),RangeError);
});
