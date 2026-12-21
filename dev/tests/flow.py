from satclock import SAT
import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/'
import os; S=os.environ.get('SHOTS','/tmp/lifelog-shots/'); os.makedirs(S, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':402,'height':874}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page=await ctx.new_page()
        await page.add_init_script(SAT)
        errs=[]
        page.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type in ('error',) else None)
        page.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
        import random
        await page.add_init_script("localStorage.setItem('lifelog.server', 'http://localhost:8766/')")
        await page.goto(URL); await page.wait_for_timeout(800)
        await page.get_by_role('tab', name='Create account').click()
        u='t'+str(random.randint(10000,99999))
        await page.get_by_label('Username').fill(u)
        await page.get_by_label('Password', exact=True).fill('testpass1')
        await page.get_by_label('Password again').fill('testpass1')
        await page.get_by_label('Invite code').fill('climb-2026')
        await page.locator('form').get_by_role('button', name='Create account').click(); await page.wait_for_timeout(1500)
        await page.get_by_role('button', name='My routine').click(); await page.wait_for_timeout(800)

        # 1 new food via + button: weight given, so it logs one label amount (200 g) straight away
        await page.get_by_role('button', name='Add food', exact=True).click(); await page.wait_for_timeout(400)
        await page.get_by_role('button', name='New food').click(); await page.wait_for_timeout(300)
        await page.get_by_placeholder('e.g. Chicken breast, grilled').fill('Chicken breast, grilled')
        await page.get_by_label('Calories', exact=True).fill('330'); await page.get_by_label('Protein', exact=True).fill('62')
        await page.get_by_label('Weight in grams').fill('200')
        await page.screenshot(path=S+'f1-newfood.png')
        await page.get_by_role('button', name='Add to today').click()
        await page.wait_for_timeout(500)
        # 2 search existing, by grams
        await page.get_by_label('Search your foods').fill('chick')
        await page.wait_for_timeout(200)
        await page.screenshot(path=S+'f3-search.png')
        await page.locator('.group-row', has_text='Chicken breast').first.click()
        await page.locator('.sheet').get_by_role('tab', name='Grams').click()
        await page.get_by_label('Amount eaten').fill('150')
        await page.screenshot(path=S+'f2-amount.png')
        await page.keyboard.press('Enter')
        await page.wait_for_timeout(1100); cal = await page.locator('.day-hero .val').first.inner_text()
        print('calories tile (330 + 248 = 578):', cal.replace('\n',' '))
        # 3 weight
        await page.get_by_role('button', name='Log', exact=True).click()
        await page.get_by_label('Weight in pounds').fill('182.4')
        await page.keyboard.press('Enter')
        # 4 habits
        await page.get_by_label('Add one to Water (1 gallon+)').click()
        await page.get_by_label('Add one to Water (1 gallon+)').click()
        await page.get_by_label('Add one to Teeth').click()
        await page.get_by_label('Tick Clean room').click()
        await page.get_by_label('Untick Clean room').click()
        await page.get_by_label('Tick Clean room').click()
        await page.wait_for_timeout(300)
        await page.screenshot(path=S+'f4-today.png', full_page=True)
        # 5 workout
        await page.locator('.tabbar').get_by_role('button', name='Workout').click()
        await page.wait_for_timeout(300)
        await page.get_by_role('button', name='Start', exact=True).first.click()
        await page.locator('.act-head').filter(has_text='Weighted Pull Ups').click(); await page.wait_for_timeout(300)
        await page.get_by_label('Set 1 weight', exact=True).fill('45'); await page.get_by_label('Set 1 weight', exact=True).press('Tab')
        await page.get_by_label('Set 1 reps', exact=True).fill('5'); await page.get_by_label('Set 1 reps', exact=True).press('Tab')
        await page.wait_for_timeout(1300)
        print('rest bar visible:', await page.locator('.rest-bar').is_visible())
        await page.get_by_label('Set 2 weight', exact=True).fill('45'); await page.get_by_label('Set 2 weight', exact=True).press('Tab')
        await page.get_by_label('Set 2 reps', exact=True).fill('5'); await page.get_by_label('Set 2 reps', exact=True).press('Tab')
        # 6 climbing
        await page.locator('.act-head').filter(has_text='Climbing').click(); await page.wait_for_timeout(300)
        await page.get_by_role('button', name='+ Type a new one').click()
        await page.get_by_label('Board or gym name').fill('Kilter Board')
        await page.locator('.card', has_text='Climbing').get_by_role('button', name='Save', exact=True).click()
        await page.get_by_role('button', name='+ Add climb with note').click()
        await page.get_by_role('button', name='V5', exact=True).click()
        await page.get_by_label('Climb note').fill('Heel hook on the crux')
        await page.get_by_role('button', name='Save climb').click()
        # 7 finger
        await page.locator('.act-head').filter(has_text='Finger training').click(); await page.wait_for_timeout(300)
        await page.get_by_label('Half crimp left set 1 weight').fill('45'); await page.get_by_label('Half crimp left set 1 weight').press('Tab')
        await page.locator('.finger-cell').first.locator('button').click()
        await page.wait_for_timeout(400)
        print('finger record:', await page.evaluate("async()=>{const s=await import('/js/core/store.js'); return JSON.stringify(s.all('fingerset').map(r=>r.data))}"))
        await page.screenshot(path=S+'f5-workout.png')
        await page.mouse.wheel(0, 900); await page.wait_for_timeout(300)
        await page.screenshot(path=S+'f6-workout-scrolled.png')
        # 8 back to today
        await page.locator('.tabbar').get_by_role('button', name='Today').click()
        await page.wait_for_timeout(300)
        await page.screenshot(path=S+'f7-today-after.png', full_page=True)
        # 9 seed history
        await page.evaluate("""async () => {
          const store = await import('/js/core/store.js');
          const day = await import('/js/core/day.js');
          const t = day.today();
          let w = 186;
          const exs = store.all('exercise');
          const pull = exs.find(e=>e.data.name==='Weighted Pull Ups').id;
          const press = exs.find(e=>e.data.name==='Flat Dumbbell Press').id;
          const leg = exs.find(e=>e.data.name==='Leg Press').id;
          const kil = store.all('location')[0].id;
          const gym = (await store.put('location',{name:'Main gym',kind:'gym'})).id;
          const habits = store.all('habit');
          await store.setSetting('startDate', day.addDays(t,-95));
          for (let i=90;i>=1;i--){
            const d = day.addDays(t,-i); const wd = day.weekday(d);
            w -= 0.035 + (Math.random()-0.5)*0.6; 
            await store.put('weight',{lb: Math.round(w*10)/10},{id:'w:'+d,date:d});
            await store.put('foodlog',{name:'Day food',grams:1,n:{calories:2400+Math.round(Math.random()*500),protein:130+Math.round(Math.random()*40),carbs:250,fat:70,fiber:25,sodium:2200}},{date:d});
            for (const h of habits){ if(h.data.kind!=='auto' && Math.random()<0.8) await store.put('habitlog',{habitId:h.id,count:h.data.target||1},{id:'hl:'+h.id+':'+d,date:d}); }
            const k = (90-i)/90;
            if (wd===2||wd===6){ for(let s=0;s<4;s++) await store.put('set',{exerciseId:pull,idx:s,weight:35+Math.round(k*10/2.5)*2.5,reps:5,done:true},{id:`set:${d}:${pull}:${s}`,date:d});
              await store.put('climbsession',{durationMs:(55+Math.random()*30)*60000},{id:'cs:'+d,date:d});
              for(let c=0;c<6;c++) await store.put('climb',{grade:Math.max(2,Math.round(3+k*2+Math.random()*2-1)),sent:Math.random()<0.75,locationId:Math.random()<0.6?kil:gym,note:''},{date:d});
              for(const g of ['Half crimp','Open hand']) for(const hand of ['L','R']) for(let s=0;s<3;s++) await store.put('fingerset',{grip:g,hand,idx:s,weight:(g==='Half crimp'?35:30)+Math.round(k*4)*2.5,seconds:10,done:true},{id:`fs:${d}:${g}:${hand}:${s}`,date:d});
              await store.put('fingerday',{feel:'solid'},{id:'ff:'+d,date:d});
            }
            if (wd===0||wd===3){ for(let s=0;s<3;s++) await store.put('set',{exerciseId:press,idx:s,weight:60+Math.round(k*3)*5,reps:8+Math.floor(Math.random()*3),done:true},{id:`set:${d}:${press}:${s}`,date:d}); }
            if (wd===1||wd===4){ for(let s=0;s<3;s++) await store.put('set',{exerciseId:leg,idx:s,weight:300+Math.round(k*6)*10,reps:10,done:true},{id:`set:${d}:${leg}:${s}`,date:d}); }
            if (wd!==5 && wd!==2 && wd!==6 && wd!==1 && wd!==4 || wd===5){ if(Math.random()<0.7) await store.put('run',{durationSec:1700+Math.round(Math.random()*400),distance:3+Math.round(Math.random()*6)/10,incline:2+Math.round(Math.random()*2)},{id:'run:'+d,date:d}); }
            if ([0,1,2,3,4,6].includes(wd)) await store.put('session',{startedAt:1,finishedAt:1+(60+Math.random()*20)*60000,durationMs:(60+Math.random()*20)*60000},{id:'ses:'+d,date:d});
          }
        }""")
        await page.wait_for_timeout(800)
        await page.screenshot(path=S+'f8-today-history.png')
        await page.locator('.tabbar').get_by_role('button', name='Stats').click()
        await page.wait_for_timeout(600)
        await page.screenshot(path=S+'s1-overview.png', full_page=True)
        # workout progress tab on pull ups
        await page.locator('.tabbar').get_by_role('button', name='Workout').click()
        await page.wait_for_timeout(300)
        # 10 offline reload
        await ctx.set_offline(True)
        await page.reload(); await page.wait_for_timeout(1500)
        print('offline title:', await page.locator('h1').first.inner_text())
        print('offline calories:', await page.evaluate("document.querySelector('.stat-tile .v')?.innerText || 'n/a (not on today)'"))
        await page.screenshot(path=S+'f9-offline.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
