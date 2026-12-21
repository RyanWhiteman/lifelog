from satclock import SAT
import asyncio
from playwright.async_api import async_playwright
import os; S=os.environ.get('SHOTS','/tmp/lifelog-shots/'); os.makedirs(S, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':402,'height':874}, device_scale_factor=2)
        page=await ctx.new_page(); errs=[]
        await page.add_init_script(SAT)
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        import random
        await page.add_init_script("localStorage.setItem('lifelog.server', 'http://localhost:8766/')")
        await page.goto('http://localhost:8765/'); await page.wait_for_timeout(800)
        await page.get_by_role('tab', name='Create account').click()
        u='t'+str(random.randint(10000,99999))
        await page.get_by_label('Username').fill(u)
        await page.get_by_label('Password', exact=True).fill('testpass1')
        await page.get_by_label('Password again').fill('testpass1')
        await page.get_by_label('Invite code').fill('climb-2026')
        await page.locator('form').get_by_role('button', name='Create account').click(); await page.wait_for_timeout(1500)
        await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(800)

        await page.locator('.tabbar').get_by_role('button', name='Edit').click(); await page.wait_for_timeout(300)
        await page.get_by_role('button', name='+ Add habit').click()
        await page.get_by_placeholder('e.g. Stretch 10 min').fill('Read 20 pages')
        await page.get_by_role('button', name='Count', exact=True).click()
        await page.screenshot(path=S+'e1-habit.png', full_page=True)
        await page.get_by_role('button', name='Save habit').click(); await page.wait_for_timeout(300)
        n = await page.evaluate("async()=>{const s=await import('/js/core/store.js'); const h=s.all('habit').find(x=>x.data.name==='Read 20 pages'); return h && h.data.icon}")
        print('new habit icon:', n)
        await page.locator('.group-row', has_text='Tue').click(); await page.wait_for_timeout(300)
        await page.screenshot(path=S+'e2-schedule.png', full_page=True)
        await page.locator('.back-btn').click()
        await page.get_by_role('button', name='Foods & presets').click(); await page.wait_for_timeout(200)
        await page.get_by_role('button', name='+ New').click(); await page.wait_for_timeout(200)
        await page.screenshot(path=S+'e3-food.png', full_page=True)
        # workout progress
        await page.evaluate("""async()=>{const store=await import('/js/core/store.js'); const day=await import('/js/core/day.js'); const t=day.today();
          const id='ex_weighted-pull-ups'; for(let i=1;i<=12;i++){const d=day.addDays(t,-i*4); await store.put('weight',{lb:184-i*0.2},{id:'w:'+d,date:d}); for(let s=0;s<4;s++) await store.put('set',{exerciseId:id,idx:s,weight:45-i*1.25,reps:5,done:true},{id:`set:${d}:${id}:${s}`,date:d});}}""")
        await page.locator('.tabbar').get_by_role('button', name='Workout').click(); await page.wait_for_timeout(300)
        await page.locator('.act-head').filter(has_text='Weighted Pull Ups').click(); await page.wait_for_timeout(300)
        await page.get_by_role('tab', name='Progress').click(); await page.wait_for_timeout(300)
        el = page.locator('section.card.act.open')
        await el.screenshot(path=S+'e4-progress.png')
        await page.locator('.tabbar').get_by_role('button', name='Today').click(); await page.wait_for_timeout(300)
        await page.screenshot(path=S+'e5-today.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
