"""Run with python tests/academy.py, Playwright and Chromium. No network or account needed."""
import json
from pathlib import Path
from shutil import which
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / 'v2'
ORIGIN = 'https://academy.test/'
KEY = 'real-account-v2-state'


def local_files(route):
    """Serve the local game in memory. Never fetch requests from other origins."""
    url = route.request.url
    path = ROOT / urlsplit(url).path.lstrip('/')
    if url.startswith(ORIGIN) and path.resolve().is_relative_to(ROOT) and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()


def run(page):
    errors = []
    page.set_default_timeout(4000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route("**/*", local_files)
    page.goto(ORIGIN + 'index.html#academy')

    def button(name, key=''):
        return page.locator(f'[data-act="academy:{name}"][data-id="{key}"]').first

    def click(name, key=''):
        button(name, key).click()
        assert page.evaluate('RA.validate(RA.s)')

    def choose(name, value):
        page.locator('#ac-' + name).select_option(value)

    def saved():
        state = page.evaluate('key => JSON.parse(localStorage.getItem(key))', KEY)
        assert page.evaluate('s => RA.validate(s)', state)
        return state

    def stats():
        return page.evaluate('RA.modules.academy.today(RA.s)')

    # Save a bookmark before the first answer, then exercise it after a real page reload.
    assert page.evaluate('document.styleSheets.length > 0')
    for width, height in ((320, 568), (820, 1180), (390, 844)):
        page.set_viewport_size({'width': width, 'height': height})
        assert page.evaluate('''() => {
            const bounds = document.querySelector('.ac-wrap').getBoundingClientRect();
            return bounds.left >= 0 && bounds.right <= innerWidth &&
            [...document.querySelectorAll('.ac-wrap button')].every(b =>
              b.getBoundingClientRect().height >= 44 && b.scrollWidth <= b.clientWidth + 1);
        }''')
    before = saved()
    choose('topic', '計画')
    choose('count', '1')
    click('begin')
    click('star')
    q = page.locator('.ac-question').inner_text()
    assert next(iter(saved()['academy']['index'].values()))['star']
    click('answer', 0)
    click('next')
    after = saved()
    assert (after['xp'], after['items']['ore']) == (before['xp']+5, before['items']['ore']+1)
    page.reload()
    choose('filter', 'star')
    click('begin')
    assert page.locator('.ac-question').inner_text() == q
    click('answer', 1)
    click('next')
    click('exit')
    assert stats()['attempts'] == 2 and stats()['unique'] == 1
    assert saved()['xp'] == after['xp'] and saved()['items'] == after['items']
    click('tab', 'report')
    click('tab', 'past')
    assert button('begin').is_disabled()
    # Synthetic data only. No real exam or signed PDF URL is used.
    page.evaluate("""() => {
      window.requests=[];
      Object.assign(RA.modules.cloud, {
        loggedIn:()=>true, url:()=>'https://storage.test', uid:()=>'test',
        request:async (path,opts)=>{
          requests.push([path,opts.body]);
          const reply=data=>new Response(JSON.stringify(data));
          if(path==='/storage/v1/object/authenticated/ra-exams/exam-db.json')
            return reply({questions:[
              {year:'R5',subject:'学科Ⅰ',no:2,text:'ungraded',answers:[]},
              {year:'R5',subject:'学科Ⅰ',no:1,text:'secret<span>',answers:[2,3],pdf:'test.pdf',page:3},
              {year:'R6',subject:'学科Ⅰ',no:1,text:'other year',answers:[4]}
            ]});
          if(path==='/storage/v1/object/sign/ra-exams/test.pdf')
            return reply({signedURL:'/object/sign/ra-exams/test.pdf?token=fake'});
          if(path==='/functions/v1/ra-tutor')return reply({answer:'mock-response'});
          throw Error('Unexpected path');
        }
      });
      RA.refresh();
    }""")
    choose('year', 'R5')
    choose('filter', 'mock')
    choose('count', '5')
    click('begin')
    assert page.locator('.ac-question').inner_text() == 'secret<span>'
    assert not page.locator('.ac-question span').count()
    click('pdf')
    assert page.locator('#ac-signed').get_attribute('href') == (
        'https://storage.test/storage/v1/object/sign/ra-exams/test.pdf?token=fake#page=3')
    assert json.loads(page.evaluate('requests[1][1]')) == {'expiresIn': 300}
    click('answer', 2)
    assert page.locator('.ac-question').inner_text() == 'ungraded'
    click('answer', 4)
    assert '1 / 1' in page.locator('.ac-num').inner_text()
    assert stats()['attempts'] == 3 and stats()['unique'] == 2
    click('review', 0)
    assert '正答 2 / 3' in page.locator('.ac-note').inner_text()
    button('back').click()
    click('exit')
    click('tab', 'ai')
    page.locator('#ac-message').fill('mock-prompt')
    click('ask')
    assert page.evaluate('requests.length') == 2  # No paid action before approval.
    page.locator('[data-act="confirm"]').click()
    page.get_by_text('mock-response', exact=True).wait_for()
    state = saved()
    assert state['academy']['ai']['count'] == 1
    assert not any(key in json.dumps(state) for key in ('secret', 'token=', 'mock-prompt', 'mock-response'))
    page.evaluate('() => {RA.modules.academy.logout(); RA.refresh()}')
    assert 'mock-response' not in page.locator('body').inner_text()
    click('tab', 'ai')
    assert 'mock-response' not in page.locator('body').inner_text()
    page.evaluate('RA.modules.cloud.request = async () => new Response(null, {status: 429})')
    click('generate')
    page.locator('[data-act="confirm"]').click()
    assert '利用回数の上限' in page.locator('.ac-wrap [role="alert"]').inner_text()
    page.locator('.ac-wrap [role="alert"] button').click()
    assert button('begin').is_enabled()
    assert not errors, errors
    print('Academy OK: persistence, rewards, bookmarks, grading, private links, AI consent and logout.')


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=which('chromium'))
        try:
            run(browser.new_page(viewport={'width': 390, 'height': 844}, service_workers='block'))
        finally:
            browser.close()
