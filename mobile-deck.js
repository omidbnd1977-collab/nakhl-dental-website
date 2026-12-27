/* Mobile signature deck: one piece per card, 2 second starts, direct touch drag. */
(() => {
  'use strict';
  const root = document.querySelector('.nakhl-mobile-gallery');
  const stage = root?.querySelector('.nakhl-deck-v2');
  if (!stage || !window.matchMedia) return;
  const cards = [...stage.querySelectorAll('.nakhl-deck-card')];
  const dots = [...root.querySelectorAll('.nakhl-deck-indicators i')];
  if (cards.length < 2) return;
  const mobile = matchMedia('(max-width: 899px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const INTERVAL = 2000, DURATION = 800;
  let active=0, visible=false, moving=false, drag=null, timer=0, nextAt=0, finish=0, suppressClick=0;
  const now=()=>performance.now();
  const mod=n=>(n%cards.length+cards.length)%cards.length;
  const canRun=()=>mobile.matches && visible && !document.hidden && !reduced.matches && !drag && !stage.matches(':focus-visible') && !cards.some(c=>c.matches(':focus-visible'));
  function clear(){clearTimeout(timer);timer=0;}
  function schedule(fresh=false){
    clear();
    if(fresh||!nextAt) nextAt=now()+INTERVAL;
    if(canRun()&&!moving) timer=setTimeout(()=>step(1),Math.max(0,nextAt-now()));
  }
  function slotCards(skip=null){
    cards.forEach((card,i)=>{
      if(card===skip)return;
      const slot=mod(i-active);
      card.dataset.slot=String(slot);
      card.tabIndex=slot===0?0:-1;
      if(slot===0)card.removeAttribute('aria-hidden');else card.setAttribute('aria-hidden','true');
    });
    dots.forEach((dot,i)=>dot.classList.toggle('is-current',i===active));
  }
  function resetDrag(card){
    card.classList.remove('is-dragging');
    card.style.removeProperty('--drag-x');card.style.removeProperty('--drag-angle');
  }
  // One continuous compositor animation: no midpoint timeout or transition restart.
  function step(dir, displacement=0){
    if(moving||!mobile.matches){schedule(true);return;}
    clear();
    nextAt=now()+INTERVAL;
    const out=cards[active];
    const focused=document.activeElement===out;
    active=mod(active+dir);
    if(reduced.matches){
      resetDrag(out);slotCards();if(focused)cards[active].focus({preventScroll:true});schedule();return;
    }
    moving=true;stage.classList.add('is-moving');
    const sign=dir===1?-1:1;
    const target=mod(cards.indexOf(out)-active);
    const end=target===1 ? {x:15,y:-12,angle:4,scale:.965} : {x:-17,y:-17,angle:-4,scale:.93};
    const start=Math.max(-120,Math.min(120,displacement));
    const vars={'--arc-sign':sign,'--arc-start-x':start+'px','--arc-start-angle':start*.075+'deg',
      '--arc-end-x':end.x+'px','--arc-end-y':end.y+'px','--arc-end-angle':end.angle+'deg',
      '--arc-end-scale':end.scale,'--arc-z':3-target};
    Object.entries(vars).forEach(([key,value])=>out.style.setProperty(key,String(value)));
    out.classList.remove('is-dragging');
    out.classList.add('is-cycling');
    out.style.removeProperty('--drag-x');out.style.removeProperty('--drag-angle');
    slotCards();
    if(focused) cards[active].focus({preventScroll:true});
    let settled=false;
    const settle=()=>{
      if(settled)return;
      settled=true;clearTimeout(finish);out.removeEventListener('animationend',onEnd);
      out.classList.remove('is-cycling');
      Object.keys(vars).forEach(key=>out.style.removeProperty(key));
      moving=false;stage.classList.remove('is-moving');schedule();
    };
    const onEnd=e=>{if(e.target===out&&e.animationName==='nakhlDeckFluid')settle();};
    out.addEventListener('animationend',onEnd);
    finish=setTimeout(settle,DURATION+80);
  }
  stage.addEventListener('pointerdown',e=>{
    if(!mobile.matches||moving||drag||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;
    if(!cards[active].contains(e.target))return;
    clear();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,horizontal:false,card:cards[active]};
  });
  stage.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.horizontal){
      if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){resetDrag(drag.card);drag=null;schedule(true);return;}
      if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy))return;
      drag.horizontal=true;drag.card.classList.add('is-dragging');
      try{stage.setPointerCapture(e.pointerId);}catch(_){}
    }
    drag.dx=dx;
    const bounded=Math.max(-120,Math.min(120,dx));
    drag.card.style.setProperty('--drag-x',bounded+'px');
    drag.card.style.setProperty('--drag-angle',bounded*.075+'deg');
    if(e.cancelable)e.preventDefault();
  },{passive:false});
  function end(e,cancel=false){
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(stage.hasPointerCapture?.(e.pointerId))stage.releasePointerCapture(e.pointerId);
    if(d.horizontal){suppressClick=now()+450;if(!cancel&&Math.abs(d.dx)>=35){step(d.dx<0?1:-1,d.dx);return;}}
    resetDrag(d.card);schedule(true);
  }
  stage.addEventListener('pointerup',e=>end(e));
  stage.addEventListener('pointercancel',e=>end(e,true));
  stage.addEventListener('pointerleave',e=>{if(drag&&!drag.horizontal)end(e,true);});
  stage.addEventListener('click',e=>{if(now()<suppressClick||moving){e.preventDefault();e.stopPropagation();}},true);
  stage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?1:-1);}});
  stage.addEventListener('focusin',()=>schedule(true));
  stage.addEventListener('focusout',()=>setTimeout(()=>schedule(true),0));
  document.addEventListener('visibilitychange',()=>schedule(true));
  const mqChange=()=>schedule(true);
  [mobile,reduced].forEach(m=>{if(m.addEventListener)m.addEventListener('change',mqChange);else m.addListener(mqChange);});
  if('IntersectionObserver' in window){
    new IntersectionObserver(entries=>{
      visible=entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.25);
      schedule(true);
    },{threshold:[0,.25]}).observe(stage);
  }else{visible=true;schedule(true);}
  slotCards();
})();
