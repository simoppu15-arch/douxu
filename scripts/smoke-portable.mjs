import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const home=path.resolve(process.argv[2]||'');if(!fs.existsSync(path.join(home,'启动豆序.exe')))throw Error('Pass the extracted portable folder');
const env={...process.env,PATH:path.join(process.env.WINDIR||'C:\\Windows','System32'),NODE_PATH:'',NODE_OPTIONS:'--require=not-a-real-global-module',DOUXU_NO_BROWSER:'1',HTTP_PROXY:'http://127.0.0.1:1',HTTPS_PROXY:'http://127.0.0.1:1'};
const stateFile=path.join(home,'data/.portable.json'),wait=ms=>new Promise(r=>setTimeout(r,ms));
const run=name=>{const start=Date.now(),r=spawnSync(path.join(home,name),[],{cwd:home,env,windowsHide:true,stdio:'ignore',timeout:45000});assert.ifError(r.error);assert.equal(r.status,0,name+' must work without Node.js on PATH');console.log(name+': '+(Date.now()-start)+' ms')};
async function ready(){for(let n=0;n<100;n++){try{const s=JSON.parse(fs.readFileSync(stateFile)),r=await fetch(s.url+'/api/health',{signal:AbortSignal.timeout(2000)});if(r.ok)return s}catch{}await wait(100)}throw Error('Portable server did not start')}
async function stopped(){for(let n=0;n<100;n++){if(!fs.existsSync(stateFile))return;await wait(100)}throw Error('Portable service did not stop')}
try{
 run('启动豆序.exe');const state=await ready(),base=state.url;assert.equal((await(await fetch(base+'/api/config')).json()).portable,true);
 run('启动豆序.exe');assert.equal((await ready()).pid,state.pid,'Repeated launch must reuse the instance');
 const {template}=await(await fetch(base+'/api/templates/heart')).json();
 const res=await fetch(base+'/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...template,name:'便携版离线作品'})});assert.equal(res.status,201);const {project}=await res.json();
 const png=await fetch(base+'/api/projects/'+project.id+'/export?format=png');assert.equal(png.status,200);assert.equal(Buffer.from(await png.arrayBuffer()).subarray(1,4).toString(),'PNG');
 assert.equal((await fetch(base+'/api/shutdown',{method:'POST',headers:{Origin:'https://evil.example'}})).status,403);
 assert.equal((await fetch(base+'/api/shutdown',{method:'POST'})).status,200);await stopped();await wait(500);
 run('启动豆序.exe');const next=await ready();assert.ok((await(await fetch(next.url+'/api/projects')).json()).projects.some(p=>p.id===project.id),'Saved projects survive restart');
 run('停止豆序.exe');await stopped();await wait(1000);assert.ok(!fs.existsSync(stateFile),'Stopped application must not restart itself');
 console.log('PASS portable EXE: no Node/Python/npm on PATH, offline startup, duplicate reuse, real save/PNG export, cross-origin stop rejected, web exit, persistence and explicit stop');
}finally{try{const node=path.join(home,'runtime/node.exe');spawnSync(node,[path.join(home,'app/scripts/portable.mjs'),'stop'],{env:{...env,NODE_OPTIONS:''},windowsHide:true,timeout:10000})}catch{}}
