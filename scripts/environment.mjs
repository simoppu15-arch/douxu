import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawnSync} from 'node:child_process';
export async function environment(root){
 const temp=path.join(root,'.cache','tmp');fs.mkdirSync(temp,{recursive:true});const env={...process.env,TEMP:temp,TMP:temp,TMPDIR:temp,PIP_CACHE_DIR:path.join(root,'.cache','pip'),npm_config_cache:path.join(root,'.cache','npm'),PYTHONDONTWRITEBYTECODE:'1'};
 if(process.platform==='win32'&&!env.HTTPS_PROXY&&!env.https_proxy){
  const result=spawnSync('powershell.exe',['-NoProfile','-Command',"$p=Get-ItemProperty 'HKCU:/Software/Microsoft/Windows/CurrentVersion/Internet Settings'; if($p.ProxyEnable -eq 1){$p.ProxyServer}"],{encoding:'utf8',windowsHide:true});let raw=result.stdout?.trim();
  if(raw){if(raw.includes('='))raw=raw.match(/(?:^|;)https=([^;]+)/i)?.[1]||raw.match(/(?:^|;)http=([^;]+)/i)?.[1];try{const url=new URL(raw.includes('://')?raw:'http://'+raw),ok=await new Promise(resolve=>{const s=net.connect({host:url.hostname,port:Number(url.port)||80});s.setTimeout(1500);s.on('connect',()=>{s.destroy();resolve(true)});s.on('error',()=>resolve(false));s.on('timeout',()=>{s.destroy();resolve(false)})});if(ok)env.HTTPS_PROXY=env.HTTP_PROXY=url.href}catch{}}
 }
 env.NO_PROXY=[env.NO_PROXY||env.no_proxy||'','localhost','127.0.0.1','::1'].filter(Boolean).join(',');return env;
}
