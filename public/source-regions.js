import {colorVector} from './core.js';
// Stabilize supported low-chroma source regions before grid reduction.
// Compare to the original seed, avoiding transitive color drift.
export function coherentSource(data,w,h,scale=4){
 const out=new Uint8ClampedArray(data),cache=new Map(),vectors=Array.from({length:w*h},(_,p)=>{const key=(data[p*4]<<16)|(data[p*4+1]<<8)|data[p*4+2];if(!cache.has(key))cache.set(key,colorVector([data[p*4],data[p*4+1],data[p*4+2]]));return cache.get(key)}),seen=new Uint8Array(w*h);
 const eligible=p=>data[p*4+3]>=128&&vectors[p][0]>.18&&vectors[p][0]<.82&&vectors[p][3]<.08;
 for(let start=0;start<w*h;start++){if(seen[start]||!eligible(start))continue;const a=vectors[start],region=[start];seen[start]=1;
  for(let n=0;n<region.length;n++){const p=region[n],x=p%w,y=Math.floor(p/w);for(const q of [x?p-1:-1,x<w-1?p+1:-1,y?p-w:-1,y<h-1?p+w:-1]){if(q<0||seen[q]||!eligible(q))continue;const b=vectors[q];if(Math.abs(a[0]-b[0])>.035||(a[1]-b[1])**2+(a[2]-b[2])**2>.0005)continue;seen[q]=1;region.push(q)}}
  if(region.length<12*scale*scale)continue;const hist=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];for(const p of region)for(let k=0;k<3;k++)hist[k][data[p*4+k]]++;const color=hist.map(h=>{let count=0;for(let c=0;c<256;c++){count+=h[c];if(count>=region.length/2)return c}return 255});for(const p of region)out.set(color,p*4);
 }
 return out;
}
// Preserve ALL nonzero-alpha pixels and padding. Never infer background on
// opaque photographs or mistake white clothing for empty space.
export function compactBounds(data,w,h){
 let left=w,top=h,right=-1,bottom=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>0){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)}
 if(right<0)return null;
 const pad=Math.ceil(Math.max(right-left+1,bottom-top+1)*.02);
 left=Math.max(0,left-pad);top=Math.max(0,top-pad);right=Math.min(w,right+1+pad);bottom=Math.min(h,bottom+1+pad);
 return left===0&&top===0&&right===w&&bottom===h?null:{x:left,y:top,right,bottom};
}
