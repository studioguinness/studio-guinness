// Reference coordinates for the supplied transparent standing artwork.
// Eyes are measured in screen order. The mouth is independent of the eye line.
const MadoCast = (() => {
  const data = {
    suzu:  {slot:0, title:'SUZU', points:[667.47,255.01,742.53,296.99,701,330],label:'耳としっぽ'},
    twins: {slot:1, title:'ERI',points:[538,240,624,280,570,307], label:'ツインテールとリボン'},
    long:  {slot:2, title:'LILI',points:[660,276,743,242,717,316],label:'長い髪とリボン'},
    bun:   {slot:3, title:'MEI',points:[643,263,721,232,695,305],label:'顔まわりの髪とリボン'},
    side:  {slot:4, title:'SANA',points:[642,314,735,279,701,355],label:'サイドポニーとリボン'},
    silver:{slot:5, title:'SHINO',points:[566,344,648,306,621,375],label:'長い髪、耳、しっぽ'}
  };
  function anchors(id) {
    const [x1,y1,x2,y2,mx,my]=data[id].points;
    const fox=id==='silver'||id==='suzu';
    return {rig:id,x:(x1+x2)/2192,y:(y1+y2)/3920,d:Math.hypot(x2-x1,y2-y1)/1096,tilt:Math.atan2(y2-y1,x2-x1),
      mx:mx/1096,my:my/1960,...(id==='suzu'?{suzu:true}:{hair:true}),...(fox?{ears:true,tail:true}:{ribbon:true})};
  }
  const config=(id,src,name)=>({src,name:name||data[id].title,suzu:id==='suzu',eyes:anchors(id),power:1,follow:true,talk:true,blink:true,focus:true,
    message:'いらっしゃいませ。\n私がご案内いたします。',label:'ご利用ガイド',url:'#guide'});
  return {data,anchors,config};
})();
if(typeof module!=='undefined' && module.exports) module.exports=MadoCast;
