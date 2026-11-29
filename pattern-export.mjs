import {counts,rgb} from './public/core.js';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function patternSvg(p,{cell=40,overlay=false}={}){
 const margin=48,gw=p.w*cell,gh=p.h*cell,w=Math.max(640,gw+margin*2),materials=counts(p.grid,p.palette),footer=110+Math.ceil(materials.length/4)*32,h=gh+margin*2+footer;
 const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${overlay?'':'<rect width="100%" height="100%" fill="white"/>'}<g transform="translate(${margin} ${margin})">`];
 if(!overlay)for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const c=p.palette.colors[p.grid[y*p.w+x]];if(c)parts.push(`<rect x="${x*cell}" y="${y*cell}" width="${cell}" height="${cell}" fill="${c.hex}"/>`)}
 // Two contrasting strokes keep the grid visible on both dark and light beads, including empty cells.
 for(let pass=0;pass<2;pass++)for(let direction=0;direction<2;direction++){const n=direction?p.h:p.w,len=direction?gw:gh;for(let i=0;i<=n;i++){const major=i%10===0,medium=i%5===0,a=i*cell;parts.push(`<path d="${direction?`M0 ${a}H${len}`:`M${a} 0V${len}`}" fill="none" stroke="${pass?'#344054':'#ffffff'}" stroke-opacity="${pass?(major?.95:medium?.8:.65):.65}" stroke-width="${(major?2.5:medium?1.7:1.2)+(pass?0:1)}"/>`)}}
 const board=[29,50,52].includes(p.settings?.boardBase)?p.settings.boardBase:29;
 for(let x=board;x<p.w;x+=board)parts.push(`<path d="M${x*cell} 0V${gh}" stroke="#155eef" stroke-width="3"/>`);
 for(let y=board;y<p.h;y+=board)parts.push(`<path d="M0 ${y*cell}H${gw}" stroke="#155eef" stroke-width="3"/>`);
 const font=Math.max(10,Math.min(18,cell*.48));parts.push(`<g font-family="Arial, sans-serif" font-weight="600" font-size="${font}" text-anchor="middle" dominant-baseline="central">`);
 if(!overlay)for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const c=p.palette.colors[p.grid[y*p.w+x]];if(!c)continue;const [r,g,b]=rgb(c.hex),dark=r*.299+g*.587+b*.114<145;const fitted=Math.min(font,cell*.88/(c.code.length*.65));parts.push(`<text x="${(x+.5)*cell}" y="${(y+.5)*cell}" font-size="${fitted}" fill="${dark?'#ffffff':'#101828'}"${c.code.length>3?` textLength="${cell*.78}" lengthAdjust="spacingAndGlyphs"`:''}>${escape(c.code)}</text>`)}
 parts.push('</g></g><g font-family="Arial, sans-serif" font-size="12" text-anchor="middle" fill="#344054">');
 for(let x=0;x<p.w;x++)if(p.w<=104||(x+1)%5===0||x===0)parts.push(`<text x="${margin+(x+.5)*cell}" y="${margin-12}">${x+1}</text>`);
 for(let y=0;y<p.h;y++)if(p.h<=104||(y+1)%5===0||y===0)parts.push(`<text x="${margin-18}" y="${margin+(y+.6)*cell}">${y+1}</text>`);
 parts.push(`</g><g font-family="sans-serif" font-size="16" fill="#17233b"><text x="${margin}" y="${gh+margin+38}">${escape(p.name)} · ${p.w}×${p.h}格 · ${escape(p.palette.brand)}</text><text x="${margin}" y="${gh+margin+68}">每格一颗豆；5/10格为数格辅助线；蓝线为${board}格板界。非1:1垫板图。</text>`);
 materials.forEach((c,i)=>{const x=margin+i%4*(w-2*margin)/4,y=gh+margin+100+Math.floor(i/4)*32;parts.push(`<rect x="${x}" y="${y-14}" width="18" height="18" fill="${c.hex}" stroke="#667085"/><text x="${x+24}" y="${y}">${escape(c.code)}: ${c.count}</text>`)});parts.push('</g>');
 parts.push('</svg>');return parts.join('');
}
