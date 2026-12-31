/* The OneGLP line: example weight records, coloured by dose. Drawn in ink on paper, or coiled on the dark panel. */
(function () {
  'use strict';
  var doc = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  doc.classList.add('js');
  var DAYS = 138, START = Date.UTC(2026, 7, 14);
  var W = [96.4, 95.9, 95.4, 94.8, 94.3, 93.6, 92.9, 92.2, 91.6, 91, 90.4, 89.8, 89.2, 88.5, 87.8, 87.1, 86.3, 85.7, 85.2, 84.9, 84.6];
  var STAGES = [[0, 28, '2.5 mg', '#00866d', '#22c79f'], [28, 56, '5 mg', '#b93e4d', '#f0607a'], [56, 84, '7.5 mg', '#3f6bd8', '#6c97ff'], [84, 139, '10 mg', '#c65a22', '#ff9152']];
  var pounds = /^en-(US|LR)/i.test(navigator.language || '');
  function weight(d) { var i = Math.min(19, Math.floor(d / 7)), f = Math.min(1, d / 7 - i); return W[i] + (W[i + 1] - W[i]) * f; }
  function stage(d) { return STAGES.filter(function (s) { return d < s[1]; })[0] || STAGES[3]; }
  function random(seed) { return function () { return (seed = seed * 16807 % 2147483647) / 2147483647; }; }
  function fit(canvas) {
    var r = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), c = canvas.getContext('2d');
    canvas.width = r.width * k; canvas.height = r.height * k; c.setTransform(k, 0, 0, k, 0, 0);
    return { c: c, w: r.width, h: r.height };
  }
  function seen(el, run) {
    if (!('IntersectionObserver' in window)) { run(); return; }
    new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); run(); } }, { threshold: 0.15 }).observe(el);
  }
  function play(ms, draw) {
    if (calm) { draw(1); return; }
    var t0, over = false;
    setTimeout(function () { if (!over) { over = true; draw(1); } }, ms + 500); // Browsers pause animation in the background.
    requestAnimationFrame(function tick(t) {
      if (over) return;
      t0 = t0 || t; var p = Math.min(1, (t - t0) / ms);
      over = p === 1; draw(1 - Math.pow(1 - p, 2.4)); if (p < 1) requestAnimationFrame(tick);
    });
  }

  document.querySelectorAll('[data-ridge]').forEach(function (box) {
    var canvas = box.querySelector('canvas'), slider = box.querySelector('input'), tag = box.querySelector('.tag');
    var top = +box.dataset.top || 0.6, low = +box.dataset.low || 0.88, g, marks, at = null, done = 0;
    function y(d) {
      var wave = Math.sin(d * 0.9) * 0.16 + Math.sin(d * 0.31 + 0.6) * 0.34 + Math.sin(d * 0.13) * 0.3;
      return g.h * (top + (low - top) * (96.4 - weight(d) + wave * Math.min(1, d / 5)) / 11.8);
    }
    function build() {
      g = fit(canvas); marks = [];
      var r = random(11), n = Math.round(g.w * 1.7);
      for (var i = 0; i < n; i++) {
        // Ink falls thickest where the slope turns away from the light, so the line reads as a ridge.
        var x = r() * g.w, d = x / g.w * DAYS, y0 = y(d), room = g.h - y0;
        var steep = (y(Math.min(DAYS, d + 1.5)) - y(Math.max(0, d - 1.5))) / g.h * 60, shade = Math.max(0.12, Math.min(1, 0.45 + steep * 0.45));
        if (r() > 0.25 + shade * 0.75) continue;
        var from = r() < 0.72 ? 0 : r() * 0.45, l = Math.pow(r(), 1.9) * (0.35 + shade * 0.65);
        marks.push([x, y0 + from * room, room * (0.05 + l * 0.95) * (1 - from), 0.35 + r() * 0.6, 0.35 + shade * 0.45 - l * 0.15, (r() - 0.35) * 16 * l, stage(d)[3], r() < 0.34]);
      }
      marks.sort(function (a, b) { return a[0] - b[0]; });
    }
    function draw(p) {
      done = p; var c = g.c, end = g.w * p, d, i;
      c.clearRect(0, 0, g.w, g.h);
      c.beginPath(); c.moveTo(0, g.h);
      for (d = 0; d <= DAYS; d += 0.5) c.lineTo(d / DAYS * g.w, y(d));
      c.lineTo(g.w, g.h); c.closePath(); c.fillStyle = '#fdfdfb'; c.fill();
      for (i = 0; i < marks.length && marks[i][0] < end; i++) {
        var m = marks[i], grow = Math.min(1, (end - m[0]) / 160 + (p === 1 ? 1 : 0));
        c.globalAlpha = m[4]; c.strokeStyle = m[7] ? m[6] : '#15201b'; c.lineWidth = m[3];
        c.beginPath(); c.moveTo(m[0], m[1]); c.lineTo(m[0] + m[5] * 0.4 * grow, m[1] + m[2] * 0.55 * grow); c.stroke();
        c.globalAlpha = m[4] * 0.45; c.beginPath(); c.moveTo(m[0] + m[5] * 0.4 * grow, m[1] + m[2] * 0.55 * grow); c.lineTo(m[0] + m[5] * grow, m[1] + m[2] * grow); c.stroke();
      }
      c.globalAlpha = 1; c.lineWidth = g.w < 700 ? 6 : 9; c.lineJoin = 'round';
      STAGES.forEach(function (s) {
        c.beginPath(); c.strokeStyle = s[3];
        for (d = s[0]; d <= Math.min(s[1], DAYS) && d / DAYS * g.w <= end; d += 0.5) c.lineTo(d / DAYS * g.w, y(d));
        c.stroke();
      });
      c.fillStyle = '#fff';
      for (d = 7; d < DAYS; d += 7) if (d / DAYS * g.w < end) { c.beginPath(); c.arc(d / DAYS * g.w, y(d), g.w < 700 ? 1.8 : 2.7, 0, 7); c.fill(); }
      if (at !== null && tag) mark();
    }
    function mark() {
      var c = g.c, x = at / DAYS * g.w, yy = y(at), s = stage(at);
      c.beginPath(); c.arc(x, yy, 11, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 5; c.strokeStyle = s[3]; c.stroke();
      var kg = weight(at), date = new Date(START + at * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
      var text = pounds ? (kg * 2.20462).toFixed(1) + ' lb' : kg.toFixed(1) + ' kg';
      tag.firstChild.textContent = text; tag.lastChild.textContent = date + ', ' + s[2];
      var half = tag.offsetWidth / 2 + 8;
      tag.style.transform = 'translate(' + (Math.max(half, Math.min(g.w - half, x)) - tag.offsetWidth / 2) + 'px,' + (yy - tag.offsetHeight - 22) + 'px)';
      tag.style.opacity = 1; slider.setAttribute('aria-valuetext', date + ', ' + text + ', ' + s[2]);
    }
    function go(d) { if (done < 1) return; at = Math.max(0, Math.min(DAYS, d)); requestAnimationFrame(function () { draw(1); }); }
    build();
    if (slider) {
      slider.addEventListener('input', function () { go(+slider.value); });
      slider.addEventListener('pointermove', function (e) { go(e.clientX / g.w * DAYS); });
    }
    seen(box, function () {
      play(slider ? 2300 : 1500, function (p) { draw(p); if (p === 1 && slider && at === null) go(+slider.value); });
    });
    var width = innerWidth;
    addEventListener('resize', function () { if (innerWidth !== width) { width = innerWidth; build(); draw(done); } });
  });

  document.querySelectorAll('canvas.coil').forEach(function (canvas) {
    var g = fit(canvas);
    function draw(p) {
      var c = g.c, r = g.w / 2, d; c.clearRect(0, 0, g.w, g.h);
      function point(day) { var a = (day - DAYS) / 28 * 2 * Math.PI + Math.PI / 2, q = r * (0.3 + 0.62 * day / DAYS); return [r + Math.cos(a) * q, r + Math.sin(a) * q]; }
      c.lineCap = 'round';
      [[g.w * 0.05, 0.1], [g.w * 0.032, 0.16], [g.w * 0.015, 1]].forEach(function (pass) {
        c.lineWidth = pass[0]; c.globalAlpha = pass[1];
        STAGES.forEach(function (s) { c.beginPath(); c.strokeStyle = s[4]; for (d = s[0]; d <= Math.min(s[1], DAYS) && d <= DAYS * p; d += 0.4) c.lineTo.apply(c, point(d)); if (s[1] <= DAYS * p) c.lineTo.apply(c, point(s[1])); c.stroke(); });
      });
      c.globalAlpha = 1; c.fillStyle = '#fff';
      for (d = 0; d <= DAYS * p; d += 7) { var q = point(d); c.beginPath(); c.arc(q[0], q[1], g.w * 0.0055, 0, 7); c.fill(); }
      var e = point(DAYS * p); c.beginPath(); c.arc(e[0], e[1], g.w * 0.02, 0, 7); c.fill();
    }
    seen(canvas, function () { play(2600, draw); });
    var width = innerWidth;
    addEventListener('resize', function () { if (innerWidth !== width) { width = innerWidth; g = fit(canvas); draw(1); } });
  });

  var steps = [].slice.call(document.querySelectorAll('.step')), bar = document.querySelector('.bar'), queued = false;
  function scrolled() {
    queued = false; bar.classList.toggle('stuck', scrollY > 8);
    if (!steps.length) return;
    var best = 0; steps.forEach(function (s, i) { if (s.firstElementChild.getBoundingClientRect().top < innerHeight * 0.55) best = i; });
    steps.forEach(function (s, i) { s.classList.toggle('on', i === best); });
  }
  addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(scrolled); } }, { passive: true });
  scrolled();
})();
