// The entrance soundscape starts only on opt-in. Speech has its own output.
(() => {
  'use strict';
  let ctx, master, air, room, send, noise, grit, suspendTimer, stepTimer;
  const base=new URL('.',document.currentScript?.src||location.href);
  const ambience=[];
  let music, musicGain, finished=false, extraVoice=null;
  let enabled=false, speaking=false, away=false, scene='title';
  let lastHover=-Infinity, lastNote=-1, lastCut=-Infinity;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tones=[164.81,195.998,220,246.94,293.66,329.63];
  const rand=(a,b)=>a+Math.random()*(b-a);
  const audible=()=>!!ctx && enabled && !away && !document.hidden;

  function gain(target, level) {
    const g=ctx.createGain();
    g.gain.value=level;
    g.connect(target);
    return g;
  }
  function approach(param, value, time) {
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, time);
  }
  function filter(target, type, hz, q=.7) {
    const node=ctx.createBiquadFilter();
    node.type=type;
    node.frequency.value=hz;
    node.Q.value=q;
    node.connect(target);
    return node;
  }
  function pan(target, position) {
    if (!ctx.createStereoPanner) return target;
    const p=ctx.createStereoPanner();
    p.pan.value=Math.max(-1,Math.min(1,position));
    p.connect(target);
    return p;
  }
  function buffer(seconds, channels, sample) {
    const length=Math.ceil(ctx.sampleRate*seconds);
    const b=ctx.createBuffer(channels,length,ctx.sampleRate);
    for(let i=0;i<channels;i++){
      const values=b.getChannelData(i);
      for(let j=0;j<length;j++) values[j]=sample(j/length,j);
    }
    return b;
  }

  function build() {
    const compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-14;
    compressor.knee.value=9;
    compressor.ratio.value=4;
    compressor.connect(ctx.destination);
    master=gain(compressor,0);
    const reverb=ctx.createConvolver();
    reverb.buffer=buffer(1.25,2,t=>t<.015?0:rand(-1,1)*(1-t)**4);
    reverb.connect(filter(master,'lowpass',2550));
    send=gain(reverb,.13);

    if(scene==='site')return;
    // Asynchronous filtered wind bands retain the depth of the painted layers.
    air=gain(master,0);
    noise=buffer(3.4,1,()=>rand(-1,1));
    for (const [freq,amp,rate,side] of [
      [280,.13,.079,-.63],[398,.092,.117,.58],[1480,.016,.164,.28]
    ]) {
      const breath=gain(pan(air,side),amp);
      const lfo=ctx.createOscillator();
      lfo.frequency.value=rate;
      lfo.connect(gain(breath.gain,amp*.42));
      lfo.start();
      const wind=ctx.createBufferSource();
      wind.buffer=noise;
      wind.loop=true;
      wind.playbackRate.value=rand(.76,1.25);
      wind.connect(filter(filter(breath,'lowpass',freq*1.9),'bandpass',freq,.62));
      wind.start(0,rand(0,3));ambience.push(lfo,wind);
    }
    // Five-bit, sample-held noise. Retriggering the same fragment gives it a
    // torn, repeating texture without driving the full mix into clipping.
    const stride=Math.max(2,Math.round(ctx.sampleRate/7100));
    let held=0;
    grit=buffer(.24,1,(_,i)=>{
      if(i%stride===0) held=Math.round(rand(-15,15))/15;
      return held;
    });
  }

  // A single out-of-DOM audio element stays alive through the door. It has
  // its own quiet gain, independent of the exterior ambience and the voices.
  function finishMusic(){
    finished=true;
    if(musicGain)approach(musicGain.gain,0,.008);
    if(music&&!music.paused)music.pause();
  }
  function soundtrack(){
    const url=window.offlineMusic||window.MANOR?.music;
    if(!url||music||finished||!audible())return;
    try{
      const track=new Audio();
      track.loop=false;
      track.playsInline=true;
      track.preload='auto';
      track.title='Lost and Found';
      musicGain=gain(ctx.destination,0);
      ctx.createMediaElementSource(track).connect(musicGain);
      track.addEventListener('ended',finishMusic,{once:true});
      track.src=window.offlineMusic||new URL(url,base).href;
      music=track;
    }catch(err){console.warn('BGMを読み込めませんでした。',err)}
  }
  function musicLevel(){
    if(!musicGain||finished)return;
    const volume=window.MANOR?.musicVolume??.13;
    const lower=speaking||!!extraVoice;
    approach(musicGain.gain,!audible()?0:volume*(lower?.34:1),lower?.038:.22);
  }
  function mixMusic(){
    if(!music||finished)return;
    if(music.ended){finishMusic();return}
    musicLevel();
    if(!audible()){music.pause();return}
    if(music.paused)music.play().catch(()=>{});
  }
  function retry(){
    if(!finished&&audible()&&music?.paused&&!music.ended)mixMusic();
  }
  // On a fresh deep link a browser may have rejected the first play().
  document.addEventListener('pointerdown',retry,{passive:true,capture:true});
  document.addEventListener('keydown',retry,true);
  document.addEventListener('play',e=>{
    const el=e.target;
    if(el===music||!(el instanceof HTMLMediaElement))return;
    if(el.closest('#music-library')&&document.getElementById('audio-tab-voice')?.getAttribute('aria-selected')==='true'){
      extraVoice=el;musicLevel();return;
    }
    finishMusic();
  },true);
  for(const name of ['pause','ended','error','emptied'])document.addEventListener(name,e=>{
    if(e.target===extraVoice){extraVoice=null;musicLevel()}
  },true);
  document.addEventListener('click',e=>{
    if(e.target.closest?.('.video-trigger'))finishMusic();
  },true);
  function envelope(target, at, peak, attack, length) {
    const env=gain(target,0);
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(peak,at+attack);
    env.gain.exponentialRampToValueAtTime(.00001,at+length);
    return env;
  }
  function partial(target, at, hz, peak, attack, length, endHz=hz) {
    const s=ctx.createOscillator();
    s.frequency.setValueAtTime(hz,at);
    if(hz!==endHz)s.frequency.exponentialRampToValueAtTime(endHz,at+length);
    s.connect(envelope(target,at,peak,attack,length));
    s.start(at);
    s.stop(at+length+.01);
  }
  function rustle(at, side, center, level, length, attack=.025) {
    const s=ctx.createBufferSource();
    s.buffer=noise;
    s.connect(filter(envelope(pan(room,side),at,level,attack,length),'bandpass',center,.76));
    s.start(at,rand(0,1));
    s.stop(at+length+.005);
  }
  function steps(side=-1) {
    if(!audible() || scene!=='walk' || reduced.matches)return;
    const at=ctx.currentTime+.01;
    rustle(at,side*.23,rand(170,245),.32,.34);
    rustle(at+.04,side*.32,rand(900,1550),.048,.41);
    partial(pan(room,side*.20),at,rand(92,107),.045,.015,.19,54);
    stepTimer=setTimeout(()=>steps(-side),rand(540,620));
  }
  function contact(at, position, freq, level) {
    const out=pan(room,position);
    partial(out,at,freq,level,.003,.17,freq*.68);
    partial(out,at,freq*3.3,level*.32,.001,.053,freq*1.35);
    rustle(at,position,1870,level*.9,.055,.0015);
  }
  function cut(at, intensity, position) {
    const offset=rand(0,.065);
    const hits=intensity>.72?4:2;
    const pitch=rand(.86,1.1);
    const shift=[0,.033,.053,.101];
    for(let i=0;i<hits;i++){
      const s=ctx.createBufferSource(),t=at+shift[i];
      const duration=[.028,.015,.033,.049][i];
      s.buffer=grit;
      s.playbackRate.value=pitch*[1,1,.71,.48][i];
      const out=pan(room,i>1?-.67*position:position);
      const env=envelope(out,t,intensity*(.098-.013*i),.0018,duration);
      s.connect(filter(filter(env,'lowpass',3150),'highpass',505));
      s.start(t,offset);
      s.stop(t+duration+.002);
    }
    partial(pan(room,.36*position),at,142,.071*intensity,.006,.21,46);
  }
  function door() {
    // Schedule against the audio clock, so even a dropped frame on mobile
    // keeps the final impact at the cut (1.06 s into the 1.48 s crossing).
    const t=ctx.currentTime;
    rustle(t+.01,-.08,185,.38,.94,.14);
    partial(room,t+.01,69,.082,.18,1.02,43);
    contact(t+.39,-.22,127,.092);
    rustle(t+.52,.35,619,.19,.58,.42);
    cut(t+.84,.36,-.66);
    cut(t+1.054,1,.38);
    partial(room,t+1.053,95,.12,.007,.38,38);
    rustle(t+1.058,-.18,431,.28,.34,.007);
  }
  function score(cue) {
    clearTimeout(stepTimer);
    // Give the old scene's scheduled sounds a short release, then keep them
    // silent even if audio is switched off and back on in quick succession.
    if(room)approach(room.gain,0,.009);
    if(scene==='site'){
      if(air)approach(air.gain,0,.02);
      for(const source of ambience.splice(0))source.stop(ctx.currentTime+.09);
      return;
    }
    if(!audible())return;
    room=gain(master,1);
    room.connect(send);
    lastCut=-Infinity;
    approach(air.gain,scene==='enter'?.05:scene==='walk'?1.22:scene==='line'?.36:.79,.31);
    if(reduced.matches)return;
    if(scene==='walk')stepTimer=setTimeout(steps,180);
    if(!cue)return;
    const t=ctx.currentTime+.008;
    switch(scene){
      case 'title': contact(t,0,176,.059);break;
      case 'walk': rustle(t,-.4,480,.17,1.5);break;
      case 'choose': contact(t,-.23,171,.075);contact(t+.096,.23,239,.05);break;
      case 'enter': door();break;
    }
  }
  function sync(cue) {
    clearTimeout(suspendTimer);
    if(!ctx)return;
    if(!audible()){
      score(false);
      mixMusic();
      approach(master.gain,0,.024);
      suspendTimer=setTimeout(()=>{
        if(!audible())ctx.suspend().catch(()=>{});
      },180);
      return;
    }
    ctx.resume().catch(()=>{});
    soundtrack();
    mixMusic();
    approach(master.gain,speaking?.22:.72,.055);
    score(cue);
  }
  document.addEventListener('visibilitychange',()=>sync(false));
  reduced.addEventListener('change',()=>sync(false));
  window.addEventListener('pagehide',()=>{away=true;sync(false)});
  window.addEventListener('pageshow',()=>{if(away){away=false;sync(false)}});
  window.ManorSound={
    get music(){return music},
    get enabled(){return enabled},
    get context(){return ctx},
    speaking(on){
      speaking=on;musicLevel();
      if(audible())approach(master.gain,on?.22:.72,on?.025:.12);
    },
    enable(on){
      if(on&&!ctx){
        try{
          const Context=window.AudioContext||window.webkitAudioContext;
          ctx=new Context();
          build();
        }catch{
          ctx?.close().catch(()=>{});
          ctx=null;
          return false;
        }
      }
      const changed=enabled!==!!on;
      enabled=!!on;
      sync(changed&&scene==='title');
      return enabled;
    },
    scene(name){
      if(scene===name)return;
      scene=name;
      mixMusic();
      score(true);
    },
    splice(strength=.55,position=0){
      if(!audible()||scene!=='walk'||reduced.matches||ctx.currentTime-lastCut<.135)return;
      const amplitude=Math.min(1,Math.max(0,Number(strength)||0));
      if(!amplitude)return;
      lastCut=ctx.currentTime;
      cut(lastCut+.004,amplitude,Number(position)||0);
    },
    hover(index){
      if(!audible()||scene!=='choose'||!tones[index]||reduced.matches)return;
      const now=ctx.currentTime;
      if(now-lastHover<.18||(index===lastNote&&now-lastHover<.78))return;
      lastHover=now;lastNote=index;
      contact(now+.008,(index-2.5)*.19,tones[index]*1.5,.04);
    },
    select(index){
      if(!audible()||!tones[index]||reduced.matches)return;
      contact(ctx.currentTime+.005,(index-2.5)*.1,tones[index],.078);
    }
  };
})();
