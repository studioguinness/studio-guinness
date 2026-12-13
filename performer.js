// One active guide, driven by the scene's own animation clock (seconds).
(() => {
  'use strict';
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x);
  const axis = x => Number.isFinite(x) ? Math.max(-1,Math.min(1,x)) : 0;
  const bowDuration = {suzu:1.22, twins:1.13, long:1.37, bun:1.30, side:1.04, silver:1.28};

  window.Performer = class Performer {
    constructor(canvas, rig) {
      this.eyes = MadoCast.anchors(rig);
      this.bow = bowDuration[rig];
      this.canvas = canvas;
      this.motion = null;
      this.generation = 0;
      this.clock = 0;
      this.last = null;
      this.lastDraw = -Infinity;
      this.nextBlink = 1.8 + Math.random()*1.2;
      this.lineStart = -Infinity;
      this.lineLength = 0;
      this.bowStart = -Infinity;
      this.x = this.y = this.focus = 0;
    }

    async load(image) {
      if (!this.canvas) return false;
      const id = ++this.generation;
      if (!image.complete && image.decode) await image.decode();
      if (id !== this.generation) return false;
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('立ち絵を読み込めませんでした。');
      if (!this.motion) this.motion = new GuideMotion(this.canvas);
      this.motion.setImage(image, this.eyes);
      this.last = null;
      this.neutral = true;
      this.start = this.clock;
      this.lastDraw = -Infinity;
      return true;
    }

    // Queue on the next visible frame, including when playback starts before load().
    speak(seconds = 2.6, bow = true) {
      this.lineLength = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
      this.lineStart = this.lineLength ? null : -Infinity;
      // A replay or new line can start while the previous bow finishes.
      if (bow && this.lineLength) this.bowStart = null;
      else if (this.bowStart === null) this.bowStart = -Infinity;
      this.lastDraw = -Infinity;
    }

    step(now, {lookX=0, lookY=0, hover=false, reduce=false, active=true, mouthLevel=null} = {}) {
      if (!this.motion || !active || document.hidden || !Number.isFinite(now)) {
        this.last = null;
        return;
      }
      const elapsed = this.last === null ? 0 : Math.max(0, now-this.last);
      this.last = now;
      const t = this.clock += elapsed;
      if (this.lineStart === null) {
        this.lineStart = t;
      }
      if (this.bowStart === null) {
        this.bowStart = t;
        this.nextBlink = t + 2.65 + Math.random()*1.55;
      }
      if (reduce) {
        if (!this.neutral) this.motion.draw(0, {power:0});
        this.neutral = true;
        this.bowStart = -Infinity;
        this.start = t;
        this.x = this.y = this.focus = 0;
        return;
      }

      const dt = Math.min(.12, elapsed);
      const follow = 1 - Math.exp(-6.5 * dt);
      this.focus += ((hover ? 1 : 0) - this.focus) * follow;
      this.x += (axis(lookX)-this.x)*follow;
      this.y += (axis(lookY)-this.y)*follow;

      const age = t - this.lineStart;
      const speaking = age < this.lineLength;
      const p = (t - this.bowStart) / this.bow;
      const wink = t - this.nextBlink;
      const moving = speaking || Number.isFinite(mouthLevel) || p < 1 || hover || (wink >= 0 && wink < .225);
      const fps = moving ? 30 : this.motion.gl ? 24 : 18;
      if (t - this.lastDraw < 1/fps - .001) return;
      this.lastDraw = t;
      this.neutral = false;

      // Ease into the bow, rest briefly with eyes shut, lift more slowly.
      const nod = smooth(p/.42) * (1-smooth((p-.49)/.51));
      const lowered = smooth((p-.29)/.10) * (1-smooth((p-.47)/.14));
      const blink = smooth(wink/.088)*(1-smooth((wink-.105)/.12));
      if (wink >= .225) this.nextBlink = t + 2.6 + Math.random()*2.9;
      const attention = (.69 + .22*this.focus) * (1-.58*nod);
      const power = smooth((t-this.start)/.31) *
        (.74 + .09*this.focus + .18*nod + .10*smooth(age/.1)*smooth((this.lineLength-age)/.25));
      // Only the fallback needs a synthetic pause between phrases.
      const rest = this.lineLength > 1.8 && Math.abs(age - this.lineLength*.47) < .075;
      this.motion.draw(t, {
        power, nod, blink:Math.max(blink, lowered),
        mouthLevel, talk:speaking && !rest,
        lookX:this.x*attention, lookY:this.y*attention
      });
    }

    dispose() {
      ++this.generation;
      this.motion?.dispose();
      this.motion = this.canvas = null;
    }
  };
})();
