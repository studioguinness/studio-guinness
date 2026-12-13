(() => {
'use strict';
const $=id=>document.getElementById(id),body=document.body,config=window.MANOR;
const art=window.ManorForest,sound=window.ManorSound;
const lifetime=window.manorEntrance.signal;
const listen=(node,event,fn,options={})=>node.addEventListener(event,fn,{...options,signal:lifetime});
const preference=matchMedia('(prefers-reduced-motion: reduce)');
const limit=x=>Math.min(1,Math.max(0,x)),axis=x=>Math.min(1,Math.max(-1,x));
const names=['title','walk','choose','line','enter'];
const panels=Object.fromEntries(names.map(n=>[n,$(({enter:'entering'})[n]||n)]));
let stage='title',elapsed=0,time=0,previous=0,active=null,selected=-1,token=0,loading=false;
let cursorX=0,cursorY=0,x=0,y=0,keyboard=false,errorTimer;
const mobile=matchMedia('(max-aspect-ratio:6/5)');
const query=new URLSearchParams(location.search);
let resumeRequested=query.get('scene')==='choose'&&query.get('sound')==='on';
body.style.setProperty('--six','linear-gradient(90deg,'+config.cast.map((g,i,a)=>
  g.color+' '+(i*100/a.length)+'% '+((i+1)*100/a.length)+'%').join(',')+')');
const centered=[-.524,-.596,-.598,-.55,-.56,-.549];
const guests=config.cast.map((g,index)=>{
  const info=MadoCast.data[g.rig],name=info.title;
  const anchor=MadoCast.anchors(g.rig),b=document.createElement('button');
  const center=centered[info.slot]??-.5;
  b.className='guest';b.setAttribute('aria-label',name+' に案内を頼む');
  b.style.setProperty('--swatch',g.color);
  b.dataset.number=String(index+1).padStart(2,'0');
  b.style.setProperty('--delay',(.08*Math.abs(index-2.5)+.16)+'s');
  b.style.setProperty('--offset',100*center+'%');
  b.style.setProperty('--face',(-100*(.62*anchor.x-.38*center))+'%');
  b.innerHTML='<span class="figure"><img alt="" draggable="false"></span><span class="nom" data-number="'+b.dataset.number+'">'+name+'<i></i></span>';
  const im=b.querySelector('img');im.src='./assets/'+name+'.webp';
  b.setAttribute('aria-pressed','false');
  b.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||lastMoving===index)return;lastMoving=index;hover(index)});
  b.addEventListener('pointerleave',()=>{lastMoving=-1;cancelHover()});
  b.onfocus=()=>{if(keyboard)hover(index)};
  b.onclick=()=>select(index);$('cast').appendChild(b);
  return {name,im,anchor,b,...g}
});
function message(text){
  const n=$('notice');clearTimeout(errorTimer);n.textContent=text;n.hidden=false;
  errorTimer=setTimeout(()=>n.hidden=true,3700)
}
const player=$('actor'),speech=window.GuideVoice;
let candidate=-1,hoverTimer,enterRequested=false,lastMoving=-1;
function cancelHover(){clearTimeout(hoverTimer)}
function hover(i){
 if(stage!=='choose'||candidate===i||loading)return;
 cancelHover();
 hoverTimer=setTimeout(()=>preview(i),230);
}
function resetChoice(){
 cancelHover();
 candidate=-1;lastMoving=-1;
 for(const g of guests)g.b.setAttribute('aria-pressed','false');
 $('sample').hidden=$('confirm').hidden=true;
 $('candidate').textContent='The Six Maids';
 $('greeting').textContent='案内役をお選びください';
 $('choose').classList.remove('previewing');
}
function stopTalk(){
 speech.stop();
 if(active)active.speak(0,false);
 delete body.dataset.voice;
}
function setScene(next){
 stage=next;elapsed=0;body.dataset.scene=next;
 for(const [name,panel] of Object.entries(panels))panel.inert=name!==stage;
 sound.scene(next);
 if(next!=='line')stopTalk();
 if(next==='choose'||next==='title'){
   token++;loading=false;enterRequested=false;
   resetChoice();
 }
 if(next==='choose'&&sound.enabled)guests.forEach(g=>speech.prime(g,'select'));
 const target=({title:$('begin'),walk:$('skip'),choose:guests[Math.max(0,selected)].b,line:$('enter')})[next];
 if(target&&keyboard)requestAnimationFrame(()=>{if(stage===next)target.focus({preventScroll:true})});
 if(next==='walk'&&preference.matches){setScene('choose');return}
 if(next==='enter'&&preference.matches){goInside();return}
 draw();
}
function audioError(){message('音声を再生できないため、字幕でご案内します。')}
function soundLabel(enabled){
 $('sound').setAttribute('aria-pressed',String(enabled));
 $('sound').setAttribute('aria-label',enabled?'音をオフにする':'音をオンにする');
 $('sound').querySelector('b').textContent=enabled?'ON':'OFF';
 document.querySelectorAll('.listen span').forEach(el=>el.textContent=enabled?'もう一度':'声を聞く');
}
function enableSound(on){
 resumeRequested=false;
 const enabled=sound.enable(on);
 soundLabel(enabled);
 if(query.has('sound')&&query.get('sound')!==(enabled?'on':'off')){
   query.set('sound',enabled?'on':'off');
   try{history.replaceState(history.state,'','?'+query+location.hash)}catch{}
 }
 if(on&&!enabled)audioError();
 if(enabled)guests.forEach(g=>speech.prime(g,'select'));
 else speech.mute();
 syncVisit();
 return enabled;
}
let destination='',leaving=false;
function goInside(quick=false){
 if(leaving||selected<0)return;
 syncVisit(quick);leaving=true;
 try{
  if(quick)sessionStorage.removeItem('studio-guinness.arrival');
  else sessionStorage.setItem('studio-guinness.arrival',JSON.stringify({time:Date.now(),guide:guests[selected].name}));
 }catch{}
 window.ManorPassage.enter(destination,()=>{
   cancelHover();clearTimeout(errorTimer);stopTalk();
   active?.dispose();active=null;
   document.documentElement.onpointerleave=null;
 });
}
listen(window,'pageshow',e=>{
 if(e.persisted&&(leaving||stage==='enter')){
   leaving=false;previous=0;
   document.querySelector('main').inert=false;
   $('sound').disabled=false;
   shortcuts.forEach(el=>el.removeAttribute('aria-busy'));
   setScene(stage==='title'?'title':'choose');
 }
});
function visitURL(quick){
 const dest=new URL(window.manorPortable?location.pathname.split('/').pop()||location.href:config.site,location.href);
 if(quick||window.manorPortable)dest.searchParams.set('site','1');
 if(quick)dest.searchParams.set('skip','1');
 dest.searchParams.set('sound',sound.enabled?'on':'off');
 return dest;
}
// A visitor may still have the previous header link in cached HTML.
const shortcuts=[...document.querySelectorAll('a.site-skip')];
function syncVisit(quick=false){
 for(const el of shortcuts)el.href=visitURL(true).href;
 if(selected<0)return;
 const dest=visitURL(quick);
 dest.searchParams.set('guide',guests[selected].name.toLowerCase());
 if(dest.href===destination)return;
 destination=dest.href;
 window.ManorPassage.prepare();
}
for(const el of shortcuts){
 el.href=visitURL(true).href;
 if(el.closest('header'))el.style.pointerEvents='auto';
 el.addEventListener('pointerenter',()=>window.ManorPassage.prepare(),{once:true});
 el.addEventListener('focus',()=>window.ManorPassage.prepare(),{once:true});
 el.addEventListener('click',event=>{
   if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
   event.preventDefault();
   if(leaving||!['title','choose'].includes(stage))return;
   ++token;cancelHover();stopTalk();
   selected=Math.floor(Math.random()*guests.length);
   try{sessionStorage.setItem('studio-guinness.guide',guests[selected].name)}catch{}
   el.setAttribute('aria-busy','true');
   document.querySelector('main').inert=true;
   $('sound').disabled=true;
   goInside(true);
 });
}
function pressSound(){
 if(enableSound(!sound.enabled&&!resumeRequested)&&speech.cue)replay();
}
function begin(){if(stage==='title'){window.ManorPassage.prepare();setScene('walk')}}
// Keep punctuation with its phrase, even on a narrow screen. The text stays verbatim.
function caption(g,part){
 const text=g[part],box=$('caption');
 const splitAt=({twins:'行きましょうか！',long:'あっ、こっちです！',silver:'見て回りましょうか'})[g.rig];
 const pivot=part==='enter'&&splitAt?text.indexOf(splitAt):-1;
 const chunks=pivot>0?[text.slice(0,pivot),text.slice(pivot)]:text.split(/([ 　])/);
 box.replaceChildren(...chunks.map(chunk=>{
   if(!chunk.trim())return chunk;
   const phrase=document.createElement('span');
   phrase.textContent=chunk;
   return phrase;
 }));
}
function narrate(part,repeat=false){
 const g=guests[stage==='choose'?candidate:selected];
 if(!g)return;
 body.dataset.voice=part;
 if(stage==='line'){
   caption(g,part);
   $('enter').hidden=part==='enter';
   $('enter').disabled=!!enterRequested;
 }
 if(active)active.speak(0,false);
 speech.play(g,part,duration=>{
   active?.speak(duration,part==='decide'&&!repeat);
 },audioError);
}
function replay(){
 if(!speech.cue||!['choose','line'].includes(stage))return;
 if(!sound.enabled&&!enableSound(true))return;
 narrate(speech.cue.part,true);
}
function paintGuide(g){
 body.style.setProperty('--guide',g.color);
 body.style.setProperty('--guide-ink',g.rig==='bun'?'#141615':'#fff');
}
async function preview(i){
 if(stage!=='choose'||candidate===i)return;
 cancelHover();
 const id=++token,g=guests[i];
 candidate=i;loading=true;stopTalk();
 paintGuide(g);
 for(const [index,item] of guests.entries())item.b.setAttribute('aria-pressed',String(i===index));
 $('candidate').textContent=g.name;
 $('greeting').textContent=g.select;
 $('sample').hidden=$('confirm').hidden=false;
 $('choose').classList.add('previewing');
 $('confirm').setAttribute('aria-label',g.name+' に決める');
 speech.prime(g,'select');
 active?.dispose();active=null;
 player.remove();
 try{
   const actor=active=new Performer(player,g.rig);
   player.dataset.detail=Math.round(Math.min(1300,Math.max(300,g.im.offsetHeight*devicePixelRatio*1.23)));
   await actor.load(g.im);
   if(id!==token||stage!=='choose')return;
   player.id='previewActor';
   g.im.parentNode.appendChild(player);
   narrate('select');
   speech.prime(g,'decide');
   speech.prime(g,'enter');
 }catch(e){
   if(id===token){
     active?.dispose();active=null;resetChoice();
     message('立ち絵を読み込めませんでした。再度お試しください。');
     console.error(e);
   }
 }finally{if(id===token)loading=false}
}
function select(i){
 if(candidate!==i){preview(i);return}
 if(stage!=='choose'||loading||!active)return;
 cancelHover();
 const g=guests[i];
 selected=i;enterRequested=false;
 sound.select(i);
 const carry=speech.cue?.part==='select'&&!speech.cue.done&&sound.enabled;
 $('speaker').textContent=g.name;
 caption(g,carry?'select':'decide');
 $('player').style.setProperty('--actor-offset',-100*(.72*g.anchor.x+.28*(-centered[MadoCast.data[g.rig].slot]))+'%');
 player.id='actor';$('player').appendChild(player);
 delete player.dataset.detail;
 active.motion.setImage(g.im,g.anchor);
 syncVisit();
 $('enter').hidden=false;$('enter').disabled=false;
 $('enter').querySelector('span').textContent='一緒に入る';
 setScene('line');
 if(!carry)narrate('decide');
 try{sessionStorage.setItem('studio-guinness.guide',g.name)}catch{}
}
function enter(){
 if(stage!=='line'||enterRequested)return;
 enterRequested=true;
 $('enter').disabled=true;
 $('enter').querySelector('span').textContent='入館します';
 if(!sound.enabled||speech.cue?.part==='decide'&&speech.cue.done)narrate('enter');
}
function updateSpeech(dt){
 speech.tick(dt);
 const cue=speech.cue;
 if(stage!=='line'||!cue?.done)return;
 if(cue.part==='select'&&cue.wait>=.22)narrate('decide');
 else if(cue.part==='decide'&&enterRequested&&cue.wait>=.26)narrate('enter');
 else if(cue.part==='enter'&&cue.wait>=.12)setScene('enter');
}
$('begin').onclick=begin;
$('sound').onclick=pressSound;
$('skip').onclick=()=>setScene('choose');
$('home').onclick=()=>{loading=false;setScene('title')};
$('back').onclick=()=>setScene('choose');
$('enter').onclick=enter;
$('confirm').onclick=()=>{if(candidate!==-1)select(candidate)};
$('sample').onclick=$('repeat').onclick=replay;
listen(window,'keydown',e=>{
 if(leaving)return;
 keyboard=true;
 if(e.key==='Escape'){
  if(stage==='walk'||stage==='line')setScene('choose');
  else if(stage==='choose')setScene('title');
  else if(stage==='enter')goInside()
 }
 if(stage==='choose'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
   const i=guests.findIndex(g=>g.b===document.activeElement);
   const delta=(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1)*(mobile.matches&&/Up|Down/.test(e.key)?3:1);
   guests[(i+6+delta)%6].b.focus();e.preventDefault()
 }
});
listen(window,'pointerdown',()=>keyboard=false,{passive:true});
listen(window,'pointermove',e=>{
 if(e.pointerType!=='touch'){cursorX=axis(2*e.clientX/innerWidth-1);cursorY=axis(2*e.clientY/innerHeight-1)}
},{passive:true});
document.documentElement.onpointerleave=()=>{cursorX=cursorY=0};
function draw(){
 const reduced=preference.matches;
 const u=limit(elapsed/config.walkTime);
 const f=stage==='title'?0:stage==='walk'?u*u*(3-2*u)*.56+u*.44:1;
 art.render(stage,time,f,stage==='enter'?limit(elapsed/config.doorTime):0,-x,-y,reduced);
 if(active&&(stage==='line'||stage==='choose'&&candidate>=0&&!loading))active.step(time,{mouthLevel:speech.mouth,lookX:axis(x-.34),lookY:axis(y+.32),hover:x>.2&&y<.23,reduce:reduced});
}
function animate(now){
 if(lifetime.aborted)return;
 requestAnimationFrame(animate);
 if(document.hidden||leaving)return;
 if(previous&&now-previous<(stage==='walk'||stage==='enter'?14:30))return;
 const real=previous?(now-previous)*.001:0,delta=Math.min(.22,real);previous=now;
 // Keep the aperture in phase with its sound even on a slow mobile GPU.
 elapsed+=stage==='enter'?real:delta;time+=delta;
 const prop=1-Math.exp(-delta*4.2);
 x+=prop*(cursorX-x);y+=prop*(cursorY-y);
 if(stage==='walk'&&(elapsed>=config.walkTime||preference.matches))return setScene('choose');
 updateSpeech(delta);
 if(stage==='enter'&&(elapsed>=config.doorTime||preference.matches))return goInside();
 draw()
}
listen(window,'resize',()=>{art.reset();draw()});
listen(preference,'change',()=>{art.reset();draw()});
listen(document,'visibilitychange',()=>{previous=0;cancelHover()});
const beginButton=$('begin');
beginButton.disabled=true;
art.ready.catch(()=>{
 if(!lifetime.aborted&&!leaving)message('森の画像を読み込めませんでした。ページを再読み込みしてください。');
}).finally(()=>beginButton.disabled=false);
if(query.get('scene')==='choose'){
 const last=guests.findIndex(g=>g.name.toLowerCase()===query.get('guide'));
 selected=last;setScene('choose');
 if(resumeRequested){
   soundLabel(true);
   const resume=e=>{
     if(e.target.closest('#sound')||e.key&&['Meta','Shift','Alt','Control'].includes(e.key))return;
     document.removeEventListener('pointerdown',resume,true);
     document.removeEventListener('keydown',resume,true);
     if(!resumeRequested)return;
     if(enableSound(true)&&speech.cue?.silent&&e.target.closest('#confirm,.guest'))replay();
   };
   listen(document,'pointerdown',resume,{capture:true});
   listen(document,'keydown',resume,{capture:true});
 }
}
else draw();
requestAnimationFrame(animate)
})();
