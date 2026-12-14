// Studio Guinness portfolio guide. Load this one script from the entrance folder.
(async () => {
  'use strict';
  if(document.getElementById('six-guide'))return;
  const boot=document.currentScript;
  const portable=!!window.manorPortable;
  const base=new URL('.',boot?.src||location.href);
  const params=new URL(window.manorFromDoor||location.href).searchParams;
  const read=key=>{try{return sessionStorage.getItem('studio-guinness.'+key)}catch{return null}};
  const save=(key,value)=>{try{sessionStorage.setItem('studio-guinness.'+key,value)}catch{}};
  const instant=params.get('skip')==='1';
  const id=(params.get('guide')||read('guide')||boot?.dataset.guide||'mei').toUpperCase();
  // The surrounding site can keep its own typography, layout and scripts.
  if(!portable&&!window.manorFromDoor){
    const files=['cast','accessories','motion','performer','settings','sound','voice'];
    await Promise.all(files.map(name=>new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.async=false;s.onload=resolve;s.onerror=()=>reject(Error('Could not load '+name));
      const version=['cast','accessories','motion','performer'].includes(name)?'?v=rig3':'';
      s.src=new URL(name+'.js'+version,base).href;document.head.append(s);
    })));
  }
  if(document.readyState==='loading')await new Promise(res=>document.addEventListener('DOMContentLoaded',res,{once:true}));
  const cast=MANOR.cast.map(item=>({...item,name:MadoCast.data[item.rig].title}));
  // A native link or a bookmark from the first shortcut version can omit
  // the name. Pick once, then pin the result in the URL for this page.
  const supplied=cast.find(item=>item.name===id);
  const draw=instant&&(!params.get('guide')||!supplied);
  let g=draw?cast[Math.floor(Math.random()*cast.length)]:(supplied||cast[0]);
  if(draw)updateQuery('guide',g.name.toLowerCase());
  const sound=window.ManorSound,voice=window.GuideVoice;
  sound.scene?.('site');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const targets=[
    ['movies','animation'],['artworks','artwork'],['novels','story'],
    ['music','music'],['comics','manga'],['about','about']
  ].map(([cue,anchor])=>({cue,title:anchor.toUpperCase(),anchor}));
  const byHash=hash=>{
    const key=hash.replace(/^#/,'').split('/')[0];
    const alias={character:'artwork','story-library':'story','story-reader':'story'};
    return targets.find(t=>t.anchor===(alias[key]||key));
  };
  const icons={
    sound:'<path d="M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
    pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',
    play:'<path d="M6 4v16l13-8Z"/>',
    change:'<path d="M3 8h17l-4-4m5 12H4l4 4"/>',
    back:'<path d="M20 12H4l6-6m-6 6 6 6"/>',
    check:'<path d="M4 12l5 5L20 6" stroke-width="3"/>',
    hide:'<path d="M5 12h14"/>',
    message:'<path d="M21 11a9 9 0 0 1-12 9l-6 1 1-5A9 9 0 1 1 21 11Z"/><path stroke-width="2.5" d="M8 12h.1M12 12h.1M16 12h.1"/>',
    grid:'<path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z"/>',
    arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
    replay:'<path d="M4 11a8 8 0 1 1 2.1 6.5M4 5v6h6"/>'
  };
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>';
  const host=document.createElement('div');host.id='six-guide';
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>
   :host{all:initial;display:block;position:fixed;right:max(12px,env(safe-area-inset-right));bottom:0;z-index:900;
    --ink:#141615;--paper:#f6f2e8;--color:${g.color};--bottom:max(18px,env(safe-area-inset-bottom));pointer-events:none;direction:ltr;
    color:var(--ink);font:500 14px/1.65 Arial,'Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic',Meiryo,sans-serif;}
   *,:before,:after{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
   [hidden]{display:none!important}
   button,a{display:inline-flex;align-items:center;justify-content:center;color:inherit;background:none;text-decoration:none;border:none;margin:0;padding:0;touch-action:manipulation;cursor:pointer;font:inherit}
   button:focus-visible,a:focus-visible{outline:2px solid currentColor;outline-offset:1px}
   svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block;flex:none}
   aside{max-width:calc(100vw - 24px);display:flex;align-items:flex-end;gap:6px}
   .figure{position:relative;overflow:hidden;flex-shrink:0;filter:drop-shadow(0 0 6px #0004)}
   .figure>*{display:block;position:absolute;top:0;max-width:none}
   .card{width:clamp(288px,23vw,334px);position:relative;margin-bottom:var(--bottom);padding:8px 17px 9px;pointer-events:auto;
    box-shadow:0 5px 32px #0004,0 0 0 1px #0002;background:var(--paper);border-top:4px solid var(--color);border-radius:3px;
    max-height:calc(100dvh - var(--bottom) - 12px)}
   .card:after{content:'';position:absolute;right:-10px;top:31%;width:12px;height:18px;clip-path:polygon(0 0,100% 50%,0 100%);background:var(--paper)}
   .head,.foot,.actions,.subject{display:flex;align-items:center;justify-content:space-between;gap:4px}
   .head{margin:0 -7px 5px 0}
   .name{font-weight:900;font-size:19px;letter-spacing:-.035em;line-height:1.1;display:flex;align-items:center;gap:7px}
   .name:before{content:'';width:10px;height:10px;background:var(--color)}
   .tools{display:flex}
   .tools button{width:32px;height:33px;border-radius:50%}
   .tools button:hover,.tools button:focus-visible{background:#14161514}
   .tools #sound svg{width:19px;height:19px}
   .choices{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:minmax(39px,auto);column-gap:14px;margin:7px 0 0}
   .choices a{border-top:1px solid #14161535;justify-content:space-between;gap:4px;font-size:13px;font-weight:700;white-space:nowrap}
   .choices a svg{width:15px;height:15px;transition:transform .18s}
   .choices a:hover svg{transform:translateX(3px)}
   .choices a:hover{box-shadow:inset 0 -2px var(--color)}
   .foot{border-top:1px solid #14161535;padding-top:4px;color:#454842;font-size:11px;font-weight:600}
   .foot button,.actions button{min-height:33px;display:flex;gap:5px}
   .foot svg,.actions svg{width:15px;height:15px}
   .foot button:hover,.actions button:hover{text-decoration:underline;text-underline-offset:3px}
   .foot span{font:700 9px/1.2 Arial,sans-serif;letter-spacing:.12em}
   #chooser{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:7px 0 9px}
   #chooser button{display:grid;grid-template-columns:1fr;position:relative;overflow:hidden;border-radius:2px;box-shadow:inset 0 0 0 1px #14161526;
    font:900 11px/1.85 Arial,sans-serif;letter-spacing:.025em}
   #chooser .face{display:block;position:relative;overflow:hidden;background:var(--swatch);aspect-ratio:1.55}
   .face img{position:absolute;display:block;width:340%;height:auto;max-width:none;transform:translate(var(--x),var(--y));left:50%;top:51%}
   #chooser button[aria-pressed=true],#chooser button:hover{color:var(--paper);background:var(--ink)}
   #chooser button:focus-visible{outline-color:var(--ink)}
   #chooser svg{display:none;position:absolute;right:0;top:0;width:16px;height:16px;padding:2px;background:var(--ink)}
   #chooser button[aria-pressed=true] svg{display:block}
   .subject{font-size:12px;color:#565a53;font-weight:700;border-top:1px solid #14161535;padding-top:10px}
   .line{font-size:15px;font-weight:600;line-height:1.62;margin:6px 0 12px;line-break:strict;overflow-wrap:anywhere;text-wrap:pretty}
   .actions{font-size:12px;font-weight:700;margin-bottom:6px}
   .actions #menu{background:#141615;color:var(--paper);padding:2px 12px;gap:7px;min-height:35px;border-radius:2px}
   .actions #menu:hover{text-decoration:none;background:#343834}
   #notice{font-size:11px;color:#734625;margin:5px 0}
   #launch{position:relative;display:block;margin:0 8px var(--bottom) 0;pointer-events:auto;filter:drop-shadow(0 4px 11px #0004);border:3px solid var(--paper);
    width:64px;height:64px;border-radius:50%;background:var(--color)}
   #launch span{position:absolute;inset:0;border-radius:50%;overflow:hidden}
   #launch img{position:absolute;max-width:none;width:248%;height:auto}
   #launch .intro-name{inset:50% calc(100% + 11px) auto auto;transform:translateY(-50%);border-radius:2px;
    color:var(--paper);background:var(--ink);padding:7px 10px;border-left:4px solid var(--color);
    font:800 12px/1.1 Arial,sans-serif;letter-spacing:.04em}
   #launch svg{position:absolute;right:-7px;bottom:-5px;background:var(--ink);border:1px solid var(--paper);border-radius:50%;color:var(--paper);width:24px;height:24px;padding:4px}
   .wave{height:12px;display:flex;align-items:center;gap:2px}
   .wave i{display:block;width:2px;height:28%;background:var(--color)}
   aside.playing .wave i{animation:meter .45s ease-in-out infinite alternate}
   aside.playing .wave i:nth-child(2){animation-delay:-.25s}
   aside.playing .wave i:nth-child(3){animation-delay:-.15s}
   aside.playing .wave i:nth-child(4){animation-delay:-.36s}
   @keyframes meter{to{height:100%}}
   @media(max-width:640px){
    :host{right:max(6px,env(safe-area-inset-right));--bottom:max(10px,env(safe-area-inset-bottom))}
    aside{gap:2px;max-width:calc(100vw - 16px)}
    .card{padding:5px 12px 6px;width:254px}
    .choices{column-gap:11px;grid-auto-rows:minmax(37px,auto)}
    .choices a{font-size:12px;gap:2px}.choices a svg{width:13px}
    .head{margin-bottom:1px}.name{font-size:17px}.tools button{width:31px;height:32px}
    .line{font-size:13px;line-height:1.62;margin:5px 0 9px}
    .foot{font-size:10px;padding-top:2px}.foot span{font-size:8px}.actions{font-size:11px}
    #chooser{gap:5px;margin:4px 0 6px}#chooser button{font-size:10px}#chooser svg{width:13px;height:13px}
    #launch{width:56px;height:56px}
   }
   @media(max-width:364px){.choices a svg{display:none}.card{padding-inline:9px}.choices{column-gap:6px}.choices a{font-size:11px}.tools button{width:29px}}
   @media(max-height:375px){.card{overflow-y:auto}.card:after{display:none}.choices{grid-auto-rows:minmax(33px,auto)}}
   @media(prefers-reduced-motion:reduce){*,*:before,*:after{transition:none!important;animation:none!important}}
   @media print{:host{display:none}}
  </style>
  <aside lang="ja" aria-label="サイト案内">
   <div class="card">
    <div class="head"><span class="name">${g.name}</span><div class="tools"><button id="sound"></button><button id="motion"></button><button id="min" aria-label="案内を最小化" title="案内を最小化">${icon('hide')}</button></div></div>
    <nav class="choices" aria-label="案内先">${targets.map(t=>'<a href="#'+t.anchor+'" data-cue="'+t.cue+'">'+t.title+icon('arrow')+'</a>').join('')}</nav>
    <div id="chooser" role="group" aria-label="案内役を選ぶ" hidden>${cast.map(person=>{
      const pos=MadoCast.anchors(person.rig);
      return '<button data-guide="'+person.name.toLowerCase()+'" style="--swatch:'+person.color+';--x:'+(-100*pos.x)+'%;--y:'+(-100*pos.y)+'%">'+
        '<span class="face"><img alt="" draggable="false" decoding="sync" fetchpriority="low"></span>'+person.name+icon('check')+'</button>';
    }).join('')}</div>
    <div class="detail" hidden>
     <div class="subject"><span id="topic"></span><span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>
     <p class="line" aria-live="polite" aria-atomic="true"></p>
     <div class="actions"><button id="again"></button><button id="menu">${icon('grid')}案内一覧</button></div>
    </div>
    <div id="notice" role="status" hidden></div>
    <div class="foot"><span>SITE GUIDE</span><button id="change" aria-expanded="false" aria-controls="chooser">${icon('change')}案内役を変える</button></div>
   </div>
   <div class="figure" aria-hidden="true"><img alt="" draggable="false"><canvas hidden></canvas></div>
  </aside>
  <button id="launch" hidden aria-label="${g.name}の案内を開く"><span><img alt=""></span>${icon('message')}</button>`;
  const $=s=>root.querySelector(s);
  const aside=$('aside'),figure=$('.figure'),photo=$('.figure img'),canvas=$('canvas');
  const paramsPref=params.get('sound');
  const thumb=$('#launch img'),chooser=$('#chooser'),change=$('#change');
  const buttons=[...chooser.querySelectorAll('button')];
  const imageFor=person=>window.offlineArt?.[person.name]||new URL('assets/'+person.name+'.webp',base).href;
  let audible=(paramsPref||read('sound'))==='on',paused=reduced.matches,closed=instant,current=null;
  if(closed){aside.hidden=true;$('#launch').hidden=false;}
  let actor=null,eyes,frame=0,last=0,clock=0,aimX=0,aimY=0,faceX,faceY;
  let checkTimer,pendingAnchor=null,previousAnchor='',primed=null;
  function updateQuery(key,value){
    const url=new URL(location.href);
    if(url.searchParams.get(key)===value)return;
    url.searchParams.set(key,value);
    try{history.replaceState(history.state,'',url)}catch{}
  }
  const setIcon=(selector,k,tip,pressed)=>{
    const el=$(selector);el.innerHTML=icon(k);el.title=tip;el.setAttribute('aria-label',tip);
    el.setAttribute('aria-pressed',String(pressed));
  };
  function replayLabel(canRepeat){
    $('#again').innerHTML=icon(canRepeat?'replay':'sound')+(canRepeat?'もう一度':'声を聞く');
  }
  function controls(){
    save('sound',audible?'on':'off');
    if(params.has('sound'))updateQuery('sound',audible?'on':'off');
    setIcon('#sound',audible?'sound':'mute',audible?'音声をオフにする':'音声をオンにする',audible);
    setIcon('#motion',paused?'play':'pause',paused?'動きを再生':'動きを止める',!paused);
    replayLabel(audible&&voice.cue&&!voice.cue.silent);
  }
  controls();
  document.body.appendChild(host);
  function fit(){
    const small=innerWidth<=640;
    const width=small?Math.min(150,innerWidth*.36,innerWidth-211):Math.min(246,innerWidth*.216);
    const height=Math.min(innerHeight*.46,small?210:275,width*1.45);
    const h=height/.448,w=h*1096/1960;
    const left=Math.max(width-w,Math.min(0,width*.51-w*eyes.x));
    Object.assign(figure.style,{width:width+'px',height:height+'px'});
    for(const item of [photo,canvas])Object.assign(item.style,{width:w+'px',height:h+'px',left:left+'px'});
    const rect=figure.getBoundingClientRect();
    faceX=rect.left+left+w*eyes.x;faceY=rect.top+h*eyes.y;
  }
  async function renderGuide(){
    const image=imageFor(g);
    eyes=MadoCast.anchors(g.rig);
    host.dataset.guide=g.name.toLowerCase();
    host.style.setProperty('--color',g.color);
    $('.name').textContent=g.name;
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(cast[i]===g)));
    $('#launch').setAttribute('aria-label',g.name+'の案内を開く');
    thumb.src=image;
    thumb.style.left=(50-eyes.x*248)+'%';thumb.style.top=(48-eyes.y*248*1960/1096)+'%';
    save('guide',g.name);
    actor?.dispose();
    // Swap the poster immediately. Only the latest choice may reveal the canvas.
    const next=actor=new Performer(canvas,g.rig);
    photo.src=image;photo.hidden=false;canvas.hidden=true;
    fit();
    try{
      await photo.decode();
      if(next!==actor)return;
      canvas.dataset.detail=Math.round(Math.min(1240,Math.max(480,parseFloat(photo.style.height)*devicePixelRatio*1.18)));
      await next.load(photo);
      if(next!==actor)return;
      canvas.hidden=false;photo.hidden=true;
    }catch(err){
      if(next!==actor)return;
      next.dispose();actor=null;console.warn('案内役の静止画を使用します。',err);
    }
  }
  function tick(now){
    if(!host.isConnected||closed||document.hidden)return;
    frame=requestAnimationFrame(tick);
    if(last&&now-last<31)return;
    const dt=last?Math.min(.25,(now-last)/1000):0;last=now;clock+=dt;
    voice.tick(dt);
    const speaking=!!voice.cue&&!voice.cue.done;
    aside.classList.toggle('playing',speaking&&audible&&!voice.cue.silent);
    actor?.step(clock,{lookX:aimX,lookY:aimY,hover:Math.abs(aimX)+Math.abs(aimY)<.4,reduce:paused,mouthLevel:voice.mouth});
  }
  function sync(){cancelAnimationFrame(frame);last=0;if(!closed&&!document.hidden)frame=requestAnimationFrame(tick)}
  function stop(){voice.stop();actor?.speak(0,false);aside.classList.remove('playing')}
  function error(){ replayLabel(false);$('#notice').textContent='音声を再生できませんでした。字幕でご案内します。';$('#notice').hidden=false }
  function unlock(){
    if(!audible)return;
    if((!sound.enabled||sound.context?.state!=='running')&&!sound.enable(true)){error();return}
    if(primed!==g){
      primed=g;
      for(const target of targets)voice.prime(g,target.cue);
    }
  }
  function playingMedia(){
    return [...document.querySelectorAll('audio, video')].some(m=>!m.paused&&!m.ended)||!!document.querySelector('.video-slot iframe');
  }
  function play(user,explicitVoice=false){
    if(!current||closed||!chooser.hidden)return;
    $('#notice').hidden=true;
    if(user)unlock();
    if(!user&&audible&&sound.context?.state!=='running'){
      // A wheel scroll is not a playback gesture in every browser. Never queue
      // a voice behind an autoplay block to be heard on an unrelated click.
      stop();replayLabel(false);return;
    }
    if(audible&&sound.enabled&&playingMedia()){
      if(!explicitVoice){stop();replayLabel(false);return}
      document.querySelectorAll('audio,video').forEach(el=>{if(!el.paused)el.pause()});
      document.querySelectorAll('.video-reset:not([hidden])').forEach(el=>el.click());
    }
    replayLabel(audible&&sound.enabled);
    voice.play(g,current.cue,duration=>actor?.speak(duration,false),error);
  }
  function show(target,user=false){
    if(closed||!target||!chooser.hidden)return;
    if(!user&&current===target)return;
    current=target;
    $('nav').hidden=true;$('.detail').hidden=false;
    host.dataset.cue=target.cue;
    $('#topic').textContent=target.title;
    $('.line').textContent=g[target.cue];
    play(user);
  }
  function menu(){
    current=null;stop();delete host.dataset.cue;
    $('nav').hidden=!chooser.hidden;$('.detail').hidden=true;$('#notice').hidden=true;
  }
  function choosing(open){
    if(open){stop();cancelCheck()}
    chooser.hidden=!open;
    $('nav').hidden=open||!!current;
    $('.detail').hidden=open||!current;
    $('#notice').hidden=true;
    change.setAttribute('aria-expanded',String(open));
    change.innerHTML=open?icon('back')+'戻る':icon('change')+'案内役を変える';
    const focus=open?$('#chooser [aria-pressed=true]'):change;
    focus.focus({preventScroll:true});
  }
  function close(minimized){
    if(minimized&&!chooser.hidden)choosing(false);
    closed=minimized;aside.hidden=minimized;$('#launch').hidden=!minimized;
    if(minimized){cancelCheck();stop();$('#launch').focus({preventScroll:true})}
    else{
      if(current&&current!==pageSection())menu();
      fit();$('#min').focus({preventScroll:true});
    }
    sync();
  }
  function pageSection(){
    const y=innerHeight*.36;
    return targets.find(t=>{const b=document.getElementById(t.anchor)?.getBoundingClientRect();return b&&b.top<=y&&b.bottom>y});
  }
  function cancelCheck(){
    clearTimeout(checkTimer);pendingAnchor=null;
  }
  // Measure how long a section stays under the reading line. A slow ongoing
  // scroll can trigger a cue even when the wheel or touch is still moving.
  let lastY=scrollY,lastMove=-Infinity;
  function check(){
    if(closed||document.hidden||!chooser.hidden||document.querySelector('dialog[open]'))return;
    const now=performance.now(),fast=now-lastMove<80&&Math.abs(scrollY-lastY)>innerHeight*.08;
    lastY=scrollY;lastMove=now;
    const target=pageSection(),anchor=target?.anchor||'';
    if(anchor===previousAnchor){cancelCheck();return}
    if(anchor===pendingAnchor&&!fast)return;
    cancelCheck();pendingAnchor=anchor;
    checkTimer=setTimeout(()=>{
      pendingAnchor=null;
      if(closed||document.hidden||!chooser.hidden||document.querySelector('dialog[open]'))return;
      if(pageSection()!==target){check();return}
      previousAnchor=anchor;
      if(target)show(target);else menu();
    },75);
  }
  function select(t,user){
    cancelCheck();previousAnchor=t.anchor;
    if(closed)return;
    if(!chooser.hidden)choosing(false);
    show(t,user);
  }
  change.onclick=()=>choosing(chooser.hidden);
  chooser.onclick=e=>{
    const button=e.target.closest('button[data-guide]');if(!button)return;
    const next=cast[buttons.indexOf(button)];
    choosing(false);
    if(next===g)return;
    g=next;
    updateQuery('guide',g.name.toLowerCase());
    renderGuide();
    unlock();
    const target=pageSection();
    if(target)select(target,true);
    else{previousAnchor='';menu()}
  };
  $('nav').onclick=e=>{
    const a=e.target.closest('a');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const t=byHash(a.hash);
    if(!t||!document.getElementById(t.anchor))return;
    // Let the existing site handle the same anchor for filters and story links.
    e.preventDefault();
    select(t,true);
    const link=document.querySelector('a[href="#'+t.anchor+'"]');
    if(link)link.click();
    else if(location.hash!==a.hash)location.hash=a.hash;
    else document.getElementById(t.anchor).scrollIntoView();
    $('#menu').focus({preventScroll:true});
  };
  $('#menu').onclick=()=>{menu();$('nav a').focus({preventScroll:true})};
  $('#again').onclick=()=>{if(!audible){audible=true;controls()}play(true,true)};
  $('#motion').onclick=()=>{paused=!paused;controls()};
  $('#sound').onclick=()=>{
    audible=!audible;controls();
    if(audible){unlock();if(current)play(true,true)}
    else{voice.mute();sound.enable(false)}
  };
  $('#min').onclick=()=>close(true);
  if(instant){
    const badge=document.createElement('span');
    badge.setAttribute('aria-hidden','true');badge.className='intro-name';
    badge.textContent=g.name;$('#launch').appendChild(badge);
    setTimeout(()=>badge.remove(),3600);
  }
  $('#launch').onclick=()=>{
    $('#launch .intro-name')?.remove();
    const url=new URL(location.href);
    if(url.searchParams.has('skip')){url.searchParams.delete('skip');try{history.replaceState(history.state,'',url)}catch{}}
    close(false);
  };
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!closed){e.preventDefault();if(!chooser.hidden)choosing(false);else if(current)menu();else close(true)}
    const delta=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3})[e.key];
    if(delta&&buttons.includes(e.target)){
      e.preventDefault();
      buttons[(buttons.indexOf(e.target)+buttons.length+delta)%buttons.length].focus({preventScroll:true});
    }
  });
  document.addEventListener('click',e=>{
    if(e.target===host||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button>0)return;
    if(e.target.closest('.video-trigger,.art-card,.art-open,.music-play,.player-play')){stop();return}
    const link=e.target.closest('a[href^="#"]');
    if(link){
      const t=byHash(link.hash);
      if(t&&current!==t)select(t,e.isTrusted);
      if(!t&&['#top','#projects','#links'].includes(link.hash)){cancelCheck();menu()}
    }
  },true);
  document.addEventListener('play',e=>{if(['AUDIO','VIDEO'].includes(e.target.tagName))stop()},true);
  document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
  document.addEventListener('keydown',unlock,true);
  addEventListener('hashchange',()=>{
    const t=byHash(location.hash);
    if(t&&current!==t)select(t,false);
    else if(!t)menu();
  });
  addEventListener('scroll',check,{passive:true});
  addEventListener('resize',fit);
  addEventListener('pointermove',e=>{
    if(closed||paused||e.pointerType==='touch')return;
    aimX=Math.min(1,Math.max(-1,(e.clientX-faceX)/340));
    aimY=Math.min(1,Math.max(-1,(e.clientY-faceY)/280));
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{aimX=aimY=0});
  document.addEventListener('visibilitychange',sync);
  addEventListener('pagehide',()=>{cancelCheck();stop();cancelAnimationFrame(frame)});
  addEventListener('pageshow',sync);
  reduced.addEventListener('change',()=>{paused=reduced.matches;controls()});
  renderGuide();sync();
  // Hidden images are normally decoded only when the chooser opens.
  buttons.forEach((button,i)=>{
    const face=button.querySelector('img');
    face.src=imageFor(cast[i]);
    face.decode?.().catch(()=>{});
  });
  unlock();
  const initial=byHash(location.hash);
  if(initial)select(initial,false);
})().catch(e=>console.error('案内を読み込めませんでした。',e));
