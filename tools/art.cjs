// Keep the entire camera composition for the web. Only the Ren'Py stage and
// the optional small JPGs use a fixed 3:2 crop.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { framing } = require('../web/framing');
process.chdir(path.resolve(__dirname, '../story'));
const hashes = {};
const webHashes = {};
fs.mkdirSync('assets/web',{recursive:true});
const run = (...args) => execFileSync('magick', args, { encoding:'utf8' });
for (const name of fs.readdirSync('assets/photos')) {
  const id = path.parse(name).name;
  const file = 'assets/photos/' + name;
  run(file,'-resize','2400x2400>','-strip','-quality','86','assets/web/'+id+'.webp');
  webHashes[name] = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const [w,h] = run('identify','-ping','-format','%w %h',file).split(' ').map(Number);
  const [x,y] = framing[id];
  const cw = Math.min(w,Math.round(h*1.5)), ch = Math.min(h,Math.round(w/1.5));
  const left = Math.max(0,Math.min(w-cw,Math.round(x*w-cw/2)));
  const top = Math.max(0,Math.min(h-ch,Math.round(y*h-ch*.38)));
  run(file,'-crop',cw+'x'+ch+'+'+left+'+'+top,'+repage','-resize','1080x720!',
    '-strip','-sampling-factor','4:4:4','-quality','93','game/background/'+name);
}
for (const name of fs.readdirSync('game/background')) {
  const file = 'game/background/'+name;
  run(file,'-resize','720x480','-strip','-quality','73','assets/mobile/'+name);
  hashes[name] = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
fs.writeFileSync('assets/web/sources.json', JSON.stringify(webHashes,null,2)+'\n');
fs.writeFileSync('assets/mobile/sources.json', JSON.stringify(hashes,null,2)+'\n');
