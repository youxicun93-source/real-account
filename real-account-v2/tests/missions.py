"""Run against a local v2/ server with Python Playwright and Chromium.

python -m http.server 3000 -d v2
python tests/missions.py [http://127.0.0.1:3000/]
"""
from datetime import datetime, timedelta
from shutil import which
from sys import argv
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

URL = argv[1] if len(argv) > 1 else 'http://127.0.0.1:3000/'
assert urlparse(URL).hostname in ('localhost', '127.0.0.1', '::1')
START = datetime.fromisoformat('2026-03-05T18:30:00+09:00')


def check(page):
    def read(expression):
        return page.evaluate(expression)

    def action(cmd, ident=None, root=''):
        target = f'{root} [data-act="{cmd}"]'
        if ident is not None:
            target += f'[data-id="{ident}"]'
        return page.locator(target.strip()).first

    def click(cmd, ident=None, root=''):
        action(cmd, ident, root).click()

    def mission(cmd, ident=None):
        click('missions:' + cmd, ident)

    def go(where, root='#page'):
        click('go', where, root)
        assert read('RA.route') == where

    def manual(end, minutes=600, duplicate=False):
        mission('manual')
        page.select_option('#ms-entry', 'plan')
        page.fill('#ms-end', end.isoformat(timespec='minutes')[:16])
        page.fill('#ms-man', str(minutes))
        mission('preview')
        if duplicate:
            assert '重複' in page.inner_text('#notice')
            click('close')
        else:
            click('confirm')
            assert read('RA.validate(RA.s)')

    def widths(name):
        for w, h in ((320, 640), (820, 1180), (390, 844)):
            page.set_viewport_size({'width': w, 'height': h})
            actual = read('document.documentElement.scrollWidth')
            assert actual <= w, (name, w, actual)

    page.clock.set_fixed_time(START)
    page.set_default_timeout(3500)
    page.goto(URL)
    assert read("[...document.styleSheets].some(s=>s.href?.endsWith('/style.css'))")
    assert read('RA.validate(RA.s) && RA.s.xp===0')
    go('timer')
    manual(START)
    assert read('RA.s.xp===210 && RA.s.ap===181 && RA.s.items.ore===86')
    manual(START, duplicate=True)
    assert read('RA.s.growth.fields[0].minutes===600 && RA.s.xp===210')
    widths('timer')
    go('allies')
    click('growth:field', 'plan')
    click('growth:place', 'main:plan')
    assert read("RA.s.growth.main.join('')==='plan'")
    click('growth:field', 'plan')
    click('growth:train', 'plan')
    assert page.input_value('#ms-field') == 'plan'
    for ago in range(1, 5):
        manual(START - timedelta(days=ago))
    assert read('RA.s.growth.fields[0].minutes===3000 && RA.s.growth.jxp[0]===300')
    go('allies')
    assert '完全解放' in page.inner_text('.gr-person[data-id="plan"]')
    click('growth:field', 'sport')
    assert not action('growth:place', 'main:sport').count()
    click('growth:train', 'sport')
    assert page.input_value('#ms-field') == 'sport'
    mission('chooseDuration', 5)
    mission('start')
    page.reload()
    assert read('RA.modules.missions.running(RA.s)')
    page.clock.set_fixed_time(START + timedelta(minutes=5))
    mission('finish')
    assert read('!RA.s.missions.timer && RA.s.growth.fields[4].minutes===5')
    assert read('RA.s.xp===1051 && RA.modules.missions.today(RA.s).minutes===605')
    print('Manual time, overlap rejection, 10h/50h unlock, reload during timer and cumulative rewards passed.')

    go('missions', '#dock')
    widths('daily')
    mission('done', 'focus')
    mission('add')
    page.fill('#ms-name', '設計 <図> & スケッチ')
    page.select_option('#ms-repeat', 'all')
    mission('new')
    custom = read('RA.s.missions.custom[0].id')
    assert '設計 <図> & スケッチ' in page.inner_text('#page')
    mission('done', custom)
    mission('short')
    mission('quick', '0')
    mission('done', 'q2026-03-050')
    mission('journal')
    page.fill('#ms-journal', '図面の納まりを確認。')
    page.fill('#ms-screen', '24')
    mission('saveJournal')
    mission('done', 'reflect')
    mission('daily')
    assert '+0 AP（上限）' in page.inner_text('#inside')
    mission('close')
    assert action('missions:daily').is_disabled()
    assert read('RA.s.gold===100 && RA.modules.missions.today(RA.s).done===4')
    mission('tab', 'week')
    widths('weekly')
    mission('period', 'week2026-03-02focus')
    assert action('missions:period', 'week2026-03-02focus').is_disabled()
    mission('tab', 'month')
    mission('period', 'month2026-03-01focus')
    mission('tab', 'goal')
    mission('goal')
    page.fill('#ms-goal', '二級建築士')
    page.fill('#ms-steps', '過去問\n模試')
    mission('saveGoal')
    for _ in range(2):
        mission('step')
        click('confirm')
    assert read('RA.modules.missions.counts(RA.s).goals===1')
    mission('tab', 'day')
    go('records')
    widths('calendar')
    assert '図面の納まりを確認。' in page.inner_text('#page')
    mission('date', '2026-03-04')
    mission('chart', 'month')
    assert page.locator('.ms-graph').count() == 1
    assert read('RA.modules.missions.today(RA.s).streak===5')
    print('Custom, spare-time, daily, weekly, monthly, goal, journal, calendar and graph passed.')

    page.clock.set_fixed_time(datetime.fromisoformat('2026-03-06T05:30:00+09:00'))
    page.reload()
    go('missions', '#dock')
    assert action('missions:done', custom).is_enabled()
    mission('rest')
    assert read('RA.modules.missions.today(RA.s).rest && RA.modules.missions.today(RA.s).streak===5')
    go('timer')
    manual(datetime.fromisoformat('2026-03-06T05:30:00+09:00'), 60)
    assert 'AP +0（上限）' in page.inner_text('#notice')
    assert read('RA.modules.missions.today(RA.s).minutes===30 && RA.s.ap===500')
    assert read("RA.s.missions.days['2026-03-05'].logs.at(-1).end===Date.parse('2026-03-06T05:00:00+09:00')")
    page.reload()
    assert read('RA.validate(RA.s) && RA.modules.missions.today(RA.s).minutes===30')
    print('JST rollover, AP cap, recurring mission, rest, split session and saved state passed.')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium'))
        # Clean, disposable profile. Never open a signed-in browser or touch a live save.
        page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True,
                                timezone_id='America/New_York', service_workers='block')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        try:
            check(page)
            assert not errors, errors
        except Exception:
            print('Page errors:', errors)
            print('Screen:', page.locator('body').inner_text()[-700:])
            raise
        finally:
            browser.close()
