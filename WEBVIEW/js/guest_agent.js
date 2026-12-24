/* guest_agent.js - runs inside every <webview> guest page, before the page's
 * own scripts, in the top frame only.
 *
 * Four jobs. Grabbing and picking only read the page; the only things they
 * add are temporary (the picker overlay, and a hidden blank iframe during a
 * grab to learn the browser's default styles). The third, the remote DOM,
 * is the host changing the page on purpose; the fourth only adds a style
 * sheet, and only while the host asks for it:
 *
 *  1. grab(target, options) - turn an element into self-contained content:
 *       { html, css, fonts[], width, height, tag, text, source{url,title},
 *         nodeCount, truncated }
 *     `html` has no scripts, no event handlers and no site class names; every
 *     element instead carries a generated class, and `css` holds the
 *     computed style of each element (only what differs from the browser
 *     default), plus ::before / ::after. Images and links are absolute URLs.
 *     So it looks like the original anywhere you put it, without the site's
 *     stylesheets.
 *
 *  2. pick(on, options) - an element picker drawn over the page. Hover to
 *     highlight, ArrowUp/ArrowDown to walk to the parent/child, click to grab
 *     ("grabbed" message), or press and drag out of the webview to drop the
 *     content into the host page. Escape closes it.
 *
 *  3. run(batch) - what the host's page.document / page.window proxies
 *     send: property reads and writes, method calls and constructors on the
 *     real objects here. See the remote DOM section near the end.
 *
 *  4. look(opacity, mode) - what the host's CSS asks of this page: the
 *     <webview> element's opacity, and its transparent attribute. Applied
 *     with a constructed style sheet, so the page's DOM is untouched. See
 *     "look".
 *
 * Options for grab() and pick():
 *   layout      'fixed' (default) the widths the page had; heights only where
 *               they matter (images, scrollers, empty boxes)
 *               'exact' every box keeps its measured width AND height
 *               'fluid' no measured sizes except images - content reflows
 *   maxNodes    stop after this many elements (default 3000)
 *   inlineImages  fetch same-origin/CORS images into data: URLs (default
 *               false; cross-origin images stay as URLs either way)
 *   keepClasses keep the site's class names as data-class (default false)
 *   once        pick(): close the picker after one grab (default false)
 */
(function () {
  'use strict';
  if (window.top !== window) return;
  if (!window.chrome || !window.chrome.webview) return;
  if (window.__wvAgent) return;

  /* Keep our own references to everything we use, taken before the page's
     scripts run, so a page that replaces JSON.stringify or getComputedStyle
     cannot break grabbing by accident. */
  var post = window.chrome.webview.postMessage.bind(window.chrome.webview);
  var stringify = JSON.stringify;
  var getCS = window.getComputedStyle.bind(window);
  var SEP = '\x1f';

  function send(type, data) {
    try { post('__wvga' + SEP + type + SEP + stringify(data === undefined ? null : data)); }
    catch (e) { /* not serializable - nothing sensible to send */ }
  }

  /* Closed shadow roots are invisible to page scripts - including ours. Note
     them as they are made (the page still gets exactly what it asked for),
     so grab() can read what is actually on screen. */
  var closedRoots = new WeakMap();
  try {
    var attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (init) {
      var root = attach.call(this, init);
      if (init && init.mode === 'closed') closedRoots.set(this, root);
      return root;
    };
  } catch (e) { }

  function shadowOf(el) {
    return el.shadowRoot || closedRoots.get(el) || null;
  }

  document.addEventListener('DOMContentLoaded', function () {
    send('dom-ready', { url: location.href, title: document.title });
  });

  /* ----------------------------------------------------------- tables */
  var INHERITED = {};
  ('color font-family font-size font-style font-weight font-variant ' +
   'font-stretch font-kerning font-feature-settings font-variation-settings ' +
   'font-optical-sizing font-variant-ligatures font-variant-caps ' +
   'font-variant-numeric font-variant-east-asian font-size-adjust ' +
   'line-height letter-spacing word-spacing text-align text-align-last ' +
   'text-indent text-transform text-shadow text-rendering white-space ' +
   'word-break overflow-wrap line-break hyphens tab-size direction ' +
   'writing-mode text-orientation text-underline-position ' +
   'text-decoration-skip-ink text-emphasis-color text-emphasis-style ' +
   'text-emphasis-position visibility cursor list-style-type ' +
   'list-style-position list-style-image quotes caret-color ' +
   'border-collapse border-spacing caption-side empty-cells ' +
   '-webkit-text-fill-color -webkit-text-stroke-color ' +
   '-webkit-text-stroke-width -webkit-font-smoothing fill fill-opacity ' +
   'fill-rule stroke stroke-width stroke-linecap stroke-linejoin ' +
   'stroke-miterlimit stroke-dasharray stroke-dashoffset stroke-opacity ' +
   'paint-order image-rendering pointer-events color-scheme orphans widows ' +
   'shape-rendering text-anchor dominant-baseline clip-rule color-interpolation ' +
   'color-interpolation-filters marker-start marker-mid marker-end ' +
   'print-color-adjust -webkit-print-color-adjust accent-color')
    .split(' ').forEach(function (p) { INHERITED[p] = true; });

  /* never useful in a static copy, or duplicated by physical properties */
  var SKIP = /^(transition|animation|will-change|view-transition|content-visibility|contain-intrinsic|-webkit-locale|-webkit-user-modify|user-select|-webkit-user-select|-webkit-tap-highlight|inline-size|block-size|min-inline-size|min-block-size|max-inline-size|max-block-size|margin-block|margin-inline|padding-block|padding-inline|inset-block|inset-inline|border-block|border-inline|border-start|border-end|scroll-|overscroll|anchor|position-anchor|position-try|timeline|scroll-timeline|view-timeline|counter-set|counter-reset|counter-increment|interactivity|field-sizing|app-region|-webkit-app-region|d$|cx$|cy$|r$|rx$|ry$|x$|y$)/;
  var SIZE = /^(width|height)$/;

  var PROPS = null;
  function props() {
    if (PROPS) return PROPS;
    var cs = getCS(document.documentElement);
    PROPS = [];
    for (var i = 0; i < cs.length; i++) {
      var p = cs[i];
      if (!SKIP.test(p) && p !== 'content') PROPS.push(p);
    }
    return PROPS;
  }

  var DROP = { SCRIPT: 1, NOSCRIPT: 1, STYLE: 1, LINK: 1, META: 1, TEMPLATE: 1,
               BASE: 1, TITLE: 1, HEAD: 1, SOURCE: 1, TRACK: 1, PARAM: 1 };
  var REPLACED = { IMG: 1, VIDEO: 1, CANVAS: 1, IFRAME: 1, EMBED: 1, OBJECT: 1,
                   svg: 1, SVG: 1, INPUT: 1, TEXTAREA: 1, SELECT: 1, PICTURE: 1 };
  var KEEP_ATTR = /^(href|src|alt|title|role|aria-[\w-]+|type|value|placeholder|colspan|rowspan|width|height|checked|disabled|selected|readonly|multiple|dir|lang|name|for|datetime|cite|start|reversed|span|scope|headers|abbr|open|label|min|max|step|poster|controls|loop|muted|target|rel|download)$/;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* ---------------------------------------------- browser default styles */
  /* Computed styles of a bare element of each tag, in an empty document, so
     we only write down what the site actually changed. */
  var defaults = Object.create(null);
  var sandbox = null;
  function sandboxDoc() {
    if (sandbox && sandbox.isConnected) return sandbox.contentDocument;
    try {
      sandbox = document.createElement('iframe');
      sandbox.setAttribute('aria-hidden', 'true');
      sandbox.style.cssText = 'position:fixed;left:-9999px;top:0;width:10px;' +
                              'height:10px;border:0;visibility:hidden;';
      document.documentElement.appendChild(sandbox);
      var d = sandbox.contentDocument;
      if (d && !d.body) {
        d.open(); d.write('<!DOCTYPE html><html><head></head><body></body></html>'); d.close();
      }
      return d;
    } catch (e) { return null; }
  }
  function releaseSandbox() {
    if (sandbox) { sandbox.remove(); sandbox = null; }
  }
  function defaultStyle(tag, svg) {
    var key = (svg ? 'svg:' : '') + tag;
    if (defaults[key]) return defaults[key];
    var map = {};
    var d = sandboxDoc();
    if (d && d.body) {
      var el;
      if (svg) {
        var root = d.createElementNS(SVG_NS, 'svg');
        el = tag === 'svg' ? root : root.appendChild(d.createElementNS(SVG_NS, tag));
        d.body.appendChild(root);
        read(el);
        root.remove();
      } else {
        el = d.createElement(tag);
        d.body.appendChild(el);
        read(el);
        el.remove();
      }
    }
    function read(node) {
      var cs = d.defaultView.getComputedStyle(node);
      var list = props();
      for (var i = 0; i < list.length; i++) map[list[i]] = cs.getPropertyValue(list[i]);
    }
    defaults[key] = map;
    return map;
  }

  /* --------------------------------------------------------- helpers */
  function abs(url) {
    try { return new URL(url, document.baseURI).href; } catch (e) { return url; }
  }

  function cssEscapeValue(v) {
    return String(v).replace(/[<>]/g, function (c) { return c === '<' ? '\\3c ' : '\\3e '; });
  }

  function flatChildren(node) {
    /* the composed tree: what is actually rendered, shadow DOM and slots
       included */
    var root = node.nodeType === 1 ? shadowOf(node) : null;
    var list = root ? root.childNodes : node.childNodes;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.nodeType === 1 && c.localName === 'slot') {
        var assigned = c.assignedNodes({ flatten: true });
        var src = assigned.length ? assigned : c.childNodes;
        for (var j = 0; j < src.length; j++) out.push(src[j]);
      } else {
        out.push(c);
      }
    }
    return out;
  }

  function isEmptyBox(el) {
    var kids = flatChildren(el);
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.nodeType === 1) return false;
      if (k.nodeType === 3 && /\S/.test(k.data)) return false;
    }
    return true;
  }

  /* ----------------------------------------------------------- grab */
  function serialize(root, o) {
    o = o || {};
    var layout = o.layout || 'fixed';
    var maxNodes = o.maxNodes || 3000;
    var prefix = 'g' + Math.random().toString(36).slice(2, 8);
    var out = document.implementation.createHTMLDocument('');
    var classes = new Map();  /* declaration text -> class */
    var rules = [];
    var families = new Set();
    var idRefs = new Set();
    var count = 0;
    var truncated = false;
    var images = [];
    var list = props();

    function classFor(decl, pseudo) {
      if (!decl) return null;
      var key = (pseudo || '') + '|' + decl;
      var cls = classes.get(key);
      if (!cls) {
        cls = prefix + '-' + classes.size.toString(36);
        classes.set(key, cls);
        rules.push('.' + cls + (pseudo || '') + '{' + decl + '}');
      }
      return cls;
    }

    function rewriteUrls(value) {
      /* keep ids in url(#...) apart from the host's, and remember them */
      return value.replace(/url\(\s*["']?([^"')]*)#([^"')]+)["']?\s*\)/g,
        function (m, base, id) {
          if (base && abs(base).split('#')[0] !== location.href.split('#')[0]) return m;
          idRefs.add(id);
          return 'url(#' + prefix + '-' + id + ')';
        });
    }

    function declarations(cs, parentCS, tag, svg, isRoot, el) {
      var def = defaultStyle(tag, svg);
      var parts = [];
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        var v = cs.getPropertyValue(p);
        if (!v) continue;
        if (SIZE.test(p)) continue; /* decided below */
        if (INHERITED[p]) {
          if (!isRoot && parentCS && parentCS.getPropertyValue(p) === v) continue;
          if (isRoot && def[p] === v && p !== 'font-family' && p !== 'color' &&
              p !== 'font-size' && p !== 'line-height') {
            /* same as a bare element - but the host may differ, so keep
               the few that every host sets differently */
            if (!/^(font-|letter-spacing|word-spacing|text-|white-space|direction|visibility|cursor|list-style)/.test(p)) continue;
          }
        } else if (def[p] === v) {
          continue;
        }
        if (p === 'transform-origin' && cs.transform === 'none') continue;
        /* a relative box reports its unset insets as 0px - that is noise */
        if (/^(top|right|bottom|left)$/.test(p) && v === '0px' &&
            (cs.position === 'relative' || cs.position === 'static')) continue;
        if (p === 'perspective-origin' && cs.perspective === 'none') continue;
        if (p === 'font-family') {
          v.split(',').forEach(function (f) { families.add(f.trim().replace(/^["']|["']$/g, '')); });
        }
        if (v.indexOf('url(') >= 0) v = rewriteUrls(v);
        parts.push(p + ':' + cssEscapeValue(v));
      }
      /* sizes */
      var r = el.getBoundingClientRect();
      var replaced = REPLACED[el.tagName] || svg;
      var wantW = false, wantH = false;
      if (isRoot) {
        wantW = wantH = true;
      } else if (layout === 'exact') {
        wantW = wantH = cs.display !== 'inline';
      } else if (layout === 'fixed') {
        wantW = cs.display !== 'inline' && cs.display !== 'contents';
        wantH = replaced || cs.overflowY !== 'visible' || cs.overflowX !== 'visible' ||
                (cs.display !== 'inline' && isEmptyBox(el));
      } else { /* fluid */
        wantW = wantH = !!replaced;
      }
      if (cs.display === 'inline' && !replaced) wantW = wantH = false;
      /* inside an <svg>, width/height are geometry (a <rect>'s size) - the
         attributes already carry it, CSS would override it */
      if (svg && el.localName !== 'svg') wantW = wantH = false;
      if (wantW || wantH) {
        if (cs.boxSizing !== 'border-box') parts.push('box-sizing:border-box');
        if (wantW) parts.push('width:' + round(r.width) + 'px');
        if (wantH) parts.push('height:' + round(r.height) + 'px');
      }
      if (isRoot) {
        parts.push('margin:0');
        if (/absolute|fixed|sticky/.test(cs.position)) {
          parts.push('position:relative', 'inset:auto');
        }
      }
      return parts.join(';');
    }

    function round(n) { return Math.round(n * 100) / 100; }

    function pseudoRule(el, cs, which) {
      var pcs = getCS(el, which);
      var content = pcs.getPropertyValue('content');
      if (!content || content === 'none' || content === 'normal') return null;
      var def = defaultStyle('span', false);
      var parts = ['content:' + cssEscapeValue(content)];
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        var v = pcs.getPropertyValue(p);
        if (!v) continue;
        if (INHERITED[p] ? cs.getPropertyValue(p) === v : def[p] === v) continue;
        if (v.indexOf('url(') >= 0) v = rewriteUrls(v);
        parts.push(p + ':' + cssEscapeValue(v));
      }
      return parts.join(';');
    }

    function copyAttributes(src, dst, svg) {
      for (var i = 0; i < src.attributes.length; i++) {
        var a = src.attributes[i];
        var name = a.name;
        if (/^on/i.test(name)) continue;
        if (svg) {
          var v = a.value;
          if (name === 'class' || name === 'style') continue;
          if (name === 'id') { dst.setAttribute('id', prefix + '-' + v); continue; }
          if ((name === 'href' || name === 'xlink:href') && v.charAt(0) === '#') {
            idRefs.add(v.slice(1));
            v = '#' + prefix + '-' + v.slice(1);
          } else if (/^(href|xlink:href)$/.test(name)) {
            if (/^\s*javascript:/i.test(v)) continue;
            v = abs(v);
          } else if (v.indexOf('url(') >= 0) {
            v = rewriteUrls(v);
          }
          try {
            if (name === 'xlink:href') dst.setAttributeNS('http://www.w3.org/1999/xlink', name, v);
            else dst.setAttribute(name, v);
          } catch (e) { }
          continue;
        }
        if (name === 'class' && o.keepClasses) { dst.setAttribute('data-class', a.value); continue; }
        if (!KEEP_ATTR.test(name)) continue;
        var val = a.value;
        if (name === 'href' || name === 'src' || name === 'poster' || name === 'cite') {
          if (/^\s*javascript:/i.test(val)) continue;
          val = abs(val);
        }
        dst.setAttribute(name, val);
      }
    }

    function snapshotCanvas(el) {
      try { return el.toDataURL('image/png'); } catch (e) { return null; }
    }

    function snapshotVideo(el) {
      try {
        var c = document.createElement('canvas');
        c.width = el.videoWidth; c.height = el.videoHeight;
        if (!c.width || !c.height) return null;
        c.getContext('2d').drawImage(el, 0, 0);
        return c.toDataURL('image/jpeg', 0.85);
      } catch (e) { return null; }
    }

    function walk(src, parentCS, isRoot, inSvg) {
      if (src.nodeType === 3) return out.createTextNode(src.data);
      if (src.nodeType !== 1) return null;
      if (src === overlayHost || src === sandbox) return null;
      var tagU = src.tagName;
      if (DROP[tagU]) return null;
      if (count >= maxNodes) { truncated = true; return null; }
      var svg = inSvg || src.namespaceURI === SVG_NS;
      var cs = getCS(src);
      /* <symbol> and friends compute to display:none but are still used */
      if (cs.display === 'none' && !inSvg) return null;
      count++;

      var local = src.localName;
      var dst;

      if (svg) {
        dst = out.createElementNS(SVG_NS, local);
        copyAttributes(src, dst, true);
      } else if (tagU === 'IMG') {
        dst = out.createElement('img');
        copyAttributes(src, dst, false);
        dst.removeAttribute('srcset');
        var s = src.currentSrc || src.src;
        if (s) { dst.setAttribute('src', abs(s)); images.push(dst); }
      } else if (tagU === 'CANVAS') {
        var data = snapshotCanvas(src);
        dst = out.createElement(data ? 'img' : 'div');
        if (data) dst.setAttribute('src', data);
      } else if (tagU === 'VIDEO') {
        var frame = snapshotVideo(src);
        var poster = src.getAttribute('poster');
        dst = out.createElement(frame || poster ? 'img' : 'div');
        if (frame) dst.setAttribute('src', frame);
        else if (poster) { dst.setAttribute('src', abs(poster)); images.push(dst); }
        dst.setAttribute('data-was', 'video');
      } else if (tagU === 'IFRAME' || tagU === 'FRAME' || tagU === 'EMBED' || tagU === 'OBJECT') {
        dst = out.createElement('div');
        dst.setAttribute('data-was', local);
        var fsrc = src.getAttribute('src') || src.getAttribute('data');
        if (fsrc) dst.setAttribute('data-src', abs(fsrc));
      } else if (tagU === 'PICTURE') {
        dst = out.createElement('span');
      } else if (local.indexOf('-') > 0) {
        /* custom elements have no meaning outside their site */
        dst = out.createElement('div');
        dst.setAttribute('data-tag', local);
      } else {
        dst = out.createElement(local);
        copyAttributes(src, dst, false);
        if (tagU === 'INPUT') {
          if (src.type === 'checkbox' || src.type === 'radio') {
            if (src.checked) dst.setAttribute('checked', ''); else dst.removeAttribute('checked');
          } else if (src.type !== 'password' && src.type !== 'file') {
            dst.setAttribute('value', src.value);
          } else {
            dst.removeAttribute('value');
          }
        } else if (tagU === 'TEXTAREA') {
          dst.textContent = src.value;
        } else if (tagU === 'OPTION') {
          if (src.selected) dst.setAttribute('selected', ''); else dst.removeAttribute('selected');
        } else if (tagU === 'A' && src.href) {
          if (!/^\s*javascript:/i.test(src.href)) dst.setAttribute('href', src.href);
          else dst.removeAttribute('href');
        }
      }

      var outTag = svg ? local : dst.localName;
      var decl = declarations(cs, parentCS, outTag, svg, isRoot, src);
      var cls = [];
      var c1 = classFor(decl);
      if (c1) cls.push(c1);
      if (!svg && !REPLACED[tagU]) {
        var before = pseudoRule(src, cs, '::before');
        var after = pseudoRule(src, cs, '::after');
        var tag = prefix + '-p' + count.toString(36);
        if (before) { rules.push('.' + tag + '::before{' + before + '}'); cls.push(tag); }
        if (after) { rules.push('.' + tag + '::after{' + after + '}'); if (!before) cls.push(tag); }
      }
      if (tagU === 'INPUT' || tagU === 'TEXTAREA') {
        var ph = getCS(src, '::placeholder').color;
        if (ph) {
          var phTag = prefix + '-ph' + count.toString(36);
          rules.push('.' + phTag + '::placeholder{color:' + ph + '}');
          cls.push(phTag);
        }
      }
      if (cls.length) {
        if (svg) dst.setAttribute('class', cls.join(' '));
        else dst.className = cls.join(' ');
      }

      if (tagU === 'TEXTAREA' || tagU === 'CANVAS' || tagU === 'VIDEO' ||
          tagU === 'IFRAME' || tagU === 'IMG' || tagU === 'EMBED' || tagU === 'OBJECT') {
        return dst;
      }
      var kids = flatChildren(src);
      for (var i = 0; i < kids.length; i++) {
        var k = walk(kids[i], cs, false, svg);
        if (k) dst.appendChild(k);
      }
      return dst;
    }

    var result = walk(root, null, true, false);
    if (!result) throw new Error('that element is not rendered');

    /* ids referenced from inside the copy (SVG sprites, gradients, clip
       paths) but defined elsewhere on the page: bring them along */
    var defs = null;
    idRefs.forEach(function (id) {
      if (result.querySelector && result.querySelector('[id="' + prefix + '-' + id + '"]')) return;
      var node = (root.getRootNode && root.getRootNode().getElementById)
        ? root.getRootNode().getElementById(id) : document.getElementById(id);
      if (!node) node = document.getElementById(id);
      if (!node || node.namespaceURI !== SVG_NS) return;
      if (!defs) {
        var holder = out.createElementNS(SVG_NS, 'svg');
        holder.setAttribute('width', '0');
        holder.setAttribute('height', '0');
        holder.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
        holder.setAttribute('aria-hidden', 'true');
        defs = out.createElementNS(SVG_NS, 'defs');
        holder.appendChild(defs);
        result.insertBefore(holder, result.firstChild);
      }
      var copy = walk(node, getCS(node.parentElement || document.documentElement), false, true);
      if (copy) defs.appendChild(copy);
    });

    return {
      root: result, rules: rules, families: families, images: images,
      count: count, truncated: truncated, prefix: prefix
    };
  }

  /* @font-face rules for the families the copy uses, from every stylesheet
     we are allowed to read. Cross-origin stylesheets (a font CDN) cannot be
     read by any page script; those fonts are listed in `missingFonts`. */
  function collectFonts(families) {
    var found = [];
    var have = new Set();
    function scanSheet(sheet) {
      var rules;
      try { rules = sheet.cssRules; } catch (e) { return; }
      if (!rules) return;
      var base = sheet.href || location.href;
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (r.type === 5) { /* CSSFontFaceRule */
          var fam = (r.style.getPropertyValue('font-family') || '').trim().replace(/^["']|["']$/g, '');
          if (!families.has(fam)) continue;
          var text = r.cssText.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, function (m, u) {
            try { return 'url("' + new URL(u, base).href + '")'; } catch (e) { return m; }
          });
          found.push(text);
          have.add(fam);
        } else if (r.styleSheet) {
          scanSheet(r.styleSheet); /* @import */
        } else if (r.cssRules) {
          /* @media / @supports / @layer blocks */
          scanSheet({ cssRules: r.cssRules, href: sheet.href });
        }
      }
    }
    var sheets = Array.prototype.slice.call(document.styleSheets);
    if (document.adoptedStyleSheets) sheets = sheets.concat(document.adoptedStyleSheets);
    sheets.forEach(scanSheet);
    var generic = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-\w+|emoji|math|fangsong|-apple-system|BlinkMacSystemFont|inherit|initial)$/i;
    var missing = [];
    families.forEach(function (f) { if (!have.has(f) && !generic.test(f)) missing.push(f); });
    return { rules: found, missing: missing };
  }

  function inlineImages(imgs, limit) {
    var total = 0;
    return Promise.all(imgs.map(function (img) {
      var src = img.getAttribute('src');
      if (!src || /^data:/.test(src)) return null;
      return fetch(src, { credentials: 'include' }).then(function (r) {
        if (!r.ok) return null;
        return r.blob();
      }).then(function (b) {
        if (!b || total + b.size > limit) return null;
        total += b.size;
        return new Promise(function (res) {
          var fr = new FileReader();
          fr.onload = function () { img.setAttribute('src', fr.result); res(); };
          fr.onerror = function () { res(); };
          fr.readAsDataURL(b);
        });
      }).catch(function () { return null; });
    }));
  }

  function resolveTarget(target) {
    if (!target) return document.body;
    if (target.nodeType === 1) return target;
    if (typeof target === 'string') {
      var el = document.querySelector(target);
      if (!el) throw new Error('nothing matches ' + target);
      return el;
    }
    if (typeof target.x === 'number' && typeof target.y === 'number') {
      var hit = deepElementFromPoint(target.x, target.y);
      if (!hit) throw new Error('nothing at that point');
      return hit;
    }
    throw new Error('grab() takes a selector or {x, y}');
  }

  function grab(target, o) {
    o = o || {};
    var el = resolveTarget(target);
    var rect = el.getBoundingClientRect();
    var s;
    try { s = serialize(el, o); } finally { releaseSandbox(); }
    var fonts = collectFonts(s.families);
    var payload = {
      html: s.root.outerHTML,
      css: s.rules.join('\n'),
      fonts: fonts.rules,
      missingFonts: fonts.missing,
      width: Math.round(rect.width * 100) / 100,
      height: Math.round(rect.height * 100) / 100,
      tag: el.localName,
      text: (el.innerText || '').slice(0, 2000),
      source: { url: location.href, title: document.title },
      nodeCount: s.count,
      truncated: s.truncated,
      prefix: s.prefix,
      /* the live element it came from - a reference the host turns into
         a proxy, so you can pick something and then change it */
      element: refOut(el)
    };
    if (!o.inlineImages) return Promise.resolve(payload);
    return inlineImages(s.images, o.maxInlineBytes || 8 * 1024 * 1024).then(function () {
      payload.html = s.root.outerHTML;
      return payload;
    });
  }

  /* ---------------------------------------------------------- picker */
  var overlayHost = null;
  var overlayBox = null;
  var overlayLabel = null;
  var picking = false;
  var pickOptions = {};
  var current = null;
  var trail = []; /* for ArrowDown after ArrowUp */
  var press = null;
  var dragging = false;

  function deepElementFromPoint(x, y) {
    var el = document.elementFromPoint(x, y);
    while (el) {
      var root = shadowOf(el);
      if (!root || !root.elementFromPoint) break;
      var inner = root.elementFromPoint(x, y);
      if (!inner || inner === el) break;
      el = inner;
    }
    return el;
  }

  function parentOf(el) {
    if (el.parentElement) return el.parentElement;
    var r = el.getRootNode && el.getRootNode();
    return r && r.host ? r.host : null;
  }

  function ensureOverlay() {
    if (overlayHost && overlayHost.isConnected) return;
    overlayHost = document.createElement('wv-picker-overlay');
    var root = overlayHost.attachShadow({ mode: 'closed' });
    root.innerHTML =
      '<style>:host{all:initial;position:fixed;inset:0;pointer-events:none;' +
      'z-index:2147483647}' +
      '.box{position:fixed;border:2px solid #0a84ff;background:rgba(10,132,255,.12);' +
      'box-sizing:border-box;border-radius:2px;display:none}' +
      '.label{position:fixed;font:600 11px/1.6 system-ui,sans-serif;color:#fff;' +
      'background:#0a84ff;padding:0 6px;border-radius:3px;white-space:nowrap;display:none}' +
      '</style><div class="box"></div><div class="label"></div>';
    overlayBox = root.querySelector('.box');
    overlayLabel = root.querySelector('.label');
    document.documentElement.appendChild(overlayHost);
  }

  function describe(el) {
    var s = el.localName;
    if (el.id) s += '#' + el.id;
    if (el.classList && el.classList.length) {
      s += '.' + Array.prototype.slice.call(el.classList, 0, 2).join('.');
    }
    var r = el.getBoundingClientRect();
    return s + '  ' + Math.round(r.width) + '\u00d7' + Math.round(r.height);
  }

  function highlight(el) {
    current = el;
    if (!el || !overlayBox) {
      if (overlayBox) { overlayBox.style.display = 'none'; overlayLabel.style.display = 'none'; }
      return;
    }
    var r = el.getBoundingClientRect();
    overlayBox.style.display = 'block';
    overlayBox.style.left = r.left + 'px';
    overlayBox.style.top = r.top + 'px';
    overlayBox.style.width = r.width + 'px';
    overlayBox.style.height = r.height + 'px';
    overlayLabel.textContent = describe(el);
    overlayLabel.style.display = 'block';
    overlayLabel.style.left = Math.max(0, r.left) + 'px';
    overlayLabel.style.top = (r.top > 20 ? r.top - 20 : r.bottom + 2) + 'px';
  }

  function block(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function onMove(e) {
    if (!picking) return;
    if (press && !dragging) {
      if (Math.abs(e.clientX - press.x) + Math.abs(e.clientY - press.y) > 5 && current) {
        dragging = true;
        var el = current;
        grab(el, pickOptions).then(function (payload) {
          send('drag-start', payload);
        }, function (err) {
          dragging = false;
          send('grab-error', { message: String(err && err.message || err) });
        });
      }
      block(e);
      return;
    }
    if (dragging) { block(e); return; }
    var hit = deepElementFromPoint(e.clientX, e.clientY);
    if (hit && hit !== current) { trail = []; highlight(hit); }
  }

  function onDown(e) {
    if (!picking) return;
    block(e);
    if (e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY };
  }

  function onUp(e) {
    if (!picking) return;
    block(e);
    var wasDrag = dragging;
    var wasPress = !!press;
    press = null;
    if (wasDrag || !wasPress || !current) return;
    /* a click without dragging: grab it and hand it to the host */
    grab(current, pickOptions).then(function (payload) {
      send('grabbed', payload);
      if (pickOptions.once) pick(false);
    }, function (err) {
      send('grab-error', { message: String(err && err.message || err) });
    });
  }

  function onKey(e) {
    if (!picking) return;
    if (e.key === 'Escape') { block(e); pick(false); return; }
    if (e.key === 'ArrowUp' && current) {
      block(e);
      var p = parentOf(current);
      if (p && p !== document.documentElement) { trail.push(current); highlight(p); }
    } else if (e.key === 'ArrowDown' && current) {
      block(e);
      var down = trail.pop();
      if (!down) {
        var kids = current.children;
        down = kids && kids.length ? kids[0] : null;
      }
      if (down) highlight(down);
    } else if (e.key === 'Enter' && current) {
      block(e);
      onUp({ preventDefault: function () {}, stopImmediatePropagation: function () {} });
    }
  }

  function onScroll() {
    if (picking && current) highlight(current);
  }

  var EVENTS = [
    ['pointermove', onMove], ['mousemove', onMove],
    ['pointerdown', onDown], ['mousedown', block],
    ['pointerup', onUp], ['mouseup', block],
    ['click', block], ['dblclick', block], ['auxclick', block],
    ['contextmenu', block], ['keydown', onKey], ['dragstart', block],
    ['touchstart', block], ['selectstart', block]
  ];

  function pick(on, o) {
    on = !!on;
    if (on === picking) { if (on) pickOptions = o || {}; return; }
    picking = on;
    pickOptions = o || {};
    press = null;
    dragging = false;
    EVENTS.forEach(function (ev) {
      if (on) window.addEventListener(ev[0], ev[1], { capture: true, passive: false });
      else window.removeEventListener(ev[0], ev[1], { capture: true });
    });
    if (on) {
      ensureOverlay();
      window.addEventListener('scroll', onScroll, true);
      document.documentElement.style.cursor = 'crosshair';
    } else {
      window.removeEventListener('scroll', onScroll, true);
      highlight(null);
      if (overlayHost) { overlayHost.remove(); overlayHost = null; }
      document.documentElement.style.cursor = '';
      send('picker-closed', {});
    }
  }

  /* ============================================================ remote DOM
   * What `page.document` / `page.window` in the host page talk to. The host
   * sends batches of plain operations - get a property, set one, call a
   * method, construct - along paths like document.getElementById("x").style
   * and this runs them here, on the real objects, in order.
   *
   * Objects cannot cross a process boundary, so any object result stays
   * here in a table and the host gets a reference to it (__wvref). The host
   * releases references when its proxies are garbage collected, and the
   * whole table goes with this document when the guest navigates - an old
   * reference then fails with a clear message instead of reaching into a
   * different page.
   * ==================================================================== */
  var DOC = Math.random().toString(36).slice(2, 10);
  var refs = new Map();      /* id -> object; host ids are numbers, ours strings */
  var idOf = new WeakMap();  /* object -> our id, so one object has one id */
  var nextOwn = 1;
  var callbacks = new Map(); /* host callback id -> function */

  /* Taken now, before the page can replace them: frameworks like React
     watch the value setter, so $type() goes through the native one. */
  var nativeValue = {};
  [['input', window.HTMLInputElement], ['textarea', window.HTMLTextAreaElement],
   ['select', window.HTMLSelectElement]].forEach(function (p) {
    try { nativeValue[p[0]] = Object.getOwnPropertyDescriptor(p[1].prototype, 'value').set; }
    catch (e) { }
  });

  /* Sites that enforce Trusted Types (many Google properties) refuse plain
     strings for innerHTML and friends. A policy made before their scripts
     run is the sanctioned way through, so HTML written from the host is
     wrapped in it. If the site's CSP forbids even that, the write fails
     with a clear message; building nodes with createElement still works. */
  var ttPolicy = null;
  try {
    if (window.trustedTypes && window.trustedTypes.createPolicy) {
      ttPolicy = window.trustedTypes.createPolicy('webview-agent', {
        createHTML: function (s) { return s; }
      });
    }
  } catch (e) { ttPolicy = null; }
  var HTML_PROPS = { innerHTML: 1, outerHTML: 1, srcdoc: 1 };
  var HTML_CALLS = { insertAdjacentHTML: 1, write: 1, writeln: 1, setHTMLUnsafe: 1 };
  function trusted(v) {
    return (ttPolicy && typeof v === 'string') ? ttPolicy.createHTML(v) : v;
  }

  function isObj(v) {
    return v !== null && (typeof v === 'object' || typeof v === 'function');
  }

  function keepOwn(v) {
    var id = idOf.get(v);
    if (!id || !refs.has(id)) {
      id = DOC + ':' + (nextOwn++);
      idOf.set(v, id);
      refs.set(id, v);
    }
    return id;
  }

  function refOut(v) {
    var kind = v.nodeType === 1 ? v.localName
             : (v.constructor && v.constructor.name) || typeof v;
    return { __wvref: keepOwn(v), kind: kind };
  }

  /* how a value travels back to the host: data as data, objects as refs */
  function out(v, depth) {
    depth = depth || 0;
    if (v === undefined || v === null) return null;
    var t = typeof v;
    if (t === 'number') return isFinite(v) ? v : null;
    if (t === 'string' || t === 'boolean') return v;
    if (t === 'bigint') return String(v);
    if (t === 'symbol') return String(v);
    if (depth > 4) return refOut(v);
    if (Array.isArray(v) || v instanceof NodeList || v instanceof HTMLCollection) {
      return Array.prototype.slice.call(v, 0, 10000).map(function (x) { return out(x, depth + 1); });
    }
    if (v instanceof Error) return { name: v.name, message: v.message };
    var proto = Object.getPrototypeOf(v);
    if (proto === Object.prototype || proto === null) {
      var o = {};
      Object.keys(v).forEach(function (k) { o[k] = out(v[k], depth + 1); });
      return o;
    }
    if (typeof v.toJSON === 'function' && !(v instanceof Node)) {
      try { return out(v.toJSON(), depth + 1); } catch (e) { }
    }
    return refOut(v);
  }

  /* callback arguments: events and records arrive as a snapshot of their
     fields, so a handler can read e.key or e.clientX straight away */
  var SNAP = /(Event|Record|Entry)$/;
  function snapshot(v) {
    var o = { __wvsnap: (v.constructor && v.constructor.name) || 'Object', __wvref: keepOwn(v) };
    var n = 0;
    for (var p = v; p && p !== Object.prototype && n < 150; p = Object.getPrototypeOf(p)) {
      Object.getOwnPropertyNames(p).forEach(function (k) {
        if (k in o || k === 'constructor' || n >= 150) return;
        var x;
        try { x = v[k]; } catch (e) { return; }
        if (typeof x === 'function') return;
        if (isObj(x) && !(x instanceof Node) && !(x instanceof Window) &&
            !(x instanceof NodeList) && !Array.isArray(x) && typeof x.toJSON !== 'function') return;
        o[k] = out(x, 3);
        n++;
      });
    }
    return o;
  }
  function outArg(v) {
    if (isObj(v) && v.constructor && SNAP.test(v.constructor.name)) return snapshot(v);
    if (Array.isArray(v)) return v.map(outArg);
    return out(v);
  }

  function callbackFor(tok) {
    var f = callbacks.get(tok.__wvcb);
    if (!f) {
      f = function () {
        var e = arguments[0];
        if (e && tok.pd && typeof e.preventDefault === 'function') e.preventDefault();
        if (e && tok.sp && typeof e.stopPropagation === 'function') e.stopPropagation();
        send('cb', { cb: tok.__wvcb, args: Array.prototype.map.call(arguments, outArg) });
      };
      callbacks.set(tok.__wvcb, f);
    }
    return f;
  }

  /* how an argument from the host becomes a value here */
  function inArg(v) {
    if (!isObj(v)) return v;
    if (v.__wvp) return walk(v.__wvp);
    if (typeof v.__wvcb === 'number') return callbackFor(v);
    if (Array.isArray(v)) return v.map(inArg);
    var o = {};
    Object.keys(v).forEach(function (k) { o[k] = inArg(v[k]); });
    return o;
  }

  /* stands in for the result of a call that threw, so reading that result
     later reports the real error rather than "gone" */
  function Failed(message) { this.message = message; }

  function base(spec) {
    if (spec.r !== undefined && spec.r !== null) {
      if (!refs.has(spec.r)) {
        throw new Error('that object is gone - the page navigated or it was released');
      }
      var v = refs.get(spec.r);
      if (v instanceof Failed) throw new Error(v.message);
      return v;
    }
    return spec.b === 'document' ? document : window;
  }

  function step(cur, k) {
    if (cur === null || cur === undefined) {
      throw new TypeError('cannot read "' + k + '" of ' + cur);
    }
    if (k === '$shadowRoot') return shadowOf(cur); /* closed ones too */
    return cur[k];
  }

  function walk(spec, upTo) {
    var cur = base(spec);
    var n = upTo === undefined ? spec.p.length : upTo;
    for (var i = 0; i < n; i++) cur = step(cur, spec.p[i]);
    return cur;
  }

  /* helpers that exist on every element on the host side: el.$type(...) */
  var HELPERS = {
    $highlight: function (el, ms) { flash(el, ms); },
    $grab: function (el, o) { return grab(el, o); },
    $type: function (el, text, replace) {
      if (el.isContentEditable) {
        el.focus();
        if (replace !== false) el.textContent = '';
        document.execCommand('insertText', false, String(text));
        return;
      }
      var setter = nativeValue[el.localName];
      if (!setter) throw new TypeError('<' + el.localName + '> has no value to type into');
      el.focus();
      setter.call(el, replace === false ? el.value + text : String(text));
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  function exec(op) {
    var obj, k, args, fn, r;
    switch (op.o) {
      case 'get':
        return walk(op.t);
      case 'set':
        obj = walk(op.t);
        if (!isObj(obj)) throw new TypeError('cannot set "' + op.k + '" on ' + obj);
        obj[op.k] = HTML_PROPS[op.k] ? trusted(inArg(op.v)) : inArg(op.v);
        return undefined;
      case 'del':
        delete walk(op.t)[op.k];
        return undefined;
      case 'call':
        args = (op.a || []).map(inArg);
        if (op.t.p.length === 0) {
          fn = walk(op.t);
          obj = undefined;
          k = 'function';
        } else {
          obj = walk(op.t, op.t.p.length - 1);
          k = op.t.p[op.t.p.length - 1];
          if (obj === null || obj === undefined) {
            throw new TypeError('cannot call "' + k + '" on ' + obj);
          }
          fn = HELPERS[k] && !(k in obj) ? null : obj[k];
          if (!fn && HELPERS[k]) {
            r = HELPERS[k].apply(null, [obj].concat(args));
            if (op.s !== undefined) refs.set(op.s, r);
            return undefined;
          }
          if (HTML_CALLS[k]) {
            args = args.map(function (a, i) { return (k === 'insertAdjacentHTML' ? i === 1 : true) ? trusted(a) : a; });
          }
        }
        if (typeof fn !== 'function') throw new TypeError('"' + k + '" is not a function');
        r = fn.apply(obj, args);
        if (op.s !== undefined) refs.set(op.s, r);
        return undefined;
      case 'new':
        fn = walk(op.t);
        if (typeof fn !== 'function') throw new TypeError('not a constructor');
        r = Reflect.construct(fn, (op.a || []).map(inArg));
        if (op.s !== undefined) refs.set(op.s, r);
        return undefined;
      case 'release':
        (op.ids || []).forEach(function (id) { refs.delete(id); });
        return undefined;
    }
    throw new Error('unknown operation ' + op.o);
  }

  /* one batch from the host: run every operation in order; a failure is
     reported against that operation and the rest still run */
  function run(batch) {
    var results = [];
    var i = 0;
    function next() {
      while (i < batch.length) {
        var op = batch[i++];
        var v;
        try {
          v = exec(op);
        } catch (e) {
          var msg = String(e && e.message || e);
          if (op.s !== undefined) refs.set(op.s, new Failed(msg));
          results.push({ ok: false, e: msg });
          continue;
        }
        if (op.o === 'get' && v && typeof v.then === 'function') {
          /* a Promise (fetch(), json(), a helper): wait for it */
          return Promise.resolve(v).then(function (x) {
            results.push({ ok: true, v: out(x) });
            return next();
          }, function (e) {
            results.push({ ok: false, e: String(e && e.message || e) });
            return next();
          });
        }
        results.push(op.o === 'get' ? { ok: true, v: out(v) } : { ok: true });
      }
      return results;
    }
    return Promise.resolve().then(next);
  }

  function flash(el, ms) {
    var hadOverlay = picking;
    ensureOverlay();
    highlight(el);
    if (!hadOverlay) {
      setTimeout(function () {
        if (picking) return;
        highlight(null);
        if (overlayHost) { overlayHost.remove(); overlayHost = null; }
      }, ms || 800);
    }
  }

  /* ------------------------------------------------------------------ look
   *
   * The host's CSS, applied here because this page is a separate native
   * surface that host CSS cannot reach:
   *
   *   opacity   the <webview> element's opacity, times its ancestors'.
   *   mode      0  opaque: a page without a background of its own shows the
   *                browser's default sheet (white, or dark for a dark
   *                colour-scheme page), as in a browser tab.
   *             1  transparent: the guest window has no default sheet (see
   *                wvg_apply_look in wv_guest.inl), so a page without a
   *                background of its own shows the host page through it.
   *             2  transparent="force": the page's own background goes too.
   *
   * Why not just html{opacity}: Chromium paints the root background (the
   * html or body background, "propagated to the canvas") outside the root's
   * opacity - text would fade and a solid sheet would stay. So while
   * opacity < 1 the guest window has no default sheet, the page's own
   * background is taken off the canvas, and both are painted again by a
   * fixed html::before inside the root, which then fades with everything.
   * The background is re-read whenever the page might change it. */
  var look = (function () {
    var sheet = null; /* a style sheet the page does not see */
    var tag = null;   /* ...or a <style>, where there is no such thing */
    var state = { opacity: 1, mode: 0 };
    var watching = false;
    var scheduled = false;

    function put(css) {
      if (!sheet && !tag) {
        if (!css) return;
        try { sheet = new CSSStyleSheet(); } catch (e) { /* before Safari 16.4 */
          tag = document.createElement('style');
        }
      }
      if (tag) {
        tag.textContent = css;
        if (!tag.isConnected) {
          (document.head || document.documentElement).appendChild(tag);
        }
        return;
      }
      sheet.replaceSync(css);
      sheet.disabled = false;
      if (document.adoptedStyleSheets.indexOf(sheet) < 0) {
        document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sheet]);
      }
    }

    /* the page's own canvas background, with ours switched off to read it */
    function pageBackground() {
      if (!document.documentElement) return '';
      var ours = sheet || (tag && tag.sheet);
      var was = ours ? ours.disabled : true;
      if (ours) ours.disabled = true;
      function bg(el) {
        if (!el) return '';
        var cs = getCS(el);
        return (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
                cs.backgroundImage !== 'none') ? cs.background : '';
      }
      var out = bg(document.documentElement) || bg(document.body);
      if (ours) ours.disabled = was;
      return out;
    }

    function render() {
      scheduled = false;
      var o = state.opacity, css = '';
      if (o < 1 || state.mode === 2) {
        css += 'html,body{background:transparent!important}';
      }
      if (o < 1) {
        css += 'html{opacity:' + o + '!important}';
        var bg = state.mode === 2 ? '' :
                 (pageBackground() || (state.mode === 0 ? 'Canvas' : ''));
        if (bg) {
          css += 'html::before{content:""!important;display:block!important;' +
                 'position:fixed!important;inset:0!important;' +
                 'z-index:-2147483647!important;pointer-events:none!important;' +
                 'background:' + bg + '!important}';
        }
      }
      put(css);
    }
    function later() {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(render);
    }

    /* what can change the page background: the page arriving, its theme
       classes and styles, and the system colour scheme */
    function watch() {
      if (watching) return;
      watching = true;
      document.addEventListener('DOMContentLoaded', function () {
        var mo = new MutationObserver(later);
        mo.observe(document.documentElement, { attributes: true,
                                               attributeFilter: ['class', 'style'] });
        if (document.body) {
          mo.observe(document.body, { attributes: true,
                                      attributeFilter: ['class', 'style'] });
        }
        render();
      });
      addEventListener('load', later);
      try {
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', later);
      } catch (e) { /* old engines: no live colour scheme */ }
    }

    return function (opacity, mode) {
      var o = Number(opacity);
      state.opacity = isFinite(o) ? Math.max(0, Math.min(1, o)) : 1;
      state.mode = mode === 1 || mode === 2 ? mode : 0;
      if (state.opacity < 1) watch();
      render();
    };
  })();

  Object.defineProperty(window, '__wvAgent', {
    value: Object.freeze({
      grab: grab,
      pick: pick,
      run: run,
      /* how many objects the host is holding on to here - for leak hunting:
         await page.executeScript(() => __wvAgent.stats()) */
      stats: function () { return { refs: refs.size, callbacks: callbacks.size }; },
      dragEnded: function () { press = null; dragging = false; },
      look: look,
      version: 2
    })
  });
})();
