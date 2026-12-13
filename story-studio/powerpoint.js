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
function textLines(container) {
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
      row.runs.push({...fmt,text:node.data.slice(start,end).replace(/[\r\n]/g,'')});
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
function body(el,outer,o,lang,table=false){
  const rows=textLines(el);
  const tag=table?'a:txBody':'p:txBody';
  if(!rows.length) return table?'<a:txBody><a:bodyPr/><a:p/></a:txBody>':'';
  const r=outer.getBoundingClientRect();
  const middle=(rows[0].cy+rows.at(-1).cy)/2-r.top;
  const shift=middle*2-r.height;
  let content='';
  rows.forEach((row,index)=>{
    const align=({center:'ctr',right:'r',end:'r'})[row.align]||'l';
    const inset=align==='r'? Math.max(0,r.right-row.right) : Math.max(0,row.x-r.left);
    const indent=align==='ctr'?'':(align==='r'?' marR="':' marL="')+emu(inset)+'"';
    const line=index?row.cy-rows[index-1].cy:row.size*1.12;
    const scale=Math.min(1,Math.max(.55,(r.width-(align==='ctr'?0:inset))/Math.max(1,row.right-row.x)));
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

async function nativeSlide(ctx,root,slide,lang){
  const objects=[], objs=slide.data.objs||[];
  const entries=[...root.querySelectorAll(':scope > .fo[data-fi]')];
  // Measure the local text inset before PowerPoint applies the rotation.
  for(const el of entries) if(objs[el.dataset.fi]?.rot) el.style.transform='none';
  const place=(code,b,o)=>objects.push({code,b,group:o.type==='table'?null:o.grp,label:o.moduleLabel});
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
      place(shape(nv,b,o,geometry(o,svg,b),paint,inner?body(inner,el,o,lang):''),b,o);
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
  deck.layout='LAYOUT_WIDE';deck.title='Success stories';deck.author='Andes Sales Studio';
  for (const item of items) deck.addSlide();
  const zip=await window.JSZip.loadAsync(await deck.write({outputType:'arraybuffer'}));
  const stage=document.createElement('div');
  stage.setAttribute('aria-hidden','true');
  stage.style.cssText='position:fixed;left:-5000px;top:0;width:1280px;height:720px;pointer-events:none;';
  document.body.appendChild(stage);
  const media=new Map();
  try {
    for (const [i,{slide,story,lang}] of items.entries()){
      const n=i+1,ctx={id:1,links:[],media,zip};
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
      const page='ppt/slides/slide'+n+'.xml',rels='ppt/slides/_rels/slide'+n+'.xml.rels';
      const bg=color(slide.data.background||getComputedStyle(root).backgroundColor);
      zip.file(page,(await read(zip,page))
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
