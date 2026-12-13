"""Desktop regression for the original index.html. Python + Playwright Chromium.

Run python tools/check-legacy-presales.py. The server is loopback-only.
Only the verified KR sample is read. A disposable context and memory-backed
folder capture every save. The office's actual file picker is never used.
"""
from datetime import datetime, timezone
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from mimetypes import guess_type
from pathlib import Path
from shutil import which
from threading import Thread
from time import perf_counter
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ASSETS = {'/index.html', '/story-studio/restore.js', '/story-studio/aspeed.js',
          '/story-studio/styles.js', '/story-studio/studio.css', '/story-studio/studio.js'}
# The fixture in 45d73cc. Fail closed if a sample has been replaced.
SAMPLE = {
    'settings.json': '31e07c95d396eaa655547b49dc570afc802a0d9da07a3b893b327cfdfc5729d9',
    'accounts.json': 'e7b930f9a9c14fd813d765a79dc240e878c5e9aed2d6ff54bf5a836294a25f78',
    'projects/demo-project/project.json': '851520c6b659dd5e149b167f171c0ad58b5e7e057a274d9fd79b2c9db61fdc9e',
    'projects/demo-project/history.jsonl': 'f9a3323cb90844f91ec022e0b5fa67854da3927f20aa17868a9619f267cf55e8',
    'stories/st-demo.json': 'dc12a5b7bc69b4c3ca3088baad50203adc72cfac9509061bbc0ef5291268d8c9',
}


def demo():
    result = {}
    for name, digest in SAMPLE.items():
        raw = (ROOT / 'andes-data-korea' / name).read_bytes().replace(b'\r\n', b'\n')
        if sha256(raw).hexdigest() != digest:
            raise ValueError(f'Use an unchanged KR sample from 45d73cc ({name})')
        result[name] = raw.decode('utf-8')
    return result


MOUNT = r"""async sample => {
  const fs = APP.FS;
  if (fs.dir || fs.handle) throw Error('Unexpected linked folder');
  const files = new Map(Object.entries(sample));
  fs.dir = {name: 'andes-data-korea'};
  fs.read = async path => files.get(path) ?? null;
  fs.list = async path => {
    const entries = new Map();
    for (const key of files.keys()) if (key.startsWith(path + '/')) {
      const tail = key.slice(path.length + 1);
      entries.set(tail.split('/')[0], tail.includes('/') ? 'directory' : 'file');
    }
    return [...entries].map(([name, kind]) => ({name, kind}));
  };
  fs._write = async (path, text) => files.set(path, text);
  fs._append = async (path, line) => files.set(path, (files.get(path) || '') + line + '\n');
  fs.remove = async path => files.delete(path);
  await fs.sync({silent:true});
  await fs.chain;
  if (fs.state !== 'ok') throw Error(fs.err || fs.state);
  const writes = [];
  for (const op of ['_write', '_append', 'remove']) {
    const original = fs[op];
    fs[op] = async (path, ...args) => {
      if (/^(accounts\.json$|projects\/|snapshots\/|stories\/st-demo\.json$)/.test(path))
        writes.push(path);
      return original(path, ...args);
    };
  }
  window.qaWrites = writes;
}"""


class App(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        if path not in ASSETS:
            return self.send_error(404)
        data = (ROOT / path[1:]).read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', guess_type(path)[0] + '; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def check(browser, origin):
    sample = demo()
    ctx = browser.new_context(service_workers='block', accept_downloads=False,
                              viewport={'width': 1440, 'height': 900}, locale='en-US')
    page = ctx.new_page()
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def serve(route):
        url = urlsplit(route.request.url)
        if route.request.method == 'GET' and route.request.url.startswith(origin + '/'):
            if url.path in ASSETS:
                return route.continue_()
            if url.path in ('/favicon.ico', '/shared-library/korea.js'):
                # Exercise the original embedded shared-library fallback.
                return route.fulfill(status=404)
        errors.append('Unexpected request')
        route.abort()

    ctx.route('**/*', serve)
    # Place the browser in the week of the existing fictional update.
    page.clock.set_fixed_time(datetime(2026, 11, 25, 4, tzinfo=timezone.utc))
    loc = page.locator
    start = perf_counter()
    page.goto(origin + '/index.html?andes-region=korea', timeout=30000)
    loc('#appnav [data-nav=decks]').wait_for()
    assert page.evaluate('APP.region()') == 'korea'
    ready = perf_counter()
    page.evaluate(MOUNT, sample)
    # Legacy rendering fills the optional nameKo with an empty string.
    tracker = """({accounts:APP.TR.accounts.map(a => ({nameKo:'', ...a})),
                   projects:APP.TR.projects, history:APP.TR.hist})"""
    before = page.evaluate(tracker)
    slides = page.evaluate('APP.master().deck.slides.length')
    assert slides > 0
    loaded = perf_counter()

    loc('#appnav [data-nav=decks]').click()
    loc('#lb-new').click()
    loc('#cf-src').select_option('master')
    loc('#cf-company').fill('QA Synthetic Company')
    loc('#pp-0-name').fill('QA Presenter')
    loc('#cf-create').click()
    expect(loc('#thumbs .th')).to_have_count(slides)
    loc('#add-slide').click()
    page.get_by_role('button', name='Success stories', exact=True).click()
    loc('#ss-pick-q').fill('Demo Meridian KR')
    loc('[data-ins=st-demo]').click()
    expect(loc('#thumbs .th')).to_have_count(slides + 1)
    title = loc('#scaler [data-bind=title]')
    expect(title).to_have_text('Demo customer story')
    # The gallery normalises legacy canvases by adding an empty blocks map.
    source = 'APP.getCase("st-demo").deck'
    original = page.evaluate(source)
    assert original['slides'][0]['data']['title']['en'] == 'Demo customer story'
    title.fill('QA editable copy')
    title.blur()
    page.wait_for_function("""async () => {
      const fs = APP.FS, saved = await fs.readJSON(fs.casePath(APP.S.current));
      return saved?.deck.slides.some(s => s.storyFrom?.id === 'st-demo'
        && s.id !== 'st-demo-page' && s.data.title.en === 'QA editable copy');
    }""")
    assert page.evaluate(source) == original
    assert page.evaluate('APP.master().deck.slides.length') == slides
    edited = perf_counter()
    loc('#ed-play').click()
    expect(loc('#pscaler')).to_contain_text('QA editable copy')
    presented = perf_counter()
    page.keyboard.press('Escape')
    loc('#ed-back').click()
    loc('#library .ccard .ctitle').filter(has_text='QA Synthetic Company').click()
    expect(title).to_have_text('QA editable copy')
    loc('#ed-back').click()

    loc('#appnav [data-nav=projects]').click()
    row = loc('#studio [data-p=demo-project]').first
    expect(row).to_contain_text('Demo controller evaluation')
    row.click()
    expect(loc('#studio')).to_contain_text('Demo Meridian KR')
    expect(loc('#studio')).to_contain_text('Fictional evaluation')
    loc('#appnav [data-nav=report]').click()
    report = loc('#rpt')
    expect(report).to_contain_text('Fictional benchmark plan prepared')
    expect(report).not_to_contain_text('Review the sample test plan')
    assert page.evaluate(tracker) == before
    page.evaluate('APP.FS.chain')
    # The legacy build may reserialise existing records when it normalises
    # them. Surface those writes separately from the record-level checks.
    writes = page.evaluate('window.qaWrites')
    print('Observed fixture writes after mount:', writes)
    assert all(path == 'stories/st-demo.json' for path in writes), writes
    assert page.evaluate("""async () => {
      const story = await APP.FS.readJSON('stories/st-demo.json');
      return story.deck.slides[0].data.title.en === 'Demo customer story';
    }""")
    assert not errors, errors
    print(f'PASS Chromium {browser.version} | {slides} master slides + 1 editable copy | '
          f'project and boss visibility | loopback only | automated timings (ms): '
          f'boot {(ready-start)*1000:.0f}, fixture {(loaded-ready)*1000:.0f}, '
          f'compose + autosave {(edited-loaded)*1000:.0f}, '
          f'present {(presented-edited)*1000:.0f}, '
          f'reopen + project + report {(perf_counter()-presented)*1000:.0f}')
    ctx.close()


if __name__ == '__main__':
    with sync_playwright() as pw, pw.chromium.launch(executable_path=which('chromium')) as browser:
        with ThreadingHTTPServer(('127.0.0.1', 0), App) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                check(browser, f'http://127.0.0.1:{server.server_port}')
            finally:
                server.shutdown()
