from sunclock import SUN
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
        page=await ctx.new_page(); await page.add_init_script(SUN)
        page.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
        page.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        ev=lambda js: page.evaluate(EV % js)
        tab=lambda n: page.locator('.tabbar').get_by_role('button', name=n).click()
        await page.add_init_script(f"localStorage.setItem('lifelog.server', '{SRV}')")
        await page.goto('http://localhost:8765/'); await page.wait_for_timeout(900)
        print('viewport:', await page.evaluate("document.querySelector('meta[name=viewport]').content"))
        u='t'+str(random.randint(10000,99999))
        await page.get_by_role('tab', name='Create account').click()
        await page.get_by_label('Username').fill(u)
        await page.get_by_label('Password', exact=True).fill('testpass1'); await page.get_by_label('Password again').fill('testpass1')
        await page.get_by_label('Invite code').fill('climb-2026')
        await page.locator('form').get_by_role('button', name='Create account').click(); await page.wait_for_timeout(1500)
        await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(1300)

        # --- simulate Ryan's existing account: old counters + yesterday's data, flags unset
        await ev("""const y=day.addDays(day.today(),-1);
          await store.put('counter',{name:'Cigarettes',icon:'cigarette',order:0},{id:'counter_cigarettes'});
          await store.put('counter',{name:'Drinks',icon:'drink',order:1},{id:'counter_drinks'});
          await store.put('tally',{counterId:'counter_drinks',count:3},{id:D.tallyId('counter_drinks',y),date:y});
          for (const id of ['counter_beers','counter_liquor']) await store.remove(id);
          await store.setSetting('tallies34', false); await store.setSetting('misc34', false);
          for (const id of ['habit_misc-no-nicotine','habit_misc-no-weed-before-9']) await store.remove(id);
          await store.put('habit',{category:null},{id:'habit_finger-training'});
          const s=store.setting('schedule'); s[0]={...s[0],run:true}; await store.setSetting('schedule',s);
          await store.put('foodlog',{name:'old',n:{calories:500,protein:20}},{date:y});
          await store.put('habitlog',{habitId:'habit_clean-room',count:1},{id:'hl:habit_clean-room:'+y,date:y});
          await store.put('weight',{lb:165},{id:'w:'+y,date:y});""")
        await page.reload(); await page.wait_for_timeout(1600)
        print('counters:', await ev("return store.all('counter').map(c=>c.data.name+'/'+(c.data.group||''))"), '| old drinks tallies left:', await ev("return store.all('tally').filter(t=>t.data.counterId==='counter_drinks').length"))
        print('run in plan anywhere:', await ev("return Object.values(store.setting('schedule')).some(p=>p.run)"))
        print('routines:', await ev("return store.all('routine').map(r=>r.data.name+' since '+r.data.startedOn)"), await ev("return [store.setting('activeRoutine'), store.setting('activeFingerRoutine')]"))
        print('misc:', await ev("return D.miscHabits().map(h=>h.data.name+' start='+(h.data.startOn||'-'))"))
        print('pushdown variants:', await ev("return store.data('ex_tricep-pushdowns').variants"), '| profile:', await ev("return store.setting('profile')"))

        # --- tallies on Today
        await page.get_by_label('Add one Beers').click(); await page.wait_for_timeout(150)
        await page.get_by_label('Add one Beers').click(); await page.wait_for_timeout(150)
        await page.get_by_label('Add one Liquor').click(); await page.wait_for_timeout(300)
        print('tally rows:', [x.replace('\n',' | ') for x in await page.locator('.tally-row').all_inner_texts()])
        # misc ticks
        await page.get_by_label('Tick Misc (no nicotine)').click(); await page.wait_for_timeout(300)
        # weight today for targets
        await page.get_by_role('button', name='Log', exact=True).last.click(); await page.wait_for_timeout(200)
        await page.get_by_label('Weight in pounds').fill('165'); await page.keyboard.press('Enter'); await page.wait_for_timeout(300)
        await page.screenshot(path=S+'k1-today.png', full_page=True)

        # --- workout: push day, pushdowns with variant, stretch timer, run typed, finish stops timers
        await tab('Workout'); await page.wait_for_timeout(500)
        print('hero head:', await page.locator('.hero .hc-head').inner_text())
        print('run/stretch buttons:', await page.get_by_role('button', name='Run', exact=True).count(), await page.get_by_role('button', name='Stretch', exact=True).count())
        await page.get_by_role('button', name='Start', exact=True).first.click(); await page.wait_for_timeout(200)
        await page.locator('.act-head').filter(has_text='Tricep Pushdowns').click(); await page.wait_for_timeout(300)
        await page.get_by_role('tab', name='Straight bar').click(); await page.wait_for_timeout(200)
        await page.get_by_label('Set 1 weight', exact=True).fill('50'); await page.get_by_label('Set 1 weight', exact=True).press('Tab')
        await page.get_by_label('Set 1 reps', exact=True).fill('12'); await page.get_by_label('Set 1 reps', exact=True).press('Tab'); await page.wait_for_timeout(400)
        print('set:', await ev("const s=store.all('set').find(s=>s.data.exerciseId==='ex_tricep-pushdowns').data; return [s.variant, s.routine, s.done]"))
        print('rest running:', await page.evaluate("Boolean(localStorage.getItem('lifelog.rest'))"))
        await page.screenshot(path=S+'k2-pushdown.png')
        await page.get_by_role('button', name='Run', exact=True).click(); await page.wait_for_timeout(300)
        await page.get_by_label('Run time').fill('32:30'); await page.get_by_label('Run time').press('Tab')
        await page.get_by_label('Run distance').fill('3.1'); await page.get_by_label('Run distance').press('Tab')
        await page.get_by_label('Run incline').fill('2'); await page.get_by_label('Run incline').press('Tab'); await page.wait_for_timeout(300)
        print('run:', await ev("const r=store.data('run:'+day.today()); return [r.durationSec,r.distance,r.incline]"))
        await page.get_by_role('button', name='Stretch', exact=True).click(); await page.wait_for_timeout(300)
        await page.locator('section.card.act').filter(has_text='Stretch').get_by_role('button', name='Start', exact=True).click(); await page.wait_for_timeout(1500)
        await page.get_by_label('Stretch notes').fill('hips and hamstrings'); await page.get_by_label('Stretch notes').press('Tab'); await page.wait_for_timeout(200)
        await page.evaluate('window.scrollTo(0,0)'); await page.wait_for_timeout(200)
        await page.get_by_role('button', name='Finish').click(); await page.wait_for_timeout(600)
        print('after finish: rest', await page.evaluate("localStorage.getItem('lifelog.rest')"), '| stretch', await ev("const s=store.data('stretch:'+day.today()); return [Boolean(s.startedAt), Math.round(s.durationMs/1000)>0, s.notes]"))
        await page.screenshot(path=S+'k3-workout.png', full_page=True)

        # --- stop a habit: gone today, still there yesterday
        await tab('Edit'); await page.wait_for_timeout(400)
        await page.locator('.group-row, button').filter(has_text='Clean room').first.click(); await page.wait_for_timeout(400)
        await page.get_by_role('button', name='Stop this habit').click(); await page.wait_for_timeout(500)
        print('clean room today/yesterday:', await ev("const h=store.get('habit_clean-room'); return [D.habitActiveOn(h,day.today()), D.habitActiveOn(h,day.addDays(day.today(),-1))]"))
        # routines in Edit
        await page.locator('.group-row').filter(has_text='PPL Routine A').click(); await page.wait_for_timeout(500)
        await page.screenshot(path=S+'k4-routine.png', full_page=True)
        await page.locator('.back-btn').click(); await page.wait_for_timeout(400)

        # --- stats: 1W default, drinks, misc, nutrition targets
        await tab('Stats'); await page.wait_for_timeout(800)
        print('stats range selected:', await page.locator('[role=tab][aria-selected=true]').first.inner_text())
        await page.screenshot(path=S+'k5-stats.png', full_page=True)
        await page.locator('button.hc').filter(has_text='Drinks').click(); await page.wait_for_timeout(900)
        print('drinks headlines:', [x.replace('\n',' | ') for x in await page.locator('.headline').all_inner_texts()])
        await page.get_by_role('tab', name='Weekly').click(); await page.wait_for_timeout(500)
        await page.screenshot(path=S+'k6-drinks.png', full_page=True)
        await page.locator('.back-btn').click(); await page.wait_for_timeout(400)
        await page.locator('button.hc').filter(has_text='Misc habits').click(); await page.wait_for_timeout(900)
        print('misc headline:', (await page.locator('.headline').first.inner_text()).replace('\n',' | '))
        await page.screenshot(path=S+'k7-misc.png', full_page=True)
        await page.locator('.back-btn').click(); await page.wait_for_timeout(400)
        await page.locator('button.hc').filter(has_text='Nutrition').click(); await page.wait_for_timeout(900)
        print('targets card:', (await page.locator('section.card').filter(has_text='Your daily targets').inner_text()).replace('\n',' | '))
        await page.screenshot(path=S+'k8-nutrition.png', full_page=True)
        await page.locator('.group-row').filter(has_text='Vitamins').click(); await page.wait_for_timeout(800)
        print('vit C row:', (await page.locator('.dv-row').filter(has_text='Vitamin C').inner_text()).replace('\n',' | '))
        await page.screenshot(path=S+'k9-vitamins.png', full_page=True)

        # --- clear history before today
        before = await ev("return store.everything().filter(r=>r.date && r.date<day.today() && r.type!=='setting').length")
        await tab('Today'); await page.wait_for_timeout(300)
        await page.locator('.avatar').click(); await page.wait_for_timeout(500)
        await page.get_by_role('button', name='Clear everything before today').click(); await page.wait_for_timeout(1200)
        after = await ev("return store.everything().filter(r=>r.date && r.date<day.today() && r.type!=='setting').length")
        print('history before/after clear:', before, after, '| today kept:', await ev("return store.onDate('foodlog',day.today()).length + store.onDate('tally',day.today()).length"), '| startDate:', await ev("return store.setting('startDate')"))

        await ev("await sync.syncNow();"); await page.wait_for_timeout(700)
        book=json.loads(urllib.request.urlopen(SRV+'dump').read())['LifeLog data - '+u]
        rh=book['routine']['header']; print('sheet routines:', [dict(zip(rh,r)).get('name') for r in book['routine']['all']])
        sh=book['set']['header']; sr=[dict(zip(sh,r)) for r in book['set']['all']][0]; print('sheet set:', sr.get('variant'), sr.get('routine'))
        dh=book['daily']['header']; today=await ev("return day.today()"); tr=[dict(zip(dh,r)) for r in book['daily']['all'] if dict(zip(dh,r)).get('date')==today][0]
        print('daily:', {k: tr.get(k) for k in ('routine','runMiles','runIncline','stretchMinutes','miscDone','miscTotal','tally_beers','tally_liquor')})
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
