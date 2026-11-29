import assert from 'node:assert/strict';
// Exercise the actual worker entry point, not a copy of its pipeline.
let result;
globalThis.self={postMessage:r=>result=r};
await import('../public/worker.js');
const palette={colors:[20,30,60].map((v,i)=>({hex:'#'+v.toString(16).repeat(3),code:'G'+i}))};
const w=10,h=10,data=new Uint8ClampedArray(400);
for(let p=0;p<100;p++)data.set([20,20,20,255],p*4);
data.set([30,30,30,255],44*4);
const run=cleanup=>{self.onmessage({data:{data,w,h,palette,maxColors:3,stock:{},strategy:'normal',cleanup,preserveStructure:true,shadowLift:0}});assert.ok(!result.error,result.error);return result.grid};
assert.equal(run('none')[44],1,'detail mode retains isolated low-contrast detail');
assert.equal(run('mild')[44],0,'optimized mode clears isolated low-contrast speck');
assert.ok(new Set(run('none')).size<=3);
console.log('PASS actual worker: detail retained, optimization cleaned, color limit retained');
