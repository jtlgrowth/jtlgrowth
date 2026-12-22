/* The street on the page: the name form, the walk that follows the scroll, and the calm version.
   The typed name lives in one variable here. It is shown with textContent or drawn as letters, handed to the
   sample frames of this same page, and that is all: no request, no storage, no address bar. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var LOOKS = [
    ['poster', 'Poster', 'Seen from across the street.'],
    ['index', 'Index', 'Many services, menu first.'],
    ['quiet', 'Quiet', 'Calm before you walk in.'],
    ['catalogue', 'Catalogue', 'One product at a time.'],
    ['friendly', 'Friendly', 'Soft, round and warm.']
  ];
  var SPEED = .42, LOOK_LEN = 1.45, EASE = .3;       /* shops per second at most, screens of scroll per shop, seconds of glide */
  var box = $('#street'), view = $('#st-view'), canvas = $('#st-canvas'), hud = $('#st-hud'), bar = $('#st-bar'), end = $('#st-end'), hint = $('#st-hint'), input = $('#st-name'), go = $('#st-go');
  var still = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 899px)'), BIZ = window.JTLSamples;
  var S = null, engine = null, photos = {}, biz = 'bakery', T = 0, raf = 0, last = 0, W = 0, H = 0, tall = false, shown = -1, slow = 0, frames = 0, dpr = 1, failed = false, jump = false, drawn = {};
  var off = function () { return still.matches || !SETTINGS.behavior.animations; };

  function clean(v) { return Array.from(String(v).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ')).slice(0, 32).join('').trim(); }
  function typed() { return clean(input.value); }
  function name() { return typed() || BIZ[biz].name; }

  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function photo(b) {
    if (photos[b]) return photos[b];
    var set = {};
    return (photos[b] = getTools().then(function () { return Promise.all(['hero', 1, 2, 3, 4].map(function (n) { return JTLStreet.image('img/' + b + '-' + n + '.webp').then(function (i) { set[n] = i; }); })); }).then(function () { return set; }));
  }

  /* ---------- load: first shop when the page is quiet, the rest once someone shows interest ---------- */
  var tools = null, boot = null, rest = null;
  function getTools() { return tools || (tools = Promise.all([script('world/art.js'), script('world/gl.js')]).then(function () { return JTLArt.fonts(); })); }
  function start3d() {
    if (boot) return boot;
    return (boot = Promise.all([getTools(), photo(biz)]).then(function (r) {
      tall = innerWidth < innerHeight;
      engine = JTLStreet.create(canvas, { base: 'world/shops/', variant: tall ? 'tall' : 'wide', small: small.matches, anyGpu: /[?&]anygpu/.test(location.search), lost: function () { fail(); } });
      if (!engine) throw new Error('no 3D here');
      S = r[1]; measure();
      return usePhotos().then(function () { return engine.load('poster'); }).then(breath);
    }).then(function () { dress('poster'); T = 0; engine.draw(0); box.setAttribute('data-gl', 'on'); setTimeout(function () { box.setAttribute('data-drawn', ''); }, 600); }).catch(function (e) { fail(); throw e; }));
  }
  function more() {
    return rest || (rest = start3d().then(function () {
      var mine = engine;
      return LOOKS.slice(1).reduce(function (p, l) {
        return p.then(function () { if (engine === mine) return mine.load(l[0]); }).then(function () { if (engine === mine) { dress(l[0]); wake(); } });
      }, Promise.resolve());
    }));
  }
  /* the phone was turned: tall and wide have their own shops, so start again with the other set */
  function turn() {
    engine.destroy(); engine = null; boot = rest = null; drawn = {}; slow = 0;
    var c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; box.removeAttribute('data-gl'); box.removeAttribute('data-drawn');
    start3d().catch(function () {});
  }
  function fail() { failed = true; engine = null; box.removeAttribute('data-gl'); box.removeAttribute('data-drawn'); if (box.dataset.state === 'walk') calm(); }

  /* one picture to the graphics chip at a time, so typing never waits for all of them */
  function breath() { return new Promise(function (ok) { setTimeout(ok, 20); }); }
  function usePhotos() {
    var mine = engine, set = S;
    return Object.keys(set).reduce(function (p, n) { return p.then(breath).then(function () { if (engine === mine && S === set) mine.setPhoto(n, set[n]); }); }, Promise.resolve());
  }
  function dress(l) {      /* put the name and the site on one shop */
    var j = engine.shop(l); if (!j) return;
    var g = j.planes.filter(function (p) { return p.kind === 'sign'; })[0], big = small.matches ? 1.0 : 1.25;
    engine.setArt(l, 'sign', JTLArt.sign(l, name(), g.w, g.h)); engine.setArt(l, 'initial', JTLArt.initial(name()));
    engine.setArt(l, 'site', JTLArt.site(l, { W: tall ? 860 * big : 1280 * big, H: tall ? 1684 * big : 800 * big, safe: engine.safe(), biz: BIZ[biz], photos: S, name: name(), typed: !!typed() }));
    drawn[l] = name() + '|' + biz + '|' + W + 'x' + H;
  }
  var later = 0;
  function redress() {
    if (!engine) return; var key = name() + '|' + biz + '|' + W + 'x' + H;
    var todo = LOOKS.map(function (l) { return l[0]; }).filter(function (l) { return engine.ready(l) && drawn[l] !== key; });
    /* the shop in view first. While the name is being typed the other four wait, then follow one per frame */
    clearTimeout(later); if (!todo.length) return;
    dress(todo[0]); wake(); if (todo.length < 2) return;
    if (box.dataset.state === 'walk') requestAnimationFrame(redress); else later = setTimeout(redress, todo[0] === 'poster' ? 350 : 30);
  }

  /* ---------- size ---------- */
  function measure() {
    if (!engine) return;
    W = view.clientWidth; H = view.clientHeight; dpr = Math.min(devicePixelRatio || 1, small.matches ? 1.75 : 2) * (slow ? .7 : 1);
    var under = hud.clientHeight ? Math.max(0, H - hud.clientHeight) : 0; engine.resize(W, H, dpr, under); end.classList.toggle('short', H - under < 720);
    var c = getComputedStyle(view), x = parseFloat(c.getPropertyValue('--sx')) || 0, y = parseFloat(c.getPropertyValue('--sy')) || 0;
    engine.setHero(-2 * x / W, -2 * y / H); engine.setZoom(far);
  }
  var far = 1;
  function hero() {       /* the shop stands in the room the form leaves free */
    var i = $('#st-intro'), sx = 0, sy = 0; far = 1;
    if (small.matches) { /* roof to ground the shop takes .57 of the height; stand it further off until it fits under the form */
      var used = i.offsetTop + i.offsetHeight + 8, h = view.clientHeight; far = Math.max(1, Math.min(1.75, .57 * h / (h - used - 8))); sy = Math.round(used + .308 * h / far - h / 2); }
    else { sx = Math.round((view.clientWidth - i.offsetLeft) / 2); far = Math.max(1, Math.min(1.5, .6 * view.clientHeight / (i.offsetLeft / 2 - 16))); }      /* ball to ball the shop is 1.2 heights wide */
    view.style.setProperty('--sx', sx + 'px'); view.style.setProperty('--sy', sy + 'px'); view.style.setProperty('--far', far.toFixed(3));
  }
  var lastW = 0;
  function resized() {
    if (engine && (innerWidth < innerHeight) !== tall && !document.activeElement.matches('#st-name')) { if (box.dataset.state === 'walk') leave(); hero(); turn(); return; }      /* a phone keyboard also makes the page short: that is not a turn */
    if (box.dataset.state === 'walk') {
      if (innerWidth === lastW && small.matches) return;           /* the phone's own bars sliding away is not a resize */
      lastW = innerWidth;
      length();
    }
    hero(); measure(); redress(); wake();
  }
  var step = 0;
  function length() { step = Math.round(Math.max(560, innerHeight) * LOOK_LEN); box.style.setProperty('--st-len', (step * 6 + Math.round(step * .5) + view.clientHeight) + 'px'); }
  var topOf = function () { return box.getBoundingClientRect().top + scrollY; };
  function target() { return Math.max(0, Math.min(6, (scrollY - topOf()) / step)); }
  var stop = function () { return tall ? .14 : .22; };      /* where the whole front of a shop is in view */
  function walkTo(t, how) { jump = true; scrollTo({ top: topOf() + t * step, behavior: how || 'auto' }); wake(); }

  /* ---------- the walk ---------- */
  function wake() { if (!raf && engine) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; if (!engine) return;
    var dt = last ? Math.min(.05, (now - last) / 1000) : .016; if (last && T !== 0) pace(now - last); last = now;
    if (box.dataset.state !== 'walk') { engine.draw(0); return; }
    var goal = target(), i = Math.floor(T);
    /* never walk through a door into a shop that has not arrived */
    for (var k = i + 1; k < 5; k++) if (!engine.ready(LOOKS[k][0])) { goal = Math.min(goal, k - .45); break; }
    var d = goal - T, most = (jump && Math.abs(d) > 1 ? 1.5 : SPEED) * dt, s = d * (1 - Math.exp(-dt / EASE));
    T += Math.max(-most, Math.min(most, s)); if (Math.abs(goal - T) < .0004) { T = goal; jump = false; }
    var r = view.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) engine.draw(T);
    label();
    if (T !== goal || goal !== target()) raf = requestAnimationFrame(tick); else last = 0;
  }
  function pace(ms) {       /* a slow phone gets fewer pixels, not fewer frames */
    if (slow || ms > 200) return; frames++; if (ms > 34) slow -= 1; else if (slow < 0) slow += .5;
    if (slow <= -24) { slow = 1; measure(); }
  }
  function label() {
    var at = T > 5.55 ? 5 : Math.min(4, Math.floor(T + .3)), dots = $('#st-dots').children;
    for (var i = 0; i < 5; i++) dots[i].firstChild.style.setProperty('--f', Math.max(0, Math.min(1, (T - i + .3) / .9)).toFixed(3));
    if (T > .12) hint.classList.add('off');
    if (at === 5) spots();
    if (at === shown) return; shown = at;
    bar.classList.toggle('off', at === 5); end.hidden = at !== 5;
    if (at < 5) { $('#st-look').textContent = LOOKS[at][1]; $('#st-line').textContent = LOOKS[at][2]; for (i = 0; i < 5; i++) dots[i].toggleAttribute('aria-current', i === at); }
  }
  function spots() { engine.spots().forEach(function (p, i) { var b = $('#st-picks').children[i]; b.style.cssText = 'left:' + p.x.toFixed(1) + 'px;top:' + p.y.toFixed(1) + 'px;width:' + p.w.toFixed(1) + 'px;height:' + p.h.toFixed(1) + 'px'; }); }

  function tell(look) { if (window.JTLShowcase) JTLShowcase.set({ name: typed(), biz: biz, look: look }); }
  function walk() {
    if (off() || failed) return calm();
    go.setAttribute('aria-busy', 'true'); input.blur();
    start3d().then(function () {
      go.removeAttribute('aria-busy'); more().catch(function () { fail(); });
      box.dataset.state = 'walk'; document.documentElement.classList.add('walking'); hud.hidden = false; hint.classList.remove('off'); shown = -1;
      scrollTo({ top: topOf(), behavior: 'auto' }); lastW = innerWidth; length(); measure(); redress(); T = 0; label(); wake();
      hud.focus({ preventScroll: true });      /* the next Tab is Leave */
      setTimeout(function () { if (scrollY <= topOf() + 4 && box.dataset.state === 'walk') scrollTo({ top: topOf() + step * .14, behavior: 'smooth' }); }, 700);     /* the first steps are ours */
    }).catch(function () { go.removeAttribute('aria-busy'); calm(); });
    tell();
  }
  function leave(to) {
    box.dataset.state = 'idle'; document.documentElement.classList.remove('walking'); hud.hidden = true; box.style.removeProperty('--st-len'); T = 0; hero(); measure(); redress(); wake();
    if (to) { to.scrollIntoView({ behavior: 'auto', block: 'start' }); } else scrollTo(0, 0);
  }

  /* ---------- calm: the same five, standing still ---------- */
  function calm() {
    document.documentElement.classList.remove('walking'); box.style.removeProperty('--st-len'); box.dataset.state = 'calm'; hud.hidden = true;
    var host = $('#st-calm'); host.hidden = false; host.replaceChildren();
    var h = document.createElement('h2'), p = document.createElement('p'); h.textContent = name() + ', five ways'; h.tabIndex = -1; p.textContent = 'Sample designs with your name on them. Open the one you like.'; host.append(h, p);
    var arts = LOOKS.map(function (l) {
      var a = document.createElement('article'), f = document.createElement('div'), i = new Image(), c = document.createElement('canvas'), r = document.createElement('div'), t = document.createElement('p'), b = document.createElement('b'), s = document.createElement('span'), o = document.createElement('button');
      f.className = 'st-shop'; i.src = 'world/stills/' + l[0] + '-' + biz + '.webp'; i.alt = 'A small shop in the ' + l[1] + ' look'; i.loading = 'lazy'; i.width = 1200; i.height = 800; c.width = 1200; c.height = 800; c.className = 'ph-no-capture'; f.append(i, c);
      r.className = 'st-row'; b.textContent = l[1]; s.textContent = l[2]; t.append(b, s); o.type = 'button'; o.className = 'btn'; o.textContent = 'Open this one'; o.setAttribute('aria-label', 'Open the ' + l[1] + ' website'); o.addEventListener('click', function (e) { tell(l[0]); JTLShowcase.open(e); });
      r.append(t, o); a.append(f, r); host.append(a); return c;
    });
    var back = document.createElement('button'); back.type = 'button'; back.className = 'btn st-quiet'; back.textContent = 'Change the name'; back.addEventListener('click', function () { host.hidden = true; box.dataset.state = 'idle'; hero(); input.focus(); }); host.append(back);
    tell(); scrollTo(0, 0); h.focus({ preventScroll: true });
    Promise.all([getTools(), photo(biz), fetch('world/stills/spots.json').then(function (r) { return r.json(); })]).then(function (r) {
      LOOKS.forEach(function (l, n) {
        var x = arts[n].getContext('2d'), k = r[2][l[0]], put = function (c, b) { x.drawImage(c, b[0] * 1200, b[1] * 800, b[2] * 1200, b[3] * 800); };
        put(JTLArt.site(l[0], { W: 1000, H: 625, safe: { w: .96, h: .96 }, biz: BIZ[biz], photos: r[1], name: name(), typed: !!typed() }), k.site);
        put(JTLArt.sign(l[0], name(), k.sign[2] * 3, k.sign[3] * 2), k.sign); if (k.initial) put(JTLArt.initial(name()), k.initial);
      });
    }).catch(function () {});
  }

  /* ---------- controls ---------- */
  LOOKS.forEach(function (l, i) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Shop ' + (i + 1) + ', ' + l[1]); b.appendChild(document.createElement('i')); b.addEventListener('click', function () { walkTo(i + (i ? stop() : .06)); }); $('#st-dots').appendChild(b);
    var p = document.createElement('button'), s = document.createElement('span'); p.type = 'button'; s.textContent = l[1]; p.setAttribute('aria-label', 'Open the ' + l[1] + ' website'); p.appendChild(s); p.addEventListener('click', function (e) { tell(l[0]); JTLShowcase.open(e); }); $('#st-picks').appendChild(p);
  });
  $('#st-form').addEventListener('submit', function (e) { e.preventDefault(); walk(); });
  var wait = 0; input.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(function () { redress(); tell(); }, 60); });
  input.addEventListener('focus', function () { if (!off()) more().catch(function () {}); }, { once: true });
  box.addEventListener('change', function (e) {
    if (e.target.name !== 'st-biz') return; biz = e.target.value; tell();
    if (engine) photo(biz).then(function (s) { S = s; if (engine) usePhotos().then(redress); }).catch(function () {});      /* no photos: the words still change */
  });
  $('#st-open').addEventListener('click', function (e) { tell(LOOKS[Math.min(4, Math.max(0, shown))][0]); JTLShowcase.open(e); });
  $('#st-x').addEventListener('click', function () { leave($('#try')); $('#play-h').tabIndex = -1; $('#play-h').focus({ preventScroll: true }); });
  addEventListener('scroll', function () { if (box.dataset.state === 'walk') wake(); }, { passive: true });
  addEventListener('resize', resized);
  document.addEventListener('keydown', function (e) {
    if (box.dataset.state !== 'walk' || document.querySelector('dialog[open]') || scrollY > topOf() + step * 6.4) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); walkTo(Math.min(6, Math.floor(target() + .95) + stop())); } else if (e.key === 'ArrowLeft') { e.preventDefault(); walkTo(Math.max(0, Math.ceil(target() - 1 - stop() - .001) + stop())); } else if (e.key === 'Escape') $('#st-x').click();
  });
  /* a mouse can pull the street, a finger just scrolls */
  view.addEventListener('pointerdown', function (e) {
    if (box.dataset.state !== 'walk' || e.pointerType !== 'mouse' || e.button || e.target.closest('button,a')) return;
    var y = e.clientY, x = e.clientX; view.setPointerCapture(e.pointerId); view.classList.add('drag');
    var move = function (v) { scrollBy(0, (y - v.clientY + x - v.clientX) * 2.4); y = v.clientY; x = v.clientX; };
    var up = function () { view.classList.remove('drag'); view.removeEventListener('pointermove', move); view.removeEventListener('pointerup', up); view.removeEventListener('pointercancel', up); };
    view.addEventListener('pointermove', move); view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  });

  if (has(new URLSearchParams(location.search).get('biz'))) { biz = new URLSearchParams(location.search).get('biz'); $('input[name=st-biz][value=' + biz + ']').checked = true; }
  function has(k) { return k !== null && Object.prototype.hasOwnProperty.call(BIZ, k); }
  hero(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (box.dataset.state === 'idle') { hero(); if (engine) { measure(); wake(); } } });
  var idle = window.requestIdleCallback || function (f) { setTimeout(f, 600); };
  function quiet() { if (off() || (navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || '')))) return;
    /* the first picture and the fonts are on screen first, then the 3D gets ready. Pressing "Walk in" never waits for this */
    var go = function () { requestAnimationFrame(function () { setTimeout(function () { idle(function () { start3d().catch(function () {}); }); }, 900); }); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
  }
  if (document.readyState === 'complete') quiet(); else addEventListener('load', quiet);
  window.JTLWalk = { at: function () { return T; }, engine: function () { return engine; }, to: walkTo };
})();
