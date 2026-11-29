import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import sharp from 'sharp';
async function preserveAlpha(source,result){
 const original=await sharp(source,{limitInputPixels:24000000}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const output=await sharp(result,{limitInputPixels:24000000}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 if(original.info.width!==output.info.width||original.info.height!==output.info.height)throw Error('抠图接口必须返回与原图相同尺寸的图片');
 let visible=false;for(let i=3;i<output.data.length;i+=4){output.data[i]=Math.round(output.data[i]*original.data[i]/255);if(output.data[i]>0)visible=true}
 if(!visible)throw Error('抠图接口未返回可见主体，原图未修改');
 return sharp(output.data,{raw:output.info}).png().toBuffer();
}
export function removalConfig(root){let config={};const file=path.join(root,'config.json');if(fs.existsSync(file))config=JSON.parse(fs.readFileSync(file,'utf8')).removal||{};return {backend:process.env.DOUXU_REMOVE_BACKEND||config.backend||'local',endpoint:process.env.DOUXU_REMOVE_URL||config.endpoint||'',apiKeyEnv:config.apiKeyEnv||'DOUXU_REMOVE_API_KEY',timeoutMs:Math.min(300000,Math.max(1000,Number(config.timeoutMs)||180000))}}
export async function removeBackground(bytes,{root,dataDir}){
 const c=removalConfig(root);
 if(c.backend==='http'||c.backend==='agent'){
  const url=new URL(c.endpoint);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('请配置有效的抠图HTTP端点');
  const key=process.env[c.apiKeyEnv],headers=key?{Authorization:'Bearer '+key}:{};let body;
  if(c.backend==='agent'){headers['Content-Type']='application/json';body=JSON.stringify({task:'remove-background',image:{mimeType:'image/png',dataBase64:bytes.toString('base64')},output:'image/png'})}
  else{body=new FormData();body.append('file',new Blob([bytes],{type:'image/png'}),'source.png')}
  const response=await fetch(url,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(c.timeoutMs)});if(!response.ok)throw Error('抠图接口返回HTTP '+response.status);
  let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>32*1024*1024)throw Error('抠图接口返回文件过大');chunks.push(chunk)}const result=Buffer.concat(chunks);
  if(c.backend==='agent'){let value;try{value=JSON.parse(result.toString())}catch{throw Error('本机Agent须返回JSON imageBase64')}if(typeof value.imageBase64!=='string')throw Error('本机Agent须返回imageBase64，不接受任意文件路径或远程下载地址');return preserveAlpha(bytes,Buffer.from(value.imageBase64.replace(/^data:image\/\w+;base64,/,''),'base64'))}
  return preserveAlpha(bytes,result);
 }
 if(c.backend!=='local')throw Error('抠图backend只支持local、http或agent');
 const python=process.env.DOUXU_PYTHON||path.join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');if(!fs.existsSync(python))throw Error('本地抠图尚未安装。运行 npm run setup:background，或配置自己的HTTP/Agent接口；其他制图功能无需安装模型。');
 const temp=path.join(dataDir,'tmp');fs.mkdirSync(temp,{recursive:true});
 return new Promise((resolve,reject)=>{const p=spawn(python,[path.join(root,'scripts/remove-background.py')],{windowsHide:true,env:{...process.env,DOUXU_ROOT:root,TEMP:temp,TMP:temp,PYTHONDONTWRITEBYTECODE:'1'},stdio:['pipe','pipe','pipe']});let chunks=[],size=0,error='',settled=false;const finish=(e,value)=>{if(settled)return;settled=true;clearTimeout(timer);e?reject(e):resolve(value)};const timer=setTimeout(()=>{p.kill();finish(Error('本地抠图超时，原图未修改'))},c.timeoutMs);p.on('error',e=>finish(e));p.stderr.on('data',b=>error=(error+b.toString()).slice(-2000));p.stdout.on('data',b=>{size+=b.length;if(size>32*1024*1024){p.kill();finish(Error('抠图结果过大'))}else chunks.push(b)});p.on('close',code=>code===0?finish(null,Buffer.concat(chunks)):finish(Error(error||'本地抠图失败')));p.stdin.on('error',e=>finish(e));p.stdin.end(bytes)});
}
