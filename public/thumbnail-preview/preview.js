'use strict';
const $ = id => document.getElementById(id);
const profiles = {
  android: { name:'Android', w:384, h:832, edge:10 },
  iphone: { name:'iPhone', w:393, h:852, edge:12 },
  tablet: { name:'Tablet', w:820, h:1180, edge:20 },
  desktop: { name:'Desktop', w:1440, h:900, edge:16 }
};
const placements = {
  top: { label:'Top 10 Videos', ratio:10/7, title:'Social Media Se Growth' },
  chapters: { label:'Chapter list', ratio:1, title:'Bill Plan Nahi? Pachtaoge' },
  liked: { label:'Recently Liked', ratio:4/3, title:'Social Media Se Growth' }
};
const topics = ['Social Media Se Growth','Creative Block Ki Wajah','Speak With Impact','Pro Chart Reading Tips','Tech Analysis Traps','Bollinger Bands Guide','Bill Plan Nahi? Pachtaoge','Har Ghar Ke Must Bills','Bill Calendar, No Tension'];
const descriptions = [
  'Build a following with a simple weekly content plan.',
  'Creative block ko samjho aur apna next idea dhoondho.',
  'Make every presentation clear and memorable.',
  'Show how experienced traders combine chart signals.',
  'Explain common traps in technical analysis.',
  'Explain Bollinger Bands, which draw a range around prices.',
  'Bills ko due date ke aas-paas plan na karo, pehle se ready raho.',
  'Rent, electricity, water, phone, internet aur ghar ke bills.',
  'Bill calendar se aapko pata rahega ki kya kab pay karna hai.'
];
const tags = ['Digital','Youtube','Speaking','Trading','Finance','Markets','Payments','Home','Planning'];
let device='android', placement='top', upload=null, revision=0, zoom=null;
const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
const markup = (list, draw) => list.map(draw).join('');
const nodes = selector => Array.from(document.querySelectorAll(selector));
function tile(n, target=false) {
  return '<div class="tile' + (target?' target':'') + '"><div class="sample sample-' + Math.floor(n/3) + '" style="--x:' + (n%3)*50 + '%"></div>' +
    (target?'<img alt="Your thumbnail" hidden>':'') + '<i class="play"></i></div>';
}
function showcase(liked=false) {
  const items=liked?[0,1,2,6,7,8]:[0,1,2,3,4,5,6,7,8];
  return '<div class="rail ' + (liked?'liked':'ranked') + '">' + markup(items,(n,i)=>
    '<div class="slot">' + (liked?'':'<b class="rank">'+(i+1)+'</b>') +
    '<div class="story">'+tile(n,i===0)+'<div class="story-copy"><div class="story-title ' + (i===0?'editable':'') + '">' + topics[n] + '</div>'+
    '<span class="chip tone-'+(liked?(i+1)%3:i%3)+'">'+(liked?'Chapter '+(24-i):tags[n])+'</span></div></div></div>')+'</div>';
}
const heading=(title,more=false)=>'<div class="section-name">'+title+(more?'<span>View All  〉</span>':'')+'</div>';
function chapters(first, chapter, primary=false) {
  return '<div class="episodes">' + markup([first,first+1,first+2],(n,i)=>
    '<div class="episode">'+tile(n,primary&&i===0)+'<div class="episode-copy"><div class="episode-name ' + (primary&&i===0?'editable':'')+'">'+topics[n]+'</div>'+
    '<p>'+descriptions[n]+'</p><span class="chip chapter"><i>'+icon('check')+'</i>Chapter '+(chapter+i)+'</span></div></div>')+'</div>';
}
const ad = '<div class="promo"><div><small>SkillZi</small><strong>Make learning a habit</strong><small>One short lesson at a time</small></div></div>';
const home = () => ad + '<div class="find">'+icon('search')+'Search what you want to learn today</div>' +
  heading('Tracks For You',true) + '<div class="rail tracks">' + markup(['Automobile','Body & Health<br>Facts','Personal Growth','Digital Skills','Career Prep','Finance'],t=>'<span>'+t+'</span>') + '</div>'+
  heading('Top 10 Videos')+showcase()+heading('Advanced trading (59)',true)+chapters(3,66);
const list = () => '<div class="ad-small"><b>SkillZi</b><span>Learn something new today</span><strong>EXPLORE</strong></div>'+
  heading('Bill Payments (31)',true)+chapters(6,46,true)+heading('Advanced trading (59)',true)+chapters(3,66)+heading('Personal Growth (20)',true)+chapters(0,39);
const liked = () => '<div class="personal"><i>'+icon('magic')+'</i>Personalised Courses <b>›</b></div>' +
  heading('Continue where you left off')+'<div class="history"><div class="box"><i></i></div><strong>No Watch History Yet</strong><p>Turn on Watch History in Privacy Choices to enable this feature.</p></div>'+
  heading('Recently Liked Videos')+showcase(true);
function portal(key) {
  const isLiked=placement==='liked';
  const nav=markup([['house','Home'],['feed','Feed'],['magic','AI'],['sky','Sky'],['smile','My SkillZi']],([glyph,name],i)=>
    '<span class="'+(i===(isLiked?4:0)?'current':'')+'">'+icon(glyph)+name+'</span>');
  return '<div class="system"><b>22:08</b><i></i><div>▴  5G  ▮▮▮  <em>88</em></div></div>'+
    (placement==='chapters'?'':'<div class="app-title">'+(isLiked?'My SkillZi<span class="avatar">T</span>':'Hi, Tushar!<span class="wallet">₹1 <i></i></span>')+'</div>')+
    '<div class="portal-body" tabindex="0" aria-label="'+profiles[key].name+' '+placements[placement].label+' layout">'+
    (placement==='top'?home():isLiked?liked():list())+'</div>'+
    (placement==='chapters'?'':'<div class="bottom-nav">'+nav+'</div>')+'<div class="gesture"></div>';
}
function createFrame(key) {
  const {name,w,h,edge}=profiles[key];
  const figure=document.createElement('div');
  figure.className='figure';
  figure.dataset.profile=key;
  figure.innerHTML='<div class="frame-box"><div class="device '+key+'" style="--w:'+w+'px;--h:'+h+'px;--edge:'+edge+'px"><div class="screen '+placement+'-screen">'+portal(key)+'</div></div></div>';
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
  const data=placements[placement];
  $('title').placeholder=data.title;
  const title=$('title').value.trim() || data.title;
  for (const el of nodes('.editable')) el.textContent=title;
  for (const el of nodes('.target img')) {
    if (upload) el.src=upload.url;
    else el.removeAttribute('src');
    el.hidden=!upload;
    el.previousElementSibling.hidden=!!upload;
  }
  $('stage').classList.toggle('no-play',!$('overlay').checked);
  const {w,h}=upload||{w:1080,h:864};
  const ratio=w/h, scale=data.ratio/ratio;
  const x=Math.max(0,(1-scale)*50), y=Math.max(0,(1-1/scale)*50);
  $('guide').style.inset=y+'% '+x+'%';
  $('guide').hidden=x+y<.05;
  const crop=x+y<.05?'Full image':(x>0?'Sides':'Top and bottom')+' cropped';
  $('crop').textContent=(upload?'':'Sample · ')+crop;
  $('original').title=crop+'. Visible area '+Math.round(w*(1-x/50))+' × '+Math.round(h*(1-y/50))+' px';
}
function render() {
  for (const el of nodes('[data-device]')) el.setAttribute('aria-pressed',String(el.dataset.device===device));
  for (const el of nodes('[data-place]')) el.setAttribute('aria-pressed',String(el.dataset.place===placement));
  const compare=device==='compare';
  $('stage').classList.toggle('compare',compare);
  $('zoom').hidden=compare;
  $('stage').replaceChildren(...(compare?Object.keys(profiles):[device]).map(createFrame));
  updateContent();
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
  const columns=compare&&matchMedia('(min-width:861px)').matches?2:1;
  const width=(canvas.clientWidth-2*pad-(columns-1)*16)/columns;
  const height=canvas.clientHeight-2*pad;
  const frames=nodes('.figure');
  for (const frame of frames) {
    const {w,h,edge}=profiles[frame.dataset.profile];
    const outerW=w+2*edge, outerH=h+2*edge;
    const usableHeight=compare?Math.min(620,Math.max(385,height*.78)):height;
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
for (const button of nodes('[data-place]')) button.onclick=()=>{placement=button.dataset.place;render()};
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
  for (const el of nodes('.rail,.portal-body')) el.scrollTo(0,0);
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
new ResizeObserver(()=>layout()).observe($('canvas'));
render();
