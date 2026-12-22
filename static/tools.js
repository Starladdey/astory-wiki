(function () {
  'use strict';
  var ru = document.documentElement.lang === 'ru';
  var T = function (a, b) { return ru ? a : b; };
  var root = document.body.dataset.root, stat = document.body.dataset.static;
  var $ = function (s, p) { return (p || document).querySelector(s); };
  var $$ = function (s, p) { return Array.prototype.slice.call((p || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ru ? ' ' : ','); };
  var dec = function (n, d) { var s = n.toFixed(d); return ru ? s.replace('.', ',') : s; };
  var get = function (k, d) { try { return JSON.parse(localStorage.getItem('astory-' + k)) || d; } catch (e) { return d; } };
  var put = function (k, v) { try { localStorage.setItem('astory-' + k, JSON.stringify(v)); } catch (e) { /* приватный режим */ } };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, +v || a)); };
  var table = function (head, rows) {
    return '<div class="tw"><table><thead><tr>' + head.map(function (h) { return '<th' + (h[0] === '#' ? ' class="num"' : '') + '>' + h.replace('#', '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (head[i][0] === '#' ? ' class="num"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  };
  function copy(b, text) {
    var old = b.dataset.t || (b.dataset.t = b.textContent);
    navigator.clipboard.writeText(text).then(function () {
      b.textContent = T('Скопировано', 'Copied');
      setTimeout(function () { b.textContent = old; }, 1800);
    });
  }

  // ---------------------------------------------------------------- где качаться
  $$('[data-farm]').forEach(function (box) {
    var d = JSON.parse($('script', box).textContent), f = {}, out = $('.out', box), s = get('farm', {});
    $$('[data-k]', box).forEach(function (x) { f[x.dataset.k] = x; });
    if (s.lvl) { f.lvl.value = s.lvl; f.rate.value = s.rate || 1; f.solo.checked = !!s.solo; }
    var u = +new URLSearchParams(location.search).get('lvl');
    if (u) f.lvl.value = clamp(u, 1, 99);
    function draw() {
      var L = clamp(f.lvl.value, 1, 99), rate = clamp(f.rate.value, 1, 20), solo = f.solo.checked;
      put('farm', { lvl: L, rate: rate, solo: solo });
      var need = d.exp[L] - d.exp[L - 1], top = Math.min(need / 9 * rate, need), by = {};
      d.mobs.forEach(function (m) {
        var gap = Math.abs(L - m[2]);
        if (gap > 6 || (solo && m[6])) return;
        var got = Math.max(1, Math.min(m[4] * (1 - Math.max(0, gap - 1) * 0.1) * rate, top));
        m[7].forEach(function (p) {
          if (solo && d.maps[p[0]][1]) return;
          (by[p[0]] = by[p[0]] || []).push({ m: m, got: got, eff: got / m[3], n: p[1] });
        });
      });
      var rows = Object.keys(by).map(function (k) {
        var l = by[k].sort(function (a, b) { return b.eff - a.eff; }), best = l.slice(0, 4), n = 0, e = 0;
        best.forEach(function (x) { n += x.n; e += x.eff * x.n; });
        return { k: k, l: best, n: n, e: e / n };
      }).sort(function (a, b) { return b.e - a.e; }).slice(0, 8);
      var max = rows.length ? rows[0].e : 1;
      var h = '<p>' + T('До ', 'To level ') + (L + 1) + T(' уровня нужно ', ' you need ') + '<b>' + fmt(need) + '</b> ' + T('опыта.', 'experience.') + '</p><h2>' + T('Места охоты', 'Hunting spots') + '</h2>';
      h += rows.length ? table([T('Место', 'Place'), T('Кого бить и сколько до уровня', 'Targets and kills per level'), T('Выгода', 'Value')], rows.map(function (r) {
        return ['<a href="' + root + 'maps/' + r.k + '.html">' + esc(d.maps[r.k][0]) + '</a>' + (d.maps[r.k][1] ? '<br><small>' + T('лучше отрядом', 'better in a party') + '</small>' : ''),
          r.l.map(function (x) {
            return '<a class="it" href="' + root + 'mobs/' + x.m[0] + '.html">' + (x.m[5] ? '<img class="mp" src="' + stat + 'img/m/' + x.m[5] + '.webp" alt="" loading="lazy">' : '') + '<span><span class="n">' + esc(x.m[1]) + '</span><br><small>' + x.m[2] + T(' ур., ', ' lv, ') + fmt(Math.ceil(need / x.got)) + T(' шт.', ' kills') + '</small></span></a>';
          }).join(''),
          '<div class="bar" style="width:' + Math.max(4, r.e / max * 100) + '%"></div><small>' + dec(r.e / max * 100, 0) + '%</small>'];
      })) : '<p>' + T('Для этого уровня таких монстров нет. Сними галочку или смотри задания ниже.', 'No such monsters for this level. Untick the box or check the quests below.') + '</p>';
      var share = function (x) { return fmt(x) + ' <small>' + dec(Math.min(999, x / need * 100), x / need < 0.1 ? 1 : 0) + '%</small>'; };
      var bd = d.board.filter(function (q) { return L >= q[0] && L <= q[1]; }).sort(function (a, b) { return b[2] - a[2]; });
      if (bd.length) h += '<h2>' + T('Повторяемые задания', 'Repeatable quests') + '</h2>' + table([T('Принести', 'Bring'), T('Где', 'Where'), '#' + T('Опыт', 'Exp'), '#' + T('Золото', 'Gold')], bd.map(function (q) {
        return [q[4], q[5] ? '<a href="' + root + 'maps/' + q[6] + '.html">' + esc(q[5]) + '</a>' : '', share(q[2]), q[3] ? fmt(q[3]) : ''];
      }));
      var done = get('done-quests', {});
      var ql = d.quests.filter(function (q) { return q[2] <= L && q[2] >= L - 5 && !done[q[0]]; }).sort(function (a, b) { return b[3] - a[3]; }).slice(0, 12);
      if (ql.length) h += '<h2>' + T('Сюжетные задания с лучшим опытом', 'Best story quests') + '</h2><p>' + T('Отмеченные как выполненные сюда не попадают.', 'Quests you marked as done are hidden.') + '</p>' + table([T('Задание', 'Quest'), '#' + T('Ур.', 'Lv'), '#' + T('Опыт', 'Exp'), '#' + T('Золото', 'Gold')], ql.map(function (q) {
        return ['<a href="' + root + 'quests/' + q[0] + '.html">' + esc(q[1]) + '</a>', q[2], share(q[3]), q[4] ? fmt(q[4]) : ''];
      }));
      out.innerHTML = h;
    }
    box.addEventListener('input', draw);
    draw();
  });

  // ---------------------------------------------------------------- ремесло
  $$('[data-craft]').forEach(function (box) {
    var d = JSON.parse($('script', box).textContent), f = {}, out = $('.out', box), stock = get('stock', {}), buy = get('buy', {}), last = [];
    $$('[data-k]', box).forEach(function (x) { f[x.dataset.k] = x; });
    var by = {}, make = {};
    d.recs.forEach(function (r) { by[r[0]] = r; if (!make[r[1]]) make[r[1]] = r; });
    var r0 = new URLSearchParams(location.search).get('r');
    if (r0 && by[r0]) f.rec.value = r0;
    var name = function (c) { return d.names[c] || ['#' + c, '', 0, 0]; };
    var item = function (c) {
      var n = name(c), b = '<span class="ic">' + (n[1] ? '<img src="' + stat + 'img/i/' + n[1] + '.webp" alt="">' : '') + '</span><span class="n">' + esc(n[0]) + '</span>';
      return n[2] ? '<a class="it" href="' + root + 'items/' + n[2] + '.html">' + b + '</a>' : '<span class="it">' + b + '</span>';
    };
    function order(top) {        // сначала то, что собираем, потом его материалы
      var seen = {}, l = [];
      (function go(c) {
        if (seen[c]) return;
        seen[c] = 1;
        var r = c === top[1] ? top : make[c];
        if (r && (c === top[1] || !buy[c])) r[4].forEach(function (m) { go(m[0]); });
        l.push(c);
      })(top[1]);
      return l.reverse();
    }
    function draw() {
      var top = by[f.rec.value], n = clamp(f.n.value, 1, 99), need = {}, mid = [], raw = [], gold = 0;
      need[top[1]] = n;
      order(top).forEach(function (c) {
        var first = c === top[1], r = first ? top : make[c], total = need[c] || 0, left = first ? total : Math.max(0, total - (stock[c] || 0));
        if (r && (first || !buy[c])) {
          var runs = Math.ceil(left / r[2] / (f.fail.checked ? r[3] / 100 : 1) - 1e-9);
          r[4].forEach(function (m) { need[m[0]] = (need[m[0]] || 0) + m[1] * runs; });
          if (!first) mid.push([c, total, left, runs, r]);
          else top.runs = runs;
        } else {
          raw.push([c, total, left, !!r]);
          if (left && name(c)[3]) gold += name(c)[3] * left;
        }
      });
      last = raw.filter(function (x) { return x[2]; });
      var have = function (c) { return '<input type="number" min="0" data-have="' + c + '" value="' + (stock[c] || '') + '" placeholder="0" aria-label="' + T('Уже есть: ', 'In stock: ') + esc(name(c)[0]) + '">'; };
      var h = '<p class="res">' + item(top[1]) + ' ' + T('Успех ', 'Success ') + dec(top[3], top[3] % 1 ? 1 : 0) + '%, ' + T('попыток: ', 'attempts: ') + '<b>' + fmt(top.runs) + '</b>. ' + T('Нужен уровень ремесла ', 'Crafting level required: ') + top[5] + '.</p>';
      if (top[7].length) h += '<p>' + T('Качество за одну попытку: ', 'Grade per attempt: ') + top[7].map(function (g) { return '<span class="tag n' + g[0] + '">' + d.grade[g[0]] + ' ' + dec(g[1], g[1] % 1 ? 1 : 0) + '%</span>'; }).join(' ') + '</p>';
      h += '<h2>' + T('Собрать', 'Gather') + '</h2>' + table([T('Материал', 'Material'), '#' + T('Всего', 'Total'), '#' + T('Уже есть', 'In stock'), '#' + T('Осталось', 'Left')], raw.map(function (x) {
        return [item(x[0]) + (x[3] ? ' <button type="button" class="lnk" data-make="' + x[0] + '">' + T('делать самому', 'craft it') + '</button>' : ''), fmt(x[1]), have(x[0]), x[2] ? '<b>' + fmt(x[2]) + '</b>' : '<span class="tag free">' + T('готово', 'done') + '</span>'];
      }));
      if (gold) h += '<p>' + T('То, что есть у торговцев, обойдётся в ', 'Parts sold by merchants cost ') + '<span class="gold">' + fmt(gold) + '</span></p>';
      if (mid.length) h += '<h2>' + T('Сделать по пути', 'Craft along the way') + '</h2>' + table([T('Заготовка', 'Part'), '#' + T('Нужно', 'Needed'), '#' + T('Уже есть', 'In stock'), '#' + T('Попыток', 'Attempts'), '#' + T('Успех', 'Success')], mid.map(function (x) {
        return [item(x[0]) + ' <button type="button" class="lnk" data-buy="' + x[0] + '">' + T('куплю готовое', 'buy it') + '</button>', fmt(x[1]), have(x[0]), fmt(x[3]), dec(x[4][3], 0) + '%'];
      }));
      out.innerHTML = h;
      history.replaceState(null, '', '?r=' + top[0]);
    }
    box.addEventListener('change', function (ev) {
      var c = ev.target.dataset.have;
      if (c) { stock[c] = Math.max(0, Math.floor(+ev.target.value || 0)); if (!stock[c]) delete stock[c]; put('stock', stock); }
      draw();
    });
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.buy) { buy[b.dataset.buy] = 1; put('buy', buy); draw(); }
      if (b.dataset.make) { delete buy[b.dataset.make]; put('buy', buy); draw(); }
      if (b.hasAttribute('data-copy')) copy(b, name(by[f.rec.value][1])[0] + ' x' + clamp(f.n.value, 1, 99) + ':\n' + last.map(function (x) { return '- ' + name(x[0])[0] + ': ' + fmt(x[2]); }).join('\n'));
    });
    draw();
  });

  // ---------------------------------------------------------------- таймеры боссов
  $$('[data-boss]').forEach(function (box) {
    var l = JSON.parse($('script', box).textContent), out = $('.out', box), snd = $('[data-k=snd]', box), on = $('[data-k=on]', box);
    var kill = get('boss', {}), rang = {}, ac = null, title = document.title;
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    var left = function (b) { return kill[b[0]] ? Math.round((kill[b[0]] + b[5] * 1000 - Date.now()) / 1000) : null; };
    function beep() {
      if (!snd.checked) return;
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        [0, 0.25, 0.5].forEach(function (t) {
          var o = ac.createOscillator(), g = ac.createGain();
          o.frequency.value = 880; g.gain.value = 0.15;
          o.connect(g); g.connect(ac.destination);
          o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.15);
        });
      } catch (e) { /* звук недоступен */ }
    }
    function state(b) {
      var s = left(b);
      if (s === null) return '';
      if (s <= 0) return '<span class="tag free">' + T('уже мог появиться', 'may be up') + '</span>';
      return '<b class="cd">' + (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + two(Math.floor(s % 3600 / 60)) + ':' + two(s % 60) + '</b><br><small>' + T('в ', 'at ') + new Date(Date.now() + s * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '</small>';
    }
    function draw() {
      var r = l.filter(function (b) { return !on.checked || kill[b[0]]; });
      r.sort(function (a, b) { var x = left(a), y = left(b); return (x === null) - (y === null) || (x === null ? a[2] - b[2] : x - y); });
      out.innerHTML = r.length ? table([T('Босс', 'Boss'), T('Возрождение', 'Respawn'), T('Осталось', 'Left'), ''], r.map(function (b) {
        var m = b[5] / 60;
        return ['<a class="it" href="' + root + 'mobs/' + b[0] + '.html">' + (b[6] ? '<img class="mp r3" src="' + stat + 'img/m/' + b[6] + '.webp" alt="">' : '') + '<span><span class="n">' + esc(b[1]) + '</span><br><small>' + b[2] + T(' ур., ', ' lv, ') + esc(b[3]) + '</small></span></a>',
          m < 120 ? m + T(' мин', ' min') : m / 60 + T(' ч', ' h'), '<span data-cd="' + b[0] + '">' + state(b) + '</span>',
          '<button type="button" class="btn sm" data-kill="' + b[0] + '">' + T('Убит сейчас', 'Killed now') + '</button>' + (kill[b[0]] ? ' <button type="button" class="lnk" data-back="' + b[0] + '">' + T('на 5 мин раньше', '5 min earlier') + '</button> <button type="button" class="lnk" data-off="' + b[0] + '">' + T('сбросить', 'reset') + '</button>' : '')];
      })) : '<p>' + T('Пока ни один таймер не запущен.', 'No timers running yet.') + '</p>';
    }
    function tick() {
      var up = 0;
      l.forEach(function (b) {
        var s = left(b), el = $('[data-cd="' + b[0] + '"]', out);
        if (s === null) return;
        if (el) el.innerHTML = state(b);
        if (s <= 0) { up++; if (!rang[b[0]]) { rang[b[0]] = 1; beep(); } } else rang[b[0]] = 0;
      });
      document.title = (up ? '(' + up + ') ' : '') + title;
    }
    l.forEach(function (b) { if (left(b) !== null && left(b) <= 0) rang[b[0]] = 1; });
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      var s = b.dataset;
      if (s.kill) kill[s.kill] = Date.now();
      if (s.back) kill[s.back] -= 300000;
      if (s.off) delete kill[s.off];
      if (b.hasAttribute('data-copy')) {
        var r = l.filter(function (x) { return kill[x[0]]; }).sort(function (x, y) { return left(x) - left(y); });
        if (!r.length) return;
        copy(b, r.map(function (x) { var t = Math.round(kill[x[0]] / 1000 + x[5]); return '**' + x[1] + '** (' + x[3] + '): <t:' + t + ':t>, <t:' + t + ':R>'; }).join('\n'));
        return;
      }
      put('boss', kill);
      draw();
      tick();
    });
    on.addEventListener('input', draw);
    draw();
    tick();
    setInterval(tick, 1000);
  });
})();
