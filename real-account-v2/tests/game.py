"""Run against localhost:3000 serving v2/. Optional argument is the standalone HTML file."""
from datetime import datetime, timedelta
from pathlib import Path
from shutil import which
import json, os, sys
from playwright.sync_api import sync_playwright

BASE='http://127.0.0.1:3000/'
START=datetime.fromisoformat('2026-03-06T07:00:00+09:00')
KEY='real-account-v2-state'

def run(pg, target, offline=False):
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    pg.set_default_timeout(5000)
    pg.clock.set_fixed_time(START)
    pg.goto(target)
    ev=pg.evaluate
    def find(cmd, ident=None, root=''):
        tag=root+' [data-act="'+cmd+'"]'
        if ident is not None:
            tag+='[data-id="'+str(ident)+'"]'
        return pg.locator(tag.strip()).first
    def hit(*args):
        find(*args).click()
        assert not errors,errors
    def go(route):
        ev('r=>RA.go(r)',route)
        assert ev('RA.route')==route and not errors,errors
    def shot(name):
        if os.getenv('RA_SHOTS'):
            directory=Path(os.environ['RA_SHOTS'])
            directory.mkdir(exist_ok=True,parents=True)
            pg.wait_for_timeout(150)
            pg.screenshot(path=str(directory/(name+'.png')))
    assert ev('RA.validate(RA.s) && RA.s.ap===100 && RA.s.gold===0')
    if offline:
        pg.wait_for_function('navigator.serviceWorker.controller !== null',timeout=18000)
        files=ev('''async()=>{const k=(await caches.keys()).find(n=>n.startsWith("ra2-offline-"));
                    return (await(await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)}''')
        assert '/assets/sound/battle.mp3' in files and '/assets/hero9.png' in files
        assert not any('exam-db' in f or '.pdf' in f for f in files)
        pg.context.set_offline(True)
        pg.goto(BASE+'index.html')
        print('Offline assets',len(files),'reloaded')
    shot('01-capital')
    hit('menu')
    hit('sound',None,'#sheet')
    assert ev('RA.s.prefs.sound')
    hit('close')
    hit('gear:forge')
    hit('gear:detail','base0')
    hit('gear:upgrade','base0')
    assert ev('RA.s.gear.bag[0].lv===2 && RA.s.items.ore===2 && RA.s.gold===0')
    hit('close')
    hit('gear:filter')
    pg.select_option('#ga-filter [name=order]','lv')
    pg.fill('#ga-filter [name=q]','旅立ち')
    hit('gear:apply')
    assert pg.locator('.ga-row').count()==1
    hit('gear:clear')
    hit('gear:board',None,'#dock')
    shot('02-gear')
    hit('gear:copy')
    hit('gear:copyTo',1)
    hit('confirm')
    assert ev('RA.s.gear.active===1 && RA.s.gear.presets[1][0]==="base0"')
    hit('go','home','#dock')
    pg.locator('.pier').click()
    hit('town:send',0)
    hit('confirm')
    assert ev('RA.s.town.ship.id===0 && RA.s.ap===60')
    assert find('town:get').is_disabled()
    pg.reload()
    assert ev('RA.s.town.ship.id===0 && RA.s.ap===60')
    hit('go','battle','#dock')
    hit('battle:inspect',0)
    hit('battle:start',0)
    shot('03-battle')
    pg.locator('[data-act="battle:turn"][data-id$="_attack"]').click()
    pg.reload()
    assert ev('RA.s.ap===55 && RA.s.battle.current.turn===2')
    hit('battle:auto')
    pg.wait_for_function('RA.s.battle.result?.status==="win"',timeout=15000)
    assert ev('RA.s.gold===25 && RA.s.battle.total===1')
    hit('battle:list')
    hit('battle:inspect',0)
    ev('window.savedRandom=Math.random;Math.random=()=>0.0995')
    hit('battle:skip','0-5')
    ev('Math.random=window.savedRandom')
    uid=find('gear:reward').get_attribute('data-id')
    hit('gear:reward',uid)
    hit('gear:lock',uid)
    assert pg.evaluate('id=>RA.s.gear.bag.some(x=>x.id===id && x.lock)',uid)
    hit('close')
    assert ev('RA.s.ap===30 && RA.s.battle.total===6 && RA.s.gold===150 && RA.s.town.ship.id===0')
    hit('energy')
    hit('town:potion',None,'#sheet')
    assert ev('RA.s.ap===50 && RA.s.items.potion===0')
    print('Initial gear, sorting, preset, auto battle, reload, skip and potion OK')
    end=START
    sailed=0
    for i,hours,cost in [(0,5,40),(1,8,55),(1,8,55),(2,12,70),(3,24,80),(3,24,80),(0,5,40)]:
        go('port')
        if sailed:
            end+=timedelta(days=1)
            pg.clock.set_fixed_time(end)
            pg.reload()
            amount=ev('RA.s.ap')
            hit('town:send',i)
            hit('confirm')
            assert ev('RA.s.ap')==amount-cost
        end+=timedelta(hours=hours)
        pg.clock.set_fixed_time(end)
        pg.reload()
        assert find('town:get').is_enabled()
        hit('town:get')
        sailed+=cost
        assert ev('RA.s.town.ship===null') and ev('RA.s.gold')==150+sailed//2
        assert ev('RA.s.town.sailed')==sailed and not find('town:get').count()
        for k,d in [('wood',5),('stone',5),('iron',10),('crystal',20),('plan',400)]:
            assert ev('RA.s.items.'+k)==sailed//d+int(k=='plan')
    print('All four trip durations, fractional carry, repeat collection prevention and plans OK')
    go('town')
    ev('RA.change(s=>s.gold=0)')
    hit('town:build',3)
    hit('confirm')
    assert ev('RA.s.town.work.id===3 && RA.s.gold===0 && RA.s.items.plan===1')
    for n,stage in ((0,'基礎'),(2,'躯体'),(4,'外装'),(5,'竣工')):
        pg.clock.set_fixed_time(end+timedelta(minutes=n))
        pg.reload()
        assert stage in pg.locator('[data-work]').first.inner_text()
    go('home')
    assert pg.locator('.site').count()==1
    go('town')
    hit('town:finish')
    go('home')
    assert pg.locator('.pennant').count()==1
    go('town')
    assert ev('RA.s.town.work===null && RA.s.town.levels[3]===1 && RA.s.items.token===1')
    ev('RA.change(s=>{s.items.silver=3;s.items.book=5;s.items.limit=4;s.items.ore=40;s.growth.jxp[0]=s.growth.jxp[1]=800})')
    go('shop')
    hit('town:trade','silver')
    hit('confirm')
    assert ev('RA.s.items.token===4 && RA.s.items.silver===0')
    hit('gear:board',None,'#dock')
    hit('gear:slot',0)
    for _ in range(4):
        hit('gear:upgrade','base0')
    hit('gear:skill','base0:0')
    assert ev('RA.s.gear.bag[0].star===1 && RA.s.gear.bag[0].sl[0]===2 && RA.s.gold===0')
    hit('close')
    go('jobs')
    hit('growth:job',4)
    hit('growth:trial',4)
    pg.locator('[data-act="battle:turn"][data-id$="_guard"]').click()
    pg.locator('[data-act="battle:turn"][data-id$="_attack"]').click()
    assert ev('RA.s.growth.unlocked[4] && RA.s.battle.result.trial && RA.s.gold===0')
    hit('battle:jobs')
    hit('growth:job',4)
    hit('growth:switch',4)
    hit('growth:inherit')
    hit('growth:set',0)
    assert ev('RA.s.growth.job===4 && RA.s.growth.inherit===0')
    print('Construction at 0 G, trade, skill, uncap, job trial and inheritance OK')
    go('settings')
    pg.locator('input[data-volume="effects"]').fill('65')
    pg.locator('input[data-volume="effects"]').dispatch_event('change')
    with pg.expect_download() as dl:
        hit('cloud:export')
    content=dl.value.path().read_bytes()
    check=json.loads(content)
    assert check['version']==2 and check['growth']['job']==4 and check['prefs']['effects']==65
    assert not any(word in content for word in [b'access_token',b'refresh_token',b'password',b'https://'])
    hit('speed',3)
    assert ev('RA.s.prefs.speed===3')
    def upload(data):
        with pg.expect_file_chooser() as file:
            hit('cloud:import')
        file.value.set_files({'name':'example.json','mimeType':'application/json','buffer':data})
    upload(b'{"version":2}')
    pg.wait_for_function('document.querySelector("#notice").innerText.includes("V2")')
    assert ev('RA.s.prefs.speed===3')
    upload(content)
    hit('cloud:restore')
    assert ev('RA.s.prefs.speed===1 && RA.validate(RA.s)')
    hit('cloud:undo')
    hit('cloud:restore')
    assert ev('RA.s.prefs.speed===3')
    pg.reload()
    assert ev('RA.s.prefs.speed===3 && RA.s.growth.job===4')
    print('Backup download, invalid import rejection, restore and undo OK')
    go('home')
    ev('RA.change(s=>{s.ap=500;s.gold=1280942;s.xp=155500})')
    for width,height in [(320,568),(375,667),(390,844),(430,932),(768,1024),(1024,768),(1366,768)]:
        pg.set_viewport_size({'width':width,'height':height})
        for r in 'home missions timer gear growth jobs allies records town shop port settings academy battle'.split():
            go(r)
            actual=ev('document.documentElement.scrollWidth')
            assert actual<=width,(width,r,actual)
    pg.set_viewport_size({'width':390,'height':844})
    go('allies')
    pg.wait_for_function('[...document.images].every(i=>i.complete && i.naturalWidth)')
    assert ev('document.images.length===12')
    go('home')
    assert ev('RA.validate(RA.s)') and not errors,errors
    print('14 screen widths at 7 viewport sizes, all 12 portraits OK')
    if offline:
        ev('localStorage.setItem("real-account-v1", "test only");localStorage.setItem("real-account-v2-state","damaged")')
        pg.reload()
        assert pg.locator('#rescue').is_visible()
        assert ev('localStorage.getItem("real-account-v1")==="test only" && localStorage.getItem("real-account-v2-state")==="damaged"')
        pg.once('dialog',lambda d:d.accept())
        pg.locator('#recoverFile').set_input_files({'name':'example.json','mimeType':'application/json','buffer':content})
        pg.wait_for_selector('#dock button')
        assert ev('RA.validate(RA.s) && RA.s.growth.job===4')
        assert ev('Object.keys(localStorage).some(k=>k.includes(".recovery.")&&localStorage[k]==="damaged")')
        print('Damaged records retained and recovery from V2 backup OK')

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=which('chromium'))
        try:
            for source in [None,*[Path(arg).resolve() for arg in sys.argv[1:]]]:
                ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,timezone_id='UTC')
                page=ctx.new_page()
                target=BASE
                if source:
                    target='https://standalone.test/RealAccount.html'
                    def local(route):
                        if route.request.url==target:
                            route.fulfill(path=source,content_type='text/html; charset=utf-8')
                        else:
                            route.abort()
                    page.route('**/*', local)
                print('Testing',source or target)
                try:
                    run(page,target,target==BASE)
                except Exception:
                    print(page.locator('body').inner_text()[-450:])
                    raise
                finally:
                    ctx.close()
        finally:
            browser.close()
