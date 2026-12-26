// The .rpy files are the source. Only static, allow-listed statements reach the website.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function lines(source, filename) {
  const result = [];
  source.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((line, index) => {
    const at = filename + ':' + (index + 1);
    let quote = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quote) {
        if (c === '\\') i++;
        else if (c === quote) quote = '';
      } else if (c === '#') {
        line = line.slice(0, i);
        break;
      } else if (c === '"' || c === "'") quote = c;
    }
    if (!line.trim()) return;
    assert.ok(!quote, at + ' · 字符串未闭合，请将一句写在一行内');
    assert.ok(!/^\s*\t/.test(line), at + ' · 请用空格缩进');
    result.push({ at, indent:line.length - line.trimStart().length, text:line.trim() });
  });
  return result;
}

function literal(value, at) {
  assert.match(value, /^(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')$/, at + ' · 需要带引号的纯文本');
  const text = value.slice(1, -1).replace(/\\(.)|\[\[?|\{\{?/g, (token, escaped) => {
    if (escaped) {
      assert.ok('n"\'\\'.includes(escaped), at + ' · 不支持转义 ' + token);
      return escaped === 'n' ? '\n' : escaped;
    }
    assert.ok(token.length === 2, at + ' · 暂不支持插值或文本标签，字面符号请写两次');
    return token[0];
  });
  assert.ok(text.trim(), at + ' · 文本不能为空');
  return text;
}

function definitions(source, asset) {
  const speakers = new Map();
  const images = new Map();
  for (const { text, indent, at } of lines(source, 'script.rpy')) {
    assert.equal(indent, 0, at + ' · 声明不应缩进');
    let match = /^define (\w+) = Character\((["'].*?["'])(?:,\s*image=["'](\w+)["'])?(?:,\s*color=["'](#[\da-fA-F]{6})["'])?\)$/.exec(text);
    if (match) {
      const [, id, name, actor, color] = match;
      assert.ok(!speakers.has(id), at + ' · 角色重复 ' + id);
      speakers.set(id, { speaker:literal(name,at), actor:actor || id, color:color || '' });
      continue;
    }
    match = /^image (\w+(?: \w+)*) = (.+)$/.exec(text);
    assert.ok(match, at + ' · 只支持 define ... = Character(...) 或 image ... = "路径"');
    const [, key, file] = match;
    assert.ok(!images.has(key), at + ' · 图片重复 ' + key);
    // Ren'Py uses stage pixels. The web reader handles layout in CSS.
    const sized = /^Transform\(("[^"]+"|'[^']+'),\s*xysize=\([1-9]\d*,\s*[1-9]\d*\)\)$/.exec(file);
    images.set(key, asset('image',literal(sized ? sized[1] : file,at),at));
  }
  return { speakers, images };
}

function say({text, at}, speakers) {
  const match = /^(?:(\w+)\s+)?(["'].*)$/.exec(text);
  assert.ok(match, at + ' · 不支持的指令或对白格式 ' + text);
  const person = match[1] ? speakers.get(match[1]) : { speaker:'', actor:'', color:'' };
  assert.ok(person, at + ' · 未定义角色 ' + match[1]);
  return { ...person, text:literal(match[2],at) };
}

// A menu is a local conversation. Replies rejoin the same stage at the following line.
function menu(rows, speakers, at) {
  assert.ok(rows[0]?.indent === 8, at + ' · menu 需要缩进的提示语');
  const caption = say(rows[0],speakers);
  const options = [];
  for (const row of rows.slice(1)) {
    if (row.indent === 8 && row.text.endsWith(':')) {
      options.push({ label:literal(row.text.slice(0,-1),row.at), replies:[] });
    } else {
      assert.ok(options.length && row.indent === 12, row.at + ' · 选项下只支持缩进的对白和旁白');
      options[options.length - 1].replies.push(say(row,speakers));
    }
  }
  assert.ok(options.length >= 2 && options.every(item => item.replies.length), at + ' · 至少两个选项，每项需要回应');
  return { ...caption, options };
}

function compileScene(source, filename, defs, asset, label = path.parse(filename).name) {
  const rows = lines(source,filename);
  const header = rows.shift();
  assert.ok(header?.indent === 0 && header.text === 'label ' + label + ':', filename + ':1 · 需要 label ' + label + ':');
  const frames = [];
  const figures = new Map();
  let background = '', music = '', effect = '', transition = '';
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const { at, indent } = row;
    assert.equal(indent,4,at + ' · 章节内语句缩进 4 个空格');
    let text = row.text;
    if (text === 'return') {
      assert.equal(i,rows.length - 1,at + ' · return 后不能再有语句');
      break;
    }
    const blend = /(?:^| )with (dissolve|fade)$/.exec(text);
    if (blend && /^(scene|show|hide|with) /.test(text)) {
      transition = blend[1];
      text = text.slice(0,blend.index);
      if (!text) continue;
    }
    const drawing = /^(scene|show) (\w+(?: \w+)*?)(?: at (left|center|right))?$/.exec(text);
    if (drawing) {
      const [, command, image, position] = drawing;
      const src = defs.images.get(image);
      assert.ok(src, at + ' · 未声明图片 ' + image);
      if (command === 'scene') {
        assert.ok(!position, at + ' · 背景不指定站位');
        figures.clear();
        background = src;
      } else {
        const id = image.split(' ')[0];
        figures.set(id,{ id, src, position:position || figures.get(id)?.position || 'center' });
      }
      continue;
    }
    const hide = /^hide (\w+)$/.exec(text);
    if (hide) {
      assert.ok(figures.delete(hide[1]), at + ' · 该立绘尚未登场 ' + hide[1]);
      continue;
    }
    const play = /^play (music|sound) (.+)$/.exec(text);
    if (play) {
      const src = asset(play[1],literal(play[2],at),at);
      if (play[1] === 'music') music = src;
      else effect = src;
      continue;
    }
    if (text === 'stop music') { music = ''; continue; }
    let speech;
    if (text === 'menu:') {
      const start = i + 1;
      while (rows[i + 1]?.indent > 4) i++;
      speech = menu(rows.slice(start,i + 1),defs.speakers,at);
    } else speech = say(row,defs.speakers);
    frames.push({ ...speech, background, music, effect, transition, figures:Array.from(figures.values()) });
    effect = transition = '';
  }
  assert.ok(frames.length, filename + ' · 缺少剧情内容');
  assert.equal(rows.at(-1)?.text,'return', filename + ' · 请用 return 结束章节');
  return { revision:createHash('sha256').update(JSON.stringify(frames)).digest('hex').slice(0,12), frames };
}

function build(root, {webPreview=false}={}) {
  const source = path.join(root,'story/game');

  const { title, chapters } = JSON.parse(fs.readFileSync(path.join(root,'story/chapters.json'),'utf8'));
  const assets = new Map();
  function asset(kind,name,at) {
    const formats = {
      image:/^(?:background|figure)\/[\w-]+\.(?:jpg|png)$/,
      music:/^bgm\/[\w-]+\.mp3$/,
      sound:/^vocal\/[\w-]+\.mp3$/
    };
    assert.match(name,formats[kind],at + ' · 不支持素材路径 ' + name);
    const file = path.join(source,name);
    assert.ok(fs.existsSync(file) && fs.statSync(file).isFile(),at + ' · 缺少素材 ' + name);
    assets.set(name,file);
    return 'assets/' + name;
  }
  const defs = definitions(fs.readFileSync(path.join(source,'script.rpy'),'utf8'),asset);
  const output = {};
  for (const {id,file,no,title:chapterTitle,description,internal,web} of chapters) {
    assert.match(file,/^[a-z]\w*\.rpy$/,'章节文件名不正确');
    assert.ok(!Object.hasOwn(output,id) && /^[a-z][\w-]*$/.test(id),'章节 ID 重复或无效 ' + id);
    const scene = fs.readFileSync(path.join(source,'scene',file),'utf8');
    const compiled = compileScene(scene,file,defs,asset);
    if (!internal || (webPreview && web===true)) output[id] = { meta:{id,no,title:chapterTitle,description,storyTitle:title}, ...compiled };
  }
  for (const id of ['arrival','signal','ending-a']) assert.ok(output[id],'缺少活动章节 ' + id);
  return { title, chapters, assets, output };
}

// Ren'Py uses 3:2 JPEGs. The web and WeChat readers crop the full source.
function readerSource(root,name,file) {
  if (name==='steel.jpg') return path.join(root,'story/assets/artwork/steel.png');
  if (/^\d+\.jpg$/.test(name)) return path.join(root,'story/assets/photos',name);
  return file;
}

function buildSite(root) {
  const compiled = build(root,{webPreview:true});
  const web = path.join(root,'web');
  const dist = path.join(root,'dist');
  const copy = (from,name) => {
    const target = path.join(dist,name);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.copyFileSync(from,target);
  };
  const published = new Map();
  const photoVersions = path.join(root,'story/assets/web');
  const figureVersions = path.join(root,'story/assets/mobile/figure');
  const hashes = dir => JSON.parse(fs.readFileSync(path.join(dir,'sources.json'),'utf8'));
  const versions = {...hashes(photoVersions),...hashes(figureVersions)};
  const preview=path.join(root,'story/assets/preview');
  const light=hashes(preview);
  function publish(file) {
    if(!file || !file.startsWith('assets/')) return file;
    if(published.has(file)) return published.get(file);
    const name=path.basename(file);
    const photo=/^\d+\.jpg$/.test(name);
    const master=readerSource(root,name,compiled.assets.get(file.slice('assets/'.length)));
    const webp=path.join(photo?photoVersions:figureVersions,path.parse(name).name+'.webp');
    const digest=createHash('sha256').update(fs.readFileSync(master)).digest('hex');
    const small=path.join(preview,path.parse(name).name+'.webp');
    const optimized=light[name]===digest && fs.existsSync(small) ? small :
      versions[name]===digest && fs.existsSync(webp) ? webp : null;
    const target=optimized ? file.replace(/\.(jpg|png)$/,'.webp') : file.replace(/\.[^.]+$/,path.extname(master));
    const signature=createHash('sha256').update(fs.readFileSync(optimized || master)).digest('hex').slice(0,12);
    const dest=target.replace('assets/','assets/'+signature+'/');
    copy(optimized || master,dest);
    published.set(file,dest);
    published.set(dest,dest);
    return dest;
  }
  for (const {frames} of Object.values(compiled.output)) {
    for (const frame of frames) {
      frame.background=publish(frame.background);
      for (const actor of frame.figures) actor.src=publish(actor.src);
    }
  }
  for (const file of ['reader.html','player.js','reader.css','framing.css','site.css',
    'icons/log.svg','icons/eye.svg','icons/settings.svg']) copy(path.join(web,file),file);
  const directory=Object.entries(compiled.output).map(([id,{meta}])=>({id,no:meta.no,title:meta.title}));
  const home=fs.readFileSync(path.join(web,'index.html'),'utf8');
  fs.writeFileSync(path.join(dist,'index.html'),home.replace('/*DIRECTORY*/',()=>JSON.stringify(directory).replaceAll('<','\\u003c')));
  // Classic scripts also work when opening dist/index.html directly from disk.
  const wrap = file => '(()=>{const module={};\n'+fs.readFileSync(path.join(web,file),'utf8')+'\nreturn module.exports;})()';
  const script = 'const chapters = '+JSON.stringify(compiled.output)+';\n'+
    'const storyRoute = '+wrap('story-route.js')+';\nconst {compose,framing} = '+wrap('framing.js')+';\n';
  fs.writeFileSync(path.join(dist,'story.js'),script);
  return compiled;
}

if (require.main === module) {
  try {
    const result = buildSite(path.resolve(__dirname,'..'));
    console.log('Compiled ' + result.chapters.length + ' Ren’Py chapters and ' + result.assets.size + ' assets.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { build, buildSite, compileScene, definitions, readerSource };
