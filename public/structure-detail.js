const luminance=(data,p)=>data[p]*.299+data[p+1]*.587+data[p+2]*.114;
// Detect supported, continuous contrast boundaries, not semantic faces or clothing.
export function structureMask(data,w,h){
 const mask=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const p=y*w+x,i=p*4;if(data[i+3]<100)continue;
  const lum=luminance(data,i);let support=0,contrast=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dy||x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;
   const q=((y+dy)*w+x+dx)*4;if(data[q+3]<100)continue;
   const difference=Math.abs(lum-luminance(data,q));
   if(difference<5)support++;contrast=Math.max(contrast,difference);
  }
  if(support>=2&&contrast>=(lum<110?6:18))mask[p]=1;
 }return mask;
}
export function liftNeutralShadows(data,amount=0){
 if(!amount)return data;
 const out=new Uint8ClampedArray(data),strength=Math.max(0,Math.min(20,Number(amount)||0));
 for(let p=0;p<data.length;p+=4){
  if(data[p+3]<100)continue;
  const r=data[p],g=data[p+1],b=data[p+2],lum=luminance(data,p);
  // Restrict to low-chroma dark colors; preserve pure black, skin and bright pixels.
  if(lum<=3||lum>=110||Math.max(r,g,b)-Math.min(r,g,b)>24)continue;
  const lift=strength*Math.sin(Math.PI*lum/110);
  out[p]=r+lift;out[p+1]=g+lift;out[p+2]=b+lift;
 }return out;
}
