(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* —— Landing mobile nav —— */
  const landingNav = document.getElementById("landingNav");
  const landingToggle = document.getElementById("landingToggle");
  if (landingNav && landingToggle) {
    const setOpen = (open) => {
      landingNav.classList.toggle("is-open", open);
      landingToggle.classList.toggle("is-open", open);
      landingToggle.setAttribute("aria-expanded", open ? "true" : "false");
      landingToggle.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
    };
    const close = () => setOpen(false);
    landingToggle.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      setOpen(!landingNav.classList.contains("is-open"));
    });
    landingNav.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
    document.addEventListener("click", (event) => {
      if (!landingNav.classList.contains("is-open")) return;
      const target = event.target;
      if (landingNav.contains(target) || landingToggle.contains(target)) return;
      close();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
  }

  /* —— Specialty marquee: seamless pixel scroll (exit right / enter left) —— */
  const mobileLayout = window.matchMedia("(max-width: 899px)");
  const specialtyTrack = document.getElementById("specialtyTrack");
  const specialtyRoot =
    document.getElementById("specialtyMarquee") ||
    specialtyTrack?.closest("[data-marquee]") ||
    specialtyTrack?.closest(".marquee");

  if (specialtyTrack && specialtyRoot) {
    // Remove previous clones
    specialtyTrack.querySelectorAll("[data-marquee-clone]").forEach((n) => n.remove());

    const originals = [...specialtyTrack.children].filter((el) =>
      el.classList.contains("spec-item")
    );

    if (!mobileLayout.matches) originals.forEach(item => item.querySelectorAll("img").forEach(img => { img.loading = "eager"; }));
    originals.forEach((item) => {
      const copy = item.cloneNode(true);
      copy.setAttribute("data-marquee-clone", "1");
      copy.setAttribute("aria-hidden", "true");
      copy.setAttribute("tabindex", "-1");
      copy.querySelectorAll("a, button").forEach((el) => el.setAttribute("tabindex", "-1"));
      specialtyTrack.appendChild(copy);
    });

    let half = 0;
    let progress = 0; // 0 .. half
    let rafId = 0;
    let lastTs = 0;
    let holding = false;
    let mobileMarqueeVisible = !("IntersectionObserver" in window);
    let mobileMarqueePaused = false;
    const mobileMarqueeToggle = document.getElementById("mobileMarqueeToggle");
    const updateMobileMarquee = () => {
      specialtyRoot.classList.toggle("mobile-marquee-running", mobileLayout.matches && mobileMarqueeVisible && !mobileMarqueePaused && !holding && !document.hidden && !reduceMotion);
      if (mobileMarqueeToggle) {
        mobileMarqueeToggle.setAttribute("aria-pressed", String(mobileMarqueePaused));
        mobileMarqueeToggle.textContent = mobileMarqueePaused ? "ادامه حرکت" : "توقف حرکت";
      }
    };
    if (mobileMarqueeToggle) mobileMarqueeToggle.addEventListener("click", () => {
      mobileMarqueePaused = !mobileMarqueePaused;
      updateMobileMarquee();
    });
    if ("IntersectionObserver" in window) {
      // Only fetch the card photos as the services section is approached.
      const warmServices = new IntersectionObserver((entries, observer) => {
        if (!entries[0].isIntersecting) return;
        specialtyTrack.querySelectorAll("img").forEach(img => { img.loading = "eager"; });
        observer.disconnect();
      }, { rootMargin: "850px 0px" });
      warmServices.observe(specialtyRoot);
      new IntersectionObserver(entries => {
        mobileMarqueeVisible = entries[0].isIntersecting;
        updateMobileMarquee();
      }, { rootMargin: "100px 0px" }).observe(specialtyRoot);
    }
    document.addEventListener("visibilitychange", updateMobileMarquee);
    const measureMobile = () => {
      const firstClone = specialtyTrack.querySelector("[data-marquee-clone]");
      if (!firstClone || !originals[0] || reduceMotion) return;
      const distance = firstClone.offsetLeft - originals[0].offsetLeft;
      if (distance <= 1) return;
      specialtyTrack.style.setProperty("--mobile-marquee-distance", `${-distance}px`);
      specialtyTrack.style.setProperty("--mobile-marquee-duration", `${distance / 32}s`);
      specialtyRoot.classList.add("mobile-marquee-ready");
      updateMobileMarquee();
    };

    const speedForViewport = () => {
      const w = window.innerWidth || 1200;
      if (w <= 560) return 44;
      if (w <= 980) return 55;
      return 66;
    };
    let speed = speedForViewport();

    const apply = () => {
      // progress 0 => translateX(-half); progress half => translateX(0)
      // Moving toward 0 = track moves right = cards exit right, enter from left
      const x = progress - half;
      specialtyTrack.style.transform = `translate3d(${x}px, 0, 0)`;
    };

    const measure = () => {
      // Distance from first original to first clone (exact loop length, includes gap)
      const firstClone = specialtyTrack.querySelector("[data-marquee-clone]");
      if (!firstClone || !originals[0]) return;
      const nextHalf = firstClone.offsetLeft - originals[0].offsetLeft;
      if (nextHalf > 1) {
        if (half > 1) progress = (progress / half) * nextHalf;
        half = nextHalf;
        if (progress >= half) progress %= half;
        apply();
      }
    };

    const tick = (ts) => {
      rafId = requestAnimationFrame(tick);
      if (reduceMotion || document.hidden || holding || half < 1) {
        lastTs = ts;
        return;
      }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(40, ts - lastTs);
      lastTs = ts;
      progress += (speed * dt) / 1000;
      if (progress >= half) progress -= half;
      apply();
    };

    const boot = () => {
      if (mobileLayout.matches) {
        cancelAnimationFrame(rafId);
        specialtyTrack.style.transform = "";
        measureMobile();
        updateMobileMarquee();
        return;
      }
      specialtyRoot.classList.remove("mobile-marquee-ready", "mobile-marquee-running");
      measure();
      if (reduceMotion) {
        specialtyTrack.style.transform = "none";
        specialtyRoot.style.overflowX = "auto";
        return;
      }
      cancelAnimationFrame(rafId);
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    };

    // Wait until images have real dimensions (lazy load was causing the jump)
    const imgs = [...specialtyTrack.querySelectorAll("img")];
    const waitImages = () =>
      Promise.all(
        imgs.map(
          (img) =>
            img.complete
              ? Promise.resolve()
              : new Promise((resolve) => {
                  img.addEventListener("load", resolve, { once: true });
                  img.addEventListener("error", resolve, { once: true });
                })
        )
      );

    if (mobileLayout.matches) requestAnimationFrame(boot);
    else waitImages().then(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(boot);
      });
    });
    window.setTimeout(boot, 1500);
    mobileLayout.addEventListener("change", boot);

    specialtyRoot.addEventListener("pointerdown", () => {
      holding = true;
      updateMobileMarquee();
    });
    specialtyRoot.addEventListener("pointerup", () => {
      holding = false;
      lastTs = 0;
      updateMobileMarquee();
    });
    specialtyRoot.addEventListener("pointercancel", () => {
      holding = false;
      lastTs = 0;
      updateMobileMarquee();
    });
    // Do NOT pause on hover — that made the strip look "stuck/broken"

    let resizeTimer = 0;
    window.addEventListener(
      "resize",
      () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          speed = speedForViewport();
          if (mobileLayout.matches) measureMobile();
          else measure();
        }, 100);
      },
      { passive: true }
    );
  }

  /* —— 3D hover on landing nav links —— */
  if (!reduceMotion && finePointer) {
    document.querySelectorAll(".nav-3d").forEach((el) => {
      el.addEventListener("pointermove", (event) => {
        const rect = el.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        el.style.transform =
          `translateZ(22px) rotateX(${(-y * 14).toFixed(2)}deg) rotateY(${(x * 16).toFixed(2)}deg)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* —— Hero: scroll-scrubbed frames (progressive load, capped concurrency) —— */
  const scrollRoot = document.getElementById("heroScroll");
  const canvas = document.getElementById("heroCanvas");
  const frameEl = document.getElementById("heroFrame");
  const progressBar = document.getElementById("heroProgressBar");
  const copyPanel = document.querySelector(".hero-copy-panel");
  const pin = document.getElementById("heroPin");

  if (scrollRoot && (canvas || frameEl)) {
    const FRAME_COUNT = 121; // Original source frames f-001.jpg through f-121.jpg
    const IMAGE_COUNT = FRAME_COUNT + 1; // Mobile index 0 is the portrait poster
    const LOOKAHEAD = 10;
    const MAX_INFLIGHT = 4;
    const MOBILE_FIRST_FRAME = "assets/hero-frames/f-001-mobile-fast.webp";
    const MOBILE_GATE_START = 25; // First visible movement of the outer gate
    const MOBILE_POSTER_HOLD = 0.085;
    const MOBILE_ATLAS_SIZE = 8;
    const MOBILE_ATLAS_WIDTH = 900, MOBILE_ATLAS_HEIGHT = 676;
    // A single, lightweight, evenly sampled fallback covers the entire motion.
    // The full-resolution atlas still replaces it whenever that exact frame is ready.
    const PREVIEW_URL = "assets/hero-mobile-atlas/scroll-preview.webp";
    const PREVIEW_WIDTH = 320, PREVIEW_HEIGHT = 240, PREVIEW_STEP = 2, PREVIEW_COLS = 8;
    let previewImage = null;
    let previewPending = false;
    const atlasCache = new Map();
    const atlasFailed = new Set();
    const loadAtlasFrame = (index) => {
      const group = Math.floor((index - MOBILE_GATE_START) / MOBILE_ATLAS_SIZE);
      if (atlasFailed.has(group)) return Promise.reject(new Error("Atlas unavailable"));
      let entry = atlasCache.get(group);
      if (!entry) {
        const image = new Image();
        image.decoding = "async";
        if (current === 0 && latestTargetIndex === 0) image.fetchPriority = "low";
        entry = { pending: true };
        entry.promise = new Promise((resolve, reject) => {
          image.onload = () => {
            entry.pending = false;
            if (image.naturalWidth < 3600 || image.naturalHeight < 1352) {
              atlasFailed.add(group); atlasCache.delete(group); reject(new Error("Invalid atlas")); return;
            }
            entry.image = image;
            resolve(image);
          };
          image.onerror = () => {
            entry.pending = false; atlasFailed.add(group); atlasCache.delete(group); reject(new Error("Atlas unavailable"));
          };
          image.src = `assets/hero-mobile-atlas/a-${String(group).padStart(2, "0")}.webp`;
        });
      }
      atlasCache.delete(group); atlasCache.set(group, entry);
      for (const [key, value] of atlasCache) {
        if (atlasCache.size <= 3) break;
        if (key !== group && !value.pending) atlasCache.delete(key);
      }
      const cell = (index - MOBILE_GATE_START) % MOBILE_ATLAS_SIZE;
      return entry.promise.then(image => ({
        complete: true, naturalWidth: MOBILE_ATLAS_WIDTH, naturalHeight: MOBILE_ATLAS_HEIGHT,
        src: frameUrl(index), atlas: image,
        sx: (cell % 4) * MOBILE_ATLAS_WIDTH, sy: Math.floor(cell / 4) * MOBILE_ATLAS_HEIGHT
      }));
    };
    const isMobileHero = () =>
      window.matchMedia("(max-width: 899px)").matches;
    const frameUrl = (i) => {
      if (isMobileHero()) {
        if (i === 0) return MOBILE_FIRST_FRAME;
        // Mobile index 1 must be the actual original frame 001.
        return `assets/hero-frames/f-${String(i).padStart(3, "0")}.jpg`;
      }
      return `assets/hero-frames/f-${String(i + 1).padStart(3, "0")}.jpg`;
    };

    // A longer mobile scrub distance gives each frame more scroll room.
    const pxPerFrame = () =>
      (isMobileHero() ? 24 : 20);

    const clamp01 = (n) => Math.min(1, Math.max(0, n));
    const images = new Array(IMAGE_COUNT);
    const loading = new Set();
    const queue = [];
    let inflight = 0;
    let generation = 0;
    let current = -1;
    let raf = 0;
    let ctx = null;
    let lastMobileZoom = 1;
    let lastMobileBlend = 1;
    let lastFrameMix = 0;
    let mobileDisplay = null;
    let lastMobileTick = 0;
    let lastPaintedPosition = -1;
    let latestTargetIndex = -1;

    const setScrollHeight = () => {
      const mobile = isMobileHero();
      const viewportHeight = mobile ? (pin?.clientHeight || window.innerHeight) : window.innerHeight;
      const travel = mobile
        ? (reduceMotion ? 0 : Math.round(Math.max(1750, Math.min(2500, viewportHeight * 2.8))))
        : (FRAME_COUNT - 1) * pxPerFrame();
      scrollRoot.style.height = `${Math.round(viewportHeight + travel)}px`;
    };
    setScrollHeight();

    if (canvas) {
      ctx = canvas.getContext("2d", { alpha: false });
      const fit = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = pin?.clientWidth || window.innerWidth;
        const h = pin?.clientHeight || window.innerHeight;
        if (isMobileHero() && current >= 0 && canvas.width === Math.round(w * dpr) && canvas.height === Math.round(h * dpr)) return;
        if (isMobileHero() && current >= 0) { canvas.style.visibility = "hidden"; if (frameEl) frameEl.hidden = false; }
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (current >= 0) paint(current, lastMobileZoom, lastMobileBlend, lastFrameMix);
      };
      fit();
      window.addEventListener("resize", fit, { passive: true });
    }

    const coverDraw = (img, zoom = 1, alpha = 1, clear = true) => {
      if (!ctx || !img || !img.naturalWidth) return;
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const ir = img.naturalWidth / img.naturalHeight;
      const cr = cw / ch;
      let dw;
      let dh;
      if (ir > cr) {
        dh = ch;
        dw = ch * ir;
      } else {
        dw = cw;
        dh = cw / ir;
      }
      dw *= zoom;
      dh *= zoom;
      let dx = (cw - dw) / 2;
      // Preserve the original portrait poster. For moving outdoor frames, crop
      // toward the gate, keeping the separate left-side sign outside the mobile view.
      // Ease back to the original centered framing once the camera passes the sign.
      if (isMobileHero()) {
        const match = (img.currentSrc || img.src || "").match(/\/f-(\d{3})\.jpg(?:[?#]|$)/);
        const frameNumber = match ? Number(match[1]) : 0;
        if (frameNumber >= MOBILE_GATE_START && frameNumber <= 52) {
          const t = clamp01((frameNumber - 45) / 7);
          const release = t * t * (3 - 2 * t);
          const maxVisibleWidth = 0.37 + 0.63 * release;
          const cropScale = Math.max(1, cw / (dw * maxVisibleWidth));
          dw *= cropScale;
          dh *= cropScale;
          const leftLimit = 0.34 * (1 - release);
          dx = Math.max(cw - dw, Math.min((cw - dw) / 2, -dw * leftLimit));
        }
      }
      const dy = (ch - dh) / 2;
      if (clear) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#0f1c22";
        ctx.fillRect(0, 0, cw, ch);
      }
      ctx.globalAlpha = alpha;
      if (img.atlas) ctx.drawImage(img.atlas, img.sx, img.sy, img.naturalWidth, img.naturalHeight, dx, dy, dw, dh);
      else ctx.drawImage(img, dx, dy, dw, dh);
      ctx.globalAlpha = 1;
      if (isMobileHero() || canvas.style.visibility === "hidden") canvas.style.visibility = "visible";
    };

    const readyHighFrame = index => {
      const loaded = images[index];
      if (loaded?.complete && loaded.naturalWidth) return loaded;
      if (index < MOBILE_GATE_START || index > FRAME_COUNT) return null;
      const group = Math.floor((index - MOBILE_GATE_START) / MOBILE_ATLAS_SIZE);
      const entry = atlasCache.get(group);
      if (!entry?.image) return null;
      const cell = (index - MOBILE_GATE_START) % MOBILE_ATLAS_SIZE;
      return { complete:true, naturalWidth:MOBILE_ATLAS_WIDTH, naturalHeight:MOBILE_ATLAS_HEIGHT,
        src:frameUrl(index), atlas:entry.image, sx:(cell % 4)*MOBILE_ATLAS_WIDTH, sy:Math.floor(cell / 4)*MOBILE_ATLAS_HEIGHT };
    };
    const previewFrame = sample => {
      if (!previewImage) return null;
      const index = Math.min(FRAME_COUNT, MOBILE_GATE_START + sample * PREVIEW_STEP);
      return { complete:true, naturalWidth:PREVIEW_WIDTH, naturalHeight:PREVIEW_HEIGHT,
        src:frameUrl(index), atlas:previewImage, sx:(sample % PREVIEW_COLS)*PREVIEW_WIDTH, sy:Math.floor(sample / PREVIEW_COLS)*PREVIEW_HEIGHT };
    };
    const drawPreview = (position, alpha = 1, clear = true) => {
      if (!previewImage) return false;
      const sample = Math.max(0, Math.min((FRAME_COUNT-MOBILE_GATE_START)/PREVIEW_STEP, (position-MOBILE_GATE_START)/PREVIEW_STEP));
      const a = Math.floor(sample), b = Math.ceil(sample);
      coverDraw(previewFrame(a), 1, alpha, clear);
      if (b !== a) coverDraw(previewFrame(b), 1, (sample-a)*alpha, false);
      return true;
    };
    const nearestReady = (index) => {
      if (images[index]?.complete && images[index].naturalWidth) return index;
      for (let d = 1; d < images.length; d++) {
        const a = index - d;
        const b = index + d;
        if (a >= 0 && images[a]?.complete && images[a].naturalWidth) return a;
        if (b < images.length && images[b]?.complete && images[b].naturalWidth) return b;
      }
      return -1;
    };

    const paint = (index, mobileZoom = lastMobileZoom, mobileBlend = lastMobileBlend, frameMix = lastFrameMix) => {
      if (canvas && ctx && isMobileHero() && images[0]?.complete && images[0].naturalWidth) {
        const firstFrame = images[0];
        const targetFrame = readyHighFrame(index);
        if (index === 0) {
          coverDraw(firstFrame, mobileZoom, 1, true);
          if (frameEl) frameEl.hidden = true;
          return;
        }
        if (mobileBlend < 1) {
          if (targetFrame?.complete && targetFrame.naturalWidth) {
            coverDraw(firstFrame, mobileZoom, 1, true);
            coverDraw(targetFrame, 1, mobileBlend, false);
          } else {
            coverDraw(firstFrame, mobileZoom, 1, true);
            drawPreview(index + frameMix, mobileBlend, false);
          }
          if (frameEl) frameEl.hidden = true;
          return;
        }
        const nextFrame = frameMix > 0 ? readyHighFrame(index + 1) : null;
        if (targetFrame && (!frameMix || nextFrame)) {
          coverDraw(targetFrame, 1, 1, true);
          if (nextFrame) coverDraw(nextFrame, 1, frameMix, false);
        } else if (drawPreview(index + frameMix)) {
          // No wait for the full-size asset: the displayed position tracks scroll.
        } else if (targetFrame) {
          coverDraw(targetFrame, 1, 1, true);
        } else {
          // If the requested frame is still loading, keep the latest earlier
          // video frame on screen instead of snapping back to the poster.
          // Preserve the last painted mobile frame on rapid forward/reverse jumps.
          if (canvas.style.visibility === "visible") return;
          let previousIndex = index - 1;
          while (previousIndex > 0 &&
            !(images[previousIndex]?.complete && images[previousIndex].naturalWidth)) {
            previousIndex -= 1;
          }
          const previousFrame = previousIndex > 0 ? images[previousIndex] : null;
          if (previousFrame?.complete && previousFrame.naturalWidth) {
            coverDraw(previousFrame, 1, 1, true);
          } else {
            coverDraw(firstFrame, mobileZoom || 1.22, 1, true);
          }
        }
        if (frameEl) frameEl.hidden = true;
        return;
      }
      const ready = nearestReady(index);
      if (ready < 0) return;
      const img = images[ready];
      if (canvas && ctx) {
        coverDraw(img);
        if (frameEl) frameEl.hidden = true;
      } else if (frameEl) {
        frameEl.src = img.src || frameUrl(ready);
        frameEl.hidden = false;
      }
    };

    const pump = () => {
      while (inflight < MAX_INFLIGHT && queue.length) {
        const i = queue.shift();
        if (i < 0 || i >= images.length) continue;
        if (images[i]?.complete && images[i].naturalWidth) continue;
        if (loading.has(i)) continue;
        loading.add(i);
        inflight += 1;
        const token = generation;
        const done = () => {
          if (token !== generation) return;
          loading.delete(i);
          inflight = Math.max(0, inflight - 1);
          if (current < 0) current = 0;
          if (isMobileHero()) {
            lastPaintedPosition = -1;
            kick();
          } else if (i === current || Math.abs(i - current) <= 1) {
            paint(current, lastMobileZoom, lastMobileBlend, lastFrameMix);
          }
          pump();
        };
        const loadOriginal = () => {
          if (token !== generation) return;
          const img = images[i] || new Image();
          img.decoding = "async";
          images[i] = img;
          if (img.complete && img.naturalWidth) { done(); return; }
          img.onload = done;
          img.onerror = done;
          if (!img.src) img.src = frameUrl(i);
        };
        if (isMobileHero() && i >= MOBILE_GATE_START && canvas) {
          loadAtlasFrame(i).then(frame => {
            if (token !== generation) return;
            images[i] = frame;
            done();
          }).catch(loadOriginal);
        } else loadOriginal();
      }
    };

    const enqueue = (i, urgent) => {
      const lastIndex = isMobileHero() ? FRAME_COUNT : FRAME_COUNT - 1;
      if (i < 0 || i > lastIndex) return;
      if (isMobileHero() && i > 0 && i < MOBILE_GATE_START) return;
      if (images[i]?.complete && images[i].naturalWidth) return;
      if (loading.has(i)) return;
      if (queue.includes(i)) {
        if (urgent) {
          const at = queue.indexOf(i);
          if (at > 0) {
            queue.splice(at, 1);
            queue.unshift(i);
          }
        }
        return;
      }
      if (urgent) queue.unshift(i);
      else queue.push(i);
      pump();
    };

    const ensureAround = (index, target = index) => {
      if (isMobileHero()) {
        const direction = target < latestTargetIndex ? -1 : 1;
        if (index !== current || target !== latestTargetIndex) queue.length = 0;
        latestTargetIndex = target;
        // The HTML portrait is the critical image. Don't compete with it at rest.
        if (index === 0 && target === 0) {
          if (!frameEl || (frameEl.complete && !frameEl.naturalWidth)) enqueue(0, true);
          return;
        }
        if (!readyHighFrame(index)) enqueue(index, true);
        const pivot = index === 0 ? MOBILE_GATE_START : index;
        if (!reduceMotion) {
          if (!readyHighFrame(pivot)) enqueue(pivot, true);
          if (!readyHighFrame(pivot + 1)) enqueue(pivot + 1, true);
          // Prioritize whole atlas groups, not several redundant cells in a group.
          const group = Math.floor((pivot-MOBILE_GATE_START)/MOBILE_ATLAS_SIZE);
          const ahead = MOBILE_GATE_START + (group + direction)*MOBILE_ATLAS_SIZE;
          const behind = MOBILE_GATE_START + (group - direction)*MOBILE_ATLAS_SIZE;
          if (!readyHighFrame(ahead)) enqueue(ahead, false);
          if (!readyHighFrame(behind)) enqueue(behind, false);
        }
        for (let i = 1; i < images.length; i++) {
          if (Math.abs(i - pivot) > 10 && Math.abs(i - target) > 2 && !loading.has(i)) images[i] = undefined;
        }
        return;
      }
      enqueue(index, true);
      for (let d = 1; d <= LOOKAHEAD; d++) {
        if (index + d < images.length) enqueue(index + d, d <= 3);
        if (index - d >= 0) enqueue(index - d, d <= 3);
      }
    };

    // First paint ASAP from the already-in-HTML poster, then progressive frames
    if (frameEl) {
      const bindPoster = () => {
        if (isMobileHero() && frameEl.naturalWidth) {
          images[0] = frameEl;
          if (current <= 0) { current = 0; paint(0); }
          else paint(current, lastMobileZoom, lastMobileBlend, lastFrameMix);
          return;
        }
        const poster = new Image();
        poster.src = frameEl.currentSrc || frameEl.src;
        images[0] = poster;
        current = 0;
        paint(0);
      };
      if (frameEl.complete && frameEl.naturalWidth) bindPoster();
      else frameEl.addEventListener("load", bindPoster, { once: true });
    }
    if (!isMobileHero() || !frameEl) enqueue(0, true);

    const progressFromScroll = () => {
      const viewportHeight = isMobileHero() ? (pin?.clientHeight || window.innerHeight) : window.innerHeight;
      const travel = Math.max(1, scrollRoot.offsetHeight - viewportHeight);
      return clamp01(-scrollRoot.getBoundingClientRect().top / travel);
    };

    const syncChrome = (p) => {
      if (progressBar) progressBar.style.width = `${(p * 100).toFixed(2)}%`;
      if (copyPanel) {
        const fade = clamp01((p - 0.85) / 0.15);
        copyPanel.style.opacity = String(1 - fade * 0.5);
        copyPanel.style.transform = `translate3d(0, ${(-10 * fade).toFixed(1)}px, 0)`;
      }
    };

    const mobileFramePosition = p => MOBILE_GATE_START + clamp01((p - MOBILE_POSTER_HOLD) / (1 - MOBILE_POSTER_HOLD)) * (FRAME_COUNT - MOBILE_GATE_START);
    const tick = (ts = 0) => {
      raf = 0;
      const target = progressFromScroll();
      const mobile = isMobileHero();
      // Browser touch momentum supplies easing; fractional frame blending supplies
      // visual continuity. Never add a second lag between scroll and the picture.
      const p = target;
      syncChrome(target);
      let index;
      let mobileZoom = 1;
      let mobileBlend = 1;
      if (reduceMotion) {
        index = mobile ? FRAME_COUNT : FRAME_COUNT - 1;
      } else if (mobile) {
        // Hold the original portrait through the static approach, then join
        // the moving sequence at the first opening of the outer gate.
        let frameMix = 0;
        if (p <= MOBILE_POSTER_HOLD) {
          index = 0;
          mobileZoom = 1 + 0.02 * clamp01(p / MOBILE_POSTER_HOLD);
          mobileBlend = 0;
        } else {
          const framePosition = mobileFramePosition(p); // gate opens through frame 121
          index = Math.floor(framePosition);
          frameMix = framePosition - index;
          mobileZoom = 1.02;
          mobileBlend = clamp01((p - MOBILE_POSTER_HOLD) / 0.024);
          // The mobile queue prioritizes the requested frame before neighbors.
        }
        lastMobileZoom = mobileZoom;
        lastMobileBlend = mobileBlend;
        lastFrameMix = frameMix;
      } else {
        index = Math.round(p * (FRAME_COUNT - 1));
      }
      if (mobile && reduceMotion) { lastMobileBlend = 1; lastFrameMix = 0; }
      const targetIndex = mobile && !reduceMotion ? (target <= MOBILE_POSTER_HOLD ? 0 : Math.floor(mobileFramePosition(target))) : index;
      ensureAround(index, targetIndex);
      if (index !== current) current = index;
      if (!mobile || lastPaintedPosition !== p) {
        paint(index, mobileZoom, mobileBlend, lastFrameMix);
        if (mobile) lastPaintedPosition = p;
      }
      // New animation frames are requested only for actual scroll or asset arrival.
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const loadPreview = () => {
      if (!isMobileHero() || !canvas || reduceMotion || previewImage || previewPending) return;
      previewPending = true;
      const image = new Image();
      image.decoding = "async";
      image.fetchPriority = "low";
      image.onload = () => {
        previewPending = false;
        if (image.naturalWidth !== PREVIEW_WIDTH*PREVIEW_COLS || image.naturalHeight !== PREVIEW_HEIGHT*7) return;
        previewImage = image;
        if (!isMobileHero()) return;
        lastPaintedPosition = -1;
        kick();
        if (current === 0 && latestTargetIndex === 0) enqueue(MOBILE_GATE_START, false);
      };
      image.onerror = () => {
        previewPending = false;
        if (isMobileHero() && current === 0 && latestTargetIndex === 0 && !document.hidden) enqueue(MOBILE_GATE_START, false);
      };
      image.src = PREVIEW_URL;
    };

    // A cross-breakpoint resize must not reuse differently indexed source images.
    mobileLayout.addEventListener("change", () => {
      generation++;
      queue.length = 0; loading.clear(); images.fill(undefined); inflight = 0;
      atlasCache.clear(); mobileDisplay = null; lastMobileTick = 0; lastPaintedPosition = -1; latestTargetIndex = -1;
      current = -1; lastMobileZoom = 1; lastMobileBlend = 1; lastFrameMix = 0;
      if (canvas) canvas.style.visibility = "hidden";
      if (frameEl) frameEl.hidden = false;
      setScrollHeight(); enqueue(0, true); loadPreview(); kick();
    });
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("touchmove", kick, { passive: true });
    window.addEventListener(
      "resize",
      () => {
        setScrollHeight();
        kick();
      },
      { passive: true }
    );

    // Warm a few early frames after first paint without saturating the network
    const warm = () => {
      if (isMobileHero()) {
        // Preview comes first; if it is unavailable, the original high-res
        // gate frame is still warmed as a fallback.
        if (!reduceMotion && current === 0 && latestTargetIndex === 0 && !document.hidden && !previewPending) enqueue(MOBILE_GATE_START, false);
      } else for (let i = 1; i <= 12; i++) enqueue(i, false);
    };
    const scheduleWarm = () => {
      if ("requestIdleCallback" in window) {
        requestIdleCallback(warm, { timeout: 1200 });
      } else {
        setTimeout(warm, 400);
      }
    };
    if (isMobileHero() && frameEl && !frameEl.complete) {
      frameEl.addEventListener("load", scheduleWarm, { once: true });
    } else scheduleWarm();

    loadPreview();
    kick();
  }

  /* Marquee pause is handled inside the specialty rAF loop above */

  /* —— 3D tilt (fine pointer) + tap pop (touch) —— */
  if (!reduceMotion) {
    document.querySelectorAll(".tilt-3d").forEach((el) => {
      if (el.closest(".hero-pin")) return;
      if (mobileLayout.matches && el.closest("#home, #experience")) return;
      const strength = Number(el.dataset.tiltStrength || 8);
      const max = Math.min(Math.max(strength, 4), 18);
      const pop = el.classList.contains("spec-item") ? 28 : 12;
      const reset = () => {
        el.classList.remove("is-tilting", "is-active");
        el.style.transform = "";
      };

      if (finePointer) {
        el.addEventListener("pointerenter", () => el.classList.add("is-tilting"));
        el.addEventListener("pointerleave", reset);
        el.addEventListener("pointermove", (event) => {
          const rect = el.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width;
          const y = (event.clientY - rect.top) / rect.height;
          el.style.transform =
            `perspective(900px) rotateX(${((0.5 - y) * max * 2).toFixed(2)}deg) rotateY(${(((x - 0.5) * max * 2)).toFixed(2)}deg) translateZ(${pop}px)`;
        });
      } else {
        // Mobile/touch: press pop + sheen without requiring hover
        el.addEventListener("pointerdown", () => {
          el.classList.add("is-active", "is-tilting");
          el.style.transform =
            `perspective(900px) rotateX(6deg) rotateY(-5deg) translateZ(${Math.min(pop, 18)}px) scale(1.03)`;
        });
        el.addEventListener("pointerup", reset);
        el.addEventListener("pointercancel", reset);
        el.addEventListener("pointerleave", reset);
      }
    });
  }

})();
