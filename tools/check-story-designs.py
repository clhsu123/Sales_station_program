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
