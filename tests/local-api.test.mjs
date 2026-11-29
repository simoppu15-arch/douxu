import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import sharp from 'sharp';
import {PDFDocument} from 'pdf-lib';
const tempRoot=path.resolve('.cache/tests');fs.mkdirSync(tempRoot,{recursive:true});const tmp=fs.mkdtempSync(path.join(tempRoot,'douxu-api-'));
const child=spawn(process.execPath,['server.mjs'],{cwd:process.cwd(),env:{...process.env,DOUXU_PORT:'0',DOUXU_DATA_DIR:tmp},windowsHide:true,stdio:['ignore','pipe','pipe']});
let stderr='';child.stderr.on('data',b=>stderr+=b);const base=await new Promise((resolve,reject)=>{let log='';const timer=setTimeout(()=>reject(Error('Server startup timed out: '+stderr)),15000);child.stdout.on('data',b=>{log+=b;const m=log.match(/http:\/\/127\.0\.0\.1:\d+/);if(m){clearTimeout(timer);resolve(m[0])}});child.on('exit',c=>{clearTimeout(timer);reject(Error('Server exited '+c+stderr))})});
const request=async(route,method='GET',value)=>{const res=await fetch(base+route,{method,headers:value?{'Content-Type':'application/json'}:{},body:value?JSON.stringify(value):undefined});return {res,body:await res.json()}};
test.after(()=>child.kill());
test('local workflows have no account, purchases, quotas or image-generation APIs',async()=>{
 const {body:c}=await request('/api/catalog?lite=1');assert.ok(c.palettes.length>=8);assert.ok(c.templates.length>=6);assert.ok(!('plans' in c));
 for(const route of ['/api/login','/api/register','/api/redeem','/api/orders','/api/wallet','/api/print-quota','/api/redraw/config','/api/admin/settings'])assert.equal((await request(route)).res.status,404,route);
 const {body:{template}}=await request('/api/templates/heart');let first;
 for(let n=0;n<8;n++){const {res,body}=await request('/api/projects','POST',{...template,name:'作品'+n});assert.equal(res.status,201);first??=body.project;}
 assert.equal((await request('/api/projects')).body.projects.length,8,'No three-project gate');
 for(const format of ['png','svg','csv','json']){const r=await fetch(base+`/api/projects/${first.id}/export?format=${format}`);assert.equal(r.status,200,format);assert.ok((await r.arrayBuffer()).byteLength>50);assert.equal(r.headers.get('set-cookie'),null)}
 const pdf=await fetch(base+`/api/projects/${first.id}/export?format=pdf&mode=pad&pitchX=2.6&pitchY=2.6&confirmed=1`);assert.equal(pdf.status,200);const doc=await PDFDocument.load(await pdf.arrayBuffer());assert.equal(doc.getPageCount(),1);
 const p=doc.getPage(0);assert.ok(Math.abs(p.getWidth()-210*72/25.4)<.01);assert.ok(Math.abs(p.getHeight()-297*72/25.4)<.01);
 const next=await request('/api/projects/'+first.id,'PUT',{...first,name:'更新作品'});assert.equal(next.body.project.revision,2);assert.equal((await request('/api/projects/'+first.id,'PUT',first)).res.status,409);
 assert.equal((await request('/api/projects/'+first.id,'PUT',{...next.body.project,w:1000})).res.status,400);
 assert.equal((await fetch(base+'/api/projects/'+first.id,{method:'DELETE',headers:{Origin:'https://evil.example'}})).status,403);
 const share=(await request('/api/projects/'+first.id+'/share','POST',{enable:true})).body.share;assert.equal((await request('/api/share/'+share)).body.project.name,'更新作品');
 await request('/api/projects/'+first.id+'/share','POST',{enable:false});assert.equal((await request('/api/share/'+share)).res.status,404);
});
test('local agent can upload and generate a real free 52-grid project',async()=>{
 const png=await sharp({create:{width:64,height:64,channels:4,background:'#e34560'}}).png().toBuffer(),upload=await fetch(base+'/api/assets',{method:'POST',headers:{'Content-Type':'image/png'},body:png});assert.equal(upload.status,201);const a=await upload.json();
 const {res,body:b}=await request('/api/agent/generate','POST',{assetId:a.id,w:52,h:52,maxColors:8});assert.equal(res.status,201);assert.equal(b.project.grid.length,2704);assert.ok(new Set(b.project.grid.filter(x=>x>=0)).size<=8);assert.equal(b.project.w,52);
 const wrong=await request('/api/agent/generate','POST',{assetId:'../../secrets',w:52,h:52});assert.equal(wrong.res.status,404);
 const invalid=await fetch(base+'/api/assets',{method:'POST',body:'not an image'});assert.equal(invalid.status,400);
});
test('project JSON carries its palette across independent workspaces without changing colors',async()=>{
 const colors=[{code:'own-red',hex:'#ff0000'},{code:'own-blue',hex:'#0000ff'}];
 const {res,body:b}=await request('/api/projects','POST',{name:'自带色卡',w:5,h:5,grid:Array(25).fill(1),palette:{id:'unknown-custom',brand:'自己的色卡',colors}});
 assert.equal(res.status,201);assert.deepEqual(b.project.palette.colors.map(c=>[c.code,c.hex]),colors.map(c=>[c.code,c.hex]));
 const imported=await request('/api/projects','POST',b.project);assert.equal(imported.res.status,201);assert.equal(imported.body.project.palette.id,b.project.palette.id);
 const invalid=await request('/api/projects','POST',{...b.project,palette:{id:'x',colors:[{code:'bad',hex:'evil'},colors[1]]}});assert.equal(invalid.res.status,400);
});
