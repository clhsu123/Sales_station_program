// Legacy story pages and the modular presentation both derive from the same
// source deck. Reuse its published native drawings when a raster is missing.
// The second page number is verified against the modular page's Source footer.
// Coordinates below are the available spaces inside the original 1280×720 cards.
(function () {
  'use strict';
  // Entries are [modular page, inclusive OOXML shape ID ranges, x,y,w,h, module].
  // Shape IDs survive reordering. Multiple ranges preserve the original z order.
  const artwork = {
    'partners-p70-1': [[100,'5-70',70,300,548,326,'AndeStar V5 architecture']],
    'partners-p70-2': [
      [100,'71-78',662,312,548,143,'μSM and μISEE'],
      [100,'79-86',662,465,548,143,'FuSaEE, DLEE and HMEE']
    ],
    'partners-p71-1': [[101,'5-43',74,198,1132,428,'SoC trace and debug']],
    'partners-p72-1': [[102,'5-43',584,198,627,428,'VM and hypervisor architecture']],
    'phison-p31-1': [[53,'7-25',72,332,574,294,'X1 board']],
    'phison-p31-2': [[53,'26-74',688,332,524,294,'SSD controller and NAND channels']],
    'piccom-p34-1': [[56,'5,7-69',74,364,1132,266,'N25F processor cluster']],
    // Retain the source's N225 vs D23-SE configuration note with the diagram.
    'pufsecurity-p39-1': [[61,'6-48',74,401,1132,230,'PUFhsm architecture and variants']],
    'rafael-p35-1': [[57,'5-52',472,200,735,424,'Wireless subsystem']],
    'rain-p11-1': [[18,'5-63',74,198,1132,428,'Vector pipeline']],
    'rain-p12-1': [[19,'5-29',74,198,1132,428,'Instruction generation']],
    'rain-p13-1': [[21,'6-25',471,198,738,428,'Custom extension architecture']],
    'rapidsilicon-p37-1': [[59,'5-17,19-29',471,198,738,428,'D45 and FPGA fabric']],
    'renesas-audio-p22-1': [[35,'5-63',67,378,544,250,'Voice HMI ASSP']],
    'renesas-gp-p24-2': [[39,'5-7,9-29',737,301,486,264,'Tinker-V interfaces']],
    'renesas-motor-p23-1': [
      [36,'5-15',65,367,180,85,'AndesCore N22'],
      [36,'16-26',249,367,180,85,'Analog'],
      [36,'27-35',65,455,180,85,'Timers and system'],
      [36,'36-44',249,455,180,85,'Memory and serial I/O'],
      [36,'45-55',65,543,180,85,'Safety'],
      [36,'56-64',249,543,180,85,'Operating conditions']
    ],
    'renesas-motor-p23-2': [[37,'5-98',467,366,746,262,'Three-phase motor control']],
    'sapeon-p21-1': [[34,'7-59',60,467,386,167,'X330 floorplan']],
    'secureic-p38-1': [[60,'5-6,8-56',69,425,1140,206,'eSecure IP module']],
    'spacetouch-p20-1': [[32,'5-46',67,400,663,231,'Audio signal processing']],
    'spacetouch-p20-2': [[33,'5-48',769,400,444,231,'Acoustic echo cancellation']],
    'stream-p41-1': [[63,'8-16',70,320,1140,306,'V1 accelerator and applications']],
    'telink-p19-1': [[30,'5-69',69,330,759,298,'TLSR9 SoC']],
    'telink-p19-2': [[31,'16',870,334,340,290,'TLSR9 evaluation board']],
    'tetramem-p10-1': [[17,'6-7,17-20,micrograph',68,398,490,230,'RRAM physical and measurement evidence']],
    'tetramem-p10-2': [[16,'5-96',598,398,614,230,'MX200 architecture']]
  };

  function cloneModule(slide, slot, spec, images) {
    const [page, selection, x, y, w, h, label] = spec;
    const objects = slide?.data?.objs;
    if (!objects) return null;
    const source = slot.src.match(/-p(\d+)-\d+$/)?.[1];
    const footer = objects.find(o => o.name === 'Footer_Source_Page');
    if (!source || !footer?.sourceTextPlain?.match(new RegExp('^Source +' + source + ' +/ +0*' + page + '$'))) return null;
    const ids = new Set();
    for (const token of selection.split(',')) {
      if (token === 'micrograph') {
        for (let i = 1; i <= 3; i++) ids.add(slide.id + '-micrograph-label-' + i);
      } else {
        const [from,to = from] = token.split('-').map(Number);
        for (let i = from; i <= to; i++) ids.add(slide.id + '-o' + String(i).padStart(5,'0'));
      }
    }
    const units = objects.filter(o => ids.has(o.id));
    if (units.length !== ids.size || units.some(o =>
      (o.type === 'image' && !images[o.src?.slice(2)]) ||
      (o.text && (typeof o.text !== 'object' || !o.fs || !o.h)))) return null;
    const pts = units.flatMap(o => o.type === 'line'
      ? [[o.x1,o.y1],[o.x2,o.y2]] : [[o.x,o.y],[o.x+o.w,o.y+o.h]]);
    const xs = pts.map(pt => pt[0]), ys = pts.map(pt => pt[1]);
    const left = Math.min(...xs), top = Math.min(...ys);
    const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
    if (!(width > 0 && height > 0)) return null;
    // Expand diagram cells to fill unusually wide or tall cards. Never stretch
    // a photograph, alter a data plot or distort glyphs. Fonts remain uniform.
    const k = Math.min(w/width,h/height);
    const flexible = [36,53,56,60,61,100].includes(page) && units.every(o => o.type !== 'image');
    const sx = flexible ? w/width : k, sy = flexible ? h/height : k;
    const dx = x + (w-width*sx)/2 - left*sx, dy = y + (h-height*sy)/2 - top*sy;
    const scale = value => +(value*k).toFixed(4);
    const prefix = slot.id + '-';
    const group = prefix + units[0].id + '-module';
    return JSON.parse(JSON.stringify(units)).map(o => {
      o.recoveredFrom = slide.id;
      o.id = prefix + o.id;
      o.grp = group;
      o.moduleLabel = label;
      for (const g of o.sourceGroupPath || []) g.id = prefix + g.id;
      for (const endpoint of ['a','b']) {
        if (!o[endpoint]) continue;
        if (ids.has(o[endpoint].id)) o[endpoint].id = prefix + o[endpoint].id;
        else delete o[endpoint];
      }
      for (const name of ['x','x1','x2']) if (name in o) o[name] = +(o[name]*sx + dx).toFixed(4);
      for (const name of ['y','y1','y2']) if (name in o) o[name] = +(o[name]*sy + dy).toFixed(4);
      if ('w' in o) o.w = +(o.w*sx).toFixed(4);
      if ('h' in o) o.h = +(o.h*sy).toFixed(4);
      for (const name of ['lw','pad','padL','sourceArrowScale']) {
        if (name in o) o[name] = scale(o[name]);
      }
      // Fonts, line margins and padding also occur inside rich text runs.
      if (o.text) {
        const lines = o.sourceTextPlain?.split('\n').length || 1;
        const size = Math.min(o.fs*sx, o.h/(1.32*lines), o.fs*k*1.7);
        const factor = size/o.fs;
        o.fs = +size.toFixed(4);
        if (o.type === 'text') {
          // Legacy text elements add fixed pixel padding. Inside a diagram
          // the tiny micrograph labels need the exact source box instead.
          Object.assign(o, { type:'shape',shape:'rect',fill:'none',lw:0,pad:0,valign:'m' });
        }
        for (const key of Object.keys(o.text)) {
          if (typeof o.text[key] !== 'string') continue;
          o.text[key] = o.text[key].replace(/style="[^"]*"/g, attr =>
            attr.replace(/(-?\d+(?:\.\d+)?)px/g, (_, n) => +(n*factor).toFixed(4) + 'px'));
        }
      }
      return o;
    });
  }

  // Run on the publication only, before comparing browser draft revisions.
  // Never replace a present original asset or the contents of a user's deck.
  window.restoreStoryArtwork = function(cases, images) {
    const stories = cases.filter(c => c.kind === 'story');
    const lookup = new Map(stories.flatMap(c => c.deck.slides.map(s => [s.id,s])));
    let restored = 0;
    for (const story of stories) {
      const before = restored;
      for (const slide of story.deck.slides) {
        if (!slide.id.startsWith('ssv2-st-') || !slide.data?.objs) continue;
        slide.data.objs = slide.data.objs.flatMap(slot => {
          if (slot.type !== 'image' || !slot.src?.startsWith('a:' + slide.id + '-')) return [slot];
          const key = slot.src.slice(2);
          const specs = artwork[key.slice('ssv2-st-'.length)];
          if (!specs || images[key]) return [slot];
          const modules = specs.map(spec => cloneModule(
            lookup.get('modular-p' + String(spec[0]).padStart(3,'0')), slot, spec, images));
          if (modules.some(m => !m)) return [slot];
          restored++;
          return modules.flat();
        });
      }
      if (before !== restored) {
        story.publishedRevision += '-native-art-1';
        if (window.APP?.stories?.sig) story.storySig = window.APP.stories.sig(story);
      }
    }
    return restored;
  };
})();
