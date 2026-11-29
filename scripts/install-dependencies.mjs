import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import {environment} from './environment.mjs';
if(Number(process.versions.node.split('.')[0])<24){console.error('请安装 Node.js 24 或以上版本后再安装豆序。');process.exit(1)}
const root=fileURLToPath(new URL('../',import.meta.url)),env=await environment(root);
if(env.HTTPS_PROXY||env.https_proxy)env.npm_config_https_proxy=env.HTTPS_PROXY||env.https_proxy;
if(env.HTTP_PROXY||env.http_proxy)env.npm_config_proxy=env.HTTP_PROXY||env.http_proxy;
const cli=path.join(path.dirname(process.execPath),'node_modules/npm/bin/npm-cli.js');
const nativeCli=fs.existsSync(cli),command=nativeCli?process.execPath:process.platform==='win32'?'npm.cmd':'npm';
const child=spawn(command,nativeCli?[cli,'install']:['install'],{cwd:root,env,stdio:'inherit',windowsHide:true,shell:!nativeCli&&process.platform==='win32'});
child.on('error',e=>{console.error(e.message);process.exitCode=1});child.on('exit',code=>process.exitCode=code??1);
