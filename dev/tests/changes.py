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
        for scheme in ['dark']:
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
            await ev("""const SD=await import('/js/seed.js'); await SD.applyChanges([
              {id:'t1',type:'addHabit',habit:{id:'habit_stretch-am',name:'Morning stretch',kind:'count',target:2,icon:'heart',color:'#34C759'}},
              {id:'t2',type:'editExercise',exerciseId:'ex_dips',set:{name:'Weighted Dips'}},
              {id:'t3',type:'addExercise',exercise:{id:'ex_cable-crunch',name:'Cable Crunch',kind:'weight',group:'push'},toDays:'Push Day'},
              {id:'t4',type:'stopHabit',habitId:'habit_clean-room'},
              {id:'t5',type:'removeExercise',exerciseId:'ex_flys',fromDays:'Push Day'},
              {id:'t6',type:'bogus'}]); return 1""")
            await ev("""await store.put('habit',{name:'Misc (no nicotine)',kind:'single',target:1,category:'misc'},{id:'habit_misc-no-nicotine'});
              await store.put('habitlog',{habitId:'habit_misc-no-nicotine',count:1},{id:'hl:habit_misc-no-nicotine:'+day.today(),date:day.today()});
              const SD=await import('/js/seed.js'); await SD.applyChanges([{id:'t7',type:'deleteHabit',habitId:'habit_misc-no-nicotine'}]); return 1""")
            print('deleted habit + history:', await ev("return [!store.get('habit_misc-no-nicotine'), store.all('habitlog').filter(r=>r.data.habitId==='habit_misc-no-nicotine').length]"))
            print('shipped removals applied:', await ev("const a=store.setting('changesApplied'); return ['2026-12-25-remove-misc-nicotine','2026-12-25-remove-misc-weed'].every(x=>a.includes(x))"), '| misc habits:', await ev("return D.miscHabits().map(h=>h.data.name)"))
            print('habit:', await ev("const h=store.data('habit_stretch-am'); return [h.name,h.kind,h.target,h.startOn===day.today()]"))
            print('dips:', await ev("return store.data('ex_dips').name"))
            print('push day:', await ev("const s=store.setting('schedule'); return [s[0].exercises.includes('ex_cable-crunch'), s[0].exercises.includes('ex_flys'), s[3].exercises.includes('ex_cable-crunch')]"))
            print('stopped:', await ev("const h=store.data('habit_clean-room'); return [h.endedOn, h.archived]"))
            print('applied:', await ev("return store.setting('changesApplied')"))
            n1 = await ev("return store.all('habit').length")
            await ev("const SD=await import('/js/seed.js'); await SD.applyChanges([{id:'t1',type:'addHabit',habit:{id:'habit_stretch-am2',name:'X'}}]); return 1")
            print('idempotent:', n1 == await ev("return store.all('habit').length"))
            await page.reload(); await page.wait_for_timeout(1200)
            print('today shows new habit:', await page.locator('.hrow', has_text='Morning stretch').count() > 0, '| clean room gone:', await page.locator('.hrow', has_text='Clean room').count() == 0)
            await ctx.close()
        print('errors:', [e for e in errs if 'Unknown change type' not in e] or 'none')
        await b.close()
asyncio.run(main())
