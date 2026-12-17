"""Exercise the static application and navigation at a project subpath."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
import csv
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(page, base, screenshots):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base,wait_until="domcontentloaded")
    page.locator("#compare").wait_for(state="visible")
    assert page.locator("#plant-atlas a").evaluate_all("(links)=>links.map(a=>a.getAttribute('href'))")==[
        "/plantatlas/?taxon=4644&species=Cornus+canadensis&province=NS#native",
        "/plantatlas/?taxon=4644&species=Cornus+canadensis&province=NL#native"]
    assert "11.5 days" in page.locator("#summary").inner_text()
    assert "May 24" in page.locator("#visual").inner_text()
    assert "14 days" in page.locator("#difference").inner_text()
    assert "PlantWatch" in page.locator("#evidence").inner_text()
    page.screenshot(path=str(screenshots/"desktop.png"),full_page=True)
    page.locator("#next").click()
    assert "1999" in page.url
    page.locator("#play").click()
    page.locator("#play").click()
    assert page.locator("#play").inner_text()=="Play"
    page.locator('#trace button[value="2016"]').click()
    assert page.locator("#year").input_value()=="2016"
    assert page.locator("#next").is_disabled()
    with page.expect_download() as info:
        page.locator("#export").click()
    with info.value.path().open(encoding="utf-8") as file:
        rows=list(csv.reader(file))
        assert len(rows)==13 and rows[0][0]=="Event" and rows[1][1]=="1998"
        assert rows[-1][1]=="2016" and len(rows[0])==len(rows[-1])
    page.locator("#kind").select_option("frog")
    page.locator("#name").select_option("Wood Frog")
    page.locator("#a").select_option("MB")
    page.locator("#b").select_option("ON")
    page.reload(wait_until="domcontentloaded")
    page.locator("#compare").wait_for(state="visible")
    assert page.locator("#a").input_value()=="MB" and page.locator("#b").input_value()=="ON"
    assert page.locator("#name").input_value()=="Wood Frog"
    page.set_viewport_size({"width":390,"height":844})
    page.locator("#kind").select_option("ice")
    assert not page.locator("#species").is_visible()
    assert page.locator("#year").bounding_box()["y"]<844
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.screenshot(path=str(screenshots/"mobile.png"),full_page=True)
    page.locator("#canada").click()
    assert page.locator("#country .regionRow").count()==6
    assert "chart=canada" in page.url
    page.locator("#country button",has_text="Nova Scotia").click()
    assert page.locator("#b").input_value()=="NS"
    assert page.locator("#year").input_value()=="2004"
    page.locator("#years").click()
    page.locator("#b").select_option("solo")
    page.locator("#a").select_option("ON")
    page.locator("#year").select_option("1900")
    assert "IceWatch" in page.locator("#evidence").inner_text()
    page.locator('[data-view="calendar"]').click()
    page.locator("#calYear").select_option("2004")
    assert page.locator("#season button").count()>5
    page.locator("#season button").first.click()
    assert page.locator("#year").input_value()=="2004"
    page.set_viewport_size({"width":320,"height":720})
    page.locator('[data-view="guess"]').click()
    page.locator("#choices button").first.click()
    assert page.locator("#answer .region").count()==2
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.locator("#inspect").click()
    assert page.locator("#compare").is_visible()
    page.locator("#reset").click()
    page.locator("#name").select_option("Yarrow")
    assert page.locator("#play").is_disabled()
    assert not errors,errors


def main():
    screenshots=ROOT/"browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        shutil.copytree(ROOT/"dist",Path(folder)/"springclock")
        server=ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=folder))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                page=browser.new_page(viewport={"width":1280,"height":920})
                page.set_default_timeout(10000)
                verify(page,f"http://127.0.0.1:{server.server_port}/springclock/",screenshots)
                browser.close()
        finally:
            server.shutdown()
    print("Passed regional comparison, calendar, guessing game, CSV export, link reload and phone checks")


if __name__=="__main__":
    main()
