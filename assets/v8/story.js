/* The website story (jb-276): the laptop that shows our real sites, "look me up", and the booking that lands.
   Nothing here sends anything to us. Reduced motion: no turning, no entrance, everything already in place. */
(() => {
  const still = document.documentElement.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seen = (el, on) => new IntersectionObserver((es) => es.forEach((e) => on(e.isIntersecting)), { threshold: 0.4 }).observe(el);

  /* one site at a time, slowly. A tap picks one and stops the turning for good, so the page never takes a choice back. */
  document.querySelectorAll('.st-show').forEach((box) => {
    const imgs = [...box.querySelectorAll('.mbp-scr>img')], tabs = [...box.querySelectorAll('.st-names button')], link = box.querySelector('.st-real a');
    let at = 0, held = still, timer = 0;
    const show = (n) => {
      at = n;
      imgs.forEach((im, i) => im.classList.toggle('on', i === n));
      tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
      link.href = tabs[n].dataset.url; link.querySelector('b').textContent = tabs[n].textContent;
    };
    const ready = (im) => (im.complete ? Promise.resolve() : (im.loading = 'eager', im.decode().catch(() => {})));
    const stop = () => { clearInterval(timer); timer = 0; };
    tabs.forEach((b, i) => b.addEventListener('click', () => { held = true; stop(); ready(imgs[i]).then(() => show(i)); }));
    box.addEventListener('focusin', stop);
    seen(box, (inView) => { stop(); if (inView && !held) timer = setInterval(() => { const n = (at + 1) % imgs.length; ready(imgs[n]).then(() => { if (!held) show(n); }); }, 4600); });
  });

  /* a plain Google search in a new tab. Not a <form>: tracking.js counts every form submit as a lead. */
  document.querySelectorAll('.fs-look').forEach((box) => {
    const input = box.querySelector('input');
    const go = () => { const q = input.value.trim(); if (!q) { input.focus(); return; } window.open('https://www.google.com/search?q=' + encodeURIComponent(q), '_blank', 'noopener'); };
    box.querySelector('button').addEventListener('click', go);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  });

  /* the clips loop, so each one has a pause button. A clip you paused stays paused when you scroll back to it. */
  document.querySelectorAll('.fs-scr .oh-pause').forEach((b) => {
    const v = b.parentElement.querySelector('video'); let off = false;
    if (still) { b.hidden = true; return; }
    const ui = () => { b.setAttribute('aria-pressed', String(v.paused && off)); };
    b.addEventListener('click', () => { off = !off; if (off) v.pause(); else v.play().catch(() => {}); ui(); });
    v.addEventListener('play', () => { if (off) v.pause(); });
  });

  document.querySelectorAll('.fs-night').forEach((n) => seen(n, (v) => v && n.classList.add('on')));

  /* a vibe picture opens bigger; the browser's own dialog keeps the focus and closes on Esc */
  document.querySelectorAll('.fs-big').forEach((d) => {
    const im = d.querySelector('img'), h = d.querySelector('h3'); let from = null;
    document.querySelectorAll('[data-vibe]').forEach((b) => b.addEventListener('click', () => { const s = b.querySelector('img'); im.src = s.src; im.alt = s.alt; h.textContent = b.querySelector('b').textContent; from = b; d.showModal(); }));
    d.addEventListener('close', () => from && from.focus({ preventScroll: true }));   // Safari does not focus a tapped button, so it has nothing to go back to
    d.querySelector('button').addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  });

  /* "I have a code" goes to the box and puts the cursor in it */
  document.querySelectorAll('.fs-code').forEach((a) => a.addEventListener('click', (e) => {
    const box = document.querySelector(a.hash); if (!box) return;
    e.preventDefault(); box.focus({ preventScroll: true }); box.scrollIntoView({ block: 'center', behavior: 'instant' });
  }));
})();
