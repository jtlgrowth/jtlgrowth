/* The pictures the street needs: a sign and a website for each look, drawn on canvas.
   The visitor's name is only ever drawn as letters (fillText). It never becomes HTML and never leaves the page. */
(function () {
  'use strict';
  var FONT = {
    poster: { sign: ['400', 'Anton'], body: ['700', 'Archivo'] }, index: { sign: ['600', 'Instrument Sans'], body: ['500', 'Instrument Sans'] },
    quiet: { sign: ['500', 'Cormorant Garamond'], body: ['400', 'Jost'] }, catalogue: { sign: ['700', 'Schibsted Grotesk'], body: ['500', 'Schibsted Grotesk'] },
    friendly: { sign: ['800', 'Figtree'], body: ['500', 'Figtree'] }
  };
  var CSS = 'https://fonts.googleapis.com/css2?family=Anton&family=Instrument+Sans:wght@500;600&family=Cormorant+Garamond:wght@400;500&family=Jost:wght@400;500&family=Schibsted+Grotesk:wght@500;700&family=Figtree:wght@500;700;800&display=swap';
  var f = function (w, px, fam) { return w + ' ' + px + 'px "' + fam + '",system-ui,sans-serif'; };
  function fonts() {
    if (!document.getElementById('street-fonts')) { var l = document.createElement('link'); l.id = 'street-fonts'; l.rel = 'stylesheet'; l.href = CSS; document.head.appendChild(l); l._r = new Promise(function (ok) { l.onload = l.onerror = ok; }); }
    return document.getElementById('street-fonts')._r.then(function () {
      var all = []; Object.keys(FONT).forEach(function (k) { [FONT[k].sign, FONT[k].body].forEach(function (x) { all.push(document.fonts.load(f(x[0], 40, x[1]), 'Aañ')); }); });
      return Promise.all(all).catch(function () {});
    });
  }
  function make(w, h) { var c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
  /* break words into at most n lines that fit w; false when they do not */
  function lines(x, text, w, n) {
    var out = [], cur = '';
    text.split(/\s+/).forEach(function (t) { var j = cur ? cur + ' ' + t : t; if (cur && x.measureText(j).width > w) { out.push(cur); cur = t; } else cur = j; });
    if (cur) out.push(cur);
    return out.length <= n && out.every(function (l) { return x.measureText(l).width <= w; }) ? out : false;
  }
  /* the biggest size at which the words fit the box */
  function fit(x, text, w, h, max, n, font, lead) {
    for (var px = max; px > 7; px *= .94) for (var k = 1; k <= n; k++) { x.font = f(font[0], px, font[1]); if (k * px * lead > h) continue; var l = lines(x, text, w, k); if (l) return { px: px, l: l }; }
    return { px: px, l: [text] };
  }
  function put(x, r, cx, cy, lead) { r.l.forEach(function (t, i) { x.fillText(t, cx, cy + (i - (r.l.length - 1) / 2) * r.px * lead); }); }

  /* ---- the sign over the door ---- */
  function sign(look, name, w, h) {
    var H = 256, W = Math.min(1600, H * w / h), c = make(W, H), x = c.getContext('2d'); x.textBaseline = 'middle'; x.textAlign = look === 'index' ? 'left' : 'center';
    var up = look === 'poster' || look === 'index' || look === 'quiet', t = up ? name.toLocaleUpperCase() : name, F = FONT[look].sign;
    if (look === 'quiet') x.letterSpacing = '10px'; if (look === 'index') x.letterSpacing = '-4px';
    var r = fit(x, t, W * .95, H * .96, look === 'poster' ? 236 : look === 'quiet' ? 150 : 190, 2, F, look === 'poster' ? 1.08 : 1.02);
    x.fillStyle = { poster: '#F9D908', index: '#F4F4F4', quiet: '#3A3226', catalogue: '#0F1B2D', friendly: '#181320' }[look];
    if (look === 'quiet' || look === 'friendly') { x.shadowColor = 'rgba(60,40,20,.28)'; x.shadowBlur = 5; x.shadowOffsetY = 4; }
    put(x, r, look === 'index' ? W * .025 : W / 2, H * .515, look === 'poster' ? 1.06 : 1); return c;
  }
  function initial(name) {
    var c = make(256, 256), x = c.getContext('2d'); x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = f('800', 170, 'Figtree');
    x.fillText((Array.from(name.trim())[0] || 'A').toLocaleUpperCase(), 128, 138); return c;
  }

  /* ---- the website on the doors. u = one css pixel of the visitor's own screen size ---- */
  function round(x, a, b, w, h, r) { x.beginPath(); x.roundRect(a, b, w, h, Math.min(r, w / 2, h / 2)); }
  function photo(x, img, a, b, w, h, r, filter) {
    if (!img) return; x.save(); if (r) { round(x, a, b, w, h, r); x.clip(); }
    var s = Math.max(w / img.width, h / img.height), iw = Math.min(w / s, img.width), ih = Math.min(h / s, img.height);      /* Safari draws nothing when the crop is a hair larger than the picture */
    x.drawImage(img, Math.max(0, (img.width - iw) / 2), Math.max(0, (img.height - ih) / 2), iw, ih, a, b, w, h);
    if (filter) filter(); x.restore();
  }
  function para(x, text, a, b, w, px, lead, font, n) { x.font = f(font[0], px, font[1]); var l = lines(x, text, w, 99) || [text]; l.slice(0, n || 9).forEach(function (t, i) { x.fillText(t, a, b + i * px * lead); }); return b + Math.min(l.length, n || 9) * px * lead; }
  function pill(x, text, cx, cy, h, bg, fg, font, px) { x.font = f(font[0], px, font[1]); var w = x.measureText(text).width + h * 1.1; x.fillStyle = bg; round(x, cx - w / 2, cy - h / 2, w, h, h); x.fill(); x.fillStyle = fg; x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, cx, cy + 1); x.restore(); return w; }
  function spark(x, cx, cy, r, w) { x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); for (var i = 0; i < 4; i++) { var a = i * Math.PI / 4; x.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.stroke(); }

  function site(look, o) {
    var c = make(o.W, o.H), x = c.getContext('2d'), tall = o.W < o.H, vw = tall ? 390 : 1280, sw = o.W * o.safe.w, sh = o.H * o.safe.h, u = sw / vw, vh = sh / u, ox = (o.W - sw) / 2, oy = (o.H - sh) / 2;
    var B = o.biz, P = o.photos, name = o.name, ex = ox / u, ey = oy / u, FW = vw + 2 * ex, FH = vh + 2 * ey, S = FONT[look].sign, T = FONT[look].body;
    var top = tall ? 62 : 74, bot = vh - (tall ? 132 : 118), pad = tall ? 20 : 40;      /* room for the page's own labels */
    x.setTransform(u, 0, 0, u, ox, oy); x.textBaseline = 'alphabetic';
    var fill = function (s) { x.fillStyle = s; x.fillRect(-ex, -ey, FW, FH); };
    if (look === 'poster') {
      fill('#F9D908'); var cy = (top + bot) / 2, g = tall ? 250 : Math.min(430, (bot - top) * .82);
      x.save(); x.translate(vw / 2, cy); x.rotate(Math.PI / 6); x.beginPath(); x.rect(-g / 2, -g / 2, g, g); x.clip(); x.rotate(-Math.PI / 6); photo(x, P.hero, -g * .72, -g * .72, g * 1.44, g * 1.44); x.restore();
      x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle';
      var words = (o.typed ? name : B.words.join(' ')).toLocaleUpperCase(), r = fit(x, words, vw - pad * 1.2, (bot - top) * (tall ? .62 : .66), tall ? 190 : 330, tall ? 4 : 2, S, 1.02); put(x, r, vw / 2, cy + r.px * .03, 1.02);
      x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#111'; x.font = 'italic ' + f('700', tall ? 17 : 21, 'Archivo'); x.fillText(tall ? B.line : name, pad, top + 14);
      if (!tall) { para(x, B.line, pad, bot - 24, 260, 20, 1.3, T, 2); x.strokeStyle = '#111'; spark(x, vw / 2, top + 6, 13, 2.4); x.textAlign = 'right'; x.fillText('MENU', vw - pad, top + 14); pill(x, B.action, vw - pad - 96, bot - 16, 54, '#111', '#F9D908', T, 17); }
      else pill(x, B.action, vw / 2, bot - 26, 52, '#111', '#F9D908', T, 16);
    } else if (look === 'index') {
      fill('#EFEEEA'); x.fillStyle = '#111'; x.textAlign = 'left'; x.letterSpacing = '-1px';
      var r2 = fit(x, name.toLocaleUpperCase(), vw - pad * 2 - 60, 64, tall ? 26 : 34, 1, S, 1); x.fillText(r2.l[0], pad, top + 16);
      var cols = [[B.items[0][0], B.items[1][0], B.items[2][0]], ['Our story', B.items[3][0], 'Questions'], ['Visit', 'Message us', B.action]], cw = (vw - pad * 2) / 3, px = tall ? 15 : 26, ly = top + (tall ? 58 : 74);
      x.letterSpacing = '-.4px'; cols.forEach(function (l, i) { var yy = ly; l.forEach(function (t) { yy = para(x, t, pad + i * cw, yy, cw - 10, px, 1.12, T, 2) + (tall ? 14 : 12); }); });
      var py = ly + (tall ? 142 : 122), ph = Math.max(120, bot - py + (tall ? 26 : 30)), mx = tall ? 8 : 14;
      photo(x, P.hero, mx, py, vw - mx * 2, ph, 22, function () {
        x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(mx, py, vw, ph); x.globalCompositeOperation = 'source-over';
        var q = x.createLinearGradient(0, py + ph * .25, 0, py + ph); q.addColorStop(0, 'rgba(0,0,0,.12)'); q.addColorStop(1, 'rgba(0,0,0,.85)'); x.fillStyle = q; x.fillRect(mx, py, vw, ph);
      });
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; var h1 = fit(x, B.line, vw - pad * 3, 130, tall ? 34 : 66, 3, T, 1.06); put(x, h1, vw / 2, py + ph - 34 - h1.l.length * h1.px * .53, 1.06);
    } else if (look === 'quiet') {
      photo(x, P.hero, -ex, -ey, FW, FH); var w = x.createRadialGradient(vw / 2, vh / 2, 0, vw / 2, vh / 2, Math.max(vw, vh) * .62); w.addColorStop(0, 'rgba(248,243,234,.93)'); w.addColorStop(1, 'rgba(248,243,234,.5)'); fill(w);
      x.fillStyle = '#1C201F'; x.strokeStyle = '#1C201F'; x.textAlign = 'center'; spark(x, vw / 2, top + 4, 12, 1.6); x.textBaseline = 'middle';
      x.letterSpacing = tall ? '2.4px' : '4px'; put(x, fit(x, name.toLocaleUpperCase(), vw - pad * 2 - (tall ? 40 : 300), 46, tall ? 17 : 21, 2, ['500', 'Jost'], 1.25), vw / 2, top + 42, 1.25); x.letterSpacing = '0px';
      var m = (top + bot) / 2 + 10; x.font = f('400', tall ? 82 : 150, 'Cormorant Garamond'); x.fillText('Welcome', vw / 2, m - (tall ? 56 : 58));
      x.textBaseline = 'alphabetic'; para(x, B.line + ' ' + B.sub, vw / 2, m + (tall ? 24 : 56), tall ? 320 : 520, tall ? 17 : 20, 1.6, T, 6);
      x.textBaseline = 'middle'; x.font = f('400', tall ? 16 : 18, 'Jost'); x.lineWidth = 1.1; round(x, vw / 2 - 108, bot - 34, 216, 52, 30); x.stroke(); x.fillText('Discover more', vw / 2, bot - 7);
    } else if (look === 'catalogue') {
      fill('#F4F4F2'); x.fillStyle = '#161616'; x.textAlign = 'left'; x.textBaseline = 'middle';
      var nw = tall ? vw - pad * 2 : vw * .52, rr = fit(x, name, nw, 44, tall ? 27 : 32, 1, S, 1); x.font = 'italic ' + x.font; x.fillText(rr.l[0], pad, top + 8);
      if (!tall) { pill(x, 'Shop      Visit', vw - pad - 220, top + 8, 48, '#E4E3DE', '#161616', T, 17); pill(x, B.action.split(' ')[0], vw - pad - 62, top + 8, 48, '#A9C9F5', '#111', T, 17); }
      var q1 = tall ? { a: 12, b: top + 38, w: vw - 24, h: bot - top - 158 } : { a: vw * .4, b: top + 48, w: vw * .6 - pad, h: bot - top - 38 };
      x.fillStyle = '#E4E3DE'; round(x, q1.a, q1.b, q1.w, q1.h, 24); x.fill(); var ins = tall ? 8 : 20; photo(x, P[1], q1.a + ins, q1.b + ins, q1.w - 2 * ins, q1.h - 2 * ins, 14);
      x.fillStyle = '#161616'; x.textBaseline = 'alphabetic'; x.letterSpacing = '-1px';
      if (tall) { x.font = f('500', 36, 'Schibsted Grotesk'); x.fillText(B.items[0][0], 16, q1.b + q1.h + 48); x.letterSpacing = '0px'; x.fillStyle = '#5B5B57'; para(x, B.items[0][1], 16, q1.b + q1.h + 80, vw - 40, 17, 1.4, T, 2); }
      else { var mid = (q1.b * 2 + q1.h) / 2; x.fillStyle = '#5B5B57'; para(x, B.line, pad, q1.b + 26, vw * .3, 19, 1.4, T, 2); x.fillStyle = '#161616'; var e = para(x, B.items[0][0], pad, mid, vw * .34, 62, 1.04, T, 2); x.letterSpacing = '0px'; x.fillStyle = '#5B5B57'; para(x, B.items[0][1], pad, e - 10, vw * .3, 20, 1.4, T, 2); x.fillStyle = 'rgba(91,91,87,.6)'; para(x, B.items[1][0], pad, q1.b + q1.h - 10, vw * .34, 32, 1.1, T, 1); }
    } else {
      var gg = x.createLinearGradient(0, -ey, 0, vh + ey); gg.addColorStop(0, '#F0DFFE'); gg.addColorStop(1, '#FEE4EA'); fill(gg);
      var R = tall ? Math.min(300, (bot - top) * .46) : Math.min(470, bot - top), cx = tall ? vw / 2 : vw * .27, cyy = tall ? top + R / 2 + 4 : (top + bot) / 2;
      [[38, -6, -31, 'hero'], [27, 31, -13, 1], [31, 19, 28, 2], [25, -24, 27, 3], [22, -35, -4, 4]].forEach(function (d) {
        var s = d[0] * R / 100, a = cx + d[1] * R / 100 - s / 2, b = cyy + d[2] * R / 100 - s / 2; x.save(); x.shadowColor = 'rgba(60,30,90,.25)'; x.shadowBlur = 30 * u; x.shadowOffsetY = 12 * u; x.fillStyle = '#fff'; round(x, a - 4, b - 4, s + 8, s + 8, s); x.fill(); x.restore(); photo(x, P[d[3]], a, b, s, s, s);
      });
      var bl = R * .125; x.fillStyle = '#111'; x.beginPath(); x.ellipse(cx, cyy, bl * 1.03, bl * .96, .5, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = f('800', bl * .95, 'Figtree'); x.fillText((Array.from(name.trim())[0] || 'A').toLocaleUpperCase(), cx, cyy + bl * .05);
      var tx = tall ? vw / 2 : vw * .73, tw = tall ? vw - 48 : 470, ty = tall ? cyy + R / 2 + 34 : cyy - 128; x.fillStyle = '#181320';
      put(x, fit(x, name, tw, 40, tall ? 22 : 28, 1, ['700', 'Figtree'], 1), tx, ty, 1); x.letterSpacing = '-1px';
      var hh = fit(x, B.line, tw, tall ? 84 : 200, tall ? 37 : 62, 3, S, 1.08); put(x, hh, tx, ty + (tall ? 24 : 38) + hh.l.length * hh.px * .54, 1.08); x.letterSpacing = '0px';
      var by = ty + (tall ? 24 : 38) + hh.l.length * hh.px * 1.08; if (!tall) { x.fillStyle = '#574F63'; x.textBaseline = 'alphabetic'; by = para(x, B.sub, tx, by + 40, 420, 19, 1.5, T, 3); }
      x.save(); x.shadowColor = 'rgba(60,30,90,.2)'; x.shadowBlur = 26 * u; x.shadowOffsetY = 10 * u; pill(x, B.action, tx, by + (tall ? 42 : 34), 56, '#fff', '#111', ['700', 'Figtree'], 18); x.restore();
    }
    return c;
  }
  window.JTLArt = { fonts: fonts, sign: sign, initial: initial, site: site };
})();
