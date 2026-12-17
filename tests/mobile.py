from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else (Path(__file__).resolve().parents[1]/"docs/index.html").as_uri()
with sync_playwright() as w:
    b=w.chromium.launch(channel="msedge",args=["--autoplay-policy=user-gesture-required"])
    p=b.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True)
    p.set_default_timeout(5000)
    p.goto(url)
    d=p.context.new_cdp_session(p)
    r=p.locator("#tap").bounding_box()
    def touch(kind,offset=0):
        d.send("Input.dispatchTouchEvent",dict(type=kind,touchPoints=[dict(x=r["x"]+30,y=r["y"]+20+offset)] if kind in ("touchStart","touchMove") else []))
    touch("touchStart")
    touch("touchMove",-100)
    touch("touchEnd")
    p.wait_for_timeout(400)
    assert p.is_disabled("#stop") and p.is_enabled("#tap"), "Scrolling started the game"
    p.tap("#tap")
    p.wait_for_function("round && ctx.state==='running'")
    p.wait_for_function("document.querySelector('#status').innerText==='COUNTING'")
    p.tap("#tap")
    assert p.inner_text("#cue")=="Early"
    assert p.is_disabled("#stop"), "Scoring restarted the game"
    p.tap("#tap")
    p.wait_for_function("round!==null")
    p.click("#stop")
    p.add_init_script("AudioContext.prototype.resume = () => new Promise(() => {})")
    p.reload()
    p.tap("#tap")
    p.wait_for_function("document.querySelector('#status').innerText==='VISUAL MODE'")
    p.tap("#tap")
    p.wait_for_function("round && !round.bus")
    print("PASS scroll, touch activation, one tap per result and audio fallback")
    b.close()
