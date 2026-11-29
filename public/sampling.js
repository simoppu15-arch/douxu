import {colorVector} from './core.js';
import {coherentSource} from './source-regions.js';
// Four-times sampling retains transparent silhouettes without inventing new detail.
export function sampleCells(data,w,h,{scale=4,outline=false,structure=false,cleanup='mild'}={}){
 if(outline&&Math.max(w,h)<=64&&(cleanup==='standard'||cleanup==='strong'))data=coherentSource(data,w*scale,h*scale,scale);
 const out=new Uint8ClampedArray(w*h*4),stride=w*scale,strokes=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let count=0,weight=0,r=0,g=0,b=0,dr=0,dg=0,db=0,dw=0,dc=0;
  const samples=outline&&(cleanup==='standard'||cleanup==='strong')?[]:null;
  for(let sy=0;sy<scale;sy++)for(let sx=0;sx<scale;sx++){const i=((y*scale+sy)*stride+x*scale+sx)*4,a=data[i+3]/255;if(a<.2)continue;count++;weight+=a;r+=data[i]*a;g+=data[i+1]*a;b+=data[i+2]*a;const lum=data[i]*.299+data[i+1]*.587+data[i+2]*.114;if(samples)samples.push({r:data[i],g:data[i+1],b:data[i+2],a,lum});if(lum<70){dc++;dw+=a;dr+=data[i]*a;dg+=data[i+1]*a;db+=data[i+2]*a}}
  // Require at least two samples, avoiding propagation of one-pixel mask noise.
  if(count<2||!weight)continue;
  const i=(y*w+x)*4,mean=(r*.299+g*.587+b*.114)/weight;
  let preserve=outline&&dc>=Math.max(2,count*.15)&&mean>105;
  out[i]=preserve?dr/dw:r/weight;out[i+1]=preserve?dg/dw:g/weight;out[i+2]=preserve?db/dw:b/weight;out[i+3]=255;
  if(samples){
   // Use a supported source-color cluster, not a mixture of stroke/fill/background.
   // Two samples are required: an isolated JPEG/mask speck cannot become a line.
   const clusters=[];
   for(const seed of samples){const members=samples.filter(s=>((s.r-seed.r)**2+(s.g-seed.g)**2+(s.b-seed.b)**2)/3<=18**2);if(members.length<2)continue;const n=members.reduce((v,s)=>v+s.a,0);const v={n,count:members.length,r:0,g:0,b:0,lum:0};for(const s of members){v.r+=s.r*s.a;v.g+=s.g*s.a;v.b+=s.b*s.a;v.lum+=s.lum*s.a}for(const k of ['r','g','b','lum'])v[k]/=n;clusters.push(v)}
   if(clusters.length){
    const dominant=clusters.reduce((a,b)=>b.n>a.n?b:a);
    const dark=clusters.filter(c=>c.n>=weight*.12&&c.count>=2&&dominant.lum-c.lum>=28&&(c.lum<140||(c.lum<210&&dominant.lum-c.lum>=40&&Math.max(c.r,c.g,c.b)-Math.min(c.r,c.g,c.b)>40)||(c.lum<210&&Math.max(c.r,c.g,c.b)-Math.min(c.r,c.g,c.b)<=18&&Math.max(dominant.r,dominant.g,dominant.b)-Math.min(dominant.r,dominant.g,dominant.b)>20))).sort((a,b)=>a.lum-b.lum)[0];
    const chosen=dark||dominant;
    if(dark)preserve=true;
    // Flat regions stay exact; gradients without a dominant cluster keep averaging.
    if(dark||chosen.n>=weight*.45){out[i]=chosen.r;out[i+1]=chosen.g;out[i+2]=chosen.b}
    if(dark&&dark.lum<100)strokes.push(i);
   }
  }
  // Favor supported center detail in an entirely dark cell, never select a lone speck.
  if(structure&&scale>=2&&!preserve&&mean<100&&count>=scale*scale*.75){
   const start=Math.floor((scale-2)/2);let cr=0,cg=0,cb=0,n=0;const centerLums=[];
   for(let sy=start;sy<start+2;sy++)for(let sx=start;sx<start+2;sx++){const q=((y*scale+sy)*stride+x*scale+sx)*4;if(data[q+3]<100)continue;cr+=data[q];cg+=data[q+1];cb+=data[q+2];n++}
   for(let sy=start;sy<start+2;sy++)for(let sx=start;sx<start+2;sx++){const q=((y*scale+sy)*stride+x*scale+sx)*4;centerLums.push(data[q]*.299+data[q+1]*.587+data[q+2]*.114)}
   if(n===4){const center=(cr*.299+cg*.587+cb*.114)/n,delta=center-mean,support=centerLums.filter(v=>Math.sign(v-mean)===Math.sign(delta)&&Math.abs(v-mean)>=6).length;if(support>=2&&Math.abs(delta)>=6&&center<110){out[i]=out[i]*.35+cr/n*.65;out[i+1]=out[i+1]*.35+cg/n*.65;out[i+2]=out[i+2]*.35+cb/n*.65}}
  }
 }
 // Stabilize the same low-luminance stroke across cells with different coverage.
 // Work only on detected source strokes, not skin/fill regions or photograph mode.
 if(strokes.length){
  const groups=[];
  for(const i of strokes){const a=[out[i],out[i+1],out[i+2]],mean=a.reduce((v,n)=>v+n,0)/3,delta=a.map(v=>v-mean),chroma=Math.hypot(...delta);let group=groups.find(g=>Math.abs(mean-g.mean)<=18&&Math.hypot(...delta.map((v,k)=>v-g.delta[k]))<=14&&(Math.min(chroma,g.chroma)<12?Math.max(chroma,g.chroma)<20:delta.reduce((v,n,k)=>v+n*g.delta[k],0)/(chroma*g.chroma)>=.9));if(!group){group={mean,delta,chroma,members:[]};groups.push(group)}group.members.push(i)}
  for(const group of groups){if(group.members.length<3)continue;const sorted=group.members.map(i=>[out[i],out[i+1],out[i+2]]).sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);const color=sorted[Math.floor(sorted.length*.5)];for(const i of group.members){out[i]=color[0];out[i+1]=color[1];out[i+2]=color[2]}}
 }
 if(outline&&Math.max(w,h)<=64&&(cleanup==='standard'||cleanup==='strong'))flattenSimpleCells(out,w,h,data,scale);
 return out;
}

function flattenSimpleCells(out,w,h,source,scale){
 const original=new Uint8ClampedArray(out),vectors=Array.from({length:w*h},(_,p)=>colorVector([...original.slice(p*4,p*4+3)]));
 const cosine=(a,b)=>(a[1]*b[1]+a[2]*b[2])/(a[3]*b[3]);
 const sw=w*scale,sh=h*scale,labels=new Int32Array(sw*sh);labels.fill(-1);const surfaces=[];
 const pale=q=>{const i=q*4,r=source[i],g=source[i+1],b=source[i+2];return source[i+3]>=128&&Math.min(r,g,b)>=165&&Math.max(r,g,b)>210&&Math.max(r,g,b)-Math.min(r,g,b)<90&&r>=g-4&&r>=b-4};
 // A small contour gap must not join warm skin to neutral white clothing.
 // Separate these source material families before calculating region medians.
 const material=q=>source[q*4]-source[q*4+2]>15&&source[q*4]-source[q*4+1]>5?1:0;
 // Segment at the supersampled source resolution, where the original contour
 // still separates skin from cloth. A coarse grid can have gaps in that seam.
 for(let start=0;start<sw*sh;start++){
  if(labels[start]>=0||!pale(start))continue;const id=surfaces.length,region=[start];labels[start]=id;
  for(let n=0;n<region.length;n++){const p=region[n],x=p%sw,y=Math.floor(p/sw);for(const q of [x?p-1:-1,x<sw-1?p+1:-1,y?p-sw:-1,y<sh-1?p+sw:-1])if(q>=0&&labels[q]<0&&pale(q)&&material(q)===material(start)){labels[q]=id;region.push(q)}}
  let color=null;if(region.length>=12*scale*scale){const hist=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];for(const p of region)for(let c=0;c<3;c++)hist[c][source[p*4+c]]++;color=hist.map(h=>{let n=0;for(let k=0;k<256;k++){n+=h[k];if(n>=region.length/2)return k}return 255})}surfaces.push(color);
 }
 for(let p=0;p<w*h;p++){
  if(original[p*4+3]<100||vectors[p][0]<.82||vectors[p][3]>.085)continue;const hits=new Map();let total=0;
  for(let sy=0;sy<scale;sy++)for(let sx=0;sx<scale;sx++){const q=(Math.floor(p/w)*scale+sy)*sw+(p%w)*scale+sx;if(source[q*4+3]>=128)total++;const id=labels[q];if(id>=0&&surfaces[id])hits.set(id,(hits.get(id)||0)+1)}
  const [id,count]=[...hits].sort((a,b)=>b[1]-a[1])[0]||[];if(id!==undefined&&count>=total*.5)out.set(surfaces[id],p*4);
 }
 // Find accents BEFORE reducing resolution. Grid-level mixed edge colors can
 // split one iris into several unrelated components and choose the wrong fill.
 const sourceVectors=Array.from({length:sw*sh},(_,p)=>colorVector([...source.slice(p*4,p*4+3)])),seen=new Uint8Array(sw*sh);
 const accent=p=>source[p*4+3]>=128&&sourceVectors[p][3]>.045&&sourceVectors[p][0]<.82;
 const seeds=Array.from({length:sw*sh},(_,p)=>p).filter(accent).sort((a,b)=>sourceVectors[b][3]-sourceVectors[a][3]);
 for(const start of seeds){
  if(seen[start])continue;const region=[start],anchor=sourceVectors[start];seen[start]=1;
  for(let n=0;n<region.length;n++){const p=region[n],x=p%sw,y=Math.floor(p/sw);for(const q of [x?p-1:-1,x<sw-1?p+1:-1,y?p-sw:-1,y<sh-1?p+sw:-1])if(q>=0&&!seen[q]&&accent(q)&&cosine(anchor,sourceVectors[q])>.82){seen[q]=1;region.push(q)}}
  const xs=region.map(p=>p%sw),ys=region.map(p=>Math.floor(p/sw)),rw=Math.max(...xs)-Math.min(...xs)+1,rh=Math.max(...ys)-Math.min(...ys)+1;
  if(region.length<6*scale*scale||region.length>32*scale*scale||rw<2*scale||rh<2*scale||rw>8*scale||rh>8*scale)continue;
  const saturated=[...region].sort((a,b)=>sourceVectors[b][3]-sourceVectors[a][3]).slice(0,Math.max(3,Math.ceil(region.length/3)));
  const color=[0,1,2].map(k=>{const a=saturated.map(p=>source[p*4+k]).sort((a,b)=>a-b);return a[Math.floor(a.length/2)]}),hits=new Map();
  for(const q of region){const p=Math.floor(q/sw/scale)*w+Math.floor(q%sw/scale);hits.set(p,(hits.get(p)||0)+1)}
  for(const [p,count]of hits){
   if(count>=scale*scale*.35){out.set(color,p*4);continue}
   const paleHits=new Map();for(let sy=0;sy<scale;sy++)for(let sx=0;sx<scale;sx++){const q=(Math.floor(p/w)*scale+sy)*sw+(p%w)*scale+sx,id=labels[q];if(id>=0&&surfaces[id])paleHits.set(id,(paleHits.get(id)||0)+1)}
   const [id,n]=[...paleHits].sort((a,b)=>b[1]-a[1])[0]||[];
   if(id!==undefined&&n>=scale*scale*.35)out.set(surfaces[id],p*4);
  }
 }
}
