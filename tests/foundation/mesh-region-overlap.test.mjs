import test from 'node:test';
import assert from 'node:assert/strict';
const load=()=>import('../../src/animation/mesh-region-overlap.ts');
const v=(x,y)=>({x,y,u:0,v:0});
test('region overlap: shared edge and vertex contact have zero positive-area intersections',async()=>{
 const {findRegionOverlaps}=await load();const p=[v(0,0),v(4,0),v(0,4),v(4,4),v(8,0),v(8,4)];
 assert.deepEqual(findRegionOverlaps(p,[[0,1,2],[1,3,2],[1,4,5]],[0],[1,2]),[]);
});
test('region overlap: detects crossing triangles and contained triangles even without shared indices',async()=>{
 const {findRegionOverlaps}=await load();const p=[v(0,0),v(8,0),v(4,8),v(0,6),v(8,6),v(4,-2),v(3,2),v(5,2),v(4,4),v(20,20),v(22,20),v(21,22)];
 assert.deepEqual(findRegionOverlaps(p,[[0,1,2],[3,4,5],[6,7,8],[9,10,11]],[0],[1,2,3]),[{a:0,b:1},{a:0,b:2}]);
});
test('region overlap: rejects invalid or overlapping group membership and degenerate selected triangles',async()=>{
 const {findRegionOverlaps}=await load();const p=[v(0,0),v(1,0),v(0,1),v(2,0),v(3,0),v(4,0)];
 const t=[[0,1,2],[3,4,5]];
 for(const [a,b] of [[[0],[0]],[[0,0],[1]],[[2],[0]],[[0],[1]]])assert.throws(()=>findRegionOverlaps(p,t,a,b),RangeError);
});
