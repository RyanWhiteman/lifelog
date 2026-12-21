from satclock import SAT
import asyncio, random, json, urllib.request
from playwright.async_api import async_playwright
import os; S=os.environ.get('SHOTS','/tmp/lifelog-shots/'); os.makedirs(S, exist_ok=True)
SRV='http://localhost:8766/'
EV="async()=>{const store=await import('/js/core/store.js'); const day=await import('/js/core/day.js'); const sync=await import('/js/core/sync.js'); const D=await import('/js/domain.js'); %s }"
async def main():
    errs=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':402,'height':874}, device_scale_factor=2, color_scheme='dark')
        page=await ctx.new_page(); await page.add_init_script(SAT)
        page.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
        page.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        ev=lambda js: page.evaluate(EV % js)
        tab=lambda n: page.locator('.tabbar').get_by_role('button', name=n).click()
        await page.add_init_script(f"localStorage.setItem('lifelog.server', '{SRV}')")
        await page.goto('http://localhost:8765/'); await page.wait_for_timeout(900)
        u='t'+str(random.randint(10000,99999))
        await page.get_by_role('tab', name='Create account').click()
        await page.get_by_label('Username').fill(u)
        await page.get_by_label('Password', exact=True).fill('testpass1'); await page.get_by_label('Password again').fill('testpass1')
        await page.get_by_label('Invite code').fill('climb-2026')
        await page.locator('form').get_by_role('button', name='Create account').click(); await page.wait_for_timeout(1500)
        await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(1200)
        # a day of entries
        await page.get_by_label('Quick add calories').fill('500'); await page.get_by_label('Quick add protein').fill('35')
        await page.get_by_role('button', name='Add calories and protein').click(); await page.wait_for_timeout(400)
        await page.get_by_label('Add one to Water (1 gallon+)').click(); await page.wait_for_timeout(200)
        await page.get_by_label('Add one to Water (1 gallon+)').click(); await page.wait_for_timeout(200)
        await page.get_by_label('Add one Beers').click(); await page.wait_for_timeout(200)
        await page.get_by_label('Add one Beers').click(); await page.wait_for_timeout(200)
        await page.get_by_label('One less Beers').click(); await page.wait_for_timeout(200)
        await page.get_by_role('button', name='Log steps').click(); await page.get_by_label('Step count').fill('8000'); await page.keyboard.press('Enter'); await page.wait_for_timeout(300)
        await tab('Workout'); await page.wait_for_timeout(400)
        await page.get_by_role('button', name='Start', exact=True).first.click(); await page.wait_for_timeout(200)
        await page.locator('.act-head').filter(has_text='Weighted Pull Ups').click(); await page.wait_for_timeout(300)
        await page.get_by_label('Set 1 weight', exact=True).fill('45'); await page.get_by_label('Set 1 weight', exact=True).press('Tab')
        await page.get_by_label('Set 1 reps', exact=True).fill('6'); await page.get_by_label('Set 1 reps', exact=True).press('Tab'); await page.wait_for_timeout(400)
        await tab('Today'); await page.wait_for_timeout(400)
        print('quick add stamps:', await ev("const l=store.all('foodlog')[0].data; return [l.loggedAt, typeof l.loggedAtMs, l.editedAt]"))
        print('tally:', await ev("const t=store.all('tally')[0].data; return [t.count, t.times.length, t.timesLocal]"))
        print('habitlog:', await ev("const t=store.all('habitlog')[0].data; return [t.count, t.timesLocal, t.loggedAt]"))
        print('set doneAt:', await ev("const s=store.all('set').find(s=>s.data.done).data; return [typeof s.doneAt, s.loggedAt]"))
        print('food/settings unstamped check:', await ev("return [store.get('setting:schedule')?.data.loggedAt ?? 'none', store.all('habit')[0].data.loggedAt ? 'habit stamped' : 'habit unstamped']"))
        # log book
        await page.get_by_role('button', name='Log book').click(); await page.wait_for_timeout(600)
        rows=[x.replace('\n',' | ') for x in await page.locator('.tl-row').all_inner_texts()]
        print('timeline:', rows)
        await page.screenshot(path=S+'lb1-all.png')
        await page.locator('.sheet').get_by_role('tab', name='Food · 1').click(); await page.wait_for_timeout(300)
        await page.locator('.sheet button.tl-time').first.click(); await page.wait_for_timeout(200)
        await page.get_by_label('Time eaten').fill('08:15'); await page.wait_for_timeout(500)
        print('after time change:', await ev("const l=store.all('foodlog')[0]; return [l.data.loggedAt, l.date]"))
        await page.screenshot(path=S+'lb2-food.png')
        await ev("await sync.syncNow();"); await page.wait_for_timeout(700)
        book=json.loads(urllib.request.urlopen(SRV+'dump').read())['LifeLog data - '+u]
        fh=book['foodlog']['header']; print('sheet foodlog cols:', [h for h in fh if 'logged' in h or 'edited' in h])
        th=book['tally']['header']; tr=dict(zip(th,book['tally']['all'][0])); print('sheet tally:', tr.get('count'), tr.get('timesLocal'), tr.get('loggedAt'))
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
