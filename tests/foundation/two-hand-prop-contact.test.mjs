import test from 'node:test';
import assert from 'node:assert/strict';
const load=()=>import('../../src/animation/two-hand-prop-contact.ts');
const p=(x,y)=>({x,y});
const arms=[{shoulder:p(0,0),elbow:p(3,4),grip:p(0,8)},{shoulder:p(20,0),elbow:p(17,4),grip:p(20,8)}];
const near=(a,b)=>assert(Math.hypot(a.x-b.x,a.y-b.y)<1e-8);
const rotate=(p,c,d)=>{const a=d*Math.PI/180,x=p.x-c.x,y=p.y-c.y;return {x:c.x+x*Math.cos(a)-y*Math.sin(a),y:c.y+x*Math.sin(a)+y*Math.cos(a)}};
function forward(rest,s){let q=rest.grip;if(rest.wrist)q=rotate(q,rest.wrist.pivot,rest.wrist.angle);return rotate(rotate(q,rest.elbow,s.elbow),rest.shoulder,s.shoulder);}
test('two-hand contact: both independent chains reach one rigid translated and rotated prop',async()=>{const {solveTwoHandPropContact}=await load();const bind=[p(0,8),p(20,8)],target={x:10,y:6,angle:5};const s=solveTwoHandPropContact(arms,bind,p(10,8),target);for(let i=0;i<2;i++){const q=rotate(bind[i],p(10,8),5);near(s[i].target,p(q.x,q.y-2));near(forward(arms[i],s[i]),s[i].target);}assert(Math.abs(Math.hypot(s[0].target.x-s[1].target.x,s[0].target.y-s[1].target.y)-20)<1e-8);});
test('two-hand contact: fixed wrist rotation is included before solving elbow and shoulder',async()=>{const {solveTwoHandPropContact}=await load();const r=[{...arms[0],wrist:{pivot:p(1,7),angle:10}},arms[1]],s=solveTwoHandPropContact(r,[p(0,8),p(20,8)],p(10,8),{x:10,y:6,angle:0});near(forward(r[0],s[0]),s[0].target);assert.equal(s[0].wrist,10);assert.equal(s[1].wrist,0);});
test('two-hand contact: rejects either unreachable hand or coincident prop anchors',async()=>{const {solveTwoHandPropContact}=await load();assert.throws(()=>solveTwoHandPropContact(arms,[p(0,8),p(20,8)],p(10,8),{x:10,y:50,angle:0}),RangeError);assert.throws(()=>solveTwoHandPropContact(arms,[p(0,8),p(0,8)],p(10,8),{x:10,y:6,angle:0}),RangeError);});
