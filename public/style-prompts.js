export const STYLE_PROMPTS=[
 {id:'chibi',name:'52格友好 · Chibi简笔画',prompt:'把参考图片中的原有人物转为适合后续制作52×52格拼豆图纸的简洁Chibi简笔画。纯白背景，1:1画幅，只保留原人物及其穿戴，保持人数、动作、朝向、表情和相对位置。人物居中占满画面，留少量白边，不裁掉可见身体，不补画未入镜部分。保留发型、服装颜色和辨识特征；大块连续平涂，少量易区分颜色。简化五官，眼睛用原主色的实心形状，不画复杂虹膜或小高光；每人脸部统一肤色。简化发丝、衣物花纹与褶皱，不得删掉衣服或裤子，浅色衣物与皮肤必须有清楚边界。不添加文字、网格、色号、拼豆实物、拼贴或对照图，只输出一张最终图片。'},
 {id:'pet',name:'宠物 · 清晰轮廓',prompt:'根据参考照片中的原宠物绘制适合小尺寸拼豆的简洁平涂插画。保留宠物的品种特征、耳朵轮廓、原动作、眼睛和毛色分区，保持主体数量。纯白背景、1:1画幅，主体充分占画面而不裁掉原图可见部分。用连续的大色块表现明暗，减少毛发纹理与零散杂色；不能把眼睛、鼻子、嘴巴与周围毛色合并。不添加额外动物、饰品、文字、网格或拼豆实物效果，只输出一张插画。'},
 {id:'mono',name:'黑白灰 · 复古装饰',prompt:'把参考图的原主体转换为黑白灰复古装饰插画。保留原有主体数量、关键轮廓、动作和辨识结构。使用清楚的黑白关系、克制的灰阶和连续色块，避免过细刻线、零碎纹理和复杂背景，适合后续缩小制作拼豆图纸。不新增人物或装饰，不输出文字、网格、色号、拼贴或对照图，只输出一张最终图片。'}
];
export function mountStylePrompts({modal,toast}){
 if(document.querySelector('#stylePrompts'))return;
 const host=document.querySelector('#sourcePreview');if(!host)return;
 const button=document.createElement('button');button.id='stylePrompts';button.type='button';button.className='outline wide';button.textContent='复制转风格提示词';host.append(button);
 button.onclick=()=>{const d=modal('在外部工具转风格','<p>本工具不调用图片生成服务。复制提示词，在你自己的工具或本机AI Agent中处理原图，然后回到这里上传处理后的图片。</p><label>提示词类型<select id="stylePromptChoice"></select></label><label>可编辑提示词<textarea id="stylePromptText" rows="10"></textarea></label><button id="copyStylePrompt" class="primary">复制提示词</button><button id="returnStyleImage" class="outline">上传处理后的图片</button><p class="muted">外部服务由你自行选择，可能有自己的费用或隐私条款；图片不会因复制提示词而被上传。</p>');
  const choice=d.querySelector('#stylePromptChoice'),text=d.querySelector('#stylePromptText');for(const p of STYLE_PROMPTS){const option=document.createElement('option');option.value=p.id;option.textContent=p.name;choice.append(option)}const select=()=>text.value=STYLE_PROMPTS.find(p=>p.id===choice.value).prompt;choice.onchange=select;select();
  d.querySelector('#copyStylePrompt').onclick=async()=>{try{if(navigator.clipboard&&isSecureContext)await navigator.clipboard.writeText(text.value);else{text.focus();text.select();if(!document.execCommand('copy'))throw Error('请手动复制选中的提示词')}toast('提示词已复制')}catch{toast('请手动选择并复制提示词')}};
  d.querySelector('#returnStyleImage').onclick=()=>{d.close();document.querySelector('#upload').click()};
 };
}
