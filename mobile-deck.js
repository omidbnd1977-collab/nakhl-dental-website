/* Independent mobile-only service deck; no timers while off-screen. */
(() => {
  'use strict';
  const root = document.querySelector('.nakhl-mobile-gallery');
  if (!root || !window.matchMedia) return;
  const strip = root.querySelector('.nakhl-gallery-strip');
  const controls = root.querySelector('.nakhl-deck-controls');
  const cards = Array.from(strip.querySelectorAll('.nakhl-gallery-card'));
  if (!controls || cards.length < 2) return;
  const prev = controls.querySelector('.nakhl-deck-prev');
  const next = controls.querySelector('.nakhl-deck-next');
  const pause = controls.querySelector('.nakhl-deck-pause');
  const count = controls.querySelector('.nakhl-deck-count');
  const hint = root.querySelector('.nakhl-gallery-hint');
  const mobile = matchMedia('(max-width: 899px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const digits = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  let active = 0, visible = false, paused = false, enabled = false;
  let timer = 0, finish = 0, moving = false, start = null, suppressClick = 0;
  let observer = null;
  const clear = () => { clearTimeout(timer); timer = 0; };
  const focusedCard = () => cards.some(card => card.contains(document.activeElement));
  const canPlay = () => enabled && visible && !paused && !reduced.matches && !document.hidden && !focusedCard() && !start;
  function schedule() {
    clear();
    if (canPlay() && !moving) timer = setTimeout(() => step(1, false), 4800);
  }
  function paint() {
    cards.forEach((card, i) => {
      const slot = (i - active + cards.length) % cards.length;
      card.dataset.slot = String(slot);
      card.tabIndex = slot === 0 ? 0 : -1;
      if (slot === 0) card.removeAttribute('aria-hidden');
      else card.setAttribute('aria-hidden', 'true');
    });
    count.textContent = digits(active + 1) + ' / ' + digits(cards.length);
    count.setAttribute('aria-label', 'کارت ' + digits(active + 1) + ' از ' + digits(cards.length));
  }
  function settle() {
    clearTimeout(finish); finish = 0; moving = false;
    cards.forEach(card => card.classList.remove('is-exiting'));
    schedule();
  }
  function step(direction, manual) {
    if (!enabled || moving || (!manual && !canPlay())) return;
    clear();
    const outgoing = cards[active], heldFocus = outgoing.contains(document.activeElement);
    active = (active + direction + cards.length) % cards.length;
    moving = !reduced.matches;
    if (moving && direction > 0) outgoing.classList.add('is-exiting');
    paint();
    if (heldFocus && manual) cards[active].focus({preventScroll:true});
    if (moving) finish = setTimeout(settle, 860);
    else settle();
  }
  function pauseState() {
    pause.disabled = reduced.matches;
    pause.setAttribute('aria-pressed', String(paused || reduced.matches));
    pause.textContent = reduced.matches ? 'حرکت خودکار خاموش' : paused ? 'پخش خودکار' : 'توقف حرکت';
    schedule();
  }
  function sync() {
    if (mobile.matches === enabled) { pauseState(); return; }
    enabled = mobile.matches;
    clear(); clearTimeout(finish); finish = 0; moving = false;
    start = null;
    if (enabled) {
      strip.classList.add('is-stack'); controls.hidden = false;
      hint.textContent = 'برای تغییر کارت، به چپ یا راست بکشید.';
      paint();
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => {
          visible = entries.some(entry => entry.isIntersecting);
          schedule();
        }, {threshold:0.25});
        observer.observe(strip);
      } else visible = true;
    } else {
      if (observer) observer.disconnect();
      observer = null; visible = false;
      strip.classList.remove('is-stack'); controls.hidden = true;
      hint.textContent = 'برای دیدن خدمات بیشتر، کارت‌ها را ورق بزنید.';
      cards.forEach(card => {
        delete card.dataset.slot;
        card.removeAttribute('aria-hidden');
        card.removeAttribute('tabindex');
        card.classList.remove('is-exiting');
      });
    }
    pauseState();
  }
  next.addEventListener('click', () => step(1,true));
  prev.addEventListener('click', () => step(-1,true));
  pause.addEventListener('click', () => { paused = !paused; pauseState(); });
  strip.addEventListener('focusin', clear);
  strip.addEventListener('focusout', () => setTimeout(schedule,0));
  strip.addEventListener('keydown', e => {
    if (!enabled) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); step(e.key === 'ArrowLeft' ? 1 : -1,true);
    }
  });
  strip.addEventListener('pointerdown', e => {
    if (!enabled || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    start = {id:e.pointerId,x:e.clientX,y:e.clientY}; clear();
  });
  window.addEventListener('pointerup', e => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX-start.x, dy = e.clientY-start.y;
    start = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)*1.3) {
      suppressClick = performance.now() + 450;
      step(dx < 0 ? 1 : -1,true);
    }
    schedule();
  }, {passive:true});
  window.addEventListener('pointercancel', e => {
    if (start && e.pointerId === start.id) { start = null; schedule(); }
  }, {passive:true});
  strip.addEventListener('click', e => {
    if (enabled && suppressClick > performance.now()) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('visibilitychange', schedule);
  const listen = (query,fn) => query.addEventListener ? query.addEventListener('change',fn) : query.addListener(fn);
  listen(mobile,sync); listen(reduced,() => { if (moving) settle(); pauseState(); });
  sync();
})();
