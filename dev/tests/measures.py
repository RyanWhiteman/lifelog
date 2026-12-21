import os
from sunclock import SUN
import asyncio, random
from playwright.async_api import async_playwright
SRV='http://localhost:8766/'
EV="async()=>{const store=await import('/js/core/store.js'); const day=await import('/js/core/day.js'); const D=await import('/js/domain.js'); const S=await import('/js/supplements.js'); %s }"
async def main():
    errs=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        for scheme in ['dark','light']:
            ctx=await b.new_context(viewport={'width':402,'height':874}, color_scheme=scheme)
            page=await ctx.new_page(); await page.add_init_script(SUN)
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.on('console', lambda m: m.type=='error' and errs.append(m.text))
            ev=lambda js: page.evaluate(EV % js)
            await page.add_init_script(f"localStorage.setItem('lifelog.server', '{SRV}')")
            await page.goto('http://localhost:8765/'); await page.wait_for_timeout(900)
            u='t'+str(random.randint(10000,99999))
            await page.get_by_role('tab', name='Create account').click()
            await page.get_by_label('Username').fill(u)
            await page.get_by_label('Password', exact=True).fill('testpass1'); await page.get_by_label('Password again').fill('testpass1')
            await page.get_by_label('Invite code').fill('climb-2026')
            await page.locator('form').get_by_role('button', name='Create account').click(); await page.wait_for_timeout(1500)
            await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(1500)
            mt=page.locator('.measures-toggle')
            await mt.scroll_into_view_if_needed()
            print(scheme, 'collapsed by default:', await page.locator('.measures-body').count()==0, '|', await mt.inner_text())
            await mt.click(); await page.wait_for_timeout(300)
            if scheme=='dark':
                await page.get_by_label('Waist in inches').fill('32.5')
                await page.get_by_label('Left arm in inches').fill('14.25')
                await page.get_by_label('Right arm in inches').fill('14.5')
                await page.get_by_label('Neck in inches').fill('15')
                await page.get_by_label('Thigh (quads) in inches').fill('23')
                await page.get_by_role('button', name='Save').last.click(); await page.wait_for_timeout(500)
                print('record:', await ev("return store.data('m:'+day.today())"))
                print('daily:', await ev("const s=D.dailySummary(day.today()); return [s.waistIn,s.armLIn,s.armRIn,s.neckIn,s.thighIn]"))
                print('log book:', await ev("return D.dayEvents(day.today()).filter(e=>e.title==='Measurements').map(e=>e.detail)"))
                print('toggle after save:', await mt.inner_text())
                await mt.click(); await page.wait_for_timeout(300)
                await page.get_by_label('Waist in inches').fill('abc')
                await page.get_by_role('button', name='Save').last.click(); await page.wait_for_timeout(400)
                print('bad input kept record:', (await ev("return store.data('m:'+day.today()).waist")) == 32.5)
                await page.get_by_label('Waist in inches').fill('32')
            await page.locator('.measures').scroll_into_view_if_needed()
            await page.screenshot(path=os.environ.get('SHOTS','/tmp/lifelog-shots/')+f'measures_{scheme}.png')
            await ctx.close()
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
