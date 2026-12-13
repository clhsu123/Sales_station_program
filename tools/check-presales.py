"""Touch and offline regressions. Requires Python Playwright and PyMuPDF."""
from argparse import ArgumentParser
from hashlib import sha256
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from mimetypes import guess_type
from pathlib import Path
from shutil import which
from threading import Thread
from time import monotonic
from urllib.parse import urlsplit

import fitz
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1] / 'presales'
FILES = {'index.html', 'editor.css', 'app.js', 'deck.js', 'artwork.js', 'offline.js',
         'pdf.js', 'sw.js', 'mark.svg'}
SA = 'QA-SA-NEVER-PUBLISH-557 https://internal.invalid/note'
STORY = '검사 카메라'
OPEN = '어떤 제품을'


class Local(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urlsplit(self.path).path
        name = url.removeprefix('/presales/') or 'index.html'
        if not url.startswith('/presales/') or name not in FILES:
            return self.send_error(404)
        data = (ROOT / name).read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', guess_type(name)[0] + '; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


def export(page, dest):
    start = monotonic()
    page.tap('#pdf')
    with page.expect_download() as event:
        page.tap('#download')
    payload = event.value.path().read_bytes()
    elapsed = monotonic() - start
    page.tap('#close')
    for needle in (b'QA-SA-', b'internal.invalid', b'/Annots', b'/URI', b'/Metadata',
                   b'/JavaScript', b'/EmbeddedFiles', b'/OpenAction'):
        assert needle not in payload, needle
    pixels = []
    with fitz.open(stream=payload, filetype='pdf') as doc:
        assert doc.page_count == 2 and doc.embfile_count() == 0
        for slide in doc:
            assert not slide.get_links() and not list(slide.annots()) and not slide.get_text()
            assert slide.rect.width == 960 and slide.rect.height == 540
            images = slide.get_images()
            assert len(images) == 1 and images[0][2:4] == (1920, 1080)
            pix = slide.get_pixmap()
            pixels.append(sha256(pix.samples).digest())
            # Cover is navy; story is pale with a dark right-hand illustration.
            assert (sum(pix.pixel(8, 8)) < 300) == (slide.number == 0)
            assert sum(pix.pixel(954, 8)) < 350
            if dest:
                pix.save(str(dest / f'page-{slide.number+1}.png'))
    if dest:
        (dest / 'demo.pdf').write_bytes(payload)
    return pixels, elapsed


def run(browser, server, dest):
    base = f'http://127.0.0.1:{server.server_port}/presales/'
    ctx = browser.new_context(viewport={'width': 1024, 'height': 768},
                              has_touch=True, is_mobile=True, accept_downloads=True)
    bad = []
    ctx.set_default_timeout(15000)
    ctx.on('request', lambda r: bad.append((r.method, r.url)) if r.method != 'GET'
           or not r.url.startswith(base) else None)

    def new():
        tab = ctx.new_page()
        tab.on('pageerror', lambda e: bad.append(str(e)))
        tab.on('popup', lambda _: bad.append('popup'))
        tab.on('websocket', lambda _: bad.append('websocket'))
        return tab

    page = new()
    t0 = monotonic()
    page.goto(base)
    expect(page.locator('#preview img')).to_have_attribute('alt', OPEN+' · 개발하고 계신가요? · What are you building?')
    assert page.inner_text('#ready') == '下載備用'
    start = monotonic()
    page.tap('#camera')
    expect(page.locator('#story')).to_contain_text(STORY)
    page.tap('#insert')
    page.tap('#down')
    expect(page.locator('.sheet').nth(2)).to_contain_text('智慧相機')
    page.tap('#up')
    page.locator('.sheet').nth(2).tap()
    page.tap('#hide')
    expect(page.locator('#count')).to_have_text('2 / 3')
    page.tap('#play')
    expect(page.locator('#slide')).to_be_visible()
    page.wait_for_function("document.querySelector('#slide').naturalWidth === 1280")
    presented = monotonic()
    assert presented-start < 90
    assert OPEN in page.get_attribute('#slide', 'alt')
    assert page.is_hidden('#edit') and page.inner_text('#counter') == '1 / 2'
    page.tap('#next')
    assert STORY in page.get_attribute('#slide', 'alt')
    page.tap('#exit')
    clean, _ = export(page, None)
    page.tap('#notes')
    page.fill('#memo', SA)
    page.tap('#confirm')
    page.wait_for_selector('#panel', state='hidden')
    page.tap('#pack')
    page.wait_for_selector('#pack.done')
    assert 'v1.0.0' in page.inner_text('#pack')
    assert page.evaluate("navigator.serviceWorker.controller !== null")
    cached = page.evaluate("""async () => {
      const c=await caches.open((await caches.keys())[0]);
      return (await c.keys()).map(r=>r.url.split('/').pop()).sort();
    }""")
    assert cached == sorted(FILES - {'sw.js'})
    # No live origin and no HTTP cache. A new tab must use the explicit pack.
    server.shutdown()
    server.server_close()
    page.close()
    if browser.browser_type.name == 'chromium':
        ctx.set_offline(True)
    page = new()
    offline = monotonic()
    page.goto(base + 'index.html?offline=1')
    page.wait_for_selector('#pack.done')
    expect(page.locator('#count')).to_have_text('2 / 3')
    offline = monotonic() - offline
    page.tap('#notes')
    assert page.input_value('#memo') == SA
    page.tap('#close')
    page.tap('#play')
    page.tap('#next')
    assert SA not in page.locator('#projector').inner_html()
    # Switching tabs in headless mode can leave visibilityState = visible.
    # Navigate away and back, requiring evidence of a real hidden/pagehide
    # transition. OS-level suspension remains a separate device check.
    page.evaluate("""() => {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) sessionStorage.setItem('qa:hidden','yes');
      });
      window.addEventListener('pagehide', () => sessionStorage.setItem('qa:left','yes'));
    }""")
    tab = new()
    tab.bring_to_front()
    page.bring_to_front()
    assert STORY in page.get_attribute('#slide', 'alt')
    page.goto('about:blank')
    page.go_back()
    expect(page.locator('#slide')).to_be_visible()
    assert STORY in page.get_attribute('#slide', 'alt')
    lifecycle = page.evaluate("() => ['qa:hidden','qa:left'].map(k=>sessionStorage.getItem(k))")
    print('observed hidden / pagehide:', lifecycle)
    assert 'yes' in lifecycle
    page.reload()
    expect(page.locator('#slide')).to_be_visible()
    assert STORY in page.get_attribute('#slide', 'alt') and page.inner_text('#counter') == '2 / 2'
    page.tap('#exit')
    page.set_viewport_size({'width': 768, 'height': 1024})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if dest:
        dest.mkdir(exist_ok=True, parents=True)
    with_notes, pdf_time = export(page, dest)
    assert clean == with_notes, 'Visible pixels changed with a private note'
    page.evaluate("""() => {
      const key='andes.presales.demo.v1', draft=JSON.parse(localStorage.getItem(key));
      draft[1].version='KR-0.8'; localStorage.setItem(key,JSON.stringify(draft));
    }""")
    page.reload()
    expect(page.locator('#play')).to_be_disabled()
    expect(page.locator('#pdf')).to_be_disabled()
    page.locator('.sheet').nth(1).tap()
    expect(page.locator('#preview')).to_contain_text('KR-0.8')
    page.tap('#remove')
    page.tap('#camera')
    page.tap('#insert')
    expect(page.locator('#play')).to_be_enabled()
    assert page.evaluate("""async () => {
      const {forCustomer,ref}=await import('./deck.js');
      return [{id:'private'}, {hidden:true}, {approved:false}, {audience:'sa'}].every(change=>{
        try {forCustomer([{...ref('opening'),...change}]); return false;} catch {return true;}
      });
    }""")
    assert not bad, bad
    ctx.close()
    print(f'{browser.browser_type.name} {browser.version} | load {start-t0:.2f}s | '
          f'compose to show {presented-start:.2f}s | offline cold tab {offline:.2f}s | '
          f'PDF {pdf_time:.2f}s | 2 pages, matching pixels, no annotations, stale content blocked')


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--webkit', action='store_true')
    parser.add_argument('--inspect', type=Path, help='Optional directory for synthetic PDF and renders')
    args = parser.parse_args()
    with sync_playwright() as pw, ThreadingHTTPServer(('127.0.0.1', 0), Local) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        engine = pw.webkit if args.webkit else pw.chromium
        with engine.launch(executable_path=engine.executable_path if args.webkit else which('chromium')) as browser:
            run(browser, server, args.inspect)
