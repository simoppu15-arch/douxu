import {rgb,colorVector,compatibleHue} from './core.js';
const distance=(a,b)=>Math.sqrt(a.reduce((s,v,k)=>s+(v-b[k])**2,0)/3);
export function smoothColors(data,w,h,level='mild',structure=null){
 if(level==='none')return data;
 const out=new Uint8ClampedArray(data),threshold=level==='strong'?42:level==='standard'?32:24,vectors=new Map();
 const vector=a=>{const key=(a[0]<<16)|(a[1]<<8)|a[2];let v=vectors.get(key);if(!v){v=colorVector(a);vectors.set(key,v)}return v};
 // Edge-aware local averaging: never smooth across transparency or high-contrast linework.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=(y*w+x)*4;if(data[p+3]<100||structure?.[y*w+x])continue;const a=[data[p],data[p+1],data[p+2]],sum=a.map(v=>v*3);let weight=3;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy||x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;const q=((y+dy)*w+x+dx)*4;if(data[q+3]<100)continue;const b=[data[q],data[q+1],data[q+2]],d=distance(a,b);if(d>threshold||!compatibleHue(vector(a),vector(b)))continue;const k=(1-d/threshold)*(dx&&dy?.5:1);weight+=k;for(let c=0;c<3;c++)sum[c]+=b[c]*k}
  for(let c=0;c<3;c++)out[p+c]=sum[c]/weight;
 }return out;
}
export function cleanGrid(input,w,h,palette,level='mild',inventory={},strategy='normal',structure=null){
 if(level==='none')return [...input];
 if(level==='standard'||level==='strong')return simplifyRegions(input,w,h,palette,level,inventory,strategy);
 let grid=[...input];const colors=palette.colors.map(c=>rgb(c.hex)),vectors=colors.map(colorVector),used=new Map();for(const i of grid)if(i>=0)used.set(i,(used.get(i)||0)+1);
 const limit=level==='strong'?22:12,rank=[...used.keys()].sort((a,b)=>used.get(b)-used.get(a)),mapping=new Map();
 if(!structure)for(const id of rank){let best=id,score=limit;for(const dominant of rank){if(used.get(dominant)<used.get(id)*3||mapping.has(dominant)||!compatibleHue(vectors[id],vectors[dominant]))continue;const d=distance(colors[id],colors[dominant]);if(d<score){score=d;best=dominant}}if(best!==id)mapping.set(id,best)}
 const canReplace=(from,to,n=1)=>strategy!=='only'||(used.get(to)||0)+n<=(inventory[palette.colors[to].code]||0);
 for(let p=0;p<grid.length;p++){const from=grid[p],to=mapping.get(from);if(to!==undefined&&canReplace(from,to)){grid[p]=to;used.set(from,used.get(from)-1);used.set(to,(used.get(to)||0)+1)}}
 const original=[...grid],seen=new Uint8Array(grid.length),maxSize=level==='strong'?3:1;
 for(let start=0;start<grid.length;start++){if(seen[start]||original[start]<0)continue;const id=original[start],queue=[start],neighbors=new Map();seen[start]=1;
  for(let n=0;n<queue.length;n++){const p=queue[n],x=p%w,y=Math.floor(p/w);for(const q of [x?p-1:-1,x<w-1?p+1:-1,y?p-w:-1,y<h-1?p+w:-1]){if(q<0||original[q]<0)continue;if(original[q]===id){if(!seen[q]){seen[q]=1;queue.push(q)}}else neighbors.set(original[q],(neighbors.get(original[q])||0)+1)}}
  if(queue.length>maxSize||queue.some(p=>structure?.[p]))continue;const [target,hits]=[...neighbors].sort((a,b)=>b[1]-a[1])[0]||[];
  // Similar-color specks only: dark eyes, highlights, mouths and thin contrasting lines survive.
  if(target===undefined||hits<3||!compatibleHue(vectors[id],vectors[target])||distance(colors[id],colors[target])>(level==='strong'?45:28)||!canReplace(id,target,queue.length))continue;
  for(const p of queue)grid[p]=target;used.set(id,used.get(id)-queue.length);used.set(target,(used.get(target)||0)+queue.length);
 }return grid;
}
// Merge close shades into coherent areas, even when the old structure mask
// marked their low-contrast boundaries. High-contrast and colored accents
// are guarded by lightness/chroma/hue, rather than blanket mask exclusion.
export function simplifyRegions(input,w,h,palette,level,inventory={},strategy='normal'){
 const strong=level==='strong',radius=strong?.008:.004,lightness=strong?.105:.075;
 const vectors=palette.colors.map(c=>colorVector(rgb(c.hex))),used=new Map();let grid=[...input];
 for(const id of grid)if(id>=0)used.set(id,(used.get(id)||0)+1);
 const close=(a,b)=>{const x=vectors[a],y=vectors[b],dl=x[0]-y[0],da=x[1]-y[1],db=x[2]-y[2];
  // Light neutral cloth and tinted light regions (e.g. skin) are different
  // materials, not disposable shades of the same surface. Both sides of this
  // boundary survive even if the tinted region occurs more often in the image.
  const lightMaterialBoundary=Math.min(x[0],y[0])>.78&&Math.min(x[3],y[3])<.018&&Math.max(x[3],y[3])>.022;
  const neutralFoldBoundary=Math.min(x[0],y[0])>.78&&Math.max(x[3],y[3])<.018&&Math.abs(dl)>.045;
  const lightNeutralTintBoundary=Math.min(x[0],y[0])>.78&&Math.min(x[3],y[3])<.004&&Math.max(x[3],y[3])>.008&&Math.max(x[3],y[3])<.018;
  const strongHueMatch=Math.min(x[3],y[3])<.025||(x[1]*y[1]+x[2]*y[2])/(x[3]*y[3])>=.94;
  return !lightMaterialBoundary&&!neutralFoldBoundary&&!lightNeutralTintBoundary&&strongHueMatch&&!(Math.min(x[3],y[3])<.015&&Math.max(x[3],y[3])>.03)&&Math.abs(dl)<=lightness&&Math.abs(x[3]-y[3])<=(strong?.035:.025)&&compatibleHue(x,y)&&dl*dl+2*(da*da+db*db)<=radius};
 const canReplace=(to,n)=>strategy!=='only'||(used.get(to)||0)+n<=(inventory[palette.colors[to].code]||0);
 const rank=[...used.keys()].sort((a,b)=>used.get(b)-used.get(a)),representatives=[];
 // Every shade compares against the original representative; no transitive
 // merge chain that could gradually drift a green area toward brown.
 for(const id of rank){let target=id,best=Infinity;for(const rep of representatives){if(!close(id,rep)||!canReplace(rep,used.get(id)))continue;const a=vectors[id],b=vectors[rep],d=(a[0]-b[0])**2+2*((a[1]-b[1])**2+(a[2]-b[2])**2);if(d<best){best=d;target=rep}}
  if(target===id){representatives.push(id);continue}const n=used.get(id);for(let p=0;p<grid.length;p++)if(grid[p]===id)grid[p]=target;used.set(target,used.get(target)+n);used.set(id,0);
 }
 const original=[...grid],seen=new Uint8Array(grid.length),maxArea=strong?20:8;
 for(let start=0;start<grid.length;start++){if(seen[start]||original[start]<0)continue;const id=original[start],queue=[start],neighbors=new Map();seen[start]=1;
  for(let n=0;n<queue.length;n++){const p=queue[n],x=p%w,y=Math.floor(p/w);for(const q of [x?p-1:-1,x<w-1?p+1:-1,y?p-w:-1,y<h-1?p+w:-1]){if(q<0||original[q]<0)continue;if(original[q]===id){if(!seen[q]){seen[q]=1;queue.push(q)}}else neighbors.set(original[q],(neighbors.get(original[q])||0)+1)}}
  if(queue.length>maxArea)continue;const targets=[...neighbors].filter(([target,hits])=>hits>=3&&close(id,target)&&canReplace(target,queue.length)).sort((a,b)=>b[1]-a[1]);if(!targets.length)continue;
  const target=targets[0][0];for(const p of queue)grid[p]=target;used.set(id,used.get(id)-queue.length);used.set(target,(used.get(target)||0)+queue.length);
 }return grid;
}
export function outlinedGrid(base,w,h,palette,mode='none',includeSpecial=false){
 if(mode==='none')return {grid:[...base],added:0,color:-1};if(!['black','white'].includes(mode))throw Error('描边类型不正确');
 const goal=mode==='black'?[0,0,0]:[255,255,255];let color=-1,best=Infinity;
 palette.colors.forEach((c,i)=>{if(c.special&&!includeSpecial)return;const d=distance(rgb(c.hex),goal);if(d<best){best=d;color=i}});if(color<0)throw Error('当前色卡没有可用描边色');
 const outside=new Uint8Array(base.length),queue=[];const add=p=>{if(!outside[p]&&base[p]<0){outside[p]=1;queue.push(p)}};
 for(let x=0;x<w;x++){add(x);add((h-1)*w+x)}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1)}
 for(let n=0;n<queue.length;n++){const p=queue[n],x=p%w,y=Math.floor(p/w);if(x)add(p-1);if(x<w-1)add(p+1);if(y)add(p-w);if(y<h-1)add(p+w)}
 const grid=[...base];let added=0;
 for(const p of queue){const x=p%w,y=Math.floor(p/w);let near=false;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&base[(y+dy)*w+x+dx]>=0)near=true;if(near){grid[p]=color;added++}}
 return {grid,added,color};
}
