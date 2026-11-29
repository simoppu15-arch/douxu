// One worker at a time; rapid slider changes collapse into the latest request.
export function liveSettings({root,canUpdate,isBusy,generate,pending,onError}) {
 let timer,version=0,running=false,disposed=false,queued=false;
 const fields=new Set(['board','width','height','sampling','fit','palette','maxColors','colorNumber','unlimitedColors','cleanup','preserveStructure','shadowLift','specialColors','strategy','brightness','contrast']);
 const valid=()=>['width','height','colorNumber'].every(id=>{
  const input=root.querySelector('#'+id);
  return !input||input.disabled||input.checkValidity();
 });
 async function flush(){
  clearTimeout(timer);
  if(disposed||!queued||!canUpdate()||!valid())return;
  if(running||isBusy()){timer=setTimeout(flush,120);return;}
  queued=false;running=true;const own=version;
  try{await generate({automatic:true,shouldCommit:()=>!disposed&&own===version});}
  catch(error){queued=false;pending(false);onError(error);}
  finally{running=false;if(!disposed&&queued)timer=setTimeout(flush,0);}
 }
 function request(delay=0){
  if(disposed||!canUpdate())return;
  version++;queued=true;pending(true);clearTimeout(timer);timer=setTimeout(flush,delay);
 }
 const change=e=>{
  if(!fields.has(e.target.id))return;
  // Native selects/checkboxes emit input before change; wait until existing handlers finish.
  request(e.type==='input'&&e.target.matches('input[type=range],input[type=number]')?180:0);
 };
 root.addEventListener('input',change);root.addEventListener('change',change);
 return {request,dispose(){disposed=true;version++;queued=false;clearTimeout(timer);root.removeEventListener('input',change);root.removeEventListener('change',change);}};
}
