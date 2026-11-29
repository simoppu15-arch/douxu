export const demoHex=['#ffffff','#f0ede5','#141b2d','#617089','#aebdcc','#d5e4ef','#ed425b','#ff8e9c','#ffcfdb','#97344e','#ff9e32','#ffd568','#fff1b4','#976245','#563d32','#dbb690','#77cb68','#269c6d','#146253','#c9e86e','#31b8d4','#1866bf','#92d3f7','#d0eaff','#8561cf','#bd9bea','#e2cdf5','#db6faa','#fbacda','#714f85','#b5b4a8','#78855b'];
export function demoPalettes(){return ['基础32色','柔和32色','鲜明32色'].map((series,i)=>({id:'demo-'+i,brand:'演示品牌'+String.fromCharCode(65+i),series,version:1,demo:true,colors:demoHex.map((hex,k)=>({code:'D'+String(k+1).padStart(2,'0'),name:'演示色 '+(k+1),hex:i===0?hex:adjustHex(hex,i===1?.83:1.13)}))}))}
function adjustHex(hex,s){let r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16),avg=(r+g+b)/3;return '#'+[r,g,b].map(v=>Math.round(Math.max(0,Math.min(255,avg+(v-avg)*s))).toString(16).padStart(2,'0')).join('')}
export function rgb(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]}
// Oklab conversion from Björn Ottosson's public-domain reference:
// https://bottosson.github.io/posts/oklab/ . Linearize sRGB before conversion.
const linearRGB=Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});
export function colorVector(rgb){
 const [r,g,b]=rgb.map(v=>linearRGB[Math.max(0,Math.min(255,Math.round(v)))]);
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 const a=1.9779984951*l-2.428592205*m+.4505937099*s,c=.0259040371*l+.7827717662*m-.808675766*s;
 return [.2104542553*l+.793617785*m-.0040720468*s,a,c,Math.hypot(a,c)];
}
export function perceptualDistance(a,b){
 const dl=a[0]-b[0],da=a[1]-b[1],db=a[2]-b[2];
 // Extra hue weighting fades near neutrals, where hue is not meaningful.
 const hueWeight=Math.max(0,Math.min(1,(a[3]-.015)/.02)),cos=b[3]>.015&&a[3]>.015?Math.max(-1,Math.min(1,(a[1]*b[1]+a[2]*b[2])/(a[3]*b[3]))):0;
 // Source-led hue protection prevents a colored garment becoming neutral or
 // another hue solely because its RGB values happen to be nearer.
 // Continuous extra protection avoids turning muted browns/olives into
 // saturated bead colors, without a hard threshold that creates color bands.
 const chromaWeight=3+9*Math.min(1,Math.max(0,(a[3]-.015)/.015))*Math.min(1,Math.max(0,(.10-a[3])/.025));
 return dl*dl+1.8*(da*da+db*db)+chromaWeight*(a[3]-b[3])**2+hueWeight*a[3]*a[3]*(8*(1-cos)+40*Math.max(0,.9-cos));
}
export function compatibleHue(a,b){return Math.min(a[3],b[3])<.025||(a[1]*b[1]+a[2]*b[2])/(a[3]*b[3])>=.82;}
function hueProtectedPool(a,pool){
 const direction=c=>(Math.abs(a[1])<.008||a[1]*c.lab[1]>0)&&(Math.abs(a[2])<.008||a[2]*c.lab[2]>0);
 const compatible=a[3]>=.045?pool.filter(c=>c.lab[3]>=a[3]*.45&&direction(c)):[];
 const sameHue=compatible.filter(c=>(a[1]*c.lab[1]+a[2]*c.lab[2])/(a[3]*c.lab[3])>=.94);
 const wider=compatible.filter(c=>(a[1]*c.lab[1]+a[2]*c.lab[2])/(a[3]*c.lab[3])>=.82);
 return sameHue.length?sameHue:wider.length?wider:pool;
}
export function paletteMapping(source,target,includeSpecial=false){
 const candidates=target.colors.map((c,i)=>({i,lab:colorVector(rgb(c.hex)),special:c.special})).filter(c=>includeSpecial||!c.special);
 if(!candidates.length)throw Error('当前品牌没有可用颜色');
 return source.colors.map(c=>{const a=colorVector(rgb(c.hex)),pool=hueProtectedPool(a,candidates);let best=pool[0],score=Infinity;for(const x of pool){const d=perceptualDistance(a,x.lab);if(d<score){best=x;score=d}}return best.i});
}
function hueFamily(v){return v[3]<.025?'neutral':Math.floor(((Math.atan2(v[2],v[1])+2*Math.PI)%(2*Math.PI))/(Math.PI/4));}
export function quantize(data,w,h,palette,maxColors=32,inventory={},strategy='normal',includeSpecial=false,structure=null){
 const colors=palette.colors.map((c,i)=>({...c,rgb:rgb(c.hex),lab:colorVector(rgb(c.hex)),i})).filter(c=>includeSpecial||!c.special); let candidates=strategy==='only'?colors.filter(c=>(inventory[c.code]||0)>0):colors;
 maxColors=maxColors==='unlimited'?colors.length:Math.max(2,Math.min(colors.length,Math.floor(Number(maxColors)||32)));
 const distance=(a,c)=>perceptualDistance(a,c.lab)*(strategy==='prefer'&&(inventory[c.code]||0)>0?.65:1);
 if(!candidates.length)throw Error('这个品牌还没有可用库存，请录入数量或选择普通配色。');
 const pixels=[],freq=new Map(),firstCache=new Map();
 const nearest=(a,pool)=>{
  // Small saturated accents need an available same-hue bead, not a low-chroma
  // brown/gray chosen only because its lightness is closer. Still obey stock/cap.
  const usable=hueProtectedPool(a,pool);let best=usable[0],score=Infinity;for(const c of usable){const d=distance(a,c);if(d<score){best=c;score=d}}return best;
 };
 const vectors=new Map();
 for(let p=0;p<w*h;p++){if(data[p*4+3]<100)continue;const value=[data[p*4],data[p*4+1],data[p*4+2]],key=(value[0]<<16)|(value[1]<<8)|value[2];let a=vectors.get(key);if(!a){a=colorVector(value);vectors.set(key,a)}let best=firstCache.get(key);if(!best){best=nearest(a,candidates);firstCache.set(key,best)}pixels.push({p,a,key,best});freq.set(best.i,(freq.get(best.i)||0)+1)}
 if(!pixels.length)throw Error('图片没有可见内容，请恢复前景或更换图片。');
 const importance=new Map();if(structure)for(const pixel of pixels)if(structure[pixel.p])importance.set(pixel.best.i,(importance.get(pixel.best.i)||0)+1);
 const score=c=>(freq.get(c.i)||0)+Math.min((importance.get(c.i)||0)*12,(freq.get(c.i)||0)*12);
 let selected=[...candidates].sort((a,b)=>score(b)-score(a)).slice(0,Math.max(2,maxColors));
 // Frequency alone can discard a whole garment's color family. Reserve a
 // representative of significant families, still obeying the customer's cap.
 const families=new Map();for(const c of candidates){const count=freq.get(c.i)||0;if(!count)continue;const family=hueFamily(c.lab),entry=families.get(family)||{count:0,best:c};entry.count+=count;if(score(c)>score(entry.best))entry.best=c;families.set(family,entry)}
 const representatives=[...families.values()].filter(f=>f.count>=Math.max(2,pixels.length*.01)).sort((a,b)=>b.count-a.count).slice(0,maxColors).map(f=>f.best);
 if(selected.length<candidates.length){const ids=new Set(representatives.map(c=>c.i));selected=[...representatives,...candidates.filter(c=>!ids.has(c.i)).sort((a,b)=>score(b)-score(a))].slice(0,maxColors)}
 if(strategy==='only') {let capacity=selected.reduce((s,c)=>s+(inventory[c.code]||0),0);if(capacity<pixels.length){selected=candidates;if(selected.length>maxColors)throw Error('所选颜色数的库存不足，请提高颜色上限或选择“优先库存”。');if(selected.reduce((s,c)=>s+(inventory[c.code]||0),0)<pixels.length)throw Error('库存总颗数不足，无法仅靠库存完成。请增加库存或选择“优先库存”。')}}
 let grid=Array(w*h).fill(-1),remaining={...inventory};
 if(strategy==='only'){for(const pixel of pixels){let first=Infinity,second=Infinity;for(const c of selected){let d=perceptualDistance(pixel.a,c.lab);if(d<first){second=first;first=d}else if(d<second)second=d}pixel.regret=Number.isFinite(second)?second-first:0}pixels.sort((a,b)=>b.regret-a.regret)}
 const selectedIds=new Set(selected.map(c=>c.i)),secondCache=new Map();
 for(const pixel of pixels){const {p,a,key}=pixel;let usable=strategy==='only'?selected.filter(c=>remaining[c.code]>0):selected;if(!usable.length)throw Error('可用库存不足，请调整颜色上限。');let best=strategy==='only'?nearest(a,usable):secondCache.get(key);if(!best){best=selectedIds.has(pixel.best.i)?pixel.best:nearest(a,usable);secondCache.set(key,best)}grid[p]=best.i;if(strategy==='only')remaining[best.code]--}
 return grid;
}
export function counts(grid,palette){let out=new Map();for(let i of grid)if(i>=0)out.set(i,(out.get(i)||0)+1);return [...out].map(([i,count])=>({i,...palette.colors[i],count})).sort((a,b)=>b.count-a.count)}
export function makeTemplates(){
 const palette=demoPalettes()[0],w=29,h=29;
 const create=(id,name,category,paint)=>{let grid=Array(w*h).fill(-1);const put=(x,y,c)=>{if(x>=0&&y>=0&&x<w&&y<h)grid[y*w+x]=c};paint(put);return {id,name,category,license:'MIT License · 豆序原创几何示例',author:'豆序工作台',free:true,w,h,grid,palette}};
 return [create('heart','像素心意','小挂件',put=>{for(let y=5;y<24;y++)for(let x=3;x<26;x++){let dx=(x-14)/10,dy=(14-y)/9;let v=(dx*dx+dy*dy-1)**3-dx*dx*dy**3;if(v<0)put(x,y,6)}for(let y=8;y<11;y++)for(let x=7;x<10;x++)put(x,y,8)}),create('diamond','蓝色晶石','几何',put=>{for(let y=4;y<25;y++)for(let x=3;x<26;x++)if(Math.abs(x-14)+Math.abs(y-14)<=11)put(x,y,x<14?20:21);for(let i=0;i<8;i++)put(10+i,7+i,23)}),create('flower','四瓣花','花草',put=>{for(let y=3;y<26;y++)for(let x=3;x<26;x++){if([[10,10],[18,10],[10,18],[18,18]].some(([cx,cy])=>(x-cx)**2+(y-cy)**2<=22))put(x,y,27);if((x-14)**2+(y-14)**2<=10)put(x,y,11)}}),create('checker','棋盘小垫','几何',put=>{for(let y=4;y<25;y++)for(let x=4;x<25;x++)put(x,y,(Math.floor((x-4)/3)+Math.floor((y-4)/3))%2?2:0)}),create('rainbow','彩虹弧线','小挂件',put=>{for(let y=4;y<25;y++)for(let x=2;x<27;x++){let d=Math.sqrt((x-14)**2+(y-20)**2);if(y<=20&&d>=5&&d<=12)put(x,y,[6,10,11,16,20,24][Math.min(5,Math.floor((12-d)/1.2))])}}),create('leaf','一片绿叶','花草',put=>{for(let y=5;y<25;y++)for(let x=5;x<25;x++){let a=(x+y-28)/11,b=(x-y)/5;if(a*a+b*b<1)put(x,y,16);if(Math.abs(x-y)<1&&x>6&&x<24)put(x,y,18)}})];
}
export function drawGrid(canvas,project,{cell=16,labels=false,highlight=-2,done=[],lines=true}={}){
 if(!project.grid&&project.preview){canvas.width=canvas.height=240;const img=new Image();img.onload=()=>canvas.getContext('2d').drawImage(img,0,0,240,240);img.src=project.preview;return}
 const {w,h,grid,palette}=project;canvas.width=w*cell;canvas.height=h*cell;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';if(!(cell===1&&!lines))ctx.fillRect(0,0,canvas.width,canvas.height);const completed=new Set(done);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=grid[y*w+x];if(i<0)continue;ctx.globalAlpha=completed.has(y)? .24:highlight>=0&&i!==highlight?.16:1;ctx.fillStyle=palette.colors[i]?.hex||'#fff';ctx.fillRect(x*cell,y*cell,cell,cell);if(labels&&cell>=12){const [r,g,b]=rgb(ctx.fillStyle);ctx.fillStyle=r*.299+g*.587+b*.114<135?'white':'#17233b';ctx.font=`600 ${Math.max(8,cell*.42)}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(palette.colors[i].code,x*cell+cell/2,y*cell+cell/2,cell-2)}}
 ctx.globalAlpha=1;if(lines){for(let pass=0;pass<2;pass++){for(let major=0;major<3;major++){ctx.strokeStyle=pass?'#34405488':'#ffffff88';ctx.lineWidth=(major===2?2:major===1?1.2:.65)+(pass?0:.8);ctx.beginPath();for(let x=0;x<=w;x++){if((x%10===0?2:x%5===0?1:0)!==major)continue;ctx.moveTo(x*cell,0);ctx.lineTo(x*cell,h*cell)}for(let y=0;y<=h;y++){if((y%10===0?2:y%5===0?1:0)!==major)continue;ctx.moveTo(0,y*cell);ctx.lineTo(w*cell,y*cell)}ctx.stroke()}}}
}
