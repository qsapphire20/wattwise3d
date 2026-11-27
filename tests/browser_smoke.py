import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1500,'height':860})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto('file://' + __import__('os').path.abspath('dist/WattWise3D.html') + ''); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='s_menu.png')
        js = sys.argv[1] if len(sys.argv)>1 else ''
        await pg.evaluate("""() => { const g=window.__game; g.loadLevel(g.LEVELS[0]); document.querySelector('#bGo').click(); }""")
        await pg.wait_for_timeout(1500); await pg.screenshot(path='s_l1.png')
        await pg.evaluate("""() => { const g=window.__game; g.addWire('panel.b1','swLiving.a','2.0'); g.addWire('swLiving.b','lightLiving.L','2.0'); g.addWire('lightLiving.N','panel.nbar','2.0'); g.toggle('panel','b1'); g.toggle('swLiving','sw'); g.setView('house'); }""")
        await pg.wait_for_timeout(2500); await pg.screenshot(path='s_l1b.png')
        # level 9 sandbox-ish full: load level 10 (prewired) and view house + solar
        await pg.evaluate("""() => { const g=window.__game; g.loadLevel(g.LEVELS[9]); document.querySelector('#bGo').click(); g.st.time=11*60; g.setView('house'); }""")
        await pg.wait_for_timeout(3000); await pg.screenshot(path='s_l10.png')
        await pg.evaluate("""() => { window.__game.setView('utility'); }"""); await pg.wait_for_timeout(1800); await pg.screenshot(path='s_util.png')
        await pg.evaluate("""() => { window.__game.setView('solar'); }"""); await pg.wait_for_timeout(1800); await pg.screenshot(path='s_solar.png')
        # cause boom: short L to N on outlet
        await pg.evaluate("""() => { const g=window.__game; g.setView('kitchen'); g.addWire('outRice.L','outRice.N','2.0'); }"""); await pg.wait_for_timeout(300); await pg.screenshot(path='s_short.png')
        await pg.evaluate("""() => { const g=window.__game; g.setView('utility'); }"""); await pg.wait_for_timeout(1700)
        await pg.evaluate("""() => { const g=window.__game; g.addWire('meter.L','inv.outL','14'); }"""); await pg.wait_for_timeout(350); await pg.screenshot(path='s_boom.png')
        await pg.wait_for_timeout(2000); await pg.screenshot(path='s_boom2.png')
        print('ERR', errs[:10]); print(await pg.evaluate('()=>[...document.querySelectorAll(".goal")].map(e=>e.className+":"+e.textContent).join(" | ")')); print(await pg.evaluate('()=>JSON.stringify([window.__game.st.mv, window.__game.st.goalsDone, window.__game.st.time, window.__game.st.stats])'))
        await b.close()
asyncio.run(main())
