from satclock import SAT
import asyncio, random, json, sys, urllib.request
from playwright.async_api import async_playwright
import os; S=os.environ.get('SHOTS','/tmp/lifelog-shots/'); os.makedirs(S, exist_ok=True)
SRV='http://localhost:8766/'
EV="async()=>{const store=await import('/js/core/store.js'); const day=await import('/js/core/day.js'); const sync=await import('/js/core/sync.js'); const D=await import('/js/domain.js'); %s }"
async def main():
    errs=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':402,'height':874}, device_scale_factor=2, color_scheme='dark')
        page=await ctx.new_page()
        await page.add_init_script(SAT)
        page.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
        page.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        ev=lambda js: page.evaluate(EV % js)
        tab=lambda n: page.locator('.tabbar').get_by_role('button', name=n).click()
        await page.add_init_script(f"localStorage.setItem('lifelog.server', '{SRV}')")
        await page.goto('http://localhost:8765/'); await page.wait_for_timeout(900)
        u='t'+str(random.randint(10000,99999))
        await page.get_by_role('tab', name='Create account').click()
        await page.get_by_label('Username').fill(u)
        await page.get_by_label('Password', exact=True).fill('testpass1')
        await page.get_by_label('Password again').fill('testpass1')
        await page.get_by_label('Invite code').fill('climb-2026')
        await page.locator('form').get_by_role('button', name='Create account').click(); await page.wait_for_timeout(1500)
        await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(900)
        print('theme attr:', await page.evaluate("document.documentElement.dataset.theme"))

        # 1 quick add on the home screen
        await page.get_by_label('Quick add calories').fill('450')
        await page.get_by_label('Quick add protein').fill('30')
        await page.get_by_role('button', name='Add calories and protein').click(); await page.wait_for_timeout(500)
        print('after quick add:', await ev("return D.dayTotals(day.today())"))

        # 2 new food: only name, calories, protein, then one tap
        await page.get_by_role('button', name='Add food', exact=True).click(); await page.wait_for_timeout(500)
        await page.get_by_role('button', name='New food').click(); await page.wait_for_timeout(300)
        await page.get_by_placeholder('e.g. Chicken breast, grilled').fill('Protein shake')
        await page.get_by_label('Calories', exact=True).fill('160')
        await page.get_by_label('Protein', exact=True).fill('30')
        await page.screenshot(path=S+'n1-newfood.png')
        await page.get_by_role('button', name='Add to today').click(); await page.wait_for_timeout(700)
        print('saved food:', await ev("const f=store.all('food')[0].data; return f"))
        print('its log:', await ev("const l=store.all('foodlog').find(x=>x.data.foodId).data; return l"))

        # 3 log it again from search, 2 servings
        await page.get_by_label('Search your foods').fill('shake'); await page.wait_for_timeout(300)
        await page.locator('.group-row').filter(has_text='Protein shake').first.click(); await page.wait_for_timeout(500)
        await page.get_by_label('Half a serving more').click(); await page.get_by_label('Half a serving more').click()
        await page.screenshot(path=S+'n2-servings.png')
        await page.get_by_role('button', name='Add to today').click(); await page.wait_for_timeout(600)
        print('totals now (450+160+320, 30+30+60):', await ev("return D.dayTotals(day.today())"))

        # 4 habits
        await page.get_by_label('Tick Clean room').click(); await page.wait_for_timeout(200)
        await page.get_by_label('Add one to Water (1 gallon+)').click(); await page.wait_for_timeout(200)
        await page.get_by_label('Add one to Water (1 gallon+)').click(); await page.wait_for_timeout(700)
        print('habits:', await ev("return D.habitsFor(day.today()).map(h=>{const s=D.habitStatus(h,day.today()); return h.data.name+':'+(s.count??'')+'/'+(s.target??'')+(s.done?' done':'')})"))
        await page.evaluate("window.scrollTo(0,0)"); await page.wait_for_timeout(300)
        await page.screenshot(path=S+'h1-home-dark.png', full_page=True)
        await page.get_by_label('Show food log').click(); await page.wait_for_timeout(500)
        await page.screenshot(path=S+'n3-log.png')
        await page.keyboard.press('Escape'); await page.wait_for_timeout(500)

        # 5 research arrives later: facts for the shake fill in past days by themselves
        before = await ev("return D.dayTotals(day.today()).calcium ?? null")
        after = await page.evaluate("""async()=>{const ff=await import('/js/foodfacts.js'); const store=await import('/js/core/store.js'); const day=await import('/js/core/day.js'); const D=await import('/js/domain.js');
          ff.FOOD_FACTS['protein shake']={perServing:true, n:{carbs:6, fat:2.5, calcium:300, vitaminD:5, calories:999}};
          await store.setSetting('bump', Date.now());
          const t=D.dayTotals(day.today()); delete ff.FOOD_FACTS['protein shake']; return {calcium:t.calcium, vitaminD:t.vitaminD, carbs:t.carbs, calories:t.calories}}""")
        print('calcium before research:', before, '| after research (3 servings):', after)

        # 6 history + stats
        await page.evaluate(open('seed_history.js').read()); await page.wait_for_timeout(300)
        await page.evaluate(open('seed3.js').read()); await page.wait_for_timeout(500)
        await tab('Stats'); await page.wait_for_timeout(900)
        await page.screenshot(path=S+'s1-stats-dark.png', full_page=True)
        await page.locator('button.hc').filter(has_text='Nutrition').click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'s2-nutrition-dark.png', full_page=True)
        await page.locator('button.hc').filter(has_text='Carbs').click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'s3-carbs-dark.png', full_page=True)
        await page.locator('.dv-row').filter(has_text='Fiber').click(); await page.wait_for_timeout(1300)
        print('fiber page:', (await page.locator('.headline').first.inner_text()).replace('\n',' | '))
        await page.locator('.back-btn').click(); await page.wait_for_timeout(500)
        await page.locator('.back-btn').click(); await page.wait_for_timeout(500)
        await page.locator('.group-row').filter(has_text='Vitamins').click(); await page.wait_for_timeout(1000)
        await page.screenshot(path=S+'s4-vitamins-dark.png', full_page=True)
        await page.locator('.dv-row').filter(has_text='Vitamin C').click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'s5-vitc-dark.png', full_page=True)
        print('vit C:', (await page.locator('.headline').first.inner_text()).replace('\n',' | '))

        # 7 light mode from Account
        await tab('Today'); await page.wait_for_timeout(400)
        await page.locator('.avatar').click(); await page.wait_for_timeout(600)
        await page.get_by_role('tab', name='Light').click(); await page.wait_for_timeout(500)
        print('theme attr after switch:', await page.evaluate("document.documentElement.dataset.theme"), await page.evaluate("getComputedStyle(document.body).backgroundColor"))
        await page.screenshot(path=S+'l0-account-light.png', full_page=True)
        await tab('Today'); await page.wait_for_timeout(700)
        await page.screenshot(path=S+'l1-home-light.png', full_page=True)
        await tab('Workout'); await page.wait_for_timeout(700)
        await page.locator('.act-head').filter(has_text='Weighted Pull Ups').click(); await page.wait_for_timeout(400)
        await page.screenshot(path=S+'l2-workout-light.png', full_page=True)
        await tab('Stats'); await page.wait_for_timeout(900)
        await page.screenshot(path=S+'l3-stats-light.png', full_page=True)
        await page.locator('button.hc').filter(has_text='Nutrition').click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'l4-nutrition-light.png', full_page=True)
        await page.locator('.back-btn').click(); await page.wait_for_timeout(500)
        await page.locator('button.card.tap').first.click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'l5-strength-light.png', full_page=True)
        await tab('Edit'); await page.wait_for_timeout(600)
        await page.screenshot(path=S+'l6-edit-light.png', full_page=True)
        await tab('Today'); await page.wait_for_timeout(500)
        await page.get_by_role('button', name='Add food', exact=True).click(); await page.wait_for_timeout(600)
        await page.screenshot(path=S+'l7-addfood-light.png')
        await page.keyboard.press('Escape'); await page.wait_for_timeout(400)

        # 8 the sheet
        await ev("await sync.syncNow();"); await page.wait_for_timeout(600)
        dump=json.loads(urllib.request.urlopen(SRV+'dump').read())
        book=dump['LifeLog data - '+u]
        fh=book['food']['header']; rows=[dict(zip(fh,r)) for r in book['food']['all']]
        sh=[r for r in rows if r.get('name')=='Protein shake'][0]
        print('sheet food row:', {k: sh.get(k) for k in ('name','n.calories','n.protein','needsReview','gramsUnknown','addedOn')})
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
