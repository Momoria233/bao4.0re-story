// Optional integration checks. Playwright and a local Chromium browser are required.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const folder=path.resolve(__dirname,'../build/checks');
const url=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
fs.mkdirSync(folder,{recursive:true});
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH, args:['--disable-background-networking','--disable-sync']});
  try {
    const page=await browser.newPage({offline:true,viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',r=>{if(!/ABORTED/.test(r.failure().errorText))errors.push(r.url())});
    page.setDefaultTimeout(4500);
    await page.goto(url);
    assert.equal(await page.locator('nav a').count(),8);
    await page.screenshot({path:path.join(folder,'home.png')});
    await page.locator('nav a').nth(2).click();
    await page.frameLocator('iframe').locator('.dialog').waitFor();
    const box=await page.locator('iframe').boundingBox();
    assert.ok(box.height>box.width);
    await page.goto(new URL('reader.html',url).href);
    const click=s=>page.locator(s).click();
    const snap=async file=>{
      await page.evaluate(async()=>{await Promise.all([...document.images].map(el=>el.decode()));await document.fonts.ready;});
      await page.screenshot({path:path.join(folder,file+'.jpg'),quality:92,animations:'disabled'});
    };
    await snap('opening');
    await click('.dialog');
    await click('#menu');
    await snap('menu');
    await click('#log');
    assert.equal(await page.locator('.backlog-line').first().locator('.log-name').count(),0);
    await page.locator('.backlog-line').first().click();
    await click('#menu');
    await click('#skip');
    await click('#menu');
    await click('#settings');
    await click('#motion');
    await click('.panel-close');
    await click('#menu');
    await click('#hide');
    assert.ok(await page.locator('.reader-dock').isHidden());
    await click('.reader-stage');
    await click('#auto');
    const first=await page.locator('.line').textContent();
    await page.waitForFunction(t=>document.querySelector('.line').textContent!==t,first,{timeout:8000});
    await click('#auto');
    const last=await page.locator('.line').textContent();
    await page.reload();
    assert.equal(await page.locator('.line').textContent(),last);
    await click('#menu');
    await click('#list');
    assert.equal(await page.locator('.chapters button').count(),8);
    await snap('contents');
    await page.locator('.chapters button').nth(1).click();
    for(let i=0;i<22;i++) await page.locator('.dialog').dispatchEvent('click');
    await snap('choice');
    assert.equal(await page.locator('.choice').count(),2);
    await page.locator('.choice').nth(1).click();
    assert.match(await page.locator('.line').textContent(),/能量轨迹/);
    await page.reload();
    assert.match(await page.locator('.line').textContent(),/能量轨迹/);
    await click('#menu');
    await click('#settings');
    await click('#restart');
    const result=await page.evaluate(()=>{
      let lines=0,stops=0,photos=new Set(),stages=[];
      for(const key of ids) {
        openChapter(key,true);
        while(!done && lines<900) {
          if(!full)reveal();
          if(document.querySelector('.speaker').textContent!==(current.speaker||'')) throw Error('speaker '+key+pos);
          if(document.querySelector('.line').textContent!==current.text) throw Error(key+pos);
          const bg=current.background.split('/').pop().split('.')[0];
          if(!photos.has(bg))stages.push([key,pos,bg]);
          photos.add(bg);lines++;
          if(pending()){stops++;document.querySelector('.choice').click()}
          else advance();
        }
        if(!done)throw Error('chapter stuck');
      }
      return {lines,stops,stages};
    });
    console.log('Read through',result.lines,result.stops,result.stages.length);
    assert.equal(result.stops,1);
    assert.equal(result.stages.length,25);
    assert.equal(await page.locator('#next').textContent(),'从序章重读');
    await page.evaluate(()=>openChapter('beacons'));
    await click('#alternate');
    assert.match(await page.locator('#chapter').textContent(),/结局 B/);
    await page.evaluate(()=>openChapter('ending-a'));
    assert.equal(await page.locator('#next').textContent(),'从序章重读');
    await click('#next');
    assert.equal(await page.evaluate(()=>id),'arrival');
    for(const [w,h] of [[390,844],[844,390],[416,715],[1440,900]]) {
      await page.setViewportSize({width:w,height:h});
      for(const [key,index,bg] of result.stages) {
        if(w===416 && !['9273','9389','9178'].includes(bg))continue;
        if(w===1440 && !['9273','9444','9411','9048','9389','9178'].includes(bg))continue;
        await page.evaluate(([key,index])=>{openChapter(key);pos=index;done=false;render(true)},[key,index]);
        await snap(w+'-'+bg);
        assert.ok(await page.locator('#warning').isHidden());
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Reader controls, resume, branching and screenshots passed.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
