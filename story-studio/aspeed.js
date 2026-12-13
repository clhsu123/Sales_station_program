/* The AST1230 sample has a known signal topology. Reflow its original objects
   together so that the four sensor taps stay distinct in every layout. */
(() => {
  'use strict';
  const sans = "Arial, 'Noto Sans', 'Andes Sans KR', sans-serif";
  const serif = "Georgia, 'Noto Serif Display', serif";
  const mono = "'Courier New', monospace";
  const groups = ['InputModule','Chip','ImageSensor0','ImageSensor1','ImageSensor2',
    'ImageSensor3','Mem','Stitcher','ParameterGen','HEVC','WLANenc','SD','WiFi'];
  const required = ['Source slide background', 'Case_Section', 'Case_Title', 'Case_Context',
    'Header_Rule', 'Footer_Confidential', 'Footer_Source_Page', 'PhotoCaption',
    'ASPEED_Stitching_Evidence', 'CompressedVideo_1','SDCardWrite_1','SDIO_1','Parameters_1',
    'MemToParameters_1', ...[0,1,2,3].map(n => 'ImageSensorInput' + n + '_1'),
    ...groups.flatMap((key,n) => [key+'_Frame', key+(n < 2 ? '_Heading' : '_Label')])];

  // Keep all text runs, including local edits and translations. Remove imported
  // fixed type sizes, paragraph alignment and forced no-wrap on styled copies.
  function reflow(o, decorate) {
    const format = raw => {
      if (!raw || typeof raw !== 'string') return raw;
      const template = document.createElement('template');
      template.innerHTML = raw;
      for (const el of template.content.querySelectorAll('[style]')) {
        for (const key of ['font-size','color','font-family','font-weight','text-align','line-height','white-space']) {
          el.style.removeProperty(key);
        }
      }
      if (decorate) decorate(template.content);
      return template.innerHTML;
    };
    o.text = typeof o.text === 'string' ? format(o.text) :
      Object.fromEntries(Object.entries(o.text || {}).map(([k,v]) => [k, format(v)]));
  }

  window.aspeedDesign = function (slide, number) {
    const i = Number(number), data = slide?.data;
    const palette = window.APP?.storyDesign?.themes?.[i-1];
    if (!palette || !Array.isArray(data?.objs)) return false;
    const objects = Object.fromEntries(data.objs.map(o => [o.sourceShapeName || o.name, o]));
    if (!required.every(k => objects[k])) return false;
    const {bg,ink,muted,soft,accent,blue,gold,rule,dark} = palette;
    const flat = [4,10].includes(i);
    const radius = palette.radius;
    const white = '#FFFFFF';
    // Coordinates in the 1600 x 900 reference design.
    const u = v => Math.round(v*800)/1000;
    const at = (x,y,w,h) => ({x:u(x),y:u(y),w:u(w),h:u(h)});
    function frame(o, x,y,w,h, fill, r=0, line='none', lw=0) {
      Object.assign(o, at(x,y,w,h), {fill,shape:r?'rrect':'rect',line,lw:u(lw),rad:r/Math.min(w,h)});
    }
    function type(key,x,y,w,h,fs,color,bold=false,align='left',font=sans,lh=1.18,decorate) {
      const o = objects[key];
      Object.assign(o, at(x,y,w,h), {fs:u(fs),font,lh,color,bold,align,valign:'m',pad:0});
      reflow(o,decorate);
    }
    function add(parent, key) {
      const o = {id:parent.id+'-aspeed-'+key, type:'shape',name:key,designAddon:true,
        grp:parent.grp,moduleLabel:parent.moduleLabel};
      data.objs.push(o);
      return o;
    }
    function photo(x,y,w) {
      Object.assign(objects.ASPEED_Stitching_Evidence,at(x,y,w,w*445/951));
    }
    function tag(x,y,w=1390, size=19, color=accent, align='left') {
      type('Case_Section',x,y,w,32,size,color,true,align,[2,6].includes(i)?mono:sans);
    }
    function title(x,y,w,h,fs,color=ink,font=sans,align='left') {
      type('Case_Title',x,y,w,h,fs,color,true,align,font,1.04, fragment => {
        if (![3,7,9].includes(i)) return;
        const span = fragment.querySelector('span');
        if (span?.textContent !== 'ASPEED AST1230 image-stitching SoC') return;
        const parts = span.textContent.split(' ');
        const suffix = document.createElement('span');
        suffix.textContent = parts.slice(2).join(' ');
        span.textContent = parts[0];
        span.append(i===3 ? document.createElement('br') : ' ', parts[1], document.createElement('br'), suffix);
        if (i===3) suffix.style.cssText = 'font-size:31px;color:#C7DCF9;font-weight:400';
      });
    }
    function context(x,y,w,h,fs,color=muted,align='left') {
      type('Case_Context',x,y,w,h,fs,color,false,align,sans,1.3,fragment => {
        // Emphasize live source values, never duplicate or freeze the metrics.
        if (![5,9].includes(i)) return;
        const span = fragment.querySelector('span');
        if (!span || span.childNodes.length !== 1 || span.firstChild.nodeType !== 3) return;
        const parts = span.textContent.split(/(8K2K|30 fps|48M CMOS)/);
        if (parts.length!==7) return;
        span.replaceChildren();
        parts.forEach((part,n) => {
          if (!(n%2)) { span.append(part); return; }
          const token = document.createElement('span');
          token.style.color = i===5 ? accent : [gold,accent,blue][(n-1)/2];
          token.style.fontWeight='700';
          token.style.whiteSpace='nowrap';
          token.textContent=part;
          span.append(token);
        });
      });
    }
    function caption(x,y,w,h,fs,cn=accent,en=ink) {
      type('PhotoCaption',x,y,w,h,fs,en,false,'left',sans,1.33,fragment => {
        const first = fragment.querySelector('span');
        if (first && /[\u3400-\u9fff]/.test(first.textContent)) {
          first.style.color=cn;
          first.style.fontWeight='700';
          first.style.fontSize=u(Math.min(21,fs))+'px';
          const second = fragment.querySelectorAll('span')[1];
          if ([1,2,3,6].includes(i) && second?.childNodes.length===1 &&
              second.textContent.includes('operations accelerate')) {
            const text=second.textContent;
            const at=text.indexOf(' accelerate');
            second.replaceChildren(text.slice(0,at), document.createElement('br'), text.slice(at+1));
          }
        }
      });
    }
    function graph(x,y,w) {
      const k = w/1200;
      const X = a=>x+a*k, Y = a=>y+a*k;
      for (const [name,a,width] of [['InputModule',0,226],['Chip',266,665]]) {
        const panel = objects[name+'_Frame'];
        if (flat) frame(panel,X(a),y,width*k,2*k,ink);
        else frame(panel,X(a),y,width*k,400*k,dark?'none':soft,radius*k*1.3,rule,dark?1.5*k:0);
        type(name+'_Heading',X(a+17),Y(10),(width-24)*k,32*k,21*k,accent,true);
        if (flat || dark) frame(add(panel,'Heading accent'),X(a+17),Y(46),62*k,3*k,gold);
      }
      function box(name,a,b,width,h,role) {
        const panel = objects[name+'_Frame'];
        let fill=dark?soft:bg, stroke=rule, color=ink;
        const process = role==='process';
        if (process) {
          fill=[1,5,8,9].includes(i)?accent:blue;
          color=dark?bg:white; stroke='none';
          if (i===6) { fill=bg; color=accent; stroke=accent; }
        } else if (role==='output') {
          color=stroke=accent; fill=dark?bg:soft;
        }
        if (!role && flat) {
          // Transparent full-size panels preserve the connector anchor geometry.
          frame(panel,X(a),Y(b),width*k,h*k,'none');
          frame(add(panel,'Baseline'),X(a),Y(b+h-1.5),width*k,1.5*k,rule);
        }
        else frame(panel,X(a),Y(b),width*k,h*k,fill,radius*k,stroke,stroke==='none'?0:1.6*k);
        const icon = process && [1,2,3,8,9].includes(i);
        const offset = icon ? 64 : 0;
        type(name+'_Label',X(a),Y(b+offset),width*k,(h-offset)*k,(process?22.5:19.4)*k,color,
          !!role || i===4,'center');
        if (icon) {
          const cx = a+width/2, cy=b+75;
          if (i===1 || i===2) {
            for (let j=0;j<3;j++) {
              const layer=add(panel,'Layer '+(j+1));
              frame(layer,X(cx-27),Y(cy-24+j*11),54*k,26*k,fill,0,color,2.3*k);
              Object.assign(layer,{shape:'custom',vb:[0,0,54,26],d:'M0 13 L27 0 L54 13 L27 26 Z'});
            }
          } else {
            for (const r of [27,12]) {
              const lens=add(panel,r===27?'Lens':'Aperture');
              frame(lens,X(cx-r),Y(cy-r),2*r*k,2*r*k,'none',0,color,2.5*k);
              lens.shape='ellipse';
            }
          }
        }
      }
      function arrow(key,a,b,c,d,line=blue) {
        Object.assign(objects[key],{x1:u(X(a)),y1:u(Y(b)),x2:u(X(c)),y2:u(Y(d)),
          line,lw:u(k*2.3),sourceArrowScale:0.78});
      }
      for (let j=0;j<4;j++) {
        const row=62+j*57;
        box('ImageSensor'+j,16,row,194,44);
        arrow('ImageSensorInput'+j+'_1',210,row+22,307,row+22);
      }
      box('Stitcher',307,62,235,215,'process');
      box('Mem',16,323,194,56);
      box('ParameterGen',295,323,259,56);
      box('HEVC',638,141.5,270,56);
      box('WLANenc',638,323,270,56);
      box('SD',994,141.5,205,56,'output');
      box('WiFi',994,323,205,56,'output');
      arrow('MemToParameters_1',210,351,295,351);
      arrow('Parameters_1',424.5,323,424.5,277);
      arrow('CompressedVideo_1',542,169.5,638,169.5);
      arrow('SDCardWrite_1',908,169.5,994,169.5,accent);
      arrow('SDIO_1',908,351,994,351,accent);
    }
    data.background=bg;
    const paper = objects['Source slide background'];
    frame(paper,0,0,1600,900,bg);
    const main = objects.Header_Rule;
    const mark = objects['Title accent'] || add(main,'Title accent');
    const divider = objects['Gold title rule'] || add(main,'Gold title rule');
    frame(divider,55,854,1490,1,rule);
    type('Footer_Confidential',55,860,980,31,16.25,muted);
    type('Footer_Source_Page',1060,860,485,31,16.25,muted,false,'right');
    switch(i) {
      case 1:
        frame(main,55,30,46,7.5,accent);frame(mark,106,30,17.5,7.5,gold);
        tag(139,17,1390,17.5);title(55,52,1490,67,54);context(55,125,1490,44,23);
        graph(55,194,1490);photo(55,712,263);caption(350,710,1160,125,23);
        break;
      case 2:
        frame(main,0,719,1600,135,soft);frame(mark,65,82,76,3,gold);
        tag(65,35);title(62,84,1474,68,59);context(65,150,1470,44,22);
        graph(66,215,1440);photo(66,720,278);caption(386,726,1110,118,23);
        break;
      case 3:
        frame(paper,0,0,555,818,ink);
        frame(main,600,555,920,2,rule);frame(mark,53,337,71,6,gold);
        tag(52,40,465,18,'#79DBB7');
        title(48,70,474,252,75,white);context(52,360,456,186,24,white);
        photo(52,566,450);graph(585,155,985);caption(600,579,905,160,24);
        break;
      case 4:
        frame(main,65,726,1110,93,blue);frame(mark,63,42,23,23,blue);
        tag(104,37,1400,20,blue);title(60,77,1476,86,75);context(65,167,1471,44,24);
        graph(65,228,1440);caption(84,731,1070,80,20,white,white);photo(1260,705,245);
        break;
      case 5:
        frame(main,65,175,1470,2,gold);frame(mark,65,613,1040,2,rule);
        tag(64,30);title(61,63,1475,89,56,ink,serif);
        graph(63,219,1040);photo(1133,218,403);caption(1133,420,403,261,21);
        context(65,637,1038,154,30,ink);
        break;
      case 6:
        frame(main,65,686,1470,1,rule);frame(mark,65,683,77,4,gold);
        tag(64,22);title(64,56,1472,65,50,ink,mono);context(65,124,1471,41,22,ink);
        graph(65,182,1470);photo(1255,704,280);caption(65,700,1070,135,24);
        break;
      case 7:
        frame(paper,0,0,1600,318,ink);
        frame(main,1222,410,2,384,rule);frame(mark,65,263,100,5,gold);
        tag(65,33,815,18,'#77E3BE');title(61,80,845,157,68,white);
        photo(922,0,678);context(65,337,1471,52,24,ink);
        graph(65,410,1130);caption(1250,410,286,390,23);
        break;
      case 8:
        frame(main,766,69,44,4,accent);frame(mark,814,69,20,4,gold);
        tag(64,25,1472,18,accent,'center');title(64,78,1472,65,59,ink,sans,'center');
        context(64,146,1472,42,23,muted,'center');graph(87,207,1425);
        photo(1234,704,280);caption(86,700,1110,134,22);
        break;
      case 9:
        frame(main,64,47,6,216,gold);frame(mark,65,748,1470,1,rule);
        tag(97,43,880);title(96,83,924,177,75,ink);photo(1048,39,486);
        graph(65,317,1160);context(1254,318,280,385,26,ink);
        caption(65,753,1470,81,21);
        break;
      case 10:
        frame(main,64,68,1472,3,ink);frame(mark,64,720,1472,1,ink);
        tag(64,24);title(62,74,1474,92,63,ink,serif);context(65,167,1471,43,24);
        graph(65,237,1416);photo(65,724,236);caption(333,729,1200,104,23);
        break;
    }
    return true;
  };
})();
