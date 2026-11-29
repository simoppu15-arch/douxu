import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {environment} from './environment.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),env=await environment(root);
if(!process.execArgv.includes('--use-env-proxy')){const p=spawn(process.execPath,['--use-env-proxy',fileURLToPath(import.meta.url)],{env,stdio:'inherit',windowsHide:true});p.on('exit',c=>process.exit(c||0));}else{
 const run=(program,args)=>new Promise((resolve,reject)=>{const p=spawn(program,args,{env,cwd:root,stdio:'inherit',windowsHide:true});p.on('error',reject);p.on('exit',code=>code===0?resolve():reject(Error('安装命令失败，请检查Python版本、网络与代理')))});
 const python=path.join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
 if(!fs.existsSync(python))await run(process.env.DOUXU_SETUP_PYTHON||(process.platform==='win32'?'python':'python3'),['-m','venv',path.join(root,'.venv')]);
 await run(python,['-m','pip','install','--disable-pip-version-check','--timeout','180','--retries','5','rembg[cpu]==2.0.85']);
 const directory=path.join(root,'runtime/models/models/birefnet-general-lite'),target=path.join(directory,'birefnet-general-lite.onnx'),expected='4fab47adc4ff364be1713e97b7e66334';fs.mkdirSync(directory,{recursive:true});
 const digest=file=>createHash('md5').update(fs.readFileSync(file)).digest('hex');
 if(!fs.existsSync(target)||digest(target)!==expected){const response=await fetch('https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx');if(!response.ok)throw Error('模型下载失败：'+response.status);const tmp=target+'.part',fd=fs.openSync(tmp,'w');let size=0;try{for await(const chunk of response.body){size+=chunk.length;if(size>260*1024*1024)throw Error('模型文件超出预期大小');fs.writeSync(fd,chunk)}}finally{fs.closeSync(fd)}if(digest(tmp)!==expected)throw Error('模型MD5校验失败，不会使用未验证的模型');fs.renameSync(tmp,target)}
 console.log('BiRefNet General Lite安装完成，模型校验一致。图片只在本机处理。');
}
