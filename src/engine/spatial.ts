/** Render-independent logical pixel coordinates (X right, Y down). */
export interface Point2D { readonly x: number; readonly y: number; }
export interface Transform2D {
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly rotationDeg: number;
  readonly pivotX: number;
  readonly pivotY: number;
}

function checkPoint(p: Point2D): Point2D {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
    throw new RangeError('Point coordinates must be finite');
  }
  return p;
}

function rotation(t: Transform2D): { cos: number; sin: number } {
  if (!t || ![t.x,t.y,t.scaleX,t.scaleY,t.rotationDeg,t.pivotX,t.pivotY].every(Number.isFinite)
    || t.scaleX <= 0 || t.scaleY <= 0) {
    throw new RangeError('Transform must be finite with positive scale');
  }
  const radians = (t.rotationDeg % 360) * Math.PI / 180;
  return {cos: Math.cos(radians), sin: Math.sin(radians)};
}

/** The local pivot maps to (t.x, t.y) in world coordinates. */
export function localToWorld(point: Point2D, t: Transform2D): Point2D {
  checkPoint(point);
  const {cos, sin} = rotation(t);
  const x = (point.x-t.pivotX)*t.scaleX;
  const y = (point.y-t.pivotY)*t.scaleY;
  return checkPoint({x:t.x+x*cos-y*sin,y:t.y+x*sin+y*cos});
}

/** Inverse of localToWorld, within floating-point precision. */
export function worldToLocal(point: Point2D, t: Transform2D): Point2D {
  checkPoint(point);
  const {cos, sin} = rotation(t);
  const x = point.x-t.x;
  const y = point.y-t.y;
  return checkPoint({x:(x*cos+y*sin)/t.scaleX+t.pivotX,y:(-x*sin+y*cos)/t.scaleY+t.pivotY});
}

const bandRanks = {background:0,environment:1,character:2,foreground:3,effect:4,overlay:5} as const;
export type LayerBand = keyof typeof bandRanks;
export interface LayerRef {
  readonly id: string;
  readonly band: LayerBand;
  readonly z: number;
}

/** Back-to-front paint order; input objects and array are not mutated. */
export function sortLayers<T extends LayerRef>(layers: readonly T[]): T[] {
  // Check the runtime shape without narrowing the generic readonly array to any[].
  if (!Array.isArray(layers as unknown)) throw new RangeError('Expected an array of layers');
  const seen = new Set<string>();
  for (const layer of layers) {
    if (!layer || typeof layer.id !== 'string' || !/^[a-z0-9]/.test(layer.id)
      || /[^a-z0-9_-]/.test(layer.id) || typeof layer.band !== 'string'
      || !Object.hasOwn(bandRanks,layer.band) || !Number.isSafeInteger(layer.z)) {
      throw new RangeError('Invalid layer id, band or depth');
    }
    if (seen.has(layer.id)) throw new RangeError('Duplicate layer id: '+layer.id);
    seen.add(layer.id);
  }
  return [...layers].sort((a,b) =>
    bandRanks[a.band]-bandRanks[b.band]
    || (a.z<b.z?-1:a.z>b.z?1:0)
    || (a.id<b.id?-1:a.id>b.id?1:0));
}
