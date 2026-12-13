/* Style picker for library previews, linked copies and native PowerPoint. */
(function(APP){
'use strict';
const D=APP.storyDesign, {esc,$,$$}=APP.util, S=APP.S, ST=APP.stories;
const T=(...args)=>APP.T(...args);
const key='andes.story-preview.'+APP.region();
let choice=1;
try{ const n=Number(localStorage.getItem(key)??1); if(n===0||D.valid(n))choice=n; }catch{}
const sourceName=()=>T('Saved design','저장된 디자인','已儲存的設計');
const originalName=()=>T('Original','원본','原始風格');
const currentEditor=c=>S.current===c&&S.view==='editor';
const previewStyle=c=>c.kind==='story'&&!currentEditor(c)?choice:0;
const preview=(s,c)=>previewStyle(c)?D.apply(s,choice):s;
const canStyle=s=>s?.layout==='canvas'&&s.data?.objs?.length;
const designName=(n,edit)=>D.themes[n-1]?.name||(edit?originalName():sourceName());
const swatch=n=>{
  const p=D.themes[n-1];
  const colors=p?[p.dark?p.soft:p.deep,p.accent,p.gold]:['#74839a','#a4b1c4','#dfe6f1'];
  return '<span class="sd-colors" aria-hidden="true">'+colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'</span>';
};
const render=APP.renderSlide;
APP.renderSlide=function(s,opts){
  if(!opts.storyReady&&!opts.edit&&opts.case?.kind==='story')s=preview(s,opts.case);
  return render.call(this,s,opts);
};
D.preview=preview;
D.copy=s=>choice?D.apply(s,choice,true):s;
D.previewName=c=>previewStyle(c)?designName(choice):sourceName();

function choose(n){
  choice=n;
  try{ localStorage.setItem(key,String(n)); }catch{}
}
function control(parent,n,edit,open){
  const button=document.createElement('button');
  button.type='button';button.className='btn sm sd-choose notr';
  button.setAttribute('aria-haspopup','dialog');
  button.innerHTML=swatch(n)+'<span>'+esc(T('Style','스타일','風格'))+' · '+esc(designName(n,edit))+'</span><span aria-hidden="true">▾</span>';
  button.onclick=open;parent.appendChild(button);
  return button;
}
function dom(tag,cls){
  const e=document.createElement(tag);e.className=cls;return e;
}
function switcher(items,initial,onApply,edit=false,active,profile=false){
  if(!items.length)return;
  let pos=Math.max(0,items.findIndex(it=>it.slide.id==='modular-p044'));
  if(active)pos=Math.max(0,items.findIndex(it=>it.slide.id===active));
  if(edit)pos=Math.max(0,items.findIndex(it=>it.slide===S.current?.deck.slides[S.sel]));
  let selected=initial;
  const body=dom('div','sd-dialog');
  body.innerHTML='<div class="sd-main"><div class="sd-preview" aria-hidden="true"></div>'+
    '<div class="sd-browse"><button class="btn sm" type="button" data-prev>‹</button><strong class="notr"></strong><button class="btn sm" type="button" data-next>›</button></div>'+
    '<div class="sd-scope"></div></div><div class="sd-list notr" role="group"></div>';
  const box=$('.sd-preview',body),list=$('.sd-list',body),scope=$('.sd-scope',body);
  const label=T('Slide style','슬라이드 스타일','投影片風格');
  list.setAttribute('aria-label',label);
  function resize(){
    if(box.firstElementChild)box.firstElementChild.style.transform='scale('+box.clientWidth/1280+')';
  }
  function draw(){
    const {story,slide}=items[pos];
    const styled=selected||edit?D.apply(slide,selected):slide;
    const frame=dom('div','sd-frame');
    frame.innerHTML=APP.renderSlide(styled,{case:story,lang:APP.langFor(story),page:pos+1,storyReady:true});
    box.replaceChildren(frame);resize();
    const heading=profile?(slide.title || slide.data?.sourceTitle || slide.data?.title):slide.data?.title;
    const title=APP.plainText(APP.i18n.tx(heading,APP.langFor(story)))||story.customer||story.name;
    $('.sd-browse strong',body).textContent=(pos+1)+' / '+items.length+'   ·   '+title;
    $$('[data-theme-id]',list).forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.themeId)===selected?'true':'false'));
  }
  for(const n of [0,...D.themes.map(t=>t.n)]){
    const b=dom('button','sd-theme');
    b.type='button';b.dataset.themeId=n;
    b.innerHTML=swatch(n)+'<span>'+esc(designName(n,edit))+'</span><small>'+(n?String(n).padStart(2,'0'):'—')+'</small>';
    b.onclick=()=>{selected=n;draw();};list.append(b);
  }
  list.onkeydown=e=>{
    const keys={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1};
    if(!Object.hasOwn(keys,e.key))return;
    e.stopPropagation();e.preventDefault();
    selected=(selected+keys[e.key]+11)%11;
    list.children[selected].focus();draw();
  };
  for(const [sel,dir,title] of [['[data-prev]',-1,T('Previous slide','이전 슬라이드','上一頁')],['[data-next]',1,T('Next slide','다음 슬라이드','下一頁')]]){
    const b=$(sel,body);b.disabled=items.length<2;b.setAttribute('aria-label',title);b.title=title;
    b.onclick=()=>{pos=(pos+dir+items.length)%items.length;draw();};
  }
  if(edit&&items.length>1){
    scope.innerHTML='<label><input type="radio" name="sd-scope" value="one" checked> '+esc(T('Page in preview','미리보기 페이지','預覽中的投影片'))+'</label>'+
      '<label><input type="radio" name="sd-scope" value="all"> '+esc(profile ? T('All Company Profile pages','모든 회사 소개 페이지','全部公司簡介頁') : T('All story pages','모든 사례 페이지','全部成功案例頁'))+' ('+items.length+')</label>';
  }else scope.textContent=edit?T('Applies to this page only.','이 페이지에만 적용됩니다.','只套用至本頁。'):
    profile ? T('Preview, present, insert or export in this style.','이 스타일로 미리 보거나 발표, 삽입, 내보내기를 할 수 있습니다.','以此風格預覽、播放、插入或匯出。') :
    T('Preview, present, insert or export in this style. Editing opens the saved design.',
    '미리보기, 발표, 삽입 및 내보내기에 적용됩니다. 편집 시 저장된 디자인이 열립니다.',
    '預覽、播放、插入及匯出時使用此風格。編輯時會開啟已儲存的設計。');
  const ro=new ResizeObserver(resize);
  APP.modal({title:label,body,cls:'wide sd-modal',onClose:()=>ro.disconnect(),
    buttons:[{label:T('Cancel','취소','取消'),cls:'ghost'},
      {id:'sd-apply',label:edit?T('Apply design','디자인 적용','套用設計'):T('Use style','스타일 선택','使用風格'),cls:'primary',
       onClick:()=>onApply(selected,$('[value="all"]:checked',scope)?items:[items[pos]])}]});
  ro.observe(box);draw();
  requestAnimationFrame(()=>list.children[selected]?.scrollIntoView({block:'nearest',inline:'nearest'}));
}
D.control=control;
D.switcher=switcher;
const storyItems=story=>ST.storySlides(story).map(slide=>({story,slide}));
const allItems=()=>ST.list().flatMap(storyItems);
function previewControl(parent,items,refresh){
  control(parent,choice,false,()=>switcher(items(),choice,n=>{choose(n);refresh();}));
}
D.library=function(root,shown){
  const hero=$('.ss-hero',root); if(!hero||!shown.length)return;
  // Keep the source page order for the complete library and filtered exports.
  function pageRank({slide:{id}}){
    if(/^modular-p\d+$/.test(id))return Number(id.slice(9));
    const match=/^ssv2-.*-p(\d+)$/.exec(id);
    return match?1000+Number(match[1]):2000;
  }
  const items=()=>shown.flatMap(storyItems).sort((a,b)=>pageRank(a)-pageRank(b));
  const count=items().length;if(!count)return;
  const bar=dom('div','sd-library');
  const lab=dom('b','');lab.textContent=T('Library preview','라이브러리 미리보기','案例庫預覽');bar.append(lab);
  previewControl(bar,items,()=>APP.showLibrary());
  const hint=dom('span','sd-hint');
  hint.textContent=T('Preview and export without changing saved slides.','저장된 슬라이드를 변경하지 않고 미리 보고 내보냅니다.','預覽與匯出不會更動已儲存的投影片。');
  bar.append(hint);
  const download=dom('button','btn sm sd-download');download.type='button';
  download.innerHTML=APP.icon('down')+' PPTX · '+count+' '+esc(T('slides','장','頁'));
  download.onclick=()=>bulkExport(items());
  bar.append(download);hero.after(bar);
};
D.picker=function(root,modal,target){
  const tools=$('.ss-pick-tools',root);
  if(tools&&ST.list().length)previewControl(tools,allItems,()=>ST.drawGallery(root,modal,target));
};
D.pageControl=function(body,story,active,draw){
  const intro=$('.ss-mod-preview-intro',body);
  if(!intro)return;
  intro.querySelector('.sd-choose')?.remove();
  const items=storyItems(story);
  control(intro,choice,false,()=>switcher(items,choice,n=>{choose(n);draw();},
    false,active));
};
D.editor=function(){
  const c=S.current;
  if(!c||S.view!=='editor')return;
  const slide=c.deck.slides[S.sel],story=c.kind==='story';
  const bar=$(story?'#ss-bar':'#ss-deck-bar');
  if(!bar)return;
  bar.querySelector('.sd-edit')?.remove();
  if(!slide||(!story&&!slide.storyFrom))return;
  const tools=dom('div','sd-edit');
  const list=()=>c.deck.slides.filter(s=>story||s.storyFrom).map(s=>({story:c,slide:s}));
  if(canStyle(slide))control(tools,D.number(slide),true,()=>{
    switcher(list().filter(i=>canStyle(i.slide)),D.number(slide),(n,items)=>{
      const changes=new Map(items.map(it=>[it.slide,D.apply(it.slide,n,true)]));
      APP.ed?.checkpoint?.();
      if(items.length===1)S.sel=c.deck.slides.indexOf(items[0].slide);
      c.deck.slides=c.deck.slides.map(s=>changes.get(s)||s);
      if(APP.ed)APP.ed.sel=[];
      APP.touch(c);APP.ed?.checkpoint?.();APP.renderEditorAll();
    },true);
  });
  const ppt=dom('button','btn sm');ppt.type='button';ppt.textContent='PPTX';
  ppt.onclick=()=>bulkExport(list().filter(i=>!i.slide.hidden),slide);
  tools.append(ppt);bar.append(tools);
};
function bulkExport(items,current){
  if(!items.length){APP.toast(T('No visible pages','표시할 페이지 없음','沒有可見頁面'));return;}
  const body=dom('div','sd-export'),marked=items.some(({slide:s})=>s.modularSource?.confidential||s.confidential);
  const single=items.some(i=>i.slide===current)&&items.length>1;
  const label=T('Visible story pages','표시되는 사례 페이지','可見的成功案例頁');
  body.innerHTML='<p>'+esc(current?T('Export story pages only. Other deck pages are excluded.','현재 덱의 사례 페이지만 내보냅니다.','僅匯出本簡報中的成功案例頁。'):
    T('Export all visible pages of the matching stories.','검색된 사례의 표시되는 모든 페이지를 내보냅니다.','匯出符合篩選條件的案例中，所有未隱藏的頁面。'))+'</p>'+
    (single?'<label><input type="radio" name="sd-export" checked value="current"> '+esc(T('Current slide','현재 슬라이드','目前投影片'))+'</label>':'')+
    '<label>'+(single?'<input type="radio" name="sd-export" value="all"> ':'')+esc(label)+' ('+items.length+')</label>'+
    '<p>'+esc(current?sourceName():designName(choice))+' · '+esc(T('Editable PowerPoint','편집 가능한 PowerPoint','可編輯 PowerPoint'))+'</p>'+
    (marked?'<p class="fs-info">'+esc(T('Source marked Confidential. Check the audience before sharing.','원본은 기밀입니다. 공유 대상을 확인하세요.','來源標有 Confidential。分享前請確認收件對象。'))+'</p>':'')+
    '<p role="status"></p>';
  APP.modal({title:T('Export success stories','성공 사례 내보내기','匯出成功案例')+' · PPTX',body,buttons:[
    {label:T('Cancel','취소','取消'),cls:'ghost'},
    {label:T('Export','내보내기','匯出'),id:'sd-export-now',cls:'primary',onClick:async()=>{
      const selected=$('input[value="current"]:checked',body)?items.filter(i=>i.slide===current):items;
      await APP.exportStoryPptx(selected,$('[role=status]',body));
    }}]});
}
})(window.APP);
