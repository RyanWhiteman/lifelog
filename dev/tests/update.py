import asyncio, re
from playwright.async_api import async_playwright
import os; SW=os.environ.get('SERVE','/tmp/lifelog-serve')+'/sw.js'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)), args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':402,'height':874})
        page=await ctx.new_page()
        await page.goto('http://localhost:8765/'); await page.wait_for_timeout(1500)
        await page.reload(); await page.wait_for_timeout(1000)   # now controlled by the service worker
        orig=open(SW).read()
        open(SW,'w').write(re.sub(r"const VERSION = '[^']+';", "const VERSION = 'lifelog-next-test';", orig))
        try:
            await page.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())")
            await page.wait_for_timeout(2500)
            print('banner shown:', await page.get_by_text('Update ready.').count() > 0)
        finally:
            open(SW,'w').write(orig)
        await b.close()
asyncio.run(main())
