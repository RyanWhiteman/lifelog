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
            await page.locator('.measures-toggle').scroll_into_view_if_needed()
            print(scheme, 'collapsed by default:', await page.locator('.measures-body').count()==0)
            if scheme=='dark':
                # a 3.6.0-style record with a single thigh gets copied into both on the next start
                await ev("await store.put('measure',{waist:32.5,armL:14.25,armR:14.5,neck:15,thigh:23},{id:'m:'+day.addDays(day.today(),-1),date:day.addDays(day.today(),-1)}); return 1")
                await page.reload(); await page.wait_for_timeout(1500)
                print('legacy copied:', await ev("const r=store.data('m:'+day.addDays(day.today(),-1)); return [r.thigh,r.thighL,r.thighR]"))
                mt=page.locator('.measures-toggle'); await mt.scroll_into_view_if_needed()
                print('toggle shows body fat:', await mt.inner_text())
                await mt.click(); await page.wait_for_timeout(300)
                print('bf card:', (await page.locator('.bf-card').inner_text()).replace('\n',' | '))
                await page.get_by_label('Waist in inches').fill('32')
                await page.get_by_label('Neck in inches').fill('15')
                await page.get_by_label('Left thigh in inches').fill('23')
                await page.get_by_label('Right thigh in inches').fill('23.25')
                await page.get_by_role('tab', name='Centimetres').click(); await page.wait_for_timeout(300)
                print('typed value converted to cm:', await page.get_by_label('Waist in centimetres').input_value())
                await page.get_by_label('Left arm in centimetres').fill('37')
                await page.get_by_role('button', name='Save').last.click(); await page.wait_for_timeout(500)
                print('stored inches:', await ev("const r=store.data('m:'+day.today()); return [r.waist,r.neck,r.armL,r.thighL,r.thighR]"))
                print('unit setting:', await ev("return store.setting('measureUnit')"))
                print('daily:', await ev("const s=D.dailySummary(day.today()); return [s.waistIn,s.thighLIn,s.thighRIn,s.thighIn,s.bodyFatPct,s.bodyFatNavy,s.bodyFatRFM,s.fatMassLb,s.leanMassLb]"))
                await ev("await store.put('weight',{lb:170.8},{id:'w:'+day.today(),date:day.today()}); return 1")
                print('with weight:', await ev("const b=D.bodyFat(day.today()); return [b.navy,b.army,b.rfm,b.pct,b.lo,b.hi,b.fatLb,b.leanLb]"))
                print('chest field:', await page.locator('.measures').count(), await ev("return D.MEASURES.map(m=>m.key).join(',')"))
                print('owner changes:', await ev("return [store.data('ex_rows').note, store.data('ex_face-pulls').note, store.data('ex_weighted-pull-ups').sets, store.setting('changesApplied').length]"))
                print('log book:', await ev("return D.dayEvents(day.today()).filter(e=>e.title==='Measurements').map(e=>e.detail)"))
                await mt.click(); await page.wait_for_timeout(300)
                print('cm display:', await page.get_by_label('Waist in centimetres').input_value(), '| toggle:', (await mt.inner_text()).replace('\n',' | '))
                await page.get_by_role('tab', name='Inches').click(); await page.wait_for_timeout(200)
                print('back to inches:', await page.get_by_label('Waist in inches').input_value())
            else:
                await page.locator('.measures-toggle').click(); await page.wait_for_timeout(300)
            await page.locator('.measures').scroll_into_view_if_needed()
            await page.screenshot(path=os.environ.get('SHOTS','/tmp/lifelog-shots/')+f'measures_{scheme}.png')
            await ctx.close()
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
