/* Sample business websites. One content set per business, five looks (each its own layout) plus
   the "before". Read by /work/looks/ inside a frame, or opened on its own as a full preview.
   Every business here is made up and labelled "Sample design": no prices, ratings or counts. */
(function () {
  'use strict';
  var IMG = '/work/looks/img/';
  var BIZ = window.JTLSamples;
  var FONTS = {
    poster: 'Anton&family=Archivo:wght@500;700',
    index: 'Instrument+Sans:wght@400;500;600',
    quiet: 'Cormorant+Garamond:ital,wght@0,400;0,500;1,500&family=Jost:wght@400;500',
    catalogue: 'Schibsted+Grotesk:ital,wght@0,400;0,500;0,700;1,700',
    friendly: 'Figtree:wght@400;500;700;800',
    before: ''
  };
  var svg = function (d, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 20) + '" height="' + (s || 20) + '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var I = {
    menu: svg('<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>'),
    x: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    left: svg('<path d="m15 18-6-6 6-6"/>'), right: svg('<path d="m9 18 6-6-6-6"/>'),
    ne: svg('<path d="M7 7h10v10"/><path d="M7 17 17 7"/>'),
    spark: svg('<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/>', 26)
  };
  var img = function (b, n, alt, cls) { return '<img class="' + (cls || '') + '" src="' + IMG + b + '-' + n + '.webp" alt="' + alt + '" decoding="async">'; };
  /* the business name may be typed by a visitor: markup only holds an empty slot, nameIn() fills it with textContent */
  var N = '<span data-name></span>';
  var act = function (b, cls) { return '<button type="button" class="' + cls + '" data-sample>' + b.action + '</button>'; };
  var foot = function (b) { return '<footer class="foot">' + N + '<span>Sample design by JTL Growth</span></footer>'; };

  var LOOKS = {
    /* 1. Poster: the words are the picture. Flat colour, type across the page, one tilted photo behind it. */
    poster: function (b, k) {
      return '<div class="po"><header class="po-top"><span class="po-brand" data-name></span><span class="po-mark">' + I.spark + '</span><button type="button" class="po-link" data-go="list">Menu</button></header>' +
        '<section class="po-hero"><div class="po-gem">' + img(k, 'hero', b.hero) + '</div>' +
        (typed ? '<h1 class="po-typed" data-name></h1>' : '<h1><span>' + b.words[0] + '</span> <span>' + b.words[1] + '</span></h1>') +
        '<div class="po-base"><p>' + b.line + '</p><p class="po-sub">' + b.sub + '</p>' + act(b, 'po-btn') + '</div></section>' +
        '<section class="po-list" data-id="list">' + b.items.map(function (it, i) {
          return '<article><h2>' + it[0] + '</h2><p>' + it[1] + '</p>' + img(k, i + 1, it[0]) + '</article>'; }).join('') + '</section>' +
        '<section class="po-visit"><h2>Come by</h2><p>' + b.visit + '</p>' + act(b, 'po-btn') + '</section>' + foot(b) + '</div>';
    },
    /* 2. Index: the menu is the hero. Three columns of links, then one wide picture that carries the headline. */
    index: function (b, k) {
      var col = function (a) { return '<ul>' + a.map(function (t) { return '<li><button type="button" data-go="' + t[1] + '">' + t[0] + '</button></li>'; }).join('') + '</ul>'; };
      return '<div class="ix"><header class="ix-top"><span class="ix-logo" data-name></span><button type="button" class="ix-ico" data-go="visit" aria-label="Contact">' + I.ne + '</button></header>' +
        '<nav class="ix-cols" aria-label="Sample menu">' +
        col(b.items.slice(0, 3).map(function (i) { return [i[0], 'list']; })) +
        col([['Our story', 'story'], [b.items[3][0], 'list'], ['Questions', 'story']]) +
        col([['Visit', 'visit'], ['Message us', 'visit'], [b.action, 'visit']]) + '</nav>' +
        '<section class="ix-panel">' + img(k, 'hero', b.hero) + '<h1>' + b.line + '</h1></section>' +
        '<section class="ix-story" data-id="story"><p>' + b.sub + '</p></section>' +
        '<section class="ix-table" data-id="list"><h2>' + b.listTitle + '</h2>' + b.items.map(function (it, i) {
          return '<article>' + img(k, i + 1, it[0]) + '<h3>' + it[0] + '</h3><p>' + it[1] + '</p></article>'; }).join('') + '</section>' +
        '<section class="ix-visit" data-id="visit"><h2>Say hello</h2><p>' + b.visit + '</p>' + act(b, 'ix-btn') + '</section>' + foot(b) + '</div>';
    },
    /* 3. Quiet: one full picture, a centred welcome, and a serif menu that slides in from the side. */
    quiet: function (b, k) {
      return '<div class="qt"><section class="qt-hero">' + img(k, 'hero', b.hero, 'qt-bg') +
        '<header class="qt-top"><button type="button" class="qt-menu" data-drawer="open" aria-expanded="false">' + I.menu + '<span>Menu</span></button>' +
        '<span class="qt-brand">' + I.spark + '<b data-name></b></span><button type="button" class="qt-menu qt-r" data-go="visit"><span>Visit</span></button></header>' +
        '<div class="qt-mid"><h1>Welcome</h1><p>' + b.line + ' ' + b.sub + '</p></div>' +
        '<div class="qt-bot"><button type="button" class="qt-pill" data-go="list">' + I.left + '<span>Discover more</span>' + I.right + '</button></div></section>' +
        '<aside class="qt-drawer" aria-label="Sample menu" inert><button type="button" class="qt-close" data-drawer="close" aria-label="Close menu">' + I.x + '</button>' +
        '<button type="button" data-go="list">' + b.listTitle + '</button><button type="button" data-go="visit">Visit us</button><button type="button" data-sample>' + b.action + '</button></aside>' +
        '<div class="qt-shade" data-drawer="close"></div>' +
        '<section class="qt-list" data-id="list">' + b.items.map(function (it, i) {
          return '<article>' + img(k, i + 1, it[0]) + '<div><h2>' + it[0] + '</h2><p>' + it[1] + '</p></div></article>'; }).join('') + '</section>' +
        '<section class="qt-visit" data-id="visit"><h2>Visit us</h2><p>' + b.visit + '</p>' + act(b, 'qt-btn') + '</section>' + foot(b) + '</div>';
    },
    /* 4. Catalogue: one product at a time on a big card, its name low on the left, pill menu top right. */
    catalogue: function (b, k) {
      return '<div class="ct"><header class="ct-top"><span class="ct-brand" data-name' + (typed ? '' : '="first"') + '></span><nav class="ct-pills" aria-label="Sample menu"><button type="button" data-go="list">Shop</button><button type="button" data-go="visit">Visit</button><button type="button" class="ct-blue" data-sample>' + b.action.split(' ')[0] + '</button></nav></header>' +
        '<section class="ct-hero"><div class="ct-text"><p class="ct-kick">' + b.line + '</p><h1 data-ct="name">' + b.items[0][0] + '</h1><p data-ct="line">' + b.items[0][1] + '</p><p class="ct-next" data-ct="next">' + b.items[1][0] + '</p></div>' +
        '<div class="ct-card">' + img(k, 1, b.items[0][0], 'ct-pic') + '<span class="ct-cap" data-ct="cap">' + b.items[0][0] + '</span>' +
        '<span class="ct-nav"><button type="button" data-step="-1" aria-label="Previous item">' + I.left + '</button><button type="button" data-step="1" aria-label="Next item">' + I.right + '</button></span></div></section>' +
        '<section class="ct-grid" data-id="list"><h2>' + b.listTitle + '</h2><div>' + b.items.map(function (it, i) {
          return '<article>' + img(k, i + 1, it[0]) + '<h3>' + it[0] + '</h3><p>' + it[1] + '</p></article>'; }).join('') + '</div></section>' +
        '<section class="ct-visit" data-id="visit"><div><h2>' + b.words.join(' ') + ', close by.</h2><p>' + b.sub + ' ' + b.visit + '</p></div>' + act(b, 'ct-btn') + '</section>' + foot(b) + '</div>';
    },
    /* 5. Friendly: soft colour, photos in circles that bloom out of one mark, one white button. */
    friendly: function (b, k) {
      var ring = ['hero', 1, 2, 3, 4].map(function (n, i) { return '<span class="fr-dot fr-d' + i + '">' + img(k, n, '') + '</span>'; }).join('');
      return '<div class="fr"><section class="fr-hero"><div class="fr-ring" aria-hidden="true">' + ring + '<span class="fr-blob" data-name="initial"></span></div>' +
        '<div class="fr-copy"><p class="fr-name" data-name></p><h1>' + b.line + '</h1><p>' + b.sub + '</p>' + act(b, 'fr-btn') + '<button type="button" class="fr-link" data-go="list">See what we do</button></div></section>' +
        '<section class="fr-list" data-id="list"><h2>' + b.listTitle + '</h2>' + b.items.map(function (it, i) {
          return '<article>' + img(k, i + 1, it[0]) + '<div><h3>' + it[0] + '</h3><p>' + it[1] + '</p></div></article>'; }).join('') + '</section>' +
        '<section class="fr-visit" data-id="visit"><div><h2>Say hi</h2><p>' + b.visit + '</p>' + act(b, 'fr-btn fr-dark') + '</div></section>' + foot(b) + '</div>';
    },
    /* The "before": the usual do-it-yourself page. Fixed 980px wide, so a phone shows it tiny. */
    before: function (b, k) {
      return '<div class="bf" role="img" aria-label="Before: a typical template page"><div class="bf-page" aria-hidden="true"><div class="bf-bar"><b data-name></b><span>Home | About Us | Products | Gallery | Blog | Testimonials | Careers | Contact</span></div>' +
        '<div class="bf-hero"><h1>Welcome to ' + N + '!</h1><p>' + b.sub + ' We are committed to providing quality products and services to our valued customers. Please browse our website to learn more about what we have to offer. ' + b.visit + '</p>' + img(k, 'hero', '') + '<p><span class="bf-btn">Click Here</span> <span class="bf-btn">Read More</span> <span class="bf-btn">Learn More</span></p></div>' +
        '<div class="bf-row">' + b.items.slice(0, 3).map(function (it, i) { return '<div>' + img(k, i + 1, '') + '<h3>' + it[0] + '</h3><p>' + it[1] + ' <u>read more...</u></p></div>'; }).join('') + '</div>' +
        '<div class="bf-foot">Copyright &copy; ' + N + '. All Rights Reserved. | Privacy Policy | Sitemap</div></div></div>';
    }
  };

  var root = document.getElementById('root'), toast = document.getElementById('toast');
  if (typeof SETTINGS !== 'undefined' && !SETTINGS.behavior.animations) document.documentElement.setAttribute('data-anim', 'off');
  var q = new URLSearchParams(location.search);
  var embed = q.get('embed') === '1';
  var mini = q.get('mini') === '1';
  if (mini) document.documentElement.classList.add('mini');
  var pick = function (v, set, d) { return Object.prototype.hasOwnProperty.call(set, v) ? v : d; };
  var state = { look: pick(q.get('look'), LOOKS, 'poster'), biz: pick(q.get('biz'), BIZ, 'bakery'), mode: q.get('mode') === 'dark' ? 'dark' : 'light' };

  function fontReady(look) {
    var f = FONTS[look];
    if (!f) return Promise.resolve();
    var id = 'font-' + look, link = document.getElementById(id);
    if (link) return link._ready;
    link = document.createElement('link');
    link.id = id; link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + f + '&display=swap';
    link._ready = new Promise(function (res) { link.onload = res; link.onerror = res; });
    document.head.appendChild(link);
    return link._ready;
  }
  function imagesReady(biz) {
    return Promise.all(['hero', 1, 2, 3, 4].map(function (n) {
      var i = new Image(); i.src = IMG + biz + '-' + n + '.webp';
      return i.decode ? i.decode().catch(function () {}) : Promise.resolve();
    }));
  }
  /* a change never waits more than 250ms for fonts or photos: it must answer under 400ms */
  function soon(p) { return Promise.race([p, new Promise(function (r) { setTimeout(r, 250); })]); }

  var typed = '';      /* the visitor's own name, from the page around this one. Never in the address, never stored */
  function nameIn(b) {
    var name = typed || b.name;
    Array.prototype.forEach.call(root.querySelectorAll('[data-name]'), function (el) {
      var k = el.getAttribute('data-name');
      el.textContent = k === 'initial' ? (Array.from(name)[0] || '').toLocaleUpperCase() : k === 'first' ? name.split(' ')[0] : name;
    });
    var h = root.querySelector('.po-typed'); if (!h) return;
    var size = function () { h.style.fontSize = ''; var box = h.parentNode, px = Math.min(innerWidth * (innerWidth > 700 ? .2 : .46), innerHeight * .44), most = innerHeight * (innerHeight < 560 ? .5 : .56);
      for (; px > 20; px *= .93) { h.style.fontSize = px + 'px'; if (h.scrollWidth <= box.clientWidth && h.offsetHeight <= most) break; } };
    size(); if (document.fonts) document.fonts.load('40px Anton').then(size, size); fitName = size;
  }
  var fitName = null;
  function paint() {
    var b = BIZ[state.biz]; fitName = null;
    document.documentElement.setAttribute('data-mode', state.look === 'before' ? 'light' : state.mode);
    document.documentElement.setAttribute('data-look', state.look);
    root.innerHTML = LOOKS[state.look](b, state.biz);
    nameIn(b);
    if (mini) Array.prototype.forEach.call(root.querySelectorAll('button,a'), function (el) { el.tabIndex = -1; });
    document.title = 'Sample design: ' + state.look + ' look';
    fit();
    var back = document.getElementById('ribbon-back');
    back.href = '/work/looks/?look=' + (state.look === 'before' ? 'poster' : state.look) + '&biz=' + state.biz;
  }
  function fit() {
    if (fitName) fitName();
    var p = root.querySelector('.bf-page');
    if (!p) return;
    var s = Math.min(1, document.documentElement.clientWidth / 980);
    p.style.transform = 'scale(' + s + ')';
    p.parentNode.style.height = (p.offsetHeight * s) + 'px';
  }
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);

  function change(next, anim, renamed) {
    var sameLook = next.look === state.look;
    state = next;
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var go = function () { paint(); if (sameLook && !renamed) return; window.scrollTo(0, 0); };
    if (!anim || still || !document.startViewTransition) { go(); return; }
    document.documentElement.setAttribute('data-anim', anim);
    var v = document.startViewTransition(go), skip = function () {};      /* a newer change cuts the older one short: fine, not an error */
    v.ready.catch(skip); v.finished.catch(skip);
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'look:set') return;
    var d = e.data, t = performance.now(), was = typed;
    typed = typeof d.name === 'string' ? d.name.slice(0, 32) : '';
    var next = { look: pick(d.look, LOOKS, state.look), biz: pick(d.biz, BIZ, state.biz), mode: d.mode === 'dark' ? 'dark' : 'light' };
    soon(Promise.all([fontReady(next.look), imagesReady(next.biz)])).then(function () {
      change(next, d.anim, was !== typed);
      parent.postMessage({ type: 'look:done', id: d.id, ms: Math.round(performance.now() - t) }, location.origin);
    });
  });

  var toastTimer;
  function say(t) {
    toast.textContent = t; toast.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('on'); }, 3200);
  }
  function drawer(open) {
    var qt = root.querySelector('.qt'); if (!qt) return;
    qt.classList.toggle('open', open);
    var d = qt.querySelector('.qt-drawer'), m = qt.querySelector('[data-drawer="open"]');
    d.inert = !open; m.setAttribute('aria-expanded', String(open));
    (open ? d.querySelector('.qt-close') : m).focus({ preventScroll: true });
  }
  var step = 0;
  function flip(dir) {
    var b = BIZ[state.biz], n = b.items.length;
    step = (step + dir + n) % n;
    var set = function (k, v) { root.querySelector('[data-ct="' + k + '"]').textContent = v; };
    set('name', b.items[step][0]); set('line', b.items[step][1]); set('cap', b.items[step][0]); set('next', b.items[(step + 1) % n][0]);
    var pic = root.querySelector('.ct-pic');
    pic.src = IMG + state.biz + '-' + (step + 1) + '.webp'; pic.alt = b.items[step][0];
    pic.classList.remove('wipe'); void pic.offsetWidth; pic.classList.add('wipe');
  }
  root.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go],[data-sample],[data-drawer],[data-step]');
    if (!el) return;
    if (el.hasAttribute('data-step')) return flip(Number(el.getAttribute('data-step')));
    if (el.hasAttribute('data-drawer')) return drawer(el.getAttribute('data-drawer') === 'open');
    if (el.hasAttribute('data-sample')) return say('This is a sample design. On a real site this button takes the order or booking.');
    var t = root.querySelector('[data-id="' + el.getAttribute('data-go') + '"]');
    if (root.querySelector('.qt.open')) drawer(false);
    if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (root.querySelector('.qt.open')) drawer(false); else if (embed) parent.postMessage({ type: 'look:escape' }, location.origin); } });

  if (!embed) document.getElementById('ribbon').hidden = false;
  fontReady(state.look);
  paint();
  if (embed) parent.postMessage({ type: 'look:ready' }, location.origin);
})();
