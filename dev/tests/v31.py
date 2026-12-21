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
        await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(900)

        # --- old account simulation: auto habits get manualFrom on start; past auto ticks stay
        await ev("""for (const h of store.all('habit')) if (h.data.kind==='auto') await store.put('habit',{manualFrom:null},{id:h.id});
                    await store.put('habit',{autoFinger:true},{id:'habit_finger-training'});
                    const y=day.addDays(day.today(),-1);
                    await store.put('foodlog',{name:'x',n:{calories:2000,protein:200}},{date:y});""")
        await page.reload(); await page.wait_for_timeout(1500)
        print('after migration:', await ev("return store.all('habit').filter(h=>h.data.kind==='auto'||h.data.autoFinger).map(h=>h.data.name+' manualFrom='+h.data.manualFrom)"))
        print('yesterday protein habit still auto-done:', await ev("const h=store.all('habit').find(h=>h.data.auto==='protein'); return D.habitStatus(h, day.addDays(day.today(),-1)).done"))

        # --- today: protein 200 g does NOT tick the habit; tapping does
        await page.get_by_label('Quick add calories').fill('2400'); await page.get_by_label('Quick add protein').fill('200')
        await page.get_by_role('button', name='Add calories and protein').click(); await page.wait_for_timeout(500)
        print('protein habit after 200 g (should be False):', await ev("const h=store.all('habit').find(h=>h.data.auto==='protein'); return D.habitStatus(h, day.today()).done"))
        name = await ev("const h=store.all('habit').find(h=>h.data.auto==='protein'); return h.data.name")
        await page.get_by_label(f'Tick {name}').click(); await page.wait_for_timeout(300)
        print('protein habit after tap:', await ev("const h=store.all('habit').find(h=>h.data.auto==='protein'); return D.habitStatus(h, day.today()).done"))

        # --- quick add with a range
        await page.get_by_role('button', name='Not sure? Enter a range').first.click(); await page.wait_for_timeout(200)
        await page.get_by_label('Calories low').fill('600'); await page.get_by_label('Calories high').fill('900')
        await page.get_by_label('Protein low').fill('30'); await page.get_by_label('Protein high').fill('50')
        await page.screenshot(path=S+'r1-range-quickadd.png')
        await page.get_by_role('button', name='Add calories and protein').click(); await page.wait_for_timeout(600)
        print('quick add log:', await ev("const l=store.all('foodlog').filter(x=>x.date===day.today()).map(x=>x.data).find(x=>x.estimate); return l"))
        print('day range:', await ev("return D.dayRange(day.today())"))
        await page.evaluate('window.scrollTo(0,0)'); await page.wait_for_timeout(300)
        await page.screenshot(path=S+'r2-home-range.png', full_page=True)

        # --- new food with brand, notes and a range
        await page.get_by_role('button', name='Add food', exact=True).click(); await page.wait_for_timeout(400)
        await page.get_by_role('button', name='New food').click(); await page.wait_for_timeout(300)
        await page.get_by_placeholder('e.g. Chicken breast, grilled').fill('Burrito bowl')
        await page.locator('.sheet').get_by_role('button', name='Not sure? Enter a range').click(); await page.wait_for_timeout(200)
        await page.locator('.sheet').get_by_label('Calories low').fill('700'); await page.locator('.sheet').get_by_label('Calories high').fill('1000')
        await page.locator('.sheet').get_by_label('Protein low').fill('45'); await page.locator('.sheet').get_by_label('Protein high').fill('60')
        await page.get_by_label('Brand or restaurant').fill('Chipotle')
        await page.get_by_label('Portion or notes').fill('double chicken, white rice, no beans')
        await page.screenshot(path=S+'r3-newfood-range.png', full_page=True)
        await page.locator('.sheet').get_by_role('button', name='Add to today').click(); await page.wait_for_timeout(700)
        print('saved food:', await ev("const f=store.all('food').find(f=>f.data.name==='Burrito bowl').data; return {brand:f.brand,notes:f.notes,n:f.n,nMin:f.nMin,nMax:f.nMax,estimate:f.estimate,needsReview:f.needsReview}"))
        print('its log:', await ev("const l=store.all('foodlog').find(x=>x.data.name==='Burrito bowl').data; return {brand:l.brand,notes:l.notes,n:l.n,nMin:l.nMin,nMax:l.nMax,source:l.source}"))

        # --- steps
        await page.get_by_role('button', name='Log steps').click(); await page.wait_for_timeout(200)
        await page.get_by_label('Step count').fill('11,240'); await page.keyboard.press('Enter'); await page.wait_for_timeout(500)
        print('steps:', await ev("return store.data('steps:'+day.today())"))

        # --- history with estimates, then stats
        await page.evaluate(open('seed_history.js').read()); await page.wait_for_timeout(300)
        await page.evaluate(open('seed3.js').read()); await page.wait_for_timeout(300)
        await ev("""const t=day.today();
          for (let i=1;i<=90;i++){ const d=day.addDays(t,-i);
            if (i%3===0) await store.put('foodlog',{name:'Dinner out',quick:true,n:{calories:900,protein:45},nMin:{calories:700,protein:35},nMax:{calories:1100,protein:55},estimate:true,source:'quick add'},{date:d});
            if (i%5) await store.put('steps',{count:6000+((i*1373)%7000),source:'manual'},{id:'steps:'+d,date:d}); }""")
        await tab('Stats'); await page.wait_for_timeout(900)
        await page.screenshot(path=S+'r4-stats.png', full_page=True)
        await page.locator('button.hc').filter(has_text='Nutrition').click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'r5-nutrition-range.png', full_page=True)
        print('nutrition headline:', (await page.locator('.headline').first.inner_text()).replace('\n',' | '))
        await page.locator('button.hc').filter(has_text='Protein').click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'r6-protein-range.png', full_page=True)
        await page.locator('.back-btn').click(); await page.wait_for_timeout(400)
        await page.locator('.back-btn').click(); await page.wait_for_timeout(400)
        await page.locator('button.hc').filter(has_text='Steps').click(); await page.wait_for_timeout(1300)
        await page.screenshot(path=S+'r7-steps.png', full_page=True)
        print('steps headline:', (await page.locator('.headline').first.inner_text()).replace('\n',' | '))

        # --- habit editor has no auto options
        await tab('Edit'); await page.wait_for_timeout(500)
        await page.locator('.group-row, button').filter(has_text='Protein').first.click(); await page.wait_for_timeout(500)
        print('auto chips in editor:', await page.get_by_text('Auto · protein goal').count(), '| finger auto toggle:', await page.get_by_label('Auto from finger training').count())
        await page.screenshot(path=S+'r8-habit-editor.png', full_page=True)

        # --- sync: daily tab, steps tab, food columns
        await ev("await sync.syncNow();"); await page.wait_for_timeout(800)
        dump=json.loads(urllib.request.urlopen(SRV+'dump').read())
        book=dump['LifeLog data - '+u]
        print('tabs:', sorted(book.keys()))
        dh=book['daily']['header']; rows=[dict(zip(dh,r)) for r in book['daily']['all']]
        today=await ev("return day.today()")
        tr=[r for r in rows if r.get('date')==today][0]
        print('daily columns:', [h for h in dh if not h.startswith('_')][:40])
        print('daily today:', {k: tr.get(k) for k in ('calories','caloriesLow','caloriesHigh','protein','proteinLow','proteinHigh','steps','habitsDone','habitsTotal','quickAdds','plan')})
        print('daily rows:', len(rows))
        fh=book['food']['header']; fr=[dict(zip(fh,r)) for r in book['food']['all'] if dict(zip(fh,r)).get('name')=='Burrito bowl'][0]
        print('sheet food row:', {k: fr.get(k) for k in ('name','brand','notes','n.calories','nMin.calories','nMax.calories','needsReview')})
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
