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
            if scheme=='dark':
                print('habits:', await ev("return ['habit_skin-care','habit_vitamins'].map(id=>{const h=store.data(id); return h&&[h.name,h.kind,h.target,h.supplements||false,h.icon]})"))
                # sample stack (test only, not shipped)
                print('creatine:', await ev("const h=store.data('habit_creatine'); return h&&[h.name,h.kind,h.icon]"))
                t=day_q="const t=day.today(); const d=D.dayTotals(t); return [d.vitaminD||0,d.magnesium||0,d.zinc||0,d.vitaminC||0,d.calories||0,d.folate||0, D.nutrientDays('vitaminD',t,t).length]"
                print('before tick:', await ev(day_q))
                row=page.locator('.hrow', has_text='Vitamins')
                print('vitamins hint:', await row.locator('.hsub').inner_text())
                await row.get_by_role('button').click(); await page.wait_for_timeout(400)
                print('after tick:', await ev(day_q), '| top D source:', await ev("const t=day.today(); return D.topSources('vitaminD',t,t)"))
                print('daily row:', await ev("const s=D.dailySummary(day.today()); return [s.supplementsTaken,s.supplements]"))
                await row.get_by_role('button').click(); await page.wait_for_timeout(400)
                print('after untick:', await ev(day_q))
                sk=page.locator('.hrow', has_text='Skin care')
                await sk.get_by_role('button', name='Add one to Skin care').click(); await page.wait_for_timeout(300)
                print('skin after 1:', await sk.locator('.hsub').inner_text())
                await sk.get_by_role('button', name='Add one to Skin care').click(); await page.wait_for_timeout(300)
                print('skin after 2:', await sk.locator('.hsub').inner_text(), '| log book:', await ev("return D.dayEvents(day.today()).filter(e=>e.kind==='habit').map(e=>e.title+': '+e.detail)"))
            await page.locator('.hrow', has_text='Vitamins').scroll_into_view_if_needed()
            await page.screenshot(path=os.environ.get('SHOTS','/tmp/lifelog-shots/')+f'v344_{scheme}.png')
            await ctx.close()
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
