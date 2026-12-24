/* Home, Launch Night. The page scrolls with the browser; this file measures the sideways walk, plays the hero once,
   turns the two devices toward the pointer, and copies the audit prompt. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- hero: the lid opens, the lead comes in, it is answered, it is booked. Once. ---------- */
  const hero = $('.hm-hero'), wf = $('.wf', hero);
  const words = [...$('.wf-bub', wf).querySelectorAll('span')];
  if (!calm) {
    wf.dataset.n = '0';
    words.forEach((w) => w.classList.add('off'));
    const play = async () => {
      hero.classList.add('go');
      await wait(1250); wf.dataset.n = '1';
      await wait(1100); wf.dataset.n = '2';
      for (const w of words) { await wait(110); w.classList.remove('off'); }
      await wait(900); wf.dataset.n = '3';
    };
    const boot = document.getElementById('boot');
    if (!boot) play();
    else {
      let on = false;
      const start = () => { if (on) return; on = true; mo.disconnect(); play(); };
      const mo = new MutationObserver(() => { if (boot.classList.contains('lift') || boot.classList.contains('off') || !boot.isConnected) start(); });
      mo.observe(boot, { attributes: true, attributeFilter: ['class'] });
      if (boot.classList.contains('lift') || boot.classList.contains('off')) start();
      setTimeout(start, 3200);
    }
  }

  /* ---------- the laptop and the phone lean toward the pointer (mouse only) ---------- */
  if (!calm && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    const lean = (area, el, x, y) => {
      if (!area || !el) return;
      let raf = 0;
      area.addEventListener('pointermove', (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = area.getBoundingClientRect();
          el.style.setProperty(x, ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
          el.style.setProperty(y, ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
        });
      }, { passive: true });
      area.addEventListener('pointerleave', () => { el.style.setProperty(x, 0); el.style.setProperty(y, 0); });
    };
    lean(hero, $('.lap3d', hero), '--mx', '--my');
    lean($('.hm-close'), $('.hm-phone a'), '--px', '--py');
  }

  /* ---------- the sideways walk (laptops, html.side) ----------
     The browser owns the scroll. This only says how long the walk is, and answers what a sideways page would otherwise
     lose: section links, the Tab key, a sideways swipe on a trackpad and the arrow keys. */
  const root = document.documentElement, run = $('.hm-run'), track = $('.hm-track'), far = $('.hm-far'), bar = $('.hm-bar');
  const wide = matchMedia('(min-width:1100px) and (min-height:620px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  const tied = CSS.supports('animation-timeline: view()');
  const isSide = () => root.classList.contains('side');
  let dist = 0, gain = 1.6;
  const at = () => Math.max(0, Math.min(dist, (scrollY - run.offsetTop) * gain));
  const paint = () => {
    if (tied) return;
    const x = isSide() ? at() : 0;
    track.style.transform = isSide() ? `translate3d(${-x}px,0,0)` : '';
    far.style.transform = isSide() ? `translate3d(${-x * 0.45}px,0,0)` : '';
    bar.style.transform = isSide() ? `scaleX(${dist ? x / dist : 0})` : '';
  };
  const measure = () => {
    const was = dist ? at() / dist : 0, inside = isSide() && dist && scrollY > run.offsetTop && at() < dist;
    root.classList.toggle('side', wide.matches);
    if (!wide.matches) { dist = 0; paint(); return; }
    const d = Math.max(0, track.scrollWidth - innerWidth), g = Math.max(1.3, Math.min(1.9, innerWidth / innerHeight));
    if (d === dist && g === gain) return;
    dist = d; gain = g;
    run.style.setProperty('--dist', d + 'px');
    run.style.setProperty('--len', Math.round(d / g) + 'px');
    if (inside) scrollTo({ top: run.offsetTop + (was * d) / g, behavior: 'instant' });   // a resize keeps your place
    paint();
  };
  const walkTo = (el, behavior) => {
    const x = el.getBoundingClientRect().left - track.getBoundingClientRect().left;
    const spare = el.matches('section') ? 0 : Math.max(0, (innerWidth - el.offsetWidth) / 2);
    scrollTo({ top: run.offsetTop + Math.max(0, Math.min(dist, x - spare)) / gain, behavior });
  };
  const target = (hash) => { const el = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1))); return el && el !== track && track.contains(el) ? el : null; };
  measure();
  addEventListener('resize', measure);
  wide.addEventListener('change', measure);
  new ResizeObserver(measure).observe(track);
  if (document.fonts) document.fonts.ready.then(measure);
  if (!tied) { let raf = 0; addEventListener('scroll', () => { raf = raf || requestAnimationFrame(() => { raf = 0; paint(); }); }, { passive: true }); }

  addEventListener('load', () => {
    if (!isSide()) return;
    const el = target(location.hash);
    if (el) walkTo(el, 'instant');
    // the next pictures wait off to the right, where lazy loading does not look: fetch and decode them ahead of the walk
    track.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; if (i.decode) i.decode().catch(() => {}); });
  });
  document.addEventListener('click', (e) => {
    const a = isSide() && !e.defaultPrevented && e.target.closest('a[href*="#"]');
    if (!a || a.pathname !== location.pathname || a.host !== location.host) return;
    const el = target(a.hash);
    if (el) { e.preventDefault(); history.pushState(null, '', a.hash); walkTo(el, 'smooth'); }
  });
  track.addEventListener('focusin', (e) => {
    if (!isSide() || !e.target.matches(':focus-visible')) return;
    const r = e.target.getBoundingClientRect();
    if (r.left < 24 || r.right > innerWidth - 24) walkTo(e.target, 'instant');
  });
  addEventListener('wheel', (e) => {
    if (isSide() && !e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) scrollBy({ top: e.deltaX / gain, behavior: 'instant' });
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (!isSide() || e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.target.closest('input,textarea,select,[contenteditable],[role=dialog],[role=menu]')) return;
    scrollBy({ top: (e.key === 'ArrowRight' ? 0.45 : -0.45) * innerHeight, behavior: 'smooth' });
  });

  /* ---------- the free audit prompt ---------- */
  const gift = document.getElementById('giftcopy');
  if (gift) {
    const label = $('span', gift), rest = label.textContent;
    let t;
    gift.addEventListener('click', async () => {
      let ok = true;
      try { await navigator.clipboard.writeText(gift.dataset.prompt); } catch (e) { ok = false; }
      gift.classList.toggle('done', ok);
      label.textContent = ok ? 'Copied' : 'Press again to copy';
      clearTimeout(t);
      t = setTimeout(() => { gift.classList.remove('done'); label.textContent = rest; }, 2200);
    });
  }
})();
