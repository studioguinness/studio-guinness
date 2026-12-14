/* GuideMotion — single-image character rig, no external runtime. */
(() => {
  'use strict';
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const smooth = t => (t = clamp(t, 0, 1), t*t*(3 - 2*t));
  const {sin, cos, abs} = Math;
  const cols = 48, rows = 100;
  // Character-specific idle cadence, posture amplitude and breathing depth.
  const idles = {
    suzu:[1.55,.24,.90,.95], twins:[1.84,1.93,1.22,1.08],
    long:[1.42,.84,.76,.77], bun:[1.51,2.36,.58,.73],
    side:[1.73,1.15,1.10,1.02], silver:[1.47,2.85,.81,.86]
  };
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
    uniform float lidAtlas;
    vec4 sampleLid(float frame, vec2 uvLid) {
      // Each cell has a transparent gutter, avoiding bleed between poses.
      vec2 cell=vec2(mod(frame,3.0),floor(frame/3.0));
      return texture2D(lids,(cell+mix(vec2(.008,.015),vec2(.992,.985),uvLid))/vec2(3.0,4.0));
    }
    void main() {
      vec2 src = uv;
      vec4 overlay = vec4(0.0);
      if (pose.z > 0.0001 || pose.w > 0.0001) {
        mat2 rot = mat2(pose.x, -pose.y, pose.y, pose.x);
        vec2 p = rot * ((uv - face.xy) / face.zw);
        if (pose.z > 0.0001 && abs(p.x)<1.0 && abs(p.y)<0.4) {
          vec2 coord = vec2(p.x*.5+.5,p.y*1.25+.5);
          if (lidAtlas>.5) {
            float frame=11.0*pose.z, lower=floor(frame);
            overlay=mix(sampleLid(lower,coord),sampleLid(min(11.0,lower+1.0),coord),fract(frame));
          } else {
            overlay=texture2D(lids,coord)*smoothstep(.13,.93,pose.z);
          }
        }
        if (pose.w > 0.0001 && lip.x>0.0) {
          float c=cos(lip.z),s=sin(lip.z);
          mat2 mouthRot=mat2(c,-s,s,c)*rot;
          vec2 local=mouthRot*((uv-mouth)/face.zw);
          float width=lip.x*(1.0+.135*pose.w);
          float x=local.x/width;
          float span=clamp(1.0-x*x,0.0,1.0);
          float taper=sqrt(span);
          float rest=lip.y*x*x;
          float center=rest-.010*pose.w*(1.0-taper);
          float y=local.y-center;
          float open=lip.w*pose.w;
          float above=.37*open,below=.72*open;
          float resistance=1.0-smoothstep(1.0,1.56,abs(x));
          float support=1.0-smoothstep(.018,.125,abs(y));
          // Inverse texture warp: both lips and the corners travel. The field
          // fades inside the surrounding skin, never moving the nose or jaw.
          float pullX=(width-lip.x)*x*support*resistance;
          float pullY=(y<0.0?-above:below)*taper;
          pullY=(pullY+center-rest)*support*resistance;
          src-=vec2(dot(mouthRot[0],vec2(pullX,pullY)),
                    dot(mouthRot[1],vec2(pullX,pullY)))*face.zw;
          // The cavity meets the original lip texture at the new corners.
          float uy=y/(.004+(y<0.0?above:below));
          float r=length(vec2(x,uy));
          vec3 fill=mix(vec3(.25,.091,.11),vec3(.67,.291,.30),smoothstep(.03,.86,uy));
          float alpha=smoothstep(.015,.21,pose.w)*(1.0-smoothstep(.77,1.0,r));
          overlay=vec4(fill,1.0)*alpha+overlay*(1.0-alpha);
        }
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
      for (const name of ['face','pose','mouth','lip','lidAtlas']) this.u[name] = g.getUniformLocation(prog,name);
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
      this.clothFollow=['suzu','twins','bun','silver'].includes(this.rig);
      this.clothTime=null;
      this.clothTrail=0;
      this.ears=this.suzu && !!eyes?.ears;
      this.tail=this.suzu && !!eyes?.tail;
      // The resting smile, eyelash line and hair framing each face differ.
      this.look={
        suzu:  {lip:[.091,.005,-.15,.072],lid:[1,.765],tempo:1},
        twins: {lip:[.213,-.019,-.022,.073],lid:[1.03,.66],tempo:1.03},
        long:  {lip:[.154,-.016,.054,.061],lid:[1.08,.866],tempo:.88},
        bun:   {lip:[.120,.006,.15,.064],lid:[1.03,.74],tempo:.92},
        side:  {lip:[.204,-.046,.03,.080],lid:[1.03,.78],tempo:1.09},
        silver:{lip:[.213,-.028,.09,.074],lid:[1.02,.68],tempo:.95}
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
        g.uniform1f(this.u.lidAtlas,this.layered?1:0);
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
      const [rate,phase,stanceGain,breathGain]=idles[this.rig] || [1.6,0,1,1];
      const breath=sin(rate*t+phase+.14*sin(.69*t+phase));
      const sway=.72*sin(1.34*t+phase)+.28*sin(2.09*t+phase);
      const shift=(.72*sin(.85*t+phase-.6)+.28*sin(1.71*t+phase+.3))*stanceGain;
      const bow=clamp(nod,0,1);
      const room=clamp((this.hips-this.collar)/.47,.25,1);
      const tilt=(.020*sin(1.24*t-.64)+.029*lx+.031*bow+.005*speech+.006*ly)*f*room;
      const lean=(.008*sway+.008*lx+.014*bow)*f*room;
      const drift=(.008*sway+.003*shift+.010*lx+.010*bow)*f*room;
      const turn=lx*Math.min(d,.115)*.065*f*room;
      // Keep the head and shoulders travelling together. Distribute the
      // return to the resting pose over the whole torso, down to the hips.
      const travel=f*room*(-.0031*breath+.0108*bow+.0025*ly+.00042*speech+.00035*sin(t*2.37));
      // Ease the whole pose away from the top edge on the return stroke.
      const drop=travel<-.003 ? -.003+.0025*Math.tanh((travel+.003)/.0025) : travel;
      const expand=.013*breath*breathGain*f*room;
      const shoulder=.0016*breath*breathGain*f*room;
      const weightTravel=.0055*shift*f*room;
      // A small damped follow-through for adult outer garments. This is
      // driven by the posture change, not a perpetual bounce or the voice.
      const clothTarget=.85*bow+.16*shift+.12*lx;
      const clothDt=this.clothTime===null?0:t-this.clothTime;
      this.clothTime=f>0?t:null;
      if (!this.clothFollow || f===0 || clothDt<=0 || clothDt>.3) this.clothTrail=clothTarget;
      else this.clothTrail+=(clothTarget-this.clothTrail)*(1-Math.exp(-clothDt/.145));
      const settling=this.clothFollow ? clamp((this.clothTrail-clothTarget)*.012,-.004,.004)*f*room : 0;
      const drag=this.rig && !this.suzu ? 0 : f*d*(0.055*sin(1.38*t-1.1)+0.017*sin(2.85*t));
      const accessory=this.rig && f>0 && this.gl && typeof makeAccessoryPose==='function' ?
        makeAccessoryPose(this.eyes,t,f,bow,lx,ly) : null;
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
        // This envelope starts below the rigid chin/collar and fades before the hips.
        const torso=smooth((y-this.collar)/.095)*upper;
        const shiftY=upper*drop+torso*shoulder;
        const jacket=smooth((y-this.collar-.035)/.092)*
          (1-smooth((y-this.collar-.15)/.115));
        const shiftX=drift*upper+turn*head+torso*weightTravel;
        const dx=(shiftX+(n-y)*si)/a;
        const dy=shiftY+(y-n)*(co-1);
        const spread=torso*expand;
        if (g) {
          for(let i=0; i<=cols; i++) {
            const x=i/cols, fromFace=(x-this.x)*a;
            const side=smooth((abs(fromFace)/d-1.10)*1.35);
            let offset=dx+(x-this.x)*(co-1+spread)+side*hairZone*drag/a;
            const garment=jacket*(1-smooth((abs(x-this.x)-.15)/.17));
            let lift=dy+si*fromFace+side*hairZone*drag*.25+garment*settling;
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
          const end=Math.round((y+shiftY+jacket*settling*.65)*h);
          if((j-1)/count<this.collar) {
            this.ctx.drawImage(source,0,0,source.width,y*source.height,
              (drift+turn)*h,previousY,w,end-previousY);
            previousY=end;
            continue;
          }
          const y0=(j-1)/count;
          if(end>previousY) this.ctx.drawImage(source,0,y0*source.height,source.width,source.height/count,
            shiftX*h-this.x*spread*w,previousY,w*(1+spread),end-previousY);
          previousY=end;
        }
      }
      if (g) {
        g.clear(g.COLOR_BUFFER_BIT);
        g.bufferSubData(g.ARRAY_BUFFER,0,this.vertices);
        g.drawElements(g.TRIANGLES,rows*cols*6,g.UNSIGNED_SHORT,0);
      }
    }
    // Hand-traced per eye against the original six standing illustrations.
    // Coordinates are in the eye-axis reference frame (520 x 208). Each lid
    // and lash share the same mask, including fringe occlusions and corners.
    castLids() {
      const profiles={
        suzu:[
          ['M48 92 Q78 77 117 74 Q178 68 222 103 Q200 102 187 98 Q179 131 137 140 Q88 157 56 117 Z',[49,96,107,63,173,65,220,103],[49,99,100,143,159,145,220,103]],
          ['M340 103 Q355 93 358 82 Q392 64 426 67 Q449 69 463 83 L461 116 Q449 144 409 140 Q379 137 352 119 Z',[341,104,367,72,420,58,461,83],[342,104,380,138,432,143,461,90]]],
        twins:[
          ['M28 85 Q67 85 85 71 Q159 56 208 87 L217 107 Q193 97 176 100 Q168 124 131 128 Q85 136 50 121 L37 108 Z',[32,95,94,69,173,62,215,103],[32,95,76,130,155,142,215,104]],
          ['M334 105 Q354 79 393 70 Q439 56 459 63 L473 81 L470 112 Q427 145 360 115 Z',[334,105,379,72,431,60,471,90],[334,105,384,134,437,134,470,97]]],
        long:[
          ['M29 81 Q61 72 100 71 Q160 64 192 110 L180 110 Q177 138 142 145 Q90 162 48 130 Z',[32,83,87,64,157,64,190,113],[34,88,81,142,154,160,189,113]],
          ['M307 111 Q346 67 409 64 Q444 63 461 70 L460 106 Q451 134 429 141 Q381 165 331 125 Z',[308,111,346,69,423,56,461,76],[308,112,351,146,416,159,460,83]]],
        bun:[
          ['M32 82 Q67 66 105 64 Q140 63 165 79 L180 103 Q156 95 145 110 Q132 132 99 134 Q54 137 32 112 Z',[34,82,75,61,135,58,177,100],[33,86,64,132,123,147,176,102]],
          ['M302 111 Q335 78 378 75 Q412 72 448 85 L482 94 L469 100 L454 97 Q445 140 407 150 Q361 150 324 132 Z',[304,111,355,68,423,70,478,96],[304,113,350,144,431,165,472,97]]],
        side:[
          ['M28 79 Q63 79 87 70 Q144 68 177 103 L171 119 Q153 137 104 138 Q54 139 38 107 Z',[29,83,79,66,140,66,176,106],[29,84,65,137,124,148,174,107]],
          ['M301 111 Q331 73 395 68 Q434 65 463 77 L474 87 L462 96 Q448 132 413 139 Q374 151 327 129 Z',[301,111,345,68,405,64,471,84],[302,114,351,147,423,153,469,87]]],
        silver:[
          ['M29 86 Q62 73 103 69 Q153 61 170 91 L184 108 Q172 110 166 109 Q153 129 113 132 Q64 137 41 112 Z',[32,87,78,65,137,64,182,106],[31,88,70,135,134,143,180,107]],
          ['M302 108 Q342 75 383 71 Q420 68 451 84 L484 96 L471 102 L454 101 Q437 135 401 142 Q360 142 324 124 Z',[302,108,352,66,411,64,479,97],[302,110,347,141,418,155,475,98]]]
      }[this.rig];
      if(!profiles)return null;
      const art=document.createElement('canvas');
      art.width=1584;art.height=864;
      const ctx=art.getContext('2d');
      const tones={
        suzu:['#efc5b7','#ffebe4','#f8d6cd','#3a2929'],twins:['#f1c7c2','#fee9e7','#fcd5d3','#4e2928'],
        long:['#efbab1','#fce5e1','#ffd5cf','#45252b'],bun:['#e4beb6','#f9e7e3','#f4d9d5','#4b2b29'],
        side:['#efc4bd','#ffebe8','#fbd3d2','#48262a'],silver:['#edc8c1','#fff0ed','#fbd8d4','#443033']
      }[this.rig];
      const panel=document.createElement('canvas');
      panel.width=520;panel.height=208;
      const ink=panel.getContext('2d');
      const probe=document.createElement('canvas');
      probe.width=520;probe.height=208;
      const sample=probe.getContext('2d',{willReadFrequently:true});
      const iw=this.image.naturalWidth||this.image.width, ih=this.image.naturalHeight||this.image.height;
      const unit=this.d*ih;
      sample.translate(260,104);sample.scale(260/unit,260/unit);
      sample.rotate(-this.tilt);sample.translate(-this.x*iw,-this.y*ih);
      sample.drawImage(this.image,0,0);
      const cheekAt=[[126,156],[415,156]];
      const eyes=profiles.map(([outline,top,bottom],i)=>{
        const mask=new Path2D(outline),feather=document.createElement('canvas');
        feather.width=520;feather.height=208;
        const edge=feather.getContext('2d');
        edge.clip(mask);edge.filter='blur(1.65px)';edge.fill(mask);
        // Blend a little adjacent skin colour into the lids instead of
        // covering skin texture/blush with the same stock shade on each side.
        const [x,y]=cheekAt[i],px=sample.getImageData(x-4,y-3,9,7).data,colors=[];
        for(let k=0;k<px.length;k+=4)if(px[k+3]>248&&px[k]>182&&px[k]-px[k+1]<80)colors.push([px[k],px[k+1],px[k+2]]);
        const tint=colors.length>8?[0,1,2].map(k=>colors.reduce((v,rgb)=>v+rgb[k],0)/colors.length):null;
        const shades=tones.slice(0,3).map((color,k)=>{
          if(!tint)return color;
          const channels=color.slice(1).match(/../g).map(c=>parseInt(c,16));
          return 'rgb('+channels.map((n,c)=>Math.round(.72*n+.28*tint[c]))+')';
        });
        return [mask,top,bottom,feather,shades];
      });
      for(let frame=1;frame<12;frame++){
        const close=frame/11;
        ctx.save();
        ctx.translate(frame%3*528+4,Math.floor(frame/3)*216+4);
        for(const [mask,top,bottom,feather,shades] of eyes){
          const edge=top.map((n,i)=>n+(bottom[i]-n)*close);
          const [lx,ly,ax,ay,bx,by,rx,ry]=edge;
          const cover=14*smooth((close-.71)/.29);
          ink.clearRect(0,0,520,208);
          ink.save();ink.clip(mask);
          const shade=ink.createLinearGradient(0,62,0,151);
          shade.addColorStop(0,shades[0]);shade.addColorStop(.52,shades[1]);shade.addColorStop(1,shades[2]);
          ink.fillStyle=shade;
          ink.globalAlpha=smooth(close/.24);
          if(close>.98)ink.fill(mask);
          else{
            ink.beginPath();
            ink.moveTo(lx-12,-8);ink.lineTo(lx-12,ly+4);
            ink.bezierCurveTo(ax,ay+cover,bx,by+cover,rx+12,ry+4);
            ink.lineTo(rx+12,-8);ink.closePath();ink.fill();
          }
          ink.strokeStyle=tones[3];
          ink.lineWidth=5.1;
          ink.lineCap='round';
          ink.globalAlpha=smooth(close/.29)*.95;
          ink.beginPath();
          ink.moveTo(lx,ly);ink.bezierCurveTo(ax,ay,bx,by,rx,ry);ink.stroke();
          ink.restore();
          ink.globalCompositeOperation='destination-in';
          ink.drawImage(feather,0,0);
          ink.globalCompositeOperation='source-over';
          ctx.drawImage(panel,0,0);
        }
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
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(img,0,0,w,h);
      if(close>0.01) {
        ctx.save(); ctx.translate(this.x*w,this.y*h); ctx.rotate(this.tilt);
        if(this.layered){
          const frame=Math.round(close*11);
          ctx.drawImage(this.lidArt,frame%3*528+4,Math.floor(frame/3)*216+4,520,208,-unit,-.4*unit,2*unit,.8*unit);
        }else{
          ctx.globalAlpha=smooth((close-.11)/.81);
          ctx.drawImage(this.lidArt,-unit,-.4*unit,2*unit,.8*unit);
        }
        ctx.restore();
      }
      if(mouth>0.01 && this.look.lip[0]>0) {
        const [half,curve,angle,opening]=this.look.lip;
        ctx.save(); ctx.translate(this.mx*w,this.my*h); ctx.rotate(this.tilt+angle);
        ctx.globalAlpha=smooth((mouth-.015)/.195);
        ctx.beginPath();
        for(let i=0;i<=40;i++){
          const theta=i*Math.PI/20,u=cos(theta),v=sin(theta);
          const y=curve*u*u-.010*mouth*(1-Math.abs(v)) + (.004+opening*mouth*(v<0?.37:.72))*v;
          ctx.lineTo(unit*half*(1+.135*mouth)*u,unit*y);
        }
        ctx.closePath();
        const shade=ctx.createLinearGradient(0,-unit*.031,0,unit*.05);
        shade.addColorStop(0,'#40171c');shade.addColorStop(1,'#ab4a4d');
        ctx.fillStyle=shade;ctx.fill();ctx.lineWidth=unit*.006;ctx.strokeStyle='#632a30';ctx.stroke();
        ctx.restore();
      }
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
