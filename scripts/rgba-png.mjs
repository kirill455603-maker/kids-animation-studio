import {deflateSync,inflateSync} from 'node:zlib';
const sig=Buffer.from([137,80,78,71,13,10,26,10]);
const fail=m=>{throw new RangeError(m);};
export function dimensions(w,h){if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h>4000000)fail('Invalid dimensions');}
export function checkRaster(r){if(!r)fail('Missing raster');dimensions(r.width,r.height);if(!(r.rgba instanceof Uint8Array)||r.rgba.length!==r.width*r.height*4)fail('Invalid RGBA');}
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc(b){let c=0xffffffff;for(const v of b)c=table[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function chunk(type,data){const p=Buffer.concat([Buffer.from(type),data]),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);p.copy(out,4);out.writeUInt32BE(crc(p),out.length-4);return out;}
export function encodeRgbaPng(r){checkRaster(r);const {width:w,height:h,rgba}=r,s=w*4,header=Buffer.alloc(13),raw=Buffer.alloc((s+1)*h);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=6;for(let y=0;y<h;y++)raw.set(rgba.subarray(y*s,(y+1)*s),y*(s+1)+1);return Buffer.concat([sig,chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
function paeth(a,b,c){const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c);return x<=y&&x<=z?a:y<=z?b:c;}
export function decodeRgbaPng(input){
 if(!(input instanceof Uint8Array)||input.length>67108864||input.length<45)fail('Invalid PNG size');
 const b=Buffer.from(input.buffer,input.byteOffset,input.byteLength);
 if(!b.subarray(0,8).equals(sig))fail('Invalid signature');
 let i=8,w=0,h=0,ended=false,closed=false;const data=[];
 while(i<b.length){
  if(i+12>b.length)fail('Truncated chunk');
  const n=b.readUInt32BE(i),e=i+n+12;if(e>b.length)fail('Truncated data');
  const t=b.toString('ascii',i+4,i+8),p=b.subarray(i+8,e-4);
  if(!/^[A-Za-z]{4}$/.test(t)||crc(b.subarray(i+4,e-4))!==b.readUInt32BE(e-4))fail('Invalid chunk CRC');
  if(i===8&&t!=='IHDR')fail('Missing first IHDR');
  if(t==='IHDR'){if(i!==8||n!==13)fail('Invalid IHDR');w=p.readUInt32BE();h=p.readUInt32BE(4);dimensions(w,h);if(p[8]!==8||p[9]!==6||p[10]||p[11]||p[12])fail('Expected noninterlaced RGBA8');}
  else if(t==='IDAT'){if(closed)fail('Nonconsecutive IDAT');data.push(p);}
  else if(t==='IEND'){if(n||!data.length||e!==b.length)fail('Invalid IEND');ended=true;break;}
  else{if(t[0]===t[0].toUpperCase()&&t!=='PLTE')fail('Unsupported critical chunk');if(data.length)closed=true;}
  i=e;
 }
 if(!ended)fail('Missing IEND');const s=w*4,expected=(s+1)*h;let raw;try{raw=inflateSync(Buffer.concat(data),{maxOutputLength:expected});}catch{fail('Invalid compressed pixels');}
 if(raw.length!==expected)fail('Invalid scanline size');
 const rgba=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++){const row=y*(s+1),f=raw[row];if(f>4)fail('Invalid filter');for(let x=0;x<s;x++){const p=y*s+x,a=x>=4?rgba[p-4]:0,b=y?rgba[p-s]:0,c=y&&x>=4?rgba[p-s-4]:0;rgba[p]=(raw[row+1+x]+(f===0?0:f===1?a:f===2?b:f===3?Math.floor((a+b)/2):paeth(a,b,c)))&255;}}
 return {width:w,height:h,rgba};
}
