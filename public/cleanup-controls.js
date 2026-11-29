export function defaultCleanup(w,h){return Math.max(w,h)<=64?'standard':'mild'}
export function restoreCleanup(project,w,h){const saved=project?.settings?.cleanup;if(['none','mild','standard','strong'].includes(saved))return saved;return project?.settings?.processingMode==='detail'?'none':defaultCleanup(w,h)}
export function initCleanupControls(root,project){
 const select=root.querySelector('#cleanup'),help=root.querySelector('#patternModeHelp');
 select.innerHTML='<option value="none">细节优先 · 不清理</option><option value="mild">减少杂色 · 轻度</option><option value="standard">减少杂色 · 标准（小尺寸推荐）</option><option value="strong">减少杂色 · 强力</option>';
 const size=()=>[Number(root.querySelector('#width').value),Number(root.querySelector('#height').value)];let automatic=!project;
 select.value=restoreCleanup(project,...size());
 const explain=()=>{help.textContent={none:'保留原图细节，不主动合并颜色。',mild:'轻度清理孤立杂点，保留更多层次。',standard:'合并相近色块，减少脸和衣服的碎色；保留明显对比与色调。',strong:'进一步简化色块，更好拼；细小装饰和柔和阴影可能减少。'}[select.value]+' 选择后自动更新画布，可撤销。'};
 select.onchange=()=>{automatic=false;explain()};explain();
 for(const id of ['board','width','height'])root.querySelector('#'+id).addEventListener('change',()=>{if(automatic){select.value=defaultCleanup(...size());explain()}});
}
