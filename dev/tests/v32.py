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
        ctx=await b.new_context(viewport={'width':402,'height':874}, device_scale_factor=2, color_scheme='light')
        page=await ctx.new_page()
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

        # --- tallies
        print('counters:', await ev("return D.tallyCounters().map(c=>c.data.name)"))
        for i in range(3): await page.get_by_label('Add one Beers').click(); await page.wait_for_timeout(120)
        await page.get_by_label('One less Beers').click(); await page.wait_for_timeout(120)
        await page.get_by_label('Add one Liquor').click(); await page.wait_for_timeout(300)
        print('today:', await ev("return D.tallyCounters().map(c=>c.data.name+'='+D.tallyOn(c.id, day.today()))"))
        await page.locator('.tally-row').first.evaluate("el => el.scrollIntoView({block:'center'})"); await page.wait_for_timeout(300)
        await page.screenshot(path=S+'t1-tallies.png')

        # --- rice cakes: saved with a weight, usually by servings
        await page.evaluate('window.scrollTo(0,0)')
        await page.get_by_role('button', name='Add food', exact=True).click(); await page.wait_for_timeout(400)
        await page.get_by_role('button', name='New food').click(); await page.wait_for_timeout(300)
        await page.get_by_placeholder('e.g. Chicken breast, grilled').fill('Rice cake')
        await page.locator('.sheet').get_by_label('Calories', exact=True).fill('35'); await page.locator('.sheet').get_by_label('Protein', exact=True).fill('0.7')
        await page.get_by_label('Weight in grams').fill('9')
        await page.get_by_label('Brand or restaurant').fill("Quaker")
        await page.screenshot(path=S+'t2-food-logby.png', full_page=True)
        await page.locator('.sheet').get_by_role('button', name='Add to today').click(); await page.wait_for_timeout(600)
        print('first log:', await ev("const l=store.all('foodlog').find(x=>x.data.name==='Rice cake').data; return {servings:l.servings,unit:l.unit,grams:l.grams,kcal:l.n.calories}"))
        # again: opens in servings, add 3
        await page.get_by_label('Search your foods').fill('rice cake'); await page.wait_for_timeout(300)
        await page.locator('.group-row').filter(has_text='Rice cake').first.click(); await page.wait_for_timeout(500)
        print('opens as:', await page.get_by_label('Servings eaten').count() and 'servings')
        await page.get_by_label('Servings eaten').fill('3'); await page.wait_for_timeout(200)
        await page.screenshot(path=S+'t3-servings.png')
        await page.locator('.sheet').get_by_role('tab', name='Grams').click(); await page.wait_for_timeout(200)
        print('switched to grams, amount:', await page.get_by_label('Amount eaten').input_value())
        await page.locator('.sheet').get_by_role('tab', name='Servings').click(); await page.wait_for_timeout(200)
        await page.locator('.sheet').get_by_role('button', name='Add to today').click(); await page.wait_for_timeout(600)
        print('rice logs:', await ev("return store.all('foodlog').filter(x=>x.data.name==='Rice cake').map(x=>[x.data.servings,x.data.unit,x.data.grams,x.data.n.calories])"))
        # log by grams once: remembered
        await page.get_by_label('Search your foods').fill('rice cake'); await page.wait_for_timeout(300)
        await page.locator('.group-row').filter(has_text='Rice cake').first.click(); await page.wait_for_timeout(500)
        await page.locator('.sheet').get_by_role('tab', name='Grams').click()
        await page.get_by_label('Amount eaten').fill('18'); await page.locator('.sheet').get_by_role('button', name='Add to today').click(); await page.wait_for_timeout(500)
        print('logBy now:', await ev("return store.all('food').find(f=>f.data.name==='Rice cake').data.logBy"))
        # serving-only food: add its weight to unlock grams
        await ev("await store.put('food',{name:'Protein bar',per:100,gramsUnknown:true,unitName:'serving',unitGrams:100,n:{calories:200,protein:20}},{id:'food_bar'})")
        await page.get_by_label('Search your foods').fill('protein bar'); await page.wait_for_timeout(300)
        await page.locator('.group-row').filter(has_text='Protein bar').first.click(); await page.wait_for_timeout(500)
        print('grams tab before weight:', await page.locator('.sheet').get_by_role('tab', name='Grams').count())
        await page.get_by_role('button', name='Know what one serving weighs? Add it to also log in grams').click()
        await page.get_by_label('Weight of one serving in grams').fill('60'); await page.keyboard.press('Enter'); await page.wait_for_timeout(400)
        print('grams tab after weight:', await page.locator('.sheet').get_by_role('tab', name='Grams').count(), await ev("const f=store.data('food_bar'); return [f.per,f.unitGrams,f.gramsUnknown]"))
        await page.keyboard.press('Escape'); await page.wait_for_timeout(400)
        await page.get_by_label('Show food log').click(); await page.wait_for_timeout(500)
        await page.screenshot(path=S+'t4-log.png')
        print('log lines:', [x.replace('\n',' | ') for x in await page.locator('.sheet .list-row').all_inner_texts()][:4])
        await page.keyboard.press('Escape'); await page.wait_for_timeout(400)

        # --- history + stats + edit
        await ev("""const t=day.today(); for (let i=1;i<=40;i++){ const d=day.addDays(t,-i); await store.put('tally',{counterId:'counter_beers',count:(i*7)%5},{id:D.tallyId('counter_beers',d),date:d}); if(i%6===0) await store.put('tally',{counterId:'counter_liquor',count:2+(i%3)},{id:D.tallyId('counter_liquor',d),date:d}); }""")
        await tab('Stats'); await page.wait_for_timeout(900)
        await page.locator('button.hc').filter(has_text='Drinks').click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'t5-cig-stats.png', full_page=True)
        print('cig headline:', (await page.locator('.headline').first.inner_text()).replace('\n',' | '))
        await tab('Today'); await page.wait_for_timeout(400)
        await page.locator('.tally-row').first.evaluate("el => el.scrollIntoView({block:'center'})")
        await page.locator('section.hc').filter(has_text='Tallies').get_by_role('button', name='Edit').click(); await page.wait_for_timeout(600)
        await page.locator('.group-row').filter(has_text='Beers').click(); await page.wait_for_timeout(400)
        await page.get_by_placeholder('No limit').fill('2'); await page.get_by_role('button', name='Save').click(); await page.wait_for_timeout(400)
        await page.get_by_role('button', name='+ New').click(); await page.wait_for_timeout(300)
        await page.get_by_placeholder('e.g. Cigarettes').fill('Coffee'); await page.get_by_role('button', name='Save').click(); await page.wait_for_timeout(400)
        print('counters now:', await ev("return D.tallyCounters().map(c=>c.data.name+'/'+c.data.icon+'/'+c.data.limit)"))
        await tab('Today'); await page.wait_for_timeout(400)
        for i in range(3): await page.get_by_label('Add one Beers').click(); await page.wait_for_timeout(100)
        print('over-limit red:', await page.locator('.tally-n.over').count())

        await ev("await sync.syncNow();"); await page.wait_for_timeout(800)
        dump=json.loads(urllib.request.urlopen(SRV+'dump').read()); book=dump['LifeLog data - '+u]
        dh=book['daily']['header']; today=await ev("return day.today()")
        tr=[dict(zip(dh,r)) for r in book['daily']['all'] if dict(zip(dh,r)).get('date')==today][0]
        print('tabs has tally/counter:', 'tally' in book, 'counter' in book, '| daily:', {k:v for k,v in tr.items() if k.startswith('tally_')})
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
