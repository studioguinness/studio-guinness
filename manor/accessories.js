/* Per-character secondary motion. Coordinates refer to the original transparent
   frame, before the common head and spine transforms. Angles are radians. */
function makeAccessoryPose(eyes, t, power, bow=0, lookX=0, lookY=0) {
  if (!eyes || !(power>0)) return null;
  const {rig,hair,ribbon,ears,tail}=eyes;
  const W=1096,H=1960, f=Math.min(1,power)+.5*Math.max(0,Math.min(1.5,power)-1);
  const {sin,cos}=Math;
  const fields=[];
  // Each moving feature pivots around its attachment. The outside of each
  // elliptical envelope eases smoothly into the neighbouring fixed artwork.
  function pivot(cx,cy,rx,ry,px,py,angle,offsetX=0,offsetY=0) {
    const a=angle*f;
    fields.push({cx,cy,rx,ry,px,py,cr:cos(a)-1,sr:sin(a),dx:offsetX*f,dy:offsetY*f});
  }
  // The two tips swing out of phase and lag the root's slower motion.
  const swing=.71*sin(1.38*t-1.14)+.29*sin(2.17*t-1.65)+.25*bow+.10*lookX;
  const trail=.69*sin(1.38*t-1.83)+.31*sin(2.17*t-2.0)+.18*bow+.09*lookX;
  const flutter=.67*sin(2.17*t-.68)+.33*sin(3.4*t-.46)+.28*bow+.06*lookY;
  function tie(x,y,width,length) {
    pivot(x,y+length*.67,width*.7,length*.77,x,y,.046*flutter,0,.85*trail);
  }

  // The hems lag the posture instead of sharing a whole-image rocking motion.
  // Local envelopes include the cloth but stop above the feet and clear the face.
  const skirt = {
    suzu:[487,1057,894,1057,.83], twins:[410,965,926,910,1.1],
    long:[438,1059,896,1065,.76], bun:[381,982,901,1047,.94],
    side:[340,1010,815,1040,.95], silver:[453,1033,864,1041,.82]
  }[rig];
  if (skirt) {
    const [lX,lY,rX,rY,gain]=skirt;
    const cloth=gain*(.78*sin(1.04*t-1.25)+.22*sin(1.93*t-.62)+.24*bow+.10*lookX);
    pivot(lX,lY,125,157,lX+57,lY-128,.024*cloth,1.7*cloth,1.0*flutter);
    pivot(rX,rY,125,157,rX-57,rY-128,.024*cloth,1.7*cloth,-1.0*flutter);
  }

  switch (rig) {
    case 'suzu':
      // The wolf ears and tail remain driven by their existing separate rig.
      // Only the ends of the tied cloth and side hair are added here.
      pivot(740,389,45,70,761,328,.033*trail);
      pivot(708,437,92,70,717,382,.028*swing);
      break;
    case 'twins':
      if (hair) {
        // The right pigtail lies behind the raised fingers.
        pivot(389,307,117,145,448,147,.053*swing,0,1.6*flutter);
        pivot(746,245,43,67,715,179,.044*trail,0,-.9*flutter);
        pivot(493,353,33,66,486,296,.045*flutter);
      }
      if (ribbon) {
        tie(576,407,163,64);
        pivot(397,1392,132,234,446,1162,.035*trail);
        pivot(929,1135,93,157,868,977,.032*swing);
      }
      break;
    case 'long':
      if (hair) {
        // Only the edges of the long hair clear the sleeves and skirt.
        pivot(470,605,68,194,548,393,.019*swing);
        pivot(365,1065,115,85,425,935,.049*trail,0,1.8*flutter);
        pivot(924,1107,80,66,906,1016,.049*swing,0,-1.35*flutter);
        pivot(601,398,47,97,585,305,.035*trail);
        pivot(830,340,48,92,795,217,.030*swing);
      }
      if (ribbon) {
        tie(732,394,123,58);
        pivot(478,1173,62,104,477,1088,.036*trail);
        pivot(865,1185,73,107,838,1088,.042*swing);
      }
      break;
    case 'bun':
      if (hair) {
        pivot(599,364,42,81,587,292,.051*swing);
        pivot(754,366,31,69,768,294,.047*trail);
        pivot(550,276,41,60,577,225,.044*flutter);
      }
      if (ribbon) {
        // The bow at the side of the bun has two loose narrow ends.
        pivot(823,297,69,92,779,209,.055*swing);
        tie(686,400,131,68);
        pivot(414,1209,94,134,428,1092,.037*trail);
        pivot(869,1239,74,139,855,1123,.048*swing);
      }
      break;
    case 'side':
      if (hair) {
        // Keep the fingers and fringe locked to the head during the salute.
        pivot(900,283,117,186,814,137,.043*swing);
        pivot(903,391,125,89,887,306,.050*trail,0,1.4*flutter);
        pivot(862,111,68,62,825,136,.059*flutter);
      }
      if (ribbon) {
        pivot(815,287,33,71,803,228,.038*flutter);
        tie(683,424,140,63);
        pivot(393,1180,100,126,441,1091,.045*trail);
        pivot(826,1207,83,128,814,1106,.037*swing);
      }
      break;
    case 'silver':
      if (hair) {
        pivot(307,753,129,228,398,538,.036*swing);
        pivot(291,863,121,112,314,789,.051*trail,0,1.7*flutter);
        pivot(916,730,127,231,832,508,.035*trail);
        pivot(956,862,91,120,925,779,.048*swing,0,-1.7*flutter);
        pivot(739,462,44,141,721,348,.029*flutter);
      }
      if (ears) {
        // A short, damped double flick, staggered between the two ears.
        const flick=(phase)=>Math.max(0,cos(phase))**30*sin(phase*12);
        const listen=.022*sin(t*2.06)+.032*bow+.015*lookY;
        pivot(397,198,96,89,483,224,listen+.105*flick(1.47*t-.35));
        pivot(621,74,90,106,643,156,-listen-.114*flick(1.47*t-.67));
      }
      if (tail) {
        const wag=.028*sin(t*1.88-.58)+.010*sin(t*2.71-1.3)+.013*bow;
        // Ellipses end before the planted leg. The curled tip follows later.
        pivot(259,1441,242,350,387,1115,wag,-1.5*trail,1.9*swing);
        pivot(287,1595,205,147,356,1445,.034*sin(t*1.88-1.63),0,2.5*trail);
      }
      break;
    default:break;
  }
  if(!fields.length)return null;
  const zero=[0,0];
  return function accessoryShift(x,y) {
    const u=x*W,v=y*H;
    let du=0,dv=0;
    for (let k=0;k<fields.length;k++) {
      const m=fields[k],sy=(v-m.cy)/m.ry;
      if(sy>=1||sy<=-1)continue;
      const sx=(u-m.cx)/m.rx, r=sx*sx+sy*sy;
      if(r>=1)continue;
      const z=Math.min(1,(1-r)/.94), weight=z*z*(3-2*z);
      const ax=u-m.px,ay=v-m.py;
      du+=weight*(ax*m.cr-ay*m.sr+m.dx);
      dv+=weight*(ax*m.sr+ay*m.cr+m.dy);
    }
    return du||dv?[du/W,dv/H]:zero;
  };
}
