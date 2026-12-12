import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileRig} from '../../src/animation/rig-motion.ts';
import {compileMesh,skinMesh,auditMeshPose} from '../../src/animation/mesh-skinning.ts';
const read=n=>JSON.parse(readFileSync(new URL('../../assets/characters/bear/'+n,import.meta.url),'utf8'));
const support=read('threequarter-support-transfer-v1.json'),study=read(support.baseUpper),base=read(study.basePath),p=study.parameters,g=study.grid;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const point=([x,y])=>({x,y}),bounds={left:0,top:0,right:640,bottom:768},area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const layers=study.meshes.map((l,i)=>{
 const arm=i===0?null:p[i===1?'near':'far'],names=['body','torso','shoulder','elbow'];
 const rig=compileRig([{id:'body',parentId:null,pivot:point(p.torsoPivot),limit:[0,0]},{id:'torso',parentId:'body',pivot:point(p.torsoPivot),limit:[-5,5]},...(arm?[{id:'shoulder',parentId:'torso',pivot:point(arm.shoulder),limit:[-20,20]},{id:'elbow',parentId:'shoulder',pivot:point(arm.elbow),limit:[-10,10]}]:[])]);
 const raw=[];for(const [row,ints] of l.rows)for(let j=0;j<ints.length;j+=2)for(let col=ints[j];col<ints[j+1];col++){const a=row*g.columns+col,b=a+1,c=a+g.columns,d=c+1;raw.push([a,b,c],[b,d,c]);}
 const ids=[...new Set(raw.flat())].sort((a,b)=>a-b),index=new Map(ids.map((id,j)=>[id,j]));
 const vertices=ids.map(id=>{const x=(id%g.columns)*g.step,y=Math.floor(id/g.columns)*g.step;let w;
 if(!arm){const t=smooth((p.torsoFade[1]-y)/(p.torsoFade[1]-p.torsoFade[0]));w=[[names[0],1-t],[names[1],t]];}
 else{const [sx,sy]=arm.shoulder,[ex,ey]=arm.elbow,dist=Math.hypot(ex-sx,ey-sy),along=((x-ex)*(ex-sx)+(y-ey)*(ey-sy))/dist,el=smooth((along+arm.elbowWidth/2)/arm.elbowWidth),h=smooth((y-arm.anchor[0])/(arm.anchor[1]-arm.anchor[0])),v=h*(1+el),lo=Math.min(1,Math.floor(v));w=[[names[1+lo],1-(v-lo)],[names[2+lo],v-lo]];}
 return {x,y,u:x/640,v:y/768,weights:w.filter(([,weight])=>weight>0).map(([jointId,weight])=>({jointId,weight}))};});
 return compileMesh(rig,{vertices,triangles:raw.map(t=>t.map(id=>index.get(id)))});
});
function sample(i){const phase=2*Math.PI*i/(study.motion.frames-1),c=Math.cos(phase),s=Math.sin(phase),keys=base.motion.keys;for(let j=1;j<keys.length;j++)if(i<=keys[j][0]){const a=keys[j-1],b=keys[j],t=smooth((i-a[0])/(b[0]-a[0]));return {root:[base.motion.cycleTranslation[0]*i/(study.motion.frames-1)+support.motion.rootXAmplitude*s,a[1][1]*(1-t)+b[1][1]*t],torso:support.motion.torsoAmplitude*s,near:[-study.motion.shoulderAmplitude*c,-study.motion.elbowAmplitude*c],far:[study.motion.shoulderAmplitude*c,study.motion.elbowAmplitude*c]};}throw RangeError('frame');}
function frame(i){const {root:[dx,dy],torso,near,far}=sample(i);return layers.map((m,j)=>skinMesh(m,j===0?{torso}:{torso,shoulder:(j===1?near:far)[0],elbow:(j===1?near:far)[1]}).map(v=>({...v,x:v.x+dx,y:v.y+dy})));}
const close=(a,b)=>assert(Math.abs(a-b)<1e-8, a+' != '+b);
test('bear support upper: measured three meshes, bind UVs and torso waist anchors',()=>{for(const [i,m] of layers.entries()){assert.equal(m.vertices.length,study.meshes[i].vertices);assert.equal(m.triangles.length,study.meshes[i].triangles);assert.deepEqual(skinMesh(m,{}),m.vertices.map(({x,y,u,v})=>({x,y,u,v})));}const m=layers[0],anchors=m.vertices.filter(v=>v.y>=p.torsoFade[1]);assert(anchors.length>0);for(const v of anchors)assert.deepEqual(v.weights,[{jointId:'body',weight:1}]);});
test('bear support upper: 33 samples preserve triangle areas and anchored waist with unchanged stride',()=>{let min=Infinity,max=0;assert.equal(study.motion.frames,base.motion.frames);assert.deepEqual(study.motion.cycleTranslation,base.motion.cycleTranslation);for(let i=0;i<study.motion.frames;i++){const fs=frame(i),[dx,dy]=sample(i).root;for(const [j,m] of layers.entries()){const pose=fs[j];assert.deepEqual(auditMeshPose(m,pose,bounds),[]);for(const [a,b,c] of m.triangles){const ratio=area(pose[a],pose[b],pose[c])/area(m.vertices[a],m.vertices[b],m.vertices[c]);assert(ratio>=study.motion.provisionalMinimum);min=Math.min(min,ratio);max=Math.max(max,ratio);}if(j===0)for(const [k,v] of m.vertices.entries())if(v.y>=p.torsoFade[1]){close(pose[k].x,v.x+dx);close(pose[k].y,v.y+dy);}}}close(min,support.motion.minUpperAreaRatio);close(max,support.motion.maxUpperAreaRatio);});
test('bear support upper: opposite swing and closure modulo root advance',()=>{for(let i=0;i<33;i++){const a=sample(i);close(a.near[0],-a.far[0]);close(a.near[1],-a.far[1]);}assert.equal(sample(0).near[0],-8);assert.equal(sample(16).near[0],8);close(sample(8).torso,2.4);close(sample(24).torso,-2.4);const start=frame(0),end=frame(32),[dx,dy]=study.motion.cycleTranslation;for(let j=0;j<layers.length;j++)for(let i=0;i<start[j].length;i++){close(end[j][i].x,start[j][i].x+dx);close(end[j][i].y,start[j][i].y+dy);}});
