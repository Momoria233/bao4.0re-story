const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const story = path.resolve(__dirname, '../story');
const desktop = path.join(story, 'game/figure');
const mobile = path.join(story, 'assets/mobile/figure');
fs.mkdirSync(desktop, { recursive:true });
fs.mkdirSync(mobile, { recursive:true });
const hashes = {};
for (const name of ['kei', 'arisu']) {
  const original = path.join(story, 'assets', name + '.png');
  const png = path.join(desktop, name + '.png');
  // Preserve full-resolution RGBA, including partially transparent pixels.
  execFileSync('magick', [original, '-trim', '+repage', '-strip', '-define', 'png:color-type=6', png]);
  execFileSync('magick', [png, '-resize', '1080x>', '-quality', '90', '-define', 'webp:method=6',
    path.join(mobile, name + '.webp')]);
  hashes[name + '.png'] = createHash('sha256').update(fs.readFileSync(png)).digest('hex');
}
fs.writeFileSync(path.join(mobile, 'sources.json'), JSON.stringify(hashes, null, 2) + '\n');
