// Editable, offline PowerPoint export. PptxGenJS supplies a standards-compliant
// package and its bundled JSZip lets us add groups and custom DrawingML paths.
(function () {
'use strict';
const APP = window.APP;
const xml = value => String(value ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const emu = n => Math.round(n * 9525); // 1280×720, 96 CSS px/in, 16:9
const points = n => Math.round(n * 75);
const tick = () => new Promise(resolve => setTimeout(resolve,0));
const read = (z, path) => z.file(path).async('string');
const rect = (x,y,w,h) => ({x,y,w,h});
function bounds(list) {
  const x = Math.min(...list.map(b => b.x)), y = Math.min(...list.map(b => b.y));
  return rect(x, y, Math.max(...list.map(b => b.x+b.w))-x, Math.max(...list.map(b => b.y+b.h))-y);
}
function box(el, parent) {
  const b=el.getBoundingClientRect(), p=parent.getBoundingClientRect();
  return rect(b.x-p.x,b.y-p.y,b.width,b.height);
}
function coords(b, child=false) {
  const off=child?'chOff':'off', ext=child?'chExt':'ext';
  return '<a:'+off+' x="'+emu(b.x)+'" y="'+emu(b.y)+'"/><a:'+ext+' cx="'+emu(b.w)+'" cy="'+emu(b.h)+'"/>';
}
function xfrm(b,o,extra='') {
  const rot=o.rot ? ' rot="'+Math.round(o.rot*60000)+'"' : '';
  return '<a:xfrm'+rot+extra+'>'+coords(b)+'</a:xfrm>';
}
function color(c, op=1) {
  if (!c || c==='none' || c==='transparent') return '<a:noFill/>';
  const m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const [r,g,b,a=1]=m[1].split(',').map(Number);
    op*=a;
    c = [r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');
  } else c=c.replace(/^#/,'');
  if (c.length===3) c=c.replace(/./g,'$&$&');
  if (!/^[0-9a-f]{6}$/i.test(c) || op<=0) return '<a:noFill/>';
  const alpha=op<1?'<a:alpha val="'+Math.round(op*100000)+'"/>':'';
  return '<a:solidFill><a:srgbClr val="'+c.toUpperCase()+'">'+alpha+'</a:srgbClr></a:solidFill>';
}
function stroke(o,c,con=false,endSize='lg') {
  const width = o.lw || (con ? 2 : 0);
  if (!width) return '<a:ln><a:noFill/></a:ln>';
  const dash=({dash:'dash',dot:'sysDot',dashdot:'dashDot',long:'lgDash'})[o.dash]||'solid';
  const end = (k,type) => !type || type==='none' ? '' :
    '<a:'+k+'End type="'+({open:'arrow',oval:'oval'}[type]||'triangle')+'" w="'+endSize+'" len="'+endSize+'"/>';
  return '<a:ln w="'+emu(width)+'" cap="rnd">'+color(c,o.op)+'<a:prstDash val="'+dash+'"/><a:round/>'+
    end('head',o.head)+end('tail',o.tail)+'</a:ln>';
}
function nativeName(id,name) {
  return '<p:cNvPr id="'+id+'" name="'+xml(name)+'"/>';
}
function preset(name,adj='') {
  return '<a:prstGeom prst="'+name+'"><a:avLst>'+adj+'</a:avLst></a:prstGeom>';
}
// Studio's imported paths use absolute moves, lines and cubic Béziers.
// Other presets can be sampled from the rendered SVG without rasterizing it.
function vector(path,b) {
  const vb=path.ownerSVGElement.viewBox.baseVal;
  const point=(x,y)=>'<a:pt x="'+emu((x-vb.x)*b.w/vb.width)+'" y="'+emu((y-vb.y)*b.h/vb.height)+'"/>';
  const d=path.getAttribute('d'), parts=d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)||[];
  const shapes={M:['moveTo',1],L:['lnTo',1],C:['cubicBezTo',3],Q:['quadBezTo',2]};
  let data='', k=0;
  while (k<parts.length) {
    const cmd=parts[k++];
    if (cmd==='Z' || cmd==='z') { data+='<a:close/>';continue; }
    if (!Object.hasOwn(shapes,cmd)) {
      const len=path.getTotalLength(), n=Math.max(2,Math.min(250,Math.ceil(len)));
      data='';
      for(let j=0;j<=n;j++){
        const p=path.getPointAtLength(j*len/n), tag=j?'lnTo':'moveTo';
        data+='<a:'+tag+'>'+point(p.x,p.y)+'</a:'+tag+'>';
      }
      break;
    }
    const [tag,count]=shapes[cmd];
    data+='<a:'+tag+'>';
    for(let j=0;j<count;j++) data+=point(+parts[k++],+parts[k++]);
    data+='</a:'+tag+'>';
  }
  return '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/>'+
    '<a:pathLst><a:path w="'+emu(b.w)+'" h="'+emu(b.h)+'">'+data+'</a:path></a:pathLst></a:custGeom>';
}
function geometry(o,svg,b) {
  if (svg?.tagName==='path') return vector(svg,b);
  if (o.shape==='ellipse') return preset('ellipse');
  if (o.shape==='rrect'||o.shape==='pill') {
    const radius=o.shape==='pill' ? .5 : Math.min(.5,o.rad??.18);
    return preset('roundRect','<a:gd name="adj" fmla="val '+Math.round(radius*100000)+'"/>');
  }
  return preset('rect');
}
function shape(nv,b,o,geom,paint,text='') {
  return '<p:sp><p:nvSpPr>'+nv+'<p:cNvSpPr'+(o.type==='text'?' txBox="1"':'')+'/>'+
    '<p:nvPr/></p:nvSpPr><p:spPr>'+xfrm(b,o)+geom+paint+'</p:spPr>'+text+'</p:sp>';
}
function connector(nv,b,o,c,p,q,endSize){
  const flip=(p[0]>q[0]?' flipH="1"':'')+(p[1]>q[1]?' flipV="1"':'');
  return '<p:cxnSp><p:nvCxnSpPr>'+nv+'<p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>'+
    xfrm(b,o,flip)+preset('line')+stroke(o,c,true,endSize)+'</p:spPr></p:cxnSp>';
}

// The story renderer has already trimmed and routed the line in canvas space.
// Keep the ends attached to one editable object, including on curved routes.
function storyConnector(nv,o,c,g) {
  const pts=g.points;
  const b=bounds(pts.map(p=>rect(...p,0,0)));
  const line={...o,lw:g.width,head:g.head,tail:g.tail};
  if(pts.length===2) return {b, code:connector(nv,b,line,c,pts[0],pts[1],'sm')};

  // A preset elbow or arc may re-route when opened in Office. An unfilled
  // DrawingML path preserves the source bends or Bézier handles exactly.
  const pt=([x,y])=>'<a:pt x="'+emu(x-b.x)+'" y="'+emu(y-b.y)+'"/>';
  const route=g.kind==='curve'
    ? '<a:cubicBezTo>'+pts.slice(1).map(pt).join('')+'</a:cubicBezTo>'
    : pts.slice(1).map(p=>'<a:lnTo>'+pt(p)+'</a:lnTo>').join('');
  const w=Math.max(1,emu(b.w)),h=Math.max(1,emu(b.h));
  const geom='<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/>'+
    '<a:pathLst><a:path w="'+w+'" h="'+h+'" fill="none"><a:moveTo>'+pt(pts[0])+'</a:moveTo>'+
    route+'</a:path></a:pathLst></a:custGeom>';
  return {b,code:shape(nv,b,line,geom,'<a:noFill/>'+stroke(line,c,true,'sm'))};
}

// Use the browser's actual line breaks and inline spans. Each text box remains
// one editable shape, even with multiple paragraphs, font sizes or languages.
function textLines(container,profile) {
  const range=document.createRange(), lines=[];
  const nodes=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
  while(nodes.nextNode()) {
    const node=nodes.currentNode, el=node.parentElement, style=getComputedStyle(el);
    const size=parseFloat(style.fontSize), font=style.fontFamily.split(',')[0].trim().replace(/["']/g,'');
    const fmt={size,font,bold:parseInt(style.fontWeight)>=600,italic:style.fontStyle==='italic',
      underline:style.textDecorationLine.includes('underline'),ink:style.color};
    let start=0;
    while(start<node.length){
      range.setStart(node,start);range.setEnd(node,node.length);
      const area=range.getClientRects();
      if (!area.length) break;
      let end=node.length;
      // Binary search inside a wrapped run for the exact visual line ending.
      if(area.length>1 && area[area.length-1].top>area[0].top+size*.5){
        let lo=start+1, hi=node.length;
        while(lo<hi){
          const mid=Math.ceil((lo+hi)/2);
          range.setEnd(node,mid);
          const rows=range.getClientRects();
          if(rows.length && rows[rows.length-1].top>area[0].top+size*.5) hi=mid-1;
          else lo=mid;
        }
        end=lo;range.setEnd(node,end);
      }
      const r=range.getBoundingClientRect(), cy=r.y+r.height/2;
      let row=lines.at(-1);
      if (!row || Math.abs(row.cy-cy)>.6*Math.max(row.size,size)) {
        row={cy,size,x:r.x,right:r.right,runs:[],align:style.textAlign};lines.push(row);
      }
      row.x=Math.min(row.x,r.x);row.right=Math.max(row.right,r.right);
      if(size>row.size){row.size=size;row.cy=cy;}
      const raw=node.data.slice(start,end);
      // DrawingML preserves every space, whereas the original profile uses
      // white-space:normal in some captions to collapse manual alignment pads.
      const text=profile&&style.whiteSpace==='normal'?raw.replace(/[ \t\r\n]+/g,' '):raw.replace(/[\r\n]/g,'');
      row.runs.push({...fmt,text});
      start=end;
    }
  }
  return lines;
}
function run(r,scale,op,lang) {
  const locale=({ko:'ko-KR',zh:'zh-TW',ja:'ja-JP'})[lang]||'en-US';
  const face=xml(r.font), asian=lang==='ko'?'Noto Sans CJK KR':lang==='ja'?'Noto Sans CJK JP':'Noto Sans CJK TC';
  return '<a:r><a:rPr lang="'+locale+'" sz="'+Math.max(100,points(r.size*scale))+'" b="'+
    +r.bold+'" i="'+ +r.italic+'" u="'+(r.underline?'sng':'none')+'">'+color(r.ink,op)+
    '<a:latin typeface="'+face+'"/><a:ea typeface="'+asian+'"/><a:cs typeface="'+face+
    '"/></a:rPr><a:t>'+xml(r.text)+'</a:t></a:r>';
}
function body(el,outer,o,lang,table=false,profile=false){
  const rows=textLines(el,profile);
  const tag=table?'a:txBody':'p:txBody';
  if(!rows.length) return table?'<a:txBody><a:bodyPr/><a:p/></a:txBody>':'';
  const r=outer.getBoundingClientRect();
  const middle=(rows[0].cy+rows.at(-1).cy)/2-r.top;
  const span=rows.at(-1).cy-rows[0].cy+(rows[0].size+rows.at(-1).size)*.57;
  const bounded=profile&&['table-cell','shape-with-text'].includes(o.sourcePrimitive);
  const fit=bounded?Math.min(1,r.height/Math.max(1,span)):1;
  const shift=bounded&&span+Math.abs(middle*2-r.height)>r.height?0:middle*2-r.height;
  let content='';
  rows.forEach((row,index)=>{
    const align=({center:'ctr',right:'r',end:'r'})[row.align]||'l';
    const inset=align==='r'? Math.max(0,r.right-row.right) : Math.max(0,row.x-r.left);
    const indent=align==='ctr'?'':(align==='r'?' marR="':' marL="')+emu(inset)+'"';
    const line=(index?row.cy-rows[index-1].cy:row.size*1.12)*fit;
    const scale=Math.min(fit,Math.max(.55,(r.width-(align==='ctr'?0:inset))/Math.max(1,row.right-row.x)));
    content+='<a:p><a:pPr algn="'+align+'"'+indent+'><a:lnSpc><a:spcPts val="'+
      Math.max(1,points(line))+'"/></a:lnSpc><a:spcBef><a:spcPts val="0"/></a:spcBef>'+
      '<a:spcAft><a:spcPts val="0"/></a:spcAft><a:buNone/></a:pPr>'+
      row.runs.map(t=>run(t,scale,o.op,lang)).join('')+'</a:p>';
  });
  const props=table?'<a:bodyPr/>':'<a:bodyPr wrap="none" anchor="ctr" lIns="0" rIns="0" tIns="'+
    emu(Math.max(0,shift))+'" bIns="'+emu(Math.max(0,-shift))+'"'+(o.vert?' vert="vert"':'')+'><a:noAutofit/></a:bodyPr>';
  return '<'+tag+'>'+props+'<a:lstStyle/>'+content+'</'+tag+'>';
}
function table(nv,el,b,o,lang){
  const rows=Array.from(el.querySelectorAll('tr'));
  const cols=Array.from(rows[0].cells,td=>'<a:gridCol w="'+emu(td.getBoundingClientRect().width)+'"/>').join('');
  const data=rows.map(tr=>'<a:tr h="'+emu(tr.getBoundingClientRect().height)+'">'+
    Array.from(tr.cells,td=>{
      const style=getComputedStyle(td);
      const border=['L','R','T','B'].map(s=>'<a:ln'+s+' w="7000">'+color(style.borderLeftColor)+'</a:ln'+s+'>').join('');
      return '<a:tc>'+body(td,td,o,lang,true)+'<a:tcPr marL="0" marR="0" marT="0" marB="0" anchor="ctr">'+
        border+color(style.backgroundColor,o.op)+'</a:tcPr></a:tc>';
    }).join('')+'</a:tr>').join('');
  return '<p:graphicFrame><p:nvGraphicFramePr>'+nv+'<p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>'+
    '<p:xfrm>'+coords(b)+'</p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">'+
    '<a:tbl><a:tblPr/><a:tblGrid>'+cols+'</a:tblGrid>'+data+'</a:tbl></a:graphicData></a:graphic></p:graphicFrame>';
}
// Preserve the original file bytes for supported formats. WebP is decoded
// once per deck and stored as PNG, compatible with older PowerPoint versions.
async function picture(ctx,nv,img,b,o){
  const src=img.src;
  if (!src.startsWith('data:image/')) throw new Error('A local picture is required for PowerPoint export.');
  if (!img.complete || !img.naturalWidth) await img.decode();
  let path=ctx.media.get(src);
  if(!path){
    let data=src, ext=/^data:image\/(png|jpeg|gif);base64,/i.exec(src)?.[1];
    if(/^data:image\/jpeg;base64,R0lGOD[dl]/i.test(src))ext='gif';
    if (!ext) {
      const c=document.createElement('canvas');
      c.width=img.naturalWidth;c.height=img.naturalHeight;
      c.getContext('2d').drawImage(img,0,0);
      data=c.toDataURL('image/png');ext='png';
    }
    path='media/studio-'+ctx.media.size+'.'+ext;
    ctx.zip.file('ppt/'+path,data.split(',')[1],{base64:true,compression:'STORE'});
    ctx.media.set(src,path);
  }
  const rid='rIdPic'+ctx.links.length;
  ctx.links.push('<Relationship Id="'+rid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../'+path+'"/>');
  const ratio=img.naturalWidth/img.naturalHeight;
  let crop='';
  if (o.fit==='cover'){
    const h=Math.max(0,Math.round(50000*(1-b.w/(b.h*ratio)))),v=Math.max(0,Math.round(50000*(1-b.h*ratio/b.w)));
    crop='<a:srcRect l="'+h+'" r="'+h+'" t="'+v+'" b="'+v+'"/>';
  } else if(o.fit!=='fill'){
    const w=Math.min(b.w,b.h*ratio),h=w/ratio;
    b=rect(b.x+(b.w-w)/2,b.y+(b.h-h)/2,w,h);
  }
  const alpha=o.op<1?'<a:alphaModFix amt="'+Math.round(100000*o.op)+'"/>':'';
  return '<p:pic><p:nvPicPr>'+nv+'<p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="'+
    rid+'">'+alpha+'</a:blip>'+crop+'<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>'+
    xfrm(b,o)+preset('rect')+'</p:spPr></p:pic>';
}

function group(ctx,objects){
  // Merge modules across intervening objects only if this preserves overlaps.
  // Tables are already native modules; PowerPoint won't group them.
  const groups=[];
  for(const el of objects){
    let target;
    if (el.group){
      for(let i=groups.length-1;i>=0;i--){
        const prev=groups[i];
        if(prev.key===el.group){target=prev;break;}
        const b=el.b;
        if(prev.items.some(({b:a})=>a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h)) break;
      }
    }
    if(!target){
      target={items:[],key:el.group,label:el.label};
      groups.push(target);
    }
    target.items.push(el);
  }
  return groups.map(({items,key,label})=>{
    const inside=items.map(e=>e.code).join('');
    if(!key||items.length===1)return inside;
    const b=bounds(items.map(e=>e.b));
    return '<p:grpSp><p:nvGrpSpPr>'+nativeName(++ctx.id,label||key)+'<p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'+
      '<p:grpSpPr><a:xfrm>'+coords(b)+coords(b,true)+'</a:xfrm></p:grpSpPr>'+inside+'</p:grpSp>';
  }).join('');
}

// Company Profile charts retain the imported series on the first grid line.
// Rebuild the plot and its value labels as a live PowerPoint chart. Keep the
// surrounding axis labels, legends and annotations as selectable slide groups.
// Incomplete or user-modified plots fall back to their actual canvas shapes.
function profileCharts(deck,page,slide) {
  const charts=[];
  if(!slide.profileSource) return charts;
  const objs=slide.data.objs;
  for(const root of objs.filter(o=>o.chartData&&o.grp)){
    const {direction,series,minimum,maximum,majorUnit}=root.chartData;
    const members=objs.filter(o=>o.grp===root.grp);
    const axes=members.filter(o=>o.sourcePrimitive==='chart-axis');
    const bars=members.filter(o=>o.chartValue!=null);
    if(!['col','bar'].includes(direction)||!Array.isArray(series)||!series.length||!bars.length||
      axes.length<2||members.some(o=>o.hidden||o.op===0)||!(maximum>minimum)) continue;
    const count=series[0]?.values?.length;
    if(!count||!series.every(s=>Array.isArray(s.categories)&&Array.isArray(s.values)&&
        s.values.length===count&&s.values.every(v=>v==null||Number.isFinite(v)))) continue;
    const expected=series.flatMap(s=>s.values).filter(v=>v!=null);
    if(expected.length!==bars.length||!bars.every(o=>series.some(s=>s.name===o.chartSeries&&
      s.values[o.chartCategoryIndex??s.categories.indexOf(o.chartCategory)]===o.chartValue))) continue;
    const labels=bars.map(o=>members[members.indexOf(o)+1]);
    const showValue=series[0].categories.length>0;
    if(showValue && !labels.every((o,j)=>o?.text!=null &&
      APP.plainText(APP.i18n.tx(o.text,'en')).trim()===String(bars[j].chartValue))) continue;
    const b=bounds(axes.flatMap(l=>[rect(l.x1,l.y1,0,0),rect(l.x2,l.y2,0,0)]));
    if(!(b.w>0&&b.h>0))continue;
    const horizontal=direction==='bar';
    const thickness=horizontal?bars[0].h:bars[0].w;
    const gap=(horizontal?b.h:b.w)/count/thickness-series.length;
    // StackSafe has no categories. PptxGenJS 4 drops empty strings from the
    // workbook's shared string table while still indexing them in the cells.
    // Keep blank slots in that table without inventing visible labels.
    const data=series.map(s=>({name:String(s.name),values:s.values.slice(),
      labels:s.values.map((_,k)=>String(s.categories[k]??'')||' ')}));
    const chartColors=series.map(s=>String(bars.find(o=>o.chartSeries===s.name)?.fill||s.color).replace(/^#/,''));
    if(!chartColors.every(c=>/^[0-9a-f]{6}$/i.test(c)))continue;
    const opts={
      objectName:data.map(s=>s.name).join(' / '),x:b.x/96,y:b.y/96,w:b.w/96,h:b.h/96,
      layout:{x:0,y:0,w:1,h:1},barDir:direction,barGrouping:'clustered',
      barGapWidthPct:Math.max(0,Math.min(500,Math.round(100*gap))),chartColors,
      valAxisMinVal:minimum,valAxisMaxVal:maximum,valAxisMajorUnit:majorUnit,
      catAxisHidden:true,valAxisHidden:true,valGridLine:{style:'none'},
      showLegend:false,showTitle:false,showValue,dataLabelFormatCode:'General',dataLabelPosition:'outEnd',
      dataLabelColor:String(labels[0]?.color||'#172B53').replace(/^#/,''),
      dataLabelFontBold:!!labels[0]?.bold,
      dataLabelFontSize:labels[0]?.bold ? (labels[0].fs||16)*.75 : Math.min((labels[0]?.fs||16)*.75,series.length>1?8:11)
    };
    page.addChart(deck.ChartType.bar,data,opts);
    charts.push({b,bars,labels:showValue?labels:[]});
  }
  return charts;
}

async function nativeSlide(ctx,root,slide,lang){
  const objects=[], objs=slide.data.objs||[];
  const entries=[...root.querySelectorAll(':scope > .fo[data-fi]')];
  // Measure the local text inset before PowerPoint applies the rotation.
  for(const el of entries) if(objs[el.dataset.fi]?.rot) el.style.transform='none';
  const place=(code,b,o)=>{
    // Source tables are drawn cell-by-cell to preserve spanning cells and
    // individual borders. Keep each complete table movable as a unit.
    const cell=slide.profileSource && o.sourceShapeId!=null &&
      (o.sourcePrimitive==='table-cell'||o.sourcePrimitive==='table-cell-border');
    const key=o.grp||(cell?'Table '+o.sourceShapeId:null);
    objects.push({code,b,group:o.type==='table'?null:key,label:o.moduleLabel||key});
  };
  // Legacy canvas pages have a separate footer, including its own light
  // backing. Keep it behind brand marks when the rest of the slide is dark.
  const footer=root.querySelector(':scope > .ft');
  if(footer && footer.offsetWidth && getComputedStyle(footer).visibility!=='hidden'){
    const b=box(footer,root), o={grp:'Frame',moduleLabel:'Slide frame'};
    const paint=color(getComputedStyle(footer).backgroundColor);
    place(shape(nativeName(++ctx.id,'Footer background'),b,o,preset('rect'),paint),b,o);
  }
  for(const el of root.querySelectorAll(':scope > .stitle, :scope > .cv-sub, .content .cv-sub, :scope > .ft > *')){
    const css=getComputedStyle(el);
    if(css.visibility==='hidden' || !el.offsetWidth) continue;
    const b=box(el,root),o={type:'text',grp:'Frame',moduleLabel:'Slide frame'},nv=nativeName(++ctx.id,el.alt||el.textContent);
    if(el.tagName==='IMG')place(await picture(ctx,nv,el,b,o),b,o);
    else if(el.textContent.trim())place(shape(nv,b,o,preset('rect'),'<a:noFill/>',body(el,el,o,lang)),b,o);
  }
  for (const el of entries){
    const o=objs[el.dataset.fi];
    if(!o||o.op===0||o.hidden)continue;
    if(ctx.chartObjects.has(o)){
      const chart=ctx.chartObjects.get(o);
      if(chart)place(chart.code,chart.b,{});
      continue;
    }
    const name=o.name||o.moduleLabel||o.type;
    const nv=nativeName(++ctx.id,name);
    if(o.type==='line'){
      const c=getComputedStyle(el.querySelector('path:not(.fo-hit)')).stroke;
      if(el.dataset.storyArrow){
        const routed=JSON.parse(el.dataset.storyArrow);
        const {code,b}=storyConnector(nv,o,c,routed);
        place(code,b,o);
        continue;
      }
      const {pts}=APP.OBJ_GEOM.lineGeom(objs,o);
      for(let i=1;i<pts.length;i++){
        const p=pts[i-1],q=pts[i],b=bounds([rect(...p,0,0),rect(...q,0,0)]);
        const seg={...o,head:i===1?o.head:null,tail:i===pts.length-1?o.tail:null};
        place(connector(i===1?nv:nativeName(++ctx.id,name),b,seg,c,p,q),b,o);
      }
      continue;
    }
    const b=box(el,root);
    if(o.type==='table')place(table(nv,el,b,o,lang),b,o);
    else if(o.type==='image'){
      const img=el.querySelector('img');
      if(img)place(await picture(ctx,nv,img,b,o),b,o);
      else if(el.textContent)place(shape(nv,b,o,preset('rect'),'<a:noFill/>',body(el,el,o,lang)),b,o);
    } else {
      const svg=el.querySelector('.fo-svg > *'),css=getComputedStyle(svg||el);
      const paint=color(svg?css.fill:css.backgroundColor,o.op)+stroke(o,svg?css.stroke:css.borderLeftColor);
      const inner=el.querySelector('.fo-t');
      place(shape(nv,b,o,geometry(o,svg,b),paint,inner?body(inner,el,o,lang,false,!!slide.profileSource):''),b,o);
    }
  }
  return group(ctx,objects);
}

async function prepareFallback(count){
  const message=APP.T(
    count+' custom layout slide(s) will be exported as pictures. Canvas slides stay editable. Continue?',
    '사용자 레이아웃 '+count+'장은 이미지로 내보냅니다. 캔버스는 편집할 수 있습니다. 계속하시겠습니까?',
    count+' 張自訂版型將以圖片匯出。畫布投影片仍可編輯。繼續匯出嗎？');
  if (!window.confirm(message))throw new Error(APP.T('Export canceled','내보내기 취소','取消匯出'));
  if(!window.htmlToImage)await new Promise((resolve,reject)=>{
    const tag=document.createElement('script');tag.src='vendor/html-to-image-1.11.13.js';
    tag.onload=resolve;tag.onerror=()=>reject(new Error('Missing offline image exporter.'));
    document.head.appendChild(tag);
  });
}

async function build(items,progress){
  if(!items.length)throw new Error('No visible slides.');
  const fallback=items.filter(item=>item.slide.layout!=='canvas').length;
  if(fallback)await prepareFallback(fallback);
  const deck=new window.PptxGenJS();
  deck.layout='LAYOUT_WIDE';deck.author='Andes Sales Studio';
  deck.title=items.every(({slide})=>slide.profileSource)?'Company Profile':'Success stories';
  const charts=items.map(({slide,story})=>{
    const page=deck.addSlide();
    if(slide.profileSource&&slide.hidden)page.hidden=true;
    // Notes may be private on an inserted copy. Read only the published
    // catalog itself and only when exporting the profile library directly.
    const published=window.ANDES_COMPANY_PROFILE;
    if(slide.profileSource&&story.kind==='company-profile'&&story.id===published?.id){
      const source=published.slides[slide.profileSource.page-1];
      // PowerPoint soft returns in the source may be U+000B, not legal XML.
      if(source?.id===slide.id&&source.notes?.en)page.addNotes(source.notes.en.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'\n'));
    }
    return profileCharts(deck,page,slide);
  });
  const zip=await window.JSZip.loadAsync(await deck.write({outputType:'arraybuffer'}));
  const stage=document.createElement('div');
  stage.setAttribute('aria-hidden','true');
  stage.style.cssText='position:fixed;left:-5000px;top:0;width:1280px;height:720px;pointer-events:none;';
  document.body.appendChild(stage);
  const media=new Map();
  try {
    for (const [i,{slide,story,lang}] of items.entries()){
      const n=i+1,ctx={id:1,links:[],media,zip,chartObjects:new Map()};
      const page='ppt/slides/slide'+n+'.xml',rels='ppt/slides/_rels/slide'+n+'.xml.rels';
      let source=await read(zip,page);
      // Reinsert chart frames in drawing order, keeping the package's original
      // relationships to the embedded Excel workbooks and chart caches.
      if(charts[i].length){
        let index=0;
        source=source.replace(/<p:graphicFrame>[\s\S]*?<\/p:graphicFrame>/g,code=>{
          const chart=charts[i][index++];
          ctx.id=Math.max(ctx.id,Number(code.match(/<p:cNvPr id="(\d+)"/)[1]));
          for(const o of [...chart.bars,...chart.labels])ctx.chartObjects.set(o,null);
          ctx.chartObjects.set(chart.bars[0],{b:chart.b,code});
          return '';
        });
      }
      stage.innerHTML=APP.renderSlide(slide,{case:story,lang,page:n,storyReady:true});
      const root=stage.firstElementChild;
      await document.fonts.ready;
      let content;
      if(slide.layout==='canvas')content=await nativeSlide(ctx,root,slide,lang);
      else {
        const img=new Image();
        img.src=await window.htmlToImage.toPng(root,{width:1280,height:720,pixelRatio:1.5});
        content=await picture(ctx,nativeName(++ctx.id,'Custom layout image'),img,rect(0,0,1280,720),{});
      }
      const bg=color(slide.data.background||getComputedStyle(root).backgroundColor);
      zip.file(page,source
        .replace('<p:spTree>',()=>'<p:bg><p:bgPr>'+bg+'</p:bgPr></p:bg><p:spTree>')
        .replace('</p:spTree>',()=>content+'</p:spTree>'));
      zip.file(rels,(await read(zip,rels)).replace('</Relationships>',()=>ctx.links.join('')+'</Relationships>'));
      progress?.(n,items.length);
      if(n%3===0)await tick();
    }
    return await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
  } finally {stage.remove();}
}
window.StoryPowerPoint={build};
})();
