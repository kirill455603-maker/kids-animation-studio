import {bearPrototype,renderBearPrototypeSvg} from './bear-prototype.ts';
interface Digit {readonly id:string;readonly x:number;readonly y:number;readonly width:number;readonly height:number;}
interface Hand {readonly parentId:string;readonly digits:readonly Digit[];}
const rawHands:Hand[]=[
  {
    "parentId": "hand_l",
    "digits": [
      {
        "id": "thumb",
        "x": 100,
        "y": 442,
        "width": 20,
        "height": 30
      },
      {
        "id": "finger_1",
        "x": 111,
        "y": 461,
        "width": 15,
        "height": 23
      },
      {
        "id": "finger_2",
        "x": 126,
        "y": 464,
        "width": 16,
        "height": 25
      },
      {
        "id": "finger_3",
        "x": 141,
        "y": 459,
        "width": 16,
        "height": 23
      }
    ]
  },
  {
    "parentId": "hand_r",
    "digits": [
      {
        "id": "thumb",
        "x": 380,
        "y": 442,
        "width": 20,
        "height": 30
      },
      {
        "id": "finger_1",
        "x": 369,
        "y": 461,
        "width": 15,
        "height": 23
      },
      {
        "id": "finger_2",
        "x": 354,
        "y": 464,
        "width": 16,
        "height": 25
      },
      {
        "id": "finger_3",
        "x": 339,
        "y": 459,
        "width": 16,
        "height": 23
      }
    ]
  }
];
const hands:readonly Hand[]=Object.freeze(rawHands.map(h=>Object.freeze({parentId:h.parentId,digits:Object.freeze(h.digits.map(d=>Object.freeze(d)))})));
export const bearFrontV2=Object.freeze({...bearPrototype,revision:2,hands});
const details:Readonly<Record<string,string>>={
  "pelvis": "<path d=\"M160 384 Q240 368 320 384 L319 427 Q311 456 278 469 L254 455 Q240 444 226 455 L202 469 Q169 456 161 427 Z\" fill=\"url(#mat_trousers)\"/><path id=\"trouser_seam\" d=\"M240 402 L240 442\" stroke=\"#374d75\" stroke-width=\"2.5\" stroke-linecap=\"round\" fill=\"none\"/>",
  "torso": "<path d=\"M208 229 Q187 241 170 269 Q149 304 152 357 L160 398 Q240 423 320 398 L328 357 Q331 304 310 269 Q293 241 272 229 Q240 247 208 229Z\" fill=\"url(#mat_shirt)\"/><path id=\"shirt_hem\" d=\"M160 391 Q240 414 320 391\" stroke=\"#347263\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M175 283 Q166 323 170 357\" stroke=\"#c1e6d7\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\" opacity=\".55\"/>",
  "neck": "<ellipse cx=\"240\" cy=\"224\" rx=\"39\" ry=\"36\" fill=\"url(#mat_fur)\"/><path id=\"shirt_collar\" d=\"M202 243 Q240 268 278 243 L274 257 Q240 282 206 257 Z\" fill=\"#347263\"/><path d=\"M207 248 Q240 271 273 248\" fill=\"none\" stroke=\"#8ac4af\" stroke-width=\"2\"/>",
  "head": "<path d=\"M240 50 C177 50 134 91 134 150 C134 205 176 248 240 250 C304 248 346 205 346 150 C346 91 303 50 240 50 Z\" fill=\"url(#mat_fur)\"/><ellipse id=\"cheek_l\" cx=\"173\" cy=\"180\" rx=\"16\" ry=\"10\" fill=\"#d78a73\" opacity=\".34\"/><ellipse id=\"cheek_r\" cx=\"307\" cy=\"180\" rx=\"16\" ry=\"10\" fill=\"#d78a73\" opacity=\".34\"/>",
  "brow_l": "<path d=\"M179 103 Q200 86 221 101\" stroke=\"#5b382b\" stroke-width=\"8\" fill=\"none\" stroke-linecap=\"round\"/>",
  "brow_r": "<path d=\"M259 101 Q280 86 301 103\" stroke=\"#5b382b\" stroke-width=\"8\" fill=\"none\" stroke-linecap=\"round\"/>",
  "muzzle": "<path d=\"M179 183 C179 156 213 149 240 160 C267 149 301 156 301 183 C301 216 273 231 240 231 C207 231 179 216 179 183 Z\" fill=\"url(#mat_light)\"/>",
  "nose": "<path d=\"M218 170 Q219 155 240 158 Q261 155 262 170 Q261 177 240 188 Q219 177 218 170Z\" fill=\"url(#mat_dark)\"/><ellipse id=\"nose_highlight\" cx=\"233\" cy=\"166\" rx=\"9\" ry=\"3\" fill=\"#ffffff\" opacity=\".42\"/>",
  "mouth": "<path d=\"M240 185 L240 197\" fill=\"none\" stroke=\"#704832\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path id=\"smile_curve\" d=\"M219 201 Q240 222 261 201\" fill=\"none\" stroke=\"#5b382b\" stroke-width=\"4.5\" stroke-linecap=\"round\"/>",
  "upper_arm_l": "<path d=\"M170 283 Q146 274 133 301 Q118 331 116 354 Q138 369 169 360 L186 316 Q187 293 170 283Z\" fill=\"url(#mat_shirt)\"/>",
  "upper_arm_r": "<path d=\"M310 283 Q334 274 347 301 Q362 331 364 354 Q342 369 311 360 L294 316 Q293 293 310 283Z\" fill=\"url(#mat_shirt)\"/>",
  "forearm_l": "<ellipse cx=\"130\" cy=\"389\" rx=\"28\" ry=\"47\" fill=\"url(#mat_fur)\"/><path id=\"cuff_l\" d=\"M111 349 Q139 357 164 346 L160 359 Q137 373 109 362Z\" fill=\"url(#mat_shirt)\"/>",
  "forearm_r": "<ellipse cx=\"350\" cy=\"389\" rx=\"28\" ry=\"47\" fill=\"url(#mat_fur)\"/><path id=\"cuff_r\" d=\"M369 349 Q341 357 316 346 L320 359 Q343 373 371 362Z\" fill=\"url(#mat_shirt)\"/>",
  "thigh_l": "<path d=\"M165 432 Q196 420 224 438 L231 505 Q197 521 161 505Z\" fill=\"url(#mat_trousers)\"/>",
  "thigh_r": "<path d=\"M315 432 Q284 420 256 438 L249 505 Q283 521 319 505Z\" fill=\"url(#mat_trousers)\"/>",
  "shin_l": "<path d=\"M161 493 Q192 488 226 500 L219 568 Q193 580 161 568Z\" fill=\"url(#mat_trousers)\"/><path d=\"M164 559 Q193 569 219 559\" stroke=\"#374d75\" stroke-width=\"3\" fill=\"none\"/>",
  "shin_r": "<path d=\"M319 493 Q288 488 254 500 L261 568 Q287 580 319 568Z\" fill=\"url(#mat_trousers)\"/><path d=\"M316 559 Q287 569 261 559\" stroke=\"#374d75\" stroke-width=\"3\" fill=\"none\"/>",
  "foot_l": "<path d=\"M164 566 Q190 560 211 570 Q226 583 227 601 Q224 614 185 615 Q143 615 135 606 Q131 589 151 579Z\" fill=\"url(#mat_dark)\"/><path id=\"shoe_sole_l\" d=\"M135 602 Q180 615 227 602 L225 612 Q180 624 136 611Z\" fill=\"#d4c3a9\"/><path d=\"M164 580 L198 584 M160 586 L193 590\" stroke=\"#c9b8a0\" stroke-width=\"3\" stroke-linecap=\"round\"/>",
  "foot_r": "<path d=\"M316 566 Q290 560 269 570 Q254 583 253 601 Q256 614 295 615 Q337 615 345 606 Q349 589 329 579Z\" fill=\"url(#mat_dark)\"/><path id=\"shoe_sole_r\" d=\"M345 602 Q300 615 253 602 L255 612 Q300 624 344 611Z\" fill=\"#d4c3a9\"/><path d=\"M316 580 L282 584 M320 586 L287 590\" stroke=\"#c9b8a0\" stroke-width=\"3\" stroke-linecap=\"round\"/>"
};
export function renderBearFrontV2Svg():string {
  return renderBearPrototypeSvg().replace('Bear — neutral front draft','Bear — front draft v2').replace(/(<g id="([^"]+)"[^>]*>)([\s\S]*?)<\/g>/g,(all:string,open:string,id:string)=>{
    const h=hands.find(h=>h.parentId===id);
    if(h){
      const center=id==='hand_l'?125:355;
      return open+h.digits.map(d=>`<ellipse id="${id}_${d.id}" cx="${d.x}" cy="${d.y}" rx="${d.width/2}" ry="${d.height/2}" fill="url(#mat_fur)"/>`).join('')+`<ellipse cx="${center}" cy="440" rx="26" ry="23" fill="url(#mat_fur)"/></g>`;
    }
    return Object.hasOwn(details,id)?open+details[id]+'</g>':all;
  });
}
