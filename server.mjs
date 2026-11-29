import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import sharp from 'sharp';
import {demoPalettes,makeTemplates,counts,quantize} from './public/core.js';
import {sampleCells} from './public/sampling.js';
import {smoothColors,cleanGrid} from './public/pattern-effects.js';
import {structureMask,liftNeutralShadows} from './public/structure-detail.js';
import {brandPalettes} from './brand-palettes.mjs';
import {patternSvg} from './pattern-export.mjs';
import {fastPng} from './fast-export.mjs';
import {printPdf} from './print-pdf.mjs';
import {removeBackground,removalConfig} from './background.mjs';

export const ROOT=path.dirname(fileURLToPath(import.meta.url));
const VERSION=JSON.parse(fs.readFileSync(path.join(ROOT,'package.json'),'utf8')).version;
export const DATA=path.resolve(process.env.DOUXU_DATA_DIR||path.join(ROOT,'data'));
const FILES=path.join(DATA,'files');fs.mkdirSync(FILES,{recursive:true});
const db=new DatabaseSync(path.join(DATA,'workspace.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,body TEXT NOT NULL,revision INTEGER NOT NULL,updated INTEGER NOT NULL,share TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS inventory(palette_id TEXT PRIMARY KEY,body TEXT NOT NULL,revision INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS favorites(id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS palettes(id TEXT PRIMARY KEY,body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS templates(id TEXT PRIMARY KEY,body TEXT NOT NULL);`);
const get=(q,...args)=>db.prepare(q).get(...args),all=(q,...args)=>db.prepare(q).all(...args),run=(q,...args)=>db.prepare(q).run(...args),id=()=>crypto.randomUUID();
for(const p of [...brandPalettes(),...demoPalettes()])run('INSERT OR IGNORE INTO palettes VALUES(?,?)',p.id,JSON.stringify(p));
for(const t of makeTemplates())run('INSERT OR IGNORE INTO templates VALUES(?,?)',t.id,JSON.stringify(t));
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
function json(res,data,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
async function body(req,limit=16*1024*1024){let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>limit)fail(413,'请求文件过大');chunks.push(c)}const value=Buffer.concat(chunks);if(req.headers['content-type']?.includes('application/json')){try{return JSON.parse(value.toString('utf8'))}catch{fail(400,'JSON格式不正确')}}return value}
function palette(id){if(typeof id!=='string')fail(400,'请选择色卡');const p=get('SELECT body FROM palettes WHERE id=?',id);if(!p)fail(400,'色卡不存在');return JSON.parse(p.body)}
function validated(p){
 if(!p||typeof p!=='object')fail(400,'作品数据不正确');
 if(!Number.isInteger(p.w)||!Number.isInteger(p.h)||Math.min(p.w,p.h)<5||Math.max(p.w,p.h)>256)fail(400,'图纸长宽应为5～256格');
 let pal;const embedded=p.palette,stored=typeof embedded?.id==='string'?get('SELECT body FROM palettes WHERE id=?',embedded.id):null;
 if(stored)pal=JSON.parse(stored.body);
 if(Array.isArray(embedded?.colors)&&(!pal||JSON.stringify(embedded.colors.map(c=>[c.code,c.hex]))!==JSON.stringify(pal.colors.map(c=>[c.code,c.hex])))){
  if(embedded.colors.length<2||embedded.colors.length>1024||embedded.colors.some(c=>!c||typeof c.code!=='string'||!c.code||c.code.length>40||!/^#[0-9a-f]{6}$/i.test(c.hex))||new Set(embedded.colors.map(c=>c.code)).size!==embedded.colors.length)fail(400,'作品内嵌色卡无效');
  const colors=embedded.colors.map(c=>({code:c.code,hex:c.hex,special:!!c.special}));
  const key='import-'+crypto.createHash('sha256').update(JSON.stringify(colors)).digest('hex').slice(0,24);
  pal={id:key,brand:String(embedded.brand||'导入色卡').slice(0,80),series:String(embedded.series||'本地导入').slice(0,80),colors,notice:'作品自带色卡；请核对实物色号'};
 }
 if(!pal)fail(400,'作品缺少色卡');if(!Array.isArray(p.grid)||p.grid.length!==p.w*p.h||p.grid.some(i=>!Number.isInteger(i)||i< -1||i>=pal.colors.length))fail(400,'图纸格子数据不正确');
 run('INSERT OR IGNORE INTO palettes VALUES(?,?)',pal.id,JSON.stringify(pal));
 return {name:String(p.name||'我的作品').slice(0,80),w:p.w,h:p.h,grid:p.grid,palette:pal,settings:p.settings&&typeof p.settings==='object'&&!Array.isArray(p.settings)?p.settings:{},source:typeof p.source==='string'&&get('SELECT id FROM assets WHERE id=?',p.source)?p.source:'',progress:[]};
}
function record(row){return {...JSON.parse(row.body),id:row.id,revision:row.revision,updated:row.updated,share:row.share}}
function project(key){const row=get('SELECT * FROM projects WHERE id=?',key);if(!row)fail(404,'作品不存在');return record(row)}
function save(p,key){const value=validated(p),old=key?project(key):null;if(old&&p.revision!==old.revision)fail(409,'作品已在其他窗口修改，请重新打开');key??=id();run('INSERT INTO projects VALUES(?,?,1,?,NULL) ON CONFLICT(id) DO UPDATE SET body=excluded.body,revision=projects.revision+1,updated=excluded.updated',key,JSON.stringify(value),Date.now());return project(key)}
async function upload(bytes){if(!Buffer.isBuffer(bytes))fail(400,'请以图片二进制上传');let png;try{png=await sharp(bytes,{limitInputPixels:24000000}).rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).png().toBuffer()}catch{fail(400,'图片无法读取或超过2400万像素')}const key=id();await fs.promises.writeFile(path.join(FILES,key+'.png'),png);run('INSERT INTO assets VALUES(?,?)',key,Date.now());return {id:key,url:'/api/assets/'+key}}
function asset(key){if(typeof key!=='string'||!get('SELECT id FROM assets WHERE id=?',key))fail(404,'图片不存在');return path.join(FILES,key+'.png')}
const jobs=new Map();let processing=false;const queue=[];
async function processNext(){if(processing||!queue.length)return;processing=true;const j=queue.shift();j.state='running';try{
 const bytes=await fs.promises.readFile(asset(j.assetId));let result;
 if(j.action==='remove')result=await removeBackground(bytes,{root:ROOT,dataDir:DATA});
 else{const s=sharp(bytes);result=await (j.preset==='cartoon'?s.median(3).modulate({saturation:1.1}):j.preset==='portrait'?s.modulate({brightness:1.04,saturation:1.05}):s.sharpen()).png().toBuffer()}
 j.result=(await upload(result)).id;j.state='done';
 }catch(e){j.error=e.message;j.state='failed'}finally{processing=false;setImmediate(processNext)}}
const previews=new Map();async function preview(t){if(previews.has(t.id))return previews.get(t.id);const rgba=Buffer.alloc(t.w*t.h*4);t.grid.forEach((i,p)=>{if(i>=0){const hex=t.palette.colors[i].hex;rgba.set([parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),255],p*4)}});const url='data:image/png;base64,'+(await sharp(rgba,{raw:{width:t.w,height:t.h,channels:4}}).resize(240,240,{kernel:'nearest'}).png().toBuffer()).toString('base64');previews.set(t.id,url);return url}
function sendFile(res,bytes,type,name){res.writeHead(200,{'Content-Type':type,'Content-Length':bytes.length,'Cache-Control':'no-store',...(name?{'Content-Disposition':`attachment; filename="${name}"`}:{})});res.end(bytes)}
async function agentGenerate(b){
 const w=b.w??52,h=b.h??52;if(!Number.isInteger(w)||!Number.isInteger(h)||Math.min(w,h)<5||Math.max(w,h)>256)fail(400,'图纸长宽应为5～256格');
 const pal=palette(b.paletteId||brandPalettes()[0].id),level=b.cleanup||'standard';if(!['none','mild','standard','strong'].includes(level))fail(400,'清理模式不正确');
 const pixels=await sharp(asset(b.assetId)).resize(w*4,h*4,{fit:'contain',background:'#00000000'}).ensureAlpha().raw().toBuffer();
 let sampled=sampleCells(pixels,w,h,{scale:4,outline:level!=='none',structure:true,cleanup:level});sampled=liftNeutralShadows(sampled,0);const mask=structureMask(sampled,w,h);
 const inv=JSON.parse(get('SELECT body FROM inventory WHERE palette_id=?',pal.id)?.body||'{}'),strategy=b.strategy||'normal';if(!['normal','prefer','only'].includes(strategy))fail(400,'材料策略不正确');
 const cap=b.maxColors??32;if(cap!=='unlimited'&&(!Number.isInteger(cap)||cap<2||cap>pal.colors.length))fail(400,'颜色上限须为2至色卡总色数的整数，或unlimited');
 const grid=cleanGrid(quantize(smoothColors(sampled,w,h,level,mask),w,h,pal,cap,inv,strategy,false,mask),w,h,pal,level,inv,strategy,mask);
 return save({name:b.name||'Agent作品',w,h,grid,palette:pal,source:b.assetId,settings:{maxColors:cap,cleanup:level,strategy,boardBase:b.boardBase||52}});
}

async function handle(req,res,url){const r=url.pathname,m=req.method;
 if(r==='/api/health')return json(res,{ok:true,mode:'local-open-source',version:VERSION});
 if(r==='/api/config'&&m==='GET')return json(res,{dataDirectory:DATA,removalBackend:removalConfig(ROOT).backend,portable:process.env.DOUXU_PORTABLE==='1'});
 if(r==='/api/shutdown'&&m==='POST'&&process.env.DOUXU_PORTABLE==='1'){json(res,{ok:true});setImmediate(()=>server.emit('portable-stop'));return}
 if(r==='/api/agent/capabilities'&&m==='GET')return json(res,{version:1,operations:{upload:'POST /api/assets (image bytes)',generate:'POST /api/agent/generate (assetId,w,h,paletteId,maxColors)',projects:'GET /api/projects',backgroundRemoval:'POST /api/jobs (assetId,action:remove,preset:original)',job:'GET /api/jobs/:id',export:'GET /api/projects/:id/export?format=png|svg|csv|json|pdf'},network:'loopback only; no shell execution'});
 if(r==='/api/catalog'&&m==='GET'){const ps=all('SELECT body FROM palettes').map(x=>JSON.parse(x.body)),ts=all('SELECT body FROM templates').map(x=>JSON.parse(x.body));const preferred=url.searchParams.get('palette')||ps[0].id;return json(res,{palettes:ps.map(p=>({...p,...(url.searchParams.get('lite')==='1'&&p.id!==preferred?{colors:[]}:{}),assetVersion:'local'})),templates:await Promise.all(ts.map(async t=>{const {grid,palette,...meta}=t;return {...meta,preview:await preview(t)}}))})}
 if(r.startsWith('/api/palettes/')&&m==='GET')return json(res,{palette:palette(decodeURIComponent(r.slice(14)))});
 if(r==='/api/palettes'&&m==='POST'){const b=await body(req);if(!Array.isArray(b.colors)||b.colors.length<2||b.colors.length>1024||b.colors.some(c=>typeof c.code!=='string'||!c.code||c.code.length>40||!/^#[0-9a-f]{6}$/i.test(c.hex)))fail(400,'色卡需要2～1024个有效色号与#RRGGBB颜色');if(new Set(b.colors.map(c=>c.code)).size!==b.colors.length)fail(400,'色号不能重复');const key='custom-'+id(),p={id:key,brand:String(b.brand||'自定义色卡').slice(0,80),series:String(b.series||'本地导入').slice(0,80),colors:b.colors.map(c=>({code:c.code,hex:c.hex,special:!!c.special})),notice:'用户自行导入；请自行核对实物和授权'};run('INSERT INTO palettes VALUES(?,?)',key,JSON.stringify(p));return json(res,{palette:p},201)}
 if(r.startsWith('/api/templates/')&&m==='GET'){const t=get('SELECT body FROM templates WHERE id=?',r.split('/').pop());if(!t)fail(404,'模板不存在');return json(res,{template:JSON.parse(t.body)})}
 if(r==='/api/favorites'){if(m==='GET')return json(res,{ids:all('SELECT id FROM favorites').map(x=>x.id)});if(m==='POST'){const b=await body(req,8192);if(!get('SELECT id FROM templates WHERE id=?',b.id))fail(404,'模板不存在');if(b.enable)run('INSERT OR IGNORE INTO favorites VALUES(?)',b.id);else run('DELETE FROM favorites WHERE id=?',b.id);return json(res,{ok:true})}}
 if(r==='/api/projects'&&m==='GET')return json(res,{projects:all('SELECT * FROM projects ORDER BY updated DESC').map(record)});
 if(r==='/api/projects'&&m==='POST')return json(res,{project:save(await body(req))},201);
 if(r==='/api/agent/generate'&&m==='POST')return json(res,{project:await agentGenerate(await body(req))},201);
 if(r.startsWith('/api/share/')&&m==='GET'){const row=get('SELECT * FROM projects WHERE share=?',r.split('/').pop());if(!row)fail(404,'分享不存在');const p=record(row);return json(res,{project:{name:p.name,w:p.w,h:p.h,grid:p.grid,palette:p.palette}})}
 const match=r.match(/^\/api\/projects\/([a-f0-9-]+)(?:\/(share|export))?$/);
 if(match){const p=project(match[1]),sub=match[2];
  if(!sub&&m==='GET')return json(res,{project:p});if(!sub&&m==='PUT')return json(res,{project:save(await body(req),p.id)});if(!sub&&m==='DELETE'){run('DELETE FROM projects WHERE id=?',p.id);return json(res,{ok:true})}
  if(sub==='share'&&m==='POST'){const b=await body(req,8192),token=b.enable?(p.share||crypto.randomBytes(24).toString('base64url')):null;run('UPDATE projects SET share=? WHERE id=?',token,p.id);return json(res,{share:token})}
  if(sub==='export'&&m==='GET'){const format=url.searchParams.get('format')||'png';
   if(format==='pdf')return sendFile(res,await printPdf(p,Object.fromEntries(url.searchParams)),'application/pdf','douxu-print.pdf');
   if(format==='json')return sendFile(res,Buffer.from(JSON.stringify(p,null,2)),'application/json','douxu-project.json');
   if(format==='csv'){const cell=v=>'"'+(/^[=+@-]/.test(String(v))?"'":'')+String(v).replaceAll('"','""')+'"';return sendFile(res,Buffer.from('\uFEFF品牌,系列,色号,颜色,用量颗数\r\n'+counts(p.grid,p.palette).map(c=>[p.palette.brand,p.palette.series,c.code,c.hex,c.count].map(cell).join(',')).join('\r\n')),'text/csv; charset=utf-8','douxu-materials.csv')}
   if(format==='svg')return sendFile(res,Buffer.from(patternSvg(p)),'image/svg+xml','douxu-pattern.svg');
   if(format==='png'||format==='preview')return sendFile(res,await fastPng(sharp,p,false),'image/png','douxu-pattern.png');
   if(format==='check')return json(res,{ok:true});if(format==='print')return json(res,{project:p});fail(400,'导出格式不正确');
  }
 }
 if(r==='/api/inventory'){if(m==='GET')return json(res,{inventory:all('SELECT * FROM inventory').map(x=>({paletteId:x.palette_id,values:JSON.parse(x.body),revision:x.revision}))});if(m==='PUT'){const b=await body(req);const pal=palette(b.paletteId),values={};for(const c of pal.colors){const v=b.values?.[c.code]??0;if(!Number.isInteger(v)||v<0||v>1000000)fail(400,'库存必须为0～1000000的整数');values[c.code]=v}const old=get('SELECT revision FROM inventory WHERE palette_id=?',pal.id);if(old&&b.revision!==old.revision)fail(409,'库存已在其他窗口修改');run('INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(palette_id) DO UPDATE SET body=excluded.body,revision=inventory.revision+1',pal.id,JSON.stringify(values));return json(res,{values,revision:(old?.revision||0)+1})}}
 if(r==='/api/assets'&&m==='POST')return json(res,await upload(await body(req,12*1024*1024)),201);
 if(/^\/api\/assets\/[a-f0-9-]+$/.test(r)&&m==='GET')return sendFile(res,await fs.promises.readFile(asset(r.split('/').pop())),'image/png');
 if(r==='/api/jobs'&&m==='POST'){const b=await body(req,8192);if(!['remove','enhance'].includes(b.action)||!['original','portrait','pet','cartoon'].includes(b.preset))fail(400,'处理参数不正确');asset(b.assetId);if(queue.length>10)fail(429,'请等待当前处理任务完成');const key=id(),j={id:key,assetId:b.assetId,action:b.action,preset:b.preset,state:'queued'};jobs.set(key,j);queue.push(j);setImmediate(processNext);return json(res,{id:key},202)}
 if(/^\/api\/jobs\/[a-f0-9-]+$/.test(r)&&m==='GET'){const j=jobs.get(r.split('/').pop());if(!j)fail(404,'任务不存在');return json(res,j)}
 if(r.startsWith('/api/'))fail(404,'接口不存在');if(m!=='GET'&&m!=='HEAD')fail(405,'不支持此操作');
 const name=r==='/'||r==='/studio'||r.startsWith('/share/')?'index.html':r.slice(1);if(!/^[a-zA-Z0-9_.-]+$/.test(name))fail(404,'页面不存在');const file=path.join(ROOT,'public',name);if(!fs.existsSync(file)||!fs.statSync(file).isFile())fail(404,'页面不存在');const types={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};sendFile(res,await fs.promises.readFile(file),types[path.extname(file)]||'application/octet-stream');
}
const server=http.createServer(async(req,res)=>{try{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
 const url=new URL(req.url,'http://'+req.headers.host);if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))fail(403,'仅接受本机地址');if(req.headers.origin&&req.headers.origin!==url.origin)fail(403,'请求来源不正确');
 await handle(req,res,url);
 }catch(e){if(!res.headersSent)json(res,{error:e.status?e.message:'本地处理失败：'+e.message},e.status||500);else res.end()}});
const port=Number(process.env.DOUXU_PORT||4380);server.listen(port,'127.0.0.1',()=>console.log('豆序本地工作台：http://127.0.0.1:'+server.address().port));
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'端口已被占用，请关闭重复启动的豆序，或用 DOUXU_PORT 指定其他端口。':e.message);db.close();process.exitCode=1});
function stop(){server.close(()=>{db.close();process.exit(0)});setTimeout(()=>process.exit(0),3000).unref()}process.on('SIGINT',stop);process.on('SIGTERM',stop);
export {server,stop};
