import {bearFrontV4,renderBearFrontV4Svg} from './bear-front-v4.ts';
export type ArtVariant='baseline'|'relief';
export interface ArtLayer {readonly id:string;readonly parentId:string|null;readonly pivot:Readonly<{x:number;y:number}>;readonly markup:string;}
export interface ArtPack {readonly characterId:'bear';readonly variant:ArtVariant;readonly approved:false;readonly header:string;readonly definitions:string;readonly layers:readonly ArtLayer[];}
const reliefDefs="<radialGradient id=\"relief_fur\" cx=\"30%\" cy=\"24%\" r=\"85%\"><stop offset=\"0\" stop-color=\"#f8d4a0\"/><stop offset=\".35\" stop-color=\"#e4b782\"/><stop offset=\".68\" stop-color=\"#ba804f\"/><stop offset=\".91\" stop-color=\"#98603b\"/><stop offset=\"1\" stop-color=\"#77462e\"/></radialGradient><radialGradient id=\"relief_bounce\" cx=\"74%\" cy=\"83%\" r=\"57%\"><stop offset=\"0\" stop-color=\"#ffd1a0\" stop-opacity=\".28\"/><stop offset=\"1\" stop-color=\"#ffd1a0\" stop-opacity=\"0\"/></radialGradient><clipPath id=\"relief_head_clip\"><path d=\"M240 50 C177 50 134 91 134 150 C134 205 176 248 240 250 C304 248 346 205 346 150 C346 91 303 50 240 50 Z\"/></clipPath>";
function relief(markup:string):string{let seed=1729;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};let lit="",shade="";for(let i=0;i<460;i++){const x=136+rand()*208,y=50+rand()*199;const u=(x-240)/106,v=(y-150)/100;if(u*u+v*v>.94)continue;const dx=u*(2.5+rand()*3.5),dy=2.1+rand()*3.1;const d="M"+x.toFixed(1)+" "+y.toFixed(1)+"q"+(dx*.35).toFixed(1)+" "+(dy*.35).toFixed(1)+" "+dx.toFixed(1)+" "+dy.toFixed(1);if(i%3===0)shade+=d;else lit+=d;}return markup.replace('fill="url(#face_volume)"/>','fill="url(#relief_fur)"/><path d="M240 50 C177 50 134 91 134 150 C134 205 176 248 240 250 C304 248 346 205 346 150 C346 91 303 50 240 50 Z" fill="url(#relief_bounce)"/><path id="relief_texture" d="'+lit+'" clip-path="url(#relief_head_clip)" fill="none" stroke="#ffe0b0" stroke-width=".7" stroke-linecap="round" opacity=".23"/><path d="'+shade+'" clip-path="url(#relief_head_clip)" fill="none" stroke="#75452f" stroke-width=".65" stroke-linecap="round" opacity=".15"/>');}
export function createBearArtPack(variant:ArtVariant):ArtPack {
  if(variant!=='baseline'&&variant!=='relief')throw new RangeError('Unknown art variant');
  const svg=renderBearFrontV4Svg();
  const start=svg.indexOf('<defs>'),end=svg.indexOf('</defs>');
  if(start<0||end<=start||!svg.endsWith('</svg>'))throw new Error('Invalid baseline SVG');
  let header=svg.slice(0,start+6),definitions=svg.slice(start+6,end);
  if(variant==='relief'){header=header.replace('Bear — front draft v4','Bear — modular relief study');definitions+=reliefDefs;}
  const body=svg.slice(end+7,-6);
  const groups=[...body.matchAll(/<g id="([^"]+)"[^>]*>[\s\S]*?<\/g>/g)];
  if(groups.map(g=>g[0]).join('')!==body||groups.length!==bearFrontV4.paintOrder.length)throw new Error('Unexpected baseline layer structure');
  const layers=groups.map((g,index)=>{
    const id=g[1],part=bearFrontV4.parts.find(p=>p.id===id);
    if(!id||!part||id!==bearFrontV4.paintOrder[index])throw new Error('Layer order mismatch');
    const markup=variant==='relief'&&id==='head'?relief(g[0]):g[0];
    return Object.freeze({id,parentId:part.parentId,pivot:part.pivot,markup});
  });
  return Object.freeze({characterId:'bear',variant,approved:false,header,definitions,layers:Object.freeze(layers)});
}
export function composeArtPack(pack:ArtPack):string {
  return pack.header+pack.definitions+'</defs>'+pack.layers.map(l=>l.markup).join('')+'</svg>';
}
export function exportArtLayer(pack:ArtPack,id:string):string {
  const layer=pack.layers.find(l=>l.id===id);
  if(!layer)throw new RangeError('Unknown art layer: '+id);
  return pack.header+pack.definitions+'</defs>'+layer.markup+'</svg>';
}
