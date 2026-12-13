/* Company Profile shares Story Studio's style picker and editable exporter. */
(function (APP) {
'use strict';
const D=APP.storyDesign, { $, clone, esc }=APP.util, S=APP.S;
const T=(...strings)=>APP.T(...strings);
const isCopy=slide=>!!slide?.profileFrom;
const isCanvas=slide=>slide?.layout==='canvas'&&slide.data?.objs?.length;
const visible=slides=>slides.filter(slide=>!slide.hidden);
const marked=slides=>slides.some(slide=>slide.profileSource?.confidential||slide.modularSource?.confidential||slide.confidential);
const title=()=>T('Company Profile','회사 소개','公司簡介');
const styleName=n=>D.themes[n-1]?.name||T('Saved design','저장된 디자인','已儲存的設計');
const label=slide=>APP.plainText(APP.i18n.tx(slide.title||slide.data?.sourceTitle||slide.data?.title||'',APP.uiLang()))||
  T('Untitled slide','제목 없는 슬라이드','未命名投影片');
const storage=()=> 'andes.profile-preview.'+APP.region();
const preferences=new Map();

function choice(){
  const key=storage();
  if(!preferences.has(key)){
    let n=1;
    try{ n=Number(localStorage.getItem(key)??1); }catch{}
    preferences.set(key,n===0||D.valid(n)?n:1);
  }
  return preferences.get(key);
}

function choose(n){
  const key=storage();
  preferences.set(key,n);
  try{ localStorage.setItem(key,String(n)); }catch{}
}

function element(tag,cls=''){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  return node;
}

function button(text,action){
  const b=element('button','btn sm');
  b.type='button';
  b.textContent=text;
  b.onclick=action;
  return b;
}

function items(story,slides){
  return slides.map(slide=>({story,slide}));
}

function preview(slide,n=choice()){
  return n?D.apply(slide,n):slide;
}

function copy(slide){
  const n=choice();
  return n?D.apply(slide,n,true):clone(slide);
}

function pickerControl(parent,list,draw,active){
  const b=D.control(parent,choice(),false,()=>D.switcher(list,choice(),n=>{
    choose(n);
    draw();
    requestAnimationFrame(()=>$('[data-profile-style]',parent)?.focus({preventScroll:true}));
  },false,active,true));
  b.dataset.profileStyle='';
  return b;
}

function originalDownload(){
  const link=element('a');
  link.href='./shared-library/company-profile/Andes-Company-Profile.pptx';
  link.download='Andes-Company-Profile.pptx';
  document.body.append(link);
  link.click();
  link.remove();
}

function exportDialog(story,scopes,{n=choice(),stored=false,original=false}={}){
  if(!scopes.length)return;
  const body=element('div','sd-export');
  const heading=element('p');
  heading.textContent=T('Editable PowerPoint','편집 가능한 PowerPoint','可編輯 PowerPoint')+' · '+styleName(stored?0:n);
  const formats=element('div');
  const warning=element('p','fs-info');
  const status=element('p','hint');
  status.setAttribute('role','status');
  const options=scopes.map(({name,slides})=>({name:name+' ('+slides.length+')',slides}));
  if(original)options.push({name:T('Download the supplied PowerPoint','제공된 PowerPoint 다운로드','下載隨附的 PowerPoint'),original:true});
  options.forEach((option,i)=>{
    const row=element('label');
    const radio=element('input');
    radio.type='radio';radio.name='cp-export-pages';radio.value=String(i);radio.checked=i===0;
    radio.onchange=update;
    row.append(radio,option.name);
    formats.append(row);
  });
  function selected(){ return options[Number($('input:checked',formats).value)]; }
  function update(){
    const active=selected();
    heading.hidden=!!active.original;
    warning.hidden=!active.original&&!marked(active.slides);
    warning.textContent=T('Source marked Confidential. Check the audience before sharing.',
      '원본에 Confidential 표시가 있습니다. 공유 대상을 확인하세요.', '來源標有 Confidential。分享前請確認收件對象。');
  }
  body.append(heading,formats,warning,status);
  update();
  APP.modal({title:title()+' · PPTX',body,buttons:[
    {label:T('Cancel','취소','取消'),cls:'ghost'},
    {id:'cp-export-now',label:T('Download','다운로드','下載'),cls:'primary',onClick:async()=>{
      const active=selected();
      if(active.original){ originalDownload();return; }
      status.textContent=T('Preparing slides…','슬라이드 준비 중…','正在準備投影片…');
      const slides=active.slides.map(slide=>stored?slide:preview(slide,n));
      try{
        await APP.exportStoryPptx(items(story,slides),status,{title:APP.caseTitle(story),design:styleName(stored?0:n)});
        APP.toast(T('PowerPoint exported','PowerPoint 내보내기 완료','已匯出 PowerPoint'));
      }catch(error){ status.textContent='';throw error; }
    }}
  ]});
}

function gallery(bar,{catalog,fake,matching,selection,target,draw,mode,includeHidden}){
  bar.replaceChildren();
  bar.classList.toggle('sd-library',!!matching.length);
  bar.hidden=!matching.length;
  if(!matching.length)return;
  const heading=element('b');
  heading.textContent=T('Library preview','라이브러리 미리보기','資料庫預覽');
  bar.append(heading);
  pickerControl(bar,items(fake,matching),draw);
  const hint=element('span','sd-hint');
  hint.textContent=target?T('Selected slides are inserted as editable copies in this style.',
    '선택한 슬라이드는 이 스타일의 편집 가능한 사본으로 삽입됩니다.', '選取的投影片會以此風格的可編輯副本插入。'):
    T('The selected style applies to previews and PowerPoint downloads.',
      '선택한 스타일은 미리보기와 PowerPoint 다운로드에 적용됩니다.', '所選風格適用於預覽和 PowerPoint 下載。');
  bar.append(hint);
  if(target){
    const all=()=>matching.every(slide=>selection.has(slide.id));
    const select=button('',()=>{
      const allSelected=all();
      matching.forEach(slide=>allSelected?selection.delete(slide.id):selection.add(slide.id));
      draw();
      $('[data-profile-select-filtered]',bar)?.focus({preventScroll:true});
    });
    const updateSelection=()=>{
      select.textContent=all()?T('Clear filtered selection','필터 선택 해제','取消選取篩選結果'):
        T('Select filtered slides','필터 슬라이드 선택','選取篩選結果')+' ('+matching.length+')';
    };
    select.dataset.profileSelectFiltered='';
    bar.append(select);
    updateSelection();
    return updateSelection;
  }
  const filtered=includeHidden?matching:visible(matching);
  const all=includeHidden?catalog.slides:visible(catalog.slides);
  const scopes=[];
  if(filtered.length&&filtered.length!==all.length)scopes.push({slides:filtered,
    name:T('Filtered slides','필터링된 슬라이드','篩選結果中的投影片')});
  if(all.length)scopes.push({slides:all,name:includeHidden?
    T('All slides, including hidden source pages','숨긴 원본 페이지를 포함한 모든 슬라이드','全部投影片（含原稿隱藏頁）'):
    T('All visible slides','표시된 모든 슬라이드','全部可見投影片')});
  if(!scopes.length)return;
  const download=button('PPTX · '+(filtered.length||all.length),()=>exportDialog(fake,scopes,{original:mode==='published'}));
  download.dataset.profileExport='';
  download.setAttribute('aria-label',T('Download Company Profile as PowerPoint','회사 소개를 PowerPoint로 다운로드','下載公司簡介 PowerPoint'));
  bar.append(download);
}

function page(catalog,fake,slide,{matching=catalog.slides,draw=()=>{},target=null}={}){
  const list=matching.includes(slide)?matching:[slide];
  let pos=list.indexOf(slide);
  const body=element('div','cp-detail');
  const viewer=element('div','cp-preview');
  const controls=element('div','sd-browse');
  const name=element('strong','notr');
  name.setAttribute('aria-live','polite');
  const change=direction=>{
    pos=(pos+direction+list.length)%list.length;
    render();
  };
  const prev=button('‹',()=>change(-1)), next=button('›',()=>change(1));
  prev.setAttribute('aria-label',T('Previous slide','이전 슬라이드','上一張投影片'));
  next.setAttribute('aria-label',T('Next slide','다음 슬라이드','下一張投影片'));
  prev.disabled=next.disabled=list.length<2;
  controls.append(prev,name,next);
  const tools=element('div','cp-footer');
  body.append(viewer,controls,tools);
  const resize=()=>{
    const scaler=$('.scaler',viewer);
    if(scaler&&viewer.clientWidth)scaler.style.transform='scale('+viewer.clientWidth/1280+')';
  };
  function render(){
    const active=list[pos];
    viewer.innerHTML=APP.thumbHTML(fake,preview(active),960);
    name.textContent=String(active.profileSource.page)+' · '+label(active);
    tools.replaceChildren();
    pickerControl(tools,items(fake,list),()=>{draw();render();},active.id);
    if(!target){
      const ppt=button('PPTX',()=>exportDialog(fake,[{slides:[active],name:T('Current slide','현재 슬라이드','目前投影片')}]));
      ppt.dataset.profilePageExport='';
      tools.append(ppt);
    }
    resize();
  }
  const observer=new ResizeObserver(resize);
  const actions=[{label:T('Close','닫기','關閉'),cls:'ghost'}];
  if(!target)actions.push({id:'cp-present-page',label:T('Present slide','슬라이드 발표','播放此頁'),cls:'primary',onClick:()=>{
    const active={...preview(list[pos]),hidden:false};
    modal.close();
    APP.present({...fake,deck:{slides:[active]}},active.id);
  }});
  const modal=APP.modal({title:title(),body,cls:'wide',buttons:actions,onClose:()=>observer.disconnect()});
  observer.observe(viewer);
  render();
}

function editor(){
  const ed=$('#editor'), c=S.current;
  if(!ed||S.view!=='editor'||!c)return;
  const slide=c.deck?.slides[S.sel];
  let bar=$('#cp-deck-bar',ed);
  if(!isCopy(slide)){
    bar?.remove();
    return;
  }
  if(!bar){
    bar=element('div','ss-bar ss-deck-bar');
    bar.id='cp-deck-bar';
    const after=$('#ss-bar',ed)||$('.topbar',ed);
    if(after)after.after(bar);else ed.prepend(bar);
  }
  const source=element('span','tg');
  source.textContent=title();
  const info=element('span');
  info.textContent=T('Editable copy','편집 가능한 사본','可編輯副本')+(slide.profileSource?.page?' · '+slide.profileSource.page:'');
  const grow=element('span','grow'), tools=element('div','sd-edit');
  bar.replaceChildren(source,info,grow,tools);
  const all=c.deck.slides.filter(isCopy);
  if(isCanvas(slide)){
    const design=D.control(tools,D.number(slide),true,()=>D.switcher(items(c,all.filter(isCanvas)),D.number(slide),(n,changes)=>{
      if(S.current!==c||S.view!=='editor')return;
      const replacements=new Map(changes.map(({slide:previous})=>[previous,D.apply(previous,n,true)]));
      APP.ed?.checkpoint?.();
      if(changes.length===1)S.sel=c.deck.slides.indexOf(changes[0].slide);
      c.deck.slides=c.deck.slides.map(previous=>replacements.get(previous)||previous);
      if(APP.ed)APP.ed.sel=[];
      APP.touch(c);
      APP.ed?.checkpoint?.();
      APP.renderEditorAll();
    },true,slide.id,true));
    design.dataset.profileEditorStyle='';
  }
  const ppt=button('PPTX',()=>{
    const shown=visible(all), scopes=[];
    if(!slide.hidden)scopes.push({slides:[slide],name:T('Current slide','현재 슬라이드','目前投影片')});
    if(shown.length>(slide.hidden?0:1))scopes.push({slides:shown,name:T('Visible Company Profile copies','표시되는 회사 소개 사본','可見的公司簡介副本')});
    exportDialog(c,scopes,{stored:true});
  });
  ppt.disabled=!visible(all).length;
  ppt.dataset.profileEditorExport='';
  tools.append(ppt);
}

APP.profileDesign={preview,copy,gallery,page,editor};
})(window.APP);
