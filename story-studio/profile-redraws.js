/* Hand-traced schematics from CPP002 V5 26Q3. Match a source object, never
 * a title or a customer-added image. The original media stays in the catalog.
 * All geometry, legends and interconnects below are ordinary canvas objects. */
(function (APP) {
'use strict';
const white='#FFFFFF', ink='#172B53', navy='#162E7A', edge='#315577',
  green='#35634A', mint='#EDF5EF', blue='#E8EFF8', mist='#F1F5FB',
  rule='#D8E0E8', gold='#F9F2E5', clear='none';
const round=v=>Math.round(1000*v)/1000;

function drawing(source, width, height){
  const sx=source.w/width, sy=source.h/height, scale=Math.min(sx,sy);
  const x=v=>round(source.x+v*sx), y=v=>round(source.y+v*sy);
  const objs=[];
  let moduleLabel, grp;
  function group(label){
    moduleLabel=label;
    grp=source.id+'-'+label.toLowerCase().replace(/[^a-z0-9]+/g,'-');
  }
  function add(name, props){
    const obj={id:source.id+'-part-'+(objs.length+1),name,grp,moduleLabel,
      sourceShapeId:source.sourceShapeId,sourceShapeName:source.sourceShapeName,
      sourcePrimitive:source.sourcePrimitive,derivedFrom:source.id,profileRedraw:true,...props};
    objs.push(obj);
    return obj;
  }
  function box(a,b,w,h,label,fs,fill=clear,opts={}){
    const text=label ? {text:{en:label.replace(/&/g,'&amp;').replace(/\n/g,'<br>'),ko:''},
      fs:round(fs*scale),font:'Arial, sans-serif',bold:true,align:'center',valign:'m',
      lh:1.13,pad:0,color:[navy,ink,green,edge].includes(fill)?white:ink} : {};
    return add(label?.replace(/\n/g,' ') || moduleLabel+' frame',{
      type:'shape',shape:'rrect',rad:.12,x:x(a),y:y(b),w:round(w*sx),h:round(h*sy),
      fill,line:'none',lw:0,...text,...opts});
  }
  function line(a,b,c,d,ends='end',opts={}){
    return add(moduleLabel+' link',{type:'line',kind:'straight',
      x1:x(a),y1:y(b),x2:x(c),y2:y(d),line:edge,lw:1.9,sourceArrowScale:.68,
      head:ends==='both'?'arrow':'none',tail:ends==='none'?'none':'arrow',...opts});
  }
  return {objs,group,box,line};
}

// N25F / NX25F / D25F / A25 / AX25 and the combined safety variant.
// AHB/SRAM is bidirectional. The safety diagram instead shows Trap Status out.
function core(src, model){
  const safety=model==='N25F-SE/D25F-SE';
  const {objs,group,box,line}=drawing(src,500,470);
  const io=safety?['PLIC','Trap\nStatus','PMU','Debug\nModule']:['AHB/SRAM','PLIC','PMU','Debug\nModule'];
  const blocks=safety?['Interrupt\nInterface','WFI\nMode','HW\nBreakpoint']:
    ['Andes Custom\nExtension™','Interrupt\nInterface','WFI\nMode','HW\nBreakpoint'];
  group('Control interfaces');
  io.forEach((label,i)=>{
    const cx=62.5+i*125;
    box(cx-62,0,124,43,label,16);
    const out=i===2||(i===1&&safety);
    line(cx,out?69:45,cx,out?45:69,(!i&&!safety)?'both':'end');
  });
  blocks.forEach((label,i)=>{
    const w=496/blocks.length;
    box(5+w*i,73,w-6,58,label,15.5,(!i&&!safety)||i===blocks.length-1?gold:blue);
  });
  group('Processor core');
  box(5,137,490,48,model+' uCore, '+(['A25','AX25'].includes(model)?'MMU, ':'')+'PMP',20,navy);
  const dsp=safety?'DSP (D25F-SE)\nFPU':['N25F','NX25F'].includes(model)?'FPU':'DSP\nFPU';
  ['Branch\nPrediction','Multiplier,\nDivider',dsp].forEach((label,i)=>
    box(5+166*i,191,158,53,label,16,mint));
  group('Cache');
  ['I','D'].forEach((key,i)=>box(57+196*i,250,190,53,
    key+(safety?'-Cache\nwith ECC':'Cache\n(ECC option)'),16,mint));
  group('Memory interfaces');
  ['I','D'].forEach((key,i)=>{
    const left=5+318*i;
    box(left,309,172,57,key+(safety?'-Local Mem.\nwith ECC':'LM\n(ECC option)'),16,blue);
    line(left+86,370,left+86,408);
    box(left,411,172,54,key+'LM SRAM'+(safety?'':'/\nAHB-Lite'),16);
  });
  box(183,309,134,57,'BIU',18,gold);
  line(234,370,234,408);
  line(266,408,266,370);
  box(183,411,134,54,'AHB/AXI',16);
  return objs;
}

function d45(src){
  // The left side of the transparent original overlaps the neighboring
  // paragraph. Leave room for the long bullet points on source pp.137–140.
  const {objs,group,box,line}=drawing({...src,x:src.x+112,w:src.w-112},1050,584);
  group('Interrupts and debug');
  const right={align:'right'};
  box(148,30,151,46,'IRQ’s',23,clear,right);
  box(148,85,151,38,'JTAG',23,clear,right);
  box(125,123,160,38,'Trace Ports',23,clear,right);
  line(309,53,344,53);
  line(309,104,344,104);
  line(347,142,296,142);
  box(351,26,655,53,'Platform-Level Interrupt Controller',24,blue);
  box(351,93,655,63,'Debug & Trace I/F Support',24,blue);
  [538,884].forEach(x=>line(x,79,x,93,'none'));
  [489,538,834,884].forEach(x=>line(x,158,x,188));
  group('Local memory access');
  box(108,315,189,48,'LM Access',23,clear,right);
  line(309,339,356,339);
  [0,1].forEach(i=>{
    group('D45-SE Core '+i);
    const x=363+i*326;
    box(x,192,317,222,'',0,mist,{line:rule,lw:1});
    box(x+8,200,301,36,'D45-SE Core '+i,22,navy);
    box(x+8,241,301,36,'PMP/PMA',22,green);
    ['DSP','FPU','ILM','DLM','I$','D$'].forEach((label,j)=>
      box(x+8+(j%2)*153,282+42*Math.floor(j/2),148,37,label,22,j<2?blue:white));
  });
  group('Bus interface');
  box(366,428,640,57,'Bus Interface',25,green);
  line(363,457,298,457);
  box(69,415,221,39,'Private Peripheral',22,clear,right);
  box(103,459,169,34,'(per core)',22,clear,right);
  [483,684,900].forEach(x=>line(x,488,x,526));
  box(408,531,150,41,'Flash',23);
  box(564,531,240,41,'Shared Peripheral',23);
  box(825,531,150,41,'System',23);
  return objs;
}

function d23(src){
  const {objs,group,box,line}=drawing(src,510,480);
  group('Interrupts and debug');
  box(3,1,134,31,'Interrupts',17);
  box(139,1,148,31,'PMU',17);
  box(288,1,218,31,'Debug Trace',17);
  line(70,32,70,58);
  line(213,32,213,58,'both');
  line(352,32,352,58);
  line(444,58,444,32);
  box(3,61,134,39,'CLIC',17,gold);
  box(142,61,141,39,'WFI / WFE',17,gold);
  box(288,61,218,39,'Debug & Trace I/F',17,gold);
  group('D23 core');
  box(3,105,390,43,'3-stage uCore, ePMP/sPMP/PMA',18,navy);
  box(398,105,108,43,'Timer',17,gold);
  box(3,153,148,42,'DSP',18,blue);
  box(156,153,196,42,'FPU',18,blue);
  box(357,153,149,42,'ACE',18,green);
  box(156,200,196,59,'Multiplier\n/Divider',17,blue);
  box(156,264,196,40,'Br. Pred',17,blue);
  group('Local memory');
  ['I','D'].forEach((key,i)=>{
    const x=i?357:3;
    box(x,202,148,41,key+'$',18,mint);
    box(x,248,148,41,key+'LM',18,mint);
    line(x+74,i?318:377,x+74,292);
  });
  line(77,318,431,318,'none');
  box(0,379,151,32,'LM Access Port',16);
  group('System and peripheral ports');
  box(114,331,392,47,'BUS Manager',19,navy);
  ['System Port 1\nAXI5/AHB','Peripheral Port\nAPB','System Port 2\nAXI5/AHB'].forEach((label,i)=>{
    const cx=181+i*130;
    line(cx,381,cx,412);
    box(cx-65,415,130,55,label,16);
  });
  return objs;
}

function pipeline(src){
  const {objs,group,box,line}=drawing(src,740,362);
  group('Stage boundaries');
  ['IF','ID','EX','EXD'].forEach((label,i)=>{
    const x=138+i*116;
    box(x+3,35,110,32,label,18,clear,{color:edge});
    line(x,34,x,332,'none',{dash:'dot',lw:1.5});
  });
  const optional={dash:'dash',line:edge,lw:1.3};
  ['PF','Fetch','Decode','ALU'].forEach((label,i)=>{
    group(label);
    box(25+i*116,78,110,55,label,18,i?blue:mint,i?{}:optional);
  });
  [['LSU-A','LSU-D','LSU-RF'],['FP1','FP2','FP3'],['DSP1','DSP2','DSP3']].forEach((row,j)=>{
    group(row[0].replace(/-A|1/,''));
    row.forEach((label,i)=>{
      const last=i===2&&j>0;
      box(373+i*116,139+j*61,110,55,label,18,last?mist:i?mint:blue,last?optional:{});
    });
  });
  return objs;
}

function sysc(src){
  const {objs,group,box,line}=drawing(src,1050,499);
  function port(x,y,kind){
    box(x-10,y-10,20,20,'',0,kind==='initiator'?ink:white,{
      name:kind==='port'?'SystemC port':'TLM2.0 '+kind+' socket',
      shape:kind==='port'?'ellipse':'rect',line:ink,lw:2});
  }
  group('AndeSysC');
  box(154,8,499,205,'',0,blue);
  box(203,27,156,48,'ILM',25,white);
  box(372,27,156,48,'DLM',25,white);
  box(164,83,389,56,'AndeSysC (Andes CPU)',26,blue);
  group('SystemC ports');
  const right={align:'right'};
  box(24,21,111,34,'CLK',21,clear,right);
  box(24,85,111,34,'RST',21,clear,right);
  box(2,124,136,38,'Interrupt Pins',18,clear,right);
  box(4,163,109,32,'(Intr_meip)',18);
  box(31,455,118,32,'Intr_tar',18,clear,right);
  line(154,170,120,170,'none');
  line(120,170,120,452,'none');
  line(120,452,157,452,'none');
  [38,102,170].forEach(y=>port(154,y,'port'));
  group('ACE interface');
  box(565,28,183,151,'ACE',31,green);
  box(823,43,216,118,'External\nAccelerators',27,navy);
  box(749,163,286,35,'ACE Interface',19);
  [80,128].forEach(y=>{
    line(750,y,822,y,'none');
    port(757,y,'initiator');
    port(813,y,'target');
  });
  group('Bus module');
  box(157,307,580,55,'BUS MODULE',29,navy,{
    shape:'custom',vb:[0,0,580,55],d:'M0 27.5 L28 0 L28 5 L552 5 L552 0 L580 27.5 L552 55 L552 50 L28 50 L28 55 Z'});
  box(160,428,152,48,'PLIC',25,navy);
  box(436,428,193,48,'MEMORY',25,navy);
  port(160,452,'port');
  [282,446,588].forEach((x,i)=>{
    line(x,224,x,299,'none');
    port(x,223,i===2?'initiator':'target');
    port(x,301,i===2?'target':'initiator');
  });
  box(167,219,98,36,'ILM sub',19,clear,right);
  box(331,219,98,36,'DLM sub',19,clear,right);
  box(606,219,74,36,'BIU',19,clear,{align:'left'});
  [235,530].forEach(x=>{
    line(x,369,x,417,'none');
    port(x,368,'initiator');
    port(x,417,'target');
  });
  group('Interface legend');
  box(754,367,285,115,'',0,mist,{line:rule,lw:1});
  ['TLM2.0 initiator socket','TLM2.0 target socket','SystemC port'].forEach((label,i)=>{
    const cy=390+34*i;
    port(778,cy,['initiator','target','port'][i]);
    box(799,cy-15,235,30,label,18,clear,{align:'left',bold:false});
  });
  return objs;
}

function vector(src){
  // Both source slides add an independent, editable ACP label at the same
  // coordinates above their different sized image. Reserve its exact slot.
  const {objs,group,box,line}=drawing({...src,x:0,y:94,w:695,h:360},695,360);
  const optional={line:edge,lw:1.4,dash:'dash'};
  group('Processing Element');
  box(9,7,633,343,'',0,clear,{line:edge,lw:1.5});
  box(24,13,354,32,'Processing Element (PE)',21,clear,{align:'left'});
  group('Vector Compute Processor');
  box(24,51,249,191,'',0,mist);
  box(29,57,239,49,'Vector\nCompute Processor',18);
  box(32,111,233,37,'Scalar Unit',17,navy);
  box(32,153,224,37,'Vector Unit',17,blue);
  box(32,195,207,37,'ACE-RVV',17,green);
  group('ACE');
  line(135,237,135,258);
  box(24,262,318,79,'',0,mint);
  box(32,265,224,27,'ACE',17);
  box(32,298,100,34,'Compute',16,white);
  box(137,298,64,34,'ACM',16,white,optional);
  box(206,298,64,34,'ACR',16,white,optional);
  group('Andes Streaming Port');
  box(279,94,51,192,'',0,green);
  box(209,170,191,40,'Andes Streaming Port',16,green,{rot:270});
  group('AnDLA');
  box(461,29,169,307,'',0,mist);
  box(468,35,155,38,'AnDLA',21);
  box(471,81,149,65,'Hardware\nEngine',17,blue);
  box(471,152,149,40,'Compute',17,navy);
  box(471,198,149,40,'DMA',17,navy);
  box(471,263,149,60,'SRAM',17,white,optional);
  group('PE and AnDLA links');
  line(334,160,458,160,'both',{lw:2.5});
  box(335,125,122,32,'data',16);
  line(334,277,458,277,'end',{dash:'dot',lw:2.5});
  box(334,224,124,46,'wide commands',15);
  line(345,303,458,303,'both',{lw:2.5});
  box(345,307,113,30,'data',16);
  line(622,218,662,218,'both',{lw:3.3});
  return objs;
}

// Page 236 has three separate diagrams. Keep the native overlaid "Shared
// cache controller" label in its source position instead of revealing the
// superseded wording in the underlying bitmap.
function cache(src){
  const {objs,group,box,line}=drawing(src,530,321);
  [0,1].forEach(i=>{
    group('Group '+(i+1));
    const x=7+261*i;
    box(x,6,254,135,'',0,i?blue:mint);
    box(x,9,254,27,'Group '+(i+1),16);
    for(let j=0;j<4;j++){
      box(x+7+122*(j%2),38+49*Math.floor(j/2),118,45,
        'Core '+(j+4*i)+(i?'\nBare-Metal':'\nLinux'),15,i?navy:green);
    }
  });
  group('Shared cache');
  const separator={dash:'dash',line:'#B08235',lw:2};
  line(265,6,265,146,'none',separator);
  line(265,146,326,146,'none',separator);
  line(326,146,326,232,'none',separator);
  box(106,151,318,32,'Coherence Manager',15,edge);
  box(135,192,260,34,'',0,'#7C4E51',{shape:'rect'});
  group('Shared L2 assignment');
  for(let i=0;i<8;i++){
    box(4+56*i,235,54,56,'CPU'+i+',\nway\n'+(i<4?'01234':'567'),13,i<4?green:navy);
  }
  box(452,235,74,56,'IOCP\nWay 01234',12.5,green);
  box(0,294,530,26,'Shared L2 $, total 8 ways',15);
  return objs;
}
function cluster(src,npu){
  const {objs,group,box,line}=drawing(src,324,284);
  group(npu?'Use case 1':'Use case 2');
  box(2,2,320,279,'',0,mist,{line:rule,lw:1});
  const left={align:'left'};
  box(13,8,294,21,npu?'Use case 1':'Use case 2',15,clear,{...left,color:green});
  const note=npu?'• Combine AI main control cores(Linux) and NPU\n  control(bare metal) cores within the cluster':
    '• Core 7 does fast boot (bypass video or lit up screen),\n  system control, security and power-saving.\n• The rest cores runs Linux for full functionality';
  box(12,30,301,49,note,npu?12.6:11.7,clear,{...left,bold:false,valign:'t'});
  group('CPU Cluster '+(npu?'1':'2'));
  const x=npu?15:61;
  box(x,81,202,193,'',0,white,{line:rule,lw:1});
  for(let i=0;i<8;i++){
    const bare=i>=(npu?4:7);
    box(x+8+95*Math.floor(i/4),89+40*(i%4),91,36,(bare?'Bare':'Linux')+'\nCore '+i,13,bare?navy:green);
  }
  box(x,248,202,24,'CPU Cluster',14);
  if(npu){
    group('NPU interfaces');
    for(let i=0;i<4;i++){
      const y=89+i*40;
      line(212,y+18,245,y+18,'both');
      box(248,y,63,36,'NPU',14,gold);
    }
  }
  return objs;
}

function puf(src){
  const {objs,group,box,line}=drawing(src,875,271);
  group('Main BUS');
  box(40,3,827,263,'',0,mist);
  box(70,12,155,39,'Secure Boot',18,white);
  box(231,12,155,39,'Secure OTA',18,white);
  box(392,12,165,39,'Secure Debug',18,white);
  line(25,69,843,69,'none');
  box(569,54,112,30,'Main BUS',17,navy);
  line(175,71,175,107,'both');
  line(409,71,409,107,'both');
  [0,1].forEach(i=>{
    line(762+69*i,69,762+69*i,111,'none');
    box(730+69*i,111,64,57,i?'RAM':'ROM',18,gold);
  });
  group('HSM CPU');
  // The source slide adds its own "HSM CPU" caption at local y=198.
  box(81,110,189,134,'',0,blue);
  box(85,121,181,67,'Andes\nRISC-V',22);
  line(272,169,304,169,'both');
  group('PUFccm');
  box(307,110,210,134,'',0,mint);
  ['SQC','DMA','Crypto'].forEach((label,i)=>box(314,117+i*33,80,29,label,16,white));
  box(400,117,110,95,'Universal\nBehavior\nModel',17,green);
  box(308,214,208,26,'PUFccm (PUFcc front-end)',14);
  line(520,169,556,169,'both',{lw:3});
  group('PUFrt');
  box(559,110,165,134,'',0,blue);
  box(566,117,151,29,'TRNG',16,white);
  box(566,150,151,61,'',0,gold);
  box(571,152,141,25,'Anti-Tamper',16);
  box(576,178,131,28,'OTP + PUF',16,white);
  box(560,214,163,26,'PUFrt (HM+RTL)',15);
  return objs;
}

function secure(src){
  const {objs,group,box,line}=drawing(src,724,374);
  group('SoC Integration');
  box(6,7,153,47,'SoC\nIntegration',18);
  box(6,69,153,169,'Host\nProcessor\nMCU / MPU',18,blue);
  box(6,257,153,61,'External\nStorage',17,blue);
  group('eSecure IP');
  box(185,5,527,338,'',0,mist,{line:rule,lw:1});
  box(191,11,513,31,'eSecure IP',18);
  box(216,50,64,187,'Mailbox',15,navy);
  // The standalone Andes logo on this page overlays the right side of
  // the controller, so the block reserves a white strip for that logo.
  box(291,50,192,60,'Secure Controller\n(RISC-V, others...)',16,navy);
  box(291,112,192,38,'',0,white);
  box(495,50,203,100,'Crypto\nEngine\n+DMA',17,navy);
  box(291,162,192,75,'Key\nManagement',17,green);
  box(495,162,203,75,'Anti-Tampering',17,green);
  box(216,257,267,61,'Secure Interfaces',17,navy);
  box(495,257,203,61,'Secure Storage',17,white);
  group('eSecure interfaces');
  line(162,156,213,156,'both',{lw:3});
  line(162,288,213,288,'both',{lw:3});
  [275,419].forEach(x=>line(x,321,x,367,'both',{lw:3}));
  return objs;
}

// Source EMF 283 uses nested white clipping rectangles unsupported by the
// original raster converter. Rebuild the diagram, including the direction of
// the three external buses and the two separately editable core numbers.
function ax65(src,numbers){
  const {group,box,line,objs}=drawing(src,600,566);
  group('Interrupts and debug');
  box(100,0,498,513,'',0,mist,{line:rule,lw:1,rad:.036});
  box(112,12,474,49,'AndesCore® AX65',25,navy);
  for (const [y,port,label] of [[77,'IRQ’s','Interrupt Controller'],[140,'JTAG','Debug Support']]){
    box(0,y,68,44,port,18,clear,{align:'right'});
    line(75,y+22,113,y+22);
    box(120,y,458,44,label,21,blue);
  }
  for(const x of [258,505])line(x,121,x,140,'none');
  for(const x of [208,258,455,505])line(x,188,x,214);
  box(0,217,68,58,'Trace\nPorts',18,clear,{align:'right'});
  line(115,245,75,245);
  line(330,246,368,246,'none');
  box(330,254,38,46,'…',22);
  for (const [i,x] of [120,368].entries()){
    group('AX65 core '+(i?7:0));
    box(x,219,210,116,'',0,mint);
    box(x+13,226,132,44,'AX65core',21,clear,{align:'right'});
    const tag=box(x+151,226,34,44,'',0,green);
    const number=numbers[i];
    Object.assign(tag,{id:number.id,text:number.text,fs:round(src.w/600*20),
      font:'Arial, sans-serif',align:'center',valign:'m',pad:0,bold:true,lh:1.1,color:white});
    // These two labels are independent source objects, not part of the EMF.
    for(const lang of Object.keys(tag.text)){
      const value=tag.text[lang];
      if(value)tag.text={...tag.text,[lang]:APP.plainText(value)};
    }
    box(x+13,278,184,44,'Private $',20,white);
    line(x+105,338,x+105,373);
  }
  group('Coherency and memory');
  box(120,379,458,47,'Coherence Manager (CM)',21,green);
  box(254,445,190,53,'Shared Cache',19,navy);
  line(349,426,349,445,'none');
  line(181,428,181,526);
  line(349,500,349,526);
  line(515,526,515,432);
  for(const [x,label] of [[181,'MMIO'],[349,'Memory'],[515,'Coherent IO']])
    box(x-80,528,160,38,label,18);
  return objs;
}


// The mic-array has two separate input paths. Only the upper return enters
// Beam Forming. The lower one terminates at the edge device boundary.
function smartSpeaker(source){
  const src={...source,x:686,y:112,w:488,h:490};
  const {objs,group,box,line}=drawing(src,500,500);
  const icon=(name,x,y,w,h,d,lw=2.6)=>box(x,y,w,h,'',0,clear,{
    name,shape:'custom',vb:[0,0,w,h],d,line:edge,lw
  });
  group('Edge device');
  box(92,105,401,349,'',0,mist,{rad:.04,line:edge,lw:1.6});
  box(106,248,176,34,'Edge device',21,clear,{align:'left'});

  group('Cloud semantic analysis');
  box(190,2,256,93,'Cloud semantic\nanalysis',19,blue,{
    shape:'custom',vb:[0,0,256,93],line:edge,lw:1.7,
    d:'M31 74 C-5 74 -10 37 24 31 C19 9 55 3 79 12 C95 1 119 1 137 9 '+
      'C156 -1 178 1 191 10 C217 5 236 15 234 32 C269 45 253 75 226 74 '+
      'C213 88 190 88 171 82 C156 94 110 95 93 84 C65 91 39 87 31 74 Z'
  });
  // The dashed radio path runs from the cloud into WiFi.
  Object.assign(icon('Wireless link',438,44,42,151,
    'M4 1 C54 26 48 149 1 150',2),{dash:'dashdot'});
  line(439,194,419,194,'end',{dash:'dashdot'});
  box(334,171,82,46,'WiFi',19,blue,{line:edge,lw:1.3});
  icon('Wireless signal',352,126,46,34,
    'M1 10 Q23 -7 45 10 M7 17 Q23 4 39 17 M13 24 Q23 16 33 24 M21 30 L25 30',3.2);

  group('Microphone array');
  box(0,57,142,39,'mic-array',22);
  for(const y of [108,185]){
    icon('Microphone',21,y,26,34,
      'M7 8 C7 0 19 0 19 8 L19 15 C19 23 7 23 7 15 Z '+
      'M2 13 C2 30 24 30 24 13 M13 26 L13 32 M6 32 L20 32');
  }
  for(const [x,y] of [[34,150],[53,364]]){
    icon('Microphone array continuation',x-2,y,4,20,'M2 2 L2 2.2 M2 10 L2 10.2 M2 18 L2 18.2',3.3);
  }
  line(70,160,110,160);
  line(70,160,70,342,'none');
  line(70,342,105,342);
  line(34,226,110,226);
  line(34,226,34,390,'none');
  line(34,390,92,390);

  group('Edge voice processing');
  box(113,123,181,115,'NR, AGC, DE-\nreverberation,\nAEC, MFA,...',20,green);
  line(294,182,310,182,'none');
  line(310,182,310,286);
  box(108,299,108,78,'Beam\nForming',19,green,{shape:'rect'});
  line(216,338,242,338);
  box(245,289,232,101,'Recognition engine\nspeech synthesis\n<i>(semantic analysis)</i>',19,green,
    {name:'Recognition engine'});

  group('Audio output');
  box(260,399,217,41,'Audio output',19,navy);
  line(368,440,368,478,'none');
  line(368,478,420,478,'none');
  icon('Loudspeaker',423,459,51,39,
    'M2 13 L13 13 L27 3 L27 36 L13 26 L2 26 Z '+
    'M32 12 Q39 20 32 28 M37 7 Q49 20 37 33 M42 2 Q58 20 42 37');
  return objs;
}

// Exact IDs in the original catalog. If a future catalog replaces the image
// in that slot, leave the new image untouched until its content is reviewed.
const plans=new Map();
function register(hash,objects,render){
  for(const id of objects.split(' '))plans.set('company-profile-p'+id,{hash,render});
}
register('dea106e23cb27e97a7746619a1b5d82a','043-o00014',sysc);
register('2d45273b9a5d51b4001e94e257e29ada','067-o00021',o=>core(o,'N25F'));
register('a6f4373c957030211e6507cdb2a99978','069-o00021',o=>core(o,'NX25F'));
register('7d4bc58c1458ccc321c95c3cd7a9e6e4','071-o00021',o=>core(o,'D25F'));
register('55fbb413437d03381c1125952c5afd23','073-o00020',o=>core(o,'A25'));
register('0d8603c979a609ed67682d9564347705','075-o00020',o=>core(o,'AX25'));
register('13d30d0dc4c73fd45653e80d2e7cb06b','132-o00015',o=>core(o,'N25F-SE/D25F-SE'));
register('a28908334f19b5a63f4a86bb870f4456','137-o00016 138-o00015 139-o00015 140-o00015',d45);
register('e52b4d9ff3c6dcf00a3f0a2d6cf07abb','173-o00016 175-o00016 176-o00016 177-o00016 178-o00015',d23);
register('8584f32098851b4eb9ccf2e30ffd1010','174-o00015',pipeline);
register('1ffc729cf6eed0702a9e6f9bb2ed8fea','211-o00196 238-o00195',vector);

register('f63144fa0c30284a0adfc08290aeeda9','236-o00016',o=>cluster(o,true));
register('e0cbf18a7177c9b5924305cc1f6c7888','236-o00017',o=>cluster(o,false));
register('385db95f37c694ae399ae89a78fcb153','236-o00018',cache);
register('9f444479b6d8640a5e658fc30267794f','297-o00015',puf);
register('7b5701c9eb316a1f0f0b253333f0bbcf','306-o00016',secure);
register('e0c4ba0f095ce704d25a75e1cf51de9a','307-o00017',smartSpeaker);

APP.profileRedraw=function(slide){
  const data=slide?.data;
  if(!Array.isArray(data?.objs))return slide;
  const axIndex=data.objs.findIndex(o=>o.src==='a:cp-425f0c1267a3bb4e90fe26ac0f6f3699' &&
    ['company-profile-p267-o00016','company-profile-p270-o00015'].includes(o.id));
  if(axIndex>=0){
    const labels=data.objs.slice(axIndex+1,axIndex+3);
    if(labels.length===2 && labels.every((o,i)=>APP.plainText(o.text?.en||'').trim()===(i?'7':'0'))){
      const objs=data.objs.slice();
      objs.splice(axIndex,3,...ax65(objs[axIndex],labels));
      data.objs=objs;
    }
  }
  data.objs=data.objs.flatMap(o=>{
    const plan=o.type==='image'&&plans.get(o.id);
    if(!plan||o.rot||o.hidden||o.src!=='a:cp-'+plan.hash)return [o];
    return plan.render(o);
  });
  return slide;
};
})(window.APP);
