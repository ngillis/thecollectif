// Client area: decrypts the page content after login and lays it out.
// Home shows the three services; each service has its own page:
// a short bio, then Samples, Price sheet and Terms, each reached by
// scrolling or by the arrow link above it.
(function () {
  'use strict';

  var main = document.getElementById('portal');
  var ovRoot = document.getElementById('ov-root');

  if (!window.TCVault || !TCVault.isUnlocked()) { location.replace('/?login'); return; }

  document.querySelector('.p-logout').addEventListener('click', function () {
    TCVault.lock();
    location.href = '/';
  });

  /* ───────── helpers ───────── */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) { return; }
        if (k === 'class') { el.className = v; }
        else if (k === 'html') { el.innerHTML = v; }
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') { el.addEventListener(k.slice(2), v); }
        else if (v === true) { el.setAttribute(k, ''); }
        else { el.setAttribute(k, v); }
      });
    }
    for (var i = 2; i < arguments.length; i++) { add(el, arguments[i]); }
    return el;
  }
  function add(el, kid) {
    if (kid === null || kid === undefined || kid === false) { return; }
    if (Array.isArray(kid)) { kid.forEach(function (k) { add(el, k); }); return; }
    el.append(kid && kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  // **bold** and *italic*, nothing else.
  function md(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  }
  // No paragraph ends on a single word: the last space becomes a hard one.
  function keepLast(node) {
    var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), last = null, t;
    while ((t = walker.nextNode())) { if (/\S/.test(t.nodeValue)) { last = t; } }
    if (!last) { return node; }
    var v = last.nodeValue.replace(/\s+$/, ''), i = v.lastIndexOf(' ');
    if (i > 0) { last.nodeValue = v.slice(0, i) + '\u00A0' + v.slice(i + 1); }
    else if (i === -1) {
      var prev = last.previousSibling || (last.parentNode !== node && last.parentNode.previousSibling);
      if (prev && prev.nodeType === 3) { prev.nodeValue = prev.nodeValue.replace(/ (\S*)$/, '\u00A0$1'); }
    }
    return node;
  }
  function p(cls, text) { return keepLast(h('p', { class: cls, html: md(text) })); }
  function dur(s) { s = Math.round(Number(s) || 0); return s ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : ''; }
  function playIcon() {
    return h('span', { class: 'play-i', 'aria-hidden': 'true', html: '<svg viewBox="0 0 12 12" width="10" height="10"><path d="M2 1l9 5-9 5z" fill="currentColor"/></svg>' });
  }
  var ARROW = '<svg class="arr" viewBox="0 0 12 18" width="9" height="13" aria-hidden="true"><path d="M6 1v15M1.5 11.5 6 16l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';

  var MEDIA = {};
  function img(name, alt) {
    var el = h('img', { alt: alt || '', decoding: 'async', draggable: 'false' });
    var m = MEDIA[name];
    if (m) { TCVault.mediaUrl(m[0], m[1]).then(function (u) { el.src = u; el.classList.add('ready'); }); }
    return el;
  }

  // Nothing here is for keeping: no context menu or drag-off on the work.
  document.addEventListener('contextmenu', function (e) { if (e.target.closest('img, video, .media, .pg, .plate')) { e.preventDefault(); } });
  document.addEventListener('dragstart', function (e) { if (e.target.closest('img, video')) { e.preventDefault(); } });

  /* ───────── home: the three services ───────── */
  function home(c) {
    return h('section', { class: 'p-home' },
      h('div', { class: 'eyebrow fade' }, c.home.eyebrow),
      h('nav', { class: 'p-choices', 'aria-label': 'Services' }, c.services.map(function (s, i) {
        return h('a', { class: 'p-choice fade', href: '#' + s.id, style: 'animation-delay:' + (0.25 + i * 0.18) + 's' }, s.title);
      })));
  }

  /* ───────── a service page ───────── */
  // Jump link to the next part of the page: "PRICE SHEET ↓".
  function jump(label, targetId) {
    var a = h('a', { class: 'p-jump', href: '#' + targetId, html: '<span>' + esc(label) + '</span>' + ARROW });
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var t = document.getElementById(targetId);
      if (t) { t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    });
    return h('div', { class: 'p-jump-row' }, a);
  }

  function service(c, s) {
    var parts = [];
    if (s.samples) { parts.push(['Samples', s.id + '-samples', function () { return samples(c, s); }]); }
    parts.push(['Price sheet', s.id + '-prices', function () { return prices(c, s); }]);
    parts.push(['Terms', s.id + '-terms', function () { return terms(c, s); }]);

    var intro = h('section', { class: 'p-svc-top' },
      h('a', { class: 'p-back fade', href: '#' }, '← All services'),
      h('h1', { class: 'p-svc-title fade' }, s.title),
      h('div', { class: 'p-svc-bio fade' }, s.bio.map(function (b) { return p('', b); })),
      s.quote ? quote(c.quote) : null,
      jump(parts[0][0], parts[0][1]));

    var sections = parts.map(function (part, i) {
      var next = parts[i + 1];
      return h('section', { class: 'p-part', id: part[1] },
        h('h2', { class: 'p-h2 reveal' }, part[0]),
        part[2](),
        next ? jump(next[0], next[1]) : null);
    });
    return [intro].concat(sections);
  }

  function quote(q) {
    return h('figure', { class: 'p-quote fade' },
      keepLast(h('blockquote', null, q.text)),
      h('figcaption', null, h('span', { class: 'q-by' }, q.by), h('span', { class: 'q-role', html: md(q.role) })));
  }

  /* ───────── price sheet ───────── */
  function cell(v, cls) {
    var td = h('td', { class: cls || null });
    if (Array.isArray(v)) {
      td.append(keepLast(h('span', { class: 'c-main', html: md(v[0]) })));
      td.append(keepLast(h('span', { class: 'c-sub', html: md(v[1]) })));
    } else {
      td.innerHTML = md(v);
      keepLast(td);
    }
    return td;
  }

  function table(t, plain) {
    var n = t.cols.length, feeCol = !plain;
    return h('div', { class: 'p-table reveal' },
      t.title ? h('h3', { class: 'eyebrow' }, t.title) : null,
      h('div', { class: 'p-table-scroll' },
        h('table', { class: 'n' + n + (plain ? ' plain' : '') },
          h('thead', null, h('tr', null, t.cols.map(function (col, i) {
            return h('th', { scope: 'col', class: feeCol && i === n - 1 ? 'fee' : null }, col);
          }))),
          h('tbody', null, t.rows.map(function (r) {
            return h('tr', null, r.map(function (v, i) {
              if (i === 0) { return keepLast(h('th', { scope: 'row' }, v)); }
              return cell(v, feeCol && i === n - 1 ? 'fee' : null);
            }));
          })))),
      t.note ? p('p-note', t.note) : null);
  }

  function prices(c, s) {
    return h('div', null,
      s.prices.map(function (k) { return table(c.tables[k]); }),
      p('p-note reveal p-valid', 'Prices in USD, valid through ' + c.validThrough + '.'));
  }

  /* ───────── terms ───────── */
  function pick(source, keys) {
    return { cols: source.cols, rows: keys.map(function (k) { return source.rows[k]; }).filter(Boolean) };
  }

  function terms(c, s) {
    var turn = pick(c.turnaround, s.turnaround);
    turn.title = 'Typical turnaround';
    turn.note = c.turnaround.note;
    var rev = pick(c.revisionsTable, s.revisions);
    rev.title = 'Revisions & changes';
    rev.note = c.revisionsIntro;
    return h('div', null,
      h('div', { class: 'p-how reveal' },
        h('h3', { class: 'eyebrow' }, 'How we work'),
        p('p-lede', c.howWeWork.intro),
        h('ol', { class: 'p-steps' }, c.howWeWork.steps.map(function (st, i) {
          return h('li', null, h('span', { class: 'p-step-n' }, String(i + 1).padStart(2, '0')),
            h('h4', null, st[0]), p('', st[1]));
        }))),
      table(turn, true),
      table(rev),
      h('div', { class: 'p-lists reveal' }, c.lists.map(function (l) {
        var items = l[1].filter(function (it) { return typeof it === 'string' || it.only === s.id; })
          .map(function (it) { return typeof it === 'string' ? it : it.text; });
        return h('div', { class: 'p-list' }, h('h3', { class: 'eyebrow' }, l[0]),
          h('ul', null, items.map(function (item) { return keepLast(h('li', { html: md(item) })); })));
      })),
      p('p-callout reveal', c.noGuarantees),
      h('div', { class: 'p-market reveal' }, h('h3', { class: 'eyebrow' }, c.market.title), p('', c.market.text)));
  }

  /* ───────── samples ───────── */
  function samples(c, s) {
    var w = c.work;
    return s.samples.map(function (row) {
      var key = row[1], items;
      if (key === 'decks') { items = w.decks.map(deckCard); }
      else if (key === 'slide') { items = [slideCard(w.slide)]; }
      else { items = w[key].map(videoCard); }
      return h('div', { class: 'p-work-row reveal' },
        h('div', { class: 'p-row-h' }, h('h3', { class: 'eyebrow' }, row[0]), h('span', null, String(items.length).padStart(2, '0'))),
        h('div', { class: key === 'teasers' || key === 'pitch' ? 'grid vid' : 'grid' }, items));
    });
  }

  function labels(title, line, extra) {
    return [h('div', { class: 'c-t' }, title), h('div', { class: 'c-s' }, [line, extra].filter(Boolean).join(' · '))];
  }

  function deckCard(d) {
    var media = h('button', { class: 'media', type: 'button', 'aria-label': 'Open ' + d.title + ' — ' + d.line }, img(d.cover));
    media.addEventListener('click', function () { openDeck(d); });
    return h('article', { class: 'card' }, media,
      h('div', null, labels(d.title, d.line, d.pages + '\u00A0pages'), h('div', { class: 'c-m' }, 'Open deck')));
  }

  function slideCard(s) {
    var media = h('button', { class: 'media', type: 'button', 'aria-label': 'Open ' + s.title + ' — ' + s.line },
      img(s.cover), h('span', { class: 'play', 'aria-hidden': 'true' }, playIcon(), 'Open'));
    media.addEventListener('click', function () { openSlide(s); });
    return h('article', { class: 'card' }, media,
      h('div', null, labels(s.title, s.line), h('div', { class: 'c-m' }, 'Open slide')));
  }

  function videoCard(v) {
    var button = h('button', { class: 'play', type: 'button', 'aria-label': 'Play ' + v.title + ' — ' + v.line }, playIcon(), 'Play');
    var media = h('div', { class: 'media vid' }, img(v.poster), button);
    button.addEventListener('click', function () { playVideo(media, v); });
    return h('article', { class: 'card' }, media, h('div', null, labels(v.title, v.line, dur(v.dur))));
  }

  function playVideo(media, v) {
    document.querySelectorAll('.media.playing').forEach(function (m) { if (m !== media && m._reset) { m._reset(); } });
    var before = Array.prototype.slice.call(media.childNodes);
    media._reset = function () { media.classList.remove('playing'); media.replaceChildren.apply(media, before); media._reset = null; };
    media.classList.add('playing');
    media.replaceChildren(h('iframe', {
      src: 'https://player.vimeo.com/video/' + v.id + '?h=' + v.h + '&badge=0&autopause=0&dnt=1&autoplay=1',
      title: v.title + ' — ' + v.line,
      allow: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
      referrerpolicy: 'strict-origin-when-cross-origin'
    }));
  }

  /* ───────── overlays: decks and the slide ───────── */
  var OV = null;
  function openOverlay(eyebrowText, name, body) {
    closeOverlay();
    var count = h('span', { class: 'ov-count' });
    var bar = h('div', { class: 'ov-bar' },
      h('div', { class: 'ov-ttl' }, h('div', { class: 'ov-eyebrow' }, eyebrowText), h('div', { class: 'ov-name' }, name)),
      h('span', { class: 'ov-grow' }), count,
      h('button', { class: 'ov-close', type: 'button', onclick: closeOverlay }, 'Close'));
    var el = h('div', { class: 'ov', role: 'dialog', 'aria-modal': 'true', 'aria-label': name }, bar, body);
    ovRoot.append(el);
    document.body.classList.add('noscroll');
    OV = { el: el, count: count, onKey: function (e) { if (e.key === 'Escape') { e.preventDefault(); closeOverlay(); } } };
    document.addEventListener('keydown', OV.onKey, true);
    bar.querySelector('.ov-close').focus();
    return OV;
  }
  function closeOverlay() {
    if (!OV) { return; }
    document.removeEventListener('keydown', OV.onKey, true);
    if (OV.cleanup) { OV.cleanup(); }
    OV.el.remove(); OV = null;
    document.body.classList.remove('noscroll');
  }

  function openDeck(d) {
    var pages = h('div', { class: 'ov-pages' });
    var scroll = h('div', { class: 'ov-scroll', tabindex: '0' }, pages);
    var my = openOverlay(d.title, d.line, scroll);
    var items = [];
    // Pages are decrypted as they come near the screen.
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting || en.target._loaded) { return; }
        en.target._loaded = true;
        en.target.append(img(en.target._name, 'Page ' + en.target._n));
        io.unobserve(en.target);
      });
    }, { root: scroll, rootMargin: '800px 0px' });
    for (var n = 1; n <= d.pages; n++) {
      var el = h('div', { class: 'pg', style: 'aspect-ratio:' + d.aspect });
      el._name = d.prefix + String(n).padStart(2, '0') + '.jpg'; el._n = n;
      items.push(el); pages.append(el); io.observe(el);
    }
    my.cleanup = function () { io.disconnect(); };
    function label() {
      var top = scroll.scrollTop + scroll.clientHeight * 0.35, cur = 1;
      for (var i = 0; i < items.length; i++) { if (items[i].offsetTop <= top) { cur = i + 1; } }
      my.count.textContent = 'Page ' + cur + ' of ' + d.pages;
      my.cur = cur;
    }
    label();
    var tick = 0;
    scroll.addEventListener('scroll', function () { if (tick) { return; } tick = requestAnimationFrame(function () { tick = 0; label(); }); }, { passive: true });
    function go(k) { var it = items[Math.max(0, Math.min(items.length - 1, k - 1))]; if (it) { scroll.scrollTo({ top: it.offsetTop - 12 }); } }
    scroll.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go((my.cur || 1) + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go((my.cur || 1) - 1); }
      else if (e.key === 'Home') { e.preventDefault(); go(1); }
      else if (e.key === 'End') { e.preventDefault(); go(d.pages); }
    });
    setTimeout(function () { scroll.focus(); }, 30);
  }

  var fontsAsked = false;
  function nixFonts() {
    if (fontsAsked) { return; } fontsAsked = true;
    document.head.append(h('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,500;0,600;1,400&family=IM+Fell+English+SC&display=swap' }));
  }

  // The Dödsdansen plate, authored at 960 x 540: its own artwork, untouched.
  function openSlide(s) {
    nixFonts();
    var vid = h('video', { class: 'nx-bg', loop: true, muted: true, playsinline: true, 'aria-hidden': 'true' });
    vid.muted = true;
    var poster = MEDIA[s.cover], clip = MEDIA[s.video];
    if (poster) { TCVault.mediaUrl(poster[0], poster[1]).then(function (u) { vid.poster = u; }); }
    var mark = '<svg viewBox="0 0 100 100" width="9.4" height="9.4" fill="none" stroke="#C0473C" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M50 12v78M30 30h40M24 50h52M34 70h32"/></svg>';
    var stage = h('div', { class: 'nx-stage' }, vid,
      h('div', { class: 'nx-hdr' }, 'Dödsdansen'),
      h('div', { class: 'nx-rhr' }, 'Projektbeskrivning'),
      h('div', { class: 'nx-eyebrow' }, '01  ·  Filmen'),
      h('div', { class: 'nx-folio' }, '2'),
      h('div', { class: 'nx-cap' },
        h('p', { html: '<em><span class="nx-drop">D</span>ödsdansen</em> är en trollbindande folkhorror om tre generationer kvinnor och en uråldrig ondska i skogen — en faustisk fabel om hunger, lust och längtan som ekar <em>The Witch</em>, <em>Midsommar</em> och <em>Nosferatu</em>.' }),
        h('p', { html: '<span class="nx-pmark">' + mark + '</span>Det är den första filmatiseringen av legenden om näcken, och Liv Ullmanns kanske sista stora filmroll — en blandning av saga, skräck och historiskt drama under en av Sveriges mest formgivande epoker: svältåret 1867.' })),
      h('div', { class: 'nx-hint' }, 'Klicka för att spela'));
    var plate = h('div', { class: 'plate paused', role: 'button', tabindex: '0', 'aria-label': 'Play or pause the slide' }, stage);
    var body = h('div', { class: 'ov-scroll slide-ov' },
      h('div', { class: 'slide-box' }, plate, h('div', { class: 'slide-hint' }, 'Click the slide to pause or play')));
    var my = openOverlay(s.title, s.line, body);
    function fit() { var w = plate.clientWidth; if (w) { stage.style.setProperty('--s', w / 960); } }
    fit();
    var ro = new ResizeObserver(fit); ro.observe(plate);
    my.cleanup = function () { ro.disconnect(); vid.pause(); };
    function paused() { plate.classList.toggle('paused', vid.paused); }
    vid.addEventListener('play', paused); vid.addEventListener('pause', paused);
    function toggle() { if (vid.paused) { var q = vid.play(); if (q && q.catch) { q.catch(function () {}); } } else { vid.pause(); } }
    plate.addEventListener('click', toggle);
    plate.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
    if (clip) {
      TCVault.mediaUrl(clip[0], clip[1]).then(function (u) {
        vid.src = u;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) { toggle(); }
      });
    }
  }

  /* ───────── routing ───────── */
  var C = null, reveal = null;

  function render() {
    closeOverlay();
    var id = location.hash.replace(/^#/, '');
    var s = C.services.filter(function (x) { return x.id === id; })[0];
    document.body.classList.toggle('on-home', !s);
    document.querySelectorAll('.p-nav a').forEach(function (a) { a.classList.toggle('on', !!s && a.getAttribute('href') === '#' + s.id); });
    var foot = h('footer', { class: 'p-foot' },
      h('span', null, 'Confidential · Prices in USD, valid through ' + C.validThrough),
      h('span', null, 'The Collectif · ' + C.edition));
    main.replaceChildren.apply(main, s ? service(C, s).concat([foot]) : [home(C)]);
    document.title = s ? 'The Collectif — ' + s.title : 'The Collectif — Client area';
    window.scrollTo(0, 0);

    if (reveal) { reveal.disconnect(); }
    reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); reveal.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { reveal.observe(el); });
  }

  TCVault.content().then(function (c) {
    C = c;
    MEDIA = c.media || {};
    var nav = document.querySelector('.p-nav');
    nav.replaceChildren.apply(nav, c.services.map(function (s) { return h('a', { href: '#' + s.id }, s.title); }));
    nav.hidden = false;
    document.querySelector('.p-user').hidden = false;
    document.querySelector('.p-who').textContent = TCVault.who();
    window.addEventListener('hashchange', render);
    render();
  }).catch(function () {
    // A stale or broken session: back to the login box.
    TCVault.lock();
    location.replace('/?login');
  });
})();
