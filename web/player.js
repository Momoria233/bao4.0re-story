'use strict';
const $ = selector => document.querySelector(selector);
const root = $('.reader');
const art = $('.reader-bg');
const stage = $('.reader-stage');
const ids = Object.keys(chapters);
const groups = {
  kei:'勇者小队', arisu:'游戏开发部', t:'夏莱', team:'勇者小队',
  arona:'什亭之匣', plana:'什亭之匣', pair:'什亭之匣', rio:'研讨会',
  himari:'千年科学学园', momoi:'游戏开发部', midori:'游戏开发部'
};
const storageKey = 'bao-adventure-v1:' + location.pathname.replace(/reader\.html$/,new URLSearchParams(location.search).has('index')?'index.html':'');
const settings = {size:17, delay:30, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
let book = {progress:{},settings};
try {
  const old = JSON.parse(localStorage.getItem(storageKey));
  if (old && old.progress && typeof old.progress === 'object') {
    Object.assign(settings,old.settings);
    book = {...old,settings};
  }
} catch { /* Session-only reading is available without storage. */ }
let id, entry, route, pos, current, done, full, auto = false, clean = false, panel = '';
let typing, timer;
const pending = () => !done && route.pending && pos === route.frames.length-1;
const nextId = () => id.startsWith('ending-') ? null : ids[ids.indexOf(id)+1];
const title = m => (m.no==='序' ? '序章' : m.id.startsWith('ending-') ? '结局 '+m.no : '第 '+m.no+' 幕')+'　'+m.title;
function warn(text) {
  $('#warning').textContent=text;
  $('#warning').hidden=false;
}
function save() {
  Object.assign(entry,{pos,done,known:Math.max(pos,entry.known)});
  book.last=id;
  try { localStorage.setItem(storageKey,JSON.stringify(book)); }
  catch { warn('浏览器未允许保存进度，本次可继续阅读。'); }
}
// Keep only the current chapter's decoded images alive between scene changes.
let chapterImages=[];
async function loadChapter(part) {
  const urls=new Set();
  for(const frame of part.frames) {
    if(frame.background) urls.add(frame.background);
    for(const actor of frame.figures) urls.add(actor.src);
  }
  const bar=$('#loading-bar');
  bar.max=urls.size;
  bar.value=0;
  $('#loading-percent').textContent='0%';
  $('#loading-title').textContent=title(part.meta);
  $('#loading-status').textContent='正在加载';
  $('#retry').hidden=true;
  $('#loading').hidden=false;
  root.hidden=true;
  chapterImages=[];
  let active=true, timeout;
  try {
    const images=Array.from(urls,async url=>{
      const image=new Image();
      image.src=url;
      await image.decode();
      if(active) {
        bar.value++;
        $('#loading-percent').textContent=Math.floor(100*bar.value/bar.max)+'%';
      }
      return image;
    });
    chapterImages=await Promise.race([
      Promise.all(images),
      new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('timeout')),45000);})
    ]);
  } finally {
    active=false;
    clearTimeout(timeout);
  }
}
async function openChapter(key,restart=false) {
  clearInterval(typing);
  clearTimeout(timer);
  auto=false;
  try {
    await loadChapter(chapters[key]);
  } catch {
    $('#loading-status').textContent='素材加载失败，请重试';
    $('#retry').hidden=false;
    $('#retry').onclick=()=>openChapter(key,restart);
    return;
  }
  $('#loading').hidden=true;
  root.hidden=false;
  id=key;
  if(parent!==window) parent.postMessage({chapter:key},'*');
  const part=chapters[id];
  let mark=book.progress[id];
  if(restart || !mark || mark.revision!==part.revision) {
    const known=mark?.revision===part.revision ? mark.known : 0;
    mark=book.progress[id]={revision:part.revision,pos:0,known,answers:{}};
  }
  entry=mark;
  route=storyRoute(part.frames,entry.answers);
  pos=Math.max(0,Math.min(entry.pos,route.frames.length-1));
  done=!!entry.done && !route.pending;
  auto=false;
  panel='';
  clean=false;
  $('#chapter').textContent=title(part.meta);
  document.title=part.meta.title+' · 勇者日志';
  render(true);
}
function layout() {
  if(root.hidden) return;
  const key=current.background.split('/').pop().split('.')[0];
  const framed=!!framing[key] && !clean;
  stage.classList.toggle('photo-stage',framed);
  const foot=Math.max(6,parseFloat(getComputedStyle($('.reader-dock')).paddingBottom)||0);
  const crop=framed ? compose(key,innerWidth,innerHeight,settings.size,foot) : null;
  art.style.cssText=crop?.image || '';
  $('.photo-shade').style.cssText=crop?.shade || 'display:none';
}
function schedule() {
  clearTimeout(timer);
  if(auto && full && !panel && !clean && !pending() && !done && !document.hidden) {
    timer=setTimeout(advance,Math.max(1700,current.text.length*115));
  }
}
function controls() {
  root.classList.toggle('clean',clean);
  root.classList.toggle('choosing',!!pending());
  root.classList.toggle('reduced',settings.reduced);
  root.style.setProperty('--line-size',settings.size+'px');
  $('.reader-header').classList.toggle('menu-open',panel==='menu');
  $('.reader-header').hidden=done || (!!panel && panel!=='menu');
  $('#menu').setAttribute('aria-expanded',String(panel==='menu'));
  $('#auto').disabled=!!pending();
  $('#auto').classList.toggle('lit',auto);
  $('#auto').setAttribute('aria-pressed',String(auto));
  $('#skip').disabled=entry.known<=pos || !!pending();
  $('.menu-scrim').hidden=panel!=='menu';
  $('.reader-overlay').hidden=!panel || panel==='menu';
  $('.backlog').hidden=panel!=='log';
  $('.chapters').hidden=panel!=='list';
  $('.player-settings').hidden=panel!=='settings';
  $('.dialog').hidden=done;
  $('.reader-finish').hidden=!done;
  $('.advance').hidden=!full || !!pending() || !!panel;
  $('.choices').hidden=!pending();
  $('.fraction').textContent=(pos+1)+' / '+route.total;
  $('.read-percent').style.width=((pos+1)*100/route.total)+'%';
  layout();
  schedule();
}
function reveal() {
  clearInterval(typing);
  $('.line').textContent=current.text;
  full=true;
  controls();
}
function button(parent,cls,text,callback) {
  const el=document.createElement('button');
  el.className=cls;
  el.textContent=text;
  el.onclick=callback;
  parent.append(el);
  return el;
}
function render(instant=false) {
  clearInterval(typing);
  clearTimeout(timer);
  current=route.frames[pos];
  if (pending() || done) auto=false;
  if(art.getAttribute('src')!==current.background) art.src=current.background;
  const actors=$('.actors');
  actors.classList.toggle('solo',current.figures.length===1);
  actors.replaceChildren(...current.figures.map(person=>{
    const img=new Image();
    img.src=person.src;
    img.alt=person.id==='kei'?'凯伊':'爱丽丝';
    img.className='actor actor-'+person.id+' '+person.position+
      (!clean && current.actor && person.id!==current.actor?' listening':' speaking');
    return img;
  }));
  stage.classList.remove('dissolve','fade');
  if(!instant && !settings.reduced && current.transition) {
    void stage.offsetWidth;
    stage.classList.add(current.transition);
  }
  $('.speaker').textContent=current.speaker||'';
  $('.affiliation').textContent=groups[current.actor]||'';
  $('.dialog-scroll').scrollTop=0;
  const stack=$('.choice-stack');
  stack.replaceChildren();
  if(pending()) route.pending.labels.forEach((label,i)=>{
    button(stack,'choice','“'+label+'”',()=>{
      if(panel || !pending()) return;
      entry.answers[route.pending.key]=i;
      route=storyRoute(chapters[id].frames,entry.answers);
      pos++;
      render();
    });
  });
  if(done) {
    $('.finish-title').textContent=chapters[id].meta.title;
    $('.finish-caption').textContent=nextId()?'本章完':'全篇完';
    const chooseEnding=id==='beacons' && ids.includes('ending-b');
    $('#alternate').hidden=!chooseEnding;
    $('#next').textContent=chooseEnding?'结局 A':nextId()?'阅读下一章':'从序章重读';
  }
  save();
  if(instant || done || pending() || settings.reduced || !settings.delay) reveal();
  else {
    const chars=Array.from(current.text);
    let offset=0;
    full=false;
    $('.line').textContent='';
    controls();
    typing=setInterval(()=>{
      $('.line').textContent+=chars[offset++];
      if(offset>=chars.length) reveal();
    },settings.delay);
  }
}
function advance() {
  if(panel || done) return;
  if(clean) { clean=false; render(true); return; }
  if(pending()) return;
  if(!full) { reveal(); return; }
  if(pos===route.frames.length-1) done=true;
  else pos++;
  render();
}
function openPanel(name) {
  panel=name;
  if(!full) reveal();
  const labels={log:'对白回看',settings:'阅读设置',list:'章节目录'};
  $('#heading').textContent=labels[name]||'';
  if(name==='log') {
    const list=$('.backlog');
    list.replaceChildren();
    route.frames.slice(0,pos+1).forEach((frame,i)=>{
      const row=button(list,'backlog-line'+(i===pos?' current':''),'',()=>{
        panel=''; auto=false; pos=i; render(true);
      });
      if(frame.speaker) {
        const who=document.createElement('span');
        who.className='log-name';
        who.textContent=frame.speaker;
        row.append(who,document.createElement('br'));
      }
      row.append(frame.text+(frame.answer?'\n选择了「'+frame.answer+'」':''));
    });
  }
  if(name==='list') {
    const list=$('.chapters');
    list.replaceChildren();
    for(const key of ids) {
      const meta=chapters[key].meta;
      const mark=book.progress[key];
      const row=button(list,'backlog-line'+(id===key?' current':''),title(meta),()=>openChapter(key,mark?.done));
      const sub=document.createElement('span');
      sub.className='chapter-sub';
      sub.textContent=(mark?.done?'已读完 · ':mark?.pos?'继续阅读 · ':'')+meta.description;
      row.append(sub);
    }
  }
  if(name==='settings') {
    $('.text-sizes').replaceChildren();
    for(const size of [15,17,20]) {
      button($('.text-sizes'),'size-option'+(size===settings.size?' selected':''),String(size),()=>{
        settings.size=size; save(); openPanel('settings');
      });
    }
    $('#speed').value=settings.delay;
    $('#delay').textContent=settings.delay+' ms';
    $('#motion').checked=settings.reduced;
  }
  controls();
  if(name==='log') $('.backlog').scrollTop=$('.backlog').scrollHeight;
}
$('#speed').oninput=e=>{
  settings.delay=Number(e.target.value);
  $('#delay').textContent=settings.delay+' ms';
  save();
};
$('#motion').onchange=e=>{settings.reduced=e.target.checked; controls(); save();};
$('#restart').onclick=()=>openChapter(id,true);
$('#auto').onclick=()=>{panel='';auto=!auto;controls();};
$('#menu').onclick=()=>openPanel(panel?'':'menu');
$('#hide').onclick=()=>{auto=false;panel='';clean=true;render(true);};
$('#skip').onclick=()=>{panel='';pos=Math.min(entry.known+1,route.frames.length-1);render();};
$('#alternate').onclick=()=>openChapter('ending-b',true);
$('#next').onclick=()=>openChapter(nextId()||ids[0],true);
$('#directory').onclick=()=>openPanel('list');
for(const key of ['log','settings','list']) $('#'+key).onclick=()=>openPanel(key);
$('.menu-scrim').onclick=$('.panel-close').onclick=()=>openPanel('');
$('.reader-overlay').onclick=e=>{if(e.target===e.currentTarget)openPanel('');};
stage.onclick=$('.dialog').onclick=advance;
root.addEventListener('error',e=>{if(e.target.tagName==='IMG')warn('画面加载失败，请检查静态资源。');},true);
addEventListener('resize',layout);
document.addEventListener('visibilitychange',schedule);
addEventListener('keydown',e=>{
  if(root.hidden) return;
  if(e.key==='Escape') {
    if(clean) advance();
    else if(!done || panel)openPanel(panel?'':'menu');
  } else if(!panel && !e.repeat && [' ','Enter','ArrowRight'].includes(e.key) &&
      !(e.target.closest('button') && e.target.matches(':focus-visible') && e.key!=='ArrowRight')) {
    e.preventDefault();advance();
  }
});
const start=new URLSearchParams(location.search).get('chapter');
const initial=ids.includes(start)?start:ids.includes(book.last)?book.last:ids[0];
openChapter(initial,!!book.progress[initial]?.done);
if(parent!==window) document.querySelector('#home').onclick=e=>{e.preventDefault();parent.postMessage({home:true},'*');};
