const assert = require('node:assert/strict')
const {chromium} = require('playwright-core')
const server = require('./api.cjs').createServer()
server.listen(0,'127.0.0.1', async () => {
  let browser
  try {
    browser = await chromium.launch({channel:'chrome'})
    const p=await browser.newPage()
    p.setDefaultTimeout(12000)
    const errors=[]
    p.on('pageerror', e=>errors.push(e.message))
    const url='http://127.0.0.1:'+server.address().port
    await p.goto(url,{waitUntil:'domcontentloaded'})
    await p.waitForSelector('.hero')
    await p.click('.hero button')
    for(const route of ['saved','games','giveaways','calendar','upcoming','alerts','news','home']){
      await p.click('nav a[href="#'+route+'"]')
      await p.waitForSelector('[data-page="' + route + '"] article')
      if(route==='saved'){
        await p.reload({waitUntil:'domcontentloaded'})
        await p.waitForSelector('[data-page="saved"] article')
        assert.equal(await p.locator('article').count(),1)
      }
      if(route==='news') await p.waitForSelector('article a[href*="news.blizzard.com"]')
      console.log(route,await p.locator('article').count(),await p.locator('h3').first().textContent())
      if(route==='games'){await p.selectOption('select',{index:1});await p.waitForSelector('article')}
    }
    await p.setViewportSize({width:390,height:850})
    assert.equal(await p.evaluate(()=>document.body.scrollWidth),390)
    console.log(await p.evaluate(()=>[document.body.scrollWidth,document.querySelector('.hero img').naturalWidth]))
    await p.goto(url+'/docs')
    await p.waitForSelector('.opblock')
    assert.equal(await p.locator('.opblock').count(),7)
    assert.deepEqual(errors,[])
    console.log('swagger',await p.locator('.opblock').count())
  } catch(e){console.error(e);process.exitCode=1}
  finally {await browser?.close();server.closeAllConnections();server.close()}
})
