// One speech bus for every scene. Decoding the clip once also gives us an
// amplitude curve to drive the guide's mouth through words and pauses.
(() => {
  'use strict';
  // A portfolio needs the guide's voice only. The forest soundscape is confined
  // to the entrance document.
  const sound=window.ManorSound ||= {
    context:null,enabled:false,speaking(){},
    enable(on){
      if(on){
        try{
          this.context ||= new (window.AudioContext||window.webkitAudioContext)();
          this.context.resume().catch(()=>{});
        }catch{this.enabled=false;return false}
      }
      this.enabled=on;
      return on;
    }
  }, cache=new Map();
  const base=new URL('.',document.currentScript?.src || location.href);
  const order=['select','decide','enter','movies','artworks','novels','music','comics','about'];
  const file=(name,part)=>name.toLowerCase()+'_'+part+'.mp3';
  function analyse(buffer){
    const pcm=buffer.getChannelData(0);
    const block=Math.round(buffer.sampleRate/100);
    const values=new Float32Array(Math.ceil(pcm.length/block));
    for(let i=0,k=0;i<pcm.length;i+=block,k++){
      const end=Math.min(i+block,pcm.length);
      let sum=0;
      for(let j=i;j<end;j++)sum+=pcm[j]*pcm[j];
      const rms=Math.sqrt(sum/(end-i));
      const amp=Math.max(0,Math.min(1,(rms-.006)/.155));
      const open=Math.sqrt(amp);
      const prev=k===0?0:values[k-1];
      values[k]=prev+(open-prev)*(open>prev?.64:.29);
    }
    // Keep quiet breaths and consonants. Only skip the silent leader before a
    // portfolio cue, never edit the original file or retime the entrance.
    const limit=Math.min(buffer.length,Math.floor(buffer.sampleRate*.147));
    let first=limit;
    for(let ch=0;ch<buffer.numberOfChannels;ch++){
      const channel=buffer.getChannelData(ch);
      for(let i=0;i<first;i++)if(Math.abs(channel[i])>.0015){first=i;break}
    }
    return {buffer,values,lead:Math.max(0,first/buffer.sampleRate-.032)};
  }
  const originals=new Map();
  function decode(key){
    if(!originals.has(key)){
      const ctx=sound.context;
      const url=window.offlineVoices?.[key]||new URL('voices/'+key,base).href;
      const data=fetch(url).then(r=>{
        if(!r.ok)throw Error(key);
        return r.arrayBuffer();
      }).then(b=>ctx.decodeAudioData(b));
      originals.set(key,data);
      data.catch(()=>originals.delete(key));
    }
    return originals.get(key);
  }
  // Join slices at quiet boundaries before calculating the mouth timing.
  // No transcoding and no additional players to keep in sync.
  async function assemble(key){
    const spans=window.MANOR?.clips?.[key.slice(0,-4)];
    if(!spans?.length)return decode(key);
    const rate=sound.context.sampleRate;
    const parts=await Promise.all(spans.map(async ([id,start=0,end])=>{
      const clip=await decode(id+'.mp3');
      const from=Math.round(start*rate);
      const until=end==null?clip.length:Math.min(clip.length,Math.round(end*rate));
      if(until<=from)throw Error('Invalid voice range '+id);
      return {clip,from,until};
    }));
    const length=parts.reduce((n,s)=>n+s.until-s.from,0);
    const joined=sound.context.createBuffer(parts[0].clip.numberOfChannels,length,rate);
    let offset=0;
    for(const {clip,from,until} of parts){
      const count=until-from,fade=Math.min(Math.ceil(.004*rate),Math.floor(count/2));
      for(let i=0;i<joined.numberOfChannels;i++){
        const out=joined.getChannelData(i).subarray(offset,offset+count);
        out.set(clip.getChannelData(i%clip.numberOfChannels).subarray(from,until));
        for(let j=0;j<fade;j++){out[j]*=j/fade;out[count-1-j]*=j/fade}
      }
      offset+=count;
    }
    return joined;
  }
  function load(key){
    if(!cache.has(key)){
      const data=assemble(key).then(analyse);
      cache.set(key,data);
      data.catch(()=>{if(cache.get(key)===data)cache.delete(key)});
    }
    return cache.get(key);
  }
  let current=null;
  function detach(cue){
    if(!cue.source)return;
    const {source,gain}=cue;
    cue.source=null;
    source.onended=null;
    try{source.stop()}catch{}
    source.disconnect();gain.disconnect();
    sound.speaking(false);
  }
  function stop(){
    if(current)detach(current);
    current=null;
  }
  function finish(cue){
    if(cue!==current||cue.done)return;
    detach(cue);cue.done=true;cue.wait=0;
  }
  function silent(cue){
    detach(cue);
    cue.pending=false;cue.silent=true;
    cue.start(cue.length);
  }
  function play(guide,part,start,onError){
    stop();
    const key=file(guide.name,part),length=guide.seconds[order.indexOf(part)];
    const cue=current={key,part,length,start,onError,age:0,wait:0,done:false,pending:true,silent:false};
    if(!sound.enabled)return silent(cue);
    const ctx=sound.context;
    const fail=()=>{
      if(current!==cue||!cue.pending)return;
      silent(cue);onError();
    };
    load(key).then(({buffer,values,lead})=>{
      if(current!==cue||!cue.pending||!sound.enabled)return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=buffer;
      source.connect(gain);gain.connect(ctx.destination);
      gain.gain.value=document.hidden?0:1;
      const inside=order.indexOf(part)>=3;
      const skip=inside?lead:0;
      Object.assign(cue,{source,gain,values,skip,length:buffer.duration-skip});
      source.onended=()=>finish(cue);
      sound.speaking(true);
      cue.at=ctx.currentTime+(inside?.009:.025);
      source.start(cue.at,skip);
      cue.pending=false;cue.age=0;
      start(cue.length);
    }).catch(fail);
  }
  function tick(dt){
    const cue=current;
    if(!cue)return;
    if(cue.done){cue.wait+=dt;return}
    cue.age+=dt;
    if(cue.pending&&cue.age>5){cue.age=0;silent(cue);cue.onError()}
    if(cue.silent&&cue.age>=cue.length)finish(cue);
    if(cue.source&&cue.age>cue.length+3){
      // Recover from devices that never resumed their audio context.
      finish(cue);cue.onError();
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(!current?.gain)return;
    current.gain.gain.value=document.hidden?0:1;
    if(document.hidden&&sound.context)sound.context.suspend().catch(()=>{});
    else if(sound.enabled&&sound.context)sound.context.resume().catch(()=>{});
  });
  window.GuideVoice={
    play,stop,tick,
    prime(guide,part){
      if(sound.enabled)load(file(guide.name,part)).catch(()=>{});
    },
    mute(){
      const cue=current;
      if(!cue||cue.done)return;
      if(cue.source)cue.age=Math.max(0,sound.context.currentTime-cue.at);
      if(cue.pending)cue.age=0;
      detach(cue);cue.pending=false;cue.silent=true;
    },
    get cue(){return current},
    get mouth(){
      const cue=current;
      if(!cue||cue.done)return null;
      if(cue.pending)return 0;
      if(cue.silent)return null;
      const at=Math.floor(100*(sound.context.currentTime-cue.at+cue.skip+.02));
      return cue.values[at]||0;
    }
  };
})();
