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
  return slide.profileSource?.page === 1 && o.sourceLayer === 'layout' &&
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
    let y=top;
    for(let index=0;index<ordered.length;index++) {
      for(const o of ordered[index]) {
        const fs=baseSize(o)*scale;
        const factor=fs/Math.max(1,o.fs||16);
        Object.assign(o,{y,h:heights[index],fs,lh:1.12,valign:'m',pad:0,padL:0,lw:.65,line:'#D8E0E8'});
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

APP.profileLayout = function(slide,p,helpers) {
  const {rich,mix,paint}=helpers;
  const d=slide.data, objs=d.objs, page=slide.profileSource?.page;
  d.background=p.bg;
  const m=padding[p.n];
  const headerTop=p.n===6 ? 84 : p.n===10 ? 85 : 88;
  const inherited=objs.filter(o=>visible(o)&&isInheritedCover(slide,o));
  const srcTitle=key(clean(d.sourceTitle || slide.title || d.title));
  const texts=new Map(objs.filter(o=>o.text).map(o=>[o,plain(o)]));
  const title=objs.find(o=>visible(o)&&!o.sourceLayer&&!o.rot&&o.w>355&&
    srcTitle && key(texts.get(o) || '')===srcTitle);
  const body=[],footer=[],pageMarks=[];
  let hasAndesLogo=false, hasRiscv=false;

  for (const o of objs) {
    if (!visible(o)) continue;
    const label=texts.get(o)||'';
    if (o===title || inherited.includes(o)) continue;
    if (isCanvas(o) || isWatermark(o) || isLayoutRule(o)) {
      o.op=0;
    } else if (isSideMark(o)) {
      if(o.type==='image') hasRiscv=true;
      o.op=0;
    } else if (isPageMark(o,label)) {
      pageMarks.push(o);
    } else if (isFooterText(o,label)) {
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

  // Long source text on these two pages reaches the original drawings or footer.
  const compactCopy = {
    12:[14,.86], 21:[14,.48], 22:[14,.72], 32:[14,.82],
    77:[14,.92], 78:[14,.90], 98:[14,.82], 99:[26,.77],
    124:[15,.79], 132:[14,.67], 141:[14,.62], 187:[14,.74],
    207:[14,.72], 231:[14,.84], 270:[14,.77], 280:[14,.74],
    281:[14,.72], 314:[14,.59]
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
  const footerFill=p.dark?mix(p.bg,p.soft,.6):mix(p.bg,p.soft,.75);
  chrome('Footer surface',0,665,1280,55,footerFill);
  chrome('Footer divider',m,665,1280-m*2,1,p.rule);
  const logo=(name,src,x,y,w,h)=>extras.push({
    ...rectangle(slide.id,name,x,y,w,h,'none'),type:'image',fit:'contain',src:'a:'+src
  });
  if(hasAndesLogo)logo('Andes mark',p.dark?'andes-logo-rev':'andes-logo',m,681,86,26);
  if(hasRiscv)logo('RISC-V mark',p.dark?'riscv-logo-rev':'riscv-logo',1060,685,102,18);
  if (pageMarks.length) {
    const number=pageMarks[0];
    const value=texts.get(number);
    if (value==='‹#›' && page) number.text={en:String(page),ko:String(page),zh:String(page)};
    formatBox(number,1170,681,64,23,13,p.muted,rich,'right');
    pageMarks.slice(1).forEach(o=>o.op=0);
  } else if(page) extras.push(caption(slide.id,'Source page',String(page),1162,681,70,22,13,p.muted,'right'));
  const notices = footer.filter(o=>!/^taking ris/i.test(texts.get(o)));
  const seen = new Set();
  const unique = notices.filter(o=>{
    const k=key(texts.get(o));
    if (seen.has(k)) { o.op=0; return false; }
    seen.add(k); return true;
  });
  unique.forEach((notice,i)=>{
    const x=(hasAndesLogo?m+111:m)+i*245;
    formatBox(notice,x,671,236,42,10.5,p.muted,rich);
  });
  const mottos=footer.filter(o=>/^taking ris/i.test(texts.get(o)));
  const motto=mottos[0];
  mottos.slice(1).forEach(o=>o.op=0);
  if (motto) formatBox(motto,770,675,265,35,11,p.ink,rich,'right');
  else if(hasRiscv)extras.push(caption(slide.id,'RISC-V tagline','Taking RISC-V® Mainstream',790,681,242,22,11,p.muted,'right'));

  const cover = inherited.length===1 && !!title;
  const simpleDivider=!!title && !cover && plain(title).length<=100 && body.filter(o=>o.text || o.type==='image').length<=1 &&
    title.y>145;
  const mast=[2,3,6,7,9].includes(p.n);
  const headerInk=mast?'#FFFFFF':p.ink;
  const headerFill=p.dark?mix(p.bg,p.deep,.35):p.deep;
  if (cover || simpleDivider || title) {
    if(mast) {
      chrome(cover?'Cover panel':'Title panel',0,0,cover ? 540 : 1280,cover ? 665 : simpleDivider ? 665 : headerTop,headerFill);
    }
    if (p.n===4) chrome('Title square',m-23,43,13,13,p.blue);
    if (p.n===9) chrome('Title side rule',m-18,23,4,simpleDivider?365:45,p.gold);
    if (p.n===6) {
      for(let i=0;i<6;i++) chrome('Header tick '+i,1174+i*11,9,1,i%2===0?12:7,p.blue);
    }
    if (p.n===10) chrome('Title hairline',m,19,1280-m*2,1,p.deep);
  }
  const handled=new Set([...footer,...pageMarks]);
  if (cover) {
    handled.add(title);
    const image=inherited[0];
    const scale=Math.min(676/image.w,590/image.h);
    image.w*=scale; image.h*=scale;
    image.x=1270-image.w-42; image.y=30+(600-image.h)/2;
    if(!mast)chrome('Cover art panel',image.x-14,image.y-14,image.w+28,image.h+28,footerFill);
    chrome('Cover accent',m,111,61,4,p.gold);
    formatBox(title,m,146,470,236,53,headerInk,rich,'left',p.titleFont||'Arial, sans-serif');
    if(title.text?.en)title.text={...title.text,en:title.text.en.replace(/RISC-V Series/g,
      '<span style="white-space:nowrap">RISC-V Series</span>')};
    const marketing=body.find(o=>/Technical Marketing/i.test(texts.get(o)||''));
    if(marketing){
      formatBox(marketing,m,430,450,86,23,mast?'#DCEBFB':p.muted,rich);
      handled.add(marketing);
    }
  } else if (simpleDivider) {
    handled.add(title);
    chrome('Section accent',p.n===8?604:m,p.n===8?438:227,72,4,p.gold);
    const centered = p.n===8;
    formatBox(title,m,245,1280-m*2,175,58,headerInk,rich,centered?'center':'left',p.titleFont||'Arial, sans-serif');
  } else {
    const boxes=body.map(bounds).filter(b=>b.every(Number.isFinite));
    if (boxes.length) {
      const l=Math.max(0,Math.min(38,...boxes.map(b=>b[0])));
      const r=Math.min(1280,Math.max(1242,...boxes.map(b=>b[2])));
      const start=Math.max(0,Math.min(108,...boxes.map(b=>b[1])));
      const bottom=Math.min(720,Math.max(650,...boxes.map(b=>b[3])));
      const separateHeader=!!title && start>=56;
      const yTop=separateHeader?headerTop+15:16;
      const scale=Math.min(1,(1280-m*2)/(r-l),(652-yTop)/(bottom-start));
      const dx=640-(l+r)*scale/2, dy=yTop-start*scale;
      for(const o of body) move(o,scale,dx,dy,rich);
      if (title && !separateHeader) {
        move(title,scale,dx,dy,rich);
        // Content at the top can include a figure title or icons. Leave their
        // original spatial relationship in place.
        extras.filter(o=>o.name==='Title panel'||o.name==='Title side rule'||o.name==='Title square').forEach(o=>o.op=0);
      }
      if (separateHeader || !title) {
        chrome('Heading accent',p.n===8?605:m,headerTop-5,50,2.7,mast?'#5EDCB2':p.accent);
        chrome('Heading end',p.n===8?659:m+54,headerTop-5,18,2.7,p.gold);
        if(!title)extras.at(-2).op=extras.at(-1).op=0;
      }
      if (separateHeader) {
        handled.add(title);
        const face=p.titleFont||'Arial, sans-serif', centered=p.n===8;
        let size=[0,42,43,43,45,43,39,44,43,42,45][p.n];
        measure.font='700 '+size+'px '+face;
        const width=measure.measureText(texts.get(title)||'').width;
        size=Math.max(24,Math.min(size,size*(1280-m*2-12)/Math.max(width,1)));
        formatBox(title,m,24,1280-m*2,55,size,headerInk,rich,centered?'center':'left',face);
      }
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
    if (o.type==='image'&&!o.sourceLayer&&!o.rot && o.y>106 && o.y+o.h<648 &&
        o.w>190 && o.h>95) {
      const frame=p.dark?'#F6F8FB':mix(p.bg,p.soft,.7);
      const mat=rectangle(slide.id,'Image mat '+o.id,o.x-4,o.y-4,o.w+8,o.h+8,frame,p.rule);
      Object.assign(mat,{shape:'rrect',rad:.035,grp:o.grp||o.id+'-picture-module',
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
    if (o.sourceLayer || o.chartData) continue;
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
