import asyncio, json, urllib.request
from playwright.async_api import async_playwright
URL='http://localhost:8765/'
SRV='http://localhost:8766/'
import os; S=os.environ.get('SHOTS','/tmp/lifelog-shots/'); os.makedirs(S, exist_ok=True)

def post(payload):
    req=urllib.request.Request(SRV, data=json.dumps(payload).encode(), headers={'Content-Type':'text/plain'})
    return json.loads(urllib.request.urlopen(req).read())

async def device(b, name):
    ctx=await b.new_context(viewport={'width':402,'height':874}, device_scale_factor=2)
    page=await ctx.new_page(); errs=[]
    page.on('pageerror', lambda e: errs.append(f'{name} pageerror: {e}'))
    page.on('console', lambda m: errs.append(f'{name}: {m.text}') if m.type=='error' else None)
    await page.add_init_script(f"localStorage.setItem('lifelog.server', '{SRV}')")
    await page.goto(URL); await page.wait_for_timeout(1000)
    return ctx, page, errs

async def create(page, user, pw, invite, example):
    await page.get_by_role('tab', name='Create account').click()
    await page.get_by_label('Username').fill(user)
    await page.get_by_label('Password', exact=True).fill(pw)
    await page.get_by_label('Password again').fill(pw)
    await page.get_by_label('Invite code').fill(invite)
    await page.locator('form').get_by_role('button', name='Create account').click()
    await page.wait_for_timeout(1500)

async def signin(page, user, pw):
    await page.get_by_label('Username').fill(user)
    await page.get_by_label('Password', exact=True).fill(pw)
    await page.locator('form').get_by_role('button', name='Sign in').click()
    await page.wait_for_timeout(1800)

ev = lambda page, js: page.evaluate(f"async()=>{{const store=await import('/js/core/store.js'); const day=await import('/js/core/day.js'); const sync=await import('/js/core/sync.js'); const D=await import('/js/domain.js'); {js} }}")

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        c1,phone,e1=await device(b,'owner-phone')
        await phone.screenshot(path=S+'a1-login.png')
        # wrong invite
        await create(phone,'jordan','strongpass1','wrong',True)
        print('wrong invite ->', await phone.locator('[role=alert]').inner_text())
        await phone.get_by_label('Invite code').fill('climb-2026')
        await phone.locator('form').get_by_role('button', name='Create account').click(); await phone.wait_for_timeout(1500)
        await phone.screenshot(path=S+'a2-welcome.png')
        await phone.get_by_role('button', name='My routine').click(); await phone.wait_for_timeout(800)
        print('owner habits:', await ev(phone, "return store.all('habit').length"))
        await ev(phone, "await store.put('weight',{lb:182.4},{id:'w:'+day.today(),date:day.today()}); await store.put('foodlog',{name:'Chicken',grams:200,n:{calories:330,protein:62}},{date:day.today()}); await sync.syncNow();")
        # duplicate username
        c2,friend,e2=await device(b,'friend')
        await create(friend,'Jordan','another1','climb-2026',False)
        print('taken ->', await friend.locator('[role=alert]').inner_text())
        await friend.get_by_label('Username').fill('sam')
        await friend.locator('form').get_by_role('button', name='Create account').click(); await friend.wait_for_timeout(1500)
        await friend.get_by_role('button', name='Get started').click(); await friend.wait_for_timeout(800)
        await ev(friend, "await store.put('weight',{lb:150},{id:'w:'+day.today(),date:day.today()}); await sync.syncNow();")
        fr = await ev(friend, "return {habits:store.all('habit').length, weight:store.data('w:'+day.today()).lb, foodlogs:store.all('foodlog').length, protein:D.dayTotals(day.today()).protein||0}")
        print('friend sees:', fr)
        # owner on a laptop signs in and gets only owner data
        c3,laptop,e3=await device(b,'owner-laptop')
        await signin(laptop,'jordan','wrongpass')
        print('wrong password ->', await laptop.locator('[role=alert]').inner_text())
        await signin(laptop,'JORDAN','strongpass1')
        lp = await ev(laptop, "return {habits:store.all('habit').length, weight:store.data('w:'+day.today())?.lb, protein:D.dayTotals(day.today()).protein}")
        print('owner laptop sees:', lp)
        await laptop.screenshot(path=S+'a3-laptop-today.png')
        # server-level isolation: friend token can never pull owner's records
        ftok = await friend.evaluate("JSON.parse(localStorage.getItem('lifelog.session')).token")
        r = post({'action':'sync','token':ftok,'since':0,'records':[]})
        print('friend pull types:', sorted({x['type'] for x in r['records']}), 'weights:', [x['data']['lb'] for x in r['records'] if x['type']=='weight'])
        print('no token ->', post({'action':'sync','since':0,'records':[]}).get('error'))
        # friend tries to overwrite owner's record id -> lands in friend's own sheet only
        oid = 'w:'+(await ev(phone,"return day.today()"))
        post({'action':'sync','token':ftok,'since':-1,'records':[{'id':oid,'type':'weight','date':oid[2:],'updatedAt':9999999999999,'deleted':0,'data':{'lb':999}}]})
        await ev(phone, "localStorage.removeItem('lifelog.lastPull.'+JSON.parse(localStorage.getItem('lifelog.session')).userId); await sync.syncNow();")
        print('owner weight after friend write attempt:', await ev(phone, "return store.data('w:'+day.today()).lb"))
        # account page + password change signs out other devices
        await phone.locator('.tabbar').get_by_role('button', name='Edit').click(); await phone.wait_for_timeout(300)
        await phone.get_by_role('button', name='Account').click(); await phone.wait_for_timeout(300)
        await phone.screenshot(path=S+'a4-account.png')
        await phone.get_by_label('Current password').fill('strongpass1')
        await phone.get_by_label('New password', exact=True).fill('newpass22')
        await phone.get_by_label('New password again').fill('newpass22')
        await phone.get_by_role('button', name='Change password').click(); await phone.wait_for_timeout(800)
        await ev(laptop, "await sync.syncNow();"); await laptop.wait_for_timeout(500)
        print('laptop after password change ->', await laptop.locator('[role=alert]').inner_text() if await laptop.locator('[role=alert]').count() else 'still signed in?!')
        await signin(laptop,'jordan','newpass22')
        print('laptop signed in again, habits:', await ev(laptop, "return store.all('habit').length"))
        # lockout
        for i in range(8): post({'action':'login','username':'sam','password':'badbadbad'})
        print('after 8 bad tries ->', post({'action':'login','username':'sam','password':'another1'}).get('error'))
        # sign out and erase
        await phone.get_by_role('button', name="Sign out and erase this device's copy").click()
        phone.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await phone.wait_for_timeout(200)
        dump=json.loads(urllib.request.urlopen(SRV+'dump').read())
        print('spreadsheets:', {k: {t: v['rows'] for t, v in tabs.items()} for k, tabs in dump.items()})
        print('_users header:', dump['LifeLog server']['_users']['header'])
        print('stored hash looks hashed:', len(dump['LifeLog server']['_users']['firstRow'][3]) == 64)
        print('\n'.join(e1+e2+e3) or 'no errors')
        await b.close()
asyncio.run(main())
