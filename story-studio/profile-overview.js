/* Source-specific product diagrams. Keep each native picture, text run and
   connector editable, including the little labels drawn over the chip art. */
(function(APP){
'use strict';
const box=(x,y,w,h)=>({x,y,w,h});
const pages=[15,19,33,39,44,46];

APP.refineProfileOverview=function(slide,p,{mix,rich}) {
  const page=slide.profileSource?.page||slide.profileFrom?.page;
  if(!pages.includes(page)&&![10,41,42,48,55].includes(page))return;
  const objects=slide.data.objs;
  const src=new Map();
  for(const o of objects) {
    const id=o.id.match(/-o(\d{5})$/);
    if(id&&!o.designAddon)src.set(Number(id[1]),o);
  }
  const set=(n,values)=>{if(src.has(n))Object.assign(src.get(n),values);};
  const place=(n,...args)=>set(n,box(...args));
  const label=(n,x,y,w,h,fs,color,bold=false,align='center',lh=1.16)=>{
    const o=src.get(n);
    if(!o?.text)return;
    const font='Arial, sans-serif';
    Object.assign(o,box(x,y,w,h),{fs,font,bold,color,align,lh,valign:'m',pad:0,padL:0});
    o.text=rich(o.text,css=>{
      const size=css.includes('vertical-align')?fs*.57:fs;
      return css.replace(/(^|;)\s*(font-size|font-family|font-weight|line-height|padding|margin|white-space|text-align|color)\s*:(?:&#x27;|[^;])*/gi,
        (_,prefix,key)=>prefix+key+':'+({
          'font-size':size+'px','font-family':font,'font-weight':bold?700:400,'line-height':lh,
          padding:0,margin:0,'white-space':'normal','text-align':align,color
        })[key.toLowerCase()]);
    });
  };
  const picture=(n,cx,cy,w,h)=>{
    const o=src.get(n);
    if(!o)return;
    const scale=Math.min(w/o.w,h/o.h);
    place(n,cx-o.w*scale/2,cy-o.h*scale/2,o.w*scale,o.h*scale);
  };
  const arrow=(n,x,y,end,line)=>set(n,{
    type:'line',kind:'straight',x1:x,y1:y,x2:end,y2:y,
    head:'none',tail:'open',line,lw:2.4,fill:'none',sourceArrowScale:.7
  });
  const white='#FFFFFF';
  if(pages.includes(page)){
    // The imported hexagons are rectangles. Give the six products separate
    // footprints around a common hub. Sampled art colors hide raster seams.
    const focus={19:15,33:14,39:16,44:18,46:17}[page];
    const ink=p.dark?'#102D48':p.ink;
    const side=392, middle=366;
    const panes=[
      [14,21,22,63,244,123,side,244,'#F8EDDF'],
      [15,32,33,62,640,104,middle,198,'#FFE5E6'],
      [16,45,46,64,1036,123,side,244,'#DDF2CF'],
      [17,59,60,65,244,382,side,244,'#D9CCE5'],
      [19,51,52,null,640,448,middle,198,'#E5EFF6'],
      [18,48,49,66,1036,382,side,244,'#DFF8FB']
    ];
    for(const [id,head,sub,copy,cx,y,w,h,fill] of panes){
      const x=cx-w/2,active=id===focus;
      set(id,{...box(x,y,w,h),fill,line:active?p.deep:'none',lw:active?5:0,
        shape:p.radius?'rrect':'rect',rad:p.radius/h});
      label(head,x+5,y+9,w-10,34,28,ink,true);
      label(sub,x+5,y+43,w-10,23,18,ink);
      if(copy)label(copy,x+15,y+h-(id===15?40:67),w-30,id===15?32:55,18,ink);
      if(active)objects.push({id:slide.id+'-focus-rule',designAddon:true,name:'Featured product',
        type:'shape',shape:'rect',grp:src.get(id)?.grp,locked:true,fill:p.gold,line:'none',lw:0,
        ...box(cx-53,y,106,6)});
    }
    set(20,{shape:p.radius?'rrect':'rect',rad:p.radius/116,fill:p.deep,line:'none',lw:0});
    label(20,457,317,middle,116,34,white,true,'center',1.09);

    // Place the original chip drawings under solid, high-contrast die labels.
    for(const [i,cx] of [138,244,350].entries()){
      picture([23,24,27][i],cx,244,110,91);
      picture([25,26,28][i],cx,244,47,46);
      const id=31-i;
      set(id,{fill:p.deep,line:'none',lw:0});
      label(id,cx-26,220,52,48,16,white,true,'center',1.04);
    }
    // Keep all fragments of the processor illustration registered together.
    const gear=src.get(34);
    if(gear){
      const dx=640-gear.x-gear.w/2,dy=175-gear.y;
      for(const n of [34,35,36,37,38,39,43,44]){
        const o=src.get(n);
        if(o)set(n,{x:o.x+dx,y:o.y+dy});
      }
    }
    arrow(40,626,234,654,ink);
    label(41,586,217,44,29,17,ink,true);
    label(42,655,211,56,42,22,ink,true);
    picture(47,1036,244,194,93);
    picture(61,244,503,190,95);
    picture(50,1036,503,180,95);
    picture(53,640,578,127,103);
    picture(54,640,578,43,37);
    label(55,615,558,50,40,26,ink,true);
    label(56,709,565,76,26,16,ink,true,'left');
    label(57,484,546,86,26,16,ink,true,'right');
    label(58,484,585,86,26,16,ink,true,'right');
  }
  if(page===10){
    // Small map labels straddle both ocean and land. Keep both surfaces
    // pale and put the HQ leader below, clear of the office abbreviations.
    set(43,{fill:'#F3F8FB'});
    const land=mix('#DCEAF0',p.deep,.21);
    for(let n=44;n<=68;n++)set(n,{fill:land});
    for(let n=69;n<=80;n++)set(n,{fill:p.deep,line:white,lw:.9});
    const offsets=[[683,212],[893,178],[923,196],[940,223],[1054,201],
      [1060,227],[1059,255],[1101,204],[1117,224],[1133,251]];
    offsets.forEach(([x,y],i)=>label(81+i,x,y,i===9?70:33,17,12.5,'#0C243F',true,'left'));
    for(const n of [92,93,94])set(n,{line:p.green,lw:1.8});
    for(const n of [10,30,43,96,99,102,105]){
      const o=src.get(n);
      if(o)o.rad=p.radius/Math.min(o.w,o.h);
    }
    for(const n of [33,35,37])set(n,{fill:p.accent});
    for(const n of [18,19,20])set(n,{line:p.accent});
    set(17,{fill:p.accent});
    const logo=src.get(32);
    if(p.dark&&logo)objects.splice(objects.indexOf(logo),0,{
      id:slide.id+'-riscv-plate',designAddon:true,name:'RISC-V logo backing',type:'shape',
      shape:'rect',fill:white,lw:0,locked:true,grp:logo.grp,...box(logo.x-7,logo.y-5,logo.w+14,logo.h+10)
    });
  }
  if(page===41){
    label(14,48,96,1184,44,29,p.ink);
    for(const [n,x,y,w] of [[29,52,143,377],[30,436,143,358],[31,814,143,402],
      [32,52,393,377],[36,436,393,358],[33,814,393,402]]){
      label(n,x,y,w,y===143?40:34,23,p.accent,true);
    }
    // FreeRTOS labels get their own column beside the task and event views.
    for(const i of [0,1]){
      const cy=486+i*110;
      picture(21+i,191,cy,278,102);
      set(23+i,{fill:p.deep,shadow:false});
      label(23+i,334,cy-40,94,80,15,white,true);
    }
    arrow(28,57,359,84,p.accent);
  }
  if(page===42){
    // A second IDE heading in the source sits directly beneath its panel.
    set(30,{op:0});
    for(const o of src.values())if(o.shadow)o.shadow=false;
    const surface=mix(p.bg,p.blue,p.dark?.15:.095);
    const platform=mix(p.bg,p.accent,p.dark?.17:.115);
    const cell=(id,fill,fs=21,align='center',ink=p.ink,bold=false)=>{
      const o=src.get(id);
      if(!o)return;
      set(id,{fill,line:'none',lw:0});
      label(id,o.x,o.y,o.w,o.h,fs,ink,bold,align);
    };
    set(31,{fill:p.deep});
    label(42,78,124,329,53,27,white,true);
    for(const n of [32,33,34,35,36,37,38,39,43])cell(n,surface);
    set(16,{fill:p.green});
    label(17,641,106,477,49,27,white,true);
    for(const n of [18,22,24])cell(n,surface);
    for(const n of [19,44])cell(n,platform);
    // The Middle / ware text runs sit on adjoining color keys.
    place(21,657,201,171,39);
    place(20,828,201,171,39);
    cell(21,platform,21,'right');
    cell(20,surface,21,'left');
    cell(56,platform,17);
    cell(41,surface,17);
    set(23,{line:p.rule,y1:240,y2:240,x1:657,x2:999});
    set(13,{line:p.muted,lw:2});
    for(const n of [45,46,47,48,49,50,51,52,53,55,60])set(n,{line:p.blue,lw:2.2});
    label(28,412,181,225,32,20,p.ink,true);
    label(29,412,262,225,32,20,p.ink,true);
    label(25,219,615,358,32,20,p.ink);
    label(40,409,480,172,58,20,p.ink,true);
    label(76,770,361,162,62,19,p.ink,true);
    // Keep live text off the AICE picture and its transparent pixels.
    set(14,{fill:surface});
    label(14,939,371,269,59,20,p.ink,true,'left');
    const aice=src.get(14);
    if(aice?.text)aice.text=rich(aice.text,css=>css.replace('padding:0','padding:0 12px'));
    picture(58,1146,401,108,53);
    set(26,{fill:surface});
    set(27,{fill:platform});
    label(57,939,456,269,38,21,p.ink,true);
    label(59,599,458,328,60,21,p.ink,true);
    for(const n of [64,68,69,70,71,72,73])set(n,{fill:p.accent});
    place(62,615,524,80,36);
    for(const n of [61,62,63,65,66,67]){
      cell(n,n===62?p.deep:p.bg,n===62?11.5:12.5,'center',n===62?white:p.ink,n===62);
    }
    for(const n of [74,75])cell(n,'none',24,'center',p.ink,true);
  }
  if(page===48){
    const tiles=objects.filter(o=>o.sourceTableCell&&o.op!==0);
    const top=Math.max(465,...tiles.map(o=>o.y+o.h))+8;
    const bottom=619;
    for(const [n,id,head] of [[46,45,17],[15,44,18]]){
      const cell=src.get(head);
      if(!cell)continue;
      const cx=cell.x+cell.w/2,w=cell.w-14;
      picture(n,cx,(top+bottom)/2,w-6,bottom-top-4);
      label(id,cx-w/2,bottom+1,w,36,19,p.ink,true);
    }
  }
  if(page===55){
    // Keep the HEART initials on the five spokes. Set their explanations
    // outside the diagram and put the main claim below the open semicircle.
    const letters=[
      [19,32,409,485,p.green],[18,31,481,341,p.deep],
      [14,30,640,298,p.green],[16,34,799,341,p.deep],[17,35,871,485,p.green]
    ];
    set(15,{...box(463,356,354,189),fill:mix(p.rule,p.blue,.54)});
    for(const [shape,letter,cx,cy,fill] of letters){
      set(shape,{...box(cx-36,cy-36,72,72),shape:'ellipse',rot:0,fill,line:'none',lw:0});
      label(letter,cx-36,cy-36,72,72,35,white,true);
    }
    label(39,453,548,374,83,29,p.ink,true);
    for(const [title,copy,cx,y,w,h] of [
      [23,22,211,215,328,108],[27,26,640,161,506,63],[25,24,1069,215,328,136],
      [21,20,208,457,322,121],[28,29,1072,457,322,155]
    ]){
      label(title,cx-w/2,y,w,33,23,p.accent,true);
      label(copy,cx-w/2,y+35,w,h,18.5,p.ink,false,'center',1.23);
      set(copy,{valign:'t'});
    }
    picture(45,211,157,135,98);
    picture(43,640,127,121,74);
    picture(38,1069,157,97,98);
    set(37,{...box(1039,389,66,57),fill:p.blue});
    set(40,{...box(153,393,47,49),fill:p.blue});
    place(41,204,412,23,22);
    picture(42,244,423,23,22);
    picture(44,273,423,23,22);
  }
};
})(window.APP);
