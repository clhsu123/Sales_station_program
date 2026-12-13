/* Presentation styles. Native canvas objects are the only drawing model.
 * A preview never changes the library. Persist an inverse formatting patch only
 * when the user applies a style to a slide or inserts a styled copy. */
(function (APP) {
'use strict';
const themes = [
 ['Andes Signature','FFFFFF 112962 476182 EBF2FA 08765D 2451AA F2B63B D4E0EE',10],
 ['Night Circuit','07182F F2F8FF A8C4DA 112F4B 52E3C4 7EB6FF FFC45A 2B4E6B',7],
 ['Product Spotlight','F3F6FA 112C58 445E78 FFFFFF 146B54 183D85 F9B333 CFDDEA',15],
 ['Swiss Grid','F9F9F5 121D33 495567 E8ECEF 1647C2 1442B0 F7B834 B9C5D2',0],
 ['Field Notes','F7F4ED 193C3B 546964 EFE9DA 14644F 1E555A D49E3C CDD6C9',3],
 ['Blueprint','102F75 FFFFFF C6DCF8 143980 A9F2D4 9DCEFF FFCC62 48639A',0],
 ['Panorama','FFFFFF 0F2B54 415978 F1F6FB 007563 225CA7 FBAF32 C9DAE8',8],
 ['Ink & Jade','F1F8F5 122F44 466363 FFFFFF 00765F 225480 EBA832 C8DEDA',20],
 ['Signal Flow','15182C F6F4FF C6C8E4 292D48 78E2BA A2AEFF FBC76C 474C6F',25],
 ['Technical Journal','FFFEFB 202C46 495A71 F5F4EF 21635F 283F70 C78F36 CED2D4',0]
].map(([name,colors,radius],j)=>{
  const [bg,ink,muted,soft,accent,blue,gold,rule]=colors.split(' ').map(v=>'#'+v);
  const n=j+1, dark=[2,6,9].includes(n);
  const deep=['','#143977','#184878','#143463','#1647C2','#214842','#19458F','#102F56','#124A55','#3D4381','#223451'][n];
  const green=['','#08765D','#10605D','#146B54','#19428B','#14644F','#115A78','#007563','#00765F','#385677','#21635F'][n];
  const titleFont=[5,10].includes(n)?'Georgia, serif':n===6?'Consolas, monospace':[4,7].includes(n)?'Arial, sans-serif':null;
  return {n,name,bg,ink,muted,soft,accent,blue,gold,rule,radius,dark,deep,green,titleFont};
});
const hex = /^#[a-f\d]{6}$/i;
const luminance = s => {
  const [r,g,b] = s.slice(1).match(/../g).map(c=>parseInt(c,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
};
function mix(c,d,t){
  return '#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*(1-t)+parseInt(d.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
}
function paint(p) {
  const white=p.dark?mix(p.soft,p.bg,.48):'#FFFFFF';
  const tint=mix(p.soft,p.accent,p.dark?.10:.085);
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
    return [want,p.ink,'#FFFFFF','#071528'].find(k=>contrast(k)>=4.45)||'#000000';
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
    add('Summary',56,187,1168,4,p.accent);
    for(const o of arr){
      if(o.name==='Title accent')o.y=159;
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
    if(o.storyBrandLogo||/logo|wordmark|badge/i.test(o.name||'')||o.w/o.h>2.9||o.src==='a:andes-logo'){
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
const safeFields=new Set('x y w h x1 x2 y1 y2 sourceArrowScale type kind line lw head tail shape fill font fs bold pad padL rot lh align valign color rad op text hfill bfill grp moduleLabel'.split(' '));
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
function apply(slide,n,save=false){
  if(n===number(slide))return APP.util.clone(slide);
  const s=original(slide);
  if(!valid(n)||!s.data?.objs?.length||s.layout!=='canvas')return s;
  const before=save?new Map(s.data.objs.map(o=>[o.id,{...o}])):null;
  const originalBg=s.data.background;
  const sample=(s.storyFrom?.src||s.id)==='modular-p044'||(s.data.role==='modular-source'&&s.sourcePage===44);
  if((s.profileSource||s.profileFrom) && APP.profileLayout){
    APP.profileLayout(s,themes[n-1],{mix,luminance,rich,paint});
  }else if(!sample||!window.aspeedDesign||window.aspeedDesign(s,n)===false)general(s,themes[n-1]);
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
  return s;
}
function frame(root,s){
  if(!s.data?.objs?.some(o=>o.designAddon&&o.name==='Style · Summary'))return;
  const p=themes[number(s)-1]||themes.find(t=>t.bg===s.data.background);
  if(!p)return;
  root.style.background=p.bg;
  root.querySelectorAll(':scope > svg.bgdeco, :scope > .chipimg').forEach(e=>e.remove());
  const title=root.querySelector('.stitle');
  if(title)title.style.color=p.ink;
  const subtitle=root.querySelector('.cv-sub');
  if(subtitle)subtitle.style.color=p.muted;
}
APP.storyDesign={themes,number,valid,apply,frame};
})(window.APP);
