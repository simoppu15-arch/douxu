import {counts,rgb} from './public/core.js';
import {patternSvg} from './pattern-export.mjs';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
// Render each used color/code once; copying the tile avoids thousands of font layouts.
// Serialize raster jobs: two large downloads must not allocate full images together.
let renderQueue=Promise.resolve();
export function fastPng(sharp,p){
 const task=renderQueue.then(()=>renderPng(sharp,p));
 renderQueue=task.catch(()=>{});
 return task;
}
export function pngCellSize(p){
 return Math.min(96,Math.floor(8192/Math.max(p.w,p.h)));
}
async function renderPng(sharp,p){
 const cell=pngCellSize(p);
 const used=[...new Set(p.grid.filter(i=>i>=0))],atlasWidth=Math.max(1,used.length)*cell;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${atlasWidth}" height="${cell}">${used.map((id,i)=>{const c=p.palette.colors[id],a=rgb(c.hex),font=cell*.45,size=Math.min(font,cell*.88/(c.code.length*.65));return `<rect x="${i*cell}" width="${cell}" height="${cell}" fill="${c.hex}"/><text x="${(i+.5)*cell}" y="${cell*.5}" text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-weight="600" font-size="${size}" fill="${a[0]*.299+a[1]*.587+a[2]*.114<145?'white':'#101828'}"${c.code.length>3?` textLength="${cell*.78}" lengthAdjust="spacingAndGlyphs"`:''}>${escape(c.code)}</text>`}).join('')}</svg>`;
 const atlas=await sharp(Buffer.from(svg)).flatten({background:'#ffffff'}).removeAlpha().raw().toBuffer();
 const width=Math.max(640,p.w*cell+96),height=p.h*cell+206+Math.ceil(counts(p.grid,p.palette).length/4)*32;
 const pixels=Buffer.alloc(width*height*3,255),indices=new Map(used.map((id,i)=>[id,i]));
 for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const i=indices.get(p.grid[y*p.w+x]);if(i===undefined)continue;for(let row=0;row<cell;row++){const source=(row*atlasWidth+i*cell)*3,dest=((48+y*cell+row)*width+48+x*cell)*3;atlas.copy(pixels,dest,source,source+cell*3)}}
 return sharp(pixels,{raw:{width,height,channels:3}}).composite([{input:Buffer.from(patternSvg(p,{cell,overlay:true}))}]).png({compressionLevel:6,adaptiveFiltering:true}).toBuffer();
}
