"""Verify the published Company Profile offline in Chromium."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
NO_STORAGE = """for(const key of ['indexedDB','localStorage','sessionStorage'])
  Object.defineProperty(window,key,{get(){throw new DOMException('Test','SecurityError')}})"""


def test(browser, region):
    ctx = browser.new_context(offline=True, viewport={'width': 1440, 'height': 900})
    if region == 'japan':
        ctx.add_init_script(NO_STORAGE)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda req: errors.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
    page.goto((ROOT/'index.html').as_uri()+'?andes-region='+region)
    page.locator('#appnav [data-nav=knowledge]').click()
    page.locator('#lb-view [data-v=company-profile]').click()
    page.locator('[data-profile-style]').first.wait_for()
    assert page.evaluate('APP.region()') == region

    measures = page.evaluate("""async () => {
      const studio=APP.companyProfile, c=await studio.loadPublication();
      const s=c.slides[42];
      let expected=c.slides[141].data.objs.filter(o=>o.sourceTableCell && o.h===0).length;
      if (!expected) throw new Error('Test expects original collapsed rows on page 142');
      const repaired=APP.storyDesign.apply(c.slides[141],2,true);
      if(repaired.data.objs.some(o=>o.sourceTableCell && o.h<12))throw new Error('Collapsed row after restyle');
      const native= s.data.objs.filter(o=>o.profileRedraw && o.type!=='image');
      if (!native.length) throw new Error('AndeSysC diagram still flattened');
      const D=APP.storyDesign;
      for(const page of [15, 16, 54, 73, 79, 96, 111, 123, 192, 217, 237, 267, 270, 307, 344, 345]){
        const source=c.slides[page-1], original=JSON.stringify(source);
        for(const {n} of D.themes){
          const styled=D.apply(source,n,true);
          const nodes=styled.data.objs.filter(o=>!o.hidden && o.op!==0);
          const text=nodes.map(o=>o.text?.en||'').join('');
          if(page===96 && (!text.includes('✓') || text.includes('ü')))throw Error('Checkmark regression');
          if([267,270,307].includes(page) && !nodes.some(o=>o.profileRedraw&&o.type==='line'))
            throw Error('Flattened figure '+page);
          if(page>=344 && nodes.filter(o=>o.benchmarkValue).length!==4)
            throw Error('Benchmark bars '+page);
          if(page===345 && !text.includes('5.50'))throw Error('Lost source note');
          if(JSON.stringify(D.apply(styled,0))!==original || JSON.stringify(source)!==original)
            throw Error('Restore failed on page '+page+' design '+n);
        }
      }
      return [c.slides.length,c.slides.filter(o=>o.hidden).length,
              c.slides.flatMap(s=>s.data.objs).filter(o=>o.chartData).length,
              c.slides.filter(s=>s.data.objs.some(o=>o.profileRedraw)).length];
    }""")
    assert measures == [357, 25, 19, 25], measures
    page.locator('[data-profile-hidden]').check()
    assert '357' in page.locator('[data-profile-export]').inner_text()
    page.locator('[data-profile-hidden]').uncheck()
    assert '332' in page.locator('[data-profile-export]').inner_text()
    page.locator('[data-profile-search]').fill('AndeSysC')
    page.locator('[data-profile-id="company-profile-p043"] [data-profile-preview]').click()
    page.locator('.modal [data-profile-style]').last.click()
    assert page.locator('.sd-list [data-theme-id]').count() == 11
    page.locator('.sd-list [data-theme-id="2"]').click()
    page.locator('#sd-apply').click()
    page.locator('[data-profile-page-export]').click()
    with page.expect_download(timeout=60000) as download:
        page.locator('#cp-export-now').click()
    with ZipFile(download.value.path()) as ppt:
        slide = ElementTree.fromstring(ppt.read('ppt/slides/slide1.xml'))
        text = ''.join(slide.itertext())
        assert 'AndeSysC' in text and 'ExternalAccelerators' in ''.join(text.split())
        assert slide.findall('.//{*}grpSp')
        assert len(slide.findall('.//{*}cxnSp')) > 2
    assert not errors, errors
    print(region, 'Company Profile OK')
    ctx.close()


if __name__ == '__main__':
    with sync_playwright() as pw, pw.chromium.launch() as browser:
        for workspace in ('korea', 'japan'):
            test(browser,workspace)
