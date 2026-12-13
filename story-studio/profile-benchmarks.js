/* The four plots on CPP002 pp. 344–345 are pictures with separate editable
 * numeric labels. The labels supersede the heights in the older pictures.
 * Keep their original objects and derive each bar from the printed value. */
(function(APP) {
'use strict';
const plans={
  344:[
    [10,'97516100c2e1b12624b76f256f4df955',12,11],
    [7,'06e5e9e15a671a72fb727117eff1cfd1',13,14]
  ],
  345:[
    [11,'44ee3cc7461be786be80c47488e903f7',14,13],
    [12,'d1f09a4bf980dc2f9a7fb872102080b4',15,16]
  ]
};
const id=(page,n)=>'company-profile-p'+page+'-o'+String(n).padStart(5,'0');
const plain=o=>APP.plainText(typeof o.text==='string'?o.text:o.text?.en||'').trim();
const font='Arial, sans-serif';
const visible=o=>o&&!o.hidden&&o.op!==0&&!o.rot;

function plot(src,values,page,column){
  const title=column?'Dhrystone/MHz':'Coremark/MHz';
  const grp=src.id+'-plot', left=column?704:96, width=506;
  const top=187, bottom=page===345?485:575, max=column?3.5:6;
  const y=v=>bottom-(bottom-top)*v/max;
  const parts=[];
  function part(role,name,props){
    parts.push({id:grp+'-'+parts.length,grp,moduleLabel:title,name,
      derivedFrom:src.id,sourcePrimitive:src.sourcePrimitive,sourceShapeId:src.sourceShapeId,
      sourceShapeName:src.sourceShapeName,benchmarkRole:role,op:0,...props});
  }
  function label(role,text,x,y,w,h,fs,align='center'){
    part(role,text,{type:'shape',shape:'rect',x,y,w,h,fill:'none',line:'none',lw:0,
      text:{en:text,ko:text,zh:text},font,fs,color:'#172B53',align,bold:role!=='tick',
      valign:'m',lh:1.1,pad:0,autoH:false});
  }
  function line(role,name,x1,y1,x2,y2){
    part(role,name,{type:'line',kind:'straight',x1,y1,x2,y2,head:'none',tail:'none',
      line:'#D8E0E8',lw:role==='grid'?.95:1.35});
  }
  label('heading',title,left,111,width,44,29);
  for(let tick=0;tick<=max;tick+=column?.5:1){
    const level=y(tick);
    line(tick?'grid':'axis',title+' · '+tick,left,level,left+width,level);
    label('tick',String(tick),left-46,level-13,34,26,18,'right');
  }
  line('axis',title+' · Y',left,top,left,bottom);
  values.forEach((o,i)=>{
    const category=i?'45-Series':'25-Series',x=left+width*(.25+i*.5);
    const start=y(Number(plain(o)));
    part(i?'current':'baseline',category+' · '+title,{type:'shape',shape:'rect',
      x:x-65,y:start,w:130,h:bottom-start,fill:i?'#35634A':'#315577',line:'none',lw:0,
      benchmarkValue:o.id});
    label('series',category,x-100,bottom+8,200,38,22);
  });
  return parts;
}

// Seed the native objects once in the published catalog. With opacity zero
// in Original, changes to their text and geometry survive switches of style.
APP.publishBenchmarks=function(slide,mapImage){
  const page=slide.profileSource?.page, plan=plans[page];
  if(!plan||slide.id!=='company-profile-p'+page)return slide;
  const objs=slide.data.objs;
  const byId=new Map(objs.map(o=>[o.id,o])), drawings=new Map();
  for(const [column,[index,asset,first,last]] of plan.entries()){
    const src=byId.get(id(page,index)),values=[first,last].map(n=>byId.get(id(page,n)));
    if(!visible(src)||src.type!=='image'||src.src!=='a:cp-'+asset||src.benchmarkSource||
       values.some(o=>!visible(o)||!/^\d\.\d{2}$/.test(plain(o))||Number(plain(o))>(column?3.5:6)))return slide;
    drawings.set(src,[{...src,benchmarkSource:mapImage(src.src)},...plot(src,values,page,column)]);
  }
  return {...slide,data:{...slide.data,objs:objs.flatMap(o=>drawings.get(o)||[o])}};
};

APP.refineBenchmarks=function(slide,p,{mix,rich,paint}){
  const page=slide.profileSource?.page,plan=plans[page];
  if(!plan)return;
  const objs=slide.data.objs,byId=new Map(objs.map(o=>[o.id,o]));
  const get=n=>byId.get(id(page,n));
  const plots=plan.map(([index])=>{
    const src=get(index);
    const pieces=objs.filter(o=>o.benchmarkRole&&o.derivedFrom===src?.id);
    return {src,pieces};
  });
  // Never cover a replacement picture or regenerate a deleted chart part.
  if(plots.some(({src,pieces})=>!visible(src)||!src.benchmarkSource||src.benchmarkSource!==src.src||
     !pieces.length||pieces.some(o=>o.benchmarkValue&&!visible(byId.get(o.benchmarkValue)))))return;

  const palette={heading:p.ink,tick:p.muted,series:p.ink,axis:p.muted,
    grid:mix(p.bg,p.muted,p.dark?.27:.22),baseline:p.blue,current:p.accent};
  const ink=paint(p).text;
  function format(o,x,y,w,h,fs,color,fill='none'){
    if(!visible(o))return;
    Object.assign(o,{x,y,w,h,fs,color,fill,font,bold:true,align:'center',valign:'m',pad:0,padL:0,lh:1.12});
    // Only these simple one-line source labels are restyled. Keep user text.
    o.text=rich(o.text,css=>css.replace(/(^|;)\s*(font-family|font-size|color|padding|margin(?:-left)?|text-align|line-height|white-space):((?:&#x27;|[^;])*)/gi,
      (_,start,key)=>start+key+':'+({'font-family':font,'font-size':fs+'px',color,padding:0,
        margin:0,'margin-left':0,'text-align':'center','line-height':1.12,'white-space':'normal'})[key]));
  }
  for(const {src,pieces} of plots){
    src.op=0;
    for(const o of objs)if(o.designAddon&&o.name==='Image mat '+src.id)o.op=0;
    for(const o of pieces){
      const color=palette[o.benchmarkRole];
      o.op=1;
      if(o.type==='line')o.line=color;
      else if(o.text)o.color=color;
      else if(o.benchmarkValue){
        o.fill=color;
        const value=byId.get(o.benchmarkValue);
        format(value,o.x,o.y+7,o.w,43,30,ink('#FFFFFF',o.fill));
        Object.assign(value,{grp:o.grp,moduleLabel:o.moduleLabel});
      }
    }
  }
  const tag=mix(p.bg,p.accent,p.dark?.13:.09);
  format(get(page===344?9:8),586,114,108,38,22,ink('#35634A',tag),tag);
  if(page===344){
    const title=get(8);
    if(title?.text?.en&&plain(title)===title.sourceTextPlain){
      title.text.en=title.text.en.replace('45vs 25','45 vs 25');
    }
  }else{
    const note=mix(p.bg,p.blue,p.dark?.10:.065);
    format(get(9),48,552,1184,66,23,ink('#172B53',note),note);
    // The isolated “5.50” is an independent text box in the source, with
    // no series or units attached. Keep it separate from the four values.
    format(get(7),592,622,96,33,18,p.muted);
  }
};
})(window.APP);
