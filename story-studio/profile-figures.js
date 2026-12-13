/* Figure-specific label positions for CPP002 V5 26Q3. An image, an offset
 * label and its underlying shape do not always share the same background.
 * These overrides address the actual printed surface, also in PowerPoint. */
(function(APP){
'use strict';
const white='#FFFFFF', navy='#102D48';

function type(o,rich,color,fs,align){
  if(!o?.text)return;
  o.color=color;
  if(fs)Object.assign(o,{fs,pad:0,padL:0,lh:1.14,valign:'m',font:'Arial, sans-serif',shadow:false});
  if(align)o.align=align;
  o.text=rich(o.text,css=>{
    css=css.replace(/\bcolor:\s*#[a-f\d]{6}/gi,'color:'+color);
    if(align)css=css.replace(/text-align:\s*\w+/ig,'text-align:'+align);
    if(!fs)return css;
    return css.replace(/font-family:(?:&#x27;|[^;])+/gi,'font-family:Arial, sans-serif')
      .replace(/font-size:[.\d]+px/gi,'font-size:'+fs+'px')
      .replace(/line-height:[^;]+/gi,'line-height:1.14')
      .replace(/(padding|margin(?:-left)?):[^;]+/gi,'$1:0')
      .replace(/white-space:[^;]+/gi,'white-space:normal');
  });
}

// Original topology: one VPU in core 0, four private I/D pairs, two MMIO
// connections, two memory channels and the incoming AXI port at the right.
function cluster(obj,p,rich,mix){
  if(obj(14))Object.assign(obj(14),{x:42,y:123,w:615,h:490});
  const panel=mix(p.bg,p.blue,p.dark?.14:.055);
  function region(n,x,y,w,h,fill,color=p.ink,size=17){
    const o=obj(n);
    if(!o)return;
    Object.assign(o,{x,y,w,h,fill,shape:'rrect',rad:Math.min(.16,p.radius/h),lw:0,shadow:false});
    type(o,rich,color,size,'center');
  }
  region(15,692,115,532,387,panel);
  region(19,708,128,500,40,p.deep,white,20);
  for(const [frame,core,name,outline,i,d,x,y] of [
    [50,53,52,51,55,54,708,180],[44,47,46,45,49,48,964,180],
    [26,31,30,28,33,32,708,309],[34,37,36,35,39,38,964,309]]){
    const vpu=frame===26, w=vpu?158:220;
    region(frame,x,y,244,117,p.bg);
    region(core,x+12,y+4,w,28,'none',p.accent,17);
    region(name,x+12,y+32,w,29,'none',p.ink,17);
    region(outline,x+12,y+63,w,43,panel);
    region(i,x+15,y+66,w/2-5,37,p.deep,white);
    region(d,x+14+w/2,y+66,w/2-5,37,p.deep,white);
    if(vpu){
      region(27,x+176,y+10,57,96,p.green);
      region(29,x+176,y+10,57,96,'none',white,16);
    }
  }
  region(23,708,440,133,46,p.green,white);
  region(21,849,440,253,46,p.deep,white,15);
  region(20,1110,440,98,46,p.green,white,15);
  for(const [wire,label,x,width] of [[41,22,735,76],[24,42,815,76],[40,18,910,106],[25,43,1046,106],[16,17,1160,76]]){
    const o=obj(wire);
    if(o)Object.assign(o,{x1:x,x2:x,y1:wire===16?549:489,y2:wire===16?489:549,line:p.blue,lw:1.6});
    region(label,x-width/2,554,width,48,'none',p.ink,15);
  }
  // The old layout's split tagline is also present in the new footer.
  if(obj(7)?.sourceLayer==='layout' && obj(7).sourceTextPlain?.includes('Mainstream'))obj(7).op=0;
}

APP.refineProfileFigures=function(slide,p,{rich,mix}){
  const page=slide.profileSource?.page;
  if(!page)return;
  const prefix='company-profile-p'+String(page).padStart(3,'0')+'-o';
  const byId=new Map(slide.data.objs.map(o=>[o.id,o]));
  const obj=n=>byId.get(prefix+String(n).padStart(5,'0'));
  const ink=(ids,color,fs,align)=>ids.forEach(id=>type(obj(id),rich,color,fs,align));
  // Keep captions and the transparent margins of the logos on separate rows.
  function picture(id,x,y,w,h,mat){
    const image=obj(id);
    if(!image)return;
    Object.assign(image,{x,y,w,h});
    const back=byId.get(slide.id+'-profile-image-mat-'+image.id);
    if(back)Object.assign(back,mat || {x:x-6,y:y-6,w:w+12,h:h+12});
  }
  if(page===16 && obj(43)){
    // Align the three roadmap lanes and keep each clock label directly below
    // its product group. Preserve the source model lists and arrow endpoints.
    function tile(n,x,y,w,h,fill,color,size){
      const o=obj(n);
      if(!o)return;
      Object.assign(o,{x,y,w,h,fill,lw:0,line:'none',shadow:false,rad:Math.min(.15,p.radius/h)});
      type(o,rich,color,size,'center');
    }
    for(const [group,header,stage,x,fill] of [
        [14,16,15,480,p.deep],[31,33,32,736,mix(p.deep,p.green,.5)],[37,38,39,992,p.green]]){
      tile(header,x,104,242,35,'none',p.ink,20);
      tile(group,x,144,242,280,fill,white,18);
      const main=obj(group);
      if(main?.text?.en){
        Object.assign(main,{pad:14,padL:12,valign:'t'});
        main.text.en=main.text.en.replace(/text-decoration:underline/gi,'font-size:25px')
          .replace(/<div style="text-align:center;/,'<div style="margin-bottom:10px;text-align:center;');
      }
      tile(stage,x,430,242,32,'none',p.ink,18);
      const speed=obj(stage);
      if(speed?.text?.en)speed.text.en=speed.text.en.replace(/<div [^>]*><br><\/div>(?=<\/div>$)/,'');
    }
    const soft=mix(p.bg,p.blue,p.dark?.15:.08);
    tile(29,292,104,165,35,'none',p.ink,19);
    for(const [bg,box,tag,name,y,h] of [[19,20,24,27,144,98],[17,18,23,23,250,98],[21,22,25,26,356,133]]){
      tile(bg,46,y,408,h,soft);
      tile(box,54,y+5,232,h-10,'none',p.ink,19);
      tile(tag,307,y+7,140,h-14,p.deep,white,18);
      if(name!==tag)tile(name,307,y+7,140,h-14,'none',white,18);
    }
    tile(28,280,492,190,34,'none',p.muted,16);
    for(const [n,x] of [[30,46],[42,201],[40,333]])tile(n,x,532,121,94,soft,p.ink,17);
    if(obj(36))Object.assign(obj(36),{x1:265,x2:302,y1:448,y2:448,lw:2,line:p.accent});
    if(obj(41))Object.assign(obj(41),{x1:171,x2:197,y1:579,y2:579,lw:2,line:p.accent});
    tile(35,480,470,754,115,soft,p.ink,16.8);
    if(obj(35)){
      type(obj(35),rich,p.ink,16.8,'left');
      obj(35).pad=obj(35).padL=9;
    }
    tile(43,480,592,540,58,'none',p.muted,15);
    type(obj(43),rich,p.muted,15,'left');
    picture(34,1049,591,166,55);
  }
  if([67,69,71,73,75].includes(page)){
    // Consistent gutters around the five related processor block diagrams.
    for(const o of slide.data.objs){
      if(o.sourceLayer||o.profileRedraw||!o.text||o.designAddon||o.y<90)continue;
      const main=o.h>260;
      Object.assign(o,{line:'none',lw:0,fill:mix(p.bg,p.blue,p.dark?.15:.065),shadow:false});
      type(o,rich,p.ink,main?19.5:18.5,'left');
      o.pad=o.padL=10;
      if(o.h>360)o.h-=17;
    }
  }
  if(page===54 && obj(29)){
    // The three questions and the three service descriptions are two
    // independent lists in the source. Keep each list in its own column.
    function place(id,x,y,w,h,size,color,align='left'){
      const o=obj(id);
      if(!o)return;
      Object.assign(o,{x,y,w,h,line:'none',lw:0,shadow:false});
      type(o,rich,color,size,align);
    }
    place(29,46,110,1188,46,30,p.ink);
    for(const [panel,question,y,fill] of [[13,14,190,p.deep],[15,16,334,mix(p.deep,p.green,.5)],[17,18,478,p.green]]){
      place(panel,46,y,407,132);
      if(obj(panel))Object.assign(obj(panel),{fill,shape:'rrect',rad:p.radius/132});
      place(question,65,y+8,369,116,24,white,'center');
    }
    for(const [icon,heading,body,y,h] of [[26,21,22,173,110],[25,19,20,339,112],[27,23,24,510,74]]){
      const mark=obj(icon);
      if(mark){
        const scale=50/Math.max(mark.w,mark.h);
        place(icon,494+(50-mark.w*scale)/2,y+7,mark.w*scale,mark.h*scale);
        mark.fill=p.accent;
      }
      place(heading,565,y,660,42,25,p.ink);
      place(body,565,y+44,660,h,20,p.muted);
      if(obj(body))obj(body).valign='t';
    }
  }
  if((page===79||page===111) && obj(15)?.sourceTextPlain==='CPU Subsystem'){
    obj(15).fill=mix(p.deep,p.green,.35);
    ink([15],white,17,'center');
  }
  if(page===123){
    for(const [n,y,fill] of [[14,111,p.deep],[16,295,mix(p.deep,p.green,.5)],[18,479,p.green]]){
      const title=obj(n+1),points=obj(n);
      if(!title||!points)continue;
      const tile={shape:p.radius?'rrect':'rect',rad:p.radius/164,y,h:164,line:'none',lw:0,shadow:false};
      Object.assign(title,tile,{x:46,w:386,fill});
      Object.assign(points,tile,{x:442,w:790,fill:mix(p.bg,p.blue,p.dark?.14:.065)});
      type(title,rich,white,25,'center');
      type(points,rich,p.ink,23,'left');
      title.pad=title.padL=16;
      points.pad=points.padL=24;
      // The source importer emitted two list dots per paragraph.
      if(points.text?.en)points.text.en=points.text.en.replace(/>•• /g,'>• ');
    }
  }
  if(page===270 && obj(14)){
    const parts=slide.data.objs.filter(o=>o.derivedFrom===prefix+'00015' && o.profileRedraw);
    if(parts.length){
      const boxes=parts.filter(o=>o.type!=='line');
      const left=Math.min(...boxes.map(o=>o.x)),top=Math.min(...boxes.map(o=>o.y));
      const factor=495/(Math.max(...boxes.map(o=>o.x+o.w))-left);
      const x=v=>740+(v-left)*factor,y=v=>148+(v-top)*factor;
      for(const o of parts){
        if(o.type==='line')Object.assign(o,{x1:x(o.x1),y1:y(o.y1),x2:x(o.x2),y2:y(o.y2)});
        else Object.assign(o,{x:x(o.x),y:y(o.y),w:o.w*factor,h:o.h*factor});
        if(o.fs)o.fs*=factor;
      }
      const notes=obj(14);
      Object.assign(notes,{x:46,y:110,w:683,h:540});
      type(notes,rich,p.ink,16.4,'left');
      notes.valign='t';
      if(notes.text?.en)notes.text.en=notes.text.en.replace(/<span style="([^"]*)">(Private Caches L1|Shared Cache L2|Cluster with Multicore Cache Coherency|Bus Interfaces|Core vs\. external-bus clock)<\/span>/g,
        (_,css,label)=>'<span style="'+css+';font-weight:700;color:'+p.accent+'">'+label+'</span>');
    }
  }
  if(page===64 && obj(14)){
    Object.assign(obj(14),{x:115,y:149,w:1050,h:186});
    ink([14],p.ink,54,'center');
    picture(16,238,414,264,90,{x:137,y:365,w:466,h:188});
    picture(15,704,305,412,309,{x:677,y:365,w:466,h:188});
  }
  if(page===307){
    picture(15,133,517,191,77,{x:118,y:480,w:221,h:148});
    picture(16,401,487,134,134,{x:358,y:480,w:220,h:148});
    picture(17,686,112,488,490);
    if(obj(18))Object.assign(obj(18),{x:660,y:613,w:540,h:39});
    ink([18],p.ink,21,'center');
  }
  if(page===313){
    if(obj(16))Object.assign(obj(16),{line:'none',lw:0});
    if(obj(19))obj(19).line='#54789B';
    picture(14,595,594,117,44);
    picture(15,737,596,99,38);
    if(obj(21))Object.assign(obj(21),{x:855,y:566,w:383,h:88,fill:p.bg,line:'none',lw:0});
    ink([21],p.ink,16,'left');
  }
  if([170,181,192].includes(page)){
    const trace=page===192?92:page===181?98:93;
    if(obj(trace)?.sourceTextPlain?.includes('Andes Trace')){
      ink([trace],navy,18,'center');
      if(page===192 && obj(91)?.type==='line'){
        const box=obj(trace);
        box.x=obj(91).x2-box.w-6;
        box.y=obj(91).y2-22;
        box.h=44;
        ink([22],white,17,'center');
        ink([69],navy,26,'center');
        const panel=obj(65);
        if(panel && obj(66) && obj(94)){
          for(const [part,left,width] of [[66,.41,.26],[94,.67,.32]]){
            Object.assign(obj(part),{x:panel.x+panel.w*left,y:panel.y+panel.h-30,w:panel.w*width,h:25});
          }
          ink([66,94],navy,14,'center');
        }
      }
    }
  }
  if(page===237 && obj(55))cluster(obj,p,rich,mix);

  // These labels sit on the original illustration rather than on the slide.
  // Port names are embedded in short captions in the original, with
  // PowerPoint adding more internal margin than the available width.
  if(page===79)ink([16],navy,15,'center');
  if([125,126,160,161,162,163].includes(page)){
    for(const o of slide.data.objs){
      if(o.fill==='#7A818A'&&o.text){
        o.fill=p.deep;
        type(o,rich,white,14,'center');
      }
    }
  }
  if(page===114)ink([68],p.ink,18,'center');
  if(page===125 || page===126)ink([42,43],white,16,'center');
  if(page===12 && obj(30)){
    Object.assign(obj(30),{fill:p.deep,h:22,w:88});
    ink([30],white,13,'center');
  }
  if(page===25 && obj(36)){
    obj(36).fill=p.bg;
    ink([36],p.ink,20,'left');
  }
  if(page===217 && obj(128)){
    obj(128).fill=p.deep;
    ink([128],white,19);
    obj(128).pad=obj(128).padL=12;
  }
  if(page===277){
    ink([17,23,47],p.ink,15,'center');
    ink([39,60],navy,15,'center');
    ink([29,36],navy,15,'center');
    ink([52,56],white,19,'center');
    for(const n of [51,55])if(obj(n))obj(n).fill=p.deep;
    if(obj(20))obj(20).fill=p.green;
    ink([58],p.ink,16,'center');
  }
  // The trace diagrams use overlapping boxes to denote replicated blocks.
  // Lay the labels out in the same footprint with one row per original box.
  function stack(ids,fill,color){
    const layers=ids.map(obj);
    if(!layers.every(Boolean))return;
    const x=Math.min(...layers.map(o=>o.x)),y=Math.min(...layers.map(o=>o.y));
    const w=Math.max(...layers.map(o=>o.x+o.w))-x;
    const h=(Math.max(...layers.map(o=>o.y+o.h))-y)/layers.length;
    layers.forEach((o,i)=>{
      Object.assign(o,{x,y:y+i*h,w,h:h-.8,fill,shadow:false,line:'none',lw:0});
      type(o,rich,color,Math.min(17,h*.74,w/15),'center');
      // Retain every span and word when bringing the part ID onto the same line.
      if(o.text?.en)o.text={...o.text,en:o.text.en.replace(/<\/div>\s*<div [^>]*>/gi,' ').replace(/<br\s*\/?>/gi,' ')};
    });
  }
  if(page===292){
    stack([21,27,28],p.deep,white);
    stack([36,37,49],p.green,white);
    ink([22,25],navy,13,'center');
    ink([20,38],white,12,'center');
    for(const n of [20,38])if(obj(n))obj(n).fill=p.green;
    ink([63,67],p.ink,14,'center');
    for(const n of [16,17])if(obj(n))obj(n).fill=mix(p.bg,p.blue,p.dark?.11:.055);
    if(obj(42)){obj(42).rot=0;ink([42],p.ink,13,'left');}
    if(obj(23))obj(23).fill=p.deep;
    ink([24],white,14,'center');
    ink([31,32,33],p.ink,15,'center');
  }
  if(page===293){
    stack([20,21,26],p.green,white);
    stack([22,23,24],p.deep,white);
    ink([31,32,33,41],p.ink,14,'center');
    if(obj(25))obj(25).fill=p.deep;
    ink([25],white,16,'center');
  }
  if(page===305 && obj(67) && obj(83)){
    const x=obj(67).x,y=obj(67).y,w=obj(67).w,h=obj(67).h;
    for(let i=0;i<4;i++){
      const o=obj(67+i);
      if(!o)continue;
      Object.assign(o,{x:x+(w/2+5)*(i%2),y:y+Math.floor(i/2)*26,w:w/2+2,h:23,fill:p.deep,lw:0});
      type(o,rich,white,14,'center');
    }
    Object.assign(obj(83),{x:x+3,y:y+52,w:w+2,h:h-53});
    if(p.dark){
      const logo=obj(83);
      slide.data.objs.splice(slide.data.objs.indexOf(logo),0,{
        id:slide.id+'-mark-back',type:'shape',shape:'rrect',fill:white,x:x+2,y:y+51,w:w+4,h:h-51,
        lw:0,designAddon:true,grp:logo.grp,moduleLabel:logo.moduleLabel,name:'Logo backing'});
    }
    const band=mix(p.bg,p.blue,p.dark?.11:.075);
    for(const n of [15,16,17,18,19,20,21,22]){
      if(obj(n))obj(n).fill=n%2?band:p.bg;
      ink([n],p.ink);
    }
    if(obj(23))obj(23).fill='#E5EEF6';
    ink([23,34,45],navy);
  }
  if(page===296)for(const n of [24,25,26,28]){
    const o=obj(n);
    if(o){
      type(o,rich,navy,16,'left');
      o.pad=9;
    }
  }
  if(page===299){
    ink([22,24,26,28],navy,12,'center');
    ink([19,20],navy,14,'center');
    ink([29],navy,16,'left');
    for(const n of [19,20,22,24,26,28,29])if(obj(n))obj(n).fill=white;
  }
  if(page===302)ink([39],navy,19,'center');
  if(page===308)ink([48],navy,14,'center');
};
})(window.APP);
