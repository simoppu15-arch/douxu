import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
const mm=72/25.4;
export async function printPdf(project,options){
 const number=(key,min,max,fallback)=>{const n=Number(options[key]??fallback);if(!Number.isFinite(n)||n<min||n>max)throw Object.assign(Error('打印参数不正确：'+key),{status:400});return n};
 const px=number('pitchX',1,6,project.settings?.boardBase===29?5:2.6),py=number('pitchY',1,6,px),sx=number('scaleX',80,120,100)/100,sy=number('scaleY',80,120,100)/100;
 if(!['calibration','pad'].includes(options.mode))throw Object.assign(Error('打印模式不正确'),{status:400});
 if(options.mode==='pad'&&options.confirmed!=='1')throw Object.assign(Error('请先用实物底板核对打印校准'),{status:400});
 const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica),pageSize=[210*mm,297*mm];
 if(options.mode==='calibration'){
  const p=doc.addPage(pageSize);p.drawText('Douxu - print at Actual Size / 100%',{x:15*mm,y:275*mm,size:14,font});
  p.drawText(`Pitch X: ${px} mm   Y: ${py} mm`,{x:15*mm,y:265*mm,size:11,font});
  for(let i=0;i<=20;i++){const x=(20+i*px*sx)*mm,y=(180+i*py*sy)*mm;p.drawLine({start:{x,y:180*mm},end:{x,y:180*mm+3*mm},thickness:.6});p.drawLine({start:{x:20*mm,y},end:{x:23*mm,y},thickness:.6})}
  p.drawLine({start:{x:20*mm,y:150*mm},end:{x:(20+100*sx)*mm,y:150*mm},thickness:1});p.drawText('100 mm X verification line',{x:20*mm,y:143*mm,size:10,font});
  p.drawLine({start:{x:150*mm,y:35*mm},end:{x:150*mm,y:(35+100*sy)*mm},thickness:1});p.drawText('100 mm Y',{x:155*mm,y:80*mm,size:10,font});
 }else{
  const dx=px*sx*mm,dy=py*sy*mm,nx=Math.floor(190*mm/dx),ny=Math.floor(277*mm/dy),cols=Math.ceil(project.w/nx),rows=Math.ceil(project.h/ny);
  for(let by=0;by<rows;by++)for(let bx=0;bx<cols;bx++){
   const p=doc.addPage(pageSize),cw=Math.min(nx,project.w-bx*nx),ch=Math.min(ny,project.h-by*ny),left=10*mm,top=287*mm;
   for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=project.grid[(by*ny+y)*project.w+bx*nx+x];if(i<0)continue;const c=project.palette.colors[i],r=parseInt(c.hex.slice(1,3),16)/255,g=parseInt(c.hex.slice(3,5),16)/255,b=parseInt(c.hex.slice(5,7),16)/255;p.drawRectangle({x:left+x*dx,y:top-(y+1)*dy,width:dx,height:dy,color:rgb(r,g,b)});if(options.codes==='1'){const code=String(c.code).replace(/[^\x20-\x7e]/g,'?'),size=Math.min(7,dx*.7/(Math.max(1,code.length)*.6));p.drawText(code,{x:left+x*dx+(dx-font.widthOfTextAtSize(code,size))/2,y:top-(y+.65)*dy,size,font,color:r*.299+g*.587+b*.114<.5?rgb(1,1,1):rgb(0,0,0)})}}
   for(let x=0;x<=cw;x++)p.drawLine({start:{x:left+x*dx,y:top},end:{x:left+x*dx,y:top-ch*dy},thickness:.25,color:rgb(.35,.35,.35)});
   for(let y=0;y<=ch;y++)p.drawLine({start:{x:left,y:top-y*dy},end:{x:left+cw*dx,y:top-y*dy},thickness:.25,color:rgb(.35,.35,.35)});
   for(const x of [left,left+cw*dx])for(const y of [top,top-ch*dy]){p.drawLine({start:{x:x-3*mm,y},end:{x:x+3*mm,y},thickness:.5});p.drawLine({start:{x,y:y-3*mm},end:{x,y:y+3*mm},thickness:.5})}
  }
 }
 return Buffer.from(await doc.save());
}
