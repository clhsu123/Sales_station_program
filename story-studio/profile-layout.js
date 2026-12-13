/* Company Profile re-composition. Content, object IDs and related technical
   labels stay together when the main drawing moves to a new slide frame. */
(function(APP) {
'use strict';

const hexColor = /^#[0-9a-f]{6}$/i;
const visible = o => !o.hidden && o.op !== 0;
const clean = text => APP.plainText(typeof text === 'string' ? text : text?.en || text?.ko || text?.zh || '');
const plain = o => clean(o.text);
const key = text => text.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const measure = document.createElement('canvas').getContext('2d');
const padding = [0,42,48,50,48,46,44,46,52,48,52];
function displayColor(value, bg, mix) {
  if(hexColor.test(value)) return value;
  const rgba=value?.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([.\d]+))?\)$/i);
  if(!rgba)return null;
  const color='#'+rgba.slice(1,4).map(x=>Number(x).toString(16).padStart(2,'0')).join('');
  return mix(bg,color,Number(rgba[4] ?? 1));
}

function bounds(o) {
  if (o.type === 'line') {
    return [Math.min(o.x1,o.x2),Math.min(o.y1,o.y2),Math.max(o.x1,o.x2),Math.max(o.y1,o.y2)];
  }
  return [o.x,o.y,o.x+o.w,o.y+o.h];
}

function rectangle(id, name, x, y, w, h, fill, line='none') {
  return {id:id+'-profile-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'), designAddon:true,
    type:'shape', shape:'rect', name, moduleLabel:'Slide design', grp:id+'-profile-frame',
    x,y,w,h,fill,line,locked:true,lw:line==='none'?0:1};
}

function caption(id, name, text, x, y, w, h, fs, color, align='left') {
  return {...rectangle(id,name,x,y,w,h,'none'),type:'text',text:{en:text,ko:text,zh:text},
    valign:'m',font:'Arial, sans-serif',color,bold:true,fs,align,lh:1.1,autoH:false};
}

function scaleFont(o, factor, rich) {
  if (o.fs) o.fs = +(o.fs * factor).toFixed(3);
  for (const prop of ['pad','padL']) {
    if (o[prop] != null) o[prop] *= factor;
  }
  if (o.text && factor !== 1) {
    o.text = rich(o.text, css => css.replace(/(-?[\d.]+)px/g,
      (_, pixels) => (Number(pixels) * factor).toFixed(3) + 'px'));
  }
}

function move(o, scale, dx, dy, rich) {
  for (const field of ['x','x1','x2']) if (Number.isFinite(o[field])) o[field] = o[field]*scale+dx;
  for (const field of ['y','y1','y2']) if (Number.isFinite(o[field])) o[field] = o[field]*scale+dy;
  for (const field of ['w','h']) if (Number.isFinite(o[field])) o[field] *= scale;
  scaleFont(o,scale,rich);
}

function formatBox(o, x, y, w, h, fs, color, rich, align = 'left', font = 'Arial, sans-serif') {
  Object.assign(o,{x,y,w,h,fs,pad:0,padL:0,font,color,align,valign:'m',lh:1.1,rot:0});
  o.text = rich(o.text, css => css.replace(
    /(^|;)\s*(color|font-family|font-size|font-weight|padding|line-height|text-align|white-space|margin(?:-left)?)\s*:[^;]*/gi,
    (_, prefix, prop) => prefix + prop + ':' + ({
      'color':color,'font-family':font,'font-size':fs+'px','font-weight':700,
      padding:0,'line-height':1.1,'text-align':align,'white-space':'normal',margin:0,'margin-left':0
    })[prop.toLowerCase()]));
}

function isPageMark(o, label) {
  return o.y > 665 && (label === '‹#›' || /^\d{1,3}$/.test(label) && o.w < 170);
}
function isFooterText(o, label) {
  return o.y > 659 && /taking ris[cç]-?v|subject to change|confidential|all rights reserved|^copyright/i.test(label);
}
function isSideMark(o) {
  return o.sourceLayer === 'master' && o.x > 1200 && o.y > 350 && o.y < 630;
}
function isWatermark(o) {
  return o.sourceLayer === 'layout' && o.x >= 705 && o.y > 525 && o.y < 558 &&
    o.w > 520 && o.w < 550 && o.h > 160;
}
function isLayoutRule(o) {
  return o.sourceLayer === 'layout' && o.type === 'shape' && !o.text && o.h <= 8 && o.y > 55;
}
function isCanvas(o) {
  return o.name === 'Footer background' ||
    (o.type === 'shape' && !o.text && o.x < 2 && o.y < 2 && o.w >= 1275 && o.h >= 718);
}
function isInheritedCover(slide, o) {
  return [1,52,58,294].includes(slide.profileSource?.page) && o.sourceLayer === 'layout' &&
    o.type === 'image' && o.y < 100 && o.w > 500;
}

// Some source tables store collapsed row heights. Fit all of their cell text
// into the slide, using editable cell borders and the original column spans.
function restoreTableRows(objects, rich) {
  const tables=new Map();
  for(const o of objects) {
    if(!o.sourceTableCell || !visible(o))continue;
    const bucket=tables.get(o.sourceShapeId) || [];
    bucket.push(o);
    tables.set(o.sourceShapeId,bucket);
  }
  for(const [tableId,cells] of tables) {
    if(!cells.some(o=>o.h<Math.min(20,(o.fs||16)*1.12+2) && plain(o)))continue;
    const rows=new Map();
    for(const cell of cells) {
      const group=rows.get(cell.sourceTableCell.row)||[];
      group.push(cell);
      rows.set(cell.sourceTableCell.row,group);
    }
    const ordered=[...rows.entries()].sort(([a],[b])=>a-b).map(([,row])=>row);
    const top=Math.min(...cells.map(o=>o.y));
    const end=Math.max(...cells.map(o=>o.y+o.h));
    const left=Math.min(...cells.map(o=>o.x));
    const right=Math.max(...cells.map(o=>o.x+o.w));
    const after=objects.filter(o=>{
      if(o.sourceShapeId===tableId || !visible(o))return false;
      const [x,y,r]=bounds(o);
      return y>=end-2 && y<654 && r>left+12 && x<right-12;
    });
    const afterTop=after.length?Math.min(...after.map(o=>bounds(o)[1])):655;
    const afterEnd=after.length?Math.min(700,Math.max(...after.map(o=>bounds(o)[3]))):655;
    const maxEnd=655-(afterEnd-afterTop)-(after.length?12:0);
    const usable=Math.max(end-top,Math.min(655,maxEnd)-top);
    function estimate(cell, fs) {
      const label=cell.sourceTextPlain||plain(cell);
      measure.font=fs+'px Arial, sans-serif';
      const lineCount=label.split('\n').reduce((sum,row)=>
        sum+Math.max(1,Math.ceil(measure.measureText(row).width/Math.max(12,(cell.w-16)*.90))),0);
      return lineCount*fs*1.20+5;
    }
    const baseSize=cell=>Math.min(cell.sourceTableCell.row===0?21:18,Number(cell.fs||16));
    let scale=1, heights=[];
    for(let attempt=0;attempt<8;attempt++) {
      heights=ordered.map(row=>Math.max(13,...row.map(cell=>estimate(cell,baseSize(cell)*scale))));
      const need=heights.reduce((sum,h)=>sum+h,0);
      if(need<=usable+1)break;
      scale*=Math.max(.6,(usable/need)*.98);
    }
    const borders=objects.filter(o=>o.sourceShapeId===tableId&&o.sourcePrimitive==='table-cell-border');
    borders.forEach(o=>o.op=0);
    // A merged cell can span several different-height source rows. Record
    // those boundaries before changing any of the cell positions.
    const starts=ordered.map(row=>row[0].y);
    let y=top;
    for(let index=0;index<ordered.length;index++) {
      for(const o of ordered[index]) {
        const fs=baseSize(o)*scale;
        const factor=fs/Math.max(1,o.fs||16);
        let h=heights[index];
        for(let next=index+1;next<starts.length && starts[next]<o.y+o.h-.5;next++) {
          h+=heights[next];
        }
        Object.assign(o,{y,h,fs,lh:1.12,valign:'m',pad:0,padL:0,lw:.65,line:'#D8E0E8'});
        o.text=rich(o.text, css=>css.replace(/(^|;)\s*(padding|margin|margin-left|line-height|font-size|white-space)\s*:\s*([^;]*)/gi,
          (_,prefix,prop,value)=>prefix+prop+':'+({
            padding:'2px 7px',margin:'0','margin-left':'0','line-height':'1.12',
            'font-size':Number.parseFloat(value)*factor+'px','white-space':'normal'
          })[prop.toLowerCase()]));
      }
      y+=heights[index];
    }
    const overlap=y+9-afterTop;
    if (after.length && overlap>0) for (const o of after) move(o,1,0,overlap,rich);
  }
}

// Imported text boxes often include empty paragraphs used to position type in
// PowerPoint. Remove those spacers only when rebuilding the surrounding layout.
function trimSpacers(o) {
  if (!o.text || typeof o.text!=='object') return;
  o.text={...o.text};
  for (const lang of Object.keys(o.text)) {
    if (typeof o.text[lang]==='string') {
      o.text[lang]=o.text[lang].replace(/<div [^>]+>\s*(?:<br\s*\/?>|<span [^>]+>\s*<\/span>)\s*<\/div>/gi,'');
    }
  }
}

function headline(o, box, size, color, rich, face, align='left') {
  const [x,y,w,h]=box;
  trimSpacers(o);
  Object.assign(o,{line:'none',lw:0,fill:'none',bold:true});
  formatBox(o,x,y,w,h,size,color,rich,align,face);
}

// Measure actual wrapped lines in a detached document fragment before laying
// out the body. Only inline text formatting is needed to measure the copy.
function fitCopy(o, rich, limit, leading, grow=false) {
  if(!o.text?.en || !/^<div /.test(o.text.en))return;
  const template=document.createElement('template');
  const measureBox=document.createElement('div');
  measureBox.style.cssText='position:fixed;visibility:hidden;pointer-events:none;left:-5000px;top:0;contain:layout style;word-break:keep-all;overflow-wrap:anywhere;';
  measureBox.style.width=(o.w-3)+'px';
  measureBox.style.fontFamily='Arial, sans-serif';
  measureBox.style.lineHeight=leading;
  // Count wraps at the original size. All copied runs retain their relative
  // sizes, emphasis, subscripts, indentation, and the user's actual words.
  const base=Math.max(1,o.fs);
  const format=css=>css.replace(/font-family:(?:&#x27;|[^;])+/gi,'font-family:Arial, sans-serif')
    .replace(/line-height:[^;]*/gi,'line-height:'+leading)
    .replace(/white-space:pre(?:-wrap)?/gi,'white-space:normal')
    .replace(/padding:[^;]*/gi,'padding:0')
    .replace(/margin-left:([.\d]+)px/gi,(_,x)=>'margin-left:'+Math.min(32,x*.68)+'px');
  const formatted=rich(o.text,format);
  template.innerHTML=formatted.en;
  const content=template.content.firstElementChild;
  if(!content)return;
  // Measure plain copies only. Never attach a user's HTML, event attributes
  // or arbitrary CSS to the page, even temporarily.
  function copyText(src,parent) {
    if(src.nodeType===Node.TEXT_NODE) {parent.append(src.data);return;}
    if(!src.matches?.('div,span,br,b,strong,i,em,u,sup,sub'))return;
    const el=document.createElement(src.localName);
    for(const prop of ['fontSize','fontWeight','lineHeight','marginLeft','marginTop','marginBottom','verticalAlign']) {
      const v=src.style[prop];
      if(/^(?:[0-9.]+(?:px|%)?|bold|super|sub)$/.test(v))el.style[prop]=v;
    }
    parent.append(el);
    for(const child of src.childNodes)copyText(child,el);
  }
  copyText(content,measureBox);
  o.text=formatted;
  const runs=[...measureBox.querySelectorAll('[style*="font-size"]')].map(el=>[el,parseFloat(el.style.fontSize)]);
  document.body.append(measureBox);
  const height=factor=>{
    measureBox.style.fontSize=(base*factor)+'px';
    for (const [el,fs] of runs) el.style.fontSize=(fs*factor)+'px';
    return measureBox.getBoundingClientRect().height;
  };
  const target=Math.min(o.h,limit-o.y)-6;
  let factor=grow?Math.min(1.25,35/base):1;
  try {
    for(let i=0;i<8;i++){
      const h=height(factor);
      if(h<=target || factor<=.39)break;
      factor=Math.max(.39,factor*Math.max(.75,Math.min(.975,target/h+.025)));
    }
  } finally { measureBox.remove(); }
  Object.assign(o,{lh:leading,pad:0,padL:0,font:'Arial, sans-serif'});
  scaleFont(o,factor,rich);
}

function arrangeCopy(body,page,rich,p) {
  const byNumber=i=>body.find(o=>o.id.endsWith('-o'+String(i).padStart(5,'0')));
  const reshape=(i,props)=>{const o=byNumber(i);if(o)Object.assign(o,props);};
  // These source pages use oversized text boxes which extend behind a figure.
  const splitWidth={76:483,77:483,78:483,97:655,98:655,113:550,132:610,148:625,149:625,155:575,
    160:592,161:580,162:580,163:580,173:570,183:532,184:532,186:550,205:637,228:592,229:592,267:600,270:725,279:575};
  if (splitWidth[page]) reshape(14,{w:splitWidth[page]});
  if (page===60) reshape(14,{w:657});
  if (page===45) reshape(21,{h:212});
  if (page===292) reshape(14,{y:130,w:457,h:455});
  if (page===268 || page===278) reshape(14,{h:page===268?346:374,w:1180,y:98});
  if (page===146) reshape(14,{h:96});
  if (page===25)reshape(53,{x:262,w:148,h:54});
  if (page===40) {
    for(const i of [13,14,16,17,20]) {
      const o=byNumber(i);
      if(!o)continue;
      trimSpacers(o);
      fitCopy(o,rich,654,1.15);
      o.valign='m';
      if(p.dark)o.text=rich(o.text,css=>css.replace(/color:#[a-f0-9]{6}/gi,'color:'+p.ink));
    }
  }
  if (page===57)reshape(132,{y:269});
  if (page===230) {
    reshape(14,{w:624,y:91,h:72});
    reshape(75,{x:361,y:504,w:890,h:170});
    if(byNumber(14))scaleFont(byNumber(14),.85,rich);
  }
  if (page===293) {
    for(const i of [41,52])if(byNumber(i))scaleFont(byNumber(i),.8,rich);
  }
  if (page===301) {
    reshape(20,{x:18,w:435});
    if(byNumber(22))scaleFont(byNumber(22),.78,rich);
  }
  if (page===354)reshape(95,{x:234,w:252});
  // In the 25-line extension list, use the hierarchy already present in
  // the source instead of flattening nested details into headline sizes.
  if (page===21 && byNumber(14)) {
    const o=byNumber(14);
    const text=rich(o.text,css=>css.replace(/font-size:[0-9.]+px/g,'font-size:17px')
      .replace(/text-align:center/,'text-align:left').replace(/line-height:[0-9.]+/,'line-height:1.19'));
    if(text.en)text.en=text.en.replace(/<div style="(text-align:left[^"]*)">([\s\S]*?)<\/div>/g,
      (_,css,contents)=>{
        const heading=/^(RISC-V Standard Extensions|Andes Baseline Extensions|Andes Custom Extension)/.test(
          APP.plainText(contents).replace(/^[•\s]+/,''));
        const indent=heading || contents.includes('Note:')?0:contents.startsWith('•')?28:58;
        if(heading)contents=contents.replace(/color:#[a-fA-F0-9]{6}/g,'color:'+p.accent+';font-weight:700');
        return '<div style="'+css+';padding:0 0 0 '+indent+'px">'+contents+'</div>';
      });
    Object.assign(o,{fs:17,text,x:56,y:105,h:547});
    reshape(15,{x:989,y:590,w:230});
  }
  if (page===9) {
    // Keep all three original headings and their corresponding copy editable.
    for (const [id,x,y,w,h,fs] of [
      [15,42,110,726,57,30],[14,42,184,776,468,24],
      [17,867,226,366,50,26],[16,867,284,366,147,23],
      [19,867,452,366,50,26],[18,867,514,366,125,23]
    ]) {
      const o=byNumber(id);
      if(!o)continue;
      const heading=id%2;
      const ink=heading?p.accent:p.ink;
      Object.assign(o,{line:'none',lw:0,fill:'none'});
      formatBox(o,x,y,w,h,fs,ink,rich);
      o.valign=heading?'m':'t';
      if(!heading)fitCopy(o,rich,y+h,1.38);
    }
    reshape(20,{x:855,y:99,w:151,h:113});
  }
  if(page===11) {
    // The single-processor label originally sits behind the lower right panel.
    for(const [id,x,y,w,h,fill] of [[63,30,96,585,280,p.green],[14,660,96,600,280,p.deep],
        [66,30,399,585,280,p.deep],[60,660,399,600,280,p.green]]) {
      reshape(id,{x,y,w,h,shape:'rrect',rad:p.radius/280,fill});
    }
    // Use the caption's own background for the final block. In source
    // order the empty green rectangle otherwise paints over its caption.
    reshape(59,{x:660,y:399,w:600,h:280,fill:p.green,shape:'rrect',rad:p.radius/280,valign:'b'});
    reshape(60,{op:0});
    reshape(61,{x:700,y:412,w:519,h:202});
    reshape(64,{x:62,y:113,w:389,h:240});
    reshape(67,{x:62,y:419,w:358,h:240});
    for(const id of [58,59,61,64,67]) {
      const o=byNumber(id);
      if(!o)continue;
      if(id===59) {
        scaleFont(o,.63,rich);
        o.text=rich(o.text,css=>css.replace('text-align:center','text-align:left').replace(/padding:[^;]*/, 'padding:4px 4px 14px 58px'));
      }
      if(id===61)scaleFont(o,.82,rich);
      if(id===58)scaleFont(o,.91,rich);
      o.text=rich(o.text,css=>css.replace(/text-decoration:underline/g,'text-decoration:none').replace(/color:#[a-f0-9]{6}/gi,'color:#FFFFFF'));
    }
  }
  if(page===20) {
    const next=byNumber(14);
    if(next) {
      formatBox(next,844,123,87,78,21,'#FFFFFF',rich,'center');
      next.fill=p.deep;
    }
    reshape(45,{x:945,y:95,w:328,h:126});
    if(byNumber(45))scaleFont(byNumber(45),.64,rich);
    for (const id of [43,44])if(byNumber(id))move(byNumber(id),1,-55,66,rich);
  }
  if(page===32 && byNumber(14)) {
    const o=byNumber(14);
    trimSpacers(o);
    formatBox(o,53,109,1168,555,25,p.ink,rich);
    o.valign='t';
    const source=o.text?.en||'';
    const note=source.lastIndexOf('<div ');
    if(note>0)o.text.en=source.slice(0,note)+source.slice(note).replace('margin:0;','margin:270px 0 0;')
      .replace(/font-size:[.0-9]+px/g,'font-size:17px');
  }
  if(page===64 && byNumber(14)) {
    headline(byNumber(14),[100,180,1080,218],56,p.ink,rich,'Arial, sans-serif','center');
    if(byNumber(14).text?.en)byNumber(14).text.en=byNumber(14).text.en.replace('Incorporating RISC-V','Incorporating<br>RISC-V');
  }
  if (page>=160 && page<=163) {
    for(const o of body) if(o.text && /^(LM Access|System Port|Peripheral Port|Low Latency)/i.test(plain(o))) {
      formatBox(o,o.x,o.y,o.w,o.h,17,p.ink,rich,'center');
    }
  }
  if (page>=193 && page<=195) reshape(56,{x:572});
  if (page>=220 && page<=223) {
    const img=byNumber(15);
    if(img) {
      const w=img.w*544/img.h;
      Object.assign(img,{x:640-w/2,y:103,w,h:544});
      reshape(14,{x:640+w/2-450,y:658,w:450,h:36});
    }
  }
  if(page===292) {
    for(const i of [20,21,27,28,36,37,38,49,67]) {
      const o=byNumber(i);
      if(o)formatBox(o,o.x,o.y,o.w,o.h,14,p.ink,rich,'center');
    }
  }
  for(const o of body) {
    if(!o.text || o.sourceTableCell || o.rot)continue;
    if(o.y>628 && o.w>350 && o.h<45) {
      const size=Math.min(16,o.fs||16);
      formatBox(o,o.x,o.y,o.w,o.h,size,p.muted,rich);
    }
  }
  if (page===28) {
    reshape(24,{w:585,y:112,h:542});
    const copy=byNumber(24);
    for(const o of body) if(o!==copy) move(o,.87,445,-84,rich);
    const dma=byNumber(21);
    if(dma)dma.line=p.blue;
    for (const o of body)if(o.type==='line')o.line=p.blue;
    const memory=body.find(o=>o.text && key(plain(o))==='smartmemory');
    if(memory)formatBox(memory,1025,312,127,67,17,p.ink,rich,'center');
    for (const id of [13,22]) {
      const o=byNumber(id);
      if(o){trimSpacers(o);o.valign='b';o.line=p.blue;o.lw=1.7;}
    }
  }
  const single=body.filter(o=>o.text && plain(o) || o.type==='image').length===1;
  for (const o of body) {
    if (!o.text?.en || o.rot || o.sourceTableCell || o.chartData || o.profileRedraw || o.sourceLayer ||
        o.sourcePrimitive!=='text' || o.w<365 || o.h<90 || plain(o).length<90)continue;
    if ([21,23,24,32,40,151,152,167,343,346,347,348].includes(page))continue;
    if (single || [22,28,60,77,207,235].includes(page)) trimSpacers(o);
    if (single) Object.assign(o,{x:52,y:116,w:1176,h:540});
    const leading=[268,278].includes(page)?1.14:single && plain(o).length<320?1.75:single?1.32:1.21;
    fitCopy(o,rich,page===22?607:659,leading,single);
  }
}

APP.profileLayout = function(slide,p,helpers) {
  const {rich,mix,paint}=helpers;
  const d=slide.data, objs=d.objs, page=slide.profileSource?.page||slide.profileFrom?.page;
  d.background=p.bg;
  const m=padding[p.n];
  const headerTop=p.n===6 ? 84 : p.n===10 ? 85 : 88;
  const inherited=objs.filter(o=>visible(o)&&isInheritedCover(slide,o));
  const srcTitle=key(clean(d.sourceTitle || slide.title || d.title));
  const texts=new Map(objs.filter(o=>o.text).map(o=>[o,plain(o)]));
  const title=objs.find(o=>visible(o)&&!o.sourceLayer&&!o.rot&&o.w>355&&
    srcTitle && key(texts.get(o) || '')===srcTitle) ||
    objs.find(o=>visible(o)&&!o.sourceLayer&&!o.rot&&o.y<35&&o.w>420&&texts.get(o)?.trim()) ||
    (inherited.length ? objs.find(o=>visible(o)&&o.sourceLayer==='layout'&&o.fs>45&&texts.get(o)?.trim()) : null);
  const badge=title && objs.find(o=>visible(o)&&!o.sourceLayer&&o.type==='image'&&o.y<75&&o.x>1110&&o.w<150);
  const body=[],footer=[],pageMarks=[];
  let hasAndesLogo=false, hasRiscv=false;

  for (const o of objs) {
    if (!visible(o)) continue;
    const label=texts.get(o)||'';
    if (o===title || o===badge || inherited.includes(o)) continue;
    if ((title && o.w>900 && label && key(label)===key(texts.get(title))) ||
        (o.sourceLayer==='layout' && !label && (page===314 || o.w>=1250 && o.h>=620 || inherited.length && o.type==='shape' && o.h>=660))) {
      o.op=0;
      continue;
    }
    if (([10,14,27].includes(page) && o.type==='line' && o.y1<120 && o.y2<120) || isCanvas(o) || isWatermark(o) || isLayoutRule(o)) {
      o.op=0;
    } else if (isSideMark(o)) {
      if(o.type==='image') hasRiscv=true;
      o.op=0;
    } else if (isPageMark(o,label)) {
      pageMarks.push(o);
    } else if (isFooterText(o,label) && !/^All results/i.test(label)) {
      footer.push(o);
    } else if (o.type==='image' && o.y>653 && (o.sourceLayer || /Andes logo|RISC.V logo/i.test(o.name) ||
        (page>=345&&o.x<105&&o.w<155))) {
      if (o.x<177) hasAndesLogo=true;
      else if(o.x>900) hasRiscv=true;
      o.op=0;
    } else if (o.type==='line' && (o.y1>668 && o.y2>668 && Math.abs(o.y1-o.y2)<1)) {
      o.op=0;
    } else {
      body.push(o);
    }
  }

  restoreTableRows(body,rich);
  arrangeCopy(body,page,rich,p);

  // Leave room for adjacent figures and technical annotations.
  const compactCopy = {
    12:[14,.86], 99:[26,.77], 124:[15,.95]
  }[page];
  if(compactCopy) {
    const suffix='-o'+String(compactCopy[0]).padStart(5,'0');
    const block=body.find(o=>o.id.endsWith(suffix));
    if(block)scaleFont(block,compactCopy[1],rich);
  }
  if (page===236) {
    const effects=body.find(o=>o.id==='company-profile-p236-o00013');
    if(effects){effects.x=12;effects.y=425;scaleFont(effects,.86,rich);}
  }
  if (page===151 || page===152) {
    for(const cell of body.filter(o=>o.sourceTableCell))scaleFont(cell,.82,rich);
  }
  // Leave a clean gap below the two upper benchmark charts. Transform every
  // value label, axis, and bar of the lower chart together.
  const lowerChart={151:['company-profile-p151-chart18',.76,478],
    152:['company-profile-p152-chart31',.83,488]}[page];
  if(lowerChart){
    const group=body.filter(o=>o.grp===lowerChart[0]);
    const box=group.map(bounds);
    const minX=Math.min(...box.map(b=>b[0])), minY=Math.min(...box.map(b=>b[1]));
    for(const o of group)move(o,lowerChart[1],minX*(1-lowerChart[1]),lowerChart[2]-minY*lowerChart[1],rich);
  }

  const extras=[];
  const chrome=(name,x,y,w,h,fill,line)=>extras.push(rectangle(slide.id,name,x,y,w,h,fill,line));
  const footerFill=mix(p.bg,p.soft,.42);
  chrome('Footer surface',0,665,1280,55,footerFill);
  chrome('Footer divider',m,665,1280-m*2,1,p.rule);
  const logo=(name,src,x,y,w,h)=>extras.push({
    ...rectangle(slide.id,name,x,y,w,h,'none'),type:'image',fit:'contain',src:'a:'+src
  });
  if(hasAndesLogo && !inherited.length)logo('Andes mark',p.dark?'andes-logo-rev':'andes-logo',m,677,95,31);
  if(hasRiscv)logo('RISC-V mark',p.dark?'riscv-logo-rev':'riscv-logo',1051,682,108,21);
  if (pageMarks.length) {
    const number=pageMarks[0];
    const value=texts.get(number);
    if (value==='‹#›' && page) number.text={en:String(page),ko:String(page),zh:String(page)};
    formatBox(number,1170,677,110-m,31,16,p.ink,rich,'right');
    pageMarks.slice(1).forEach(o=>o.op=0);
  } else if(page) extras.push(caption(slide.id,'Source page',String(page),1170,677,110-m,31,16,p.ink,'right'));
  const notices = footer.filter(o=>!/^taking ris/i.test(texts.get(o)));
  const seen = new Set();
  const unique = notices.filter(o=>{
    const k=key(texts.get(o));
    if (seen.has(k)) { o.op=0; return false; }
    seen.add(k); return true;
  });
  unique.forEach((notice,i)=>{
    const x=(hasAndesLogo && !inherited.length?m+122:m)+i*145;
    const confidential=/^confidential$/i.test(texts.get(notice));
    formatBox(notice,x,671,confidential?130:360,42,confidential?13:11.5,confidential?p.ink:p.muted,rich);
  });
  const mottos=footer.filter(o=>/^taking ris/i.test(texts.get(o)));
  const motto=mottos[0];
  mottos.slice(1).forEach(o=>o.op=0);
  if (motto) formatBox(motto,748,675,277,35,13,p.muted,rich,'right');
  else if(hasRiscv)extras.push(caption(slide.id,'RISC-V tagline','Taking RISC-V® Mainstream',748,675,277,35,13,p.muted,'right'));

  const face=p.titleFont||'Arial, sans-serif';
  const centered=p.n===8;
  const cover=inherited.length===1 && !!title;
  const content=body.filter(o=>o.text && texts.get(o)?.trim() || o.type==='image');
  const divider=!!title && !cover && !content.length && title.h>88 && title.y>90;
  const subhead=!!title && !cover && content.length===1 && content[0].text && content[0].fs>=55 &&
    (content[0].valign==='m' || page===290 || page===295) && plain(content[0]).length<=130 ? content[0] : null;
  const mast=[3,7].includes(p.n);
  const headerInk=mast?'#FFFFFF':p.ink;
  const handled=new Set([...footer,...pageMarks]);
  const section=slide.profileSource?.section||slide.profileFrom?.section;
  if (cover || divider || subhead) {
    const reverse=[1,2,3,6,7,9].includes(p.n);
    const panel=p.dark?p.bg:reverse?p.deep:p.bg;
    const ink=reverse?'#FFFFFF':p.ink;
    const accent=reverse?p.gold:p.accent;
    const left=m+20;
    const align=centered&&!cover?'center':'left';
    const w=1280-2*left;
    chrome(cover?'Cover panel':'Section panel',0,0,1280,665,panel);
    handled.add(title);
    if (cover) {
      // The original photograph has a transparent tile pattern. Bleed it to
      // three edges while preserving the entire artwork and its aspect ratio.
      const image=inherited[0];
      image.w*=665/image.h; image.h=665; image.x=1280-image.w; image.y=0;
      const col=image.x-left-10;
      const closing=page!==1;
      measure.font='700 60px '+face;
      const lead=closing?plain(title):'Andes Company';
      const size=Math.min(65,60*col/(measure.measureText(lead).width+4));
      headline(title,[left,closing?238:187,col,210],size,ink,rich,face);
      if(title.text?.en && !closing) {
        title.text={...title.text,en:title.text.en.replace(/Andes Company Profile, V5 RISC-V Series/g,
          'Andes Company<br>Profile, V5<br><span style="color:'+accent+'">RISC-V Series</span>')};
      }
      const marketing=body.find(o=>/Technical Marketing/i.test(texts.get(o)||''));
      if(marketing){
        trimSpacers(marketing);
        formatBox(marketing,left,453,col,83,22,reverse?mix(ink,panel,.2):p.muted,rich);
        handled.add(marketing);
      }
      logo('Cover wordmark',reverse?'andes-logo-rev':'andes-logo',left,53,151,48);
    } else {
      const label=subhead?title:null;
      const main=subhead||title;
      if (label) {
        headline(label,[left,118,w,62],34,accent,rich,face,align);
      } else if (section) {
        const topic=key(section)!==key(plain(main))?section:'Company Profile';
        extras.push(caption(slide.id,'Section',topic.toUpperCase(),left,130,w,32,17,accent,align));
      }
      chrome('Section rule',left,197,w,1,mix(panel,ink,.32));
      measure.font='700 80px '+face;
      const lines=(key(main.sourceTextPlain||'')===key(plain(main))?main.sourceTextPlain:plain(main)).split('\n').map(t=>t.trim()).filter(Boolean);
      const longest=Math.max(...lines.map(t=>measure.measureText(t).width),1);
      const size=Math.min(lines.length>2?62:82,80*(w-20)/longest);
      headline(main,[left,213,w,323],size,ink,rich,face,align);
      if(page===314 && main.text?.en) {
        main.text.en=main.text.en.replace(/font-size:[.0-9]+px(?=[^>]*>Backup)/,'font-size:82px')
          .replace(/font-size:[.0-9]+px(?=[^>]*>\()/,'font-size:30px');
      }
      handled.add(main);
    }
  } else {
    const boxes=body.map(bounds).filter(b=>b.every(Number.isFinite));
    if (boxes.length) {
      // Keep diagram text, connectors, ports and panels on one transform.
      const l=Math.min(38,...boxes.map(b=>b[0]));
      const r=Math.max(1242,...boxes.map(b=>b[2]));
      const start=Math.min(108,...boxes.map(b=>b[1]));
      const bottom=Math.max(650,...boxes.map(b=>b[3]));
      const yTop=title?headerTop+16:16;
      const scale=Math.min(1,(1280-m*2)/(r-l),(650-yTop)/(bottom-start));
      const dx=640-(l+r)*scale/2, dy=yTop-start*scale;
      for(const o of body) move(o,scale,dx,dy,rich);
    }
    if (title) {
      handled.add(title);
      if (mast) chrome('Title panel',0,0,1280,headerTop,p.deep);
      else chrome('Header rule',m,headerTop-2,1280-2*m,1.3,p.rule);
      if(p.n===4)chrome('Title square',m-22,40,12,12,p.blue);
      else if(p.n===9)chrome('Title side rule',m-15,24,4,44,p.gold);
      else if(!centered)chrome('Heading accent',m,headerTop-4,71,3.5,mast?p.gold:p.accent);
      let size=[0,42,43,43,45,43,39,44,43,42,45][p.n];
      measure.font='700 '+size+'px '+face;
      const width=measure.measureText(texts.get(title)||'').width;
      const available=1280-m*2;
      const tag=section && !centered && key(section)!==key(texts.get(title)) && !badge;
      measure.font='700 13px Arial';
      const tagW=tag?Math.ceil(measure.measureText(section.toUpperCase()).width)+20:0;
      const showTag=tag && available-width-tagW>44;
      const space=badge?120:showTag?tagW+35:0;
      if(showTag)extras.push(caption(slide.id,'Section',section.toUpperCase(),1280-m-tagW,32,tagW,32,13,
        mast?mix('#FFFFFF',p.deep,.15):p.muted,'right'));
      if(badge) {
        const scale=Math.min(100/badge.w,67/badge.h);
        badge.w*=scale;badge.h*=scale;
        badge.x=1280-m-badge.w;badge.y=(headerTop-badge.h)/2;
        if(p.dark || mast)chrome('Brand surface',badge.x-3,badge.y-2,badge.w+6,badge.h+4,'#FFFFFF');
      }
      const titleW=available-space;
      size=Math.max(22,Math.min(size,size*(titleW-12)/Math.max(width,1)));
      headline(title,[m,16,titleW,headerTop-25],size,headerInk,rich,face,centered?'center':'left');
    }
  }

  // Preserve legend associations and technical color encodings. Shift only
  // known neutral surfaces and theme colors shared by the source template.
  const {fills,text:contrast}=paint(p);
  const surfaces=[];
  for(const o of objs) {
    if(!visible(o))continue;
    if (!o.grp && o.sourceShapeId != null && (o.sourceTableCell || o.sourcePrimitive==='table-cell-border')) {
      o.grp=slide.id+'-table-'+o.sourceShapeId;
      o.moduleLabel='Source table';
    }
    const oldFill=String(o.fill||'none').toUpperCase();
    if (fills[oldFill] && o.chartValue == null && !/^chart-/.test(o.sourcePrimitive || '')) {
      o.fill=fills[oldFill];
    } else if(p.dark && /^RGBA\(255,\s*255,\s*255,/i.test(oldFill)) {
      o.fill=p.soft;
    }
    if (o.sourceTableCell && o.sourceTableCell.row>0 && ['#FFFFFF','#FAFBF9','#F7F8F5'].includes(oldFill)) {
      o.fill=o.sourceTableCell.row%2===0?(p.dark?mix(p.bg,p.soft,.40):'#FFFFFF'):mix(p.bg,p.soft,.55);
    }
    if(o.type==='line'||o.lw) {
      if (o.profileRedraw && ['#315577','#172B53'].includes(o.line)) {
        o.line=p.blue;
        if (o.name==='TLM2.0 initiator socket') o.fill=p.blue;
      } else if(o.sourcePrimitive==='table-cell-border') {
        o.line=p.rule;
        if (o.lw > 0) o.lw=Math.min(1.25,o.lw);
      } else if (o.sourcePrimitive==='chart-axis' && !o.head && !o.tail && p.dark) {
        o.line=p.muted;
      } else if (['#D8E0E8','#DCE5E9','#9BAFBC'].includes(o.line)) {
        o.line=p.rule;
      } else if(o.head && o.head!=='none' || o.tail && o.tail!=='none') {
        if (o.line==='#315577'||o.line==='#426385'||o.line==='#162E7A') o.line=p.blue;
      }
    }
    const lightMat=page===64 || (p.dark && page===16) || (page===313 && /-o00014$/.test(o.id)) ||
        (p.dark && ([9,45,307].includes(page) || (page===313 && /-o00015$/.test(o.id))));
    if (o.type==='image'&&!o.sourceLayer&&!o.rot && !o.grp && o.y>95 && o.y+o.h<656 &&
        (lightMat || o.w>230 && o.h>120 && ![11,20,41,48,55].includes(page))) {
      const frame=page===313 && /-o00014$/.test(o.id)?'#172D41':
        p.dark?'#F6F8FB':mix(p.bg,p.soft,.7);
      const mat=rectangle(slide.id,'Image mat '+o.id,o.x-6,o.y-6,o.w+12,o.h+12,frame,p.rule);
      Object.assign(mat,{shape:'rect',grp:o.grp||o.id+'-picture-module',
        moduleLabel:o.moduleLabel||o.name||'Source image'});
      o.grp=mat.grp;
      extras.push({mat, before:o});
    }
    const bg=displayColor(o.fill,p.bg,mix);
    if(bg && o.w>8 && o.h>6) surfaces.push({o,bg});
    if(!o.text || handled.has(o))continue;
    const x=o.x+o.w*.42, y=o.y+o.h*.5;
    const base=bg||surfaces.findLast(({o:b})=>b.x<=x&&b.y<=y&&b.x+b.w>=x&&b.y+b.h>=y)?.bg||p.bg;
    if (!hexColor.test(base)) continue;
    // Do not recolor source text in a photo overlay or an exact chart legend.
    if (o.sourceLayer || o.chartData || o.sourceTableCell) continue;
    o.color=contrast(o.color,base);
    o.text=rich(o.text,css=>css.replace(/(^|;)(\s*color\s*:\s*)(#[0-9a-f]{6})/ig,
      (_,a,b,ink)=>a+b+contrast(ink,base)));
    if (!o.sourceTableCell && o.type==='shape' && o.shape==='rrect' && o.w>80 && o.h>38 && p.radius) {
      o.rad=Math.min(.22,p.radius/Math.min(o.w,o.h));
    }
  }
  const mats=new Map(extras.filter(o=>o.mat).map(o=>[o.before,o.mat]));
  d.objs=extras.filter(o=>!o.mat).concat(objs.flatMap(o=>mats.has(o)?[mats.get(o),o]:[o]));
};
})(window.APP);
