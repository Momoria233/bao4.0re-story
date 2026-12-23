const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const {output,assets}=require('./compile-story.cjs').build(root,{webPreview:true});
const dir=path.join(root,'story/assets/preview');
fs.mkdirSync(dir,{recursive:true});
const files=new Set();
for(const chapter of Object.values(output)) for(const frame of chapter.frames) {
  files.add(frame.background);
  for(const actor of frame.figures) files.add(actor.src);
}
const hashes={};
for(const file of files) {
  const name=path.basename(file);
  const photo=/^\d+\.jpg$/.test(name);
  const source=photo ? path.join(root,'story/assets/photos',name) : assets.get(file.slice(7));
  const figure=file.includes('/figure/');
  const dest=path.join(dir,path.parse(name).name+'.webp');
  execFileSync('magick',[source,'-resize',figure?'760x850>':'1440x1440>','-strip','-quality',figure?'83':'78',
    '-define','webp:method=5','-define','webp:target-size='+(figure?62000:115000),dest]);
  hashes[name]=createHash('sha256').update(fs.readFileSync(source)).digest('hex');
}
fs.writeFileSync(path.join(dir,'sources.json'),JSON.stringify(hashes,null,2)+'\n');
