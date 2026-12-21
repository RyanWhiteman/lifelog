import os
from sunclock import SUN
import asyncio, random, json, urllib.request
from playwright.async_api import async_playwright
SRV='http://localhost:8766/'
EV="async()=>{const store=await import('/js/core/store.js'); const day=await import('/js/core/day.js'); const sync=await import('/js/core/sync.js'); const D=await import('/js/domain.js'); %s }"
async def main():
    errs=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        page=await (await b.new_context(viewport={'width':402,'height':874})).new_page(); await page.add_init_script(SUN)
        page.on('pageerror', lambda e: errs.append(str(e)))
        ev=lambda js: page.evaluate(EV % js)
        await page.add_init_script(f"localStorage.setItem('lifelog.server', '{SRV}')")
        await page.goto('http://localhost:8765/'); await page.wait_for_timeout(900)
        u='t'+str(random.randint(10000,99999))
        await page.get_by_role('tab', name='Create account').click()
        await page.get_by_label('Username').fill(u)
        await page.get_by_label('Password', exact=True).fill('testpass1'); await page.get_by_label('Password again').fill('testpass1')
        await page.get_by_label('Invite code').fill('climb-2026')
        await page.locator('form').get_by_role('button', name='Create account').click(); await page.wait_for_timeout(1500)
        await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(1200)
        # Ryan's foods exactly as in his sheet, logged before research existed
        await ev("""const t=day.today();
          const foods=[['Quest Chips (Cinnabon)',100,true,150,18],['Built Puff (Caramel Apple)',100,true,150,16],['Enjoy premium beef jerky',28,false,80,14],['Apple (large)',100,true,110,null],["Reece's trees",100,true,180,4],['Oikos Pro (mixed berry)',100,true,130,20],['Ghost Lucky Charms',41,false,170,17],['Blueberry',100,false,57,null],['Blackberry',100,false,43,null],['Cherries',100,false,58,null],['Raspberry',100,false,52,null],['Filet (cooked, plain)',100,false,200,29]];
          for (const [name,per,gu,c,p] of foods) {
            const id='food_'+name.replace(/\\W+/g,'');
            await store.put('food',{name,per,gramsUnknown:gu,unitName:'serving',unitGrams:per,n:(p==null?{calories:c}:{calories:c,protein:p}),needsReview:true},{id});
            const portion = 1;
            await store.put('foodlog',{foodId:id,name,grams:gu?0:per,portion,n:(p==null?{calories:c}:{calories:c,protein:p})},{date:t});
          }
          await store.put('exercise',{name:'Jump',kind:'bodyweight',sets:3,repMin:8,repMax:15,group:'legs',custom:true,needsReview:true},{id:'exe_jump'});""")
        await page.reload(); await page.wait_for_timeout(1600)
        print('needsReview left:', await ev("return store.all('food').filter(f=>f.data.needsReview).map(f=>f.data.name)"))
        print('researchedAs sample:', await ev("return store.all('food').map(f=>f.data.name+' -> '+f.data.researchedAs).slice(0,3)"))
        t = await ev("const t=D.dayTotals(day.today()); return {kcal:t.calories, protein:t.protein, carbs:+t.carbs.toFixed(1), fat:+t.fat.toFixed(1), calcium:Math.round(t.calcium), selenium:Math.round(t.selenium), b12:+t.vitaminB12.toFixed(2)}")
        print('today totals:', t, '| expected kcal', 150+150+80+110+180+130+170+57+43+58+52+200)
        print('rename:', await ev("return store.data('ex_weighted-decline-sit-ups').name"), '| jump:', await ev("const e=store.data('exe_jump'); return [e.needsReview, e.region]"))
        await ev("await sync.syncNow();"); await page.wait_for_timeout(700)
        book=json.loads(urllib.request.urlopen(SRV+'dump').read())['LifeLog data - '+u]
        fh=book['food']['header']; print('sheet food cols:', [h for h in fh if h.startswith('research') or h=='needsReview'])
        print('sheet needsReview:', [dict(zip(fh,r)).get('needsReview') for r in book['food']['all']])
        print('errors:', errs or 'none')
        await b.close()
asyncio.run(main())
