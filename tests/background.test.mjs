import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';
import {removeBackground} from '../background.mjs';
test('user-owned HTTP and Agent removal preserve erased pixels and reject wrong dimensions',async()=>{
 const root=path.resolve('.cache/tests/background');fs.mkdirSync(root,{recursive:true});
 const source=await sharp(Buffer.from([255,0,0,0,0,255,0,255]),{raw:{width:2,height:1,channels:4}}).png().toBuffer();
 const result=await sharp({create:{width:2,height:1,channels:4,background:'#ffffff'}}).png().toBuffer();
 let mode='http',received;const server=http.createServer(async(req,res)=>{const chunks=[];for await(const b of req)chunks.push(b);received={headers:req.headers,body:Buffer.concat(chunks)};if(mode==='agent'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({imageBase64:result.toString('base64')}))}else if(mode==='bad'){res.end(await sharp(result).resize(1,1).png().toBuffer())}else res.end(result)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const old={...process.env};
 try{process.env.DOUXU_REMOVE_URL='http://127.0.0.1:'+server.address().port;process.env.DOUXU_REMOVE_API_KEY='test-owned-key';
 for(const backend of ['http','agent']){mode=backend;process.env.DOUXU_REMOVE_BACKEND=backend;const output=await removeBackground(source,{root,dataDir:root}),raw=await sharp(output).ensureAlpha().raw().toBuffer();assert.equal(raw[3],0);assert.equal(raw[7],255);assert.equal(received.headers.authorization,'Bearer test-owned-key');if(backend==='agent')assert.equal(JSON.parse(received.body).task,'remove-background');else assert.match(received.headers['content-type'],/multipart/)}
 mode='bad';process.env.DOUXU_REMOVE_BACKEND='http';await assert.rejects(removeBackground(source,{root,dataDir:root}),/相同尺寸/);
 }finally{for(const key of ['DOUXU_REMOVE_URL','DOUXU_REMOVE_API_KEY','DOUXU_REMOVE_BACKEND']){if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key]}await new Promise(r=>server.close(r))}
});
