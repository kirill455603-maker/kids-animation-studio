import {bearFrontV2,renderBearFrontV2Svg} from './bear-front-v2.ts';
const hands=Object.freeze([
  {
    "parentId": "hand_l",
    "palmWidth": 40,
    "digits": [
      {
        "id": "thumb",
        "length": 25
      },
      {
        "id": "finger_1",
        "length": 27
      },
      {
        "id": "finger_2",
        "length": 31
      },
      {
        "id": "finger_3",
        "length": 27
      }
    ]
  },
  {
    "parentId": "hand_r",
    "palmWidth": 40,
    "digits": [
      {
        "id": "thumb",
        "length": 25
      },
      {
        "id": "finger_1",
        "length": 27
      },
      {
        "id": "finger_2",
        "length": 31
      },
      {
        "id": "finger_3",
        "length": 27
      }
    ]
  }
].map(h=>Object.freeze({...h,digits:Object.freeze(h.digits.map(d=>Object.freeze(d)))})));
const armBounds=Object.freeze([
  {
    "side": "l",
    "cuffTop": 348,
    "cuffBottom": 366,
    "skinTop": 354,
    "skinBottom": 435,
    "palmTop": 419
  },
  {
    "side": "r",
    "cuffTop": 348,
    "cuffBottom": 366,
    "skinTop": 354,
    "skinBottom": 435,
    "palmTop": 419
  }
].map(a=>Object.freeze(a)));
/** v3 changes static paint order only; original attachment geometry is retained. */
export const bearFrontV3=Object.freeze({...bearFrontV2,revision:3,hands,armBounds});
const defs="<linearGradient id=\"pants_continuous\" gradientUnits=\"userSpaceOnUse\" x1=\"155\" y1=\"384\" x2=\"326\" y2=\"580\"><stop offset=\"0\" stop-color=\"#7895bf\"/><stop offset=\".45\" stop-color=\"#5877a5\"/><stop offset=\"1\" stop-color=\"#435b86\"/></linearGradient><linearGradient id=\"hand_continuous\" gradientUnits=\"userSpaceOnUse\" x1=\"104\" y1=\"418\" x2=\"151\" y2=\"481\"><stop offset=\"0\" stop-color=\"#dba670\"/><stop offset=\".56\" stop-color=\"#c18a57\"/><stop offset=\"1\" stop-color=\"#a6673e\"/></linearGradient>";
const replacements:Readonly<Record<string,string>>={
  "pelvis": "<path d=\"M160 384 Q240 368 320 384 L319 427 Q311 456 278 469 L254 455 Q240 444 226 455 L202 469 Q169 456 161 427 Z\" fill=\"url(#pants_continuous)\"/><path id=\"trouser_seam\" d=\"M240 407 L240 442\" stroke=\"#3c557d\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\" opacity=\".55\"/>",
  "thigh_l": "<path d=\"M165 432 Q196 420 224 438 L231 519 Q197 527 161 519 Z\" fill=\"url(#pants_continuous)\"/>",
  "thigh_r": "<path d=\"M315 432 Q284 420 256 438 L249 519 Q283 527 319 519 Z\" fill=\"url(#pants_continuous)\"/>",
  "shin_l": "<path d=\"M161 493 Q192 488 226 500 L219 568 Q193 580 161 568 Z\" fill=\"url(#pants_continuous)\"/><path d=\"M164 559 Q193 569 219 559\" stroke=\"#374d75\" stroke-width=\"2\" fill=\"none\" opacity=\".6\"/>",
  "shin_r": "<path d=\"M319 493 Q288 488 254 500 L261 568 Q287 580 319 568 Z\" fill=\"url(#pants_continuous)\"/><path d=\"M316 559 Q287 569 261 559\" stroke=\"#374d75\" stroke-width=\"2\" fill=\"none\" opacity=\".6\"/>",
  "forearm_l": "<path d=\"M115 354 Q138 354 160 356 Q159 385 149 419 Q145 435 127 435 Q108 434 108 416 Q107 382 115 354 Z\" fill=\"url(#mat_fur)\"/><path id=\"cuff_l\" d=\"M114 348 Q139 357 164 348 L160 360 Q137 371 111 361 Z\" fill=\"url(#mat_shirt)\"/>",
  "forearm_r": "<path d=\"M365 354 Q342 354 320 356 Q321 385 331 419 Q335 435 353 435 Q372 434 372 416 Q373 382 365 354 Z\" fill=\"url(#mat_fur)\"/><path id=\"cuff_r\" d=\"M366 348 Q341 357 316 348 L320 360 Q343 371 369 361 Z\" fill=\"url(#mat_shirt)\"/>",
  "hand_l": "<path id=\"hand_l_thumb\" d=\"M116 437 Q107 430 103 438 Q99 445 106 456 Q111 464 118 456 Z\" fill=\"url(#hand_continuous)\"/><path id=\"hand_l_finger_1\" d=\"M112 449 Q121 444 125 452 L123 473 Q121 480 116 477 Q110 475 110 469 Z\" fill=\"url(#hand_continuous)\"/><path id=\"hand_l_finger_2\" d=\"M124 450 Q132 446 137 452 L136 477 Q133 484 128 481 Q123 480 123 473 Z\" fill=\"url(#hand_continuous)\"/><path id=\"hand_l_finger_3\" d=\"M136 449 Q145 445 149 453 L147 473 Q145 480 140 477 Q136 476 136 470 Z\" fill=\"url(#hand_continuous)\"/><path d=\"M117 419 Q130 415 142 424 Q151 432 150 445 Q149 456 137 460 L120 459 Q109 455 110 442 Q110 429 117 419 Z\" fill=\"url(#hand_continuous)\"/><path d=\"M120 435 Q126 430 134 434\" stroke=\"#b37a4b\" stroke-width=\"1.5\" opacity=\".55\" fill=\"none\" stroke-linecap=\"round\"/>",
  "hand_r": "<path id=\"hand_r_thumb\" d=\"M116 437 Q107 430 103 438 Q99 445 106 456 Q111 464 118 456 Z\" fill=\"url(#hand_continuous)\" transform=\"translate(480 0) scale(-1 1)\"/><path id=\"hand_r_finger_1\" d=\"M112 449 Q121 444 125 452 L123 473 Q121 480 116 477 Q110 475 110 469 Z\" fill=\"url(#hand_continuous)\" transform=\"translate(480 0) scale(-1 1)\"/><path id=\"hand_r_finger_2\" d=\"M124 450 Q132 446 137 452 L136 477 Q133 484 128 481 Q123 480 123 473 Z\" fill=\"url(#hand_continuous)\" transform=\"translate(480 0) scale(-1 1)\"/><path id=\"hand_r_finger_3\" d=\"M136 449 Q145 445 149 453 L147 473 Q145 480 140 477 Q136 476 136 470 Z\" fill=\"url(#hand_continuous)\" transform=\"translate(480 0) scale(-1 1)\"/><path d=\"M117 419 Q130 415 142 424 Q151 432 150 445 Q149 456 137 460 L120 459 Q109 455 110 442 Q110 429 117 419 Z\" fill=\"url(#hand_continuous)\" transform=\"translate(480 0) scale(-1 1)\"/><path d=\"M120 435 Q126 430 134 434\" stroke=\"#b37a4b\" stroke-width=\"1.5\" opacity=\".55\" fill=\"none\" stroke-linecap=\"round\" transform=\"translate(480 0) scale(-1 1)\"/>"
};
function refine(svg:string,defs:string,replacements:Readonly<Record<string,string>>):string{let result=svg.replace("Bear — front draft v2","Bear — front draft v3").replace("</defs>",defs+"</defs>");result=result.replace(/(<g id="([^"]+)"[^>]*>)([\s\S]*?)<\/g>/g,(all,open,id)=>Object.hasOwn(replacements,id)?open+replacements[id]+"</g>":all);const ears:string[]=[];result=result.replace(/<g id="inner_ear_[lr]"[^>]*>[\s\S]*?<\/g>/g,all=>{ears.push(all);return "";});return result.replace('<g id="head"',ears.join("")+'<g id="head"');}
export function renderBearFrontV3Svg():string {return refine(renderBearFrontV2Svg(),defs,replacements);}
