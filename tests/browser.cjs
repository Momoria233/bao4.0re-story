// Optional integration checks. Playwright and a local Chromium browser are required.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const folder=path.resolve(__dirname,'../build/checks');
const rootDir=path.resolve(__dirname,'../dist');
const url=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
fs.mkdirSync(folder,{recursive:true});
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH, args:['--disable-background-networking','--disable-sync']});
  try {
    // Delay the last asset and fail it once, without depending on a live site.
    const probe=await browser.newPage({viewport:{width:390,height:844}});
    let release,fail=true;
    const gate=new Promise(resolve=>{release=resolve});
    await probe.route('https://preview.test/**',async route=>{
      const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
      if(file.endsWith('night.webp') && fail){
        await gate;
        fail=false;
        return route.abort();
      }
      const source=path.join(rootDir,file);
      if(!fs.existsSync(source))return route.fulfill({status:404});
      await route.fulfill({path:source});
    });
    await probe.goto('https://preview.test/');
    await probe.evaluate(()=>localStorage.setItem('bao-adventure-v1:/',JSON.stringify({last:'ending-b',progress:{'ending-b':{done:true}}})));
    await probe.reload();
    assert.doesNotMatch(await probe.locator('nav').innerText(),/已读|在读|继续/);
    await probe.locator('nav a').last().click({noWaitAfter:true});
    const reader=probe.frameLocator('iframe');
    await reader.getByText('75%',{exact:true}).waitFor({timeout:5000});
    assert.ok(await reader.locator('.reader').isHidden());
    await probe.screenshot({path:path.join(folder,'loading.png')});
    release();
    await reader.locator('#retry').click({timeout:5000});
    await reader.locator('.dialog').waitFor({timeout:5000});
    assert.equal(await reader.locator('#loading-percent').textContent(),'100%');
    assert.equal(await probe.evaluate(()=>localStorage.getItem('bao-adventure-v1:/')),JSON.stringify({last:'ending-b',progress:{'ending-b':{done:true}}}));
    await probe.close();
    const page=await browser.newPage({offline:true,viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',r=>{if(!/ABORTED/.test(r.failure().errorText))errors.push(r.url())});
    page.setDefaultTimeout(4500);
    await page.goto(url);
    assert.equal(await page.locator('nav a').count(),8);
    assert.equal(await page.locator('main header').count(),0);
    await page.screenshot({path:path.join(folder,'home.png')});
    await page.locator('nav a').nth(2).click();
    await page.frameLocator('iframe').locator('.dialog').waitFor();
    const box=await page.locator('iframe').boundingBox();
    assert.ok(box.height>box.width);
    await page.goto(new URL('reader.html',url).href);
    const ready=()=>page.locator('.reader').waitFor();
    await ready();
    const click=s=>page.locator(s).click();
    const snap=async file=>{
      await page.evaluate(async()=>{await Promise.all([...document.images].map(el=>el.decode()));await document.fonts.ready;});
      await page.screenshot({path:path.join(folder,file+'.jpg'),quality:92,animations:'disabled'});
    };
    await snap('opening');
    const opening=await page.locator('.line').textContent();
    await click('.dialog');
    await click('#menu');
    await snap('menu');
    await click('#log');
    assert.equal(await page.locator('.backlog-line').first().locator('.log-name').count(),0);
    await page.locator('.backlog-line').first().click();
    await click('#menu');
    const slider=page.locator('#seek');
    assert.equal(await page.locator('#skip').count(),0);
    await slider.focus();
    await slider.press('End');
    assert.ok(await page.evaluate(()=>pos===route.total-1 && !done && current.text===document.querySelector('.line').textContent));
    await slider.press('Home');
    assert.equal(await page.locator('.line').textContent(),opening);
    await slider.press('ArrowRight');
    assert.equal(await slider.inputValue(),'2');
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
    assert.notEqual(await page.locator('.line').textContent(),opening);
    await page.reload();
    await ready();
    assert.equal(await page.locator('.line').textContent(),opening);
    await click('#menu');
    await click('#list');
    assert.equal(await page.locator('.chapters button').count(),8);
    await snap('contents');
    await page.locator('.chapters button').nth(1).click();
    await ready();
    const signalOpening=await page.locator('.line').textContent();
    await page.evaluate(()=>{settings.delay=0});
    await click('#menu');
    await slider.press('End');
    assert.ok(await page.evaluate(()=>pos===route.total-1 && !pending()));
    await slider.press('Home');
    await click('#menu');
    for(let i=0;i<22;i++) await page.locator('.dialog').dispatchEvent('click');
    await snap('choice');
    assert.equal(await page.locator('.choice').count(),2);
    await page.locator('.choice').nth(1).click();
    assert.match(await page.locator('.line').textContent(),/能量轨迹/);
    await click('#menu');
    await slider.press('End');
    await slider.fill('24');
    assert.match(await page.locator('.line').textContent(),/能量轨迹/);
    await slider.fill('23');
    await click('#menu');
    await page.locator('.choice').first().click();
    assert.doesNotMatch(await page.locator('.line').textContent(),/能量轨迹/);
    await click('#menu');
    await click('#list');
    await page.locator('.chapters button').nth(1).click();
    await ready();
    assert.equal(await page.locator('.line').textContent(),signalOpening);
    assert.deepEqual(await page.evaluate(()=>[pos,answers]),[0,{}]);
    await page.goto(new URL('reader.html?chapter=signal',url).href);
    await ready();
    await click('.dialog');
    await page.reload();
    await ready();
    assert.equal(await page.locator('.line').textContent(),signalOpening);
    await click('#menu');
    await click('#settings');
    await click('#restart');
    await ready();
    const result=await page.evaluate(async()=>{
      let lines=0,stops=0,photos=new Set(),stages=[];
      for(const key of ids) {
        await openChapter(key);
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
    const finishChapter=key=>page.evaluate(async key=>{
      await openChapter(key);
      if(pos!==0 || done) throw Error('Expected a fresh chapter');
      pos=route.frames.length-1;
      render(true);
      advance();
    },key);
    await finishChapter('beacons');
    await click('#alternate');
    await ready();
    assert.match(await page.locator('#chapter').textContent(),/结局 B/);
    await finishChapter('ending-a');
    assert.equal(await page.locator('#next').textContent(),'从序章重读');
    await click('#next');
    await ready();
    assert.equal(await page.evaluate(()=>id),'arrival');
    for(const [w,h] of [[390,844],[844,390],[416,715],[1440,900]]) {
      await page.setViewportSize({width:w,height:h});
      for(const [key,index,bg] of result.stages) {
        if(w===416 && !['9273','9389','9178'].includes(bg))continue;
        if(w===1440 && !['9273','9444','9411','9048','9389','9178'].includes(bg))continue;
        await page.evaluate(async([key,index])=>{
          await openChapter(key);
          if(route.pending && index>=route.frames.length){
            answers[route.pending.key]=0;
            route=storyRoute(chapters[key].frames,answers);
          }
          pos=index;
          render(true);
        },[key,index]);
        await snap(w+'-'+bg);
        assert.ok(await page.locator('#warning').isHidden());
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Reader controls, fresh starts, branching and screenshots passed.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
