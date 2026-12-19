/* ---------------------------------------------------------------------------
 * legacy_runtime.js - what modern scripts need on old Internet Explorer
 *
 * webview_downlevel() rewrites modern JavaScript into ES3 for the MSHTML
 * backend (IE6 on Windows 2000, IE8 on XP, IE9 on Vista, IE11 on 7). The
 * rewritten code calls the helpers in __wv (iteration, spread, classes,
 * template literals), and expects the library of a modern browser:
 * Promise, Map, Set, Symbol, Object.assign, Array.prototype.includes, ...
 * This file brings both. It is ES3 itself and only fills in what is
 * missing, so on a newer engine it stays out of the way.
 *
 * Where IE8 cannot do something at all (getters and setters on plain
 * objects, non-enumerable properties), the closest thing is done instead.
 *
 * Set window.__wvForce = true before it runs to install every polyfill
 * even where the engine has its own (used by the tests).
 * -------------------------------------------------------------------------*/
(function (G) {
  if (G.__wv) {
    return;
  }

  var W = {};
  var FORCE = !!G.__wvForce;
  var OP = Object.prototype;
  var AP = Array.prototype;
  var SP = String.prototype;
  var hasOwn = OP.hasOwnProperty;
  var toStr = OP.toString;
  var undef;

  function noop() {}

  function isFn(f) {
    return typeof f === "function";
  }

  function isObj(o) {
    return o !== null && (typeof o === "object" || typeof o === "function");
  }

  function missing(o, k) {
    return FORCE || !(k in o) || o[k] === undef;
  }

  /* Object.defineProperty works on plain objects (IE9 and newer)? */
  var canDefine = (function () {
    try {
      var o = {};
      Object.defineProperty(o, "x", { get: function () { return 1; } });
      return o.x === 1;
    } catch (e) {
      return false;
    }
  }());
  var nativeDefine = canDefine ? Object.defineProperty : null;
  var nativeGOPD = canDefine ? Object.getOwnPropertyDescriptor : null;

  /* a method or hidden value: non-enumerable where the engine allows */
  function hide(o, k, v) {
    if (canDefine) {
      try {
        nativeDefine(o, k, { value: v, writable: true, configurable: true,
          enumerable: false });
        return o;
      } catch (e) {
      }
    }
    o[k] = v;
    return o;
  }

  function fill(o, k, v) {
    if (missing(o, k)) {
      hide(o, k, v);
    }
  }

  /* JScript before IE9 skips own toString, valueOf, ... in for-in */
  var dontEnum = ["toString", "toLocaleString", "valueOf", "hasOwnProperty",
    "isPrototypeOf", "propertyIsEnumerable", "constructor"];
  var dontEnumBug = !({ toString: null }).propertyIsEnumerable("toString");

  function ownKeys(o) {
    var keys = [], k, i;
    for (k in o) {
      if (hasOwn.call(o, k) && !accName(k)) {
        keys.push(k);
      }
    }
    if (dontEnumBug) {
      for (i = 0; i < dontEnum.length; i++) {
        if (hasOwn.call(o, dontEnum[i])) {
          keys.push(dontEnum[i]);
        }
      }
    }
    return keys;
  }

  /* every own key, the $wvg_ / $wvs_ ones too (class statics copy them) */
  function allOwnKeys(o) {
    var keys = [], k;
    for (k in o) {
      if (hasOwn.call(o, k)) {
        keys.push(k);
      }
    }
    return keys;
  }

  /* $wvg_k / $wvs_k: where acc() keeps a getter and a setter on IE8 and
     older, and $wv_1_name: a #private field there. Object.keys, spread and
     JSON leave them out, as they leave out real accessors and privates. */
  function accName(k) {
    return (k.charAt(0) === "$") && ((k.substring(0, 4) === "$wv_") ||
                                     (k.substring(0, 5) === "$wvg_") ||
                                     (k.substring(0, 5) === "$wvs_"));
  }

  function toObject(o) {
    if (o == null) {
      throw new TypeError("Cannot convert undefined or null to object");
    }
    return Object(o);
  }

  function toInt(n) {
    n = +n;
    if (n !== n) {
      return 0;
    }
    if (n === 0 || n === Infinity || n === -Infinity) {
      return n;
    }
    return n < 0 ? Math.ceil(n) : Math.floor(n);
  }

  function toLength(n) {
    n = toInt(n);
    return n < 0 ? 0 : Math.min(n, 9007199254740991);
  }

  function isArray(a) {
    return toStr.call(a) === "[object Array]";
  }

  /* ================================================================ Symbol */

  var symCount = 0;
  if (FORCE || !isFn(G.Symbol)) {
    var registry = {};
    var Sym = function (desc) {
      symCount++;
      return "@@" + (desc === undef ? "" : String(desc)) + "@" + symCount;
    };
    Sym["for"] = function (key) {
      key = String(key);
      if (!hasOwn.call(registry, key)) {
        registry[key] = "@@" + key + "@for";
      }
      return registry[key];
    };
    Sym.keyFor = function (s) {
      var k;
      for (k in registry) {
        if (hasOwn.call(registry, k) && registry[k] === s) {
          return k;
        }
      }
      return undef;
    };
    var wellKnown = ["iterator", "asyncIterator", "hasInstance",
      "isConcatSpreadable", "match", "matchAll", "replace", "search",
      "species", "split", "toPrimitive", "toStringTag", "unscopables"];
    for (var w = 0; w < wellKnown.length; w++) {
      Sym[wellKnown[w]] = "@@" + wellKnown[w];
    }
    G.Symbol = Sym;
  }
  var SYM_IT = G.Symbol.iterator;
  var SYM_ASYNC_IT = G.Symbol.asyncIterator || "@@asyncIterator";

  /* ============================================================== Function */

  if (missing(Function.prototype, "bind")) {
    hide(Function.prototype, "bind", function (self) {
      var fn = this, bound = AP.slice.call(arguments, 1);
      if (!isFn(fn)) {
        throw new TypeError("Bind must be called on a function");
      }
      var F = function () {
        var args = bound.concat(AP.slice.call(arguments));
        if (this instanceof F) {
          var T = function () {};
          T.prototype = fn.prototype;
          var o = new T(), r = fn.apply(o, args);
          return isObj(r) ? r : o;
        }
        return fn.apply(self, args);
      };
      return F;
    });
  }

  /* ================================================================ Object */

  var OC = Object;

  if (missing(OC, "keys")) {
    OC.keys = function (o) {
      return ownKeys(toObject(o));
    };
  }

  var create = (!FORCE && isFn(OC.create)) ? OC.create : function (proto, props) {
    var o;
    if (proto === null) {
      o = {};
    } else {
      var F = function () {};
      F.prototype = proto;
      o = new F();
    }
    if (props !== undef) {
      OC.defineProperties(o, props);
    }
    return o;
  };

  if (!canDefine) {
    /* IE8: the native ones work only on DOM objects */
    var domDefine = OC.defineProperty, domGOPD = OC.getOwnPropertyDescriptor;
    OC.defineProperty = function (o, k, d) {
      if (domDefine) {
        try {
          return domDefine(o, k, d);
        } catch (e) {
        }
      }
      if ("value" in d) {
        o[k] = d.value;
      } else if (d.get) {
        try {
          o[k] = d.get.call(o);
        } catch (e2) {
        }
      }
      return o;
    };
    OC.getOwnPropertyDescriptor = function (o, k) {
      if (domGOPD) {
        try {
          return domGOPD(o, k);
        } catch (e) {
        }
      }
      if (!hasOwn.call(o, k)) {
        return undef;
      }
      return { value: o[k], writable: true, enumerable: true,
        configurable: true };
    };
  }

  if (missing(OC, "defineProperties")) {
    OC.defineProperties = function (o, props) {
      var keys = ownKeys(props), i;
      for (i = 0; i < keys.length; i++) {
        OC.defineProperty(o, keys[i], props[keys[i]]);
      }
      return o;
    };
  }
  if (missing(OC, "create")) {
    OC.create = create;
  }
  if (missing(OC, "getPrototypeOf")) {
    OC.getPrototypeOf = function (o) {
      o = toObject(o);
      if ("__proto__" in o) {
        return o.__proto__;
      }
      if (isFn(o.constructor)) {
        return o.constructor.prototype;
      }
      return OP;
    };
  }
  if (missing(OC, "getOwnPropertyNames")) {
    OC.getOwnPropertyNames = function (o) {
      return ownKeys(toObject(o));
    };
  }
  var setProto = (!FORCE && isFn(OC.setPrototypeOf)) ? OC.setPrototypeOf :
    ("__proto__" in {} && ({ __proto__: AP }) instanceof Array) ?
      function (o, p) { o.__proto__ = p; return o; } : null;
  if (missing(OC, "setPrototypeOf")) {
    OC.setPrototypeOf = function (o, p) {
      if (setProto) {
        return setProto(o, p);
      }
      return o; /* not possible before IE11 */
    };
  }

  function assign(t, s) {
    var keys, i;
    if (s == null) {
      return t;
    }
    s = Object(s);
    keys = ownKeys(s);
    for (i = 0; i < keys.length; i++) { /* through getters and setters */
      setProp(t, keys[i], getProp(s, keys[i]));
    }
    return t;
  }

  if (missing(OC, "assign")) {
    OC.assign = function (t) {
      var i;
      t = toObject(t);
      for (i = 1; i < arguments.length; i++) {
        assign(t, arguments[i]);
      }
      return t;
    };
  }
  if (missing(OC, "entries")) {
    OC.entries = function (o) {
      var keys = ownKeys(toObject(o)), out = [], i;
      for (i = 0; i < keys.length; i++) {
        out.push([keys[i], o[keys[i]]]);
      }
      return out;
    };
  }
  if (missing(OC, "values")) {
    OC.values = function (o) {
      var keys = ownKeys(toObject(o)), out = [], i;
      for (i = 0; i < keys.length; i++) {
        out.push(o[keys[i]]);
      }
      return out;
    };
  }
  if (missing(OC, "fromEntries")) {
    OC.fromEntries = function (entries) {
      var o = {}, i = it(entries), s;
      while (!(s = i.next()).done) {
        o[s.value[0]] = s.value[1];
      }
      return o;
    };
  }
  if (missing(OC, "is")) {
    OC.is = function (a, b) {
      if (a === b) {
        return a !== 0 || 1 / a === 1 / b;
      }
      return a !== a && b !== b;
    };
  }
  var same = function (a, b) {
    return a === b || (a !== a && b !== b);
  };
  var stubs = ["freeze", "seal", "preventExtensions"];
  for (var si = 0; si < stubs.length; si++) {
    if (missing(OC, stubs[si])) {
      OC[stubs[si]] = function (o) { return o; };
    }
  }
  if (missing(OC, "isFrozen")) {
    OC.isFrozen = function () { return false; };
  }
  if (missing(OC, "isSealed")) {
    OC.isSealed = function () { return false; };
  }
  if (missing(OC, "isExtensible")) {
    OC.isExtensible = function (o) { return isObj(o); };
  }
  if (missing(OC, "getOwnPropertySymbols")) {
    OC.getOwnPropertySymbols = function () { return []; };
  }

  /* ========================================================== iteration */

  function step(done, value) {
    return { value: value, done: done };
  }

  function makeIterator(next) {
    var i = { next: next };
    hide(i, SYM_IT, function () { return this; });
    return i;
  }

  /* kind: 0 keys, 1 values, 2 entries */
  function indexIterator(a, kind) {
    var i = 0;
    return makeIterator(function () {
      if (a === null || i >= a.length) {
        a = null;
        return step(true, undef);
      }
      var k = i++;
      return step(false, kind === 0 ? k : kind === 1 ? a[k] : [k, a[k]]);
    });
  }

  function stringIterator(s) {
    var i = 0;
    return makeIterator(function () {
      if (i >= s.length) {
        return step(true, undef);
      }
      var c = s.charCodeAt(i), n = 1;
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length) {
        var d = s.charCodeAt(i + 1);
        if (d >= 0xDC00 && d <= 0xDFFF) {
          n = 2;
        }
      }
      var v = s.substr(i, n);
      i += n;
      return step(false, v);
    });
  }

  function it(x) {
    var f, i;
    if (x == null) {
      throw new TypeError(x + " is not iterable");
    }
    if (isArray(x)) {
      return indexIterator(x, 1);
    }
    if (typeof x === "string") {
      return stringIterator(x);
    }
    f = x[SYM_IT];
    if (isFn(f)) {
      i = f.call(x);
      if (!isObj(i)) {
        throw new TypeError("Result of the Symbol.iterator method is not an object");
      }
      return i;
    }
    if (typeof x === "object" && typeof x.length === "number") {
      return indexIterator(x, 1); /* arguments, NodeList */
    }
    throw new TypeError("object is not iterable");
  }

  function closeIterator(i) {
    var r = i["return"];
    if (isFn(r)) {
      try {
        r.call(i);
      } catch (e) {
      }
    }
  }

  /* an array from anything iterable; at most n items when n is given */
  function arr(x, n) {
    var out = [], i, s, len;
    if (isArray(x)) {
      return x;
    }
    if (x == null) {
      throw new TypeError(x + " is not iterable");
    }
    if (typeof x === "object" && typeof x.length === "number" &&
        !isFn(x[SYM_IT])) {
      len = (n === undef) ? x.length : Math.min(n, x.length);
      for (i = 0; i < len; i++) {
        out.push(x[i]);
      }
      return out;
    }
    i = it(x);
    while (n === undef || out.length < n) {
      s = i.next();
      if (s.done) {
        return out;
      }
      out.push(s.value);
    }
    closeIterator(i);
    return out;
  }

  /* ================================================================= Array */

  var AC = Array;

  if (missing(AC, "isArray")) {
    AC.isArray = isArray;
  }
  if (missing(AC, "from")) {
    AC.from = function (x, fn, self) {
      var a, i, out = [];
      if (x == null) {
        throw new TypeError("Array.from requires an array-like object");
      }
      if (typeof x === "string" || isFn(x[SYM_IT]) || isArray(x)) {
        a = arr(x);
        if (a === x) {
          a = AP.slice.call(x);
        }
      } else {
        a = [];
        for (i = 0; i < toLength(x.length); i++) {
          a.push(x[i]);
        }
      }
      if (!fn) {
        return a;
      }
      for (i = 0; i < a.length; i++) {
        out.push(fn.call(self, a[i], i));
      }
      return out;
    };
  }
  if (missing(AC, "of")) {
    AC.of = function () {
      return AP.slice.call(arguments);
    };
  }

  function callbackCheck(fn) {
    if (!isFn(fn)) {
      throw new TypeError(fn + " is not a function");
    }
  }

  var arrayMethods = {
    forEach: function (fn, self) {
      var o = toObject(this), n = toLength(o.length), i;
      callbackCheck(fn);
      for (i = 0; i < n; i++) {
        if (i in o) {
          fn.call(self, o[i], i, o);
        }
      }
    },
    map: function (fn, self) {
      var o = toObject(this), n = toLength(o.length), out = new Array(n), i;
      callbackCheck(fn);
      for (i = 0; i < n; i++) {
        if (i in o) {
          out[i] = fn.call(self, o[i], i, o);
        }
      }
      return out;
    },
    filter: function (fn, self) {
      var o = toObject(this), n = toLength(o.length), out = [], i;
      callbackCheck(fn);
      for (i = 0; i < n; i++) {
        if (i in o && fn.call(self, o[i], i, o)) {
          out.push(o[i]);
        }
      }
      return out;
    },
    some: function (fn, self) {
      var o = toObject(this), n = toLength(o.length), i;
      callbackCheck(fn);
      for (i = 0; i < n; i++) {
        if (i in o && fn.call(self, o[i], i, o)) {
          return true;
        }
      }
      return false;
    },
    every: function (fn, self) {
      var o = toObject(this), n = toLength(o.length), i;
      callbackCheck(fn);
      for (i = 0; i < n; i++) {
        if (i in o && !fn.call(self, o[i], i, o)) {
          return false;
        }
      }
      return true;
    },
    reduce: function (fn, acc) {
      var o = toObject(this), n = toLength(o.length), i = 0;
      callbackCheck(fn);
      if (arguments.length < 2) {
        while (i < n && !(i in o)) {
          i++;
        }
        if (i >= n) {
          throw new TypeError("Reduce of empty array with no initial value");
        }
        acc = o[i++];
      }
      for (; i < n; i++) {
        if (i in o) {
          acc = fn(acc, o[i], i, o);
        }
      }
      return acc;
    },
    reduceRight: function (fn, acc) {
      var o = toObject(this), i = toLength(o.length) - 1;
      callbackCheck(fn);
      if (arguments.length < 2) {
        while (i >= 0 && !(i in o)) {
          i--;
        }
        if (i < 0) {
          throw new TypeError("Reduce of empty array with no initial value");
        }
        acc = o[i--];
      }
      for (; i >= 0; i--) {
        if (i in o) {
          acc = fn(acc, o[i], i, o);
        }
      }
      return acc;
    },
    indexOf: function (v, from) {
      var o = toObject(this), n = toLength(o.length), i = toInt(from);
      if (i < 0) {
        i = Math.max(0, n + i);
      }
      for (; i < n; i++) {
        if (i in o && o[i] === v) {
          return i;
        }
      }
      return -1;
    },
    lastIndexOf: function (v, from) {
      var o = toObject(this), n = toLength(o.length);
      var i = arguments.length > 1 ? toInt(from) : n - 1;
      if (i < 0) {
        i = n + i;
      }
      for (i = Math.min(i, n - 1); i >= 0; i--) {
        if (i in o && o[i] === v) {
          return i;
        }
      }
      return -1;
    },
    find: function (fn, self) {
      var o = toObject(this), n = toLength(o.length), i;
      for (i = 0; i < n; i++) {
        if (fn.call(self, o[i], i, o)) {
          return o[i];
        }
      }
      return undef;
    },
    findIndex: function (fn, self) {
      var o = toObject(this), n = toLength(o.length), i;
      for (i = 0; i < n; i++) {
        if (fn.call(self, o[i], i, o)) {
          return i;
        }
      }
      return -1;
    },
    findLast: function (fn, self) {
      var o = toObject(this), i;
      for (i = toLength(o.length) - 1; i >= 0; i--) {
        if (fn.call(self, o[i], i, o)) {
          return o[i];
        }
      }
      return undef;
    },
    findLastIndex: function (fn, self) {
      var o = toObject(this), i;
      for (i = toLength(o.length) - 1; i >= 0; i--) {
        if (fn.call(self, o[i], i, o)) {
          return i;
        }
      }
      return -1;
    },
    includes: function (v, from) {
      var o = toObject(this), n = toLength(o.length), i = toInt(from);
      if (i < 0) {
        i = Math.max(0, n + i);
      }
      for (; i < n; i++) {
        if (same(o[i], v)) {
          return true;
        }
      }
      return false;
    },
    fill: function (v, start, end) {
      var o = toObject(this), n = toLength(o.length);
      var i = toInt(start), e = end === undef ? n : toInt(end);
      i = i < 0 ? Math.max(n + i, 0) : Math.min(i, n);
      e = e < 0 ? Math.max(n + e, 0) : Math.min(e, n);
      for (; i < e; i++) {
        o[i] = v;
      }
      return o;
    },
    copyWithin: function (target, start, end) {
      var o = toObject(this), n = toLength(o.length), copy = AP.slice.call(o);
      var t = toInt(target), s = toInt(start), e = end === undef ? n : toInt(end);
      t = t < 0 ? Math.max(n + t, 0) : Math.min(t, n);
      s = s < 0 ? Math.max(n + s, 0) : Math.min(s, n);
      e = e < 0 ? Math.max(n + e, 0) : Math.min(e, n);
      for (; s < e && t < n; s++, t++) {
        o[t] = copy[s];
      }
      return o;
    },
    flat: function (depth) {
      var out = [];
      var d = depth === undef ? 1 : toInt(depth);
      var walk = function (a, level) {
        var i;
        for (i = 0; i < a.length; i++) {
          if (!(i in a)) {
            continue;
          }
          if (isArray(a[i]) && level > 0) {
            walk(a[i], level - 1);
          } else {
            out.push(a[i]);
          }
        }
      };
      walk(toObject(this), d);
      return out;
    },
    flatMap: function (fn, self) {
      return arrayMethods.map.call(this, fn, self).flat(1);
    },
    at: function (i) {
      var o = toObject(this), n = toLength(o.length);
      i = toInt(i);
      if (i < 0) {
        i += n;
      }
      return (i < 0 || i >= n) ? undef : o[i];
    },
    keys: function () {
      return indexIterator(toObject(this), 0);
    },
    values: function () {
      return indexIterator(toObject(this), 1);
    },
    entries: function () {
      return indexIterator(toObject(this), 2);
    }
  };
  var am;
  for (am in arrayMethods) {
    if (hasOwn.call(arrayMethods, am)) {
      fill(AP, am, arrayMethods[am]);
    }
  }
  if (canDefine) {
    fill(AP, SYM_IT, arrayMethods.values);
  }
  /* IE8: [1,2,3].splice(1) removes nothing, join(undefined) uses "undefined" */
  if ([1, 2].splice(0).length !== 2) {
    var nativeSplice = AP.splice;
    AP.splice = function (start, count) {
      if (arguments.length === 1) {
        return nativeSplice.call(this, start, this.length - start);
      }
      return nativeSplice.apply(this, arguments);
    };
  }
  if ([1, 2].join(undef) !== "1,2") {
    var nativeJoin = AP.join;
    AP.join = function (sep) {
      return nativeJoin.call(this, sep === undef ? "," : sep);
    };
  }

  /* ================================================================ String */

  var WS = "[\\s\\uFEFF\\xA0]";
  var stringMethods = {
    trim: function () {
      return String(this).replace(new RegExp("^" + WS + "+|" + WS + "+$", "g"), "");
    },
    trimStart: function () {
      return String(this).replace(new RegExp("^" + WS + "+"), "");
    },
    trimEnd: function () {
      return String(this).replace(new RegExp(WS + "+$"), "");
    },
    startsWith: function (s, pos) {
      var t = String(this), p = Math.max(0, toInt(pos));
      s = String(s);
      return t.substr(p, s.length) === s;
    },
    endsWith: function (s, end) {
      var t = String(this), e = end === undef ? t.length : Math.min(toInt(end), t.length);
      s = String(s);
      return e - s.length >= 0 && t.substring(e - s.length, e) === s;
    },
    includes: function (s, pos) {
      return String(this).indexOf(s, pos) !== -1;
    },
    repeat: function (n) {
      var t = String(this), out = "";
      n = toInt(n);
      if (n < 0 || n === Infinity) {
        throw new RangeError("Invalid count value");
      }
      while (n > 0) {
        if (n & 1) {
          out += t;
        }
        n >>= 1;
        t += t;
      }
      return out;
    },
    padStart: function (len, pad) {
      var t = String(this), p = pad === undef ? " " : String(pad);
      len = toInt(len);
      if (len <= t.length || p === "") {
        return t;
      }
      while (p.length < len - t.length) {
        p += p;
      }
      return p.slice(0, len - t.length) + t;
    },
    padEnd: function (len, pad) {
      var t = String(this), p = pad === undef ? " " : String(pad);
      len = toInt(len);
      if (len <= t.length || p === "") {
        return t;
      }
      while (p.length < len - t.length) {
        p += p;
      }
      return t + p.slice(0, len - t.length);
    },
    at: function (i) {
      var t = String(this);
      i = toInt(i);
      if (i < 0) {
        i += t.length;
      }
      return (i < 0 || i >= t.length) ? undef : t.charAt(i);
    },
    replaceAll: function (pattern, rep) {
      var t = String(this);
      if (pattern instanceof RegExp) {
        if (!pattern.global) {
          throw new TypeError("replaceAll must be called with a global RegExp");
        }
        return t.replace(pattern, rep);
      }
      pattern = String(pattern);
      if (isFn(rep)) {
        var out = "", from = 0, at;
        while ((at = t.indexOf(pattern, from)) !== -1) {
          out += t.substring(from, at) + rep(pattern, at, t);
          from = at + (pattern.length || 1);
          if (pattern.length === 0) {
            out += t.charAt(at);
          }
        }
        return out + t.substring(from);
      }
      return t.split(pattern).join(String(rep));
    },
    codePointAt: function (i) {
      var t = String(this), c, d;
      i = toInt(i);
      if (i < 0 || i >= t.length) {
        return undef;
      }
      c = t.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < t.length) {
        d = t.charCodeAt(i + 1);
        if (d >= 0xDC00 && d <= 0xDFFF) {
          return (c - 0xD800) * 0x400 + d - 0xDC00 + 0x10000;
        }
      }
      return c;
    },
    normalize: function () {
      return String(this);
    }
  };
  var sm;
  for (sm in stringMethods) {
    if (hasOwn.call(stringMethods, sm)) {
      fill(SP, sm, stringMethods[sm]);
    }
  }
  fill(SP, "trimLeft", SP.trimStart);
  fill(SP, "trimRight", SP.trimEnd);
  if (canDefine) {
    fill(SP, SYM_IT, function () { return stringIterator(String(this)); });
  }
  if (missing(String, "fromCodePoint")) {
    String.fromCodePoint = function () {
      var out = "", i, c;
      for (i = 0; i < arguments.length; i++) {
        c = +arguments[i];
        if (c < 0x10000) {
          out += String.fromCharCode(c);
        } else {
          c -= 0x10000;
          out += String.fromCharCode(0xD800 + (c >> 10), 0xDC00 + (c & 0x3FF));
        }
      }
      return out;
    };
  }
  if (missing(String, "raw")) {
    String.raw = function (strings) {
      var raw = strings.raw, out = "", i;
      for (i = 0; i < raw.length; i++) {
        out += raw[i];
        if (i + 1 < raw.length && i + 1 < arguments.length) {
          out += arguments[i + 1];
        }
      }
      return out;
    };
  }

  /* ========================================================= Number, Math */

  var NC = Number;
  if (missing(NC, "EPSILON")) {
    NC.EPSILON = Math.pow(2, -52);
  }
  if (missing(NC, "MAX_SAFE_INTEGER")) {
    NC.MAX_SAFE_INTEGER = 9007199254740991;
  }
  if (missing(NC, "MIN_SAFE_INTEGER")) {
    NC.MIN_SAFE_INTEGER = -9007199254740991;
  }
  fill(NC, "isNaN", function (n) { return typeof n === "number" && n !== n; });
  fill(NC, "isFinite", function (n) { return typeof n === "number" && isFinite(n); });
  fill(NC, "isInteger", function (n) {
    return typeof n === "number" && isFinite(n) && Math.floor(n) === n;
  });
  fill(NC, "isSafeInteger", function (n) {
    return NC.isInteger(n) && Math.abs(n) <= 9007199254740991;
  });
  fill(NC, "parseFloat", parseFloat);
  fill(NC, "parseInt", parseInt);

  var M = Math;
  var mathMethods = {
    trunc: function (x) { return toInt(x); },
    sign: function (x) {
      x = +x;
      return (x === 0 || x !== x) ? x : (x > 0 ? 1 : -1);
    },
    cbrt: function (x) {
      x = +x;
      var y = M.pow(M.abs(x), 1 / 3);
      return x < 0 ? -y : y;
    },
    log2: function (x) { return M.log(x) / M.LN2; },
    log10: function (x) { return M.log(x) / M.LN10; },
    log1p: function (x) {
      x = +x;
      return (x > -1e-8 && x < 1e-8) ? x - x * x / 2 : M.log(1 + x);
    },
    expm1: function (x) {
      x = +x;
      return (x > -1e-6 && x < 1e-6) ? x + x * x / 2 : M.exp(x) - 1;
    },
    hypot: function () {
      var s = 0, i;
      for (i = 0; i < arguments.length; i++) {
        s += arguments[i] * arguments[i];
      }
      return M.sqrt(s);
    },
    sinh: function (x) { return (M.exp(x) - M.exp(-x)) / 2; },
    cosh: function (x) { return (M.exp(x) + M.exp(-x)) / 2; },
    tanh: function (x) {
      var a = M.exp(+x), b = M.exp(-x);
      return a === Infinity ? 1 : b === Infinity ? -1 : (a - b) / (a + b);
    },
    asinh: function (x) {
      x = +x;
      return x === -Infinity ? x : M.log(x + M.sqrt(x * x + 1));
    },
    acosh: function (x) { return M.log(x + M.sqrt(x * x - 1)); },
    atanh: function (x) { return M.log((1 + x) / (1 - x)) / 2; },
    clz32: function (x) {
      x = x >>> 0;
      return x === 0 ? 32 : 31 - M.floor(M.log(x) / M.LN2 + 1e-12);
    },
    imul: function (a, b) {
      var ah = (a >>> 16) & 0xFFFF, al = a & 0xFFFF;
      var bh = (b >>> 16) & 0xFFFF, bl = b & 0xFFFF;
      return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0) | 0);
    },
    fround: function (x) { return +x; }
  };
  var mm;
  for (mm in mathMethods) {
    if (hasOwn.call(mathMethods, mm)) {
      fill(M, mm, mathMethods[mm]);
    }
  }

  /* ========================================================== Date, JSON */

  fill(Date, "now", function () { return new Date().getTime(); });
  fill(Date.prototype, "toISOString", function () {
    var d = this, p = function (n, w) {
      n = String(n);
      while (n.length < (w || 2)) {
        n = "0" + n;
      }
      return n;
    };
    if (!isFinite(d.getTime())) {
      throw new RangeError("Invalid time value");
    }
    return d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" +
      p(d.getUTCDate()) + "T" + p(d.getUTCHours()) + ":" +
      p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()) + "." +
      p(d.getUTCMilliseconds(), 3) + "Z";
  });
  fill(Date.prototype, "toJSON", function () {
    return isFinite(this.getTime()) ? this.toISOString() : null;
  });

  if (FORCE || typeof G.JSON !== "object" || !G.JSON) {
    /* IE7 and older (and IE8 in IE7 mode) */
    var escapes = { "\b": "\\b", "\t": "\\t", "\n": "\\n", "\f": "\\f",
      "\r": "\\r", "\"": "\\\"", "\\": "\\\\" };
    var quote = function (s) {
      return "\"" + s.replace(/[\\\"\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g,
        function (c) {
          return escapes[c] || "\\u" + ("0000" + c.charCodeAt(0).toString(16)).slice(-4);
        }) + "\"";
    };
    var str = function (key, holder, replacer, gap, indent) {
      var v = getProp(holder, key), i, parts, keys, k, inner, s;
      if (isObj(v) && isFn(v.toJSON)) {
        v = v.toJSON(key);
      }
      if (isFn(replacer)) {
        v = replacer.call(holder, key, v);
      }
      if (v instanceof Number || v instanceof String || v instanceof Boolean) {
        v = v.valueOf();
      }
      switch (typeof v) {
        case "string":
          return quote(v);
        case "number":
          return isFinite(v) ? String(v) : "null";
        case "boolean":
          return String(v);
        case "object":
          if (!v) {
            return "null";
          }
          inner = indent + gap;
          parts = [];
          if (isArray(v)) {
            for (i = 0; i < v.length; i++) {
              parts.push(str(i, v, replacer, gap, inner) || "null");
            }
            if (parts.length === 0) {
              return "[]";
            }
            return gap ? "[\n" + inner + parts.join(",\n" + inner) + "\n" + indent + "]" :
              "[" + parts.join(",") + "]";
          }
          keys = isArray(replacer) ? replacer : ownKeys(v);
          for (i = 0; i < keys.length; i++) {
            k = String(keys[i]);
            s = str(k, v, replacer, gap, inner);
            if (s) {
              parts.push(quote(k) + (gap ? ": " : ":") + s);
            }
          }
          if (parts.length === 0) {
            return "{}";
          }
          return gap ? "{\n" + inner + parts.join(",\n" + inner) + "\n" + indent + "}" :
            "{" + parts.join(",") + "}";
      }
      return undef;
    };
    G.JSON = {
      stringify: function (v, replacer, space) {
        var gap = "";
        if (typeof space === "number") {
          gap = stringMethods.repeat.call(" ", Math.min(10, space));
        } else if (typeof space === "string") {
          gap = space.slice(0, 10);
        }
        return str("", { "": v }, replacer, gap, "");
      },
      parse: function (text, reviver) {
        var j;
        text = String(text);
        if (/^[\],:{}\s]*$/.test(text.replace(/\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g, "@")
            .replace(/"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g, "]")
            .replace(/(?:^|:|,)(?:\s*\[)+/g, ""))) {
          j = eval("(" + text + ")");
          if (!isFn(reviver)) {
            return j;
          }
          var walk = function (holder, key) {
            var v = holder[key], k;
            if (isObj(v)) {
              for (k in v) {
                if (hasOwn.call(v, k)) {
                  var r = walk(v, k);
                  if (r === undef) {
                    delete v[k];
                  } else {
                    v[k] = r;
                  }
                }
              }
            }
            return reviver.call(holder, key, v);
          };
          return walk({ "": j }, "");
        }
        throw new SyntaxError("JSON.parse: unexpected character");
      }
    };
  }

  /* ================================================== scheduling, Promise */

  var jobs = [], scheduled = false, schedule = null;
  var timeout = G.setTimeout;
  var doc = G.document;

  function flushJobs() {
    var i = 0, job;
    scheduled = false;
    while (i < jobs.length) {
      job = jobs[i];
      jobs[i] = null;
      i++;
      try {
        job();
      } catch (e) {
        reportError(e);
      }
      if (i > 1024 && i * 2 > jobs.length) {
        jobs.splice(0, i);
        i = 0;
      }
    }
    jobs.length = 0;
  }

  function reportError(e) {
    if (timeout) {
      timeout(function () { throw e; }, 0);
    }
  }

  var nativePromise = (!FORCE && isFn(G.Promise)) ? G.Promise :
    (isFn(G.Promise) && G.Promise.resolve) ? G.Promise : null;
  if (nativePromise) {
    /* an engine with its own microtasks */
    schedule = function () { nativePromise.resolve().then(flushJobs); };
  } else if (isFn(G.setImmediate) || typeof G.setImmediate === "object") {
    schedule = function () { G.setImmediate(flushJobs); };
  } else if (doc && doc.createElement &&
             "onreadystatechange" in doc.createElement("script")) {
    /* IE6-10: a script element tells when it is "loaded" right away. It
       goes into <head>, which is closed by the time <body> runs scripts:
       adding to <html> or <body> while the page still loads makes IE6/7
       abort the page ("Operation aborted"). insertBefore, not appendChild,
       for IE6 with a <base> tag, as jQuery does. */
    schedule = function () {
      var s = doc.createElement("script"),
        head = doc.getElementsByTagName("head")[0] || doc.documentElement;
      s.onreadystatechange = function () {
        s.onreadystatechange = null;
        if (s.parentNode) {
          s.parentNode.removeChild(s);
        }
        s = null;
        flushJobs();
      };
      head.insertBefore(s, head.firstChild);
    };
  } else if (timeout) {
    schedule = function () { timeout(flushJobs, 0); };
  }

  /* a microtask */
  function micro(fn) {
    jobs.push(fn);
    if (!scheduled && schedule) {
      scheduled = true;
      schedule();
    }
  }

  /* hosts without timers (tests under cscript) run the queue by hand */
  W.drain = flushJobs;
  W.micro = micro;
  if (missing(G, "queueMicrotask")) {
    G.queueMicrotask = function (fn) {
      callbackCheck(fn);
      micro(fn);
    };
  }

  var PromiseImpl = G.Promise;
  if (FORCE || !isFn(PromiseImpl)) {
    var PENDING = 0, FULFILLED = 1, REJECTED = 2;

    var settle = function (p, state, value) {
      var h, i;
      if (p._s !== PENDING) {
        return;
      }
      p._s = state;
      p._v = value;
      h = p._h;
      p._h = null;
      for (i = 0; i < h.length; i++) {
        runHandler(p, h[i]);
      }
      if (state === REJECTED && !p._handled && timeout) {
        timeout(function () {
          if (!p._handled && G.console && isFn(G.console.error)) {
            G.console.error("Uncaught (in promise)", value);
          }
        }, 0);
      }
    };

    var resolveP = function (p, v) {
      var then, called = false;
      if (v === p) {
        settle(p, REJECTED, new TypeError("Chaining cycle detected for promise"));
        return;
      }
      if (isObj(v)) {
        try {
          then = v.then;
        } catch (e) {
          settle(p, REJECTED, e);
          return;
        }
        if (isFn(then)) {
          micro(function () {
            try {
              then.call(v, function (y) {
                if (!called) {
                  called = true;
                  resolveP(p, y);
                }
              }, function (r) {
                if (!called) {
                  called = true;
                  settle(p, REJECTED, r);
                }
              });
            } catch (e2) {
              if (!called) {
                called = true;
                settle(p, REJECTED, e2);
              }
            }
          });
          return;
        }
      }
      settle(p, FULFILLED, v);
    };

    var runHandler = function (p, h) {
      micro(function () {
        var cb = p._s === FULFILLED ? h.f : h.r, x;
        if (!isFn(cb)) {
          if (p._s === FULFILLED) {
            resolveP(h.p, p._v);
          } else {
            settle(h.p, REJECTED, p._v);
          }
          return;
        }
        try {
          x = cb(p._v);
        } catch (e) {
          settle(h.p, REJECTED, e);
          return;
        }
        resolveP(h.p, x);
      });
    };

    PromiseImpl = function (executor) {
      var self = this, done = false;
      if (!(self instanceof PromiseImpl)) {
        throw new TypeError("Promise constructor cannot be invoked without 'new'");
      }
      callbackCheck(executor);
      self._s = PENDING;
      self._v = undef;
      self._h = [];
      self._handled = false;
      try {
        executor(function (v) {
          if (!done) {
            done = true;
            resolveP(self, v);
          }
        }, function (r) {
          if (!done) {
            done = true;
            settle(self, REJECTED, r);
          }
        });
      } catch (e) {
        if (!done) {
          done = true;
          settle(self, REJECTED, e);
        }
      }
    };

    var PP = PromiseImpl.prototype;
    PP.then = function (onFulfilled, onRejected) {
      var child = new PromiseImpl(noop), h = { f: onFulfilled, r: onRejected, p: child };
      this._handled = true;
      if (this._s === PENDING) {
        this._h.push(h);
      } else {
        runHandler(this, h);
      }
      return child;
    };
    PP["catch"] = function (onRejected) {
      return this.then(undef, onRejected);
    };
    PP["finally"] = function (fn) {
      var C = PromiseImpl;
      if (!isFn(fn)) {
        return this.then(fn, fn);
      }
      return this.then(function (v) {
        return C.resolve(fn()).then(function () { return v; });
      }, function (r) {
        return C.resolve(fn()).then(function () { throw r; });
      });
    };
    PromiseImpl.resolve = function (v) {
      if (v instanceof PromiseImpl && v.constructor === PromiseImpl) {
        return v;
      }
      return new PromiseImpl(function (res) { res(v); });
    };
    PromiseImpl.reject = function (r) {
      return new PromiseImpl(function (res, rej) { rej(r); });
    };
    var each = function (iterable, fn) {
      var items = arr(iterable), i;
      for (i = 0; i < items.length; i++) {
        fn(items[i], i);
      }
      return items.length;
    };
    PromiseImpl.all = function (iterable) {
      return new PromiseImpl(function (res, rej) {
        var out = [], left = 0;
        var n = each(iterable, function (v, i) {
          left++;
          PromiseImpl.resolve(v).then(function (x) {
            out[i] = x;
            if (--left === 0) {
              res(out);
            }
          }, rej);
        });
        if (n === 0) {
          res(out);
        }
      });
    };
    PromiseImpl.allSettled = function (iterable) {
      return new PromiseImpl(function (res) {
        var out = [], left = 0;
        var n = each(iterable, function (v, i) {
          left++;
          PromiseImpl.resolve(v).then(function (x) {
            out[i] = { status: "fulfilled", value: x };
            if (--left === 0) {
              res(out);
            }
          }, function (r) {
            out[i] = { status: "rejected", reason: r };
            if (--left === 0) {
              res(out);
            }
          });
        });
        if (n === 0) {
          res(out);
        }
      });
    };
    PromiseImpl.race = function (iterable) {
      return new PromiseImpl(function (res, rej) {
        each(iterable, function (v) {
          PromiseImpl.resolve(v).then(res, rej);
        });
      });
    };
    PromiseImpl.any = function (iterable) {
      return new PromiseImpl(function (res, rej) {
        var errors = [], left = 0;
        var n = each(iterable, function (v, i) {
          left++;
          PromiseImpl.resolve(v).then(res, function (r) {
            errors[i] = r;
            if (--left === 0) {
              var e = new Error("All promises were rejected");
              e.errors = errors;
              rej(e);
            }
          });
        });
        if (n === 0) {
          var e = new Error("All promises were rejected");
          e.errors = errors;
          rej(e);
        }
      });
    };
    PromiseImpl.withResolvers = function () {
      var o = {};
      o.promise = new PromiseImpl(function (res, rej) {
        o.resolve = res;
        o.reject = rej;
      });
      return o;
    };
    G.Promise = PromiseImpl;
  }

  /* ========================================================= Map and Set */

  var HOLE = {};

  /* primitives hash; objects are searched */
  function hashOf(k) {
    switch (typeof k) {
      case "string":
        return "s" + k;
      case "number":
        return "n" + (k === 0 ? 0 : k);
      case "boolean":
        return "b" + k;
      case "undefined":
        return "u";
      default:
        return k === null ? "l" : null;
    }
  }

  function Store() {
    this._k = [];
    this._v = [];
    this._h = {};
    this._o = [];
  }

  Store.prototype.find = function (k) {
    var h = hashOf(k), o = this._o, i;
    if (h !== null) {
      return hasOwn.call(this._h, h) ? this._h[h] : -1;
    }
    for (i = 0; i < o.length; i++) {
      if (this._k[o[i]] === k) {
        return o[i];
      }
    }
    return -1;
  };

  Store.prototype.add = function (k, v) {
    var h = hashOf(k), i = this._k.length;
    this._k.push(k);
    this._v.push(v);
    if (h !== null) {
      this._h[h] = i;
    } else {
      this._o.push(i);
    }
  };

  Store.prototype.remove = function (i) {
    var k = this._k[i], h = hashOf(k), j;
    if (h !== null) {
      delete this._h[h];
    } else {
      for (j = 0; j < this._o.length; j++) {
        if (this._o[j] === i) {
          this._o.splice(j, 1);
          break;
        }
      }
    }
    this._k[i] = HOLE;
    this._v[i] = undef;
  };

  /* kind: 0 keys, 1 values, 2 entries */
  function storeIterator(s, kind) {
    var i = 0;
    return makeIterator(function () {
      var k;
      while (s !== null && i < s._k.length) {
        k = s._k[i++];
        if (k !== HOLE) {
          return step(false, kind === 0 ? k : kind === 1 ? s._v[i - 1] : [k, s._v[i - 1]]);
        }
      }
      s = null;
      return step(true, undef);
    });
  }

  function fillFrom(target, iterable, adder) {
    var i, s;
    if (iterable == null) {
      return;
    }
    i = it(iterable);
    while (!(s = i.next()).done) {
      adder.call(target, s.value);
    }
  }

  var nativeMapOK = (function () {
    try {
      var m = new G.Map([[1, 2]]);
      return m.size === 1 && isFn(m.entries) && isFn(m[SYM_IT]);
    } catch (e) {
      return false;
    }
  }());

  if (FORCE || !nativeMapOK) {
    var MapP = function (iterable) {
      if (!(this instanceof MapP)) {
        throw new TypeError("Constructor Map requires 'new'");
      }
      this._s = new Store();
      this.size = 0;
      fillFrom(this, iterable, function (e) { this.set(e[0], e[1]); });
    };
    var MP = MapP.prototype;
    MP.get = function (k) {
      var i = this._s.find(k);
      return i < 0 ? undef : this._s._v[i];
    };
    MP.set = function (k, v) {
      var i = this._s.find(k);
      if (i < 0) {
        this._s.add(k === 0 ? 0 : k, v);
        this.size++;
      } else {
        this._s._v[i] = v;
      }
      return this;
    };
    MP.has = function (k) {
      return this._s.find(k) >= 0;
    };
    MP["delete"] = function (k) {
      var i = this._s.find(k);
      if (i < 0) {
        return false;
      }
      this._s.remove(i);
      this.size--;
      return true;
    };
    MP.clear = function () {
      var s = this._s;
      s._k.length = 0;
      s._v.length = 0;
      s._h = {};
      s._o = [];
      this.size = 0;
    };
    MP.forEach = function (fn, self) {
      var s = this._s, i;
      callbackCheck(fn);
      for (i = 0; i < s._k.length; i++) {
        if (s._k[i] !== HOLE) {
          fn.call(self, s._v[i], s._k[i], this);
        }
      }
    };
    MP.keys = function () { return storeIterator(this._s, 0); };
    MP.values = function () { return storeIterator(this._s, 1); };
    MP.entries = function () { return storeIterator(this._s, 2); };
    hide(MP, SYM_IT, MP.entries);
    G.Map = MapP;

    var SetP = function (iterable) {
      if (!(this instanceof SetP)) {
        throw new TypeError("Constructor Set requires 'new'");
      }
      this._s = new Store();
      this.size = 0;
      fillFrom(this, iterable, function (v) { this.add(v); });
    };
    var SPR = SetP.prototype;
    SPR.add = function (v) {
      if (this._s.find(v) < 0) {
        v = v === 0 ? 0 : v;
        this._s.add(v, v);
        this.size++;
      }
      return this;
    };
    SPR.has = MP.has;
    SPR["delete"] = MP["delete"];
    SPR.clear = MP.clear;
    SPR.forEach = function (fn, self) {
      var s = this._s, i;
      callbackCheck(fn);
      for (i = 0; i < s._k.length; i++) {
        if (s._k[i] !== HOLE) {
          fn.call(self, s._k[i], s._k[i], this);
        }
      }
    };
    SPR.values = function () { return storeIterator(this._s, 0); };
    SPR.keys = SPR.values;
    SPR.entries = function () { return storeIterator(this._s, 2); };
    hide(SPR, SYM_IT, SPR.values);
    G.Set = SetP;
  }

  if (FORCE || !isFn(G.WeakMap)) {
    var weakCount = 0;
    var WeakMapP = function (iterable) {
      this._id = "__wvweak" + (++weakCount);
      fillFrom(this, iterable, function (e) { this.set(e[0], e[1]); });
    };
    var weakCheck = function (k) {
      if (!isObj(k)) {
        throw new TypeError("Invalid value used as weak map key");
      }
    };
    var WMP = WeakMapP.prototype;
    WMP.get = function (k) {
      return (isObj(k) && hasOwn.call(k, this._id)) ? k[this._id] : undef;
    };
    WMP.set = function (k, v) {
      weakCheck(k);
      hide(k, this._id, v);
      return this;
    };
    WMP.has = function (k) {
      return isObj(k) && hasOwn.call(k, this._id);
    };
    WMP["delete"] = function (k) {
      if (!WMP.has.call(this, k)) {
        return false;
      }
      try {
        delete k[this._id];
      } catch (e) {
        k[this._id] = undef;
      }
      return true;
    };
    G.WeakMap = WeakMapP;
    var WeakSetP = function (iterable) {
      this._m = new WeakMapP();
      fillFrom(this, iterable, function (v) { this.add(v); });
    };
    WeakSetP.prototype.add = function (v) {
      this._m.set(v, true);
      return this;
    };
    WeakSetP.prototype.has = function (v) {
      return this._m.has(v);
    };
    WeakSetP.prototype["delete"] = function (v) {
      return this._m["delete"](v);
    };
    G.WeakSet = WeakSetP;
  }

  /* ============================================================ globals */

  if (missing(G, "globalThis")) {
    G.globalThis = G;
  }
  if (!G.console) {
    G.console = {};
  }
  var consoleNames = ["log", "info", "warn", "error", "debug", "trace", "dir",
    "group", "groupCollapsed", "groupEnd", "time", "timeEnd", "assert",
    "table", "clear", "count"];
  for (var ci = 0; ci < consoleNames.length; ci++) {
    if (!G.console[consoleNames[ci]]) {
      G.console[consoleNames[ci]] = noop;
    }
  }
  /* In a page: what the console gets and the uncaught errors are kept for
     the devtools (F12 on the IE fallback, legacy_devtools.js), and errors
     go to the app's log too. */
  var logs = [], group = 0, timers = {}, counts = {};
  W.logs = logs;
  W.onlog = null;
  function toHost(text) {
    try {
      G.external.log(text);
    } catch (e) {
    }
  }
  function record(level, args, where) {
    var entry = { level: level, args: args, depth: group, time: new Date().getTime() }, k;
    if (where) {
      for (k in where) {
        if (hasOwn.call(where, k)) {
          entry[k] = where[k];
        }
      }
    }
    logs.push(entry);
    if (logs.length > 1000) {
      logs.shift();
    }
    if (W.onlog) {
      try {
        W.onlog(entry);
      } catch (e) {
      }
    }
    if (level === "error") {
      var text = [], i;
      for (i = 0; i < args.length; i++) {
        try {
          text.push(args[i] && args[i].message ? args[i].message : String(args[i]));
        } catch (e2) {
          text.push("?");
        }
      }
      toHost("js error: " + text.join(" ") +
        (entry.url ? " (" + entry.url + ":" + entry.line + ")" : ""));
    }
  }
  function keep(name, level, before) {
    var original = G.console[name];
    G.console[name] = function () {
      var args = AP.slice.call(arguments);
      if (before) {
        args = before(args);
        if (!args) {
          return;
        }
      }
      record(level, args);
      if (original && original !== noop) {
        try {
          Function.prototype.apply.call(original, G.console, arguments);
        } catch (e) {
        }
      }
    };
  }
  if (doc && !G.console.__wvKept) {
    keep("log", "log");
    keep("info", "info");
    keep("warn", "warn");
    keep("error", "error");
    keep("debug", "log");
    keep("dir", "log");
    keep("trace", "log");
    keep("table", "log");
    keep("assert", "error", function (args) {
      return args[0] ? null : ["Assertion failed:"].concat(args.slice(1));
    });
    keep("count", "log", function (args) {
      var label = args.length ? String(args[0]) : "default";
      counts[label] = (counts[label] || 0) + 1;
      return [label + ": " + counts[label]];
    });
    keep("time", "log", function (args) {
      timers[args.length ? String(args[0]) : "default"] = new Date().getTime();
      return null;
    });
    keep("timeEnd", "log", function (args) {
      var label = args.length ? String(args[0]) : "default";
      if (!hasOwn.call(timers, label)) {
        return null;
      }
      var ms = new Date().getTime() - timers[label];
      delete timers[label];
      return [label + ": " + ms + " ms"];
    });
    keep("group", "log", function (args) {
      record("log", args.length ? args : ["group"]);
      group++;
      return null;
    });
    keep("groupCollapsed", "log", function (args) {
      record("log", args.length ? args : ["group"]);
      group++;
      return null;
    });
    keep("groupEnd", "log", function () {
      group = Math.max(0, group - 1);
      return null;
    });
    G.console.__wvKept = true;
    var pageOnError = G.onerror;
    G.onerror = function (message, url, line, column, error) {
      record("error", [error || message], { url: url, line: line });
      if (isFn(pageOnError)) {
        return pageOnError.apply(this, arguments);
      }
      return false;
    };
  }
  W.record = record;

  if (timeout && missing(G, "requestAnimationFrame")) {
    var lastFrame = 0;
    G.requestAnimationFrame = function (fn) {
      var now = new Date().getTime(), wait = Math.max(0, 16 - (now - lastFrame));
      lastFrame = now + wait;
      return timeout(function () { fn(lastFrame); }, wait);
    };
    G.cancelAnimationFrame = function (id) {
      G.clearTimeout(id);
    };
  }

  /* ================================================================ DOM */

  /*
   * What IE8 (and partly IE9) lacks in the page: addEventListener, events
   * with target and preventDefault, DOMContentLoaded, CustomEvent,
   * textContent, classList, matches / closest, getElementsByClassName,
   * document.head, NodeList forEach, getComputedStyle; fetch everywhere.
   * IE6 and IE7 have no Element.prototype: there only window and document
   * get the event methods.
   */
  function domShims() {
    var root = doc.documentElement;
    var EP = G.Element ? G.Element.prototype : null;

    function wrapEvent(e, current) {
      var ev = {
        type: e.type,
        target: e.srcElement || current,
        srcElement: e.srcElement,
        currentTarget: current,
        relatedTarget: e.fromElement === e.srcElement ? e.toElement : e.fromElement,
        timeStamp: new Date().getTime(),
        bubbles: true,
        cancelable: true,
        defaultPrevented: false,
        originalEvent: e,
        preventDefault: function () {
          this.defaultPrevented = true;
          e.returnValue = false;
        },
        stopPropagation: function () {
          e.cancelBubble = true;
        },
        stopImmediatePropagation: function () {
          e.cancelBubble = true;
          this.__stop = true;
        }
      };
      var copy = ["keyCode", "charCode", "altKey", "ctrlKey", "shiftKey",
        "metaKey", "button", "clientX", "clientY", "screenX", "screenY",
        "offsetX", "offsetY", "wheelDelta", "repeat"], i;
      for (i = 0; i < copy.length; i++) {
        try {
          ev[copy[i]] = e[copy[i]];
        } catch (err) {
        }
      }
      ev.which = e.keyCode || (e.button === 1 ? 1 : e.button === 4 ? 2 : e.button === 2 ? 3 : 0);
      if (e.clientX !== undef) {
        ev.pageX = e.clientX + (root.scrollLeft || doc.body.scrollLeft || 0);
        ev.pageY = e.clientY + (root.scrollTop || doc.body.scrollTop || 0);
      }
      if (e.type === "mousewheel") {
        ev.deltaY = -e.wheelDelta;
      }
      ev.detail = e.detail;
      return ev;
    }

    var leaky = []; /* IE6/7 elements with listeners, let go on unload */

    function listeners(self) {
      if (!self.__wvl) {
        try {
          self.__wvl = [];
        } catch (e) {
          return [];
        }
      }
      return self.__wvl;
    }

    function addEvent(type, fn, opts) {
      var self = this, list = listeners(self), i, entry;
      var once = isObj(opts) && opts.once;
      if (!fn) {
        return;
      }
      for (i = 0; i < list.length; i++) {
        if (list[i].type === type && list[i].fn === fn) {
          return;
        }
      }
      entry = { type: type, fn: fn };
      entry.w = function (e) {
        var ev = (e && e.__wvEvent) ? e : wrapEvent(e || G.event, self);
        if (once) {
          removeEvent.call(self, type, fn);
        }
        if (isFn(fn)) {
          return fn.call(self, ev);
        }
        if (fn.handleEvent) {
          return fn.handleEvent(ev);
        }
      };
      list.push(entry);
      if (elementKit && (self.nodeType === 1) && (list.length === 1)) {
        leaky.push(self);
      }
      if (type === "DOMContentLoaded") {
        whenReady(entry.w);
        return;
      }
      if (self.attachEvent) {
        try {
          self.attachEvent("on" + type, entry.w);
        } catch (e2) {
        }
      }
    }

    function removeEvent(type, fn) {
      var list = listeners(this), i;
      for (i = 0; i < list.length; i++) {
        if (list[i].type === type && list[i].fn === fn) {
          if (this.detachEvent) {
            try {
              this.detachEvent("on" + type, list[i].w);
            } catch (e) {
            }
          }
          list[i].dead = true;
          list.splice(i, 1);
          return;
        }
      }
    }

    /* events made by script (CustomEvent): call the listeners directly */
    function dispatchEvent(ev) {
      var list = listeners(this).slice(), i;
      if (!ev.__wvEvent && this.fireEvent) {
        try {
          return this.fireEvent("on" + ev.type, ev);
        } catch (e) {
        }
      }
      ev.target = ev.target || this;
      ev.currentTarget = this;
      for (i = 0; i < list.length; i++) {
        if (list[i].type === ev.type && !list[i].dead) {
          list[i].w(ev);
          if (ev.__stop) {
            break;
          }
        }
      }
      return !ev.defaultPrevented;
    }

    var readyQueue = [], isReady = false;
    function flushReady() {
      var q = readyQueue, i, ev;
      if (isReady) {
        return;
      }
      isReady = true;
      readyQueue = [];
      for (i = 0; i < q.length; i++) {
        ev = scriptEvent("DOMContentLoaded", null);
        ev.target = doc;
        try {
          q[i](ev);
        } catch (e) {
          reportError(e);
        }
      }
    }
    function whenReady(fn) {
      if (isReady || doc.readyState === "complete") {
        isReady = true;
        if (timeout) {
          timeout(function () {
            fn(scriptEvent("DOMContentLoaded", null));
          }, 0);
        }
        return;
      }
      readyQueue.push(fn);
    }

    function scriptEvent(type, init) {
      var ev = {
        __wvEvent: true,
        type: type,
        bubbles: !!(init && init.bubbles),
        cancelable: !!(init && init.cancelable),
        detail: init ? init.detail : undef,
        defaultPrevented: false,
        timeStamp: new Date().getTime(),
        preventDefault: function () { this.defaultPrevented = true; },
        stopPropagation: noop,
        stopImmediatePropagation: function () { this.__stop = true; },
        initEvent: function (t, b, c) {
          this.type = t;
          this.bubbles = !!b;
          this.cancelable = !!c;
        },
        initCustomEvent: function (t, b, c, d) {
          this.initEvent(t, b, c);
          this.detail = d;
        }
      };
      return ev;
    }

    if (!doc.addEventListener && doc.attachEvent) {
      var targets = [G, doc], t;
      if (EP) {
        targets.push(EP);
      }
      if (G.HTMLDocument) {
        targets.push(G.HTMLDocument.prototype);
      }
      for (t = 0; t < targets.length; t++) {
        try {
          targets[t].addEventListener = addEvent;
          targets[t].removeEventListener = removeEvent;
          targets[t].dispatchEvent = dispatchEvent;
        } catch (e) {
        }
      }
      doc.attachEvent("onreadystatechange", function () {
        if (doc.readyState === "complete") {
          flushReady();
        }
      });
      G.attachEvent("onload", flushReady);
      if (!doc.createEvent) {
        doc.createEvent = function () { return scriptEvent("", null); };
      }
    }
    if (!isFn(G.CustomEvent)) {
      G.CustomEvent = function (type, init) {
        var ev;
        init = init || {};
        if (doc.createEvent) {
          try {
            ev = doc.createEvent("CustomEvent");
            ev.initCustomEvent(type, !!init.bubbles, !!init.cancelable, init.detail);
            return ev;
          } catch (e) {
          }
        }
        return scriptEvent(type, init);
      };
    }
    if (!isFn(G.Event) && doc.createEvent) {
      G.Event = function (type, init) {
        var ev;
        init = init || {};
        try {
          ev = doc.createEvent("Event");
          ev.initEvent(type, !!init.bubbles, !!init.cancelable);
          return ev;
        } catch (e) {
          return scriptEvent(type, init);
        }
      };
    }

    if (!doc.head) {
      try {
        doc.head = doc.getElementsByTagName("head")[0];
      } catch (e3) {
      }
    }
    if (!doc.querySelectorAll) { /* IE6, IE7 */
      doc.querySelectorAll = function (sel) { return selAll(this, sel, false); };
      doc.querySelector = function (sel) { return selAll(this, sel, true)[0] || null; };
    }
    if (!doc.getElementsByClassName) {
      var byClass = function (names) { return byClassName(this, names); };
      doc.getElementsByClassName = byClass;
      if (EP) {
        EP.getElementsByClassName = byClass;
      }
    }
    if (!G.getComputedStyle) {
      G.getComputedStyle = function (el) {
        var cs = el.currentStyle;
        var get = function (name) {
          name = name.replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); });
          return cs[name];
        };
        try {
          cs.getPropertyValue = get;
          return cs;
        } catch (e) {
          return { getPropertyValue: get };
        }
      };
    }
    var lists = [G.NodeList, G.StaticNodeList, G.HTMLCollection], li;
    for (li = 0; li < lists.length; li++) {
      if (lists[li] && lists[li].prototype && !lists[li].prototype.forEach) {
        try {
          lists[li].prototype.forEach = AP.forEach;
        } catch (e4) {
        }
      }
    }

    if (!EP) {
      ie7Elements();
      return;
    }
    var hasDefine = !!OC.defineProperty, k;
    if (!("textContent" in root) && hasDefine) {
      try {
        domDefine(EP, "textContent", {
          get: function () { return textOf(this); },
          set: function (v) { setTextOf(this, v); }
        });
      } catch (e5) {
      }
    }
    if (!("firstElementChild" in root) && hasDefine) { /* IE8 */
      try {
        domDefine(EP, "firstElementChild", { get: function () { return firstEl(this); } });
        domDefine(EP, "lastElementChild", { get: function () { return lastEl(this); } });
        domDefine(EP, "nextElementSibling", { get: function () { return nextEl(this); } });
        domDefine(EP, "previousElementSibling", { get: function () { return prevEl(this); } });
        domDefine(EP, "childElementCount", { get: function () { return countEl(this); } });
      } catch (e7) {
      }
    }
    if (!EP.matches) {
      EP.matches = EP.msMatchesSelector || EP.webkitMatchesSelector ||
        function (sel) {
          var all = (this.document || this.ownerDocument).querySelectorAll(sel), i;
          for (i = 0; i < all.length; i++) {
            if (all[i] === this) {
              return true;
            }
          }
          return false;
        };
    }
    if (!EP.closest) {
      EP.closest = function (sel) {
        var el = this;
        while (el && el.nodeType === 1) {
          if (el.matches(sel)) {
            return el;
          }
          el = el.parentNode;
        }
        return null;
      };
    }
    if (!("classList" in root) && hasDefine) {
      try {
        domDefine(EP, "classList", { get: function () { return new ClassList(this); } });
      } catch (e6) {
      }
    } else if ("classList" in root) {
      fixTokenList();
    }
    for (k in childNodeMethods) { /* append, remove ...: IE8 to IE11 */
      if (hasOwn.call(childNodeMethods, k) && !EP[k]) {
        EP[k] = childNodeMethods[k];
      }
    }

    /* IE6 and IE7 have no Element.prototype. An element gets these methods
       through __wv.d(el) when it is first used, and its properties go
       through __wv.g / __wv.s: the translator's old IE mode writes both. */
    function ie7Elements() {
      var n;
      elementKit = {
        addEventListener: addEvent,
        removeEventListener: removeEvent,
        dispatchEvent: dispatchEvent,
        querySelector: function (sel) { return selAll(this, sel, true)[0] || null; },
        querySelectorAll: function (sel) { return selAll(this, sel, false); },
        getElementsByClassName: function (names) { return byClassName(this, names); },
        matches: function (sel) { return selMatches(this, sel); },
        closest: function (sel) {
          var el = this;
          while (el && (el.nodeType === 1)) {
            if (selMatches(el, sel)) {
              return el;
            }
            el = el.parentNode;
          }
          return null;
        },
        hasAttribute: function (name) {
          var a = null;
          try {
            a = this.getAttributeNode(name);
          } catch (e) {
          }
          return !!(a && a.specified);
        }
      };
      for (n in childNodeMethods) {
        if (hasOwn.call(childNodeMethods, n)) {
          elementKit[n] = childNodeMethods[n];
        }
      }
      domGet = {
        textContent: textOf,
        classList: function (el) { return new ClassList(el); },
        firstElementChild: firstEl,
        lastElementChild: lastEl,
        nextElementSibling: nextEl,
        previousElementSibling: prevEl,
        childElementCount: countEl
      };
      domSet = { textContent: setTextOf };
      /* IE6 keeps an element and a listener that points back at it
         until the process ends: let go of them when the page goes */
      G.attachEvent("onunload", function () {
        var i, j, list;
        for (i = 0; i < leaky.length; i++) {
          list = leaky[i].__wvl || [];
          for (j = 0; j < list.length; j++) {
            try {
              leaky[i].detachEvent("on" + list[j].type, list[j].w);
            } catch (e) {
            }
          }
          leaky[i].__wvl = null;
        }
        leaky = [];
      });
    }
  }

  /* IE10 and IE11 have classList, but add() and remove() take only the
     first name, toggle() ignores its second argument, and replace() is
     missing. Each one is tested and only the short ones are wrapped, so the
     list stays the browser's own. */
  function fixTokenList() {
    var TL = G.DOMTokenList, P = TL && TL.prototype, t, add, remove, toggle;
    try {
      t = doc.createElement("div").classList;
    } catch (e) {
      return;
    }
    if (!P || !t) {
      return;
    }
    t.add("a", "b");
    if (!t.contains("b")) {
      add = P.add;
      remove = P.remove;
      P.add = function () {
        var i;
        for (i = 0; i < arguments.length; i++) {
          add.call(this, arguments[i]);
        }
      };
      P.remove = function () {
        var i;
        for (i = 0; i < arguments.length; i++) {
          remove.call(this, arguments[i]);
        }
      };
    }
    t.toggle("c", false);
    if (t.contains("c")) {
      toggle = P.toggle;
      P.toggle = function (n, force) {
        if (arguments.length < 2) {
          return toggle.call(this, n);
        }
        if (force) {
          this.add(n);
        } else {
          this.remove(n);
        }
        return !!force;
      };
    }
    if (!P.replace) { /* the list cannot reach its element: b goes last */
      P.replace = function (a, b) {
        if (!this.contains(a)) {
          return false;
        }
        this.remove(a);
        this.add(b);
        return true;
      };
    }
  }

  /* IE8's own defineProperty, which works on DOM objects */
  function domDefine(o, k, d) {
    return (domDefineNative || OC.defineProperty)(o, k, d);
  }
  var domDefineNative = OC.defineProperty;

  function ClassList(el) {
    this.el = el;
    this.length = this.names().length;
  }
  var CLP = ClassList.prototype;
  CLP.names = function () {
    var c = String(this.el.className).replace(/^\s+|\s+$/g, "");
    return c ? c.split(/\s+/) : [];
  };
  CLP.save = function (names) {
    this.el.className = names.join(" ");
    this.length = names.length;
  };
  CLP.item = function (i) {
    return this.names()[i] || null;
  };
  CLP.contains = function (n) {
    return arrayMethods.indexOf.call(this.names(), n) >= 0;
  };
  CLP.add = function () {
    var names = this.names(), i;
    for (i = 0; i < arguments.length; i++) {
      if (arrayMethods.indexOf.call(names, arguments[i]) < 0) {
        names.push(arguments[i]);
      }
    }
    this.save(names);
  };
  CLP.remove = function () {
    var names = this.names(), i, at;
    for (i = 0; i < arguments.length; i++) {
      while ((at = arrayMethods.indexOf.call(names, arguments[i])) >= 0) {
        names.splice(at, 1);
      }
    }
    this.save(names);
  };
  CLP.toggle = function (n, force) {
    var has = this.contains(n);
    if (force === undef ? has : !force) {
      this.remove(n);
      return false;
    }
    this.add(n);
    return true;
  };
  CLP.replace = function (a, b) {
    return replaceClass(this.el, a, b);
  };
  /* classList.replace(a, b): b where a was */
  function replaceClass(el, a, b) {
    var c = String(el.className).replace(/^\s+|\s+$/g, ""), names, out = [], i, seen = {};
    names = c ? c.split(/\s+/) : [];
    if (arrayMethods.indexOf.call(names, a) < 0) {
      return false;
    }
    for (i = 0; i < names.length; i++) {
      c = (names[i] === a) ? b : names[i];
      if (!hasOwn.call(seen, "$" + c)) {
        seen["$" + c] = 1;
        out.push(c);
      }
    }
    el.className = out.join(" ");
    return true;
  }

  CLP.toString = function () {
    return String(this.el.className);
  };

  /* fetch over XMLHttpRequest (file: URLs through Microsoft.XMLHTTP) */
  function Response(body, status, statusText, url, rawHeaders) {
    var headers = {}, lines = String(rawHeaders || "").split(/\r?\n/), i, at;
    for (i = 0; i < lines.length; i++) {
      at = lines[i].indexOf(":");
      if (at > 0) {
        headers[lines[i].substring(0, at).toLowerCase()] =
          lines[i].substring(at + 1).replace(/^\s+/, "");
      }
    }
    this.status = status;
    this.statusText = statusText || "";
    this.ok = status >= 200 && status < 300;
    this.url = url;
    this._body = body;
    this.bodyUsed = false;
    this.headers = {
      get: function (n) {
        n = String(n).toLowerCase();
        return hasOwn.call(headers, n) ? headers[n] : null;
      },
      has: function (n) {
        return hasOwn.call(headers, String(n).toLowerCase());
      },
      forEach: function (fn) {
        var k;
        for (k in headers) {
          if (hasOwn.call(headers, k)) {
            fn(headers[k], k);
          }
        }
      }
    };
  }
  Response.prototype.text = function () {
    this.bodyUsed = true;
    return G.Promise.resolve(this._body);
  };
  Response.prototype.json = function () {
    var body = this._body;
    this.bodyUsed = true;
    return new G.Promise(function (res) { res(JSON.parse(body)); });
  };
  Response.prototype.clone = function () {
    var r = new Response(this._body, this.status, this.statusText, this.url, "");
    r.headers = this.headers;
    return r;
  };

  function fetchShim(input, init) {
    return new G.Promise(function (resolve, reject) {
      var url = typeof input === "string" ? input : input.url, xhr, k, h;
      var isFile = /^file:/i.test(url) ||
        (!/^[a-z]+:/i.test(url) && G.location && /^file:/i.test(G.location.href));
      init = init || {};
      try {
        xhr = (isFile || !G.XMLHttpRequest) ? new G.ActiveXObject("Microsoft.XMLHTTP") :
          new G.XMLHttpRequest();
      } catch (e) {
        xhr = new G.XMLHttpRequest();
      }
      xhr.open(init.method || "GET", url, true);
      h = init.headers;
      if (h) {
        if (isFn(h.forEach)) {
          h.forEach(function (v, n) { xhr.setRequestHeader(n, v); });
        } else {
          for (k in h) {
            if (hasOwn.call(h, k)) {
              xhr.setRequestHeader(k, h[k]);
            }
          }
        }
      }
      xhr.onreadystatechange = function () {
        var status;
        if (xhr.readyState !== 4) {
          return;
        }
        xhr.onreadystatechange = noop;
        status = xhr.status === 1223 ? 204 : xhr.status;
        if (status === 0) {
          if (isFile && xhr.responseText !== undef) {
            status = 200; /* local files have no status */
          } else {
            reject(new TypeError("Failed to fetch"));
            return;
          }
        }
        resolve(new Response(xhr.responseText, status, xhr.statusText, url,
          isFile ? "" : xhr.getAllResponseHeaders()));
      };
      xhr.send(init.body === undef ? null : init.body);
    });
  }

  if ((FORCE || !isFn(G.fetch)) && (G.XMLHttpRequest || G.ActiveXObject)) {
    G.fetch = fetchShim;
    if (!G.Response) {
      G.Response = Response;
    }
  }

  /* ===================================================== __wv helpers */

  /* the rest of an object pattern: { a, ...rest } */
  function rest(o, keys) {
    var out = {}, own = ownKeys(toObject(o)), i, j, skip;
    for (i = 0; i < own.length; i++) {
      skip = false;
      for (j = 0; j < keys.length; j++) {
        if (String(keys[j]) === own[i]) {
          skip = true;
          break;
        }
      }
      if (!skip) {
        out[own[i]] = getProp(o, own[i]);
      }
    }
    return out;
  }

  /* getters and setters. IE8 and older have none on plain objects: there
     the functions are kept as $wvg_k and $wvs_k, and the translator sends
     o.k through __wv.g / __wv.s below. The getter's value is also copied
     once, for code that reads o.k some other way. */
  function acc(o, k, get, set, enumerable) {
    var d, old;
    if (canDefine) {
      d = { configurable: true, enumerable: !!enumerable };
      old = nativeGOPD(o, k);
      d.get = get || (old && old.get) || undef;
      d.set = set || (old && old.set) || undef;
      nativeDefine(o, k, d);
      return o;
    }
    /* a half left out is still a half of this accessor: a getter alone
       hides the setter of a parent class, as it does with real ones */
    if (get || !hasOwn.call(o, "$wvg_" + k)) {
      o["$wvg_" + k] = get || false;
    }
    if (set || !hasOwn.call(o, "$wvs_" + k)) {
      o["$wvs_" + k] = set || false;
    }
    try {
      o[k] = get ? get.call(o) : undef;
    } catch (e) {
      o[k] = undef;
    }
    return o;
  }

  /* -------------------------------------- IE8 and older: o.k, o.k = v */

  /* IE6/7 element properties (textContent, classList ...), set by domShims */
  var domGet = null, domSet = null;

  function accessorOf(o, prefix, k) {
    var f, t = typeof o;
    if ((o === null) || ((t !== "object") && (t !== "function"))) {
      return undef;
    }
    try {
      f = o[prefix + k]; /* some ActiveX objects throw on unknown names */
    } catch (e) {
      return undef;
    }
    return (typeof f === "function") ? f : undef;
  }

  /* o.k is an accessor acc() made, with a getter, a setter or both */
  function hasAccessor(o, k) {
    var t = typeof o, f;
    if ((o === null) || ((t !== "object") && (t !== "function"))) {
      return false;
    }
    try {
      f = o["$wvs_" + k];
    } catch (e) {
      return false;
    }
    return f === false || typeof f === "function";
  }

  /* __wv.g(o, "k"): o.k, through a getter acc() kept */
  function getProp(o, k) {
    var f = accessorOf(o, "$wvg_", k);
    if (f) {
      return f.call(o);
    }
    if (domGet && o && o.nodeType && hasOwn.call(domGet, k)) {
      return domGet[k](o);
    }
    return o[k];
  }

  /* __wv.s(o, "k", v): o.k = v, through a setter acc() kept */
  function setProp(o, k, v) {
    var f = accessorOf(o, "$wvs_", k);
    if (f) {
      f.call(o, v);
      return v;
    }
    if (accessorOf(o, "$wvg_", k) || hasAccessor(o, k)) {
      return v; /* a getter with no setter: the value is not kept */
    }
    if (domSet && o && o.nodeType && hasOwn.call(domSet, k)) {
      domSet[k](o, v);
      return v;
    }
    o[k] = v;
    return v;
  }

  /* __wv.u(o, "k", 1 or -1, prefix): o.k++, --o.k ... */
  function updProp(o, k, d, prefix) {
    var old = +getProp(o, k);
    setProp(o, k, old + d);
    return prefix ? old + d : old;
  }

  /* __wv.d(o): o, and an IE6/7 element gets the methods it lacks (they
     cannot go on a prototype there) */
  var elementKit = null;
  function dom(o) {
    var k;
    if (elementKit && o && (o.nodeType === 1) &&
        (o.addEventListener !== elementKit.addEventListener)) {
      for (k in elementKit) {
        if (hasOwn.call(elementKit, k)) {
          try {
            if (o[k] === undef || o[k] === null || k === "addEventListener") {
              o[k] = elementKit[k];
            }
          } catch (e) {
          }
        }
      }
    }
    return o;
  }

  /* ---------------------------------- elements: what old IE lacks */

  function nextEl(n) {
    for (n = n.nextSibling; n && (n.nodeType !== 1); n = n.nextSibling) {
    }
    return n || null;
  }

  function prevEl(n) {
    for (n = n.previousSibling; n && (n.nodeType !== 1); n = n.previousSibling) {
    }
    return n || null;
  }

  function firstEl(n) {
    for (n = n.firstChild; n && (n.nodeType !== 1); n = n.nextSibling) {
    }
    return n || null;
  }

  function lastEl(n) {
    for (n = n.lastChild; n && (n.nodeType !== 1); n = n.previousSibling) {
    }
    return n || null;
  }

  function countEl(n) {
    var c = 0;
    for (n = n.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 1) {
        c++;
      }
    }
    return c;
  }

  /* textContent: every text inside, as the standard says (innerText
     adds line breaks and leaves some out) */
  function textOf(n) {
    var out = [];
    function walk(p) {
      var c;
      if (p.nodeName === "SCRIPT") { /* IE keeps no text node in it */
        out.push(p.text);
        return;
      }
      for (c = p.firstChild; c; c = c.nextSibling) {
        if ((c.nodeType === 3) || (c.nodeType === 4)) {
          out.push(c.nodeValue);
        } else if (c.nodeType === 1) {
          walk(c);
        }
      }
    }
    if ((n.nodeType === 9) || (n.nodeType === 10)) {
      return null;
    }
    if ((n.nodeType !== 1) && (n.nodeType !== 11)) {
      return n.nodeValue;
    }
    if ((n.nodeName === "STYLE") && n.styleSheet) {
      return n.styleSheet.cssText;
    }
    walk(n);
    return out.join("");
  }

  function setTextOf(n, v) {
    v = (v === null || v === undef) ? "" : String(v);
    if ((n.nodeType !== 1) && (n.nodeType !== 11)) {
      if (n.nodeType !== 9) {
        n.nodeValue = v;
      }
      return;
    }
    if (n.nodeName === "SCRIPT") {
      n.text = v;
      return;
    }
    if ((n.nodeName === "STYLE") && n.styleSheet) {
      n.styleSheet.cssText = v;
      return;
    }
    while (n.firstChild) {
      n.removeChild(n.firstChild);
    }
    if (v !== "") {
      n.appendChild((n.ownerDocument || doc).createTextNode(v));
    }
  }

  /* append(a, "text", b): strings become text nodes, one fragment */
  function nodesOf(args, owner) {
    var d = owner.ownerDocument || doc, frag, i, a;
    if (args.length === 1 && args[0] && args[0].nodeType) {
      return args[0];
    }
    frag = d.createDocumentFragment();
    for (i = 0; i < args.length; i++) {
      a = args[i];
      frag.appendChild((a && a.nodeType) ? a : d.createTextNode(String(a)));
    }
    return frag;
  }

  var childNodeMethods = {
    append: function () {
      this.appendChild(nodesOf(arguments, this));
    },
    prepend: function () {
      this.insertBefore(nodesOf(arguments, this), this.firstChild);
    },
    before: function () {
      if (this.parentNode) {
        this.parentNode.insertBefore(nodesOf(arguments, this), this);
      }
    },
    after: function () {
      if (this.parentNode) {
        this.parentNode.insertBefore(nodesOf(arguments, this), this.nextSibling);
      }
    },
    replaceWith: function () {
      if (this.parentNode) {
        this.parentNode.replaceChild(nodesOf(arguments, this), this);
      }
    },
    remove: function () {
      if (this.parentNode) {
        this.parentNode.removeChild(this);
      }
    }
  };

  function byClassName(root, names) {
    var want = String(names).replace(/^\s+|\s+$/g, "").split(/\s+/);
    var all = root.getElementsByTagName("*"), out = [], i, j, c, ok;
    if (want.length === 1 && want[0] === "") {
      return out;
    }
    for (i = 0; i < all.length; i++) {
      if (all[i].nodeType !== 1) {
        continue; /* IE6-8 count comments in "*" */
      }
      c = " " + String(all[i].className).replace(/[\t\r\n\f]/g, " ") + " ";
      ok = true;
      for (j = 0; ok && (j < want.length); j++) {
        ok = c.indexOf(" " + want[j] + " ") >= 0;
      }
      if (ok) {
        out.push(all[i]);
      }
    }
    return out;
  }

  /* ------------------------------ a small selector engine, for IE6/7 */

  /*
   * IE8 has querySelectorAll; IE6 and IE7 have nothing. This one knows
   * tag, #id, .class, [a] [a=v] [a~=v] [a|=v] [a^=v] [a$=v] [a*=v], the
   * combinators " " > + ~, a list with commas, and :first-child
   * :last-child :only-child :nth-child() :nth-last-child() :first-of-type
   * :last-of-type :not() :empty :checked :disabled :enabled :root.
   */
  var selCache = {};

  function selError(text) {
    var e = new Error("'" + text + "' is not a valid selector");
    e.name = "SyntaxError";
    return e;
  }

  function selParse(text) {
    var key = "$" + text, groups = [], parts = [], cur = null, comb = " ";
    var rest = String(text).replace(/^\s+|\s+$/g, ""), m, a;
    function compound() {
      if (!cur) {
        cur = { comb: comb, tag: "*", id: null, cls: [], attrs: [], pseudo: [] };
        parts.push(cur);
      }
      return cur;
    }
    if (hasOwn.call(selCache, key)) {
      return selCache[key];
    }
    if (rest === "") {
      throw selError(text);
    }
    while (rest.length) {
      if ((m = /^\s*,\s*/.exec(rest))) {
        if (!cur) {
          throw selError(text);
        }
        groups.push(parts);
        parts = [];
        cur = null;
        comb = " ";
      } else if ((m = /^\s*([>+~])\s*/.exec(rest))) {
        if (!cur) {
          throw selError(text);
        }
        cur = null;
        comb = m[1];
      } else if ((m = /^\s+/.exec(rest))) {
        cur = null;
        comb = " ";
      } else if ((m = /^(\*|[A-Za-z][\w\-]*)/.exec(rest))) {
        if (cur) {
          throw selError(text);
        }
        compound().tag = m[1].toUpperCase();
      } else if ((m = /^#([\w\-]+)/.exec(rest))) {
        compound().id = m[1];
      } else if ((m = /^\.([\w\-]+)/.exec(rest))) {
        compound().cls.push(m[1]);
      } else if ((m = /^\[\s*([\w\-:]+)\s*(?:([~|\^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+))\s*)?\]/.exec(rest))) {
        /* JScript gives "" for a group that did not take part */
        a = { name: m[1], op: m[2] || "", v: m[3] || m[4] || m[5] || "" };
        compound().attrs.push(a);
      } else if ((m = /^:([\w\-]+)(?:\(\s*([^()]*(?:\([^()]*\))?[^()]*?)\s*\))?/.exec(rest))) {
        compound().pseudo.push({ name: m[1].toLowerCase(), arg: m[2] || "" });
      } else {
        throw selError(text);
      }
      if (!m[0].length) {
        throw selError(text);
      }
      rest = rest.substring(m[0].length);
    }
    if (!cur) {
      throw selError(text);
    }
    groups.push(parts);
    selCache[key] = groups;
    return groups;
  }

  function selAttr(el, name) {
    var n, v, low = name.toLowerCase();
    if (low === "class") {
      return el.className ? String(el.className) : null;
    }
    if (low === "for") {
      return el.htmlFor ? String(el.htmlFor) : null;
    }
    if (low === "style") {
      return el.style.cssText ? String(el.style.cssText) : null;
    }
    try {
      n = el.getAttributeNode(name);
    } catch (e) {
      n = null;
    }
    if (!n || !n.specified) {
      return null;
    }
    try {
      v = el.getAttribute(name, 2); /* 2: href as written, not resolved */
    } catch (e2) {
      v = n.nodeValue;
    }
    return (v === null || v === undef) ? String(n.nodeValue) : String(v);
  }

  /* :nth-child(an+b): is the 1-based index i one of them */
  function selNth(arg, i) {
    var m, a, b;
    arg = arg.replace(/\s+/g, "").toLowerCase();
    if (arg === "odd") {
      arg = "2n+1";
    } else if (arg === "even") {
      arg = "2n";
    }
    if (/^[+\-]?\d+$/.test(arg)) {
      return i === parseInt(arg, 10);
    }
    m = /^([+\-]?\d*)n([+\-]\d+)?$/.exec(arg);
    if (!m) {
      throw selError(":nth-child(" + arg + ")");
    }
    a = (m[1] === "" || m[1] === "+") ? 1 : (m[1] === "-") ? -1 : parseInt(m[1], 10);
    b = m[2] ? parseInt(m[2], 10) : 0;
    if (a === 0) {
      return i === b;
    }
    return ((i - b) / a >= 0) && ((i - b) % a === 0);
  }

  function selIndex(el, fromEnd, sameType) {
    var i = 1, n = el;
    while ((n = fromEnd ? nextEl(n) : prevEl(n))) {
      if (!sameType || (n.nodeName === el.nodeName)) {
        i++;
      }
    }
    return i;
  }

  function selPseudo(el, p) {
    var c;
    switch (p.name) {
    case "first-child": return !prevEl(el);
    case "last-child": return !nextEl(el);
    case "only-child": return !prevEl(el) && !nextEl(el);
    case "first-of-type": return selIndex(el, false, true) === 1;
    case "last-of-type": return selIndex(el, true, true) === 1;
    case "nth-child": return selNth(p.arg, selIndex(el, false, false));
    case "nth-last-child": return selNth(p.arg, selIndex(el, true, false));
    case "nth-of-type": return selNth(p.arg, selIndex(el, false, true));
    case "not": return !selMatches(el, p.arg);
    case "root": return el === (el.ownerDocument || doc).documentElement;
    case "checked": return el.checked === true || el.selected === true;
    case "disabled": return el.disabled === true;
    case "enabled": return el.disabled === false;
    case "empty":
      for (c = el.firstChild; c; c = c.nextSibling) {
        if ((c.nodeType === 1) || ((c.nodeType === 3) && c.nodeValue.length)) {
          return false;
        }
      }
      return true;
    case "hover": case "focus": case "active": case "visited": case "link":
      return false; /* states a script snapshot cannot see */
    }
    throw selError(":" + p.name);
  }

  function selCompound(el, c) {
    var i, a, v, cls;
    if (el.nodeType !== 1) {
      return false;
    }
    if ((c.tag !== "*") && (String(el.nodeName).toUpperCase() !== c.tag)) {
      return false;
    }
    if ((c.id !== null) && (el.id !== c.id)) {
      return false;
    }
    if (c.cls.length) {
      cls = " " + String(el.className).replace(/[\t\r\n\f]/g, " ") + " ";
      for (i = 0; i < c.cls.length; i++) {
        if (cls.indexOf(" " + c.cls[i] + " ") < 0) {
          return false;
        }
      }
    }
    for (i = 0; i < c.attrs.length; i++) {
      a = c.attrs[i];
      v = selAttr(el, a.name);
      if (v === null) {
        return false;
      }
      if ((a.op === "=" && v !== a.v) ||
          (a.op === "~=" && (" " + v + " ").indexOf(" " + a.v + " ") < 0) ||
          (a.op === "|=" && v !== a.v && v.indexOf(a.v + "-") !== 0) ||
          (a.op === "^=" && (a.v === "" || v.indexOf(a.v) !== 0)) ||
          (a.op === "$=" && (a.v === "" || v.substring(v.length - a.v.length) !== a.v)) ||
          (a.op === "*=" && (a.v === "" || v.indexOf(a.v) < 0))) {
        return false;
      }
    }
    for (i = 0; i < c.pseudo.length; i++) {
      if (!selPseudo(el, c.pseudo[i])) {
        return false;
      }
    }
    return true;
  }

  /* right to left: parts[i] is el, then what its combinator asks for */
  function selParts(el, parts, i) {
    var comb;
    if (!selCompound(el, parts[i])) {
      return false;
    }
    if (i === 0) {
      return true;
    }
    comb = parts[i].comb;
    if (comb === ">") {
      el = el.parentNode;
      return !!el && (el.nodeType === 1) && selParts(el, parts, i - 1);
    }
    if (comb === "+") {
      el = prevEl(el);
      return !!el && selParts(el, parts, i - 1);
    }
    if (comb === "~") {
      for (el = prevEl(el); el; el = prevEl(el)) {
        if (selParts(el, parts, i - 1)) {
          return true;
        }
      }
      return false;
    }
    for (el = el.parentNode; el && (el.nodeType === 1); el = el.parentNode) {
      if (selParts(el, parts, i - 1)) {
        return true;
      }
    }
    return false;
  }

  function selMatches(el, text) {
    var g = selParse(text), i;
    for (i = 0; i < g.length; i++) {
      if (selParts(el, g[i], g[i].length - 1)) {
        return true;
      }
    }
    return false;
  }

  /* in document order, as querySelectorAll gives them */
  function selAll(root, text, one) {
    var g = selParse(text), out = [], all, i, j, el;
    var tag = (g.length === 1) ? g[0][g[0].length - 1].tag : "*";
    all = root.getElementsByTagName(tag);
    for (i = 0; i < all.length; i++) {
      el = all[i];
      if (el.nodeType !== 1) {
        continue;
      }
      for (j = 0; j < g.length; j++) {
        if (selParts(el, g[j], g[j].length - 1)) {
          out.push(el);
          if (one) {
            return out;
          }
          break;
        }
      }
    }
    out.item = function (k) { return this[k] || null; };
    return out;
  }

  function inherits(C, P) {
    var names, i, n, d;
    if (P !== null && !isFn(P)) {
      throw new TypeError("Class extends value " + P + " is not a constructor or null");
    }
    C.prototype = create(P === null ? null : P.prototype);
    hide(C.prototype, "constructor", C);
    if (P === null) {
      return;
    }
    if (setProto) {
      setProto(C, P);
      return;
    }
    /* statics, copied: no live link before IE11 */
    names = canDefine ? OC.getOwnPropertyNames(P) : allOwnKeys(P);
    for (i = 0; i < names.length; i++) {
      n = names[i];
      if (n === "prototype" || n === "length" || n === "name" ||
          n === "arguments" || n === "caller" || hasOwn.call(C, n)) {
        continue;
      }
      if (canDefine) {
        d = nativeGOPD(P, n);
        if (d) {
          nativeDefine(C, n, d);
        }
      } else {
        C[n] = P[n];
      }
    }
  }

  /* `class E extends Error`: Error(...) ignores `this`, so copy what it made */
  var errorTypes = [Error, TypeError, RangeError, SyntaxError, ReferenceError,
    EvalError, URIError];
  var errorBases = [];
  function base(B) {
    var i;
    for (i = 0; i < errorTypes.length; i++) {
      if (B === errorTypes[i]) {
        if (!errorBases[i]) {
          errorBases[i] = (function (E) {
            var F = function () {
              var e = E.apply(this, arguments);
              this.message = e.message;
              if (e.stack !== undef) {
                this.stack = e.stack;
              }
              if (e.number !== undef) {
                this.number = e.number;
                this.description = e.description;
              }
            };
            F.prototype = E.prototype;
            return F;
          }(B));
        }
        return errorBases[i];
      }
    }
    return B;
  }

  /* ============================================== regular expressions */

  /* \p{...} classes, roughly, for engines without them */
  var uniClasses = {
    L: "A-Za-z\\u00AA\\u00B5\\u00BA\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02C1\\u0370-\\u03FF\\u0400-\\u052F\\u0531-\\u0587\\u05D0-\\u05EA\\u0620-\\u064A\\u0904-\\u0939\\u0E01-\\u0E30\\u1E00-\\u1FFF\\u3040-\\u30FF\\u3400-\\u4DBF\\u4E00-\\u9FFF\\uAC00-\\uD7A3",
    Lu: "A-Z\\u00C0-\\u00D6\\u00D8-\\u00DE\\u0391-\\u03A9\\u0410-\\u042F",
    Ll: "a-z\\u00DF-\\u00F6\\u00F8-\\u00FF\\u03B1-\\u03C9\\u0430-\\u044F",
    N: "0-9\\u00B2\\u00B3\\u00B9\\u00BC-\\u00BE\\u0660-\\u0669\\u06F0-\\u06F9\\u0966-\\u096F\\uFF10-\\uFF19",
    Nd: "0-9\\u0660-\\u0669\\u06F0-\\u06F9\\u0966-\\u096F\\uFF10-\\uFF19",
    P: "!-#%-*,-\\/:;?@\\[-\\]_{}\\u00A1\\u00A7\\u00AB\\u00B6\\u00B7\\u00BB\\u00BF\\u2010-\\u2027\\u2030-\\u205E\\u3001-\\u3003\\u3008-\\u3011",
    S: "$+<->^`|~\\u00A2-\\u00A6\\u00A8\\u00A9\\u00AC\\u00AE-\\u00B1\\u00B4\\u00D7\\u00F7\\u02C2-\\u02C5\\u20A0-\\u20C0\\u2100-\\u214F\\u2190-\\u23FF\\u2500-\\u27BF",
    Z: " \\u00A0\\u1680\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000",
    Zs: " \\u00A0\\u1680\\u2000-\\u200A\\u202F\\u205F\\u3000",
    White_Space: "\\s"
  };
  uniClasses.Letter = uniClasses.L;
  uniClasses.Alphabetic = uniClasses.L;
  uniClasses.Uppercase_Letter = uniClasses.Lu;
  uniClasses.Lowercase_Letter = uniClasses.Ll;
  uniClasses.Number = uniClasses.N;
  uniClasses.Punctuation = uniClasses.P;
  uniClasses.Symbol = uniClasses.S;

  /* a modern pattern in old words: named groups, s flag, \u{}, \p{} */
  function reSource(src, dotall) {
    var out = "", i = 0, c, j, name, names = [], groups = 0, inClass = false;
    var cls, k, n = src.length;
    for (k = 0; k < n; k++) {
      c = src.charAt(k);
      if (c === "\\") {
        k++;
      } else if (c === "[") {
        inClass = true;
      } else if (c === "]") {
        inClass = false;
      } else if (c === "(" && !inClass) {
        if (src.charAt(k + 1) !== "?") {
          groups++;
        } else if (src.charAt(k + 2) === "<" && src.charAt(k + 3) !== "=" &&
                   src.charAt(k + 3) !== "!") {
          groups++;
          names.push([src.substring(k + 3, src.indexOf(">", k)), groups]);
        }
      }
    }
    inClass = false;
    while (i < n) {
      c = src.charAt(i);
      if (c === "\\") {
        var e = src.charAt(i + 1);
        if (e === "k" && src.charAt(i + 2) === "<") {
          j = src.indexOf(">", i);
          name = src.substring(i + 3, j);
          for (k = 0; k < names.length; k++) {
            if (names[k][0] === name) {
              out += "\\" + names[k][1];
            }
          }
          i = j + 1;
          continue;
        }
        if (e === "u" && src.charAt(i + 2) === "{") {
          j = src.indexOf("}", i);
          var cp = parseInt(src.substring(i + 3, j), 16), hex = function (v) {
            return "\\u" + ("0000" + v.toString(16)).slice(-4);
          };
          if (cp >= 0x10000) {
            cp -= 0x10000;
            out += hex(0xD800 + (cp >> 10)) + hex(0xDC00 + (cp & 0x3FF));
          } else {
            out += hex(cp);
          }
          i = j + 1;
          continue;
        }
        if ((e === "p" || e === "P") && src.charAt(i + 2) === "{") {
          j = src.indexOf("}", i);
          name = src.substring(i + 3, j);
          if (name.indexOf("=") >= 0) {
            name = name.substring(name.indexOf("=") + 1);
          }
          cls = hasOwn.call(uniClasses, name) ? uniClasses[name] : "\\s\\S";
          if (inClass) {
            out += e === "p" ? cls : "";
          } else {
            out += (e === "p" ? "[" : "[^") + cls + "]";
          }
          i = j + 1;
          continue;
        }
        out += c + e;
        i += 2;
        continue;
      }
      if (c === "[") {
        inClass = true;
      } else if (c === "]") {
        inClass = false;
      }
      if (c === "(" && !inClass && src.charAt(i + 1) === "?" &&
          src.charAt(i + 2) === "<" && src.charAt(i + 3) !== "=" &&
          src.charAt(i + 3) !== "!") {
        out += "(";
        i = src.indexOf(">", i) + 1;
        continue;
      }
      if (c === "." && dotall && !inClass) {
        out += "[\\s\\S]";
      } else {
        out += c;
      }
      i++;
    }
    return out;
  }

  /* new RegExp(pattern, flags) for the old engine: u y d v dropped */
  var NativeRegExp = RegExp;
  function re(p, f) {
    var src, keep = "", dotall = false, i, c;
    if (p instanceof NativeRegExp) {
      src = p.source;
      if (f === undef) {
        f = (p.global ? "g" : "") + (p.ignoreCase ? "i" : "") +
          (p.multiline ? "m" : "");
      }
    } else {
      src = p === undef ? "(?:)" : String(p);
    }
    f = f === undef ? "" : String(f);
    if (!FORCE) {
      try {
        return new NativeRegExp(src, f);
      } catch (e) {
      }
    }
    for (i = 0; i < f.length; i++) {
      c = f.charAt(i);
      if (c === "g" || c === "i" || c === "m") {
        keep += c;
      } else if (c === "s") {
        dotall = true;
      }
    }
    return new NativeRegExp(reSource(src, dotall), keep);
  }

  /* ================================= generators and async functions */

  /*
   * A translated generator body is a function of a context: it runs from
   * location ctx.n until it returns (a yield: the value returned), or it
   * ends at "end". Try blocks are [try, catch, finally, after] locations;
   * a throw finds the innermost one around ctx.p, the location running.
   * (After regenerator, by Facebook, MIT licensed.)
   */
  var GO_ON = {};

  function Ctx(tries) {
    var i, l, e;
    this.n = 0;
    this.p = 0;
    this.sent = undef;
    this.dv = undef;
    this.done = false;
    this.method = "next";
    this.arg = undef;
    this.rval = undef;
    this.delegate = null;
    this.entries = [{ tryLoc: "root", completion: { type: "normal" } }];
    for (i = 0; i < tries.length; i++) {
      l = tries[i];
      e = { tryLoc: l[0], afterLoc: l[3], completion: { type: "normal" } };
      if (l[1] >= 0) {
        e.catchLoc = l[1];
      }
      if (l[2] >= 0) {
        e.finallyLoc = l[2];
      }
      this.entries.push(e);
    }
  }

  var CTX = Ctx.prototype;

  CTX.stop = function () {
    var root = this.entries[0].completion;
    this.done = true;
    if (root.type === "throw") {
      throw root.arg;
    }
    return this.rval;
  };

  CTX.dispatch = function (exception) {
    var ctx = this, i, entry, record, hasCatch, hasFinally;
    function handle(loc, caught) {
      record.type = "throw";
      record.arg = exception;
      ctx.n = loc;
      if (caught) {
        ctx.method = "next";
        ctx.arg = undef;
      }
      return !!caught;
    }
    if (this.done) {
      throw exception;
    }
    for (i = this.entries.length - 1; i >= 0; i--) {
      entry = this.entries[i];
      record = entry.completion;
      if (entry.tryLoc === "root") {
        return handle("end");
      }
      if (entry.tryLoc <= this.p) {
        hasCatch = hasOwn.call(entry, "catchLoc");
        hasFinally = hasOwn.call(entry, "finallyLoc");
        if (hasCatch && this.p < entry.catchLoc) {
          return handle(entry.catchLoc, true);
        }
        if (hasFinally && this.p < entry.finallyLoc) {
          return handle(entry.finallyLoc);
        }
      }
    }
  };

  /* return / break through finally blocks */
  CTX.a = function (type, arg) {
    var i, entry, fin = null, record;
    for (i = this.entries.length - 1; i >= 0; i--) {
      entry = this.entries[i];
      if (entry.tryLoc <= this.p && hasOwn.call(entry, "finallyLoc") &&
          this.p < entry.finallyLoc) {
        fin = entry;
        break;
      }
    }
    if (fin && type === "b" && fin.tryLoc <= arg && arg <= fin.finallyLoc) {
      fin = null; /* the jump stays inside that try */
    }
    record = fin ? fin.completion : {};
    record.type = type;
    record.arg = arg;
    if (fin) {
      this.method = "next";
      this.n = fin.finallyLoc;
      return GO_ON;
    }
    return this.complete(record);
  };

  CTX.complete = function (record, afterLoc) {
    if (record.type === "throw") {
      throw record.arg;
    }
    if (record.type === "b") {
      this.n = record.arg;
    } else if (record.type === "r") {
      this.rval = this.arg = record.arg;
      this.method = "return";
      this.n = "end";
    } else if (record.type === "normal" && afterLoc !== undef) {
      this.n = afterLoc;
    }
    return GO_ON;
  };

  /* the end of a finally block: go on with what was interrupted */
  CTX.fin = function (finallyLoc) {
    var i, entry;
    for (i = this.entries.length - 1; i >= 0; i--) {
      entry = this.entries[i];
      if (entry.finallyLoc === finallyLoc) {
        this.complete(entry.completion, entry.afterLoc);
        entry.completion = { type: "normal" };
        return GO_ON;
      }
    }
  };

  /* the exception a catch block gets */
  CTX.ex = function (tryLoc) {
    var i, entry, record, thrown;
    for (i = this.entries.length - 1; i >= 0; i--) {
      entry = this.entries[i];
      if (entry.tryLoc === tryLoc) {
        record = entry.completion;
        if (record.type === "throw") {
          thrown = record.arg;
          entry.completion = { type: "normal" };
        }
        return thrown;
      }
    }
    throw new Error("illegal catch attempt");
  };

  /* yield* iterable */
  CTX.d = function (iterable) {
    this.delegate = it(iterable);
    if (this.method === "next") {
      this.arg = undef;
    }
    return GO_ON;
  };

  function viaDelegate(ctx) {
    var iter = ctx.delegate, method = iter[ctx.method], info;
    if (method === undef) {
      ctx.delegate = null;
      if (ctx.method === "throw") {
        closeIterator(iter);
        ctx.arg = new TypeError("The iterator does not provide a 'throw' method");
      }
      return GO_ON;
    }
    try {
      info = method.call(iter, ctx.arg);
    } catch (e) {
      ctx.method = "throw";
      ctx.arg = e;
      ctx.delegate = null;
      return GO_ON;
    }
    if (!isObj(info)) {
      ctx.method = "throw";
      ctx.arg = new TypeError("iterator result is not an object");
      ctx.delegate = null;
      return GO_ON;
    }
    if (!info.done) {
      return info; /* passed on as our own yield */
    }
    ctx.dv = info.value;
    if (ctx.method !== "return") {
      ctx.method = "next";
      ctx.arg = undef;
    }
    ctx.delegate = null;
    return GO_ON;
  }

  function Generator(body, tries) {
    var ctx = new Ctx(tries), state = 0; /* 0 new, 1 paused, 2 running, 3 done */
    this._invoke = function (method, arg) {
      var r, value;
      if (state === 2) {
        throw new TypeError("Generator is already running");
      }
      if (state === 3) {
        if (method === "throw") {
          throw arg;
        }
        return step(true, method === "return" ? arg : undef);
      }
      ctx.method = method;
      ctx.arg = arg;
      while (true) {
        if (ctx.delegate) {
          r = viaDelegate(ctx);
          if (r !== GO_ON) {
            return r;
          }
        }
        if (ctx.method === "next") {
          ctx.sent = ctx.arg;
        } else if (ctx.method === "throw") {
          if (state === 0) {
            state = 3;
            throw ctx.arg;
          }
          ctx.dispatch(ctx.arg);
        } else if (ctx.method === "return") {
          ctx.a("r", ctx.arg);
        }
        state = 2;
        try {
          value = body(ctx);
        } catch (e) {
          /* found a catch or finally (or ends) on the next round */
          state = 3;
          ctx.method = "throw";
          ctx.arg = e;
          continue;
        }
        state = ctx.done ? 3 : 1;
        if (value === GO_ON) {
          continue;
        }
        return step(ctx.done, value);
      }
    };
  }

  var GP = Generator.prototype;
  GP.next = function (v) {
    return this._invoke("next", v);
  };
  GP["throw"] = function (e) {
    return this._invoke("throw", e);
  };
  GP["return"] = function (v) {
    return this._invoke("return", v);
  };
  GP.toString = function () {
    return "[object Generator]";
  };
  hide(GP, SYM_IT, function () { return this; });

  function gen(body, tries) {
    return new Generator(body, tries);
  }

  function async(body, tries) {
    var g = new Generator(body, tries), P = G.Promise;
    return new P(function (resolve, reject) {
      function go(method, arg) {
        var r;
        try {
          r = g._invoke(method, arg);
        } catch (e) {
          reject(e);
          return;
        }
        if (r.done) {
          resolve(r.value);
          return;
        }
        P.resolve(r.value).then(function (v) {
          go("next", v);
        }, function (e) {
          go("throw", e);
        });
      }
      go("next", undef);
    });
  }

  /* await inside an async generator (a plain value there is a yield) */
  function Aw(v) {
    this.v = v;
  }

  function AsyncGenerator(body, tries) {
    var g = new Generator(body, tries), queue = [], busy = false, P = G.Promise;
    function settle(ok, value) {
      var req = queue.shift();
      busy = false;
      (ok ? req.resolve : req.reject)(value);
      resume();
    }
    function run(method, arg) {
      var r;
      try {
        r = g._invoke(method, arg);
      } catch (e) {
        settle(false, e);
        return;
      }
      if (!r.done && r.value instanceof Aw) {
        P.resolve(r.value.v).then(function (v) {
          run("next", v);
        }, function (e) {
          run("throw", e);
        });
        return;
      }
      P.resolve(r.value).then(function (v) {
        settle(true, step(r.done, v));
      }, function (e) {
        if (r.done) {
          settle(false, e);
        } else {
          run("throw", e);
        }
      });
    }
    function resume() {
      if (!busy && queue.length > 0) {
        busy = true;
        run(queue[0].method, queue[0].arg);
      }
    }
    this._enqueue = function (method, arg) {
      return new P(function (resolve, reject) {
        queue.push({ method: method, arg: arg, resolve: resolve, reject: reject });
        resume();
      });
    };
  }

  var AGP = AsyncGenerator.prototype;
  AGP.next = function (v) {
    return this._enqueue("next", v);
  };
  AGP["throw"] = function (e) {
    return this._enqueue("throw", e);
  };
  AGP["return"] = function (v) {
    return this._enqueue("return", v);
  };
  hide(AGP, SYM_ASYNC_IT, function () { return this; });

  function agen(body, tries) {
    return new AsyncGenerator(body, tries);
  }

  /* for await: an async iterator, or a sync one whose values are awaited */
  function ait(x) {
    var f, i, P = G.Promise;
    if (x == null) {
      throw new TypeError(x + " is not async iterable");
    }
    f = x[SYM_ASYNC_IT];
    if (isFn(f)) {
      return f.call(x);
    }
    i = it(x);
    return {
      next: function (v) {
        var r = i.next(v);
        return P.resolve(r.value).then(function (value) {
          return step(r.done, value);
        });
      }
    };
  }

  /* for-in taken apart by a yield: the keys as they are now */
  function keys(o) {
    var out = [], k;
    for (k in o) {
      out.push(k);
    }
    return indexIterator(out, 1);
  }

  /* super.x: found from the parent's prototype, read with this */
  function sget(o, k, self) {
    var d, f;
    if (!canDefine) { /* the getter acc() kept, with this as the receiver */
      f = accessorOf(o, "$wvg_", k);
      return f ? f.call(self) : o[k];
    }
    while (o) {
      d = nativeGOPD(o, k);
      if (d) {
        return d.get ? d.get.call(self) : d.value;
      }
      o = OC.getPrototypeOf(o);
    }
    return undef;
  }

  function construct(F, a) {
    var T, o, r;
    switch (a.length) {
      case 0: return new F();
      case 1: return new F(a[0]);
      case 2: return new F(a[0], a[1]);
      case 3: return new F(a[0], a[1], a[2]);
      case 4: return new F(a[0], a[1], a[2], a[3]);
      case 5: return new F(a[0], a[1], a[2], a[3], a[4]);
      case 6: return new F(a[0], a[1], a[2], a[3], a[4], a[5]);
    }
    T = function () {};
    T.prototype = F.prototype;
    o = new T();
    r = F.apply(o, a);
    return isObj(r) ? r : o;
  }

  var tplCache = {};
  function tpl(id, cooked, raw) {
    if (!hasOwn.call(tplCache, id)) {
      hide(cooked, "raw", raw);
      if (canDefine && isFn(OC.freeze)) {
        OC.freeze(raw);
        OC.freeze(cooked);
      }
      tplCache[id] = cooked;
    }
    return tplCache[id];
  }

  W.arr = arr;
  W.it = it;
  W.close = closeIterator;
  W.rest = rest;
  W.assign = assign;
  W.acc = acc;
  W.g = getProp;
  W.s = setProp;
  W.u = updProp;
  W.d = dom;
  W.m = hide;
  W.p = hide;
  W.inherits = inherits;
  W.base = base;
  W.construct = construct;
  W.sget = sget;
  W.gen = gen;
  W.async = async;
  W.agen = agen;
  W.Aw = Aw;
  W.ait = ait;
  W.keys = keys;
  W.re = re;
  W.tpl = tpl;
  W.ownKeys = ownKeys;
  W.asyncIterator = SYM_ASYNC_IT;
  W.canDefine = canDefine;
  G.__wv = W;

  /* last: the DOM part uses everything above (the element kit, the
     selector engine) */
  if (doc && doc.documentElement) {
    try {
      domShims();
    } catch (e7) {
    }
  }
}(typeof window !== "undefined" ? window : this));
