/* guest_host.js - the <webview> tag, host page side.
 *
 * Injected into the host page before its own scripts (see wv_guest.inl).
 * Turns every <webview> (or <web-view>) element into a live guest page that
 * C keeps positioned over the element.
 *
 *   <webview src="https://example.com" partition="work" incognito allowpopups>
 *     <p>Shown when the page cannot be loaded.</p>
 *     <p data-loading>Shown while it loads the first time.</p>
 *   </webview>
 *
 * Attributes besides src/partition/incognito/allowpopups:
 *   transparent            where the page paints no background of its own,
 *                          your page shows through (like an iframe)
 *   transparent="force"    the page's own background is removed as well
 *   overlays="auto"        (default) your elements that CSS paints above the
 *                          webview - z-index, positioning, tree order, the
 *                          top layer - are drawn above it. See "in front".
 *   overlays="marked"      only elements marked data-over-webview are
 *   backdrop, backdrop-interval, frozen    see below
 * CSS opacity on the element or any ancestor reaches the page too.
 *
 * Element API (all async ones return Promises):
 *   el.document / el.window           the guest's own, see "remote DOM":
 *                                     el.document.body.style.color = 'red'
 *   el.src / el.loadURL(url) / el.getURL() / el.getTitle()
 *   el.goBack() el.goForward() el.reload() el.stop()
 *   el.canGoBack() el.canGoForward()
 *   el.executeScript(code)            string: its completion value
 *   el.executeScript(fn, ...args)     function: awaited, args are JSON
 *   el.insertCSS(css) -> key          el.removeInsertedCSS(key)
 *   el.addInitScript(code)            before the page's own scripts, every load
 *   el.send(channel, ...args)         arrives in the page as a message event
 *   el.capturePage('png'|'jpeg')      el.freeze() / el.unfreeze()
 *   el.setZoomFactor(f) el.openDevTools() el.focusPage()
 *   el.grab(selectorOrElementPoint, options) -> content payload
 *   el.startPicker(options) / el.stopPicker()
 *
 * Events on the element (CustomEvent, data in e.detail):
 *   created, did-start-navigation, did-navigate, did-navigate-in-page,
 *   did-finish-load, did-fail-load, dom-ready, page-title-updated,
 *   history-changed, new-window, ipc-message, render-process-gone,
 *   unsupported, content-grabbed, picker-closed,
 *   grab-drag-start, grab-drag-move, grab-drag-end
 * And on whatever element content is dropped onto (bubbles):
 *   grabover, grabdrop
 */
(function () {
  'use strict';
  if (window.top !== window) return;
  if (!window.chrome || !window.chrome.webview) return;
  if (window.__wvGuestHost) return;

  var SEP = '\x1f';
  var TAGS = 'webview, web-view';
  var post = window.chrome.webview.postMessage.bind(window.chrome.webview);
  /* ids are unique for the life of the app, not just this document, so a
     late message about a guest of the previous page can never be mistaken
     for one of ours */
  var nextId = (Date.now() % 1000000) * 1000 + 1;
  var nextReq = (Date.now() % 1000000) * 1000 + 1; /* same reason as ids */
  var pending = new Map();   /* req -> {resolve, reject, awaited} */
  var byId = new Map();      /* guest id -> element */
  var states = new WeakMap(); /* element -> internal state */

  function send(op, id, req, args) {
    var msg = '__wvg' + SEP + op + SEP + id + SEP + (req || 0);
    if (args !== undefined) msg += SEP + args;
    post(msg);
  }

  function request(op, id, args, awaited) {
    var req = nextReq++;
    return new Promise(function (resolve, reject) {
      pending.set(req, { resolve: resolve, reject: reject, awaited: !!awaited, guestId: id });
      send(op, id, req, args);
    });
  }

  /* ---------------------------------------------------------------- styles */
  function installStyle() {
    if (document.getElementById('__wv-guest-style')) return;
    var st = document.createElement('style');
    st.id = '__wv-guest-style';
    st.textContent =
      ':where(webview, web-view){display:inline-block;position:relative;' +
      'width:300px;height:150px;overflow:hidden;box-sizing:border-box;}' +
      ':where(webview, web-view)[data-state=frozen]{background-size:100% 100%;' +
      'background-repeat:no-repeat;}' +
      'webview:not([data-state=failed]):not([data-state=unsupported])>:not([data-loading]),' +
      'web-view:not([data-state=failed]):not([data-state=unsupported])>:not([data-loading])' +
      '{display:none!important}' +
      'webview:not([data-state=loading])>[data-loading],' +
      'web-view:not([data-state=loading])>[data-loading]{display:none!important}';
    (document.head || document.documentElement).appendChild(st);
  }

  /* ------------------------------------------------------------ geometry */
  /* The visible part of the element: its box, cut by the viewport and by
     every ancestor that clips its overflow. */
  function clipRect(el, r) {
    var x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
    x1 = Math.max(x1, 0); y1 = Math.max(y1, 0);
    x2 = Math.min(x2, window.innerWidth); y2 = Math.min(y2, window.innerHeight);
    var node = el;
    for (;;) {
      var parent = node.parentElement;
      if (!parent) {
        var root = node.getRootNode && node.getRootNode();
        parent = root && root.host ? root.host : null;
      }
      if (!parent || parent === document.documentElement || parent === document.body) break;
      var cs = getComputedStyle(parent);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' ||
          /paint|strict|content/.test(cs.contain)) {
        var pr = parent.getBoundingClientRect();
        var left = pr.left + parent.clientLeft, top = pr.top + parent.clientTop;
        x1 = Math.max(x1, left); y1 = Math.max(y1, top);
        x2 = Math.min(x2, left + parent.clientWidth);
        y2 = Math.min(y2, top + parent.clientHeight);
      }
      if (cs.position === 'fixed') break;
      node = parent;
    }
    return { x: x1, y: y1, w: Math.max(0, x2 - x1), h: Math.max(0, y2 - y1) };
  }

  function isRendered(el) {
    if (!el.isConnected) return false;
    if (el.checkVisibility) {
      return el.checkVisibility({ checkVisibilityCSS: true });
    }
    return el.getClientRects().length > 0;
  }

  /* ------------------------------------------- your elements, in front */
  /* A guest is a native window above your page, so nothing of yours could be
     drawn over it by the browser itself. Instead, every element of yours
     that should be in front cuts a hole in the guest window and shows
     through it - clicks included. Which ones:
       - overlays="auto" (the default): every element that CSS paints above
         the <webview>, worked out the way the browser does it - stacking
         contexts, z-index, positioning, tree order, :modal dialogs and
         popovers in the top layer (and a dialog's ::backdrop). So a menu
         with z-index:10 opens over the webview; one with z-index:-1, or
         one that comes earlier in the page with no z-index at all, goes
         under it, exactly as it would over an <iframe>. See "paint order".
       - always: elements marked data-over-webview, or registered with
         webviewOverlay.add - for what automatic detection cannot see, such
         as elements inside closed shadow roots.

     The hole is grown to cover what the element paints outside its box -
     box-shadow, outline, a drop-shadow() filter - and while any hole is open
     the <webview> element shows a fresh snapshot of the page underneath
     (the "backdrop"), so shadows, transparency and blur land on the page
     instead of on a blank rectangle. Tuning, on the <webview>:
       backdrop="live"    snapshot refreshed every backdrop-interval ms
                          (default 250) while something is on top - default
       backdrop="static"  one snapshot when the overlay appears
       backdrop="off"     plain holes, no snapshot
     A number in data-over-webview="12" replaces the automatic extent.       */
  var registered = new Set();

  /* how far past its border box an element paints: [left, top, right, bottom] */
  function paintExtent(cs) {
    var e = [0, 0, 0, 0];
    function grow(x, y, blur, spread) {
      var reach = Math.max(0, blur + spread);
      e[0] = Math.max(e[0], reach - x); e[2] = Math.max(e[2], reach + x);
      e[1] = Math.max(e[1], reach - y); e[3] = Math.max(e[3], reach + y);
    }
    function lengths(str) {
      return (str.match(/-?\d*\.?\d+px/g) || []).map(parseFloat);
    }
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      cs.boxShadow.split(/,(?![^(]*\))/).forEach(function (part) {
        if (/\binset\b/.test(part)) return;
        var n = lengths(part);
        if (n.length >= 2) grow(n[0], n[1], n[2] || 0, n[3] || 0);
      });
    }
    if (cs.filter && cs.filter.indexOf('drop-shadow') >= 0) {
      (cs.filter.match(/drop-shadow\([^()]*(\([^()]*\)[^()]*)*\)/g) || []).forEach(function (part) {
        var n = lengths(part);
        /* a drop-shadow's blur is a standard deviation: 2x covers it */
        if (n.length >= 2) grow(n[0], n[1], (n[2] || 0) * 2, 0);
      });
    }
    if (cs.outlineStyle && cs.outlineStyle !== 'none') {
      var o = (parseFloat(cs.outlineWidth) || 0) + (parseFloat(cs.outlineOffset) || 0);
      for (var i = 0; i < 4; i++) e[i] = Math.max(e[i], o);
    }
    return e.map(function (n) { return Math.ceil(n); });
  }

  function overlayRects() {
    var list = [];
    function add(el, pad) {
      /* a webview marked by mistake would cut holes in itself */
      if (!el.isConnected || states.has(el)) return;
      if (el.checkVisibility) {
        if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;
      } else if (!el.getClientRects().length) {
        return;
      }
      var r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      var cs = getComputedStyle(el);
      var ext = (pad === null) ? paintExtent(cs) : [pad, pad, pad, pad];
      var grown = ext[0] || ext[1] || ext[2] || ext[3];
      var rad = grown ? 0 : Math.min(parseFloat(cs.borderTopLeftRadius) || 0,
                                     r.width / 2, r.height / 2);
      list.push({ el: el, l: r.left - ext[0], t: r.top - ext[1], r: r.right + ext[2],
                  b: r.bottom + ext[3], rad: rad });
    }
    function padOf(v) {
      var n = parseFloat(v);
      return isNaN(n) ? null : n;
    }
    var marked = document.querySelectorAll('[data-over-webview]');
    for (var i = 0; i < marked.length; i++) {
      add(marked[i], padOf(marked[i].getAttribute('data-over-webview')));
    }
    registered.forEach(function (entry) {
      if (!entry.el.isConnected) { registered.delete(entry); return; }
      add(entry.el, entry.pad);
    });
    return list;
  }

  /* holes for one guest: the overlay rects that cross its visible part,
     relative to it, in physical pixels */
  function holesFor(el, c, rects, dpr) {
    var hit = [], seen = new Set();
    for (var i = 0; i < rects.length; i++) {
      var o = rects[i];
      if (o.el) {
        if (seen.has(o.el) || el.contains(o.el)) continue;
        seen.add(o.el);
      }
      var l = Math.max(o.l, c.x), t = Math.max(o.t, c.y);
      var r = Math.min(o.r, c.x + c.w), b = Math.min(o.b, c.y + c.h);
      if (r <= l || b <= t) continue;
      hit.push(o);
    }
    /* a menu's items, text and icons sit inside the menu's own hole: only
       the outermost shapes are cut, biggest first */
    hit.sort(function (a, b) { return (b.r - b.l) * (b.b - b.t) - (a.r - a.l) * (a.b - a.t); });
    var kept = [];
    for (var j = 0; j < hit.length && kept.length < 200; j++) {
      var h = hit[j], inside = false;
      for (var k = 0; k < kept.length && !inside; k++) {
        var q = kept[k], d = q.rad * 0.3; /* clear of the rounded corners */
        inside = h.l >= q.l + d && h.t >= q.t + d && h.r <= q.r - d && h.b <= q.b - d;
      }
      if (!inside) kept.push(h);
    }
    /* the whole shape, not the cut part: a rounded menu that hangs off
       the edge must not get rounded corners where the webview ends -
       the region is clipped to the window anyway */
    return kept.map(function (o) {
      return [o.l - c.x, o.t - c.y, o.r - o.l, o.b - o.t, o.rad].map(function (n) {
        return Math.round(n * dpr);
      }).join(',');
    });
  }

  /* ========================================================= paint order
   *
   * Which of your elements does CSS paint above a <webview>? The browser's
   * own rules (CSS 2.1 Appendix E, plus everything newer that makes a
   * stacking context), applied to a walk over the page:
   *
   *   Every element gets a key: one entry per stacking context it sits in,
   *   outermost first. An entry is [layer, z-index, tree position]; layers
   *   inside one stacking context paint in this order:
   *     1  stacking contexts with a negative z-index
   *     2  in-flow, non-positioned boxes (blocks, floats, inline content)
   *     5  positioned boxes with z-index auto/0, and stacking contexts that
   *        are not positioned (opacity < 1, transform, filter, ...)
   *     6  positive z-index
   *     7  the top layer: :modal dialogs, open popovers, fullscreen
   *   Ties go to tree order - later paints on top. A positioned box with
   *   z-index auto is not a stacking context: its in-flow content paints
   *   with it, its positioned descendants are separate entries of the
   *   stacking context around it - which is what the second entry of a
   *   flow element ([5,0,P] then [2,0,itself]) expresses.
   *   One key above the other, compared entry by entry = paints later.
   *
   * The walk is the flat tree (open shadow roots and slots included) and
   * stops at display:none, opacity:0, content-visibility:hidden. Only the
   * elements found above a webview are then checked for actually painting
   * something (a background, border, shadow, outline, text, an image, a
   * form control, ::before/::after content, a backdrop-filter) - a
   * transparent wrapper cuts no hole; its painted children do.
   *
   * Checking for paint, and measuring, is done per frame and only for the
   * elements near the webview at that moment.
   *
   * Cost. The walk reads ~20 style properties per element: about 1 ms per
   * 300 elements. It runs again only when something may have changed - DOM
   * and attribute mutations, hover, focus, transitions and animations
   * starting or ending, popovers and dialogs toggling, resizes - at most
   * every 120 ms (longer on big pages: never more than ~10% of the time),
   * and once a second regardless. Positions are re-measured on frames where
   * something can have moved - scrolling, resizing, mutations, running
   * animations - so scrolling and moving elements stay exact and a still
   * page costs next to nothing. */
  var paint = {
    dirty: true, soon: false, last: -1e9, took: 0, watching: false,
    geo: true,          /* something may have moved since last frame */
    mo: null, roots: new WeakSet(), /* the observer, and shadow roots it watches */
    lists: new Map(),   /* webview element -> elements above it */
    order: ''           /* ids bottom -> top as last sent */
  };
  var SKIP_TAGS = { script: 1, style: 1, template: 1, head: 1, noscript: 1, link: 1,
                    meta: 1, title: 1, base: 1 };
  /* painted as one thing; their children are not boxes of the page */
  var ATOMIC = { img: 1, video: 1, audio: 1, canvas: 1, iframe: 1, embed: 1, object: 1,
                 input: 1, textarea: 1, select: 1, progress: 1, meter: 1, svg: 1,
                 math: 1, picture: 0 };
  var VISUAL = { img: 1, video: 1, audio: 1, canvas: 1, iframe: 1, embed: 1, object: 1,
                 input: 1, textarea: 1, select: 1, button: 1, progress: 1, meter: 1,
                 svg: 1, math: 1, hr: 1 };

  function some(v) { return !!v && v !== 'none' && v !== 'auto' && v !== 'normal'; }

  function seenColor(c) {
    if (!c || c === 'transparent') return false;
    var m = /^rgba?\(([^)]*)\)$/.exec(c);
    if (m) {
      var p = m[1].split(/[\s,\/]+/).filter(Boolean);
      return p.length < 4 || parseFloat(p[3]) > 0;
    }
    var a = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c); /* color(), oklch() ... / alpha */
    return !a || parseFloat(a[1]) > 0;
  }

  function createsContext(cs, pos, zSet, opacity, contain) {
    if (pos === 'fixed' || pos === 'sticky' || zSet || opacity < 1) return true;
    if (cs.mixBlendMode !== 'normal' || cs.isolation === 'isolate') return true;
    /* (the -webkit- forms are the same values in Chromium) */
    if (some(cs.transform) || some(cs.translate) || some(cs.rotate) || some(cs.scale) ||
        some(cs.perspective) || some(cs.filter) || some(cs.backdropFilter) ||
        some(cs.clipPath) || some(cs.maskImage)) return true;
    if (contain !== 'none' && /layout|paint|strict|content/.test(contain)) return true;
    if (cs.containerType && cs.containerType !== 'normal') return true;
    return cs.willChange !== 'auto' &&
      /opacity|transform|translate|rotate|scale|filter|perspective|clip-path|mask|isolation|mix-blend-mode/
        .test(cs.willChange);
  }

  /* the box that position:fixed descendants are placed (and clipped) by */
  function holdsFixed(cs) {
    return some(cs.transform) || some(cs.translate) || some(cs.rotate) || some(cs.scale) ||
      some(cs.perspective) || some(cs.filter) || some(cs.backdropFilter) ||
      /layout|paint|strict|content/.test(cs.contain) ||
      (cs.containerType && cs.containerType !== 'normal') ||
      /transform|translate|rotate|scale|perspective|filter/.test(cs.willChange);
  }

  function inTopLayer(n, fullscreen) {
    if (n === fullscreen) return true;
    if (n.localName !== 'dialog' && !n.hasAttribute('popover')) return false;
    try { if (n.matches(':modal')) return true; } catch (e) { /* old engine */ }
    try { if (n.matches(':popover-open')) return true; } catch (e) { /* old engine */ }
    return false;
  }

  function hasText(n) {
    var nodes = n.localName === 'slot' && n.assignedNodes ?
      n.assignedNodes({ flatten: true }) : (n.shadowRoot || n).childNodes;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].nodeType === 3 && /\S/.test(nodes[i].data)) return true;
    }
    return false;
  }

  function pseudoPaints(n, which) {
    var ps = getComputedStyle(n, which);
    var content = ps.content;
    if (!content || content === 'none' || content === 'normal' || ps.display === 'none') return false;
    return content !== '""' || ps.backgroundImage !== 'none' || seenColor(ps.backgroundColor) ||
      ps.boxShadow !== 'none' || parseFloat(ps.borderTopWidth) > 0 ||
      parseFloat(ps.borderBottomWidth) > 0 || parseFloat(ps.borderLeftWidth) > 0 ||
      parseFloat(ps.borderRightWidth) > 0;
  }

  /* does this element put any pixels on the screen itself */
  function paints(n, cs) {
    if (cs.visibility === 'visible') {
      if (cs.backgroundImage !== 'none' || seenColor(cs.backgroundColor) ||
          cs.boxShadow !== 'none' || some(cs.backdropFilter) || some(cs.webkitBackdropFilter) ||
          (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0)) return true;
      var sides = ['Top', 'Right', 'Bottom', 'Left'];
      for (var i = 0; i < 4; i++) {
        var st = cs['border' + sides[i] + 'Style'];
        if (st !== 'none' && st !== 'hidden' && parseFloat(cs['border' + sides[i] + 'Width']) > 0 &&
            seenColor(cs['border' + sides[i] + 'Color'])) return true;
      }
      if (VISUAL[n.localName] || hasText(n)) return true;
    }
    /* a visible ::before/::after can sit inside a hidden element */
    return pseudoPaints(n, '::before') || pseudoPaints(n, '::after');
  }

  /* A key is {b, t}: the entries of b, then those of t. b is shared with
     everything in the same stacking context, so a key costs one small
     array, not a copy of the whole chain. */
  /* is an opacity transition or animation running on it */
  function fadingIn(n) {
    if (!n.getAnimations) return false;
    var list = n.getAnimations();
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a.transitionProperty !== undefined) {
        if (a.transitionProperty === 'opacity') return true;
        continue;
      }
      try {
        var frames = a.effect && a.effect.getKeyframes();
        for (var k = 0; frames && k < frames.length; k++) {
          if ('opacity' in frames[k]) return true;
        }
      } catch (e) { /* not a keyframe effect */ }
    }
    return false;
  }

  function cmpKey(a, b) {
    var ab = a.b.length, bb = b.b.length;
    var la = ab + a.t.length, lb = bb + b.t.length, n = Math.min(la, lb);
    for (var i = (a.b === b.b) ? ab : 0; i < n; i++) {
      var x = i < ab ? a.b[i] : a.t[i - ab];
      var y = i < bb ? b.b[i] : b.t[i - bb];
      if (x[2] === y[2]) continue; /* the same element */
      if (x[0] !== y[0]) return x[0] - y[0];
      if (x[1] !== y[1]) return x[1] - y[1];
      return x[2] - y[2];
    }
    return la - lb; /* a descendant paints over its ancestor */
  }

  function scanPaint() {
    var started = performance.now();
    paint.dirty = false;
    paint.soon = false;
    paint.last = started;
    paint.geo = true;
    paint.lists = new Map();
    var root = document.documentElement;
    if (!root) return;
    var anyAuto = false;
    byId.forEach(function (el) {
      if ((el.getAttribute('overlays') || 'auto') !== 'marked') anyAuto = true;
    });
    /* nothing to work out: one webview, and only marked overlays */
    if (!anyAuto && byId.size < 2) return;
    var idx = 0, budget = 20000;
    var recs = [], views = [];
    var body = document.body, fullscreen = document.fullscreenElement;

    function visit(n, ctx) {
      if (--budget < 0 || SKIP_TAGS[n.localName]) return;
      var cs = getComputedStyle(n);
      var display = cs.display;
      if (display === 'none') return;
      var me = ++idx;
      if (display === 'contents') { children(n, ctx); return; } /* no box of its own */
      var opacity = parseFloat(cs.opacity);
      if (opacity === 0) {
        /* nothing of it shows - unless it is fading in right now: then look
           again next frame, not 120 ms later, or a toast would appear late */
        if (fadingIn(n)) paint.soon = true;
        return;
      }
      var contain = cs.contain;
      var pos = cs.position, positioned = pos !== 'static';
      var zText = cs.zIndex;
      var zApplies = positioned || ctx.flexy;
      var z = zApplies && zText !== 'auto' ? (parseInt(zText, 10) || 0) : 0;
      var top = inTopLayer(n, fullscreen);
      var sc = top || n === root ||
               createsContext(cs, pos, zApplies && zText !== 'auto', opacity, contain);
      var key;
      if (top) key = { b: [], t: [[7, 0, me]] };
      else if (sc) key = { b: ctx.sc, t: [[z < 0 ? 1 : (z > 0 ? 6 : 5), z, me]] };
      else if (positioned) key = { b: ctx.sc, t: [[5, 0, me]] };
      else key = { b: ctx.sc, t: ctx.pos ? [ctx.pos, [2, 0, me]] : [[2, 0, me]] };
      /* which overflow clips reach it: an absolute box escapes those of
         non-positioned ancestors, a fixed one all but a transformed one's */
      var clips = top ? [] : (pos === 'fixed' ? ctx.cf : (pos === 'absolute' ? ctx.ca : ctx.cl));
      if (states.has(n)) { views.push({ el: n, key: key }); return; }
      if (anyAuto && n !== root && n !== body) {
        recs.push({ el: n, cs: cs, key: key, clips: clips });
      }
      if (top && n.localName === 'dialog') {
        var bd = getComputedStyle(n, '::backdrop');
        if (seenColor(bd.backgroundColor) || bd.backgroundImage !== 'none' ||
            some(bd.backdropFilter)) {
          recs.push({ el: null, viewport: true, key: { b: [], t: [[7, 0, me - 0.5]] }, clips: [] });
        }
      }
      if (ATOMIC[n.localName] || cs.contentVisibility === 'hidden') return;
      var own = clips;
      if (n !== root && n !== body &&
          (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' ||
           (contain !== 'none' && /paint|strict|content/.test(contain)))) own = clips.concat([n]);
      var fixedHere = top || (sc && holdsFixed(cs));
      children(n, {
        sc: sc ? key.b.concat(key.t) : ctx.sc,
        pos: sc ? null : (positioned ? key.t[0] : ctx.pos),
        flexy: display.indexOf('flex') >= 0 || display.indexOf('grid') >= 0,
        cl: own,
        ca: (positioned || fixedHere) ? own : ctx.ca,
        cf: fixedHere ? own : ctx.cf
      });
    }
    function children(n, ctx) {
      var sr = n.shadowRoot;
      /* the document's observer does not see into shadow roots */
      if (sr && paint.mo && !paint.roots.has(sr)) { paint.roots.add(sr); observeForPaint(sr); }
      var list = sr ? sr.children : n.children;
      if (n.localName === 'slot' && n.assignedElements) {
        var assigned = n.assignedElements({ flatten: true });
        if (assigned.length) list = assigned;
      }
      for (var i = 0; i < list.length && budget > 0; i++) visit(list[i], ctx);
    }
    visit(root, { sc: [], pos: null, flexy: false, cl: [], ca: [], cf: [] });

    /* the guests' own stacking, bottom first */
    views.sort(function (a, b) { return cmpKey(a.key, b.key); });
    var order = views.map(function (v) { return states.get(v.el).id; }).join(',');
    if (order !== paint.order) {
      paint.order = order;
      if (views.length > 1) send('order', 0, 0, order);
    }

    if (!anyAuto) return;
    views.forEach(function (v) {
      if ((v.el.getAttribute('overlays') || 'auto') !== 'marked') paint.lists.set(v.el, []);
    });
    for (var i = 0; i < recs.length; i++) {
      for (var j = 0; j < views.length; j++) {
        var list = paint.lists.get(views[j].el);
        if (list && list.length < 4000 && cmpKey(recs[i].key, views[j].key) > 0) {
          list.push(recs[i]);
        }
      }
    }
    paint.took = performance.now() - started;
  }

  /* paint check and paint extent, once per walk, only when needed */
  function ready(p) {
    if (p.painting === undefined) {
      p.painting = p.viewport || paints(p.el, p.cs);
      if (p.painting) {
        p.ext = p.viewport ? [0, 0, 0, 0] : paintExtent(p.cs);
        p.radius = p.viewport ? '0' : p.cs.borderTopLeftRadius;
      }
    }
    return p.painting;
  }

  function watchPaint() {
    if (paint.watching) return;
    paint.watching = true;
    var dirty = function () { paint.dirty = true; paint.geo = true; };
    var moved = function () { paint.geo = true; };
    paint.mo = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i], s = r.type === 'attributes' && states.get(r.target);
        /* our own bookkeeping on the element changes nothing */
        if (s && (r.attributeName === 'data-state' || r.attributeName === 'data-busy' ||
                  (r.attributeName === 'style' && (s.bd || s.frozen)))) continue;
        if (r.target.hasAttribute && r.target.hasAttribute('data-wv-ghost')) continue;
        paint.dirty = true;
        paint.geo = true;
        return;
      }
    });
    observeForPaint(document);
    ['pointerover', 'pointerout', 'focusin', 'focusout', 'transitionrun', 'transitionstart',
     'transitionend', 'transitioncancel', 'animationstart', 'animationend', 'animationcancel',
     'toggle', 'fullscreenchange', 'close'].forEach(function (t) {
      document.addEventListener(t, dirty, { capture: true, passive: true });
    });
    window.addEventListener('resize', dirty);
    /* moves things, changes no paint order */
    ['scroll', 'load'].forEach(function (t) {
      document.addEventListener(t, moved, { capture: true, passive: true });
    });
    if (document.fonts && document.fonts.addEventListener) {
      document.fonts.addEventListener('loadingdone', moved);
    }
  }

  function observeForPaint(root) {
    paint.mo.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
  }

  function animating() {
    try { return document.getAnimations().length > 0; } catch (e) { return true; }
  }

  /* the elements above one webview that paint where it is, measured now.
     `c` is the webview's visible part. */
  function autoRects(el, c, boxes) {
    var list = paint.lists.get(el);
    if (!list || !list.length) return [];
    var near = 64; /* box-shadows reach out: look a bit around the box */
    function clipBox(c) {
      var b = boxes.get(c);
      if (!b) {
        var r = c.getBoundingClientRect();
        var l = r.left + c.clientLeft, t = r.top + c.clientTop;
        b = { l: l, t: t, r: l + c.clientWidth, b: t + c.clientHeight };
        boxes.set(c, b);
      }
      return b;
    }
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p.viewport) {
        if (ready(p)) out.push({ el: null, l: 0, t: 0, r: window.innerWidth, b: window.innerHeight, rad: 0 });
        continue;
      }
      if (!p.el.isConnected) continue;
      var bb = p.el.getBoundingClientRect();
      if (bb.width <= 0 && bb.height <= 0) continue;
      if (bb.right + near <= c.x || bb.left - near >= c.x + c.w ||
          bb.bottom + near <= c.y || bb.top - near >= c.y + c.h) continue;
      if (!ready(p)) continue;
      var l = bb.left - p.ext[0], t = bb.top - p.ext[1];
      var r = bb.right + p.ext[2], b = bb.bottom + p.ext[3];
      var cut = false;
      for (var k = 0; k < p.clips.length; k++) {
        var c = clipBox(p.clips[k]);
        if (c.l > l) { l = c.l; cut = true; }
        if (c.t > t) { t = c.t; cut = true; }
        if (c.r < r) { r = c.r; cut = true; }
        if (c.b < b) { b = c.b; cut = true; }
      }
      if (r <= l || b <= t) continue;
      var grown = p.ext[0] || p.ext[1] || p.ext[2] || p.ext[3];
      var rad = 0;
      if (!grown && !cut) {
        rad = parseFloat(p.radius) || 0;
        if (/%$/.test(p.radius)) rad = rad / 100 * Math.min(bb.width, bb.height);
        rad = Math.min(rad, bb.width / 2, bb.height / 2);
      }
      out.push({ el: p.el, l: l, t: t, r: r, b: b, rad: rad });
    }
    return out;
  }

  /* ------------------------------------------- opacity and transparency */
  /* The guest is its own surface, so the element's CSS opacity - and every
     ancestor's - is handed to it (see "look" in guest_agent.js). */
  var PLAIN_LOOK = '1000' + SEP + '0';
  function flatParent(n) {
    if (n.assignedSlot) return n.assignedSlot;
    var p = n.parentNode;
    if (p && p.nodeType === 11) return p.host || null;
    return p && p.nodeType === 1 ? p : null;
  }
  function lookOf(el) {
    var o = 1;
    for (var n = el; n && o > 0; n = flatParent(n)) {
      o *= parseFloat(getComputedStyle(n).opacity);
    }
    if (!(o >= 0)) o = 1;
    var t = el.getAttribute('transparent');
    var mode = t === null ? 0 : (t === 'force' ? 2 : 1);
    return Math.round(Math.min(1, o) * 1000) + SEP + mode;
  }

  /* ------------------------------------------------------- the backdrop */
  var BG_PROPS = ['backgroundImage', 'backgroundSize', 'backgroundOrigin',
                  'backgroundClip', 'backgroundRepeat', 'backgroundPosition'];

  function startBackdrop(el, s) {
    var bd = { ready: false, busy: false, timer: 0, saved: {} };
    BG_PROPS.forEach(function (p) { bd.saved[p] = el.style[p]; });
    s.bd = bd;
    refreshBackdrop(el, s, bd);
  }

  function refreshBackdrop(el, s, bd) {
    if (s.bd !== bd || bd.busy) return;
    bd.busy = true;
    request('capture', s.id, 'jpeg').then(function (url) {
      bd.busy = false;
      if (s.bd !== bd) return;
      el.style.backgroundImage = 'url("' + url + '")';
      el.style.backgroundSize = '100% 100%';
      el.style.backgroundOrigin = 'content-box';
      el.style.backgroundClip = 'content-box';
      el.style.backgroundRepeat = 'no-repeat';
      el.style.backgroundPosition = '0 0';
      bd.ready = true;
      schedule();
    }, function () {
      /* no picture (not loaded yet, or an old runtime): plain holes */
      bd.busy = false;
      bd.ready = true;
      schedule();
    });
    function schedule() {
      if (s.bd !== bd) return;
      if ((el.getAttribute('backdrop') || 'live') !== 'live') return;
      var ms = parseInt(el.getAttribute('backdrop-interval'), 10);
      bd.timer = setTimeout(function () { refreshBackdrop(el, s, bd); },
                            ms > 0 ? Math.max(ms, 50) : 250);
    }
  }

  function stopBackdrop(el, s) {
    var bd = s.bd;
    if (!bd) return;
    clearTimeout(bd.timer);
    s.bd = null;
    if (!s.frozen) BG_PROPS.forEach(function (p) { el.style[p] = bd.saved[p]; });
  }

  var tracking = false;
  function track() {
    var rects = overlayRects();
    var now = performance.now();
    /* never more than ~10% of the time on walking, however big the page */
    if ((paint.soon && now - paint.last >= Math.max(16, paint.took * 4)) ||
        now - paint.last >= Math.max(paint.dirty ? 120 : 1000, paint.took * 10)) scanPaint();
    var geo = paint.geo || animating();
    paint.geo = false;
    var boxes = new Map(); /* clip boxes measured this frame */
    byId.forEach(function (el) {
      var s = states.get(el);
      if (!s) return;
      var dpr = window.devicePixelRatio || 1;
      var vis = isRendered(el) ? 1 : 0;
      if (vis) {
        var look = lookOf(el);
        if (look !== s.look) {
          s.look = look;
          send('look', s.id, 0, look);
        }
      }
      var r = el.getBoundingClientRect();
      /* the content box: a border on the element stays visible around it */
      var bl = el.clientLeft, bt = el.clientTop;
      var box = { left: r.left + bl, top: r.top + bt,
                  right: r.left + bl + el.clientWidth, bottom: r.top + bt + el.clientHeight };
      var c = clipRect(el, box);
      /* An element of this page in fullscreen (a video, say) covers
         everything outside it - but a guest is a native window on top of
         the page, so it would float over the fullscreen video. Clip it to
         nothing meanwhile, like a webview scrolled out of view: hidden,
         still running. */
      var fs = document.fullscreenElement;
      if (fs && fs !== el && !fs.contains(el)) c = { x: c.x, y: c.y, w: 0, h: 0 };
      var v = [box.left, box.top, box.right - box.left, box.bottom - box.top,
               c.x, c.y, c.w, c.h].map(function (n) { return Math.round(n * dpr); });
      v.push(vis);
      var key = v.join(',');
      /* nothing can have moved: the same elements in the same places */
      if (geo || !s.auto) s.auto = paint.lists.has(el) ? autoRects(el, c, boxes) : [];
      var mine = s.auto.length ? rects.concat(s.auto) : rects;
      var holes = vis ? holesFor(el, c, mine, dpr) : [];
      /* No snapshot under a faded or see-through guest: it would show
         through the guest everywhere, not only in the holes. The holes
         then show what is behind the webview. */
      if (holes.length && !s.frozen && el.getAttribute('backdrop') !== 'off' &&
          s.look === PLAIN_LOOK) {
        if (!s.bd) startBackdrop(el, s);
        /* cut nothing until the first picture is in place, or the hole
           would flash your page's background for a frame or two */
        if (!s.bd.ready) holes = [];
      } else if (s.bd) {
        stopBackdrop(el, s);
      }
      if (holes.length) key += ';' + holes.join(';');
      if (key !== s.lastBounds) {
        s.lastBounds = key;
        send('bounds', s.id, 0, key);
      }
    });
    if (byId.size > 0) {
      requestAnimationFrame(track);
    } else {
      tracking = false;
    }
  }
  function startTracking() {
    if (!tracking) {
      tracking = true;
      requestAnimationFrame(track);
    }
  }

  /* ----------------------------------------------------------- lifecycle */
  function fire(el, type, detail) {
    el.dispatchEvent(new CustomEvent(type, { detail: detail || {} }));
  }

  function setState(el, state) {
    if (el.getAttribute('data-state') !== state) el.setAttribute('data-state', state);
  }

  function attach(el) {
    if (states.has(el)) return;
    var id = nextId++;
    var s = {
      id: id, url: el.getAttribute('src') || '', title: '',
      canGoBack: false, canGoForward: false, lastBounds: '',
      cssKeys: 0, frozen: false, everLoaded: false,
      domReady: false, queue: [], refCounts: null, cbs: null,
      look: PLAIN_LOOK
    };
    states.set(el, s);
    byId.set(id, el);
    installStyle();
    setState(el, 'loading');
    var flags = (el.hasAttribute('incognito') ? 'i' : '') +
                (el.hasAttribute('allowpopups') ? 'p' : '');
    send('create', id, 0,
         clean(s.url) + SEP + clean(el.getAttribute('partition') || '') + SEP + flags);
    /* before the first page, so it never shows without its look */
    s.look = lookOf(el);
    if (s.look !== PLAIN_LOOK) send('look', id, 0, s.look);
    /* a new guest window starts on top of the others: say the order again */
    paint.order = '';
    paint.dirty = true;
    watchPaint();
    startTracking();
    if (el.hasAttribute('frozen')) el.freeze();
  }

  function detach(el) {
    var s = states.get(el);
    if (!s) return;
    stopBackdrop(el, s);
    states.delete(el);
    byId.delete(s.id);
    paint.lists.delete(el);
    paint.dirty = true;
    send('remove', s.id, 0);
  }

  function clean(v) {
    return String(v).split(SEP).join('');
  }

  function stateOf(el) {
    var s = states.get(el);
    if (!s) throw new Error('this webview is not attached to the document');
    return s;
  }

  /* Run `fnSource` (the text of a function) in the guest with `args`, and
     resolve with what it returns - awaited, so it may return a Promise. */
  function runAwaited(el, fnSource, args) {
    var s = stateOf(el);
    var req = nextReq++;
    var src =
      '(function(){var p=chrome.webview.postMessage.bind(chrome.webview);' +
      'Promise.resolve().then(function(){return (' + fnSource + ').apply(null,' +
      JSON.stringify(args || []) + ');}).then(function(v){' +
      'var j;try{j=JSON.stringify({req:' + req + ',ok:true,value:v===undefined?null:v});}' +
      'catch(e){j=JSON.stringify({req:' + req + ',ok:false,value:"result is not JSON: "+e});}' +
      'p("__wvga\\x1fresult\\x1f"+j);},function(e){' +
      'p("__wvga\\x1fresult\\x1f"+JSON.stringify({req:' + req + ',ok:false,' +
      'value:String(e&&e.message||e)}));});})();';
    return new Promise(function (resolve, reject) {
      pending.set(req, { resolve: resolve, reject: reject, awaited: true, guestId: s.id });
      send('exec', s.id, req, src);
    });
  }

  /* ============================================================ remote DOM
   *
   *   const page = document.getElementById('webview_page');
   *   const root = page.document.getElementById('root');
   *   root.style.background = '#F00';                 // done
   *   root.classList.add('selected');                 // done
   *   const text = await root.textContent;            // reads are awaited
   *   const w = await root.getBoundingClientRect().width;
   *   root.addEventListener('click', e => console.log(e.clientX, e.target));
   *
   * page.document and page.window stand for the guest's own. Writes, calls
   * and `new` happen right away as far as your code is concerned: they are
   * queued and sent together at the end of the current task, in order. A
   * read is the only thing you wait for, because the page is in another
   * process - `await` any property or call to get its value. A value that
   * is an object (an element, a style, a Response) comes back as another
   * proxy, so you can keep going from it.
   *
   * A callback you pass (addEventListener, setTimeout, MutationObserver...)
   * runs here, with events and records as a snapshot of their fields:
   * e.key, e.clientX and e.target work directly. It cannot return a value
   * or call e.preventDefault() in time - ask for that up front:
   *   el.addEventListener('click', fn, { preventDefault: true })
   *
   * Extras on every element: el.$type(text) (framework-safe typing),
   * el.$highlight(ms), el.$grab(options), and el.$shadowRoot, which also
   * opens closed shadow roots.
   * ==================================================================== */
  var SPEC = typeof Symbol === 'function' ? Symbol('wvspec') : '__wvspec';
  var specOf = new WeakMap();     /* proxy -> spec */
  var nextRef = (Date.now() % 1000000) * 1000 + 1;
  var nextCb = 1;
  var refRegistry = typeof FinalizationRegistry === 'function'
    ? new FinalizationRegistry(function (held) { dropRef(held.el, held.id); })
    : null;

  function refCounts(s) { return s.refCounts || (s.refCounts = new Map()); }

  function holdRef(el, s, id, proxy) {
    var counts = refCounts(s);
    counts.set(id, (counts.get(id) || 0) + 1);
    if (refRegistry) refRegistry.register(proxy, { el: el, id: id });
  }

  function dropRef(el, id) {
    var s = states.get(el);
    if (!s) return;
    var counts = refCounts(s);
    var n = (counts.get(id) || 1) - 1;
    if (n > 0) { counts.set(id, n); return; }
    counts.delete(id);
    (s.releases || (s.releases = [])).push(id);
    /* released with the next batch, no round trip of its own */
  }

  function describe(spec) {
    var head = spec.r !== undefined && spec.r !== null ? '(object)' : spec.b;
    return head + spec.p.map(function (k) { return '.' + k; }).join('');
  }

  function makeProxy(el, spec, thenable) {
    var target = function () { };
    var proxy = new Proxy(target, {
      get: function (t, k) {
        if (k === SPEC) return spec;
        if (k === 'then') {
          return thenable ? function (res, rej) { return read(el, spec).then(res, rej); } : undefined;
        }
        if (typeof k === 'symbol') return undefined;
        /* keep console.log / JSON.stringify / template strings local */
        if (k === 'toJSON' || k === 'inspect') return undefined;
        if (k === 'toString' || k === 'valueOf') {
          return function () { return '[page ' + describe(spec) + ']'; };
        }
        return makeProxy(el, { r: spec.r, b: spec.b, p: spec.p.concat([String(k)]) }, true);
      },
      set: function (t, k, v) {
        enqueue(el, { o: 'set', t: spec, k: String(k), v: toWire(el, v, null) });
        return true;
      },
      deleteProperty: function (t, k) {
        enqueue(el, { o: 'del', t: spec, k: String(k) });
        return true;
      },
      apply: function (t, self, args) {
        var method = spec.p[spec.p.length - 1];
        var flags = null;
        /* addEventListener(type, fn, {preventDefault: true}) */
        if ((method === 'addEventListener' || method === 'removeEventListener') &&
            args[2] && typeof args[2] === 'object') {
          flags = { pd: !!args[2].preventDefault, sp: !!args[2].stopPropagation };
        }
        var id = nextRef++;
        enqueue(el, { o: 'call', t: spec, a: args.map(function (a) { return toWire(el, a, flags); }), s: id });
        return refProxy(el, id, true);
      },
      construct: function (t, args) {
        var id = nextRef++;
        enqueue(el, { o: 'new', t: spec, a: args.map(function (a) { return toWire(el, a, null); }), s: id });
        return refProxy(el, id, true);
      },
      has: function (t, k) { return k === 'prototype'; }, /* proxy invariant */
      ownKeys: function () { return ['prototype']; }
    });
    specOf.set(proxy, spec);
    if (spec.r !== undefined && spec.r !== null) holdRef(el, stateOf(el), spec.r, proxy);
    return proxy;
  }

  function refProxy(el, id, thenable) {
    return makeProxy(el, { r: id, b: null, p: [] }, thenable);
  }

  /* host value -> something the page can rebuild */
  function toWire(el, v, flags) {
    if (v === undefined) return null;
    if (v === null || typeof v !== 'object' && typeof v !== 'function') return v;
    var spec = specOf.get(v);
    if (spec) return { __wvp: spec };
    if (typeof v === 'function') {
      var s = stateOf(el);
      var cbIds = s.cbIds || (s.cbIds = new WeakMap());
      var id = cbIds.get(v);
      if (!id) {
        id = nextCb++;
        cbIds.set(v, id);
        (s.cbs || (s.cbs = new Map())).set(id, v);
      }
      var tok = { __wvcb: id };
      if (flags) { tok.pd = flags.pd; tok.sp = flags.sp; }
      return tok;
    }
    if (typeof Node !== 'undefined' && v instanceof Node) {
      throw new TypeError('a node of YOUR page cannot go into the guest - ' +
                          'create it there with page.document.createElement()');
    }
    if (Array.isArray(v)) return v.map(function (x) { return toWire(el, x, null); });
    var o = {};
    Object.keys(v).forEach(function (k) { o[k] = toWire(el, v[k], null); });
    return o;
  }

  /* page value -> host value: references become proxies again */
  function fromWire(el, v) {
    if (!v || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(function (x) { return fromWire(el, x); });
    if (v.__wvsnap) {
      var snap = {};
      Object.keys(v).forEach(function (k) {
        if (k !== '__wvsnap' && k !== '__wvref') snap[k] = fromWire(el, v[k]);
      });
      /* the real event/record, for anything the snapshot did not carry */
      snap.$ref = refProxy(el, v.__wvref, false);
      snap.preventDefault = snap.stopPropagation = snap.stopImmediatePropagation = function () {
        console.warn('webview: too late to ' + 'cancel from here - pass { preventDefault: true } ' +
                     'or { stopPropagation: true } to addEventListener instead');
      };
      return snap;
    }
    if (v.__wvref !== undefined) return refProxy(el, v.__wvref, false);
    var o = {};
    Object.keys(v).forEach(function (k) { o[k] = fromWire(el, v[k]); });
    return o;
  }

  function read(el, spec) {
    return new Promise(function (resolve, reject) {
      enqueue(el, { o: 'get', t: spec }, { resolve: resolve, reject: reject });
    });
  }

  function enqueue(el, op, waiter) {
    var s = stateOf(el);
    var q = s.queue || (s.queue = []);
    q.push({ op: op, waiter: waiter || null });
    if (!s.flushScheduled) {
      s.flushScheduled = true;
      Promise.resolve().then(function () { flush(el); });
    }
  }

  function flush(el) {
    var s = states.get(el);
    if (!s) return;
    s.flushScheduled = false;
    /* nothing can run between a navigation starting and the new page's
       DOMContentLoaded; the batch waits and goes to the new page */
    if (!s.domReady || s.flushing) {
      s.flushPending = true;
      return;
    }
    var items = s.queue || [];
    s.queue = [];
    if (s.releases && s.releases.length) {
      items.push({ op: { o: 'release', ids: s.releases }, waiter: null });
      s.releases = [];
    }
    if (!items.length) return;
    s.flushing = true;
    el.executeScript(function (b) {
      if (!window.__wvAgent) throw new Error('the page is not ready');
      return window.__wvAgent.run(b);
    }, items.map(function (it) { return it.op; })).then(function (results) {
      items.forEach(function (it, i) {
        var r = results[i] || { ok: false, e: 'no answer' };
        if (it.waiter) {
          if (r.ok) it.waiter.resolve(fromWire(el, r.v));
          else it.waiter.reject(new Error(r.e + '  (' + describe(it.op.t) + ')'));
        } else if (!r.ok) {
          console.error('webview page: ' + describe(it.op.t) +
                        (it.op.k ? '.' + it.op.k : '') + ': ' + r.e);
        }
      });
    }, function (err) {
      items.forEach(function (it) {
        if (it.waiter) it.waiter.reject(err);
      });
      if (items.some(function (it) { return !it.waiter; })) {
        console.error('webview page: ' + err.message);
      }
    }).then(function () {
      s.flushing = false;
      if ((s.queue && s.queue.length) || s.flushPending) {
        s.flushPending = false;
        flush(el);
      }
    });
  }

  function setDomReady(el, s, ready) {
    s.domReady = ready;
    if (ready && (s.flushPending || (s.queue && s.queue.length))) {
      s.flushPending = false;
      flush(el);
    }
  }

  /* ---------------------------------------------------------------- API */
  var api = {
    loadURL: function (url) {
      var s = stateOf(this);
      s.url = String(url);
      if (this.getAttribute('src') !== s.url) {
        s.settingSrc = true;
        this.setAttribute('src', s.url);
        s.settingSrc = false;
      }
      send('nav', s.id, 0, s.url);
      return Promise.resolve();
    },
    getURL: function () { return stateOf(this).url; },
    getTitle: function () { return stateOf(this).title; },
    canGoBack: function () { return stateOf(this).canGoBack; },
    canGoForward: function () { return stateOf(this).canGoForward; },
    goBack: function () { send('back', stateOf(this).id, 0); },
    goForward: function () { send('forward', stateOf(this).id, 0); },
    reload: function () { send('reload', stateOf(this).id, 0); },
    stop: function () { send('stop', stateOf(this).id, 0); },
    openDevTools: function () { send('devtools', stateOf(this).id, 0); },
    focusPage: function () { send('focus', stateOf(this).id, 0); },
    setZoomFactor: function (f) { send('zoom', stateOf(this).id, 0, String(Number(f) || 1)); },

    executeScript: function (code) {
      var s = stateOf(this);
      if (typeof code === 'function') {
        /* awaited: the result comes back through the agent */
        return runAwaited(this, code.toString(), Array.prototype.slice.call(arguments, 1));
      }
      return request('exec', s.id, String(code));
    },

    addInitScript: function (code) {
      return request('script', stateOf(this).id, String(code));
    },

    insertCSS: function (css) {
      var s = stateOf(this);
      var key = 'wvcss-' + s.id + '-' + (++s.cssKeys);
      return this.executeScript(function (k, text) {
        var st = document.createElement('style');
        st.setAttribute('data-wv-css', k);
        st.textContent = text;
        (document.head || document.documentElement).appendChild(st);
        return k;
      }, key, String(css));
    },

    removeInsertedCSS: function (key) {
      return this.executeScript(function (k) {
        var st = document.querySelector('style[data-wv-css="' + k + '"]');
        if (st) st.remove();
        return !!st;
      }, String(key));
    },

    send: function (channel) {
      var args = Array.prototype.slice.call(arguments, 1);
      send('post', stateOf(this).id, 0,
           JSON.stringify({ channel: String(channel), args: args }));
    },

    /* 'png' (default) or 'jpeg' - several times smaller */
    capturePage: function (format) {
      return request('capture', stateOf(this).id, format === 'jpeg' ? 'jpeg' : 'png');
    },

    /* Swap the live page for a still picture of it - for when your own UI
       has to draw over the webview, or it sits inside a CSS transform. */
    freeze: function () {
      var el = this, s = stateOf(el);
      if (s.frozen) return Promise.resolve();
      stopBackdrop(el, s);
      s.frozen = true;
      return el.capturePage().then(function (url) {
        if (!s.frozen) return;
        el.style.backgroundImage = 'url("' + url + '")';
        s.stateBeforeFreeze = el.getAttribute('data-state');
        setState(el, 'frozen');
        return request('freeze', s.id, '1');
      }, function () {
        return request('freeze', s.id, '1');
      });
    },

    unfreeze: function () {
      var el = this, s = stateOf(el);
      if (!s.frozen) return Promise.resolve();
      s.frozen = false;
      return request('freeze', s.id, '0').then(function () {
        el.style.backgroundImage = '';
        if (el.getAttribute('data-state') === 'frozen') {
          setState(el, s.stateBeforeFreeze || 'ready');
        }
      });
    },

    /* Read part of the page as HTML + CSS. `target` is a CSS selector, or
       {x, y} in the page's own coordinates. See guest_agent.js for options. */
    grab: function (target, options) {
      var el = this;
      return this.executeScript(function (t, o) {
        if (!window.__wvAgent) throw new Error('agent not available');
        return window.__wvAgent.grab(t, o);
      }, target === undefined ? null : target, options || {}).then(function (p) {
        return fromWire(el, p);
      });
    },

    startPicker: function (options) {
      return this.executeScript(function (o) {
        if (!window.__wvAgent) throw new Error('agent not available');
        window.__wvAgent.pick(true, o);
        return true;
      }, options || {});
    },

    stopPicker: function () {
      return this.executeScript(function () {
        if (window.__wvAgent) window.__wvAgent.pick(false);
        return true;
      });
    }
  };

  function decorate(el) {
    if (el.__wvDecorated) return;
    Object.defineProperty(el, '__wvDecorated', { value: true });
    Object.keys(api).forEach(function (name) {
      Object.defineProperty(el, name, { value: api[name], configurable: true, writable: true });
    });
    Object.defineProperty(el, 'src', {
      configurable: true,
      get: function () { return this.getAttribute('src') || ''; },
      set: function (v) { this.setAttribute('src', String(v)); }
    });
    /* the guest's own document and window, see "remote DOM" above */
    Object.defineProperty(el, 'document', {
      configurable: true,
      get: function () { stateOf(this); return makeProxy(this, { r: null, b: 'document', p: [] }, true); }
    });
    Object.defineProperty(el, 'window', {
      configurable: true,
      get: function () { stateOf(this); return makeProxy(this, { r: null, b: 'window', p: [] }, true); }
    });
    Object.defineProperty(el, 'guestId', {
      configurable: true,
      get: function () { var s = states.get(this); return s ? s.id : 0; }
    });
  }

  /* ------------------------------------------------------ from C to us */
  var drag = null; /* the drag in progress */

  function onEvent(el, s, type, d) {
    switch (type) {
      case 'did-start-navigation':
        el.setAttribute('data-busy', '');
        /* page.document calls wait for the next page from here on */
        s.domReady = false;
        break;
      case 'did-navigate':
      case 'did-navigate-in-page':
        s.url = d.url;
        if (el.getAttribute('src') !== d.url) {
          s.settingSrc = true;
          el.setAttribute('src', d.url);
          s.settingSrc = false;
        }
        break;
      case 'did-finish-load':
        el.removeAttribute('data-busy');
        setDomReady(el, s, true);
        s.everLoaded = true;
        if (!s.frozen) setState(el, 'ready');
        break;
      case 'did-fail-load':
        el.removeAttribute('data-busy');
        setDomReady(el, s, true); /* nothing to wait for; calls will say why */
        if (d.showFallback && !s.frozen) setState(el, 'failed');
        break;
      case 'unsupported':
        setState(el, 'unsupported');
        break;
      case 'page-title-updated':
        s.title = d.title;
        break;
      case 'history-changed':
        s.canGoBack = !!d.canGoBack;
        s.canGoForward = !!d.canGoForward;
        break;
      case 'leave-html-full-screen':
        /* it was lifted above every other guest: put the stacking back */
        paint.order = '';
        paint.dirty = true;
        break;
    }
    fire(el, type, d);
  }

  function onAgent(el, s, type, raw) {
    var d = null;
    try { d = JSON.parse(raw); } catch (e) { return; }
    if (type === 'result') {
      if (!d || typeof d.req !== 'number') return;
      var p = pending.get(d.req);
      /* only the guest that was asked may answer: a page cannot settle
         another webview's request by guessing its number */
      if (!p || p.guestId !== s.id) return;
      pending.delete(d.req);
      if (d.ok) p.resolve(d.value); else p.reject(new Error(String(d.value)));
      return;
    }
    if (type === 'dom-ready') {
      /* a new document: every reference into the old one is gone with it */
      if (s.refCounts) s.refCounts.clear();
      s.releases = [];
      setDomReady(el, s, true);
      fire(el, 'dom-ready', d || {});
      return;
    }
    if (type === 'cb') {
      /* a callback you passed into the page, being called there */
      var fn = d && s.cbs && s.cbs.get(d.cb);
      if (!fn) return;
      try {
        fn.apply(null, (d.args || []).map(function (a) { return fromWire(el, a); }));
      } catch (err) {
        console.error(err);
      }
      return;
    }
    if (type === 'grabbed') { fire(el, 'content-grabbed', fromWire(el, d || {})); return; }
    if (type === 'picker-closed') { fire(el, 'picker-closed', d || {}); return; }
    if (type === 'drag-start') {
      beginDrag(el, fromWire(el, d));
      return;
    }
  }

  /* ------------------------------------------------------ drag and drop */
  function beginDrag(el, payload) {
    endDrag(false);
    var ghost = document.createElement('div');
    ghost.setAttribute('data-wv-ghost', '');
    ghost.setAttribute('data-over-webview', '');
    ghost.style.cssText =
      'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;' +
      'transform-origin:0 0;opacity:.85;border-radius:6px;overflow:hidden;' +
      'box-shadow:0 8px 24px rgba(0,0,0,.25),0 0 0 2px #0a84ff;background:#fff;display:none;';
    try {
      var preview = window.webviewGrab.mount(payload, { shadow: true });
      var w = payload.width || 200, h = payload.height || 100;
      var scale = Math.min(1, 240 / Math.max(w, 1), 180 / Math.max(h, 1));
      preview.style.cssText = 'display:block;width:' + w + 'px;height:' + h +
        'px;transform:scale(' + scale + ');transform-origin:0 0;';
      ghost.style.width = Math.ceil(w * scale) + 'px';
      ghost.style.height = Math.ceil(h * scale) + 'px';
      ghost.appendChild(preview);
    } catch (e) {
      ghost.textContent = (payload && payload.tag) || 'element';
      ghost.style.padding = '6px 10px';
      ghost.style.font = '12px system-ui';
    }
    document.documentElement.appendChild(ghost);
    drag = { el: el, payload: payload, ghost: ghost, over: null };
    fire(el, 'grab-drag-start', { payload: payload });
  }

  function dragTarget(x, y) {
    var t = document.elementFromPoint(x, y);
    /* dig into open shadow roots, like the browser does for real events */
    while (t && t.shadowRoot) {
      var inner = t.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === t) break;
      t = inner;
    }
    return t;
  }

  function onDrag(m) {
    if (!drag) return;
    var dpr = window.devicePixelRatio || 1;
    var x = m.x / dpr, y = m.y / dpr;
    var target = dragTarget(x, y);
    var overGuest = !!(target && target.closest && target.closest(TAGS) === drag.el);
    if (m.phase === 'move') {
      drag.ghost.style.display = 'block';
      drag.ghost.style.left = (x + 12) + 'px';
      drag.ghost.style.top = (y + 12) + 'px';
      if (target !== drag.over) {
        drag.over = target;
        if (target && !overGuest) {
          target.dispatchEvent(new CustomEvent('grabover', {
            bubbles: true, composed: true,
            detail: { payload: drag.payload, x: x, y: y, source: drag.el }
          }));
        }
      }
      fire(drag.el, 'grab-drag-move', { x: x, y: y, target: target, overSource: overGuest });
      return;
    }
    var dropped = m.phase === 'drop' && target && !overGuest;
    if (dropped) {
      target.dispatchEvent(new CustomEvent('grabdrop', {
        bubbles: true, composed: true,
        detail: { payload: drag.payload, x: x, y: y, source: drag.el }
      }));
    }
    fire(drag.el, 'grab-drag-end', {
      payload: drag.payload, dropped: !!dropped, cancelled: m.phase === 'cancel',
      target: dropped ? target : null, x: x, y: y
    });
    endDrag();
  }

  function endDrag() {
    if (drag && drag.ghost) drag.ghost.remove();
    drag = null;
  }

  window.chrome.webview.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object' || !m.__wvg) return;
    if (m.__wvg === 'settle') {
      var p = pending.get(m.req);
      if (!p) return;
      /* an awaited executeScript only hears back here if it failed to run */
      if (p.awaited && m.ok) return;
      pending.delete(m.req);
      if (m.ok) p.resolve(m.value); else p.reject(new Error(String(m.value)));
      return;
    }
    if (m.__wvg === 'drag') { onDrag(m); return; }
    var el = byId.get(m.id);
    var s = el && states.get(el);
    if (!s) return;
    if (m.__wvg === 'ev') onEvent(el, s, m.type, m.detail || {});
    else if (m.__wvg === 'agent') onAgent(el, s, m.type, m.data);
  });

  /* --------------------------------------------------------- discovery */
  function scan(root) {
    if (root.nodeType !== 1 && root.nodeType !== 11 && root.nodeType !== 9) return;
    if (root.nodeType === 1 && root.matches(TAGS)) {
      decorate(root);
      if (root.isConnected) attach(root);
    }
    if (root.querySelectorAll) {
      root.querySelectorAll(TAGS).forEach(function (el) {
        decorate(el);
        if (el.isConnected) attach(el);
      });
    }
  }

  function unscan(root) {
    if (root.nodeType !== 1) return;
    var list = root.matches(TAGS) ? [root] : [];
    root.querySelectorAll(TAGS).forEach(function (el) { list.push(el); });
    list.forEach(function (el) {
      if (!el.isConnected) detach(el);
    });
  }

  var observer = new MutationObserver(function (records) {
    records.forEach(function (r) {
      if (r.type === 'attributes') {
        var el = r.target, s = states.get(el);
        if (!s) return;
        if (r.attributeName === 'src' && !s.settingSrc) {
          var v = el.getAttribute('src') || '';
          if (v && v !== s.url) { s.url = v; send('nav', s.id, 0, v); }
        } else if (r.attributeName === 'frozen') {
          if (el.hasAttribute('frozen')) el.freeze(); else el.unfreeze();
        }
        return;
      }
      r.removedNodes.forEach(unscan);
      r.addedNodes.forEach(scan);
    });
  });

  /* A new host document: every guest of the previous one is gone. */
  send('reset', 0, 0);
  /* Observing the document itself works even this early, before <html>
     exists, so tags are picked up while the parser is still creating them. */
  observer.observe(document, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ['src', 'frozen']
  });
  scan(document);

  /* -------------------------------------------------- webviewGrab helper */
  /* Turn a grab payload into DOM you can put in your workspace. The payload
     came from another site, so it is sanitized again here, whatever the
     picker did: no scripts, no inline handlers, no javascript: links. */
  function sanitize(html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    var bad = tpl.content.querySelectorAll(
      'script,iframe,frame,object,embed,link,meta,base,style,noscript,template');
    bad.forEach(function (n) { n.remove(); });
    var walker = document.createTreeWalker(tpl.content, NodeFilter.SHOW_ELEMENT);
    var n;
    while ((n = walker.nextNode())) {
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        var name = a.name.toLowerCase();
        var val = a.value.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
        if (name.indexOf('on') === 0) n.removeAttribute(a.name);
        else if (/^(javascript|vbscript):/.test(val) ||
                 (/^data:/.test(val) && !/^data:image\//.test(val) && name !== 'href')) {
          n.removeAttribute(a.name);
        } else if (name === 'href' && /^data:/.test(val)) {
          n.removeAttribute(a.name);
        }
      });
    }
    return tpl.content;
  }

  /* Keep only rules that can touch the grabbed content: plain style rules
     whose every selector starts with the payload's own class prefix (or
     @font-face rules, for fonts). Anything else - `body{...}`, @import, a
     stray </style> - is dropped, so a payload cannot restyle your app even
     when mounted without a shadow root. */
  function filterCSS(css, prefix, fontsOnly) {
    var sheet;
    css = String(css || '').replace(/@import[^;]*;?/gi, '');
    try {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
    } catch (e) { /* before Safari 16.4: read by a <style> that styles nothing */
      var tag = document.createElement('style');
      tag.media = 'not all';
      tag.textContent = css;
      (document.head || document.documentElement).appendChild(tag);
      sheet = tag.sheet;
      tag.remove();
      if (!sheet) return '';
    }
    var ok = /^[a-z][a-z0-9]{1,15}$/i.test(prefix || '');
    var out = [];
    for (var i = 0; i < sheet.cssRules.length; i++) {
      var r = sheet.cssRules[i];
      if (fontsOnly) {
        if (r.type === 5) out.push(r.cssText);
        continue;
      }
      if (!ok || r.type !== 1) continue;
      var all = r.selectorText.split(',').every(function (sel) {
        return new RegExp('^\\.' + prefix + '-[a-z0-9]+(::?[a-z-]+)?$', 'i').test(sel.trim());
      });
      if (all) out.push(r.cssText);
    }
    return out.join('\n');
  }

  var fontsSeen = new Set();
  function addFonts(list) {
    var fresh = (list || []).filter(function (f) {
      if (typeof f !== 'string' || fontsSeen.has(f)) return false;
      fontsSeen.add(f);
      return true;
    });
    if (!fresh.length) return;
    var st = document.createElement('style');
    st.setAttribute('data-wv-grab-fonts', '');
    st.textContent = filterCSS(fresh.join('\n'), '', true);
    (document.head || document.documentElement).appendChild(st);
  }

  /* for elements data-over-webview cannot reach, like ones inside your own
     shadow roots */
  window.webviewOverlay = {
    add: function (el, pad) {
      var n = parseFloat(pad);
      var entry = { el: el, pad: isNaN(n) ? null : n }; /* no pad: measure the shadow */
      registered.forEach(function (e) { if (e.el === el) registered.delete(e); });
      registered.add(entry);
    },
    remove: function (el) {
      registered.forEach(function (e) { if (e.el === el) registered.delete(e); });
    },
    /* for "why does my menu go under it": the elements found to paint above
       a webview (overlays="auto"), wherever they are right now */
    above: function (webviewEl) {
      if (paint.dirty) scanPaint();
      return (paint.lists.get(webviewEl) || []).filter(ready).map(function (p) {
        return p.el || 'dialog::backdrop';
      });
    }
  };

  window.webviewGrab = {
    sanitize: sanitize,
    /* options.shadow (default true): wrap in a shadow root so neither side's
       CSS leaks into the other. false: plain DOM + a scoped <style>, for an
       editor that wants to restyle the result - the class names carry a
       random prefix, so they cannot clash with yours. */
    mount: function (payload, options) {
      options = options || {};
      var shadow = options.shadow !== false;
      var host = document.createElement('div');
      host.setAttribute('data-grabbed-from', (payload && payload.source && payload.source.url) || '');
      /* @font-face is ignored inside a shadow root, so fonts go to the
         document once, everything else stays with the content */
      addFonts(payload.fonts);
      var style = document.createElement('style');
      style.textContent = filterCSS(payload.css || '', payload.prefix, false);
      var content = sanitize(payload.html);
      if (shadow) {
        var root = host.attachShadow({ mode: 'open' });
        root.appendChild(style);
        root.appendChild(content);
      } else {
        host.appendChild(style);
        host.appendChild(content);
      }
      return host;
    }
  };

  Object.defineProperty(window, '__wvGuestHost', { value: true });
})();
