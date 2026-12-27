/* Automatic mobile-only deck with live drag. Off-screen and reduced motion are respected. */
(() => {
  'use strict';
  const root = document.querySelector('.nakhl-mobile-gallery');
  if (!root || !window.matchMedia) return;
  const strip = root.querySelector('.nakhl-gallery-strip');
  if (!strip) return;
  const cards = Array.from(strip.querySelectorAll('.nakhl-gallery-card'));
  if (cards.length < 2) return;
  const video = strip.querySelector('.nakhl-smile-video');
  const videoCard = video?.closest('.nakhl-gallery-card');
  const mobile = matchMedia('(max-width: 899px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const DURATION = 1080, INTERVAL = 4200;
  let active = 0, visible = false, enabled = false, moving = false;
  let timer = 0, finish = 0, nextAt = 0, drag = null, suppressClick = 0;
  let observer = null, animatedCard = null;
  const clock = () => performance.now();
  const clear = () => { clearTimeout(timer); timer = 0; };
  const focusOnCard = () => document.activeElement?.matches?.(':focus-visible') && cards.some(c => c.contains(document.activeElement));
  const canPlay = () => enabled && visible && !reduced.matches && !document.hidden && !focusOnCard() && !drag;
  // The silent video is never requested on desktop or for reduced-motion users.
  // Warm it once the deck is visible; only the front card actually plays.
  let videoWanted = false;
  function syncVideo() {
    if (!video || !videoCard) return;
    const available = enabled && visible && !reduced.matches && !document.hidden;
    if (available && !video.getAttribute('src')) {
      video.muted = true; video.defaultMuted = true; video.playsInline = true;
      video.preload = 'auto'; video.src = video.dataset.src; video.load();
    }
    const wanted = available && cards[active] === videoCard;
    if (wanted === videoWanted) return;
    videoWanted = wanted;
    if (!wanted) { video.pause(); return; }
    const playback = video.play();
    if (playback?.catch) playback.catch(() => { if(videoWanted) video.classList.remove('is-playing'); });
  }
  if (video) {
    video.addEventListener('playing', () => {
      if (videoWanted) video.classList.add('is-playing');
      else video.pause();
    });
    video.addEventListener('error', () => video.classList.remove('is-playing'));
  }
  function schedule(fresh = false) {
    syncVideo();
    clear();
    if (fresh || !nextAt) nextAt = clock() + INTERVAL;
    if (canPlay() && !moving) timer = setTimeout(() => step(1,false), Math.max(100,nextAt-clock()));
  }
  function paint() {
    cards.forEach((card,i) => {
      const slot = (i-active+cards.length)%cards.length;
      card.dataset.slot = String(slot);
      card.tabIndex = slot === 0 ? 0 : -1;
      if (slot === 0) card.removeAttribute('aria-hidden');
      else card.setAttribute('aria-hidden','true');
    });
  }
  function resetDrag(card) {
    card.classList.remove('is-dragging');
    card.style.removeProperty('--deck-drag-x');
    card.style.removeProperty('--deck-drag-angle');
  }
  function settle() {
    clearTimeout(finish); finish = 0; moving = false;
    cards.forEach(card => {
      card.classList.remove('is-exiting','is-entering');
      card.style.removeProperty('--deck-start-x');
      card.style.removeProperty('--deck-start-angle');
    });
    animatedCard = null;
    schedule();
  }
  function step(direction, manual, offset=0, angle=0) {
    if (!enabled || moving || (!manual && !canPlay())) return;
    clear(); nextAt = clock()+INTERVAL;
    const outgoing = cards[active], heldFocus = focusOnCard() && outgoing.contains(document.activeElement);
    const next = (active+direction+cards.length)%cards.length;
    moving = !reduced.matches;
    if (moving) {
      animatedCard = direction > 0 ? outgoing : cards[next];
      if (direction > 0) {
        outgoing.style.setProperty('--deck-start-x',offset+'px');
        outgoing.style.setProperty('--deck-start-angle',angle+'deg');
        outgoing.classList.add('is-exiting');
      } else animatedCard.classList.add('is-entering');
    }
    active = next;
    paint();
    syncVideo();
    resetDrag(outgoing);
    if (heldFocus && manual) cards[active].focus({preventScroll:true});
    if (moving) finish = setTimeout(settle,DURATION+80);
    else settle();
  }
  strip.addEventListener('animationend',e => {
    if (moving && e.target === animatedCard && (e.animationName==='nakhlDeckOut'||e.animationName==='nakhlDeckIn')) settle();
  });
  function cancelDrag() {
    if (drag) { resetDrag(drag.card); drag = null; }
  }
  function sync() {
    if (mobile.matches === enabled) return;
    enabled = mobile.matches;
    clear(); clearTimeout(finish); finish = 0; moving = false; animatedCard = null; nextAt = 0;
    cancelDrag();
    if (enabled) {
      strip.classList.add('is-stack'); paint();
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => {
          visible = entries.some(e => e.isIntersecting && e.intersectionRatio >= .25);
          schedule(true);
        },{threshold:.25});
        observer.observe(strip);
      } else { visible = true; schedule(true); }
    } else {
      if (observer) observer.disconnect();
      observer = null; visible = false;
      strip.classList.remove('is-stack');
      cards.forEach(card => {
        delete card.dataset.slot; card.removeAttribute('aria-hidden'); card.removeAttribute('tabindex');
        card.classList.remove('is-exiting','is-entering','is-dragging');
        card.style.removeProperty('--deck-start-x'); card.style.removeProperty('--deck-start-angle');
      });
    }
    syncVideo();
  }
  strip.addEventListener('pointerdown',e => {
    if (!enabled || moving || !e.isPrimary || (e.pointerType==='mouse' && e.button!==0) || !cards[active].contains(e.target)) return;
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,card:cards[active],offset:0,angle:0,horizontal:false};
    clear();
  });
  window.addEventListener('pointermove',e => {
    if (!drag || e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!drag.horizontal) {
      if (Math.abs(dy)>12 && Math.abs(dy)>Math.abs(dx)) { cancelDrag(); schedule(true); return; }
      if (Math.abs(dx)<9 || Math.abs(dx)<Math.abs(dy)*1.15) return;
      drag.horizontal=true; drag.card.classList.add('is-dragging');
    }
    drag.offset=Math.max(-120,Math.min(120,dx*.82)); drag.angle=drag.offset*.075;
    drag.card.style.setProperty('--deck-drag-x',drag.offset+'px');
    drag.card.style.setProperty('--deck-drag-angle',drag.angle+'deg');
  },{passive:true});
  window.addEventListener('pointerup',e => {
    if (!drag || e.pointerId!==drag.id) return;
    const current=drag, dx=e.clientX-current.x, dy=e.clientY-current.y;
    drag=null;
    if (current.horizontal && Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.1) {
      suppressClick=clock()+450;
      step(dx<0?1:-1,true,current.offset,current.angle);
    } else {
      if (current.horizontal) suppressClick=clock()+450;
      resetDrag(current.card); schedule(true);
    }
  },{passive:true});
  window.addEventListener('pointercancel',e => {
    if (drag && e.pointerId===drag.id) { cancelDrag(); schedule(true); }
  },{passive:true});
  strip.addEventListener('dragstart',e => { if(enabled) e.preventDefault(); });
  strip.addEventListener('click',e => {
    if (enabled && suppressClick>clock()) { e.preventDefault(); e.stopPropagation(); }
  },true);
  strip.addEventListener('keydown',e => {
    if (enabled && (e.key==='ArrowLeft'||e.key==='ArrowRight')) { e.preventDefault(); step(e.key==='ArrowLeft'?1:-1,true); }
  });
  strip.addEventListener('focusin',() => { if(focusOnCard()) clear(); });
  strip.addEventListener('focusout',() => setTimeout(()=>schedule(true),0));
  document.addEventListener('visibilitychange',() => { if(document.hidden) cancelDrag(); schedule(true); });
  const listen = (query,fn) => query.addEventListener ? query.addEventListener('change',fn) : query.addListener(fn);
  listen(mobile,sync); listen(reduced,() => { if(moving) settle(); schedule(true); });
  sync();
})();
