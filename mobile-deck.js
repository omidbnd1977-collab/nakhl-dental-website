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
  function legacyStep(dir, displacement=0){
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
  // Synchronized, native animation of all three card layers. A small lift and
  // a deeper side excursion keep the layer swap out of the visible overlap.
  const STACK=[{x:0,y:0,a:0,s:1},{x:15,y:-12,a:4,s:.965},{x:-17,y:-17,a:-4,s:.93}];
  const PREMIUM_DURATION=880;
  const lerp=(a,b,t)=>a+(b-a)*t;
  const pose=(from,to,t)=>({x:lerp(from.x,to.x,t),y:lerp(from.y,to.y,t),a:lerp(from.a,to.a,t),s:lerp(from.s,to.s,t)});
  const transform=p=>`translate3d(${p.x.toFixed(3)}px,${p.y.toFixed(3)}px,0) rotate(${p.a.toFixed(3)}deg) scale(${p.s.toFixed(5)})`;
  function step(dir,displacement=0){
    if(moving||!mobile.matches){schedule(true);return;}
    const out=cards[active];
    if(reduced.matches||typeof out.animate!=='function'){legacyStep(dir,displacement);return;}
    clear();
    nextAt=now()+INTERVAL;
    const previous=active, focused=document.activeElement===out;
    const destination=mod(active+dir), sign=dir===1?-1:1;
    const width=stage.clientWidth||300;
    const dragX=Math.max(-120,Math.min(120,displacement));
    const sweep=Math.max(width*.60,width*.83-Math.abs(dragX)*.46);
    const tracks=cards.map((card,index)=>{
      const oldSlot=mod(index-previous), newSlot=mod(index-destination);
      const isOut=index===previous, isIn=index===destination;
      const start=isOut?{...STACK[0],x:dragX,a:dragX*.075}:STACK[oldSlot];
      const end=STACK[newSlot];
      const frames=[];
      for(let i=0;i<=48;i++){
        const t=i/48, u=t*t*(3-2*t), bell=Math.sin(Math.PI*u);
        let p,z;
        if(isOut){
          p=pose(start,end,u);
          p.x+=sign*sweep*bell;
          p.y+=18*Math.sin(2*Math.PI*u)-24*bell;
          p.a+=sign*12*bell;
          p.s-=.16*bell;
          z=t<.50?4:3-newSlot;
        }else if(isIn){
          // The next card is drawn forward as the first leaves; it gently
          // counterbalances the swing rather than waiting for the layer swap.
          const q=1-(1-u)*(1-u);
          p=pose(start,end,q);
          p.x-=sign*width*.035*bell;
          p.y-=6*bell;
          p.s+=.008*bell;
          z=3;
        }else{
          p=pose(start,end,u);
          p.a-=sign*1.1*bell;
          z=3-newSlot;
        }
        frames.push({offset:t,transform:transform(p),zIndex:String(z)});
      }
      return {card,frames};
    });
    moving=true;stage.classList.add('is-moving');stage.classList.add('is-performing');
    active=destination;
    resetDrag(out);
    slotCards();
    let animations=[],settled=false;
    const settle=()=>{
      if(settled)return;
      settled=true;clearTimeout(finish);
      animations.forEach(a=>{a.onfinish=null;a.cancel();});
      stage.classList.remove('is-moving');stage.classList.remove('is-performing');
      moving=false;schedule();
    };
    try{
      animations=tracks.map(({card,frames})=>card.animate(frames,{duration:PREMIUM_DURATION,easing:'linear',fill:'both'}));
      animations.find((_,i)=>cards[i]===out).onfinish=settle;
      finish=setTimeout(settle,PREMIUM_DURATION+100);
    }catch(_){settle();}
    if(focused)cards[active].focus({preventScroll:true});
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
