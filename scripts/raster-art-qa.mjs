import {checkRaster} from './rgba-png.mjs';
/** Compare straight RGBA; RGB is irrelevant when both alpha values are zero. */
export function compareNeutral(reference,candidate){
 checkRaster(reference);checkRaster(candidate);
 if(reference.width!==candidate.width||reference.height!==candidate.height)throw new RangeError('Neutral canvas mismatch');
 const q={exact:true,changedVisiblePixels:0,changedAlphaPixels:0,alphaIncreasedPixels:0,alphaDecreasedPixels:0,silhouetteAddedPixels:0,silhouetteLostPixels:0,changedOpaquePixels:0,maxAlphaDelta:0};
 for(let i=0;i<reference.rgba.length;i+=4){
  const a=reference.rgba[i+3],b=candidate.rgba[i+3];
  if(a!==b){q.changedAlphaPixels++;if(b>a)q.alphaIncreasedPixels++;else q.alphaDecreasedPixels++;q.maxAlphaDelta=Math.max(q.maxAlphaDelta,Math.abs(a-b));}
  if(!a&&b)q.silhouetteAddedPixels++;if(a&&!b)q.silhouetteLostPixels++;
  if(!a&&!b)continue;
  const changed=a!==b||[0,1,2].some(k=>reference.rgba[i+k]!==candidate.rgba[i+k]);
  if(changed){q.changedVisiblePixels++;if(a===255)q.changedOpaquePixels++;}
 }
 q.exact=q.changedVisiblePixels===0;return Object.freeze(q);
}
const requirements=Object.freeze({
 independentlyAuthored:'independent-art-missing',
 hiddenAreasVerified:'hidden-areas-unverified',
 faceBaseVerified:'face-base-unverified',
 visualApproved:'visual-approval-missing',
 poseApproved:'pose-approval-missing',
 rightsVerified:'rights-unverified',
 assetsPersisted:'assets-not-persisted'
});
/** An evidence checklist, not an automatic artistic or legal certification. */
export function evaluateArtGate(evidence,neutral){
 const blockers=Object.entries(requirements).filter(([key])=>evidence?.[key]!==true).map(([,label])=>label);
 if(neutral?.exact!==true||['changedVisiblePixels','changedAlphaPixels','changedOpaquePixels','silhouetteAddedPixels','silhouetteLostPixels'].some(key=>neutral[key]!==0))blockers.push('neutral-rgba-mismatch');
 return {passed:blockers.length===0,blockers};
}
