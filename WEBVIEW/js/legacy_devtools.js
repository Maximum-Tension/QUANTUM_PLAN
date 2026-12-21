/* ---------------------------------------------------------------------------
 * legacy_devtools.js - F12 for the IE fallback: a console and an inspector
 *
 * The IE control inside an app has no developer tools. This is a small one,
 * drawn into the page itself:
 *
 *   Console   what the page logged since it loaded (the runtime keeps it in
 *             __wv.logs), its uncaught errors with file and line, and a line
 *             to run code - today's JavaScript too: window.external.downlevel
 *             translates it first, and `await` works at the top level.
 *             While typing, a list of names (globals, an object's members,
 *             earlier commands) and a preview of the value under the line.
 *   Elements  the page as tags, opening and closing; pick an element on the
 *             page or in the tree, then edit its styles: the inline style and
 *             every rule that matches it, live, each declaration can be
 *             changed, added, or switched off. Property names and values
 *             complete as you type, case ignored. Computed styles below.
 *
 * The C side loads it on the first F12 (wv_legacy.inl) and calls toggle().
 * ES3 and self-contained; IE8 and newer, mostly fine on IE6/7 too.
 * -------------------------------------------------------------------------*/
(function (G) {
  if (G.__wvdt) {
    return;
  }

  var doc = G.document;
  var W = G.__wv || null;
  var hasOwn = Object.prototype.hasOwnProperty;
  var toStr = Object.prototype.toString;
  var BAR_H = 28;
  var height = 300;
  var built = false, shown = false, tab = "console";
  var panel, bar, body, consoleBox, logList, input, preview, elementsBox, tree, styles;
  var highlight, glass, styleNode, picking = false, pickTarget = null, pickButton;
  var acList = null, acHint = null, ac = null, acClicking = false, charW = 0;
  var cssNameCache = null;
  var tabButtons = {};
  var selected = null, opened = [];
  var dragging = false, dragY = 0, dragH = 0;
  var typed = [], typedAt = 0;
  var rows = 0;
  var quirks = doc.compatMode === "BackCompat" || !G.XMLHttpRequest;

  /* ------------------------------------------------------------ helpers */

  function on(node, type, fn) {
    if (node.addEventListener) {
      node.addEventListener(type, fn, false);
    } else if (node.attachEvent) {
      node.attachEvent("on" + type, function () { return fn.call(node, G.event); });
    }
  }

  function targetOf(e) {
    return e.target || e.srcElement;
  }

  function stop(e) {
    if (e.preventDefault) {
      e.preventDefault();
    } else {
      e.returnValue = false;
    }
    if (e.stopPropagation) {
      e.stopPropagation();
    } else {
      e.cancelBubble = true;
    }
    return false;
  }

  function quiet(e) {
    if (e.stopPropagation) {
      e.stopPropagation();
    } else {
      e.cancelBubble = true;
    }
  }

  function make(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) {
      n.className = cls;
    }
    if (text !== undefined && text !== null) {
      setText(n, text);
    }
    return n;
  }

  function setText(n, t) {
    if ("textContent" in n) {
      n.textContent = t;
    } else {
      n.innerText = t;
    }
  }

  function add(parent, child) {
    parent.appendChild(child);
    return child;
  }

  function span(parent, cls, text) {
    return add(parent, make("span", cls, text));
  }

  function clear(n) {
    while (n.firstChild) {
      n.removeChild(n.firstChild);
    }
  }

  function trim(s) {
    return String(s).replace(/^\s+|\s+$/g, "");
  }

  function viewHeight() {
    return G.innerHeight || doc.documentElement.clientHeight || doc.body.clientHeight;
  }

  function scrollTop() {
    return G.pageYOffset || doc.documentElement.scrollTop || doc.body.scrollTop || 0;
  }

  function scrollLeft() {
    return G.pageXOffset || doc.documentElement.scrollLeft || doc.body.scrollLeft || 0;
  }

  function isOurs(n) {
    while (n) {
      if (n === panel || n === highlight || n === glass || n === styleNode) {
        return true;
      }
      n = n.parentNode;
    }
    return false;
  }

  function hyphen(name) {
    return name.replace(/([A-Z])/g, function (m, c) { return "-" + c.toLowerCase(); });
  }

  function describe(n) {
    var s = n.nodeName.toLowerCase(), c;
    if (n.id) {
      s += "#" + n.id;
    }
    c = typeof n.className === "string" ? trim(n.className) : "";
    if (c) {
      s += "." + c.split(/\s+/).join(".");
    }
    return s;
  }

  /* ------------------------------------------------------------- styles */

  var CSS = [
    "#wvdt, #wvdt * { margin: 0; padding: 0; border: 0; float: none; background: none;",
    "  font-family: Consolas, 'Courier New', monospace; font-size: 12px; line-height: 18px;",
    "  font-weight: normal; font-style: normal; color: #202124; text-align: left;",
    "  text-transform: none; letter-spacing: normal; text-decoration: none;",
    "  vertical-align: baseline; white-space: normal; width: auto; height: auto;",
    "  min-width: 0; max-width: none; position: static; visibility: visible; }",
    "#wvdt { position: fixed; left: 0; bottom: 0; width: 100%; z-index: 2147483000;",
    "  background: #fff; border-top: 1px solid #c9c9c9; overflow: hidden; }",
    "#wvdt .wvdt-grip { height: 4px; cursor: row-resize; background: #f1f3f4; overflow: hidden; }",
    "#wvdt .wvdt-bar { height: 24px; background: #f1f3f4; border-bottom: 1px solid #d0d0d0;",
    "  white-space: nowrap; overflow: hidden; }",
    "#wvdt .wvdt-btn { display: inline-block; padding: 3px 10px; cursor: pointer; color: #5f6368;",
    "  font-family: Segoe UI, Tahoma, Arial, sans-serif; }",
    "#wvdt .wvdt-btn:hover { background: #e3e5e8; color: #202124; }",
    "#wvdt .wvdt-on { color: #1a73e8; border-bottom: 2px solid #1a73e8; }",
    "#wvdt .wvdt-picking { color: #fff; background: #1a73e8; }",
    "#wvdt .wvdt-right { float: right; }",
    "#wvdt .wvdt-body { position: relative; overflow: hidden; }",
    "#wvdt .wvdt-scroll { overflow: auto; }",
    "#wvdt .wvdt-row { padding: 1px 8px; border-bottom: 1px solid #f0f0f0; white-space: pre-wrap;",
    "  word-wrap: break-word; }",
    "#wvdt .wvdt-warn { background: #fffbe5; color: #5c3c00; border-bottom-color: #fff5c2; }",
    "#wvdt .wvdt-error { background: #fff0f0; color: #d93025; border-bottom-color: #ffd6d6; }",
    "#wvdt .wvdt-warn *, #wvdt .wvdt-error * { color: inherit; }",
    "#wvdt .wvdt-info .wvdt-mark { color: #1a73e8; }",
    "#wvdt .wvdt-echo { color: #5f6368; }",
    "#wvdt .wvdt-mark { display: inline-block; width: 14px; font-weight: bold; }",
    "#wvdt .wvdt-src { float: right; color: #888; padding-left: 12px; }",
    "#wvdt .wvdt-in { border-top: 1px solid #e0e0e0; position: relative; }",
    "#wvdt .wvdt-prompt { position: absolute; left: 6px; top: 3px; color: #1a73e8; font-weight: bold; }",
    "#wvdt textarea { display: block; width: 96%; margin-left: 20px; padding: 3px 0; border: 0;",
    "  overflow: hidden; resize: none; outline: none; background: #fff; white-space: pre; }",
    "#wvdt input { border: 1px solid #a7c7f7; padding: 0 2px; background: #fff; outline: none; }",
    "#wvdt .wvdt-num { color: #1a1aa6; }",
    "#wvdt .wvdt-str { color: #c41a16; }",
    "#wvdt .wvdt-key { color: #881280; }",
    "#wvdt .wvdt-dim { color: #888; }",
    "#wvdt .wvdt-fn { color: #0d22aa; font-style: italic; }",
    "#wvdt .wvdt-tog { cursor: pointer; color: #555; display: inline-block; width: 12px; }",
    "#wvdt .wvdt-kids { padding-left: 14px; }",
    "#wvdt .wvdt-link { cursor: pointer; text-decoration: underline; }",
    "#wvdt .wvdt-tree { position: absolute; left: 0; top: 0; width: 55%; border-right: 1px solid #ddd; }",
    "#wvdt .wvdt-styles { position: absolute; right: 0; top: 0; width: 45%; }",
    "#wvdt .wvdt-node { padding: 0 4px; white-space: nowrap; cursor: default; }",
    "#wvdt .wvdt-node:hover { background: #eef3fd; }",
    "#wvdt .wvdt-sel, #wvdt .wvdt-sel:hover { background: #cfe0fc; }",
    "#wvdt .wvdt-tag { color: #881280; }",
    "#wvdt .wvdt-attr { color: #994500; }",
    "#wvdt .wvdt-val { color: #1a1aa6; }",
    "#wvdt .wvdt-text { color: #202124; }",
    "#wvdt .wvdt-sec { border-bottom: 1px solid #e8e8e8; padding: 3px 8px 5px; }",
    "#wvdt .wvdt-sel-name { font-weight: bold; color: #881280; }",
    "#wvdt .wvdt-from { float: right; color: #888; }",
    "#wvdt .wvdt-decl { padding-left: 14px; white-space: nowrap; }",
    "#wvdt .wvdt-off { text-decoration: line-through; color: #999; }",
    "#wvdt .wvdt-off * { color: #999; }",
    "#wvdt .wvdt-chk { cursor: pointer; color: #888; display: inline-block; width: 14px; }",
    "#wvdt .wvdt-pname { color: #c80000; cursor: text; }",
    "#wvdt .wvdt-pval { color: #202124; cursor: text; }",
    "#wvdt .wvdt-add { color: #888; cursor: pointer; padding-left: 14px; }",
    "#wvdt .wvdt-head { background: #f8f9fa; color: #5f6368; padding: 2px 8px;",
    "  border-bottom: 1px solid #e8e8e8; font-family: Segoe UI, Tahoma, Arial, sans-serif; }",
    "#wvdt .wvdt-empty { color: #999; padding: 8px; }",
    "#wvdt .wvdt-comment { color: #236e25; }",
    "#wvdt .wvdt-preview { color: #888; padding: 0 8px 3px 20px; white-space: nowrap;",
    "  overflow: hidden; text-overflow: ellipsis; display: none; }",
    "#wvdt .wvdt-preview * { white-space: nowrap; }",
    "#wvdt .wvdt-ac { position: absolute; z-index: 10; display: none; background: #fff;",
    "  border: 1px solid #b4b4b4; overflow: auto; overflow-x: hidden; }",
    "#wvdt .wvdt-ac-row { padding: 0 6px; white-space: nowrap; overflow: hidden; cursor: default; }",
    "#wvdt .wvdt-ac-on, #wvdt .wvdt-ac-on * { background: #1a73e8; color: #fff; }",
    "#wvdt .wvdt-hit { font-weight: bold; }",
    "#wvdt .wvdt-ac-hint { float: right; padding-left: 14px; color: #999; }",
    "#wvdt .wvdt-ac-on .wvdt-ac-hint { color: #c6dafc; }",
    "#wvdt .wvdt-ac-mark { display: inline-block; width: 14px; color: #999; }",
    "#wvdt .wvdt-swatch { display: inline-block; width: 9px; height: 9px; margin-right: 5px;",
    "  border: 1px solid #888; vertical-align: middle; overflow: hidden; }",
    ".wvdt-hl { position: fixed; z-index: 2147482000; background: #6fa8dc; opacity: 0.35;",
    "  filter: alpha(opacity=35); border: 1px solid #1a73e8; display: none; overflow: hidden; }",
    ".wvdt-glass { position: fixed; left: 0; top: 0; width: 100%; height: 100%; z-index: 2147482500;",
    "  background: #fff; opacity: 0; filter: alpha(opacity=0); cursor: crosshair; display: none; }"
  ].join("\n");

  function addStyles() {
    var s = make("style"), head = doc.getElementsByTagName("head")[0] || doc.documentElement;
    var text = quirks ? CSS.replace(/position: fixed/g, "position: absolute") : CSS;
    styleNode = s;
    s.setAttribute("type", "text/css");
    head.appendChild(s);
    if (s.styleSheet) {
      s.styleSheet.cssText = text;
    } else {
      s.appendChild(doc.createTextNode(text));
    }
  }

  /* --------------------------------------------------------------- panel */

  function build() {
    var grip;
    addStyles();
    panel = make("div");
    panel.id = "wvdt";
    grip = add(panel, make("div", "wvdt-grip"));
    bar = add(panel, make("div", "wvdt-bar"));
    pickButton = button("Pick element", function () {
      if (picking) {
        stopPicking();
      } else {
        startPicking();
      }
    });
    tabButtons.console = button("Console", function () { show("console"); });
    tabButtons.elements = button("Elements", function () { show("elements"); });
    span(bar, "wvdt-right");
    bar.lastChild.appendChild(make("span", "wvdt-btn", "Close"));
    on(bar.lastChild.lastChild, "click", function () { close(); });
    bar.lastChild.insertBefore(make("span", "wvdt-btn", "Clear console"), bar.lastChild.firstChild);
    on(bar.lastChild.firstChild, "click", function () { clearLog(); });

    body = add(panel, make("div", "wvdt-body"));
    consoleBox = add(body, make("div"));
    logList = add(consoleBox, make("div", "wvdt-scroll"));
    var inRow = add(consoleBox, make("div", "wvdt-in"));
    span(inRow, "wvdt-prompt", ">");
    input = add(inRow, make("textarea"));
    input.setAttribute("rows", "1");
    input.setAttribute("spellcheck", "false");
    input.setAttribute("autocomplete", "off");
    preview = add(inRow, make("div", "wvdt-preview"));
    on(input, "keydown", onInputKey);
    on(input, "keyup", onInputUp);
    on(input, "mousedown", function () {
      if (ac && ac.box === input) {
        acStrip();
      }
    });
    on(input, "blur", function () {
      if (!acClicking && ac && ac.box === input) {
        acStrip();
      }
    });
    on(logList, "click", function (e) {
      var t = targetOf(e);
      if (t === logList) {
        input.focus();
      }
    });

    elementsBox = add(body, make("div"));
    tree = add(elementsBox, make("div", "wvdt-tree wvdt-scroll"));
    styles = add(elementsBox, make("div", "wvdt-styles wvdt-scroll"));
    on(styles, "scroll", acReplace);

    highlight = make("div", "wvdt-hl");
    glass = make("div", "wvdt-glass");

    on(grip, "mousedown", function (e) {
      dragging = true;
      dragY = e.clientY;
      dragH = height;
      return stop(e);
    });
    on(doc, "mousemove", function (e) {
      if (dragging) {
        height = Math.max(90, Math.min(viewHeight() - 30, dragH + dragY - e.clientY));
        layout();
      }
    });
    on(doc, "mouseup", function () { dragging = false; });
    on(doc, "selectstart", function (e) {
      if (dragging || picking) {
        return stop(e);
      }
    });
    on(doc, "keydown", function (e) {
      if (picking && e.keyCode === 27) {
        stopPicking();
        return stop(e);
      }
    });
    on(glass, "mousemove", onPickMove);
    on(glass, "mousedown", onPickDown);
    on(G, "resize", layout);
    if (quirks) {
      on(G, "scroll", layout);
    }
    /* what the page writes from now on */
    if (W) {
      W.onlog = function (entry) {
        if (built) {
          addEntry(entry);
        }
      };
    }
    on(panel, "keydown", quiet);
    on(panel, "keypress", quiet);
    on(panel, "keyup", quiet);
    doc.body.appendChild(highlight);
    doc.body.appendChild(glass);
    doc.body.appendChild(panel);
    built = true;
    replayLog();
  }

  function button(label, fn) {
    var b = add(bar, make("span", "wvdt-btn", label));
    on(b, "click", fn);
    return b;
  }

  function layout() {
    if (!built) {
      return;
    }
    var inner = height - BAR_H - 1, inH;
    panel.style.height = height + "px";
    if (quirks) {
      panel.style.top = (scrollTop() + viewHeight() - height) + "px";
    }
    body.style.height = inner + "px";
    inH = input.parentNode.offsetHeight || 24;
    logList.style.height = Math.max(20, inner - inH) + "px";
    tree.style.height = inner + "px";
    styles.style.height = inner + "px";
    acReplace();
  }

  function show(which) {
    acHide();
    tab = which;
    consoleBox.style.display = which === "console" ? "block" : "none";
    elementsBox.style.display = which === "elements" ? "block" : "none";
    tabButtons.console.className = "wvdt-btn" + (which === "console" ? " wvdt-on" : "");
    tabButtons.elements.className = "wvdt-btn" + (which === "elements" ? " wvdt-on" : "");
    layout();
    if (which === "elements") {
      renderTree();
      renderStyles();
    } else {
      logList.scrollTop = logList.scrollHeight;
      try {
        input.focus();
      } catch (e) {
      }
    }
  }

  function open() {
    if (!built) {
      build();
    }
    panel.style.display = "block";
    shown = true;
    show(tab);
  }

  function close() {
    if (!built) {
      return;
    }
    stopPicking();
    acStrip();
    highlight.style.display = "none";
    panel.style.display = "none";
    shown = false;
  }

  function toggle() {
    if (shown) {
      close();
    } else {
      open();
    }
  }

  /* ------------------------------------------------------------- console */

  function replayLog() {
    var i;
    if (W && W.logs) {
      for (i = 0; i < W.logs.length; i++) {
        addEntry(W.logs[i]);
      }
    }
    if (!W) {
      addEntry({ level: "warn", args: ["The runtime is not in this page: " +
        "only what is logged from now on shows here."] });
    }
  }

  function clearLog() {
    clear(logList);
    rows = 0;
    if (W && W.logs) {
      W.logs.length = 0;
    }
  }

  /* console.log("%s has %d", a, b) */
  function formatArgs(args) {
    var out = [], first = args[0], i = 1, s;
    if (typeof first === "string" && first.indexOf("%") >= 0 && args.length > 1) {
      s = first.replace(/%[sdifoOc%]/g, function (m) {
        if (m === "%%") {
          return "%";
        }
        if (i >= args.length) {
          return m;
        }
        var v = args[i++];
        if (m === "%c") {
          return "";
        }
        if (m === "%d" || m === "%i") {
          return String(parseInt(v, 10));
        }
        if (m === "%f") {
          return String(parseFloat(v));
        }
        if (m === "%o" || m === "%O") {
          out.push(v);
          return "";
        }
        return String(v);
      });
      out.unshift(s);
      for (; i < args.length; i++) {
        out.push(args[i]);
      }
      return out;
    }
    return args;
  }

  function addEntry(entry) {
    var row = make("div", "wvdt-row wvdt-" + (entry.level || "log")), args, i;
    var nearBottom = logList.scrollTop + logList.clientHeight >= logList.scrollHeight - 30;
    var marks = { warn: "!", error: "x", info: "i", echo: ">", result: "<" };
    if (entry.level === "echo") {
      row.className = "wvdt-row wvdt-echo";
    }
    span(row, "wvdt-mark", marks[entry.level] || " ");
    if (entry.url || entry.line) {
      span(row, "wvdt-src", String(entry.url || "").replace(/^.*[\/\\]/, "") +
        (entry.line ? ":" + entry.line : ""));
    }
    if (entry.depth) {
      row.style.paddingLeft = (8 + entry.depth * 14) + "px";
    }
    args = formatArgs(entry.args || []);
    for (i = 0; i < args.length; i++) {
      if (i > 0) {
        span(row, "", " ");
      }
      if (typeof args[i] === "string" && entry.level !== "result") {
        span(row, "", args[i]);
      } else {
        row.appendChild(renderValue(args[i], entry.level !== "result"));
      }
    }
    logList.appendChild(row);
    rows++;
    while (rows > 1000 && logList.firstChild) {
      logList.removeChild(logList.firstChild);
      rows--;
    }
    if (nearBottom) {
      logList.scrollTop = logList.scrollHeight;
    }
  }

  function isElement(v) {
    return v !== null && typeof v === "object" && v.nodeType === 1 &&
      typeof v.nodeName === "string";
  }

  function isError(v) {
    return v instanceof Error ||
      (v !== null && typeof v === "object" && typeof v.message === "string" &&
       (typeof v.name === "string" || typeof v.number === "number"));
  }

  function shortValue(v) {
    var t = typeof v;
    if (v === null) {
      return "null";
    }
    if (t === "undefined") {
      return "undefined";
    }
    if (t === "string") {
      return "\"" + (v.length > 60 ? v.substring(0, 60) + "..." : v) + "\"";
    }
    if (t === "function") {
      return "function";
    }
    if (t === "object" || t === "unknown") {
      if (isElement(v)) {
        return describe(v);
      }
      if (isArray(v)) {
        return "Array(" + v.length + ")";
      }
      return typeName(v) || "{...}";
    }
    return String(v);
  }

  function fnName(f) {
    var m = /function\s*([^\s(]*)/.exec(String(f));
    return (m && m[1]) || "anonymous";
  }

  function isArray(v) {
    try {
      return toStr.call(v) === "[object Array]";
    } catch (e) {
      return false;
    }
  }

  /* "Window", "HTMLDivElement", "Promise"; "" for a plain object */
  function typeName(v) {
    var m, c = "";
    try {
      m = /^\[object (\w+)\]$/.exec(toStr.call(v));
      c = m ? m[1] : "";
    } catch (e) {
    }
    if (c === "Object" || c === "") {
      try {
        c = (v.constructor && v.constructor !== Object) ? fnName(v.constructor) : "";
      } catch (e2) {
        c = "";
      }
    }
    return (c === "Object" || c === "anonymous") ? "" : c;
  }

  /* the keys to show: its own ones; IE's host objects own none, so then
     every key a for-in gives */
  function keysOf(v, limit) {
    var own = [], all = [], i, k;
    try {
      if (isArray(v)) {
        for (i = 0; i < v.length && i < limit; i++) {
          own.push(String(i));
        }
        return own;
      }
      for (k in v) {
        if (all.length < limit) {
          all.push(k);
        }
        try {
          if (hasOwn.call(v, k)) {
            own.push(k);
          }
        } catch (e) {
          own.push(k);
        }
        if (own.length >= limit) {
          break;
        }
      }
    } catch (e2) {
    }
    return own.length ? own : all;
  }

  /* Window {document: #document, name: "", ...} on one line */
  function oneLine(v) {
    var keys, parts = [], i, array, name;
    if (isElement(v)) {
      return describe(v);
    }
    if (isError(v)) {
      return (v.name || "Error") + ": " + (v.message || v.description || "");
    }
    array = isArray(v);
    keys = keysOf(v, 9);
    for (i = 0; i < keys.length && i < 8; i++) {
      try {
        parts.push((array ? "" : keys[i] + ": ") + shortValue(v[keys[i]]));
      } catch (e) {
        parts.push(keys[i] + ": ?");
      }
    }
    name = typeName(v);
    return (array ? "(" + v.length + ") [" : (name ? name + " " : "") + "{") +
      parts.join(", ") + ((array ? v.length > 8 : keys.length > 8) ? ", \u2026" : "") +
      (array ? "]" : "}");
  }

  function previewNode(v) {
    var t = typeof v;
    if (v === null || t === "undefined" || t === "boolean") {
      return make("span", "wvdt-dim", String(v));
    }
    if (t === "number") {
      return make("span", "wvdt-num", String(v));
    }
    if (t === "string") {
      return make("span", "wvdt-str", "\"" + (v.length > 300 ? v.substring(0, 300) : v) + "\"");
    }
    if (t === "function") {
      return make("span", "wvdt-fn", "function " + fnName(v) + "()");
    }
    try {
      return make("span", isElement(v) ? "wvdt-tag" : "", oneLine(v));
    } catch (e) {
      return make("span", "", "{...}");
    }
  }

  /* a value as the console shows it; objects open on a click */
  function renderValue(v, top) {
    var t = typeof v, box, head, kids, keys, i, k, n;
    if (v === null || t === "undefined" || t === "boolean") {
      return make("span", "wvdt-dim", String(v));
    }
    if (t === "number") {
      return make("span", "wvdt-num", String(v));
    }
    if (t === "string") {
      return make("span", "wvdt-str", top ? v : "\"" + v + "\"");
    }
    if (t === "function") {
      return make("span", "wvdt-fn", "function " + fnName(v) + "()");
    }
    if (isError(v)) {
      box = make("span", "", (v.name || "Error") + ": " + (v.message || v.description || ""));
      if (v.stack && typeof v.stack === "string") {
        add(box, make("div", "wvdt-dim", v.stack.split("\n").slice(1, 6).join("\n")));
      }
      return box;
    }
    if (isElement(v)) {
      n = make("span", "wvdt-tag wvdt-link", "<" + describe(v) + ">");
      on(n, "click", function () {
        select(v);
        show("elements");
      });
      on(n, "mouseover", function () { showHighlight(v); });
      on(n, "mouseout", function () { highlight.style.display = "none"; });
      return n;
    }
    /* arrays and objects */
    box = make("span");
    head = add(box, make("span"));
    var tog = add(head, make("span", "wvdt-tog", "\u25B8"));
    var array = isArray(v), name = array ? "" : typeName(v);
    keys = keysOf(v, 200);
    var first = [];
    for (i = 0; i < keys.length && i < 5; i++) {
      try {
        first.push((array ? "" : keys[i] + ": ") + shortValue(v[keys[i]]));
      } catch (e3) {
        first.push(keys[i] + ": ?");
      }
    }
    span(head, "wvdt-dim", (array ? "Array(" + v.length + ") [" : (name ? name + " {" : "{")) +
      first.join(", ") + (keys.length > 5 ? ", ..." : "") + (array ? "]" : "}"));
    kids = null;
    on(head, "click", function () {
      if (kids) {
        kids.style.display = kids.style.display === "none" ? "block" : "none";
      } else {
        kids = add(box, make("div", "wvdt-kids"));
        for (i = 0; i < keys.length; i++) {
          var line = add(kids, make("div"));
          span(line, "wvdt-key", keys[i]);
          span(line, "", ": ");
          try {
            line.appendChild(renderValue(v[keys[i]], false));
          } catch (e4) {
            span(line, "wvdt-dim", "(could not read)");
          }
        }
        if (array && v.length > 200) {
          add(kids, make("div", "wvdt-dim", "... " + (v.length - 200) + " more"));
        }
        if (keys.length === 0) {
          add(kids, make("div", "wvdt-dim", "(nothing to show)"));
        }
      }
      setText(tog, kids.style.display === "none" ? "\u25B8" : "\u25BE");
    });
    return box;
  }

  function fitInput() {
    var lines = input.value.split("\n").length;
    input.setAttribute("rows", String(Math.min(8, lines)));
    layout();
  }

  var JS_OPTS = { source: jsSource, accepted: function () { updatePreview(); } };

  function onInputKey(e) {
    var k = e.keyCode, code;
    quiet(e);
    if (acKeyDown(e, input, JS_OPTS)) {
      updatePreview();
      return stop(e);
    }
    if (k === 13 && !e.shiftKey) {
      acStrip(); /* the filled-in rest of a name is not run */
      code = input.value;
      input.value = "";
      fitInput();
      updatePreview();
      if (trim(code) !== "") {
        typed.push(code);
        typedAt = typed.length;
        run(code);
      }
      return stop(e);
    }
    if (k === 9) { /* Tab opens the list; focus stays here */
      acUpdate(input, JS_OPTS, true, false);
      return stop(e);
    }
    if ((k === 38 || k === 40) && input.value.indexOf("\n") < 0) {
      acHide();
      typedAt += (k === 38) ? -1 : 1;
      typedAt = Math.max(0, Math.min(typed.length, typedAt));
      input.value = typedAt < typed.length ? typed[typedAt] : "";
      updatePreview();
      return stop(e);
    }
  }

  function onInputUp(e) {
    var k = e.keyCode;
    fitInput();
    acKeyUp(e, input, JS_OPTS);
    if (k !== 16 && k !== 17 && k !== 18) {
      updatePreview();
    }
  }

  /* what is typed, without the filled-in rest of a name */
  function consoleText() {
    var v = input.value;
    if (ac && ac.box === input && ac.ghost) {
      v = v.substring(0, ac.end) + v.substring(ac.end + ac.ghost);
    }
    return v;
  }

  /* the value of what is typed, under the line, when reading it is safe */
  function updatePreview() {
    var text = consoleText(), r = null;
    if (!preview) {
      return;
    }
    clear(preview);
    if (trim(text) !== "" && text.length < 500) {
      r = evalQuiet(text);
    }
    if (r) {
      preview.appendChild(previewNode(r.value));
      preview.style.display = "block";
    } else {
      preview.style.display = "none";
    }
    layout();
  }

  function evalQuiet(text) {
    var m = WHOLE_PATH.exec(text), t, v;
    if (m) { /* window, document.body, a.b[0].c: read, nothing runs */
      return resolvePath(m[1]);
    }
    if (/^\s*(\d[\d.]*|"[^"]*"|'[^']*')\s*$/.test(text) || !readOnly(text)) {
      return null;
    }
    t = translate(text);
    if (!t.ok) {
      return null;
    }
    try {
      v = globalEval(t.code);
    } catch (e) {
      return null;
    }
    return { value: v };
  }

  /* code that only reads and computes: no call, no assignment, no new,
     delete or ++, so showing its value while typing changes nothing */
  function readOnly(s) {
    var i, ch, q = "", prev = "", body = "";
    for (i = 0; i < s.length; i++) {
      ch = s.charAt(i);
      if (q) {
        if (ch === "\\") {
          i++;
        } else if (ch === q) {
          q = "";
        }
        continue;
      }
      if (ch === "\"" || ch === "'") {
        q = ch;
        body += "0";
        prev = "0";
        continue;
      }
      if ("`{};".indexOf(ch) >= 0) {
        return false;
      }
      if (ch === "(" && /[\w$)\]]/.test(prev)) {
        return false; /* a call */
      }
      body += ch;
      if (!/\s/.test(ch)) {
        prev = ch;
      }
    }
    if (q || /\+\+|--/.test(body)) {
      return false;
    }
    if (body.replace(/[=!]==?|[<>]=/g, " ").indexOf("=") >= 0) {
      return false;
    }
    return !/(^|[^\w$])(new|delete|function|class|await|yield|import|super|async|eval)([^\w$]|$)/.test(body);
  }

  /* modern code -> ES3 through the C translator, when there is one */
  function translate(code) {
    var r;
    try {
      r = G.external.downlevel(code);
    } catch (e) {
      return { ok: true, code: code };
    }
    r = String(r);
    return r.charAt(0) === "1" ? { ok: true, code: r.substring(1) } :
      { ok: false, error: r.substring(1) };
  }

  function globalEval(code) {
    G.__wvdtCode = code;
    if (G.execScript) {
      G.execScript("window.__wvdtResult = eval(window.__wvdtCode)");
      return G.__wvdtResult;
    }
    return (0, G.eval)(code);
  }

  function run(code) {
    var t, result, wrapped = false;
    addEntry({ level: "echo", args: [code] });
    if (trim(code) === "clear") {
      clearLog();
      return;
    }
    /* {a: 1} is an object here, as in a browser's console */
    if (/^\s*\{/.test(code) && /\}\s*$/.test(code)) {
      t = translate("(" + code + ")");
    }
    if (!t || !t.ok) {
      t = translate(code);
    }
    if (!t.ok && /\bawait\b/.test(code)) { /* top-level await */
      t = translate("(async function () { return (" + code + "\n); })()");
      if (!t.ok) {
        t = translate("(async function () { " + code + "\n})()");
      }
      wrapped = t.ok;
    }
    if (!t.ok) {
      addEntry({ level: "error", args: ["SyntaxError: " + t.error] });
      return;
    }
    try {
      result = globalEval(t.code);
    } catch (e) {
      addEntry({ level: "error", args: ["Uncaught", e] });
      return;
    }
    if (wrapped && result && typeof result.then === "function") {
      result.then(function (v) {
        addEntry({ level: "result", args: [v] });
      }, function (e) {
        addEntry({ level: "error", args: ["Uncaught (in promise)", e] });
      });
      return;
    }
    addEntry({ level: "result", args: [result] });
  }

  /* -------------------------------------------------------- autocomplete */

  /* A list under (or over) the line being typed, as Chromium has: names that
     start with what was typed come first, then names that only contain it,
     case ignored. The rest of the first one is filled in and selected, so
     typing on replaces it. Up/Down choose, Tab or Right take one, Enter
     takes one after Up/Down, Escape closes, Ctrl+Space opens it by hand. */

  var NAV_KEYS = { 9: 1, 13: 1, 16: 1, 17: 1, 18: 1, 20: 1, 27: 1, 33: 1, 34: 1,
    35: 1, 36: 1, 37: 1, 38: 1, 39: 1, 40: 1, 45: 1, 91: 1, 92: 1, 93: 1, 144: 1 };

  /* where the caret is in an input or a textarea, IE6 to now */
  function caretOf(box) {
    var len = box.value.length, r, tr, endR, s, e, v;
    if (typeof box.selectionStart === "number") {
      return { start: box.selectionStart, end: box.selectionEnd };
    }
    try {
      r = doc.selection.createRange();
      if (!r || r.parentElement() !== box) {
        return { start: len, end: len };
      }
      v = box.value.replace(/\r\n/g, "\n");
      tr = box.createTextRange();
      tr.moveToBookmark(r.getBookmark());
      endR = box.createTextRange();
      endR.collapse(false);
      if (tr.compareEndPoints("StartToEnd", endR) > -1) {
        return { start: len, end: len };
      }
      s = -tr.moveStart("character", -len);
      s += v.slice(0, s).split("\n").length - 1;
      if (tr.compareEndPoints("EndToEnd", endR) > -1) {
        e = len;
      } else {
        e = -tr.moveEnd("character", -len);
        e += v.slice(0, e).split("\n").length - 1;
      }
      return { start: s, end: e };
    } catch (x) {
      return { start: len, end: len };
    }
  }

  function setCaret(box, s, e) {
    var r;
    try {
      if (box.setSelectionRange) {
        box.setSelectionRange(s, e);
      } else if (box.createTextRange) {
        r = box.createTextRange();
        r.collapse(true);
        r.moveEnd("character", e - crlfBefore(box, e));
        r.moveStart("character", s - crlfBefore(box, s));
        r.select();
      }
    } catch (x) {
    }
  }

  function crlfBefore(box, at) {
    return box.value.slice(0, at).split("\r\n").length - 1;
  }

  function inObj(o, k) {
    try {
      return k in o;
    } catch (e) {
      return false;
    }
  }

  function byName(a, b) {
    var x = a.toLowerCase(), y = b.toLowerCase();
    if (x !== y) {
      return x < y ? -1 : 1;
    }
    return a < b ? -1 : a > b ? 1 : 0;
  }

  /* the names that fit what was typed, case ignored: the same, starting
     with it, then (two letters on) containing it */
  function rank(names, word, limit) {
    var low = word.toLowerCase(), groups = [[], [], [], []], seen = {}, out = [];
    var i, n, l, g;
    limit = limit || 300;
    for (i = 0; i < names.length; i++) {
      n = names[i];
      if (typeof n !== "string" || n === "" || hasOwn.call(seen, "$" + n)) {
        continue;
      }
      seen["$" + n] = 1;
      l = n.toLowerCase();
      if (!low) {
        g = 2;
      } else if (n === word) {
        g = 0;
      } else if (n.indexOf(word) === 0) {
        g = 1;
      } else if (l.indexOf(low) === 0) {
        g = 2;
      } else if (low.length > 1 && l.indexOf(low) > 0) {
        g = 3;
      } else {
        continue;
      }
      groups[g].push(n);
    }
    for (g = 0; g < 4; g++) {
      groups[g].sort(byName);
      for (i = 0; i < groups[g].length && out.length < limit; i++) {
        out.push(groups[g][i]);
      }
    }
    return out;
  }

  /* IE moves the focus to what is clicked unless it says unselectable */
  function noFocus(n) {
    var all = n.getElementsByTagName("*"), i;
    n.setAttribute("unselectable", "on");
    for (i = 0; i < all.length; i++) {
      all[i].setAttribute("unselectable", "on");
    }
  }

  function charWidth() {
    var s;
    if (!charW && panel) {
      s = add(panel, make("span", "", "MMMMMMMMMMMMMMMMMMMM"));
      charW = s.offsetWidth / 20;
      panel.removeChild(s);
    }
    return charW || 7;
  }

  /* opts.source(before, force, all) gives { start, items } for the text
     before the caret; items are { text, label, mark, swatch, whole } */
  function acUpdate(box, opts, force, noGhost) {
    var v, c, before, ctx, word;
    if (ac && ac.box === box) {
      acDropGhost();
    }
    v = box.value;
    c = caretOf(box);
    before = v.substring(0, c.start);
    ctx = opts.source(before, force, v);
    if (!ctx || !ctx.items || !ctx.items.length) {
      acHide();
      return;
    }
    word = before.substring(ctx.start);
    if (!force && ctx.items.length === 1 && !ctx.items[0].whole && ctx.items[0].text === word) {
      acHide(); /* nothing left to complete */
      return;
    }
    ac = { box: box, opts: opts, items: ctx.items, at: ctx.pick || 0, start: ctx.start, end: c.start,
      typed: word, moved: false, ghost: 0, n: 0, chars: 0,
      atEnd: c.start === c.end && c.end === v.length };
    acDraw();
    if (!noGhost && ac.atEnd) {
      acGhost();
    }
  }

  function acDraw() {
    var items = ac.items, n = Math.min(items.length, 300), whole, i, it, row, text, chars = 0;
    if (!acList) {
      acList = add(panel, make("div", "wvdt-ac"));
      on(acList, "mousedown", acClick); /* one handler for every row */
    }
    clear(acList);
    whole = trim(ac.box.value.substring(0, ac.end));
    for (i = 0; i < n; i++) {
      it = items[i];
      text = it.label || it.text;
      row = add(acList, make("div", "wvdt-ac-row"));
      if (it.mark) {
        span(row, "wvdt-ac-mark", it.mark);
      }
      if (it.swatch) {
        swatch(row, it.swatch);
      }
      acLabel(row, text, it.whole ? whole : ac.typed);
      chars = Math.max(chars, text.length + (it.mark || it.swatch ? 2 : 0));
    }
    noFocus(acList);
    ac.n = n;
    ac.chars = chars + 5; /* and the Tab hint */
    acMark();
    acPlace();
  }

  /* the typed part in bold */
  function acLabel(row, text, word) {
    var at = word ? text.toLowerCase().indexOf(word.toLowerCase()) : -1;
    if (at < 0) {
      span(row, "", text);
      return;
    }
    if (at > 0) {
      span(row, "", text.substring(0, at));
    }
    span(row, "wvdt-hit", text.substring(at, at + word.length));
    if (at + word.length < text.length) {
      span(row, "", text.substring(at + word.length));
    }
  }

  function swatch(row, color) {
    var s = span(row, "wvdt-swatch", "");
    try {
      s.style.backgroundColor = color; /* IE8 throws on names it lacks */
    } catch (e) {
    }
  }

  /* a click takes the row it lands on; the box keeps the focus */
  function acClick(e) {
    var n = targetOf(e), i = 0, r;
    acClicking = true;
    setTimeout(function () { acClicking = false; }, 0);
    while (n && n.parentNode !== acList) {
      n = n.parentNode;
    }
    if (!n) {
      return; /* the scroll bar: let it scroll */
    }
    if (ac) {
      for (r = n.previousSibling; r; r = r.previousSibling) {
        i++;
      }
      acAccept(i);
    }
    return stop(e);
  }

  function acMark() {
    var rows = acList.childNodes, i, r;
    if (!acHint) {
      acHint = make("span", "wvdt-ac-hint", "Tab");
      acHint.setAttribute("unselectable", "on");
    }
    for (i = 0; i < rows.length; i++) {
      rows[i].className = i === ac.at ? "wvdt-ac-row wvdt-ac-on" : "wvdt-ac-row";
    }
    r = rows[ac.at];
    if (!r) {
      return;
    }
    r.insertBefore(acHint, r.firstChild);
    if (r.offsetTop < acList.scrollTop) {
      acList.scrollTop = r.offsetTop;
    } else if (r.offsetTop + r.offsetHeight > acList.scrollTop + acList.clientHeight) {
      acList.scrollTop = r.offsetTop + r.offsetHeight - acList.clientHeight;
    }
  }

  /* under the word being typed, or over it when there is more room there */
  function acPlace() {
    var box = ac.box, cw = charWidth(), pr, br, pw, h, top, left, w, below, above, v, col;
    try {
      pr = panel.getBoundingClientRect();
      br = box.getBoundingClientRect();
    } catch (e) {
      return;
    }
    pw = pr.right - pr.left;
    h = Math.min(ac.n, 10) * 18 + 2;
    below = pr.bottom - br.bottom - 4;
    above = br.top - pr.top - 4;
    if (h > below && above > below) {
      h = Math.min(h, above);
      top = br.top - pr.top - h;
    } else {
      h = Math.min(h, Math.max(below, 38));
      top = br.bottom - pr.top;
    }
    v = box.value.substring(0, ac.start);
    col = v.length - v.lastIndexOf("\n") - 1;
    w = Math.max(140, Math.round(ac.chars * cw) + 30 + (ac.n > 10 ? 18 : 0));
    w = Math.max(60, Math.min(w, pw - 8));
    left = br.left - pr.left + 3 + Math.round(col * cw) - (box.scrollLeft || 0);
    left = Math.max(2, Math.min(left, pw - w - 4));
    acList.style.top = Math.round(top - (panel.clientTop || 0)) + "px";
    acList.style.left = Math.round(left) + "px";
    acList.style.width = w + "px";
    acList.style.height = h + "px";
    acList.style.display = "block";
  }

  function acReplace() {
    if (ac && acList && acList.style.display !== "none") {
      acPlace();
    }
  }

  /* the rest of the chosen name, typed in and selected */
  function acGhost() {
    var box = ac.box, it = ac.items[ac.at], base = box.value.substring(0, ac.end), from, rest = "";
    if (it) {
      from = it.whole ? base : ac.typed;
      if (from !== "" && it.text.toLowerCase().indexOf(from.toLowerCase()) === 0) {
        rest = it.text.substring(from.length);
      }
    }
    box.value = base + rest;
    setCaret(box, base.length, base.length + rest.length);
    ac.ghost = rest.length;
  }

  /* take the filled-in rest back out, while it is still the selection */
  function acDropGhost() {
    var box, c;
    if (ac && ac.ghost) {
      box = ac.box;
      c = caretOf(box);
      if (c.start === ac.end && c.end === ac.end + ac.ghost) {
        box.value = box.value.substring(0, ac.end) + box.value.substring(ac.end + ac.ghost);
        setCaret(box, ac.end, ac.end);
      }
      ac.ghost = 0;
    }
  }

  function acMove(d, clamp) {
    var n = ac.n;
    if (!n) {
      return;
    }
    ac.at = clamp ? Math.max(0, Math.min(n - 1, ac.at + d)) : ((ac.at + d) % n + n) % n;
    ac.moved = true;
    acMark();
    if (ac.atEnd) {
      acGhost();
    }
  }

  function acAccept(i) {
    var cur = ac, box = cur.box, it = cur.items[i], v = box.value, c = caretOf(box), text, at;
    if (!it) {
      acHide();
      return;
    }
    text = it.text;
    if (it.whole) {
      box.value = text;
      at = text.length;
    } else {
      box.value = v.substring(0, cur.start) + text + v.substring(Math.max(c.end, cur.end));
      at = cur.start + text.length;
    }
    setCaret(box, at, at);
    acHide();
    if (cur.opts.accepted) {
      cur.opts.accepted(it, box);
    }
  }

  function acHide() {
    if (acList) {
      acList.style.display = "none";
    }
    ac = null;
  }

  function acStrip() {
    acDropGhost();
    acHide();
  }

  /* true when the key was the list's */
  function acKeyDown(e, box, opts) {
    var k = e.keyCode, c;
    if (k === 32 && e.ctrlKey) {
      acUpdate(box, opts, true, true);
      return true;
    }
    if (!ac || ac.box !== box || !acList || acList.style.display === "none") {
      return false;
    }
    if (k === 40 || k === 38) {
      acMove(k === 40 ? 1 : -1, false);
      return true;
    }
    if (k === 34 || k === 33) {
      acMove(k === 34 ? 8 : -8, true);
      return true;
    }
    if (k === 9 || (k === 13 && ac.moved)) {
      acAccept(ac.at);
      return true;
    }
    if (k === 39 || k === 35) {
      c = caretOf(box);
      if ((ac.ghost || ac.moved) && c.end >= box.value.length) {
        acAccept(ac.at);
        return true;
      }
      acHide();
      return false;
    }
    if (k === 37 || k === 36) {
      acStrip();
      return false;
    }
    if (k === 27) {
      acStrip();
      return true;
    }
    return false;
  }

  function acKeyUp(e, box, opts) {
    var k = e.keyCode;
    if (hasOwn.call(NAV_KEYS, k) || (k >= 112 && k <= 123) || e.ctrlKey || e.altKey || e.metaKey) {
      return;
    }
    acUpdate(box, opts, false, k === 8 || k === 46);
  }

  /* ---------------------------------------------- names for the console */

  var JS_WORDS = ("async await break case catch class const continue debugger default " +
    "delete do else extends false finally for function if in instanceof let new null of " +
    "return static super switch this throw true try typeof var void while with yield").split(" ");

  /* globals a for-in over window does not list */
  var JS_GLOBALS = ("Array ArrayBuffer Boolean DataView Date Error EvalError Float32Array " +
    "Float64Array Function Infinity Int16Array Int32Array Int8Array Intl JSON Map Math NaN " +
    "Number Object Promise Proxy RangeError ReferenceError Reflect RegExp Set String Symbol " +
    "SyntaxError TypeError URIError Uint16Array Uint32Array Uint8Array Uint8ClampedArray " +
    "WeakMap WeakSet ActiveXObject XMLHttpRequest XDomainRequest alert atob blur btoa " +
    "clearInterval clearTimeout close confirm console decodeURI decodeURIComponent document " +
    "encodeURI encodeURIComponent escape eval event external fetch focus frames history " +
    "innerHeight innerWidth isFinite isNaN localStorage location navigator open opener parent " +
    "parseFloat parseInt print prompt requestAnimationFrame screen scroll scrollBy scrollTo " +
    "self sessionStorage setInterval setTimeout status top undefined unescape window $0").split(" ");

  /* members the old engines do not enumerate; each is checked with `in` */
  var JS_MEMBERS = ("constructor hasOwnProperty isPrototypeOf propertyIsEnumerable " +
    "toLocaleString toString valueOf length name prototype call apply bind " +
    "concat join pop push reverse shift slice sort splice unshift indexOf lastIndexOf every " +
    "some forEach map filter reduce reduceRight find findIndex findLast findLastIndex includes " +
    "fill keys values entries flat flatMap copyWithin at charAt charCodeAt codePointAt endsWith " +
    "localeCompare match matchAll normalize padEnd padStart repeat replace replaceAll search " +
    "split startsWith substr substring toLowerCase toUpperCase toLocaleLowerCase " +
    "toLocaleUpperCase trim trimStart trimEnd trimLeft trimRight toExponential toFixed " +
    "toPrecision getDate getDay getFullYear getHours getMilliseconds getMinutes getMonth " +
    "getSeconds getTime getTimezoneOffset getUTCDate getUTCDay getUTCFullYear getUTCHours " +
    "getUTCMilliseconds getUTCMinutes getUTCMonth getUTCSeconds getYear setDate setFullYear " +
    "setHours setMilliseconds setMinutes setMonth setSeconds setTime setUTCDate " +
    "setUTCFullYear setUTCHours setUTCMilliseconds setUTCMinutes setUTCMonth setUTCSeconds " +
    "toDateString toISOString toJSON toLocaleDateString toLocaleTimeString toTimeString " +
    "toUTCString exec test source global ignoreCase multiline lastIndex flags message stack " +
    "number description E LN10 LN2 LOG10E LOG2E PI SQRT1_2 SQRT2 abs acos acosh asin asinh " +
    "atan atan2 atanh cbrt ceil cos cosh exp expm1 floor fround hypot imul log log10 log1p " +
    "log2 max min pow random round sign sin sinh sqrt tan tanh trunc parse stringify then " +
    "catch finally resolve reject all race allSettled any get set has add delete clear size " +
    "assign create defineProperty defineProperties freeze fromEntries " +
    "getOwnPropertyDescriptor getOwnPropertyNames getPrototypeOf is isExtensible isFrozen " +
    "isSealed preventExtensions seal setPrototypeOf isArray from of fromCharCode " +
    "fromCodePoint raw EPSILON MAX_SAFE_INTEGER MAX_VALUE MIN_SAFE_INTEGER MIN_VALUE " +
    "NEGATIVE_INFINITY POSITIVE_INFINITY isInteger isSafeInteger iterator asyncIterator " +
    "now UTC info warn error debug dir table group groupCollapsed groupEnd time timeEnd " +
    "count assert trace").split(" ");

  var MEMBER_AT_END = /([A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*|\s*\[\s*(?:\d+|"[^"\\]*"|'[^'\\]*')\s*\])*)\s*\.\s*([\w$]*)$/;
  var WORD_AT_END = /[A-Za-z_$][\w$]*$/;
  var WHOLE_PATH = /^\s*([A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*|\s*\[\s*(?:\d+|"[^"\\]*"|'[^'\\]*')\s*\])*)\s*$/;
  var nativeNames = isNative(Object.getOwnPropertyNames) && isNative(Object.getPrototypeOf);

  function isNative(f) {
    return typeof f === "function" && /\[native code\]/.test(String(f));
  }

  function filterNames(list) {
    var out = [], i, k;
    for (i = 0; i < list.length; i++) {
      k = list[i];
      if (typeof k === "string" && /^[A-Za-z_$][\w$]*$/.test(k) && !/^__wvdt|\$wv/.test(k)) {
        out.push(k);
      }
    }
    return out;
  }

  function hasGlobal(name) {
    if (inObj(G, name)) {
      return true;
    }
    try {
      return typeof G[name] !== "undefined";
    } catch (e) {
      return false;
    }
  }

  function globalNames() {
    var out = [], k, i;
    try {
      for (k in G) {
        out.push(k);
      }
    } catch (e) {
    }
    for (i = 0; i < JS_GLOBALS.length; i++) {
      if (hasGlobal(JS_GLOBALS[i])) {
        out.push(JS_GLOBALS[i]);
      }
    }
    return filterNames(out);
  }

  /* every member name of a value, the prototypes' too */
  function members(v) {
    var out = [], o, p, k, i, names, guard;
    if (v === null || v === undefined) {
      return out;
    }
    try {
      o = Object(v);
    } catch (e) {
      return out;
    }
    if (nativeNames) {
      for (p = o, guard = 0; p && guard < 40; guard++) {
        try {
          names = Object.getOwnPropertyNames(p);
          for (i = 0; i < names.length; i++) {
            out.push(names[i]);
          }
          p = Object.getPrototypeOf(p);
        } catch (e2) {
          p = null;
        }
      }
    }
    try {
      for (k in o) {
        out.push(k);
      }
    } catch (e3) {
    }
    for (i = 0; i < JS_MEMBERS.length; i++) {
      if (inObj(o, JS_MEMBERS[i])) {
        out.push(JS_MEMBERS[i]);
      }
    }
    return filterNames(out);
  }

  /* "document.body" or "a[0].b": the value, read step by step from window
     without running anything; null when a step is missing */
  function resolvePath(path) {
    var m = /^\s*([A-Za-z_$][\w$]*)/.exec(path), v, rest, key;
    if (!m) {
      return null;
    }
    if (m[1] === "this") {
      v = G;
    } else {
      if (!hasGlobal(m[1])) {
        return null;
      }
      try {
        v = G[m[1]];
      } catch (e) {
        return null;
      }
    }
    rest = path.substring(m[0].length);
    while (/\S/.test(rest)) {
      m = /^\s*\.\s*([A-Za-z_$][\w$]*)/.exec(rest) ||
        /^\s*\[\s*(\d+|"[^"\\]*"|'[^'\\]*')\s*\]/.exec(rest);
      if (!m || v === null || v === undefined) {
        return null;
      }
      key = m[1];
      if (/^["']/.test(key)) {
        key = key.substring(1, key.length - 1);
      }
      try {
        v = v[key];
      } catch (e2) {
        return null;
      }
      rest = rest.substring(m[0].length);
    }
    return { value: v };
  }

  /* inside a string, a template or a comment: no list there */
  function insideLiteral(s) {
    var i = 0, ch, q = "";
    while (i < s.length) {
      ch = s.charAt(i);
      if (q) {
        if (ch === "\\") {
          i += 2;
          continue;
        }
        if (ch === q || (q !== "`" && ch === "\n")) {
          q = "";
        }
      } else if (ch === "\"" || ch === "'" || ch === "`") {
        q = ch;
      } else if (ch === "/" && s.charAt(i + 1) === "/") {
        i = s.indexOf("\n", i);
        if (i < 0) {
          return true;
        }
      } else if (ch === "/" && s.charAt(i + 1) === "*") {
        i = s.indexOf("*/", i + 2);
        if (i < 0) {
          return true;
        }
        i++;
      }
      i++;
    }
    return q !== "";
  }

  /* earlier commands that start with the whole line, newest first */
  function historyItems(all) {
    var out = [], seen = {}, low = trim(all).toLowerCase(), i, t, label;
    if (!low) {
      return out;
    }
    for (i = typed.length - 1; i >= 0 && out.length < 8; i--) {
      t = typed[i];
      if (t !== all && t.toLowerCase().indexOf(low) === 0 && !hasOwn.call(seen, "$" + t)) {
        seen["$" + t] = 1;
        label = t.replace(/\s*\n\s*/g, " ");
        out.push({ text: t, whole: true, mark: ">",
          label: label.length > 90 ? label.substring(0, 90) + "..." : label });
      }
    }
    return out;
  }

  function jsSource(before, force, all) {
    var tail, m, base, word, prev, names = [], items = [], i;
    if (insideLiteral(before)) {
      return null;
    }
    tail = before.length > 400 ? before.substring(before.length - 400) : before;
    m = MEMBER_AT_END.exec(tail);
    if (m) { /* document.bo -> the members of document */
      prev = tail.charAt(m.index - 1);
      word = m[2];
      if (/[\w$.\])]/.test(prev) || /^\d/.test(word)) {
        return null;
      }
      base = resolvePath(m[1]);
      if (!base || base.value === null || base.value === undefined) {
        return null;
      }
      names = rank(members(base.value), word);
    } else { /* docu -> the globals and the keywords */
      m = WORD_AT_END.exec(tail);
      word = m ? m[0] : "";
      prev = tail.charAt(tail.length - word.length - 1);
      if (/[\w$.]/.test(prev)) {
        return null;
      }
      if (word || force) {
        names = rank(globalNames().concat(JS_WORDS), word);
      }
    }
    for (i = 0; i < names.length; i++) {
      items.push({ text: names[i] });
    }
    if (before === all) {
      items = items.concat(historyItems(all));
    }
    return items.length ? { start: before.length - word.length, items: items } : null;
  }

  /* ------------------------------------------------- names for the styles */

  var CSS_NAMES = ("align-content align-items align-self animation animation-delay " +
    "animation-direction animation-duration animation-fill-mode animation-iteration-count " +
    "animation-name animation-play-state animation-timing-function backface-visibility " +
    "background background-attachment background-clip background-color background-image " +
    "background-origin background-position background-position-x background-position-y " +
    "background-repeat background-size behavior border border-bottom border-bottom-color " +
    "border-bottom-left-radius border-bottom-right-radius border-bottom-style " +
    "border-bottom-width border-collapse border-color border-image border-left " +
    "border-left-color border-left-style border-left-width border-radius border-right " +
    "border-right-color border-right-style border-right-width border-spacing border-style " +
    "border-top border-top-color border-top-left-radius border-top-right-radius " +
    "border-top-style border-top-width border-width bottom box-shadow box-sizing " +
    "caption-side clear clip color column-count column-gap columns content " +
    "counter-increment counter-reset cursor direction display empty-cells filter flex " +
    "flex-basis flex-direction flex-flow flex-grow flex-shrink flex-wrap float font " +
    "font-family font-size font-style font-variant font-weight height ime-mode " +
    "justify-content left letter-spacing line-height list-style list-style-image " +
    "list-style-position list-style-type margin margin-bottom margin-left margin-right " +
    "margin-top max-height max-width min-height min-width opacity order outline " +
    "outline-color outline-offset outline-style outline-width overflow overflow-x " +
    "overflow-y padding padding-bottom padding-left padding-right padding-top " +
    "page-break-after page-break-before page-break-inside perspective pointer-events " +
    "position quotes resize right scrollbar-3dlight-color scrollbar-arrow-color " +
    "scrollbar-base-color scrollbar-darkshadow-color scrollbar-face-color " +
    "scrollbar-highlight-color scrollbar-shadow-color scrollbar-track-color table-layout " +
    "text-align text-align-last text-decoration text-indent text-justify text-overflow " +
    "text-shadow text-transform top transform transform-origin transition transition-delay " +
    "transition-duration transition-property transition-timing-function unicode-bidi " +
    "vertical-align visibility white-space width word-break word-spacing word-wrap " +
    "writing-mode z-index zoom").split(" ");

  var COLORS = ("transparent currentcolor aliceblue antiquewhite aqua aquamarine azure beige " +
    "bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse " +
    "chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod " +
    "darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid " +
    "darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise " +
    "darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite " +
    "forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey " +
    "honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen " +
    "lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen " +
    "lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon " +
    "mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue " +
    "mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose " +
    "moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid " +
    "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink " +
    "plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon " +
    "sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow " +
    "springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke " +
    "yellow yellowgreen").split(" ");

  var COLOR_SET = {};

  (function () {
    var i;
    for (i = 0; i < COLORS.length; i++) {
      COLOR_SET["$" + COLORS[i]] = 1;
    }
  }());

  /* keyword values; several properties share a list (see keywordsFor) */
  var CSS_VALUES = {
    "display": "none block inline inline-block list-item flex inline-flex grid inline-grid " +
      "table inline-table table-row table-cell table-caption table-column " +
      "table-column-group table-header-group table-footer-group table-row-group run-in contents",
    "position": "static relative absolute fixed sticky",
    "float": "left right none",
    "clear": "none left right both",
    "visibility": "visible hidden collapse",
    "overflow": "visible hidden scroll auto",
    "text-align": "left right center justify start end",
    "text-align-last": "auto left right center justify",
    "vertical-align": "baseline sub super top text-top middle bottom text-bottom",
    "font-weight": "normal bold bolder lighter 100 200 300 400 500 600 700 800 900",
    "font-style": "normal italic oblique",
    "font-variant": "normal small-caps",
    "font-size": "xx-small x-small small medium large x-large xx-large smaller larger",
    "font": "caption icon menu message-box small-caption status-bar normal bold italic " +
      "small medium large",
    "font-family": ["Arial", "\"Segoe UI\"", "Tahoma", "Verdana", "Calibri", "\"Trebuchet MS\"",
      "Georgia", "\"Times New Roman\"", "\"Courier New\"", "Consolas", "\"Lucida Console\"",
      "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui"],
    "text-decoration": "none underline overline line-through",
    "text-transform": "none capitalize uppercase lowercase",
    "white-space": "normal nowrap pre pre-wrap pre-line",
    "word-wrap": "normal break-word",
    "word-break": "normal break-all keep-all",
    "text-overflow": "clip ellipsis",
    "cursor": "auto default pointer hand crosshair move text wait help progress not-allowed " +
      "no-drop copy grab grabbing zoom-in zoom-out n-resize s-resize e-resize w-resize " +
      "ne-resize nw-resize se-resize sw-resize col-resize row-resize all-scroll",
    "border-style": "none hidden dotted dashed solid double groove ridge inset outset",
    "border-width": "thin medium thick",
    "border": "none solid dashed dotted double groove ridge inset outset hidden thin medium thick",
    "list-style-type": "none disc circle square decimal decimal-leading-zero lower-roman " +
      "upper-roman lower-alpha upper-alpha lower-latin upper-latin lower-greek",
    "list-style-position": "inside outside",
    "list-style": "none disc circle square decimal inside outside",
    "background": "none repeat repeat-x repeat-y no-repeat scroll fixed left center right top bottom",
    "background-image": "none",
    "background-repeat": "repeat repeat-x repeat-y no-repeat space round",
    "background-attachment": "scroll fixed local",
    "background-position": "left center right top bottom",
    "background-size": "auto cover contain",
    "box": "border-box padding-box content-box",
    "box-sizing": "content-box border-box",
    "table-layout": "auto fixed",
    "border-collapse": "collapse separate",
    "empty-cells": "show hide",
    "caption-side": "top bottom",
    "direction": "ltr rtl",
    "unicode-bidi": "normal embed bidi-override",
    "pointer-events": "auto none",
    "resize": "none both horizontal vertical",
    "flex-direction": "row row-reverse column column-reverse",
    "flex-wrap": "nowrap wrap wrap-reverse",
    "justify-content": "flex-start flex-end center space-between space-around space-evenly",
    "align-items": "flex-start flex-end center baseline stretch",
    "align-self": "auto flex-start flex-end center baseline stretch",
    "align-content": "flex-start flex-end center space-between space-around stretch",
    "page-break": "auto always avoid left right",
    "writing-mode": "horizontal-tb vertical-rl vertical-lr lr-tb rl-tb tb-rl bt-rl",
    "ime-mode": "auto active inactive disabled",
    "zoom": "normal 1",
    "auto": "auto",
    "max": "none",
    "timing": "ease linear ease-in ease-out ease-in-out step-start step-end",
    "content": "none normal open-quote close-quote no-open-quote no-close-quote",
    "transform": "none",
    "box-shadow": "none inset",
    "text-shadow": "none",
    "filter": "none",
    "z-index": "auto",
    "line-height": "normal",
    "letter-spacing": "normal",
    "word-spacing": "normal",
    "transition-property": "all none",
    "animation-direction": "normal reverse alternate alternate-reverse",
    "animation-fill-mode": "none forwards backwards both",
    "animation-play-state": "running paused",
    "animation-iteration-count": "infinite",
    "backface-visibility": "visible hidden"
  };

  function camel(name) {
    return name.replace(/^-ms-/, "ms-").replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); });
  }

  /* styleFloat -> float, msTransform -> -ms-transform */
  function cssName(k) {
    var h = hyphen(k === "cssFloat" || k === "styleFloat" ? "float" : k);
    return /^(webkit|moz|ms|o)-/.test(h) ? "-" + h : h;
  }

  /* the property names this engine knows: the list above, cut to what its
     style object has, and whatever else the style object lists */
  function cssNames() {
    var st = null, k, base = CSS_NAMES, out = [], seen = {}, found = 0, i;
    if (cssNameCache) {
      return cssNameCache;
    }
    try {
      st = doc.documentElement.style;
      for (k in st) {
        try {
          if (k !== "cssText" && /^[A-Za-z]+$/.test(k) && typeof st[k] === "string") {
            out.push(cssName(k));
          }
        } catch (e) {
        }
      }
    } catch (e2) {
    }
    for (i = 0; i < base.length; i++) {
      if (styleHas(st, base[i])) {
        found++;
      }
    }
    for (i = 0; i < base.length; i++) {
      if (found < 30 || styleHas(st, base[i])) {
        out.push(base[i]);
      }
    }
    cssNameCache = [];
    for (i = 0; i < out.length; i++) {
      if (!hasOwn.call(seen, "$" + out[i])) {
        seen["$" + out[i]] = 1;
        cssNameCache.push(out[i]);
      }
    }
    cssNameCache.sort(byName);
    return cssNameCache;
  }

  function styleHas(st, name) {
    return name === "float" || (st !== null && (inObj(st, camel(name)) || inObj(st, name)));
  }

  function keywordsFor(prop) {
    var key = prop, v;
    if (/^(border(-(top|right|bottom|left))?|outline)-style$/.test(prop)) {
      key = "border-style";
    } else if (/^(border(-(top|right|bottom|left))?|outline)-width$/.test(prop)) {
      key = "border-width";
    } else if (/^(border(-(top|right|bottom|left))?|outline)$/.test(prop)) {
      key = "border";
    } else if (/^overflow-[xy]$/.test(prop)) {
      key = "overflow";
    } else if (/^page-break-/.test(prop)) {
      key = "page-break";
    } else if (/^(width|height|min-width|min-height|top|right|bottom|left|margin(-[a-z]+)?)$/.test(prop)) {
      key = "auto";
    } else if (/^max-(width|height)$/.test(prop)) {
      key = "max";
    } else if (/timing-function$/.test(prop)) {
      key = "timing";
    } else if (/^background-(clip|origin)$/.test(prop)) {
      key = "box";
    }
    v = hasOwn.call(CSS_VALUES, key) ? CSS_VALUES[key] : "";
    return typeof v === "string" ? (v ? v.split(" ") : []) : v.slice(0);
  }

  function valuesFor(prop) {
    var out = keywordsFor(prop);
    if (/color$/.test(prop) || /^(background|border(-(top|right|bottom|left))?|outline|column-rule|text-decoration|text-shadow|box-shadow)$/.test(prop)) {
      out = out.concat(COLORS);
    }
    if (out.length || indexOf(cssNames(), prop) >= 0) {
      out.push("inherit");
    }
    return out;
  }

  /* the first of these that fits is chosen, so "bac" picks background and
     not backdrop-filter, as Chromium does */
  var CSS_POPULAR = ("width height color display background margin padding position " +
    "font-size border top left right bottom float text-align font-weight overflow z-index " +
    "font-family line-height opacity cursor background-color vertical-align clear content " +
    "box-sizing white-space transform transition flex visibility max-width min-height " +
    "text-decoration border-radius box-shadow list-style outline").split(" ");

  function popular(names) {
    var best = -1, at = 0, i, p;
    for (i = 0; i < names.length; i++) {
      p = indexOf(CSS_POPULAR, names[i]);
      if (p >= 0 && (best < 0 || p < best)) {
        best = p;
        at = i;
      }
    }
    return at;
  }

  function cssNameSource(before, force) {
    var word = before.replace(/^\s+/, ""), names, items = [], i, j, vals, low, pick;
    if ((!word && !force) || /[^\w\-]/.test(word)) {
      return null;
    }
    names = rank(cssNames(), word);
    for (i = 0; i < names.length; i++) {
      items.push({ text: names[i] });
    }
    low = word.toLowerCase();
    pick = [];
    for (i = 0; i < names.length && (!low || names[i].indexOf(low) === 0); i++) {
      pick.push(names[i]);
    }
    if (word.length > 1) { /* then "display: none" pairs, as Chromium lists */
      for (i = 0; i < names.length && items.length < 400; i++) {
        if (names[i].indexOf(low) === 0) {
          vals = keywordsFor(names[i]);
          for (j = 0; j < vals.length; j++) {
            items.push({ text: names[i] + ": " + vals[j], pair: true, name: names[i], value: vals[j] });
          }
        }
      }
    }
    return { start: before.length - word.length, items: items, pick: popular(pick) };
  }

  /* for values the shortest that starts with what was typed: "re" -> red,
     "no" -> none, "bl" -> blue */
  function shortest(names, word) {
    var low = word.toLowerCase(), at = 0, i;
    if (!low) {
      return 0;
    }
    for (i = 0; i < names.length && names[i].toLowerCase().indexOf(low) === 0; i++) {
      if (names[i].length < names[at].length) {
        at = i;
      }
    }
    return at;
  }

  function cssValueSource(prop) {
    return function (before, force) {
      var m = /[^\s,(]*$/.exec(before), word = m ? m[0] : "", names, items = [], i;
      if (!word && !force) {
        return null;
      }
      names = rank(valuesFor(prop), word);
      for (i = 0; i < names.length; i++) {
        items.push({ text: names[i],
          swatch: hasOwn.call(COLOR_SET, "$" + names[i].toLowerCase()) ? names[i] : "" });
      }
      return { start: before.length - word.length, items: items, pick: shortest(names, word) };
    };
  }

  /* "name: value" in one box: names before the colon, values after it */
  function cssDeclSource(before, force) {
    var at = before.indexOf(":"), ctx;
    if (at < 0) {
      return cssNameSource(before, force);
    }
    ctx = cssValueSource(trim(before.substring(0, at)).toLowerCase())(before.substring(at + 1), force);
    if (ctx) {
      ctx.start += at + 1;
    }
    return ctx;
  }

  /* -------------------------------------------------------------- picker */

  function rectOf(n) {
    var r = n.getBoundingClientRect(), x = r.left, y = r.top;
    if (quirks) {
      x += scrollLeft();
      y += scrollTop();
    }
    return { x: x, y: y, w: r.right - r.left, h: r.bottom - r.top };
  }

  function showHighlight(n) {
    var r;
    if (!n || !n.getBoundingClientRect || isOurs(n)) {
      highlight.style.display = "none";
      return;
    }
    try {
      r = rectOf(n);
    } catch (e) {
      return;
    }
    highlight.style.left = r.x + "px";
    highlight.style.top = r.y + "px";
    highlight.style.width = Math.max(0, r.w - 2) + "px";
    highlight.style.height = Math.max(0, r.h - 2) + "px";
    highlight.style.display = "block";
    highlight.title = describe(n) + "  " + Math.round(r.w) + " x " + Math.round(r.h);
  }

  function startPicking() {
    picking = true;
    pickButton.className = "wvdt-btn wvdt-picking";
    if (quirks) {
      glass.style.top = "0px";
      glass.style.height = Math.max(doc.body.scrollHeight, viewHeight()) + "px";
    }
    glass.style.display = "block";
  }

  function stopPicking() {
    if (!picking) {
      return;
    }
    picking = false;
    pickButton.className = "wvdt-btn";
    glass.style.display = "none";
    highlight.style.display = "none";
  }

  function elementAt(x, y) {
    var n;
    glass.style.display = "none";
    n = doc.elementFromPoint(x, y);
    glass.style.display = "block";
    return (n && !isOurs(n)) ? n : null;
  }

  function onPickMove(e) {
    pickTarget = elementAt(e.clientX, e.clientY);
    showHighlight(pickTarget);
  }

  function onPickDown(e) {
    var n = elementAt(e.clientX, e.clientY) || pickTarget;
    stopPicking();
    if (n) {
      select(n);
      show("elements");
    }
    return stop(e);
  }

  /* ---------------------------------------------------------------- tree */

  function indexOf(list, v) {
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i] === v) {
        return i;
      }
    }
    return -1;
  }

  var VOID_TAGS = " area base basefont bgsound br col embed frame hr img input isindex keygen " +
    "link meta param source track wbr ";

  function isVoid(n) {
    return VOID_TAGS.indexOf(" " + n.nodeName.toLowerCase() + " ") >= 0;
  }

  /* the children the tree shows: elements, comments, text that is not
     only spaces */
  function shownKids(n) {
    var out = [], c;
    for (c = n.firstChild; c; c = c.nextSibling) {
      if ((c.nodeType === 1 && !isOurs(c)) || c.nodeType === 8 ||
          (c.nodeType === 3 && trim(c.nodeValue) !== "")) {
        out.push(c);
      }
    }
    return out;
  }

  /* <b>short text</b> stays on one line, as in Chromium */
  function inlineText(n, kids) {
    var t;
    if (kids.length === 1 && kids[0].nodeType === 3) {
      t = trim(kids[0].nodeValue);
      return t.length <= 80 ? t : null;
    }
    if (!kids.length && n.nodeName === "SCRIPT" && n.text) { /* IE8 keeps no text node */
      t = trim(n.text);
      return t.length <= 80 ? t : t.substring(0, 80) + "...";
    }
    return null;
  }

  /* every attribute the element has; IE6/7 list all known ones, so only
     the specified */
  function attrList(n) {
    var out = [], seen = {}, list = n.attributes, i, a, name, v;
    if (!list) {
      return out;
    }
    for (i = 0; i < list.length; i++) {
      try {
        a = list[i];
        if (!a || a.specified === false) {
          continue;
        }
        name = String(a.nodeName || a.name).toLowerCase();
        if (name === "class" || name === "classname") {
          name = "class";
          v = n.className;
        } else if (name === "style") {
          v = serialize(parseDecls(n.style.cssText));
        } else {
          v = a.nodeValue;
        }
        if (!hasOwn.call(seen, "$" + name)) {
          seen["$" + name] = 1;
          out.push([name, (v === null || v === undefined) ? "" : String(v)]);
        }
      } catch (e) {
      }
    }
    return out;
  }

  function openTag(row, n) {
    var attrs = attrList(n), i, v;
    span(row, "wvdt-tag", "<" + n.nodeName.toLowerCase());
    for (i = 0; i < attrs.length; i++) {
      span(row, "wvdt-attr", " " + attrs[i][0]);
      v = attrs[i][1];
      if (v !== "") {
        span(row, "wvdt-tag", "=");
        span(row, "wvdt-val", "\"" + (v.length > 60 ? v.substring(0, 60) + "..." : v) + "\"");
      }
    }
    span(row, "wvdt-tag", ">");
  }

  function closeTag(row, n) {
    span(row, "wvdt-tag", "</" + n.nodeName.toLowerCase() + ">");
  }

  function select(n) {
    var p;
    if (!n || n.nodeType !== 1) {
      return;
    }
    selected = n;
    G.$0 = n;
    for (p = n.parentNode; p && p.nodeType === 1; p = p.parentNode) {
      if (indexOf(opened, p) < 0) {
        opened.push(p);
      }
    }
    if (tab === "elements" && shown) {
      renderTree();
      renderStyles();
    }
  }

  function renderTree() {
    var sel;
    clear(tree);
    tree.selectedRow = null;
    if (opened.length === 0) {
      opened.push(doc.documentElement);
      if (doc.body) {
        opened.push(doc.body);
      }
    }
    if (doc.doctype && doc.doctype.name) {
      add(tree, make("div", "wvdt-node wvdt-dim", "<!DOCTYPE " + doc.doctype.name + ">"));
    }
    addNode(doc.documentElement, 0);
    sel = tree.selectedRow;
    if (sel) {
      tree.scrollTop = Math.max(0, sel.offsetTop - tree.clientHeight / 2);
    }
  }

  /* <tag> with its children and </tag> under them when open;
     <tag>...</tag> on one line when closed, empty, or short text */
  function addNode(n, depth) {
    var row = add(tree, make("div", "wvdt-node")), kids, text, folds, isOpen, tog, i, end;
    row.style.paddingLeft = (4 + depth * 14) + "px";
    kids = shownKids(n);
    text = inlineText(n, kids);
    folds = kids.length > 0 && text === null;
    isOpen = folds && indexOf(opened, n) >= 0;
    tog = span(row, "wvdt-tog", folds ? (isOpen ? "\u25BE" : "\u25B8") : " ");
    openTag(row, n);
    if (text !== null) {
      span(row, "wvdt-text", text);
      closeTag(row, n);
    } else if (!kids.length) {
      if (!isVoid(n)) {
        closeTag(row, n);
      }
    } else if (!isOpen) {
      span(row, "wvdt-dim", "\u2026");
      closeTag(row, n);
    }
    nodeEvents(row, n, true);
    if (folds) {
      on(tog, "click", function (e) {
        var at = indexOf(opened, n);
        if (at >= 0) {
          opened.splice(at, 1);
        } else {
          opened.push(n);
        }
        renderTree();
        return stop(e);
      });
    }
    if (!isOpen) {
      return;
    }
    for (i = 0; i < kids.length; i++) {
      if (kids[i].nodeType === 1) {
        addNode(kids[i], depth + 1);
      } else {
        addLeaf(kids[i], depth + 1);
      }
    }
    end = add(tree, make("div", "wvdt-node"));
    end.style.paddingLeft = (18 + depth * 14) + "px";
    closeTag(end, n);
    nodeEvents(end, n, false);
  }

  /* a text or a comment */
  function addLeaf(c, depth) {
    var t = trim(c.nodeValue || ""), row;
    if (t.length > 80) {
      t = t.substring(0, 80) + "...";
    }
    row = add(tree, c.nodeType === 8 ? make("div", "wvdt-node wvdt-comment", "<!-- " + t + " -->") :
      make("div", "wvdt-node wvdt-text", t));
    row.style.paddingLeft = (18 + depth * 14) + "px";
  }

  /* both the opening and the closing row pick the element */
  function nodeEvents(row, n, first) {
    if (n === selected) {
      row.className = "wvdt-node wvdt-sel";
      if (first) {
        tree.selectedRow = row;
      }
    }
    on(row, "click", function () {
      select(n);
      renderTree();
      renderStyles();
    });
    on(row, "mouseover", function () { showHighlight(n); });
    on(row, "mouseout", function () { highlight.style.display = "none"; });
  }

  /* -------------------------------------------------------------- styles */

  /* "a: b; c: url(x;y)" -> [{name, value, on}] */
  function parseDecls(text) {
    var out = [], part = "", i, ch, depth = 0, quote = "";
    text = String(text || "");
    for (i = 0; i <= text.length; i++) {
      ch = i < text.length ? text.charAt(i) : ";";
      if (quote) {
        if (ch === quote) {
          quote = "";
        }
      } else if (ch === "\"" || ch === "'") {
        quote = ch;
      } else if (ch === "(") {
        depth++;
      } else if (ch === ")") {
        depth--;
      } else if (ch === ";" && depth <= 0) {
        pushDecl(out, part);
        part = "";
        continue;
      }
      part += ch;
    }
    return out;
  }

  function pushDecl(out, part) {
    var at = part.indexOf(":");
    if (at <= 0) {
      return;
    }
    var name = trim(part.substring(0, at)).toLowerCase();
    var value = trim(part.substring(at + 1));
    if (name && value) {
      out.push({ name: name, value: value, on: true });
    }
  }

  function serialize(decls) {
    var out = [], i;
    for (i = 0; i < decls.length; i++) {
      if (decls[i].on && decls[i].name && decls[i].value) {
        out.push(decls[i].name + ": " + decls[i].value);
      }
    }
    return out.join("; ");
  }

  function matchesSelector(n, sel) {
    var f = n.matches || n.msMatchesSelector || n.webkitMatchesSelector, all, i;
    try {
      if (f) {
        return f.call(n, sel);
      }
      all = doc.querySelectorAll(sel);
      for (i = 0; i < all.length; i++) {
        if (all[i] === n) {
          return true;
        }
      }
    } catch (e) {
    }
    return false;
  }

  function mediaOn(media) {
    var text = media && (media.mediaText !== undefined ? media.mediaText : String(media));
    if (!text || !G.matchMedia) {
      return true;
    }
    try {
      return G.matchMedia(text).matches;
    } catch (e) {
      return true;
    }
  }

  function walkRules(list, sheet, n, out) {
    var j, r;
    for (j = 0; j < list.length; j++) {
      r = list[j];
      if (r.selectorText && r.style) {
        if (matchesSelector(n, r.selectorText)) {
          out.push({ rule: r, sheet: sheet });
        }
      } else if (r.cssRules && mediaOn(r.media)) {
        walkRules(r.cssRules, sheet, n, out);
      }
    }
  }

  function matchingRules(n) {
    var out = [], sheets = doc.styleSheets, i, list, s;
    for (i = 0; i < sheets.length; i++) {
      s = sheets[i];
      if (s.ownerNode && isOurs(s.ownerNode)) {
        continue;
      }
      try {
        list = s.cssRules || s.rules;
      } catch (e) {
        continue; /* another origin's sheet */
      }
      if (list && mediaOn(s.media)) {
        walkRules(list, s, n, out);
      }
    }
    out.reverse(); /* the one that wins first */
    return out;
  }

  /* a section of editable declarations; apply(text) writes them back */
  function declSection(title, from, decls, apply) {
    var sec = add(styles, make("div", "wvdt-sec")), head, i;
    head = add(sec, make("div"));
    if (from) {
      span(head, "wvdt-from", from);
    }
    span(head, "wvdt-sel-name", title);
    span(head, "", " {");
    var list = add(sec, make("div"));
    function redraw() {
      clear(list);
      for (i = 0; i < decls.length; i++) {
        declRow(list, decls, decls[i], commit, redraw);
      }
      var addLine = add(list, make("div", "wvdt-add", "+ add a declaration"));
      on(addLine, "click", function () {
        var box = make("input");
        box.value = "";
        box.style.width = "80%";
        list.replaceChild(box, addLine);
        edit(box, function (text) {
          if (text !== null) {
            var before = decls.length;
            pushDecl(decls, text);
            if (decls.length > before) {
              commit();
            }
          }
          redraw();
        }, {
          source: cssDeclSource,
          /* a name taken: on to its value, in the same box */
          accepted: function (item, b, ctl) {
            if (!item.pair && b.value.indexOf(":") < 0) {
              b.value = trim(b.value) + ": ";
              setCaret(b, b.value.length, b.value.length);
              ctl.again();
            }
          },
          enter: function (b, ctl) {
            if (trim(b.value) !== "" && b.value.indexOf(":") < 0) {
              ctl.accept({ text: trim(b.value) });
              return false;
            }
            return true;
          }
        });
      });
    }
    function commit() {
      try {
        apply(serialize(decls));
      } catch (e) {
        addEntry({ level: "warn", args: ["Style not applied: " + (e.message || e)] });
      }
    }
    redraw();
    add(sec, make("div", "", "}"));
  }

  function declRow(list, decls, d, commit, redraw) {
    var row = add(list, make("div", "wvdt-decl" + (d.on ? "" : " wvdt-off")));
    var chk = span(row, "wvdt-chk", d.on ? "\u2611" : "\u2610");
    var name = span(row, "wvdt-pname", d.name);
    span(row, "", ": ");
    var value = span(row, "wvdt-pval", d.value);
    span(row, "", ";");
    function drop() {
      decls.splice(indexOf(decls, d), 1);
    }
    function setName(text) {
      d.name = trim(text).toLowerCase();
      if (!d.name) {
        drop();
      }
      return d.name !== "";
    }
    /* the name is set: Tab, ":", Enter or a name from the list go on to
       the value, as in Chromium */
    function nameDone(text) {
      if (setName(text)) {
        commit();
        redraw();
        d.edit(true);
      } else {
        commit();
        renderStyles();
      }
    }
    function editValue(showList) {
      inline(value, d.value, function (text) {
        d.value = trim(text).replace(/;+$/, "");
        if (!d.value) {
          drop();
        }
        commit();
        renderStyles();
      }, { source: cssValueSource(d.name), show: showList });
    }
    d.edit = editValue; /* redraw() makes a new row; this finds its value */
    on(chk, "click", function () {
      d.on = !d.on;
      commit();
      row.className = "wvdt-decl" + (d.on ? "" : " wvdt-off");
      setText(chk, d.on ? "\u2611" : "\u2610");
    });
    on(name, "click", function () {
      inline(name, d.name, function (text) {
        setName(text);
        commit();
        renderStyles();
      }, {
        source: cssNameSource,
        accepted: function (item, b, ctl) {
          ctl.end();
          if (item.pair) { /* "display: none" sets both */
            d.name = item.name;
            d.value = item.value;
            commit();
            renderStyles();
          } else {
            nameDone(b.value);
          }
        },
        next: nameDone
      });
    });
    on(value, "click", function () { editValue(false); });
  }

  /* swap a span for an input; done(text) on Enter or leaving, done(null)
     on Escape */
  function inline(spanNode, text, done, opts) {
    var box = make("input");
    box.value = text;
    box.style.width = Math.max(40, Math.min(260, text.length * 8 + 20)) + "px";
    spanNode.parentNode.replaceChild(box, spanNode);
    opts = opts || {};
    opts.grow = true;
    edit(box, function (t) {
      if (t === null) {
        renderStyles();
      } else {
        done(t);
      }
    }, opts);
  }

  /* a text box being edited. opts: source for the list; accepted(item, box,
     ctl) after one is taken; enter(box, ctl) false to keep editing; next(text)
     on Tab or ":" instead of finishing; show to open the list at once.
     ctl.end() stops without done(), ctl.again() opens the list again. */
  function edit(box, done, opts) {
    var finished = false, ctl, acOpts;
    opts = opts || {};
    function finish(t) {
      if (!finished) {
        finished = true;
        if (ac && ac.box === box) {
          acHide();
        }
        done(t);
      }
    }
    ctl = {
      end: function () {
        finished = true;
        if (ac && ac.box === box) {
          acHide();
        }
      },
      again: function () {
        acUpdate(box, acOpts, true, true);
      },
      accept: function (item) {
        ac = { box: box, opts: acOpts, items: [item], at: 0, start: 0, end: box.value.length,
          typed: box.value, moved: true, ghost: 0, n: 1, chars: 0, atEnd: true };
        acAccept(0);
      }
    };
    acOpts = {
      source: opts.source,
      accepted: function (item, b) {
        if (opts.accepted) {
          opts.accepted(item, b, ctl);
        }
      }
    };
    function next() {
      ctl.end();
      opts.next(box.value);
    }
    box.setAttribute("autocomplete", "off");
    on(box, "keydown", function (e) {
      var k = e.keyCode;
      quiet(e);
      if (opts.source && acKeyDown(e, box, acOpts)) {
        return stop(e);
      }
      if (k === 13) {
        if (opts.next) {
          next();
        } else if (!opts.enter || opts.enter(box, ctl) !== false) {
          finish(box.value);
        }
        return stop(e);
      }
      if (k === 9) {
        if (opts.next) {
          next();
        } else {
          finish(box.value);
        }
        return stop(e);
      }
      if (k === 27) {
        finish(null);
        return stop(e);
      }
    });
    on(box, "keypress", function (e) {
      var ch = e.charCode || e.keyCode;
      quiet(e);
      if (ch === 58 && opts.next) { /* ":" after a name */
        next();
        return stop(e);
      }
    });
    on(box, "keyup", function (e) {
      quiet(e);
      if (opts.grow) {
        box.style.width = Math.max(40, Math.min(260, box.value.length * 8 + 20)) + "px";
      }
      if (opts.source && !finished) {
        acKeyUp(e, box, acOpts);
      }
    });
    on(box, "mousedown", function () {
      if (ac && ac.box === box) {
        acStrip();
      }
    });
    on(box, "blur", function () {
      if (acClicking) { /* a click on the list; stay here */
        setTimeout(function () {
          try {
            if (!finished) {
              box.focus();
            }
          } catch (x) {
          }
        }, 0);
        return;
      }
      finish(box.value);
    });
    try {
      box.focus();
      box.select();
    } catch (e) {
    }
    if (opts.source && opts.show) {
      acUpdate(box, acOpts, true, true);
    }
  }

  function computedOf(n) {
    var out = [], cs, i, k, v;
    try {
      if (doc.defaultView && doc.defaultView.getComputedStyle) {
        cs = doc.defaultView.getComputedStyle(n, null);
        for (i = 0; i < cs.length; i++) {
          out.push([cs[i], cs.getPropertyValue(cs[i])]);
        }
      } else if (n.currentStyle) {
        cs = n.currentStyle;
        for (k in cs) {
          try {
            v = cs[k];
            if (typeof v === "string" && v !== "") {
              out.push([hyphen(k), v]);
            }
          } catch (e) {
          }
        }
      }
    } catch (e2) {
    }
    out.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    return out;
  }

  function renderStyles() {
    var n = selected, i, rules, r, from, sec;
    clear(styles);
    if (!n || !n.parentNode) {
      add(styles, make("div", "wvdt-empty",
        "Pick an element (Pick element, then click it), or click one in the tree."));
      return;
    }
    /* the element: id and class can be edited */
    sec = add(styles, make("div", "wvdt-sec"));
    var title = add(sec, make("div"));
    span(title, "wvdt-tag", n.nodeName.toLowerCase());
    span(title, "wvdt-dim", "  " + n.offsetWidth + " x " + n.offsetHeight);
    attrRow(sec, n, "id");
    attrRow(sec, n, "class");

    add(styles, make("div", "wvdt-head", "Styles"));
    declSection("element.style", "", parseDecls(n.style.cssText), function (text) {
      n.style.cssText = text;
    });
    rules = matchingRules(n);
    for (i = 0; i < rules.length; i++) {
      r = rules[i].rule;
      from = rules[i].sheet.href ? String(rules[i].sheet.href).replace(/^.*[\/\\]/, "") : "<style>";
      (function (rule) {
        declSection(rule.selectorText, from, parseDecls(rule.style.cssText), function (text) {
          rule.style.cssText = text;
        });
      }(r));
    }
    computedSection(n);
  }

  function attrRow(sec, n, name) {
    var row = add(sec, make("div", "wvdt-decl"));
    var cur = name === "class" ? (n.className || "") : (n.getAttribute(name) || "");
    span(row, "wvdt-attr", name);
    span(row, "", " = ");
    var val = span(row, "wvdt-val", cur === "" ? "(none)" : cur);
    on(val, "click", function () {
      inline(val, cur, function (text) {
        text = trim(text);
        if (name === "class") {
          n.className = text;
        } else if (text === "") {
          n.removeAttribute(name);
        } else {
          n.setAttribute(name, text);
        }
        renderTree();
        renderStyles();
      });
    });
  }

  function computedSection(n) {
    var head = add(styles, make("div", "wvdt-head", "Computed "));
    var filter = add(head, make("input"));
    var list = add(styles, make("div", "wvdt-sec"));
    var all = null, i;
    filter.style.width = "50%";
    function draw() {
      var f = trim(filter.value).toLowerCase(), count = 0;
      clear(list);
      if (!all) {
        all = computedOf(n);
      }
      for (i = 0; i < all.length; i++) {
        if (f && all[i][0].indexOf(f) < 0 && String(all[i][1]).toLowerCase().indexOf(f) < 0) {
          continue;
        }
        var row = add(list, make("div", "wvdt-decl"));
        span(row, "wvdt-pname", all[i][0]);
        span(row, "", ": " + all[i][1]);
        if (++count >= 400) {
          break;
        }
      }
      if (count === 0) {
        add(list, make("div", "wvdt-empty", f ? "Nothing matches." : "Not available."));
      }
    }
    on(filter, "keyup", function (e) {
      quiet(e);
      draw();
    });
    on(filter, "keydown", quiet);
    draw();
  }

  G.__wvdt = {
    open: open,
    close: close,
    toggle: toggle,
    select: function (n) {
      open();
      select(n);
      show("elements");
    },
    run: function (code) {
      open();
      run(code);
    }
  };
}(typeof window !== "undefined" ? window : this));
