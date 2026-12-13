/* A stack of painted cels. Space the tree pairs along z; the camera passes
   them in sequence. Coordinates are relative to the vanishing point. */
(() => {
 const $=q=>document.querySelector(q),clip=x=>Math.min(1,Math.max(0,x)),mix=(a,b,x)=>a+(b-a)*x;
 const smooth=(a,b,n)=>{const f=clip((n-a)/(b-a));return f*f*(3-2*f)};
 const avenue=$('#avenue'),house=$('#estate'),layers=$('#trees'),mist=$('#mist');
 const door=$('#door'),hinges=[...door.querySelectorAll('i')],track=$('.track');
 const motes=$('#lights'),pen=motes.getContext('2d',{alpha:true});
 let w,h,bw,bh,px,py,margin,aspect,short,prev='',lastDraw=-1;
 const paintings=[];
 const ready=[];
 const signal=window.ManorSignal;
 function cel(name,cls=''){
   const im=new Image();im.alt='';im.draggable=false;im.className=cls;
   im.src='./assets/'+name+'.webp';layers.append(im);
   im.style.width='1000px';im.style.height='1000px';paintings.push(im);
   return im;
 }
 function place(im,x,y,width,height,alpha,mirror=false){
   if(alpha<.009||x>w+8||x+width< -8){if(im.style.opacity!=='0')im.style.opacity='0';return}
   im.style.opacity=alpha.toFixed(3);
   im._frame=[x,y,width,height,mirror,alpha];
   im.style.transform='matrix('+[(mirror?-1:1)*width/1000,0,0,height/1000,x+(mirror?width:0),y].join(',')+')';
 }
 // The final branches and the edge of the garden.
 const far=[cel('oak','bough'),cel('oak','bough')];
 const rowDefs=[
   // crossing, heights, canopy spacing, paired lanterns
   [.885,1.05,1,1],[.742,.97,1.02,0],[.576,1.18,.91,1],
   [.434,1.00,1.11,0],[.263,1.04,.97,1]
 ];
 const rows=rowDefs.map(([cross,scale,space,lamp],i)=>({
   side:[-1,1].map((sign,k)=>({
    tree:cel('elm',i>2?'bough':''),light:lamp?cel('post'):null,
    sign,pass:cross+(k?1:-1)*(.012+i*.001)*(i%2?-1:1),
    height:scale*(k?.97:1.03),spacing:space*(1+.06*Math.sin(k+3*i)),i
   }))
 }));
 const first=cel('canopy','nearest');
 for(const im of [avenue,house.firstElementChild,...paintings]){
   ready.push(im.decode?im.decode():new Promise(resolve=>im.complete?resolve():im.onload=resolve));
 }
 function reset(){
   const b=$('#world').getBoundingClientRect();
   w=b.width;h=b.height;aspect=w/h;
   short=Math.min(w,h);bw=Math.max(w,1672/941*h);bh=bw*941/1672;
   margin=Math.min(1,aspect/1.6);px=w/2;py=h/2;
   signal.size(w,h);
   const dpr=Math.min(1.5,window.devicePixelRatio||1,1800/w);
   motes.width=Math.round(w*dpr);motes.height=Math.round(h*dpr);pen.setTransform(dpr,0,0,dpr,0,0);prev='';
   for(const plane of [house,avenue]){plane.style.width=bw+'px';plane.style.height=bh+'px'}
 }
 function setPlane(plane,s,x,y,anchorX=.5,anchorY=.5){
   plane._frame=[px+x-s*bw*anchorX,py+y-s*bh*anchorY,s*bw,s*bh,false,1];
   plane.style.transform='matrix('+[s,0,0,s,x-s*bw*anchorX,y-s*bh*anchorY].join(',')+')';
 }
 function forest(p,x,y,t) {
   const wind=Math.sin(t*.52)*.004;
   const advance=.10*smooth(0,.19,p)+.90*p;
   const bend=Math.sin(p*8.4)*Math.sin(p*Math.PI);
   const focusX=px+.098*w*smooth(.92,1.55,aspect)*(1-smooth(0,.43,p))+(x*.008-.028*bend)*short;
   const focusY=h*(.605-.045*smooth(.12,.73,p))+.008*y*short;
   const magnify=1.049*Math.exp(1.84*advance)+.17*smooth(.92,1.55,aspect)*(1-smooth(0,.36,p));
   const approach= .139*magnify;
   setPlane(avenue,magnify,focusX-px,focusY-py,.50,.604);
   const clear=smooth(.57,.704,p),rise=smooth(.665,.973,p);
   const houseScale=mix(approach,1.02,rise);
   const yDoor=mix(focusY,py+.117*bh*houseScale,rise);
   setPlane(house,houseScale,mix(focusX,px+x*.005*w,rise)-px,yDoor-py,.504,.617);
   house.style.opacity=clear;
   // The distant doorway replaces the tiny painted door in the path so the
   // eye has a single landmark even during the hand-off to the garden.
   const dissolve=smooth(.867,.987,p),open=smooth(.57,.8,p);
   const mask='radial-gradient(ellipse closest-side at 50% 55%,black '+(49+17*open+102*dissolve)+'%,transparent '+(99+85*dissolve)+'%)';
   house.style.webkitMaskImage=dissolve>.99?'none':mask;
   house.style.maskImage=dissolve>.99?'none':mask;
   avenue.style.opacity=1-smooth(.95,1,p);
   mist.style.opacity=.235*Math.sin(Math.PI*smooth(.46,.865,p));
   const narrow=1-smooth(.5,1.48,aspect);
   for(let i=0;i<2;i++){
     const dir=i?1:-1;
     const z=smooth(i?.59:.54,i?.96:.925,p);
     const hh=h*(1.065+.39*z),ww=Math.min(.75*hh,w*(.53+.18*z+.20*narrow));
     const outer=w*(.011+.70*z+.09*narrow)+ww*.045*(i?1:0);
     place(far[i],(i?w-ww+outer:-outer)+short*(.028*x+wind),h-hh+short*(.015+.012*y),ww,hh,
       smooth(.44,.655,p)*(1-smooth(.88,.97,p)),!!i)
   }
   for(const pair of rows){
    for(const r of pair.side) {
     const dist=r.pass-p;
     // A common perspective division makes the root, foliage and lamp on
     // each side travel together. The outer trunk passes the viewer first.
     const z=.215/Math.max(.102,.143+dist);
     const alpha=smooth(.288,.506,z)*(1-smooth(1.55,2.025,z));
     if(!alpha){r.tree.style.opacity=0;if(r.light)r.light.style.opacity=0;continue}
     const scale=short*z;
     const span=w*(.397*r.spacing*z)*(1+.64*narrow);
     const ground=focusY+.393*h*z;
     const sway=(wind*Math.sin(3*r.i+1)+.013*x)*scale;
     const root=focusX+r.sign*span+sway;
     const height=h*z*r.height*(1.16+.12*(1-margin));
     const width=Math.min(.74*height,w*(.51+.59*narrow)*z*(1.25+.12*Math.cos(r.i)));
     // No sharp cut at the top as small crowns come into view.
     const top=ground-height+scale*.014*y;
     const depth=alpha*(.83+.17*smooth(.36,.92,z));
     place(r.tree,root-width*(r.sign<0?.31:.69),top,width,height,depth,r.sign>0);
     if(r.light){
       const size=z*Math.min(h*.314,w*.465);
       const center=focusX+r.sign*span*(.731+.107*narrow)+sway;
       place(r.light,center-size/3,ground-size*.97+h*z*.012,size*.667,size,alpha,r.sign>0);
     }
    }
   }
   const firstAway=smooth(-.015,.335,p);
   const ww=w*(1.055+.086*narrow+firstAway*1.56),hh=h*(1.07+.91*firstAway);
   place(first,px-ww/2+.13*(focusX-px)+short*(.019*x+wind),(.55*h-.554*hh)+short*.014*y,ww,hh,1-smooth(.193,.327,p));
 }
 // Small points of light live in depth, instead of moving with any one cel.
 let seed=1941;
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const dust=Array.from({length:50},(_,i)=>({x:random()-.5,y:random()-.5,z:random(),a:random()*Math.PI*2,v:random()*.59+.36,r:.43+random()*1.1,star:i%12===0}));
 const glow=document.createElement('canvas');glow.width=glow.height=80;
 const brush=glow.getContext('2d'),fade=brush.createRadialGradient(40,40,0,40,40,40);fade.addColorStop(0,'#fffad6');fade.addColorStop(.076,'#ffe59bd9');fade.addColorStop(.19,'#ffe17c80');fade.addColorStop(.49,'#e9bf4826');fade.addColorStop(1,'#deb66a00');brush.fillStyle=fade;brush.fillRect(0,0,80,80);
 function particles(t,p,scene,x,reduce){
    pen.clearRect(0,0,w,h);pen.globalCompositeOperation='lighter';
    if(reduce)t=3.1;
    let n=aspect<.85?32:50;
    for(let i=0;i<n;i++){
      const f=dust[i],phase=f.a+t*f.v,depth=(f.z+3.1*p)%1;
      const radius=.6/(1.33-depth);
      const u=px+w*radius*(f.x*1.52+.036*Math.sin(phase*.65))+.014*x*short;
      const v=py+h*radius*(f.y*1.54+Math.sin(phase*.96)*.054+.065);
      if(u< -10||v< -10||u>w+10||v>h+10)continue;
      const size=radius*1.72*f.r*Math.min(1.45,short/600);
      pen.globalAlpha=(.56+.42*Math.cos(phase*2.4))*smooth(.01,.12,depth)*(1-smooth(.85,1,depth))*(scene==='choose'?.57:1);
      pen.drawImage(glow,u-size*7,v-size*7,size*14,size*14);
      if(f.star){
        const b=size*2.1;pen.fillStyle='#ffe6ae';
        pen.beginPath();pen.moveTo(u-b,v);pen.lineTo(u-b*.15,v-b*.18);pen.lineTo(u,v-b*1.45);pen.lineTo(u+b*.15,v-b*.18);pen.lineTo(u+b,v);pen.lineTo(u+b*.15,v+b*.18);pen.lineTo(u,v+b*1.45);pen.lineTo(u-b*.15,v+b*.18);pen.fill();
      }
    }
    pen.globalAlpha=1;
 }
 function render(scene,time,p,enter,x,y,reduce){
   if(reduce){x=y=0;time=0}
   const change=scene!==prev;
   if(change){
     prev=scene;
     layers.style.display=scene==='walk'||scene==='title'?'block':'none';
     door.style.display=scene==='enter'?'block':'none';
     if(scene!=='walk'&&scene!=='title'){
       avenue.style.opacity=0;house.style.opacity=1;house.style.webkitMaskImage='none';house.style.maskImage='none';mist.style.opacity=0;
     }
     signal.change(scene);
   }
   if(reduce&&!change)return;
   if(scene==='walk'||scene==='title'){
     forest(p,x,y,time);
     if(scene==='walk')track.style.setProperty('--pct',(p*100)+'%')
   }else if(scene==='enter'){
     const turned=smooth(.21,.74,enter),approach=smooth(.015,.935,enter);
     const scale=1.02*Math.exp(2.51*approach);
     setPlane(house,scale,0,.117*bh*(1-smooth(0,.57,enter)),.504,.617);
     const a=Math.max(0,Math.cos(turned*Math.PI*.5));
     hinges[0].style.transform='scaleX('+a+') skewY('+(turned*12)+'deg)';
     hinges[1].style.transform='scaleX('+a+') skewY('+(-turned*12)+'deg)';
     house.style.opacity=1;
   }else{
     setPlane(house,1.02,x*.005*w,y*.005*h,.504,.5);
   }
   signal.paint(scene,time,p,enter,reduce,avenue,house,paintings);
   if(change||time-lastDraw>.029){particles(time,p,scene,x,reduce);lastDraw=time}
 }
 reset();
 window.ManorForest={ready:Promise.all(ready),render,reset};
})();
