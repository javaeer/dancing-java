#!/usr/bin/env node
import { createRequire as __djCreateRequire } from 'node:module'; const require = __djCreateRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap2 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar2 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq2 = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar2(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap2;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar2;
    exports.isSeq = isSeq2;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path2) {
      const ctrl = callVisitor(key, node, visitor, path2);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path2, ctrl);
        return visit_(key, ctrl, visitor, path2);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path2 = Object.freeze(path2.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path2);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path2 = Object.freeze(path2.concat(node));
          const ck = visit_("key", node.key, visitor, path2);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path2);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path2) {
      const ctrl = await callVisitor(key, node, visitor, path2);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path2, ctrl);
        return visitAsync_(key, ctrl, visitor, path2);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path2 = Object.freeze(path2.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path2);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path2 = Object.freeze(path2.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path2);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path2);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path2) {
      if (typeof visitor === "function")
        return visitor(key, node, path2);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path2);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path2);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path2);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path2);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path2);
      return void 0;
    }
    function replaceNode(key, path2, node) {
      const parent = path2[path2.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v, i) => toJS(v, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema[identity.MAP] : Symbol.iterator in Object(value) ? schema[identity.SEQ] : schema[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema, path2, value) {
      let v = value;
      for (let i = path2.length - 1; i >= 0; --i) {
        const k = path2[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v;
          v = a;
        } else {
          v = /* @__PURE__ */ new Map([[k, v]]);
        }
      }
      return createNode.createNode(v, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path2) => path2 == null || typeof path2 === "object" && !!path2[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema)
          copy.schema = schema;
        copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path2, value) {
        if (isEmptyPath(path2))
          this.add(value);
        else {
          const [key, ...rest] = path2;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path2) {
        const [key, ...rest] = path2;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path2, keepScalar) {
        const [key, ...rest] = path2;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path2) {
        const [key, ...rest] = path2;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path2, value) {
        const [key, ...rest] = path2;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j])
                return text;
              folds.push(j);
              escapedFolds[j] = true;
              end = j + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
        if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
          str += json.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json[i + 1]) {
            case "u":
              {
                str += json.slice(start, i);
                const code = json.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json.slice(start, i) + "\n\n";
                while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json.slice(start) : json;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
        inFlow,
        options: opt
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify2(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify2;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify2 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify2.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify2.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it of source.items)
          mergeValue(ctx, map, it);
      else if (Array.isArray(source))
        for (const it of source)
          mergeValue(ctx, map, it);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify2 = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify2.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema);
        if (identity.isNode(value))
          value = value.clone(schema);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify2 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify3 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify3(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify2.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str2);
      }
      let str;
      if (lines.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify2.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines.push(str);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it of items) {
        if (identity.isPair(it)) {
          if (it.key === key || it.key === k)
            return it;
          if (identity.isScalar(it.key) && it.key.value === k)
            return it;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema) {
        super(identity.MAP, schema);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema.sortMapEntries === "function") {
          map.items.sort(schema.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it = findPair(this.items, key);
        if (!it)
          return false;
        const del = this.items.splice(this.items.indexOf(it), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it = findPair(this.items, key);
        const node = it?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema) {
        super(identity.SEQ, schema);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it = this.items[idx];
        return !keepScalar && identity.isScalar(it) ? it.value : it;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it : String(i++);
              it = replacer.call(obj, key, it);
            }
            seq.items.push(createNode.createNode(it, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format: format2, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format2 && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer[i] = str.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str.substr(o, lineWidth);
          }
          str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it of iterable) {
          if (typeof replacer === "function")
            it = replacer.call(iterable, String(i++), it);
          let key, value;
          if (Array.isArray(it)) {
            if (it.length === 2) {
              key = it[0];
              value = it[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it}`);
          } else if (it && it instanceof Object) {
            const keys = Object.keys(it);
            if (keys.length === 1) {
              key = keys[0];
              value = it[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema) {
        super(schema);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema === "string" && schema || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify2 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify2.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify2.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify2.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt;
        let { version } = opt;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path2, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path2, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v = this.createNode(value, null, options);
        return new Pair.Pair(k, v);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path2) {
        if (Collection.isEmptyPath(path2)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path2) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path2, keepScalar) {
        if (Collection.isEmptyPath(path2))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path2, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path2) {
        if (Collection.isEmptyPath(path2))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path2) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path2, value) {
        if (Collection.isEmptyPath(path2)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path2), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path2, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt)
          this.schema = new Schema.Schema(Object.assign(opt, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st of key.end)
              if (st.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it of key.items) {
            for (const st of it.start)
              if (st.type === "newline")
                return true;
            if (it.sep) {
              for (const st of it.sep)
                if (st.type === "newline")
                  return true;
            }
            if (containsNewline(it.key) || containsNewline(it.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap2 = fc.start.source === "{";
      const fcName = isMap2 ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap2 ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap2 && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap2 && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap2 && !props.found && ctx.options.strict) {
              if (sep)
                for (const st of sep) {
                  if (st === valueProps.found)
                    break;
                  if (st.type === "newline") {
                    onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap2) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap2 ? "}" : "]";
      const [ce, ...ee] = fc.end;
      let cePos = offset;
      if (ce?.source === expectedEnd)
        cePos = ce.offset + ce.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce && ce.source.length !== 1)
          ee.unshift(ce);
      }
      if (ee.length > 0) {
        const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt = ctx.schema.knownTags[tagName];
        if (kt?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
          tag = kt;
        } else {
          if (kt) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content2 = lines[i][1];
        if (content2 === "" || content2 === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content2] = lines[i];
        if (content2 === "" || content2 === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content2.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content2] = lines[i];
        offset += indent.length + content2.length + 1;
        const crlf = content2[content2.length - 1] === "\r";
        if (crlf)
          content2 = content2.slice(0, -1);
        if (content2 && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content2.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content2;
          sep = "\n";
        } else if (indent.length > trimIndent || content2[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content2;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content2 === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content2;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict2, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict2 && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict2, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, strict2, onError);
      return {
        value,
        type: _type,
        comment: re.comment,
        range: [offset, valueEnd, re.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt = schema.knownTags[tagName];
      if (kt && !kt.collection) {
        schema.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
        return kt;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
      const tag = schema.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema[identity.SCALAR];
      if (schema.compat) {
        const compat = schema.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st = before[i];
          switch (st.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st.source.length;
              continue;
          }
          st = before[++i];
          while (st?.type === "space") {
            offset += st.source.length;
            st = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re.offset];
      if (re.comment)
        alias.comment = re.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re.comment)
        doc.comment = re.comment;
      doc.range = [offset, contentEnd, re.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it = dc.items[0];
            if (identity.isPair(it))
              it = it.key;
            const cb = it.commentBefore;
            it.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict2 = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict2, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict: strict2 } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he = source.indexOf("\n");
          const head = source.substring(0, he);
          const body = source.substring(he + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he = source.indexOf("\n");
      const head = source.substring(0, he);
      const body = source.substring(he + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st of end)
          switch (st.type) {
            case "space":
            case "comment":
              props.push(st);
              break;
            case "newline":
              props.push(st);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify2 = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st of token.end)
            res += st.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st of token.end)
              res += st.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st of start)
        res += st.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st of sep)
          res += st.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify2;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path2) => {
      let item = cst;
      for (const [field, index] of path2) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path2) => {
      const parent = visit.itemAtPath(cst, path2.slice(0, -1));
      const field = path2[path2.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path2, item, visitor) {
      let ctrl = visitor(item, path2);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path2.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path2);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path2) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar2 = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar2;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt = this.buffer.substr(offset, 3);
          if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter2 = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter2;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it = parent.items[parent.items.length - 1];
          return it.sep ?? it.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it of fc.items) {
          if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
            if (it.key)
              it.value = it.key;
            delete it.key;
            if (isFlowToken(it.value)) {
              if (it.value.end)
                arrayPushArray(it.value.end, it.sep);
              else
                it.value.end = it.sep;
            } else
              arrayPushArray(it.start, it.sep);
            delete it.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it = top.items[top.items.length - 1];
              if (it.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it.sep) {
                it.value = token;
              } else {
                Object.assign(it, { key: token, sep: [] });
                this.onKeyLine = !it.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it = top.items[top.items.length - 1];
              if (it.value)
                top.items.push({ start: [], value: token });
              else
                it.value = token;
              break;
            }
            case "flow-collection": {
              const it = top.items[top.items.length - 1];
              if (!it || it.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it.sep)
                it.value = token;
              else
                Object.assign(it, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it.sep && !it.value) {
            const nl = [];
            for (let i = 0; i < it.sep.length; ++i) {
              const st = it.sep[i];
              switch (st.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it.sep) {
                it.sep.push(this.sourceToken);
              } else {
                it.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it.sep && !it.explicitKey) {
                it.start.push(this.sourceToken);
                it.explicitKey = true;
              } else if (atNextItem || it.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it.explicitKey) {
                if (!it.sep) {
                  if (includesToken(it.start, "newline")) {
                    Object.assign(it, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it.start);
                  const key = it.key;
                  const sep = it.sep;
                  sep.push(this.sourceToken);
                  delete it.key;
                  delete it.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it.sep = it.sep.concat(start, this.sourceToken);
                } else {
                  it.sep.push(this.sourceToken);
                }
              } else {
                if (!it.sep) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else if (it.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs2 = this.flowScalar(this.type);
              if (atNextItem || it.value) {
                map.items.push({ start, key: fs2, sep: [] });
                this.onKeyLine = true;
              } else if (it.sep) {
                this.stack.push(fs2);
              } else {
                Object.assign(it, { key: fs2, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it.value) {
              const end = "end" in it.value ? it.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it.value || this.indent <= seq.indent)
              break;
            it.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it.value || includesToken(it.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it || it.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it || it.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it || it.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it.sep)
                it.sep.push(this.sourceToken);
              else
                it.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs2 = this.flowScalar(this.type);
              if (!it || it.value)
                fc.items.push({ start: [], key: fs2, sep: [] });
              else if (it.sep)
                this.stack.push(fs2);
              else
                Object.assign(it, { key: fs2, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st) => st.type === "newline" || st.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments4(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify2(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse;
    exports.parseAllDocuments = parseAllDocuments4;
    exports.parseDocument = parseDocument;
    exports.stringify = stringify2;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// scripts/dj-check.ts
import fs from "node:fs";
import path from "node:path";

// src/lib/ddlAnalyzer.ts
var MAX_DDL_BYTES = 256 * 1024;
var TOTAL_DDL_RULES = 8;
function stripSqlComments(sql) {
  return sql.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}
function getLineNumber(fullText, index) {
  return fullText.slice(0, Math.max(0, index)).split("\n").length;
}
function parseIndexColumns(body) {
  const results = [];
  const re = /(?:UNIQUE\s+)?(?:KEY|INDEX)\s+`?([a-zA-Z0-9_]+)`?\s*\(([^)]+)\)/gi;
  let m;
  while ((m = re.exec(body)) !== null) {
    const cols = m[2].split(",").map((c) => c.trim().replace(/`/g, "").split(/\s+/)[0].replace(/\(\d+\)$/, "").toLowerCase()).filter(Boolean);
    results.push({ name: m[1], cols, lineOffset: getLineNumber(body, m.index) - 1 });
  }
  return results;
}
function analyzeDdl(rawInput) {
  const notices = [];
  const findings = [];
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      statementCount: 0,
      lockingDdlCount: 0,
      tableNames: [],
      findings: [],
      notices: [],
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_DDL_RULES,
      totalRuleCount: TOTAL_DDL_RULES
    };
  }
  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_DDL_BYTES) {
    notices.push({
      level: "error",
      message: `SQL \u4F53\u79EF ${Math.round(byteLen / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_DDL_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\uFF0C\u8BF7\u4EC5\u7C98\u8D34\u5355\u6B21\u8FC1\u79FB\u811A\u672C\u3002`
    });
    return {
      statementCount: 0,
      lockingDdlCount: 0,
      tableNames: [],
      findings: [],
      notices,
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_DDL_RULES
    };
  }
  const cleanStatements = [];
  let cursor = 0;
  for (const rawPart of rawInput.split(";")) {
    const cleaned = stripSqlComments(rawPart).trim();
    const startLine = getLineNumber(rawInput, cursor);
    cursor += rawPart.length + 1;
    if (cleaned) cleanStatements.push({ text: cleaned, startLine });
  }
  const tableSet = /* @__PURE__ */ new Set();
  let lockingDdlCount = 0;
  for (const stmt of cleanStatements) {
    const sql = stmt.text;
    const createMatch = sql.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`?[a-zA-Z0-9_]+`?\.)?`?([a-zA-Z0-9_]+)`?\s*\(([\s\S]*)\)([\s\S]*)$/i);
    if (createMatch) {
      const table = createMatch[1];
      const body = createMatch[2];
      const tail = createMatch[3] ?? "";
      tableSet.add(table);
      const pkMatch = body.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
      const hasInlinePk = /\bPRIMARY\s+KEY\b/i.test(body);
      if (!pkMatch && !hasInlinePk) {
        findings.push({
          ruleId: "ddl-missing-pk",
          severity: "critical",
          group: "\u4E3B\u952E\u4E0E\u5B57\u7B26\u96C6",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u7F3A\u5C11\u663E\u5F0F\u4E3B\u952E\uFF08PRIMARY KEY\uFF09`,
          evidence: `CREATE TABLE ${table} \u672A\u5B9A\u4E49 PRIMARY KEY`,
          why: "InnoDB \u4F1A\u9690\u5F0F\u521B\u5EFA 6 \u5B57\u8282 ROWID \u805A\u7C07\u7D22\u5F15\uFF1B\u5728\u4E3B\u4ECE\u590D\u5236/\u884C\u683C\u5F0F\u540C\u6B65\u53CA Online DDL \u5DE5\u5177\uFF08gh-ost / pt-osc\uFF09\u4E0B\u6781\u6613\u5F15\u53D1\u5168\u8868\u626B\u63CF\u751A\u81F3\u65E0\u6CD5\u8FC1\u79FB\u3002",
          suggestionSql: `ALTER TABLE \`${table}\` ADD COLUMN id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST;`,
          verifyCmd: `SHOW CREATE TABLE \`${table}\`\\G`,
          relatedTopicId: "mysql"
        });
      }
      if (pkMatch) {
        const pkCol = pkMatch[1].split(",")[0].trim().replace(/`/g, "");
        const colDefRe = new RegExp(`(?:^|,|\\n)\\s*\`?${pkCol}\`?\\s+(VARCHAR|CHAR)\\s*\\(`, "i");
        if (colDefRe.test(body)) {
          findings.push({
            ruleId: "ddl-string-pk",
            severity: "warn",
            group: "\u4E3B\u952E\u4E0E\u5B57\u7B26\u96C6",
            table,
            line: stmt.startLine,
            title: `\u8868 ${table} \u4F7F\u7528\u5B57\u7B26\u578B\u4E3B\u952E\uFF08${pkCol}\uFF09\u5B58\u5728\u968F\u673A\u5199\u5165\u9875\u5206\u88C2\u98CE\u9669`,
            evidence: `PRIMARY KEY (${pkCol}) \u4E3A VARCHAR/CHAR`,
            why: "\u65E0\u5E8F\u5B57\u7B26\u4E32\u4E3B\u952E\uFF08\u5982 UUIDv4\uFF09\u4E0D\u4EC5\u5360\u7A7A\u95F4\uFF08\u8FD8\u4F1A\u653E\u5927\u6240\u6709\u4E8C\u7EA7\u7D22\u5F15\u53F6\u5B50\u8282\u70B9\u4F53\u79EF\uFF09\uFF0C\u800C\u4E14\u6BCF\u6B21\u63D2\u5165\u968F\u673A\u5199 B+ \u6811\u9875\uFF0C\u9020\u6210\u4E25\u91CD\u9875\u5206\u88C2\u4E0E\u788E\u7247\u3002",
            suggestionSql: `-- \u4F18\u5148\u4F7F\u7528 BIGINT UNSIGNED \u81EA\u589E / \u96EA\u82B1 / Leaf \u53CC Buffer\uFF0C\u6216\u91C7\u7528\u65F6\u95F4\u6709\u5E8F UUIDv7 BINARY(16)`,
            verifyCmd: `SELECT index_name, stat_value FROM mysql.innodb_index_stats WHERE table_name='${table}';`,
            relatedTopicId: "distid"
          });
        }
      }
      if (/CHARSET\s*=?\s*utf8\b(?!mb4)/i.test(tail) || /CHARACTER\s+SET\s+utf8\b(?!mb4)/i.test(tail)) {
        findings.push({
          ruleId: "ddl-utf8mb3",
          severity: "warn",
          group: "\u4E3B\u952E\u4E0E\u5B57\u7B26\u96C6",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u4F7F\u7528\u5DF2\u5F03\u7528\u7684 utf8\uFF083 \u5B57\u8282 utf8mb3\uFF09`,
          evidence: "DEFAULT CHARSET=utf8\uFF08\u65E0\u6CD5\u5B58\u50A8 4 \u5B57\u8282 Emoji \u4E0E\u751F\u50FB\u5B57\uFF09",
          why: "\u9047\u5230 Emoji\u3001\u751F\u50FB\u6C49\u5B57\u6216\u90E8\u5206\u56FD\u9645\u5B57\u7B26\u4F1A\u76F4\u63A5\u62A5 Incorrect string value \u5199\u5165\u5931\u8D25\uFF1BMySQL 8.0 \u5DF2\u660E\u786E\u5F03\u7528 utf8mb3\u3002",
          suggestionSql: `CREATE TABLE \`${table}\` (...) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;`,
          verifyCmd: `SHOW TABLE STATUS LIKE '${table}';`,
          relatedTopicId: "mysql"
        });
      }
      if (/\bTIMESTAMP\b/i.test(body)) {
        findings.push({
          ruleId: "ddl-timestamp-2038",
          severity: "info",
          group: "\u7C7B\u578B\u4E0E\u7EA6\u675F",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u5305\u542B TIMESTAMP \u5217\uFF08\u53D7 2038 \u5E74\u4E0A\u9650\u4E0E\u65F6\u533A\u9690\u5F0F\u8F6C\u6362\u5F71\u54CD\uFF09`,
          evidence: "\u5B58\u5728 TIMESTAMP \u5B57\u6BB5\u5B9A\u4E49",
          why: "MySQL TIMESTAMP \u4E0A\u9650\u4E3A 2038-01-19\uFF0C\u4E14\u67E5\u8BE2\u65F6\u53D7\u4F1A\u8BDD time_zone \u5F71\u54CD\uFF1B\u957F\u671F\u4E1A\u52A1/\u8BA2\u5355\u622A\u6B62\u65F6\u95F4\u63A8\u8350\u4F7F\u7528 DATETIME(3)\u3002",
          suggestionSql: `-- \u6539\u4E3A DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)`,
          verifyCmd: `SHOW VARIABLES LIKE '%time_zone%';`,
          relatedTopicId: "mysql"
        });
      }
      const floatMoney = body.match(/`?([a-zA-Z0-9_]*(?:amount|price|money|fee|balance)[a-zA-Z0-9_]*)`?\s+(FLOAT|DOUBLE)\b/i);
      if (floatMoney) {
        findings.push({
          ruleId: "ddl-float-money",
          severity: "critical",
          group: "\u7C7B\u578B\u4E0E\u7EA6\u675F",
          table,
          line: stmt.startLine,
          title: `\u91D1\u989D\u5B57\u6BB5 ${floatMoney[1]} \u4F7F\u7528\u4E86\u6D6E\u70B9\u7C7B\u578B ${floatMoney[2].toUpperCase()}`,
          evidence: `${table}.${floatMoney[1]} ${floatMoney[2]}`,
          why: "\u4E8C\u8FDB\u5236\u6D6E\u70B9\u6570\u65E0\u6CD5\u7CBE\u786E\u8868\u793A\u5341\u8FDB\u5236\u5C0F\u6570\uFF08\u5982 0.1 + 0.2 != 0.3\uFF09\uFF0C\u5BF9\u8D26\u4E0E\u7ED3\u7B97\u5FC5\u5B9A\u51FA\u73B0\u5206\u5398\u8BEF\u5DEE\u3002",
          suggestionSql: `-- \u91D1\u989D\u7EDF\u4E00\u4F7F\u7528 DECIMAL(14,2) \u6216\u4EE5\u300C\u5206\u300D\u4E3A\u5355\u4F4D\u7684 BIGINT`,
          verifyCmd: `SHOW COLUMNS FROM \`${table}\` LIKE '${floatMoney[1]}';`,
          relatedTopicId: "datavalidate"
        });
      }
      const indexes = parseIndexColumns(body);
      for (let i = 0; i < indexes.length; i++) {
        for (let j = 0; j < indexes.length; j++) {
          if (i === j) continue;
          const a = indexes[i];
          const b = indexes[j];
          if (a.cols.length < b.cols.length && a.cols.every((c, k) => b.cols[k] === c)) {
            findings.push({
              ruleId: "ddl-redundant-index",
              severity: "warn",
              group: "\u7D22\u5F15\u89C4\u8303",
              table,
              line: stmt.startLine + a.lineOffset,
              title: `\u5197\u4F59\u524D\u7F00\u7D22\u5F15\uFF1A${a.name}(${a.cols.join(",")}) \u5DF2\u88AB ${b.name}(${b.cols.join(",")}) \u8986\u76D6`,
              evidence: `\u6700\u5DE6\u524D\u7F00\u5B8C\u5168\u5305\u542B`,
              why: "\u5197\u4F59\u7D22\u5F15\u4E0D\u4F1A\u5E26\u6765\u989D\u5916\u7684\u67E5\u8BE2\u52A0\u901F\uFF0C\u5374\u4F1A\u8BA9\u6BCF\u6B21 INSERT/UPDATE/DELETE \u591A\u7EF4\u62A4\u4E00\u68F5 B+ \u6811\u5E76\u6D6A\u8D39 Buffer Pool\u3002",
              suggestionSql: `ALTER TABLE \`${table}\` DROP INDEX \`${a.name}\`;`,
              verifyCmd: `SELECT * FROM sys.schema_redundant_indexes WHERE table_name='${table}';`,
              relatedTopicId: "sqlplan"
            });
            break;
          }
        }
      }
      if (/\b(?:TINY|MEDIUM|LONG)?TEXT\b[^\n,]*\bDEFAULT\b/i.test(body)) {
        findings.push({
          ruleId: "ddl-text-default",
          severity: "warn",
          group: "\u7C7B\u578B\u4E0E\u7EA6\u675F",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u5BF9 TEXT \u5217\u8BBE\u7F6E\u4E86 DEFAULT \u503C\uFF08MySQL 8 \u4E4B\u524D\u6216\u975E\u8868\u8FBE\u5F0F\u4F1A\u62A5\u9519\uFF09`,
          evidence: "TEXT ... DEFAULT ...",
          why: "\u4F20\u7EDF MySQL \u4E0D\u5141\u8BB8 BLOB/TEXT \u5217\u8BBE\u7F6E\u975E NULL \u5E38\u91CF\u9ED8\u8BA4\u503C\uFF0C\u8DE8\u73AF\u5883\u6267\u884C\u8FC1\u79FB\u811A\u672C\u5BB9\u6613\u76F4\u63A5\u4E2D\u65AD\u3002",
          suggestionSql: `-- \u6539\u7528 VARCHAR(N) DEFAULT ''\uFF0C\u6216\u53BB\u6389 TEXT \u7684\u5B57\u9762\u91CF DEFAULT \u6539\u4E3A\u5141\u8BB8 NULL / \u5E94\u7528\u5C42\u515C\u5E95`,
          verifyCmd: `SELECT @@version;`,
          relatedTopicId: "flyway"
        });
      }
      continue;
    }
    const alterMatch = sql.match(/^ALTER\s+TABLE\s+(?:`?[a-zA-Z0-9_]+`?\.)?`?([a-zA-Z0-9_]+)`?\s+([\s\S]+)$/i);
    if (alterMatch) {
      const table = alterMatch[1];
      const action = alterMatch[2];
      tableSet.add(table);
      const hasOnlineAlgo = /ALGORITHM\s*=\s*(INSTANT|INPLACE)/i.test(action);
      const isRiskyCopy = /\b(MODIFY\s+COLUMN|CHANGE\s+COLUMN|CONVERT\s+TO\s+CHARACTER\s+SET|DROP\s+COLUMN)\b/i.test(action);
      const isAddIndexNoAlgo = /\bADD\s+(?:UNIQUE\s+)?(?:INDEX|KEY)\b/i.test(action) && !hasOnlineAlgo;
      if (isRiskyCopy && !hasOnlineAlgo) {
        lockingDdlCount++;
        findings.push({
          ruleId: "ddl-locking-alter",
          severity: "critical",
          group: "\u9501\u8868\u98CE\u9669",
          table,
          line: stmt.startLine,
          title: `\u9AD8\u5371 ALTER TABLE ${table} \u53EF\u80FD\u89E6\u53D1\u62F7\u8D1D\u91CD\u5EFA\u6216\u963B\u585E\u5199\u5165`,
          evidence: action.replace(/\s+/g, " ").slice(0, 72),
          why: "MODIFY/CHANGE \u5217\u7C7B\u578B\u6216\u5B57\u7B26\u96C6\u53CA\u90E8\u5206 DROP COLUMN \u64CD\u4F5C\u5F80\u5F80\u9700\u8981\u91CD\u5EFA\u6574\u5F20\u8868\u5E76\u6301\u6709 Metadata Lock\uFF0C\u5927\u8868\u4F1A\u76F4\u63A5\u62D6\u57AE\u5728\u7EBF\u5199\u5165\u4E0E\u8BFB\u67E5\u8BE2\u3002",
          suggestionSql: `-- \u5927\u8868\uFF08>= \u767E\u4E07\u884C\u6216\u6570 GB\uFF09\u52A1\u5FC5\u4F7F\u7528 gh-ost / pt-online-schema-change \u5E76\u6309 Expand-Contract \u5206\u4E24\u6B65\u53D1\u5E03\uFF1A
-- 1) \u65B0\u589E\u5F71\u5B50\u5217\uFF08ALGORITHM=INSTANT\uFF09 -> 2) \u53CC\u5199\u56DE\u586B -> 3) \u5207\u6362\u8BFB\u5199 -> 4) \u5EF6\u8FDF\u5220\u65E7\u5217`,
          verifyCmd: `ALTER TABLE \`${table}\` ..., ALGORITHM=INPLACE, LOCK=NONE; # \u9884\u53D1\u9A8C\u8BC1\u662F\u5426\u652F\u6301\u65E0\u9501`,
          relatedTopicId: "zerodowntime"
        });
      } else if (isAddIndexNoAlgo) {
        lockingDdlCount++;
        findings.push({
          ruleId: "ddl-index-no-algorithm",
          severity: "warn",
          group: "\u9501\u8868\u98CE\u9669",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u65B0\u589E\u7D22\u5F15\u672A\u663E\u5F0F\u58F0\u660E ALGORITHM=INPLACE, LOCK=NONE`,
          evidence: action.replace(/\s+/g, " ").slice(0, 72),
          why: "\u672A\u663E\u5F0F\u5199 LOCK=NONE \u65F6\uFF0C\u82E5\u56E0\u5386\u53F2\u7EA6\u675F\u6216\u7248\u672C\u5DEE\u5F02\u56DE\u9000\u4E3A\u9501\u8868\u62F7\u8D1D\uFF0C\u8FC1\u79FB\u811A\u672C\u4E0D\u4F1A\u7ACB\u5373\u5931\u8D25\u800C\u662F\u76F4\u63A5\u963B\u585E\u7EBF\u4E0A\u6D41\u91CF\u3002",
          suggestionSql: `${sql.replace(/;$/, "")}, ALGORITHM=INPLACE, LOCK=NONE;`,
          verifyCmd: `SHOW PROCESSLIST; # \u8FC1\u79FB\u671F\u6301\u7EED\u89C2\u5BDF Waiting for table metadata lock`,
          relatedTopicId: "zerodowntime"
        });
      }
    }
  }
  if (cleanStatements.length === 0) {
    notices.push({
      level: "warn",
      message: "\u672A\u8BC6\u522B\u5230 CREATE TABLE \u6216 ALTER TABLE \u8BED\u53E5\u3002\u652F\u6301 Flyway / Liquibase SQL \u8FC1\u79FB\u811A\u672C\u3002"
    });
  }
  const tableNames = Array.from(tableSet);
  const facts = {
    statementCount: cleanStatements.length,
    lockingDdlCount,
    tableNames
  };
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    statementCount: cleanStatements.length,
    lockingDdlCount,
    tableNames,
    findings,
    notices,
    facts,
    counts,
    passedRuleCount: Math.max(0, TOTAL_DDL_RULES - triggered),
    totalRuleCount: TOTAL_DDL_RULES
  };
}
function buildDdlNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (!result.facts && !hasError) {
    return {
      nodeId: "ddl",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_DDL_RULES,
      headline: "\u5F85\u8F7D\u5165 CREATE / ALTER TABLE SQL",
      findings: [],
      hasError: false
    };
  }
  const status = hasError ? "error" : result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass";
  const headline = hasError ? "SQL \u89E3\u6790\u8D85\u9650" : `${result.statementCount} \u6761\u8BED\u53E5 \xB7 \u9501\u8868\u98CE\u9669 ${result.lockingDdlCount}`;
  return {
    nodeId: "ddl",
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_DDL_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: `${f.table} (\u7B2C ${f.line} \u884C)`,
      title: f.title
    })),
    hasError
  };
}
function buildDdlMarkdownReport(result) {
  const lines = [
    "# MySQL DDL / \u8FC1\u79FB\u811A\u672C\u4F53\u68C0\u5355",
    "",
    `- \u89E3\u6790\u8BED\u53E5\u6570\uFF1A${result.statementCount} \xB7 \u6D89\u53CA\u8868\uFF1A${result.tableNames.join(", ") || "\u65E0"}`,
    `- \u9501\u8868\u98CE\u9669\u8BED\u53E5\uFF1A${result.lockingDdlCount}`,
    `- \u98CE\u9669\u7EDF\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    ""
  ];
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(
      `### [${label}] ${f.title}`,
      `- \u8868\uFF1A\`${f.table}\` \xB7 \u7B2C ${f.line} \u884C \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``,
      `- \u539F\u56E0\uFF1A${f.why}`,
      "",
      "```sql",
      f.suggestionSql,
      "```",
      ""
    );
  }
  return lines.join("\n");
}

// src/lib/depsAnalyzer.ts
var MAX_DEPS_BYTES = 512 * 1024;
var DEPS_TOTAL_RULES = 9;
function parseVersionNums(ver) {
  const m = ver.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
}
function versionLessThan(ver, target) {
  const nums = parseVersionNums(ver);
  if (!nums) return false;
  for (let i = 0; i < 3; i++) {
    if (nums[i] !== target[i]) return nums[i] < target[i];
  }
  return false;
}
function detectFormatAndParse(raw) {
  const deps = [];
  if (/<project[\s>]|<dependency[\s>]|<parent[\s>]/i.test(raw)) {
    const props = /* @__PURE__ */ new Map();
    const propBlockMatch = raw.match(/<properties>([\s\S]*?)<\/properties>/i);
    if (propBlockMatch) {
      const propRe = /<([A-Za-z0-9._-]+)>([^<]+)<\/\1>/g;
      let pm;
      while ((pm = propRe.exec(propBlockMatch[1])) !== null) {
        props.set(pm[1].trim(), pm[2].trim());
      }
    }
    const resolveVer = (v) => {
      const m = v.match(/^\$\{([^}]+)\}$/);
      return m ? props.get(m[1]) ?? v : v;
    };
    const blockRe = /<(dependency|parent)>([\s\S]*?)<\/\1>/gi;
    let bm;
    while ((bm = blockRe.exec(raw)) !== null) {
      const body = bm[2];
      const g = body.match(/<groupId>([^<]+)<\/groupId>/i)?.[1]?.trim() ?? "";
      const a = body.match(/<artifactId>([^<]+)<\/artifactId>/i)?.[1]?.trim() ?? "";
      const vRaw = body.match(/<version>([^<]+)<\/version>/i)?.[1]?.trim() ?? "";
      if (g && a) deps.push({ groupId: g, artifactId: a, version: resolveVer(vRaw) });
    }
    return { format: "maven-pom", deps };
  }
  if (/\b(?:implementation|api|compileOnly|runtimeOnly|testImplementation|id)\s*[('"]/.test(raw)) {
    const bootPlugin = raw.match(/org\.springframework\.boot['"]?\s*\)?\s*version\s*['"]([^'"]+)['"]/i);
    if (bootPlugin) {
      deps.push({
        groupId: "org.springframework.boot",
        artifactId: "spring-boot-starter-parent",
        version: bootPlugin[1]
      });
    }
    const coordRe = /['"]([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):([a-zA-Z0-9._+-]+)['"]/g;
    let cm;
    while ((cm = coordRe.exec(raw)) !== null) {
      deps.push({ groupId: cm[1], artifactId: cm[2], version: cm[3] });
    }
    return { format: "gradle", deps };
  }
  if (/^\s*\[(?:versions|libraries|plugins)\]/m.test(raw)) {
    const versions = /* @__PURE__ */ new Map();
    let section = "";
    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.replace(/#.*$/, "").trim();
      if (!line) continue;
      const secMatch = line.match(/^\[([a-zA-Z0-9_-]+)\]$/);
      if (secMatch) {
        section = secMatch[1].toLowerCase();
        continue;
      }
      if (section === "versions") {
        const vm = line.match(/^([A-Za-z0-9._-]+)\s*=\s*["']([^"']+)["']/);
        if (vm) versions.set(vm[1], vm[2]);
      } else if (section === "plugins") {
        if (/org\.springframework\.boot/i.test(line)) {
          const ref = line.match(/version\.ref\s*=\s*["']([^"']+)["']/)?.[1];
          const lit = line.match(/version\s*=\s*["']([^"']+)["']/)?.[1];
          const ver = (ref ? versions.get(ref) : lit) ?? "";
          if (ver) {
            deps.push({
              groupId: "org.springframework.boot",
              artifactId: "spring-boot-starter-parent",
              version: ver
            });
          }
        }
      } else if (section === "libraries") {
        const modMatch = line.match(/module\s*=\s*["']([^"':]+):([^"':]+)["']/);
        const grpMatch = line.match(/group\s*=\s*["']([^"']+)["']/);
        const nameMatch = line.match(/name\s*=\s*["']([^"']+)["']/);
        const refMatch = line.match(/version\.ref\s*=\s*["']([^"']+)["']/);
        const litVerMatch = line.match(/(?<![.])version\s*=\s*["']([^"']+)["']/);
        const shorthandMatch = line.match(/=\s*["']([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):([a-zA-Z0-9._+-]+)["']/);
        if (shorthandMatch) {
          deps.push({ groupId: shorthandMatch[1], artifactId: shorthandMatch[2], version: shorthandMatch[3] });
        } else if (modMatch) {
          const v = (refMatch ? versions.get(refMatch[1]) : litVerMatch?.[1]) ?? "";
          deps.push({ groupId: modMatch[1], artifactId: modMatch[2], version: v });
        } else if (grpMatch && nameMatch) {
          const v = (refMatch ? versions.get(refMatch[1]) : litVerMatch?.[1]) ?? "";
          deps.push({ groupId: grpMatch[1], artifactId: nameMatch[1], version: v });
        }
      }
    }
    return { format: "version-catalog", deps };
  }
  if (/[+|\\-]-\s*[a-zA-Z0-9._-]+:[a-zA-Z0-9._-]+:/.test(raw)) {
    const treeRe = /([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):(?:jar|war|pom):([a-zA-Z0-9._+-]+)/g;
    let tm;
    while ((tm = treeRe.exec(raw)) !== null) {
      deps.push({ groupId: tm[1], artifactId: tm[2], version: tm[3] });
    }
    return { format: "dependency-tree", deps };
  }
  return { format: "unknown", deps };
}
function analyzeDependencies(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      format: "unknown",
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (trimmed.length > MAX_DEPS_BYTES) {
    return {
      format: "unknown",
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: `\u4F9D\u8D56\u6E05\u5355\u8D85\u8FC7 ${Math.round(MAX_DEPS_BYTES / 1024)}KB \u4E0A\u9650\u3002` }]
    };
  }
  const { format: format2, deps } = detectFormatAndParse(trimmed);
  if (format2 === "unknown" || deps.length === 0) {
    return {
      format: format2,
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: "\u672A\u8BC6\u522B\u5230 Maven pom.xml\u3001Gradle \u6216 mvn dependency:tree \u4F9D\u8D56\u5750\u6807\u3002" }]
    };
  }
  const findings = [];
  let springBootMajor = null;
  let criticalBaselineCount = 0;
  const findAll = (pred) => deps.filter(pred);
  const bootEntries = findAll(
    (d) => d.groupId === "org.springframework.boot" && (d.artifactId === "spring-boot-starter-parent" || d.artifactId === "spring-boot-dependencies" || d.artifactId === "spring-boot") && Boolean(d.version)
  );
  if (bootEntries.length > 0) {
    const nums = parseVersionNums(bootEntries[0].version);
    if (nums) springBootMajor = nums[0];
  }
  const badLog4j2 = findAll(
    (d) => d.groupId === "org.apache.logging.log4j" && d.artifactId === "log4j-core" && Boolean(d.version) && versionLessThan(d.version, [2, 17, 1]) && parseVersionNums(d.version)?.[0] === 2
  );
  const badLog4j1 = findAll(
    (d) => d.groupId === "log4j" && d.artifactId === "log4j" && d.version.startsWith("1.")
  );
  if (badLog4j2.length > 0 || badLog4j1.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: "deps",
      ruleId: "deps-log4j-baseline",
      severity: "critical",
      group: "\u5DF2\u77E5\u9AD8\u5371\u57FA\u7EBF",
      location: "log4j",
      title: "\u547D\u4E2D Log4j \u5386\u53F2\u9AD8\u5371/EOL \u7248\u672C\u7EBF\uFF08\u9759\u6001\u57FA\u7EBF\u63D0\u793A\uFF09",
      evidence: [...badLog4j2, ...badLog4j1].map((d) => `${d.groupId}:${d.artifactId}:${d.version}`).join(", "),
      why: "Log4j 2.0\u20132.17.0 \u66FE\u66B4\u9732 JNDI/RCE/DoS \u6F0F\u6D1E\uFF08\u9759\u6001\u57FA\u7EBF\uFF09\uFF0CLog4j 1.x \u5DF2\u505C\u6B62\u5B89\u5168\u7EF4\u62A4\uFF1B\u5B8C\u6574 CVE \u5217\u8868\u4ECD\u9700 CI \u4FA7 Trivy/OWASP \u590D\u6838\u3002",
      remediation: "\u5347\u7EA7\u81F3 log4j-core 2.23+ \u6216\u7EDF\u4E00\u4F7F\u7528 Spring Boot \u7BA1\u7406\u7248\u672C\u7684 Logback\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=org.apache.logging.log4j,log4j",
      relatedTopicId: "security"
    });
  }
  const badFastjson = findAll(
    (d) => d.groupId === "com.alibaba" && d.artifactId === "fastjson" && Boolean(d.version) && versionLessThan(d.version, [1, 2, 83])
  );
  if (badFastjson.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: "deps",
      ruleId: "deps-fastjson1-baseline",
      severity: "critical",
      group: "\u5DF2\u77E5\u9AD8\u5371\u57FA\u7EBF",
      location: "com.alibaba:fastjson",
      title: "\u547D\u4E2D Fastjson 1.x < 1.2.83 \u9AD8\u5371\u53CD\u5E8F\u5217\u5316\u57FA\u7EBF",
      evidence: badFastjson.map((d) => `${d.artifactId}:${d.version}`).join(", "),
      why: "Fastjson 1.x \u4F4E\u4E8E 1.2.83 \u5B58\u5728\u5DF2\u77E5 autoType \u7ED5\u8FC7\u98CE\u9669\uFF0C\u4E14 1.x \u5DF2\u4E0D\u518D\u6F14\u8FDB\u65B0\u7279\u6027\u3002",
      remediation: "\u77ED\u671F\u81F3\u5C11\u5347\u7EA7\u81F3 1.2.83 \u5E76\u5F00\u542F safeMode\uFF0C\u4E2D\u957F\u671F\u8FC1\u79FB\u81F3 Jackson \u6216 fastjson2 2.0.50+\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=com.alibaba:fastjson",
      relatedTopicId: "security"
    });
  }
  const badCommons = findAll(
    (d) => d.groupId === "org.apache.commons" && d.artifactId === "commons-text" && versionLessThan(d.version, [1, 10, 0]) || d.groupId === "commons-collections" && d.artifactId === "commons-collections" && d.version.startsWith("3.")
  );
  if (badCommons.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: "deps",
      ruleId: "deps-commons-baseline",
      severity: "critical",
      group: "\u5DF2\u77E5\u9AD8\u5371\u57FA\u7EBF",
      location: "Apache Commons",
      title: "\u547D\u4E2D commons-text < 1.10.0 \u6216 commons-collections 3.x \u57FA\u7EBF",
      evidence: badCommons.map((d) => `${d.groupId}:${d.artifactId}:${d.version}`).join(", "),
      why: "commons-text 1.5\u20131.9 \u5B58\u5728\u63D2\u503C\u6267\u884C\u98CE\u9669\uFF08\u9759\u6001\u57FA\u7EBF\uFF09\uFF1Bcommons-collections 3.x \u957F\u671F\u4F5C\u4E3A\u53CD\u5E8F\u5217\u5316\u5229\u7528\u94FE\u7EC4\u4EF6\u3002",
      remediation: "\u5347\u7EA7\u81F3 commons-text 1.12+\uFF0C\u5E76\u8FC1\u79FB\u81F3 commons-collections4\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=org.apache.commons:commons-text,commons-collections",
      relatedTopicId: "security"
    });
  }
  const oldSpring = findAll(
    (d) => d.groupId === "org.springframework" && (d.artifactId === "spring-beans" || d.artifactId === "spring-core" || d.artifactId === "spring-web") && Boolean(d.version) && versionLessThan(d.version, [5, 3, 18]) && parseVersionNums(d.version)?.[0] === 5
  );
  if (oldSpring.length > 0 || springBootMajor !== null && springBootMajor <= 2) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-spring-eol",
      severity: oldSpring.length > 0 ? "critical" : "warn",
      group: "\u751F\u547D\u5468\u671F\u4E0E\u517C\u5BB9",
      location: "Spring \u751F\u6001",
      title: oldSpring.length > 0 ? "Spring Framework 5.x < 5.3.18\uFF08\u547D\u4E2D\u5DF2\u77E5\u7ED1\u5B9A\u6F0F\u6D1E\u57FA\u7EBF\uFF09" : `Spring Boot ${bootEntries[0]?.version}\uFF082.x \u5F00\u6E90\u7EF4\u62A4\u671F\u5DF2\u7ED3\u675F\uFF09`,
      evidence: oldSpring.length > 0 ? oldSpring.map((d) => `${d.artifactId}:${d.version}`).join(", ") : `spring-boot=${bootEntries[0]?.version}`,
      why: "\u8001\u65E7 Spring 2.x/5.x \u4E0D\u518D\u83B7\u5F97\u514D\u8D39\u793E\u533A\u5B89\u5168\u4FEE\u590D\uFF0C\u540E\u7EED\u5347\u7EA7 JDK 17/21 \u4E0E\u865A\u62DF\u7EBF\u7A0B\u4E5F\u9700\u57FA\u4E8E Spring Boot 3.x\u3002",
      remediation: "\u89C4\u5212\u5347\u8FC1\u81F3 Spring Boot 3.3+\uFF08JDK 17/21 \u57FA\u7EBF\uFF09\uFF1B\u65E0\u6CD5\u7ACB\u5373\u5927\u5347\u7EA7\u65F6\u81F3\u5C11\u4FEE\u8865\u81F3 5.3.39+\u3002",
      verifyCmd: "mvn versions:display-parent-updates",
      relatedTopicId: "spring"
    });
  }
  const loggingBindingIds = /* @__PURE__ */ new Set();
  for (const d of deps) {
    if (d.artifactId === "logback-classic") loggingBindingIds.add("logback-classic");
    if (d.artifactId === "log4j-slf4j-impl" || d.artifactId === "log4j-slf4j2-impl") loggingBindingIds.add(d.artifactId);
    if (d.artifactId === "slf4j-log4j12" || d.artifactId === "slf4j-reload4j") loggingBindingIds.add(d.artifactId);
    if (d.artifactId === "slf4j-simple") loggingBindingIds.add("slf4j-simple");
  }
  const loggingBindings = Array.from(loggingBindingIds);
  if (loggingBindings.length > 1) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-slf4j-multi-binding",
      severity: "warn",
      group: "\u4F9D\u8D56\u51B2\u7A81",
      location: "SLF4J \u7ED1\u5B9A",
      title: `\u68C0\u6D4B\u5230\u591A\u4E2A SLF4J \u65E5\u5FD7\u5B9E\u73B0\u7ED1\u5B9A\uFF08${loggingBindings.length} \u4E2A\uFF09`,
      evidence: loggingBindings.join(" + "),
      why: "\u591A\u4E2A\u7ED1\u5B9A\u5171\u5B58\u4F1A\u89E6\u53D1 Class path contains multiple SLF4J bindings\uFF0C\u5B9E\u9645\u751F\u6548\u7684\u65E5\u5FD7\u6846\u67B6\u53D6\u51B3\u4E8E JAR \u52A0\u8F7D\u987A\u5E8F\uFF0C\u5BFC\u81F4\u8131\u654F\u89C4\u5219\u6216\u91C7\u96C6\u8DEF\u5F84\u5931\u6548\u3002",
      remediation: "\u4EC5\u4FDD\u7559\u4E00\u4E2A\u65E5\u5FD7\u5B9E\u73B0\uFF08Spring Boot \u9ED8\u8BA4 logback-classic\uFF09\uFF0C\u7528 <exclusions> \u5254\u9664\u591A\u4F59\u7ED1\u5B9A\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=ch.qos.logback,org.slf4j,org.apache.logging.log4j",
      relatedTopicId: "springpitfalls"
    });
  }
  const javaxDeps = findAll(
    (d) => ["javax.servlet", "javax.validation", "javax.persistence", "javax.annotation"].includes(d.groupId)
  );
  const hasJavaxJakartaMix = springBootMajor !== null && springBootMajor >= 3 && javaxDeps.length > 0;
  if (hasJavaxJakartaMix) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-javax-jakarta-mix",
      severity: "critical",
      group: "\u547D\u540D\u7A7A\u95F4\u51B2\u7A81",
      location: "Spring Boot 3.x",
      title: "Spring Boot 3.x \u9879\u76EE\u4ECD\u76F4\u63A5\u5F15\u5165\u4E86 javax.* \u5750\u6807",
      evidence: javaxDeps.map((d) => `${d.groupId}:${d.artifactId}`).join(", "),
      why: "Spring Boot 3 / Tomcat 10 \u5DF2\u5168\u9762\u5207\u6362\u81F3 jakarta.*\uFF0C\u6DF7\u5165\u65E7 javax.* API \u4F1A\u5F15\u53D1 NoClassDefFoundError \u6216\u8FC7\u6EE4\u5668/\u6821\u9A8C\u6CE8\u89E3\u9759\u9ED8\u5931\u6548\u3002",
      remediation: "\u5C06\u5BF9\u5E94\u4F9D\u8D56\u4E0E\u6E90\u7801\u5BFC\u5165\u8FC1\u79FB\u81F3 jakarta.servlet / jakarta.validation / jakarta.persistence\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=javax.servlet,javax.validation,javax.persistence",
      relatedTopicId: "javamodern"
    });
  }
  const jacksonVers = /* @__PURE__ */ new Map();
  for (const d of deps) {
    if (d.groupId === "com.fasterxml.jackson.core" && d.version && !d.version.startsWith("$")) {
      const list = jacksonVers.get(d.version) ?? [];
      list.push(d.artifactId);
      jacksonVers.set(d.version, list);
    }
  }
  if (jacksonVers.size > 1) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-jackson-skew",
      severity: "warn",
      group: "\u7248\u672C\u6F02\u79FB",
      location: "com.fasterxml.jackson.core",
      title: `Jackson \u540C\u7EC4\u7EC4\u4EF6\u5B58\u5728\u591A\u4E2A\u4E0D\u540C\u7248\u672C\uFF08${jacksonVers.size} \u4E2A\uFF09`,
      evidence: Array.from(jacksonVers.entries()).map(([v, arts]) => `${v}(${arts.join("/")})`).join(" vs "),
      why: "jackson-core\u3001jackson-databind \u4E0E jackson-annotations \u8DE8\u5C0F\u7248\u672C\u6DF7\u7528\u6781\u6613\u5728\u8FD0\u884C\u65F6\u629B\u51FA NoSuchMethodError\u3002",
      remediation: "\u901A\u8FC7 jackson-bom \u6216 Spring Boot BOM \u7EDF\u4E00\u7BA1\u7406\u7248\u672C\uFF0C\u5220\u9664\u96F6\u6563\u5199\u6B7B\u7684\u7248\u672C\u53F7\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=com.fasterxml.jackson.core",
      relatedTopicId: "springpitfalls"
    });
  }
  const oldMysql = findAll((d) => d.groupId === "mysql" && d.artifactId === "mysql-connector-java");
  if (oldMysql.length > 0) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-legacy-mysql-coord",
      severity: "info",
      group: "\u4F9D\u8D56\u5750\u6807\u89C4\u8303",
      location: "mysql:mysql-connector-java",
      title: "\u4F7F\u7528\u4E86\u5DF2\u8FC1\u79FB\u7684\u65E7 MySQL \u9A71\u52A8\u5750\u6807",
      evidence: oldMysql.map((d) => `${d.groupId}:${d.artifactId}:${d.version || "managed"}`).join(", "),
      why: "8.0.31 \u8D77\u5B98\u65B9\u5DF2\u5C06 Maven \u5750\u6807\u8FC1\u81F3 com.mysql:mysql-connector-j\uFF0C\u7EE7\u7EED\u5F15\u7528\u65E7\u5750\u6807\u53EF\u80FD\u540C\u65F6\u62C9\u5165\u4E24\u4EFD\u9A71\u52A8\u6216\u9519\u8FC7\u8865\u4E01\u66F4\u65B0\u3002",
      remediation: "\u5207\u6362\u4E3A com.mysql:mysql-connector-j \u5E76\u4E0E\u6570\u636E\u5E93\u4E3B\u7248\u672C\u6838\u5BF9\u517C\u5BB9\u77E9\u9635\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=mysql,com.mysql",
      relatedTopicId: "mysql"
    });
  }
  const dynamicDeps = findAll(
    (d) => Boolean(d.version) && (/SNAPSHOT|LATEST|RELEASE/i.test(d.version) || /\.\+$/.test(d.version) || /[[\]()]/.test(d.version))
  );
  const hasDynamicVersion = dynamicDeps.length > 0;
  if (hasDynamicVersion) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-dynamic-snapshot",
      severity: "warn",
      group: "\u53EF\u590D\u73B0\u6784\u5EFA",
      location: "\u7248\u672C\u8303\u56F4/SNAPSHOT",
      title: `\u5B58\u5728 SNAPSHOT \u6216\u52A8\u6001\u8303\u56F4\u4F9D\u8D56\uFF08${dynamicDeps.length} \u9879\uFF09`,
      evidence: dynamicDeps.slice(0, 5).map((d) => `${d.artifactId}:${d.version}`).join(", "),
      why: "\u53D1\u5E03\u6784\u5EFA\u5305\u542B SNAPSHOT / LATEST / \u52A8\u6001\u533A\u95F4\u4F1A\u5BFC\u81F4\u6BCF\u6B21\u6784\u5EFA\u4EA7\u7269\u4E0D\u53EF\u590D\u73B0\uFF0C\u56DE\u6EDA\u65F6\u4E5F\u53EF\u80FD\u62C9\u53D6\u5230\u4E0D\u540C\u5B57\u8282\u7801\u3002",
      remediation: "\u5728\u53D1\u7248\u95E8\u7981\u4E2D\u7981\u6B62 SNAPSHOT \u4E0E\u52A8\u6001\u7248\u672C\uFF0C\u9501\u5B9A\u786E\u5207 release \u7248\u672C\u3002",
      verifyCmd: "mvn enforcer:enforce -Drules=requireReleaseDeps",
      relatedTopicId: "cicd"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    format: format2,
    dependencyCount: deps.length,
    dependencies: deps,
    findings,
    counts,
    passedRuleCount: Math.max(0, DEPS_TOTAL_RULES - triggered),
    totalRuleCount: DEPS_TOTAL_RULES,
    facts: {
      springBootMajor,
      dependencyCount: deps.length,
      criticalBaselineCount,
      loggingBindings,
      hasJavaxJakartaMix,
      hasDynamicVersion
    },
    notices: []
  };
}
function buildDepsNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (result.dependencyCount === 0 && !hasError) {
    return {
      nodeId: "deps",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      headline: "\u5F85\u8F7D\u5165 pom.xml / build.gradle",
      findings: [],
      hasError: false
    };
  }
  if (hasError) {
    return {
      nodeId: "deps",
      status: "error",
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      headline: result.notices[0]?.message ?? "\u4F9D\u8D56\u6E05\u5355\u89E3\u6790\u5931\u8D25",
      findings: [],
      hasError: true
    };
  }
  const boot = result.facts?.springBootMajor ? `Boot ${result.facts.springBootMajor}.x` : "Boot \u672A\u8BC6\u522B";
  return {
    nodeId: "deps",
    status: result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass",
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${result.dependencyCount} \u4F9D\u8D56 \xB7 ${boot} \xB7 \u65E5\u5FD7\u7ED1\u5B9A ${result.facts?.loggingBindings.length ?? 0}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title
    })),
    hasError: false
  };
}
function buildDepsMarkdownReport(result) {
  const lines = [
    "# Dancing Java \xB7 \u4F9D\u8D56\u5B89\u5168\u4E0E\u5347\u7EA7\u9759\u6001\u57FA\u7EBF\u62A5\u544A",
    "",
    `> \u8BF4\u660E\uFF1A\u672C\u5DE5\u5177\u5728\u6D4F\u89C8\u5668\u672C\u5730\u505A\u9759\u6001\u89C4\u5219\u7B5B\u67E5\uFF0C\u4E0D\u66FF\u4EE3 CI \u4E2D\u7684 Trivy / OWASP Dependency-Check \u5168\u91CF CVE \u5E93\u626B\u63CF\u3002`,
    "",
    `- \u683C\u5F0F\uFF1A${result.format} \xB7 \u4F9D\u8D56\u6761\u76EE\uFF1A${result.dependencyCount} \xB7 \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u672A\u547D\u4E2D\u9759\u6001\u57FA\u7EBF\u98CE\u9669\u3002");
  } else {
    for (const f of result.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`## [${sev}] ${f.title}`, `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.remediation}`, "");
    }
  }
  return lines.join("\n");
}

// src/lib/dockerAnalyzer.ts
var MAX_DOCKER_BYTES = 128 * 1024;
var DOCKER_TOTAL_RULES = 8;
var SECRET_ENV_KEY_RE = /^(?:.*_)?(?:PASSWORD|PASSWD|SECRET|API_KEY|ACCESS_KEY|SECRET_KEY|TOKEN|PRIVATE_KEY|JDBC_PASSWORD)$/i;
function parseJdkMajorFromImage(image) {
  const m = image.match(/(?:temurin|openjdk|corretto|zulu|liberica|semeru|java)[^:]*:(\d{1,2})\b/i) ?? image.match(/[:/-](\d{1,2})(?:\.\d+)?-(?:jdk|jre)/i) ?? image.match(/(?:jdk|jre)-?(\d{1,2})\b/i);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 7 && n <= 25 ? n : null;
}
function classifyBaseImage(image) {
  const lower = image.toLowerCase();
  if (lower.includes("distroless")) return "distroless";
  if (lower.includes("alpine") || lower.includes("musl")) return "alpine";
  if (lower.includes("jdk") || lower.includes("maven") || lower.includes("gradle")) return "jdk";
  if (lower.includes("jre") || lower.includes("slim") || lower.includes("jammy") || lower.includes("noble")) return "jre-slim";
  return "unknown";
}
function joinContinuedLines(raw) {
  const lines = raw.split(/\r?\n/);
  const result = [];
  let buf = "";
  let start = 1;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!buf && (!trimmed || trimmed.startsWith("#"))) continue;
    if (!buf) start = i + 1;
    if (trimmed.endsWith("\\")) {
      buf += trimmed.slice(0, -1) + " ";
    } else {
      buf += trimmed;
      result.push({ text: buf.trim(), startLine: start });
      buf = "";
    }
  }
  if (buf.trim()) result.push({ text: buf.trim(), startLine: start });
  return result;
}
function analyzeDockerfile(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      lineCount: 0,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (trimmed.length > MAX_DOCKER_BYTES) {
    return {
      lineCount: trimmed.split(/\r?\n/).length,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: [
        {
          level: "error",
          message: `Dockerfile \u5185\u5BB9\u8D85\u8FC7 ${Math.round(MAX_DOCKER_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\uFF0C\u8BF7\u7CBE\u7B80\u540E\u91CD\u8BD5\u3002`
        }
      ]
    };
  }
  const instructions = joinContinuedLines(trimmed);
  const fromEntries = instructions.filter((i) => /^FROM\s+/i.test(i.text));
  if (fromEntries.length === 0) {
    return {
      lineCount: trimmed.split(/\r?\n/).length,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: "\u672A\u8BC6\u522B\u5230 FROM \u6307\u4EE4\uFF0C\u8BF7\u7C98\u8D34\u6709\u6548\u7684 Dockerfile \u5185\u5BB9\u3002" }]
    };
  }
  const findings = [];
  const baseImages = fromEntries.map((f) => f.text.replace(/^FROM\s+(?:--platform=\S+\s+)?/i, "").split(/\s+/)[0]);
  const finalFrom = fromEntries[fromEntries.length - 1];
  const finalImage = baseImages[baseImages.length - 1];
  const finalStageStart = finalFrom.startLine;
  const finalStageInsts = instructions.filter((i) => i.startLine >= finalStageStart);
  const hasMultiStage = fromEntries.length >= 2;
  const finalBaseKind = classifyBaseImage(finalImage);
  const jdkMajorHint = parseJdkMajorFromImage(finalImage);
  const entrypointInsts = finalStageInsts.filter((i) => /^(?:ENTRYPOINT|CMD)\s+/i.test(i.text));
  const lastEntrypoint = [...entrypointInsts].reverse().find((i) => /^ENTRYPOINT\s+/i.test(i.text)) ?? entrypointInsts[entrypointInsts.length - 1];
  let isShellEntrypoint = false;
  if (lastEntrypoint) {
    const rest = lastEntrypoint.text.replace(/^(?:ENTRYPOINT|CMD)\s+/i, "").trim();
    isShellEntrypoint = !rest.startsWith("[");
    if (isShellEntrypoint) {
      findings.push({
        nodeId: "docker",
        ruleId: "docker-shell-entrypoint",
        severity: "critical",
        group: "\u505C\u673A\u4FE1\u53F7",
        location: `\u7B2C ${lastEntrypoint.startLine} \u884C`,
        title: "ENTRYPOINT/CMD \u4F7F\u7528 shell \u5F62\u5F0F\uFF0CJVM \u65E0\u6CD5\u76F4\u63A5\u6536\u5230 SIGTERM",
        evidence: rest.slice(0, 80),
        why: "Docker \u4F1A\u7528 /bin/sh -c \u5305\u88C5 shell \u5F62\u5F0F\u547D\u4EE4\uFF0CPID 1 \u53D8\u6210 shell \u800C\u975E java\uFF1BK8s \u4E0B\u53D1 SIGTERM \u65F6 shell \u4E0D\u4F1A\u8F6C\u53D1\u7ED9 JVM\uFF0C\u5BFC\u81F4\u4F18\u96C5\u505C\u673A\u5F7B\u5E95\u5931\u6548\u5E76\u6700\u7EC8\u89E6\u53D1 SIGKILL\u3002",
        remediation: '\u6539\u4E3A JSON exec \u6570\u7EC4\u5F62\u5F0F\uFF1AENTRYPOINT ["java", "-jar", "/app/app.jar"]\uFF0C\u6216\u663E\u5F0F\u4F7F\u7528 exec java\u3002',
        verifyCmd: 'docker inspect --format "{{json .Config.Entrypoint}}" <image>',
        relatedTopicId: "docker"
      });
    }
  }
  const userInsts = finalStageInsts.filter((i) => /^USER\s+/i.test(i.text));
  const lastUser = userInsts[userInsts.length - 1];
  const lastUserVal = lastUser?.text.replace(/^USER\s+/i, "").trim().split(":")[0].toLowerCase() ?? "";
  const isRootUser = !lastUser || lastUserVal === "root" || lastUserVal === "0" ? finalBaseKind !== "distroless" : false;
  if (isRootUser) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-root-user",
      severity: "warn",
      group: "\u6700\u5C0F\u6743\u9650",
      location: lastUser ? `\u7B2C ${lastUser.startLine} \u884C` : `\u6700\u7EC8\u9636\u6BB5\uFF08\u7B2C ${finalStageStart} \u884C\u8D77\uFF09`,
      title: "\u6700\u7EC8\u8FD0\u884C\u955C\u50CF\u672A\u5207\u6362\u5230\u975E root \u7528\u6237",
      evidence: lastUser ? `USER ${lastUserVal}` : "\u672A\u58F0\u660E USER \u6307\u4EE4",
      why: "\u5BB9\u5668\u82E5\u4EE5 root \u8EAB\u4EFD\u8FD0\u884C\u4E14\u5B58\u5728 RCE \u6F0F\u6D1E\uFF0C\u653B\u51FB\u8005\u5C06\u62E5\u6709\u66F4\u5927\u9003\u9038\u4E0E\u6587\u4EF6\u7CFB\u7EDF\u7834\u574F\u9762\uFF1B\u591A\u6570\u4F01\u4E1A K8s \u7B56\u7565\u4E5F\u5F3A\u5236\u7981\u6B62 root \u5BB9\u5668\u3002",
      remediation: "\u5728\u6700\u7EC8\u9636\u6BB5\u521B\u5EFA\u4F4E\u6743\u9650\u7528\u6237\uFF08\u5982 useradd --system app\uFF09\u5E76\u58F0\u660E USER app\u3002",
      verifyCmd: "docker run --rm --entrypoint id <image>",
      relatedTopicId: "docker"
    });
  }
  const hasLatestTag = baseImages.some((img) => {
    if (img.includes("@sha256:")) return false;
    const tagPart = img.split("/").pop() ?? img;
    return !tagPart.includes(":") || tagPart.endsWith(":latest");
  });
  if (hasLatestTag) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-floating-latest",
      severity: "warn",
      group: "\u53EF\u590D\u73B0\u6784\u5EFA",
      location: `\u7B2C ${finalFrom.startLine} \u884C`,
      title: "\u57FA\u7840\u955C\u50CF\u4F7F\u7528 :latest \u6216\u672A\u56FA\u5B9A\u7248\u672C\u6807\u7B7E",
      evidence: baseImages.join(", "),
      why: "\u6D6E\u52A8\u6807\u7B7E\u4F1A\u5728\u4E0D\u540C\u6784\u5EFA\u65F6\u95F4\u62C9\u53D6\u5230\u4E0D\u540C JDK \u5C0F\u7248\u672C\u751A\u81F3\u5927\u7248\u672C\uFF0C\u9020\u6210\u6D4B\u8BD5\u4E0E\u751F\u4EA7\u955C\u50CF\u4E0D\u4E00\u81F4\u4EE5\u53CA\u96BE\u4EE5\u56DE\u6EDA\u3002",
      remediation: "\u56FA\u5B9A\u5230\u660E\u786E\u7684 JDK \u5C0F\u7248\u672C\u6807\u7B7E\uFF08\u5982 eclipse-temurin:21-jre-jammy\uFF09\uFF0C\u9AD8\u5408\u89C4\u573A\u666F\u5EFA\u8BAE\u8FFD\u52A0 @sha256 \u6458\u8981\u3002",
      verifyCmd: 'docker image inspect --format "{{index .RepoDigests 0}}" <image>',
      relatedTopicId: "docker"
    });
  }
  const compilesInFinal = finalStageInsts.some(
    (i) => /^RUN\s+.*(?:\bmvn\b|\bmvnw\b|\bgradle\b|\bgradlew\b|\bjavac\b)/i.test(i.text)
  );
  if (!hasMultiStage && (finalBaseKind === "jdk" || compilesInFinal)) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-single-stage-jdk",
      severity: "warn",
      group: "\u955C\u50CF\u7626\u8EAB\u4E0E\u653B\u51FB\u9762",
      location: `\u7B2C ${finalFrom.startLine} \u884C`,
      title: "\u672A\u91C7\u7528\u591A\u9636\u6BB5\u6784\u5EFA\uFF0C\u751F\u4EA7\u955C\u50CF\u643A\u5E26\u4E86 JDK/\u6784\u5EFA\u5DE5\u5177",
      evidence: `FROM ${finalImage}${compilesInFinal ? "\uFF08\u4E14\u5728\u6700\u7EC8\u9636\u6BB5\u6267\u884C\u7F16\u8BD1\uFF09" : ""}`,
      why: "\u643A\u5E26\u6E90\u7801\u3001Maven \u7F13\u5B58\u4E0E\u7F16\u8BD1\u5668\u4F1A\u8BA9\u955C\u50CF\u4F53\u79EF\u589E\u5927\u6570\u500D\uFF0C\u62C9\u53D6\u53D8\u6162\u4E14\u6269\u5927\u6F0F\u6D1E\u626B\u63CF\u9762\u3002",
      remediation: "\u62C6\u5206\u4E3A build \u9636\u6BB5\uFF08JDK/Maven\uFF09\u4E0E runtime \u9636\u6BB5\uFF08jre-jammy / jre-alpine / distroless\uFF09\uFF0C\u4EC5 COPY \u6784\u5EFA\u4EA7\u7269 JAR\u3002",
      verifyCmd: "docker images <image> && docker history <image>",
      relatedTopicId: "docker"
    });
  }
  const secretKeys = [];
  let secretLine = 0;
  for (const inst of instructions) {
    const m = inst.text.match(/^(?:ENV|ARG)\s+([A-Za-z_][A-Za-z0-9_]*)\s*[= ]\s*(.+)$/i);
    if (!m) continue;
    const key = m[1];
    const val = m[2].trim().replace(/^["']|["']$/g, "");
    if (SECRET_ENV_KEY_RE.test(key) && val && !val.startsWith("$") && val !== '""') {
      secretKeys.push(key);
      if (!secretLine) secretLine = inst.startLine;
    }
  }
  if (secretKeys.length > 0) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-hardcoded-secret-env",
      severity: "critical",
      group: "\u5B89\u5168\u4E0E\u51ED\u636E",
      location: `\u7B2C ${secretLine} \u884C`,
      title: `ENV/ARG \u7591\u4F3C\u786C\u7F16\u7801\u654F\u611F\u51ED\u636E\uFF08\u5171 ${secretKeys.length} \u9879\uFF09`,
      evidence: `\u547D\u4E2D\u952E\u540D\uFF1A${Array.from(new Set(secretKeys)).join(", ")}\uFF08\u503C\u5DF2\u8131\u654F\uFF0C\u4E0D\u56DE\u663E\uFF09`,
      why: "Dockerfile \u6784\u5EFA\u5C42\u4E2D\u7684 ENV/ARG \u4F1A\u6C38\u4E45\u5199\u5165\u955C\u50CF\u5143\u6570\u636E\uFF0C\u4EFB\u4F55\u62E5\u6709 pull \u6743\u9650\u7684\u6210\u5458\u90FD\u53EF\u901A\u8FC7 docker inspect \u8BFB\u53D6\u660E\u6587\u3002",
      remediation: "\u79FB\u9664\u955C\u50CF\u5185\u786C\u7F16\u7801\u51ED\u636E\uFF0C\u6539\u5728\u8FD0\u884C\u65F6\u901A\u8FC7 K8s Secret / Vault / \u4E91\u5382\u5546\u5BC6\u94A5\u7BA1\u7406\u670D\u52A1\u6CE8\u5165\u3002",
      verifyCmd: 'docker history --no-trunc <image> | grep -iE "password|secret|token"',
      relatedTopicId: "security"
    });
  }
  if (finalBaseKind === "alpine") {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-alpine-musl",
      severity: "info",
      group: "\u8FD0\u884C\u65F6\u517C\u5BB9",
      location: `\u7B2C ${finalFrom.startLine} \u884C`,
      title: "\u8FD0\u884C\u955C\u50CF\u57FA\u4E8E Alpine (musl libc)\uFF0C\u6CE8\u610F\u539F\u751F\u5E93\u4E0E DNS \u5DEE\u5F02",
      evidence: finalImage,
      why: "Netty epoll\u3001RocksDB\u3001Snappy\u3001Pyroscope\u3001glibc \u7F16\u8BD1\u7684 JNI \u52A8\u6001\u5E93\u5728 musl \u4E0A\u53EF\u80FD\u7F3A\u5931\u6216\u89E6\u53D1 SIGSEGV\uFF0C\u4E14 DNS \u641C\u7D22\u57DF\u89E3\u6790\u884C\u4E3A\u4E0E glibc \u4E0D\u540C\u3002",
      remediation: "\u82E5\u4F9D\u8D56\u539F\u751F\u5E93\u6216\u8FFD\u6C42\u6700\u7A33 glibc \u884C\u4E3A\uFF0C\u4F18\u5148\u9009\u62E9 eclipse-temurin:21-jre-jammy \u6216 Debian slim \u955C\u50CF\u3002",
      verifyCmd: "docker run --rm --entrypoint ldd <image> /opt/java/openjdk/bin/java",
      relatedTopicId: "docker"
    });
  }
  const aptNoCleanup = finalStageInsts.find(
    (i) => /^RUN\s+.*apt-get\s+install/i.test(i.text) && !/rm\s+-rf\s+\/var\/lib\/apt\/lists/i.test(i.text)
  );
  const maintainer = instructions.find((i) => /^MAINTAINER\s+/i.test(i.text));
  if (aptNoCleanup || maintainer) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-layer-hygiene",
      severity: "info",
      group: "\u955C\u50CF\u6784\u5EFA\u536B\u751F",
      location: `\u7B2C ${(aptNoCleanup ?? maintainer).startLine} \u884C`,
      title: aptNoCleanup ? "apt-get install \u672A\u5728\u540C\u4E00 RUN \u5C42\u6E05\u7406\u7D22\u5F15\u7F13\u5B58" : "\u4F7F\u7528\u4E86\u5DF2\u5E9F\u5F03\u7684 MAINTAINER \u6307\u4EE4",
      evidence: aptNoCleanup ? "\u7F3A\u5C11 --no-install-recommends \u6216 rm -rf /var/lib/apt/lists/*" : "MAINTAINER \u5DF2\u88AB LABEL org.opencontainers.image.authors \u53D6\u4EE3",
      why: "\u672A\u6E05\u7406\u7684\u5305\u7F13\u5B58\u4F1A\u56FA\u5316\u5728\u955C\u50CF\u5C42\u4E2D\u589E\u52A0\u4F53\u79EF\uFF1B\u4F7F\u7528\u5F03\u7528\u6307\u4EE4\u4F1A\u5728 BuildKit \u5BA1\u67E5\u4E2D\u6301\u7EED\u544A\u8B66\u3002",
      remediation: "\u5728\u540C\u4E00 RUN \u5C42\u6267\u884C apt-get install -y --no-install-recommends ... && rm -rf /var/lib/apt/lists/*\uFF0C\u5E76\u5C06 MAINTAINER \u66FF\u6362\u4E3A LABEL\u3002",
      verifyCmd: "docker buildx build --check .",
      relatedTopicId: "docker"
    });
  }
  const hasHealthcheck = finalStageInsts.some((i) => /^HEALTHCHECK\s+/i.test(i.text));
  if (!hasHealthcheck) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-missing-healthcheck",
      severity: "info",
      group: "\u53EF\u89C2\u6D4B\u4E0E\u63A2\u6D3B",
      location: `\u6700\u7EC8\u9636\u6BB5\uFF08\u7B2C ${finalStageStart} \u884C\u8D77\uFF09`,
      title: "\u672A\u58F0\u660E HEALTHCHECK \u6307\u4EE4\uFF08\u975E K8s \u90E8\u7F72\u65F6\u7F3A\u5C11\u5BB9\u5668\u63A2\u6D3B\uFF09",
      evidence: "\u672A\u68C0\u6D4B\u5230 HEALTHCHECK",
      why: "\u867D\u7136 K8s \u4F7F\u7528\u81EA\u8EAB\u7684 readiness/livenessProbe \u8986\u76D6 HEALTHCHECK\uFF0C\u4F46\u5728 Docker Compose \u6216\u672C\u5730\u8054\u8C03\u573A\u666F\u4E0B\u7F3A\u5C11\u5065\u5EB7\u68C0\u67E5\u96BE\u4EE5\u5224\u65AD Spring \u662F\u5426\u542F\u52A8\u5B8C\u6210\u3002",
      remediation: "\u6309\u9700\u8865\u5145 HEALTHCHECK \u6307\u5411 /actuator/health/readiness\uFF08distroless \u53EF\u6539\u7528\u8F7B\u91CF\u63A2\u9488\u6216\u4F9D\u8D56 K8s \u63A2\u9488\uFF09\u3002",
      verifyCmd: 'docker inspect --format "{{json .Config.Healthcheck}}" <image>',
      relatedTopicId: "docker"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggeredRules = new Set(findings.map((f) => f.ruleId)).size;
  return {
    lineCount: trimmed.split(/\r?\n/).length,
    stageCount: fromEntries.length,
    baseImages,
    findings,
    counts,
    passedRuleCount: Math.max(0, DOCKER_TOTAL_RULES - triggeredRules),
    totalRuleCount: DOCKER_TOTAL_RULES,
    facts: {
      baseImageKind: finalBaseKind,
      jdkMajorHint,
      isRootUser,
      isShellEntrypoint,
      hasMultiStage,
      hasLatestTag,
      hasHealthcheck
    },
    notices: []
  };
}
function buildDockerNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (result.stageCount === 0 && !hasError) {
    return {
      nodeId: "docker",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      headline: "\u5F85\u8F7D\u5165 Dockerfile",
      findings: [],
      hasError: false
    };
  }
  if (hasError) {
    return {
      nodeId: "docker",
      status: "error",
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      headline: result.notices[0]?.message ?? "Dockerfile \u89E3\u6790\u5931\u8D25",
      findings: [],
      hasError: true
    };
  }
  const f = result.facts;
  const headline = `${result.stageCount} \u9636\u6BB5 \xB7 JDK ${f?.jdkMajorHint ?? "\u672A\u77E5"} \xB7 ${f?.isShellEntrypoint ? "shell \u5165\u53E3" : "exec \u5165\u53E3"} \xB7 ${f?.isRootUser ? "root" : "\u975E root"}`;
  return {
    nodeId: "docker",
    status: result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass",
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline,
    findings: result.findings.map((item) => ({
      ruleId: item.ruleId,
      severity: item.severity,
      group: item.group,
      location: item.location,
      title: item.title
    })),
    hasError: false
  };
}
function buildDockerMarkdownReport(result) {
  const lines = [
    "# Dancing Java \xB7 Dockerfile \u955C\u50CF\u6784\u5EFA\u4F53\u68C0\u62A5\u544A",
    "",
    `- \u6784\u5EFA\u9636\u6BB5\uFF1A${result.stageCount} \xB7 \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    `- \u89C4\u5219\u901A\u8FC7\uFF1A${result.passedRuleCount}/${result.totalRuleCount}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u672A\u68C0\u6D4B\u5230\u663E\u8457 Dockerfile \u98CE\u9669\u3002");
  } else {
    for (const f of result.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`## [${sev}] ${f.title}`, `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u4F4D\u7F6E\uFF1A${f.location}`, `- \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.remediation}`, "");
    }
  }
  return lines.join("\n");
}

// src/lib/explainAnalyzer.ts
var MAX_EXPLAIN_BYTES = 256 * 1024;
var TOTAL_EXPLAIN_RULES = 9;
function cleanCell(v) {
  const s = (v ?? "").trim();
  return s === "NULL" || s === "null" ? "" : s;
}
function parseNumber(v, fallback = 0) {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  const cleaned = (v ?? "").replace(/,/g, "").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}
function mapColumns(headers, values, line) {
  const idx = (candidates) => {
    for (const name of candidates) {
      const i = headers.findIndex((h) => h === name);
      if (i >= 0) return values[i] ?? "";
    }
    return "";
  };
  return {
    id: cleanCell(idx(["id"])) || "1",
    selectType: cleanCell(idx(["select_type", "selecttype"])) || "SIMPLE",
    table: cleanCell(idx(["table"])) || "(unknown)",
    partitions: cleanCell(idx(["partitions"])) || null,
    accessType: cleanCell(idx(["type", "access_type"])) || "",
    possibleKeys: cleanCell(idx(["possible_keys", "possiblekeys"])) || null,
    key: cleanCell(idx(["key"])) || null,
    keyLen: cleanCell(idx(["key_len", "keylen"])) || null,
    ref: cleanCell(idx(["ref"])) || null,
    rows: Math.max(0, Math.round(parseNumber(idx(["rows"]), 0))),
    filtered: idx(["filtered"]) ? parseNumber(idx(["filtered"]), 100) : null,
    extra: cleanCell(idx(["extra"])),
    line
  };
}
function parseAsciiTable(lines) {
  const rows = [];
  let headers = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw.startsWith("|") || !raw.endsWith("|")) continue;
    const cells = raw.slice(1, -1).split("|").map((c) => c.trim());
    if (headers.length === 0) {
      headers = cells.map((c) => c.toLowerCase());
      continue;
    }
    if (cells.length >= 4) {
      rows.push(mapColumns(headers, cells, i + 1));
    }
  }
  return rows;
}
function parseTsvTable(lines) {
  const nonEmpty = lines.map((text, idx) => ({ text: text.trim(), line: idx + 1 })).filter((l) => l.text && l.text.includes("	"));
  if (nonEmpty.length < 2) return [];
  const headers = nonEmpty[0].text.split("	").map((h) => h.trim().toLowerCase());
  if (!headers.includes("table") && !headers.includes("type")) return [];
  return nonEmpty.slice(1).map((entry) => {
    const cols = entry.text.split("	");
    return mapColumns(headers, cols, entry.line);
  });
}
function parseVertical(lines) {
  const blocks = [];
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^\*+\s*\d+\.\s*row\s*\*+$/i.test(line)) {
      current = { startLine: i + 1, kv: {} };
      blocks.push(current);
      continue;
    }
    if (!current) continue;
    const m = line.match(/^([a-zA-Z_]+):\s*(.*)$/);
    if (m) {
      current.kv[m[1].toLowerCase()] = m[2].trim();
    }
  }
  return blocks.filter((b) => Object.keys(b.kv).length >= 3).map((b) => {
    const headers = Object.keys(b.kv);
    const values = headers.map((h) => b.kv[h]);
    return mapColumns(headers, values, b.startLine);
  });
}
function collectJsonTables(node, out, inheritedFlags) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonTables(item, out, inheritedFlags);
    return;
  }
  const obj = node;
  const flags = {
    filesort: inheritedFlags.filesort || Boolean(obj.using_filesort),
    temp: inheritedFlags.temp || Boolean(obj.using_temporary_table),
    dupRemoval: inheritedFlags.dupRemoval || Boolean(obj.using_temporary_table),
    selectId: obj.select_id != null ? String(obj.select_id) : inheritedFlags.selectId
  };
  if (obj.table && typeof obj.table === "object" && !Array.isArray(obj.table)) {
    const t = obj.table;
    const extras = [];
    if (t.using_index) extras.push("Using index");
    if (t.using_join_buffer) extras.push(`Using join buffer (${String(t.using_join_buffer)})`);
    if (t.attached_condition) extras.push("Using where");
    if (t.using_filesort || flags.filesort) extras.push("Using filesort");
    if (t.using_temporary_table || flags.temp) extras.push("Using temporary");
    const possibleKeys = Array.isArray(t.possible_keys) ? t.possible_keys.map(String).join(",") : t.possible_keys ? String(t.possible_keys) : null;
    out.push({
      id: flags.selectId || "1",
      selectType: t.materialized_from_subquery ? "DERIVED" : "SIMPLE",
      table: String(t.table_name ?? "(unknown)"),
      partitions: Array.isArray(t.partitions) ? t.partitions.map(String).join(",") : null,
      accessType: String(t.access_type ?? ""),
      possibleKeys,
      key: t.key ? String(t.key) : null,
      keyLen: t.key_length ? String(t.key_length) : null,
      ref: Array.isArray(t.ref) ? t.ref.map(String).join(",") : t.ref ? String(t.ref) : null,
      rows: Math.max(0, Math.round(parseNumber(t.rows_examined_per_scan ?? t.rows_produced_per_join, 0))),
      filtered: t.filtered != null ? parseNumber(t.filtered, 100) : null,
      extra: extras.join("; "),
      line: 1
    });
    flags.filesort = false;
    flags.temp = false;
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k === "table" || k === "cost_info" || k === "used_columns" || k === "possible_keys") continue;
    if (v && typeof v === "object") {
      collectJsonTables(v, out, flags);
    }
  }
}
function analyzeExplainAnalyzeText(lines) {
  const findings = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /cost=([\d.]+)\s+rows=([\d.]+)\)\s*\(actual time=([\d.]+)\.\.([\d.]+)\s+rows=([\d.]+)\s+loops=([\d.]+)\)/i
    );
    if (!m) continue;
    const estRows = parseNumber(m[2], 0);
    const actualEndMs = parseNumber(m[4], 0);
    const actualRows = parseNumber(m[5], 0);
    const loops = parseNumber(m[6], 1);
    const totalMs = Math.round(actualEndMs * loops * 10) / 10;
    if (/Table scan on\s+(\S+)/i.test(line) && actualRows * loops >= 1e3) {
      const tableMatch = line.match(/Table scan on\s+(\S+)/i);
      const table = tableMatch?.[1] ?? "(table)";
      findings.push({
        ruleId: "analyze-table-scan",
        severity: totalMs >= 100 ? "critical" : "warn",
        group: "\u5B9E\u6D4B\u8017\u65F6",
        table,
        line: i + 1,
        title: `EXPLAIN ANALYZE \u5B9E\u6D4B\u5168\u8868\u626B\u63CF\u7D2F\u8BA1 ${Math.round(actualRows * loops).toLocaleString()} \u884C`,
        evidence: `actual=${actualEndMs}ms \xD7 loops=${loops} \u2248 ${totalMs}ms`,
        why: "EXPLAIN ANALYZE \u4E0D\u4EC5\u9884\u4F30\u6210\u672C\uFF0C\u8FD8\u771F\u5B9E\u6267\u884C\u67E5\u8BE2\u3002\u7D2F\u8BA1\u626B\u63CF\u884C\u6570\u4E0E\u5FAA\u73AF\u6B21\u6570\u8FC7\u9AD8\u4F1A\u76F4\u63A5\u62C9\u957F\u5C3E\u5EF6\u8FDF\u5E76\u6253\u6EE1 Buffer Pool\u3002",
        suggestionSql: `-- \u9488\u5BF9\u8868 ${table} \u7684\u7B49\u503C/\u8303\u56F4\u8FC7\u6EE4\u5217\u8865\u5145\u590D\u5408\u7D22\u5F15\uFF0C\u5C06 Table scan \u964D\u7EA7\u4E3A Index lookup`,
        verifyCmd: "SHOW INDEX FROM <table_name>;",
        relatedTopicId: "sqlplan"
      });
    }
    if (estRows >= 10 && (actualRows > estRows * 10 || estRows > actualRows * 10)) {
      findings.push({
        ruleId: "analyze-stats-skew",
        severity: "warn",
        group: "\u5B9E\u6D4B\u8017\u65F6",
        table: line.trim().slice(0, 32),
        line: i + 1,
        title: `\u4F18\u5316\u5668\u9884\u4F30\u884C\u6570\u4E0E\u5B9E\u6D4B\u504F\u5DEE\u8D85\u8FC7 10 \u500D`,
        evidence: `est rows=${estRows} vs actual rows=${actualRows}`,
        why: "\u7EDF\u8BA1\u4FE1\u606F\u8FC7\u671F\u6216\u6570\u636E\u5206\u5E03\u9AD8\u5EA6\u503E\u659C\u65F6\uFF0CMySQL \u4F18\u5316\u5668\u53EF\u80FD\u9519\u8BEF\u9009\u62E9\u9A71\u52A8\u8868\u6216\u653E\u5F03\u7D22\u5F15\u3002",
        suggestionSql: "ANALYZE TABLE <table_name>;\n-- \u82E5\u6570\u636E\u6781\u5EA6\u503E\u659C\uFF0C\u53EF\u8003\u8651 MySQL 8.0 \u76F4\u65B9\u56FE\uFF1A\nANALYZE TABLE <table_name> UPDATE HISTOGRAM ON <column_name> WITH 64 BUCKETS;",
        verifyCmd: "SELECT * FROM information_schema.COLUMN_STATISTICS;",
        relatedTopicId: "mysql"
      });
    }
  }
  return findings;
}
function analyzeExplain(rawInput) {
  const notices = [];
  const findings = [];
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      format: "unknown",
      rows: [],
      findings: [],
      notices: [],
      counts: { critical: 0, warn: 0, info: 0 },
      coveringCount: 0,
      estimatedExaminedProduct: 0,
      passedRuleCount: TOTAL_EXPLAIN_RULES,
      totalRuleCount: TOTAL_EXPLAIN_RULES
    };
  }
  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_EXPLAIN_BYTES) {
    notices.push({
      level: "error",
      message: `\u8F93\u5165\u4F53\u79EF ${Math.round(byteLen / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_EXPLAIN_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\uFF0C\u8BF7\u4EC5\u7C98\u8D34\u5355\u6761 SQL \u7684\u6267\u884C\u8BA1\u5212\u3002`
    });
    return {
      format: "unknown",
      rows: [],
      findings: [],
      notices,
      counts: { critical: 0, warn: 0, info: 0 },
      coveringCount: 0,
      estimatedExaminedProduct: 0,
      passedRuleCount: 0,
      totalRuleCount: TOTAL_EXPLAIN_RULES
    };
  }
  const lines = rawInput.replace(/\r\n/g, "\n").split("\n");
  let format2 = "unknown";
  let rows = [];
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      format2 = "json";
      collectJsonTables(parsed, rows, {
        filesort: false,
        temp: false,
        dupRemoval: false,
        selectId: "1"
      });
    } catch (err) {
      notices.push({
        level: "error",
        message: `JSON \u89E3\u6790\u5931\u8D25\uFF1A${err instanceof Error ? err.message : "\u8BF7\u68C0\u67E5 EXPLAIN FORMAT=JSON \u8F93\u51FA\u662F\u5426\u5B8C\u6574"}`
      });
    }
  } else if (/actual time=[\d.]+\.\.[\d.]+/i.test(trimmed)) {
    format2 = "analyze";
    findings.push(...analyzeExplainAnalyzeText(lines));
  } else if (lines.some((l) => /^\s*\|\s*id\s*\|/i.test(l) || /^\s*\|\s*[^|]+\|[^|]+\|/.test(l))) {
    format2 = "ascii";
    rows = parseAsciiTable(lines);
  } else if (/\*+\s*\d+\.\s*row\s*\*+/i.test(trimmed)) {
    format2 = "vertical";
    rows = parseVertical(lines);
  } else if (lines.some((l) => l.includes("	"))) {
    format2 = "tsv";
    rows = parseTsvTable(lines);
  }
  if (format2 === "unknown" || format2 !== "analyze" && rows.length === 0 && notices.length === 0) {
    notices.push({
      level: "warn",
      message: "\u672A\u8BC6\u522B\u5230\u6709\u6548\u7684 EXPLAIN \u8F93\u51FA\u3002\u652F\u6301 MySQL \u8868\u683C\uFF08|...|\uFF09\u3001TSV \u5236\u8868\u7B26\u3001\\G \u7AD6\u6392\u3001EXPLAIN FORMAT=JSON \u6216 EXPLAIN ANALYZE\u3002"
    });
  }
  let coveringCount = 0;
  let product = rows.length > 0 ? 1 : 0;
  for (const row of rows) {
    const typeLower = row.accessType.toLowerCase();
    const extraLower = row.extra.toLowerCase();
    product *= Math.max(row.rows, 1);
    if (extraLower.includes("using index") && !extraLower.includes("using index condition") && !extraLower.includes("using where")) {
      coveringCount++;
    }
    if (typeLower === "all") {
      const sev = row.rows >= 1e3 ? "critical" : "warn";
      findings.push({
        ruleId: "full-table-scan",
        severity: sev,
        group: "\u626B\u63CF\u65B9\u5F0F",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u89E6\u53D1\u5168\u8868\u626B\u63CF\uFF08type=ALL\uFF09`,
        evidence: `rows=${row.rows.toLocaleString()}${row.filtered != null ? `, filtered=${row.filtered}%` : ""}`,
        why: "MySQL \u672A\u627E\u5230\u53EF\u7528\u7D22\u5F15\uFF0C\u53EA\u80FD\u987A\u7740\u805A\u7C07\u7D22\u5F15\u9010\u9875\u626B\u63CF\u6574\u8868\u3002\u5927\u8868\u5168\u8868\u626B\u63CF\u4F1A\u8FC5\u901F\u6C61\u67D3 InnoDB Buffer Pool\uFF0C\u62D6\u6162\u540C\u5E93\u5176\u5B83\u5728\u7EBF\u67E5\u8BE2\u3002",
        suggestionSql: `-- \u6309\u300C\u7B49\u503C\u5217\u5728\u524D \u2192 \u8303\u56F4\u5217\u5728\u540E \u2192 \u6392\u5E8F\u5217\u6536\u5C3E\u300D\u4E3A\u8868 ${row.table} \u5EFA\u7ACB\u8054\u5408\u7D22\u5F15
ALTER TABLE \`${row.table}\` ADD INDEX idx_query_cover (eq_col, status, created_at), ALGORITHM=INPLACE, LOCK=NONE;`,
        verifyCmd: `SHOW INDEX FROM \`${row.table}\`;`,
        relatedTopicId: "sqlplan"
      });
    } else if (typeLower === "index" && !extraLower.includes("using index")) {
      findings.push({
        ruleId: "full-index-scan",
        severity: "warn",
        group: "\u626B\u63CF\u65B9\u5F0F",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u53D1\u751F\u5168\u7D22\u5F15\u626B\u63CF\uFF08type=index\uFF09\u4E14\u9700\u56DE\u8868`,
        evidence: `key=${row.key ?? "NULL"}, rows=${row.rows.toLocaleString()}`,
        why: "\u867D\u7136\u626B\u63CF\u7684\u662F\u4E8C\u7EA7\u7D22\u5F15\u6811\uFF0C\u4F46\u7F3A\u5C11\u6709\u6548\u524D\u7F00\u8FC7\u6EE4\u6761\u4EF6\u4E14\u672A\u8986\u76D6\u67E5\u8BE2\u5217\uFF0C\u5B9E\u9645 I/O \u6210\u672C\u53EF\u80FD\u63A5\u8FD1\u5168\u8868\u626B\u63CF\u3002",
        suggestionSql: `-- \u68C0\u67E5 WHERE \u6761\u4EF6\u662F\u5426\u6EE1\u8DB3\u8054\u5408\u7D22\u5F15\u6700\u5DE6\u524D\u7F00\uFF0C\u6216\u8865\u9F50 SELECT \u5217\u907F\u514D\u56DE\u8868`,
        verifyCmd: `EXPLAIN FORMAT=JSON SELECT ... FROM \`${row.table}\` WHERE ...;`,
        relatedTopicId: "sqlplan"
      });
    }
    if (row.possibleKeys && !row.key && typeLower !== "all") {
      findings.push({
        ruleId: "unused-possible-key",
        severity: "warn",
        group: "\u7D22\u5F15\u9009\u62E9",
        table: row.table,
        line: row.line,
        title: `\u5B58\u5728\u5019\u9009\u7D22\u5F15\u4F46\u672A\u88AB\u9009\u7528`,
        evidence: `possible_keys=${row.possibleKeys} -> key=NULL`,
        why: "\u5E38\u89C1\u539F\u56E0\u5305\u62EC\uFF1A\u9690\u5F0F\u7C7B\u578B\u8F6C\u6362\u3001\u5BF9\u7D22\u5F15\u5217\u4F7F\u7528\u51FD\u6570/\u8BA1\u7B97\u3001OR \u6761\u4EF6\u7F3A\u5C11\u7D22\u5F15\u6216\u4F18\u5316\u5668\u8BC4\u4F30\u56DE\u8868\u6210\u672C\u9AD8\u4E8E\u5168\u626B\u3002",
        suggestionSql: `-- \u68C0\u67E5 WHERE \u5B50\u53E5\u4E2D ${row.possibleKeys.split(",")[0]} \u5BF9\u5E94\u5217\u662F\u5426\u51FA\u73B0\u51FD\u6570\u5305\u88F9\u6216\u5B57\u7B26\u96C6/\u7C7B\u578B\u4E0D\u4E00\u81F4
-- \u793A\u4F8B\uFF1A\u907F\u514D DATE(created_at) = '2026-01-01'\uFF0C\u6539\u5199\u4E3A\u95ED\u5F00\u533A\u95F4\u8303\u56F4`,
        verifyCmd: `SHOW CREATE TABLE \`${row.table}\`\\G`,
        relatedTopicId: "mysql"
      });
    } else if (row.possibleKeys && !row.key && typeLower === "all") {
      findings.push({
        ruleId: "unused-possible-key",
        severity: "warn",
        group: "\u7D22\u5F15\u9009\u62E9",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u6709\u5019\u9009\u7D22\u5F15\u4F46\u88AB\u4F18\u5316\u5668\u653E\u5F03`,
        evidence: `possible_keys=${row.possibleKeys} -> key=NULL`,
        why: "\u5F53\u8FC7\u6EE4\u6BD4\u4F8B\u8F83\u4F4E\uFF08\u56DE\u8868\u6B21\u6570\u591A\uFF09\u6216\u5B58\u5728\u9690\u5F0F\u8F6C\u6362/\u51FD\u6570\u8BA1\u7B97\u65F6\uFF0C\u4F18\u5316\u5668\u4F1A\u9000\u56DE\u5168\u8868\u626B\u63CF\u3002",
        suggestionSql: `-- \u4F18\u5148\u6838\u67E5 SQL \u8C13\u8BCD\u662F\u5426\u5B58\u5728\u9690\u5F0F\u8F6C\u6362\uFF1B\u82E5\u9700\u907F\u514D\u56DE\u8868\uFF0C\u53EF\u5C06 SELECT \u6240\u9700\u5B57\u6BB5\u52A0\u5165\u8986\u76D6\u7D22\u5F15`,
        verifyCmd: `SHOW WARNINGS;`,
        relatedTopicId: "sqlplan"
      });
    }
    if (extraLower.includes("using join buffer")) {
      findings.push({
        ruleId: "join-buffer",
        severity: "critical",
        group: "\u5173\u8054\u4E0E\u9A71\u52A8",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u89E6\u53D1 Join Buffer\uFF08\u88AB\u9A71\u52A8\u8868\u7F3A\u5C11\u5173\u8054\u7D22\u5F15\uFF09`,
        evidence: row.extra,
        why: "\u88AB\u9A71\u52A8\u8868\u5728 JOIN ON \u5217\u4E0A\u6CA1\u6709\u53EF\u7528\u7D22\u5F15\uFF0C\u53EA\u80FD\u628A\u9A71\u52A8\u8868\u7ED3\u679C\u88C5\u5165 join_buffer \u53CD\u590D\u626B\u8868\uFF08BNL / Hash Join\uFF09\uFF0C\u884C\u6570\u76F8\u4E58\u540E CPU \u4E0E\u5185\u5B58\u5F00\u9500\u6025\u5267\u653E\u5927\u3002",
        suggestionSql: `-- \u4E3A\u88AB\u9A71\u52A8\u8868 ${row.table} \u7684 JOIN \u6761\u4EF6\u5217\u8865\u5145\u7D22\u5F15
ALTER TABLE \`${row.table}\` ADD INDEX idx_join_key (<join_col>), ALGORITHM=INPLACE, LOCK=NONE;`,
        verifyCmd: `SHOW VARIABLES LIKE 'join_buffer_size';`,
        relatedTopicId: "sqlplan"
      });
    }
    if (extraLower.includes("using temporary")) {
      findings.push({
        ruleId: "temporary",
        severity: "warn",
        group: "\u6392\u5E8F\u4E0E\u4E34\u65F6\u8868",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u9636\u6BB5\u751F\u6210\u4E34\u65F6\u8868\uFF08Using temporary\uFF09`,
        evidence: row.extra,
        why: "GROUP BY\u3001DISTINCT \u6216 UNION \u672A\u80FD\u6309\u7D22\u5F15\u6709\u5E8F\u8F93\u51FA\uFF0C\u9700\u8981\u521B\u5EFA\u5185\u5B58\u4E34\u65F6\u8868\uFF0C\u8D85\u51FA tmp_table_size \u65F6\u4F1A\u843D\u76D8\u5230 TempTable/InnoDB \u78C1\u76D8\u4E34\u65F6\u8868\u3002",
        suggestionSql: `-- \u8BA9 GROUP BY / DISTINCT \u5217\u987A\u5E8F\u4E0E\u7D22\u5F15\u987A\u5E8F\u4E00\u81F4\uFF1B\u907F\u514D\u65E0\u5173\u5927\u5B57\u6BB5\uFF08TEXT/BLOB\uFF09\u53C2\u4E0E\u805A\u5408`,
        verifyCmd: `SHOW GLOBAL STATUS LIKE 'Created_tmp%tables';`,
        relatedTopicId: "mysql"
      });
    }
    if (extraLower.includes("using filesort")) {
      findings.push({
        ruleId: "filesort",
        severity: "warn",
        group: "\u6392\u5E8F\u4E0E\u4E34\u65F6\u8868",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u89E6\u53D1\u989D\u5916\u6392\u5E8F\uFF08Using filesort\uFF09`,
        evidence: row.extra,
        why: "ORDER BY \u65E0\u6CD5\u76F4\u63A5\u5229\u7528\u7D22\u5F15\u7684\u7269\u7406\u6709\u5E8F\u6027\uFF0C\u9700\u5728 sort_buffer \u4E2D\u6392\u5E8F\uFF1B\u6570\u636E\u91CF\u8D85\u8FC7\u9608\u503C\u65F6\u4F1A\u89E6\u53D1\u78C1\u76D8\u5F52\u5E76\u6392\u5E8F\u3002",
        suggestionSql: `-- \u786E\u4FDD\u8054\u5408\u7D22\u5F15\u6309 (\u7B49\u503C\u8FC7\u6EE4\u5217..., \u6392\u5E8F\u5217) \u6392\u5217\uFF0C\u5E76\u6838\u67E5 ASC/DESC \u65B9\u5411\u662F\u5426\u4E00\u81F4\uFF08MySQL 8.0 \u652F\u6301\u964D\u5E8F\u7D22\u5F15\uFF09`,
        verifyCmd: `SHOW VARIABLES LIKE 'sort_buffer_size';`,
        relatedTopicId: "sqlplan"
      });
    }
    if (row.filtered != null && row.filtered > 0 && row.filtered < 20 && row.rows >= 500) {
      findings.push({
        ruleId: "low-filtered",
        severity: "info",
        group: "\u7D22\u5F15\u9009\u62E9",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u6709\u6548\u8FC7\u6EE4\u7387\u504F\u4F4E\uFF08filtered=${row.filtered}%\uFF09`,
        evidence: `\u9884\u8BA1\u626B\u63CF ${row.rows.toLocaleString()} \u884C\uFF0C\u4EC5\u7EA6 ${Math.round(row.rows * row.filtered / 100).toLocaleString()} \u884C\u8FDB\u5165\u540E\u7EED\u9636\u6BB5`,
        why: "\u8D85\u8FC7 80% \u7684\u626B\u63CF\u884C\u5728 Server \u5C42\u6216\u56DE\u8868\u540E\u624D\u88AB\u4E22\u5F03\uFF0C\u5B58\u5728\u660E\u663E\u7684 I/O \u6D6A\u8D39\u3002",
        suggestionSql: `-- \u68C0\u67E5\u9AD8\u9891\u7B49\u503C/\u9AD8\u533A\u5206\u5EA6\u8C13\u8BCD\u662F\u5426\u7F3A\u5931\u5728\u7D22\u5F15\u524D\u7F00\u4E2D\uFF0C\u5FC5\u8981\u65F6\u542F\u7528\u7D22\u5F15\u4E0B\u63A8\uFF08ICP\uFF09\u53CB\u597D\u5B57\u6BB5\u987A\u5E8F`,
        verifyCmd: `SELECT COUNT(DISTINCT <col>) / COUNT(*) AS selectivity FROM \`${row.table}\`;`,
        relatedTopicId: "sqlplan"
      });
    }
    if (row.rows >= 1e5 && typeLower !== "all") {
      findings.push({
        ruleId: "high-row-estimate",
        severity: "warn",
        group: "\u626B\u63CF\u65B9\u5F0F",
        table: row.table,
        line: row.line,
        title: `\u5373\u4FBF\u547D\u4E2D\u7D22\u5F15\uFF0C\u9884\u4F30\u626B\u63CF\u884C\u6570\u4ECD\u8FBE ${row.rows.toLocaleString()}`,
        evidence: `type=${row.accessType || "unknown"}, key=${row.key ?? "NULL"}`,
        why: "\u8FC7\u5BBD\u7684 range \u626B\u63CF\u6216\u4F4E\u9009\u62E9\u6027\u4E8C\u7EA7\u7D22\u5F15\u4ECD\u53EF\u80FD\u5BFC\u81F4\u5927\u91CF\u968F\u673A\u56DE\u8868\u4E0E\u957F\u4E8B\u52A1\u6301\u6709\u9501\u65F6\u95F4\u504F\u957F\u3002",
        suggestionSql: `-- \u6536\u7A84\u65F6\u95F4/\u5206\u7247\u7A97\u53E3\uFF0C\u6216\u91C7\u7528\u6E38\u6807\u5206\u9875\uFF08WHERE id > ? ORDER BY id LIMIT N\uFF09\u66FF\u4EE3\u5927 OFFSET`,
        verifyCmd: `EXPLAIN ANALYZE SELECT ... FROM \`${row.table}\` LIMIT 20;`,
        relatedTopicId: "sharding"
      });
    }
  }
  if (rows.length >= 2 && product >= 1e7) {
    findings.push({
      ruleId: "cartesian-estimate",
      severity: "critical",
      group: "\u5173\u8054\u4E0E\u9A71\u52A8",
      table: rows.map((r) => r.table).join(" \xD7 "),
      line: rows[0].line,
      title: `\u591A\u8868\u4F30\u7B97\u884C\u6570\u4E58\u79EF\u8FC7\u9AD8\uFF08\u7EA6 ${product.toExponential(1)}\uFF09`,
      evidence: rows.map((r) => `${r.table}(${r.rows})`).join(" \xD7 "),
      why: "\u5F53\u5C0F\u8868\u672A\u5148\u8FC7\u6EE4\u6216\u88AB\u9A71\u52A8\u8868\u7F3A\u5C11\u7D22\u5F15\u65F6\uFF0C\u5D4C\u5957\u5FAA\u73AF\u6210\u672C\u5448\u6307\u6570\u653E\u5927\uFF0C\u6781\u6613\u5F15\u53D1\u8FDE\u63A5\u6C60\u5360\u6EE1\u4E0E\u6570\u636E\u5E93 CPU \u98D9\u9AD8\u3002",
      suggestionSql: `-- \u786E\u8BA4\u5C0F\u7ED3\u679C\u96C6\u8868\u4F5C\u4E3A\u9A71\u52A8\u8868\uFF0C\u5E76\u4E3A\u6240\u6709\u88AB\u9A71\u52A8\u8868\u7684 ON \u5217\u5EFA\u7ACB\u7D22\u5F15\uFF1B\u5FC5\u8981\u65F6\u62C6\u5206\u67E5\u8BE2\u5728\u5E94\u7528\u5C42\u805A\u5408`,
      verifyCmd: `SHOW FULL PROCESSLIST;`,
      relatedTopicId: "zerodowntime"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    format: format2,
    rows,
    findings,
    notices,
    counts,
    coveringCount,
    estimatedExaminedProduct: product,
    passedRuleCount: Math.max(0, TOTAL_EXPLAIN_RULES - triggered),
    totalRuleCount: TOTAL_EXPLAIN_RULES
  };
}
function buildExplainMarkdownReport(result) {
  const lines = [
    "# MySQL EXPLAIN \u6267\u884C\u8BA1\u5212\u8BCA\u65AD\u5355",
    "",
    `- \u8F93\u5165\u683C\u5F0F\uFF1A\`${result.format}\``,
    `- \u89E3\u6790\u6B65\u9AA4\u6570\uFF1A${result.rows.length}`,
    `- \u98CE\u9669\u7EDF\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    `- \u8986\u76D6\u7D22\u5F15\u6B65\u9AA4\uFF1A${result.coveringCount}`,
    `- \u89C4\u5219\u901A\u8FC7\uFF1A${result.passedRuleCount}/${result.totalRuleCount}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u5F53\u524D\u8F93\u5165\u672A\u547D\u4E2D\u9AD8\u98CE\u9669\u6267\u884C\u8BA1\u5212\u53CD\u6A21\u5F0F\u3002");
    return lines.join("\n");
  }
  lines.push("## \u547D\u4E2D\u98CE\u9669\u9879", "");
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(
      `### [${label}] ${f.title}`,
      `- \u89C4\u5219 ID\uFF1A\`${f.ruleId}\` \xB7 \u8868\uFF1A\`${f.table}\` \xB7 \u7B2C ${f.line} \u884C`,
      `- \u8BC1\u636E\uFF1A\`${f.evidence}\``,
      `- \u539F\u56E0\uFF1A${f.why}`,
      "",
      "```sql",
      f.suggestionSql,
      "```",
      "",
      `\u6838\u9A8C\u547D\u4EE4\uFF1A\`${f.verifyCmd}\``,
      ""
    );
  }
  return lines.join("\n");
}
function buildExplainSanitizedSummary(result) {
  const header = `Dancing Java EXPLAIN \u8BCA\u65AD\u6458\u8981 \xB7 \u6B65\u9AA4 ${result.rows.length} \xB7 \u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`;
  if (result.findings.length === 0) return `${header}
\u672A\u547D\u4E2D\u98CE\u9669\u9879\uFF08\u4E0D\u542B SQL \u5B57\u9762\u91CF\uFF09\u3002`;
  return [
    header,
    ...result.findings.map((f) => {
      const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      return `- [${label}] ${f.ruleId} (\u7B2C ${f.line} \u884C)\uFF1A${f.group}`;
    })
  ].join("\n");
}

// src/lib/fileAutoRouter.ts
function detectNodeForFile(fileName, content2) {
  const base = fileName.split(/[\\/]/).pop()?.toLowerCase() ?? "";
  const sample = content2.slice(0, 8192);
  if (base === "dockerfile" || base.startsWith("dockerfile.") || base.endsWith(".dockerfile")) {
    return { nodeId: "docker", reason: "\u6587\u4EF6\u540D\u5339\u914D Dockerfile", confidence: "high" };
  }
  if (base === "pom.xml" || base === "build.gradle" || base === "build.gradle.kts" || base === "libs.versions.toml" || /dependency[-_]?tree/.test(base)) {
    return { nodeId: "deps", reason: "\u6587\u4EF6\u540D\u5339\u914D\u4F9D\u8D56\u6E05\u5355", confidence: "high" };
  }
  if (base.endsWith(".java")) {
    return { nodeId: "java", reason: "\u6587\u4EF6\u540D\u5339\u914D Java \u6E90\u7801", confidence: "high" };
  }
  if (base.endsWith(".sql")) {
    if (/^\s*EXPLAIN\b/im.test(sample)) {
      return { nodeId: "explain", reason: "SQL \u5185\u5BB9\u542B EXPLAIN \u8BA1\u5212", confidence: "medium" };
    }
    return { nodeId: "ddl", reason: "\u6587\u4EF6\u540D\u5339\u914D SQL DDL \u811A\u672C", confidence: "high" };
  }
  if (base.endsWith(".json")) {
    if (/upstreamTimeoutMs|gatewayTimeoutMs|serviceReadTimeoutMs|dbAcquireTimeoutMs/.test(sample)) {
      return { nodeId: "timeout", reason: "JSON \u5339\u914D\u8D85\u65F6\u94FE\u8DEF\u9884\u7B97\u7ED3\u6784", confidence: "high" };
    }
    if (/query_block|"table_name"|"access_type"/.test(sample)) {
      return { nodeId: "explain", reason: "JSON \u5339\u914D MySQL EXPLAIN FORMAT=JSON", confidence: "high" };
    }
  }
  if (base.endsWith(".yml") || base.endsWith(".yaml")) {
    if (/^\s*kind:\s*(?:Deployment|StatefulSet|DaemonSet|PodDisruptionBudget|Service|ConfigMap)\b/m.test(sample) && /^\s*apiVersion:/m.test(sample)) {
      return { nodeId: "k8s", reason: "YAML \u5305\u542B K8s apiVersion/kind", confidence: "high" };
    }
    if (/spring\s*:\s*[\s\S]{0,120}(?:kafka|rabbitmq)\s*:/i.test(sample) || /^mq[-_]/i.test(base) || /kafka|rabbitmq/.test(base)) {
      return { nodeId: "mq", reason: "\u914D\u7F6E\u5305\u542B Kafka / RabbitMQ \u6BB5\u843D", confidence: "high" };
    }
    if (/(?:^|\.)(?:application|bootstrap)(?:-[a-z0-9_]+)?\.ya?ml$/i.test(base) || /^\s*(?:server|spring|management|logging)\s*:/m.test(sample)) {
      return { nodeId: "spring", reason: "\u5339\u914D Spring Boot YAML \u914D\u7F6E", confidence: "high" };
    }
  }
  if (base.endsWith(".properties")) {
    if (/kafka|rabbitmq/.test(base) || /(?:enable[-.]auto[-.]commit|max[-.]poll[-.]|producer\.acks|spring\.kafka\.|spring\.rabbitmq\.)/.test(sample)) {
      return { nodeId: "mq", reason: "\u5C5E\u6027\u6587\u4EF6\u5305\u542B Kafka / RabbitMQ \u952E", confidence: "high" };
    }
    return { nodeId: "spring", reason: "\u5339\u914D Spring Boot properties \u914D\u7F6E", confidence: "high" };
  }
  if (base.endsWith(".log") || /gc[-_]?\d*\.log|gclog/.test(base) || /\[gc(?:\s*,|\])|GC pause \(|Pause Young|\[Full GC \(/.test(sample)) {
    if (/\[gc(?:\s*,|\])|GC pause \(|Pause Young|\[Full GC \(/.test(sample)) {
      return { nodeId: "gc", reason: "\u5185\u5BB9\u5339\u914D JDK 8/Unified GC \u65E5\u5FD7", confidence: "high" };
    }
  }
  if (/jstack|threaddump|thread[-_]?dump/.test(base) || /java\.lang\.Thread\.State:|Full thread dump/.test(sample)) {
    return { nodeId: "jstack", reason: "\u5185\u5BB9\u5339\u914D JVM jstack \u7EBF\u7A0B\u6808", confidence: "high" };
  }
  if (/explain/.test(base) || /select_type/.test(sample) && /possible_keys/.test(sample) || /\*{10,}\s*1\.\s*row\s*\*{10,}/.test(sample)) {
    return { nodeId: "explain", reason: "\u5185\u5BB9\u5339\u914D MySQL EXPLAIN \u8F93\u51FA", confidence: "high" };
  }
  if (/jvm|java[-_]?opts/.test(base) || /(?:JAVA_OPTS|JAVA_TOOL_OPTIONS|-XX:\+Use(?:G1|Z|Parallel|ConcMarkSweep|ContainerSupport)|-XX:MaxRAMPercentage)/.test(sample)) {
    return { nodeId: "jvm", reason: "\u5185\u5BB9\u5339\u914D JVM \u542F\u52A8\u53C2\u6570", confidence: "high" };
  }
  if (/^\s*FROM\s+\S+/m.test(sample) && /^\s*(?:ENTRYPOINT|CMD|RUN|COPY)\s+/m.test(sample)) {
    return { nodeId: "docker", reason: "\u5185\u5BB9\u5339\u914D Dockerfile \u6307\u4EE4", confidence: "medium" };
  }
  if (/<project[\s>]|<dependencies[\s>]/i.test(sample)) {
    return { nodeId: "deps", reason: "\u5185\u5BB9\u5339\u914D Maven pom.xml", confidence: "medium" };
  }
  if (/\b(?:CREATE|ALTER)\s+TABLE\b/i.test(sample)) {
    return { nodeId: "ddl", reason: "\u5185\u5BB9\u5339\u914D SQL DDL \u8BED\u53E5", confidence: "medium" };
  }
  return null;
}

// src/lib/gcLogAnalyzer.ts
var MAX_GC_BYTES = 1024 * 1024;
var MAX_GC_LINES = 8e3;
var TOTAL_GC_RULES = 6;
function percentile(sorted, pct) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(pct / 100 * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}
function parseMb(val, unit) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  const u = unit.toUpperCase();
  if (u === "G") return Math.round(n * 1024);
  if (u === "K") return Math.round(n / 1024);
  return Math.round(n);
}
function analyzeGcLog(rawInput) {
  const notices = [];
  const findings = [];
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      events: [],
      findings: [],
      notices: [],
      facts: null,
      stats: {
        pauseCount: 0,
        avgPauseMs: 0,
        p50PauseMs: 0,
        p95PauseMs: 0,
        p99PauseMs: 0,
        maxPauseMs: 0,
        totalPauseMs: 0,
        fullGcCount: 0,
        evacFailureCount: 0,
        humongousCount: 0,
        humongousRatioPct: 0
      },
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_GC_RULES,
      totalRuleCount: TOTAL_GC_RULES,
      truncated: false
    };
  }
  const byteLen = new TextEncoder().encode(rawInput).length;
  let workingText = rawInput;
  let truncated = false;
  if (byteLen > MAX_GC_BYTES) {
    workingText = rawInput.slice(-MAX_GC_BYTES);
    truncated = true;
    notices.push({
      level: "warn",
      message: `\u65E5\u5FD7\u4F53\u79EF ${Math.round(byteLen / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_GC_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\uFF0C\u5DF2\u81EA\u52A8\u622A\u53D6\u672B\u5C3E\u6700\u65B0 ${Math.round(MAX_GC_BYTES / 1024)}KB \u7247\u6BB5\u5206\u6790\u3002`
    });
  }
  let lines = workingText.replace(/\r\n/g, "\n").split("\n");
  if (lines.length > MAX_GC_LINES) {
    lines = lines.slice(-MAX_GC_LINES);
    truncated = true;
    notices.push({
      level: "warn",
      message: `\u65E5\u5FD7\u884C\u6570\u8D85\u51FA ${MAX_GC_LINES} \u884C\u4E0A\u9650\uFF0C\u5DF2\u4EC5\u4FDD\u7559\u6700\u65B0 ${MAX_GC_LINES} \u884C\u53C2\u4E0E\u7EDF\u8BA1\u3002`
    });
  }
  let collectorType = "Unknown";
  let jdkGeneration = "Unknown";
  const events = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (/Using The Z Garbage Collector|ZGC/i.test(line)) collectorType = "ZGC";
    else if (/Using G1|G1 Evacuation Pause|G1 Humongous/i.test(line)) collectorType = "G1";
    else if (/Using Parallel|PSYoungGen|ParOldGen/i.test(line)) collectorType = "Parallel";
    else if (/ConcurrentMarkSweep|ParNew/i.test(line)) collectorType = "CMS";
    const unifiedPause = line.match(/Pause\s+(Young|Mixed|Remark|Cleanup|Full|Mark Start|Mark End|Relocate Start)[^0-9]*?([\d.]+)ms/i);
    if (unifiedPause) {
      jdkGeneration = "Unified";
      const rawKind = unifiedPause[1].toLowerCase();
      const pauseMs = Number(unifiedPause[2]);
      if (!Number.isFinite(pauseMs)) continue;
      const heapMatch = line.match(/(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)/i);
      const kind = rawKind === "full" ? "full" : rawKind === "remark" ? "remark" : rawKind === "cleanup" ? "cleanup" : line.toLowerCase().includes("(mixed)") ? "mixed" : rawKind.includes("mark") || rawKind.includes("relocate") ? "zgc" : "young";
      events.push({
        index: events.length + 1,
        label: kind === "zgc" ? `ZGC ${unifiedPause[1]}` : kind === "full" ? "Full GC" : kind === "mixed" ? "Mixed" : kind === "remark" ? "Remark" : "Young",
        kind,
        pauseMs,
        heapBeforeMb: heapMatch ? parseMb(heapMatch[1], heapMatch[2]) : null,
        heapAfterMb: heapMatch ? parseMb(heapMatch[3], heapMatch[4]) : null,
        heapCapMb: heapMatch ? parseMb(heapMatch[5], heapMatch[6]) : null,
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|evacuation failure/i.test(line),
        line: i + 1
      });
      continue;
    }
    const unifiedHeapMs = line.match(/\[gc[^\]]*\].*?\b(Pause\s+\w+)[^\n]*?(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)\s+([\d.]+)ms/i);
    if (unifiedHeapMs) {
      jdkGeneration = "Unified";
      const pauseMs = Number(unifiedHeapMs[8]);
      const kind = /full/i.test(unifiedHeapMs[1]) ? "full" : /mixed/i.test(line) ? "mixed" : /remark/i.test(line) ? "remark" : "young";
      events.push({
        index: events.length + 1,
        label: kind === "full" ? "Full GC" : kind === "mixed" ? "Mixed" : kind === "remark" ? "Remark" : "Young",
        kind,
        pauseMs,
        heapBeforeMb: parseMb(unifiedHeapMs[2], unifiedHeapMs[3]),
        heapAfterMb: parseMb(unifiedHeapMs[4], unifiedHeapMs[5]),
        heapCapMb: parseMb(unifiedHeapMs[6], unifiedHeapMs[7]),
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|evacuation failure/i.test(line),
        line: i + 1
      });
      continue;
    }
    const legacyMatch = line.match(/\[(Full GC|GC pause|GC)[^\]]*?,\s*([\d.]+)\s*secs\]/i);
    if (legacyMatch) {
      jdkGeneration = "JDK8";
      const pauseMs = Math.round(Number(legacyMatch[2]) * 1e3 * 100) / 100;
      if (!Number.isFinite(pauseMs)) continue;
      const heapMatch = line.match(/(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)/i);
      const isFull = /full gc/i.test(legacyMatch[1]);
      const isMixed = /\(mixed\)/i.test(line);
      const kind = isFull ? "full" : isMixed ? "mixed" : "young";
      events.push({
        index: events.length + 1,
        label: isFull ? "Full GC" : isMixed ? "Mixed" : "Young",
        kind,
        pauseMs,
        heapBeforeMb: heapMatch ? parseMb(heapMatch[1], heapMatch[2]) : null,
        heapAfterMb: heapMatch ? parseMb(heapMatch[3], heapMatch[4]) : null,
        heapCapMb: heapMatch ? parseMb(heapMatch[5], heapMatch[6]) : null,
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|promotion failed/i.test(line),
        line: i + 1
      });
    }
  }
  if (events.length === 0) {
    notices.push({
      level: "warn",
      message: "\u672A\u8BC6\u522B\u5230\u6709\u6548\u7684 GC \u505C\u987F\u8BB0\u5F55\u3002\u652F\u6301 JDK 11\u201321 Unified \u65E5\u5FD7\uFF08-Xlog:gc*\uFF09\u4E0E JDK 8\uFF08-XX:+PrintGCDetails\uFF09\u683C\u5F0F\u3002"
    });
    return {
      events: [],
      findings: [],
      notices,
      facts: null,
      stats: {
        pauseCount: 0,
        avgPauseMs: 0,
        p50PauseMs: 0,
        p95PauseMs: 0,
        p99PauseMs: 0,
        maxPauseMs: 0,
        totalPauseMs: 0,
        fullGcCount: 0,
        evacFailureCount: 0,
        humongousCount: 0,
        humongousRatioPct: 0
      },
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_GC_RULES,
      totalRuleCount: TOTAL_GC_RULES,
      truncated
    };
  }
  const pauses = events.map((e) => e.pauseMs).sort((a, b) => a - b);
  const totalPauseMs = Math.round(pauses.reduce((s, v) => s + v, 0) * 100) / 100;
  const avgPauseMs = Math.round(totalPauseMs / pauses.length * 100) / 100;
  const p50PauseMs = percentile(pauses, 50);
  const p95PauseMs = percentile(pauses, 95);
  const p99PauseMs = percentile(pauses, 99);
  const maxPauseMs = pauses[pauses.length - 1];
  const fullGcCount = events.filter((e) => e.kind === "full").length;
  const evacFailureCount = events.filter((e) => e.evacFailure).length;
  const humongousCount = events.filter((e) => e.humongous).length;
  const humongousRatioPct = Math.round(humongousCount / events.length * 100);
  if (fullGcCount > 0) {
    findings.push({
      ruleId: "gc-full-gc",
      severity: "critical",
      group: "Full GC / \u5931\u8D25",
      title: `\u68C0\u6D4B\u5230 ${fullGcCount} \u6B21 Full GC\uFF08\u5355\u6B21\u6700\u5927 ${maxPauseMs}ms\uFF09`,
      evidence: `Full GC=${fullGcCount}, \u603B\u6682\u505C=${Math.round(totalPauseMs)}ms`,
      why: "G1 / ZGC \u4E0B\u51FA\u73B0 Full GC \u610F\u5473\u7740\u5E76\u53D1\u56DE\u6536\u5DF2\u8FFD\u4E0D\u4E0A\u5206\u914D\u901F\u7387\uFF0C\u6216\u5927\u5BF9\u8C61/\u664B\u5347\u5931\u8D25\u8FEB\u4F7F JVM \u8FDB\u5165\u5168\u5C40 STW \u6574\u7406\uFF0C\u6781\u6613\u89E6\u53D1\u63A2\u9488\u8D85\u65F6\u91CD\u542F\u3002",
      patchSnippet: `# \u5EFA\u8BAE\u91C7\u96C6\u5806\u5185\u5BF9\u8C61\u6784\u6210\u4E0E\u5206\u914D\u901F\u7387\u540E\u9488\u5BF9\u6027\u8C03\u4F18\uFF1A
-XX:InitiatingHeapOccupancyPercent=40
-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/oom.hprof`,
      verifyCmd: "jcmd <pid> GC.heap_info && jcmd <pid> GC.class_histogram | head -n 30",
      relatedTopicId: "jvm"
    });
  }
  if (evacFailureCount > 0) {
    findings.push({
      ruleId: "gc-evac-failure",
      severity: "critical",
      group: "Full GC / \u5931\u8D25",
      title: `\u51FA\u73B0 ${evacFailureCount} \u6B21 To-space exhausted / \u664B\u5347\u5931\u8D25`,
      evidence: `evacuationFailureCount=${evacFailureCount}`,
      why: "\u56DE\u6536\u671F\u95F4\u8001\u5E74\u4EE3\u6216\u7A7A\u95F2 Region \u4E0D\u8DB3\u4EE5\u5BB9\u7EB3\u5B58\u6D3B\u5BF9\u8C61\u590D\u5236\uFF0C\u9000\u5316\u4E3A\u6781\u6162\u7684\u539F\u5730\u5904\u7406\u5E76\u5E38\u5E38\u7D27\u968F Full GC\u3002",
      patchSnippet: `# \u9002\u5F53\u63D0\u524D\u5E76\u53D1\u6807\u8BB0\u5E76\u9884\u7559\u7A7A\u95F2 Region \u6BD4\u4F8B\uFF1A
-XX:G1ReservePercent=15
-XX:InitiatingHeapOccupancyPercent=35`,
      verifyCmd: 'jcmd <pid> VM.flags | tr " " "\\n" | grep -E "G1|Heap|IHOP"',
      relatedTopicId: "jvm"
    });
  }
  if (humongousRatioPct >= 10) {
    findings.push({
      ruleId: "gc-humongous-ratio",
      severity: "warn",
      group: "\u5927\u5BF9\u8C61\u4E0E\u533A\u57DF",
      title: `Humongous \u5927\u5BF9\u8C61\u89E6\u53D1\u5360\u6BD4\u8FBE ${humongousRatioPct}%\uFF08${humongousCount}/${events.length}\uFF09`,
      evidence: `humongousCount=${humongousCount}, ratio=${humongousRatioPct}%`,
      why: "\u8D85\u8FC7 G1 Region \u4E00\u534A\u5927\u5C0F\u7684\u5BF9\u8C61\u76F4\u63A5\u8FDB\u5165\u8001\u5E74\u4EE3\u8FDE\u7EED\u533A\u57DF\uFF0C\u5BB9\u6613\u52A0\u901F\u8001\u5E74\u4EE3\u788E\u7247\u5316\u5E76\u63D0\u524D\u8BF1\u53D1\u5E76\u53D1\u6807\u8BB0\u4E0E Full GC\u3002",
      patchSnippet: `# \u65B9\u6848 A\uFF1A\u5B9A\u4F4D\u5927\u6570\u7EC4/\u5927 JSON/\u5927\u7ED3\u679C\u96C6\u5206\u914D\u5E76\u5206\u9875\u6D41\u5F0F\u5316\uFF08\u9996\u9009\uFF09
# \u65B9\u6848 B\uFF1A\u9002\u5F53\u653E\u5927 Region\uFF08\u5982 8M \u6216 16M\uFF09\uFF1A
-XX:G1HeapRegionSize=8m`,
      verifyCmd: "# \u4F7F\u7528 async-profiler \u6293\u53D6\u5206\u914D\u706B\u7130\u56FE\uFF1Aprofiler start -e alloc -d 20",
      relatedTopicId: "jvm"
    });
  }
  if (maxPauseMs >= 200 && fullGcCount === 0) {
    findings.push({
      ruleId: "gc-high-max-pause",
      severity: maxPauseMs >= 500 ? "critical" : "warn",
      group: "\u505C\u987F\u4E0E\u541E\u5410",
      title: `\u6700\u5927\u5355\u6B21 STW \u505C\u987F\u8FBE ${maxPauseMs}ms\uFF08P95 ${p95PauseMs}ms\uFF09`,
      evidence: `max=${maxPauseMs}ms, p95=${p95PauseMs}ms, avg=${avgPauseMs}ms`,
      why: "\u5373\u4F7F\u672A\u53D1\u751F Full GC\uFF0C\u8D85\u8FC7 200ms\u2013500ms \u7684 STW \u4E5F\u4F1A\u76F4\u63A5\u51FB\u7A7F\u4F4E\u5EF6\u8FDF\u670D\u52A1\u7684 P99 SLO\uFF0C\u5E76\u8BF1\u53D1\u4E0A\u4E0B\u6E38\u91CD\u8BD5\u3002",
      patchSnippet: `# G1 \u4E0B\u53EF\u663E\u5F0F\u7EA6\u675F\u76EE\u6807\u505C\u987F\u65F6\u95F4\u5E76\u5173\u6CE8 RSet \u66F4\u65B0\u8017\u65F6\uFF1A
-XX:MaxGCPauseMillis=100
# \u5BF9\u5EF6\u8FDF\u6781\u654F\u611F\u4E14\u5806 >= 4Gi \u7684 JDK 21 \u670D\u52A1\u53EF\u8BC4\u4F30\u5206\u4EE3 ZGC\uFF1A
-XX:+UseZGC -XX:+ZGenerational`,
      verifyCmd: "jcmd <pid> VM.native_memory summary",
      relatedTopicId: "jvm"
    });
  }
  if (jdkGeneration === "JDK8") {
    findings.push({
      ruleId: "gc-jdk8-legacy-log",
      severity: "info",
      group: "\u91C7\u6837\u4E0E\u53C2\u6570",
      title: "\u8BC6\u522B\u5230 JDK 8 \u4F20\u7EDF GC \u65E5\u5FD7\u683C\u5F0F",
      evidence: "\u68C0\u6D4B\u5230 -XX:+PrintGCDetails \u98CE\u683C\u65E5\u5FD7",
      why: "\u82E5\u8BA1\u5212\u5347\u7EA7\u81F3 JDK 17/21\uFF0C\u539F\u6709 PrintGCDetails \u7B49\u53C2\u6570\u5DF2\u88AB Unified Logging \u66FF\u4EE3\uFF0C\u76F4\u63A5\u900F\u4F20\u4F1A\u5BFC\u81F4 JVM \u542F\u52A8\u62A5\u9519\u3002",
      patchSnippet: `# JDK 17/21 \u63A8\u8350\u7EDF\u4E00\u65E5\u5FD7\u53C2\u6570\uFF1A
-Xlog:gc*,gc+humongous=debug,gc+age=trace:file=/tmp/gc.log:time,uptime,level,tags:filecount=5,filesize=20m`,
      verifyCmd: "java -version",
      relatedTopicId: "k8sadv"
    });
  }
  const facts = {
    collectorType,
    jdkGeneration,
    pauseCount: events.length,
    maxPauseMs,
    p95PauseMs,
    fullGcCount,
    evacuationFailureCount: evacFailureCount,
    humongousCount,
    humongousRatioPct,
    truncated
  };
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    events,
    findings,
    notices,
    facts,
    stats: {
      pauseCount: events.length,
      avgPauseMs,
      p50PauseMs,
      p95PauseMs,
      p99PauseMs,
      maxPauseMs,
      totalPauseMs,
      fullGcCount,
      evacFailureCount,
      humongousCount,
      humongousRatioPct
    },
    counts,
    passedRuleCount: Math.max(0, TOTAL_GC_RULES - triggered),
    totalRuleCount: TOTAL_GC_RULES,
    truncated
  };
}
function buildGcNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (!result.facts && !hasError) {
    return {
      nodeId: "gc",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_GC_RULES,
      headline: "\u5F85\u8F7D\u5165 JDK 8\u201321 GC \u65E5\u5FD7",
      findings: [],
      hasError: false
    };
  }
  const status = hasError ? "error" : result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass";
  const headline = result.facts ? `${result.facts.collectorType} \xB7 ${result.facts.pauseCount} \u6B21 \xB7 max ${result.facts.maxPauseMs}ms \xB7 FullGC ${result.facts.fullGcCount}` : "\u5DF2\u89E3\u6790";
  return {
    nodeId: "gc",
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_GC_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: result.facts?.collectorType ?? "GC",
      title: f.title
    })),
    hasError
  };
}
function buildGcMarkdownReport(result) {
  const lines = [
    "# JVM GC \u65E5\u5FD7\u672C\u5730\u8BCA\u65AD\u5355",
    "",
    `- \u6536\u96C6\u5668\uFF1A\`${result.facts?.collectorType ?? "Unknown"}\` \xB7 \u6682\u505C\u6B21\u6570\uFF1A${result.stats.pauseCount}`,
    `- \u505C\u987F\u5206\u5E03\uFF1AP50 ${result.stats.p50PauseMs}ms \xB7 P95 ${result.stats.p95PauseMs}ms \xB7 Max ${result.stats.maxPauseMs}ms`,
    `- Full GC\uFF1A${result.stats.fullGcCount} \xB7 Evac Failure\uFF1A${result.stats.evacFailureCount} \xB7 Humongous\uFF1A${result.stats.humongousCount} (${result.stats.humongousRatioPct}%)`,
    ""
  ];
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(`### [${label}] ${f.title}`, `- \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u539F\u56E0\uFF1A${f.why}`, "", "```text", f.patchSnippet, "```", "");
  }
  return lines.join("\n");
}

// src/lib/javaCodeAnalyzer.ts
var JAVA_MAX_BYTES = 512 * 1024;
var JAVA_TOTAL_RULES = 8;
function stripJavaCommentsAndStrings(src) {
  const out = [];
  let i = 0;
  const len = src.length;
  while (i < len) {
    const ch = src[i];
    const next = src[i + 1];
    if (ch === "/" && next === "/") {
      while (i < len && src[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < len && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") out.push("\n");
        i++;
      }
      i += 2;
      continue;
    }
    if (ch === '"' && next === '"' && src[i + 2] === '"') {
      i += 3;
      out.push('""');
      while (i < len && !(src[i] === '"' && src[i + 1] === '"' && src[i + 2] === '"')) {
        if (src[i] === "\n") out.push("\n");
        i++;
      }
      i += 3;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      out.push(quote);
      i++;
      while (i < len && src[i] !== quote) {
        if (src[i] === "\\") {
          i += 2;
          continue;
        }
        if (src[i] === "\n") out.push("\n");
        i++;
      }
      if (i < len) {
        out.push(quote);
        i++;
      }
      continue;
    }
    out.push(ch);
    i++;
  }
  return out.join("");
}
function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text[i] === "\n") line++;
  }
  return line;
}
function splitJavaFiles(raw) {
  const markerRe = /^\/\/\s*===\s*(.+?)\s*===\s*$/gm;
  const matches = [];
  let m;
  while ((m = markerRe.exec(raw)) !== null) {
    matches.push({ name: m[1].trim(), start: m.index, bodyStart: m.index + m[0].length });
  }
  if (matches.length === 0) {
    return [{ fileName: "Source.java", raw }];
  }
  return matches.map((cur, idx) => ({
    fileName: cur.name,
    raw: raw.slice(cur.bodyStart, idx + 1 < matches.length ? matches[idx + 1].start : raw.length)
  }));
}
function analyzeJavaCode(rawInput) {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      fileCount: 0,
      lineCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JAVA_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (rawInput.length > JAVA_MAX_BYTES) {
    return {
      fileCount: 0,
      lineCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JAVA_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: `Java \u6E90\u7801\u8F93\u5165\u8D85\u8FC7 ${Math.round(JAVA_MAX_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\u3002` }]
    };
  }
  const chunks = splitJavaFiles(rawInput);
  const findings = [];
  let totalLines = 0;
  let txSelfCallCount = 0;
  let restTemplateNoTimeoutCount = 0;
  let unboundedPoolCount = 0;
  let unsafeDateFormatCount = 0;
  for (const chunk of chunks) {
    const cleaned = stripJavaCommentsAndStrings(chunk.raw);
    const lines = chunk.raw.split(/\r?\n/);
    totalLines += lines.length;
    const loc = (line) => `${chunk.fileName} (\u7B2C ${line} \u884C)`;
    const txMethods = /* @__PURE__ */ new Set();
    const txDeclRe = /@Transactional(?:\s*\([^)]*\))?\s+(?:@[A-Za-z0-9_]+(?:\s*\([^)]*\))?\s+)*(public|protected|private)?\s*(static\s+)?(final\s+)?[\w<>\[\],.?]+\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
    let tm;
    while ((tm = txDeclRe.exec(cleaned)) !== null) {
      const visibility = tm[1] ?? "";
      const isStatic = Boolean(tm[2]);
      const isFinal = Boolean(tm[3]);
      const methodName = tm[4];
      const line = lineNumberAt(cleaned, tm.index);
      if (visibility === "private" || isFinal || isStatic) {
        txSelfCallCount++;
        findings.push({
          nodeId: "java",
          ruleId: "java-transactional-self-call",
          severity: "warn",
          group: "Spring \u4EE3\u7406\u4E0E\u4E8B\u52A1",
          location: loc(line),
          title: `@Transactional \u6807\u6CE8\u5728 ${visibility === "private" ? "private" : isStatic ? "static" : "final"} \u65B9\u6CD5 ${methodName}() \u4E0A\u4F1A\u5BFC\u81F4\u4EE3\u7406\u5931\u6548`,
          evidence: `${visibility || "package"} ${isStatic ? "static " : ""}${isFinal ? "final " : ""}${methodName}()`,
          why: "Spring AOP \u9ED8\u8BA4\u57FA\u4E8E\u52A8\u6001\u4EE3\u7406\u62E6\u622A\u5916\u90E8\u8C03\u7528\uFF0Cprivate/static/final \u65B9\u6CD5\u65E0\u6CD5\u88AB\u4EE3\u7406\u8986\u76D6\uFF0C\u4E8B\u52A1\u6CE8\u89E3\u4F1A\u9759\u9ED8\u5931\u6548\u3002",
          remediation: "\u6539\u4E3A public \u975E final \u5B9E\u4F8B\u65B9\u6CD5\u5E76\u62BD\u79BB\u5230\u72EC\u7ACB Spring Bean \u8C03\u7528\uFF0C\u6216\u663E\u5F0F\u4F7F\u7528 TransactionTemplate\u3002",
          verifyCmd: 'mvn -q test-compile && grep -rn "@Transactional" src/main/java',
          relatedTopicId: "spring"
        });
      } else {
        txMethods.add(methodName);
      }
    }
    for (const methodName of txMethods) {
      const callRe = new RegExp(`(?<!\\.)\\b(?:this\\.)?${methodName}\\s*\\(`, "g");
      const matches = [];
      let cm;
      while ((cm = callRe.exec(cleaned)) !== null) {
        const prefix = cleaned.slice(Math.max(0, cm.index - 40), cm.index);
        if (/\b(?:public|protected|private|void|boolean|int|long|String|Object|List|Map|Set|Optional)\s+$/.test(prefix)) {
          continue;
        }
        matches.push(lineNumberAt(cleaned, cm.index));
      }
      if (matches.length > 0) {
        txSelfCallCount++;
        findings.push({
          nodeId: "java",
          ruleId: "java-transactional-self-call",
          severity: "warn",
          group: "Spring \u4EE3\u7406\u4E0E\u4E8B\u52A1",
          location: loc(matches[0]),
          title: `\u7591\u4F3C\u540C\u7C7B\u81EA\u8C03\u7528 @Transactional \u65B9\u6CD5 ${methodName}()`,
          evidence: `\u540C\u6587\u4EF6\u76F4\u63A5\u8C03\u7528 ${methodName}()\uFF08\u7B2C ${matches.slice(0, 3).join("/")} \u884C\uFF09`,
          why: "\u540C\u7C7B\u5185\u90E8\u8C03\u7528\u7ED5\u8FC7\u4E86 Spring \u4EE3\u7406\u5BF9\u8C61\uFF0C\u4E8B\u52A1\u8FB9\u754C\u3001\u4F20\u64AD\u884C\u4E3A\u4E0E\u56DE\u6EDA\u5207\u9762\u5747\u4E0D\u4F1A\u751F\u6548\u3002",
          remediation: "\u5C06\u4E8B\u52A1\u65B9\u6CD5\u62C6\u5230\u72EC\u7ACB Service Bean\uFF0C\u6216\u6539\u7528\u7F16\u7A0B\u5F0F TransactionTemplate \u7BA1\u7406\u4E8B\u52A1\u8FB9\u754C\u3002",
          verifyCmd: 'grep -rnE "@Transactional|TransactionTemplate" src/main/java',
          relatedTopicId: "spring"
        });
      }
    }
    const hasTimeoutSetup = /(?:setConnectTimeout|setReadTimeout|connectTimeout|readTimeout|RequestConfig|ClientHttpRequestFactory|SimpleClientHttpRequestFactory|HttpComponentsClientHttpRequestFactory)/.test(cleaned);
    const rtRe = /new\s+RestTemplate\s*\(\s*\)/g;
    let rm;
    while ((rm = rtRe.exec(cleaned)) !== null) {
      if (!hasTimeoutSetup) {
        restTemplateNoTimeoutCount++;
        findings.push({
          nodeId: "java",
          ruleId: "java-resttemplate-no-timeout",
          severity: "critical",
          group: "\u8D85\u65F6\u4E0E\u5F39\u6027",
          location: loc(lineNumberAt(cleaned, rm.index)),
          title: "new RestTemplate() \u672A\u663E\u5F0F\u914D\u7F6E\u8FDE\u63A5/\u8BFB\u53D6\u8D85\u65F6",
          evidence: "new RestTemplate()",
          why: "\u65E0\u53C2\u6784\u9020\u9ED8\u8BA4\u4F7F\u7528\u65E0\u754C\u8D85\u65F6\uFF08\u65E0\u9650\u7B49\u5F85\uFF09\uFF0C\u4E0B\u6E38\u60AC\u6302\u4F1A\u8FC5\u901F\u6253\u6EE1 Tomcat \u5DE5\u4F5C\u7EBF\u7A0B\u5E76\u5F15\u53D1\u7EA7\u8054\u96EA\u5D29\u3002",
          remediation: "\u4F7F\u7528 RestTemplateBuilder.setConnectTimeout/setReadTimeout \u6216\u4F20\u5165\u914D\u7F6E\u4E86\u8D85\u65F6\u7684 ClientHttpRequestFactory\uFF08\u6216\u8FC1\u79FB\u81F3 RestClient\uFF09\u3002",
          verifyCmd: 'grep -rn "new RestTemplate()" src/main/java',
          relatedTopicId: "gov"
        });
      }
    }
    const execRe = /Executors\s*\.\s*(newFixedThreadPool|newSingleThreadExecutor|newCachedThreadPool)\s*\(|new\s+LinkedBlockingQueue\s*(?:<[^>]*>)?\s*\(\s*\)/g;
    let em;
    while ((em = execRe.exec(cleaned)) !== null) {
      unboundedPoolCount++;
      const expr = em[1] ? `Executors.${em[1]}(...)` : "new LinkedBlockingQueue<>()";
      findings.push({
        nodeId: "java",
        ruleId: "java-executors-unbounded",
        severity: "critical",
        group: "\u5E76\u53D1\u4E0E\u7EBF\u7A0B\u6C60",
        location: loc(lineNumberAt(cleaned, em.index)),
        title: `${expr} \u5B58\u5728\u65E0\u754C\u961F\u5217\u6216\u65E0\u754C\u7EBF\u7A0B\u6570 OOM \u98CE\u9669`,
        evidence: expr,
        why: "newFixedThreadPool / newSingleThreadExecutor \u9ED8\u8BA4\u91C7\u7528 Integer.MAX_VALUE \u961F\u5217\uFF0CnewCachedThreadPool \u53EF\u65E0\u9650\u521B\u5EFA\u7EBF\u7A0B\uFF0C\u7A81\u589E\u6D41\u91CF\u6781\u6613\u89E6\u53D1 OOM\u3002",
        remediation: "\u663E\u5F0F\u4F7F\u7528 ThreadPoolExecutor \u5E76\u4F20\u5165\u6709\u754C\u961F\u5217\uFF08\u5982 ArrayBlockingQueue<>(256) \u6216\u5E26\u5BB9\u91CF\u7684 LinkedBlockingQueue\uFF09\u53CA\u660E\u786E\u62D2\u7EDD\u7B56\u7565\u3002",
        verifyCmd: 'grep -rnE "Executors\\.new(Fixed|Single|Cached)|new LinkedBlockingQueue" src/main/java',
        relatedTopicId: "threadpool"
      });
    }
    const sdfRe = /\bstatic\b[^;]{0,60}\bSimpleDateFormat\b/g;
    let sm;
    while ((sm = sdfRe.exec(cleaned)) !== null) {
      unsafeDateFormatCount++;
      findings.push({
        nodeId: "java",
        ruleId: "java-simpledateformat-static",
        severity: "critical",
        group: "\u5E76\u53D1\u4E0E\u7EBF\u7A0B\u6C60",
        location: loc(lineNumberAt(cleaned, sm.index)),
        title: "static \u5171\u4EAB SimpleDateFormat \u975E\u7EBF\u7A0B\u5B89\u5168",
        evidence: sm[0].replace(/\s+/g, " ").trim(),
        why: "SimpleDateFormat \u5185\u90E8\u7EF4\u62A4\u53EF\u53D8\u7684 Calendar \u72B6\u6001\uFF0C\u591A\u7EBF\u7A0B\u5E76\u53D1 format/parse \u4F1A\u9020\u6210\u65E5\u671F\u9519\u4E71\u6216 NumberFormatException\u3002",
        remediation: "\u66FF\u6362\u4E3A\u7EBF\u7A0B\u5B89\u5168\u7684 java.time.format.DateTimeFormatter\uFF08\u6216\u6309\u7EBF\u7A0B\u9694\u79BB ThreadLocal\uFF09\u3002",
        verifyCmd: 'grep -rn "SimpleDateFormat" src/main/java',
        relatedTopicId: "threadpool"
      });
    }
    const catchRe = /\bcatch\s*\([^)]+\)\s*\{\s*\}/g;
    let ctm;
    while ((ctm = catchRe.exec(cleaned)) !== null) {
      findings.push({
        nodeId: "java",
        ruleId: "java-empty-catch",
        severity: "warn",
        group: "\u5F02\u5E38\u5904\u7406\u4E0E\u89C2\u6D4B",
        location: loc(lineNumberAt(cleaned, ctm.index)),
        title: "\u5B58\u5728\u7A7A catch \u5757\u9759\u9ED8\u541E\u6389\u5F02\u5E38",
        evidence: "catch (...) { }",
        why: "\u541E\u5F02\u5E38\u4F1A\u9690\u533F\u7F51\u7EDC\u6296\u52A8\u3001\u810F\u6570\u636E\u6216\u4E2D\u65AD\u4FE1\u53F7\uFF0C\u4F7F\u7EBF\u4E0A\u6545\u969C\u5931\u53BB\u6839\u56E0\u65E5\u5FD7\u5E76\u5F15\u53D1\u96BE\u4EE5\u6392\u67E5\u7684\u9759\u9ED8\u9519\u4E71\u3002",
        remediation: "\u81F3\u5C11\u8BB0\u5F55\u4E0A\u4E0B\u6587\u544A\u8B66\u65E5\u5FD7\u6216\u6309\u4E1A\u52A1\u8BED\u4E49\u91CD\u65B0\u629B\u51FA\uFF1B\u82E5\u786E\u5B9E\u9884\u671F\u5FFD\u7565\uFF0C\u8BF7\u6DFB\u52A0\u660E\u786E\u6CE8\u91CA\u4E0E\u539F\u56E0\u3002",
        verifyCmd: 'grep -rnE "catch\\s*\\([^)]+\\)\\s*\\{\\s*\\}" src/main/java',
        relatedTopicId: "obs"
      });
    }
    const asyncTxRe = /@(?:Async|Transactional)(?:\s*\([^)]*\))?\s+@(?:Async|Transactional)(?:\s*\([^)]*\))?/g;
    let am;
    while ((am = asyncTxRe.exec(cleaned)) !== null) {
      if (am[0].includes("@Async") && am[0].includes("@Transactional")) {
        findings.push({
          nodeId: "java",
          ruleId: "java-async-transactional",
          severity: "warn",
          group: "Spring \u4EE3\u7406\u4E0E\u4E8B\u52A1",
          location: loc(lineNumberAt(cleaned, am.index)),
          title: "@Async \u4E0E @Transactional \u53E0\u52A0\u5728\u540C\u4E00\u65B9\u6CD5\u4E0A",
          evidence: "@Async + @Transactional",
          why: "\u5F02\u6B65\u7EBF\u7A0B\u4E0D\u4F1A\u7EE7\u627F\u8C03\u7528\u65B9\u4E8B\u52A1\u4E0A\u4E0B\u6587\uFF0C\u4E14\u4EE3\u7406\u987A\u5E8F\u4E0D\u5F53\u6216\u5F02\u5E38\u88AB\u5F02\u6B65\u6267\u884C\u5668\u541E\u6389\u65F6\u5BB9\u6613\u51FA\u73B0\u90E8\u5206\u63D0\u4EA4\u4E0E\u72B6\u6001\u4E0D\u4E00\u81F4\u3002",
          remediation: "\u5C06\u4E8B\u52A1\u903B\u8F91\u6536\u655B\u5728\u88AB\u5F02\u6B65\u65B9\u6CD5\u8C03\u7528\u7684\u72EC\u7ACB\u540C\u6B65 Service \u4E2D\uFF0C\u5E76\u5728\u4E8B\u52A1\u63D0\u4EA4\u540E\u901A\u8FC7 @TransactionalEventListener(AFTER_COMMIT) \u89E6\u53D1\u5F02\u6B65\u4EFB\u52A1\u3002",
          verifyCmd: 'grep -rnE -A2 "@Async" src/main/java | grep "@Transactional"',
          relatedTopicId: "spring"
        });
      }
    }
    const sysOutRe = /\bSystem\s*\.\s*(?:out|err)\s*\.\s*print(?:ln|f)?\s*\(|\.printStackTrace\s*\(\s*\)/g;
    let som;
    let sysOutHit = 0;
    while ((som = sysOutRe.exec(cleaned)) !== null) {
      sysOutHit++;
      if (sysOutHit === 1) {
        findings.push({
          nodeId: "java",
          ruleId: "java-system-out-printStackTrace",
          severity: "info",
          group: "\u5F02\u5E38\u5904\u7406\u4E0E\u89C2\u6D4B",
          location: loc(lineNumberAt(cleaned, som.index)),
          title: "\u751F\u4EA7\u4EE3\u7801\u4E2D\u5B58\u5728 System.out/err \u6216 printStackTrace()",
          evidence: som[0].trim(),
          why: "\u7ED5\u8FC7 SLF4J/Logback \u65E5\u5FD7\u6846\u67B6\u4F1A\u4E22\u5931 TraceId\u3001\u65E5\u5FD7\u7EA7\u522B\u4E0E\u5F02\u6B65\u5237\u76D8\u4FDD\u62A4\uFF0C\u4E14\u540C\u6B65\u9501\u53EF\u80FD\u62D6\u6162\u9AD8\u5E76\u53D1\u8BF7\u6C42\u3002",
          remediation: '\u7EDF\u4E00\u66FF\u6362\u4E3A SLF4J Logger\uFF08\u5982 log.error("...", ex)\uFF09\u4EE5\u4FBF\u63A5\u5165\u7ED3\u6784\u5316\u65E5\u5FD7\u68C0\u7D22\u4E0E\u544A\u8B66\u3002',
          verifyCmd: 'grep -rnE "System\\.(out|err)\\.print|\\.printStackTrace\\(" src/main/java',
          relatedTopicId: "obs"
        });
      }
    }
    const psMatch = cleaned.match(/\.parallelStream\s*\(/);
    if (psMatch && /(?:Repository|RestTemplate|WebClient|JdbcTemplate|Thread\.sleep|Mapper\.)/.test(cleaned)) {
      findings.push({
        nodeId: "java",
        ruleId: "java-parallel-stream-io",
        severity: "warn",
        group: "\u5E76\u53D1\u4E0E\u7EBF\u7A0B\u6C60",
        location: loc(lineNumberAt(cleaned, psMatch.index ?? 0)),
        title: "parallelStream() \u6240\u5728\u7C7B\u540C\u65F6\u5B58\u5728\u963B\u585E I/O \u6216\u7761\u7720\u8C03\u7528",
        evidence: ".parallelStream() + I/O/DB \u5F15\u7528",
        why: "parallelStream \u5171\u7528\u5168\u5C40 ForkJoinPool.commonPool()\uFF0C\u5728\u5176\u4E2D\u6267\u884C\u963B\u585E DB/HTTP \u8C03\u7528\u4F1A\u62D6\u57AE\u5168\u8FDB\u7A0B\u5E76\u884C\u4EFB\u52A1\u3002",
        remediation: "\u5C06\u963B\u585E I/O \u63D0\u4EA4\u5230\u72EC\u7ACB\u6709\u754C\u4E1A\u52A1\u7EBF\u7A0B\u6C60\u6216\u865A\u62DF\u7EBF\u7A0B\u6267\u884C\u5668\uFF0C\u4EC5\u5728\u7EAF CPU \u5BC6\u96C6\u4E14\u65E0\u5171\u4EAB\u72B6\u6001\u65F6\u4F7F\u7528 parallelStream\u3002",
        verifyCmd: 'grep -rn "parallelStream" src/main/java',
        relatedTopicId: "threadpool"
      });
    }
  }
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    fileCount: chunks.length,
    lineCount: totalLines,
    findings,
    counts,
    passedRuleCount: Math.max(0, JAVA_TOTAL_RULES - triggered),
    totalRuleCount: JAVA_TOTAL_RULES,
    facts: {
      fileCount: chunks.length,
      txSelfCallCount,
      restTemplateNoTimeoutCount,
      unboundedPoolCount,
      unsafeDateFormatCount
    },
    notices: []
  };
}
function buildJavaNodeSummary(res) {
  const hasError = res.notices.some((n) => n.level === "error");
  const status = res.fileCount === 0 && !hasError ? "idle" : hasError ? "error" : res.counts.critical > 0 || res.counts.warn > 0 ? "risk" : "pass";
  return {
    nodeId: "java",
    status,
    counts: res.counts,
    passedRuleCount: res.passedRuleCount,
    totalRuleCount: res.totalRuleCount,
    headline: status === "idle" ? "\u5F85\u8F7D\u5165 Java \u6E90\u7801" : hasError ? res.notices[0]?.message ?? "Java \u89E3\u6790\u5931\u8D25" : `${res.fileCount} \u6587\u4EF6 \xB7 ${res.lineCount} \u884C \xB7 \u65E0\u8D85\u65F6 ${res.facts?.restTemplateNoTimeoutCount ?? 0} \xB7 \u65E0\u754C\u6C60 ${res.facts?.unboundedPoolCount ?? 0}`,
    findings: res.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title
    })),
    hasError
  };
}
function buildJavaMarkdownReport(res) {
  const lines = [
    "# Dancing Java \xB7 Java \u6E90\u7801\u9759\u6001\u4F53\u68C0\u62A5\u544A",
    "",
    `- \u626B\u63CF\u6587\u4EF6\uFF1A${res.fileCount} \u4E2A\uFF08${res.lineCount} \u884C\uFF09`,
    `- \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${res.counts.critical} \xB7 \u9AD8\u5371 ${res.counts.warn} \xB7 \u5EFA\u8BAE ${res.counts.info}`,
    `- \u89C4\u5219\u901A\u8FC7\uFF1A${res.passedRuleCount}/${res.totalRuleCount}`,
    "",
    "> \u8BDA\u5B9E\u58F0\u660E\uFF1A\u672C\u5F15\u64CE\u4E3A\u7EAF\u524D\u7AEF\u8BCD\u6CD5/\u7ED3\u6784\u542F\u53D1\u5F0F\u626B\u63CF\uFF0C\u4E0D\u66FF\u4EE3\u5B8C\u6574 javac \u7C7B\u578B\u89E3\u6790\u6216 SpotBugs / ErrorProne / PMD \u6570\u636E\u6D41\u5206\u6790\u3002",
    ""
  ];
  if (res.findings.length === 0) {
    lines.push("\u672A\u547D\u4E2D\u98CE\u9669\u89C4\u5219\u3002");
  } else {
    for (const f of res.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(
        `### [${sev}] ${f.title}`,
        `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u4F4D\u7F6E\uFF1A${f.location}`,
        `- \u8BC1\u636E\uFF1A\`${f.evidence}\``,
        `- \u539F\u56E0\uFF1A${f.why}`,
        `- \u5EFA\u8BAE\uFF1A${f.remediation}`,
        `- \u6838\u9A8C\uFF1A\`${f.verifyCmd}\``,
        ""
      );
    }
  }
  return lines.join("\n");
}

// src/lib/jstackAnalyzer.ts
var MAX_JSTACK_BYTES = 512 * 1024;
function extractPoolPrefix(name) {
  const cleaned = name.replace(/-\d+(?:-\d+)*$/, "").replace(/\s+#\d+$/, "").replace(/-\d+-thread-\d+$/, "").trim();
  return cleaned || name;
}
function emptyStateCounts() {
  return {
    RUNNABLE: 0,
    BLOCKED: 0,
    WAITING: 0,
    TIMED_WAITING: 0,
    NEW: 0,
    TERMINATED: 0,
    UNKNOWN: 0
  };
}
function parseFooterDeadlocks(text) {
  const idx = text.search(/Found\s+(?:\d+|one)\s+Java-level deadlock/i);
  if (idx < 0) return [];
  const section = text.slice(idx);
  const names = [];
  for (const line of section.split("\n")) {
    const m = line.match(/^"([^"]+)":\s*$/);
    if (m && !names.includes(m[1])) names.push(m[1]);
  }
  if (names.length < 2) return [];
  return [
    {
      source: "jvm-footer",
      threads: names,
      description: `JVM \u660E\u786E\u62A5\u544A\u6B7B\u9501\u73AF\u6D89\u53CA\uFF1A${names.join(" \u2194 ")}`
    }
  ];
}
function detectWaitGraphCycles(threads, lockOwnerMap) {
  const waitMap = /* @__PURE__ */ new Map();
  for (const t of threads) {
    if (!t.waitingLockId) continue;
    const owner = lockOwnerMap.get(t.waitingLockId);
    if (owner && owner.name !== t.name) {
      waitMap.set(t.name, owner.name);
    }
  }
  const visited = /* @__PURE__ */ new Set();
  const cycles = [];
  const seenKeys = /* @__PURE__ */ new Set();
  for (const start of waitMap.keys()) {
    if (visited.has(start)) continue;
    const path2 = [];
    const pathIdx = /* @__PURE__ */ new Map();
    let curr = start;
    while (curr && !visited.has(curr)) {
      if (pathIdx.has(curr)) {
        const cycle = path2.slice(pathIdx.get(curr));
        const key = [...cycle].sort().join("|");
        if (!seenKeys.has(key) && cycle.length >= 2) {
          seenKeys.add(key);
          cycles.push({
            source: "wait-graph",
            threads: cycle,
            description: `\u7B49\u5F85\u56FE\u68C0\u6D4B\u5230\u9501\u73AF\uFF1A${cycle.join(" \u2192 ")} \u2192 ${cycle[0]}`
          });
        }
        break;
      }
      pathIdx.set(curr, path2.length);
      path2.push(curr);
      curr = waitMap.get(curr);
    }
    for (const p of path2) visited.add(p);
  }
  return cycles;
}
function analyzeJstack(rawInput) {
  const notices = [];
  const stateCounts = emptyStateCounts();
  if (!rawInput.trim()) {
    return {
      totalThreads: 0,
      stateCounts,
      deadlocks: [],
      lockHotspots: [],
      poolClusters: [],
      duplicateStacks: [],
      findings: [],
      notices: [],
      suggestedArthas: [],
      counts: { critical: 0, warn: 0, info: 0 }
    };
  }
  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_JSTACK_BYTES) {
    notices.push({
      level: "error",
      message: `\u7EBF\u7A0B\u6808\u4F53\u79EF ${Math.round(byteLen / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_JSTACK_BYTES / 1024)}KB \u4E0A\u9650\uFF0C\u8BF7\u622A\u53D6\u5355\u6B21\u5FEB\u7167\u7C98\u8D34\u3002`
    });
    return {
      totalThreads: 0,
      stateCounts,
      deadlocks: [],
      lockHotspots: [],
      poolClusters: [],
      duplicateStacks: [],
      findings: [],
      notices,
      suggestedArthas: [],
      counts: { critical: 0, warn: 0, info: 0 }
    };
  }
  const lines = rawInput.replace(/\r\n/g, "\n").split("\n");
  const threads = [];
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^Found\s+(?:\d+|one)\s+Java-level deadlock/i.test(line.trim())) {
      break;
    }
    const headerMatch = line.match(/^"([^"]+)"(?:\s+#\d+)?(?:\s+\[\d+\])?.*$/);
    if (headerMatch && !line.trim().endsWith(":")) {
      const tidMatch = line.match(/\btid=(\S+)/);
      const nidMatch = line.match(/\bnid=(\S+)/);
      current = {
        name: headerMatch[1],
        tid: tidMatch?.[1] ?? null,
        nid: nidMatch?.[1] ?? null,
        state: "UNKNOWN",
        stateDetail: "",
        daemon: /\bdaemon\b/.test(line),
        frames: [],
        lockedIds: [],
        lockedClasses: {},
        waitingLockId: null,
        waitingLockClass: null,
        parkingId: null,
        parkingClass: null,
        line: i + 1,
        poolPrefix: extractPoolPrefix(headerMatch[1])
      };
      threads.push(current);
      continue;
    }
    if (!current) continue;
    const stateMatch = line.match(/java\.lang\.Thread\.State:\s*([A-Z_]+)(?:\s*\(([^)]*)\))?/);
    if (stateMatch) {
      const s = stateMatch[1];
      current.state = s in stateCounts ? s : "UNKNOWN";
      current.stateDetail = stateMatch[2] ?? "";
      continue;
    }
    const frameMatch = line.match(/^\s*at\s+(.+)$/);
    if (frameMatch) {
      current.frames.push(frameMatch[1].trim());
      continue;
    }
    const lockedMatch = line.match(/-\s*locked\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (lockedMatch) {
      current.lockedIds.push(lockedMatch[1]);
      current.lockedClasses[lockedMatch[1]] = lockedMatch[2];
      continue;
    }
    const waitMatch = line.match(/-\s*waiting to lock\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (waitMatch) {
      current.waitingLockId = waitMatch[1];
      current.waitingLockClass = waitMatch[2];
      continue;
    }
    const parkMatch = line.match(/-\s*parking to wait for\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (parkMatch) {
      current.parkingId = parkMatch[1];
      current.parkingClass = parkMatch[2];
    }
  }
  if (threads.length === 0) {
    notices.push({
      level: "warn",
      message: '\u672A\u8BC6\u522B\u5230 HotSpot \u7EBF\u7A0B\u5934\uFF08\u5F62\u5982 "http-nio-8080-exec-1" #31 ...\uFF09\u3002\u8BF7\u7C98\u8D34 jstack -l <pid> \u6216 jcmd <pid> Thread.print \u8F93\u51FA\u3002'
    });
  }
  const lockOwnerMap = /* @__PURE__ */ new Map();
  const waitersByLock = /* @__PURE__ */ new Map();
  const poolMap = /* @__PURE__ */ new Map();
  const stackMap = /* @__PURE__ */ new Map();
  for (const t of threads) {
    stateCounts[t.state]++;
    for (const lid of t.lockedIds) {
      lockOwnerMap.set(lid, t);
    }
    if (t.waitingLockId) {
      const existing = waitersByLock.get(t.waitingLockId) ?? {
        lockClass: t.waitingLockClass ?? "java.lang.Object",
        waiters: []
      };
      existing.waiters.push(t.name);
      waitersByLock.set(t.waitingLockId, existing);
    }
    const pool = poolMap.get(t.poolPrefix) ?? {
      prefix: t.poolPrefix,
      count: 0,
      runnable: 0,
      blocked: 0,
      waiting: 0
    };
    pool.count++;
    if (t.state === "RUNNABLE") pool.runnable++;
    else if (t.state === "BLOCKED") pool.blocked++;
    else if (t.state === "WAITING" || t.state === "TIMED_WAITING") pool.waiting++;
    poolMap.set(t.poolPrefix, pool);
    if (t.frames.length > 0) {
      const topFrames = t.frames.slice(0, 4);
      const sig = `${t.state}|${topFrames.join(" <- ")}`;
      const existingStack = stackMap.get(sig) ?? {
        signature: sig,
        topFrames,
        count: 0,
        state: t.state,
        sampleThreads: []
      };
      existingStack.count++;
      if (existingStack.sampleThreads.length < 3) {
        existingStack.sampleThreads.push(t.name);
      }
      stackMap.set(sig, existingStack);
    }
  }
  const lockHotspots = Array.from(waitersByLock.entries()).map(([lockId, info]) => {
    const owner = lockOwnerMap.get(lockId) ?? null;
    return {
      lockId,
      lockClass: info.lockClass,
      ownerName: owner?.name ?? null,
      ownerNid: owner?.nid ?? null,
      waiters: info.waiters
    };
  }).sort((a, b) => b.waiters.length - a.waiters.length);
  const footerDeadlocks = parseFooterDeadlocks(rawInput);
  const graphDeadlocks = footerDeadlocks.length === 0 ? detectWaitGraphCycles(threads, lockOwnerMap) : [];
  const deadlocks = [...footerDeadlocks, ...graphDeadlocks];
  const poolClusters = Array.from(poolMap.values()).sort((a, b) => b.count - a.count);
  const duplicateStacks = Array.from(stackMap.values()).filter((s) => s.count >= 2).sort((a, b) => b.count - a.count);
  const findings = [];
  const suggestedArthas = /* @__PURE__ */ new Set();
  for (const dl of deadlocks) {
    findings.push({
      ruleId: "deadlock-cycle",
      severity: "critical",
      group: "\u6B7B\u9501",
      title: `\u68C0\u6D4B\u5230\u7EBF\u7A0B\u6B7B\u9501\u73AF\uFF08\u6D89\u53CA ${dl.threads.length} \u6761\u7EBF\u7A0B\uFF09`,
      evidence: dl.description,
      why: "\u7EBF\u7A0B\u4E92\u6301\u5BF9\u65B9\u7B49\u5F85\u7684\u76D1\u63A7\u5668\u9501\uFF0C\u5728\u6CA1\u6709\u91CD\u542F\u6216\u6253\u65AD\u7684\u60C5\u51B5\u4E0B\u6C38\u4E0D\u4F1A\u81EA\u884C\u6062\u590D\uFF0C\u76F8\u5173\u4E1A\u52A1\u8BF7\u6C42\u4F1A\u6C38\u4E45\u6302\u8D77\u3002",
      arthasCmd: "thread -b",
      relatedTopicId: "sync"
    });
    suggestedArthas.add("thread -b");
  }
  for (const hs of lockHotspots) {
    if (hs.waiters.length >= 2) {
      findings.push({
        ruleId: "lock-contention",
        severity: hs.waiters.length >= 4 ? "critical" : "warn",
        group: "\u9501\u7ADE\u4E89",
        title: `\u9501 <${hs.lockId}>\uFF08${hs.lockClass}\uFF09\u5806\u79EF ${hs.waiters.length} \u6761\u7B49\u5F85\u7EBF\u7A0B`,
        evidence: `\u6301\u6709\u8005\uFF1A${hs.ownerName ?? "\u672A\u5728\u5F53\u524D\u5FEB\u7167\u6355\u83B7"}${hs.ownerNid ? ` (nid=${hs.ownerNid})` : ""}`,
        why: "\u540C\u6B65\u5757\u5185\u82E5\u6267\u884C\u8FDC\u7A0B RPC\u3001\u6570\u636E\u5E93\u67E5\u8BE2\u6216\u78C1\u76D8 I/O\uFF0C\u4F1A\u628A\u5E76\u53D1\u8BF7\u6C42\u4E32\u884C\u5316\uFF0C\u77AC\u95F4\u6253\u6EE1\u4E0A\u6E38\u5DE5\u4F5C\u7EBF\u7A0B\u6C60\u3002",
        arthasCmd: hs.ownerName ? `thread -b
# \u5982\u65E0\u6B7B\u9501\uFF0C\u8FDB\u4E00\u6B65\u67E5\u770B\u6301\u9501\u70ED\u70B9\uFF1A
thread -n 3 -i 1000` : "thread -b",
        relatedTopicId: "aqs"
      });
      suggestedArthas.add("thread -b");
      suggestedArthas.add("thread --state BLOCKED");
    }
  }
  const regexRunnable = threads.filter(
    (t) => t.state === "RUNNABLE" && t.frames.some((f) => f.includes("java.util.regex.Pattern"))
  );
  if (regexRunnable.length >= 1) {
    findings.push({
      ruleId: "regex-redos",
      severity: regexRunnable.length >= 2 ? "critical" : "warn",
      group: "CPU / \u70ED\u70B9",
      title: `\u53D1\u73B0 ${regexRunnable.length} \u6761 RUNNABLE \u7EBF\u7A0B\u505C\u7559\u5728\u6B63\u5219\u5F15\u64CE\uFF08\u7591\u4F3C ReDoS \u56DE\u6EAF\uFF09`,
      evidence: `\u6837\u672C\u7EBF\u7A0B\uFF1A${regexRunnable.slice(0, 3).map((t) => t.name).join(", ")}`,
      why: "\u5305\u542B\u5D4C\u5957\u91CF\u8BCD\u6216\u91CD\u53E0\u5206\u652F\u7684 Java \u6B63\u5219\u5728\u6076\u610F\u6216\u8D85\u957F\u8F93\u5165\u4E0B\u4F1A\u89E6\u53D1\u6307\u6570\u7EA7\u56DE\u6EAF\uFF0C\u5355\u6761\u8BF7\u6C42\u5373\u53EF\u6253\u6EE1\u5355\u6838 CPU\u3002",
      arthasCmd: "thread -n 5 -i 2000\n# \u91C7\u6837\u706B\u7130\u56FE\u5B9A\u4F4D\u8C03\u7528\u65B9\uFF1A\nprofiler start --event cpu --duration 15",
      relatedTopicId: "obs"
    });
    suggestedArthas.add("thread -n 5 -i 2000");
    suggestedArthas.add("profiler start --event cpu --duration 15");
  }
  for (const ds of duplicateStacks) {
    const isIdleWait = (ds.state === "WAITING" || ds.state === "TIMED_WAITING") && ds.topFrames.some((f) => f.includes("Unsafe.park") || f.includes("Object.wait"));
    if (!isIdleWait && ds.count >= 3) {
      findings.push({
        ruleId: "duplicate-hot-stack",
        severity: ds.state === "RUNNABLE" ? "warn" : "info",
        group: "\u91CD\u590D\u6808",
        title: `${ds.count} \u6761 ${ds.state} \u7EBF\u7A0B\u5361\u5728\u5B8C\u5168\u76F8\u540C\u7684\u9876\u5C42\u6808\u5E27`,
        evidence: ds.topFrames[0] ?? "",
        why: "\u5927\u91CF\u975E\u7A7A\u95F2\u7EBF\u7A0B\u505C\u5728\u540C\u4E00\u8C03\u7528\u70B9\uFF0C\u901A\u5E38\u610F\u5473\u7740\u5171\u4EAB\u8D44\u6E90\u74F6\u9888\uFF08\u4E0B\u6E38\u63A5\u53E3\u8D85\u65F6\u3001\u8FDE\u63A5\u6C60\u8017\u5C3D\u3001\u540C\u4E00\u628A\u9501\u6216\u70ED\u5FAA\u73AF\uFF09\u3002",
        arthasCmd: `thread --state ${ds.state}`,
        relatedTopicId: "threadpool"
      });
      suggestedArthas.add(`thread --state ${ds.state}`);
    }
  }
  const blockedRatio = threads.length > 0 ? stateCounts.BLOCKED / threads.length : 0;
  if (stateCounts.BLOCKED >= 3 && blockedRatio >= 0.25 && deadlocks.length === 0) {
    findings.push({
      ruleId: "high-blocked-ratio",
      severity: "warn",
      group: "\u7EBF\u7A0B\u6C60",
      title: `BLOCKED \u7EBF\u7A0B\u5360\u6BD4\u8FBE ${Math.round(blockedRatio * 100)}%\uFF08${stateCounts.BLOCKED}/${threads.length}\uFF09`,
      evidence: `RUNNABLE=${stateCounts.RUNNABLE}, WAITING=${stateCounts.WAITING}, TIMED_WAITING=${stateCounts.TIMED_WAITING}`,
      why: "\u8D85\u8FC7\u56DB\u5206\u4E4B\u4E00\u7EBF\u7A0B\u5904\u4E8E\u5BF9\u8C61\u76D1\u63A7\u5668\u963B\u585E\u6001\uFF0C\u670D\u52A1\u541E\u5410\u5DF2\u53D7\u9501\u7C92\u5EA6\u9650\u5236\u3002",
      arthasCmd: "thread --state BLOCKED",
      relatedTopicId: "threadpool"
    });
  }
  if (suggestedArthas.size === 0 && threads.length > 0) {
    suggestedArthas.add("thread -n 3 -i 1000");
  }
  const sevOrder = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);
  return {
    totalThreads: threads.length,
    stateCounts,
    deadlocks,
    lockHotspots,
    poolClusters,
    duplicateStacks,
    findings,
    notices,
    suggestedArthas: Array.from(suggestedArthas),
    counts: {
      critical: findings.filter((f) => f.severity === "critical").length,
      warn: findings.filter((f) => f.severity === "warn").length,
      info: findings.filter((f) => f.severity === "info").length
    }
  };
}
function buildJstackMarkdownReport(result) {
  const lines = [
    "# jstack \u7EBF\u7A0B\u6808\u4E0E\u963B\u585E\u5206\u6790\u5355",
    "",
    `- \u603B\u7EBF\u7A0B\u6570\uFF1A${result.totalThreads}`,
    `- \u72B6\u6001\u5206\u5E03\uFF1ARUNNABLE ${result.stateCounts.RUNNABLE} \xB7 BLOCKED ${result.stateCounts.BLOCKED} \xB7 WAITING ${result.stateCounts.WAITING} \xB7 TIMED_WAITING ${result.stateCounts.TIMED_WAITING}`,
    `- \u6B7B\u9501\u73AF\uFF1A${result.deadlocks.length}`,
    `- \u9501\u7ADE\u4E89\u70ED\u70B9\uFF1A${result.lockHotspots.filter((h) => h.waiters.length >= 2).length}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u5F53\u524D\u7EBF\u7A0B\u6808\u5FEB\u7167\u672A\u53D1\u73B0\u6B7B\u9501\u3001\u4E25\u91CD\u9501\u5806\u79EF\u6216\u5DF2\u77E5\u70ED\u70B9\u53CD\u6A21\u5F0F\u3002");
    return lines.join("\n");
  }
  lines.push("## \u547D\u4E2D\u98CE\u9669\u9879", "");
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(
      `### [${label}] ${f.title}`,
      `- \u8BC1\u636E\uFF1A\`${f.evidence}\``,
      `- \u539F\u56E0\uFF1A${f.why}`,
      "",
      "```bash",
      f.arthasCmd,
      "```",
      ""
    );
  }
  return lines.join("\n");
}

// src/lib/jvmFlagsAnalyzer.ts
var MAX_JVM_BYTES = 64 * 1024;
var JVM_TOTAL_RULES = 10;
function parseSizeToMi(val) {
  const m = val.trim().match(/^(\d+(?:\.\d+)?)([kKmMgG]?)$/);
  if (!m) return null;
  const num = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === "g") return Math.round(num * 1024);
  if (unit === "k") return Math.round(num / 1024);
  if (unit === "m") return Math.round(num);
  return Math.round(num / (1024 * 1024));
}
function tokenizeJvmInput(raw) {
  const cleaned = raw.replace(/^(?:export\s+)?(?:JAVA_OPTS|JAVA_TOOL_OPTIONS|JVM_OPTS|JDK_JAVA_OPTIONS)\s*=\s*/i, "").replace(/^["']|["']$/g, "").replace(/\\\r?\n/g, " ");
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = re.exec(cleaned)) !== null) {
    const tok = (match[1] ?? match[2] ?? match[3] ?? "").trim();
    if (tok && tok !== ",") tokens.push(tok);
  }
  return tokens;
}
function analyzeJvmFlags(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      tokenCount: 0,
      flagCount: 0,
      detectedCollector: "Unknown",
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (trimmed.length > MAX_JVM_BYTES) {
    return {
      tokenCount: 0,
      flagCount: 0,
      detectedCollector: "Unknown",
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: `JVM \u53C2\u6570\u6587\u672C\u8D85\u8FC7 ${Math.round(MAX_JVM_BYTES / 1024)}KB \u4E0A\u9650\u3002` }]
    };
  }
  const tokens = tokenizeJvmInput(trimmed);
  const flags = tokens.filter((t) => t.startsWith("-"));
  if (flags.length === 0) {
    return {
      tokenCount: tokens.length,
      flagCount: 0,
      detectedCollector: "Unknown",
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: "\u672A\u68C0\u6D4B\u5230 JVM \u53C2\u6570\uFF08\u5982 -Xmx\u3001-XX:+UseG1GC\u3001-Xlog:gc*\uFF09\u3002" }]
    };
  }
  const joined = flags.join(" ");
  const findings = [];
  const collectors = [];
  if (flags.some((f) => f === "-XX:+UseG1GC")) collectors.push("G1");
  if (flags.some((f) => f === "-XX:+UseZGC")) collectors.push("ZGC");
  if (flags.some((f) => f === "-XX:+UseParallelGC" || f === "-XX:+UseParallelOldGC")) collectors.push("Parallel");
  if (flags.some((f) => f === "-XX:+UseConcMarkSweepGC")) collectors.push("CMS");
  if (flags.some((f) => f === "-XX:+UseSerialGC")) collectors.push("Serial");
  const collector = collectors.length === 1 ? collectors[0] : collectors.length > 1 ? collectors[0] : "Unknown";
  let xmxMi = null;
  let xmsMi = null;
  let maxRamPercentage = null;
  let directMemMi = null;
  for (const f of flags) {
    if (f.startsWith("-Xmx")) xmxMi = parseSizeToMi(f.slice(4));
    else if (f.startsWith("-Xms")) xmsMi = parseSizeToMi(f.slice(4));
    else if (/^-XX:MaxRAMPercentage=/i.test(f)) {
      const v = Number(f.split("=")[1]);
      if (Number.isFinite(v)) maxRamPercentage = v;
    } else if (/^-XX:MaxDirectMemorySize=/i.test(f)) {
      directMemMi = parseSizeToMi(f.split("=")[1]);
    }
  }
  const hasHeapDump = flags.some((f) => f === "-XX:+HeapDumpOnOutOfMemoryError");
  const hasExitOnOom = flags.some((f) => f === "-XX:+ExitOnOutOfMemoryError" || f === "-XX:+CrashOnOutOfMemoryError");
  const hasUnifiedGcLog = flags.some((f) => f.startsWith("-Xlog:gc"));
  const hasLegacyGcLog = flags.some((f) => /^-XX:\+PrintGC(?:Details|DateStamps|TimeStamps)?$/i.test(f));
  const hasGcLog = hasUnifiedGcLog || hasLegacyGcLog;
  const hasJdwp = flags.some((f) => f.includes("jdwp"));
  const hasUnauthJmx = flags.some((f) => f.includes("com.sun.management.jmxremote.port=")) && flags.some((f) => f.toLowerCase().includes("jmxremote.authenticate=false"));
  const usesJdk8OnlyFlags = hasLegacyGcLog || flags.some((f) => /^-XX:(?:Max)?PermSize=/i.test(f)) || flags.some((f) => f === "-XX:+UseConcMarkSweepGC" || f === "-XX:+UseParNewGC" || f === "-XX:+AggressiveOpts");
  const detectedJdkTarget = hasUnifiedGcLog || collectors.includes("ZGC") ? 17 : usesJdk8OnlyFlags ? 8 : null;
  if (collectors.length > 1) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-conflicting-collectors",
      severity: "critical",
      group: "GC \u9009\u9879\u51B2\u7A81",
      location: "JAVA_OPTS",
      title: `\u540C\u65F6\u6307\u5B9A\u4E86\u591A\u4E2A\u51B2\u7A81\u7684\u5783\u573E\u56DE\u6536\u5668\uFF1A${collectors.join(" / ")}`,
      evidence: collectors.join(", "),
      why: "HotSpot \u542F\u52A8\u65F6\u4F1A\u76F4\u63A5\u62A5\u9519 Conflicting collector combinations \u5E76\u62D2\u7EDD\u542F\u52A8\u5BB9\u5668\uFF0C\u5BFC\u81F4\u53D1\u5E03 CrashLoopBackOff\u3002",
      remediation: "\u4EC5\u4FDD\u7559\u4E00\u4E2A\u56DE\u6536\u5668\u53C2\u6570\uFF08JDK 17/21 \u901A\u7528\u63A8\u8350 -XX:+UseG1GC \u6216\u4F4E\u5EF6\u8FDF\u573A\u666F -XX:+UseZGC\uFF09\u3002",
      verifyCmd: 'java -XX:+PrintFlagsFinal -version | grep -E "Use(G1|Z|Parallel|Serial)GC"',
      relatedTopicId: "jvm"
    });
  }
  const deprecatedMatches = [];
  if (flags.some((f) => f === "-XX:+UseConcMarkSweepGC" || f === "-XX:+UseParNewGC")) deprecatedMatches.push("CMS/ParNew\uFF08JDK 14 \u79FB\u9664\uFF09");
  if (flags.some((f) => /^-XX:(?:Max)?PermSize=/i.test(f))) deprecatedMatches.push("PermSize\uFF08JDK 8 \u8D77\u5FFD\u7565\uFF0C\u5E94\u6539\u7528 MetaspaceSize\uFF09");
  if (flags.some((f) => f === "-XX:+AggressiveOpts")) deprecatedMatches.push("AggressiveOpts\uFF08JDK 12 \u79FB\u9664\uFF09");
  if (flags.some((f) => f === "-XX:+UseBiasedLocking")) deprecatedMatches.push("UseBiasedLocking\uFF08JDK 15 \u5E9F\u5F03\uFF09");
  if (deprecatedMatches.length > 0) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-removed-flags",
      severity: "critical",
      group: "JDK \u5347\u7EA7\u517C\u5BB9",
      location: "JAVA_OPTS",
      title: `\u5B58\u5728\u5DF2\u5E9F\u5F03\u6216\u65B0\u7248\u672C\u79FB\u9664\u7684 JVM \u53C2\u6570\uFF08${deprecatedMatches.length} \u7C7B\uFF09`,
      evidence: deprecatedMatches.join(" \xB7 "),
      why: "\u4ECE JDK 8 \u5347\u8FC1\u5230 17/21 \u65F6\uFF0C\u79FB\u9664\u53C2\u6570\u4F1A\u5BFC\u81F4 VM \u76F4\u63A5\u9000\u51FA\uFF08Unrecognized VM option\uFF09\uFF0C\u5373\u4F7F\u5FFD\u7565\u53C2\u6570\u4E5F\u4F1A\u8BEF\u5BFC\u8C03\u4F18\u9884\u671F\u3002",
      remediation: "\u5220\u9664 CMS/ParNew/PermSize/AggressiveOpts\uFF0C\u6539\u7528 -XX:+UseG1GC \u4E0E -XX:MaxMetaspaceSize\u3002",
      verifyCmd: "java -XX:+IgnoreUnrecognizedVMOptions -version",
      relatedTopicId: "javamodern"
    });
  }
  if (hasJdwp) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-jdwp-exposed",
      severity: "critical",
      group: "\u5B89\u5168\u4E0E\u51ED\u636E",
      location: "-agentlib:jdwp",
      title: "\u751F\u4EA7\u53C2\u6570\u5F00\u542F\u4E86 JDWP \u8FDC\u7A0B\u8C03\u8BD5\u7AEF\u53E3",
      evidence: flags.find((f) => f.includes("jdwp")) ?? "-agentlib:jdwp",
      why: "JDWP \u534F\u8BAE\u6CA1\u6709\u4EFB\u4F55\u8EAB\u4EFD\u8BA4\u8BC1\uFF0C\u4E00\u65E6\u7F51\u7EDC\u53EF\u8FBE\u5373\u53EF\u76F4\u63A5\u6267\u884C\u4EFB\u610F\u5B57\u8282\u7801\u5B9E\u73B0 RCE\u3002",
      remediation: "\u7ACB\u5373\u79FB\u9664\u751F\u4EA7\u542F\u52A8\u547D\u4EE4\u4E2D\u7684 JDWP \u53C2\u6570\uFF0C\u6392\u969C\u4F18\u5148\u4F7F\u7528 Arthas\uFF08\u5185\u7F51/\u672C\u5730 attach\uFF09\u6216 JFR\u3002",
      verifyCmd: "ps aux | grep -i jdwp",
      relatedTopicId: "security"
    });
  }
  if (hasUnauthJmx) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-unauth-jmx",
      severity: "critical",
      group: "\u5B89\u5168\u4E0E\u51ED\u636E",
      location: "jmxremote",
      title: "JMX \u8FDC\u7A0B\u7AEF\u53E3\u5173\u95ED\u4E86\u8EAB\u4EFD\u8BA4\u8BC1\uFF08authenticate=false\uFF09",
      evidence: "com.sun.management.jmxremote.authenticate=false",
      why: "\u65E0\u8BA4\u8BC1 JMX \u66B4\u9732\u53EF\u88AB\u7528\u4E8E\u53CD\u5E8F\u5217\u5316\u653B\u51FB\u3001\u8BFB\u53D6\u654F\u611F MBean \u751A\u81F3\u89E6\u53D1\u4EFB\u610F\u65B9\u6CD5\u8C03\u7528\u3002",
      remediation: "\u751F\u4EA7\u73AF\u5883\u5173\u95ED\u8FDC\u7A0B JMX \u6539\u7528 Actuator/Prometheus Micrometer\uFF0C\u6216\u5F3A\u5236\u542F\u7528\u8BA4\u8BC1\u4E0E TLS\u3002",
      verifyCmd: "jcmd <pid> VM.flags",
      relatedTopicId: "security"
    });
  }
  if (maxRamPercentage != null && maxRamPercentage > 80) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-ram-pct-high",
      severity: "critical",
      group: "\u5BB9\u5668\u5185\u5B58",
      location: `-XX:MaxRAMPercentage=${maxRamPercentage}`,
      title: `MaxRAMPercentage (${maxRamPercentage}%) \u8FC7\u9AD8\uFF0C\u5806\u5916\u5185\u5B58\u4F59\u91CF\u4E0D\u8DB3`,
      evidence: `-XX:MaxRAMPercentage=${maxRamPercentage}`,
      why: "JVM \u9664\u5806\u5916\u8FD8\u9700\u6D88\u8017 Metaspace\u3001\u7EBF\u7A0B\u6808\u3001DirectBuffer\u3001CodeCache \u4E0E Native \u5206\u914D\uFF1B\u5728 K8s \u4E2D\u5806\u5360\u8D85 80% \u6781\u6613\u89E6\u53D1 cgroup OOMKilled (Exit 137)\u3002",
      remediation: "\u4E00\u822C\u5EFA\u8BAE\u5C06 MaxRAMPercentage \u63A7\u5236\u5728 65%\u201375%\uFF0C\u5E76\u6309\u5B9E\u4F8B\u5B9E\u6D4B RSS \u6821\u9A8C\u5806\u5916\u4F59\u91CF\u3002",
      verifyCmd: "jcmd <pid> VM.native_memory summary",
      relatedTopicId: "linuxoffheap"
    });
  } else if (xmxMi != null && xmsMi != null && xmxMi !== xmsMi) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-xms-xmx-unequal",
      severity: "info",
      group: "\u5185\u5B58\u7A33\u5B9A\u6027",
      location: `-Xms${xmsMi}m / -Xmx${xmxMi}m`,
      title: "Xms \u4E0E Xmx \u4E0D\u76F8\u7B49\uFF0C\u8FD0\u884C\u65F6\u53EF\u80FD\u53D1\u751F\u5806\u6269\u7F29\u5BB9\u6296\u52A8",
      evidence: `Xms=${xmsMi}Mi, Xmx=${xmxMi}Mi`,
      why: "\u5806\u5728\u6D41\u91CF\u6CE2\u5CF0\u6269\u5BB9\u671F\u95F4\u4F1A\u89E6\u53D1 OS \u7F3A\u9875\u4E2D\u65AD\u4E0E\u989D\u5916 GC \u505C\u987F\uFF1B\u56FA\u5B9A\u4E0A\u4E0B\u754C\u6709\u52A9\u4E8E\u964D\u4F4E\u9996\u6CE2\u7A81\u53D1\u6BDB\u523A\u3002",
      remediation: "\u5BB9\u5668\u573A\u666F\u4F18\u5148\u4F7F\u7528\u6210\u5BF9\u7684 -XX:InitialRAMPercentage \u4E0E -XX:MaxRAMPercentage\uFF08\u5982 70.0\uFF09\u3002",
      verifyCmd: "jcmd <pid> GC.heap_info",
      relatedTopicId: "jvm"
    });
  }
  if (hasLegacyGcLog && hasUnifiedGcLog) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-mixed-gc-log-flags",
      severity: "warn",
      group: "GC \u65E5\u5FD7",
      location: "-Xlog:gc / -XX:+PrintGCDetails",
      title: "\u6DF7\u7528\u4E86 JDK 8 PrintGCDetails \u4E0E JDK 9+ Unified Logging (-Xlog:gc)",
      evidence: "\u540C\u65F6\u51FA\u73B0 -Xlog:gc* \u4E0E -XX:+PrintGCDetails",
      why: "JDK 9 \u53CA\u4EE5\u4E0A\u5DF2\u79FB\u9664 PrintGCDetails\uFF0C\u6DF7\u7528\u4F1A\u5BFC\u81F4\u542F\u52A8\u62A5\u9519\uFF1BJDK 8 \u5219\u4E0D\u8BC6\u522B -Xlog \u8BED\u6CD5\u3002",
      remediation: "JDK 8 \u4FDD\u7559 PrintGCDetails + GCLogFileSize\uFF1BJDK 11/17/21 \u7EDF\u4E00\u4F7F\u7528 -Xlog:gc* \u5E76\u914D\u7F6E filecount/filesize \u6EDA\u52A8\u3002",
      verifyCmd: "java -Xlog:help",
      relatedTopicId: "jvm"
    });
  } else if (hasUnifiedGcLog && /file=/i.test(joined) && (!/filecount=/i.test(joined) || !/filesize=/i.test(joined))) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-gclog-unrotated",
      severity: "warn",
      group: "GC \u65E5\u5FD7",
      location: "-Xlog:gc",
      title: "GC \u65E5\u5FD7\u5199\u5165\u6587\u4EF6\u4F46\u672A\u914D\u7F6E filecount/filesize \u6EDA\u52A8\u7B56\u7565",
      evidence: flags.find((f) => f.startsWith("-Xlog:gc")) ?? "-Xlog:gc",
      why: "\u957F\u5468\u671F\u8FD0\u884C\u7684\u5B9E\u4F8B\u82E5\u4E0D\u9650\u5236 GC \u65E5\u5FD7\u603B\u91CF\uFF0C\u53EF\u80FD\u6491\u7206\u5BB9\u5668\u4E34\u65F6\u5B58\u50A8\uFF08ephemeral-storage\uFF09\u5E76\u89E6\u53D1 Pod \u9A71\u9010\u3002",
      remediation: "\u8FFD\u52A0 :filecount=5,filesize=20M\uFF08\u6216\u6302\u8F7D\u6EDA\u52A8\u65E5\u5FD7\u76EE\u5F55\uFF09\u3002",
      verifyCmd: "ls -lh /logs/gc*.log",
      relatedTopicId: "jvm"
    });
  } else if (!hasGcLog) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-missing-gc-log",
      severity: "info",
      group: "\u53EF\u89C2\u6D4B\u53D6\u8BC1",
      location: "JAVA_OPTS",
      title: "\u672A\u5F00\u542F GC \u65E5\u5FD7\uFF0C\u51FA\u73B0 STW \u5C16\u523A\u6216 OOM \u524D\u5146\u65F6\u7F3A\u5C11\u590D\u76D8\u8BC1\u636E",
      evidence: "\u672A\u68C0\u6D4B\u5230 -Xlog:gc* \u6216 -XX:+PrintGCDetails",
      why: "GC \u65E5\u5FD7\u5F00\u9500\u6781\u4F4E\uFF0C\u5374\u80FD\u76F4\u63A5\u8FD8\u539F Full GC\u3001Humongous \u5206\u914D\u4E0E\u664B\u5347\u5931\u8D25\u73B0\u573A\u3002",
      remediation: "JDK 11+ \u6DFB\u52A0 -Xlog:gc*,gc+age=trace:file=/logs/gc-%t.log:time,uptime,level,tags:filecount=5,filesize=20M\u3002",
      verifyCmd: "jcmd <pid> VM.log list",
      relatedTopicId: "jvm"
    });
  }
  if (!hasHeapDump || !hasExitOnOom) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-missing-oom-forensics",
      severity: "warn",
      group: "\u53EF\u89C2\u6D4B\u53D6\u8BC1",
      location: "JAVA_OPTS",
      title: `\u7F3A\u5931 OOM \u515C\u5E95\u53C2\u6570\uFF1A${[!hasHeapDump && "HeapDumpOnOutOfMemoryError", !hasExitOnOom && "ExitOnOutOfMemoryError"].filter(Boolean).join("\u3001")}`,
      evidence: `hasHeapDump=${hasHeapDump}, hasExitOnOom=${hasExitOnOom}`,
      why: "\u7F3A\u5C11 HeapDump \u4F1A\u4E22\u5931\u5185\u5B58\u6CC4\u6F0F\u6839\u56E0\u73B0\u573A\uFF1B\u7F3A\u5C11 ExitOnOutOfMemoryError \u4F1A\u4F7F\u53D1\u751F OOM \u7684\u5B9E\u4F8B\u7EE7\u7EED\u5904\u4E8E\u534A\u6B7B\u4E0D\u6D3B\u72B6\u6001\u5E76\u6301\u7EED\u8FD4\u56DE 500\u3002",
      remediation: "\u5EFA\u8BAE\u914D\u7F6E -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps/heap.hprof\uFF08\u6CE8\u610F\u6302\u8F7D\u72EC\u7ACB\u5377\u4E0E\u5927\u5C0F\u89C4\u5212\uFF09\u4E0E -XX:+ExitOnOutOfMemoryError\u3002",
      verifyCmd: "jcmd <pid> VM.flags | grep OutOfMemory",
      relatedTopicId: "playbook"
    });
  }
  if (directMemMi != null && xmxMi != null && directMemMi > xmxMi) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-direct-mem-large",
      severity: "warn",
      group: "\u5BB9\u5668\u5185\u5B58",
      location: `-XX:MaxDirectMemorySize=${directMemMi}m`,
      title: "\u5806\u5916 DirectMemory \u4E0A\u9650\u5927\u4E8E -Xmx\uFF0C\u5BB9\u5668\u603B\u5185\u5B58\u6838\u7B97\u6613\u88AB\u5FFD\u7565",
      evidence: `Direct=${directMemMi}Mi > Xmx=${xmxMi}Mi`,
      why: "DirectByteBuffer \u4E0D\u8BA1\u5165\u5806\u76D1\u63A7\u9762\u677F\uFF0C\u4F46\u5728 K8s cgroup \u4E2D\u4F1A\u76F4\u63A5\u8BA1\u5165 Pod RSS\uFF0C\u6613\u9020\u6210\u8BEF\u5224\u201C\u5806\u660E\u660E\u5F88\u7A7A\u5374\u88AB OOMKilled\u201D\u3002",
      remediation: "\u7ED3\u5408\u5BB9\u5668 limits.memory \u91CD\u65B0\u6838\u7B97\uFF1AXmx + MaxDirectMemorySize + Metaspace + \u7EBF\u7A0B\u6808 + \u7F13\u51B2 < limit\u3002",
      verifyCmd: "jcmd <pid> VM.native_memory detail",
      relatedTopicId: "linuxoffheap"
    });
  }
  if (!flags.some((f) => f.includes("networkaddress.cache.ttl") || f.includes("sun.net.inetaddr.ttl"))) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-dns-ttl-unset",
      severity: "info",
      group: "\u4E91\u539F\u751F\u7F51\u7EDC",
      location: "JAVA_OPTS",
      title: "\u672A\u663E\u5F0F\u8BBE\u7F6E DNS \u7F13\u5B58 TTL\uFF0C\u540E\u7AEF\u5207\u6362 IP \u65F6\u53EF\u80FD\u77ED\u6682\u8FDE\u5411\u65E7\u5730\u5740",
      evidence: "\u672A\u68C0\u6D4B\u5230 -Dsun.net.inetaddr.ttl \u6216 networkaddress.cache.ttl",
      why: "\u5728 K8s headless service\u3001RDS \u4E3B\u4ECE\u5207\u6362\u6216 CDN \u6269\u7F29\u5BB9\u65F6\uFF0C\u663E\u5F0F\u63A7\u5236 DNS \u7F13\u5B58\u65F6\u95F4\u53EF\u7F29\u77ED\u6545\u969C\u81EA\u6108\u7A97\u53E3\u3002",
      remediation: "\u89C6\u73AF\u5883\u6DFB\u52A0 -Dsun.net.inetaddr.ttl=30\uFF08\u6216\u5728 java.security \u4E2D\u8BBE\u7F6E networkaddress.cache.ttl=30\uFF09\u3002",
      verifyCmd: "jcmd <pid> VM.system_properties | grep inetaddr",
      relatedTopicId: "tcp"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    tokenCount: tokens.length,
    flagCount: flags.length,
    detectedCollector: collector,
    detectedJdkTarget,
    findings,
    counts,
    passedRuleCount: Math.max(0, JVM_TOTAL_RULES - triggered),
    totalRuleCount: JVM_TOTAL_RULES,
    facts: {
      collector,
      detectedJdkTarget,
      xmxMi,
      xmsMi,
      maxRamPercentage,
      directMemMi,
      hasHeapDump,
      hasExitOnOom,
      hasGcLog,
      hasUnifiedGcLog,
      hasLegacyGcLog,
      hasJdwp,
      hasUnauthJmx
    },
    notices: []
  };
}
function buildJvmNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (result.flagCount === 0 && !hasError) {
    return {
      nodeId: "jvm",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      headline: "\u5F85\u8F7D\u5165 JVM \u542F\u52A8\u53C2\u6570",
      findings: [],
      hasError: false
    };
  }
  if (hasError) {
    return {
      nodeId: "jvm",
      status: "error",
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      headline: result.notices[0]?.message ?? "JVM \u53C2\u6570\u89E3\u6790\u5931\u8D25",
      findings: [],
      hasError: true
    };
  }
  const heapDesc = result.facts?.maxRamPercentage != null ? `RAM ${result.facts.maxRamPercentage}%` : result.facts?.xmxMi != null ? `Xmx ${result.facts.xmxMi}Mi` : "\u5806\u672A\u663E\u5F0F\u8BBE\u5B9A";
  return {
    nodeId: "jvm",
    status: result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass",
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${result.flagCount} \u53C2\u6570 \xB7 ${result.detectedCollector} \xB7 ${heapDesc}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title
    })),
    hasError: false
  };
}
function buildJvmMarkdownReport(result) {
  const lines = [
    "# Dancing Java \xB7 JVM \u542F\u52A8\u53C2\u6570\u4F53\u68C0\u62A5\u544A",
    "",
    `- \u53C2\u6570\u6570\uFF1A${result.flagCount} \xB7 \u56DE\u6536\u5668\uFF1A${result.detectedCollector} \xB7 \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u672A\u68C0\u6D4B\u5230\u663E\u8457 JVM \u53C2\u6570\u98CE\u9669\u3002");
  } else {
    for (const f of result.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`## [${sev}] ${f.title}`, `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.remediation}`, "");
    }
  }
  return lines.join("\n");
}

// src/lib/k8sAnalyzer.ts
var import_yaml = __toESM(require_dist(), 1);
var MAX_INPUT_BYTES = 256 * 1024;
var TOTAL_RULE_COUNT = 14;
var SERVICE_KINDS = /* @__PURE__ */ new Set(["Deployment", "StatefulSet", "DaemonSet"]);
var NON_SERVICE_KINDS = /* @__PURE__ */ new Set(["Job", "CronJob"]);
var SENSITIVE_ENV_REGEX = /(PASSWORD|PASSWD|SECRET|TOKEN|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL)/i;
var HELM_TEMPLATE_REGEX = /\{\{[\s\S]*?\}\}/;
function getLine(node, lineCounter) {
  if (!node || !node.range) return 1;
  return lineCounter.linePos(node.range[0]).line;
}
function getMapEntry(mapNode, key) {
  if (!(0, import_yaml.isMap)(mapNode)) return null;
  for (const pair of mapNode.items) {
    if ((0, import_yaml.isScalar)(pair.key) && String(pair.key.value) === key && pair.value) {
      return { keyNode: pair.key, valueNode: pair.value };
    }
  }
  return null;
}
function getAt(mapNode, path2) {
  let curr = mapNode;
  for (const seg of path2) {
    const entry = getMapEntry(curr, seg);
    if (!entry) return null;
    curr = entry.valueNode;
  }
  return curr ?? null;
}
function getString(node) {
  if (!(0, import_yaml.isScalar)(node) || node.value == null) return null;
  return String(node.value);
}
function getNumber(node) {
  if (!(0, import_yaml.isScalar)(node) || node.value == null) return null;
  const n = Number(node.value);
  return Number.isFinite(n) ? n : null;
}
function getBoolean(node) {
  if (!(0, import_yaml.isScalar)(node) || node.value == null) return null;
  if (typeof node.value === "boolean") return node.value;
  if (node.value === "true") return true;
  if (node.value === "false") return false;
  return null;
}
function getStringSeq(node) {
  if (!(0, import_yaml.isSeq)(node)) return [];
  const out = [];
  for (const item of node.items) {
    const s = getString(item);
    if (s !== null) out.push(s);
  }
  return out;
}
function parseMemoryToMi(raw) {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = /^(\d+(?:\.\d+)?)\s*(Ki|Mi|Gi|Ti|K|M|G|T|k|m|g|t)?$/.exec(trimmed);
  if (!match) return null;
  const value = Number(match[1]);
  const unit = match[2] ?? "";
  if (!Number.isFinite(value) || value < 0) return null;
  switch (unit) {
    case "Ti":
      return value * 1024 * 1024;
    case "Gi":
      return value * 1024;
    case "Mi":
      return value;
    case "Ki":
      return value / 1024;
    case "T":
    case "t":
      return value * 1e12 / (1024 * 1024);
    case "G":
    case "g":
      return value * 1e9 / (1024 * 1024);
    case "M":
    case "m":
      return value * 1e6 / (1024 * 1024);
    case "K":
    case "k":
      return value * 1e3 / (1024 * 1024);
    default:
      return value / (1024 * 1024);
  }
}
function parseJvmSizeMi(raw) {
  const m = /^(\d+(?:\.\d+)?)([kKmMgG])$/.exec(raw.trim());
  if (!m) return null;
  const v = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === "g") return v * 1024;
  if (unit === "m") return v;
  return v / 1024;
}
function extractPreStopSleepSec(containerNode) {
  const preStopNode = getAt(containerNode, ["lifecycle", "preStop"]);
  if (!preStopNode) return null;
  const cmdNode = getAt(preStopNode, ["exec", "command"]);
  const joined = getStringSeq(cmdNode).join(" ");
  const sleepMatch = /\bsleep\s+(\d+(?:\.\d+)?)/.exec(joined);
  const httpGetNode = getAt(preStopNode, ["httpGet"]);
  const sleepActionNode = getAt(preStopNode, ["sleep", "seconds"]);
  if (sleepActionNode) {
    return { found: true, sleepSec: getNumber(sleepActionNode) };
  }
  if (sleepMatch) {
    return { found: true, sleepSec: Number(sleepMatch[1]) };
  }
  if (httpGetNode) {
    return { found: true, sleepSec: null };
  }
  return { found: true, sleepSec: null };
}
function probeSignature(probeNode) {
  if (!probeNode || !(0, import_yaml.isMap)(probeNode)) return null;
  const httpPath = getString(getAt(probeNode, ["httpGet", "path"]));
  const httpPort = getString(getAt(probeNode, ["httpGet", "port"]));
  if (httpPath) return `http:${httpPath}:${httpPort ?? ""}`;
  const tcpPort = getString(getAt(probeNode, ["tcpSocket", "port"]));
  if (tcpPort) return `tcp:${tcpPort}`;
  const execCmd = getStringSeq(getAt(probeNode, ["exec", "command"])).join(" ");
  if (execCmd) return `exec:${execCmd}`;
  return null;
}
function selectorMatches(pdbSelector, podLabels) {
  const keys = Object.keys(pdbSelector);
  if (keys.length === 0) return false;
  return keys.every((k) => podLabels[k] === pdbSelector[k]);
}
function extractLabels(mapNode) {
  const out = {};
  if (!(0, import_yaml.isMap)(mapNode)) return out;
  for (const pair of mapNode.items) {
    if ((0, import_yaml.isScalar)(pair.key) && (0, import_yaml.isScalar)(pair.value) && pair.value.value != null) {
      out[String(pair.key.value)] = String(pair.value.value);
    }
  }
  return out;
}
function analyzeK8sYaml(input, options = {}) {
  const springGraceSec2 = options.springGraceSec ?? 25;
  const poolAwaitSec2 = options.poolAwaitSec ?? 15;
  const exitBufferSec = 10;
  const notices = [];
  const findings = [];
  const memoryBudgets = [];
  const shutdownBudgets = [];
  const skippedNonServiceKinds = [];
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      findings,
      notices,
      memoryBudgets,
      shutdownBudgets,
      workloadCount: 0,
      hasHelmTemplates: false,
      skippedNonServiceKinds,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_RULE_COUNT
    };
  }
  if (new TextEncoder().encode(input).length > MAX_INPUT_BYTES) {
    return {
      findings,
      notices: [
        {
          level: "error",
          message: `\u8F93\u5165\u4F53\u79EF\u8D85\u8FC7 ${Math.round(MAX_INPUT_BYTES / 1024)}KB \u4E0A\u9650\uFF0C\u8BF7\u4EC5\u7C98\u8D34\u76EE\u6807\u670D\u52A1\u7684 Deployment / PDB \u6E05\u5355\u3002`
        }
      ],
      memoryBudgets,
      shutdownBudgets,
      workloadCount: 0,
      hasHelmTemplates: false,
      skippedNonServiceKinds,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_RULE_COUNT
    };
  }
  const hasHelmTemplates = HELM_TEMPLATE_REGEX.test(input);
  if (hasHelmTemplates) {
    notices.push({
      level: "warn",
      message: "\u68C0\u6D4B\u5230 Helm / \u6A21\u677F\u5360\u4F4D\u7B26\uFF08{{ ... }}\uFF09\uFF1A\u8BF7\u5148\u8FD0\u884C helm template \u6E32\u67D3\u540E\u518D\u4F53\u68C0\uFF0C\u6D89\u53CA\u6A21\u677F\u53D8\u91CF\u7684\u89C4\u5219\u5DF2\u5C3D\u91CF\u4FDD\u5B88\u5904\u7406\u3002"
    });
  }
  const lineCounter = new import_yaml.LineCounter();
  const docs = (0, import_yaml.parseAllDocuments)(input, { lineCounter, prettyErrors: false });
  for (const doc of docs) {
    for (const err of doc.errors) {
      const line = err.pos ? lineCounter.linePos(err.pos[0]).line : 1;
      notices.push({
        level: "error",
        message: `YAML \u8BED\u6CD5\u9519\u8BEF\uFF08\u7B2C ${line} \u884C\uFF09\uFF1A${err.message.split("\n")[0]}`,
        line
      });
    }
  }
  const pdbSelectors = [];
  for (const doc of docs) {
    if (doc.errors.length > 0 || !doc.contents) continue;
    const root = doc.contents;
    const kind = getString(getAt(root, ["kind"]));
    if (kind === "PodDisruptionBudget") {
      const matchLabels = extractLabels(getAt(root, ["spec", "selector", "matchLabels"]));
      if (Object.keys(matchLabels).length > 0) {
        pdbSelectors.push(matchLabels);
      }
    }
  }
  let workloadCount = 0;
  const triggeredRuleIds = /* @__PURE__ */ new Set();
  const pushFinding = (f) => {
    triggeredRuleIds.add(f.ruleId);
    findings.push(f);
  };
  for (const doc of docs) {
    if (doc.errors.length > 0 || !doc.contents) continue;
    const root = doc.contents;
    const kind = getString(getAt(root, ["kind"]));
    const name = getString(getAt(root, ["metadata", "name"])) ?? "unnamed-workload";
    if (kind && NON_SERVICE_KINDS.has(kind)) {
      skippedNonServiceKinds.push(`${kind}/${name}`);
      continue;
    }
    if (!kind || !SERVICE_KINDS.has(kind)) continue;
    workloadCount += 1;
    const specNode = getAt(root, ["spec"]);
    const podSpecNode = getAt(root, ["spec", "template", "spec"]);
    const podLabels = extractLabels(getAt(root, ["spec", "template", "metadata", "labels"]));
    if (!podSpecNode) continue;
    const replicasNode = getAt(specNode, ["replicas"]);
    const replicasRaw = getString(replicasNode);
    const replicas = replicasNode ? getNumber(replicasNode) : 1;
    if (kind !== "DaemonSet" && replicas !== null && !(hasHelmTemplates && replicasRaw && HELM_TEMPLATE_REGEX.test(replicasRaw))) {
      if (replicas < 2) {
        pushFinding({
          ruleId: "ha-replicas",
          workloadName: name,
          group: "\u9AD8\u53EF\u7528\u97E7\u6027",
          severity: "warn",
          title: "\u5DE5\u4F5C\u8D1F\u8F7D\u5355\u526F\u672C\u8FD0\u884C\uFF08\u65E0\u6EDA\u52A8\u4E0E\u8282\u70B9\u6545\u969C\u5197\u4F59\uFF09",
          line: getLine(replicasNode ?? specNode, lineCounter),
          evidence: `replicas: ${replicas}`,
          why: "\u5355\u526F\u672C\u5728\u6EDA\u52A8\u53D1\u5E03\u3001\u5BBF\u4E3B\u673A\u9A71\u9010\u6216\u7A81\u53D1 GC \u505C\u987F\u671F\u95F4\u4F1A\u76F4\u63A5\u5BFC\u81F4\u670D\u52A1\u77ED\u65F6\u5B8C\u5168\u4E2D\u65AD\u3002",
          patchSnippet: `spec:
  replicas: 2`,
          verifyCmd: `kubectl get deploy ${name} -o jsonpath='{.spec.replicas}/{.status.availableReplicas}\\n'`,
          relatedTopicId: "release"
        });
      }
    }
    if (kind !== "DaemonSet" && (replicas ?? 1) >= 2) {
      const hasAntiAffinity = Boolean(getAt(podSpecNode, ["affinity", "podAntiAffinity"]));
      const hasSpread = Boolean(getAt(podSpecNode, ["topologySpreadConstraints"]));
      if (!hasAntiAffinity && !hasSpread) {
        pushFinding({
          ruleId: "ha-spread",
          workloadName: name,
          group: "\u9AD8\u53EF\u7528\u97E7\u6027",
          severity: "info",
          title: "\u591A\u526F\u672C\u7F3A\u5C11\u8282\u70B9/\u53EF\u7528\u533A\u6253\u6563\u7B56\u7565",
          line: getLine(podSpecNode, lineCounter),
          evidence: `replicas: ${replicas}\uFF0C\u672A\u914D\u7F6E podAntiAffinity \u6216 topologySpreadConstraints`,
          why: "\u591A\u4E2A\u526F\u672C\u53EF\u80FD\u88AB\u8C03\u5EA6\u5230\u540C\u4E00\u53F0\u5BBF\u4E3B\u673A\u4E0A\uFF0C\u5355\u8282\u70B9\u5B95\u673A\u6216\u7EF4\u62A4\u4ECD\u4F1A\u5BFC\u81F4\u670D\u52A1\u5168\u706D\u3002",
          patchSnippet: `topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: kubernetes.io/hostname
    whenUnsatisfiable: ScheduleAnyway
    labelSelector:
      matchLabels:
        app: ${podLabels.app ?? name}`,
          verifyCmd: `kubectl get pods -l app=${podLabels.app ?? name} -o wide`,
          relatedTopicId: "k8sspring"
        });
      }
      const hasMatchingPdb = pdbSelectors.some((sel) => selectorMatches(sel, podLabels));
      if (!hasMatchingPdb) {
        pushFinding({
          ruleId: "ha-pdb",
          workloadName: name,
          group: "\u9AD8\u53EF\u7528\u97E7\u6027",
          severity: "info",
          title: "\u591A\u6587\u6863\u6E05\u5355\u7F3A\u5C11\u914D\u5957 PodDisruptionBudget",
          line: getLine(specNode ?? root, lineCounter),
          evidence: `\u5DF2\u58F0\u660E ${replicas} \u526F\u672C\uFF0C\u4F46\u5F53\u524D\u6E05\u5355\u5185\u672A\u627E\u5230\u5339\u914D\u7684 PDB`,
          why: "\u96C6\u7FA4\u5347\u7EA7\u6216\u8282\u70B9\u6392\u7A7A\uFF08drain\uFF09\u65F6\uFF0C\u7F3A\u4E4F PDB \u4FDD\u62A4\u53EF\u80FD\u540C\u65F6\u9A71\u9010\u6240\u6709\u526F\u672C\u9020\u6210\u4E1A\u52A1\u4E2D\u65AD\u3002",
          patchSnippet: `---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: ${name}-pdb
spec:
  minAvailable: 1
  selector:
    matchLabels:
      app: ${podLabels.app ?? name}`,
          verifyCmd: `kubectl get pdb -n <namespace>`,
          relatedTopicId: "k8sspring"
        });
      }
    }
    const podSecNode = getAt(podSpecNode, ["securityContext"]);
    const podRunAsNonRoot = getBoolean(getAt(podSecNode, ["runAsNonRoot"]));
    const podRunAsUser = getNumber(getAt(podSecNode, ["runAsUser"]));
    const graceNode = getAt(podSpecNode, ["terminationGracePeriodSeconds"]);
    const gracePeriodSec = graceNode ? getNumber(graceNode) ?? 30 : 30;
    const containersNode = getAt(podSpecNode, ["containers"]);
    if (!(0, import_yaml.isSeq)(containersNode)) continue;
    let maxPreStopSec = 0;
    for (const item of containersNode.items) {
      const c = item;
      if (!(0, import_yaml.isMap)(c)) continue;
      const cName = getString(getAt(c, ["name"])) ?? "app";
      const label = `${name}/${cName}`;
      const envNode = getAt(c, ["env"]);
      const envPairs = [];
      let combinedJvmFlags = "";
      if ((0, import_yaml.isSeq)(envNode)) {
        for (const eItem of envNode.items) {
          const e = eItem;
          if (!(0, import_yaml.isMap)(e)) continue;
          const eName = getString(getAt(e, ["name"])) ?? "";
          const eVal = getString(getAt(e, ["value"]));
          const hasValueFrom = Boolean(getAt(e, ["valueFrom"]));
          const eLine = getLine(e, lineCounter);
          envPairs.push({ name: eName, value: eVal, hasValueFrom, line: eLine });
          if (eVal && /(JAVA_OPTS|JAVA_TOOL_OPTIONS|JVM_OPTS|_JAVA_OPTIONS)/i.test(eName)) {
            combinedJvmFlags += ` ${eVal}`;
          }
        }
      }
      const commandSeq = getStringSeq(getAt(c, ["command"]));
      const argsSeq = getStringSeq(getAt(c, ["args"]));
      const cmdLineText = [...commandSeq, ...argsSeq].join(" ");
      if (cmdLineText) {
        combinedJvmFlags += ` ${cmdLineText}`;
      }
      const preStopNode = getAt(c, ["lifecycle", "preStop"]);
      let containerPreStopSec = 0;
      if (!preStopNode) {
        pushFinding({
          ruleId: "grace-prestop",
          workloadName: label,
          group: "\u505C\u673A\u4E0E\u6D41\u91CF",
          severity: "critical",
          title: "\u7F3A\u5C11 lifecycle.preStop \u6458\u6D41\u7F13\u51B2",
          line: getLine(c, lineCounter),
          evidence: "\u672A\u914D\u7F6E preStop sleep \u6216\u6458\u6D41\u94A9\u5B50",
          why: "K8s \u53D1\u9001 SIGTERM \u4E0E EndpointSlice / Ingress \u6458\u6D41\u662F\u5E76\u884C\u5F02\u6B65\u7684\uFF1B\u6CA1\u6709 preStop \u7B49\u5F85\uFF0C\u5E94\u7528\u505C\u673A\u671F\u95F4\u4ECD\u4F1A\u6536\u5230\u65B0\u8BF7\u6C42\u5E76\u4EA7\u751F 502\u3002",
          patchSnippet: `lifecycle:
  preStop:
    exec:
      command: ["sh", "-c", "sleep 15"]`,
          verifyCmd: `kubectl rollout restart deploy/${name} # \u540C\u65F6\u6301\u7EED\u538B\u6D4B\u89C2\u5BDF HTTP 502/504 \u5360\u6BD4`,
          relatedTopicId: "k8s"
        });
      } else {
        const parsedPre = extractPreStopSleepSec(c);
        containerPreStopSec = parsedPre?.sleepSec ?? 15;
      }
      if (typeof options.preStopOverrideSec === "number") {
        containerPreStopSec = options.preStopOverrideSec;
      }
      if (containerPreStopSec > maxPreStopSec) maxPreStopSec = containerPreStopSec;
      const cmdNode = getAt(c, ["command"]);
      const argsNode = getAt(c, ["args"]);
      const fullCmdStr = [...commandSeq, ...argsSeq].join(" ");
      const isShellWrapper = commandSeq.length > 0 && /^(sh|bash|\/bin\/sh|\/bin\/bash)$/.test(commandSeq[0]) && commandSeq.includes("-c") || commandSeq.length === 1 && /\s+/.test(commandSeq[0]);
      if (isShellWrapper && /\bjava\b/.test(fullCmdStr) && !/\bexec\s+java\b/.test(fullCmdStr)) {
        pushFinding({
          ruleId: "grace-shell-exec",
          workloadName: label,
          group: "\u505C\u673A\u4E0E\u6D41\u91CF",
          severity: "warn",
          title: "Shell \u542F\u52A8\u547D\u4EE4\u672A\u52A0 exec\uFF0C\u53EF\u80FD\u541E\u6389 SIGTERM",
          line: getLine(cmdNode ?? argsNode ?? c, lineCounter),
          evidence: fullCmdStr.slice(0, 96),
          why: '\u4EE5 sh -c "java ..." \u542F\u52A8\u65F6\uFF0CPID 1 \u662F shell \u8FDB\u7A0B\u800C\u4E0D\u662F JVM\uFF0CK8s \u505C\u673A\u4FE1\u53F7\u4E0D\u4F1A\u8F6C\u53D1\u7ED9 Spring Boot\uFF0C\u6700\u7EC8\u53EA\u80FD\u7B49\u6EE1\u5BBD\u9650\u671F\u88AB SIGKILL \u5F3A\u6740\u3002',
          patchSnippet: `command: ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]`,
          verifyCmd: `kubectl exec <pod> -- ps -ef # \u786E\u8BA4 PID 1 \u4E3A java \u800C\u975E sh`,
          relatedTopicId: "k8s"
        });
      }
      const readinessNode = getAt(c, ["readinessProbe"]);
      const livenessNode = getAt(c, ["livenessProbe"]);
      const startupNode = getAt(c, ["startupProbe"]);
      if (!readinessNode) {
        pushFinding({
          ruleId: "probe-config",
          workloadName: label,
          group: "\u505C\u673A\u4E0E\u6D41\u91CF",
          severity: "warn",
          title: "\u7F3A\u5C11 readinessProbe \u5C31\u7EEA\u63A2\u9488",
          line: getLine(c, lineCounter),
          evidence: "\u672A\u914D\u7F6E readinessProbe",
          why: "\u6CA1\u6709\u5C31\u7EEA\u63A2\u9488\u65F6\uFF0C\u5BB9\u5668\u521A\u62C9\u8D77\u5C31\u4F1A\u7ACB\u5373\u627F\u63A5\u4E1A\u52A1\u6D41\u91CF\uFF0CSpring Boot \u542F\u52A8\u5B8C\u6210\u524D\u4F1A\u4EA7\u751F\u5927\u91CF Connection Refused / 502\u3002",
          patchSnippet: `startupProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8080
  periodSeconds: 3
  failureThreshold: 30
readinessProbe:
  httpGet:
    path: /actuator/health/readiness
    port: 8080
  periodSeconds: 5`,
          verifyCmd: `kubectl describe pod <pod> | grep -A 6 "Readiness"`,
          relatedTopicId: "k8s"
        });
      } else if (livenessNode) {
        const rSig = probeSignature(readinessNode);
        const lSig = probeSignature(livenessNode);
        if (rSig && lSig && rSig === lSig && !startupNode) {
          pushFinding({
            ruleId: "probe-config",
            workloadName: label,
            group: "\u505C\u673A\u4E0E\u6D41\u91CF",
            severity: "warn",
            title: "readiness \u4E0E liveness \u5171\u7528\u540C\u4E00\u7AEF\u70B9\u4E14\u7F3A startupProbe",
            line: getLine(livenessNode, lineCounter),
            evidence: `\u4E24\u8005\u5747\u63A2\u6D4B ${rSig.replace(/^http:/, "")}`,
            why: "\u5F53 DB/Redis \u77ED\u6682\u6296\u52A8\u6216\u6162\u542F\u52A8\u65F6\uFF0C\u5171\u7528\u63A2\u9488\u4F1A\u8BA9 liveness \u8BEF\u6740\u5065\u5EB7\u5B9E\u4F8B\u5F15\u53D1\u96EA\u5D29\u5F0F CrashLoopBackOff\u3002",
            patchSnippet: `startupProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8080
  periodSeconds: 3
  failureThreshold: 30
readinessProbe:
  httpGet:
    path: /actuator/health/readiness
    port: 8080
livenessProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8080`,
            verifyCmd: `kubectl get events --field-selector reason=Unhealthy --sort-by='.lastTimestamp'`,
            relatedTopicId: "k8s"
          });
        }
      }
      const limitMemNode = getAt(c, ["resources", "limits", "memory"]);
      const reqMemNode = getAt(c, ["resources", "requests", "memory"]);
      const limitMemStr = getString(limitMemNode);
      const reqMemStr = getString(reqMemNode);
      const limitMi = parseMemoryToMi(limitMemStr);
      const reqMi = parseMemoryToMi(reqMemStr);
      if (!limitMemNode || !reqMemNode) {
        pushFinding({
          ruleId: "mem-limits",
          workloadName: label,
          group: "\u5185\u5B58\u4E0E\u7F51\u7EDC",
          severity: "critical",
          title: "\u7F3A\u5C11\u5185\u5B58 requests \u6216 limits \u914D\u989D",
          line: getLine(getAt(c, ["resources"]) ?? c, lineCounter),
          evidence: `requests.memory=${reqMemStr ?? "\u7F3A\u5931"}, limits.memory=${limitMemStr ?? "\u7F3A\u5931"}`,
          why: "\u7F3A\u5C11 memory limit \u4F1A\u5BFC\u81F4\u5355\u670D\u52A1\u5185\u5B58\u6CC4\u6F0F\u62D6\u57AE\u6574\u53F0\u5BBF\u4E3B\u673A\uFF1B\u7F3A\u5C11 requests \u4F1A\u8BA9\u8C03\u5EA6\u5668\u8BEF\u5224\u8282\u70B9\u5BB9\u91CF\u5E76\u5728\u9AD8\u538B\u4E0B\u4F18\u5148\u9A71\u9010\u8BE5 Pod\u3002",
          patchSnippet: `resources:
  requests:
    cpu: 500m
    memory: 2Gi
  limits:
    cpu: "2"
    memory: 2Gi`,
          verifyCmd: `kubectl describe pod <pod> | grep -A 8 "Limits"`,
          relatedTopicId: "k8sadv"
        });
      }
      const xmxMatch = /-Xmx(\d+(?:\.\d+)?[kKmMgG])/.exec(combinedJvmFlags);
      const maxRamPctMatch = /-XX:MaxRAMPercentage=(\d+(?:\.\d+)?)/.exec(combinedJvmFlags);
      let estimatedHeapMi = null;
      let heapSource = "unknown";
      let heapPct = null;
      if (xmxMatch) {
        estimatedHeapMi = parseJvmSizeMi(xmxMatch[1]);
        heapSource = "xmx";
        if (limitMi && estimatedHeapMi !== null) {
          heapPct = Math.round(estimatedHeapMi / limitMi * 1e3) / 10;
        }
      } else if (maxRamPctMatch) {
        const pct = Number(maxRamPctMatch[1]);
        heapSource = "max-ram-pct";
        heapPct = pct;
        if (limitMi && Number.isFinite(pct)) {
          estimatedHeapMi = Math.round(limitMi * pct / 100);
        }
      } else if (limitMi) {
        heapSource = "jvm-default";
        heapPct = 25;
        estimatedHeapMi = Math.round(limitMi * 0.25);
      }
      const headroomMi = limitMi !== null && estimatedHeapMi !== null ? Math.round(limitMi - estimatedHeapMi) : null;
      let memRisk = "ok";
      if (limitMi === null) {
        memRisk = "missing";
      } else if (heapPct !== null && heapPct > 75) {
        memRisk = "critical";
        pushFinding({
          ruleId: "mem-jvm-conflict",
          workloadName: label,
          group: "\u5185\u5B58\u4E0E\u7F51\u7EDC",
          severity: "critical",
          title: "JVM \u5806\u4E0A\u9650\u5360\u5BB9\u5668\u5185\u5B58\u8FC7\u9AD8\uFF0C\u6781\u6613\u89E6\u53D1 OOMKilled (Exit 137)",
          line: getLine(limitMemNode ?? envNode ?? c, lineCounter),
          evidence: heapSource === "xmx" ? `-Xmx${xmxMatch?.[1]} / limits.memory=${limitMemStr}\uFF08\u5360\u6BD4 ${heapPct}%\uFF0C\u5806\u5916\u4EC5\u5269 ${headroomMi}Mi\uFF09` : `MaxRAMPercentage=${heapPct}%\uFF08\u5806\u5916\u4EC5\u5269 ${headroomMi}Mi\uFF09`,
          why: "JVM \u771F\u5B9E RSS = \u5806 + Metaspace + DirectBuffer + \u7EBF\u7A0B\u6808 + CodeCache\uFF1B\u5806\u5360\u6BD4\u8D85\u8FC7 75% \u65F6\uFF0C\u9AD8\u5E76\u53D1\u5806\u5916\u5206\u914D\u6216 Netty \u7F13\u51B2\u4F1A\u76F4\u63A5\u51FB\u7A7F cgroup \u4E0A\u9650\u88AB\u5185\u6838\u5F3A\u6740\u3002",
          patchSnippet: `env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0"`,
          verifyCmd: `kubectl exec <pod> -- jcmd 1 VM.native_memory summary`,
          relatedTopicId: "linuxoffheap"
        });
      } else if (heapSource === "jvm-default") {
        memRisk = "warn";
        pushFinding({
          ruleId: "mem-jvm-conflict",
          workloadName: label,
          group: "\u5185\u5B58\u4E0E\u7F51\u7EDC",
          severity: "warn",
          title: "\u672A\u663E\u5F0F\u58F0\u660E MaxRAMPercentage\uFF0C\u5BB9\u5668\u53EF\u80FD\u4EC5\u7528 25% \u5185\u5B58",
          line: getLine(limitMemNode ?? c, lineCounter),
          evidence: `limits.memory=${limitMemStr}\uFF0C\u672A\u68C0\u6D4B\u5230 -Xmx \u6216 -XX:MaxRAMPercentage`,
          why: "\u73B0\u4EE3 JDK \u9ED8\u8BA4\u5BB9\u5668\u611F\u77E5\u5806\u4E0A\u9650\u4EC5\u7EA6 25%\uFF0C\u65E2\u6D6A\u8D39\u8D2D\u4E70\u7684\u5185\u5B58\u8D44\u6E90\uFF0C\u53C8\u5BB9\u6613\u56E0\u5806\u8FC7\u5C0F\u89E6\u53D1\u9891\u7E41 GC\u3002",
          patchSnippet: `env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0"`,
          verifyCmd: `kubectl exec <pod> -- java -XX:+PrintFlagsFinal -version | grep -E "MaxHeapSize|MaxRAMPercentage"`,
          relatedTopicId: "k8sadv"
        });
      }
      memoryBudgets.push({
        workloadName: label,
        limitMi: limitMi !== null ? Math.round(limitMi) : null,
        requestMi: reqMi !== null ? Math.round(reqMi) : null,
        estimatedHeapMi: estimatedHeapMi !== null ? Math.round(estimatedHeapMi) : null,
        heapSource,
        heapPct,
        headroomMi,
        risk: memRisk
      });
      if (!/sun\.net\.inetaddr\.ttl|networkaddress\.cache\.ttl/.test(combinedJvmFlags)) {
        pushFinding({
          ruleId: "net-dns-ttl",
          workloadName: label,
          group: "\u5185\u5B58\u4E0E\u7F51\u7EDC",
          severity: "info",
          title: "\u672A\u663E\u5F0F\u9650\u5236 JVM DNS \u7F13\u5B58 TTL\uFF08CoreDNS \u9ED8\u8BA4 30s\uFF09",
          line: getLine(envNode ?? c, lineCounter),
          evidence: "\u672A\u68C0\u6D4B\u5230 -Dsun.net.inetaddr.ttl",
          why: "\u5728 Headless Service \u6216\u57DF\u540D\u76F4\u8FDE\u573A\u666F\u4E0B\uFF0CJVM \u9ED8\u8BA4\u957F/\u65E0\u9650 DNS \u7F13\u5B58\u4F1A\u5BFC\u81F4\u6269\u7F29\u5BB9\u6216\u53D1\u5E03\u540E\u6D41\u91CF\u6301\u7EED\u6253\u5411\u5DF2\u9500\u6BC1 Pod IP\u3002",
          patchSnippet: `env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=65.0 -Dsun.net.inetaddr.ttl=30 -Dsun.net.inetaddr.negative.ttl=10"`,
          verifyCmd: `kubectl exec <pod> -- jcmd 1 VM.system_properties | grep inetaddr`,
          relatedTopicId: "k8sspring"
        });
      }
      const mountsNode = getAt(c, ["volumeMounts"]);
      if ((0, import_yaml.isSeq)(mountsNode)) {
        for (const mItem of mountsNode.items) {
          const m = mItem;
          const subPathVal = getString(getAt(m, ["subPath"]));
          if (subPathVal) {
            pushFinding({
              ruleId: "cfg-subpath",
              workloadName: label,
              group: "\u914D\u7F6E\u4E0E\u5B89\u5168",
              severity: "warn",
              title: "volumeMounts \u4F7F\u7528 subPath\uFF0CConfigMap/Secret \u4E0D\u4F1A\u81EA\u52A8\u66F4\u65B0",
              line: getLine(getAt(m, ["subPath"]) ?? m, lineCounter),
              evidence: `subPath: ${subPathVal}`,
              why: "Kubelet \u4F9D\u8D56\u539F\u5B50\u7B26\u53F7\u94FE\u63A5\u66FF\u6362\u5237\u65B0\u914D\u7F6E\u5377\uFF1BsubPath \u5C5E\u4E8E\u5355\u6587\u4EF6 bind mount\uFF0C\u96C6\u7FA4\u4FA7\u6539\u5B8C\u914D\u7F6E\u540E\u5BB9\u5668\u5185\u6C38\u8FDC\u505C\u7559\u5728\u65E7\u503C\u3002",
              patchSnippet: `volumeMounts:
  - name: app-config
    mountPath: /config
    readOnly: true
# \u542F\u52A8\u53C2\u6570\u914D\u5408 spring.config.additional-location=file:/config/`,
              verifyCmd: `kubectl exec <pod> -- stat /config`,
              relatedTopicId: "k8sspring"
            });
          }
        }
      }
      const cSecNode = getAt(c, ["securityContext"]);
      const cRunAsNonRoot = getBoolean(getAt(cSecNode, ["runAsNonRoot"]));
      const cRunAsUser = getNumber(getAt(cSecNode, ["runAsUser"]));
      const effectiveNonRoot = cRunAsNonRoot ?? podRunAsNonRoot;
      const effectiveUid = cRunAsUser ?? podRunAsUser;
      if (effectiveUid === 0 || effectiveNonRoot !== true) {
        pushFinding({
          ruleId: "sec-nonroot",
          workloadName: label,
          group: "\u914D\u7F6E\u4E0E\u5B89\u5168",
          severity: "warn",
          title: effectiveUid === 0 ? "\u5BB9\u5668\u663E\u5F0F\u4EE5 root (UID 0) \u8FD0\u884C" : "\u672A\u663E\u5F0F\u58F0\u660E runAsNonRoot: true",
          line: getLine(cSecNode ?? podSecNode ?? c, lineCounter),
          evidence: effectiveUid === 0 ? "runAsUser: 0" : `runAsNonRoot=${String(effectiveNonRoot ?? "\u672A\u8BBE\u7F6E")}`,
          why: "\u4EE5 root \u8EAB\u4EFD\u8FD0\u884C Java \u5E94\u7528\u4F1A\u663E\u8457\u653E\u5927\u4F9D\u8D56\u6F0F\u6D1E\u6216\u547D\u4EE4\u6CE8\u5165\u88AB\u5BB9\u5668\u9003\u9038\u7684\u7206\u70B8\u534A\u5F84\uFF0C\u4E5F\u8FDD\u80CC\u591A\u6570\u751F\u4EA7\u5B89\u5168\u5BA1\u8BA1\u57FA\u7EBF\u3002",
          patchSnippet: `securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  fsGroup: 10001
  seccompProfile:
    type: RuntimeDefault`,
          verifyCmd: `kubectl exec <pod> -- id`,
          relatedTopicId: "docker"
        });
      }
      const imageNode = getAt(c, ["image"]);
      const imageStr = getString(imageNode);
      if (imageStr && !(hasHelmTemplates && HELM_TEMPLATE_REGEX.test(imageStr))) {
        const hasDigest = imageStr.includes("@sha256:");
        const afterSlash = imageStr.split("/").pop() ?? imageStr;
        const hasExplicitTag = afterSlash.includes(":") && !afterSlash.endsWith(":latest");
        if (!hasDigest && !hasExplicitTag) {
          pushFinding({
            ruleId: "sec-image-tag",
            workloadName: label,
            group: "\u914D\u7F6E\u4E0E\u5B89\u5168",
            severity: "info",
            title: "\u955C\u50CF\u4F7F\u7528\u53EF\u53D8 :latest \u6807\u7B7E\u6216\u7F3A\u5C11\u660E\u786E\u7248\u672C\u53F7",
            line: getLine(imageNode ?? c, lineCounter),
            evidence: `image: ${imageStr}`,
            why: "\u53EF\u53D8\u6807\u7B7E\u7834\u574F\u4E86\u201C\u4E00\u6B21\u6784\u5EFA\u3001\u4E0D\u53EF\u53D8\u664B\u5347\u201D\uFF0C\u5BFC\u81F4\u56DE\u6EDA\u65F6\u65E0\u6CD5\u786E\u4FDD\u62C9\u56DE\u7684\u662F\u54EA\u4E00\u7248\u5236\u54C1\uFF0C\u5404\u8282\u70B9\u8FD8\u53EF\u80FD\u8DD1\u51FA\u4E0D\u540C\u7248\u672C\u3002",
            patchSnippet: `image: registry.example.com/backend/${cName}:v1.4.2-sha8f3a1c`,
            verifyCmd: `kubectl get deploy ${name} -o jsonpath='{.spec.template.spec.containers[*].image}\\n'`,
            relatedTopicId: "cicd"
          });
        }
      }
      for (const ep of envPairs) {
        if (!ep.hasValueFrom && ep.value && SENSITIVE_ENV_REGEX.test(ep.name) && !(hasHelmTemplates && HELM_TEMPLATE_REGEX.test(ep.value))) {
          pushFinding({
            ruleId: "sec-plain-secret",
            workloadName: label,
            group: "\u914D\u7F6E\u4E0E\u5B89\u5168",
            severity: "warn",
            title: `\u73AF\u5883\u53D8\u91CF ${ep.name} \u7591\u4F3C\u660E\u6587\u786C\u7F16\u7801\u51ED\u8BC1`,
            line: ep.line,
            evidence: `${ep.name}: (\u660E\u6587 value\uFF0C\u672A\u901A\u8FC7 secretKeyRef \u5F15\u7528)`,
            why: "\u660E\u6587\u51ED\u8BC1\u76F4\u63A5\u8FDB\u5165 Git \u4ED3\u5E93\u4E0E Deploy \u5B9A\u4E49\uFF0C\u4EFB\u4F55\u6709\u53EA\u8BFB\u6743\u9650\u7684\u5E73\u53F0\u6216 CI \u65E5\u5FD7\u90FD\u53EF\u80FD\u6CC4\u6F0F\u654F\u611F\u5BC6\u94A5\u3002",
            patchSnippet: `- name: ${ep.name}
  valueFrom:
    secretKeyRef:
      name: ${name}-secret
      key: ${ep.name.toLowerCase()}`,
            verifyCmd: `kubectl get deploy ${name} -o yaml | grep -n -C 2 "${ep.name}"`,
            relatedTopicId: "security"
          });
          break;
        }
      }
    }
    const serialTotalSec = maxPreStopSec + springGraceSec2 + poolAwaitSec2 + exitBufferSec;
    const marginSec = gracePeriodSec - serialTotalSec;
    const willSigkill = marginSec < 0;
    shutdownBudgets.push({
      workloadName: name,
      preStopSec: maxPreStopSec,
      springGraceSec: springGraceSec2,
      poolAwaitSec: poolAwaitSec2,
      exitBufferSec,
      serialTotalSec,
      gracePeriodSec,
      marginSec,
      willSigkill
    });
    if (willSigkill) {
      pushFinding({
        ruleId: "grace-budget",
        workloadName: name,
        group: "\u505C\u673A\u4E0E\u6D41\u91CF",
        severity: "critical",
        title: `\u505C\u673A\u5BBD\u9650\u671F\u4E0D\u8DB3\uFF08\u7F3A\u53E3 ${Math.abs(marginSec)}s\uFF0C\u5B58\u5728 SIGKILL \u98CE\u9669\uFF09`,
        line: getLine(graceNode ?? podSpecNode, lineCounter),
        evidence: `terminationGracePeriodSeconds=${gracePeriodSec}s < \u4E32\u884C\u9700\u6C42 ${serialTotalSec}s\uFF08preStop ${maxPreStopSec}s + Spring ${springGraceSec2}s + \u7EBF\u7A0B\u6C60 ${poolAwaitSec2}s + \u7F13\u51B2 ${exitBufferSec}s\uFF09`,
        why: "K8s \u505C\u673A\u9884\u7B97\u4E25\u683C\u4E32\u884C\u6D88\u8017\uFF1B\u603B\u65F6\u957F\u8D85\u51FA\u5BBD\u9650\u671F\u540E\uFF0C\u4ECD\u5728\u5904\u7406\u4E2D\u7684\u8BF7\u6C42\u548C\u5B9A\u65F6\u4EFB\u52A1\u4F1A\u88AB\u5185\u6838\u5F3A\u6740\u4E2D\u65AD\uFF08Exit 137\uFF09\u3002",
        patchSnippet: `spec:
  template:
    spec:
      terminationGracePeriodSeconds: ${Math.max(serialTotalSec + 5, 60)}`,
        verifyCmd: `kubectl describe pod <pod> | grep -E "Last State|Exit Code|Reason"`,
        relatedTopicId: "k8sspring"
      });
    }
  }
  const severityRank = {
    critical: 0,
    warn: 1,
    info: 2
  };
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.line - b.line);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const passedRuleCount = workloadCount > 0 ? Math.max(0, TOTAL_RULE_COUNT - triggeredRuleIds.size) : 0;
  return {
    findings,
    notices,
    memoryBudgets,
    shutdownBudgets,
    workloadCount,
    hasHelmTemplates,
    skippedNonServiceKinds,
    counts,
    passedRuleCount,
    totalRuleCount: TOTAL_RULE_COUNT
  };
}
function buildMarkdownReport(result) {
  const lines = [
    "# K8s + JVM + Spring Boot \u914D\u7F6E\u4F53\u68C0\u5355",
    "",
    `- \u626B\u63CF\u5DE5\u4F5C\u8D1F\u8F7D\uFF1A${result.workloadCount} \u4E2A`,
    `- \u4E25\u91CD\u963B\u65AD\uFF1A${result.counts.critical} \xB7 \u9AD8\u5371\u98CE\u9669\uFF1A${result.counts.warn} \xB7 \u5EFA\u8BAE\u52A0\u56FA\uFF1A${result.counts.info}`,
    `- \u5DF2\u901A\u8FC7\u89C4\u5219\uFF1A${result.passedRuleCount} / ${result.totalRuleCount}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("\u5F53\u524D\u6E05\u5355\u672A\u547D\u4E2D\u963B\u65AD\u9879\u3001\u9AD8\u5371\u9879\u6216\u52A0\u56FA\u5EFA\u8BAE\u3002");
    return lines.join("\n");
  }
  for (const f of result.findings) {
    const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(`## [${sev}] ${f.title}`);
    lines.push(`- \u4F4D\u7F6E\uFF1A\`${f.workloadName}\` \u7B2C ${f.line} \u884C\uFF08${f.group}\uFF09`);
    lines.push(`- \u73B0\u72B6\uFF1A${f.evidence}`);
    lines.push(`- \u539F\u56E0\uFF1A${f.why}`);
    lines.push(`- \u6838\u9A8C\u547D\u4EE4\uFF1A\`${f.verifyCmd}\``);
    lines.push("```yaml");
    lines.push(f.patchSnippet);
    lines.push("```");
    lines.push("");
  }
  return lines.join("\n");
}

// src/lib/k8sPatcher.ts
var import_yaml2 = __toESM(require_dist(), 1);
function buildSanitizedSummary(result) {
  const header = `Dancing Java K8s/JVM/Spring \u4F53\u68C0\u6458\u8981 \xB7 \u5DE5\u4F5C\u8D1F\u8F7D ${result.workloadCount} \xB7 \u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info} \xB7 \u901A\u8FC7 ${result.passedRuleCount}/${result.totalRuleCount}`;
  if (result.findings.length === 0) {
    return `${header}
\u672A\u547D\u4E2D\u98CE\u9669\u9879\uFF08\u4EC5\u542B\u89C4\u5219\u5143\u6570\u636E\uFF0C\u4E0D\u542B\u539F\u59CB YAML\uFF09\u3002`;
  }
  const rows = result.findings.map((f) => {
    const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    return `- [${sev}] ${f.ruleId} (\u7B2C ${f.line} \u884C)\uFF1A${f.title}`;
  });
  return [header, ...rows, "", "\u8BF4\u660E\uFF1A\u6B64\u6458\u8981\u5DF2\u5254\u9664\u5168\u90E8\u539F\u59CB YAML \u952E\u503C\uFF0C\u53EF\u5B89\u5168\u7C98\u8D34\u81F3 PR \u6216\u6392\u969C\u7FA4\u3002"].join("\n");
}

// src/lib/mqConfigAnalyzer.ts
var import_yaml3 = __toESM(require_dist(), 1);
var MAX_MQ_BYTES = 128 * 1024;
var MQ_TOTAL_RULES = 9;
function flattenObject(obj, prefix = "", out = {}) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      flattenObject(v, key, out);
    } else if (v !== void 0 && v !== null) {
      out[key] = String(v).trim();
    }
  }
  return out;
}
function parseKv(raw) {
  const looksLikeYaml = /^\s*[a-zA-Z0-9_-]+\s*:\s*(?:$|\S)/m.test(raw) && !raw.trim().match(/^[a-zA-Z0-9._-]+\s*=/m);
  if (looksLikeYaml) {
    try {
      const doc = (0, import_yaml3.parse)(raw);
      return { map: flattenObject(doc) };
    } catch (err) {
      return { map: {}, error: `YAML \u89E3\u6790\u5931\u8D25\uFF1A${err instanceof Error ? err.message : "\u683C\u5F0F\u9519\u8BEF"}` };
    }
  }
  const map = {};
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || t.startsWith("!")) continue;
    const eq = t.indexOf("=");
    const sep = eq > 0 ? eq : t.indexOf(":");
    if (sep <= 0) continue;
    map[t.slice(0, sep).trim()] = t.slice(sep + 1).trim();
  }
  return { map };
}
function normKey(k) {
  return k.toLowerCase().replace(/_/g, "-").replace(/\.properties\./g, ".");
}
function lookup(entries, suffixes) {
  for (const suf of suffixes) {
    const n = suf.toLowerCase();
    const hit = entries.find(([k]) => k === n || k.endsWith(`.${n}`));
    if (hit) return hit[1];
  }
  return null;
}
function parseNum(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function analyzeMqConfig(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      broker: "unknown",
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (trimmed.length > MAX_MQ_BYTES) {
    return {
      broker: "unknown",
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: `MQ \u914D\u7F6E\u8D85\u8FC7 ${Math.round(MAX_MQ_BYTES / 1024)}KB \u4E0A\u9650\u3002` }]
    };
  }
  const parsed = parseKv(trimmed);
  if (parsed.error) {
    return {
      broker: "unknown",
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: parsed.error }]
    };
  }
  const entries = Object.entries(parsed.map).map(([k, v]) => [normKey(k), v]);
  if (entries.length === 0) {
    return {
      broker: "unknown",
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: "\u672A\u89E3\u6790\u5230\u6709\u6548\u7684 Kafka \u6216 RabbitMQ \u914D\u7F6E\u9879\u3002" }]
    };
  }
  const hasKafka = entries.some(
    ([k]) => k.includes("kafka") || k.includes("max.poll") || k.includes("enable.auto.commit") || k.includes("enable.idempotence") || k.includes("session.timeout.ms") || k === "acks" || k.endsWith(".acks")
  );
  const hasRabbit = entries.some(
    ([k]) => k.includes("rabbitmq") || k.includes("publisher-confirm") || k.includes("publisher-returns") || k.includes("acknowledge-mode") || k.includes("prefetch")
  );
  const broker = hasKafka && hasRabbit ? "both" : hasKafka ? "kafka" : hasRabbit ? "rabbitmq" : "unknown";
  const findings = [];
  const acks = lookup(entries, ["producer.acks", "acks"]);
  const retries = parseNum(lookup(entries, ["producer.retries", "retries"]));
  const idempotenceStr = lookup(entries, ["enable.idempotence", "enable-idempotence"]);
  const idempotence = idempotenceStr ? idempotenceStr.toLowerCase() === "true" : null;
  const maxInFlight = parseNum(
    lookup(entries, ["max.in.flight.requests.per.connection", "max-in-flight-requests-per-connection"])
  );
  const autoCommitStr = lookup(entries, ["enable-auto-commit", "enable.auto.commit"]);
  const autoCommitEnabled = autoCommitStr ? autoCommitStr.toLowerCase() === "true" : null;
  const autoOffsetReset = lookup(entries, ["auto-offset-reset", "auto.offset.reset"]);
  const maxPollRecords = parseNum(lookup(entries, ["max-poll-records", "max.poll.records"]));
  const maxPollIntervalMs = parseNum(lookup(entries, ["max.poll.interval.ms", "max-poll-interval-ms"]));
  const sessionTimeoutMs = parseNum(lookup(entries, ["session.timeout.ms", "session-timeout-ms"]));
  const heartbeatMs = parseNum(lookup(entries, ["heartbeat.interval.ms", "heartbeat-interval-ms"]));
  const confirmType = lookup(entries, ["publisher-confirm-type"]);
  const pubReturns = lookup(entries, ["publisher-returns"]);
  const ackMode = lookup(entries, ["acknowledge-mode"]);
  const prefetch = parseNum(lookup(entries, ["prefetch"]));
  if (hasKafka) {
    if (acks === "0" || acks === "1") {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-weak-acks",
        severity: "critical",
        group: "\u6D88\u606F\u9632\u4E22\u5931",
        location: "producer.acks",
        title: `Kafka \u751F\u4EA7\u8005 acks=${acks}\uFF0CBroker \u5B95\u673A\u6216\u4E3B\u4ECE\u5207\u6362\u53EF\u80FD\u4E22\u6D88\u606F`,
        evidence: `acks=${acks}`,
        why: "acks=0 \u5B8C\u5168\u4E0D\u7B49\u5F85\u786E\u8BA4\uFF1Backs=1 \u4EC5\u7B49 Leader \u843D\u9875\u7F13\u5B58\uFF0C\u82E5 Leader \u5728 ISR \u526F\u672C\u540C\u6B65\u524D\u5B95\u673A\uFF0C\u5DF2\u8FD4\u56DE\u6210\u529F\u7684\u6D88\u606F\u5C06\u6C38\u4E45\u4E22\u5931\u3002",
        remediation: "\u5173\u952E\u4E1A\u52A1\u8BBE\u7F6E acks=all \u5E76\u7ED3\u5408 Broker min.insync.replicas=2\u3002",
        verifyCmd: "kafka-configs.sh --describe --bootstrap-server <host> --topic <topic>",
        relatedTopicId: "mq"
      });
    }
    if (retries === 0 || idempotence === false && maxInFlight != null && maxInFlight > 5) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-idempotence-order",
        severity: "warn",
        group: "\u53EF\u9760\u6027\u4E0E\u4E71\u5E8F",
        location: "producer",
        title: retries === 0 ? "Kafka \u751F\u4EA7\u8005 retries=0\uFF0C\u7F51\u7EDC\u6296\u52A8\u5373\u76F4\u63A5\u4E22\u5F03\u53D1\u9001" : `\u5173\u95ED\u5E42\u7B49\u6027\u4E14 max.in.flight.requests=${maxInFlight} > 5\uFF0C\u91CD\u8BD5\u53EF\u80FD\u4E71\u5E8F`,
        evidence: `retries=${retries ?? "default"}, enable.idempotence=${idempotence ?? "default"}, max.in.flight=${maxInFlight ?? "default"}`,
        why: "\u65E0\u91CD\u8BD5\u4F1A\u653E\u5927\u77AC\u65F6\u6296\u52A8\uFF1B\u975E\u5E42\u7B49\u4E14\u5E76\u53D1 inflight > 1\uFF08Kafka 3.x \u9ED8\u8BA4\u5E42\u7B49\u4E0A\u9650 5\uFF09\u65F6\uFF0C\u524D\u4E00\u6279\u5931\u8D25\u91CD\u8BD5\u4F1A\u5BFC\u81F4\u5206\u533A\u5185\u4E71\u5E8F\u3002",
        remediation: "\u5F00\u542F enable.idempotence=true\u3001acks=all\uFF0C\u4FDD\u6301 max.in.flight.requests.per.connection <= 5\u3002",
        verifyCmd: "kafka-producer-perf-test.sh --topic <topic> --producer-props acks=all enable.idempotence=true",
        relatedTopicId: "mq"
      });
    }
    if (autoCommitEnabled === true) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-auto-commit",
        severity: "critical",
        group: "\u6D88\u606F\u9632\u4E22\u5931",
        location: "consumer.enable-auto-commit",
        title: "Kafka \u6D88\u8D39\u7AEF\u5F00\u542F\u4E86\u81EA\u52A8\u63D0\u4EA4\u4F4D\u70B9\uFF08enable-auto-commit=true\uFF09",
        evidence: "enable-auto-commit=true",
        why: "\u540E\u53F0\u7EBF\u7A0B\u4F1A\u5B9A\u65F6\u63D0\u4EA4\u62C9\u53D6\u5230\u7684\u6700\u5927\u4F4D\u70B9\uFF0C\u82E5\u4E1A\u52A1\u5904\u7406\u5C1A\u672A\u5B8C\u6210\u3001\u5F02\u6B65\u843D\u5E93\u5931\u8D25\u6216\u53D1\u751F\u91CD\u542F\uFF0C\u672A\u6D88\u8D39\u5B8C\u7684\u6D88\u606F\u5C06\u88AB\u6C38\u4E45\u8DF3\u8FC7\u3002",
        remediation: "\u8BBE\u4E3A false\uFF0C\u6539\u4E3A Spring Listener ack-mode: manual_immediate\uFF0C\u5728\u4E1A\u52A1\u4E8B\u52A1\u6210\u529F\u540E\u663E\u5F0F ack\u3002",
        verifyCmd: "kafka-consumer-groups.sh --describe --group <group> --bootstrap-server <host>",
        relatedTopicId: "mq"
      });
    }
    if (sessionTimeoutMs != null && heartbeatMs != null && heartbeatMs * 3 > sessionTimeoutMs) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-heartbeat-ratio",
        severity: "warn",
        group: "Rebalance \u98CE\u9669",
        location: "heartbeat / session timeout",
        title: "Kafka heartbeat.interval.ms > session.timeout.ms / 3\uFF0C\u6613\u89E6\u53D1\u8BEF\u5224\u5047\u6B7B",
        evidence: `heartbeat=${heartbeatMs}ms, session.timeout=${sessionTimeoutMs}ms`,
        why: "\u4E00\u6B21\u77ED\u6682\u7F51\u7EDC\u6BDB\u523A\u6216 GC \u505C\u987F\u5C31\u53EF\u80FD\u9519\u8FC7\u8DB3\u591F\u6B21\u6570\u7684\u5FC3\u8DF3\u786E\u8BA4\uFF0C\u5BFC\u81F4\u6D88\u8D39\u7EC4\u9891\u7E41 Rebalance \u4E0E\u91CD\u590D\u6D88\u8D39\u3002",
        remediation: "\u9075\u5FAA heartbeat.interval.ms <= session.timeout.ms / 3\uFF08\u5982 10000ms \u914D 30000ms\uFF09\u3002",
        verifyCmd: "kafka-consumer-groups.sh --describe --members --group <group> --bootstrap-server <host>",
        relatedTopicId: "mq"
      });
    }
    if (maxPollRecords != null && maxPollIntervalMs != null) {
      const budgetPerRecordMs = maxPollIntervalMs / Math.max(1, maxPollRecords);
      if (maxPollRecords >= 200 && budgetPerRecordMs < 150) {
        findings.push({
          nodeId: "mq",
          ruleId: "mq-kafka-poll-budget",
          severity: "warn",
          group: "Rebalance \u98CE\u9669",
          location: "max.poll.records / max.poll.interval.ms",
          title: `\u5355\u6279\u62C9\u53D6 ${maxPollRecords} \u6761\uFF0C\u6BCF\u6761\u5E73\u5747\u5904\u7406\u9884\u7B97\u4EC5 ${Math.round(budgetPerRecordMs)}ms`,
          evidence: `max.poll.records=${maxPollRecords}, max.poll.interval.ms=${maxPollIntervalMs}ms`,
          why: "\u53EA\u8981\u6BCF\u6761\u6D88\u606F\u6D89\u53CA\u4E00\u6B21\u6162 DB \u6216 RPC \u8C03\u7528\uFF0C\u6574\u6279\u8017\u65F6\u5C31\u4F1A\u7A81\u7834 max.poll.interval.ms\uFF0C\u6D88\u8D39\u8005\u88AB\u5F3A\u5236\u8E22\u51FA\u7EC4\u89E6\u53D1\u98CE\u66B4\u5F0F Rebalance\u3002",
          remediation: "\u8C03\u5C0F max-poll-records\uFF08\u5982 50\u2013100\uFF09\u6216\u8C03\u5927 max.poll.interval.ms\uFF0C\u786E\u4FDD\u6700\u574F\u6279\u6B21\u8017\u65F6\u7559\u6709\u5B89\u5168\u4F59\u91CF\u3002",
          verifyCmd: "kafka-consumer-groups.sh --describe --state --group <group> --bootstrap-server <host>",
          relatedTopicId: "mq"
        });
      }
    }
    if (autoOffsetReset?.toLowerCase() === "latest") {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-offset-latest",
        severity: "info",
        group: "\u4F4D\u70B9\u8BED\u4E49",
        location: "auto-offset-reset",
        title: "\u65B0\u6D88\u8D39\u7EC4\u4F4D\u70B9\u7B56\u7565\u4E3A latest\uFF0C\u4E0A\u7EBF\u524D\u5DF2\u5199\u5165\u7684\u6D88\u606F\u4F1A\u88AB\u8DF3\u8FC7",
        evidence: "auto-offset-reset=latest",
        why: "\u9996\u6B21\u4E0A\u7EBF\u65B0\u6D88\u8D39\u7EC4\u6216\u4F4D\u70B9\u8FC7\u671F\u91CD\u5EFA\u65F6\uFF0Clatest \u4F1A\u4ECE\u5F53\u524D\u5C3E\u90E8\u5F00\u59CB\u6D88\u8D39\uFF0C\u53EF\u80FD\u6F0F\u6389\u5386\u53F2\u5F85\u5904\u7406\u4E8B\u4EF6\u3002",
        remediation: "\u9700\u5168\u91CF/\u96F6\u4E22\u5931\u8BED\u4E49\u65F6\u786E\u8BA4\u4F7F\u7528 earliest\uFF08\u914D\u5408\u4E1A\u52A1\u5E42\u7B49\uFF09\uFF0C\u6216\u660E\u786E\u8BB0\u5F55 latest \u8C41\u514D\u539F\u56E0\u3002",
        verifyCmd: "kafka-consumer-groups.sh --describe --group <group> --bootstrap-server <host>",
        relatedTopicId: "mq"
      });
    }
  }
  if (hasRabbit) {
    if (confirmType?.toLowerCase() === "none" || pubReturns?.toLowerCase() === "false") {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-rabbit-publisher-confirm",
        severity: "critical",
        group: "\u6D88\u606F\u9632\u4E22\u5931",
        location: "spring.rabbitmq",
        title: "RabbitMQ \u672A\u5F00\u542F correlated \u53D1\u5E03\u786E\u8BA4\u6216 returns \u56DE\u8C03",
        evidence: `confirm-type=${confirmType ?? "unset"}, returns=${pubReturns ?? "unset"}`,
        why: "\u8DEF\u7531\u952E\u4E0D\u5339\u914D\u6216 Broker \u5199\u5165\u5931\u8D25\u65F6\u6D88\u606F\u4F1A\u88AB\u9759\u9ED8\u4E22\u5F03\uFF0C\u751F\u4EA7\u7AEF\u65E0\u4ECE\u611F\u77E5\u548C\u8865\u507F\u3002",
        remediation: "\u542F\u7528 publisher-confirm-type: correlated \u4E0E publisher-returns: true\uFF0C\u5E76\u914D\u7F6E mandatory: true\u3002",
        verifyCmd: "rabbitmqctl list_queues name messages_ready messages_unacknowledged",
        relatedTopicId: "rabbitmq"
      });
    }
    if (ackMode && (ackMode.toLowerCase() === "auto" || ackMode.toLowerCase() === "none")) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-rabbit-ack-mode",
        severity: "warn",
        group: "\u6D88\u8D39\u53EF\u9760\u6027",
        location: "listener.simple.acknowledge-mode",
        title: `RabbitMQ \u786E\u8BA4\u6A21\u5F0F\u4E3A ${ackMode}\uFF0C\u5EFA\u8BAE\u663E\u5F0F manual \u786E\u8BA4`,
        evidence: `acknowledge-mode=${ackMode}`,
        why: "none \u6A21\u5F0F\u53D1\u5373\u786E\u8BA4\uFF0C\u6613\u4E22\u6D88\u606F\uFF1Bauto \u6A21\u5F0F\u9047\u5230\u672A\u6355\u83B7\u5F02\u5E38\u53EF\u80FD\u89E6\u53D1\u65E0\u9650\u5FEB\u901F\u91CD\u6295\u6253\u6EE1 CPU\u3002",
        remediation: "\u5207\u6362\u4E3A manual \u5E76\u5728\u4E1A\u52A1\u4E8B\u52A1\u6210\u529F\u540E basicAck\uFF0C\u5931\u8D25\u7ED3\u5408\u6709\u9650\u91CD\u8BD5\u8FDB\u5165\u6B7B\u4FE1\u4EA4\u6362\u673A\uFF08DLX\uFF09\u3002",
        verifyCmd: "rabbitmqctl list_consumers",
        relatedTopicId: "rabbitmq"
      });
    }
    if (prefetch != null && (prefetch === 0 || prefetch > 250)) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-rabbit-prefetch",
        severity: "critical",
        group: "\u6D88\u8D39\u7A33\u5B9A\u6027",
        location: "listener.simple.prefetch",
        title: prefetch === 0 ? "RabbitMQ prefetch=0\uFF08\u65E0\u754C\uFF09\uFF0C\u5806\u79EF\u6D88\u606F\u4F1A\u77AC\u95F4\u6253\u7206\u6D88\u8D39\u7AEF JVM \u5806" : `RabbitMQ prefetch=${prefetch} \u8FC7\u9AD8\uFF0C\u5355\u8282\u70B9\u6613\u5185\u5B58\u5806\u79EF\u4E0E\u8D1F\u8F7D\u4E0D\u5747`,
        evidence: `prefetch=${prefetch}`,
        why: "\u65E0\u754C\u9884\u53D6\u4F1A\u628A\u961F\u5217\u91CC\u6240\u6709\u79EF\u538B\u6D88\u606F\u4E00\u6B21\u6027\u63A8\u5165\u6D88\u8D39\u7AEF\u5185\u5B58\uFF0C\u76F4\u63A5\u5F15\u53D1 OOMKilled \u4E0E\u961F\u5217\u6D88\u606F\u518D\u6B21\u56DE\u5230 ready \u5FAA\u73AF\u5D29\u76D8\u3002",
        remediation: "\u5C06 prefetch \u6536\u7D27\u81F3 10\u2013100\uFF08\u6162\u6D88\u8D39\u63A5\u53E3\u5EFA\u8BAE 1\u201320\uFF09\u3002",
        verifyCmd: "rabbitmqctl list_queues name messages consumers",
        relatedTopicId: "rabbitmq"
      });
    }
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    broker,
    keyCount: entries.length,
    findings,
    counts,
    passedRuleCount: Math.max(0, MQ_TOTAL_RULES - triggered),
    totalRuleCount: MQ_TOTAL_RULES,
    facts: {
      broker,
      acks,
      autoCommitEnabled,
      maxPollRecords,
      maxPollIntervalMs,
      prefetch,
      publisherConfirmEnabled: confirmType?.toLowerCase() === "correlated"
    },
    notices: []
  };
}
function buildMqNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (result.keyCount === 0 && !hasError) {
    return {
      nodeId: "mq",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      headline: "\u5F85\u8F7D\u5165 Kafka / RabbitMQ \u914D\u7F6E",
      findings: [],
      hasError: false
    };
  }
  if (hasError) {
    return {
      nodeId: "mq",
      status: "error",
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      headline: result.notices[0]?.message ?? "MQ \u914D\u7F6E\u89E3\u6790\u5931\u8D25",
      findings: [],
      hasError: true
    };
  }
  const bName = result.broker === "both" ? "Kafka + RabbitMQ" : result.broker === "kafka" ? "Kafka" : result.broker === "rabbitmq" ? "RabbitMQ" : "MQ";
  return {
    nodeId: "mq",
    status: result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass",
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${bName} \xB7 ${result.keyCount} \u9879\u914D\u7F6E${result.facts?.maxPollRecords ? ` \xB7 poll ${result.facts.maxPollRecords}` : ""}${result.facts?.prefetch != null ? ` \xB7 prefetch ${result.facts.prefetch}` : ""}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title
    })),
    hasError: false
  };
}
function buildMqMarkdownReport(result) {
  const lines = [
    "# Dancing Java \xB7 MQ \u6D88\u8D39\u4E0E\u53EF\u9760\u6027\u4F53\u68C0\u62A5\u544A",
    "",
    `- Broker\uFF1A${result.broker} \xB7 \u914D\u7F6E\u9879\uFF1A${result.keyCount} \xB7 \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u672A\u68C0\u6D4B\u5230\u663E\u8457 MQ \u914D\u7F6E\u98CE\u9669\u3002");
  } else {
    for (const f of result.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`## [${sev}] ${f.title}`, `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.remediation}`, "");
    }
  }
  return lines.join("\n");
}

// src/lib/nodeReportAdapters.ts
function adaptK8sResult(k8) {
  const pm = k8.memoryBudgets[0] ?? null;
  const ps = k8.shutdownBudgets[0] ?? null;
  const hasError = k8.notices.some((n) => n.level === "error");
  const status = k8.workloadCount === 0 && !hasError ? "idle" : hasError ? "error" : k8.counts.critical > 0 || k8.counts.warn > 0 ? "risk" : "pass";
  return {
    hasError,
    summary: {
      nodeId: "k8s",
      status,
      counts: k8.counts,
      passedRuleCount: k8.passedRuleCount,
      totalRuleCount: k8.totalRuleCount,
      headline: status === "idle" ? "\u5F85\u8F7D\u5165 K8s YAML" : hasError ? k8.notices.find((n) => n.level === "error")?.message ?? "YAML \u89E3\u6790\u5931\u8D25" : `${k8.workloadCount} \u5DE5\u4F5C\u8D1F\u8F7D \xB7 \u505C\u673A ${ps ? `${ps.serialTotalSec}/${ps.gracePeriodSec}s` : "-"}`,
      findings: k8.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: `${f.workloadName} (\u7B2C ${f.line} \u884C)`,
        title: f.title
      })),
      hasError
    },
    facts: k8.workloadCount > 0 ? {
      workloadCount: k8.workloadCount,
      terminationGracePeriodSec: ps?.gracePeriodSec ?? null,
      preStopSec: ps?.preStopSec ?? null,
      memoryLimitMi: pm?.limitMi ?? null,
      estimatedHeapMi: pm?.estimatedHeapMi ?? null,
      replicas: null,
      headroomMi: pm?.headroomMi ?? null,
      willSigkill: ps?.willSigkill ?? false
    } : null
  };
}
function adaptExplainResult(ex) {
  const hasError = ex.notices.some((n) => n.level === "error");
  const fullScanCount = ex.findings.filter((f) => f.ruleId === "full-table-scan").length;
  const status = ex.rows.length === 0 && !hasError ? "idle" : hasError ? "error" : ex.counts.critical > 0 || ex.counts.warn > 0 ? "risk" : "pass";
  return {
    hasError,
    summary: {
      nodeId: "explain",
      status,
      counts: ex.counts,
      passedRuleCount: ex.passedRuleCount,
      totalRuleCount: ex.totalRuleCount,
      headline: status === "idle" ? "\u5F85\u8F7D\u5165 EXPLAIN \u8F93\u51FA" : hasError ? ex.notices.find((n) => n.level === "error")?.message ?? "EXPLAIN \u89E3\u6790\u5931\u8D25" : `${ex.rows.length} \u6B65 \xB7 \u5168\u626B ${fullScanCount} \xB7 \u8986\u76D6 ${ex.coveringCount}`,
      findings: ex.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: f.table,
        title: f.title
      })),
      hasError
    },
    facts: ex.rows.length > 0 ? {
      rowCount: ex.rows.length,
      fullScanCount,
      hasJoinBuffer: ex.findings.some((f) => f.ruleId === "join-buffer"),
      coveringCount: ex.coveringCount,
      tableNames: Array.from(new Set(ex.rows.map((r) => r.table)))
    } : null
  };
}
function adaptJstackResult(js) {
  const hasError = js.notices.some((n) => n.level === "error");
  const status = js.totalThreads === 0 && !hasError ? "idle" : hasError ? "error" : js.counts.critical > 0 || js.counts.warn > 0 ? "risk" : "pass";
  return {
    hasError,
    summary: {
      nodeId: "jstack",
      status,
      counts: js.counts,
      passedRuleCount: Math.max(0, 5 - new Set(js.findings.map((f) => f.ruleId)).size),
      totalRuleCount: 5,
      headline: status === "idle" ? "\u5F85\u8F7D\u5165 jstack \u8F93\u51FA" : hasError ? js.notices.find((n) => n.level === "error")?.message ?? "jstack \u89E3\u6790\u5931\u8D25" : `${js.totalThreads} \u7EBF\u7A0B \xB7 \u6B7B\u9501 ${js.deadlocks.length} \xB7 BLOCKED ${js.stateCounts.BLOCKED}`,
      findings: js.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: f.group,
        title: f.title
      })),
      hasError
    },
    facts: js.totalThreads > 0 ? {
      totalThreads: js.totalThreads,
      blockedCount: js.stateCounts.BLOCKED,
      runnableCount: js.stateCounts.RUNNABLE,
      deadlockCount: js.deadlocks.length,
      maxWaitersOnSingleLock: js.lockHotspots[0]?.waiters.length ?? 0
    } : null
  };
}

// src/lib/preflightTypes.ts
var DIAGNOSTIC_NODE_ORDER = [
  "spring",
  "k8s",
  "docker",
  "jvm",
  "deps",
  "timeout",
  "mq",
  "gc",
  "jstack",
  "ddl",
  "explain",
  "java"
];
var DIAGNOSTIC_NODE_META = {
  spring: {
    id: "spring",
    label: "Spring Boot \u914D\u7F6E",
    shortLabel: "Spring \u914D\u7F6E",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "Graceful \xB7 \u8FDE\u63A5\u6C60 \xB7 \u5B89\u5168",
    summaryHint: "\u540C\u6B65\u505C\u673A\u7A97\u53E3\u4E0E\u7EBF\u7A0B/\u8FDE\u63A5\u6C60\u53C2\u6570\u81F3 K8s \u4E0E\u8D85\u65F6\u8282\u70B9"
  },
  k8s: {
    id: "k8s",
    label: "K8s / JVM / Spring YAML",
    shortLabel: "K8s YAML",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "14 \u89C4\u5219 \xB7 Diff \u8865\u4E01",
    summaryHint: "\u4F18\u96C5\u505C\u673A\u9884\u7B97\u3001cgroup \u5806\u5916\u5B89\u5168\u4F59\u91CF\u3001\u63A2\u9488\u4E0E PDB"
  },
  docker: {
    id: "docker",
    label: "Dockerfile \u955C\u50CF\u6784\u5EFA",
    shortLabel: "Dockerfile",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "SIGTERM \xB7 \u975E root \xB7 \u5206\u5C42",
    summaryHint: "\u68C0\u6D4B shell ENTRYPOINT \u541E\u4FE1\u53F7\u3001root \u7528\u6237\u3001\u6D6E\u52A8\u6807\u7B7E\u4E0E\u51ED\u636E"
  },
  jvm: {
    id: "jvm",
    label: "JVM \u542F\u52A8\u53C2\u6570",
    shortLabel: "JVM \u53C2\u6570",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "GC \u51B2\u7A81 \xB7 \u517C\u5BB9 \xB7 OOM \u53D6\u8BC1",
    summaryHint: "\u8BC6\u522B\u79FB\u9664\u53C2\u6570\u3001\u56DE\u6536\u5668\u51B2\u7A81\u3001\u8C03\u8BD5\u7AEF\u53E3\u4E0E\u5BB9\u5668\u5185\u5B58\u6BD4\u4F8B"
  },
  deps: {
    id: "deps",
    label: "Maven / Gradle \u4F9D\u8D56\u4F53\u68C0",
    shortLabel: "\u4F9D\u8D56\u4F53\u68C0",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "\u9AD8\u5371\u57FA\u7EBF \xB7 \u51B2\u7A81 \xB7 Boot3",
    summaryHint: "\u9759\u6001\u7B5B\u67E5\u65E7\u7248\u9AD8\u5371\u57FA\u7EBF\u3001SLF4J \u591A\u7ED1\u5B9A\u4E0E javax/jakarta \u6DF7\u7528"
  },
  timeout: {
    id: "timeout",
    label: "\u5168\u94FE\u8DEF\u8D85\u65F6\u4E0E\u91CD\u8BD5\u9884\u7B97",
    shortLabel: "\u8D85\u65F6\u9884\u7B97",
    stage: "\u6D41\u91CF\u4E0E\u6D88\u606F",
    sublabel: "\u5BF9\u9F50\u6761 \xB7 \u91CD\u8BD5\u653E\u5927",
    summaryHint: "\u68C0\u6D4B\u4E0A\u6E38/\u4E0B\u6E38\u8D85\u65F6\u5012\u6302\u4E0E\u591A\u5C42\u91CD\u8BD5\u4E58\u6CD5\u96EA\u5D29"
  },
  mq: {
    id: "mq",
    label: "MQ \u6D88\u8D39\u4E0E\u53EF\u9760\u6027\u914D\u7F6E",
    shortLabel: "MQ \u914D\u7F6E",
    stage: "\u6D41\u91CF\u4E0E\u6D88\u606F",
    sublabel: "Kafka \xB7 RabbitMQ",
    summaryHint: "\u9632\u4E22\u6D88\u606F\u3001\u81EA\u52A8\u63D0\u4EA4\u3001Rebalance \u9884\u7B97\u4E0E\u65E0\u754C prefetch \u68C0\u67E5"
  },
  gc: {
    id: "gc",
    label: "GC \u65E5\u5FD7\u5206\u6790",
    shortLabel: "GC \u65E5\u5FD7",
    stage: "\u8FD0\u884C\u65F6\u4E0EGC",
    sublabel: "G1 / ZGC \xB7 \u505C\u987F\u5206\u5E03",
    summaryHint: "JDK 8\u201321 \u505C\u987F P95/P99\u3001Humongous\u3001Full GC \u8BCA\u65AD"
  },
  jstack: {
    id: "jstack",
    label: "jstack \u7EBF\u7A0B\u6808\u5206\u6790",
    shortLabel: "jstack",
    stage: "\u8FD0\u884C\u65F6\u4E0EGC",
    sublabel: "\u6B7B\u9501\u73AF \xB7 \u9501\u70ED\u70B9",
    summaryHint: "\u72B6\u6001\u5206\u5E03\u3001\u6B7B\u9501\u73AF\u68C0\u6D4B\u3001\u9501\u7ADE\u4E89\u5806\u79EF\u4E0E Arthas \u547D\u4EE4"
  },
  ddl: {
    id: "ddl",
    label: "MySQL DDL / \u8FC1\u79FB\u4F53\u68C0",
    shortLabel: "MySQL DDL",
    stage: "\u6570\u636E\u5B58\u50A8",
    sublabel: "\u9501\u8868\u98CE\u9669 \xB7 \u7D22\u5F15\u89C4\u8303",
    summaryHint: "Flyway/ALTER TABLE \u9501\u8868\u8BC4\u4F30\u3001\u5B57\u7B26\u96C6\u4E0E\u5197\u4F59\u7D22\u5F15"
  },
  explain: {
    id: "explain",
    label: "MySQL EXPLAIN \u8BCA\u65AD",
    shortLabel: "EXPLAIN",
    stage: "\u6570\u636E\u5B58\u50A8",
    sublabel: "\u8868\u683C / TSV / JSON",
    summaryHint: "\u5168\u8868\u626B\u63CF\u3001Join Buffer\u3001Filesort \u4E0E\u8986\u76D6\u7D22\u5F15\u68C0\u67E5"
  },
  java: {
    id: "java",
    label: "Java \u6E90\u7801\u9759\u6001\u4F53\u68C0",
    shortLabel: "Java \u6E90\u7801",
    stage: "\u8FD0\u884C\u65F6\u4E0EGC",
    sublabel: "\u4E8B\u52A1\u4EE3\u7406 \xB7 \u65E0\u754C\u6C60 \xB7 \u8D85\u65F6",
    summaryHint: "\u542F\u53D1\u5F0F\u626B\u63CF @Transactional \u81EA\u8C03\u7528\u3001RestTemplate \u65E0\u8D85\u65F6\u4E0E Executors OOM"
  }
};

// src/lib/preflightEngine.ts
function createIdleNodeSummary(nodeId) {
  return {
    nodeId,
    status: "idle",
    counts: { critical: 0, warn: 0, info: 0 },
    passedRuleCount: 0,
    totalRuleCount: 0,
    headline: "\u5F85\u8F7D\u5165\u914D\u7F6E\u6216\u65E5\u5FD7",
    findings: [],
    hasError: false
  };
}
function createInitialNodeSummaries() {
  return {
    spring: createIdleNodeSummary("spring"),
    k8s: createIdleNodeSummary("k8s"),
    docker: createIdleNodeSummary("docker"),
    jvm: createIdleNodeSummary("jvm"),
    deps: createIdleNodeSummary("deps"),
    timeout: createIdleNodeSummary("timeout"),
    mq: createIdleNodeSummary("mq"),
    gc: createIdleNodeSummary("gc"),
    jstack: createIdleNodeSummary("jstack"),
    ddl: createIdleNodeSummary("ddl"),
    explain: createIdleNodeSummary("explain"),
    java: createIdleNodeSummary("java")
  };
}
function evaluateCrossNodeConflicts(facts) {
  const conflicts = [];
  const { spring, k8s, docker, jvm, deps, timeout, mq, gc, ddl, explain, java } = facts;
  if (spring && k8s && k8s.workloadCount > 0 && k8s.terminationGracePeriodSec != null) {
    const springGrace = spring.gracefulEnabled ? spring.gracefulTimeoutSec ?? 30 : 0;
    const preStop = k8s.preStopSec ?? 0;
    const exitBuffer = 10;
    const needed = preStop + springGrace + exitBuffer;
    if (spring.gracefulEnabled && needed > k8s.terminationGracePeriodSec) {
      conflicts.push({
        id: "cross-shutdown-gap",
        severity: "critical",
        title: `Spring \u505C\u673A\u7A97\u53E3\u4E0E K8s \u5BBD\u9650\u671F\u51B2\u7A81\uFF08\u7F3A\u53E3 ${needed - k8s.terminationGracePeriodSec}s\uFF09`,
        nodes: ["spring", "k8s"],
        evidence: `preStop(${preStop}s) + Spring graceful(${springGrace}s) + \u9000\u51FA\u7F13\u51B2(${exitBuffer}s) = ${needed}s > terminationGracePeriodSeconds(${k8s.terminationGracePeriodSec}s)`,
        why: "Pod \u6536\u5230 SIGTERM \u540E\u4F1A\u5148\u4E32\u884C\u6267\u884C preStop\uFF0C\u518D\u8FDB\u5165 Spring \u4F18\u96C5\u505C\u673A\u9636\u6BB5\uFF1B\u603B\u8017\u65F6\u8D85\u51FA K8s \u5BBD\u9650\u671F\u5C06\u89E6\u53D1 SIGKILL \u5F3A\u6740\u5E76\u9020\u6210\u5728\u9014\u8BF7\u6C42 502\u3002",
        action: `\u5C06 K8s terminationGracePeriodSeconds \u4E0A\u8C03\u81F3\u81F3\u5C11 ${needed + 10}s\uFF0C\u6216\u540C\u6B65\u7F29\u51CF Spring timeout-per-shutdown-phase\u3002`
      });
    }
    if (!spring.gracefulEnabled && k8s.preStopSec != null && k8s.preStopSec > 0) {
      conflicts.push({
        id: "cross-spring-grace-disabled",
        severity: "warn",
        title: "K8s \u5DF2\u914D preStop\uFF0C\u4F46 Spring \u672A\u5F00\u542F server.shutdown=graceful",
        nodes: ["spring", "k8s"],
        evidence: `K8s preStop=${k8s.preStopSec}s, Spring gracefulEnabled=false`,
        why: "preStop \u4EC5\u89E3\u51B3\u65B0\u6D41\u91CF\u6458\u9664\u5EF6\u8FDF\uFF1B\u4E00\u65E6\u8FDB\u5165 SIGTERM \u9636\u6BB5\uFF0C\u672A\u5F00\u542F graceful shutdown \u7684 Tomcat \u4F1A\u7ACB\u5373\u5207\u65AD\u6B63\u5728\u5904\u7406\u7684\u8BF7\u6C42\u3002",
        action: "\u5728 application.yml \u4E2D\u663E\u5F0F\u5F00\u542F server.shutdown: graceful \u5E76\u8BBE\u7F6E\u5408\u7406\u7684 timeout-per-shutdown-phase\u3002"
      });
    }
  }
  if (spring?.tomcatMaxThreads && spring.hikariMaxPoolSize) {
    const ratio = spring.tomcatMaxThreads / spring.hikariMaxPoolSize;
    if (ratio > 20) {
      conflicts.push({
        id: "cross-pool-thread-mismatch",
        severity: "warn",
        title: `Tomcat \u7EBF\u7A0B\u6570\u4E0E HikariCP \u8FDE\u63A5\u6C60\u6BD4\u4F8B\u60AC\u6B8A\uFF08${Math.round(ratio)}:1\uFF09`,
        nodes: ["spring"],
        evidence: `tomcat.threads.max=${spring.tomcatMaxThreads} vs hikari.maximum-pool-size=${spring.hikariMaxPoolSize}`,
        why: "\u9AD8\u5E76\u53D1\u6162 SQL \u573A\u666F\u4E0B\uFF0C\u5927\u91CF Tomcat \u5DE5\u4F5C\u7EBF\u7A0B\u4F1A\u540C\u65F6\u963B\u585E\u7B49\u5F85\u6570\u636E\u5E93\u8FDE\u63A5\uFF0C\u961F\u5217\u5806\u79EF\u8FC5\u901F\u653E\u5927\u5C3E\u5EF6\u8FDF\u5E76\u89E6\u53D1\u8FDE\u9501\u8D85\u65F6\u3002",
        action: "\u6309\u5355\u5B9E\u4F8B\u771F\u5B9E\u5E76\u53D1\u4E0E SQL \u8017\u65F6\u538B\u6D4B\u6807\u5B9A\u8FDE\u63A5\u6C60\u5927\u5C0F\uFF0C\u540C\u65F6\u4E3A\u4E0A\u6E38\u6216\u4E1A\u52A1\u7EBF\u7A0B\u6C60\u8865\u5145\u8231\u58C1\u9694\u79BB\u4E0E\u5FEB\u901F\u5931\u8D25\u3002"
      });
    }
  }
  if (spring?.hikariConnTimeoutMs && timeout) {
    if (spring.hikariConnTimeoutMs > timeout.serviceReadTimeoutMs) {
      conflicts.push({
        id: "cross-hikari-exceeds-read-timeout",
        severity: "critical",
        title: "HikariCP \u53D6\u8FDE\u63A5\u8D85\u65F6\u9AD8\u4E8E\u670D\u52A1\u8BFB\u53D6\u8D85\u65F6\uFF0C\u5B58\u5728\u7EBF\u7A0B\u7A7A\u7B49\u6CC4\u6F0F",
        nodes: ["spring", "timeout"],
        evidence: `hikari.connection-timeout(${spring.hikariConnTimeoutMs}ms) > serviceReadTimeout(${timeout.serviceReadTimeoutMs}ms)`,
        why: "\u4E0A\u6E38\u6216\u670D\u52A1\u5C42\u5DF2\u7ECF\u8D85\u65F6\u8FD4\u56DE\u9519\u8BEF\uFF0C\u4F46\u4E0B\u6E38\u7EBF\u7A0B\u4ECD\u53EF\u80FD\u7EE7\u7EED\u963B\u585E\u7B49\u5F85\u6570\u636E\u5E93\u8FDE\u63A5\uFF0C\u653E\u5927\u96EA\u5D29\u3002",
        action: "\u5C06 hikari.connection-timeout \u6536\u7D27\u81F3\u660E\u663E\u5C0F\u4E8E\u670D\u52A1\u8BFB\u53D6\u8D85\u65F6\uFF08\u4E14\u4FDD\u7559 SQL \u6267\u884C\u9884\u7B97\uFF09\u3002"
      });
    }
  }
  if (timeout && spring?.hikariMaxPoolSize) {
    if (timeout.retryAmplificationFactor >= 6 && spring.hikariMaxPoolSize <= 20) {
      conflicts.push({
        id: "cross-retry-storm-db",
        severity: "critical",
        title: `\u591A\u5C42\u91CD\u8BD5\u653E\u5927 ${timeout.retryAmplificationFactor}\xD7 \u53E0\u52A0\u5C0F\u8FDE\u63A5\u6C60\uFF08${spring.hikariMaxPoolSize}\uFF09`,
        nodes: ["timeout", "spring"],
        evidence: `retryAmplification=${timeout.retryAmplificationFactor}\xD7, hikari.maximum-pool-size=${spring.hikariMaxPoolSize}`,
        why: "\u4E0B\u6E38\u77ED\u6682\u6296\u52A8\u65F6\uFF0C\u9010\u5C42\u91CD\u8BD5\u4F1A\u628A\u77AC\u65F6\u6D41\u91CF\u6210\u500D\u6253\u5230\u5BB9\u91CF\u6709\u9650\u7684\u6570\u636E\u5E93\u8FDE\u63A5\u6C60\uFF0C\u5BFC\u81F4\u6062\u590D\u7A97\u53E3\u88AB\u65E0\u9650\u62C9\u957F\u3002",
        action: "\u53EA\u4FDD\u7559\u5355\u5C42\u5E42\u7B49\u91CD\u8BD5\u5E76\u914D\u9000\u907F\u6296\u52A8\u4E0E\u91CD\u8BD5\u9884\u7B97\uFF0C\u907F\u514D\u7F51\u5173\u4E0E\u5FAE\u670D\u52A1\u5BA2\u6237\u7AEF\u53E0\u52A0\u91CD\u8BD5\u3002"
      });
    }
  }
  if (gc && k8s && k8s.memoryLimitMi != null && k8s.headroomMi != null) {
    const gcStressed = gc.fullGcCount > 0 || gc.evacuationFailureCount > 0 || gc.humongousRatioPct >= 10;
    const memTight = k8s.headroomMi < 512;
    if (gcStressed && memTight) {
      conflicts.push({
        id: "cross-gc-mem-headroom",
        severity: "critical",
        title: "GC \u5DF2\u51FA\u73B0\u5185\u5B58\u538B\u529B\u4E14 K8s \u5806\u5916\u5B89\u5168\u4F59\u91CF\u504F\u7D27",
        nodes: ["gc", "k8s"],
        evidence: `FullGC=${gc.fullGcCount}, EvacFail=${gc.evacuationFailureCount}, Humongous=${gc.humongousRatioPct}% vs K8s \u5806\u5916\u4F59\u91CF=${k8s.headroomMi}Mi`,
        why: "\u5728\u5BB9\u5668 cgroup \u5185\u5B58\u4F59\u91CF\u4E0D\u8DB3\u65F6\u8C03\u5927\u5806\u5360\u6BD4\u6216\u53D1\u751F Humongous \u7A81\u53D1\u5206\u914D\uFF0C\u6781\u6613\u76F4\u63A5\u89E6\u53D1 OOMKilled (Exit 137) \u800C\u6765\u4E0D\u53CA\u6253\u5370 HeapDump\u3002",
        action: "\u5148\u6269\u5BB9\u5BB9\u5668 limits.memory \u6216\u6536\u7D27 MaxRAMPercentage\uFF0C\u518D\u6392\u67E5\u5927\u5BF9\u8C61\u5206\u914D\u4E0E G1RegionSize\u3002"
      });
    }
  }
  if (ddl && ddl.lockingDdlCount > 0 && explain && explain.fullScanCount > 0) {
    conflicts.push({
      id: "cross-ddl-explain-order",
      severity: "warn",
      title: "\u540C\u6279\u53D1\u5E03\u540C\u65F6\u5B58\u5728\u9501\u8868\u98CE\u9669 DDL \u4E0E\u5168\u8868\u626B\u63CF\u67E5\u8BE2",
      nodes: ["ddl", "explain"],
      evidence: `DDL \u9501\u8868\u98CE\u9669=${ddl.lockingDdlCount} \u6761, EXPLAIN \u5168\u8868\u626B\u63CF=${explain.fullScanCount} \u6B65`,
      why: "\u82E5\u5148\u53D1\u5E03\u4F9D\u8D56\u65B0\u7D22\u5F15\u7684\u67E5\u8BE2\u6D41\u91CF\u800C DDL \u5C1A\u672A\u5728\u7EBF\u5B8C\u6210\uFF0C\u6216\u5728\u7EBF\u6539\u8868\u671F\u95F4\u906D\u9047\u5927\u8868\u5168\u626B\uFF0C\u4F1A\u4EA7\u751F\u957F\u4E8B\u52A1\u963B\u585E\u4E0E Metadata Lock \u5806\u79EF\u3002",
      action: "\u4E25\u683C\u6309 Expand-Contract \u987A\u5E8F\u53D1\u5E03\uFF1A\u4F4E\u5CF0\u671F\u5148\u901A\u8FC7 Online DDL \u5B8C\u6210\u7D22\u5F15/\u5217\u53D8\u66F4\uFF0C\u518D\u7070\u5EA6\u53D1\u5E03\u65B0\u7248\u67E5\u8BE2\u4EE3\u7801\u3002"
    });
  }
  if (docker?.isShellEntrypoint && (spring?.gracefulEnabled || k8s && k8s.workloadCount > 0)) {
    const impacted = ["docker"];
    if (spring?.gracefulEnabled) impacted.push("spring");
    if (k8s && k8s.workloadCount > 0) impacted.push("k8s");
    conflicts.push({
      id: "cross-docker-shell-sigterm",
      severity: "critical",
      title: "Dockerfile shell \u5F62\u5F0F ENTRYPOINT \u4F1A\u62E6\u622A SIGTERM\uFF0C\u4EE4\u4F18\u96C5\u505C\u673A\u914D\u7F6E\u5931\u6548",
      nodes: impacted,
      evidence: `docker.isShellEntrypoint=true${spring?.gracefulEnabled ? ", spring.gracefulEnabled=true" : ""}${k8s?.terminationGracePeriodSec != null ? `, k8s.grace=${k8s.terminationGracePeriodSec}s` : ""}`,
      why: "\u5373\u4FBF Spring \u5DF2\u5F00\u542F graceful \u4E14 K8s \u914D\u7F6E\u4E86\u5BBD\u9650\u671F\uFF0C/bin/sh -c \u4F5C\u4E3A PID 1 \u4E0D\u4F1A\u8F6C\u53D1 SIGTERM \u7ED9 java \u8FDB\u7A0B\uFF0C\u53D1\u5E03\u6EDA\u52A8\u5FC5\u7B49\u8D85\u65F6\u5F3A\u6740\u3002",
      action: '\u5C06 Dockerfile ENTRYPOINT \u6539\u4E3A JSON exec \u6570\u7EC4\u5F62\u5F0F\uFF1AENTRYPOINT ["java", ..., "-jar", "/app/app.jar"]\u3002'
    });
  }
  if (docker?.jdkMajorHint != null && jvm) {
    if (docker.jdkMajorHint >= 17 && (jvm.hasLegacyGcLog || jvm.collector === "CMS")) {
      conflicts.push({
        id: "cross-docker-jvm-jdk-mismatch",
        severity: "critical",
        title: `Dockerfile \u955C\u50CF\u4E3A JDK ${docker.jdkMajorHint}\uFF0C\u4F46 JVM \u53C2\u6570\u542B JDK 8 \u4E13\u5C5E/\u5DF2\u79FB\u9664\u9009\u9879`,
        nodes: ["docker", "jvm"],
        evidence: `imageJdk=${docker.jdkMajorHint}, collector=${jvm.collector}, hasLegacyGcLog=${jvm.hasLegacyGcLog}`,
        why: "JDK 17+ \u5DF2\u79FB\u9664 CMS \u4E0E PrintGCDetails\uFF0C\u5BB9\u5668\u542F\u52A8\u65F6 JVM \u4F1A\u76F4\u63A5\u4EE5 Unrecognized VM option \u9000\u51FA\u3002",
        action: "\u79FB\u9664 CMS/PermSize/PrintGCDetails\uFF0C\u5207\u6362\u81F3 -XX:+UseG1GC \u4E0E -Xlog:gc*\u3002"
      });
    } else if (docker.jdkMajorHint === 8 && (jvm.hasUnifiedGcLog || jvm.collector === "ZGC")) {
      conflicts.push({
        id: "cross-docker-jvm-jdk-mismatch",
        severity: "critical",
        title: "Dockerfile \u955C\u50CF\u4E3A JDK 8\uFF0C\u4F46 JVM \u53C2\u6570\u4F7F\u7528\u4E86 JDK 9+/11+ \u9009\u9879",
        nodes: ["docker", "jvm"],
        evidence: `imageJdk=8, collector=${jvm.collector}, hasUnifiedGcLog=${jvm.hasUnifiedGcLog}`,
        why: "JDK 8 \u4E0D\u8BC6\u522B -Xlog:gc* \u6216 ZGC\uFF0C\u76F4\u63A5\u542F\u52A8\u5FC5\u7136\u62A5\u9519\u3002",
        action: "\u5347\u7EA7\u57FA\u7840\u955C\u50CF\u81F3 Temurin 17/21\uFF0C\u6216\u56DE\u9000\u4E3A JDK 8 \u517C\u5BB9\u53C2\u6570\u3002"
      });
    }
  }
  if (jvm && k8s && k8s.memoryLimitMi != null && k8s.memoryLimitMi > 0) {
    const estHeap = jvm.xmxMi ?? (jvm.maxRamPercentage != null ? Math.round(k8s.memoryLimitMi * jvm.maxRamPercentage / 100) : null);
    if (estHeap != null) {
      const gap = k8s.memoryLimitMi - estHeap;
      if (gap < 512) {
        conflicts.push({
          id: "cross-jvm-k8s-headroom",
          severity: "critical",
          title: `JVM \u5806\u4E0A\u9650\uFF08${estHeap}Mi\uFF09\u903C\u8FD1 K8s \u5185\u5B58\u9650\u989D\uFF08${k8s.memoryLimitMi}Mi\uFF09`,
          nodes: ["jvm", "k8s"],
          evidence: `jvmHeap=${estHeap}Mi, k8s.limit=${k8s.memoryLimitMi}Mi, headroom=${gap}Mi (< 512Mi)`,
          why: "Metaspace\u3001\u7EBF\u7A0B\u6808\u3001DirectBuffer \u4E0E CodeCache \u4ECD\u9700\u6570\u767E MiB \u5806\u5916\u7A7A\u95F4\uFF0C\u4F59\u91CF\u4E0D\u8DB3\u6613\u89E6\u53D1 OOMKilled (Exit 137)\u3002",
          action: "\u8C03\u4F4E -Xmx / MaxRAMPercentage \u81F3 65%\u201375%\uFF0C\u6216\u540C\u6B65\u6269\u5BB9 K8s limits.memory\u3002"
        });
      }
    }
  }
  if (jvm && gc) {
    if (jvm.collector !== "Unknown" && gc.collectorType !== "Unknown" && jvm.collector !== gc.collectorType) {
      conflicts.push({
        id: "cross-jvm-gc-mismatch",
        severity: "warn",
        title: `JVM \u914D\u7F6E\u56DE\u6536\u5668\uFF08${jvm.collector}\uFF09\u4E0E GC \u65E5\u5FD7\u5B9E\u9645\u56DE\u6536\u5668\uFF08${gc.collectorType}\uFF09\u4E0D\u4E00\u81F4`,
        nodes: ["jvm", "gc"],
        evidence: `jvm.collector=${jvm.collector} vs gcLog.collector=${gc.collectorType}`,
        why: "\u53EF\u80FD\u662F\u73AF\u5883\u53D8\u91CF\u8986\u76D6\u3001\u542F\u52A8\u811A\u672C\u672A\u751F\u6548\u6216\u7C98\u8D34\u4E86\u975E\u540C\u4E00\u96C6\u7FA4\u7684\u65E5\u5FD7\u6837\u672C\uFF0C\u5BFC\u81F4\u8C03\u4F18\u7ED3\u8BBA\u5931\u6548\u3002",
        action: "\u5728\u76EE\u6807 Pod \u6267\u884C jcmd 1 VM.flags \u786E\u8BA4\u771F\u5B9E\u751F\u6548\u7684\u56DE\u6536\u5668\u540E\u518D\u5BF9\u7167\u5206\u6790\u3002"
      });
    } else if (gc.fullGcCount > 0 && !jvm.hasHeapDump) {
      conflicts.push({
        id: "cross-jvm-gc-mismatch",
        severity: "warn",
        title: `GC \u65E5\u5FD7\u5DF2\u51FA\u73B0 ${gc.fullGcCount} \u6B21 Full GC\uFF0C\u4F46 JVM \u53C2\u6570\u672A\u5F00\u542F HeapDump`,
        nodes: ["jvm", "gc"],
        evidence: `gc.fullGcCount=${gc.fullGcCount}, jvm.hasHeapDump=false`,
        why: "\u4E00\u65E6\u6076\u5316\u4E3A OOM\uFF0C\u73B0\u573A\u5185\u5B58\u5FEB\u7167\u65E0\u6CD5\u4FDD\u7559\uFF0C\u96BE\u4EE5\u5B9A\u4F4D\u6CC4\u6F0F\u5BF9\u8C61\u94FE\u3002",
        action: "\u8865\u5145 -XX:+HeapDumpOnOutOfMemoryError \u4E0E\u72EC\u7ACB\u7684 HeapDumpPath \u5B58\u50A8\u6302\u8F7D\u3002"
      });
    }
  }
  if (deps?.springBootMajor != null && deps.springBootMajor >= 3) {
    const badJdk = docker?.jdkMajorHint != null && docker.jdkMajorHint < 17 || jvm?.detectedJdkTarget != null && jvm.detectedJdkTarget < 17;
    if (badJdk) {
      const nodes = ["deps"];
      if (docker?.jdkMajorHint != null && docker.jdkMajorHint < 17) nodes.push("docker");
      if (jvm?.detectedJdkTarget != null && jvm.detectedJdkTarget < 17) nodes.push("jvm");
      conflicts.push({
        id: "cross-deps-boot3-jdk",
        severity: "critical",
        title: "Spring Boot 3.x \u4F9D\u8D56\u4E0E JDK < 17 \u73AF\u5883/\u53C2\u6570\u4E0D\u517C\u5BB9",
        nodes,
        evidence: `springBootMajor=${deps.springBootMajor}, dockerJdk=${docker?.jdkMajorHint ?? "unset"}, jvmTarget=${jvm?.detectedJdkTarget ?? "unset"}`,
        why: "Spring Boot 3 \u6700\u4F4E\u8981\u6C42 Java 17 \u5B57\u8282\u7801\u4E0E\u8FD0\u884C\u65F6\uFF0C\u4F7F\u7528 JDK 8/11 \u955C\u50CF\u6216\u5DF2\u79FB\u9664\u7684\u65E7 JVM \u53C2\u6570\u5747\u65E0\u6CD5\u6B63\u5E38\u542F\u52A8\u3002",
        action: "\u5C06 Dockerfile \u57FA\u7840\u955C\u50CF\u5347\u7EA7\u4E3A JDK 17/21\uFF0C\u5E76\u6E05\u7406\u65E7\u7248 JVM \u9009\u9879\u3002"
      });
    }
  }
  if (mq?.maxPollRecords && mq.maxPollIntervalMs && timeout?.serviceReadTimeoutMs) {
    const worstBatchMs = mq.maxPollRecords * timeout.serviceReadTimeoutMs;
    if (worstBatchMs > mq.maxPollIntervalMs) {
      conflicts.push({
        id: "cross-mq-timeout-rebalance",
        severity: "critical",
        title: "Kafka \u5355\u6279\u6700\u574F\u5904\u7406\u8017\u65F6\u8D85\u8FC7 max.poll.interval.ms\uFF0C\u5B58\u5728 Rebalance \u98CE\u66B4\u98CE\u9669",
        nodes: ["mq", "timeout"],
        evidence: `${mq.maxPollRecords} \u6761 \xD7 ${timeout.serviceReadTimeoutMs}ms = ${worstBatchMs}ms > max.poll.interval.ms(${mq.maxPollIntervalMs}ms)`,
        why: "\u4E0B\u6E38\u63A5\u53E3\u4E00\u65E6\u63A5\u8FD1\u8D85\u65F6\u8FB9\u754C\uFF0C\u5355\u4E2A\u6D88\u8D39\u7EBF\u7A0B\u5728\u6279\u5904\u7406\u5B8C\u6BD5\u524D\u5C31\u4F1A\u9519\u8FC7 poll \u5468\u671F\uFF0C\u88AB Broker \u79FB\u51FA\u6D88\u8D39\u7EC4\u5F15\u53D1\u53CD\u590D\u91CD\u5E73\u8861\u4E0E\u91CD\u590D\u6D88\u8D39\u3002",
        action: "\u964D\u4F4E max-poll-records\u3001\u7F29\u77ED\u4E0B\u6E38\u8BFB\u53D6\u8D85\u65F6\uFF0C\u6216\u6309\u5B9E\u6D4B\u8017\u65F6\u5408\u7406\u653E\u5BBD max.poll.interval.ms\u3002"
      });
    }
  }
  if (mq && mq.broker !== "unknown" && spring && !spring.gracefulEnabled) {
    conflicts.push({
      id: "cross-mq-spring-grace",
      severity: "warn",
      title: "\u5B58\u5728\u6D3B\u8DC3 MQ \u6D88\u8D39\u914D\u7F6E\uFF0C\u4F46 Spring \u672A\u5F00\u542F\u4F18\u96C5\u505C\u673A",
      nodes: ["mq", "spring"],
      evidence: `broker=${mq.broker}, spring.gracefulEnabled=false`,
      why: "\u6EDA\u52A8\u53D1\u5E03\u65F6\u6D88\u8D39\u7AEF\u53EF\u80FD\u5728\u4E2D\u9014\u76F4\u63A5\u4E2D\u65AD\u4E1A\u52A1\u4E8B\u52A1\u6216\u6765\u4E0D\u53CA\u63D0\u4EA4 ack\uFF0C\u9020\u6210\u91CD\u590D\u6D88\u8D39\u4E0E\u77ED\u6682\u79EF\u538B\u3002",
      action: "\u5728 application.yml \u5F00\u542F server.shutdown: graceful\uFF0C\u786E\u4FDD\u76D1\u542C\u5BB9\u5668\u6709\u8DB3\u591F\u65F6\u95F4\u5B8C\u6210\u5728\u9014\u6D88\u606F\u5904\u7406\u3002"
    });
  }
  if (java && java.restTemplateNoTimeoutCount > 0 && timeout) {
    conflicts.push({
      id: "cross-java-resttemplate-timeout",
      severity: "critical",
      title: `\u6E90\u7801\u542B ${java.restTemplateNoTimeoutCount} \u5904\u65E0\u8D85\u65F6 RestTemplate\uFF0C\u7ED5\u8FC7\u8D85\u65F6\u9884\u7B97\u62A4\u680F`,
      nodes: ["java", "timeout"],
      evidence: `java.restTemplateNoTimeoutCount=${java.restTemplateNoTimeoutCount}, serviceReadTimeoutMs=${timeout.serviceReadTimeoutMs}`,
      why: "\u5373\u4FBF\u7F51\u5173\u548C\u94FE\u8DEF\u9884\u7B97\u8BBE\u8BA1\u4E86\u9012\u51CF\u8D85\u65F6\uFF0C\u4E0B\u6E38\u4E1A\u52A1\u4EE3\u7801\u82E5\u4F7F\u7528\u65E0\u53C2 new RestTemplate() \u4ECD\u4F1A\u5728\u5BF9\u7AEF\u60AC\u6302\u65F6\u65E0\u9650\u5360\u7528\u7EBF\u7A0B\u3002",
      action: "\u7EDF\u4E00\u901A\u8FC7 RestTemplateBuilder \u6216\u5E26\u8D85\u65F6 Factory \u7684 Spring Bean \u6CE8\u5165 HTTP \u5BA2\u6237\u7AEF\uFF0C\u5E76\u4E0E\u94FE\u8DEF\u9884\u7B97\u8868\u4FDD\u6301\u4E00\u81F4\u3002"
    });
  }
  if (java && java.unboundedPoolCount > 0 && k8s && k8s.headroomMi != null && k8s.headroomMi < 512) {
    conflicts.push({
      id: "cross-java-pool-k8s-oom",
      severity: "critical",
      title: "\u65E0\u754C\u7EBF\u7A0B\u6C60/\u961F\u5217\u53E0\u52A0 K8s \u7D27\u5F20\u5185\u5B58\u4F59\u91CF\uFF0C\u6781\u6613\u89E6\u53D1 OOMKilled",
      nodes: ["java", "k8s"],
      evidence: `java.unboundedPoolCount=${java.unboundedPoolCount}, k8s.headroomMi=${k8s.headroomMi}Mi`,
      why: "\u65E0\u754C\u961F\u5217\u5806\u5185\u79EF\u538B\u6216\u65E0\u9650\u521B\u5EFA\u7EBF\u7A0B\u5806\u6808\u4F1A\u540C\u65F6\u6D88\u8017\u5806\u4E0E\u5806\u5916\u5185\u5B58\uFF0C\u5728\u5BB9\u5668 cgroup \u88D5\u91CF\u504F\u4F4E\u65F6\u76F4\u63A5\u89E6\u53D1 Exit 137\u3002",
      action: "\u5C06 Executors \u5DE5\u5382\u6539\u4E3A\u6709\u754C ThreadPoolExecutor\uFF0C\u5E76\u540C\u6B65\u590D\u6838\u5BB9\u5668 limits.memory \u4E0E MaxRAMPercentage\u3002"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  conflicts.sort((a, b) => order[a.severity] - order[b.severity]);
  return conflicts;
}
function buildUnifiedPreflightReport(nodes, facts, conflicts) {
  let critical = 0;
  let warn = 0;
  let info = 0;
  let checkedNodeCount = 0;
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = nodes[id];
    if (n.status !== "idle") checkedNodeCount++;
    critical += n.counts.critical;
    warn += n.counts.warn;
    info += n.counts.info;
  }
  for (const c of conflicts) {
    if (c.severity === "critical") critical++;
    else if (c.severity === "warn") warn++;
    else info++;
  }
  return {
    schemaVersion: "1.0",
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    checkedNodeCount,
    totalNodeCount: DIAGNOSTIC_NODE_ORDER.length,
    counts: { critical, warn, info },
    nodes,
    conflicts,
    facts
  };
}
function buildPreflightMarkdownReport(report) {
  const lines = [
    "# Dancing Java \xB7 \u53D1\u5E03\u4F53\u68C0\u6E05\u5355\uFF08Pre-flight Check\uFF09",
    "",
    `- \u751F\u6210\u65F6\u95F4\uFF1A\`${report.generatedAt}\``,
    `- \u5DF2\u4F53\u68C0\u8282\u70B9\uFF1A${report.checkedNodeCount}/${report.totalNodeCount}`,
    `- \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${report.counts.critical} \xB7 \u9AD8\u5371 ${report.counts.warn} \xB7 \u5EFA\u8BAE ${report.counts.info}`,
    `- \u8DE8\u8282\u70B9\u51B2\u7A81\uFF1A${report.conflicts.length} \u9879`,
    "",
    "## \u4E00\u3001\u8DE8\u8282\u70B9\u8054\u52A8\u51B2\u7A81",
    ""
  ];
  if (report.conflicts.length === 0) {
    lines.push("> \u5F53\u524D\u5DF2\u8F7D\u5165\u8282\u70B9\u95F4\u672A\u68C0\u6D4B\u5230\u8DE8\u5C42\u53C2\u6570\u51B2\u7A81\u3002", "");
  } else {
    for (const c of report.conflicts) {
      const sev = c.severity === "critical" ? "\u4E25\u91CD" : c.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(
        `### [${sev}] ${c.title}`,
        `- \u6D89\u53CA\u8282\u70B9\uFF1A${c.nodes.map((n) => DIAGNOSTIC_NODE_META[n].shortLabel).join(" \xD7 ")}`,
        `- \u8BC1\u636E\uFF1A\`${c.evidence}\``,
        `- \u5EFA\u8BAE\uFF1A${c.action}`,
        ""
      );
    }
  }
  lines.push("## \u4E8C\u3001\u5404\u8282\u70B9\u68C0\u67E5\u77E9\u9635", "", "| \u8282\u70B9 | \u72B6\u6001 | \u4E25\u91CD | \u9AD8\u5371 | \u5EFA\u8BAE | \u6458\u8981 |", "| :--- | :--- | ---: | ---: | ---: | :--- |");
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const meta = DIAGNOSTIC_NODE_META[id];
    const n = report.nodes[id];
    const statusText = n.status === "idle" ? "\u672A\u8F7D\u5165" : n.status === "pass" ? "\u901A\u8FC7" : n.status === "error" ? "\u89E3\u6790\u9519\u8BEF" : "\u6709\u98CE\u9669";
    lines.push(`| ${meta.label} | ${statusText} | ${n.counts.critical} | ${n.counts.warn} | ${n.counts.info} | ${n.headline} |`);
  }
  lines.push("", "## \u4E09\u3001\u547D\u4E2D\u89C4\u5219\u660E\u7EC6\uFF08\u8131\u654F\uFF09", "");
  let hasFindings = false;
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    if (n.findings.length === 0) continue;
    hasFindings = true;
    lines.push(`### ${DIAGNOSTIC_NODE_META[id].label}`);
    for (const f of n.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`- [${sev}] \`${f.ruleId}\` (${f.location})\uFF1A${f.title}`);
    }
    lines.push("");
  }
  if (!hasFindings) {
    lines.push("> \u5F53\u524D\u6682\u65E0\u89C4\u5219\u547D\u4E2D\u9879\u3002", "");
  }
  lines.push("---", "\u8BF4\u660E\uFF1A\u672C\u62A5\u544A\u4EC5\u542B\u8131\u654F\u540E\u7684\u89C4\u5219\u5143\u6570\u636E\u4E0E\u6570\u5B57\u578B\u6307\u6807\uFF0C\u4E0D\u5305\u542B\u539F\u59CB\u914D\u7F6E\u3001SQL \u6216\u65E5\u5FD7\u6B63\u6587\u3002");
  return lines.join("\n");
}
function buildPreflightSanitizedSummary(report) {
  const header = `Dancing Java \u53D1\u5E03\u4F53\u68C0\u6458\u8981 \xB7 \u8282\u70B9 ${report.checkedNodeCount}/${report.totalNodeCount} \xB7 \u4E25\u91CD ${report.counts.critical} \xB7 \u9AD8\u5371 ${report.counts.warn} \xB7 \u5EFA\u8BAE ${report.counts.info} \xB7 \u8DE8\u8282\u70B9\u51B2\u7A81 ${report.conflicts.length}`;
  const conflictLines = report.conflicts.map(
    (c) => `- [\u51B2\u7A81/${c.severity === "critical" ? "\u4E25\u91CD" : "\u9AD8\u5371"}] ${c.id}: ${c.title}`
  );
  const nodeLines = DIAGNOSTIC_NODE_ORDER.filter((id) => report.nodes[id].status !== "idle").map((id) => {
    const n = report.nodes[id];
    return `- ${DIAGNOSTIC_NODE_META[id].shortLabel}: \u4E25\u91CD${n.counts.critical}/\u9AD8\u5371${n.counts.warn}/\u5EFA\u8BAE${n.counts.info}`;
  });
  return [header, ...conflictLines, ...nodeLines, "\uFF08\u5DF2\u8131\u654F\uFF0C\u4E0D\u542B\u539F\u59CB YAML/SQL/\u65E5\u5FD7/\u5BC6\u94A5\uFF09"].join("\n");
}
function projectToSanitizedSnapshot(report, label, meta) {
  const safeLabel = (label ?? "").trim().slice(0, 48) || `\u5FEB\u7167 ${(/* @__PURE__ */ new Date()).toLocaleString("zh-CN", { hour12: false })}`;
  const safeService = meta?.serviceName?.trim().slice(0, 40) || void 0;
  const safeVersion = meta?.appVersion?.trim().slice(0, 24) || void 0;
  const nodeCounts = {};
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    nodeCounts[id] = {
      status: n.status,
      critical: n.counts.critical,
      warn: n.counts.warn,
      info: n.counts.info
    };
  }
  return {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: safeLabel,
    ...safeService ? { serviceName: safeService } : {},
    ...safeVersion ? { appVersion: safeVersion } : {},
    savedAt: report.generatedAt,
    checkedNodeCount: report.checkedNodeCount,
    counts: {
      critical: report.counts.critical,
      warn: report.counts.warn,
      info: report.counts.info
    },
    nodeCounts,
    conflictIds: report.conflicts.map((c) => c.id),
    metrics: {
      ...report.facts.k8s ? {
        k8sGraceSec: report.facts.k8s.terminationGracePeriodSec,
        k8sPreStopSec: report.facts.k8s.preStopSec,
        k8sHeadroomMi: report.facts.k8s.headroomMi
      } : {},
      ...report.facts.spring ? {
        springGraceSec: report.facts.spring.gracefulTimeoutSec,
        hikariMaxPool: report.facts.spring.hikariMaxPoolSize,
        tomcatMaxThreads: report.facts.spring.tomcatMaxThreads
      } : {},
      ...report.facts.timeout ? { retryAmplification: report.facts.timeout.retryAmplificationFactor } : {},
      ...report.facts.gc ? {
        gcMaxPauseMs: report.facts.gc.maxPauseMs,
        gcP95PauseMs: report.facts.gc.p95PauseMs,
        gcFullGcCount: report.facts.gc.fullGcCount
      } : {},
      ...report.facts.ddl ? { ddlLockingCount: report.facts.ddl.lockingDdlCount } : {},
      ...report.facts.explain ? { explainFullScanCount: report.facts.explain.fullScanCount } : {},
      ...report.facts.jstack ? { jstackDeadlockCount: report.facts.jstack.deadlockCount } : {},
      ...report.facts.docker ? { dockerJdkMajor: report.facts.docker.jdkMajorHint } : {},
      ...report.facts.jvm ? {
        jvmXmxMi: report.facts.jvm.xmxMi,
        jvmMaxRamPct: report.facts.jvm.maxRamPercentage
      } : {},
      ...report.facts.deps ? {
        depsCount: report.facts.deps.dependencyCount,
        depsCriticalBaselineCount: report.facts.deps.criticalBaselineCount
      } : {},
      ...report.facts.mq ? {
        mqMaxPollRecords: report.facts.mq.maxPollRecords,
        mqPrefetch: report.facts.mq.prefetch
      } : {},
      ...report.facts.java ? {
        javaUnboundedPoolCount: report.facts.java.unboundedPoolCount,
        javaNoTimeoutCount: report.facts.java.restTemplateNoTimeoutCount
      } : {}
    }
  };
}
function sanitizeReportForExport(report, options = {}) {
  if (!options.stripTableNames) return report;
  const facts = { ...report.facts };
  if (facts.ddl) {
    facts.ddl = { ...facts.ddl, tableNames: facts.ddl.tableNames.map((_, idx) => `<table_${idx + 1}>`) };
  }
  if (facts.explain) {
    facts.explain = { ...facts.explain, tableNames: facts.explain.tableNames.map((_, idx) => `<table_${idx + 1}>`) };
  }
  const nodes = { ...report.nodes };
  for (const id of ["ddl", "explain"]) {
    if (nodes[id].findings.length > 0) {
      nodes[id] = {
        ...nodes[id],
        findings: nodes[id].findings.map((f) => ({ ...f, location: "<redacted>" }))
      };
    }
  }
  return { ...report, facts, nodes };
}

// src/lib/preflightSarif.ts
function isWaiverActive(entry, nowMs) {
  if (!entry.ruleId || !entry.reason?.trim() || !entry.owner?.trim() || !entry.expiresAt) return false;
  const parsed = Date.parse(entry.expiresAt);
  if (!Number.isFinite(parsed)) return false;
  const endMs = /^\d{4}-\d{2}-\d{2}$/.test(entry.expiresAt) ? parsed + 86399999 : parsed;
  return endMs >= nowMs;
}
function applyWaivers(report, waivers2, nowMs = Date.now()) {
  const activeMap = /* @__PURE__ */ new Map();
  const expiredWaivers = [];
  for (const w of waivers2) {
    if (!w || typeof w.ruleId !== "string") continue;
    if (isWaiverActive(w, nowMs)) {
      activeMap.set(w.ruleId, w);
    } else if (w.expiresAt && Number.isFinite(Date.parse(w.expiresAt))) {
      expiredWaivers.push(w);
    }
  }
  const appliedCounts = /* @__PURE__ */ new Map();
  let suppressedCount = 0;
  const nodes = { ...report.nodes };
  let totalCritical = 0;
  let totalWarn = 0;
  let totalInfo = 0;
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    const kept = n.findings.filter((f) => {
      if (activeMap.has(f.ruleId)) {
        suppressedCount++;
        appliedCounts.set(f.ruleId, (appliedCounts.get(f.ruleId) ?? 0) + 1);
        return false;
      }
      return true;
    });
    const counts = {
      critical: kept.filter((f) => f.severity === "critical").length,
      warn: kept.filter((f) => f.severity === "warn").length,
      info: kept.filter((f) => f.severity === "info").length
    };
    totalCritical += counts.critical;
    totalWarn += counts.warn;
    totalInfo += counts.info;
    const status = n.status === "idle" || n.status === "error" ? n.status : counts.critical > 0 || counts.warn > 0 ? "risk" : "pass";
    nodes[id] = { ...n, status, counts, findings: kept };
  }
  const conflicts = report.conflicts.filter((c) => {
    if (activeMap.has(c.id)) {
      suppressedCount++;
      appliedCounts.set(c.id, (appliedCounts.get(c.id) ?? 0) + 1);
      return false;
    }
    return true;
  });
  for (const c of conflicts) {
    if (c.severity === "critical") totalCritical++;
    else if (c.severity === "warn") totalWarn++;
    else totalInfo++;
  }
  const appliedWaivers = [];
  for (const [ruleId, count] of appliedCounts.entries()) {
    const entry = activeMap.get(ruleId);
    if (entry) appliedWaivers.push({ entry, count });
  }
  return {
    filteredReport: {
      ...report,
      nodes,
      conflicts,
      counts: { critical: totalCritical, warn: totalWarn, info: totalInfo }
    },
    suppressedCount,
    expiredWaivers,
    appliedWaivers
  };
}
function toSarifLevel(sev) {
  if (sev === "critical") return "error";
  if (sev === "warn") return "warning";
  return "note";
}
function buildSarifReport(report, fileMap = {}) {
  const rulesMap = /* @__PURE__ */ new Map();
  const results = [];
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    for (const f of n.findings) {
      if (!rulesMap.has(f.ruleId)) {
        rulesMap.set(f.ruleId, {
          id: f.ruleId,
          shortDescription: { text: `[${DIAGNOSTIC_NODE_META[id].shortLabel}] ${f.title}` },
          defaultConfiguration: { level: toSarifLevel(f.severity) }
        });
      }
      const artifactUri = fileMap[id] ?? `preflight/${id}`;
      const lineMatch = f.location.match(/第\s*(\d+)\s*行/);
      const startLine = lineMatch ? Math.max(1, Number(lineMatch[1])) : 1;
      results.push({
        ruleId: f.ruleId,
        level: toSarifLevel(f.severity),
        message: { text: `${f.title} (${f.location})` },
        locations: [
          {
            physicalLocation: {
              artifactLocation: { uri: artifactUri },
              region: { startLine }
            }
          }
        ]
      });
    }
  }
  for (const c of report.conflicts) {
    if (!rulesMap.has(c.id)) {
      rulesMap.set(c.id, {
        id: c.id,
        shortDescription: { text: `[\u8DE8\u8282\u70B9\u51B2\u7A81] ${c.title}` },
        defaultConfiguration: { level: toSarifLevel(c.severity) }
      });
    }
    const primaryNode = c.nodes[0];
    results.push({
      ruleId: c.id,
      level: toSarifLevel(c.severity),
      message: { text: `${c.title} \u2014 ${c.evidence} \xB7 ${c.action}` },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: fileMap[primaryNode] ?? `preflight/${primaryNode}` },
            region: { startLine: 1 }
          }
        }
      ]
    });
  }
  return {
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [
      {
        tool: {
          driver: {
            name: "Dancing Java Pre-flight Check",
            informationUri: "https://javaeer.github.io/dancing-java/",
            rules: Array.from(rulesMap.values())
          }
        },
        results
      }
    ]
  };
}

// src/lib/springConfigAnalyzer.ts
var import_yaml4 = __toESM(require_dist(), 1);
var MAX_SPRING_BYTES = 256 * 1024;
var TOTAL_SPRING_RULES = 10;
function flattenObject2(obj, prefix = "", out = /* @__PURE__ */ new Map()) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    if (prefix) out.set(prefix.toLowerCase(), obj);
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      flattenObject2(v, nextKey, out);
    } else {
      out.set(nextKey.toLowerCase(), v);
    }
  }
  return out;
}
function parseProperties(text) {
  const map = /* @__PURE__ */ new Map();
  for (const rawLine of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("!")) continue;
    const eqIdx = line.search(/[=:]/);
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim().toLowerCase();
    const val = line.slice(eqIdx + 1).trim();
    map.set(key, val);
  }
  return map;
}
function getStr(map, ...keys) {
  for (const k of keys) {
    const v = map.get(k.toLowerCase());
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return null;
}
function getBool(map, ...keys) {
  const s = getStr(map, ...keys);
  if (s === null) return null;
  if (s.toLowerCase() === "true") return true;
  if (s.toLowerCase() === "false") return false;
  return null;
}
function getNum(map, ...keys) {
  const s = getStr(map, ...keys);
  if (s === null) return null;
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}
function parseDurationToSec(raw) {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = s.match(/^(\d+(?:\.\d+)?)(ms|s|m|h)$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (m[2] === "ms") return n / 1e3;
  if (m[2] === "s") return n;
  if (m[2] === "m") return n * 60;
  if (m[2] === "h") return n * 3600;
  return null;
}
function parseDurationToMs(raw) {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const sec = parseDurationToSec(s);
  return sec != null ? Math.round(sec * 1e3) : null;
}
function parseSizeToMb(raw) {
  if (!raw) return null;
  const m = raw.trim().toUpperCase().match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB|B)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] ?? "B";
  if (unit === "GB") return n * 1024;
  if (unit === "MB") return n;
  if (unit === "KB") return n / 1024;
  return n / (1024 * 1024);
}
var SENSITIVE_KEY_RE = /(password|passwd|secret|private-key|api-key|access-key|token)$/i;
function analyzeSpringConfig(rawInput) {
  const notices = [];
  const findings = [];
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      format: "unknown",
      findings: [],
      notices: [],
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_SPRING_RULES,
      totalRuleCount: TOTAL_SPRING_RULES
    };
  }
  const bytes = new TextEncoder().encode(rawInput).length;
  if (bytes > MAX_SPRING_BYTES) {
    notices.push({
      level: "error",
      message: `\u914D\u7F6E\u4F53\u79EF ${Math.round(bytes / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_SPRING_BYTES / 1024)}KB \u4E0A\u9650\uFF0C\u8BF7\u4EC5\u7C98\u8D34\u670D\u52A1\u4E3B\u914D\u7F6E\u6587\u4EF6\u3002`
    });
    return {
      format: "unknown",
      findings: [],
      notices,
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_SPRING_RULES
    };
  }
  const lines = rawInput.replace(/\r\n/g, "\n").split("\n");
  const looksLikeProps = lines.some((l) => {
    const t = l.trim();
    return t && !t.startsWith("#") && !t.startsWith("!") && /^[a-zA-Z0-9._-]+\s*=/.test(t);
  });
  const looksLikeYaml = lines.some((l) => /^\s*[a-zA-Z0-9_-]+:\s*/.test(l));
  let format2 = "unknown";
  let map = /* @__PURE__ */ new Map();
  if (looksLikeProps && !looksLikeYaml) {
    format2 = "properties";
    map = parseProperties(rawInput);
  } else {
    try {
      const docs = (0, import_yaml4.parseAllDocuments)(rawInput, { prettyErrors: true });
      const errDoc = docs.find((d) => d.errors.length > 0);
      if (errDoc) {
        if (looksLikeProps) {
          format2 = "properties";
          map = parseProperties(rawInput);
        } else {
          notices.push({
            level: "error",
            message: `YAML \u8BED\u6CD5\u89E3\u6790\u5931\u8D25\uFF1A${errDoc.errors[0].message.split("\n")[0]}`
          });
          return {
            format: "yaml",
            findings: [],
            notices,
            facts: null,
            counts: { critical: 0, warn: 0, info: 0 },
            passedRuleCount: 0,
            totalRuleCount: TOTAL_SPRING_RULES
          };
        }
      } else {
        format2 = "yaml";
        for (const doc of docs) {
          const js = doc.toJS();
          if (js && typeof js === "object") {
            flattenObject2(js, "", map);
          }
        }
      }
    } catch (err) {
      notices.push({
        level: "error",
        message: `\u914D\u7F6E\u89E3\u6790\u5931\u8D25\uFF1A${err instanceof Error ? err.message : "\u8BF7\u68C0\u67E5\u7F29\u8FDB\u4E0E\u8BED\u6CD5"}`
      });
      return {
        format: "unknown",
        findings: [],
        notices,
        facts: null,
        counts: { critical: 0, warn: 0, info: 0 },
        passedRuleCount: 0,
        totalRuleCount: TOTAL_SPRING_RULES
      };
    }
  }
  if (map.size === 0) {
    notices.push({
      level: "warn",
      message: "\u672A\u8BC6\u522B\u5230\u6709\u6548\u7684 Spring Boot \u914D\u7F6E\u9879\u3002\u652F\u6301 application.yml \u6216 application.properties\u3002"
    });
  }
  const shutdownMode = getStr(map, "server.shutdown");
  const gracefulEnabled = shutdownMode?.toLowerCase() === "graceful";
  const gracefulTimeoutSec = parseDurationToSec(
    getStr(map, "spring.lifecycle.timeout-per-shutdown-phase")
  );
  if (!gracefulEnabled) {
    findings.push({
      ruleId: "spring-graceful-off",
      severity: "critical",
      group: "\u505C\u673A\u4E0E\u7EBF\u7A0B",
      keyPath: "server.shutdown",
      title: "\u672A\u5F00\u542F Spring Boot \u4F18\u96C5\u505C\u673A\uFF08server.shutdown!=graceful\uFF09",
      evidence: shutdownMode ? `server.shutdown=${shutdownMode}` : "\u672A\u663E\u5F0F\u914D\u7F6E\uFF08\u9ED8\u8BA4 immediate\uFF09",
      why: "\u6EDA\u52A8\u53D1\u5E03\u6216\u7F29\u5BB9\u6536\u5230 SIGTERM \u65F6\uFF0Cimmediate \u6A21\u5F0F\u4F1A\u7ACB\u523B\u7EC8\u6B62\u5BB9\u5668\u63A5\u6536\u5E76\u6253\u65AD\u6B63\u5728\u6267\u884C\u7684\u5728\u9014\u8BF7\u6C42\uFF0C\u9020\u6210\u53D1\u5E03\u671F 502\u3002",
      patchSnippet: `server:
  shutdown: graceful
spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s`,
      verifyCmd: "kubectl rollout restart deploy/<app> && # \u89C2\u5BDF\u5728\u9014\u8BF7\u6C42\u65E5\u5FD7\u662F\u5426\u5B8C\u6574\u5B8C\u6210",
      relatedTopicId: "k8sspring"
    });
  }
  const rawExposure = map.get("management.endpoints.web.exposure.include");
  const exposureStr = Array.isArray(rawExposure) ? rawExposure.map(String).join(",") : rawExposure != null ? String(rawExposure) : "";
  if (exposureStr.trim() === "*" || exposureStr.toLowerCase().includes("env") || exposureStr.toLowerCase().includes("heapdump")) {
    findings.push({
      ruleId: "spring-actuator-exposed",
      severity: "critical",
      group: "\u5B89\u5168\u66B4\u9732",
      keyPath: "management.endpoints.web.exposure.include",
      title: 'Actuator \u66B4\u9732\u8303\u56F4\u8FC7\u5927\uFF08\u542B "*" / env / heapdump \u7B49\u654F\u611F\u7AEF\u70B9\uFF09',
      evidence: `include=${exposureStr}`,
      why: "\u66B4\u9732\u5168\u91CF\u7BA1\u7406\u7AEF\u70B9\u53EF\u80FD\u6CC4\u9732\u73AF\u5883\u53D8\u91CF\u5BC6\u94A5\u3001\u5185\u5B58\u5FEB\u7167\u4E0E\u8DEF\u7531\u62D3\u6251\uFF0C\u4E00\u65E6\u88AB\u7F51\u5173\u8BEF\u8F6C\u53D1\u5C06\u9020\u6210\u4E25\u91CD\u5B89\u5168\u4E8B\u4EF6\u3002",
      patchSnippet: `management:
  endpoints:
    web:
      exposure:
        include: health,info,prometheus
  endpoint:
    health:
      probes:
        enabled: true
      show-details: when-authorized`,
      verifyCmd: "curl -i http://localhost:8080/actuator/env",
      relatedTopicId: "security"
    });
  }
  const probesEnabled = getBool(map, "management.endpoint.health.probes.enabled");
  if (probesEnabled === false) {
    findings.push({
      ruleId: "spring-probes-disabled",
      severity: "warn",
      group: "\u505C\u673A\u4E0E\u7EBF\u7A0B",
      keyPath: "management.endpoint.health.probes.enabled",
      title: "\u663E\u5F0F\u5173\u95ED\u4E86 K8s \u5065\u5EB7\u63A2\u9488\u5206\u7EC4\uFF08probes.enabled=false\uFF09",
      evidence: "management.endpoint.health.probes.enabled=false",
      why: "\u5173\u95ED\u540E\u65E0\u6CD5\u4F7F\u7528\u72EC\u7ACB\u7684 /actuator/health/readiness \u4E0E /liveness\uFF0C\u5BB9\u6613\u9000\u56DE\u5171\u4EAB /health \u5F15\u53D1\u7EA7\u8054\u91CD\u542F\u3002",
      patchSnippet: `management:
  endpoint:
    health:
      probes:
        enabled: true`,
      verifyCmd: "curl -s http://localhost:8080/actuator/health/readiness",
      relatedTopicId: "k8sspring"
    });
  }
  const ddlAuto = getStr(map, "spring.jpa.hibernate.ddl-auto")?.toLowerCase() ?? null;
  if (ddlAuto && ["update", "create", "create-drop"].includes(ddlAuto)) {
    findings.push({
      ruleId: "spring-ddl-auto-unsafe",
      severity: "critical",
      group: "JPA \u4E0E\u4E8B\u52A1",
      keyPath: "spring.jpa.hibernate.ddl-auto",
      title: `\u751F\u4EA7\u73AF\u5883\u7981\u7528\u7684 Hibernate \u81EA\u52A8\u6539\u8868\u7B56\u7565\uFF08ddl-auto=${ddlAuto}\uFF09`,
      evidence: `spring.jpa.hibernate.ddl-auto=${ddlAuto}`,
      why: "update \u53EF\u80FD\u5728\u542F\u52A8\u671F\u9690\u5F0F\u6267\u884C\u9501\u8868 ALTER TABLE\uFF1Bcreate / create-drop \u4F1A\u76F4\u63A5\u6E05\u7A7A\u7EBF\u4E0A\u6570\u636E\u3002",
      patchSnippet: `spring:
  jpa:
    hibernate:
      ddl-auto: validate`,
      verifyCmd: 'grep -rn "ddl-auto" src/main/resources/',
      relatedTopicId: "flyway"
    });
  }
  const openInView = getBool(map, "spring.jpa.open-in-view");
  if (openInView === true) {
    findings.push({
      ruleId: "spring-open-in-view",
      severity: "warn",
      group: "JPA \u4E0E\u4E8B\u52A1",
      keyPath: "spring.jpa.open-in-view",
      title: "\u5F00\u542F\u4E86 Open Session in View\uFF08open-in-view=true\uFF09",
      evidence: "spring.jpa.open-in-view=true",
      why: "\u6570\u636E\u5E93\u8FDE\u63A5\u4F1A\u88AB\u7ED1\u5B9A\u5728\u6574\u4E2A HTTP \u8BF7\u6C42\u6E32\u67D3\u671F\uFF0C\u5373\u4FBF\u4E1A\u52A1\u4E8B\u52A1\u5DF2\u7ED3\u675F\u4ECD\u5360\u7740\u8FDE\u63A5\uFF1B\u4E0B\u6E38 RPC \u6296\u52A8\u65F6\u6781\u6613\u77AC\u95F4\u8017\u5C3D HikariCP \u8FDE\u63A5\u6C60\u3002",
      patchSnippet: `spring:
  jpa:
    open-in-view: false`,
      verifyCmd: '# \u5728\u542F\u52A8\u65E5\u5FD7\u786E\u8BA4\u4E0D\u518D\u51FA\u73B0 "spring.jpa.open-in-view is enabled by default" \u544A\u8B66',
      relatedTopicId: "springpitfalls"
    });
  }
  const hikariMaxPoolSize = getNum(map, "spring.datasource.hikari.maximum-pool-size");
  const hikariConnTimeoutMs = parseDurationToMs(
    getStr(map, "spring.datasource.hikari.connection-timeout")
  );
  const tomcatMaxThreads = getNum(map, "server.tomcat.threads.max", "server.tomcat.max-threads");
  if (hikariConnTimeoutMs != null && hikariConnTimeoutMs >= 1e4) {
    findings.push({
      ruleId: "spring-hikari-timeout-high",
      severity: "warn",
      group: "\u8FDE\u63A5\u6C60\u4E0E\u8D85\u65F6",
      keyPath: "spring.datasource.hikari.connection-timeout",
      title: `HikariCP \u53D6\u8FDE\u63A5\u8D85\u65F6\u504F\u9AD8\uFF08${hikariConnTimeoutMs}ms\uFF09`,
      evidence: `connection-timeout=${hikariConnTimeoutMs}ms`,
      why: "\u6570\u636E\u5E93\u8FDE\u63A5\u6253\u6EE1\u65F6\uFF0C\u6BCF\u4E2A\u4E1A\u52A1\u7EBF\u7A0B\u6700\u957F\u7B49\u5F85 10s\u201330s\uFF08\u9ED8\u8BA4 30s\uFF09\uFF0C\u8FDC\u8D85\u591A\u6570\u524D\u7AEF\u7F51\u5173\u8D85\u65F6\uFF0C\u5BFC\u81F4\u5927\u91CF\u65E0\u6548\u8BF7\u6C42\u5806\u79EF\u5728 Tomcat \u961F\u5217\u3002",
      patchSnippet: `spring:
  datasource:
    hikari:
      connection-timeout: 2000
      maximum-pool-size: 20`,
      verifyCmd: "# \u68C0\u67E5 HikariCP \u6307\u6807 hikaricp_connections_pending \u4E0E acquire \u8017\u65F6",
      relatedTopicId: "springpitfalls"
    });
  }
  if (tomcatMaxThreads != null && hikariMaxPoolSize != null && tomcatMaxThreads / hikariMaxPoolSize > 20) {
    findings.push({
      ruleId: "spring-thread-pool-ratio",
      severity: "warn",
      group: "\u505C\u673A\u4E0E\u7EBF\u7A0B",
      keyPath: "server.tomcat.threads.max / hikari.maximum-pool-size",
      title: `Tomcat \u6700\u5927\u7EBF\u7A0B\uFF08${tomcatMaxThreads}\uFF09\u8FDC\u8D85\u6570\u636E\u5E93\u8FDE\u63A5\u6C60\uFF08${hikariMaxPoolSize}\uFF09`,
      evidence: `\u6BD4\u503C ${Math.round(tomcatMaxThreads / hikariMaxPoolSize)}:1`,
      why: "DB \u6210\u4E3A\u74F6\u9888\u65F6\uFF0C\u8FC7\u591A\u5DE5\u4F5C\u7EBF\u7A0B\u53EA\u4F1A\u4E00\u8D77\u963B\u585E\u6392\u961F\u5E76\u589E\u52A0\u4E0A\u4E0B\u6587\u5207\u6362\u548C\u5806\u5916\u6808\u5185\u5B58\u6D88\u8017\u3002",
      patchSnippet: `server:
  tomcat:
    threads:
      max: 200
spring:
  datasource:
    hikari:
      maximum-pool-size: 20`,
      verifyCmd: 'jcmd <pid> Thread.print | grep -c "HikariPool"',
      relatedTopicId: "springpitfalls"
    });
  }
  const swaggerEnabled = getBool(map, "springdoc.swagger-ui.enabled") ?? getBool(map, "springdoc.api-docs.enabled") ?? getBool(map, "springfox.documentation.enabled");
  if (swaggerEnabled === true) {
    findings.push({
      ruleId: "spring-swagger-enabled",
      severity: "warn",
      group: "\u5B89\u5168\u66B4\u9732",
      keyPath: "springdoc.swagger-ui.enabled",
      title: "\u5728\u7EBF API \u6587\u6863\uFF08Swagger/Springdoc\uFF09\u672A\u5173\u95ED",
      evidence: "swagger/api-docs enabled=true",
      why: "\u5728\u751F\u4EA7\u66B4\u9732 Swagger UI \u4F1A\u5B8C\u6574\u66B4\u9732\u5168\u90E8\u63A5\u53E3\u8DEF\u5F84\u3001\u53C2\u6570\u7ED3\u6784\u4E0E\u5185\u90E8 DTO\uFF0C\u589E\u5927\u653B\u51FB\u9762\u3002",
      patchSnippet: `springdoc:
  api-docs:
    enabled: false
  swagger-ui:
    enabled: false`,
      verifyCmd: "curl -I http://localhost:8080/swagger-ui/index.html",
      relatedTopicId: "security"
    });
  }
  let secretKeyHit = null;
  for (const [k, v] of map.entries()) {
    if (!SENSITIVE_KEY_RE.test(k)) continue;
    const s = String(v ?? "").trim();
    if (!s || s.startsWith("${") || s.startsWith("ENC(") || s.startsWith("vault:")) continue;
    secretKeyHit = k;
    break;
  }
  if (secretKeyHit) {
    findings.push({
      ruleId: "spring-plain-secret",
      severity: "critical",
      group: "\u5B89\u5168\u66B4\u9732",
      keyPath: secretKeyHit,
      title: "\u914D\u7F6E\u6587\u4EF6\u4E2D\u7591\u4F3C\u5B58\u5728\u660E\u6587\u654F\u611F\u51ED\u8BC1",
      evidence: `\u547D\u4E2D\u952E\u540D ${secretKeyHit}\uFF08\u5DF2\u9690\u53BB\u503C\uFF0C\u672A\u5F15\u7528 \${ENV} \u6216\u5BC6\u6587\u5360\u4F4D\uFF09`,
      why: "\u786C\u7F16\u7801\u53E3\u4EE4\u4E00\u65E6\u63D0\u4EA4\u8FDB Git \u4ED3\u5E93\u6216\u6253\u5305\u8FDB\u955C\u50CF\u5C42\uFF0C\u6781\u96BE\u5F7B\u5E95\u64A4\u56DE\u4E0E\u8F6E\u6362\u3002",
      patchSnippet: `spring:
  datasource:
    password: \${DB_PASSWORD}`,
      verifyCmd: "# \u6539\u4E3A\u5F15\u7528\u73AF\u5883\u53D8\u91CF / K8s Secret\uFF0C\u5E76\u4F7F\u7528 git-secrets \u6216 gitleaks \u626B\u63CF\u5386\u53F2\u63D0\u4EA4",
      relatedTopicId: "security"
    });
  }
  const maxFileMb = parseSizeToMb(getStr(map, "spring.servlet.multipart.max-file-size"));
  if (maxFileMb != null && maxFileMb >= 50) {
    findings.push({
      ruleId: "spring-multipart-large",
      severity: "info",
      group: "\u8FDE\u63A5\u6C60\u4E0E\u8D85\u65F6",
      keyPath: "spring.servlet.multipart.max-file-size",
      title: `\u5355\u6587\u4EF6\u4E0A\u4F20\u4E0A\u9650\u504F\u5927\uFF08${Math.round(maxFileMb)}MB\uFF09`,
      evidence: `max-file-size=${Math.round(maxFileMb)}MB`,
      why: "\u82E5\u65E0\u524D\u7F6E\u5BF9\u8C61\u5B58\u50A8\u76F4\u4F20\u7B7E\u540D\u4E0E\u78C1\u76D8\u914D\u989D\uFF0C\u591A\u5E76\u53D1\u5927\u6587\u4EF6\u4E0A\u4F20\u5BB9\u6613\u5360\u6EE1\u5BB9\u5668\u4E34\u65F6\u76EE\u5F55\u4E0E\u5E26\u5BBD\u3002",
      patchSnippet: `# \u5EFA\u8BAE\u5927\u6587\u4EF6\u8D70\u5BF9\u8C61\u5B58\u50A8\u9884\u7B7E\u540D\u76F4\u4F20\uFF0C\u5E94\u7528\u5C42\u6536\u7D27\u4E0A\u4F20\u4E0A\u9650
spring:
  servlet:
    multipart:
      max-file-size: 10MB`,
      verifyCmd: "# \u5BF9\u7167 Nginx/Ingress client_max_body_size \u4E0E\u5BB9\u5668 /tmp \u78C1\u76D8\u4E0A\u9650",
      relatedTopicId: "storage"
    });
  }
  const virtualThreadsEnabled = getBool(map, "spring.threads.virtual.enabled") === true;
  if (virtualThreadsEnabled) {
    findings.push({
      ruleId: "spring-virtual-threads-check",
      severity: "info",
      group: "\u505C\u673A\u4E0E\u7EBF\u7A0B",
      keyPath: "spring.threads.virtual.enabled",
      title: "\u5DF2\u5F00\u542F\u865A\u62DF\u7EBF\u7A0B\uFF0C\u9700\u786E\u8BA4\u4F9D\u8D56\u4E0E synchronized Pinning \u517C\u5BB9",
      evidence: "spring.threads.virtual.enabled=true",
      why: "\u5728 JDK 21 \u4E0B\uFF0C\u53E4\u8001 JDBC \u9A71\u52A8\u6216 synchronized \u5757\u5185\u6267\u884C\u963B\u585E I/O \u4F1A\u56FA\u5B9A\u8F7D\u4F53\u7EBF\u7A0B\uFF08Pinning\uFF09\uFF0C\u541E\u5410\u53EF\u80FD\u4E0D\u5347\u53CD\u964D\uFF08JDK 24+ \u5DF2\u7F13\u89E3\uFF09\u3002",
      patchSnippet: `# \u538B\u6D4B\u73AF\u5883\u9644\u52A0\u4EE5\u4E0B\u53C2\u6570\u89C2\u6D4B Pinning \u6808\uFF1A
JAVA_TOOL_OPTIONS="-Djdk.tracePinnedThreads=full"`,
      verifyCmd: "java -version # \u786E\u8BA4\u8FD0\u884C\u7248\u672C\u5E76\u914D\u5408 JFR jdk.VirtualThreadPinned \u4E8B\u4EF6\u590D\u6838",
      relatedTopicId: "javamodern"
    });
  }
  const httpClientReadTimeoutMs = parseDurationToMs(
    getStr(
      map,
      "spring.cloud.openfeign.client.config.default.read-timeout",
      "feign.client.config.default.read-timeout",
      "spring.http.client.read-timeout"
    )
  );
  const facts = {
    gracefulEnabled,
    gracefulTimeoutSec,
    tomcatMaxThreads,
    hikariMaxPoolSize,
    hikariConnTimeoutMs,
    httpClientReadTimeoutMs,
    virtualThreadsEnabled,
    openInViewEnabled: openInView
  };
  const sevOrder = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    format: format2,
    findings,
    notices,
    facts,
    counts,
    passedRuleCount: Math.max(0, TOTAL_SPRING_RULES - triggered),
    totalRuleCount: TOTAL_SPRING_RULES
  };
}
function buildSpringNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (!result.facts && !hasError) {
    return {
      nodeId: "spring",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_SPRING_RULES,
      headline: "\u5F85\u8F7D\u5165 application.yml / .properties",
      findings: [],
      hasError: false
    };
  }
  const status = hasError ? "error" : result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass";
  const headline = hasError ? "\u914D\u7F6E\u8BED\u6CD5\u89E3\u6790\u5931\u8D25" : result.facts ? `graceful=${result.facts.gracefulEnabled ? `${result.facts.gracefulTimeoutSec ?? 30}s` : "\u5173\u95ED"} \xB7 Hikari=${result.facts.hikariMaxPoolSize ?? "\u9ED8\u8BA4"}` : "\u5DF2\u89E3\u6790";
  return {
    nodeId: "spring",
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_SPRING_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.keyPath,
      title: f.title
    })),
    hasError
  };
}
function buildSpringMarkdownReport(result) {
  const lines = [
    "# Spring Boot \u751F\u4EA7\u914D\u7F6E\u4F53\u68C0\u5355",
    "",
    `- \u683C\u5F0F\uFF1A\`${result.format}\``,
    `- \u98CE\u9669\u7EDF\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    `- \u901A\u8FC7\u89C4\u5219\uFF1A${result.passedRuleCount}/${result.totalRuleCount}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u5F53\u524D\u914D\u7F6E\u901A\u8FC7\u5168\u90E8 10 \u6761\u751F\u4EA7\u57FA\u7EBF\u68C0\u67E5\u3002");
    return lines.join("\n");
  }
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(
      `### [${label}] ${f.title}`,
      `- \u914D\u7F6E\u8DEF\u5F84\uFF1A\`${f.keyPath}\` \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``,
      `- \u539F\u56E0\uFF1A${f.why}`,
      "",
      "```yaml",
      f.patchSnippet,
      "```",
      "",
      `\u6838\u9A8C\u547D\u4EE4\uFF1A\`${f.verifyCmd}\``,
      ""
    );
  }
  return lines.join("\n");
}

// src/lib/timeoutBudgetAnalyzer.ts
var TOTAL_TIMEOUT_RULES = 5;
function analyzeTimeoutChain(input) {
  const safe = {
    upstreamTimeoutMs: Math.max(100, input.upstreamTimeoutMs),
    gatewayTimeoutMs: Math.max(100, input.gatewayTimeoutMs),
    gatewayRetries: Math.max(0, Math.min(10, Math.round(input.gatewayRetries))),
    serviceReadTimeoutMs: Math.max(100, input.serviceReadTimeoutMs),
    serviceRetries: Math.max(0, Math.min(10, Math.round(input.serviceRetries))),
    jdbcSocketTimeoutMs: Math.max(100, input.jdbcSocketTimeoutMs),
    dbAcquireTimeoutMs: Math.max(100, input.dbAcquireTimeoutMs),
    downstreamRetries: Math.max(0, Math.min(10, Math.round(input.downstreamRetries)))
  };
  const gwInv = safe.gatewayTimeoutMs >= safe.upstreamTimeoutMs;
  const svcInv = safe.serviceReadTimeoutMs >= safe.gatewayTimeoutMs;
  const jdbcInv = safe.jdbcSocketTimeoutMs >= safe.serviceReadTimeoutMs;
  const dbAcqInv = safe.dbAcquireTimeoutMs >= safe.serviceReadTimeoutMs;
  const layers = [
    { id: "upstream", label: "\u5165\u53E3 LB / CDN", timeoutMs: safe.upstreamTimeoutMs, retries: 0, inverted: false },
    { id: "gateway", label: "API \u7F51\u5173 / Ingress", timeoutMs: safe.gatewayTimeoutMs, retries: safe.gatewayRetries, inverted: gwInv },
    { id: "service", label: "Feign / HTTP \u5BA2\u6237\u7AEF", timeoutMs: safe.serviceReadTimeoutMs, retries: safe.serviceRetries, inverted: svcInv },
    { id: "jdbc", label: "JDBC Socket \u8D85\u65F6", timeoutMs: safe.jdbcSocketTimeoutMs, retries: safe.downstreamRetries, inverted: jdbcInv },
    { id: "hikari", label: "HikariCP \u53D6\u8FDE\u63A5", timeoutMs: safe.dbAcquireTimeoutMs, retries: 0, inverted: dbAcqInv }
  ];
  const findings = [];
  if (gwInv || svcInv || jdbcInv) {
    const pairs = [];
    if (gwInv) pairs.push(`\u7F51\u5173(${safe.gatewayTimeoutMs}ms) \u2265 LB(${safe.upstreamTimeoutMs}ms)`);
    if (svcInv) pairs.push(`Feign(${safe.serviceReadTimeoutMs}ms) \u2265 \u7F51\u5173(${safe.gatewayTimeoutMs}ms)`);
    if (jdbcInv) pairs.push(`JDBC(${safe.jdbcSocketTimeoutMs}ms) \u2265 Feign(${safe.serviceReadTimeoutMs}ms)`);
    findings.push({
      ruleId: "timeout-inversion",
      severity: "critical",
      group: "\u8D85\u65F6\u5012\u6302",
      title: `\u68C0\u6D4B\u5230 ${pairs.length} \u5904\u300C\u4E0B\u6E38\u8D85\u65F6 \u2265 \u4E0A\u6E38\u8D85\u65F6\u300D\u5012\u6302`,
      evidence: pairs.join("\uFF1B"),
      why: "\u4E0A\u6E38\u5DF2\u8D85\u65F6\u65AD\u5F00\u5E76\u8FD4\u56DE 504 \u7ED9\u5BA2\u6237\u7AEF\uFF0C\u4F46\u4E0B\u6E38\u4ECD\u5728\u7EE7\u7EED\u6D88\u8017 CPU\u3001\u7EBF\u7A0B\u548C\u6570\u636E\u5E93\u8FDE\u63A5\uFF0C\u6700\u7EC8\u5F62\u6210\u50F5\u5C38\u8BF7\u6C42\u5806\u79EF\u3002",
      suggestion: "\u9075\u5FAA\u300C\u5916\u5BBD\u5185\u7D27\u300D\u9012\u51CF\u539F\u5219\uFF1A\u6BCF\u5411\u5185\u4E00\u5C42\u9884\u7559\u7F51\u7EDC RTT \u4E0E\u91CD\u8BD5\u4F59\u91CF\uFF08\u5982 LB 10s \u2192 \u7F51\u5173 8s \u2192 \u670D\u52A1\u8C03\u7528 4s \u2192 JDBC 2s\uFF09\u3002",
      verifyCmd: 'grep -rnE "proxy_read_timeout|read-timeout|socketTimeout" config/ deploy/',
      relatedTopicId: "gateway"
    });
  }
  if (dbAcqInv) {
    findings.push({
      ruleId: "timeout-hikari-exceeds-service",
      severity: "critical",
      group: "\u8FDE\u63A5\u6C60\u9884\u7B97",
      title: `HikariCP \u53D6\u8FDE\u63A5\u8D85\u65F6\uFF08${safe.dbAcquireTimeoutMs}ms\uFF09\u2265 \u670D\u52A1\u8BFB\u53D6\u8D85\u65F6\uFF08${safe.serviceReadTimeoutMs}ms\uFF09`,
      evidence: `dbAcquire(${safe.dbAcquireTimeoutMs}ms) >= serviceRead(${safe.serviceReadTimeoutMs}ms)`,
      why: "\u4E0A\u6E38\u53D6\u6D88\u540E\u7EBF\u7A0B\u4ECD\u5361\u6B7B\u5728\u7B49\u5F85\u6570\u636E\u5E93\u8FDE\u63A5\u9636\u6BB5\uFF0C\u8FDE\u63A5\u6C60\u6062\u590D\u65F6\u95F4\u5927\u5E45\u5EF6\u957F\u3002",
      suggestion: `\u5C06 spring.datasource.hikari.connection-timeout \u6536\u7D27\u81F3 ${Math.max(500, Math.round(safe.serviceReadTimeoutMs * 0.25))}\u2013${Math.max(800, Math.round(safe.serviceReadTimeoutMs * 0.4))}ms\u3002`,
      verifyCmd: "# \u89C2\u5BDF HikariCP metrics \u4E2D hikaricp_connections_timeout_total \u589E\u91CF",
      relatedTopicId: "springpitfalls"
    });
  }
  const retryAmplificationFactor = (1 + safe.gatewayRetries) * (1 + safe.serviceRetries) * (1 + safe.downstreamRetries);
  const maxWorstCaseMs = Math.max(
    safe.serviceReadTimeoutMs * (1 + safe.serviceRetries),
    safe.jdbcSocketTimeoutMs * (1 + safe.downstreamRetries)
  );
  if (retryAmplificationFactor >= 6) {
    findings.push({
      ruleId: "timeout-retry-storm",
      severity: "critical",
      group: "\u91CD\u8BD5\u653E\u5927",
      title: `\u591A\u5C42\u91CD\u8BD5\u4E58\u6CD5\u653E\u5927\u9AD8\u8FBE ${retryAmplificationFactor} \u500D`,
      evidence: `(1+${safe.gatewayRetries}) \xD7 (1+${safe.serviceRetries}) \xD7 (1+${safe.downstreamRetries}) = ${retryAmplificationFactor}\xD7`,
      why: "\u5F53\u4E0B\u6E38\u6296\u52A8\u6216\u77AC\u65F6\u8D85\u65F6\uFF0C\u5165\u53E3\u5230\u6570\u636E\u5E93\u7684\u6BCF\u5C42\u91CD\u8BD5\u76F8\u4E58\u4F1A\u628A\u539F\u59CB QPS \u653E\u5927\u5230\u6570\u636E\u5E93\u65E0\u6CD5\u627F\u53D7\u7684\u7EA7\u522B\uFF0C\u5BFC\u81F4\u5C40\u90E8\u6545\u969C\u6F14\u53D8\u4E3A\u5168\u7AD9\u96EA\u5D29\u3002",
      suggestion: "\u4EC5\u5728\u6700\u9760\u8FD1\u6545\u969C\u57DF\u4E14\u5E42\u7B49\u7684\u5355\u5C42\u5F00\u542F\u6700\u591A 1 \u6B21\u91CD\u8BD5\uFF0C\u914D\u5408\u6307\u6570\u9000\u907F\u4E0E\u5168\u5C40\u91CD\u8BD5\u9884\u7B97\uFF08Retry Budget \u2264 10%\uFF09\u3002",
      verifyCmd: "# \u6838\u67E5 Gateway / Feign / Resilience4j / MyBatis \u91CD\u8BD5\u5F00\u5173\u662F\u5426\u91CD\u590D\u5F00\u542F",
      relatedTopicId: "resilience"
    });
  } else if (retryAmplificationFactor >= 3) {
    findings.push({
      ruleId: "timeout-retry-stacked",
      severity: "warn",
      group: "\u91CD\u8BD5\u653E\u5927",
      title: `\u5B58\u5728\u8DE8\u5C42\u53E0\u52A0\u91CD\u8BD5\uFF08\u653E\u5927 ${retryAmplificationFactor} \u500D\uFF09`,
      evidence: `gateway=${safe.gatewayRetries}, service=${safe.serviceRetries}, downstream=${safe.downstreamRetries}`,
      why: "\u5373\u4F7F\u5355\u5C42\u91CD\u8BD5\u6B21\u6570\u4E0D\u5927\uFF0C\u53E0\u52A0\u540E\u4ECD\u4F1A\u5728\u9AD8\u5CF0\u671F\u62AC\u9AD8\u5C3E\u5EF6\u8FDF\u4E0E\u4E0B\u6E38\u538B\u529B\u3002",
      suggestion: "\u6838\u67E5\u6240\u6709\u91CD\u8BD5\u63A5\u53E3\u5747\u6EE1\u8DB3\u5E42\u7B49\u8BED\u4E49\uFF0C\u5E76\u907F\u514D\u5728\u975E\u5E42\u7B49\u5199\u63A5\u53E3\u4E0A\u81EA\u52A8\u91CD\u8BD5\u3002",
      verifyCmd: "# \u68C0\u67E5 POST/PUT \u63A5\u53E3\u662F\u5426\u5173\u95ED\u81EA\u52A8\u91CD\u8BD5",
      relatedTopicId: "gov"
    });
  }
  if (safe.serviceRetries > 0 && safe.serviceReadTimeoutMs * (1 + safe.serviceRetries) > safe.gatewayTimeoutMs) {
    findings.push({
      ruleId: "timeout-retry-exceeds-gateway",
      severity: "warn",
      group: "\u8D85\u65F6\u5012\u6302",
      title: `\u670D\u52A1\u91CD\u8BD5\u603B\u8017\u65F6\uFF08${safe.serviceReadTimeoutMs * (1 + safe.serviceRetries)}ms\uFF09\u8D85\u8FC7\u7F51\u5173\u8D85\u65F6\uFF08${safe.gatewayTimeoutMs}ms\uFF09`,
      evidence: `serviceRead(${safe.serviceReadTimeoutMs}ms) \xD7 ${1 + safe.serviceRetries} \u6B21 > gateway(${safe.gatewayTimeoutMs}ms)`,
      why: "\u7B2C\u4E8C\u6B21\u91CD\u8BD5\u7ED3\u679C\u8FD8\u6CA1\u8FD4\u56DE\u7F51\u5173\u5C31\u5DF2\u65AD\u5F00\u8FDE\u63A5\uFF0C\u91CD\u8BD5\u6D41\u91CF\u7EAF\u5C5E\u6D6A\u8D39\u3002",
      suggestion: `\u4E0B\u8C03\u670D\u52A1\u5355\u6B21\u8BFB\u53D6\u8D85\u65F6\u6216\u51CF\u5C11\u91CD\u8BD5\u6B21\u6570\uFF0C\u786E\u4FDD\u91CD\u8BD5\u603B\u7A97\u53E3\u5C0F\u4E8E ${safe.gatewayTimeoutMs}ms\u3002`,
      verifyCmd: "# \u538B\u6D4B\u65F6\u6293\u5305\u786E\u8BA4\u4E0A\u6E38 504 \u65F6\u4E0B\u6E38\u662F\u5426\u4ECD\u5728\u6267\u884C\u91CD\u8BD5\u8BF7\u6C42",
      relatedTopicId: "gateway"
    });
  }
  const inversionCount = [gwInv, svcInv, jdbcInv, dbAcqInv].filter(Boolean).length;
  const facts = {
    upstreamTimeoutMs: safe.upstreamTimeoutMs,
    gatewayTimeoutMs: safe.gatewayTimeoutMs,
    serviceReadTimeoutMs: safe.serviceReadTimeoutMs,
    dbAcquireTimeoutMs: safe.dbAcquireTimeoutMs,
    retryAmplificationFactor,
    inversionCount,
    hasInversion: inversionCount > 0
  };
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    layers,
    findings,
    facts,
    retryAmplificationFactor,
    maxWorstCaseMs,
    counts,
    passedRuleCount: Math.max(0, TOTAL_TIMEOUT_RULES - triggered),
    totalRuleCount: TOTAL_TIMEOUT_RULES
  };
}
function buildTimeoutNodeSummary(result) {
  const status = result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass";
  return {
    nodeId: "timeout",
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `\u653E\u5927\u500D\u6570 ${result.retryAmplificationFactor}\xD7 \xB7 \u5012\u6302 ${result.facts.inversionCount} \u5904`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: "\u94FE\u8DEF\u9884\u7B97",
      title: f.title
    })),
    hasError: false
  };
}
function buildTimeoutMarkdownReport(result) {
  const lines = [
    "# \u5168\u94FE\u8DEF\u8D85\u65F6\u4E0E\u91CD\u8BD5\u653E\u5927\u8BCA\u65AD\u5355",
    "",
    `- \u91CD\u8BD5\u653E\u5927\u500D\u6570\uFF1A\`${result.retryAmplificationFactor}\xD7\``,
    `- \u8D85\u65F6\u5012\u6302\u6570\uFF1A${result.facts.inversionCount}`,
    `- \u98CE\u9669\u7EDF\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    "",
    "| \u5C42\u7EA7 | \u8D85\u65F6 (ms) | \u91CD\u8BD5\u6B21\u6570 | \u72B6\u6001 |",
    "| :--- | ---: | ---: | :--- |",
    ...result.layers.map((l) => `| ${l.label} | ${l.timeoutMs} | ${l.retries} | ${l.inverted ? "\u5012\u6302" : "\u6B63\u5E38"} |`),
    ""
  ];
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(`### [${label}] ${f.title}`, `- \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.suggestion}`, "");
  }
  return lines.join("\n");
}

// scripts/dj-check.ts
function usage() {
  console.error(
    [
      "\u7528\u6CD5:",
      "  tsx scripts/dj-check.ts <manifest.yaml> [\u9009\u9879]                             # \u517C\u5BB9\u65E7\u7248\u9ED8\u8BA4 K8s \u6A21\u5F0F",
      "  tsx scripts/dj-check.ts <subcommand> <file> [\u9009\u9879]                         # \u5355\u8282\u70B9\u68C0\u67E5",
      "  tsx scripts/dj-check.ts all [--k8s=...] [--spring=...] [--docker=...] ...  # \u591A\u8282\u70B9\u8054\u5408\u4F53\u68C0",
      "  tsx scripts/dj-check.ts scan [dir] [\u9009\u9879]                                  # \u81EA\u52A8\u53D1\u73B0\u76EE\u5F55\u6587\u4EF6\u5E76\u8054\u5408\u4F53\u68C0",
      "",
      "\u5B50\u547D\u4EE4: k8s | spring | docker | jvm | deps | timeout | mq | gc | ddl | explain | jstack | java | all | scan",
      "",
      "\u9009\u9879:",
      "  --format=text|md|json|sarif|bundle  \u8F93\u51FA\u683C\u5F0F\uFF08bundle \u4E3A\u53EF\u76F4\u63A5\u5BFC\u5165 Web \u8D8B\u52BF\u56FE\u7684\u8131\u654F\u5FEB\u7167 JSON\uFF09",
      "  --service=<name>             bundle \u6A21\u5F0F\u4E0B\u5199\u5165\u670D\u52A1\u540D\u6807\u7B7E\uFF08\u4EC5\u7528\u4E8E\u8D8B\u52BF\u5206\u7EC4\uFF09",
      "  --app-version=<ver>          bundle \u6A21\u5F0F\u4E0B\u5199\u5165\u7248\u672C\u53F7\u6807\u7B7E\uFF08\u4EC5\u7528\u4E8E\u8D8B\u52BF\u5BF9\u6BD4\uFF09",
      "  --strict                     \u547D\u4E2D\u9AD8\u5371(warn)\u4E5F\u8FD4\u56DE\u975E 0 \u9000\u51FA\u7801",
      "  --strip-tables               \u5728 JSON/MD \u62A5\u544A\u4E2D\u9690\u53BB DDL/EXPLAIN \u8868\u540D",
      "  --config=<file>              \u8BFB\u53D6 .dj-check.json \u914D\u7F6E\u6587\u4EF6",
      "  --ignore=<file>              \u8BFB\u53D6 .dj-check-ignore.json \u8C41\u514D\u6E05\u5355\uFF08\u8FC7\u671F\u81EA\u52A8\u5931\u6548\uFF09",
      "  --spring-grace=<\u79D2>          \u8986\u76D6 Spring graceful \u505C\u673A\u7A97\u53E3\uFF08\u9ED8\u8BA4 25\uFF09",
      "  --pool-await=<\u79D2>            \u8986\u76D6\u81EA\u5B9A\u4E49\u7EBF\u7A0B\u6C60\u6536\u5C3E\u7B49\u5F85\uFF08\u9ED8\u8BA4 15\uFF09"
    ].join("\n")
  );
  process.exit(2);
}
function readFlag(args, prefix) {
  const hit = args.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}
function readFileOrFail(filePath) {
  const absPath = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(absPath)) {
    console.error(`[dj-check] \u6587\u4EF6\u4E0D\u5B58\u5728: ${filePath}`);
    process.exit(2);
  }
  return fs.readFileSync(absPath, "utf-8");
}
function loadConfig(configPath) {
  const candidate = configPath ?? (fs.existsSync(path.resolve(process.cwd(), ".dj-check.json")) ? ".dj-check.json" : null);
  if (!candidate) return {};
  try {
    return JSON.parse(readFileOrFail(candidate));
  } catch (err) {
    console.error(`[dj-check] \u914D\u7F6E\u6587\u4EF6\u89E3\u6790\u5931\u8D25: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}
function loadWaivers(ignorePath) {
  const candidate = ignorePath ?? (fs.existsSync(path.resolve(process.cwd(), ".dj-check-ignore.json")) ? ".dj-check-ignore.json" : null);
  if (!candidate) return [];
  try {
    const parsed = JSON.parse(readFileOrFail(candidate));
    return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.waivers) ? parsed.waivers : [];
  } catch (err) {
    console.error(`[dj-check] \u8C41\u514D\u6587\u4EF6\u89E3\u6790\u5931\u8D25: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}
var SKIP_DIRS = /* @__PURE__ */ new Set(["node_modules", ".git", "dist", "build", "target", ".idea", ".vscode", "coverage"]);
function discoverFiles(rootDir) {
  const absRoot = path.resolve(process.cwd(), rootDir);
  if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) {
    console.error(`[dj-check] \u76EE\u5F55\u4E0D\u5B58\u5728: ${rootDir}`);
    process.exit(2);
  }
  const found = {};
  const javaFiles = [];
  const queue = [{ dir: absRoot, depth: 0 }];
  while (queue.length > 0) {
    const { dir, depth } = queue.shift();
    if (depth > 5) continue;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) queue.push({ dir: path.join(dir, ent.name), depth: depth + 1 });
        continue;
      }
      const fullPath = path.join(dir, ent.name);
      const stat = fs.statSync(fullPath);
      if (stat.size === 0 || stat.size > 1024 * 1024) continue;
      if (!/\.(ya?ml|properties|xml|gradle|kts|toml|sql|json|log|txt|sh|env|dockerfile|java)$/i.test(ent.name) && !/^dockerfile/i.test(ent.name)) {
        continue;
      }
      const rel = path.relative(process.cwd(), fullPath);
      if (ent.name.toLowerCase().endsWith(".java")) {
        if (javaFiles.length < 25) javaFiles.push(rel);
        if (!found.java) found.java = rel;
        continue;
      }
      const content2 = fs.readFileSync(fullPath, "utf-8");
      const match = detectNodeForFile(ent.name, content2);
      if (match && !found[match.nodeId]) {
        found[match.nodeId] = rel;
      }
    }
  }
  return { fileMap: found, javaFiles };
}
function exitByCounts(hasError, critical, warn, strict2) {
  if (hasError || critical > 0 || strict2 && warn > 0) {
    process.exit(1);
  }
  process.exit(0);
}
var KNOWN_SUBCOMMANDS = /* @__PURE__ */ new Set([
  "k8s",
  "spring",
  "docker",
  "jvm",
  "deps",
  "timeout",
  "mq",
  "gc",
  "ddl",
  "explain",
  "jstack",
  "java",
  "all",
  "scan"
]);
var rawArgs = process.argv.slice(2);
if (rawArgs.length === 0) usage();
var config = loadConfig(readFlag(rawArgs, "--config="));
var waivers = loadWaivers(readFlag(rawArgs, "--ignore=") ?? config.ignoreFile ?? null);
var format = readFlag(rawArgs, "--format=") ?? "text";
var serviceNameFlag = readFlag(rawArgs, "--service=") ?? void 0;
var appVersionFlag = readFlag(rawArgs, "--app-version=") ?? void 0;
var strict = rawArgs.includes("--strict") || Boolean(config.strict);
var stripTables = rawArgs.includes("--strip-tables") || Boolean(config.stripTables);
var springGraceSec = Number(readFlag(rawArgs, "--spring-grace=") ?? config.springGraceSec ?? 25);
var poolAwaitSec = Number(readFlag(rawArgs, "--pool-await=") ?? config.poolAwaitSec ?? 15);
var positional = rawArgs.filter((a) => !a.startsWith("--"));
var subcmd = KNOWN_SUBCOMMANDS.has(positional[0] ?? "") ? positional[0] : "k8s";
var singleFile = KNOWN_SUBCOMMANDS.has(positional[0] ?? "") ? positional[1] : positional[0];
function runMultiNode(fileMap, javaFiles = []) {
  if (Object.values(fileMap).filter(Boolean).length === 0 && javaFiles.length === 0) {
    console.error("[dj-check] \u672A\u627E\u5230\u4EFB\u4F55\u53EF\u68C0\u67E5\u7684\u914D\u7F6E\u6587\u4EF6\u3002");
    process.exit(2);
  }
  const summaries = createInitialNodeSummaries();
  const facts = {};
  let hasParseErr = false;
  if (fileMap.spring) {
    const sp = analyzeSpringConfig(readFileOrFail(fileMap.spring));
    summaries.spring = buildSpringNodeSummary(sp);
    if (sp.facts) facts.spring = sp.facts;
    if (summaries.spring.hasError) hasParseErr = true;
  }
  if (fileMap.k8s) {
    const k8 = analyzeK8sYaml(readFileOrFail(fileMap.k8s), {
      springGraceSec: facts.spring?.gracefulEnabled && facts.spring.gracefulTimeoutSec != null ? facts.spring.gracefulTimeoutSec : Number.isFinite(springGraceSec) ? springGraceSec : 25,
      poolAwaitSec: Number.isFinite(poolAwaitSec) ? poolAwaitSec : 15
    });
    const adapted = adaptK8sResult(k8);
    summaries.k8s = adapted.summary;
    if (adapted.facts) facts.k8s = adapted.facts;
    if (adapted.hasError) hasParseErr = true;
  }
  if (fileMap.docker) {
    const dk = analyzeDockerfile(readFileOrFail(fileMap.docker));
    summaries.docker = buildDockerNodeSummary(dk);
    if (dk.facts) facts.docker = dk.facts;
    if (summaries.docker.hasError) hasParseErr = true;
  }
  if (fileMap.jvm) {
    const jv = analyzeJvmFlags(readFileOrFail(fileMap.jvm));
    summaries.jvm = buildJvmNodeSummary(jv);
    if (jv.facts) facts.jvm = jv.facts;
    if (summaries.jvm.hasError) hasParseErr = true;
  }
  if (fileMap.deps) {
    const dp = analyzeDependencies(readFileOrFail(fileMap.deps));
    summaries.deps = buildDepsNodeSummary(dp);
    if (dp.facts) facts.deps = dp.facts;
    if (summaries.deps.hasError) hasParseErr = true;
  }
  if (fileMap.timeout) {
    const parsed = JSON.parse(readFileOrFail(fileMap.timeout));
    const to = analyzeTimeoutChain(parsed);
    summaries.timeout = buildTimeoutNodeSummary(to);
    facts.timeout = to.facts;
  }
  if (fileMap.mq) {
    const mq = analyzeMqConfig(readFileOrFail(fileMap.mq));
    summaries.mq = buildMqNodeSummary(mq);
    if (mq.facts) facts.mq = mq.facts;
    if (summaries.mq.hasError) hasParseErr = true;
  }
  if (fileMap.gc) {
    const gc = analyzeGcLog(readFileOrFail(fileMap.gc));
    summaries.gc = buildGcNodeSummary(gc);
    if (gc.facts) facts.gc = gc.facts;
    if (summaries.gc.hasError) hasParseErr = true;
  }
  if (fileMap.ddl) {
    const dd = analyzeDdl(readFileOrFail(fileMap.ddl));
    summaries.ddl = buildDdlNodeSummary(dd);
    if (dd.facts) facts.ddl = dd.facts;
    if (summaries.ddl.hasError) hasParseErr = true;
  }
  if (fileMap.explain) {
    const ex = adaptExplainResult(analyzeExplain(readFileOrFail(fileMap.explain)));
    summaries.explain = ex.summary;
    if (ex.facts) facts.explain = ex.facts;
    if (ex.hasError) hasParseErr = true;
  }
  if (fileMap.jstack) {
    const js = adaptJstackResult(analyzeJstack(readFileOrFail(fileMap.jstack)));
    summaries.jstack = js.summary;
    if (js.facts) facts.jstack = js.facts;
    if (js.hasError) hasParseErr = true;
  }
  if (javaFiles.length > 0 || fileMap.java) {
    const sources = javaFiles.length > 0 ? javaFiles : [fileMap.java];
    const combined = sources.map((f) => `// === ${f} ===
${readFileOrFail(f)}`).join("\n\n");
    const jvCode = analyzeJavaCode(combined);
    summaries.java = buildJavaNodeSummary(jvCode);
    if (jvCode.facts) facts.java = jvCode.facts;
    if (summaries.java.hasError) hasParseErr = true;
  }
  const conflicts = evaluateCrossNodeConflicts(facts);
  const rawReport = buildUnifiedPreflightReport(summaries, facts, conflicts);
  const waived = applyWaivers(rawReport, waivers);
  const report = sanitizeReportForExport(waived.filteredReport, { stripTableNames: stripTables });
  if (waived.expiredWaivers.length > 0 && format === "text") {
    console.error(`[dj-check] \u8B66\u544A\uFF1A${waived.expiredWaivers.length} \u6761\u8C41\u514D\u5DF2\u8FC7\u671F\u5E76\u6062\u590D\u62E6\u622A\uFF1A${waived.expiredWaivers.map((w) => w.ruleId).join(", ")}`);
  }
  if (format === "bundle") {
    const snap = projectToSanitizedSnapshot(
      report,
      appVersionFlag ? `${serviceNameFlag ?? "service"} ${appVersionFlag}` : serviceNameFlag ?? "CLI \u626B\u63CF\u5FEB\u7167",
      { serviceName: serviceNameFlag, appVersion: appVersionFlag }
    );
    console.log(JSON.stringify(snap, null, 2));
  } else if (format === "sarif") {
    console.log(JSON.stringify(buildSarifReport(report, fileMap), null, 2));
  } else if (format === "json") {
    console.log(JSON.stringify(report, null, 2));
  } else if (format === "md") {
    console.log(buildPreflightMarkdownReport(report));
  } else {
    console.log(buildPreflightSanitizedSummary(report));
    if (waived.suppressedCount > 0) {
      console.log(`\uFF08\u5DF2\u6309\u6709\u6548\u8C41\u514D\u6291\u5236 ${waived.suppressedCount} \u6761\u547D\u4E2D\u9879\uFF09`);
    }
  }
  exitByCounts(hasParseErr, report.counts.critical, report.counts.warn, strict);
}
if (subcmd === "scan") {
  const dir = singleFile ?? ".";
  const { fileMap: autoFound, javaFiles } = discoverFiles(dir);
  const discovered = { ...autoFound, ...config.files ?? {} };
  runMultiNode(discovered, config.files?.java ? [config.files.java] : javaFiles);
}
if (subcmd === "all") {
  const fileMap = {
    ...config.files ?? {},
    ...readFlag(rawArgs, "--spring=") ? { spring: readFlag(rawArgs, "--spring=") } : {},
    ...readFlag(rawArgs, "--k8s=") ? { k8s: readFlag(rawArgs, "--k8s=") } : {},
    ...readFlag(rawArgs, "--docker=") ? { docker: readFlag(rawArgs, "--docker=") } : {},
    ...readFlag(rawArgs, "--jvm=") ? { jvm: readFlag(rawArgs, "--jvm=") } : {},
    ...readFlag(rawArgs, "--deps=") ? { deps: readFlag(rawArgs, "--deps=") } : {},
    ...readFlag(rawArgs, "--timeout=") ? { timeout: readFlag(rawArgs, "--timeout=") } : {},
    ...readFlag(rawArgs, "--mq=") ? { mq: readFlag(rawArgs, "--mq=") } : {},
    ...readFlag(rawArgs, "--gc=") ? { gc: readFlag(rawArgs, "--gc=") } : {},
    ...readFlag(rawArgs, "--ddl=") ? { ddl: readFlag(rawArgs, "--ddl=") } : {},
    ...readFlag(rawArgs, "--explain=") ? { explain: readFlag(rawArgs, "--explain=") } : {},
    ...readFlag(rawArgs, "--jstack=") ? { jstack: readFlag(rawArgs, "--jstack=") } : {},
    ...readFlag(rawArgs, "--java=") ? { java: readFlag(rawArgs, "--java=") } : {}
  };
  runMultiNode(fileMap);
}
if (!singleFile) usage();
var content = readFileOrFail(singleFile);
switch (subcmd) {
  case "k8s": {
    const result = analyzeK8sYaml(content, {
      springGraceSec: Number.isFinite(springGraceSec) ? springGraceSec : 25,
      poolAwaitSec: Number.isFinite(poolAwaitSec) ? poolAwaitSec : 15
    });
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildMarkdownReport(result));
    else console.log(buildSanitizedSummary(result));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "spring": {
    const result = analyzeSpringConfig(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildSpringMarkdownReport(result));
    else console.log(JSON.stringify(buildSpringNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "docker": {
    const result = analyzeDockerfile(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildDockerMarkdownReport(result));
    else console.log(JSON.stringify(buildDockerNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "jvm": {
    const result = analyzeJvmFlags(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildJvmMarkdownReport(result));
    else console.log(JSON.stringify(buildJvmNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "deps": {
    const result = analyzeDependencies(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildDepsMarkdownReport(result));
    else console.log(JSON.stringify(buildDepsNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "timeout": {
    const result = analyzeTimeoutChain(JSON.parse(content));
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildTimeoutMarkdownReport(result));
    else console.log(JSON.stringify(buildTimeoutNodeSummary(result), null, 2));
    exitByCounts(false, result.counts.critical, result.counts.warn, strict);
  }
  case "mq": {
    const result = analyzeMqConfig(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildMqMarkdownReport(result));
    else console.log(JSON.stringify(buildMqNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "gc": {
    const result = analyzeGcLog(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildGcMarkdownReport(result));
    else console.log(JSON.stringify(buildGcNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "ddl": {
    const result = analyzeDdl(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildDdlMarkdownReport(result));
    else console.log(JSON.stringify(buildDdlNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "explain": {
    const result = analyzeExplain(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildExplainMarkdownReport(result));
    else console.log(buildExplainSanitizedSummary(result));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "jstack": {
    const result = analyzeJstack(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildJstackMarkdownReport(result));
    else console.log(`Dancing Java jstack \u5206\u6790\u6458\u8981 \xB7 \u7EBF\u7A0B ${result.totalThreads} \xB7 \u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u6B7B\u9501 ${result.deadlocks.length}`);
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "java": {
    const result = analyzeJavaCode(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildJavaMarkdownReport(result));
    else console.log(JSON.stringify(buildJavaNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  default:
    usage();
}
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
