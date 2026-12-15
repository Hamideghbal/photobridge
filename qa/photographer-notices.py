"""Render real photographer desktop HTML and preload in Chromium with mock Electron IPC."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path("apps/photographer-desktop").resolve()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    page = browser.new_page(viewport={"width":420, "height":225})
    script = (root / "notice-preload.cjs").read_text()
    page.add_init_script("""
    window.require=()=>({ipcRenderer:{
      on:(event,fn)=>window.paint=data=>fn(null,data),
      send:(event,action,value)=>{if(action==='height')window.measured=value;else window.action=[action,value]}
    }});
    """+script)
    page.route("https://notice.test/**", lambda route: route.fulfill(path=root / route.request.url.split("/")[-1]))
    page.goto("https://notice.test/notice.html")
    page.set_default_timeout(4000)
    page.evaluate("document.fonts.ready")
    for count in (1, 2, 3, 12, 2, 1):
        jobs = [dict(id=str(i), labName="لابراتوار پلاس", count=4, verified=i%4) for i in range(count)]
        notice = dict(title="سفارش توسط لابراتوار لغو شد", body="سفارش شمارهٔ ۱۳۴۵ از صف لابراتوار خارج شد.", time=1781000000000, cancelled=True)
        page.evaluate("data=>window.paint(data)", dict(compact=True,pending=jobs,items=[],priority=[notice] if count==3 else [],
            status=dict(mode="sending",jobId="0",labName=jobs[0]["labName"],verified=1,total=4)))
        page.wait_for_function("()=>window.measured===Math.ceil(['heading','cards','actions'].reduce((sum,id)=>sum+document.getElementById(id).getBoundingClientRect().height,0))")
        height = min(640,page.evaluate("window.measured"))
        page.set_viewport_size({"width":420,"height":height})
        assert page.locator("progress:visible").count()==count
        assert page.locator("#priority article:visible").count()==int(count==3)
        assert page.evaluate("document.body.scrollWidth<=420")
        if count<=3:
            assert abs(page.evaluate("document.querySelector('footer').getBoundingClientRect().top-document.querySelector('#cards').getBoundingClientRect().bottom"))<=1
        else:
            assert page.evaluate("document.querySelector('main').scrollHeight>document.querySelector('main').clientHeight")
        print(count,height)
    for key,label in [('invoice','مشاهده فاکتور'),('tariff','مشاهده تعرفه‌های جدید'),('order','مشاهده سفارش')]:
        event = dict(eventId=key,title='اعلان',body='نمونه',time=1781000000000,target={key:True})
        page.evaluate("data=>window.paint(data)",dict(compact=True,pending=[],items=[],priority=[event],status=dict(mode='idle')))
        page.get_by_role('button',name=label,exact=True).click()
        assert page.evaluate('window.action') == ['detail',key]
    browser.close()
