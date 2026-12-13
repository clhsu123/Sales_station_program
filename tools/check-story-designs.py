"""Offline regression test. Run with Python and Playwright Chromium installed."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
NO_STORAGE = """for(const key of ['indexedDB','localStorage','sessionStorage'])
  Object.defineProperty(window,key,{get(){throw new DOMException('Test','SecurityError')}})"""


def check(browser, region):
    ctx = browser.new_context(offline=True, viewport={'width': 1440, 'height': 900})
    if region == 'japan':
        ctx.add_init_script(NO_STORAGE)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    page.goto((ROOT / 'index.html').as_uri() + '?andes-region=' + region)
    page.locator('#appnav [data-nav=knowledge]').click()
    page.locator('#lb-view [data-v=stories]').click()
    assert page.evaluate('APP.region()') == region
    assert '175' in page.locator('.sd-download').inner_text()
    page.locator('.sd-library .sd-choose').click()
    for i in range(1, 11):
        page.locator(f'.sd-list [data-theme-id="{i}"]').click()
        assert page.locator('.sd-preview .slide').count() == 1
    page.locator('#sd-apply').click()
    assert page.evaluate("""()=>{
      const D=APP.storyDesign, stories=APP.stories.list();
      if(stories.length!==97)return false;
      const canonical=value=>JSON.stringify(value,(_,o)=>
        (o&&typeof o==='object'&&!Array.isArray(o))?
        Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b))):o);
      for(const story of stories) for(const slide of APP.stories.storySlides(story)){
        const original=canonical(slide);
        for(const n of [1,2,3,4,5,6,7,8,9,10]){
          const s=D.apply(slide,n,true);
          if(canonical(D.apply(s,0))!==original)throw Error('Restore '+slide.id+' '+n);
          if(s.data.objs.some(o=>o.type==='image'&&o.src&&!APP.imgSrc(o.src)))throw Error(slide.id);
        }
        if(canonical(slide)!==original)throw Error('Mutation '+slide.id);
      }
      return true;
    }""")
    # Scope, direction and wiring must survive the new presentation geometry.
    page.evaluate('''() => {
      const verify = (ok, msg) => { if (!ok) throw new Error(msg); };
      const org = APP.stories.list().flatMap(story => story.deck.slides.map(slide => ({story, slide})));
      const locate = id => org.find(entry => entry.slide.id === id);
      const render = (slide, story) => {
        const node = document.createElement('template');
        node.innerHTML = APP.renderSlide(slide,{case:story,lang:'en',page:1,storyReady:true});
        return node.content;
      };
      const aspeed = locate('modular-p044');
      for (let n = 0; n <= 10; n++) {
        const styled = APP.storyDesign.apply(aspeed.slide, n);
        const root = render(styled, aspeed.story);
        const arrows = [...root.querySelectorAll('[data-story-arrow]')];
        verify(arrows.length === 9, 'ASPEED connector count ' + n);
        for (const arrow of arrows) {
          const spec = JSON.parse(arrow.dataset.storyArrow);
          const src = styled.data.objs[arrow.dataset.fi];
          const saved = APP.OBJ_GEOM.lineGeom(styled.data.objs, src).pts;
          const gap = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
          verify(spec.head === 'none' && spec.tail === 'open' && spec.width <= 1.4, 'ASPEED marker');
          verify(gap(saved[0], spec.points[0]) >= 4 && gap(saved.at(-1), spec.points.at(-1)) >= 4,
            'ASPEED endpoint spacing');
        }
      }
      const master = APP.master();
      verify(!render(aspeed.slide, master).querySelector('[data-story-arrow]'), 'out of scope');
      const copy = {...aspeed.slide, storyFrom:{id:aspeed.story.id}};
      verify(render(copy, master).querySelectorAll('[data-story-arrow]').length === 9, 'linked copy');
      const old = locate('ssv2-st-allwinner-p28');
      const legacy = render(old.slide, old.story);
      verify(
        [...legacy.querySelectorAll('[data-story-arrow]')].reduce((sum, el) => {
          const {head, tail} = JSON.parse(el.dataset.storyArrow);
          return sum + Number(head === 'open') + Number(tail === 'open');
        }, 0) === 24, 'legacy arrow count'
      );
      const wire = (id, x1, y1, x2, y2, options={}) =>
        ({id,type:'line',x1,y1,x2,y2,kind:'straight',head:'none',tail:'none',lw:2,...options});
      const objs = [
        wire('bus',50,20,50,100),
        wire('signal',50,35,110,35,{tail:'arrow'}),
        wire('double',20,120,126,120,{head:'triangle',tail:'triangle'}),
        wire('elbow',126,135,20,155,{kind:'elbow',tail:'arrow'}),
        wire('curve',20,200,126,220,{kind:'curve',tail:'arrow'})
      ];
      const routes = APP.storyArrow.prepare({data:{objs}}, APP.OBJ_GEOM.lineGeom).arrows;
      verify(!routes.has(objs[0]) && routes.get(objs[1]).points[0][0] === 50, 'bus stays connected');
      verify(routes.get(objs[2]).head === 'open' && routes.get(objs[2]).tail === 'open', 'bidirectional');
      verify(routes.get(objs[3]).points.length === 4 && routes.get(objs[3]).kind === 'elbow', 'elbow');
      verify(routes.get(objs[4]).points.length === 4 && routes.get(objs[4]).kind === 'curve', 'curve');
      const port = {id:'port',type:'shape',x:12,y:250,w:30,h:40};
      const branches = [port,
        wire('short branch',42,270,85,270,{a:{id:'port',site:'r'},head:'triangle'}),
        wire('long branch',42,270,98,270,{a:{id:'port',site:'r'},head:'triangle'})
      ];
      const aligned = APP.storyArrow.prepare({data:{objs:branches}}, APP.OBJ_GEOM.lineGeom).arrows;
      verify(aligned.get(branches[1]).points[0][0] === aligned.get(branches[2]).points[0][0], 'shared tips');

    }''')
    page.locator('[data-id="st-modular-aspeed"].ss-card .cfoot [data-open]').click()
    page.locator('.sd-edit .sd-choose').click()
    page.locator('.sd-list [data-theme-id="3"]').click()
    page.locator('#sd-apply').click()
    page.evaluate('APP.ed.undo()')
    assert page.evaluate('APP.storyDesign.number(APP.S.current.deck.slides[0])') == 0
    page.evaluate('APP.ed.redo()')
    assert page.evaluate('APP.storyDesign.number(APP.S.current.deck.slides[0])') == 3
    page.locator('.sd-edit button:last-child').click()
    with page.expect_download() as download:
        page.locator('#sd-export-now').click()
    with TemporaryDirectory() as out:
        file = Path(out) / 'test.pptx'
        download.value.save_as(file)
        with ZipFile(file) as ppt:
            slide = ElementTree.fromstring(ppt.read('ppt/slides/slide1.xml'))
            assert len(slide.findall('.//{*}cxnSp')) == 9
            tips = slide.findall('.//{*}tailEnd')
            assert len(tips) == 9
            assert all(tip.attrib == {'type': 'arrow', 'w': 'sm', 'len': 'sm'} for tip in tips)
            assert len(slide.findall('.//{*}grpSp')) >= 10
            assert len(slide.findall('.//{*}pic')) == 1
            assert 'Confidential' in ''.join(slide.itertext())
    assert not errors, errors
    print(region, 'OK')
    ctx.close()


if __name__ == '__main__':
    with sync_playwright() as pw, pw.chromium.launch() as browser:
        for territory in ('korea', 'japan'):
            check(browser, territory)
