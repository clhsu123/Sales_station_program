/* Presentation styles. Native canvas objects are the only drawing model.
 * A preview never changes the library. Persist an inverse formatting patch only
 * when the user applies a style to a slide or inserts a styled copy. */
(function (APP) {
'use strict';
// Role order: page, primary text, caption, panel, accent, link/line, highlight,
// divider, heading surface and secondary surface. Keep the published style IDs.
const themes = [
 ['Andes Signature','FFFFFF 112957 475E78 EFF4FA 006C58 2156AA F2B131 D4E0ED 153B78 08705D',9],
 ['Night Circuit','0A192C EFF6FD B7CBE0 142E48 77E0C6 90C4FF FFD072 365571 1C4776 12615F',7],
 ['Product Spotlight','F2F5F9 102D53 455C75 FFFFFF 096952 1A4E99 F6B33A CEDCEA 143665 126B58',12],
 ['Swiss Grid','FAFAF8 142037 4C5A6C ECF0F4 174A9E 164BB7 EDA932 BFCBD8 123E93 165586',0],
 ['Field Notes','FBF9F3 163B3A 465F5C F1EEE4 16624E 19575B D29A36 D6DBD0 1A4544 18614C',3],
 ['Blueprint','0E2B5B F5FAFF C0D7F0 183D70 9BE9CC A1D2FF FFCE75 466895 1B477F 105577',0],
 ['Panorama','FFFFFF 0C2D53 425C76 F0F5FA 006B60 1C599D F0AF31 CADCE7 0C2F58 05695F',8],
 ['Ink & Jade','F1F8F6 113546 435F61 FFFFFF 006B54 1C5373 EBA939 C6DED8 114651 006C57',15],
 ['Signal Flow','14192E F5F5FF C5CDE8 252F4D 8DE5CB A6BAFF F8C976 485678 3A467E 325D73',18],
 ['Technical Journal','FFFEFB 1E2E47 495A70 F3F4F1 1B6358 2D4C7B C78A25 C9D3D8 213A5C 226052',0]
].map(([name,colors,radius],j)=>{
  const [bg,ink,muted,soft,accent,blue,gold,rule,deep,green]=colors.split(' ').map(v=>'#'+v);
  const n=j+1, dark=[2,6,9].includes(n);
  const titleFont=[5,10].includes(n)?'Georgia, serif':n===6?'Consolas, monospace':[4,7].includes(n)?'Arial, sans-serif':null;
  return {n,name,bg,ink,muted,soft,accent,blue,gold,rule,radius,dark,deep,green,titleFont};
});
const hex = /^#[a-f\d]{6}$/i;
const linear = x => x<=.04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
const rgb = s => [1,3,5].map(i=>linear(parseInt(s.slice(i,i+2),16)/255));
const luminance = s => {
  const [r,g,b] = rgb(s);
  return .2126*r+.7152*g+.0722*b;
};

// Interpolate tints in OKLab so equal steps in a diagram look evenly spaced.
// Convert back to sRGB hex here for identical solid colors in SVG and DrawingML.
function lab(color){
  const [r,g,b]=rgb(color);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
  const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
  const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return [.2104542553*l+.793617785*m-.0040720468*s,
    1.9779984951*l-2.428592205*m+.4505937099*s,
    .0259040371*l+.7827717662*m-.808675766*s];
}
function mix(c,d,t){
  const a=lab(c),b=lab(d);
  const [L,A,B]=a.map((v,i)=>v+(b[i]-v)*t);
  const l=(L+.3963377774*A+.2158037573*B)**3;
  const m=(L-.1055613458*A-.0638541728*B)**3;
  const s=(L-.0894841775*A-1.291485548*B)**3;
  const colors=[4.0767416621*l-3.3077115913*m+.2309699292*s,
    -1.2684380046*l+2.6097574011*m-.3413193965*s,
    -.0041960863*l-.7034186147*m+1.707614701*s];
  return '#'+colors.map(v=>{
    const x=v<=.0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055;
    return Math.round(Math.max(0,Math.min(1,x))*255).toString(16).padStart(2,'0');
  }).join('');
}
function paint(p) {
  const white=p.dark?mix(p.soft,p.bg,.48):'#FFFFFF';
  const tint=mix(p.soft,p.accent,p.dark?.085:.065);
  const fills={
    '#F7F8F5':p.bg, '#FFFFFF':white,'#FAFBF9':mix(p.bg,p.soft,.5),
    '#F1F5FB':p.soft.toLowerCase()===white.toLowerCase()?mix(white,p.blue,.07):p.soft,
    '#FFFDF8':white,'#EEF6F0':tint,'#EDF5EF':tint,'#E4F0E7':mix(p.soft,p.accent,.16),'#D6E9DA':tint,
    '#E8EFF8':mix(p.soft,p.blue,.12),'#D6E3F1':mix(p.soft,p.blue,.20),
    '#35634A':p.green,'#2B6C51':p.green,'#172B53':p.deep,'#162E7A':p.deep,
    '#315577':mix(p.deep,p.blue,.31),'#426385':mix(p.deep,p.blue,.42),
    '#D8E0E8':p.rule,'#B08235':p.gold,'#F9F2E5':mix(p.soft,p.gold,.17)
  };
  function text(original,under){
    const c=String(original).toUpperCase(), l=luminance(under);
    const contrast = col=>{const fg=luminance(col);return (Math.max(l,fg)+.05)/(Math.min(l,fg)+.05);};
    const want = ['#35634A','#2B6C51','#36654B'].includes(c)?p.accent:
      ['#315577','#426385'].includes(c)?p.blue:
      ['#51617C','#4D6076'].includes(c)?p.muted:
      ['#FFFFFF','T:WHITE'].includes(c)?'#FFFFFF':c==='#795620'?p.gold:
      ['#162E7A','#172B53','#000000'].includes(c)||!hex.test(c)?p.ink:c;
    if(contrast(want)>=4.5)return want;
    // Retain useful color distinctions in technical labels. A solid panel
    // may require reversing the text polarity entirely.
    const target=[p.ink,'#FFFFFF','#08192D','#000000'].find(k=>contrast(k)>=4.5);
    if(contrast(want)<2 || want==='#FFFFFF')return target;
    for(const t of [.18,.35,.55,.8]){
      const adjusted=mix(want,target,t);
      if(contrast(adjusted)>=4.5)return adjusted;
    }
    return target;
  }
  return {fills,text};
}
function rich(s,fn){
  if(typeof s==='string') return s.replace(/\bstyle=(["'])(.*?)\1/gs,(_,q,css)=>'style='+q+fn(css)+q);
  if(!s||typeof s!=='object')return s;
  return Object.fromEntries(Object.entries(s).map(([k,v])=>[k,rich(v,fn)]));
}
function block(s,key,x,y,w,h,fill){
  return {id:s.id+'-style-'+key,designAddon:true,name:'Style · '+key,grp:s.id+'-trim',moduleLabel:'Design accents',
    type:'shape',shape:'rect',x,y,w,h,fill,lw:0,locked:true};
}
const sizing = document.createElement('canvas').getContext('2d');
function titleSettings(o,p,center){
  const plain=APP.plainText(typeof o.text==='string'?o.text:o.text?.en||o.text?.ko||'');
  if(p.titleFont)o.font=p.titleFont;
  if(center)o.align='center';
  if(o.font&&o.fs&&plain){
    sizing.font='700 '+o.fs+'px '+o.font;
    const w=sizing.measureText(plain).width;
    const desired=/^Title_Line/.test(o.name)&&p.n===8?1:{4:1.08,8:1.04,10:1.06}[p.n]||1;
    o.fs=+((o.fs*Math.min(desired,(o.w-12)/Math.max(1,w)*.965)).toFixed(2));
  }
}
function general(s,p){
  const d=s.data,arr=d.objs, {fills,text}=paint(p),n=p.n;
  const isBackground=o=>o.moduleLabel==='Background'||(o.x===0&&o.y===0&&o.w>=1278&&o.h>650);
  const isHeading=o=>o.moduleLabel==='Title and subtitle'&&o.y<142;
  const heading=arr.find(o=>o.name==='Case_Title'||(isHeading(o)&&o.text&&o.fs>=26));
  const poster=arr.some(o=>o.name==='Andes_Wordmark')&&!heading;
  const plainDrawing=arr.some(isBackground);
  const headImg=arr.some(o=>o.y<139&&o.type==='image'&&o.op!==0);
  const center=n===8&&!headImg;
  const banner=heading&&[3,7].includes(n)&&!headImg;
  const extra=[],boxes=[];
  const add=(...args)=>extra.push(block(s,...args));
  // The two directory-only records have a Studio title and subtitle outside the canvas.
  const summary=arr.some(o=>o.name==='Case summary panel')&&!plainDrawing;
  if(plainDrawing||summary)d.background=p.bg;
  if(summary){
    add('Summary',56,163,1168,1,p.rule);
    for(const o of arr){
      if(o.name==='Title accent'){o.x=56;o.y=162;}
      else if(o.y>=176)o.y+=58;
    }
  }
  if(heading){
    if(banner)add('Masthead',0,0,1280,145,p.deep);
    if(n===3)add('Edge',0,0,12,145,p.gold);
    if(n===7&&banner){
      // Wide masthead with a separate lead-in strip.
      add('Context',0,100,1280,45,p.soft);
    }
    if(n===4)add('Square',18,heading.y+18,15,15,p.blue);
    if(n===9)add('Signal',24,20,5,106,p.gold);
    if(n===10)add('Hairline',44,45,1192,1.4,p.ink);
    if(n===6)for(const x of [19,1261])for(let j=0;j<12;j++) add('Ruler '+x+'-'+j,x<640?x:x-9,161+j*44,j%3?4:9,1.5,p.rule);
  }
  if(p.dark)for(const o of arr){
    if(o.type!=='image'||o.hidden||o.op===0)continue;
    if(o.storyBrandLogo||/logo|wordmark|badge|_brand|publisher_mark|greenhills_|partner_190/i.test(o.name||'')||o.name==='IAR_Embedded_Workbench'||o.src==='a:andes-logo'){
      extra.push({...block(s,'Mat '+o.id,o.x-3,o.y-3,o.w+6,o.h+6,'#FFFFFF'),grp:o.grp,moduleLabel:o.moduleLabel,storyBrandLogo:!!o.storyBrandLogo});
    }
  }
  const under=(o)=>{
    const x=o.x+o.w*.5,y=o.y+o.h*.5;
    for(let k=boxes.length-1;k>=0;k--){
      const b=boxes[k];
      if(b.x<=x&&b.y<=y&&b.x+b.w>=x&&b.y+b.h>=y)return b.fill;
    }
    return p.bg;
  };
  for(const o of arr){
    if(o.op===0)continue;
    const isTitle=o===heading, head=isHeading(o)&&!!heading;
    const old=String(o.fill).toUpperCase();
    if(o.type==='table'){
      o.hfill=p.deep;o.bfill=p.soft;o.color=p.ink;continue;
    }
    if(o.type==='line'){
      const key=String(o.line).toUpperCase();
      if(['#315577','#426385','#172B53','#162E7A','#51617C'].includes(key))o.line=p.blue;
      if(key==='#35634A')o.line=p.accent;
      if(['#D8E0E8','#E1E9E6','#9BAFBC'].includes(key))o.line=key==='#9BAFBC'?p.muted:p.rule;
      if(n===10&&o.y1===146&&o.y2===146)o.line=p.ink;
      continue;
    }
    if(isBackground(o))o.fill=p.bg;
    else if(fills[old])o.fill=fills[old];
    if(['#D8E0E8','#DCE5E9','#E1E9E6','#D6E0EC','#FFFFFF'].includes(o.line)&&o.lw)o.line=p.rule;
    if(o.name==='Header_Rule'&&[4,5,10].includes(n))o.fill=n===5?p.gold:p.ink;
    if(/^(Title accent|Green title rule|Gold title rule)$/.test(o.name)){
      const gold=/Gold/.test(o.name)||old==='#B08235';
      o.fill=gold?p.gold:p.accent;
      if(heading&&n===8)o.x=gold?657:604;
      if(n===10||n===4)o.op=0;
      if(banner)o.fill=gold?p.gold:'#69CEB1';
    }
    if(o.shape==='rrect'&&!o.rot&&o.w>10&&o.h>10){
      o.rad=Math.min(.42,p.radius/Math.min(o.w,o.h));
    }
    if(o.shape==='rect'&&o.w>=60&&o.h>=30&&!o.rot&&!o.text&&p.radius&&o.w<1200&&/_Frame$/.test(o.name)&&!/_Item_/.test(o.name)&&o.fill==='#FFFFFF'){
      o.shape='rrect';o.rad=Math.min(.24,p.radius/Math.min(o.w,o.h));
    }
    if(hex.test(o.fill)&&o.w>6&&o.h>5&&o.op!==0&&!isBackground(o))boxes.push(o);
    if(!o.text)continue;
    // The imported one-line labels otherwise wrap into the next text box.
    if(!head&&o.fs>0&&o.w>12&&(/^(v2p\d+-\d+|modular-p017-micrograph-label-\d+)$/.test(o.id)||o.sourcePrimitive==='chart-bar')){
      const label=typeof o.text==='string'?o.text:o.text.en;
      if(label&&!/[<\n]/.test(label)&&o.h<o.fs*2.4){
        sizing.font=(o.bold?'700 ':'400 ')+o.fs+'px '+(o.font||'Noto Sans');
        const w=sizing.measureText(label).width;
        o.fs=+(o.fs*Math.min(1,Math.max(.77,(o.w-(o.type==='text'?12:0))*.95/Math.max(1,w)))).toFixed(3);
      }
      if(/^v2p(35|37)-/.test(o.id)&&o.fs>15&&o.fs<=16.8&&o.y>220)o.fs=15.8;
      if(/^v2p5[67]-24$/.test(o.id)&&o.y>=317&&o.y<326)o.y=326;
    }
    const lead=head&&banner&&n===7&&o.y+o.h/2>=100;
    const surface=lead?p.soft:head&&banner?p.deep:under(o);
    if(isTitle)titleSettings(o,p,center);
    if(head&&center){o.align='center';o.w=1280-o.x*2;}
    if(poster&&/^Title_Line/.test(o.name))titleSettings(o,p,false);
    const ink=lead?p.ink:head&&banner?(o.fs<=14&&o.y<47?'#9AEACE':'#FFFFFF'):text(o.color,surface);
    o.color=ink;
    o.text=rich(o.text,css=>{
      css=css.replace(/(^|;)(\s*color\s*:\s*)(#[0-9a-f]{6})/ig,(_,start,a,c)=>start+a+(head?ink:text(c,surface)));
      if(isTitle||(poster&&/^Title_Line/.test(o.name))){
        if(p.titleFont)css=css.replace(/font-family:(?:&#x27;|[^;])+/g,'font-family:'+p.titleFont);
        css=css.replace(/font-size:[.\d]+px/g,'font-size:'+o.fs+'px');
      }
      if(head&&center)css=css.replace(/text-align:\s*\w+/g,'text-align:center');
      return css;
    });
  }
  if(extra.length)arr.splice(isBackground(arr[0])?1:0,0,...extra);
}
const safeFields=new Set('x y w h x1 x2 y1 y2 sourceArrowScale shadow type kind line lw head tail shape fill font fs bold pad padL rot lh align valign color rad op text hfill bfill grp moduleLabel'.split(' '));
const eq=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
const valid=n=>Number.isInteger(n)&&n>=1&&n<=10;
const number=s=>valid(s?.storyStyle?.number)?s.storyStyle.number:0;
function original(slide){
  const s=APP.util.clone(slide),prev=s.storyStyle;
  if(!number(s)||!Array.isArray(prev.undo)||!s.data?.objs)return s;
  const nodes=new Map(s.data.objs.map(o=>[o.id,o]));
  for(const [id,key,before,after] of prev.undo){
    const o=nodes.get(id);
    // Never reintroduce a deleted object, or replace a field edited since Apply.
    if(!o||!safeFields.has(key)||!eq(o[key]??null,after))continue;
    if(before===null)delete o[key];else o[key]=before;
  }
  s.data.objs=s.data.objs.filter(o=>!o.designAddon);
  if(s.data.background===prev.bg){
    if(prev.originalBg==null)delete s.data.background;
    else s.data.background=prev.originalBg;
  }
  delete s.storyStyle;
  return s;
}
const previewThemes=new WeakMap();
function apply(slide,n,save=false){
  if(n===number(slide))return APP.util.clone(slide);
  const s=original(slide);
  if(!valid(n)||!s.data?.objs?.length||s.layout!=='canvas')return s;
  const before=save?new Map(s.data.objs.map(o=>[o.id,{...o}])):null;
  const originalBg=s.data.background;
  const helpers={mix,luminance,rich,paint};
  const sample=(s.storyFrom?.src||s.id)==='modular-p044'||(s.data.role==='modular-source'&&s.sourcePage===44);
  if((s.profileSource||s.profileFrom) && APP.profileLayout){
    APP.profileLayout(s,themes[n-1],helpers);
    APP.refineProfileData?.(s,themes[n-1],helpers);
    APP.refineProfileOverview?.(s,themes[n-1],helpers);
    APP.refineBenchmarks?.(s,themes[n-1],helpers);
    APP.refineProfileFigures?.(s,themes[n-1],helpers);
  }else if(!sample||!window.aspeedDesign||window.aspeedDesign(s,n)===false){
    general(s,themes[n-1]);
    APP.refineStory?.(s,themes[n-1],helpers);
  }
  if(save){
    const undo=[];
    for(const o of s.data.objs){
      const old=before.get(o.id);
      if(!old)continue;
      for(const k of new Set([...Object.keys(o),...Object.keys(old)])){
        if(safeFields.has(k)&&!eq(old[k],o[k]))undo.push([o.id,k,old[k]??null,APP.util.clone(o[k]??null)]);
      }
    }
    s.storyStyle={number:n,undo,originalBg,bg:s.data.background};
  }
  if(!save)previewThemes.set(s,themes[n-1]);
  return s;
}
function frame(root,s){
  const p=themes[number(s)-1]||previewThemes.get(s);
  if(!p||!s.data?.objs?.length||s.profileSource||s.profileFrom)return;
  const summary=s.data.objs.some(o=>o.designAddon&&o.name==='Style · Summary');
  const footer=root.querySelector(':scope > .ft');
  if(footer && (summary || s.data.objs.some(o=>o.moduleLabel==='Background'))){
    footer.style.background=p.dark?p.soft:p.bg;
    footer.style.borderColor=p.rule;
    for(const el of footer.querySelectorAll('.tag,.pg'))el.style.color=p.muted;
    for(const [cls,id] of [['.alogo','andes-logo'],['.rv','riscv-logo']]){
      const el=footer.querySelector(cls);
      if(el){
        const src=APP.imgSrc('a:'+id+(p.dark?'-rev':''));
        if(src)el.src=src;
      }
    }
  }
  if(!summary)return;
  root.classList.add('sd-summary');
  root.style.background=p.bg;
  root.querySelectorAll(':scope > svg.bgdeco, :scope > .chipimg').forEach(e=>e.remove());
  const title=root.querySelector('.stitle');
  if(title)title.style.color=p.ink;
  const subtitle=root.querySelector('.cv-sub');
  if(subtitle)subtitle.style.color=p.muted;
}
APP.storyDesign={themes,number,valid,apply,frame};
})(window.APP);
