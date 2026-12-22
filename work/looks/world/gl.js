/* The street: five shops, one camera that only moves forward. Raw WebGL2, no library.
   The shops were modelled and lit in Blender; this file only places the parts and moves the camera.
   Nothing here talks to a server except to fetch the shop files. */
(function () {
  'use strict';
  var LOOKS = ['poster', 'index', 'quiet', 'catalogue', 'friendly'];
  var SKY = {            /* world colour at eye level, and a touch lighter above */
    poster: ['#F9D908', '#FBE233'], index: ['#E3E1DC', '#F0EFEB'], quiet: ['#EFE3CF', '#F8F0E2'],
    catalogue: ['#BCD5F6', '#DCE9FB'], friendly: ['#EBD5FA', '#FEE4EA'], street: ['#121212', '#1C1C1F']
  };
  var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var smooth = function (v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  var mix = function (a, b, t) { return a + (b - a) * t; };

  /* ---- 4x4 matrices, column major ---- */
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  /* move to p, turn (y then z), scale around its own centre c */
  function place(p, ry, rz, s, c) {
    var cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    var m = [cy * cz * s, sz * s, -sy * cz * s, 0, -cy * sz * s, cz * s, sy * sz * s, 0, sy * s, 0, cy * s, 0, 0, 0, 0, 1];
    c = c || [0, 0, 0];
    m[12] = p[0] + c[0] - (m[0] * c[0] + m[4] * c[1] + m[8] * c[2]);
    m[13] = p[1] + c[1] - (m[1] * c[0] + m[5] * c[1] + m[9] * c[2]);
    m[14] = p[2] + c[2] - (m[2] * c[0] + m[6] * c[1] + m[10] * c[2]);
    return new Float32Array(m);
  }
  function view(eye, at) {
    var z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  /* smooth curve through points that never turns back (Fritsch and Carlson) */
  function curve(xs, ys) {
    var n = xs.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m.push(d[0]); for (i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])); m.push(d[n - 2]);
    return function (x) {
      x = clamp(x, xs[0], xs[n - 1]); var k = 0; while (k < n - 2 && x > xs[k + 1]) k++;
      var h = xs[k + 1] - xs[k], t = (x - xs[k]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
    };
  }

  var VS_MESH = '#version 300 es\nlayout(location=0) in vec3 p;layout(location=1) in vec2 t;uniform mat4 vp,m;uniform float s;out vec2 u;void main(){u=vec2(t.x*.5+.5,.5-t.y*.5);gl_Position=vp*m*vec4(p*s,1.);}';
  var FS_MESH = '#version 300 es\nprecision mediump float;in vec2 u;uniform sampler2D tx;uniform vec3 tint;uniform float k;out vec4 o;void main(){o=vec4(mix(tint,texture(tx,u).rgb,k),1.);}';
  var VS_QUAD = '#version 300 es\nlayout(location=0) in vec2 q;uniform mat4 vp,m;uniform vec4 box,crop;out vec2 u,l;void main(){l=q;u=crop.xy+(q*vec2(1.,-1.)*.5+.5)*crop.zw;gl_Position=vp*m*vec4(box.xy+q*box.zw*.5,0.,1.);}';
  /* r: corner radius, 1 = circle. fade: soft round edge for the pools of light */
  var FS_QUAD = '#version 300 es\nprecision mediump float;in vec2 u,l;uniform sampler2D tx;uniform vec4 tint;uniform float a,r,soft;out vec4 o;void main(){vec4 c=mix(texture(tx,u),vec4(tint.rgb,1.),tint.a);float e=1.;if(r>0.){vec2 q=abs(l)-1.+r;float d=length(max(q,0.))-r;float w=fwidth(d);e=1.-smoothstep(-w,w,d);}if(soft>0.){float g=clamp(1.-length(l),0.,1.);e=g*g*soft;}o=c*a*e;}';
  var VS_FULL = '#version 300 es\nlayout(location=0) in vec2 q;out vec2 u;void main(){u=q;gl_Position=vec4(q,.9999,1.);}';
  var FS_SKY = '#version 300 es\nprecision highp float;in vec2 u;uniform vec3 a,b;uniform float h;out vec4 o;void main(){float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;o=vec4(mix(a,b,smoothstep(h,1.1,u.y))+n/200.,1.);}';
  /* the baked ground, shown only as how much darker than the open floor it is */
  var FS_GROUND = '#version 300 es\nprecision mediump float;in vec2 u,l;uniform sampler2D tx;uniform vec3 far;uniform float a;out vec4 o;void main(){vec3 c=min(texture(tx,u).rgb/far,1.02);float e=smoothstep(1.,.6,max(abs(l.x),abs(l.y)));o=vec4(mix(vec3(1.),c,a*e),1.);}';

  function create(canvas, opt) {
    var gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !opt.anyGpu });
    if (!gl) return null;
    var base = opt.base, variant = opt.variant, tall = variant === 'tall';
    var A = {}, shops = {}, T = 0, W = 1, H = 1, ratio = 1, dead = false, hero = [0, 0], out = {};

    function program(vs, fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader');
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
      return { p: p, u: u };
    }
    var pMesh = program(VS_MESH, FS_MESH), pQuad = program(VS_QUAD, FS_QUAD), pSky = program(VS_FULL, FS_SKY), pGround = program(VS_QUAD, FS_GROUND);
    var quad = gl.createVertexArray(); gl.bindVertexArray(quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    function texture(src, old) {
      var t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    }
    var none = texture(null);

    function load(look) {
      if (A[look]) return A[look];
      var f = base + look + '-' + variant;
      return (A[look] = Promise.all([
        fetch(f + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
        fetch(f + '.bin').then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }),
        image(f + (opt.small ? '-s' : '') + '.webp'), image(f + '-ground.webp')
      ]).then(function (d) {
        if (dead) return;
        var j = d[0], vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Int16Array(d[1], 0, j.verts * 5), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 10, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.SHORT, true, 10, 6);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(d[1], j.verts * 10, j.idx), gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        var max = {}; j.parts.concat(j.planes).forEach(function (p) { max[p.group] = Math.max(max[p.group] || 1, p.order); });
        j.parts.forEach(function (p, i) { p.at = p.order / max[p.group]; p.spin = ((i * 7 % 5) - 2) * .09; });
        j.planes.forEach(function (p) {     /* a picture rides on the part right behind it */
          p.at = p.order / max[p.group]; var best = 1e9;
          j.parts.forEach(function (q) { if (q.group !== p.group || q.move === 'fixed' || q.order > p.order) return; var e = Math.hypot(q.c[0] - p.x, q.c[1] - p.y) + Math.abs(q.c[2] - p.z); if (e < best) { best = e; p.on = q; } });
        });
        shops[look] = { j: j, vao: vao, tex: texture(d[2]), ground: texture(d[3]), sky: SKY[look].map(rgb), far: corner(d[3]) };
        geometry();
        return shops[look];
      }));
    }
    function corner(img) {     /* the open floor, far from the shop */
      var c = document.createElement('canvas'); c.width = c.height = 1; var x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 2, img.height - 40, 30, 30, 0, 0, 1, 1); var d = x.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255];
    }

    /* ---- pictures the page draws: signs, sites, photos ---- */
    var art = {};       /* art[look] = {sign, site, initial}; art.photo = {hero,1..4} */
    LOOKS.forEach(function (l) { art[l] = {}; }); art.photo = {};
    function setArt(look, kind, source) { var o = art[look]; o[kind] = texture(source, o[kind]); }
    function setPhoto(n, img) { art.photo[n] = { t: texture(img, art.photo[n] && art.photo[n].t), a: img.width / img.height }; }

    /* ---- the walk ---- */
    var fov = 1, dFill = 4, GAP = 3.6, START = tall ? 17.5 : 15.5, path = null, open = tall ? [2.4, 4.7, .3] : [4.8, 3, .3], END = 0, FIT = 30, bars = 0, AIM = 5.6;
    var EYE = open[2] + open[1] / 2;
    var KEYS = [0, .4, .66, 1];
    var ROW = tall ? [[-6.1, 13.2, -3], [0, 13.2, -4], [6.1, 13.2, -3], [-3.2, 0, 1], [3.2, 0, 1]] : [[-11.6, 7.4, -7], [-6.3, 0, 2], [0, 7.4, -8], [6.3, 0, 2], [11.6, 7.4, -7]];
    function geometry() {
      fov = (tall ? 50 : 40) * Math.PI / 180;
      var th = Math.tan(fov / 2), a = W / H;
      dFill = Math.min(open[1] / 2 / th, open[0] / 2 / (th * a)) - .06;
      var L = START + GAP, xs = [], ys = [];
      for (var i = 0; i < 5; i++) [START, dFill, dFill * .9].forEach(function (d, k) { xs.push(i + KEYS[k]); ys.push(-i * L + d); });
      /* on a phone the two rows (25 units high) sit between the top buttons and the question under them */
      var head = 64, foot = (H - bars < 720 ? 158 : 240) + bars, room = Math.max(.3, 1 - (head + foot) / H);
      FIT = tall ? Math.max(9.6 / (th * a), 12.5 / (th * room)) : Math.max(18.6 / (th * a), 9.6 / th);
      AIM = tall ? 12 - (foot - head) / H * th * FIT : 5.6;
      END = -5 * L + START - 5;
      xs.push(5, 6); ys.push(-5 * L + START, END);
      path = curve(xs, ys); out.L = L;
    }
    function camera(t) {
      var i = Math.min(5, Math.floor(t)), u = t - i, z = path(t), L = out.L, eye, at;
      if (i < 5) {
        var side = i % 2 ? 1 : -1, near = smooth(u / KEYS[1]), lift = 1 - near;
        var bend = Math.sin(Math.PI * clamp(u / KEYS[1], 0, 1)); bend *= bend;
        var first = i === 0 ? smooth(1 - u / .3) : 0;
        eye = [side * bend * (tall ? 2.0 : 3.4) + first * (tall ? 1.2 : 2.6), EYE + lift * (tall ? .3 : .7) - (i ? 0 : 0), z];
        var tz = Math.min(-i * L, z - .5);
        at = [0, mix(EYE, (tall ? 4.0 : 2.75), smooth(lift * 1.25)), tz];
        /* past the door the eyes are already on the next shop */
        var pass = smooth((u - .7) / .3);
        if (pass > 0) at = [0, mix(EYE, tall ? 4.0 : 2.75, pass), mix(Math.min(-i * L, z - 4), -(i + 1) * L, pass)];
        if (pass > 0) eye[1] = mix(EYE, EYE + (tall ? .3 : .7), pass);
      } else {
        var e = smooth(u);
        eye = [0, mix(EYE + (tall ? .3 : .7), tall ? AIM + 1.8 : 8, e), z];
        at = [0, mix(tall ? 4 : 2.75, AIM, e), mix(-5 * L, END - FIT, e)];
      }
      return { eye: eye, at: at };
    }

    var zoom = 1, light = 1;      /* light: the finale comes up out of the dark as a whole */
    /* one finished shop, seen straight on: the pictures of the calm version are made with this. Gives back where the name and the site sit */
    function still(i) {
      var th = Math.tan(20 * Math.PI / 180), a = W / H, d = tall ? 21 : 15.2, ey = 3.1, n = .08, f = 140, sky = SKY[LOOKS[i]].map(rgb), j = shops[LOOKS[i]].j, spot = {};
      var VP = mul(new Float32Array([1 / (th * a), 0, 0, 0, 0, 1 / th, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]), view([0, ey, d], [0, ey, 0])); out.vp = VP;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.useProgram(pSky.p); gl.uniform3fv(pSky.u.a, sky[0]); gl.uniform3fv(pSky.u.b, sky[1]); gl.uniform1f(pSky.u.h, .05); gl.depthMask(false); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
      shop(VP, i, [0, 0, 0], 1, 0, 'all', sky[0], true);
      var at = function (x, y, z, w, h) { var p = project([x - w / 2, y + h / 2, z]), q = project([x + w / 2, y - h / 2, z]); return [p[0] / W, p[1] / H, (q[0] - p[0]) / W, (q[1] - p[1]) / H].map(function (v) { return +v.toFixed(5); }); };
      spot.site = at(0, EYE, -.06, open[0], open[1]);
      j.planes.forEach(function (p) { if (p.kind !== 'photo') spot[p.kind] = at(p.x, p.y, p.z, p.w, p.h); });
      return spot;
    }

    function draw(t) {
      if (dead || !path) return;
      T = clamp(t, 0, 6);
      var i = Math.min(5, Math.floor(T)), u = T - i, L = out.L, c = camera(T);
      var th = Math.tan(fov / 2), a = W / H, n = .08, f = 140;
      var hx = 0, hy = 0; if (i === 0) { var k = smooth(1 - u / .3); hx = hero[0] * k; hy = hero[1] * k; th *= 1 + (zoom - 1) * k; }
      var P = new Float32Array([1 / (th * a), 0, 0, 0, 0, 1 / th, 0, 0, -hx, -hy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
      var VP = mul(P, view(c.eye, c.at)); out.vp = VP;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      var past = i < 5 && u > .53;                          /* the site covers the whole view here: the next world can take over unseen */
      var name = past ? (LOOKS[i + 1] || 'street') : (LOOKS[i] || 'street'), sky = SKY[name].map(rgb);
      gl.useProgram(pSky.p); gl.uniform3fv(pSky.u.a, sky[0]); gl.uniform3fv(pSky.u.b, sky[1]); gl.uniform1f(pSky.u.h, .05);
      gl.depthMask(false); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
      if (i < 5) {
        if (past && i < 4) shop(VP, i + 1, [0, 0, -(i + 1) * L], build(i + 1), 0, 'all', ghost(LOOKS[i + 1]), true);
        shop(VP, i, [0, 0, -i * L], build(i), doors(u), past ? 'door' : 'all', ghost(LOOKS[i]), !past);
      }
      if (i === 5 || (i === 4 && past)) street(VP);
    }
    function ghost(l) { return rgb(SKY[l][0]).map(function (v) { return v * .93; }); }     /* a part not yet settled: the world's own colour, a touch darker */
    function build(i) { return i === 0 ? 1 : clamp((T - (i - .35)) / .6, 0, 1); }
    function doors(u) { return smooth((u - .66) / .17); }

    function part(p, b) {       /* where a part is while the shop goes up: loose first, then it settles */
      var s = .52, e = clamp((b - p.at * s) / (1 - s), 0, 1), q = 1 - Math.pow(1 - e, 3), r = 1 - q, x = p.c ? p.c[0] : p.x;
      var o = [0, 0, 0];
      if (p.move === 'down') { o[1] = 3.4 * r; o[2] = 1.2 * r; } else if (p.move === 'side') { o[0] = (x < 0 ? -1 : 1) * 3.2 * r; o[2] = 1.6 * r; }
      else if (p.move === 'pop') { o[1] = -.8 * r; o[2] = .8 * r; } else o[1] = -1.6 * r;
      return { o: o, s: smooth(e * 2.6), k: smooth((e - .25) / .75), a: (p.spin || 0) * r * 4, e: e };
    }
    function shop(VP, i, at, b, door, which, tint, ground, face, scale) {
      var s = shops[LOOKS[i]]; if (!s) return;
      var j = s.j, world = place(at, face || 0, 0, scale || 1), vp = mul(VP, world), my = art[LOOKS[i]];
      if (ground && b > 0) {
        gl.useProgram(pGround.p); gl.bindVertexArray(quad); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.disable(gl.DEPTH_TEST);
        gl.uniformMatrix4fv(pGround.u.vp, false, vp); gl.uniformMatrix4fv(pGround.u.m, false, new Float32Array([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 4, 1]));
        gl.uniform4f(pGround.u.box, 0, 0, 30, 30); gl.uniform4f(pGround.u.crop, 0, 0, 1, 1); gl.uniform3fv(pGround.u.far, s.far); gl.uniform1f(pGround.u.a, smooth((b - .3) / .7));
        gl.bindTexture(gl.TEXTURE_2D, s.ground); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      }
      gl.useProgram(pMesh.p); gl.bindVertexArray(s.vao); gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniformMatrix4fv(pMesh.u.vp, false, vp); gl.uniform1f(pMesh.u.s, j.scale); gl.uniform3fv(pMesh.u.tint, tint);
      j.parts.forEach(function (p) {
        if (which === 'door' && p.move !== 'fixed') return;
        if (which === 'front' && p.group === 'path') return;
        var w = part(p, b); if (w.s <= 0) return;
        gl.uniformMatrix4fv(pMesh.u.m, false, place(w.o, w.a, w.a * .6, w.s, p.c)); gl.uniform1f(pMesh.u.k, light * (p.move === 'fixed' && which !== 'door' ? w.k * smooth(b * 2.5 - 1.5) : w.k));
        gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, p.s * 2);
      });
      gl.useProgram(pQuad.p); gl.bindVertexArray(quad); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(pQuad.u.vp, false, vp); gl.uniform1f(pQuad.u.soft, 0); gl.uniform4f(pQuad.u.tint, 0, 0, 0, 0);
      /* the two doors are the two halves of the website */
      var on = clamp((b - .12) / .5, 0, 1); if (on > 0) {
        gl.uniform1f(pQuad.u.r, 0); gl.uniform1f(pQuad.u.a, 1); gl.uniform4f(pQuad.u.tint, tint[0], tint[1], tint[2], 1 - smooth(on)); gl.bindTexture(gl.TEXTURE_2D, my.site || none);
        [-1, 1].forEach(function (d) {
          if (door >= 1) return;
          gl.uniformMatrix4fv(pQuad.u.m, false, place([d * (open[0] / 4 + door * open[0] / 2), EYE, -.06], 0, 0, 1));
          gl.uniform4f(pQuad.u.box, 0, 0, open[0] / 2, open[1]); gl.uniform4f(pQuad.u.crop, d < 0 ? 0 : .5, 0, .5, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
        gl.uniform4f(pQuad.u.tint, 0, 0, 0, 0);
      }
      if (which !== 'door') j.planes.forEach(function (p) {
        if (which === 'front' && p.group === 'path') return;
        var w = p.on ? part(p.on, b) : part(p, b); if (w.s <= 0) return;
        var ph = p.kind === 'photo' ? art.photo[p.n] : null, tx = p.kind === 'photo' ? ph && ph.t : my[p.kind]; if (!tx) return;
        var m = mul(place(w.o, w.a, w.a * .6, w.s, p.on ? p.on.c : [p.x, p.y, p.z]), place([p.x, p.y, p.z], 0, p.rot ? -p.rot * Math.PI / 180 * -1 : 0, 1));
        gl.uniformMatrix4fv(pQuad.u.m, false, m); gl.uniform4f(pQuad.u.box, 0, 0, p.w, p.h);
        var r = p.w / p.h, cr = [0, 0, 1, 1]; if (ph) { if (ph.a > r) { cr[2] = r / ph.a; cr[0] = (1 - cr[2]) / 2; } else { cr[3] = ph.a / r; cr[1] = (1 - cr[3]) / 2; } }
        gl.uniform4f(pQuad.u.crop, cr[0], cr[1], cr[2], cr[3]); gl.uniform1f(pQuad.u.a, smooth(w.e * 1.6)); gl.uniform1f(pQuad.u.r, p.shape === 'circle' ? 1 : p.shape === 'round' ? .2 : 0);
        gl.bindTexture(gl.TEXTURE_2D, tx); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      gl.disable(gl.BLEND);
    }
    function street(VP) {       /* the end: all five in one row, each on its own pool of light */
      var z0 = END - FIT;
      LOOKS.forEach(function (l, i) {
        var p = ROW[i], at = [p[0], p[1], z0 + p[2]], b = clamp((T - (4.78 + i * .1)) / .5, 0, 1), c = rgb(SKY[l][0]); if (!shops[l] || b <= 0) return;
        gl.useProgram(pQuad.p); gl.bindVertexArray(quad); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
        gl.uniformMatrix4fv(pQuad.u.vp, false, VP); gl.uniform1f(pQuad.u.r, 0); gl.uniform1f(pQuad.u.a, smooth(b)); gl.uniform1f(pQuad.u.soft, .5); gl.uniform4f(pQuad.u.tint, c[0], c[1], c[2], 1); gl.uniform4f(pQuad.u.crop, 0, 0, 1, 1);
        gl.uniformMatrix4fv(pQuad.u.m, false, new Float32Array([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, at[0], at[1], at[2] + 1.5, 1])); gl.uniform4f(pQuad.u.box, 0, 0, tall ? 9 : 15, tall ? 12 : 13); gl.bindTexture(gl.TEXTURE_2D, none);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.disable(gl.BLEND);
        light = smooth((b - .2) / .65); shop(VP, i, at, b, 0, 'front', c.map(function (v) { return v * .16 + .03; }), false, tall ? 0 : -Math.atan2(p[0], FIT) * .9); light = 1;
      });
    }

    /* where a point of the street lands on the page, in css pixels */
    function project(p) {
      var m = out.vp; if (!m) return [0, 0];
      var w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * W, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * H];
    }
    function spots() {
      var w = tall ? 2.5 : 4.4, h = tall ? 9.4 : 7;
      return ROW.map(function (p) { var z = END - FIT + p[2], a = project([p[0] - w, p[1] + h, z]), b = project([p[0] + w, p[1], z]); return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] }; });
    }
    function resize(w, h, dpr, under) { W = w; H = h; bars = under || 0;      /* bars: what the browser's own bar may cover at the bottom */
      ratio = dpr; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); geometry(); }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!dead) { dead = true; if (opt.lost) opt.lost(); } });
    geometry();
    return {
      load: load, draw: draw, resize: resize, setArt: setArt, setPhoto: setPhoto, spots: spots, project: project,
      ready: function (l) { return !!shops[l]; }, shop: function (l) { return shops[l] && shops[l].j; },
      still: still, setZoom: function (z) { zoom = z; },
      setHero: function (x, y) { hero = [x, y]; },
      /* the part of the site picture that is on screen when it fills the view, as fractions */
      safe: function () { var a = W / H, r = open[0] / open[1], k = .92; return a > r ? { w: k, h: r / a * k } : { w: a / r * k, h: k }; },
      open: open, size: function () { return [W, H, ratio]; },
      destroy: function () { dead = true; var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  }
  /* decoded off the main thread where the browser can, so a shop arriving never stops the walk */
  function image(url) {
    if (!window.createImageBitmap) return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = url; });
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.blob(); }).then(function (b) { return createImageBitmap(b); });
  }
  window.JTLStreet = { create: create, image: image, LOOKS: LOOKS, SKY: SKY };
})();
