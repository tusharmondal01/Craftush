'use strict';
const $ = id => document.getElementById(id);
const profiles = {
  android: { name:'Android', w:390, h:844, edge:10 },
  iphone: { name:'iPhone', w:393, h:852, edge:12 },
  tablet: { name:'Tablet', w:820, h:1180, edge:20 },
  desktop: { name:'Desktop', w:1440, h:900, edge:16 }
};
const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
const nodes = selector => Array.from(document.querySelectorAll(selector));
const episodes = {
  top1:['Social media pe reach kaise badhayein?', 0, '2:45', 'Top 10 · #1'],
  top2:['Creative block kaise door karein?', 1, '3:12', 'Top 10 · #2'],
  trading66:['Trading chart kaise padhein?', 3, '3:10', 'Advanced trading · Ch. 66'],
  trading67:['Chart reading ki 3 galtiyan', 4, '2:15', 'Advanced trading · Ch. 67'],
  bill46:['Bills ka budget kaise banayein?', 5, '2:20', 'Bill payments · Ch. 46'],
  bill47:['Ghar ke bills kaise track karein?', 2, '3:00', 'Bill payments · Ch. 47'],
  bill48:['Bill calendar kaise banayein?', 6, '2:35', 'Bill payments · Ch. 48'],
  auto39:['Car insurance mein IDV kya hai?', 7, '2:50', 'Owner’s guide · Ch. 39'],
  cover:['Bill payments', 5, '', 'Track cover'],
  video:['Ghar ke bills kaise track karein?', 8, '3:00', 'Lesson poster'],
  next:['Bill calendar kaise banayein?', 6, '2:35', 'Up next']
};
const chapters=['trading66','trading67','bill46','bill47','bill48','auto39'];
const screens = {
  home:{ slots:['top1','top2','hero',...chapters], initial:'top1' },
  first:{ slots:['hero','top1','top2',...chapters], initial:'hero' },
  browse:{ slots:chapters, initial:'trading66' },
  track:{ slots:['cover','bill46','bill47','bill48'], initial:'bill47' },
  player:{ slots:['video','next'], initial:'video' },
  complete:{ slots:['next'], initial:'next' },
  liked:{ slots:['top1','top2','trading66','bill47','bill48','auto39'], initial:'top1' }
};
let device='android', scene='home', placement='top1', upload=null, revision=0, zoom=null;
function details(id) {
  if(id==='hero') return scene==='first'
    ?[...episodes.auto39.slice(0,3),'Start here']
    :[...episodes.bill47.slice(0,3),'Continue watching'];
  return episodes[id];
}
function caption(id) {
  return `<span class="caption ${placement===id?'editable':''}">${details(id)[0]}</span>`;
}
// Each image is a selectable surface. Local text and file names are always set via textContent.
function tile(id, style='', extra='', timed=true) {
  const [,art,time,label]=details(id);
  const active=placement===id;
  return `<button type="button" class="tile ${style} ${active?'target':''}" data-pick="${id}" aria-label="Preview in ${label}" aria-pressed="${active}" title="${label}">
    <span class="art art-${Math.floor(art/3)}" style="--column:${(art%3)*50}%"></span>
    ${active?'<img alt="Your thumbnail" hidden>':''}
    ${extra}
    ${active?'<i class="play"></i>':''}
    ${timed?'<span class="time">'+time+'</span>':''}
  </button>`;
}
function heading(title,count) {
  return `<div class="section-name">${title}${count?'<span>('+count+')</span>':''}<small>${count?'See':'View'} all <i></i></small></div>`;
}
function row(id) {
  const n=id.slice(-2);
  const note=({bill46:'<span class="done"> · ✓ Watched</span>',bill47:'<span class="remaining"> · 1:48 left</span>',bill48:scene==='track'?' · Up next':''})[id]||'';
  return `<div class="episode">
    ${tile(id,'row-image',id==='bill47'?'<span class="progress"></span>':'')}
    <div class="episode-copy">${caption(id)}<div>Ch. ${n}${note}</div></div>
    <span class="save ${id==='trading66'?'marked':''}">${icon('bookmark')}</span>
  </div>`;
}
function trackList(){
  return `<div class="track-groups">${[['Advanced trading',59,0,2],['Bill payments',31,2,5],['Owner’s guide',20,5,6]]
    .map(([name,count,start,end])=>'<section>'+heading(name,count)+chapters.slice(start,end).map(row).join('')+'</section>').join('')}</div>`;
}
function ranks(liked=false) {
  const cards=liked?screens.liked.slots:['top1','top2'];
  return `<div class="rank-grid">${cards.map((id,i)=>'<div>'+tile(id,'rank-tile',liked?'':'<span class="number">#'+(i+1)+'</span>')+caption(id)+'</div>').join('')}</div>`;
}
function hero() {
  const returning=scene==='home';
  return tile('hero','hero '+(returning?'continue':'begin'),`
    <span class="hero-text"><small>${icon(returning?'recent':'magic')}${returning?'Continue watching':'Start here'}</small>
    ${caption('hero')}<span class="action-line"><b><i></i>${returning?'Resume':'Play now'}</b>${returning?'1:48 left':'2:50'}</span></span>
    ${returning?'<span class="progress"></span>':''}`,false);
}
const banner=`<div class="banner" aria-label="Sample advertising space"><div><small>◯ &nbsp;SkillZi</small><strong>Learn in minutes</strong><b>Short lessons. Practical skills.</b><span>Pick a topic and start learning today.</span><i></i></div></div>`;
const strip=`<div class="banner narrow" aria-label="Sample advertising space"><div><b>Get the app</b><i></i><span>Short lessons on the go<strong>INSTALL</strong></span></div></div>`;
const nav=`<div class="bottom-nav">${[['house','Home'],['feed','Feed'],['magic','AI'],['glasses','Sky'],['user','My SkillZi']].map(([glyph,name])=>'<span>'+icon(glyph)+name+'</span>').join('')}</div>`;
function home() {
  const chips=[['all','All tracks'],['money','Money'],['health','Health'],['car','Auto']];
  return `<div class="welcome">Hi, Tushar! <span class="stars">✦</span><span class="wallet">${icon('wallet')} ₹1</span></div>
    ${banner}<div class="find">${icon('search')}Search skills, tracks or videos</div>
    <div class="featured"><div>${hero()}<div class="filters">${chips.map(([glyph,name])=>'<span>'+icon(glyph)+name+'</span>').join('')}</div></div>
    <section class="top10">${heading('Top 10 videos')}${ranks()}</section></div>
    ${trackList()}`;
}
function track() {
  const cover=tile('cover','cover',`<span class="hero-text">${caption('cover')}<small>1 of 31 lessons complete</small>
    <span class="progress"></span><b><i></i>Resume Ch. 47</b></span>`,false);
  return `${strip}<div class="bar">${icon('arrow')}<strong>Track details</strong>${icon('search')}</div>
    <div class="track-grid">${cover}<section><div class="tabs"><b>All lessons</b><span>Unwatched</span><span>Saved</span></div>
    ${chapters.slice(2,5).map(row).join('')}</section></div>`;
}
function player() {
  const controls=`<span class="subtitles"><span>Pehle saare monthly bills<br>ek jagah likh lo.</span></span>
    <span class="scrub">1:12<span class="progress"></span>3:00 ${icon('fit')}</span>`;
  return `<div class="bar">${icon('arrow')}<b>Bill payments</b><span>•••</span></div>
    <div class="player-grid"><div>${tile('video','video',controls,false)}
    <div class="controls"><b>1×</b><span>↺</span><i>Ⅱ</i><span>↻</span><b>CC</b></div></div>
    <section class="lesson-info"><small>Chapter 47 &nbsp;•&nbsp; Hinglish</small>${caption('video')}
    <div class="actions">${[['bookmark','Save'],['share','Share'],['list','Lessons']].map(([id,label])=>'<span>'+icon(id)+label+'</span>').join('')}</div>
    <div class="up-next">${tile('next','mini')}<div><small>Up next</small>${caption('next')}</div><i>›</i></div></section></div>`;
}
function complete() {
  return `<div class="bar"><span>×</span><strong>Bill payments</strong>${icon('list')}</div>
    <div class="finish-grid"><section><div class="success"><i>${icon('check')}</i></div><strong>Lesson complete!</strong>
    <p>Ghar ke bills kaise track karein?</p><div class="goal">Today’s learning goal <b>12 / 30 min</b><div class="progress"></div></div></section>
    <div><div class="next-heading">Up next <small>Chapter 48</small></div>
    <div class="next-lesson">${tile('next','wide')}<div>${caption('next')}<p>Saari due dates ek calendar mein set karo.</p>
    <div class="action-line"><b><i></i>Play next lesson</b><span>${icon('bookmark')}</span></div></div></div>
    <div class="back-home">Back to Home</div></div></div>`;
}
function portal(key) {
  const contents={home,first:home,browse:()=>strip+trackList(),track,player,complete,
    liked:()=>'<div class="bar">'+icon('user')+'<strong>My SkillZi</strong>'+icon('search')+'</div><div class="section-name">Recently Liked Videos</div>'+ranks(true)};
  return `<div class="system"><b>22:08</b><i></i><div>${icon('wifi')}<span class="signal"></span><em>89</em></div></div>
    <div class="portal-body" tabindex="0" aria-label="${profiles[key].name} ${$('scene').selectedOptions[0].textContent} layout">${contents[scene]()}</div>
    ${['track','player','complete'].includes(scene)?'':nav}<div class="gesture"></div>`;
}
function createFrame(key) {
  const {name,w,h,edge}=profiles[key];
  const figure=document.createElement('div');
  figure.className='figure';
  figure.dataset.profile=key;
  figure.innerHTML='<div class="frame-box"><div class="device '+key+'" style="--w:'+w+'px;--h:'+h+'px;--edge:'+edge+'px"><div class="screen '+scene+'-screen">'+portal(key)+'</div></div></div>';
  if(device==='compare') {
    const button=document.createElement('button');
    button.innerHTML=name+' <small>'+w+' × '+h+'</small>';
    button.title='Inspect '+name;
    button.onclick=()=>chooseDevice(key);
    figure.append(button);
  }
  return figure;
}
function updateContent() {
  const [fallback]=details(placement);
  $('title').placeholder=fallback;
  const title=$('title').value.trim() || fallback;
  for (const el of nodes('.editable')) el.textContent=title;
  for (const el of nodes('.target img')) {
    if (upload) { if(el.src!==upload.url) el.src=upload.url; }
    else el.removeAttribute('src');
    el.hidden=!upload;
    el.previousElementSibling.hidden=!!upload;
  }
  $('stage').classList.toggle('no-play',!$('overlay').checked);
  const {w,h}=upload||{w:1080,h:864};
  const tile=stageTarget().getBoundingClientRect();
  const ratio=w/h, scale=(tile.width/tile.height)/ratio;
  const x=Math.max(0,(1-scale)*50), y=Math.max(0,(1-1/scale)*50);
  $('guide').style.inset=y+'% '+x+'%';
  $('guide').hidden=x+y<.05;
  const crop=x+y<.05?'Full image':(x>0?'Sides':'Top and bottom')+' cropped';
  $('crop').textContent=(upload?'':'Sample · ')+crop;
  $('original').title=crop+'. Visible area '+Math.round(w*(1-x/50))+' × '+Math.round(h*(1-y/50))+' px';
}
function stageTarget(){ return $('stage').querySelector('.target') }
function reveal() {
  for (const pane of nodes('.portal-body')) {
    const target=pane.querySelector('.target');
    const top=target.getBoundingClientRect().top-pane.getBoundingClientRect().top;
    const y=top/(pane.getBoundingClientRect().height/pane.offsetHeight);
    if(y<0 || y+target.offsetHeight>pane.clientHeight) pane.scrollTop+=y+(target.offsetHeight-pane.clientHeight)/2;
  }
}
function render() {
  for (const el of nodes('[data-device]')) el.setAttribute('aria-pressed',String(el.dataset.device===device));
  $('scene').value=scene;
  $('slot').replaceChildren(...screens[scene].slots.map(id=>new Option(details(id)[3],id)));
  $('slot').value=placement;
  const compare=device==='compare';
  $('stage').classList.toggle('compare',compare);
  $('zoom').hidden=compare;
  $('stage').replaceChildren(...(compare?Object.keys(profiles):[device]).map(createFrame));
  updateContent();
  reveal();
  layout(true);
}
function chooseDevice(key) {
  device=key;
  zoom=null;
  render();
}
function layout(recenter=false) {
  const canvas=$('canvas'), stage=$('stage'), compare=device==='compare';
  const pad=parseFloat(getComputedStyle(stage).paddingLeft);
  const height=canvas.clientHeight-2*pad;
  const frames=nodes('.figure');
  for (const frame of frames) {
    const {w,h,edge}=profiles[frame.dataset.profile];
    const outerW=w+2*edge, outerH=h+2*edge;
    // The column already excludes grid gaps and the actual scrollbar gutter.
    const width=compare?frame.clientWidth-1:canvas.clientWidth-2*pad;
    const usableHeight=compare?Math.max(320,height-52):height;
    const factor=zoom??Math.min(width/outerW,usableHeight/outerH,1.2);
    const holder=frame.querySelector('.frame-box');
    holder.style.width=(outerW*factor)+'px';
    holder.style.height=(outerH*factor)+'px';
    frame.querySelector('.device').style.transform='scale('+factor+')';
    if (!compare) {
      $('size').textContent=w+' × '+h+' px';
      $('percent').textContent=Math.round(factor*100)+'%';
      $('fit-view').classList.toggle('active',zoom===null);
      $('minus').disabled=factor<=.2;
      $('plus').disabled=factor>=2;
    }
  }
  if(compare) $('size').textContent='Select a device name to inspect';
  if (recenter) {
    canvas.scrollLeft=(canvas.scrollWidth-canvas.clientWidth)/2;
    const target=stage.querySelector('.target');
    const rect=target.getBoundingClientRect(), zone=canvas.getBoundingClientRect();
    canvas.scrollTop=compare?0:canvas.scrollTop+rect.top+rect.height/2-zone.top-zone.height/2;
    if(!compare && rect.width>0 && canvas.scrollWidth>canvas.clientWidth) canvas.scrollLeft+=rect.left+rect.width/2-zone.left-zone.width/2;
  }
}
function zoomBy(delta) {
  zoom=Math.min(2,Math.max(.2,(zoom??parseInt($('percent').textContent,10)/100)+delta));
  layout(true);
}
$('minus').onclick=()=>zoomBy(-.15);
$('plus').onclick=()=>zoomBy(.15);
$('percent').onclick=()=>{zoom=1;layout(true)};
$('fit-view').onclick=()=>{zoom=null;layout(true)};
for (const button of nodes('[data-device]')) button.onclick=()=>chooseDevice(button.dataset.device);
$('scene').addEventListener('change', e=>{
  scene=e.target.value;
  placement=screens[scene].initial;
  render();
});
function selectPlacement(id) {
  if(!screens[scene].slots.includes(id)) return;
  placement=id;
  const offsets=nodes('.portal-body').map(el=>el.scrollTop);
  render();
  nodes('.portal-body').forEach((el,i)=>{el.scrollTop=offsets[i]});
  reveal();
  layout(true);
  $('announcement').textContent='Previewing '+details(id)[3];
}
$('slot').onchange=e=>selectPlacement(e.target.value);
$('stage').addEventListener('click',e=>{
  const tile=e.target.closest('button[data-pick]');
  if(!tile)return;
  const figure=tile.closest('.figure');
  const key=figure.dataset.profile;
  const fromKeyboard=e.detail===0;
  const scroll=$('canvas').scrollTop;
  selectPlacement(tile.dataset.pick);
  if(device==='compare')$('canvas').scrollTop=scroll;
  if(fromKeyboard)$('stage').querySelector('[data-profile="'+key+'"] .target').focus({preventScroll:true});
});
$('overlay').onchange=updateContent;
$('title').oninput=updateContent;
function showUpload(image) {
  const old=upload;
  upload=image;
  $('error').textContent='';
  document.querySelector('.empty').hidden=!!image;
  document.querySelector('.filled').hidden=!image;
  $('reset').hidden=!image;
  if(image) {
    $('original').src=image.url;
    document.querySelector('.filename').textContent=image.name;
    $('help').textContent=image.w+' × '+image.h+' px'+(image.w*4===image.h*5?' · 5:4':' · Original size');
  } else {
    $('original').removeAttribute('src');
    $('help').textContent='1080 × 864 px · JPG, PNG or WebP';
  }
  $('announcement').textContent=image?'Preview updated. '+image.name:'Image removed. Showing sample.';
  updateContent();
  if(old) URL.revokeObjectURL(old.url);
  reveal();
  layout(true);
}
async function loadFile(file) {
  if(!file) return;
  const attempt=++revision;
  if(!/^image\/(jpeg|png|webp)$/i.test(file.type) && (file.type||!/[.](jpe?g|webp|png)$/i.test(file.name))) {
    $('error').textContent='Choose a JPG, PNG or WebP image.';
    return;
  }
  const url=URL.createObjectURL(file);
  const img=new Image();
  img.src=url;
  try { await img.decode(); }
  catch {
    URL.revokeObjectURL(url);
    if(attempt===revision) $('error').textContent='This image could not be opened. Try another file.';
    return;
  }
  if(attempt!==revision) { URL.revokeObjectURL(url); return; }
  showUpload({ url, w: img.naturalWidth, h: img.naturalHeight, name: file.name });
}
$('reset').onclick=()=>{ ++revision; showUpload(null); $('file').focus() };
$('file').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''};
document.addEventListener('paste',e=>{
  const file=e.clipboardData?.files[0];
  if(file) {e.preventDefault();loadFile(file)}
});
document.addEventListener('dragover',e=>{
  e.preventDefault();
  if(e.dataTransfer.types.includes('Files')) document.body.classList.add('dragging');
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget) document.body.classList.remove('dragging')});
document.addEventListener('drop',e=>{
  e.preventDefault();
  document.body.classList.remove('dragging');
  loadFile(e.dataTransfer.files[0]);
});
render();
new ResizeObserver(()=>layout()).observe($('canvas'));
document.fonts.ready.then(()=>{reveal();layout(true)});
