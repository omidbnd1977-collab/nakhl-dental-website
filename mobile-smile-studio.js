/* Mobile-only Smile Studio, independent of the current hero and deck. */
(() => {
  'use strict';
  const studio=document.querySelector('#smile-studio');
  const compare=document.querySelector('#smile-compare');
  if (!studio || !compare || !window.matchMedia) return;
  const mobile=matchMedia('(max-width:899px)');
  const states={
    yellow:{src:'assets/images/studio-yellow.webp',label:'پیش از اصلاح رنگ'},
    gap:{src:'assets/images/studio-gap.webp',label:'پیش از اصلاح فاصله'},
    chip:{src:'assets/images/studio-chip.webp',label:'پیش از ترمیم لبه'}
  };
  const effect=studio.querySelector('.nakhl-studio-effect');
  const stateLabel=studio.querySelector('.nakhl-studio-state');
  const toggle=studio.querySelector('.nakhl-studio-toggle');
  const studioButtons=Array.from(studio.querySelectorAll('[data-variant]'));
  const before=compare.querySelector('.nakhl-compare-before img');
  const range=compare.querySelector('.nakhl-compare-range');
  const frame=compare.querySelector('.nakhl-compare-frame');
  const compareButtons=Array.from(compare.querySelectorAll('[data-variant]'));
  let current='yellow',corrected=false,request=0,compareRequest=0,warmed=false;
  const warm=()=>{
    if(!mobile.matches||warmed)return; warmed=true;
    Object.values(states).forEach(({src})=>{const img=new Image();img.src=src;});
  };
  const setPressed=(buttons,key)=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.variant===key)));
  function showCorrected(value){
    corrected=value;
    effect.classList.toggle('is-corrected',value);
    toggle.setAttribute('aria-pressed',String(value));
    toggle.firstChild.textContent=value?'بازگشت به حالت قبل ':'نمایش نمونه اصلاح‌شده ';
    stateLabel.textContent=value?'نمونه اصلاح‌شده':states[current].label;
  }
  function changeImage(target,key,token,getToken,done){
    const src=states[key].src;
    if(target.getAttribute('src')===src){done();return;}
    const img=new Image();
    img.onload=()=>{if(token===getToken()){target.src=src;done();}};
    img.onerror=()=>{if(token===getToken())done(false);};
    img.src=src;
  }
  studioButtons.forEach(btn=>btn.addEventListener('click',()=>{
    if(!mobile.matches)return;
    const key=btn.dataset.variant,token=++request;
    warm();
    changeImage(effect,key,token,()=>request,ok=>{
      if(ok===false)return;
      current=key;setPressed(studioButtons,key);showCorrected(false);
    });
  }));
  toggle.addEventListener('click',()=>{if(mobile.matches)showCorrected(!corrected);});
  compareButtons.forEach(btn=>btn.addEventListener('click',()=>{
    if(!mobile.matches)return;
    const key=btn.dataset.variant,token=++compareRequest;warm();
    changeImage(before,key,token,()=>compareRequest,ok=>{if(ok!==false)setPressed(compareButtons,key);});
  }));
  const updateSplit=()=>{
    const v=Math.max(0,Math.min(100,Number(range.value)||0));
    frame.style.setProperty('--split',v+'%');
    range.setAttribute('aria-valuetext',v+' درصد تصویر قبل');
  };
  // A full touch surface with native range keyboard accessibility.
  let drag=null;
  function setFromPointer(event){
    const rect=frame.getBoundingClientRect();
    if(!rect.width)return;
    range.value=String(Math.round(Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width))*100));
    updateSplit();
  }
  range.addEventListener('pointerdown',event=>{
    if(!mobile.matches||!event.isPrimary||(event.pointerType==='mouse'&&event.button!==0))return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,horizontal:event.pointerType==='mouse'};
    if(drag.horizontal){event.preventDefault();setFromPointer(event);}
    try{range.setPointerCapture(event.pointerId);}catch{}
  });
  range.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.horizontal&&Math.abs(dy)>7&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
    if(!drag.horizontal&&Math.abs(dx)>5)drag.horizontal=true;
    if(drag.horizontal)setFromPointer(event);
  });
  range.addEventListener('pointerup',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    setFromPointer(event);drag=null;
  });
  range.addEventListener('pointercancel',()=>{drag=null;});
  range.addEventListener('input',updateSplit);
  updateSplit();
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)&&mobile.matches){warm();observer.disconnect();}
    },{rootMargin:'160px'});
    observer.observe(studio);
  }
  const recheck=()=>{if(mobile.matches && studio.getBoundingClientRect().top<innerHeight+160)warm();};
  if(mobile.addEventListener)mobile.addEventListener('change',recheck);else mobile.addListener(recheck);
})();
