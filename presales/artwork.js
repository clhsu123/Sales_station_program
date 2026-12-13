import { approvedSlide } from './deck.js';

// The same self-contained artwork feeds the thumbnail, projector and PDF.
// Strings only come from the fixed catalog, never from the draft or DOM.
function text(x, y, size, value, color, weight = 500, spacing = 0) {
  return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+
    '" letter-spacing="'+spacing+'">'+value.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</text>';
}
const logo = (color) => '<g transform="translate(78 55)"><path fill="'+color+
  '" d="M0 34 18 2h8L8 34zM13 34l14-25 15 25H32l-5-10-5 10z"/>'+
  text(52,30,31,'ANDES',color,800,2)+'</g>';

function processor() {
  const lanes = Array.from({length: 13}, (_, i) => {
    const x = i * 19 - 114, d = 212 + (i % 4)*29;
    return '<path d="M'+x+' 135v'+(d-135)+'l48 48v280" fill="none"/>'+
      '<circle cx="'+x+'" cy="'+d+'" r="4"/><rect x="'+(x-4)+'" y="138" width="8" height="28"/>';
  }).join('');
  const rings = [338,306,274,232].map((s,i)=>'<rect x="'+(-s/2)+'" y="'+(-s/2)+'" width="'+s+'" height="'+s+'" rx="16" fill="'+['#153066','#146fde','#122c53','#061f47'][i]+'" stroke="#77dffa" stroke-width="2"/>').join('');
  return '<g transform="translate(958 350) scale(1.12 .72) rotate(-45)">'+
    [0,90,180,270].map(a=>'<g transform="rotate('+a+')" stroke="#50c7ff" fill="#87edff" opacity=".62" stroke-width="1.6">'+lanes+'</g>').join('')+
    '<rect x="-204" y="-204" width="408" height="408" rx="34" stroke="#4cdafc" fill="none" opacity=".32"/>'+
    '<rect x="-191" y="-151" width="342" height="342" rx="20" fill="#0b4278" stroke="#52bbec" stroke-width="4"/>'+rings+
    '<rect x="-99" y="-99" width="198" height="198" rx="8" fill="url(#metal)"/>'+
    Array.from({length:9},(_,i)=>'<path d="M-96 '+(-85+20*i)+'h194" stroke="#fff" opacity=".14"/>').join('')+
    text(-70,15,36,'RISC-V','#071c46',800,1)+'</g>';
}
const artwork = {
  camera: '<rect x="0" y="66" width="332" height="212" rx="36"/><circle cx="170" cy="172" r="78"/><circle cx="170" cy="172" r="42"/><path d="M42 105h34M68 65l24-40h76l24 40"/>',
  sensor: '<circle cx="160" cy="158" r="124"/><circle cx="160" cy="158" r="153" stroke-opacity=".35"/><path d="M-26 158h108l25-34 31 82 39-117 35 94 28-25h105"/>',
  wearable: '<rect x="62" y="46" width="194" height="219" rx="53"/><path d="M100 46l10-54h98l10 54M100 266l10 54h98l10-54M92 159h27l24-40 31 77 20-37h32"/>'
};
function story(page) {
  const [ko, en, situation, situationEn, result, resultEn] = page.lines;
  return '<rect width="1280" height="720" fill="#f5f9ff"/><rect x="824" width="456" height="720" fill="url(#night)"/>'+
    logo('#112f65')+text(81,175,22,'SUCCESS STORY     /     가상 사례   ·   FICTIONAL EXAMPLE','#1762be',700,1)+
    text(76,269,68,ko,'#102953',800,-2)+text(81,319,31,en,'#416188')+
    text(80,429,34,situation,'#16325b',700,-1)+text(81,472,25,situationEn,'#466186')+
    '<path d="M80 516h668" stroke="#becee1"/>'+text(80,589,34,result,'#16325b',700,-1)+text(81,632,25,resultEn,'#466186')+
    '<g transform="translate(890 200)" stroke="#84eff6" stroke-width="9" fill="none" stroke-linejoin="round" stroke-linecap="round">'+artwork[page.id]+'</g>';
}
export function slideSVG(item) {
  const page = approvedSlide(item);
  if (!page) throw Error('Unrecognized page');
  const intro = page.id === 'intro';
  const dark = page.id === 'opening';
  const [a,b,c] = page.lines;
  const content = !intro && !dark ? story(page) :
    '<rect width="1280" height="720" fill="url(#night)"/>'+processor()+
    '<rect width="800" height="720" fill="url(#veil)"/>'+logo('#f5faff')+
    text(80,192,22,'RISC-V    /    CPU IP','#69e1fc',700,4)+
    text(75,306,73,a,'#fff',750,-2)+text(75,399,73,b,'#fff',750,-2)+text(81,464,32,c,'#a4c4e9')+
    '<path d="M80 556h66" stroke="#67e8ec" stroke-width="5"/>'+
    text(80,607,27,intro?'완제품 칩이 아닌 CPU 설계 자산입니다.':'Andes는 칩 설계에 쓰이는 CPU IP를 제공합니다.','#f1f7ff',600)+
    text(81,650,22,intro?'CPU core designs for integration into your SoC.':'Andes provides CPU IP for chip designs.','#adcae7');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" font-family="Arial, Apple SD Gothic Neo, Malgun Gothic, Noto Sans CJK KR, sans-serif">'+
    '<defs><radialGradient id="night" cx=".75" cy=".45" r=".83"><stop stop-color="#0c55aa"/><stop offset=".64" stop-color="#082858"/><stop offset="1" stop-color="#071c3c"/></radialGradient>'+
    '<linearGradient id="metal" x2=".9" y2=".86"><stop stop-color="#2681eb"/><stop offset=".56" stop-color="#9bfaff"/><stop offset="1" stop-color="#2dc3f7"/></linearGradient>'+
    '<linearGradient id="veil"><stop stop-color="#071d43"/><stop offset=".62" stop-color="#082654"/><stop offset="1" stop-color="#082654" stop-opacity="0"/></linearGradient></defs>'+content+'</svg>';
}
