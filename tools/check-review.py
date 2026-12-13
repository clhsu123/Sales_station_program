"""Run with Python + Playwright Chromium. Uses synthetic bytes and a loopback-only static server."""
import json
import shutil
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1] / "field"
FILES = {"review.html": "text/html", "review.css": "text/css",
         "review.js": "text/javascript", "transfer.js": "text/javascript"}


class LocalHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        name = self.path[1:]
        if name not in FILES:
            self.send_error(404)
            return
        data = (ROOT / name).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", FILES[name] + ";charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


def check(browser, base):
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 840})
    errors = []
    requests = []
    context.on("request", lambda r: requests.append((r.method, r.url)))

    def route_local(route):
        if route.request.method == "GET" and route.request.url in {base + n for n in FILES}:
            route.continue_()
        else:
            errors.append("unexpected request " + route.request.url)
            route.abort()

    context.route("**/*", route_local)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("popup", lambda _: errors.append("unexpected popup"))
    page.on("download", lambda _: errors.append("unexpected download"))
    page.on("websocket", lambda _: errors.append("unexpected socket"))
    page.goto(base + "review.html")
    page.set_default_timeout(4000)
    expect(page.locator("#records tr")).to_have_count(3)
    original = page.inner_text("#records")
    assert all(word in original for word in ("名片", "實際接觸", "已驗證商機", "Eric", "Mina"))
    for name, count in [("待確認", 2), ("待審查", 1), ("已逾期", 1), ("全部", 3)]:
        page.locator("#filters button").filter(has_text=name).click()
        expect(page.locator("#records tr")).to_have_count(count)
        if count == 1:
            assert "逾期 2 天" in page.inner_text("#records")
            assert "待審查" in page.inner_text("#records")

    received = {
        "id": "demo-conflict", "updatedAt": "2026-01-08T12:00:00Z", "kind": "encounter",
        "company": "星汐科技", "contact": "Yun", "interest": "開發工具支援",
        "decision": "follow", "nextStep": "準備展示", "due": "",
    }
    encoded = page.evaluate("async row => (await import('./transfer.js')).encodeDraft(row)", received)
    data = json.loads(encoded)
    assert data["record"] == received and data["synthetic"] is True
    baseline = len(requests)
    context.set_offline(True)

    def upload(value):
        text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
        page.locator("#file").set_input_files({"name": "demo.json", "mimeType": "application/json",
                                               "buffer": text.encode("utf-8")})

    def choose(source):
        page.locator(f'input[value="{source}"]').check()
        page.click("#confirm")
        expect(page.locator("#compare")).to_be_hidden()
        assert page.inner_text("#records") == original

    page.click("#demo")
    expect(page.locator("#compare-title")).to_contain_text("衝突")
    expect(page.locator("#confirm")).to_be_disabled()
    expect(page.locator("#versions time")).to_have_count(2)
    assert page.inner_text('[data-source="windows"] time') != page.inner_text('[data-source="ipad"] time')
    assert page.locator("#versions .changed").count() >= 4
    assert "Windows" in page.inner_text("#versions") and "iPad" in page.inner_text("#versions")
    assert page.locator("input:checked").count() == 0
    choose("windows")
    assert page.inner_text("#count") == "0"

    # An older iPad timestamp still requires Eric's choice. An unconfirmed action does nothing.
    upload(data)
    expect(page.locator("#compare-title")).to_contain_text("衝突")
    expect(page.locator("#choose")).to_be_disabled()
    page.check('input[value="ipad"]')
    page.click("#cancel")
    assert page.inner_text("#count") == "0"
    upload(data)
    expect(page.locator("#confirm")).to_be_disabled()
    choose("ipad")
    assert page.inner_text("#count") == "1"

    # Record identity includes its opaque id. Compare same-time divergent text against both copies.
    upload({**data, "record": {**received, "nextStep": "另一版本"}})
    expect(page.locator("#versions time")).to_have_count(3)
    expect(page.locator("#confirm")).to_be_disabled()
    choose("staged")
    page.click("#staged summary")
    assert "準備展示" in page.inner_text("#staged") and "另一版本" not in page.inner_text("#staged")

    # A new contact stays a card. Input is rendered as text and never as executable HTML.
    card = {**received, "id": "sample-card", "kind": "card", "contact": "", "company": "<img src=x>",
            "interest": "", "decision": "", "nextStep": ""}
    upload({**data, "record": card})
    expect(page.locator("#compare-title")).to_contain_text("新草稿")
    assert page.locator("#versions img").count() == 0 and "<img src=x>" in page.inner_text("#versions")
    choose("ipad")
    assert page.inner_text("#count") == "2" and "名片" in page.inner_text("#staged")
    upload({**data, "record": card})
    expect(page.locator("#notice")).to_contain_text("相同")
    assert page.inner_text("#count") == "2"

    for invalid in ["{", "x" * 16385, {**data, "synthetic": False}, {**data, "version": 2},
                    {**data, "source": "windows"}, {**data, "unexpected": []},
                    *[{**data, "record": {**received, **bad}} for bad in (
                        {"kind": "opportunity"}, {"decision": "send"}, {"due": "2026-02-29"},
                        {"updatedAt": "2026-01-01"}, {"email": "extra"}, {"id": "../invalid"},
                        {"company": "", "contact": ""}, {"kind": "card"}, {"nextStep": ""})]]:
        upload(invalid)
        expect(page.locator("#notice.error")).to_be_visible()
        expect(page.locator("#compare")).to_be_hidden()
    assert page.inner_text("#count") == "2" and page.inner_text("#records") == original
    assert not page.locator('a[href^="mailto:"],form').count()
    assert page.evaluate("localStorage.length + sessionStorage.length") == 0
    assert not requests[baseline:], requests[baseline:]
    context.set_offline(False)
    page.reload()
    expect(page.locator("#count")).to_have_text("0")
    expect(page.locator("#records tr")).to_have_count(3)
    assert page.inner_text("#records") == original
    assert not errors, errors
    context.close()
    print("PASS: overdue, review, explicit conflict resolution, isolated staging, validation, no sends")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalHandler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                chromium = shutil.which("chromium") or shutil.which("google-chrome")
                with pw.chromium.launch(executable_path=chromium) as browser:
                    check(browser, f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
