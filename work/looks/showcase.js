(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var LOOK = { poster: 'Poster', index: 'Index', quiet: 'Quiet', catalogue: 'Catalogue', friendly: 'Friendly' };
  var BIZ = { bakery: { name: "Maria's Bakery", url: 'marias-bakery.sample', a: 'a bakery' },
    dental: { name: 'Liwanag Dental', url: 'liwanag-dental.sample', a: 'a dental clinic' },
    aircon: { name: 'Presko Aircon', url: 'presko-aircon.sample', a: 'an aircon service' } };
  var still = matchMedia('(prefers-reduced-motion: reduce)');
  var small = matchMedia('(max-width: 899px)');
  var touch = matchMedia('(pointer: coarse)');
  if (!SETTINGS.behavior.animations) document.documentElement.setAttribute('data-anim', 'off');
  $$('[data-setting]').forEach(function (el) {
    var v = el.getAttribute('data-setting').split('.').reduce(function (o, k) { return o && o[k]; }, SETTINGS);
    if (!v) return;
    if (el.getAttribute('data-attr') === 'href') { if (/^(https:\/\/|\/)/.test(v)) el.setAttribute('href', v); }
    else el.textContent = v;
  });

  /* ---------- state ---------- */
  var q = new URLSearchParams(location.search);
  var has = function (o, k) { return k !== null && Object.prototype.hasOwnProperty.call(o, k); };
  var state = {
    look: has(LOOK, q.get('look')) ? q.get('look') : 'poster',
    biz: has(BIZ, q.get('biz')) ? q.get('biz') : 'bakery',
    mode: q.get('mode') === 'dark' ? 'dark' : 'light',
    screen: q.get('screen') === 'phone' || q.get('screen') === 'desktop' ? q.get('screen') : (small.matches ? 'phone' : 'desktop'),
    compare: false
  };
  /* what the visitor typed on the street above. It stays in this variable: not in the address, not stored, not sent */
  var typed = '';
  var shopName = function () { return typed || BIZ[state.biz].name; };
  var after = $('#after'), before = null, ready = new Set(), looks = 0, seq = 0, split = 50;
  var src = function (s) { return 'site/?embed=1&look=' + s.look + '&biz=' + s.biz + '&mode=' + s.mode; };

  function send(frame, s, anim) {
    if (!frame || !ready.has(frame)) return;
    frame.contentWindow.postMessage({ type: 'look:set', look: s.look, biz: s.biz, mode: s.mode, name: typed, anim: anim, id: ++seq }, location.origin);
  }
  var beforeState = function () { return { look: 'before', biz: state.biz, mode: 'light' }; };

  function apply(changed) {
    var b = BIZ[state.biz];
    /* answer first: every label updates at once, the frame follows */
    $('#caption').textContent = LOOK[state.look] + ' look for ' + shopName();
    $('#picked').textContent = LOOK[state.look] + ', for ' + b.a + (state.mode === 'dark' ? ', dark' : '');
    $('#url').textContent = typed ? (typed.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'your-shop') + '.sample' : b.url;
    after.title = 'Sample design: ' + LOOK[state.look] + ' look';
    $$('input[name=look]').forEach(function (i) { i.checked = i.value === state.look; });
    $$('input[name=biz]').forEach(function (i) { i.checked = i.value === state.biz; });
    $$('input[name=screen]').forEach(function (i) { i.checked = i.value === state.screen; });
    $('#dark').setAttribute('aria-checked', String(state.mode === 'dark'));
    $('#compare').setAttribute('aria-checked', String(state.compare));
    if (changed === 'biz') $$('[data-thumb]').forEach(function (i) { i.src = 'img/t-' + state.biz + '-' + i.getAttribute('data-thumb') + '.webp'; });
    if (changed === 'look' || changed === 'biz' || changed === 'mode' || changed === 'name') {
      var anim = changed === 'look' && ++looks <= 2 ? 'mask' : 'fade';
      send(after, state, anim);
      if (before && (changed === 'biz' || changed === 'name')) send(before, beforeState(), 'fade');
    }
    var p = new URLSearchParams({ look: state.look, biz: state.biz, mode: state.mode, screen: state.screen });
    if (changed && changed !== 'name') history.replaceState(null, '', '?' + p.toString());
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    var f = [after, before, $('#full-frame')].filter(function (x) { return x && x.contentWindow === e.source; })[0];
    if (!f) return;
    if (e.data.type === 'look:ready') { ready.add(f); if (f === after) send(f, state, 'fade'); if (f === before) send(f, beforeState(), 'fade'); if (f !== after && f !== before) send(f, state, ''); }
    if (e.data.type === 'look:escape') closeFull();
    if (e.data.type === 'look:done' && f === after) {
      $('#stage').setAttribute('data-ms', e.data.ms);
      pulse();
    }
  });
  function pulse() {
    var on = $('input[name=look]:checked').nextElementSibling;
    [on, $('#ok')].forEach(function (el) { el.classList.remove('pulse'); void el.getBoundingClientRect(); el.classList.add('pulse'); });
  }

  /* ---------- the device: fit the frame to the room it has ---------- */
  var stage = $('#stage'), device = $('#device'), screenEl = $('#screen');
  function fit() {
    var phone = state.screen === 'phone', W = stage.clientWidth, H = stage.clientHeight;
    var full = small.matches && phone;          /* on a phone, the phone view is the real width */
    var bar = phone ? 0 : 32, pad = full ? 2 : (phone ? 20 : 2);
    var vw = phone ? 390 : 1280, vh = phone ? 780 : 800, s;
    if (full) { s = Math.min(1, (W - pad) / 390); vh = Math.round((H - pad) / s); }
    else s = Math.min(1, (W - pad) / vw, (H - bar - pad) / vh);
    device.className = 'device ' + (phone ? (full ? 'phone flat' : 'phone') : 'desktop');
    screenEl.style.width = Math.floor(vw * s) + 'px';
    screenEl.style.height = Math.floor(vh * s) + 'px';
    [after, before].forEach(function (f) {
      if (!f) return;
      f.style.width = vw + 'px'; f.style.height = vh + 'px'; f.style.transform = 'scale(' + s + ')';
    });
    screenEl.style.setProperty('--vw', Math.floor(vw * s) + 'px');
    $('#tap').hidden = state.compare || !(touch.matches || small.matches);
  }
  /* desktop view on a narrow screen: the stage shrinks to the picture, no empty band */
  function room() {
    stage.style.height = small.matches && state.screen === 'desktop' ? Math.round((stage.clientWidth - 2) * 800 / 1280 + 36) + 'px' : '';
    fit();
  }
  window.addEventListener('resize', room);
  small.addEventListener('change', room);

  /* ---------- controls ---------- */
  $('#panel').addEventListener('change', function (e) {
    var n = e.target.name;
    if (!n) return;
    state[n] = e.target.value;
    apply(n);
    if (n === 'screen') room();
    if (n === 'look') reveal(e.target.parentNode);
  });
  $('#dark').addEventListener('click', function () { state.mode = state.mode === 'dark' ? 'light' : 'dark'; apply('mode'); });
  $('#compare').addEventListener('click', function () {
    state.compare = !state.compare;
    if (state.compare && !before) {
      before = document.createElement('iframe');
      before.id = 'before'; before.title = 'Before: a typical template page'; before.tabIndex = -1;
      before.src = src(beforeState());
      screenEl.insertBefore(before, $('#cmp'));
    }
    $('#cmp').hidden = !state.compare;
    screenEl.classList.toggle('comparing', state.compare);
    if (before) before.hidden = !state.compare;
    if (state.compare) setSplit(50);
    apply('compare');
    fit();
    if (small.matches && state.compare) stage.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
  });

  /* before / after divider: drags, takes arrow keys, and gives a little past both ends */
  var handle = $('#handle');
  function setSplit(v) {
    split = Math.max(0, Math.min(100, v));
    screenEl.style.setProperty('--split', split + '%');
    handle.setAttribute('aria-valuenow', String(Math.round(split)));
    handle.setAttribute('aria-valuetext', Math.round(split) + ' percent before');
  }
  handle.addEventListener('pointerdown', function (e) {
    handle.setPointerCapture(e.pointerId); handle.classList.add('drag');
    var box = screenEl.getBoundingClientRect();
    var move = function (ev) {
      var raw = (ev.clientX - box.left) / box.width * 100;
      setSplit(raw);
      var over = raw < 0 ? raw : raw > 100 ? raw - 100 : 0;
      handle.style.transform = 'translateX(' + (over ? Math.sign(over) * Math.sqrt(Math.abs(over)) * 4 : 0) + 'px)';
    };
    var up = function () {
      handle.classList.remove('drag'); handle.style.transform = '';
      handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up);
    };
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    move(e);
  });
  handle.addEventListener('keydown', function (e) {
    var d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, Home: -100, End: 100 }[e.key];
    if (d === undefined) return;
    e.preventDefault(); setSplit(split + d);
  });

  /* ---------- the look strip: drag with a rubber band past both ends ---------- */
  var strip = $('#strip'), track = $('#track'), x = 0;
  var min = function () { return Math.min(0, strip.clientWidth - track.scrollWidth); };
  function place(v, spring) {
    track.style.transition = spring && !still.matches ? 'transform .45s cubic-bezier(.2,1.25,.4,1)' : 'none';
    track.style.transform = 'translateX(' + v + 'px)';
  }
  function reveal(label) {
    var l = label.offsetLeft, r = l + label.offsetWidth;
    if (l + x < 0) x = -l + 4; else if (r + x > strip.clientWidth) x = strip.clientWidth - r - 4;
    x = Math.max(min(), Math.min(0, x));
    place(x, true);
  }
  var dragged = false;
  strip.addEventListener('pointerdown', function (e) {
    var sx = e.clientX, from = x, id = e.pointerId;
    dragged = false;
    var move = function (ev) {
      var d = ev.clientX - sx;
      if (!dragged && Math.abs(d) < 8) return;
      if (!dragged) { dragged = true; try { strip.setPointerCapture(id); } catch (err) { /* pointer already gone */ } }
      var want = from + d, lo = min();
      if (want > 0) want = Math.pow(want, .72); else if (want < lo) want = lo - Math.pow(lo - want, .72);
      x = want; place(x, false);
    };
    var up = function () {
      strip.removeEventListener('pointermove', move); strip.removeEventListener('pointerup', up); strip.removeEventListener('pointercancel', up);
      x = Math.max(min(), Math.min(0, x)); place(x, true);
    };
    strip.addEventListener('pointermove', move); strip.addEventListener('pointerup', up); strip.addEventListener('pointercancel', up);
  });
  strip.addEventListener('click', function (e) { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
  strip.addEventListener('dragstart', function (e) { e.preventDefault(); });
  strip.addEventListener('focusin', function (e) { strip.scrollLeft = 0; if (e.target.name === 'look') reveal(e.target.parentNode); });

  /* ---------- full preview: grows out of the small one ---------- */
  var dlg = $('#full'), inner = $('#full-in'), opener = null;
  function from() {
    var r = (fromStreet ? $('#st-view') : device).getBoundingClientRect(), w = inner.offsetWidth, h = inner.offsetHeight, b = inner.getBoundingClientRect();
    return 'translate(' + (r.left + r.width / 2 - b.left - w / 2) + 'px,' + (r.top + r.height / 2 - b.top - h / 2) + 'px) scale(' + (r.width / w) + ',' + (r.height / h) + ')';
  }
  var fromStreet = false, streetY = 0;
  function openFull(e) {
    opener = e && e.currentTarget; fromStreet = !!(opener && opener.closest('#street'));
    var f = document.createElement('iframe');
    f.id = 'full-frame'; f.title = 'Full sample design'; f.src = src(state);
    $('#full-body').replaceChildren(f);
    $('#full-body').className = 'full-body ' + state.screen;
    $('#full-h').textContent = 'Sample design: ' + LOOK[state.look] + ', ' + shopName();
    $('#full-tab').hidden = !!typed;      /* a new tab cannot know the name, and it must not travel in a link */
    $('#full-tab').href = 'site/?look=' + state.look + '&biz=' + state.biz + '&mode=' + state.mode;
    dlg.showModal();
    /* Safari loses the pinned walk when the page is locked, so from the walk the spot is kept and put back instead */
    if (fromStreet) streetY = window.scrollY; else document.documentElement.classList.add('locked');
    if (!still.matches) inner.animate([{ transform: from(), opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  var closing = false;
  function closeFull() {
    if (!dlg.open || closing) return;
    closing = true;
    var done = function () {
      closing = false; dlg.close(); ready.delete($('#full-frame')); $('#full-body').replaceChildren();
      document.documentElement.classList.remove('locked');
      if (opener) opener.focus({ preventScroll: true });
    };
    if (still.matches) return done();
    var a = inner.animate([{ transform: 'none', opacity: 1 }, { transform: from(), opacity: 0 }], { duration: 260, easing: 'ease-in' });
    a.onfinish = done; a.oncancel = done;
  }
  $('#open').addEventListener('click', openFull);
  $('#tap').addEventListener('click', openFull);
  $('#full-x').addEventListener('click', closeFull);
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); closeFull(); });
  dlg.addEventListener('close', function () { document.documentElement.classList.remove('locked'); if (fromStreet && Math.abs(window.scrollY - streetY) > 1) window.scrollTo(0, streetY); });   /* the browser can force it shut: never leave the page scroll-locked */
  dlg.addEventListener('click', function (e) { if (e.target === dlg) closeFull(); });

  /* background light follows the pointer and the scroll: it moves only when you do */
  var glow = $('.glow');
  if (!still.matches) {
    window.addEventListener('pointermove', function (e) { glow.style.setProperty('--gx', (e.clientX / innerWidth * 100).toFixed(1) + '%'); }, { passive: true });
    window.addEventListener('scroll', function () { glow.style.setProperty('--gy', Math.min(60, 20 + scrollY / 20).toFixed(1) + '%'); }, { passive: true });
  }

  /* the street above talks to the playground through these two */
  window.JTLShowcase = {
    set: function (o) {
      typed = o.name; var c = 'name';
      if (has(BIZ, o.biz) && o.biz !== state.biz) { state.biz = o.biz; c = 'biz'; }
      if (has(LOOK, o.look || null)) state.look = o.look;
      apply(c); if (o.look) history.replaceState(null, '', '?' + new URLSearchParams({ look: state.look, biz: state.biz, mode: state.mode, screen: state.screen }));
    },
    open: openFull, state: state
  };

  apply();
  if (state.biz !== 'bakery') $$('[data-thumb]').forEach(function (i) { i.src = 'img/t-' + state.biz + '-' + i.getAttribute('data-thumb') + '.webp'; });
  room();
  /* the small site loads when the playground is close, so it never slows the first screen. mini: its buttons stay out of the Tab order */
  var near = function () { if (!after.getAttribute('src')) after.src = src(state) + '&mini=1'; };
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e, o) { if (e.some(function (x) { return x.isIntersecting; })) { o.disconnect(); near(); } }, { rootMargin: '600px 0px' }).observe(stage); else near();

  /* ---------- nine tips, each with a before and an after ---------- */
  var ico = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var CHECK = '<path d="M20 6 9 17l-5-5"/>', COPY = '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    HEART = '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>';
  var restart = function (el, c) { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
  var later = function (el, ms, fn) { clearTimeout(el._t); el._t = setTimeout(fn, ms); };
  var TIPS = [
    { h: 'Say it landed', p: 'A saved button should answer with a small pulse, not a silent text swap.',
      html: '<button type="button" class="d-btn" data-act>Save order</button>',
      act: function (card, b) { b.innerHTML = ico(CHECK) + 'Saved'; restart(b, 'go'); later(b, 1800, function () { b.textContent = 'Save order'; b.classList.remove('go'); }); } },
    { h: 'Grow it, do not swap it', p: 'The thing you tapped should become the detail, so you never lose your place.',
      html: '<button type="button" class="d-card" data-act aria-expanded="false"><b>Cake order</b><small>Chocolate, for Saturday. Pick up at the counter.</small></button><span class="d-pop" aria-hidden="true"><b>Cake order</b><small>Chocolate, for Saturday.</small></span>',
      act: function (card, b) { var on = !card.classList.contains('open'); card.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); } },
    { h: 'Melt one icon into the next', p: 'A quick blur between two icons reads as one button changing its mind.',
      html: '<button type="button" class="d-icon" data-act aria-label="Copy the order link"><span class="a">' + ico(COPY) + '</span><span class="b">' + ico(CHECK) + '</span></button>',
      act: function (card, b) { b.classList.add('done'); later(b, 1600, function () { b.classList.remove('done'); }); } },
    { h: 'Let the edge give', p: 'Drag the list. A soft edge says you reached the end. A hard stop feels broken.',
      html: '<div class="d-scroll" data-drag><ul><li>Rolls</li><li>Cake</li><li>Egg tarts</li></ul></div><button type="button" class="d-small" data-act>Pull it</button>',
      act: function (card) { var u = $('ul', card); if (card.dataset.mode === 'after' && !still.matches) restart(u, 'bounce'); },
      wire: function (card) {
        var box = $('[data-drag]', card), u = $('ul', card);
        box.addEventListener('pointerdown', function (e) {
          var y = e.clientY; box.setPointerCapture(e.pointerId); u.style.transition = 'none';
          var move = function (ev) { var d = ev.clientY - y; u.style.transform = 'translateY(' + (card.dataset.mode === 'after' ? Math.sign(d) * Math.pow(Math.abs(d), .72) : 0) + 'px)'; };
          var up = function () { u.style.transition = ''; u.style.transform = ''; box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); box.removeEventListener('pointercancel', up); };
          box.addEventListener('pointermove', move); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
        });
      } },
    { h: 'Wipe it in', p: 'A photo revealed by a moving edge feels placed. One that pops in feels late.',
      html: '<button type="button" class="d-photo" data-act aria-label="Show the photo again"><img src="img/bakery-1.webp" alt="" width="600" height="600" loading="lazy"><span>Show again</span></button>',
      act: function (card, b) { restart(b, 'go'); } },
    { h: 'Dim everything else', p: 'When one box needs you, the rest of the screen should step back.',
      html: '<div class="d-grid" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div><button type="button" class="d-btn d-mid" data-act aria-expanded="false">Rename</button><div class="d-ask" hidden><b>Rename project</b><button type="button" data-close>Done</button></div>',
      act: function (card, b) { card.classList.add('open'); b.hidden = true; var a = $('.d-ask', card); a.hidden = false; $('[data-close]', a).focus({ preventScroll: true }); },
      wire: function (card) { $('[data-close]', card).addEventListener('click', function () { card.classList.remove('open'); $('.d-ask', card).hidden = true; var b = $('[data-act]', card); b.hidden = false; b.focus({ preventScroll: true }); }); } },
    { h: 'Make the main button big and near', p: 'Big targets close to your thumb are faster to hit. A tiny x in a corner is not.',
      html: '<div class="d-msg"><b>Welcome back</b><small>Your order is ready.</small><button type="button" class="d-x" data-act aria-label="Close">' + ico('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>') + '</button><button type="button" class="d-wide" data-act>Got it</button></div>',
      act: function (card) { var m = $('.d-msg', card); m.classList.add('gone'); later(m, 1400, function () { m.classList.remove('gone'); }); } },
    { h: 'Offer fewer things', p: 'Three clear choices beat eight. The rest can wait behind one more tap.',
      html: '<ul class="d-menu d-many"><li>Duplicate</li><li>Rename</li><li>Move up</li><li>Share</li><li>Export</li><li>Archive</li><li>Pin</li><li>Delete</li></ul><ul class="d-menu d-few"><li>Share</li><li>Export</li><li>Delete</li><li><button type="button" data-act aria-expanded="false">More</button></li></ul>',
      act: function (card, b) { var on = !card.classList.contains('open'); card.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); b.textContent = on ? 'Less' : 'More'; } },
    { h: 'Answer in under 400 ms', p: 'Show the result at once and finish the work behind it. Tap the heart and compare.',
      html: '<button type="button" class="d-like" data-act aria-pressed="false">' + ico(HEART) + '<span>Like</span></button><output class="d-ms" aria-live="polite"></output>',
      act: function (card, b) {
        var t = performance.now(), on = b.getAttribute('aria-pressed') !== 'true', out = $('.d-ms', card);
        var show = function () { b.setAttribute('aria-pressed', String(on)); b.classList.remove('wait'); requestAnimationFrame(function () { requestAnimationFrame(function () { out.textContent = 'Answered in ' + Math.max(1, Math.round(performance.now() - t)) + ' ms'; }); }); };   /* up to the painted frame */
        if (card.dataset.mode === 'before') { b.classList.add('wait'); out.textContent = 'Waiting for the server'; later(b, 1200, show); } else show();
      } }
  ];
  var host = $('#tips');
  TIPS.forEach(function (tip, i) {
    var card = document.createElement('article');
    card.className = 'tip t' + (i + 1); card.dataset.mode = 'after';
    card.innerHTML = '<h3>' + tip.h + '</h3><p>' + tip.p + '</p><div class="demo">' + tip.html + '</div>' +
      '<div class="seg seg2 ba" role="group" aria-label="' + tip.h + ': version"><button type="button" aria-pressed="false" data-v="before">Before</button><button type="button" aria-pressed="true" data-v="after">After</button></div>';
    host.appendChild(card);
    var mount = function () {
      $$('[data-act]', card).forEach(function (b) { b.addEventListener('click', function () { tip.act(card, b); }); });
      if (tip.wire) tip.wire(card);
    };
    mount();
    $$('[data-v]', card).forEach(function (v) {
      v.addEventListener('click', function () {
        if (card.dataset.mode === v.dataset.v) return;
        card.dataset.mode = v.dataset.v;
        card.classList.remove('open'); $('.demo', card).innerHTML = tip.html; mount();   /* each version starts clean */
        $$('[data-v]', card).forEach(function (o) { o.setAttribute('aria-pressed', String(o === v)); });
      });
    });
  });
})();
