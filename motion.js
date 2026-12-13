/* GuideMotion — single-image character rig, no external runtime. */
(() => {
  'use strict';
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const smooth = t => (t = clamp(t, 0, 1), t*t*(3 - 2*t));
  const {sin, cos, abs} = Math;
  const cols = 48, rows = 100;
  const vs = `
    attribute vec4 v;
    varying vec2 uv;
    void main() {
      uv = v.zw;
      gl_Position = vec4(2.0*v.x-1.0, 1.0-2.0*v.y, 0.0, 1.0);
    }`;
  const fs = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 uv;
    uniform sampler2D art;
    uniform vec4 face; // eye center, horizontal and vertical scale
    uniform vec4 pose; // rotation, blink, speech
    uniform vec2 mouth;
    uniform vec4 lip; // half width, curve, relative angle, opening
    uniform sampler2D lids;
    uniform float layered;
    void main() {
      vec2 src = uv;
      vec4 overlay = vec4(0.0);
      if (pose.z > 0.0001 || pose.w > 0.0001) {
        mat2 rot = mat2(pose.x, -pose.y, pose.y, pose.x);
        vec2 p = rot * ((uv - face.xy) / face.zw);
        float delta = 0.0;
        if (pose.z > 0.0001 && abs(p.x)<1.0 && abs(p.y)<0.4) {
          vec2 coord = vec2(p.x*.5+.5, p.y*1.25+.5);
          if(layered>.5) {
            float q=clamp((abs(p.x)-.5)/.28846,-1.,1.);
            float sweep=(1.-pose.z)*(.19-.132*q*q);
            float edge=(16.5-17.*q*q-8.*q)/260.;
            vec4 skin=texture2D(lids,vec2(coord.x,coord.y*.5));
            float reveal=1.-smoothstep(edge-.012,edge+.006,p.y+sweep);
            skin*=mix(reveal,1.,smoothstep(.67,.98,pose.z))*smoothstep(.0,.38,pose.z);
            vec4 lashes=texture2D(lids,vec2(coord.x,.5+clamp(coord.y+sweep*1.25,0.,1.)*.5))*smoothstep(.01,.36,pose.z);
            overlay=lashes+skin*(1.-lashes.a);
          } else {
          overlay = texture2D(lids,coord)*smoothstep(0.13,0.93,pose.z);
          float x = abs(abs(p.x)-0.5);
          float vertical = 1.0-smoothstep(0.025,0.245,abs(p.y));
          delta = (p.y-.034)*vertical*pose.z*(1.0-smoothstep(.20,.34,x))*0.98;
          }
        }
        if (pose.w > 0.0001) {
          vec2 q = rot * ((uv-mouth) / face.zw);
          float radius = dot(q*vec2(3.05,3.5),q*vec2(3.05,3.5));
          float region = 1.0-smoothstep(0.0,1.0,radius);
          if (lip.x>0.0) {
            float c=cos(lip.z), s=sin(lip.z);
            vec2 local = mat2(c,-s,s,c)*q;
            float u = local.x/lip.x;
            float v = (local.y+.007-.023*pose.w-u*u*lip.y)/(.009+lip.w*pose.w);
            float r = length(vec2(u,v));
            vec3 pink = mix(vec3(.37,.145,.16),vec3(.91,.52,.48),smoothstep(-.28,.7,v));
            vec3 fill = mix(pink,vec3(.34,.138,.154),smoothstep(.56,.92,r));
            float alpha = smoothstep(.0,.23,pose.w)*(1.0-smoothstep(.8,1.15,r));
            overlay += vec4(fill,1.0)*alpha;
          } else {
            delta -= pose.w * region * (0.017 + 0.55*clamp(q.y,-0.115,0.115));
          }
        }
        src += delta*vec2(-pose.y,pose.x)*face.zw;
      }
      gl_FragColor = overlay + texture2D(art,src)*(1.0-overlay.a);
    }`;

  class GuideMotion {
    constructor(canvas) {
      this.canvas = canvas;
      this.aspect = 1;
      this.gl = canvas.getContext('webgl', {alpha:true, antialias:false,
        premultipliedAlpha:true, preserveDrawingBuffer:true, depth:false, stencil:false});
      if (this.gl) {
        this.lost = e => e.preventDefault();
        this.restored = () => {
          this.initGL();
          const last=this.last;
          if (this.image) this.setImage(this.image, this.eyes);
          if (last) this.draw(...last);
        };
        canvas.addEventListener('webglcontextlost', this.lost);
        canvas.addEventListener('webglcontextrestored', this.restored);
        this.initGL();
      } else {
        this.ctx = canvas.getContext('2d');
        this.scratch = document.createElement('canvas');
      }
    }
    initGL() {
      const g = this.gl;
      const prog = this.program = g.createProgram();
      for (const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]) {
        const shader = g.createShader(type);
        g.shaderSource(shader, src);
        g.compileShader(shader);
        if (!g.getShaderParameter(shader,g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(shader));
        g.attachShader(prog, shader);
        g.deleteShader(shader);
      }
      g.linkProgram(prog);
      if (!g.getProgramParameter(prog,g.LINK_STATUS)) throw Error(g.getProgramInfoLog(prog));
      g.useProgram(prog);
      this.u = {};
      for (const name of ['face','pose','mouth','lip','layered']) this.u[name] = g.getUniformLocation(prog,name);
      this.vertices = new Float32Array((rows+1)*(cols+1)*4);
      const indices = [];
      for (let y=0; y<=rows; y++) {
        for (let x=0; x<=cols; x++) {
          const i=y*(cols+1)+x;
          this.vertices[i*4+2]=x/cols;
          this.vertices[i*4+3]=y/rows;
          if (x<cols && y<rows) {
            indices.push(i,i+1,i+cols+1,i+1,i+cols+2,i+cols+1);
          }
        }
      }
      this.indices = g.createBuffer();
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.indices);
      g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), g.STATIC_DRAW);
      this.buff = g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER, this.buff);
      g.bufferData(g.ARRAY_BUFFER, this.vertices.byteLength, g.DYNAMIC_DRAW);
      const v = g.getAttribLocation(prog,'v');
      g.enableVertexAttribArray(v);
      g.vertexAttribPointer(v,4,g.FLOAT,false,0,0);
      g.uniform1i(g.getUniformLocation(prog,'lids'),1);
      g.activeTexture(g.TEXTURE1);
      this.lids = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, this.lids);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
      g.activeTexture(g.TEXTURE0);
      this.texture = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, this.texture);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    }
    setImage(image, eyes) {
      this.image=image;
      this.eyes=eyes;
      const iw=image.naturalWidth || image.width, ih=image.naturalHeight || image.height;
      const factor=Math.min(1,(Number(this.canvas.dataset?.detail)||1500)/Math.max(iw,ih));
      const w=this.canvas.width=Math.max(1,Math.round(iw*factor));
      const h=this.canvas.height=Math.max(1,Math.round(ih*factor));
      const a=this.aspect=w/h;
      const valid = eyes && eyes.x>0 && eyes.x<1 && eyes.y>0 && eyes.y<1 && eyes.d>0 && eyes.d<0.85;
      const x=this.x=valid ? eyes.x : 0.5;
      const y=this.y=valid ? eyes.y : clamp(0.012+0.237*a,0.09,0.34);
      const d=this.d=valid ? eyes.d*a : clamp(0.187*a-0.016,0.043,0.21);
      this.face=!!valid;
      this.tilt=valid ? clamp(eyes.tilt || 0,-0.85,0.85) : 0;
      this.mx=valid && eyes.mx != null ? eyes.mx : x-0.70*d*sin(this.tilt)/a;
      this.my=valid && eyes.my != null ? eyes.my : y+0.70*d*cos(this.tilt);
      this.neck=clamp(y+d*1.08,0.12,0.75);
      // Include the jaw and collar in the same rigid region as the eyes.
      // A portrait ending near the collar has less room for a bow.
      this.collar=Math.min(.86,Math.max(this.neck+.70*d,y+1.78*d));
      this.waist=Math.min(.985,this.collar+clamp(5.2*d,.205,.42));
      this.hips=Math.min(.995,this.collar+clamp(10*d,.49,.65));
      this.last=null;
      this.rig=eyes?.rig || (eyes?.suzu?'suzu':null);
      this.suzu=this.rig==='suzu';
      this.ears=this.suzu && !!eyes?.ears;
      this.tail=this.suzu && !!eyes?.tail;
      // The resting smile, eyelash line and hair framing each face differ.
      this.look={
        suzu:  {lip:[.093,.017,-.15,.051],lid:[1,.765],tempo:1},
        twins: {lip:[.185,-.024,-.022,.052],lid:[1.03,.66],tempo:1.03},
        long:  {lip:[.137,.005,.054,.044],lid:[1.08,.866],tempo:.88},
        bun:   {lip:[.118,.01,.15,.045],lid:[1.03,.74],tempo:.92},
        side:  {lip:[.170,-.041,.03,.056],lid:[1.03,.78],tempo:1.09},
        silver:{lip:[.176,-.024,.09,.052],lid:[1.02,.68],tempo:.95}
      }[this.rig] || {lip:[0,0,0,0],lid:[1,1],tempo:1};
      this.lidArt=this.face && this.castLids();
      this.layered=!!this.lidArt;
      if(!this.layered)this.lidArt=this.paintLids(image);
      if (this.gl) {
        const g=this.gl;
        let src=image;
        if (factor<1) {
          src=document.createElement('canvas');
          src.width=w; src.height=h;
          const ctx=src.getContext('2d');
          ctx.imageSmoothingQuality='high';
          ctx.drawImage(image,0,0,w,h);
        }
        g.activeTexture(g.TEXTURE1);
        g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.lidArt);
        g.activeTexture(g.TEXTURE0);
        g.viewport(0,0,w,h);
        g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src);
        g.uniform4f(this.u.face,x,y,d/a,d);
        g.uniform2f(this.u.mouth,this.mx,this.my);
        g.uniform1f(this.u.layered,this.layered?1:0);
        g.uniform4f(this.u.lip,...this.look.lip);
      } else {
        this.scratch.width=w; this.scratch.height=h;
      }
      this.draw(0,{power:0});
    }
    draw(t, options={}) {
      if (!this.image) return;
      this.last=[t,options];
      t*=this.look.tempo;
      const {power=1,lookX=0,lookY=0,talk=false,blink=0,nod=0,mouthLevel=null}=options;
      const f=clamp(power,0,1.5), a=this.aspect, d=this.d, n=this.neck;
      const lx=clamp(lookX,-1,1), ly=clamp(lookY,-1,1);
      // Measured speech is already smoothed and follows audio time, including silence.
      const measured=Number.isFinite(mouthLevel);
      const speech=measured ? clamp(mouthLevel,0,1) : talk ? (0.52+0.32*sin(27*t)+0.16*sin(38.5*t)) : 0;
      const mouth=this.face ? (measured ? speech : Math.min(1,f)*speech) : 0;
      const close=this.face && f>0 ? clamp(blink,0,1) : 0;
      const breath=sin(1.77*t+0.18*sin(t));
      const sway=sin(t*1.38)*0.75+sin(t*2.17)*0.25;
      const bow=clamp(nod,0,1);
      const room=clamp((this.hips-this.collar)/.47,.25,1);
      const tilt=(.020*sin(1.24*t-.64)+.029*lx+.031*bow+.005*speech+.006*ly)*f*room;
      const lean=(.009*sway+.008*lx+.014*bow)*f*room;
      const drift=(.010*sway+.010*lx+.010*bow)*f*room;
      const turn=lx*Math.min(d,.115)*.065*f*room;
      // Keep the head and shoulders travelling together. Distribute the
      // return to the resting pose over the whole torso, down to the hips.
      const travel=f*room*(-.0031*breath+.0108*bow+.0025*ly+.00042*speech+.00035*sin(t*2.37));
      // Ease the whole pose away from the top edge on the return stroke.
      const drop=travel<-.003 ? -.003+.0025*Math.tanh((travel+.003)/.0025) : travel;
      const expand=.006*breath*f*room;
      const drag=this.rig && !this.suzu ? 0 : f*d*(0.055*sin(1.38*t-1.1)+0.017*sin(2.85*t));
      const accessory=this.rig && !this.suzu && f>0 && this.gl ? makeAccessoryPose(this.eyes,t,f,bow,lx,ly) : null;
      const g=this.gl;
      const w=this.canvas.width,h=this.canvas.height;
      let source;
      if (g) {
        if (g.isContextLost()) return;
        g.uniform4f(this.u.pose,cos(this.tilt),sin(this.tilt),close,mouth);
      } else {
        source=this.faceFrame(close,mouth);
        this.ctx.clearRect(0,0,w,h);
      }
      const twitch=this.ears ? f*(0.045*sin(2.6*t)+0.28*Math.pow(Math.max(0,cos(1.64*t)),50)*sin(t*25)+0.08*bow) : 0;
      const wag=this.tail ? f*(.09*sin(t*2.2)+.036*sin(t*3.1)+.105*bow) : 0;
      const count=g ? rows : Math.min(h,220);
      let k=0, previousY=Math.round(drop*h);
      for(let j=0; j<=count; j++) {
        const y=j/count;
        const upper=smooth((this.hips-y)/(this.hips-this.collar));
        const head=smooth((this.waist-y)/(this.waist-this.collar));
        const hairZone=smooth((y-this.y)/(1.52*d))*upper;
        const angle=head*tilt+upper*lean;
        const co=cos(angle), si=sin(angle);
        const dx=(drift*upper+turn*head+(n-y)*si)/a;
        const dy=upper*drop+(y-n)*(co-1);
        const spread=upper*(1-head)*expand;
        if (g) {
          for(let i=0; i<=cols; i++) {
            const x=i/cols, fromFace=(x-this.x)*a;
            const side=smooth((abs(fromFace)/d-1.10)*1.35);
            let offset=dx+(x-this.x)*(co-1+spread)+side*hairZone*drag/a;
            let lift=dy+si*fromFace+side*hairZone*drag*.25;
            if(accessory){
              const shift=accessory(x,y);
              if(shift){ offset+=shift[0]; lift+=shift[1]; }
            }
            if(this.ears && y<0.12 && x>.51) {
              const px=x*1093, py=y*1955;
              for(let ear=0;ear<2;ear++) {
                const ex=px-(ear?809:698), ey=py-(ear?174:117);
                const ax=ear?66:5, ay=ear?-41:-92;
                const projection=clamp((ex*ax+ey*ay)/(ax*ax+ay*ay),0,1);
                const dist=Math.hypot(ex-projection*ax,ey-projection*ay);
                const angle=(ear?-0.82:1)*twitch*projection*smooth((90-dist)/42);
                offset-=ey*angle/1093;
                lift+=ex*angle/1955;
              }
            }
            if(this.tail && x<.46 && y>.335 && y<.72) {
              const px=x*1093, py=y*1955;
              const envelope=smooth((375-px)/120)*smooth((py-750)/108)*smooth((1400-py)/175);
              const angle=wag*envelope*(.65+.35*smooth((1150-py)/205));
              offset-=(py-1040)*angle/1093;
              lift+=(px-500)*angle/1955;
            }
            // The hips already pin the feet. Let the top edge follow the
            // head, so descending ears are not stretched against the frame.
            const bx=offset<0 ? x : 1-x;
            this.vertices[k++]=x+offset*smooth(bx/Math.max(.075,abs(offset)*2.2));
            this.vertices[k++]=y+lift;
            k+=2;
          }
        } else if (j>0) {
          // Draw the head as one piece in the 2D fallback. Start it at the
          // translated top edge rather than stretching the first row.
          if(y<this.collar)continue;
          const end=Math.round((y+drop*upper)*h);
          if((j-1)/count<this.collar) {
            this.ctx.drawImage(source,0,0,source.width,y*source.height,
              (drift+turn)*h,previousY,w,end-previousY);
            previousY=end;
            continue;
          }
          const y0=(j-1)/count;
          if(end>previousY) this.ctx.drawImage(source,0,y0*source.height,source.width,source.height/count,
            (drift*upper+turn*head)*h-this.x*spread*w,previousY,w*(1+spread),end-previousY);
          previousY=end;
        }
      }
      if (g) {
        g.clear(g.COLOR_BUFFER_BIT);
        g.bufferSubData(g.ARRAY_BUFFER,0,this.vertices);
        g.drawElements(g.TRIANGLES,rows*cols*6,g.UNSIGNED_SHORT,0);
      }
    }
    // Local eye coordinates. The upper and lower contours follow the fringe
    // and the outer corners of each eye. Keep the lashes on a separate layer
    // so the leading edge can cross the iris without fading through it.
    castLids() {
      const masks = {
        twins:[
          'M45 83 Q93 52 109 57 L102 39 L117 56 Q181 40 218 94 Q171 114 76 121 L57 101 L48 98 Z',
          'M329 94 Q368 71 413 55 Q442 47 454 59 L466 83 L477 101 Q443 136 346 108 Z'],
        long:[
          'M20 72 L50 55 L65 51 L72 52 Q142 48 192 107 Q130 173 53 127 Z',
          'M302 106 Q325 45 408 48 L426 32 L422 50 L466 65 L454 107 Q407 181 302 106 Z'],
        bun:[
          'M18 74 Q48 59 79 45 Q130 43 184 91 Q168 145 64 134 Q35 110 18 74 Z',
          'M298 103 Q322 50 403 63 L445 79 L485 84 L488 94 L463 93 Q419 174 298 103 Z'],
        side:[
          'M30 61 L40 58 L42 53 L59 50 Q123 32 184 103 L160 136 Q63 145 39 80 L16 68 Z',
          'M300 108 Q309 50 419 52 L448 39 L441 58 L464 69 L492 73 L480 84 L453 84 Q418 177 300 108 Z'],
        silver:[
          'M24 85 Q57 53 72 60 L96 44 L108 59 Q157 59 198 100 Q135 145 35 93 Z',
          'M297 105 Q326 52 389 58 L404 40 L400 59 L469 82 L489 89 L483 97 L459 94 Q415 167 297 105 Z']
      }[this.rig];
      if (!masks) return null;
      const art=document.createElement('canvas');
      art.width=1040;art.height=832;
      const ctx=art.getContext('2d');
      const tones={
        twins:['#f1c7c2','#fee9e7','#fcd5d3'],long:['#efbab1','#fce5e1','#ffd5cf'],
        bun:['#e4beb6','#f9e7e3','#f4d9d5'],side:['#efc4bd','#ffebe8','#fbd3d2'],
        silver:['#edc8c1','#fff0ed','#fbd8d4']
      }[this.rig];
      ctx.scale(2,2);ctx.translate(0,11.5);
      const shade=ctx.createLinearGradient(0,41,0,135);
      shade.addColorStop(0,tones[0]);shade.addColorStop(.61,tones[1]);shade.addColorStop(1,tones[2]);
      ctx.fillStyle=shade;
      ctx.filter='blur(5px)';
      for(const mask of masks)ctx.fill(new Path2D(mask));
      ctx.filter='none';
      ctx.translate(0,208);
      for(const sign of [-1,1]){
        ctx.save();
        ctx.translate(260+130*sign,0);ctx.scale(sign,1);
        const sweep=new Path2D('M-73 100 Q-4 120 77 79 L69 87 L89 81 Q9 135 -73 100');
        ctx.shadowColor='#a6545599';ctx.shadowBlur=8;ctx.shadowOffsetY=-5;
        ctx.filter='blur(1.9px)';ctx.fillStyle='#422327';ctx.fill(sweep);
        ctx.shadowColor='transparent';
        ctx.filter='blur(1.1px)';ctx.fillStyle='#50282a';
        ctx.fill(new Path2D('M51 96 Q62 95 74 91 Q65 99 51 99 M35 102 L51 101 L36 105 M19 107 L30 111 L23 106'));
        ctx.restore();
      }
      return art;
    }
    paintLids(image) {
      const art=document.createElement('canvas');
      art.width=512; art.height=205;
      if(!this.face) return art;
      const c=art.getContext('2d');
      const sample=document.createElement('canvas');
      sample.width=sample.height=8;
      const sc=sample.getContext('2d',{willReadFrequently:true});
      c.translate(256,102.5); c.scale(256,256);
      const w=image.naturalWidth||image.width, h=image.naturalHeight||image.height;
      const unit=this.d*h;
      for(const sign of [-1,1]) {
        const cx=this.x*w+unit*(sign*.305*cos(this.tilt)-.305*sin(this.tilt));
        const cy=this.y*h+unit*(sign*.305*sin(this.tilt)+.305*cos(this.tilt));
        let rgb=[248,220,205];
        try {
          sc.drawImage(image,cx-unit*.04,cy-unit*.04,unit*.08,unit*.08,0,0,8,8);
          const data=sc.getImageData(0,0,8,8).data;
          const avg=[0,0,0];
          for(let i=0;i<data.length;i+=4) for(let j=0;j<3;j++) avg[j]+=data[i+j]/64;
          if(avg[0]>20) rgb=avg.map(Math.round);
        } catch(_) {}
        c.save();
        c.scale(sign,1); c.translate(.5,0);
        if(this.suzu) {
          c.translate(sign<0?-.026:.0,sign<0?-.022:.005);
          c.scale(sign<0?1.05:1.0,.765);
        } else c.scale(...this.look.lid);
        const fill=c.createLinearGradient(0,-.23,0,.18);
        fill.addColorStop(0,'rgb('+rgb.map((v,k)=>v-[3,19,19][k])+')');
        fill.addColorStop(.65,'rgb('+rgb+')');
        fill.addColorStop(1,'rgb('+rgb.map((v,k)=>v-[0,7,5][k])+')');
        c.fillStyle=fill;
        c.save();
        c.filter='blur(3px)';
        c.beginPath();
        c.moveTo(-.307,.02);
        if(this.suzu) c.bezierCurveTo(-.215,-.210,.10,-.235,.365,-.125);
        else c.bezierCurveTo(-.245,-.255,.13,-.30,.365,-.06);
        c.bezierCurveTo(.254,.213,-.144,.277,-.307,.02);
        c.fill();
        c.restore();
        c.fillStyle='#42252a';
        c.beginPath(); c.moveTo(-.265,.018);
        c.bezierCurveTo(-.087,.085,.150,.07,.32,-.038);
        c.lineTo(.289,-.004); c.lineTo(.345,-.01);
        c.bezierCurveTo(.17,.106,-.116,.119,-.265,.018);
        c.fill();
        c.restore();
      }
      return art;
    }
    faceFrame(close,mouth) {
      if (close<0.01 && mouth<0.01) return this.image;
      const img=this.image, out=this.scratch, ctx=out.getContext('2d');
      const w=out.width,h=out.height,unit=this.d*h;
      const sx=(img.naturalWidth || img.width)/w, sy=(img.naturalHeight || img.height)/h;
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(img,0,0,w,h);
      const patch=(x,y,rx,ry,scale,shift)=>{
        const left=Math.round(x-rx),top=Math.round(y-ry),iw=Math.round(2*rx),ih=Math.round(2*ry);
        if(iw<2||ih<2||left<0||top<0||left+iw>w||top+ih>h) return;
        const center=Math.round(y+shift);
        const half=Math.max(1,Math.round(ry*scale));
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(x,y,iw/2,ih/2,0,0,Math.PI*2); ctx.clip();
        ctx.clearRect(left,top,iw,ih);
        if (center-half>top) ctx.drawImage(img,left*sx,top*sy,iw*sx,sy,left,top,iw,center-half-top);
        if (center+half<top+ih) ctx.drawImage(img,left*sx,(top+ih-1)*sy,iw*sx,sy,left,center+half,iw,top+ih-center-half);
        ctx.drawImage(img,left*sx,top*sy,iw*sx,ih*sy,left,center-half,iw,half*2);
        ctx.restore();
      };
      if(close>0.01) {
        ctx.save(); ctx.translate(this.x*w,this.y*h); ctx.rotate(this.tilt);
        ctx.globalAlpha=smooth((close-0.11)/.81);
        if(this.layered){
          for(const strip of [0,416])ctx.drawImage(this.lidArt,0,strip,1040,416,-unit,-.4*unit,2*unit,.8*unit);
        }else ctx.drawImage(this.lidArt,-unit,-.4*unit,2*unit,.8*unit);
        ctx.restore();
      }
      if(mouth>0.01 && this.look.lip[0]>0) {
        const [half,curve,angle,opening]=this.look.lip;
        ctx.save(); ctx.translate(this.mx*w,this.my*h); ctx.rotate(this.tilt+angle);
        ctx.globalAlpha=smooth(mouth/.23);
        ctx.beginPath();
        for(let i=0;i<=28;i++){
          const theta=i*Math.PI/14,u=cos(theta);
          ctx.lineTo(unit*half*u,unit*(mouth*.023-.007+curve*u*u+(.009+opening*mouth)*sin(theta)));
        }
        ctx.closePath();
        ctx.fillStyle='#ab5555'; ctx.fill(); ctx.lineWidth=unit*.011; ctx.strokeStyle='#702b31'; ctx.stroke(); ctx.restore();
      } else if(mouth>0.01) patch(this.mx*w,this.my*h,0.28*unit,0.17*unit,1+mouth*0.55,mouth*0.013*unit);
      return out;
    }
    dispose() {
      const g=this.gl;
      if(g) {
        this.canvas.removeEventListener('webglcontextlost',this.lost);
        this.canvas.removeEventListener('webglcontextrestored',this.restored);
        g.deleteTexture(this.texture); g.deleteTexture(this.lids); g.deleteBuffer(this.buff);
        g.deleteBuffer(this.indices); g.deleteProgram(this.program);
      }
      this.image=null; this.last=null; this.scratch=null;
    }
  }
  window.GuideMotion=GuideMotion;
})();
