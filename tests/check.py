from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as w:
 b=w.chromium.launch(channel='msedge')
 p=b.new_page(viewport=dict(width=1200,height=900),has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(5000)
 p.goto(sys.argv[1] if len(sys.argv)>1 else (root/'docs/index.html').as_uri())
 if '--assets' in sys.argv:
  p.screenshot(path=str(root/'docs/share.png'),clip=dict(x=0,y=74,width=1200,height=630))
 for width in [320,390,768,781,1200]:
  p.set_viewport_size(dict(width=width,height=860))
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  if '--assets' in sys.argv and width==390:p.screenshot(path=str(root.parent/'ops/cuephone.png'))
 p.tap('#tap')
 p.wait_for_function("round && ctx.state==='running'")
 assert p.evaluate('round.target-round.start')==6000
 p.wait_for_function("document.querySelector('#status').innerText==='COUNTING'")
 p.wait_for_function("round && performance.now() >= round.target-30")
 p.keyboard.press("Space")
 assert 'On time' in p.inner_text('#cue')
 p.reload()
 assert '1' in p.inner_text('#best')
 p.uncheck('#sound')
 p.click('#sizes button:last-child')
 p.click('#tap')
 assert p.evaluate('round.target-round.start')==18000
 p.keyboard.press('Escape')
 assert p.is_enabled('#tempo')
 for delta,title in [(-301,'Early'),(320,'Late'),(600,'Missed')]:
  p.click('#tap')
  p.evaluate("d=>{round.start=performance.now()-20000;round.target=performance.now()-d;if(d<500)play()}",delta)
  p.wait_for_function("t=>document.querySelector('#cue').innerText===t",arg=title)
 assert not errors,errors
 print('PASS count-in, 2 and 8 bars, early/late/missed, cancel, streak, widths')
 b.close()

