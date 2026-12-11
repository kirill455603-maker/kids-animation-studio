/** Original neutral front-view bear draft, not an approved character canon. */
export interface BearPart {
  readonly id:string;
  readonly parentId:string|null;
  readonly pivot:Readonly<{x:number;y:number}>;
  readonly shape:Readonly<{cx:number;cy:number;rx:number;ry:number}>;
  readonly z:number;
  readonly material:'fur'|'light'|'dark'|'eye'|'pupil'|'shirt'|'trousers'|'inner';
}
function part(id:string,parentId:string|null,x:number,y:number,cx:number,cy:number,rx:number,ry:number,z:number,material:BearPart['material']):BearPart {
  return Object.freeze({id,parentId,pivot:Object.freeze({x,y}),shape:Object.freeze({cx,cy,rx,ry}),z,material});
}
const parts:readonly BearPart[]=Object.freeze([
  part('pelvis',null,240,394,240,410,83,60,8,'trousers'),
  part('torso','pelvis',240,380,240,320,91,100,12,'shirt'),
  part('neck','torso',240,238,240,224,39,36,13,'fur'),
  part('head','neck',240,207,240,150,106,100,18,'fur'),
  part('ear_l','head',164,92,148,65,41,43,16,'fur'),
  part('ear_r','head',316,92,332,65,41,43,17,'fur'),
  part('inner_ear_l','ear_l',148,65,148,65,24,27,19,'inner'),
  part('inner_ear_r','ear_r',332,65,332,65,24,27,20,'inner'),
  part('eye_l','head',202,139,202,139,22,29,21,'eye'),
  part('eye_r','head',278,139,278,139,22,29,22,'eye'),
  part('pupil_l','eye_l',206,143,206,143,10,16,23,'pupil'),
  part('pupil_r','eye_r',274,143,274,143,10,16,24,'pupil'),
  part('brow_l','head',201,100,201,100,23,7,25,'dark'),
  part('brow_r','head',279,100,279,100,23,7,26,'dark'),
  part('muzzle','head',240,187,240,187,61,44,27,'light'),
  part('nose','muzzle',240,173,240,173,23,15,28,'dark'),
  part('mouth','muzzle',240,207,240,207,19,7,29,'dark'),
  part('upper_arm_l','torso',171,291,151,322,35,55,5,'shirt'),
  part('upper_arm_r','torso',309,291,329,322,35,55,6,'shirt'),
  part('forearm_l','upper_arm_l',139,357,130,389,28,47,9,'fur'),
  part('forearm_r','upper_arm_r',341,357,350,389,28,47,10,'fur'),
  part('hand_l','forearm_l',126,422,125,443,30,31,14,'fur'),
  part('hand_r','forearm_r',354,422,355,443,30,31,15,'fur'),
  part('thigh_l','pelvis',202,440,195,469,36,53,1,'trousers'),
  part('thigh_r','pelvis',278,440,285,469,36,53,2,'trousers'),
  part('shin_l','thigh_l',195,511,192,539,31,46,3,'fur'),
  part('shin_r','thigh_r',285,511,288,539,31,46,4,'fur'),
  part('foot_l','shin_l',192,572,180,589,48,29,7,'dark'),
  part('foot_r','shin_r',288,572,300,589,48,29,11,'dark'),
]);
export const bearPrototype=Object.freeze({
  id:'bear',species:'bear',role:'explainer',status:'draft',approved:false,
  view:Object.freeze({width:480,height:640,angleDeg:0}),parts
});
const palette:Readonly<Record<BearPart['material'],readonly [string,string,string]>>={
  fur:['#e7b77d','#b97546','#80482f'],
  light:['#fff0cc','#edca99','#c99361'],
  dark:['#6d4738','#3d2925','#241b19'],
  eye:['#ffffff','#fff8e9','#dac9b8'],
  pupil:['#77543b','#35261f','#1a1514'],
  shirt:['#a4d8c6','#4f9e89','#347263'],
  trousers:['#93add0','#526e9e','#374d75'],
  inner:['#f5c2a7','#d98d76','#a95f54']
};
export function renderBearPrototypeSvg():string {
  const defs=Object.entries(palette).map(([id,[a,b,c]])=>
    `<radialGradient id="mat_${id}" cx="32%" cy="24%" r="80%"><stop offset="0" stop-color="${a}"/><stop offset=".65" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`).join('');
  const groups=[...bearPrototype.parts].sort((a,b)=>a.z-b.z).map(p=>{
    const {cx,cy,rx,ry}=p.shape;
    return `<g id="${p.id}" data-pivot-x="${p.pivot.x}" data-pivot-y="${p.pivot.y}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#mat_${p.material})"/>${p.material==='pupil'?`<circle cx="${cx-3}" cy="${cy-6}" r="3" fill="#ffffff"/>`:''}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 640" width="480" height="640"><title>Bear — neutral front draft</title><defs>${defs}</defs>${groups}</svg>`;
}
