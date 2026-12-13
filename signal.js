// The parallax plates are sampled at their live positions. During each cut,
// displace the red and cyan channels independently in narrow horizontal bands.
(() => {
  'use strict';
  const canvas=document.getElementById('splice'),out=canvas.getContext('2d');
  const layer=()=>document.createElement('canvas').getContext('2d',{alpha:false});
  const flat=layer(),red=layer(),cyan=layer(),through=document.getElementById('through');
  const title=document.querySelector('h1'),palette=MANOR.cast.map(person=>person.color);
  const limit=x=>Math.min(1,Math.max(0,x));
  const smooth=(a,b,n)=>{const t=limit((n-a)/(b-a));return t*t*(3-2*t)};
  const cuts=[
    // distance, duration (in path units), amplitude, pan
    [.042,.040,.53,-.44],[.216,.052,.75,.52],[.409,.036,.45,-.84],
    [.565,.061,.84,.1],[.716,.039,.55,.72],[.847,.052,.93,-.19],[.954,.027,.35,.23]
  ];
  let w=0,h=0,sx=1,sy=1,frame=-1,taken=-1,blank=true,seed=0,accent;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let pointer=null,stroke=null,grabbed=-Infinity;
  function move(x,y){
    if(document.body.dataset.scene!=='title'||document.hidden||reduced.matches)return;
    const now=performance.now(),dx=pointer?x-pointer.x:0,dy=pointer?y-pointer.y:0;
    const distance=Math.hypot(dx,dy);
    if(pointer&&distance<1.5)return;
    const gap=pointer?now-pointer.time:Infinity;
    const speed=pointer?distance/Math.max(12,Math.min(gap,55)):.38;
    const fresh=!stroke||gap>235;
    const direction=dx>1?1:dx< -1?-1:stroke?.direction||1;
    // Keep the same cuts throughout a gesture so they move with the cursor
    // instead of flashing a different pattern on every mouse event.
    const strength=.43+.57*limit(speed/1.9);
    stroke={x:x/innerWidth,y:y/innerHeight,time:now,
      direction:fresh?direction:stroke.direction,
      strength:fresh?strength:stroke.strength*.58+strength*.42,
      color:fresh?Math.floor(now/235)%palette.length:stroke.color};
    pointer={x,y,time:now};
  }
  function startTouch(x,y){pointer={x,y,time:performance.now()}}
  const passive={passive:true,signal:window.manorEntrance?.signal};
  if(window.PointerEvent){
    addEventListener('pointerdown',e=>{if(e.pointerType==='touch')startTouch(e.clientX,e.clientY)},passive);
    addEventListener('pointermove',e=>{if(e.isPrimary)move(e.clientX,e.clientY)},passive);
  }else{
    addEventListener('mousemove',e=>move(e.clientX,e.clientY),passive);
    addEventListener('touchstart',e=>{if(e.touches.length===1)startTouch(e.touches[0].clientX,e.touches[0].clientY)},passive);
    addEventListener('touchmove',e=>{if(e.touches.length===1)move(e.touches[0].clientX,e.touches[0].clientY)},passive);
  }
  function r(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  function size(width,height){
    const scale=Math.min(1.6,devicePixelRatio||1,1296/Math.max(width,height));
    w=Math.round(width*scale);h=Math.round(height*scale);
    sx=w/width;sy=h/height;
    for(const c of [out,flat,red,cyan]){c.canvas.width=w;c.canvas.height=h}
    frame=-1;blank=true;
  }
  function clear(){
    if(!blank)out.clearRect(0,0,w,h);
    blank=true;
  }
  function change(scene){
    frame=-1;taken=-1;
    pointer=stroke=null;grabbed=-Infinity;
    title.classList.remove('cut');
    through.style.opacity='0';
    accent=document.body.style.getPropertyValue('--guide')||palette[0];
    clear();
  }
  function draw(im,target=im,opacity=1){
    if(!target._frame||!im.naturalWidth||!im.complete||opacity<.01)return;
    const [x,y,width,height,reverse]=target._frame;
    flat.setTransform(reverse?-sx:sx,0,0,sy,(x+(reverse?width:0))*sx,y*sy);
    flat.globalAlpha=opacity;
    flat.drawImage(im,0,0,width,height);
  }
  function capture(avenue,estate,trees,entry){
    flat.resetTransform();flat.globalAlpha=1;
    flat.fillStyle='#101311';flat.fillRect(0,0,w,h);
    draw(avenue,avenue,Number(avenue.style.opacity));
    draw(estate.firstElementChild,estate,Number(estate.style.opacity));
    if(!entry)for(const im of trees)draw(im,im,Number(im.style.opacity));
    for(const plane of [red,cyan]){
      plane.globalCompositeOperation='source-over';
      plane.drawImage(flat.canvas,0,0);
      plane.globalCompositeOperation='multiply';
      plane.fillStyle=plane===red?'#ff0000':'#00ffff';
      plane.fillRect(0,0,w,h);
    }
  }
  function mark(x,y,width,height,color,a){
    out.globalAlpha=a;out.fillStyle=color;
    out.fillRect(Math.round(x*w),Math.round(y*h),Math.round(width*w),Math.max(1,Math.round(height*h)));
  }
  function strip(x,y,width,height,dx,split,opacity=1){
    const left=Math.round(w*x),top=Math.round(h*y),a=Math.round(w*width),b=Math.max(1,Math.round(h*height));
    const shift=Math.round(w*dx),fringe=Math.round(w*split);
    out.globalAlpha=opacity;
    out.fillStyle='#0a0d0b';out.fillRect(left,top,a,b);
    out.drawImage(cyan.canvas,left-shift-fringe,top,a,b,left,top,a,b);
    out.globalCompositeOperation='lighter';
    out.drawImage(red.canvas,left-shift+fringe,top,a,b,left,top,a,b);
    out.globalCompositeOperation='source-over';
  }
  function cover(amount){
    const {x,direction,color}=stroke;
    const y=Math.max(.145,Math.min(.966,stroke.y)),unit=Math.min(1,w/h);
    const span=Math.min(.55,.35*h/w)*(.73+.42*amount);
    const offset=direction*span*.135*amount,split=span*(.006+.014*amount);
    const alpha=limit(amount*1.35);
    // A displaced sliver of the live painting, with two smaller offset echoes.
    strip(x-span*.54,y-.012*unit,span,.021*unit,offset,split,alpha);
    strip(x-span*.28,y+.01*unit,span*.61,.006*unit,-offset*.72,split*.53,.84*alpha);
    strip(x-span*.39,y-.049*unit,span*.54,.008*unit,-offset*.91,split*.8,.88*alpha);
    strip(x-span*.08,y+.048*unit,span*.39,.011*unit,offset*.68,split,.78*alpha);
    mark(x-span*.42,y-.053*unit,span*.14,.002*unit,palette[color],alpha);
    mark(x+span*.08,y+.06*unit,span*.17,.003*unit,palette[(color+3)%6],alpha);
    for(let i=0;i<6;i++)mark(x+span*(.34+.022*i),y+.015*unit,span*.011,.004*unit,'#faf3e2',.8*alpha);
    const rect=title.getBoundingClientRect();
    const row=(stroke.y*innerHeight-rect.top)/rect.height*2;
    const near=x*innerWidth<rect.right+40&&row>-.24&&row<2.24;
    const band=row>=0&&row<=2?Math.min(.8,Math.max(.14,row%1)):.47;
    title.style.setProperty('--cut-alpha',String(alpha*(near?1:.72)));
    title.style.setProperty('--cut-offset',(direction*amount*(near?.153:.095))+'em');
    title.style.setProperty('--cut-band',band*100+'%');
    title.classList.add('cut');
  }
  function tear(amount,pan,entry){
    const center=.5+.32*pan;
    for(let i=0;i<5+amount*9;i++){
      const x=center+(r()-.5)*.83,y=.095+r()*.8;
      const d=(r()-.5)*.215*amount,len=.036+r()*.37;
      const tall=(.003+r()**3*.076)*(.44+amount);
      strip(x-len*.5,y,len,tall,d,.002+amount*r()*.013,Math.min(1,.45+amount*.65));
      if(i%3===0)strip(x-len*.38,y+tall+.002,len*.92,.004,-d*1.4,amount*.004,.87);
      if(i%2)mark(x-len*.45,y,len*r()*.43,.001+r()*.004,entry?accent:palette[i%6],.46+.48*amount);
    }
    if(amount>.51){
      const y=.32+.35*r();
      strip(.015,y,.97,.023,amount*.044,.009*amount,.93);
      strip(.26,y+.023,.74,.007,-amount*.09,.013*amount,.95);
    }
  }
  function blackout(u){
    const f=smooth(.58,.94,u),end=smooth(.835,.985,u);
    // The dark opening expands out from the hinge in offset strips.
    for(let i=0;i<56;i++){
      const width=limit(f*(.70+r()*.65)+end);
      const x=(1-width)*(.23+.54*r());
      mark(x,i/56,width,1/56+.001,'#141615',1);
      if(i%2)mark(r()>.5?x:x+width-.11,i/56,.11*r(),.002,i%3?accent:'#f1eee4',.96*(1-end));
    }
    if(u>.64){
      const shrink=(1-smooth(.8,.97,u));
      for(let i=0;i<6;i++){
        mark(.5+shrink*((i-3)*.077+.13*(r()-.5)),.49+(r()-.5)*.12,.075*shrink,.005+.018*r(),palette[i],.96);
      }
    }
    through.style.opacity=String(end);
  }
  function paint(scene,t,p,u,reduce,avenue,estate,trees){
    const entry=scene==='enter',hero=scene==='title';
    if(!hero&&scene!=='walk'&&!entry)return;
    if(reduce){title.classList.remove('cut');clear();return}
    let power=0,pan=0;
    if(hero){
      if(!stroke)return;
      const now=performance.now();
      power=stroke.strength*(1-smooth(42,235,now-stroke.time));
      if(power<.025){
        stroke=null;title.classList.remove('cut');clear();return;
      }
      if(!avenue.naturalWidth||!avenue.complete)return;
      if(blank||now-grabbed>95){capture(avenue,estate,trees,false);grabbed=now}
      clear();cover(power);blank=false;return;
    }else if(scene==='walk'){
      for(let i=0;i<cuts.length;i++){
        const [start,len,amp,pos]=cuts[i],age=(p-start)/len;
        if(age<0||age>1)continue;
        power=amp*(1-smooth(.2,1,age));
        pan=pos;
        if(taken!==i){taken=i;ManorSound.splice(amp,pos)}
        break;
      }
    }else if(entry){
      power=.42*(1-smooth(.025,.102,Math.abs(u-.32)))+smooth(.42,.685,u)*(1-smooth(.74,.96,u));
    }
    if(power<.04&&(!entry||u<.54)){clear();return}
    const key=entry?Math.round(u*36):Math.floor(t*18)+1;
    if(key===frame&&!blank)return;
    frame=key;seed=key+9358;clear();
    if(avenue.naturalWidth===0||!estate.firstElementChild.naturalWidth){frame=-1;return}
    if(!entry||u<.89)capture(avenue,estate,trees,entry);
    if(power>.04)tear(power,pan,entry);
    if(entry&&u>.58)blackout(u);
    blank=false;
  }
  window.ManorSignal={size,change,paint};
})();
