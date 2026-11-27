import asyncio, os
from playwright.async_api import async_playwright
URL='file://'+os.path.abspath('dist/WattWise3D.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1400,'height':820})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        E=pg.evaluate
        await E("()=>window.__game.give(60000, ['kit','cutter','dmm','clamp','mc4','ladder','thermal','van'])")
        for tab in ['board','daily','home','biz','ach','quiz','style','story']:
            await pg.click(f'[data-tab="{tab}"]'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'm_{tab}.png')
        # quiz round
        await pg.click('[data-tab="quiz"]'); await pg.click('#quizGo'); await pg.wait_for_timeout(300)
        for i in range(5):
            await pg.click('#quiz [data-o="0"]'); await pg.wait_for_timeout(100); await pg.click('#qNext')
        print('quiz', await E("()=>[document.querySelector('#quiz').innerText.slice(0,60), window.__game.career.money]"))
        await pg.click('#qClose')
        # accept first job
        await pg.click('[data-tab="board"]'); await pg.wait_for_timeout(200); await pg.click('[data-job="0"]'); await pg.wait_for_timeout(800)
        await pg.screenshot(path='m_jobbrief.png'); await pg.click('#bGo'); await pg.wait_for_timeout(1500); await pg.screenshot(path='m_job.png')
        print('job', await E("()=>[window.__game.st.level.title, document.querySelector('#timer').innerText]"))
        # exam
        await E("()=>{const g=window.__game; g.meta.setTab('board');}")
        await E("()=>{const g=window.__game; g.loadLevel(g.makeHome(g.career)); document.querySelector('#bGo').click(); g.st.mv.nextDis = g.st.time; }")
        await pg.wait_for_timeout(2500); await pg.screenshot(path='m_home.png')
        await E("()=>{const g=window.__game; g.st.mv.nextDis = g.st.time; g.st.mv.storm=0;}")
        await pg.wait_for_timeout(400); await pg.screenshot(path='m_disaster.png')
        print('toasts', await E("()=>[...document.querySelectorAll('.toast')].map(t=>t.textContent).slice(0,4)"))
        print('ERR', errs[:6])
        await b.close()
asyncio.run(main())
