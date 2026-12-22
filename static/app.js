(function () {
  'use strict';
  var ru = document.documentElement.lang === 'ru';
  var T = function (a, b) { return ru ? a : b; };
  var root = document.body.dataset.root, stat = document.body.dataset.static;
  var $ = function (s, p) { return (p || document).querySelector(s); };
  var $$ = function (s, p) { return Array.prototype.slice.call((p || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ru ? ' ' : ','); };
  var norm = function (s) { return s.toLowerCase().replace(/ё/g, 'е'); };

  // меню на телефоне
  var burger = $('.burger');
  burger.addEventListener('click', function () {
    var on = burger.closest('.top').classList.toggle('open');
    burger.setAttribute('aria-expanded', on);
  });

  // ---------------------------------------------------------------- поиск
  var hits = $('#hits'), index = null, sel = -1, field = null;
  function load() {
    if (!index) index = fetch(root + 'data/search.json').then(function (r) { return r.json(); }).then(function (l) {
      l.forEach(function (x) { x.n = norm(x[1]); x.a = norm(x[5] || ''); });
      return l;
    });
    return index;
  }
  function pic(x) {
    if (!x[3]) return '<span></span>';
    return '<img src="' + stat + 'img/' + (x[0] === 'm' ? 'm/' : x[0] === 's' ? 's/' : 'i/') + x[3] + '.webp" alt="">';
  }
  var EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.", RU = 'ёйцукенгшщзхъфывапролджэячсмитьбю';
  function swap(s) {            // набрали не в той раскладке
    var ab = /[а-яё]/i.test(s) ? [RU, EN] : [EN, RU];
    return s.toLowerCase().replace(/./g, function (c) { var i = ab[0].indexOf(c); return i < 0 ? c : ab[1][i]; });
  }
  function near(a, b, m) {      // начало слова b отличается от a не больше чем на m правок
    var p = [], i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var c = [i], low = i;
      for (j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, c[j]); }
      if (low > m) return 99;
      p = c;
    }
    return Math.min.apply(null, p.slice(Math.max(0, a.length - m)));
  }
  function exact(l, q) {
    var full = norm(q).trim(), w = full.split(/\s+/).filter(Boolean), out = [];
    if (!w.length) return out;
    l.forEach(function (x, i) {
      var has = function (n) { return w.every(function (z) { return n.indexOf(z) >= 0; }); };
      var n = has(x.n) ? x.n : x.a && has(x.a) ? x.a : '';
      if (!n) return;
      var p = n.indexOf(w[0]);
      out.push([(n === full ? 0 : p === 0 ? 1 : /[^а-яa-z]/.test(n[p - 1]) ? 2 : 3) + (n === x.n ? 0 : 0.5) + n.length / 1000, i]);
    });
    return out;
  }
  function fuzzy(l, q) {
    var w = norm(q).split(/\s+/).filter(function (z) { return z.length > 3; }), out = [];
    if (!w.length) return out;
    l.forEach(function (x, i) {
      var parts = (x.n + ' ' + x.a).split(/[^а-яa-z0-9]+/), sum = 0;
      for (var k = 0; k < w.length; k++) {
        var m = w[k].length > 6 ? 2 : 1, best = 99;
        for (var j = 0; j < parts.length; j++) if (parts[j].length > 2) best = Math.min(best, near(w[k], parts[j], m));
        if (best > m) return;
        sum += best;
      }
      out.push([sum + x.n.length / 1000, i]);
    });
    return out;
  }
  function find(l, q) {
    var out = exact(l, q);
    if (!out.length) out = exact(l, swap(q));
    if (!out.length) out = fuzzy(l, q);
    if (!out.length) out = fuzzy(l, swap(q));
    return out.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).slice(0, 30).map(function (o) { return l[o[1]]; });
  }
  function place() {
    var r = field.getBoundingClientRect(), w = Math.min(Math.max(r.width, 380), innerWidth - 16);
    hits.style.width = w + 'px';
    hits.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    hits.style.top = r.bottom + 4 + 'px';
  }
  function show(q) {
    sel = -1;
    if (q.trim().length < 2) { hits.hidden = true; return; }
    load().then(function (l) {
      if (field.value !== q) return;
      var r = find(l, q);
      hits.innerHTML = r.length ? r.map(function (x) {
        return '<a href="' + root + x[2] + '">' + pic(x) + '<span>' + esc(x[1]) + '</span><small>' + esc(x[4]) + '</small></a>';
      }).join('') : '<p>' + T('Ничего не нашлось. Попробуй одно слово из названия.', 'Nothing found. Try a single word from the name.') + '</p>';
      hits.hidden = false;
      place();
    });
  }
  document.body.appendChild(hits);
  $$('#q, .bigq input').forEach(function (inp) {
    inp.addEventListener('focus', function () { field = inp; load(); if (inp.value) show(inp.value); });
    inp.addEventListener('input', function () { field = inp; show(inp.value); });
    inp.addEventListener('keydown', function (ev) {
      var a = $$('a', hits);
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (!a.length) return;
        sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length;
        a.forEach(function (x, i) { x.classList.toggle('on', i === sel); });
        a[sel].scrollIntoView({ block: 'nearest' });
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (a.length && !hits.hidden) location.href = a[Math.max(sel, 0)].href;
      } else if (ev.key === 'Escape') hits.hidden = true;
    });
  });
  document.addEventListener('keydown', function (ev) {
    if ((ev.key === '/' || ev.code === 'Slash') && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { ev.preventDefault(); ($('.bigq input') || $('#q')).focus(); }
  });
  $$('.bigq').forEach(function (f) { f.addEventListener('submit', function (ev) { ev.preventDefault(); }); });
  document.addEventListener('click', function (ev) {
    if (!hits.hidden && !hits.contains(ev.target) && ev.target !== field) hits.hidden = true;
  });
  addEventListener('scroll', function () { if (!hits.hidden && field) place(); }, { passive: true });
  addEventListener('resize', function () { if (!hits.hidden && field) place(); });

  // ---------------------------------------------------------------- отметки о выполнении, живут в браузере
  function marks(k) { try { return JSON.parse(localStorage.getItem('astory-done-' + k)) || {}; } catch (e) { return {}; } }
  function mark(k, id, on) {
    var m = marks(k);
    if (on) m[id] = 1; else delete m[id];
    try { localStorage.setItem('astory-done-' + k, JSON.stringify(m)); } catch (e) { /* приватный режим */ }
  }
  $$('[data-done]').forEach(function (c) {
    c.checked = !!marks(c.dataset.done)[c.value];
    c.addEventListener('change', function () { mark(c.dataset.done, c.value, c.checked); });
  });

  // ---------------------------------------------------------------- фильтр и сортировка списков
  $$('[data-filter]').forEach(function (f) {
    var tbl = $('table.list'), rows = $$('tbody tr', tbl), out = $('output', f);
    rows.forEach(function (r) { r._n = norm(r.textContent); });
    var track = f.dataset.track, hide = null;
    if (track) {
      var saved = marks(track), lab = document.createElement('label');
      lab.innerHTML = '<input type="checkbox">' + T('Скрыть выполненные', 'Hide done');
      hide = $('input', lab);
      f.insertBefore(lab, out);
      rows.forEach(function (r) {
        var c = document.createElement('input');
        c.type = 'checkbox';
        c.className = 'dn';
        c.checked = !!saved[r.dataset.id];
        c.setAttribute('aria-label', T('Выполнено: ', 'Done: ') + r.cells[0].textContent);
        r.classList.toggle('was', c.checked);
        r.cells[0].insertBefore(c, r.cells[0].firstChild);
        c.addEventListener('change', function () { mark(track, r.dataset.id, c.checked); r.classList.toggle('was', c.checked); run(); });
      });
    }
    function run() {
      var g = function (k) { return $('[data-k=' + k + ']', f); };
      var q = norm(g('q').value.trim()), lo = g('lo') ? +g('lo').value || 0 : 0, hi = g('hi') ? +g('hi').value || 999 : 999;
      var cb = $$('[data-k=c]', f), cls = cb.filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
      var free = g('f') && g('f').checked, n = 0;
      rows.forEach(function (r) {
        var v = +r.dataset.v || 0;
        var ok = (!q || r._n.indexOf(q) >= 0) && v >= lo && v <= hi && (!free || r.dataset.f === '1') && !(hide && hide.checked && r.classList.contains('was')) &&
          (!cb.length || cls.some(function (c) { return (r.dataset.c || '').indexOf(c) >= 0; }));
        r.hidden = !ok;
        if (ok) n++;
      });
      out.textContent = T('Показано: ', 'Shown: ') + fmt(n) + (track ? T(', выполнено: ', ', done: ') + fmt(rows.filter(function (r) { return r.classList.contains('was'); }).length) + T(' из ', ' of ') + fmt(rows.length) : '');
    }
    f.addEventListener('input', run);
    f.addEventListener('submit', function (ev) { ev.preventDefault(); });
    run();
    $$('th', tbl).forEach(function (th, i) {
      th.dataset.s = '';
      th.tabIndex = 0;
      var dir = 1;
      function sort() {
        var key = function (r) {
          var t = r.cells[i].textContent.trim(), n = parseFloat(t.replace(/[\s+,]/g, ''));
          return th.className === 'num' ? (isNaN(n) ? -1 : n) : norm(t);
        };
        var l = rows.map(function (r) { return [key(r), r]; });
        l.sort(function (a, b) { return (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0) * dir; });
        var tb = tbl.tBodies[0];
        l.forEach(function (x) { tb.appendChild(x[1]); });
        dir = -dir;
      }
      th.addEventListener('click', sort);
      th.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') sort(); });
    });
  });

  // ---------------------------------------------------------------- подсказка навыка
  var pop = null;
  function hide() { if (pop) { pop.remove(); pop = null; } }
  function tip(el) {
    hide();
    pop = document.createElement('div');
    pop.className = 'pop';
    pop.setAttribute('role', 'tooltip');
    pop.textContent = el.dataset.tip;
    document.body.appendChild(pop);
    var r = el.getBoundingClientRect(), p = pop.getBoundingClientRect();
    pop.style.left = scrollX + Math.max(8, Math.min(r.left, innerWidth - p.width - 8)) + 'px';
    pop.style.top = scrollY + (r.bottom + p.height + 10 > innerHeight ? r.top - p.height - 8 : r.bottom + 8) + 'px';
  }
  $$('[data-tip]').forEach(function (el) {
    el.addEventListener('mouseenter', function () { tip(el); });
    el.addEventListener('focus', function () { tip(el); });
    el.addEventListener('mouseleave', hide);
    el.addEventListener('blur', hide);
  });

  // ---------------------------------------------------------------- карта
  $$('[data-map]').forEach(function (box) {
    var d = JSON.parse($('script', box).textContent), svg = $('svg', box), g = $('.pts', svg), tipEl = $('.maptip', box), wrap = $('.mapwrap', box);
    var hue = function (i) { return 'hsl(' + (i * 137.5 % 360) + ',85%,' + (i % 2 ? 52 : 62) + '%)'; };
    function draw() {
      var on = function (k) { var x = $('[data-l=' + k + ']', box); return x && x.checked; };
      var lv = +$('[data-l=lvl]', box).value || 0, h = '';
      if (on('fish')) d.fish.forEach(function (f) { h += '<circle class="f" cx="' + f[0] + '" cy="' + f[1] + '" r="' + Math.max(6, f[2]) + '" data-t="' + T('Рыбное место, навык ', 'Fishing spot, skill ') + f[3] + '"/>'; });
      if (on('mobs')) d.mobs.forEach(function (m, i) {
        if (lv && (m[1] < lv - 1 || m[1] > lv + 6) && m[2] !== 3) return;
        m[4].forEach(function (p) { h += '<circle class="m" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (m[2] === 3 ? 7 : 4) + '" fill="' + (m[2] === 3 ? '#d40000' : hue(i)) + '" data-m="' + i + '"/>'; });
      });
      if (on('ports')) d.ports.forEach(function (p, i) { h += '<g class="o" data-p="' + i + '"><path d="M' + p[2] + ' ' + (p[3] - 10) + 'l9 10l-9 10l-9 -10z"/></g>'; });
      if (on('npcs')) d.npcs.forEach(function (n, i) { h += '<g class="n" data-n="' + i + '"><rect x="' + (n[2] - 4.5) + '" y="' + (n[3] - 4.5) + '" width="9" height="9" rx="2"/></g>'; });
      g.innerHTML = h;
    }
    function info(ev) {
      var t = ev.target.closest('[data-m],[data-n],[data-p],[data-t]');
      if (!t) { if (ev.type === 'click') tipEl.hidden = true; return; }
      var s = t.dataset, h;
      if (s.m) { var m = d.mobs[s.m]; h = '<a href="' + root + 'mobs/' + m[3] + '.html">' + esc(m[0]) + '</a><br>' + m[1] + T(' ур.', ' lv') + (m[2] === 3 ? T(', босс', ', boss') : ''); }
      else if (s.n) { var n = d.npcs[s.n]; h = '<a href="' + root + 'npcs/' + n[1] + '.html">' + esc(n[0]) + '</a><br>' + n[2] + ', ' + n[3]; }
      else if (s.p) { var p = d.ports[s.p]; h = T('Переход: ', 'Portal: ') + '<a href="' + root + 'maps/' + p[1] + '.html">' + esc(p[0]) + '</a>'; }
      else h = esc(s.t);
      var r = t.getBoundingClientRect(), w = wrap.getBoundingClientRect();
      tipEl.innerHTML = h;
      tipEl.hidden = false;
      var half = tipEl.offsetWidth / 2, x = r.left + r.width / 2 - w.left;
      tipEl.style.left = Math.max(half, Math.min(x, w.width - half)) + 'px';
      tipEl.style.top = Math.max(tipEl.offsetHeight + 14, r.top - w.top) + 'px';
    }
    svg.addEventListener('mouseover', info);
    svg.addEventListener('click', info);
    $('.mapctl', box).addEventListener('input', draw);
    draw();
  });

  // ---------------------------------------------------------------- калькулятор навыков
  $$('[data-calc]').forEach(function (box) {
    var trees = JSON.parse($('script', box).textContent), host = $('.trees', box), out = $('output', box), lv = $('input', box), info = $('.cinfo', box);
    var by = {}, have = {};
    trees.forEach(function (t) { t.s.forEach(function (s) { s.t4 = t.id > 9; s.tree = t.id; by[s.id] = s; }); });
    var jobLv = [60, 5, 24, 40];
    function sum(f) { var n = 0; Object.keys(have).forEach(function (k) { if (f(by[k])) n += have[k]; }); return n; }
    function spent(t) { return sum(function (s) { return s.tree === t; }); }
    function pool(l) { return [l < 5 ? 0 : Math.min(110, 2 * l - 8), l < 60 ? 0 : 2 * (l - 59)]; }
    function why(s) {
      if (spent(s.tree) < s.q) return T('Нужно очков в этом дереве: ', 'Points needed in this tree: ') + s.q;
      for (var i = 0; i < s.p.length; i++) if (by[s.p[i][0]] && (have[s.p[i][0]] || 0) < s.p[i][1]) return T('Сначала изучи: ', 'Learn first: ') + by[s.p[i][0]].n + ' ' + s.p[i][1];
      if (+lv.value < jobLv[s.j]) return T('Откроется с уровня ', 'Unlocks at level ') + jobLv[s.j];
      return '';
    }
    function valid() {           // после снятия очка всё оставшееся должно держаться
      var left = {}, k;
      for (k in have) left[k] = have[k];
      var st = {}, go = true, got = {};
      while (go) {
        go = false;
        for (k in left) {
          var s = by[k];
          if ((st[s.tree] || 0) >= s.q && s.p.every(function (p) { return !by[p[0]] || (got[p[0]] || 0) >= p[1]; })) {
            st[s.tree] = (st[s.tree] || 0) + left[k];
            got[k] = left[k];
            delete left[k];
            go = true;
          }
        }
      }
      return !Object.keys(left).length;
    }
    function tell(s) {
      var n = have[s.id] || 0, w = n < s.m ? why(s) : '';
      info.innerHTML = '<p><b>' + esc(s.n) + '</b> ' + n + '/' + s.m + (s.a ? '. ' + T('Активный', 'Active') : '') + (s.cd ? '. ' + T('Перезарядка ', 'Cooldown ') + s.cd + T(' сек', ' s') : '') + '</p><p>' + esc(s.t[Math.max(n, 1) - 1] || '') + '</p>' + (w ? '<p>' + esc(w) + '</p>' : '');
    }
    function draw() {
      var p = pool(+lv.value), a = sum(function (s) { return !s.t4; }), b = sum(function (s) { return s.t4; });
      out.textContent = T('Очки: ', 'Points: ') + a + ' / ' + p[0] + (+lv.value >= 60 ? T(', четвёртая профессия: ', ', 4th job: ') + b + ' / ' + p[1] : '');
      out.style.color = a > p[0] || b > p[1] ? '#b3261e' : '';
      $$('.cell', box).forEach(function (c) {
        var s = by[c.dataset.id], n = have[s.id] || 0;
        c.className = 'cell' + (n >= s.m ? ' full' : n ? ' some' : why(s) ? ' off' : '');
        c.lastChild.textContent = n + '/' + s.m;
      });
      $$('.tree', box).forEach(function (t) { $('span', t).textContent = spent(+t.dataset.t); });
      history.replaceState(null, '', '#' + Object.keys(have).map(function (k) { return k + '.' + have[k]; }).join(',') + ';' + lv.value);
    }
    function add(s, d) {
      var n = have[s.id] || 0, p = pool(+lv.value);
      if (d > 0) {
        var used = sum(function (x) { return !!x.t4 === !!s.t4; });
        if (n < s.m && !why(s) && used < p[s.t4 ? 1 : 0]) have[s.id] = n + 1;
      } else if (n) {
        if (n === 1) delete have[s.id]; else have[s.id] = n - 1;
        if (!valid()) have[s.id] = n;
      }
      draw();
      tell(s);
    }
    function read(h) {
      var x = h.replace('#', '').split(';');
      have = {};
      x[0].split(',').forEach(function (q) { var z = q.split('.'); if (by[z[0]] && +z[1] > 0) have[z[0]] = Math.min(+z[1], by[z[0]].m); });
      if (x[1]) lv.value = x[1];
      else if (x[0]) lv.value = sum(function (s) { return s.t4; }) ? 100 : 59;
      draw();
    }
    host.innerHTML = trees.map(function (t) {
      return '<section class="tree" data-t="' + t.id + '"><h2>' + esc(t.n) + ' <span>0</span></h2><div class="grid">' + t.s.map(function (s) {
        return '<button type="button" class="cell" data-id="' + s.id + '" style="grid-row:' + (s.r + 1) + ';grid-column:' + (s.c + 1) + '" aria-label="' + esc(s.n) + '"><img src="' + stat + 'img/s/' + s.i + '.webp" alt="" loading="lazy"><i></i></button>';
      }).join('') + '</div></section>';
    }).join('');
    var hold = null, held = false;
    $$('.cell', box).forEach(function (c) {
      var s = by[c.dataset.id];
      c.addEventListener('click', function () { if (held) { held = false; return; } add(s, 1); });
      c.addEventListener('contextmenu', function (ev) { ev.preventDefault(); if (!held) add(s, -1); });
      c.addEventListener('mouseenter', function () { tell(s); });
      c.addEventListener('focus', function () { tell(s); });
      c.addEventListener('keydown', function (ev) { if (ev.key === 'Backspace' || ev.key === 'Delete' || ev.key === '-') add(s, -1); });
      c.addEventListener('touchstart', function () { held = false; hold = setTimeout(function () { held = true; add(s, -1); }, 450); }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(function (n) { c.addEventListener(n, function () { clearTimeout(hold); }, { passive: true }); });
    });
    lv.addEventListener('input', draw);
    $('[data-reset]', box).addEventListener('click', function () { have = {}; draw(); });
    $('[data-copy]', box).addEventListener('click', function () {
      var b = this;
      navigator.clipboard.writeText(location.href).then(function () { b.textContent = T('Ссылка скопирована', 'Link copied'); });
    });
    $$('[data-preset]', box).forEach(function (b) { b.addEventListener('click', function () { read(b.dataset.preset); }); });
    read(location.hash);
  });

  // ---------------------------------------------------------------- сравнение вещей
  $$('[data-compare]').forEach(function (box) {
    var gems = JSON.parse($('script', box).textContent), f = {}, list = [], chosen = [];
    $$('[data-c]', box).forEach(function (x) { f[x.dataset.c] = x; });
    var gn = ru ? ['Обычный', 'Необычный', 'Редкий', 'Герой', 'Легенда'] : ['Common', 'Uncommon', 'Rare', 'Hero', 'Legend'];
    var ic = function (g) { return '<span class="ic g' + g[4] + '">' + (g[11] ? '<img src="' + stat + 'img/i/' + g[11] + '.webp" alt="">' : '') + '</span>'; };
    function eff(g, l) {
      if (!g[7].length) return g[6];
      var r = g[7][0], a = g[7];
      for (var i = 0; i < a.length; i++) {
        if (a[i][0] <= l) r = a[i];
        if (a[i][0] > l) { var k = (l - r[0]) / (a[i][0] - r[0]); return [Math.round(r[1] + (a[i][1] - r[1]) * k), Math.round(r[2] + (a[i][2] - r[2]) * k)]; }
      }
      return [r[1], r[2]];
    }
    function picks() {
      var q = norm(f.q.value.trim()), l = +f.lvl.value || 100;
      var r = list.filter(function (g) { return g[2] === f.kind.value && (!g[3] || g[3] === f.cl.value) && (!f.free.checked || g[12]) && g[5] <= l && (!q || norm(g[1]).indexOf(q) >= 0) && chosen.indexOf(g) < 0; });
      r.sort(function (a, b) { var x = eff(a, l), y = eff(b, l); return y[0] + y[1] - x[0] - x[1] || b[4] - a[4]; });
      $('.pick', box).innerHTML = r.slice(0, 60).map(function (g) { return '<li><button type="button" data-id="' + g[13] + '">' + ic(g) + '<span>' + esc(g[1]) + '<br><small>' + gn[g[4]] + ', ' + g[5] + T(' ур.', ' lv') + ', ' + eff(g, l).join('-') + '%</small></span></button></li>'; }).join('') || '<li><p>' + T('Ничего не подходит. Подними уровень или сними фильтр.', 'No match. Raise the level or clear the filter.') + '</p></li>';
    }
    function tbl() {
      var host = $('.cmpt', box), l = +f.lvl.value || 1, up = +f.up.value || 0;
      if (!chosen.length) { host.innerHTML = '<p class="note">' + T('Выбери вещи из списка. Он отсортирован по силе камня на твоём уровне, лучшие сверху.', 'Pick items from the list. It is sorted by sowel power at your level, best first.') + '</p>'; return; }
      var rows = [], cols = chosen.map(function (g) {
        var e = eff(g, l), armor = /helm|chest|pants|boots|gloves/.test(g[2]), gm = (gems[armor ? g[2] : g[3] || f.cl.value] || [])[l - 1] || 0;
        if (g[2] === 'shield') gm = 0;
        return { g: g, e: e, gm: gm, v: [e[0], e[1]].map(function (x) { return Math.floor(gm * x / 100 * (1 + up / 100)); }) };
      });
      var mark = function (vals) { var m = Math.max.apply(null, vals); return vals.map(function (v) { return v === m && vals.length > 1 ? ' class="best"' : ''; }); };
      var line = function (t, txt, vals) { var m = vals ? mark(vals) : txt.map(function () { return ''; }); rows.push('<tr><th>' + t + '</th>' + txt.map(function (x, i) { return '<td' + m[i] + '>' + x + '</td>'; }).join('') + '</tr>'); };
      line('', cols.map(function (c) { return '<a class="it" href="' + root + 'items/' + c.g[0] + '.html">' + ic(c.g) + '<span class="n n' + c.g[4] + '">' + esc(c.g[1]) + '</span></a><br><button type="button" data-del="' + c.g[13] + '">' + T('убрать', 'remove') + '</button>'; }));
      line(T('Качество', 'Grade'), cols.map(function (c) { return gn[c.g[4]]; }));
      line(T('Уровень', 'Level'), cols.map(function (c) { return c.g[5]; }));
      line(T('Сила камня', 'Sowel power'), cols.map(function (c) { return c.e.join('-') + '%'; }), cols.map(function (c) { return c.e[0] + c.e[1]; }));
      if (cols.some(function (c) { return c.gm; })) line(T('С лучшим камнем', 'With best sowel'), cols.map(function (c) { return fmt(c.v[0]) + '-' + fmt(c.v[1]); }), cols.map(function (c) { return c.v[0] + c.v[1]; }));
      line(T('Доп. ячейки', 'Option slots'), cols.map(function (c) { return c.g[8]; }), cols.map(function (c) { return c.g[8]; }));
      line(T('Попыток улучшения', 'Upgrade tries'), cols.map(function (c) { return c.g[9]; }), cols.map(function (c) { return c.g[9]; }));
      line(T('Бонусы', 'Bonuses'), cols.map(function (c) { return c.g[10].join('<br>') || T('нет', 'none'); }));
      line(T('Откуда', 'Source'), cols.map(function (c) { return c.g[12] ? T('добывается в игре', 'in game') : T('премиум-магазин', 'premium shop'); }));
      host.innerHTML = '<div class="tw"><table>' + rows.join('') + '</table></div>';
    }
    function all() {
      picks();
      tbl();
      if (list.length) history.replaceState(null, '', location.pathname + (chosen.length ? '?s=' + chosen.map(function (g) { return g[13]; }).join('.') + '&l=' + (+f.lvl.value || 1) + (+f.up.value ? '&u=' + +f.up.value : '') : ''));
    }
    $('[data-copy]', box).addEventListener('click', function () {
      var b = this;
      navigator.clipboard.writeText(location.href).then(function () { b.textContent = T('Ссылка скопирована', 'Link copied'); });
    });
    box.addEventListener('input', function (ev) {
      if (ev.target === f.kind || ev.target === f.cl) {
        var k = f.kind.value, c = /sword|spear|twohand|shield/.test(k) ? 'F' : /bow|ballista/.test(k) ? 'A' : k === 'staff' ? 'M' : '';
        if (ev.target === f.kind && c) f.cl.value = c;
        chosen = [];
      }
      all();
    });
    box.addEventListener('click', function (ev) {
      var a = ev.target.closest('[data-id]'), b = ev.target.closest('[data-del]');
      if (a && chosen.length < 4) chosen.push(list.filter(function (g) { return g[13] === +a.dataset.id; })[0]);
      if (b) chosen = chosen.filter(function (g) { return g[13] !== +b.dataset.del; });
      if (a || b) all();
    });
    fetch(root + 'data/gear.json').then(function (r) { return r.json(); }).then(function (l) {
      list = l;
      var id = +(new URLSearchParams(location.search).get('i') || 0), g = id && l.filter(function (x) { return x[0] === id; }).sort(function (a, b) { return b[4] - a[4]; })[0];
      if (g) { f.kind.value = g[2]; if (g[3]) f.cl.value = g[3]; f.lvl.value = Math.max(g[5], g[7].length ? 60 : g[5]); chosen = [g]; }
      var u = new URLSearchParams(location.search), s = (u.get('s') || '').split('.').map(function (c) { return l.filter(function (x) { return x[13] === +c; })[0]; }).filter(Boolean).slice(0, 4);
      if (s.length) { f.kind.value = s[0][2]; if (s[0][3]) f.cl.value = s[0][3]; f.lvl.value = +u.get('l') || 60; f.up.value = +u.get('u') || 0; chosen = s; }
      all();
    });
  });

  // ---------------------------------------------------------------- улучшение
  $$('[data-upgrade]').forEach(function (box) {
    var s = $('[data-u=s]', box), n = $('[data-u=n]', box), c = $('[data-u=c]', box), x = $('[data-u=x]', box), out = $('.upo', box), res = $('.upr', box);
    function par() { var q = s.value.split(','); return { p: Math.min(1, (+q[0] + (c.checked ? 30 : 0)) / 100), b: +q[1] + (x.checked ? 5 : 0), n: +n.value }; }
    function C(a, k) { var r = 1; for (var i = 1; i <= k; i++) r = r * (a - k + i) / i; return r; }
    function draw() {
      var q = par(), h = '', best = 0, l = [];
      for (var k = 0; k <= q.n; k++) { l[k] = C(q.n, k) * Math.pow(q.p, k) * Math.pow(1 - q.p, q.n - k); best = Math.max(best, l[k]); }
      l.forEach(function (v, k) { h += '<tr><td class="num">' + k + '</td><td class="num">+' + k * q.b + '%</td><td class="num">' + (v * 100).toFixed(1).replace('.', ru ? ',' : '.') + '%</td><td style="width:45%"><div class="bar" style="width:' + v / best * 100 + '%"></div></td></tr>'; });
      out.innerHTML = '<p>' + T('В среднем: ', 'Average: ') + '<b>+' + (q.n * q.p * q.b).toFixed(1).replace('.', ru ? ',' : '.') + '%</b></p><div class="tw"><table><thead><tr><th class="num">' + T('Удачных', 'Successes') + '</th><th class="num">' + T('Бонус', 'Bonus') + '</th><th class="num">' + T('Вероятность', 'Odds') + '</th><th></th></tr></thead><tbody>' + h + '</tbody></table></div>';
    }
    box.addEventListener('input', draw);
    $('[data-try]', box).addEventListener('click', function () {
      var q = par(), k = 0, t = [];
      for (var i = 0; i < q.n; i++) { var ok = Math.random() < q.p; k += ok; t.push(ok ? T('удача', 'hit') : T('мимо', 'miss')); }
      res.textContent = t.join(', ') + '. ' + T('Итог: +', 'Total: +') + k * q.b + '%';
    });
    draw();
  });
})();
