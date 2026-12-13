// Keep the existing document, media element and AudioContext during entry.
// Only the configured same-origin portfolio is eligible for this transition.
(() => {
  'use strict';
  const entry=new URL(location.href);
  const lifetime=window.manorEntrance=new AbortController();
  const portable=!!window.manorPortable;
  const target=new URL(portable?location.href:MANOR.site,location.href);
  let pending;
  function prepare(){
    if(pending)return pending;
    if(target.origin!==entry.origin)return Promise.resolve(null);
    const html=portable?Promise.resolve(window.manorPortfolio):
      fetch(target.href,{credentials:'same-origin',mode:'same-origin',redirect:'error'})
        .then(response=>response.ok&&response.headers.get('content-type')?.includes('text/html')?response.text():null);
    pending=html.then(text=>{
      if(!text)return null;
      const doc=new DOMParser().parseFromString(text,'text/html');
      if(!doc.querySelector('#hero-title')||!doc.querySelector('script[data-guide-boot],script[src$="/guide.js"]'))return null;
      return doc;
    }).catch(()=>null);
    return pending;
  }
  async function start(source){
    const next=document.createElement('script');
    for(const attr of source.attributes)next.setAttribute(attr.name,attr.value);
    if(!source.hasAttribute('src')){
      next.textContent=source.textContent;source.replaceWith(next);return;
    }
    await new Promise((resolve,reject)=>{
      next.async=false;next.onload=resolve;next.onerror=()=>reject(Error('Could not load '+next.src));
      source.replaceWith(next);
    });
  }
  async function enter(href,dispose){
    const dest=new URL(href),doc=await prepare();
    if(!doc||dest.origin!==entry.origin||dest.pathname!==target.pathname){location.assign(href);return}
    const scripts=[...doc.querySelectorAll('script')];
    for(const script of scripts)script.removeAttribute('async');
    const entrance=entry.href.split('#')[0];
    try{
      history.pushState({fromManor:true},'',dest.href);
      addEventListener('popstate',()=>{
        if(location.href.split('#')[0]===entrance)location.reload();
      });
    }catch{
      // Some browsers disallow changes to the query of a local file.
      if(!portable){location.assign(href);return}
    }
    window.manorFromDoor=dest.href;
    lifetime.abort();dispose();
    window.ManorSound.scene('site');
    window.ManorSignal=null;window.ManorForest=null;window.manorPortfolio=null;
    pending=null;
    try{
      document.head.replaceWith(doc.head);
      document.body.replaceWith(doc.body);
      document.documentElement.lang=doc.documentElement.lang||'ja';
      window.scrollTo({top:0,left:0,behavior:'instant'});
      // DOMParser's scripts are inert. Start the portfolio's own scripts once,
      // in document order, skipping the shared cast and the live audio engine.
      for(const script of scripts){
        if(script.hasAttribute('data-manor-shared')){script.remove();continue}
        if(!script.type||/^(?:module|(?:text|application)\/javascript)$/.test(script.type))await start(script);
      }
    }catch(err){
      console.warn('作品ページを読み直します。',err);
      location.replace(href);
    }
  }
  window.ManorPassage={prepare,enter};
})();
