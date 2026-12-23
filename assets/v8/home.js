/* Home, Launch Night. The page scrolls with the browser; this file only plays the hero once,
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
