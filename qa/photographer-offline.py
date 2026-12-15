"""Run from repository root with Playwright and Chromium. No live accounts or orders."""
import json
from hashlib import sha256
from base64 import b64encode
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split('?')[0]
        status = 200
        if path in ['/pb-photo-shell.js', '/pb-photo-offline.js']:
            data = Path('dist/web' + path).read_bytes()
            mime = 'application/javascript'
        elif path.startswith('/api/public-download/'):
            data = Path('apps/photographer-desktop/icon.png').read_bytes()
            mime = 'image/png'
        elif path.startswith('/api/'):
            rows = {
                '/api/customer/archive': {'orders': [{'number': 1352}]},
                '/api/customer/invoices': {'invoices': ['readonly' if '_offlineCopy=1' in self.path else 'manual']},
                '/api/customer/finance/summary': {'summary': {'balance': 17}},
                '/api/customer/labs': {'memberships': [{'id': 'A', 'active': True}, {'id': 'B', 'active': True}]},
                '/api/customer/home': {'lab': {'id': 'A'}},
                '/api/customer/client-galleries': {'galleries': [{'id': 'sample'}]},
                '/api/customer/client-galleries/sample': {'media': [{'id': 'photo', 'url': '/api/public-download/short'}]}
            }
            data = json.dumps(rows.get(path, {})).encode()
            mime = 'application/json'
            if 'denied' in self.path:
                status = 403
        else:
            data = b'<script src="/pb-photo-offline.js?v=2313"></script><main>PhotoBridge</main>'
            mime = 'text/html'
        self.send_response(status)
        if '_lab=A' in self.path:
            self.send_header('X-PhotoBridge-Lab', 'A')
        self.send_header('Content-Type', mime)
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:' + str(server.server_port)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    ctx = browser.new_context()
    ctx.add_init_script("window.photoBridgeQueue={offlineKey:async()=>btoa((window.user||'a').repeat(32))}")
    page = ctx.new_page()
    page.goto(base + '/photographer')
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function("async()=>!!await caches.match('/pb-photo-offline.js?v=2313')")
    get = """path=>fetch('/api/customer/'+path).then(r=>r.json()).catch(()=>null)"""
    with page.expect_response(lambda r: '/api/customer/finance/statement?' in r.url):
        assert page.evaluate(get, 'home?_lab=A&_ctx=1')['lab']['id'] == 'A'
    assert page.evaluate(get, 'labs')['memberships']
    assert page.evaluate(get, 'client-galleries')['galleries']
    show = '''async()=>{const r=await fetch('/api/customer/client-galleries/sample')
      const img=document.createElement('img');document.body.append(img)
      img.src=(await r.json()).media[0].url}'''
    page.evaluate(show)
    preview_key = sha256(b64encode(b'a'*32) + (' '+base+'/preview/photo').encode()).hexdigest()
    page.wait_for_function("async key=>!!await caches.match('/offline-data/'+key)", arg=preview_key)
    ctx.set_offline(True)
    page.close()
    page = ctx.new_page()
    page.goto(base + '/photographer/orders/flow?workspace=print')
    assert page.evaluate(get, 'home?_ctx=2&_lab=A') == {'lab': {'id': 'A'}}
    assert page.evaluate(get, 'home?_lab=B') is None
    select = "id=>fetch('/api/customer/labs/'+id+'/select',{method:'POST'}).then(r=>r.json()).catch(()=>null)"
    assert page.evaluate(select, 'B') is None
    assert page.evaluate(select, 'A')['offline']
    assert page.evaluate(get, 'home')['lab']['id'] == 'A'
    assert page.evaluate(get, 'archive')['orders'][0]['number'] == 1352
    assert page.evaluate(get, 'finance/summary')['summary']['balance'] == 17
    assert page.evaluate(get, 'finance/summary?_lab=B') is None
    assert page.evaluate(get, 'invoices')['invoices'] == ['readonly']
    assert page.evaluate(get, 'labs')['activeLabId'] == 'A'
    assert page.evaluate(get, 'client-galleries')['galleries'][0]['id'] == 'sample'
    page.evaluate(show)
    page.wait_for_function("document.querySelector('img').naturalWidth>0", timeout=4000)
    assert page.evaluate("fetch('/api/customer/home?_lab=A',{method:'DELETE'}).then(()=>false,()=>true)")
    page.evaluate("window.user='b'")
    assert page.evaluate(get, 'home?_lab=A') is None
    assert page.evaluate(get, 'archive?_lab=A') is None
    ctx.set_offline(False)
    assert page.evaluate("fetch('/api/customer/home?denied').then(r=>r.status)") == 403
    source = Path('scripts/enable-r2298-photographer.mjs').read_text()
    start = source.index('function PB2309ConfirmOrder(')
    page.add_script_tag(content=source[start:source.index('\n}', start)+2])
    page.evaluate("document.body.style.fontFamily='Tahoma'")
    for key, expected in [('Escape', False), ('حذف سفارش', True)]:
        page.evaluate("()=>{window.result=PB2309ConfirmOrder('حذف سفارش ۱۳۳۷','تأیید حذف','حذف سفارش')}")
        dialog = page.locator('dialog')
        assert dialog.evaluate("d=>d.dir==='rtl' && getComputedStyle(d).fontFamily==='Tahoma'")
        assert page.evaluate("document.activeElement.textContent") == 'انصراف'
        if expected:
            dialog.get_by_role('button', name=key).click()
        else:
            page.keyboard.press(key)
        assert page.evaluate("window.result") is expected
        assert dialog.count() == 0
    browser.close()
server.shutdown()
