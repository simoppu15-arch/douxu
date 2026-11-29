import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {environment} from './environment.mjs';

const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const home=path.resolve(app,'..'),data=path.join(home,'data');
const identity=crypto.createHash('sha256').update(home.toLowerCase()).digest('hex').slice(0,24);
const pipe=process.platform==='win32'?'\\\\.\\pipe\\douxu-'+identity:path.join(data,'.control.sock');
const stateFile=path.join(data,'.portable.json');
const action=process.argv[2]||'start';
fs.mkdirSync(data,{recursive:true});
function openBrowser(url){
 if(process.env.DOUXU_NO_BROWSER==='1')return;
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(url))throw Error('Invalid local URL');
 const child=spawn(process.env.ComSpec||'cmd.exe',['/d','/c','start','',url],{windowsHide:true,stdio:'ignore'});child.on('error',e=>console.error(e.message));child.unref();
}
function state(){try{return JSON.parse(fs.readFileSync(stateFile,'utf8'))}catch{return null}}
function command(command,timeout=1500){
 const info=state();if(!info?.token)return Promise.reject(Error('豆序尚未启动'));
 return new Promise((resolve,reject)=>{let text='',done=false;const s=net.createConnection(pipe);const finish=(error,value)=>{if(done)return;done=true;s.destroy();error?reject(error):resolve(value)};s.setTimeout(timeout);s.on('connect',()=>s.write(JSON.stringify({token:info.token,command})+'\n'));s.on('data',b=>{text+=b;if(text.length>8192)return finish(Error('无效的启动响应'));if(text.includes('\n')){try{const result=JSON.parse(text.trim());result.ok?finish(null,result):finish(Error(result.error))}catch(e){finish(e)}}});s.on('error',e=>finish(e));s.on('timeout',()=>finish(Error('启动响应超时')));s.on('end',()=>{if(!done)finish(Error('启动连接已关闭'))})});
}
async function start(){
 try{const info=await command('status');openBrowser(info.url);console.log('豆序已打开');return}catch{}
 const env=await environment(app);env.DOUXU_DATA_DIR=data;env.DOUXU_PORTABLE='1';env.DOUXU_PORT='0';
 const logs=path.join(data,'logs');fs.mkdirSync(logs,{recursive:true});const log=path.join(logs,'launcher.log');if(fs.existsSync(log)&&fs.statSync(log).size>2*1024*1024)fs.renameSync(log,log+'.previous');
 const fd=fs.openSync(log,'a'),child=spawn(process.execPath,['--use-env-proxy',fileURLToPath(import.meta.url),'service'],{cwd:app,env,windowsHide:true,detached:true,stdio:['ignore',fd,fd]});fs.closeSync(fd);child.unref();let ended=false;child.on('exit',()=>ended=true);child.on('error',()=>ended=true);
 for(let n=0;n<120;n++){try{const info=await command('status',500);openBrowser(info.url);console.log('豆序已启动');return}catch{}if(ended&&n>30)break;await new Promise(r=>setTimeout(r,200))}
 throw Error('豆序未能启动。请查看 data/logs/launcher.log；确认已完整解压，且所在文件夹可以写入。');
}
async function service(){
 const token=crypto.randomBytes(32).toString('hex');let appServer,stopApp,url,closing=false;
 const shutdown=()=>{if(closing)return;closing=true;try{if(state()?.token===token)fs.unlinkSync(stateFile)}catch{}controller.close();if(stopApp)stopApp();else process.exit(0)};
 const controller=net.createServer(socket=>{let input='';socket.setTimeout(1500,()=>socket.destroy());socket.on('error',()=>{});socket.on('data',b=>{input+=b;if(input.length>8192)return socket.destroy();if(!input.includes('\n'))return;let value;try{value=JSON.parse(input.trim())}catch{return socket.destroy()}if(value.token!==token)return socket.end(JSON.stringify({ok:false,error:'Invalid control token'})+'\n');if(value.command==='status')socket.end(JSON.stringify({ok:true,url})+'\n');else if(value.command==='stop'){socket.end(JSON.stringify({ok:true})+'\n');setTimeout(shutdown,50)}else socket.destroy()})});
 await new Promise((resolve,reject)=>{controller.once('error',reject);controller.listen(pipe,resolve)});
 process.env.DOUXU_PORT='0';process.env.DOUXU_DATA_DIR=data;process.env.DOUXU_PORTABLE='1';
 try{({server:appServer,stop:stopApp}=await import('../server.mjs'));if(!appServer.listening)await new Promise((resolve,reject)=>{appServer.once('listening',resolve);appServer.once('error',reject)});url='http://127.0.0.1:'+appServer.address().port;fs.writeFileSync(stateFile,JSON.stringify({token,url,pid:process.pid}),{mode:0o600});appServer.on('portable-stop',shutdown)}catch(e){controller.close();throw e}
}
try{if(action==='service')await service();else if(action==='stop'){try{await command('stop');console.log('豆序已停止')}catch{console.log('豆序未运行')}}else if(action==='start')await start();else throw Error('Unknown launcher action')}catch(e){if(action==='service'&&e.code==='EADDRINUSE')process.exit(0);console.error(e.message);process.exitCode=1}
