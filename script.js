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
    const MOBILE_JPEG_FRAME = "assets/hero-frames/f-001-mobile.jpg";
    let posterFallback = false;
    const MOBILE_GATE_START = 25; // First visible movement of the outer gate
    const MOBILE_POSTER_HOLD = 0.085;
    const MOBILE_ATLAS_SIZE = 8;
    const MOBILE_ATLAS_WIDTH = 900, MOBILE_ATLAS_HEIGHT = 676;
    // Narrow phones get higher-resolution frames cropped from the original JPGs.
    // The virtual source rectangle preserves exactly the original mobile camera crop.
    const SHARP_WIDTH = 704, SHARP_HEIGHT = 960;
    const SOURCE_WIDTH = 1600, SOURCE_HEIGHT = 1202;
    const CROP_X = 360, CROP_WIDTH = 880;
    const usePortraitAtlas = () => (pin?.clientWidth || window.innerWidth) / (pin?.clientHeight || window.innerHeight) <= 0.69;
    const PREVIEW_URL = "assets/hero-mobile-atlas/scroll-preview.webp";
    const SHARP_PREVIEW_URL = "assets/hero-mobile-atlas/scroll-preview-sharp.webp";
    const PREVIEW_WIDTH = 320, PREVIEW_HEIGHT = 240, PREVIEW_STEP = 2, PREVIEW_COLS = 8;
    const SP_WIDTH = 440, SP_HEIGHT = 600, SP_STEP = 3, SP_COLS = 6;
    const previews = { wide:null, portrait:null };
    const previewPending = { wide:false, portrait:false };
    const atlasCache = new Map();
    const atlasFailed = new Set();
    const makeAtlasFrame = (index, image, portrait) => {
      const cell = (index-MOBILE_GATE_START) % MOBILE_ATLAS_SIZE;
      const w = portrait ? SHARP_WIDTH : MOBILE_ATLAS_WIDTH;
      const h = portrait ? SHARP_HEIGHT : MOBILE_ATLAS_HEIGHT;
      return { complete:true, naturalWidth:portrait?SOURCE_WIDTH:w, naturalHeight:portrait?SOURCE_HEIGHT:h,
        src:frameUrl(index), atlas:image, portrait, sourceWidth:w, sourceHeight:h,
        sx:(cell%4)*w, sy:Math.floor(cell/4)*h };
    };
    const loadAtlasFrame = (index, portrait = usePortraitAtlas()) => {
      const group = Math.floor((index-MOBILE_GATE_START)/MOBILE_ATLAS_SIZE);
      const key = (portrait ? "p" : "a") + group;
      if (atlasFailed.has(key)) {
        return portrait ? loadAtlasFrame(index,false) : Promise.reject(new Error("Atlas unavailable"));
      }
      let entry = atlasCache.get(key);
      if (!entry) {
        const image = new Image();
        image.decoding = "async";
        if (current === 0 && latestTargetIndex === 0) image.fetchPriority = "low";
        entry = { pending:true };
        entry.promise = new Promise((resolve,reject) => {
          image.onload = async () => {
            const w = portrait ? SHARP_WIDTH : MOBILE_ATLAS_WIDTH;
            const h = portrait ? SHARP_HEIGHT : MOBILE_ATLAS_HEIGHT;
            try {
              if (image.naturalWidth < 4*w || image.naturalHeight < 2*h) throw new Error("Invalid atlas");
              if (typeof image.decode === "function") await image.decode();
              entry.pending = false; entry.image=image; resolve(image);
            } catch (error) {
              entry.pending = false; atlasFailed.add(key); atlasCache.delete(key); reject(error);
            }
          };
          image.onerror = () => { entry.pending=false; atlasFailed.add(key); atlasCache.delete(key); reject(new Error("Atlas unavailable")); };
          image.src = `assets/hero-mobile-atlas/${portrait?"p":"a"}-${String(group).padStart(2,"0")}.webp`;
        });
      }
      atlasCache.delete(key); atlasCache.set(key,entry);
      for (const [k,v] of atlasCache) {
        if (atlasCache.size <= 3) break;
        if (k !== key && !v.pending) atlasCache.delete(k);
      }
      return entry.promise.then(image => makeAtlasFrame(index,image,portrait)).catch(error => {
        if (portrait) return loadAtlasFrame(index,false);
        throw error;
      });
    };
    const isMobileHero = () =>
      window.matchMedia("(max-width: 899px)").matches;
    const frameUrl = (i) => {
      if (isMobileHero()) {
        if (i === 0) return posterFallback ? MOBILE_JPEG_FRAME : MOBILE_FIRST_FRAME;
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
    let motionLayer = null, motionSlots = [], motionActive = -1;
    let motionPending = null, motionSwapId = 0;
    let motionIsSharp = false;
    const preparedFrames = new Map();
    const extractQueue = [];
    let extracting = false, scratch = null;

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
      const fit = () => {
        // Safari mobile uses a clipped HTML image instead of an opaque canvas.
        if (isMobileHero()) {
          canvas.style.visibility = "hidden";
          if (canvas.width !== 1 || canvas.height !== 1) { canvas.width = 1; canvas.height = 1; }
          if (frameEl) frameEl.hidden = false;
          lastPaintedPosition = -1;
          return;
        }
        if (!ctx) ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = pin?.clientWidth || window.innerWidth;
        const h = pin?.clientHeight || window.innerHeight;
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
      if (img.atlas && img.portrait) {
        // Draw the native portrait crop at its exact position in the virtual original.
        ctx.drawImage(img.atlas, img.sx, img.sy, img.sourceWidth, img.sourceHeight,
          dx + dw*CROP_X/SOURCE_WIDTH, dy, dw*CROP_WIDTH/SOURCE_WIDTH, dh);
      } else if (img.atlas) ctx.drawImage(img.atlas, img.sx, img.sy, img.sourceWidth || img.naturalWidth, img.sourceHeight || img.naturalHeight, dx, dy, dw, dh);
      else ctx.drawImage(img, dx, dy, dw, dh);
      ctx.globalAlpha = 1;
      if (isMobileHero() || canvas.style.visibility === "hidden") canvas.style.visibility = "visible";
    };

    // Never paint a sprite sheet on the mobile screen. Transfer the compressed
    // sheets as before, extract a single native-resolution cell into a PNG,
    // decode it, and display only that independently rasterized HTML image.
    const stillKey = frame => (frame.atlas?.src || frame.src) + ":" + (frame.sx || 0) + ":" + (frame.sy || 0);
    const frameNumber = frame => Number((frame.src || "").match(/\/f-(\d{3})\.jpg(?:[?#]|$)/)?.[1] || 0);
    const decodeStill = async (url, original, portrait, blobUrl = "") => {
      const image = new Image();
      image.decoding = "async";
      await new Promise((resolve,reject) => {
        image.onload = resolve; image.onerror = reject; image.src = url;
      });
      if (typeof image.decode === "function") await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("Empty frame");
      return { complete:true, image, blobUrl, portrait,
        src:original.src, naturalWidth:portrait?SOURCE_WIDTH:(blobUrl?original.naturalWidth:image.naturalWidth),
        naturalHeight:portrait?SOURCE_HEIGHT:(blobUrl?original.naturalHeight:image.naturalHeight) };
    };
    const cleanupPrepared = () => {
      const visible = new Set(motionSlots.map(slot => slot.frame?.image));
      for (const [key,entry] of preparedFrames) {
        if (preparedFrames.size <= 12) break;
        if (entry.pending || visible.has(entry.value?.image)) continue;
        if (entry.value?.blobUrl) URL.revokeObjectURL(entry.value.blobUrl);
        preparedFrames.delete(key);
      }
    };
    const pumpExtract = () => {
      if (extracting || !extractQueue.length) return;
      const entry = extractQueue.shift();
      if (entry.token !== generation || !isMobileHero()) { pumpExtract(); return; }
      extracting = true;
      // Yield before crop/encoding so touch scroll remains responsive.
      setTimeout(async () => {
        const f = entry.frame;
        let made = null, url = "";
        try {
          if (!scratch) scratch = document.createElement("canvas");
          const sw = f.sourceWidth, sh = f.sourceHeight;
          scratch.width = sw; scratch.height = sh;
          const context = scratch.getContext("2d", {alpha:true,willReadFrequently:true});
          if (!context) throw new Error("Crop context unavailable");
          context.imageSmoothingEnabled = false;
          context.drawImage(f.atlas,f.sx,f.sy,sw,sh,0,0,sw,sh);
          for (const [x,y] of [[1,1],[sw>>1,sh>>1],[sw-2,sh-2]]) {
            if (context.getImageData(x,y,1,1).data[3] < 250) throw new Error("Incomplete crop");
          }
          const blob = await new Promise((resolve,reject) => {
            const timer=setTimeout(()=>reject(new Error("Crop timed out")),1500);
            scratch.toBlob(value => { clearTimeout(timer); value ? resolve(value) : reject(new Error("Empty crop")); }, "image/png");
          });
          url = URL.createObjectURL(blob);
          made = await decodeStill(url,f,f.portrait,url);
        } catch {
          if (url) URL.revokeObjectURL(url);
          // Safari may refuse a canvas allocation under memory pressure.
          // In that case the already-existing original JPEG is a native fallback.
          if (entry.token === generation && isMobileHero()) {
            try { made = await decodeStill(f.src,f,false); } catch {}
          }
        }
        if (scratch) { scratch.width = 1; scratch.height = 1; }
        extracting = false;
        entry.pending = false;
        if (entry.token === generation && isMobileHero()) {
          entry.value = made;
          if (!made) entry.failedUntil = Date.now()+1800;
          cleanupPrepared();
          lastPaintedPosition = -1; kick();
        } else if (made?.blobUrl) URL.revokeObjectURL(made.blobUrl);
        pumpExtract();
      },0);
    };
    const prepareStill = (frame,urgent = false) => {
      if (!frame) return null;
      if (!frame.atlas) return { complete:true, image:frame, src:frame.src, portrait:false, naturalWidth:frame.naturalWidth, naturalHeight:frame.naturalHeight };
      const key = stillKey(frame);
      let entry = preparedFrames.get(key);
      if (entry?.failedUntil && Date.now() >= entry.failedUntil) { preparedFrames.delete(key); entry=null; }
      if (!entry) {
        entry = {key,frame,pending:true,value:null,token:generation};
        preparedFrames.set(key,entry);
        if (urgent) extractQueue.unshift(entry); else extractQueue.push(entry);
        pumpExtract();
      } else {
        preparedFrames.delete(key); preparedFrames.set(key,entry);
        if (urgent) {
          const at = extractQueue.indexOf(entry);
          if (at > 0) { extractQueue.splice(at,1); extractQueue.unshift(entry); }
        }
      }
      return entry.value;
    };
    const trimExtractQueue = pivot => {
      for (let i=extractQueue.length-1;i>=0;i--) {
        const entry=extractQueue[i];
        if (Math.abs(frameNumber(entry.frame)-pivot)>5) {
          extractQueue.splice(i,1); preparedFrames.delete(entry.key);
        }
      }
    };
    const drawMobile = frame => {
      const image = frame?.image;
      if (!image?.complete || !image.naturalWidth || !image.naturalHeight) return false;
      const parent = canvas?.parentElement || frameEl?.closest(".hero-media");
      const cw = parent?.clientWidth || pin?.clientWidth || 0;
      const ch = parent?.clientHeight || pin?.clientHeight || 0;
      if (!parent || !cw || !ch || image === frameEl) return false;
      const ir = frame.naturalWidth / frame.naturalHeight;
      let dw = Math.max(cw, ch*ir), dh = dw/ir;
      let dx = (cw-dw)/2;
      const number = frameNumber(frame);
      if (number >= MOBILE_GATE_START && number <= 52) {
        const t = clamp01((number-45)/7), release = t*t*(3-2*t);
        const cropScale = Math.max(1, cw/(dw*(0.37+0.63*release)));
        dw *= cropScale; dh *= cropScale;
        dx = Math.max(cw-dw, Math.min((cw-dw)/2, -dw*0.34*(1-release)));
      }
      let dy = (ch-dh)/2;
      if (frame.portrait) { dx += dw*CROP_X/SOURCE_WIDTH; dw *= CROP_WIDTH/SOURCE_WIDTH; }
      const fit = Math.max(1,(cw+2)/dw,(ch+2)/dh);
      dx -= dw*(fit-1)/2; dy -= dh*(fit-1)/2;
      dw *= fit; dh *= fit;
      dx = Math.max(cw+1-dw,Math.min(-1,dx));
      dy = Math.max(ch+1-dh,Math.min(-1,dy));
      if (!motionLayer) {
        motionLayer = document.createElement("div");
        motionLayer.className = "hero-mobile-motion";
        motionLayer.setAttribute("aria-hidden","true");
        motionSlots = [0,1].map(() => {
          const element = document.createElement("div");
          element.className = "hero-mobile-motion-surface";
          motionLayer.appendChild(element);
          return { element, frame:null };
        });
        parent.insertBefore(motionLayer, parent.querySelector(".hero-veil"));
      }
      const configure = slot => {
        Object.assign(image.style,{position:"absolute",display:"block",maxWidth:"none",maxHeight:"none",
          left:dx+"px",top:dy+"px",width:dw+"px",height:dh+"px",objectFit:"fill"});
        if (slot.frame?.image !== image) { slot.element.replaceChildren(image); slot.frame=frame; }
      };
      if (motionActive >= 0 && motionSlots[motionActive].frame?.image === image) {
        motionSwapId++; motionPending=null;
        configure(motionSlots[motionActive]); motionIsSharp=true; return true;
      }
      const slotIndex = motionActive === 0 ? 1 : 0;
      const slot = motionSlots[slotIndex];
      configure(slot);
      slot.element.style.visibility = "visible";
      slot.element.style.zIndex = "0";
      if (motionPending?.image === image) return true;
      const token = ++motionSwapId;
      motionPending = { image, slotIndex };
      requestAnimationFrame(() => {
        if (token !== motionSwapId || !isMobileHero() || !motionPending || current <= 0) return;
        const previous = motionActive;
        slot.element.style.zIndex = "1";
        if (previous >= 0) motionSlots[previous].element.style.zIndex = "0";
        motionActive=slotIndex; motionIsSharp=true; motionPending=null;
        motionLayer.style.visibility = "visible"; motionLayer.style.opacity = "1";
        // Once the first standalone image is actually presented, the poster
        // is removed from the painting stack, never allowed to bleed through.
        requestAnimationFrame(() => {
          if (current > 0 && motionActive >= 0 && isMobileHero() && frameEl) frameEl.style.visibility="hidden";
        });
        cleanupPrepared();
      });
      return true;
    };

    const usableImage = index => {
      const img = images[index];
      return img?.complete && img.naturalWidth && (!isMobileHero() || ((index === 0 || img.atlas || img._nakhlDecoded) && (!img.portrait || usePortraitAtlas()))) ? img : null;
    };
    const readyHighFrame = index => {
      const loaded = usableImage(index);
      if (loaded) return loaded;
      if (index < MOBILE_GATE_START || index > FRAME_COUNT) return null;
      const group = Math.floor((index-MOBILE_GATE_START)/MOBILE_ATLAS_SIZE);
      const portrait = usePortraitAtlas();
      let entry = portrait ? atlasCache.get("p"+group) : null;
      if (entry?.image) return makeAtlasFrame(index,entry.image,true);
      entry = atlasCache.get("a"+group);
      return entry?.image ? makeAtlasFrame(index,entry.image,false) : null;
    };
    const previewFrameAt = index => {
      const portrait = usePortraitAtlas() && !!previews.portrait;
      const image = portrait ? previews.portrait : previews.wide;
      if (!image) return null;
      const step = portrait ? SP_STEP : PREVIEW_STEP;
      const cols = portrait ? SP_COLS : PREVIEW_COLS;
      const w = portrait ? SP_WIDTH : PREVIEW_WIDTH;
      const h = portrait ? SP_HEIGHT : PREVIEW_HEIGHT;
      const sample = Math.round(Math.max(0, Math.min((FRAME_COUNT-MOBILE_GATE_START)/step, (index-MOBILE_GATE_START)/step)));
      const sourceIndex = Math.min(FRAME_COUNT, MOBILE_GATE_START + sample*step);
      return { complete:true, naturalWidth:portrait?SOURCE_WIDTH:w, naturalHeight:portrait?SOURCE_HEIGHT:h,
        src:frameUrl(sourceIndex), atlas:image, portrait, sourceWidth:w, sourceHeight:h,
        sx:(sample%cols)*w, sy:Math.floor(sample/cols)*h };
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
      if (isMobileHero()) {
        if (canvas) canvas.style.visibility = "hidden";
        if (frameEl) frameEl.hidden = false;
        if (index === 0) {
          motionSwapId++; motionPending=null; motionActive=-1;
          if (frameEl) { frameEl.style.visibility=""; frameEl.style.transform=""; }
          if (motionLayer) { motionLayer.style.visibility="hidden"; motionLayer.style.opacity="0"; }
          for (const slot of motionSlots) slot.element.style.visibility="hidden";
          motionIsSharp=false;
          trimExtractQueue(MOBILE_GATE_START);
          for (let i=MOBILE_GATE_START;i<MOBILE_GATE_START+3;i++) prepareStill(readyHighFrame(i));
          return;
        }
        trimExtractQueue(index);
        let frame=prepareStill(readyHighFrame(index),true);
        // Pre-extract nearby frames in the direction of the scroll, without
        // ever presenting the atlas or lowering the moving image resolution.
        const direction = index < (mobileDisplay ?? index) ? -1 : 1;
        for (const d of [direction,2*direction,3*direction,-direction]) prepareStill(readyHighFrame(index+d));
        if (!frame) {
          for (const d of [1,-1,2,-2]) {
            const nearby=readyHighFrame(index+d);
            if (nearby?.atlas) frame=preparedFrames.get(stillKey(nearby))?.value || null;
            else if (nearby) frame=prepareStill(nearby);
            if (frame) break;
          }
        }
        if (frame && drawMobile(frame)) mobileDisplay=index;
        // Keep the last complete frame during any network/decoding delay.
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
        if (usableImage(i)) continue;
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
          const img = isMobileHero() ? (usableImage(i) || new Image()) : (images[i] || new Image());
          img.decoding = "async";
          images[i] = img;
          const loaded = async () => {
            if (isMobileHero() && i > 0) {
              try { if (typeof img.decode === "function") await img.decode(); }
              catch { done(); return; }
              img._nakhlDecoded = true;
            }
            done();
          };
          if (img.complete && img.naturalWidth) { loaded(); return; }
          img.onload = loaded;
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
      if (usableImage(i)) return;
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
          if (!frameEl) enqueue(0, true);
          if (!reduceMotion && progressFromScroll() > 0) {
            if (!readyHighFrame(MOBILE_GATE_START)) enqueue(MOBILE_GATE_START,true);
            if (!readyHighFrame(MOBILE_GATE_START+MOBILE_ATLAS_SIZE)) enqueue(MOBILE_GATE_START+MOBILE_ATLAS_SIZE,false);
          }
          return;
        }
        if (!readyHighFrame(index)) enqueue(index, true);
        const pivot = index === 0 ? MOBILE_GATE_START : index;
        if (!reduceMotion) {
          if (!readyHighFrame(pivot)) enqueue(pivot, true);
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
      const recoverPoster = () => {
        if (!isMobileHero() || posterFallback) return;
        posterFallback = true;
        const webp = frameEl.closest("picture")?.querySelector('source[type="image/webp"]');
        if (webp) { webp.removeAttribute("type"); webp.srcset = MOBILE_JPEG_FRAME; }
        else frameEl.src = MOBILE_JPEG_FRAME;
      };
      frameEl.addEventListener("error", recoverPoster);
      if (frameEl.complete && frameEl.naturalWidth) bindPoster();
      else {
        frameEl.addEventListener("load", bindPoster, { once: true });
        if (frameEl.complete && !frameEl.naturalWidth) recoverPoster();
      }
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
          index = Math.round(framePosition);
          frameMix = 0;
          mobileZoom = 1.02;
          mobileBlend = 1;
          // The mobile queue prioritizes the requested frame before neighbors.
        }
        lastMobileZoom = mobileZoom;
        lastMobileBlend = mobileBlend;
        lastFrameMix = frameMix;
      } else {
        index = Math.round(p * (FRAME_COUNT - 1));
      }
      if (mobile && reduceMotion) { lastMobileBlend = 1; lastFrameMix = 0; }
      const targetIndex = mobile && !reduceMotion ? (target <= MOBILE_POSTER_HOLD ? 0 : Math.round(mobileFramePosition(target))) : index;
      ensureAround(index, targetIndex);
      // The poster and first high-resolution atlas have priority. The optional
      // existing preview is requested only when motion needs it and no sharp
      // image is available, never during the initial page load.
      // Do not download or display a lower-resolution preview sheet.
      if (index !== current) current = index;
      const paintKey = index;
      if (!mobile || lastPaintedPosition !== paintKey) {
        paint(index, mobileZoom, mobileBlend, lastFrameMix);
        if (mobile) lastPaintedPosition = paintKey;
      }
      // New animation frames are requested only for actual scroll or asset arrival.
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const loadPreview = () => {
      if (!isMobileHero() || !canvas || reduceMotion) return;
      const portrait = usePortraitAtlas();
      const key = portrait ? "portrait" : "wide";
      if (previews[key] || previewPending[key]) return;
      previewPending[key] = true;
      const image = new Image();
      image.decoding = "async";
      image.fetchPriority = "low";
      image.onload = async () => {
        try { if (typeof image.decode === "function") await image.decode(); }
        catch { previewPending[key] = false; return; }
        previewPending[key] = false;
        const w = portrait ? SP_WIDTH*SP_COLS : PREVIEW_WIDTH*PREVIEW_COLS;
        const h = portrait ? SP_HEIGHT*6 : PREVIEW_HEIGHT*7;
        if (image.naturalWidth !== w || image.naturalHeight !== h) return;
        previews[key] = image;
        if (!isMobileHero()) return;
        lastPaintedPosition = -1; kick();
        if (current === 0 && latestTargetIndex === 0 && !readyHighFrame(MOBILE_GATE_START)) enqueue(MOBILE_GATE_START,false);
      };
      image.onerror = () => {
        previewPending[key]=false;
        if (isMobileHero() && current === 0 && !document.hidden) enqueue(MOBILE_GATE_START,false);
      };
      image.src = portrait ? SHARP_PREVIEW_URL : PREVIEW_URL;
    };

    // A cross-breakpoint resize must not reuse differently indexed source images.
    mobileLayout.addEventListener("change", () => {
      generation++;
      queue.length = 0; loading.clear(); images.fill(undefined); inflight = 0;
      atlasCache.clear(); mobileDisplay = null; lastMobileTick = 0; lastPaintedPosition = -1; latestTargetIndex = -1;
      current = -1; lastMobileZoom = 1; lastMobileBlend = 1; lastFrameMix = 0;
      if (canvas) canvas.style.visibility = "hidden";
      if (motionLayer) motionLayer.remove();
      motionSwapId++; motionPending = null; motionActive = -1;
      motionLayer = null; motionSlots = []; motionIsSharp = false;
      extractQueue.length=0;
      for (const entry of preparedFrames.values()) if (entry.value?.blobUrl) URL.revokeObjectURL(entry.value.blobUrl);
      preparedFrames.clear();
      if (frameEl) { frameEl.hidden = false; frameEl.style.transform = ""; frameEl.style.visibility = ""; }
      setScrollHeight(); enqueue(0, true); kick();
    });
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("touchmove", kick, { passive: true });
    window.addEventListener(
      "resize",
      () => {
        setScrollHeight();
        if (isMobileHero()) { lastPaintedPosition = -1; }
        kick();
      },
      { passive: true }
    );

    // Warm a few early frames after first paint without saturating the network
    const warm = () => {
      if (isMobileHero()) {
        // Warm the first sharp gate group after the poster is ready.
        if (!reduceMotion && current === 0 && latestTargetIndex === 0 && !document.hidden && !readyHighFrame(MOBILE_GATE_START)) enqueue(MOBILE_GATE_START, false);
      } else for (let i = 1; i <= 12; i++) enqueue(i, false);
    };
    const scheduleWarm = () => {
      if ("requestIdleCallback" in window) {
        requestIdleCallback(warm, { timeout: 1200 });
      } else {
        setTimeout(warm, isMobileHero() ? 750 : 400);
      }
    };
    if (isMobileHero() && frameEl && !frameEl.complete) {
      frameEl.addEventListener("load", scheduleWarm, { once: true });
    } else scheduleWarm();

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
