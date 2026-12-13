// Only the first paint after passing the door is sliced.
// A direct visit, reload or return from the history stays untouched.
(() => {
  const html=document.documentElement;
  try{
    const key='studio-guinness.arrival';
    const last=JSON.parse(sessionStorage.getItem(key));
    if(!last||last.guide.toLowerCase()!==new URL(window.manorFromDoor||location.href).searchParams.get('guide'))return;
    sessionStorage.removeItem(key);
    if(Date.now()-last.time>18000||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  }catch{return}
  const css=document.createElement('style');
  css.textContent=`
    html{background:#141615}
    html[data-manor-arrival]::before,html[data-manor-arrival]::after{
      content:"";pointer-events:none;position:fixed;inset:0;z-index:9999;background:#141615;
      animation:sg-unfold .31s cubic-bezier(.28,.67,.29,1) both;
      clip-path:polygon(0 0,100% 0,100% 14%,72% 14%,72% 17%,96% 17%,96% 32%,73% 32%,73% 35%,86% 35%,86% 51%,63% 51%,63% 62%,91% 62%,91% 65%,72% 65%,72% 81%,100% 81%,100% 100%,0 100%)
    }
    html[data-manor-arrival]::after{rotate:180deg;animation-duration:.26s}
    html[data-manor-arrival] #hero-title{animation:sg-resolve .44s steps(2,end) both}
    @keyframes sg-unfold{from{transform:translateX(-24%)}to{transform:translateX(-101%)}}
    @keyframes sg-resolve{
      0%,32%{transform:translateX(-.045em);text-shadow:.075em 0 #1384b2,-.052em 0 #ef266f}
      47%{transform:translateX(.02em);text-shadow:-.031em 0 #3e8bcb,.022em 0 #ef266f}
      62%{transform:none;text-shadow:none}
      70%{text-shadow:.012em 0 #ef266f,-.016em 0 #3e8bcb}
      100%{transform:none;text-shadow:none}
    }
    @media(prefers-reduced-motion:reduce){html[data-manor-arrival]::before,html[data-manor-arrival]::after{display:none}html[data-manor-arrival] #hero-title{animation:none}}
  `;
  document.head.append(css);
  function reveal(){
    html.setAttribute('data-manor-arrival','');
    setTimeout(()=>{html.removeAttribute('data-manor-arrival');css.remove()},520);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',reveal,{once:true});
  else reveal();
})();
