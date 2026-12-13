// Shared editorial geometry for the source deck, recovered pages and directory.
// Only update reversible canvas properties. Keep the original objects, groups,
// data series, image aspect ratios and connector paths intact.
(function (APP) {
'use strict';
const measure=document.createElement('canvas').getContext('2d');
const sans="'Inter','Andes Sans KR','Noto Sans',Arial,sans-serif";
const body="'Noto Sans','Inter','Andes Sans KR',sans-serif";
const width=(s,font,size,bold)=>{
  measure.font=(bold?'700 ':'400 ')+size+'px '+font;
  return measure.measureText(s).width;
};
function fit(o,room,size,font,bold){
  const texts=typeof o.text==='string'?[o.text]:Object.values(o.text||{});
  let longest=1;
  for(const text of new Set(texts)){
    if(!text||typeof text!=='string')continue;
    for(const line of APP.plainText(text).split('\n'))longest=Math.max(longest,width(line,font,size,bold));
  }
  return +(size*Math.min(1,room/longest)).toFixed(2);
}
// Imported PowerPoint runs override their container. Match the native fields
// to the run styles so the editor and both export paths use the same metrics.
function format(o,rich,attrs){
  Object.assign(o,attrs);
  o.text=rich(o.text,css=>{
    if(attrs.color)css=css.replace(/(^|;)\s*color:\s*#[a-f\d]{6}/gi,'$1color:'+attrs.color);
    if(attrs.fs)css=css.replace(/font-size:\s*[\d.]+px/g,'font-size:'+attrs.fs+'px');
    if(attrs.font)css=css.replace(/font-family:(?:&#x27;|[^;])+/g,'font-family:'+attrs.font.replace(/'/g,'&#x27;'));
    if(attrs.align)css=css.replace(/text-align:\s*\w+/g,'text-align:'+attrs.align);
    return css;
  });
}
function heading(s,p,{rich,mix}){
  const a=s.data.objs, n=p.n;
  const head=a.filter(o=>o.moduleLabel==='Title and subtitle'&&!o.designAddon);
  const title=head.find(o=>o.name==='Case_Title'||o.name==='Title'||(o.text&&o.fs>25));
  if(!title)return;
  const section=head.find(o=>o.text&&o!==title&&o.y<45);
  const lead=head.find(o=>o.text&&o!==title&&o.y>=90);
  const picture=head.find(o=>o.type==='image');
  const trim=name=>a.find(o=>o.designAddon&&o.name==='Style · '+name);
  const banner=trim('Masthead'), intro=trim('Context');
  const classic=title.type==='text', compact=title.name==='Title';
  const edge=compact?42:classic?58:44;
  const align=n===8&&!picture?'center':'left';
  const right=picture?picture.x-24:1280-edge;
  const start=edge+(n===9?19:0);
  const bottom=compact?130:classic?151:143;
  const rule=head.find(o=>o.name==='Header_Rule'||o.type==='line');
  const accent=head.find(o=>/^(?:Title accent|Green title rule)$/.test(o.name));
  const gold=head.find(o=>o.name==='Gold title rule');
  const place=(o,x,y,w,h,fill)=>{if(o)Object.assign(o,{x,y,w,h,fill});};
  if(banner)banner.h=bottom;
  if(intro)Object.assign(intro,{y:bottom-43,h:43});
  if(!lead&&intro){intro.op=0;banner.h=bottom;}
  place(trim('Edge'),0,0,8,bottom,p.gold);
  place(trim('Hairline'),edge,39,1280-edge*2,1.5,p.ink);
  place(trim('Signal'),edge,19,4,bottom-37,p.gold);
  place(trim('Square'),edge,19,15,15,p.blue);
  const stroke=n===5?p.gold:n===4?p.ink:p.rule;
  if(rule){
    if(banner)rule.op=0;
    else if(rule.type==='line')Object.assign(rule,{x1:edge,x2:1280-edge,y1:bottom,y2:bottom,line:stroke,lw:1});
    else place(rule,edge,bottom-1,1280-edge*2,1,stroke);
  }
  const tag=n===1?edge+67:n===4?edge+26:start;
  if(n===1){
    place(accent,edge,24,37,6,p.accent);
    place(gold,edge+41,24,14,6,p.gold);
  }else if(n===8){
    place(accent,606,bottom-2,45,3,p.accent);
    place(gold,655,bottom-2,19,3,p.gold);
  }else if([2,6].includes(n)){
    place(accent,edge,bottom-2,54,3,p.accent);
    place(gold,edge+58,bottom-2,16,3,p.gold);
  }else {
    if(accent)accent.op=0;
    if(gold)gold.op=0;
  }
  const set=(o,x,mid,h,size,font,color,bold)=>{
    if(!o)return;
    const pad=o.type==='text'?6:0, room=right-x;
    const fs=fit(o,room*.975,size,font,bold);
    format(o,rich,{x:x-pad,y:mid-h/2,w:room+pad*2,h,fs,font,color,bold,align,valign:'m',lh:1.14});
  };
  const titleSize=[0,43,44,43,48,46,38,46,43,44,44][n];
  const level=compact?63:lead?(n===10?74:68):83;
  set(section,tag,compact?23:26,26,14,n===6?p.titleFont:sans,banner?mix('#FFFFFF',p.accent,.29):p.accent,true);
  set(title,start,level,62,compact?40:titleSize,p.titleFont||sans,banner?'#FFFFFF':p.ink,true);
  set(lead,start,bottom-22,34,19,body,intro?p.ink:banner?mix('#FFFFFF',p.deep,.12):p.muted,false);
}
function footer(s,p,{rich}){
  const a=s.data.objs, parts=a.filter(o=>o.moduleLabel==='Footer and source'&&o.text);
  if(!parts.length)return;
  for(const o of parts)format(o,rich,{fs:13,y:688,h:24,valign:'m',color:p.muted});
  a.splice(1,0,{id:s.id+'-style-baseline',designAddon:true,name:'Style · Footer rule',
    grp:parts[0].grp,moduleLabel:parts[0].moduleLabel,type:'shape',shape:'rect',locked:true,
    x:44,y:683,w:1192,h:1,lw:0,fill:p.rule});
}
function table(o,p,{rich,mix}){
  // The source uses editable cells with independent line objects and hard
  // line breaks. Keep its rows, columns and all text runs in place.
  if(o.sourcePrimitive==='table-cell-border'){
    o.line=p.rule;
    if(o.x1===o.x2)o.op=0;
    else o.lw=.75;
    return;
  }
  const cell=o.sourceTableCell;
  if(!cell||o.sourcePrimitive!=='table-cell')return;
  const header=cell.row===0, directory=cell.tableName==='Case_Index';
  const flat=p.n===4||p.n===10;
  const band=mix(p.bg,p.blue,p.dark?.105:.055);
  o.fill=header?p.deep:cell.row%2&&!flat?band:p.bg;
  o.valign='m';
  const pad=directory?17:o.w>=200?11:7;
  if(!o.text)return;
  const color=header?'#FFFFFF':cell.column===0?p.ink:directory&&cell.column===2?p.accent:p.ink;
  const lines=(o.sourceTextPlain||'').split('\n');
  const bold=/font-weight:700/.test(o.text.en||'');
  const longest=Math.max(1,...lines.map(line=>width(line,body,o.fs,bold)));
  const fs=+(o.fs*Math.min(1,(o.w-pad*2)*.98/longest)).toFixed(2);
  format(o,rich,{color,fs});
  o.text=rich(o.text,style=>style.replace(/^padding:[\d.px ]+/,'padding:0px 2px 0px '+pad+'px'));
}
// Specification groups contain a heading, a full panel and several nested
// item frames. Use the existing frames as row dividers within each module.
function specifications(a,p,{rich,mix}){
  const byName=new Map(a.filter(o=>o.name&&!o.recoveredFrom).map(o=>[o.name,o]));
  for(const [name,header] of byName){
    if(!name.endsWith('_Header'))continue;
    const base=name.slice(0,-7);
    const panel=byName.get(base+'_Frame'), title=byName.get(base+'_Title');
    if(!panel||!title?.text||!byName.has(base+'_Item_1_Frame'))continue;
    const primary=header.fill===p.green;
    const plain=[4,5,10].includes(p.n);
    const accent=primary?p.accent:p.blue;
    const field=plain?p.bg:mix(p.bg,accent,p.dark?.105:.048);
    Object.assign(panel,{fill:field,lw:0});
    const inset=plain?2:12;
    const x=panel.x+inset,w=panel.w-inset*2;
    const solid=[3,7].includes(p.n);
    if(solid)Object.assign(header,{fill:primary?p.green:p.deep,lw:0});
    else Object.assign(header,{fill:accent,h:plain?2.2:2,lw:0,y:panel.y});
    format(title,rich,{x,w,y:title.y+(solid?0:3),color:solid?'#FFFFFF':accent,align:'left',
      fs:fit(title,w*.98,title.fs,body,true)});
    for(let index=1; ;index++){
      const id=base+'_Item_'+index;
      const row=byName.get(id+'_Frame'),label=byName.get(id+'_Label');
      if(!row||!label?.text)break;
      Object.assign(row,{x,w,h:.85,fill:mix(field,p.ink,p.dark?.20:.15),lw:0});
      if(index===1&&solid)row.op=0;
      const lines=label.sourceTextPlain?.split('\n')||[];
      const fs=lines.length>1?label.fs:fit(label,w*.985,label.fs,body,false);
      format(label,rich,{x,w,align:'left',color:p.ink,fs});
    }
  }
}
// Keep the source ownership key and every software component in sync,
// including the near-identical source swatches used for a single class.
function software(a,p,{mix,rich}){
  const tint=c=>mix(p.bg,c,p.dark?.36:.29);
  const production=tint('#239B75'), reference=tint('#9580D3');
  const colors={'#A9CE91':production,'#A9D18E':production,'#C5E0B4':reference,
    '#C6DEB5':reference,'#F8CBAD':tint('#F39F26'),'#9DC3E6':tint('#358FE1'),
    '#BDD7EE':p.soft,'#E2EFDA':p.soft,'#E2F0D9':p.soft};
  for(const o of a){
    if(!/^(RU_network_processor_|Metanoia_baseband_|Class_\d+_marker)/.test(o.name))continue;
    if(colors[o.fill])o.fill=colors[o.fill];
    if(o.lw)o.line=p.rule;
    if(o.text)format(o,rich,{color:p.ink});
  }
}
function technical(a,p,helpers){
  const {rich,mix}=helpers;
  if(a.some(o=>o.name==='Source_classification'))software(a,p,helpers);
  for(const o of a){
    // The gain caption sits on a fixed bright green part of the image.
    if(o.name==='Gain'&&o.moduleLabel==='Power'&&o.text)
      format(o,rich,{color:'#102946',align:'center'});
    if(/^(ACE_Definition_Source|Wrapper_Code_\d+)$/.test(o.name)&&o.text){
      const font='Consolas, monospace';
      const lines=(o.sourceTextPlain||'').split('\n');
      const max=Math.max(...lines.map(t=>width(t,font,20,false)),1);
      const fs=+Math.min(19,o.w*19.3/max,o.h/(lines.length*1.32)).toFixed(2);
      format(o,rich,{fs,font});
      o.text=rich(o.text,css=>css.replace('line-height:1.2','line-height:1.32'));
    }
    // Grid lines recede behind high-contrast bars. Legend keys share the
    // same primitive type and palette as their corresponding series.
    if(o.sourcePrimitive==='chart-axis')o.line=p.rule;
    if(o.sourcePrimitive==='chart-bar'){
      if(o.fill===p.deep)o.fill=p.dark?mix(p.blue,p.bg,.20):p.deep;
      if(o.fill===p.green)o.fill=p.dark?mix(p.accent,'#65E0B7',.5):'#078874';
      if(o.text&&o.fs){
        const size=fit(o,o.w*.96,Math.min(14.5,o.h*.78),o.font||body,false);
        if(size>o.fs)o.fs=size;
      }
    }
  }
}
// Recover spare space in small diagram cells without touching the geometry
// of the drawing. Leave a margin around the longest line for Office fonts.
function labels(o,rich){
  if(o.type!=='shape'||o.rot||!o.text||!(o.fs>0&&o.fs<11))return;
  const src=typeof o.text==='string'?o.text:o.text.en;
  if(!src)return;
  const lines=(o.sourceTextPlain||src.replace(/<br\s*\/?>/gi,'\n')).split('\n');
  const pad=2*(o.pad||0), font='Arial, sans-serif';
  const bold=!!o.bold||/font-weight:700/.test(src);
  const widest=Math.max(1,...lines.map(t=>width(t,font,11,bold)));
  const size=+Math.min(11,(o.h-pad)/(1.31*lines.length),10.25*(o.w-pad)/widest).toFixed(2);
  if(size>o.fs+.35)format(o,rich,{fs:size,font});
}
// ITE's six short application labels leave room for two stacked photographs
// and a substantially larger, still fully editable peripheral diagram.
function peripheral(a){
  const diagram=a.filter(o=>o.sourceRedraw?.assetId==='ssv2-st-ite-p30-3');
  const frame=diagram.find(o=>o.id.endsWith('-001'));
  if(diagram.length!==12||!frame?.h)return;
  const get=n=>a.find(o=>o.id==='v2p30-'+n);
  const text=Array.from({length:6},(_,i)=>get(23+i));
  if(!text.every(o=>o?.type==='text')||!Array.from({length:12},(_,i)=>get(7+i)).every(Boolean))return;
  Object.assign(get(7),{y:173,h:91});
  text.forEach((o,i)=>{
    const label=i<2;
    const x=82+382*(label?0:1+i%2),y=201+35*(label?i:Math.floor(i/2)-1);
    if(label)get(8+i).op=0;
    else Object.assign(get(8+i),{x,y:y-3});
    Object.assign(o,{x:label?x:x+10,y:y-18,w:340,h:36,fs:i===0?23:20,bold:i===0,valign:'m'});
  });
  for(const [index,y,h] of [[17,282,138],[18,435,210]]){
    const image=get(index),w=h*image.w/image.h;
    Object.assign(image,{x:331-w/2,y,w,h});
    get(index-3).op=0;
  }
  get(16).op=0;
  const {x,y,w,h}=frame, factor=364/h;
  for(const o of diagram){
    o.x=924+(o.x-x-w/2)*factor;
    o.y=282+(o.y-y)*factor;
    for(const k of ['w','h','fs','pad'])if(o[k])o[k]*=factor;
  }
}
function legacy(a,p,{mix,rich}){
  peripheral(a);
  const cards=a.filter(o=>o.shape==='rrect'&&!o.text&&!o.recoveredFrom&&o.w>170&&o.h>60&&
    (o.grp?.includes('-card-')||o.y===148||(o.w>1180&&o.y>165&&o.y<180)));
  const flat=[4,5,10].includes(p.n);
  for(const card of cards){
    const prose=a.some(o=>o.grp===card.grp&&o.type==='text'&&o.text);
    const field=prose?mix(p.bg,p.accent,p.dark?.075:.055):p.bg;
    card.fill=flat?p.bg:field;
    card.lw=flat||prose?0:1;
    card.line=p.rule;
    if(prose&&flat){
      // A narrow rail replaces the surrounding border without moving any
      // diagrams, bullets, annotations or attachment anchors.
      card.w=3;
      card.fill=p.accent;
    }
  }
  for(const o of a){
    labels(o,rich);
    // Leave room for PowerPoint font substitution in the Crypto Engine
    // row and the Flash (byte) plot without moving their center lines.
    const width=o.id==='v2p24-94'?120:o.id==='v2p63-98'?130:0;
    if(o.type==='text' && o.w<width)
      Object.assign(o,{x:o.x+(o.w-width)/2,w:width,align:'center'});
    if(o.id==='v2p63-152' && o.type==='text' && o.w<102)o.w=102;
    if(o.shape==='ellipse'&&o.w===4&&o.h===4)Object.assign(o,{w:6,h:6,x:o.x-1,y:o.y-1,fill:p.accent});
    if(o.type==='table'&&o.y>190&&o.y<205&&o.h>410){
      Object.assign(o,{y:175,h:467});
      if(o.w>1100)Object.assign(o,{x:58,w:1164});
    }
  }
}
function overview(a,p,{mix}){
  // A user may have changed stacking order in the editor.
  const group=key=>a.filter(o=>o.moduleLabel===key&&!o.designAddon)
    .sort((a,b)=>Number(a.id.split('-').at(-1))-Number(b.id.split('-').at(-1)));
  const [company,logo,name]=group('Company and logo');
  const [panel,heading,band,processor,note]=group('Case summary');
  if(company?.type!=='shape'||!name?.text||panel?.type!=='shape'||!heading?.text||
      band?.type!=='shape'||!processor?.text||!note?.text)return;
  const rule=a.find(o=>o.name==='Style · Summary');
  if(rule)Object.assign(rule,{y:171,h:1,fill:p.rule});
  const mark=a.find(o=>o.name==='Title accent');
  if(mark)Object.assign(mark,{x:56,y:169,h:4,w:66});
  Object.assign(company,{x:56,y:232,w:310,h:316,fill:p.deep,lw:0});
  Object.assign(panel,{x:385,y:232,w:839,h:316,fill:mix(p.bg,p.blue,p.dark?.10:.05),lw:0});
  Object.assign(name,{x:68,y:342,w:286,h:75,fs:39,valign:'m',color:'#FFFFFF'});
  if(logo?.type==='text')Object.assign(logo,{x:68,y:414,w:286,h:33,fs:15,bold:false,color:mix('#FFFFFF',p.deep,.20)});
  Object.assign(heading,{x:419,y:274,w:770,h:62,fs:36,color:p.ink});
  Object.assign(band,{x:425,y:354,w:102,h:4,fill:p.accent});
  Object.assign(processor,{x:419,y:379,w:770,h:51,fs:25,color:p.ink});
  Object.assign(note,{x:419,y:448,w:770,h:76,fs:18,color:p.muted});
}
// Cover, section dividers and closing page. The photo contains opaque white
// squares, so give it a paper field in the inverse layouts.
function poster(s,p,{mix,rich}) {
  const nodes=s.data.objs, {n}=p;
  const find=name=>nodes.find(o=>o.name===name);
  const cover=!!find('Title_Line_1'), section=!!find('Section_Title');
  const reverse=n===2||n===8, split=p.dark||n===3, wide=n===7;
  const centered=n===5||n===8;
  const left=reverse?578:56, side=reverse?45:775, width=654;
  const titleColor=wide||n===3?'#FFFFFF':p.ink;
  const accent=n===3||wide?p.gold:p.accent;
  const inset=split?mix('#FFFFFF',p.deep,.025):p.bg;
  const artwork=find('Source_Cover_Artwork')||find('Closing_Artwork');
  const extras=[];
  function rect(key,x,y,w,h,fill) {
    extras.push({id:s.id+'-poster-'+key,designAddon:true,locked:true,grp:s.id+'-trim',
      name:'Style · '+key,moduleLabel:'Design accents',type:'shape',shape:'rect',x,y,w,h,fill,lw:0});
  }
  function place(name,x,y,w,h,fill) {
    const o=find(name);
    if(o)Object.assign(o,{x,y,w,h,...(fill?{shape:'rect',fill,op:1}:{})});
    return o;
  }
  function label(name,x,y,w,h,size,color,align='left',title=false) {
    const o=place(name,x,y,w,h);
    if(!o)return;
    const font=title&&p.titleFont||o.font;
    measure.font='700 '+size+'px '+font;
    const longest=Math.max(1,...(o.sourceTextPlain||'').split('\n').map(t=>measure.measureText(t).width));
    const fs=+(size*Math.min(1,.975*w/longest)).toFixed(2);
    Object.assign(o,{font,fs,align,color,lh:1.12});
    o.text=rich(o.text,css=>{
      if(title&&p.titleFont)css=css.replace(/font-family:(?:&#x27;|[^;])+/g,'font-family:'+font);
      return css.replace(/font-size:[.\d]+px/g,'font-size:'+fs+'px').replace(/color:#[\da-f]+/ig,'color:'+color)
        .replace(/text-align:\w+/g,'text-align:'+align).replace(/line-height:[.\d]+/g,'line-height:1.12');
    });
  }
  if(split) {
    rect('Paper',reverse?0:730,0,550,664,section?inset:'#FFFFFF');
    if(n===3)rect('Feature',0,0,730,664,p.deep);
    if(n===6)for(let i=0;i<14;i++)rect('Tick '+i,16,44+44*i,i%3?4:12,1.5,p.rule);
  }
  if(wide)rect('Panorama',0,136,1280,516,p.deep);
  if(n===4)rect('Grid',56,132,1168,3,p.blue);
  if(n===10)rect('Masthead',56,132,1168,2,p.ink);
  if(n===5||n===8)rect('Divide',reverse?534:746,170,1.5,404,n===5?p.gold:p.rule);
  // Inverse slides share a single white field for both transparent logos.
  for(const o of nodes)if(o.designAddon&&/^Style · Mat /.test(o.name))o.op=0;
  const bx=split?side:centered?left+width/2-87:left;
  place('Andes_Wordmark',bx,42,174,59);
  place('RISC_V_Wordmark',side+(centered?143:286),58,174,28);
  if(artwork){
    const w=wide?494:split?486:474, h=w*artwork.h/artwork.w;
    place(artwork.name,side+230-w/2,(wide?394:370)-h/2,w,h);
  }
  const marker=cover?'Accent_Line':section?'Section_Accent':'Accent_End';
  const top=cover?181:section?239:261;
  const x=centered?left+width/2-52:left;
  place(marker,x,top,71,6,accent);
  place('Title accent',x+77,top,27,6,n===3||wide?'#FFFFFF':p.gold);
  if(n===4){
    place(marker,x,top-12,18,18,p.blue);
    place('Title accent',x+24,top-12,18,18,p.gold);
  }else if(n===9){
    place(marker,27,top,5,cover?284:190,p.gold);
    place('Title accent',27,top-25,5,18,p.accent);
  }
  const align=centered?'center':'left';
  const title=(name,y,h,size,c=titleColor)=>label(name,left,y,width,h,size,c,align,true);
  if(cover){
    const size=[0,69,69,68,75,72,62,74,66,68,74][n];
    title('Title_Line_1',211,82,size);
    title('Title_Line_2',297,82,size);
    title('Title_Line_3',383,82,size,accent);
    label('Marketing_Division',left,522,width,40,24,titleColor,align);
    label('Company_Name',left,562,width,34,20,n===3||wide?mix('#FFFFFF',p.deep,.2):p.muted,align);
  }else if(section){
    title('Section_Title',263,209,78);
    place('Column_Rule',reverse?534:746,170,1,404,p.rule);
    if(n!==1&&find('Column_Rule'))find('Column_Rule').op=0;
    for(let j=0;j<3;j++){
      const y=174+j*138;
      label('Area_'+j,side,y,460,46,30,split?p.deep:wide?'#FFFFFF':p.ink);
      label('Examples_'+j,side,y+48,460,42,21,split?mix(p.deep,'#FFFFFF',.16):wide?mix('#FFFFFF',p.deep,.2):p.muted);
      place('Section_Rule_'+j,side,y+110,460,1,split?mix('#FFFFFF',p.deep,.23):wide?mix(p.deep,'#FFFFFF',.33):p.rule);
    }
  }else{
    title('Closing_Title',280,130,105);
    label('Company',left,430,width,48,29,n===3||wide?mix('#FFFFFF',p.deep,.2):p.muted,align);
  }
  rect('Footer',44,683,1192,1,p.rule);
  label('Footer_Confidential',44,688,800,24,13,p.muted);
  label('Footer_Source_Page',880,688,356,24,13,p.muted,'right');
  nodes.splice(1,0,...extras);
}
APP.refineStory=function(s,p,helpers){
  const a=s.data.objs;
  if(a.some(o=>o.name==='Case summary panel'))return overview(a,p,helpers);
  if(a.some(o=>o.name==='Andes_Wordmark'))return poster(s,p,helpers);
  if(!a.some(o=>o.moduleLabel==='Title and subtitle'))return;
  heading(s,p,helpers);
  if(a.some(o=>o.name==='Case_Title')){
    footer(s,p,helpers);
    technical(a,p,helpers);
    specifications(a,p,helpers);
    for(const o of a)if(o.sourcePrimitive?.startsWith('table-cell'))table(o,p,helpers);
  }else legacy(a,p,helpers);
};
})(window.APP);
