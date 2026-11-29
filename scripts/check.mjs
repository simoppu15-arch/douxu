import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const dirs=['.','public','scripts','tests'];let n=0;
for(const dir of dirs)for(const file of fs.readdirSync(dir)){if(!/\.(mjs|js)$/.test(file))continue;const result=spawnSync(process.execPath,['--check',path.join(dir,file)],{encoding:'utf8',windowsHide:true});if(result.status!==0){process.stderr.write(result.stderr);process.exit(1)}n++}console.log('Syntax checked '+n+' JavaScript modules');
