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
    const packedGroups = new Map(), packFailures = new Map();
    const retiredUrls = new Set();
    const groupOf = index => Math.floor((index-MOBILE_GATE_START)/MOBILE_ATLAS_SIZE);
    const getPackedGroup = (group, priority = "auto") => {
      if (group < 0 || group > groupOf(FRAME_COUNT)) return Promise.reject(new Error("Invalid group"));
      if ((packFailures.get(group)||0)>Date.now()) return Promise.reject(new Error("Group cooling down"));
      let entry=packedGroups.get(group);
      if (entry) {
        packedGroups.delete(group); packedGroups.set(group,entry);
        return entry.promise;
      }
      entry={pending:true,data:null};
      entry.promise=fetch(`assets/hero-mobile-frames/p-${String(group).padStart(2,"0")}.bin`,{cache:"force-cache",priority})
        .then(response => {if(!response.ok)throw Error("Frame pack unavailable");return response.arrayBuffer();})
        .then(buffer=>{
          const view=new DataView(buffer);
          if(buffer.byteLength<12 || view.getUint32(0,false)!==0x4e4b4631)throw Error("Invalid frame pack");
          const count=view.getUint32(4,true);
          if(count<1||count>8||buffer.byteLength<8+count*4)throw Error("Invalid frame count");
          let pos=8+count*4;
          const cells=[];
          for(let i=0;i<count;i++){
            const size=view.getUint32(8+i*4,true);
            if(size<12||pos+size>buffer.byteLength)throw Error("Invalid frame length");
            cells.push(new Uint8Array(buffer,pos,size));pos+=size;
          }
          if(pos!==buffer.byteLength)throw Error("Invalid pack length");
          entry.pending=false;entry.data=cells;
          for(const [key,value] of packedGroups){
            if(packedGroups.size<=4)break;
            if(key!==group&&!value.pending)packedGroups.delete(key);
          }
          return cells;
        }).catch(error=>{
          entry.pending=false;
          if(packedGroups.get(group)===entry)packedGroups.delete(group);
          packFailures.set(group,Date.now()+2500);
          throw error;
        });
      packedGroups.set(group,entry);
      return entry.promise;
    };
    const loadPackedFrame = async index => {
      const cells=await getPackedGroup(groupOf(index),"high");
      const cell=cells[(index-MOBILE_GATE_START)%MOBILE_ATLAS_SIZE];
      if(!cell)throw Error("Frame missing");
      const url=URL.createObjectURL(new Blob([cell],{type:"image/webp"}));
      const image=new Image();image.decoding="async";
      try {
        await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});
        if(typeof image.decode==="function")await image.decode();
        if(image.naturalWidth!==SHARP_WIDTH||image.naturalHeight!==SHARP_HEIGHT)throw Error("Invalid frame dimensions");
        return {complete:true,image,blobUrl:url,portrait:true,src:frameUrl(index),naturalWidth:SOURCE_WIDTH,naturalHeight:SOURCE_HEIGHT};
      }catch(error){URL.revokeObjectURL(url);throw error;}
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
    let mobileWarmReady=false, mobileDirection=1, lastMobileRenderedIndex=-1;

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

    // Each native WebP arrives already cropped and encoded. There is no
    // canvas extraction, compression, or image-sheet painting during scroll.
    const frameNumber = frame => Number((frame.src || "").match(/\/f-(\d{3})\.jpg(?:[?#]|$)/)?.[1] || 0);
    const cleanupRetired = () => {
      const inUse=new Set(motionSlots.map(slot=>slot.frame?.blobUrl).filter(Boolean));
      for(const img of images) if(img?.blobUrl)inUse.add(img.blobUrl);
      for(const url of retiredUrls) if(!inUse.has(url)){URL.revokeObjectURL(url);retiredUrls.delete(url);}
    };
    const releaseMobileImage = index => {
      if(images[index]?.blobUrl)retiredUrls.add(images[index].blobUrl);
      images[index]=undefined;
    };
    const asStill = frame => {
      if(!frame)return null;
      if(frame.image)return frame;
      return {complete:true,image:frame,src:frame.src,portrait:false,naturalWidth:frame.naturalWidth,naturalHeight:frame.naturalHeight};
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
        configure(motionSlots[motionActive]);return true;
      }
      // This is already the scroll requestAnimationFrame. Commit a fully
      // decoded native image now, rather than queueing another animation frame.
      const previous=motionActive;
      const slotIndex=previous===0?1:0;
      const slot=motionSlots[slotIndex];
      configure(slot);
      slot.element.style.visibility="visible";
      slot.element.style.zIndex="1";
      if(previous>=0)motionSlots[previous].element.style.zIndex="0";
      motionActive=slotIndex;motionIsSharp=true;
      motionLayer.style.visibility="visible";motionLayer.style.opacity="1";
      if(previous<0)requestAnimationFrame(()=>{
        if(current>0 && motionActive>=0 && isMobileHero() && frameEl)frameEl.style.visibility="hidden";
      });
      cleanupRetired();
      return true;
    };

    const usableImage = index => {
      const img=images[index];
      return img?.complete && img.naturalWidth && (!isMobileHero() ||
        ((index===0 || img.image || img._nakhlDecoded) && (!img.portrait || usePortraitAtlas()))) ? img : null;
    };
    const readyHighFrame = index => index>=MOBILE_GATE_START && index<=FRAME_COUNT ? usableImage(index) : null;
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
        if(canvas)canvas.style.visibility="hidden";
        if(frameEl)frameEl.hidden=false;
        if(index===0){
          motionSwapId++;motionPending=null;motionActive=-1;lastMobileRenderedIndex=-1;
          if(frameEl){frameEl.style.visibility="";frameEl.style.transform="";}
          if(motionLayer){motionLayer.style.visibility="hidden";motionLayer.style.opacity="0";}
          for(const slot of motionSlots)slot.element.style.visibility="hidden";
          motionIsSharp=false;
          return;
        }
        let candidate=index, frame=readyHighFrame(index);
        // Keep the frame nearest the actual scroll offset. A late response
        // must never rewind the visible animation while the finger moves on.
        if(!frame){
          for(let d=1;d<=6&&!frame;d++){
            for(const i of [index-mobileDirection*d,index+mobileDirection*d]){
              const ready=readyHighFrame(i);
              if(ready && (lastMobileRenderedIndex<0 || Math.abs(i-index)<Math.abs(lastMobileRenderedIndex-index))){
                candidate=i;frame=ready;break;
              }
            }
          }
        }
        if(frame && drawMobile(asStill(frame)))lastMobileRenderedIndex=candidate;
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
          if(isMobileHero() && images[i]?.blobUrl)releaseMobileImage(i);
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
        if (isMobileHero() && i >= MOBILE_GATE_START && usePortraitAtlas()) {
          loadPackedFrame(i).then(frame => {
            if(token!==generation || !isMobileHero()){URL.revokeObjectURL(frame.blobUrl);return;}
            images[i]=frame;done();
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
        if(target!==latestTargetIndex && latestTargetIndex>=0)mobileDirection=target<latestTargetIndex?-1:1;
        if(index!==current||target!==latestTargetIndex)queue.length=0;
        latestTargetIndex=target;
        const pivot=index===0?MOBILE_GATE_START:index;
        if(index===0){
          mobileDirection=1;
          if(!frameEl)enqueue(0,true);
          if(reduceMotion || (!mobileWarmReady && progressFromScroll()<=0))return;
        }
        // Fetch the precise pack immediately, even if a fast swipe left
        // earlier decodes in flight. Decode the target before adjacent cells.
        if(usePortraitAtlas()){
          const g=groupOf(pivot);
          getPackedGroup(g,"high").catch(()=>{});
          if(packedGroups.get(g)?.data && (index>0 || progressFromScroll()>0 || (mobileWarmReady && readyHighFrame(MOBILE_GATE_START+7)))){
            const ahead=g+mobileDirection;
            if(ahead>=0 && ahead<=groupOf(FRAME_COUNT))getPackedGroup(ahead,"low").catch(()=>{});
          }
        }
        enqueue(pivot,true);
        if(!reduceMotion){
          const ahead=index===0?(readyHighFrame(MOBILE_GATE_START+7)?10:7):10;
          for(let d=1;d<=ahead;d++)enqueue(pivot+mobileDirection*d,false);
          for(let d=1;d<=3;d++)enqueue(pivot-mobileDirection*d,false);
        }
        for(let i=1;i<images.length;i++){
          if(Math.abs(i-pivot)>15 && !loading.has(i))releaseMobileImage(i);
        }
        cleanupRetired();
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
      // Each paint uses the nearest prepared full-quality frame; no preview or runtime encoding.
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

    // A cross-breakpoint resize must not reuse differently indexed source images.
    mobileLayout.addEventListener("change", () => {
      generation++;
      queue.length = 0; loading.clear();
      for(const image of images)if(image?.blobUrl)URL.revokeObjectURL(image.blobUrl);
      for(const url of retiredUrls)URL.revokeObjectURL(url);
      retiredUrls.clear();images.fill(undefined);inflight=0;
      packedGroups.clear();packFailures.clear();mobileWarmReady=false;mobileDirection=1;lastMobileRenderedIndex=-1;
      mobileDisplay = null; lastMobileTick = 0; lastPaintedPosition = -1; latestTargetIndex = -1;
      current = -1; lastMobileZoom = 1; lastMobileBlend = 1; lastFrameMix = 0;
      if (canvas) canvas.style.visibility = "hidden";
      if (motionLayer) motionLayer.remove();
      motionSwapId++; motionPending = null; motionActive = -1;
      motionLayer = null; motionSlots = []; motionIsSharp = false;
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
        // No competition with the critical poster: warm the opening group
        // only after it has painted, then prepare its neighboring frames.
        if(!reduceMotion && !document.hidden){mobileWarmReady=true;kick();}
      } else for (let i = 1; i <= 12; i++) enqueue(i, false);
    };
    const scheduleWarm = () => {
      if ("requestIdleCallback" in window) {
        requestIdleCallback(warm, { timeout: isMobileHero() ? 350 : 1200 });
      } else {
        setTimeout(warm, isMobileHero() ? 250 : 400);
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
