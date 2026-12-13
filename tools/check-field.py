"""Synthetic touch and offline tests. Usage: python tools/check-field.py [--webkit]"""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
from threading import Thread
from time import monotonic

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / 'field'
ASSETS = {'index.html', 'capture.js', 'transfer.js', 'field.css'}
FILES = ASSETS | {'sw.js', 'review.html', 'review.js', 'review.css'}
MIME = {'.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css'}


class StaticField(BaseHTTPRequestHandler):
    def do_GET(self):
        file = self.path.removeprefix('/field/') or 'index.html'
        if not self.path.startswith('/field/') or file not in FILES:
            return self.send_error(404)
        path = ROOT / file
        payload = path.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', MIME[path.suffix] + '; charset=utf-8')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args):
        pass


def check(browser, server):
    base = f'http://127.0.0.1:{server.server_port}/field/'
    context = browser.new_context(viewport={'width': 1024, 'height': 700}, is_mobile=True, has_touch=True)
    context.set_default_timeout(6000)
    bad = []
    allowed = {base + file for file in FILES} | {base}
    context.on('request', lambda req: bad.append((req.method, req.url))
               if req.method != 'GET' or req.url not in allowed else None)
    page = context.new_page()
    page.on('pageerror', lambda error: bad.append(str(error)))
    page.on('popup', lambda _: bad.append('unexpected popup'))
    page.on('websocket', lambda _: bad.append('unexpected websocket'))
    page.goto(base)
    page.wait_for_selector('#offline.ready')
    page.wait_for_function("navigator.serviceWorker.controller?.state === 'activated'")
    cached = page.evaluate("""async () => {
      const cache = await caches.open((await caches.keys())[0]);
      return (await cache.keys()).map(request => request.url);
    }""")
    assert set(cached) == {base + name for name in ASSETS}
    assert page.evaluate("document.querySelector('#save').getBoundingClientRect().bottom <= innerHeight")
    assert page.locator('a, input[type=email], input[type=file]').count() == 0
    assert page.locator('form input, form textarea').count() == 8
    page.tap('#card')
    assert page.is_visible('#error')
    assert page.is_hidden('#download')

    # A business card stays separate even if an encounter uses the same contact.
    page.fill('#company', '合成公司甲')
    page.tap('#card')
    assert page.inner_text('#queue span') == '0'
    assert page.inner_text('#list li span') == '名片'
    page.tap('#fromCard')
    assert page.input_value('#company') == '合成公司甲'
    page.fill('#interest', '合成的感測器應用')
    page.tap('[value=network]')
    page.tap('#save')
    assert page.inner_text('#all span') == '2'
    assert page.inner_text('#queue span') == '0'
    assert '名片' in page.inner_text('#list')
    page.tap('#new')
    page.fill('#contact', '合成聯絡人乙')
    page.fill('#interest', '無後續需求')
    page.tap('[value=skip]')
    page.tap('#save')
    assert page.inner_text('#queue span') == '0'

    # Time only automated interactions. Human timing must be checked on a physical tablet.
    start = monotonic()
    page.tap('#new')
    page.fill('#company', '合成公司丙')
    page.fill('#contact', '聯絡人丙')
    page.fill('#interest', '저전력 센서')
    page.tap('[value=follow]')
    page.tap('#save')
    assert page.is_visible('#error')
    assert page.inner_text('#queue span') == '0'
    page.fill('#nextStep', '確認展示項目')
    page.tap('#save')
    elapsed = monotonic() - start
    assert elapsed < 120
    page.tap('#queue')
    assert page.locator('#list li').count() == 1
    assert page.inner_text('#list li b') == '合成公司丙'
    assert page.inner_text('#all span') == '4'
    assert page.input_value('#due') == ''
    with page.expect_download() as download:
        page.tap('#download')
    data = download.value.path().read_bytes()
    exported = json.loads(data)
    record = exported['record']
    assert exported['synthetic'] is True and record['decision'] == 'follow' and record['due'] == ''
    assert record['kind'] == 'encounter' and '合成公司甲' not in data.decode()
    assert download.value.suggested_filename == 'andes-field-' + record['id'] + '.json'

    # Pass the exact exported bytes to a separate Windows review context, not a shared store.
    desktop = browser.new_context()
    desktop.on('request', lambda req: bad.append((req.method, req.url))
               if req.method != 'GET' or req.url not in allowed else None)
    review = desktop.new_page()
    review.goto(base + 'review.html')
    before = review.inner_text('#records')
    review.set_input_files('#file', {'name': 'demo.json', 'mimeType': 'application/json', 'buffer': data})
    review.wait_for_selector('#compare')
    assert '合成公司丙' in review.inner_text('#versions')
    assert review.is_disabled('#confirm') and review.inner_text('#count') == '0'
    assert review.inner_text('#records') == before
    desktop.close()

    # Stop the origin itself. The service worker must serve a fresh navigation.
    page.tap('#all')
    page.tap('#list li:has-text("合成公司丙") button')
    page.fill('#due', '2027-01-03')
    page.fill('#interest', '合成草稿 <b>只當文字</b>')
    assert page.is_hidden('#download')
    assert page.inner_text('#queue span') == '0'
    server.shutdown()
    server.server_close()
    page.reload()
    page.wait_for_selector('#offline.ready')
    assert page.input_value('#interest') == '合成草稿 <b>只當文字</b>'
    assert page.input_value('#due') == '2027-01-03'
    assert page.locator('#list small b').count() == 0
    page.tap('#save')
    assert page.inner_text('#queue span') == '1'
    with page.expect_download() as revised:
        page.tap('#download')
    updated = json.loads(revised.value.path().read_text(encoding='utf-8'))['record']
    assert updated['id'] == record['id'] and updated['updatedAt'] > record['updatedAt']
    assert updated['due'] == '2027-01-03'
    page.tap('[value=skip]')
    page.tap('#save')
    page.set_viewport_size({'width': 768, 'height': 1024})
    page.goto(base + 'index.html')
    page.wait_for_selector('#offline.ready')
    assert page.inner_text('#queue span') == '0' and page.inner_text('#all span') == '4'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.evaluate("Object.keys(localStorage).every(key => key.startsWith('andes:field:ipad:v1:'))")
    # Two offline tabs edit the same row. Recover a pending conflict through a
    # reload. Neither a stale autosave nor explicit resolution may overwrite it.
    other = context.new_page()
    other.goto(base)
    assert other.input_value('#company') == '合成公司丙'
    other.fill('#contact', '新聯絡人 B')
    other.fill('#nextStep', 'NEW_B')
    other.tap('#save')
    page.fill('#interest', '舊分頁所記 A')
    page.wait_for_selector('#conflict[open]')
    assert 'NEW_B' in page.inner_text('#storedVersion') and '舊分頁所記 A' in page.inner_text('#tabVersion')
    page.reload()
    page.wait_for_selector('#conflict[open]')
    page.tap('#keepBoth')
    assert page.input_value('#interest') == '舊分頁所記 A'
    assert page.inner_text('#all span') == '5'
    assert page.inner_text('#queue span') == '0'
    rows = page.evaluate('''() => Object.keys(localStorage).filter(k=>k.includes(':row:')).map(
      k=>JSON.parse(localStorage.getItem(k))).filter(x=>x.record.company==='合成公司丙')''')
    assert len(rows) == 2
    original = next(r for r in rows if r['record']['id'] == record['id'])
    assert original['record']['contact'] == '新聯絡人 B' and original['record']['nextStep'] == 'NEW_B'
    assert sum(r['complete'] for r in rows) == 1
    assert not bad, bad
    context.close()
    print(f'{browser.browser_type.name} {browser.version}: field capture, queue, JSON review, '
          f'origin-offline reload and cross-tab conflict OK. Automated capture {elapsed:.2f}s (not a device benchmark).')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--webkit', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as pw, ThreadingHTTPServer(('127.0.0.1', 0), StaticField) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        engine = pw.webkit if args.webkit else pw.chromium
        executable = engine.executable_path if args.webkit else shutil.which('chromium')
        with engine.launch(executable_path=executable) as browser:
            check(browser, server)
