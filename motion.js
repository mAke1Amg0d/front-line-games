// Keep all essential navigation independent of motion support.
const ease = "cubic-bezier(.18,.84,.24,1)";
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const $ = selector => document.querySelector(selector);
const capable = () => typeof window.Element?.prototype.animate === "function";
const cardAnimations = new WeakMap();

export function animateLayout(cards) {
  if (!capable()) return;
  const before = new Map();
  for (const card of cards) {
    if (!card.hidden) before.set(card, card.getBoundingClientRect());
    cardAnimations.get(card)?.cancel();
  }
  return () => {
    let order = 0;
    for (const card of cards) {
      if (card.hidden) continue;
      const b = card.getBoundingClientRect();
      if (b.top > window.innerHeight || b.bottom < 0 || b.left > window.innerWidth || b.right < 0) continue;
      const a = before.get(card);
      const known = a && a.right > 0 && a.left < window.innerWidth;
      const start = known
        ? {transform: `translate(${a.left-b.left}px,${a.top-b.top}px)`}
        : {transform:"translateY(28px) scale(.955)", opacity:0};
      const animation = card.animate([start, {transform:"none", opacity:1}],
        {duration:450, delay:known ? 0 : order++ * 42, easing:ease, fill:"backwards"});
      cardAnimations.set(card, animation);
    }
  };
}

export function flyCard(dialog, origin, exit = false) {
  if (!capable()) return;
  const rect = dialog.getBoundingClientRect();
  const from = origin?.querySelector(".game-media").getBoundingClientRect();
  let frame = { transform:"translateY(32px) scale(.93)", opacity:0 };
  if (from && from.bottom > 0 && from.top < window.innerHeight) {
    const x = from.left - rect.left;
    const y = from.top - rect.top;
    const scale = from.width / rect.width;
    frame = {
      transform:`translate(${x}px,${y}px) scale(${scale})`,
      clipPath:`inset(0 0 ${Math.max(0, rect.height - from.height/scale)}px 0 round 18px)`,
      opacity:.76,
    };
  }
  const full = { transform:"none", clipPath:"inset(0 0 0px 0 round 22px)", opacity:1 };
  return dialog.animate(exit ? [full,frame] : [frame,full], {
    duration:exit ? 270 : 510, easing:exit ? "cubic-bezier(.5,0,.25,1)" : ease,
  });
}

export function swapArtwork(dialog, image, previous, direction) {
  if (!capable() || !previous) return;
  const stage = image.parentElement;
  stage.querySelector(".outgoing")?.remove();
  const outgoing = image.cloneNode(false);
  outgoing.className = "outgoing";
  stage.append(outgoing);
  const polygon = direction > 0 ? "polygon(0 0, -16% 0, 0 100%, 0 100%)"
    : "polygon(100% 0, 100% 0, 116% 100%, 100% 100%)";
  const full = "polygon(0 0, 100% 0, 100% 100%, 0 100%)";
  const slide = outgoing.animate([{clipPath:full}, {clipPath:polygon}], {duration:430, easing:ease});
  slide.onfinish = slide.oncancel = () => outgoing.remove();
  image.animate([{transform:"scale(1.13)"},{transform:"scale(1)"}], {duration:620, easing:ease});
  dialog.querySelector("[aria-live]").animate([
    {opacity:0,transform:`translateX(${direction*30}px)`},{opacity:1,transform:"none"}
  ], {duration:370,easing:ease});
}

// The skyline, its diagonal seam and the foreground move on a common clock.
function skyline(canMove) {
  const sky = $(".sky");
  const image = $(".midnight img");
  const button = $(".scene-switch");
  let ready = false, pinned = null, target = 0, phase = 0, frame = 0, then = 0;
  const sceneReady = () => {
    if (!image.naturalWidth) return;
    button.hidden = false;
    ready = true;
    approach();
  };
  if (image.complete) sceneReady();
  else image.addEventListener("load", sceneReady, {once:true});

  function paint() {
    sky.style.setProperty("--cut", (112 - phase * 124).toFixed(3) + "%");
    const dark = phase > .64;
    if (dark !== document.body.classList.contains("night")) document.body.classList.toggle("night", dark);
  }
  function tick(now) {
    const dt = Math.min(60, now - then);
    then = now;
    phase += (target - phase) * (1 - Math.exp(-dt / (pinned === null ? 75 : 145)));
    if (Math.abs(target - phase) < .001) phase = target;
    paint();
    frame = phase === target ? 0 : requestAnimationFrame(tick);
  }
  function approach() {
    if (!ready) return;
    const next = target >= .5;
    if (String(next) !== button.getAttribute("aria-pressed")) {
      button.setAttribute("aria-pressed", String(next));
      button.querySelector("b").textContent = next ? "Sunset" : "Night view";
      button.querySelector("use").setAttribute("href", next ? "#sun" : "#moon");
      button.title = next ? "Show sunset" : "Show midnight";
    }
    if (!canMove()) {
      cancelAnimationFrame(frame);
      frame = 0;
      phase = target;
      paint();
    } else if (!frame && phase !== target) {
      then = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  button.addEventListener("click", () => {
    pinned = target >= .5 ? 0 : 1;
    target = pinned;
    approach();
  });
  return visible => {
    const progress = window.scrollY / Math.max(1, Math.min(window.innerHeight, sky.offsetHeight));
    target = pinned ?? (canMove() ? clamp((progress - .035) / .43) : 0);
    if (visible && canMove()) {
      sky.style.setProperty("--drift", Math.round(window.scrollY * .22) + "px");
      sky.style.setProperty("--zoom", 1.018 + .085 * clamp(progress));
    }
    approach();
  };
}

function tiltCards(canMove) {
  for (const card of document.querySelectorAll(".game-media")) {
    let frame, point;
    card.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse" || !canMove()) return;
      point = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const rect = card.getBoundingClientRect();
        const x = clamp((point.clientX - rect.left)/rect.width);
        const y = clamp((point.clientY - rect.top)/rect.height);
        card.style.setProperty("--tilt", `perspective(950px) rotateX(${(0.5-y)*9}deg) rotateY(${(x-.5)*10}deg) scale(.985)`);
        card.style.setProperty("--light", `${x*100}% ${y*100}%`);
      });
    });
    card.addEventListener("pointerleave", () => {
      cancelAnimationFrame(frame);
      frame = null;
      card.removeAttribute("style");
    });
  }
}

function rollStats() {
  for (const number of document.querySelectorAll(".hero-foot dd")) {
    const label = number.textContent;
    number.setAttribute("aria-label", label);
    const digits = document.createElement("span");
    digits.setAttribute("aria-hidden","true");
    digits.className = "digits";
    number.replaceChildren(digits);
    for (const ch of label) {
      if (!/\d/.test(ch)) {
        const unit = document.createElement(ch === "+" ? "em" : "span");
        unit.textContent = ch;
        digits.append(unit);
        continue;
      }
      const frame = document.createElement("span");
      frame.className = "wheel";
      const strip = document.createElement("span");
      strip.textContent = ch;
      strip.dataset.roll = Array.from({length:6},(_,i)=>(Number(ch)+i+4)%10).join("\n");
      frame.append(strip);
      digits.append(frame);
    }
  }
}

export function mountMotion(canMove, scheduleScroll) {
  if (!capable() || !("ResizeObserver" in window)) return;
  const updateScene = skyline(canMove);
  tiltCards(canMove);
  rollStats();
  const play = playground(canMove);
  const skyShow = sparks(canMove);
  const bar = $("header");
  const nav = $(".main-nav");
  let marker = "";
  function onScroll(visible, active) {
    updateScene(visible);
    play.scroll();
    const length = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    bar.style.setProperty("--read", clamp(window.scrollY / length));
    const key = active + ":" + window.innerWidth;
    if (marker === key) return;
    const current = nav.querySelector("a[aria-current]");
    if (current && current.offsetWidth) {
      nav.style.setProperty("--left", (current.offsetLeft + current.offsetWidth*.1) + "px");
      nav.style.setProperty("--width", current.offsetWidth*.8 + "px");
      nav.classList.add("tracked");
      marker = key;
    }
  }
  document.fonts?.ready.then(() => { marker = ""; scheduleScroll(); });
  return {
    onScroll,
    reset() {
      if (!canMove()) {
        for (const animation of document.getAnimations()) {
          if (!animation.animationName && !animation.transitionProperty) animation.cancel();
        }
        skyShow.clear();
      }
      play.reset();
    },
  };
}
// A short-lived particle system for the night sky. No idle render loop.
function sparks(canMove) {
  const scene = $("#community");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  scene.append(canvas);
  const ctx = canvas.getContext("2d");
  let particles = [], frame = 0, last = 0;
  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    particles = [];
    ctx?.clearRect(0,0,canvas.width,canvas.height);
  }
  function draw(now) {
    const dt = Math.min(.04, (now - last) / 1000);
    last = now;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.globalCompositeOperation = "lighter";
    for (const p of particles) {
      p.life -= dt;
      p.vy += dt * 96;
      p.vx *= Math.exp(-dt*1.85);
      p.vy *= Math.exp(-dt*1.85);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = clamp(p.life*1.35);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x,p.y);
      ctx.lineTo(p.x-p.vx*.045,p.y-p.vy*.045-1);
      ctx.stroke();
    }
    particles = particles.filter(p => p.life > 0);
    if (particles.length) frame = requestAnimationFrame(draw);
    else clear();
  }
  function burst(x,y) {
    if (!canMove() || !ctx || document.hidden) return;
    if (!frame) {
      const dpr = Math.min(window.devicePixelRatio,1.5);
      canvas.width = Math.round(scene.offsetWidth*dpr);
      canvas.height = Math.round(scene.offsetHeight*dpr);
      ctx.scale(dpr,dpr);
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
    const palette = Math.random() > .5 ? ["#ff9637","#ffd1a5","#ff5429"] : ["#68baff","#d899ff","#fff"];
    particles = particles.slice(-240);
    const speed = clamp(scene.clientWidth*.26,150,360);
    for(let i=0;i<100;i++) {
      const a = i*2.4, v = speed * Math.sqrt(Math.random());
      particles.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a)-28,life:.6+Math.random()*.95,
        size:1+Math.random()*1.7,color:palette[i%3]});
    }
  }
  scene.addEventListener("click", e => {
    if (e.target.closest("a,button")) return;
    const rect = scene.getBoundingClientRect();
    burst(e.clientX-rect.left,e.clientY-rect.top);
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return clear();
      const {width,height} = entry.boundingClientRect;
      burst(width*.72, height*.24);
      setTimeout(() => {
        if (entry.target.getBoundingClientRect().top < window.innerHeight) burst(width*.55,height*.3);
      },350);
    },{threshold:.25}).observe(scene);
  }
  return { clear };
}

// Bouncy mascots use a fixed time step, elastic impacts and a compliant floor.
// Buttons keep the same native click and keyboard behavior as the rest of the page.
function playground(canMove) {
  const band = $(".playground");
  const field = band.querySelector(".squishies");
  const word = band.querySelector(".round");
  const colors = [
    ["Orange",20,.8,.11], ["Blue",205,1,.32], ["Pink",327,.72,.52],
    ["Lime",90,.94,.72], ["Violet",263,.76,.90],
  ];
  const balls = colors.map(([name,hue,size,start], i) => {
    const el = document.createElement("button");
    el.className = "jelly";
    el.type = "button";
    el.setAttribute("aria-label","Bounce " + name.toLowerCase() + " squishy");
    el.style.setProperty("--h",hue);
    el.innerHTML = '<span class="face" aria-hidden="true"><i></i><b></b><i></i></span>';
    field.append(el);
    const ball = {el, size, start, index:i, squash:0, vx:0, vy:0};
    el.addEventListener("pointerdown", event => grab(ball,event));
    el.addEventListener("click", event => {
      if (!event.detail) jump(ball);
    });
    return ball;
  });
  let width, height, gravity, visible = false, frame = 0, last = 0, accumulator = 0;
  let held = null, entered = false;
  function paint(b) {
    const k = b.squash;
    const angle = clamp(b.vx*.055,-25,25);
    b.el.style.transform = `translate3d(${b.x-b.r}px,${b.y-b.r+k*b.r}px,0) rotate(${angle}deg) scale(${1+k*.9},${1-k})`;
    b.el.classList.toggle("flying", b.vy < -height*.55 || held?.ball === b);
  }
  function reset() {
    band.hidden = !canMove();
    cancelAnimationFrame(frame);
    held = null;
    frame = 0;
    if (band.hidden) return;
    width = field.clientWidth;
    height = field.clientHeight;
    gravity = height*5.6;
    for(const b of balls) {
      b.r = Math.min(width*.095,height*.215)*b.size;
      b.el.style.width = b.r*2+"px";
      b.x = b.start*width;
      b.y = height-b.r;
      b.vx = b.vy = b.squash = 0;
      paint(b);
    }
    entered = false;
    scroll();
  }

  function jump(b) {
    b.vy = -Math.sqrt(2*gravity*(height-2*b.r)*.96);
    b.vx = (Math.random()-.5)*height*1.6;
    b.squash = .14;
    wake();
  }
  function grab(b,event) {
    if (held || event.button !== 0) return;
    b.el.setPointerCapture(event.pointerId);
    held = {ball:b,id:event.pointerId,x:event.clientX,y:event.clientY,t:event.timeStamp,moved:0};
    b.vx=b.vy=0;
    wake();
  }
  field.addEventListener("pointermove", event => {
    if (held?.id !== event.pointerId) return;
    const b=held.ball;
    const dx=event.clientX-held.x, dy=event.clientY-held.y;
    const dt=Math.max(.01,(event.timeStamp-held.t)/1000);
    b.x=clamp(b.x+dx,b.r,width-b.r);
    b.y=clamp(b.y+dy,b.r,height-b.r);
    b.vx=clamp(dx/dt,-width,width);
    b.vy=clamp(dy/dt,-height*4,height*4);
    held.x=event.clientX;
    held.y=event.clientY;
    held.t=event.timeStamp;
    held.moved+=Math.hypot(dx,dy);
  });
  function release(event) {
    if (held?.id !== event.pointerId) return;
    const {ball,moved,t} = held;
    held=null;
    if (moved < 6) jump(ball);
    else if (event.timeStamp-t>100) ball.vx=ball.vy=0;
  }
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) field.addEventListener(name,release);

  function advance(dt) {
    for(const b of balls) {
      b.squash *= Math.exp(-dt*14);
      if (held?.ball===b) continue;
      b.vy+=gravity*dt;
      b.x+=b.vx*dt;
      b.y+=b.vy*dt;
    }
    for(let i=0; i<balls.length;i++) for(let j=i+1;j<balls.length;j++) {
      const a=balls[i], b=balls[j];
      const dx=b.x-a.x, dy=b.y-a.y;
      const distance=Math.hypot(dx,dy) || .001;
      const overlap=a.r+b.r-distance;
      if (overlap <= 0) continue;
      const nx=dx/distance, ny=dy/distance;
      const ma=held?.ball===a ? 0 : 1/(a.r*a.r);
      const mb=held?.ball===b ? 0 : 1/(b.r*b.r);
      const u=ma/(ma+mb), v=1-u;
      const impulse=Math.max(0,(a.vx-b.vx)*nx+(a.vy-b.vy)*ny)*1.78;
      a.x-=nx*overlap*u; a.y-=ny*overlap*u;
      b.x+=nx*overlap*v; b.y+=ny*overlap*v;
      a.vx-=nx*impulse*u; a.vy-=ny*impulse*u;
      b.vx+=nx*impulse*v; b.vy+=ny*impulse*v;
    }
    for (const b of balls) {
      if (held?.ball === b) continue;
      if (b.x < b.r || b.x > width-b.r) {
        b.x=clamp(b.x,b.r,width-b.r);
        b.vx*=-.75;
      }
      if (b.y < b.r) { b.y=b.r; b.vy=Math.abs(b.vy)*.65; }
      if (b.y >= height-b.r) {
        b.y=height-b.r;
        b.vx*=Math.exp(-dt*6);
        if (b.vy>height*.27) {
          b.squash=clamp(b.vy/height*.075,0,.26);
          b.vy*=-.72;
        } else b.vy=0;
      }
    }
  }
  function tick(now) {
    frame=0;
    if (!visible || band.hidden || !canMove()) return;
    accumulator+=Math.min(.05,(now-last)/1000);
    last=now;
    while (accumulator>=1/120) { advance(1/120); accumulator-=1/120; }
    balls.forEach(paint);
    if (held || balls.some(b=>Math.abs(b.vx)+Math.abs(b.vy)>1 || b.y < height-b.r-1 || b.squash>.002)) {
      frame=requestAnimationFrame(tick);
    }
  }
  function wake() {
    if (frame || !visible) return;
    last=performance.now();
    frame=requestAnimationFrame(tick);
  }
  function scroll() {
    if (band.hidden) return;
    const rect=band.getBoundingClientRect();
    visible=rect.bottom>0 && rect.top<window.innerHeight;
    if (!visible) return;
    const progress = clamp((window.innerHeight-rect.top)/(window.innerHeight+rect.height));
    word.style.setProperty("--travel", (progress-.5)*-12+"%");
    if (!entered && progress>.13) {
      entered=true;
      for (const b of balls) {
        b.y=height*.25 + b.index%3*height*.12;
        b.vx=(b.index%2 ? -1 : 1)*height*.15;
      }
    }
    wake();
  }
  reset();
  const observer = new ResizeObserver(() => {
    if (field.clientWidth !== width || field.clientHeight !== height) reset();
  });
  observer.observe(field);
  return {scroll,reset};
}
