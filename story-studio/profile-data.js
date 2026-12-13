/* Company Profile data graphics. Keep every source cell, series, annotation
 * and legend in its original group so Apply / Undo and export use one model. */
(function (APP) {
'use strict';
const font='Arial, sans-serif';
const measure=document.createElement('canvas').getContext('2d');
const label=o=>APP.plainText(typeof o.text==='string'?o.text:o.text?.en||'');
const visible=o=>!o.hidden && o.op!==0;
// Wingdings check marks and private-use arrows have no reliable fallback
// in offline browsers. Normalize only the imported runs using those codes.
function symbols(o) {
  if(!o.text?.en)return;
  const before=o.text.en;
  const after=before.replace(/(<span\b[^>]*Wingdings[^>]*>)ü/gi,'$1✓')
    .replace(/\uf0e0/g,'→').replace(/\uf0e8/g,'➔');
  if(before!==after)o.text={...o.text,en:after};
}
const xywh=(x,y,w,h)=>({x,y,w,h});

// Measure paragraphs at a fixed em size. The source stores every change of
// emphasis as a span, but line wrapping is shared by the entire paragraph.
function linesOf(o,bold) {
  const raw=typeof o.text==='string'?o.text:o.text?.en||'';
  const paragraphs=raw.split(/<\/div>\s*<div\b[^>]*>|<br\s*\/?>|\n/gi)
    .map(s=>APP.plainText(s).trim().split(/\s+/));
  measure.font=(bold?'700 ':'400 ')+'100px '+font;
  const lengths=paragraphs.map(row=>row.map(word=>measure.measureText(word).width/100));
  const count=width=>lengths.reduce((sum,row)=>{
    let x=0,n=1;
    for(const len of row){
      if(x && x+.28+len>width){n++;x=0;}
      if(len>width){n+=Math.ceil(len/width)-1;x=len%width;}
      else x+=len+(x ? .28 : 0);
    }
    return sum+n;
  },0);
  count.word=Math.max(0,...lengths.flat());
  return count;
}

function typeset(o,rich,fs,ink,{bold=false,align,lh=1.11,pad=0,emphasis}={}) {
  fs=+fs.toFixed(2);
  Object.assign(o,{font,fs,color:ink,lh,bold,valign:'m',pad:0,padL:0});
  if(align)o.align=align;
  if(!o.text)return;
  o.text=rich(o.text,css=>{
    const raised=/vertical-align/.test(css);
    return css.replace(/(^|;)\s*(font-family|font-size|letter-spacing|padding|margin(?:-left)?|line-height|white-space|text-align|color)\s*:\s*((?:&#x27;|[^;])*)/ig,
      (_,start,prop,value)=>start+prop+':'+({
        'font-family':font,'letter-spacing':'normal','font-size':(raised ? .72 : 1)*fs+'px',padding:'0 '+pad+'px',
        margin:'0','margin-left':'0','line-height':lh,'white-space':'normal',
        'text-align':align||value,color:emphasis?.(value)||ink
      })[prop.toLowerCase()]);
  });
}

function revisionRows(cells) {
  const last=cells.filter(o=>o.sourceTableCell.column===2&&o.sourceTableCell.row>0);
  const count=last.map(o=>linesOf(o,false));
  let fs=16, heights, needed;
  do {
    heights=count.map(n=>n(900/fs)*fs*1.15+8);
    needed=heights.reduce((sum,h)=>sum+h,0);
    if(needed<=486 || fs<11)break;
    fs-=.25;
  } while(true);
  const extra=Math.min(24,Math.max(0,(486-needed)/Math.max(1,last.length)));
  const rows=[{y:108,h:48}];
  for(const h of heights)rows.push({y:rows.at(-1).y+rows.at(-1).h,h:h+extra});
  const x=[48,154,284,1232];
  for(const o of cells){
    const {column,row}=o.sourceTableCell;
    if(rows[row] && x[column+1])Object.assign(o,{x:x[column],w:x[column+1]-x[column]},rows[row]);
  }
  return fs;
}

// The benchmark headings and revision notes were separate text boxes in
// the source. Reserve space outside their rows before fitting cell text.
function tableLayout(cells,objs,id,page,p,rich) {
  const item=n=>objs.find(o=>o.id.endsWith('-o'+String(n).padStart(5,'0')));
  function moveNote(n,box,fs) {
    const o=item(n);
    if(!o||!visible(o))return;
    Object.assign(o,box);
    typeset(o,rich,fs,p.muted,{align:'left'});
  }
  const top=Math.min(...cells.map(o=>o.y));
  const bottom=Math.max(...cells.map(o=>o.y+o.h));
  if(page===323 || page===32) {
    const [y,h]=page===32?[410,143]:({4:[148,116],7:[268,77],10:[405,116],11:[525,77]})[id]||[];
    if(h&&bottom>top)for(const o of cells){
      o.y=y+(o.y-top)*h/(bottom-top);
      o.h*=h/(bottom-top);
    }
    if(page===323 && (id===4||id===10)){
      const o=item(id===4?122:234);
      if(o){
        Object.assign(o,xywh(51,y-43,1178,38));
        typeset(o,rich,23,p.ink,{bold:true,align:'left'});
      }
    }
  }else if(page===303) {
    for(const o of cells){o.h=147;o.y=228;}
    const detail=item(16);
    if(detail)detail.w=Math.min(detail.w,1030-detail.x);
  }else if([36,37,38].includes(page)){
    // An empty page-number outline on the master has no associated content.
    const outline=item({36:304,37:252,38:44}[page]);
    if(outline&&!outline.text&&outline.fill==='none')outline.op=0;
    if(page===36){
      const note=cells.find(o=>o.w>1000);
      if(note)note.h=Math.max(note.h,650-note.y);
    }
    if(page===37)moveNote(253,xywh(1080,629,130,24),14);
  }else if(page===217&&id===35){
    const note=item(247);
    if(note){
      note.x+=28;
      note.y-=5;
      typeset(note,rich,18,p.accent,{align:'left'});
    }
  }else if(page===216||page===242){
    // These labels sit at the bottom of three differently sized outlines
    // over a fixed light plate. Preserve their bottom alignment.
    for(const i of [611,612,613]){
      const o=item(i);
      if(!o)continue;
      o.color='#102D48';
      o.text=rich(o.text,css=>css.replace(/color:#[a-f0-9]{6}/ig,'color:'+o.color));
    }
  }else if([197,199,342].includes(page)){
    moveNote({197:88,199:75,342:66}[page],xywh(978,Math.min(630,bottom+5),246,24),15);
  }else if([117,321].includes(page)){
    const note=cells.find(o=>o.sourceTableCell.row>0&&o.w>1000);
    if(note)note.h=Math.max(note.h,651-note.y);
    if(page===321){
      if(note)note.w-=155;
      moveNote(57,xywh(1090,620,140,30),14);
    }
  }else if([128,129,165,166,179,180,198].includes(page)){
    // Dense PPA tables may have collapsed row heights. Expand only the
    // table, using the room reserved above the footer, including its rules.
    const scale=Math.max(1,Math.min(1.28,(629-top)/Math.max(1,bottom-top)));
    for(const o of cells){o.y=top+(o.y-top)*scale;o.h*=scale;o.fs=(o.fs||16)*scale;}
    for(const o of objs){
      if(o.sourceShapeId!==id||o.sourcePrimitive!=='table-cell-border'||!visible(o))continue;
      o.y1=top+(o.y1-top)*scale;o.y2=top+(o.y2-top)*scale;
    }

    const note=cells.find(o=>o.sourceTableCell.row>0&&o.w>1000);
    if(note){
      note.h=Math.max(note.h,Math.min(97,651-note.y));
      note.fs=15;
    }
  }
}

function tables(objs,page,p,{rich,mix,paint,luminance}) {
  const byTable=new Map();
  for(const o of objs){
    if(!visible(o)||!o.sourceTableCell)continue;
    if(!byTable.has(o.sourceShapeId))byTable.set(o.sourceShapeId,[]);
    byTable.get(o.sourceShapeId).push(o);
  }
  if(!byTable.size)return;
  const {text}=paint(p);
  const diagram=[17,35,115,183,184,212,213,216,217,218,232,242,268,278,303].includes(page);
  const history=page>=2&&page<=8;
  const compact=[82,151,152].includes(page);
  const plain=p.dark?mix(p.bg,p.soft,.21):'#FFFFFF';
  const stripe=mix(plain,p.blue,p.dark?.079:.052);
  const muted=mix(plain,p.blue,p.dark?.14:.1);
  const results=mix(plain,p.accent,p.dark?.13:.09);
  const neutral=new Set(['none','#ffffff','#e9f0f6',p.bg,p.soft,plain,mix(p.bg,p.soft,.4),mix(p.bg,p.soft,.55),
    mix(p.soft,p.bg,.48),mix('#FFFFFF',p.blue,.07)].map(c=>c.toLowerCase()));
  for(const [id,cells] of byTable){
    tableLayout(cells,objs,id,page,p,rich);
    const historySize=history?revisionRows(cells):0;
    const left=Math.min(...cells.map(o=>o.x));
    const width=Math.max(...cells.map(o=>o.x+o.w))-left;
    const resultColumns=new Set(cells.filter(o=>o.sourceTableCell.row===0&&/^(speedup|improvement|.* ratio)$/i.test(label(o).trim()))
      .map(o=>o.sourceTableCell.column));
    const borders=objs.filter(o=>o.sourceShapeId===id&&o.sourcePrimitive==='table-cell-border'&&visible(o));
    if(!diagram||page===303)for(const o of borders) {
      if(history||compact||page===32||page===323||page===303)o.op=0;
      else {o.lw=Math.min(.85,o.lw||.7);o.line=mix(p.rule,p.bg,.24);}
    }
    for(const o of cells) {
      const {row,column}=o.sourceTableCell;
      const isNote=row>0 && o.w>width*.92 && label(o).length>50;
      const isHead=row===0&&!diagram&&page!==14&&!(page===323&&(id===7||id===11));
      const isKey=column===0&&!diagram&&!isNote&&o.w<width*.88;
      const isResult=resultColumns.has(column);
      const plainCell=neutral.has(String(o.fill).toLowerCase());
      const emphasized=isHead||isResult||isKey;
      if(page===17){
        if(row===1 || row===8)o.fill=p.deep;
        else if(!o.fill||o.fill==='none'||column===5)o.fill='#FFFFFF';
        else o.fill=mix('#FFFFFF',o.fill,.62);
      }else if(isHead)o.fill=isResult?p.green:p.deep;
      else if(page===151||page===152){
        const keyColor=column===0?p.blue:o.fill==='#7C4E51'?'#B43445':o.fill==='#87B26E'?'#28793F':'#2782D4';
        o.fill=mix(plain,keyColor,(column===0 ? .085 : .15)+(row%2 ? .04 : 0));
      }
      else if(!diagram){
        if(page===14&&isKey)o.fill=[p.green,p.deep,mix(p.deep,p.green,.52)][Math.floor(row/3)]||p.deep;
        else if(isNote)o.fill=p.bg;
        else if(isResult)o.fill=results;
        else if(plainCell)o.fill=isKey?muted:row%2?stripe:plain;
        else if(p.dark&&/^#[a-f0-9]{6}$/i.test(o.fill)&&luminance(o.fill)>.36){
          // Tint corresponding categories as a set, preserving their hue.
          o.fill=mix(p.bg,o.fill,.29);
        }
        if(history||compact||page===323){o.line=p.bg;o.lw=.55;}
      }
      if(!o.text)continue;
      const bg=/^#[a-f0-9]{6}$/i.test(o.fill)?o.fill:p.bg;
      const roadmap=page===17&&row!==1&&row!==8;
      const emphasis=value=>{
        if(roadmap)return /^#(?:364C9E|435DB9|30438C)$/i.test(value)?'#1849BD':'#101622';
        if(/^#(?:9E363F|8F3139)$/i.test(value))return luminance(bg)<.21?'#FFB4B1':'#942536';
        if(/^#(?:316E8F|5B407E|277238)$/i.test(value))return text(value,bg);
      };
      const ink=text(isHead?'#FFFFFF':isNote?'#51617C':isResult?'#35634A':'#172B53',bg);
      const align=history?(column===2?'left':'center'):isKey&&o.w>=164?'left':
        isNote?'left':isHead?'center':undefined;
      const pad=o.w<70?2:o.w<135?4:o.w<205?6:10;
      const bold=emphasized||/font-weight:700/.test(o.text.en||'');
      const rows=linesOf(o,bold);
      const dots=/^[.\s]+$/.test(label(o));
      const lh=dots ? .6 : 1.12;
      let fs=history?(isHead?16:historySize):Math.min(o.fs||16,isHead?24:isNote?15:22);
      if(page===303)fs=23;
      if(page===218)fs=Math.max(fs,11);
      if(page===323&&id!==4&&id!==10)fs=20;
      if(page===17&&row===8&&column===1)fs=16;
      const min=Math.min(fs,8);
      const space=Math.max(1,(o.w-2*pad)*.96);
      if(rows.word>0&&(isHead||page===17)&&space/rows.word>fs*.64)fs=Math.min(fs,space/rows.word);
      while(fs>min && rows(space/fs)*fs*lh>o.h-2.5)fs=Math.max(min,fs-.35);
      typeset(o,rich,fs,ink,{bold:emphasized,align,lh,pad,emphasis});
    }
  }
}

// Use the imported zero baseline, tick intervals and unit names. Rebuild the
// same clustered rectangles as Office, leaving blank workbook points blank.
function charts(slide,page,p,{rich,mix}) {
  const objs=slide.data.objs;
  const roots=objs.filter(o=>o.chartData&&visible(o));
  if(!roots.length)return;
  const extra=[];
  const ids=new Map(objs.map(o=>[Number(o.id.split('-o').pop()),o]));
  const place=(id,x,y,w,h,fs,color=p.ink,bold=true,align='center',valign='m')=>{
    const o=typeof id==='number'?ids.get(id):id;
    if(!o)return;
    typeset(o,rich,fs,color,{bold,align,lh:1.16});
    Object.assign(o,xywh(x,y,w,h),{rot:0,valign});
  };
  const rule=(o,x1,y1,x2,y2,line,lw=1)=>{if(o)Object.assign(o,{x1,y1,x2,y2,line,lw});};
  const barColor=({fill})=>({
    '#648CA8':p.blue,'#177278':p.accent,'#AA6368':p.dark?'#FFA2A8':'#AE4556',
    '#804A4E':p.dark?'#FFAAAD':'#A04854','#2D8353':p.dark?'#88E9A9':'#237044',
    '#A1BACB':p.dark?'#9FC3DD':'#497995'
  })[fill]||fill;
  function caption(root,x,y,w,size) {
    const name=root.chartData.series[0].name;
    extra.push({id:root.id+'-metric',grp:root.grp,designAddon:true,locked:true,moduleLabel:root.moduleLabel,
      name:'Benchmark metric',type:'shape',shape:'rect',fill:'none',lw:0,...xywh(x,y,w,29),
      fs:size,font,align:'center',valign:'m',color:p.ink,bold:true,pad:0,text:{en:name,ko:name,zh:name}});
  }
  function plot(root,x,y,w,h,size) {
    const {direction,series,minimum,maximum}=root.chartData;
    const horizontal=direction==='bar';
    const members=objs.filter(o=>o.grp===root.grp&&visible(o));
    const axes=members.filter(o=>o.sourcePrimitive==='chart-axis');
    const bars=members.filter(o=>o.chartValue!=null);
    if(!bars.length||axes.length<2)return;
    const tickSize=Math.min(size-1,h/axes.length*.87);
    const ticks=members.filter(o=>o.sourcePrimitive==='chart-bar'&&o.text&&o.align===(horizontal?'center':'right'));
    axes.forEach((axis,i)=>{
      const t=i/(axes.length-1),u=x+w*t,v=y+h*(1-t);
      const ink=i?mix(p.bg,p.muted,p.dark?.27:.21):p.muted;
      if(horizontal){
        rule(axis,u,y,u,y+h,ink,i ? .72 : 1.15);
        place(ticks[i],u-20,y+h+4,40,23,tickSize,p.muted,false);
      }else{
        rule(axis,x,v,x+w,v,ink,i ? .72 : 1.15);
        place(ticks[i],x-46,v-tickSize*.72,40,tickSize*1.44,tickSize,p.muted,false,'right');
      }
    });
    const span=horizontal?h:w;
    const count=series[0].values.length;
    const unit=span/count;
    const thickness=unit/(series.length+ (count===2?1.16:.92));
    const hasLabels=series[0].categories.length>0;
    bars.forEach(o=>{
      const s=series.findIndex(v=>v.name===o.chartSeries);
      if(s<0)return;
      const index=o.chartCategoryIndex??series[s].categories.indexOf(o.chartCategory);
      if(index<0)return;
      const offset=(horizontal?count-1-index:index)*unit;
      const start=offset+unit/2+(s-series.length/2)*thickness;
      const value=(o.chartValue-minimum)/(maximum-minimum);
      o.fill=barColor(o);
      Object.assign(o,horizontal?xywh(x,y+start,w*value,thickness):xywh(x+start,y+h*(1-value),thickness,h*value));
      if(!hasLabels)return;
      const k=members.indexOf(o),category=members[k-1],amount=members[k+1];
      if(s===0&&category?.text){
        if(horizontal)place(category,x-115,y+offset,105,unit,size,p.ink,true,'right');
        else place(category,x+offset,y+h+3,unit,26,size,p.ink,true);
      }
      if(amount?.text){
        if(horizontal)place(amount,o.x+o.w+6,o.y,64,o.h,size+1,p.ink,true,'left');
        else place(amount,o.x+o.w/2-32,o.y-size*1.6-2,64,size*1.6,size+1);
      }
    });
  }

  if(page===82){
    // Keep the two-series key together at the left of the plot.
    for(const o of objs.filter(o=>o.sourceTableCell&&visible(o))){
      const r=o.sourceTableCell.row;
      Object.assign(o,{y:110+(r?41+(r-1)*36:0),h:r===0?41:r===8?77:36});
    }
    place(75,52,507,275,40,20,p.ink,true,'left');
    for(const [id,x] of [[108,55],[110,145]]){
      const key=ids.get(id);
      if(key)Object.assign(key,xywh(x,564,16,16),{fill:barColor(key)});
      place(id+1,x+23,557,52,30,18,p.ink,true,'left');
    }
    plot(roots[0],365,495,852,122,15);
  } else if(page===151||page===152){
    const two=page===152;
    for(const o of objs.filter(o=>o.sourceTableCell&&visible(o))){
      const {row,column}=o.sourceTableCell;
      const start=two&&o.sourceShapeId===6?651:48;
      const edges=[0,264,411,581];
      Object.assign(o,xywh(start+edges[column],108+row*39,edges[column+1]-edges[column],39));
      o.fs=18;
    }
    if(two){
      place(121,48,306,581,23,14,p.muted,false,'left');
      place(122,651,306,581,23,14,p.muted,false,'left');
    }else{
      place(32,48,307,581,23,14,p.muted,false,'left');
      place(29,657,105,568,136,18.5,p.ink,false,'left','t');
      place(30,657,243,568,85,18.5,p.ink,false,'left','t');
    }
    const plots=two?[[17,116],[32,118],[31,119],[34,117],[19,141]]:[[15,70],[23,89],[18,51]];
    const step=1196/plots.length;
    plots.forEach(([shape,annotation],i)=>{
      const root=roots.find(o=>o.sourceShapeId===shape);
      if(!root)return;
      const left=42+i*step;
      caption(root,left,346,step,two?16:19);
      place(annotation,left,377,step,33,25,p.accent);
      plot(root,left+46,440,step-65,174,two?14:16);
    });
  } else if([343,346,347,348].includes(page)){
    const notes={343:[56,57],346:[8,9],347:[44,45],348:[50,51]}[page];
    for(const root of roots){
      const left=/^Coremark/i.test(root.chartData.series[0].name);
      const horizontal=root.chartData.direction==='bar';
      const x=left?48:654;
      if(page===348)place(left?52:53,x,110,578,29,21);
      else caption(root,x,110,578,21);
      const inset=horizontal?114:46;
      plot(root,x+inset,159,554-inset,215,17);
      place(notes[left?0:1],x+10,431,559,216,21,p.ink,false,'left','t');
    }
  } else if(page===23){
    for(const root of roots){
      const recording=root.sourceShapeId===14;
      const left=recording?48:656;
      place(recording?46:30,left,128,567,145,22,p.ink,false,'left','t');
      place(recording?45:28,left,285,174,30,18,p.ink,true,'left');
      const x=left+39,y=343,w=524,h=233;
      plot(root,x,y,w,h,16);
      rule(ids.get(recording?43:26),x,605,x+w-80,605,p.muted,1.6);
      place(recording?44:27,x+w-75,590,72,30,18,p.muted,false);
      if(recording){
        place(48,x+365,328,153,32,17,p.accent);
        rule(ids.get(47),x+362,347,x+w*.45,y+h*.30-4,p.accent,1.65);
      }else{
        const warning=ids.get(29);
        if(warning)warning.fill=p.deep;
        place(warning,x+363,305,158,34,18,'#FFFFFF');
        rule(ids.get(49),x,y+h*.365,x+w,y+h*.365,p.dark?'#FFAF94':'#B73A3F',2);
      }
    }
  }
  objs.push(...extra);
}

APP.refineProfileData=function(slide,p,helpers) {
  const page=slide.profileSource?.page||Number(slide.profileFrom?.slideId?.split('-p').pop());
  for(const o of slide.data.objs)if(visible(o)&&!o.designAddon)symbols(o);
  charts(slide,page,p,helpers);
  tables(slide.data.objs,page,p,helpers);
};
})(window.APP);
