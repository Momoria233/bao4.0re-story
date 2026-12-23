const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {build,buildSite} = require('../tools/compile-story.cjs');
const route = require('../web/story-route');
const {framing,compose} = require('../web/framing');
const root = path.resolve(__dirname,'..');
const {output,assets,chapters} = build(root);

test('Web preview offers ending B while the mini program keeps only A',()=>{
  assert.equal(chapters.length,8);
  assert.deepEqual(Object.keys(output),['arrival','signal','palace','hill','lake','beacons','ending-a']);
  assert.ok(!Array.from(assets.keys()).some(name=>name.includes('journal')));
  const result=buildSite(root);
  const body=fs.readFileSync(path.join(root,'dist/story.js'),'utf8');
  assert.doesNotMatch(body,/journal/);
  assert.ok(result.output['ending-b']);
  assert.match(result.output['ending-b'].frames.at(-1).text,/我们还在一起，故事就还可以继续/);
  assert.match(fs.readFileSync(path.join(root,'dist/index.html'),'utf8'),/还没有到最后一页/);
  for(const chapter of Object.values(result.output)) for(const f of chapter.frames) {
    for(const file of [f.background,...f.figures.map(a=>a.src)]) {
      assert.ok(file.startsWith('assets/'));
      assert.ok(fs.existsSync(path.join(root,'dist',file)));
    }
  }
});
test('The two puzzle replies rejoin the same story',()=>{
  const source=output.signal.frames;
  const {pending}=route(source);
  assert.equal(pending.labels.length,2);
  const [a,b]=[0,1].map(i=>route(source,{[pending.key]:i}));
  assert.equal(a.pending,null);
  assert.equal(b.pending,null);
  assert.notEqual(a.frames[pending.key+1].text,b.frames[pending.key+1].text);
  assert.deepEqual(a.frames.slice(pending.key+2),b.frames.slice(pending.key+2));
});
test('The journey uses the selected photos and preserves its last line',()=>{
  const photos=new Set();
  for(const {frames} of Object.values(output)) for(const frame of frames){
    const name=path.basename(frame.background,'.jpg');
    if(!/^\d+$/.test(name))continue;
    photos.add(name);
    assert.ok(framing[name]);
    for(const [w,h] of [[416,715],[390,844],[844,390],[1440,900]]) {
      assert.doesNotMatch(compose(name,w,h,17,6).image,/NaN|Infinity/);
    }
  }
  assert.equal(photos.size,17);
  const end=output['ending-a'].frames.at(-1);
  assert.match(end.text,/下一次冒险/);
  assert.match(end.background,/9489.jpg/);
  assert.match(output.lake.frames.find(f=>f.text.includes('天童凯伊')).background,/9389.jpg/);
  assert.match(output.arrival.frames.find(f=>f.text.includes('勇者日志”四个字')).background,/9477.jpg/);
});
