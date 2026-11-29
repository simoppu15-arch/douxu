import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {environment} from './environment.mjs';
if(Number(process.versions.node.split('.')[0])<24){console.error('请安装 Node.js 24 或以上版本后再启动豆序。');process.exit(1)}
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),env=await environment(root);
const child=spawn(process.execPath,['--use-env-proxy',path.join(root,'server.mjs')],{cwd:root,env,stdio:'inherit',windowsHide:true});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));child.on('exit',code=>process.exitCode=code||0);
