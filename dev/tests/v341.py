import os
from sunclock import SUN
import asyncio, random
from playwright.async_api import async_playwright
EV="async()=>{const store=await import('/js/core/store.js'); const day=await import('/js/core/day.js'); const D=await import('/js/domain.js'); %s }"
async def main():
    errs=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':402,'height':874})
        page=await ctx.new_page(); await page.add_init_script(SUN)
        page.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: page.evaluate(EV % js)
        await page.add_init_script("localStorage.setItem('lifelog.server', 'http://localhost:8766/')")
        await page.goto('http://localhost:8765/'); await page.wait_for_timeout(900)
        await page.get_by_role('tab', name='Create account').click()
        await page.get_by_label('Username').fill('t'+str(random.randint(10000,99999)))
        await page.get_by_label('Password', exact=True).fill('testpass1'); await page.get_by_label('Password again').fill('testpass1')
        await page.get_by_label('Invite code').fill('climb-2026')
        await page.locator('form').get_by_role('button', name='Create account').click(); await page.wait_for_timeout(1500)
        await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(1200)
        await ev("""await store.setSetting('cleared20261220', false); await store.setSetting('startDate','2026-12-18');
          for (const d of ['2026-12-18','2026-12-19']) { await store.put('session',{startedAt:1,finishedAt:2,durationMs:1},{id:'ses:'+d,date:d}); await store.put('set',{exerciseId:'ex_rows',idx:0,weight:100,reps:8,done:true},{id:'set:'+d+':ex_rows:0',date:d}); await store.put('habitlog',{habitId:'habit_teeth',count:1},{id:'hl:habit_teeth:'+d,date:d}); }
          await store.put('session',{startedAt:5},{id:'ses:2026-12-20',date:'2026-12-20'});
          await store.put('set',{exerciseId:'ex_flys',idx:0,weight:30,reps:12,done:true},{id:'set:2026-12-20:ex_flys:0',date:'2026-12-20'});
          await store.put('foodlog',{name:'today food',n:{calories:400,protein:30}},{date:'2026-12-20'});""")
        await page.reload(); await page.wait_for_timeout(1600)
        print('left before Dec 20:', await ev("return store.everything().filter(r=>r.date && r.date<'2026-12-20' && r.type!=='setting').map(r=>r.type)"))
        print('today kept:', await ev("return store.everything().filter(r=>r.date==='2026-12-20').map(r=>r.type).sort()"))
        print('yesterday habits counted:', await ev("return D.habitsFor('2026-12-19').length"), '| startDate', await ev("return store.setting('startDate')"))
        # runs only once: data added later for Dec 19 survives a reload
        await ev("await store.put('weight',{lb:170},{id:'w:2026-12-19',date:'2026-12-19'})"); await page.reload(); await page.wait_for_timeout(1400)
        print('second start leaves new data:', await ev("return Boolean(store.data('w:2026-12-19'))"))
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
