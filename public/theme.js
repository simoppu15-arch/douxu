(()=>{
 const root=document.documentElement,key='douxu-studio-theme';
 const set=theme=>{
  root.dataset.theme=theme==='light'?'light':'dark';
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.content=root.dataset.theme==='light'?'#f5f4f0':'#080808';
  document.querySelectorAll('[data-theme-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===root.dataset.theme)));
 };
 let saved;try{saved=localStorage.getItem(key)}catch{}
 set(saved);
 // Late loading and a replaced header must not lose the click listener.
 document.addEventListener('click',event=>{
  const button=event.target.closest?.('button[data-theme-choice]');
  if(!button||button.disabled)return;
  set(button.dataset.themeChoice);
  try{localStorage.setItem(key,root.dataset.theme)}catch{}
 },true);
 const sync=()=>set(root.dataset.theme);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sync,{once:true});else sync();
 window.addEventListener('pageshow',sync);
 window.addEventListener('storage',event=>{if(event.key===key)set(event.newValue)});
})();
