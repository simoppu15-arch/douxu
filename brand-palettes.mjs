import fs from 'node:fs';
const root=new URL('./palettes/',import.meta.url);
const definitions=[
 ['mard-221-alfonse-doudou','MARD','221色 · 社区参考'],
 ['mard-291-github','MARD','291色扩展 · 社区参考'],
 ['coco-291','COCO','291色 · 社区参考'],
 ['manman-278','漫漫','278色 · 社区参考'],
 ['panpan-289','盼盼','285色 · 已排除未知色号'],
 ['mixiaowo-290','咪小窝','286色 · 已排除未知色号'],
 ['artkal-c-197-official','优肯 / Artkal','C系列197色 · 官方资料整理'],
 ['artkal-m-221-official','优肯 / Artkal','M系列221色 · 官方资料整理']
];
export function brandPalettes(){return definitions.map(([folder,brand,series],order)=>{
 const raw=JSON.parse(fs.readFileSync(new URL(folder+'/colors.json',root),'utf8'));
 const colors=raw.colors.filter(c=>!c.unidentified&&!c.code.startsWith('UNKNOWN-')&&/^#[\da-f]{6}([\da-f]{2})?$/i.test(c.hex)).map(c=>{
  const special=!!c.transparency||c.hex.length===9||(/^artkal-c/.test(folder)&&c.group!=='C')||(/^mard-291/.test(folder)&&['Q','R','T','Y','ZG'].includes(c.group))||(/^mard/.test(folder)&&c.code==='H1');
  return {code:c.code,name:c.code+(special?' · 特殊材质参考':''),hex:c.hex.slice(0,7),special,group:c.group,sourceQuality:raw.sources?.find(s=>s.id===c.source)?.quality||'community_reference'};
 });
 if(new Set(colors.map(c=>c.code)).size!==colors.length||colors.length<2)throw Error('品牌色卡校验失败：'+folder);
 return {id:'reference-'+folder,brand,series,version:raw.generated_at,demo:false,reference:true,order,colors,excluded:raw.colors.length-colors.length,sourceUrl:'https://github.com/HansBug/pindou-color-data/tree/main/'+folder,sourceDate:raw.generated_at,notice:'参考RGB并非实物测色；特殊材质默认不参与自动配色。采购时核对品牌、系列、色号及实物。不同版本RGB可能有差异。'};
})}
