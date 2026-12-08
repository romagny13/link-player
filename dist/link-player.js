(function(global, factory) {
	typeof exports === "object" && typeof module !== "undefined" ? module.exports = factory() : typeof define === "function" && define.amd ? define([], factory) : (global = typeof globalThis !== "undefined" ? globalThis : global || self, global.LinkPlayer = factory());
})(this, function() {
	// \0rolldown/runtime.js
	var __defProp = Object.defineProperty;
	var __exportAll = (all, no_symbols) => {
		let target = {};
		for (var name in all) __defProp(target, name, {
			get: all[name],
			enumerable: true
		});
		if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
		return target;
	};
	// src/utils/dom.js
	function resolveScope(scope) {
		if (scope == null) return null;
		if (scope instanceof Element) return scope;
		if (typeof scope === "string") {
			let node = document.getElementById(scope);
			if (!node) try {
				node = document.querySelector(scope);
			} catch {}
			if (node) return node;
		}
		throw new Error(`Scope not found: ${String(scope)}`);
	}
	function injectStyles(id, CSS) {
		if (document.getElementById(id)) return;
		const s = document.createElement("style");
		s.id = id;
		s.textContent = CSS;
		document.head.appendChild(s);
	}
	function makeIframe({ width, height, src, allow, title, referrerPolicy, allowFullscreen = true, extraAttrs = {} }) {
		const iframe = document.createElement("iframe");
		if (width) iframe.width = width;
		if (height) iframe.height = height;
		if (!src) throw new TypeError("makeIframe(): src is required");
		iframe.src = src;
		if (title) iframe.title = title;
		iframe.frameBorder = "0";
		if (allow) iframe.allow = allow;
		if (referrerPolicy) iframe.referrerPolicy = referrerPolicy;
		if (allowFullscreen) iframe.allowFullscreen = true;
		for (const [k, v] of Object.entries(extraAttrs)) iframe.setAttribute(k, v);
		return iframe;
	}
	// src/utils/helpers.js
	var toInt = (v) => {
		if (v == null || v === "") return null;
		const n = parseInt(v, 10);
		return Number.isNaN(n) ? null : n;
	};
	var toNumber = (value) => {
		if (value === void 0 || value === null || String(value).trim() === "") return void 0;
		const n = Number(value);
		return Number.isNaN(n) ? void 0 : n;
	};
	var toBool01 = (v) => {
		if (v === "1" || v === 1 || v === true) return true;
		if (v === "0" || v === 0 || v === false) return false;
		return null;
	};
	/** data-x (present, "", "true") -> true; absent, "false", "0", "no" -> false. */
	function toBoolean(value) {
		if (value === void 0 || value === null) return false;
		return ![
			"false",
			"0",
			"no"
		].includes(String(value).trim().toLowerCase());
	}
	/**
	* Seconds from an integer string ("90") or "1h2m3s" style;
	* returns null when it is none of them.
	*/
	var timeToSeconds = (v) => {
		if (v == null || v === "") return null;
		if (/^\d+$/.test(v)) return parseInt(v, 10);
		const m = String(v).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
		if (!m || !m[1] && !m[2] && !m[3]) return null;
		return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
	};
	var isEmpty = (v) => v === "" || v == null;
	var isTouch = () => !!globalThis.matchMedia?.("(hover: none) and (pointer: coarse)").matches;
	var AUTOPLAY_MODES = Object.freeze({
		NONE: "none",
		INIT: "init",
		CLICK: "click"
	});
	function toAutoplayMode(value) {
		if (value === void 0 || value === null) return AUTOPLAY_MODES.NONE;
		const v = String(value).trim().toLowerCase();
		if (v === "" || v === "true" || v === "init") return AUTOPLAY_MODES.INIT;
		if (v === "click") return AUTOPLAY_MODES.CLICK;
		return AUTOPLAY_MODES.NONE;
	}
	function describe(el) {
		if (!el) return String(el);
		return `<${el.localName ?? el.tagName?.toLowerCase() ?? typeof el}${el.id ? `#${el.id}` : ""}>`;
	}
	var SOURCE_KINDS = Object.freeze({
		LINK: "link",
		FRAME: "frame",
		DEFINITION: "definition"
	});
	var FORMATS = Object.freeze({
		LANDSCAPE: "landscape",
		PORTRAIT: "portrait",
		SQUARE: "square"
	});
	/** Alias -> "landscape" | "portrait" | "square"; null. */
	function toFormat(value) {
		if (value == null) return null;
		const v = String(value).trim().toLowerCase().replace(/\s+/g, "");
		if ([
			"portrait",
			"vertical",
			"short",
			"shorts",
			"reel",
			"9/16",
			"9:16"
		].includes(v)) return FORMATS.PORTRAIT;
		if ([
			"landscape",
			"horizontal",
			"wide",
			"16/9",
			"16:9"
		].includes(v)) return FORMATS.LANDSCAPE;
		if ([
			"square",
			"1/1",
			"1:1"
		].includes(v)) return FORMATS.SQUARE;
		return null;
	}
	/** UUID v4. randomUUID(). */
	function uniqueId() {
		const c = globalThis.crypto;
		if (typeof c?.randomUUID === "function") return c.randomUUID();
		if (typeof c?.getRandomValues === "function") {
			const b = c.getRandomValues(/* @__PURE__ */ new Uint8Array(16));
			b[6] = b[6] & 15 | 64;
			b[8] = b[8] & 63 | 128;
			const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
			return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
		}
		return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
	}
	/** "l&#8217;Amour" -> "l’Amour". Safe: a <textarea> never parses markup. */
	function decodeEntities(value) {
		const s = String(value ?? "");
		if (!s.includes("&") || typeof document === "undefined") return s;
		const t = document.createElement("textarea");
		t.innerHTML = s;
		return t.value;
	}
	// src/utils/Emitter.js
	/**
	* Minimal event emitter. Handlers receive `{type, ...data}`.
	* "*" receives every event. A failing handler does not break the others.
	*/
	var Emitter = class {
		#handlers = /* @__PURE__ */ new Map();
		/** @returns {() => void} Function that removes the handler. */
		on(type, handler) {
			if (!this.#handlers.has(type)) this.#handlers.set(type, /* @__PURE__ */ new Set());
			this.#handlers.get(type).add(handler);
			return () => this.off(type, handler);
		}
		off(type, handler) {
			this.#handlers.get(type)?.delete(handler);
		}
		/** @returns {number} How many handlers were called (0: nobody listens). */
		emit(type, data = {}) {
			const event = {
				...data,
				type
			};
			const handlers = [...this.#handlers.get(type) ?? [], ...this.#handlers.get("*") ?? []];
			for (const handler of handlers) try {
				handler(event);
			} catch (error) {
				console.error(`[Emitter] handler of "${type}" failed`, error);
			}
			return handlers.length;
		}
		clear() {
			this.#handlers.clear();
		}
	};
	// src/utils/ownership.js
	/**
	* Who handles an element: ONE owner at a time (a binder, a region, an adopted iframe...).
	*
	* The truth is a module-level WeakMap, not an attribute: `cloneNode()` copies `data-lp` but not a WeakMap entry,
	* so a clone of an already handled link is a new element for everybody.
	* `data-lp` is only a mirror, there to look at in the dev tools.
	*/
	var owners = /* @__PURE__ */ new WeakMap();
	/** @returns {boolean} true when `owner` now owns the element (false: somebody else already does). */
	function claim(element, owner) {
		const known = owners.get(element);
		if (known && known !== owner) return false;
		owners.set(element, owner);
		if (element.dataset) element.dataset.lp = String(owner?.name ?? owner?.id ?? "lp");
		return true;
	}
	/** Only the owner can release. */
	function release(element, owner) {
		if (owners.get(element) !== owner) return;
		owners.delete(element);
		if (element.dataset) delete element.dataset.lp;
	}
	var isClaimed = (element) => owners.has(element);
	// src/utils/storage.js
	var MemoryStore = class {
		#m = /* @__PURE__ */ new Map();
		get(key) {
			const e = this.#m.get(key);
			if (!e) return null;
			if (e.expiresAt && Date.now() > e.expiresAt) {
				this.#m.delete(key);
				return null;
			}
			return e.data ?? null;
		}
		set(key, data, ttlMs) {
			this.#m.set(key, {
				data,
				expiresAt: ttlMs ? Date.now() + ttlMs : null
			});
		}
		remove(key) {
			this.#m.delete(key);
		}
	};
	/** JSON in a localStorage-like storage. Never throws. ttlMs is optional (no expiry by default). */
	var JsonStore = class {
		constructor({ storage = globalThis.localStorage, prefix = "lp:" } = {}) {
			this._s = storage;
			this._p = prefix;
		}
		get(key) {
			try {
				const raw = this._s.getItem(this._p + key);
				if (!raw) return null;
				const { data, expiresAt } = JSON.parse(raw);
				if (expiresAt && Date.now() > expiresAt) {
					this._s.removeItem(this._p + key);
					return null;
				}
				return data ?? null;
			} catch {
				return null;
			}
		}
		set(key, data, ttlMs) {
			try {
				this._s.setItem(this._p + key, JSON.stringify({
					data,
					expiresAt: ttlMs ? Date.now() + ttlMs : null
				}));
			} catch {}
		}
		remove(key) {
			try {
				this._s.removeItem(this._p + key);
			} catch {}
		}
	};
	/** localStorage when reachable, memory otherwise (sandboxed iframes throw on access). */
	function defaultStore() {
		try {
			const s = globalThis.localStorage;
			s.setItem("__lp_probe__", "1");
			s.removeItem("__lp_probe__");
			return new JsonStore({ storage: s });
		} catch {
			return new MemoryStore();
		}
	}
	// src/utils/fullscreen.js
	/**
	* Fullscreen: the policy (a mode), the permission of an iframe, and the (prefixed) Fullscreen API on an element.
	*
	* Modes (what the region does about fullscreen):
	*   "native"  the embed keeps its own fullscreen button (the iframe alone goes fullscreen: nothing of ours is visible).
	*   "host"    the iframe loses its fullscreen permission (its own button disappears) and FullscreenBehavior adds a
	*             button that puts the region ELEMENT in fullscreen: the panel and the controls stay visible.
	*   "off"     no fullscreen at all (the iframe loses its permission, no button of ours).
	*/
	var FULLSCREEN_MODES = Object.freeze({
		NATIVE: "native",
		HOST: "host",
		OFF: "off"
	});
	var VALID = new Set(Object.values(FULLSCREEN_MODES));
	/**
	* @param value     "native" | "host" | "off", or a boolean (true = "native", false = "off"); "false" / "0" / "none" = "off".
	* @param fallback  returned when `value` is undefined / null / "".
	* @throws {TypeError} on any other value.
	*/
	function toFullscreenMode(value, fallback = void 0) {
		if (value === void 0 || value === null || value === "") return fallback;
		if (value === true) return FULLSCREEN_MODES.NATIVE;
		if (value === false) return FULLSCREEN_MODES.OFF;
		const text = String(value).trim().toLowerCase();
		if (text === "true" || text === "1") return FULLSCREEN_MODES.NATIVE;
		if (text === "false" || text === "0" || text === "none") return FULLSCREEN_MODES.OFF;
		if (VALID.has(text)) return text;
		throw new TypeError(`Invalid fullscreen '${value}': expected "native", "host" or "off".`);
	}
	var splitAllow = (allow) => String(allow ?? "").split(";").map((s) => s.trim()).filter(Boolean);
	var isFullscreenToken = (token) => /^fullscreen(\s|$)/.test(token);
	/** The `allow` list of an iframe without its "fullscreen" entry. */
	function stripFullscreenFromAllow(allow) {
		return splitAllow(allow).filter((token) => !isFullscreenToken(token)).join("; ");
	}
	/**
	* Removes the fullscreen permission of an existing iframe (`allowfullscreen` and "fullscreen" in `allow`).
	* A new permission only applies at the next navigation of the iframe: the caller reloads it when this returns true.
	* @returns {boolean} true when something was removed.
	*/
	function restrictIframeFullscreen(iframe) {
		let changed = false;
		if (iframe.hasAttribute("allowfullscreen")) {
			iframe.removeAttribute("allowfullscreen");
			changed = true;
		}
		const allow = iframe.getAttribute("allow");
		if (allow !== null) {
			const stripped = stripFullscreenFromAllow(allow);
			if (stripped !== splitAllow(allow).join("; ")) {
				iframe.setAttribute("allow", stripped);
				changed = true;
			}
		}
		return changed;
	}
	var fullscreenElement = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
	/** false on iPhone Safari (only <video> elements can go fullscreen there) and where the page forbids it. */
	function canFullscreen(element) {
		return (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? false) && Boolean(element.requestFullscreen ?? element.webkitRequestFullscreen);
	}
	/** @returns {Promise<void>} rejects when the browser refuses (no user gesture...). */
	async function enterFullscreen(element) {
		await (element.requestFullscreen ?? element.webkitRequestFullscreen).call(element);
	}
	async function leaveFullscreen() {
		const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
		if (exit && fullscreenElement()) await exit.call(document);
	}
	// src/page/RegionHost.js
	/**
	* ROLE: look at a DOM scope and say what is in it. Nothing else.
	*
	* Stateless: it keeps nothing, never asks "was this already discovered?" (that is LinkPlayer's business,
	* through utils/ownership.js). Calling discover() twice returns the same things twice.
	* No click, no provider, no parsing of urls: only elements.
	*
	* This is the part to replace to change HOW things are found (another attribute, another convention):
	* any object with `discover(root, {defaultTarget})` returning the same shape works.
	*
	* Found:
	*   links    [data-link]            -> { element, url, target }      target: data-target, or null
	*   regions  [data-region="name"]   -> { name, element }
	*            #id of a wanted target (targets of the links + defaultTarget + `targets` given by the caller) -> { name: id, element }
	*   frames   <iframe>               -> element   (candidates to be adopted)
	*/
	var RegionHost = class {
		/** @param {string[]} [targets] names the caller already knows (definitions, regions asked by code): looked up by id too. */
		discover(root = document, { defaultTarget = null, targets = [] } = {}) {
			const links = this.links(root);
			const targetIds = new Set(links.map((l) => l.target).filter((target) => target !== null && target !== void 0 && target !== ""));
			if (defaultTarget) targetIds.add(defaultTarget);
			for (const name of targets) targetIds.add(name);
			return {
				links,
				regions: this.regions(root, targetIds),
				frames: this.frames(root)
			};
		}
		links(root) {
			const found = [];
			for (const element of root.querySelectorAll("[data-link]")) {
				const url = element.tagName === "A" ? element.href : element.dataset.url;
				if (url) found.push({
					element,
					url,
					target: element.dataset.target || null
				});
			}
			return found;
		}
		regions(root, targetIds = []) {
			const found = /* @__PURE__ */ new Map();
			for (const element of root.querySelectorAll("[data-region]")) {
				const name = element.dataset.region.trim();
				if (name && !found.has(name)) found.set(name, element);
			}
			for (const id of targetIds) {
				if (found.has(id)) continue;
				const element = root.querySelector(`#${cssEscape(id)}`);
				if (element && !element.dataset.region?.trim()) found.set(id, element);
			}
			return [...found].map(([name, element]) => ({
				name,
				element
			}));
		}
		frames(root) {
			return [...root.querySelectorAll("iframe")];
		}
	};
	function cssEscape(id) {
		return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/([ !"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, "\\$1");
	}
	// src/core/RegionCatalog.js
	/**
	* ROLE: name -> Region, and which element each region lives in.
	*
	* A region exists as soon as somebody talks about it (`get(name)`), with or without its element:
	* "two times" life. What is requested before the element exists is simply the state of the region
	* (its journal); the region shows its CURRENT state when `bind()` gives it the element.
	* So the catalog has no queue of pending operations.
	*
	* bind() is idempotent: binding the same element to the same region again does nothing.
	*/
	var RegionCatalog = class {
		#create;
		#regions = /* @__PURE__ */ new Map();
		#names = /* @__PURE__ */ new WeakMap();
		/** @param {(name: string) => Region} create */
		constructor({ create }) {
			this.#create = create;
		}
		get regions() {
			return Object.freeze([...this.#regions.values()]);
		}
		has(name) {
			return this.#regions.has(name);
		}
		get(name) {
			let region = this.#regions.get(name);
			if (!region) {
				region = this.#create(name);
				this.#regions.set(name, region);
			}
			return region;
		}
		nameOf(element) {
			return this.#names.get(element) ?? null;
		}
		/** @returns {Region} */
		bind(name, element) {
			const known = this.#names.get(element);
			if (known && known !== name) throw new Error(`Element <${element.localName}${element.id ? `#${element.id}` : ""}> is already the region '${known}', it cannot also be '${name}'`);
			const region = this.get(name);
			if (region.element !== element) {
				const previous = region.element;
				if (previous) this.#names.delete(previous);
				this.#names.set(element, name);
				try {
					region.attach(element);
				} catch (error) {
					this.#names.delete(element);
					throw error;
				}
			}
			return region;
		}
		/** A region whose element left the page keeps its state, it only loses its view (until a new element is bound). */
		refresh() {
			for (const region of this.#regions.values()) if (region.element && !region.element.isConnected) {
				this.#names.delete(region.element);
				region.detach();
			}
		}
		dispose() {
			this.#regions.forEach((region) => region.dispose());
			this.#regions.clear();
			this.#names = /* @__PURE__ */ new WeakMap();
		}
	};
	// src/page/CommandBinder.js
	/**
	* ROLE: turn a trigger element (a `data-link`) into a command: click -> region.activate(key).
	* It knows nothing about providers or infos: it is given (element, region, key).
	* It remembers the triggers of each region (ActiveLinkBehavior reads them).
	*/
	var CommandBinder = class {
		#bindings = /* @__PURE__ */ new Map();
		/** @returns {boolean} false when the element is already a command (of this binder or of another owner). */
		bind(element, region, key, { autoplay = false, index, params } = {}) {
			if (this.#bindings.has(element) || !claim(element, this)) return false;
			const onClick = (event) => {
				event.preventDefault();
				region.activate(key, {
					autoplay,
					index,
					params
				});
			};
			element.addEventListener("click", onClick);
			this.#bindings.set(element, {
				region,
				key,
				off: () => {
					element.removeEventListener("click", onClick);
					release(element, this);
				}
			});
			return true;
		}
		/** @returns {Map<string, Set<HTMLElement>>} key -> trigger elements of the region */
		triggers(region) {
			const byKey = /* @__PURE__ */ new Map();
			for (const [element, binding] of this.#bindings) {
				if (binding.region !== region) continue;
				if (!byKey.has(binding.key)) byKey.set(binding.key, /* @__PURE__ */ new Set());
				byKey.get(binding.key).add(element);
			}
			return byKey;
		}
		unbind(element) {
			this.#bindings.get(element)?.off();
			this.#bindings.delete(element);
		}
		dispose() {
			for (const element of [...this.#bindings.keys()]) this.unbind(element);
		}
	};
	// src/core/NavigationJournal.js
	/**
	* History of a region: stores navigation STATE ({info, index}), never views.
	* Going back / forward only moves the cursor; it never adds an entry.
	*/
	var NavigationJournal = class {
		#entries = [];
		#cursor = -1;
		get current() {
			return this.#entries[this.#cursor] ?? null;
		}
		get canGoBack() {
			return this.#cursor > 0;
		}
		get canGoForward() {
			return this.#cursor < this.#entries.length - 1;
		}
		get entries() {
			return Object.freeze([...this.#entries]);
		}
		push(entry) {
			this.#entries.length = this.#cursor + 1;
			this.#entries.push({ ...entry });
			this.#cursor++;
		}
		/** Replaces the current entry (history.replaceState): nothing is added, the forward history is kept. */
		replace(entry) {
			if (this.#cursor < 0) return this.push(entry);
			this.#entries[this.#cursor] = { ...entry };
		}
		/** E.g. the playlist item changed while the entry is the current one. */
		updateCurrent(patch) {
			const current = this.current;
			if (current) Object.assign(current, patch);
		}
		back() {
			return this.canGoBack ? this.#entries[--this.#cursor] : null;
		}
		forward() {
			return this.canGoForward ? this.#entries[++this.#cursor] : null;
		}
	};
	// src/utils/items.js
	/** Number of items of a list / playlist: null when unknown, 0 for a single video (it has no items). */
	function itemCountOf(info) {
		if (!info?.isPlaylist) return 0;
		return info.videoIds?.length ?? (info.videos.length || null);
	}
	/** A position is a whole number >= 0; anything else (undefined, null, -1...) is the first item. */
	var toIndex = (value) => Number.isInteger(value) && value >= 0 ? value : 0;
	// src/core/Region.js
	/** Navigation params are a SNAPSHOT: later changes of the caller's object do not leak into the history. */
	var freezeParams = (params) => params ? Object.freeze({ ...params }) : NO_PARAMS;
	/** A navigation requested before the element exists keeps its autoplay only if the element comes soon. */
	var DEFERRED_AUTOPLAY_MS = 2e3;
	var SILENT_REASONS = /* @__PURE__ */ new Set(["meta", "immediate"]);
	var NO_PARAMS = Object.freeze({});
	var NO_SOUND = Object.freeze({
		muted: null,
		volume: null
	});
	var NO_CLOCK = Object.freeze({
		time: null,
		duration: null
	});
	var END_BEHAVIORS = Object.freeze([
		"items",
		"infos",
		"off"
	]);
	var END_CHECK_MS = 600;
	/**
	* ROLE: a named place of the page that shows ONE info at a time (single active region).
	* It owns: the infos (by key), the journal, the active view, the hooks and the behaviors.
	* It does NOT touch the DOM (the adapter does), does not know providers (the view factory does), and does not
	* fetch metadata, draw the panel or save anything (behaviors do, through afterNavigate).
	*
	* "Two times" life: a region exists without its element. navigate() then only moves the journal; when attach()
	* gives the element, the region shows its CURRENT state (the last navigation, not all of them).
	*
	* afterNavigate(hook) is the extension point. A hook receives a context (frozen):
	*   { region, info, index, item, params, reason, view }
	*   reason: "navigate" | "replace" | "back" | "forward" | "restore" | "adopt" | "attach" | "detach"
	*           | "item" (the item changed) | "meta" (metadata arrived) | "immediate"
	*   view: the active MediaView, null when the region has no element / nothing shown.
	*   and as 2nd argument, the context the previous call received (`from`), or null.
	*
	* Events: "change" (context, not for meta / immediate), "state" { state, index }, "error" { error }
	*/
	var Region = class {
		#name;
		#adapter;
		#views;
		#currentBehavior;
		#boundary;
		#infos = /* @__PURE__ */ new Map();
		#journal = new NavigationJournal();
		#events = new Emitter();
		#hooks = /* @__PURE__ */ new Set();
		#behaviors = [];
		#element = null;
		#view = null;
		#viewInfo = null;
		#unsubscribe = null;
		#observed = 0;
		#playerState = null;
		#deferred = null;
		#from = null;
		#sound = NO_SOUND;
		#fullscreen;
		#controls;
		#related;
		#panel;
		#endBehavior;
		#endTimer = null;
		#clock = NO_CLOCK;
		/**
		* @param {object} options
		* @param {ContentAdapter} options.adapter  How views are laid out in the element.
		* @param {ViewFactory} options.views       Info -> view.
		* @param {"toggle"|"skip"|"playPause"} [options.currentBehavior] What activate() does on the info already shown.
		* @param {"stop"|"loop"} [options.boundaryBehavior] What nextInfo() / previousInfo() do at the ends (loop needs 2 infos).
		* @param {boolean} panel show or hide the panel.
		*/
		constructor({ name, adapter, views, currentBehavior = "toggle", boundaryBehavior = "stop", endBehavior = "items", fullscreen = "native", controls = true, related = true, panel = true }) {
			if (currentBehavior !== "toggle" && currentBehavior !== "skip" && currentBehavior !== "playPause") throw new TypeError(`Invalid currentBehavior '${currentBehavior}': expected "toggle" or "skip" or "playPause".`);
			if (boundaryBehavior !== "stop" && boundaryBehavior !== "loop") throw new TypeError(`Invalid boundaryBehavior '${boundaryBehavior}': expected "stop" or "loop".`);
			if (endBehavior !== "items" && endBehavior !== "infos" && endBehavior !== "off") throw new TypeError(`Invalid endBehavior '${endBehavior}': expected "items", "infos" or "off".`);
			this.#name = name;
			this.#adapter = adapter;
			this.#views = views;
			this.#currentBehavior = currentBehavior;
			this.#boundary = boundaryBehavior;
			this.#endBehavior = endBehavior;
			this.#fullscreen = toFullscreenMode(fullscreen, "native");
			this.#controls = controls !== false;
			this.#related = related !== false;
			this.#panel = panel !== false;
		}
		get name() {
			return this.#name;
		}
		get element() {
			return this.#element;
		}
		get view() {
			return this.#view;
		}
		get infos() {
			return Object.freeze([...this.#infos.values()]);
		}
		get current() {
			return this.#journal.current?.info ?? null;
		}
		get currentIndex() {
			const entry = this.#journal.current;
			return entry?.info.isPlaylist ? entry.index : 0;
		}
		get currentParams() {
			return this.#journal.current?.params ?? NO_PARAMS;
		}
		get itemCount() {
			return itemCountOf(this.current);
		}
		get playerState() {
			return this.#playerState;
		}
		get isVisible() {
			return this.#adapter.visible;
		}
		get canMute() {
			return this.#view?.canMute ?? false;
		}
		get muted() {
			return this.#sound.muted;
		}
		get volume() {
			return this.#sound.volume;
		}
		/**
		* "native" | "host" | "off" for the current view.
		* - generated iframe: data-fullscreen of the region element, else the `fullscreen` option.
		* - adopted iframe:   data-fullscreen of the region element, else "native" (the iframe is left untouched).
		*/
		get fullscreenMode() {
			return this.#modeFor(this.#view ? !this.#view.owned : false);
		}
		/** The data-controls of the region element wins over the option. */
		get controlsEnabled() {
			const v = this.#element?.dataset?.controls;
			return v === void 0 || v === "" ? this.#controls : toBoolean(v) || v === "";
		}
		/** The data-related of the region element wins over the option. */
		get relatedEnabled() {
			const v = this.#element?.dataset?.related;
			return v === void 0 || v === "" ? this.#related : toBoolean(v);
		}
		/** The data-panel of the region element wins over the option. */
		get panelEnabled() {
			const v = this.#element?.dataset?.panel;
			return v === void 0 ? this.#panel : toBoolean(v);
		}
		get endBehavior() {
			const v = this.#element?.dataset?.endBehavior;
			return END_BEHAVIORS.includes(v) ? v : this.#endBehavior;
		}
		get time() {
			return this.#clock.time;
		}
		get duration() {
			return this.#clock.duration;
		}
		get canGoBack() {
			return this.#journal.canGoBack;
		}
		get canGoForward() {
			return this.#journal.canGoForward;
		}
		get canGoPreviousInfo() {
			return this.#infoIndex() > 0 || this.#canLoop();
		}
		get canGoNextInfo() {
			const i = this.#infoIndex();
			return (i >= 0 ? i < this.#infos.size - 1 : this.#infos.size > 0) || this.#canLoop();
		}
		get canGoPreviousItem() {
			return this.current?.isPlaylist === true && this.currentIndex > 0;
		}
		get canGoNextItem() {
			const count = this.itemCount;
			return this.current?.isPlaylist === true && (count === null || this.currentIndex < count - 1);
		}
		has(key) {
			return this.#infos.has(key);
		}
		get(key) {
			return this.#infos.get(key);
		}
		isCurrent(key) {
			const info = this.#infos.get(key);
			return Boolean(info) && this.current === info;
		}
		/** The current state as a hook context, or null when nothing was navigated to yet. */
		context(reason = "immediate") {
			const entry = this.#journal.current;
			if (!entry) return null;
			const { info, params } = entry;
			const index = info.isPlaylist ? entry.index : 0;
			const item = info.isPlaylist ? info.videos[index] ?? null : info;
			const view = this.#viewInfo === info ? this.#view : null;
			return Object.freeze({
				region: this,
				info,
				index,
				item,
				params: params ?? NO_PARAMS,
				reason,
				view
			});
		}
		on(type, handler) {
			return this.#events.on(type, handler);
		}
		off(type, handler) {
			this.#events.off(type, handler);
		}
		/**
		* `hook(context, from)` is called after each navigation (once the view follows it).
		* @param {{immediate?: boolean}} [options] immediate: also called now, for the current state.
		* @returns {() => void} unsubscribe
		*/
		afterNavigate(hook, { immediate = false } = {}) {
			this.#hooks.add(hook);
			if (immediate) {
				const ctx = this.context("immediate");
				if (ctx) this.#callHook(hook, ctx, this.#from);
			}
			return () => this.#hooks.delete(hook);
		}
		/** A behavior is `{ attach(region), dispose?(region) }`: it lives as long as the region and only uses the public API. */
		use(behavior) {
			this.#behaviors.push(behavior);
			behavior.attach(this);
			return this;
		}
		/** Something outside changed what the hooks show (metadata arrived, a trigger was added...). */
		notify(reason = "immediate") {
			this.#changed(reason);
		}
		report(error, context = {}) {
			if (!this.#events.emit("error", {
				region: this,
				error,
				...context
			})) console.warn(`[Region ${this.#name}]`, error);
		}
		/** A key is unique: the first info added wins. @returns the info the region holds for this key. */
		add(info) {
			if (!this.#infos.has(info.key)) this.#infos.set(info.key, info);
			return this.#infos.get(info.key);
		}
		/** The element is there (again): the region shows its current state in it. */
		attach(element) {
			if (this.#element === element) return;
			if (this.#element) this.detach();
			this.#element = element;
			this.#adapter.attach(element);
			if (!this.#journal.current) return;
			const deferred = this.#deferred;
			this.#deferred = null;
			const autoplay = deferred !== null && Date.now() - deferred.at <= DEFERRED_AUTOPLAY_MS;
			this.#reconcile(autoplay);
			this.#changed("attach");
		}
		/** The element left: the view goes, the state stays. */
		detach() {
			if (!this.#element) return;
			this.#dropView();
			this.#adapter.detach();
			this.#element = null;
			this.#changed("detach");
		}
		/** Takes over an iframe already in the element (its parent): the region shows it as the current info. */
		adopt(iframe, info, { index = 0, params } = {}) {
			if (!this.#element || iframe.parentElement !== this.#element) throw new Error(`Region '${this.#name}': an adopted iframe must be a child of the region element`);
			const held = this.add(info);
			const view = this.#views.adopt(iframe, held, this.#viewOptions(true));
			view.attachInfo(held);
			this.#dropView();
			this.#journal.push({
				info: held,
				index: toIndex(index),
				params: freezeParams(params)
			});
			this.#view = view;
			this.#viewInfo = held;
			this.#observed = toIndex(index);
			this.#unsubscribe = view.subscribe((event) => this.#onViewEvent(view, event));
			this.#adapter.adopt(view);
			claim(iframe, this);
			iframe.setAttribute("data-lp-adopted", "");
			this.#changed("adopt");
		}
		/** Always moves the state, even toward the current info (what a click on the current one does is activate()). */
		navigate(key, { index, params, autoplay = false } = {}, reason = "navigate") {
			const info = this.#need(key);
			this.#journal.push({
				info,
				index: toIndex(index),
				params: freezeParams(params)
			});
			this.#commit(reason, autoplay);
		}
		/** Like navigate(), the current entry is replaced (nothing is added to the history). */
		replace(key, { index, params, autoplay = false } = {}) {
			const info = this.#need(key);
			this.#journal.replace({
				info,
				index: toIndex(index),
				params: freezeParams(params)
			});
			this.#commit("replace", autoplay);
		}
		/**
		* Restores a saved state: never plays. @returns {boolean} false when the key is unknown (it may have disappeared).
		*/
		restore(key, { index, params } = {}) {
			const info = this.#infos.get(key);
			if (!info) return false;
			const i = toIndex(index);
			if (this.isCurrent(key)) {
				if (!info.isPlaylist || i === this.currentIndex) return true;
				this.#journal.updateCurrent({ index: i });
			} else this.#journal.push({
				info,
				index: i,
				params: freezeParams(params)
			});
			this.#commit("restore", false);
			return true;
		}
		/** The entry point of a control (a link): applies the currentBehavior when the info is already the shown one. */
		activate(key, options = {}) {
			if (this.isCurrent(key) && this.#view) {
				if (this.#currentBehavior === "skip") return false;
				if (this.#currentBehavior === "playPause") {
					this.togglePlay();
					return true;
				}
				if (this.#currentBehavior === "toggle") {
					if (this.isVisible) this.hide();
					else {
						this.show();
						if (options.autoplay) this.play();
					}
					return true;
				}
			}
			this.navigate(key, options);
			return true;
		}
		back() {
			return this.#journal.back() ? (this.#commit("back", false), true) : false;
		}
		forward() {
			return this.#journal.forward() ? (this.#commit("forward", false), true) : false;
		}
		nextInfo(options) {
			return this.#step(1, options);
		}
		previousInfo(options) {
			return this.#step(-1, options);
		}
		nextItem() {
			if (!this.#view || !this.canGoNextItem) return false;
			this.#view.next();
			return true;
		}
		previousItem() {
			if (!this.#view || !this.canGoPreviousItem) return false;
			this.#view.previous();
			return true;
		}
		/** Another item of the current list (asked by the caller or by the panel). */
		selectItem(index, { autoplay = true } = {}) {
			if (!this.current?.isPlaylist) return false;
			this.#journal.updateCurrent({ index: toIndex(index) });
			this.#commit("item", autoplay);
			return true;
		}
		/** Plays when not playing, pauses when playing. @returns {boolean} false when there is no view to drive. */
		togglePlay() {
			if (!this.#view) return false;
			this.#playerState === "playing" ? this.pause() : this.play();
			return true;
		}
		play() {
			if (!this.#view) return;
			this.#view.play();
			this.#assumeState("playing");
		}
		pause() {
			if (!this.#view) return;
			this.#view.pause();
			this.#assumeState("paused");
		}
		seekTo(seconds, { play = true } = {}) {
			if (!this.#view) return;
			this.#view.seekTo(seconds, { play });
			if (play) this.#assumeState("playing");
		}
		show() {
			this.#adapter.setVisible(true);
		}
		hide() {
			if (!this.#element) return;
			this.pause();
			this.#adapter.setVisible(false);
		}
		toggle() {
			this.isVisible ? this.hide() : this.show();
		}
		mute() {
			this.#view?.mute();
		}
		unmute() {
			this.#view?.unmute();
		}
		toggleMute() {
			this.muted ? this.unmute() : this.mute();
		}
		setVolume(volume) {
			this.#view?.setVolume(Math.min(1, Math.max(0, Number(volume) || 0)));
		}
		command(name, args = null) {
			return this.#view?.command(name, args) ?? false;
		}
		dispose() {
			clearTimeout(this.#endTimer);
			this.detach();
			for (const behavior of this.#behaviors) behavior.dispose?.(this);
			this.#behaviors.length = 0;
			this.#hooks.clear();
			this.#events.clear();
		}
		#viewOptions(adopted = false) {
			return {
				fullscreen: this.#modeFor(adopted) === FULLSCREEN_MODES.NATIVE,
				controls: this.controlsEnabled,
				related: this.relatedEnabled,
				autoAdvance: this.endBehavior !== "off"
			};
		}
		#modeFor(adopted) {
			try {
				const explicit = toFullscreenMode(this.#element?.dataset?.fullscreen, void 0);
				if (explicit) return explicit;
			} catch {}
			return adopted ? FULLSCREEN_MODES.NATIVE : this.#fullscreen;
		}
		#need(key) {
			const info = this.#infos.get(key);
			if (!info) throw new Error(`No info found for key '${key}' in region '${this.#name}'`);
			return info;
		}
		#infoIndex() {
			return this.infos.indexOf(this.current);
		}
		#canLoop() {
			return this.#boundary === "loop" && this.#infos.size > 1;
		}
		#step(delta, options = {}) {
			const infos = this.infos;
			let target = infos[this.#infoIndex() + delta];
			if (!target && this.#canLoop()) target = infos.at(delta > 0 ? 0 : -1);
			if (!target) return false;
			this.navigate(target.key, {
				autoplay: true,
				...options
			});
			return true;
		}
		#commit(reason, autoplay) {
			if (this.#element) this.#reconcile(autoplay);
			else this.#deferred = autoplay ? { at: Date.now() } : null;
			this.#changed(reason);
		}
		/** Makes the view follow the journal: another info = a new view, same info = one command. */
		#reconcile(autoplay) {
			const entry = this.#journal.current;
			if (!entry || !this.#element) return;
			const { info } = entry;
			const index = info.isPlaylist ? entry.index : 0;
			try {
				if (this.#view && this.#viewInfo === info) this.#select(info, index, autoplay);
				else this.#render(info, index, autoplay);
				this.#adapter.setVisible(true);
			} catch (error) {
				this.report(error, { info });
			}
		}
		#select(info, index, autoplay) {
			if (info.isPlaylist && index !== this.#observed) {
				this.#observed = index;
				this.#view.selectItem(info, index, { autoplay });
			} else if (autoplay) this.#view.play();
		}
		#render(info, index, autoplay) {
			const view = this.#views.create(info, this.#viewOptions());
			const previous = {
				view: this.#view,
				info: this.#viewInfo,
				off: this.#unsubscribe
			};
			this.#view = view;
			this.#viewInfo = info;
			this.#observed = index;
			this.#playerState = null;
			this.#sound = NO_SOUND;
			this.#clock = NO_CLOCK;
			this.#unsubscribe = view.subscribe((event) => this.#onViewEvent(view, event));
			try {
				view.load(info, {
					autoplay,
					index
				});
				if (!view.root) throw new RangeError(`Nothing to show at index ${index} for '${info.key}'`);
				this.#adapter.place(view);
			} catch (error) {
				this.#unsubscribe();
				view.dispose();
				this.#view = previous.view;
				this.#viewInfo = previous.info;
				this.#unsubscribe = previous.off;
				throw error;
			}
			claim(view.root, this);
			this.#retire(previous.view, previous.off);
		}
		/** Detaches and disposes a view that is no longer the active one (the adapter already replaced its root). */
		#retire(view, off) {
			if (!view) return;
			try {
				off?.();
				if (view.root) release(view.root, this);
				if (view.root && !view.owned) view.root.removeAttribute("data-lp-adopted");
				view.dispose();
			} catch (error) {
				console.warn(`[Region ${this.#name}] a view failed to dispose`, error);
			}
		}
		/** No view anymore: its root is removed (when we created it). The fields are cleared FIRST. */
		#dropView() {
			clearTimeout(this.#endTimer);
			const view = this.#view;
			const unsubscribe = this.#unsubscribe;
			this.#view = null;
			this.#viewInfo = null;
			this.#unsubscribe = null;
			this.#playerState = null;
			this.#sound = NO_SOUND;
			this.#clock = NO_CLOCK;
			this.#adapter.clear();
			this.#retire(view, unsubscribe);
		}
		/** What a view says about its item is OBSERVED, what the caller asks is REQUESTED; only here an announced item is believed. */
		#onViewEvent(view, event) {
			if (view !== this.#view) return;
			if (event.type === "itemChange") {
				const count = itemCountOf(this.#viewInfo);
				const i = event.index;
				if (!Number.isInteger(i) || i < 0 || count !== null && i >= count) return;
				if (i === this.#observed) return;
				this.#observed = i;
				this.#journal.updateCurrent({ index: i });
				this.#changed("item");
			} else if (event.type === "state") {
				this.#playerState = event.state;
				this.#events.emit("state", {
					region: this,
					state: event.state,
					index: event.index ?? this.currentIndex
				});
				if (event.state === "ended") this.#onEnded(event.index ?? this.#observed);
			} else if (event.type === "sound") {
				this.#sound = {
					muted: event.muted ?? this.#sound.muted,
					volume: event.volume ?? this.#sound.volume
				};
				this.#events.emit("sound", {
					region: this,
					...this.#sound
				});
			} else if (event.type === "time") {
				this.#clock = {
					time: event.time,
					duration: event.duration ?? this.#clock.duration
				};
				this.#events.emit("time", {
					region: this,
					...this.#clock
				});
			} else if (event.type === "error") this.report(event.error);
		}
		#onEnded(at) {
			if (this.endBehavior !== "infos") return;
			clearTimeout(this.#endTimer);
			const info = this.current;
			if (!info) return;
			if (!info.isPlaylist) return void this.nextInfo();
			const count = this.itemCount;
			if (count !== null) {
				if (at >= count - 1) this.nextInfo();
				return;
			}
			this.#endTimer = setTimeout(() => {
				if (this.current === info && this.#observed === at) this.nextInfo();
			}, END_CHECK_MS);
		}
		#assumeState(state) {
			if (this.#playerState === state) return;
			this.#playerState = state;
			this.#events.emit("state", {
				region: this,
				state,
				index: this.currentIndex
			});
		}
		#changed(reason) {
			const ctx = this.context(reason);
			if (!ctx) return;
			this.#runHooks(ctx);
			if (!SILENT_REASONS.has(reason)) this.#events.emit("change", ctx);
		}
		#runHooks(ctx) {
			const from = this.#from;
			this.#from = ctx;
			for (const hook of [...this.#hooks]) this.#callHook(hook, ctx, from);
		}
		/** A failing hook must not stop the others (nor the navigation). */
		#callHook(hook, ctx, from) {
			try {
				hook(ctx, from);
			} catch (error) {
				this.report(error, { hook });
			}
		}
	};
	// src/views/ViewFactory.js
	/**
	* ROLE: Info -> view. It picks the provider of the info and asks it for a view (a new iframe),
	* or for a view that adopts an iframe already in the page.
	*/
	var ViewFactory = class {
		#registry;
		constructor(registry) {
			this.#registry = registry;
		}
		create(info, { fullscreen = true, controls = true, related = true, autoAdvance = true } = {}) {
			return this.#registry.get(info.provider).createView({
				fullscreen,
				controls,
				related,
				autoAdvance
			});
		}
		adopt(iframe, info, { fullscreen = true, controls = true, related = true, autoAdvance = true } = {}) {
			return this.#registry.get(info.provider).createView({
				iframe,
				fullscreen,
				controls,
				related,
				autoAdvance
			});
		}
	};
	// src/utils/ValueChecks.js
	var ValueChecks = class {
		static requireNotNull(value, name = "value") {
			if (value === null || value === void 0) throw new Error(`${name} must not be null or undefined`);
		}
		static requireNotNullOrEmpty(value, name = "value") {
			this.requireNotNull(value, name);
			if (typeof value === "string" && value.trim().length === 0) throw new Error(`${name} must not be empty`);
			if (Array.isArray(value) && value.length === 0) throw new Error(`${name} must not be empty`);
			if ((value instanceof Map || value instanceof Set) && value.size === 0) throw new Error(`${name} must not be empty`);
			if (typeof value === "object" && !Array.isArray(value) && !(value instanceof Map) && !(value instanceof Set) && Object.keys(value).length === 0) throw new Error(`${name} must not be empty`);
		}
	};
	// src/models/VideoInfo.js
	var VideoInfo = class {
		#key;
		#provider;
		#target;
		#videoId;
		#autoplay;
		#startSeconds;
		#title;
		#description;
		#channel;
		#channelUrl;
		#thumbnail;
		#duration;
		#showOnInit;
		#extra;
		#format;
		#mute;
		#source;
		constructor({ provider, target, videoId, autoplay, startSeconds, title, description, channel, channelUrl, thumbnail, duration, showOnInit, key, extra, format, mute, source }) {
			ValueChecks.requireNotNullOrEmpty(provider, "provider");
			ValueChecks.requireNotNullOrEmpty(target, "target");
			ValueChecks.requireNotNullOrEmpty(videoId, "videoId");
			this.#provider = provider;
			this.#target = target;
			this.#videoId = videoId;
			this.#autoplay = autoplay;
			this.#startSeconds = startSeconds;
			this.#title = title;
			this.#description = description;
			this.#channel = channel;
			this.#channelUrl = channelUrl;
			this.#thumbnail = thumbnail;
			this.#duration = duration;
			this.#showOnInit = showOnInit;
			this.#extra = extra;
			this.#format = toFormat(format) ?? FORMATS.LANDSCAPE;
			this.#mute = toBoolean(mute);
			this.#source = source;
			this.#key = key ?? `${this.#provider}:${this.#videoId}`;
		}
		get key() {
			return this.#key;
		}
		get isPlaylist() {
			return false;
		}
		get provider() {
			return this.#provider;
		}
		get target() {
			return this.#target;
		}
		get title() {
			return this.#title;
		}
		get description() {
			return this.#description;
		}
		get channel() {
			return this.#channel;
		}
		get channelUrl() {
			return this.#channelUrl;
		}
		get thumbnail() {
			return this.#thumbnail;
		}
		get duration() {
			return this.#duration;
		}
		get videoId() {
			return this.#videoId;
		}
		get autoplay() {
			return this.#autoplay;
		}
		get startSeconds() {
			return this.#startSeconds;
		}
		get showOnInit() {
			return this.#showOnInit;
		}
		get extra() {
			return this.#extra;
		}
		get format() {
			return this.#format;
		}
		get mute() {
			return this.#mute;
		}
		get source() {
			return this.#source;
		}
		fillMissing({ title, description, channel, channelUrl, thumbnail, duration } = {}) {
			let changed = false;
			if (isEmpty(this.#title) && title) {
				this.#title = title;
				changed = true;
			}
			if (isEmpty(this.#description) && description) {
				this.#description = description;
				changed = true;
			}
			if (isEmpty(this.#channel) && channel) {
				this.#channel = channel;
				changed = true;
			}
			if (isEmpty(this.#channelUrl) && channelUrl) {
				this.#channelUrl = channelUrl;
				changed = true;
			}
			if (isEmpty(this.#thumbnail) && thumbnail) {
				this.#thumbnail = thumbnail;
				changed = true;
			}
			if (isEmpty(this.#duration) && duration) {
				this.#duration = duration;
				changed = true;
			}
			return changed;
		}
	};
	// src/models/PlaylistInfo.js
	var PlaylistInfo = class {
		#key;
		#provider;
		#target;
		#playlistId;
		#videoId;
		#showOnInit;
		#autoplay;
		#videos = [];
		#extra;
		#format;
		#mute;
		#source;
		constructor({ provider, target, playlistId, videoId, showOnInit, autoplay, key, extra, format, mute, source }) {
			ValueChecks.requireNotNullOrEmpty(provider, "provider");
			ValueChecks.requireNotNullOrEmpty(target, "target");
			ValueChecks.requireNotNullOrEmpty(playlistId, "playlistId");
			this.#provider = provider;
			this.#target = target;
			this.#playlistId = playlistId;
			this.#videoId = videoId;
			this.#showOnInit = showOnInit;
			this.#autoplay = autoplay;
			this.#extra = extra;
			this.#format = toFormat(format) ?? FORMATS.LANDSCAPE;
			this.#mute = toBoolean(mute);
			this.#source = source;
			this.#key = key ?? `${this.#provider}:playlist:${this.#playlistId}`;
		}
		get key() {
			return this.#key;
		}
		get isPlaylist() {
			return true;
		}
		get provider() {
			return this.#provider;
		}
		get target() {
			return this.#target;
		}
		get playlistId() {
			return this.#playlistId;
		}
		get videoId() {
			return this.#videoId;
		}
		get videos() {
			return Object.freeze([...this.#videos]);
		}
		get showOnInit() {
			return this.#showOnInit;
		}
		get autoplay() {
			return this.#autoplay;
		}
		get extra() {
			return this.#extra;
		}
		get format() {
			return this.#format;
		}
		get mute() {
			return this.#mute;
		}
		get source() {
			return this.#source;
		}
		addVideo(video) {
			this.#videos.push(video);
		}
		setVideos(videos) {
			this.#videos = [...videos];
		}
	};
	// src/meta/metaMerge.js
	var text = (declared, fallback) => isEmpty(declared) ? fallback ?? "" : declared;
	var fill = (declared, fallback) => isEmpty(declared) && !isEmpty(fallback) ? fallback : declared;
	function applyItems(info, items) {
		const current = info.videos;
		const videos = items.map((item, i) => {
			const id = [
				item.id,
				info.videoIds?.[i],
				current[i]?.videoId
			].find((v) => !isEmpty(v)) ?? (info.playlistId ? `${info.playlistId}#${i}` : null);
			if (isEmpty(id)) return null;
			const old = current[i]?.videoId === id ? current[i] : current.find((v) => v.videoId === id);
			return new VideoInfo({
				provider: info.provider,
				target: info.target,
				videoId: id,
				autoplay: old ? old.autoplay : toAutoplayMode(item.autoplay),
				startSeconds: fill(old?.startSeconds, item.startSeconds),
				title: text(old?.title, item.title),
				description: text(old?.description, item.description),
				channel: text(old?.channel, item.channel),
				channelUrl: text(old?.channelUrl, item.channelUrl),
				thumbnail: text(old?.thumbnail, item.thumbnail),
				duration: fill(old?.duration, item.duration),
				showOnInit: fill(old?.showOnInit, item.showOnInit),
				key: fill(old?.key, item.key),
				extra: fill(old?.extra, item.extra) ?? null,
				format: old ? old.format : toFormat(item.format) ?? info.format
			});
		}).filter(Boolean);
		info.setVideos(videos);
	}
	function applyDefinition(info, definition) {
		if (!definition) return false;
		if (!info.isPlaylist) return info.fillMissing(definition);
		const items = definition.videos;
		if (!items?.length) return false;
		applyItems(info, items);
		return true;
	}
	// src/meta/MetaService.js
	/**
	* ROLE: complete the metadata of an info (items of a playlist, title / channel of a video) with the provider's API.
	* It knows nothing about regions or the DOM. It mutates the info (metaMerge) and says whether something changed.
	*/
	var MetaService = class {
		#resolvers;
		#scope;
		#resolved = /* @__PURE__ */ new WeakSet();
		constructor({ youtube = null, scope = "playlists" }) {
			if (scope !== "playlists" && scope !== "all") throw new TypeError(`Invalid scope '${scope}' : expected "playlists" or "all".`);
			this.#resolvers = { youtube };
			this.#scope = scope;
		}
		/** First time for an info only (unless `force`). @returns {Promise<boolean>} true when the info changed. */
		async ensure(info, { force = false } = {}) {
			if (!force && this.#resolved.has(info)) return false;
			this.#resolved.add(info);
			return this.#enrich(info, force);
		}
		async #enrich(info, force) {
			const resolver = this.#resolvers[info.provider];
			if (!resolver) return false;
			if (info.provider === "youtube" && !info.isPlaylist && !force && this.#scope !== "all") return false;
			const items = await resolver.resolve(info, { force });
			if (!items?.length) return false;
			if (info.isPlaylist) {
				applyItems(info, items);
				return true;
			}
			return applyDefinition(info, items[0]);
		}
	};
	// src/views/adapters/ContentAdapter.js
	/**
	* ROLE (contract): how the views of a region are laid out in the region's element.
	*
	* It only deals with the ROOT of a view (`view.root`: for us, the iframe itself, no wrapper), and only with
	* the nodes it placed: it never empties the host element (the panel, or anything the page put there, stays).
	*
	* SingleActiveAdapter shows one view at a time. A "several views at once" adapter (a list of videos...)
	* would implement the same contract: Region does not assume a single view. It is NOT implemented, only possible.
	*/
	var ContentAdapter = class {
		get element() {
			throw new Error(`${this.constructor.name} must implement element.`);
		}
		get visible() {
			throw new Error(`${this.constructor.name} must implement visible.`);
		}
		attach(element) {
			throw new Error(`${this.constructor.name} must implement attach().`);
		}
		/** The element goes away: what the adapter placed is removed. */
		detach() {
			throw new Error(`${this.constructor.name} must implement detach().`);
		}
		/** Puts the view in the host (replacing the one it shows, at the same place). */
		place(view) {
			throw new Error(`${this.constructor.name} must implement place().`);
		}
		/** The view root is already in the host (adopted iframe): nothing is moved. */
		adopt(view) {
			throw new Error(`${this.constructor.name} must implement adopt().`);
		}
		/** Removes what it placed (an adopted root stays where the page put it). */
		clear() {
			throw new Error(`${this.constructor.name} must implement clear().`);
		}
		setVisible(visible) {
			throw new Error(`${this.constructor.name} must implement setVisible().`);
		}
	};
	// src/views/adapters/SingleActiveAdapter.js
	/** One view at a time. A new view takes the place of the previous one (same position in the host). */
	var SingleActiveAdapter = class extends ContentAdapter {
		#element = null;
		#view = null;
		get element() {
			return this.#element;
		}
		get visible() {
			return this.#element !== null && !this.#element.hidden;
		}
		attach(element) {
			if (this.#element === element) return;
			this.clear();
			this.#element = element;
		}
		detach() {
			this.clear();
			this.#element = null;
		}
		place(view) {
			if (!this.#element) throw new Error("SingleActiveAdapter: no element to place the view in");
			const root = view.root;
			const previous = this.#view?.root;
			if (previous && previous !== root && previous.parentNode === this.#element) previous.replaceWith(root);
			else if (root.parentNode !== this.#element) this.#element.prepend(root);
			this.#view = view;
		}
		adopt(view) {
			if (view.root.parentElement !== this.#element) throw new Error("SingleActiveAdapter: an adopted view must already be a child of the element");
			this.#view = view;
		}
		clear() {
			const view = this.#view;
			this.#view = null;
			if (view?.owned) view.root?.remove();
		}
		setVisible(visible) {
			if (this.#element) this.#element.hidden = !visible;
		}
	};
	// src/behaviors/FormatBehavior.js
	var FormatBehavior = class {
		#off = null;
		#el = null;
		attach(region) {
			this.#off = region.afterNavigate(({ info, item }) => {
				const el = region.element;
				if (el !== this.#el) {
					this.#el?.removeAttribute("data-lp-format");
					this.#el = el;
				}
				el?.setAttribute("data-lp-format", item?.format ?? info.format ?? FORMATS.LANDSCAPE);
			});
		}
		dispose() {
			this.#off?.();
			this.#el?.removeAttribute("data-lp-format");
			this.#el = null;
		}
	};
	// src/behaviors/MuteBehavior.js
	var MuteBehavior = class {
		#applied = /* @__PURE__ */ new WeakSet();
		#off = null;
		attach(region) {
			this.#off = region.afterNavigate(({ info, view, reason }) => {
				if (!view || !info.mute || reason === "detach" || this.#applied.has(view)) return;
				this.#applied.add(view);
				if (!view.canMute) return region.report(/* @__PURE__ */ new Error(`mute is not supported by '${info.provider}'`), { info });
				view.mute();
			});
		}
		dispose() {
			this.#off?.();
		}
	};
	// src/behaviors/PanelBehavior.js
	/**
	* ROLE: draw the playlist panel next to the active view, and keep it on the playing item.
	* Reads the region only through afterNavigate; clicking a row asks the region for that item.
	* One PanelRenderer per region (it is anchored to one host element).
	*/
	var PanelBehavior = class {
		#panel;
		#store;
		#off = null;
		#drawn = null;
		#widths = null;
		/** @param {PanelRenderer} panel  @param {{get,set,remove}} [store] */
		constructor({ panel, store = null }) {
			this.#panel = panel;
			this.#store = store;
		}
		attach(region) {
			if (this.#store) {
				const key = `panel:${region.name}`;
				this.#widths = {
					get: () => this.#store.get(key)?.width ?? null,
					set: (width) => this.#store.set(key, { width }),
					clear: () => this.#store.remove(key)
				};
			}
			this.#off = region.afterNavigate((ctx) => this.#sync(ctx));
		}
		dispose() {
			this.#off?.();
			this.#panel.destroy();
			this.#drawn = null;
		}
		#sync({ region, info, index, view, reason }) {
			if (region.panelEnabled === false || !view?.root || !info.isPlaylist || !info.videos?.length) return this.#clear();
			const root = view.root;
			if (this.#drawn?.info === info && this.#drawn.root === root) {
				if (reason !== "meta") return this.#panel.setCurrent(index);
				return this.#panel.render({
					host: region.element,
					iframe: root,
					info,
					current: index,
					widths: this.#widths,
					togglePosition: view.togglePosition ?? void 0,
					onSelectItem: (i) => region.selectItem(i)
				});
			}
			this.#panel.clear();
			this.#drawn = {
				info,
				root
			};
			this.#panel.render({
				host: region.element,
				iframe: root,
				info,
				current: index,
				widths: this.#widths,
				togglePosition: view.togglePosition ?? void 0,
				onSelectItem: (i) => region.selectItem(i)
			});
		}
		#clear() {
			if (!this.#drawn) return;
			this.#panel.clear();
			this.#drawn = null;
		}
	};
	// src/behaviors/MetaBehavior.js
	/**
	* ROLE: the first time an info is shown, ask the MetaService to complete it; when it changed something,
	* tell the region (reason "meta") so the other hooks (panel, tooltip...) draw again.
	*/
	var MetaBehavior = class {
		#meta;
		#off = null;
		/** @param {MetaService} meta */
		constructor({ meta }) {
			this.#meta = meta;
		}
		attach(region) {
			this.#off = region.afterNavigate(({ info, reason }) => {
				if (reason === "meta" || reason === "detach") return;
				this.#meta.ensure(info).then((changed) => changed && region.isCurrent(info.key) && region.notify("meta"), (error) => region.report(error, { info }));
			});
		}
		dispose() {
			this.#off?.();
		}
	};
	// src/behaviors/ActiveLinkBehavior.js
	/**
	* ROLE: mark the trigger(s) of the current info with a CSS class.
	* `whenPlaying`: the class is only there while the view plays (a "now playing" look instead of "selected").
	*/
	var ActiveLinkBehavior = class {
		#binder;
		#classes;
		#whenPlaying;
		#offs = [];
		#marked = /* @__PURE__ */ new Set();
		/** @param {CommandBinder} binder */
		constructor({ binder, activeClass = "active", whenPlaying = false }) {
			this.#binder = binder;
			this.#classes = String(Array.isArray(activeClass) ? activeClass.join(" ") : activeClass ?? "").split(/\s+/).filter(Boolean);
			this.#whenPlaying = whenPlaying;
		}
		attach(region) {
			if (!this.#classes.length) return;
			this.#offs.push(region.afterNavigate((ctx) => this.#apply(region, ctx)), region.on("state", () => this.#apply(region, region.context("state"))));
		}
		dispose() {
			this.#offs.forEach((off) => off());
			this.#offs.length = 0;
			this.#marked.forEach((el) => el.classList.remove(...this.#classes));
			this.#marked.clear();
		}
		#apply(region, ctx) {
			const active = ctx && (!this.#whenPlaying || region.playerState === "playing") ? ctx.info.key : null;
			for (const [key, elements] of this.#binder.triggers(region)) for (const el of elements) {
				const on = key === active;
				for (const c of this.#classes) el.classList.toggle(c, on);
				this.#marked[on ? "add" : "delete"](el);
			}
		}
	};
	// src/behaviors/PersistenceBehavior.js
	var NOT_SAVED = /* @__PURE__ */ new Set([
		"meta",
		"immediate",
		"detach",
		"adopt"
	]);
	/** ROLE: remember where each region was (info key + item) and restore it. */
	var PersistenceBehavior = class {
		#store;
		#enabled;
		#offs = /* @__PURE__ */ new Map();
		constructor({ store, enabled = true }) {
			this.#store = store;
			this.#enabled = enabled;
		}
		attach(region) {
			if (!this.#enabled) return;
			const offHook = region.afterNavigate(({ info, index, reason }) => {
				if (NOT_SAVED.has(reason) || !info) return;
				this.#store.set(this.#key(region), {
					key: info.key,
					index
				});
			});
			const offError = region.on("error", () => this.#store.remove(this.#key(region)));
			this.#offs.set(region, () => {
				offHook();
				offError();
			});
		}
		dispose(region) {
			this.#offs.get(region)?.();
			this.#offs.delete(region);
		}
		/** @returns {{key: string, index: number}|null} the saved index is sanitized (a bad one is the first item). */
		read(region) {
			if (!this.#enabled) return null;
			const saved = this.#store.get(this.#key(region));
			if (!saved?.key) return null;
			return {
				key: saved.key,
				index: Number.isInteger(saved.index) && saved.index >= 0 ? saved.index : 0
			};
		}
		/** @returns {boolean} true when the saved state was restored. */
		restore(region) {
			const saved = this.read(region);
			if (!saved) return false;
			let ok = false;
			try {
				ok = region.restore(saved.key, { index: saved.index });
			} catch {}
			if (!ok) this.#store.remove(this.#key(region));
			return ok;
		}
		#key(region) {
			return `state:${region.name}`;
		}
	};
	// src/behaviors/FullscreenBehavior.js
	var STYLE_ID = "lp-fullscreen-style";
	var CSS$1 = `
:where([data-lp-positioned]){position:relative}
:where([data-lp-fullscreen]){background:#000}
:where([data-lp-fullscreen] iframe){width:100%;height:100%;aspect-ratio:auto}
[data-lp-fullscreen=css]{position:fixed!important;inset:0;z-index:2147483647;margin:0}

/* ── Fullscreen button (same style as .lp-toggle) ── */
:where(.lp-fullscreen-button){position:absolute;z-index:calc(var(--lp-z,999) + 1);width:36px;height:36px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:var(--lp-toggle-bg,rgba(33,33,33,.85));color:var(--lp-toggle-color,#fff);font-size:18px;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s,right .2s}
:where(.lp-fullscreen-button[data-position=bottom-right]){bottom:12px}
:where(.lp-fullscreen-button[data-position=bottom-left]){left:12px;bottom:12px}
:where(.lp-fullscreen-button[data-position=top-right]){top:12px}
:where(.lp-fullscreen-button[data-position=top-left]){left:12px;top:12px}
:where(.lp-fullscreen-button[data-position=middle-right]){top:50%;margin-top:-18px}
:where(.lp-fullscreen-button[data-position=middle-left]){left:12px;top:50%;margin-top:-18px}
/* right side: beside the panel when it is open (--lp-panel-w is set by the panel; 0 when closed or without a panel) */
:where(.lp-fullscreen-button[data-position$=right]){right:calc(12px + min(var(--lp-panel-w,0px),70%))}

/* same display rule as .lp-toggle: hovering the region, keyboard focus, always visible on touch screens */
:where(:hover) > .lp-fullscreen-button,.lp-fullscreen-button:focus-visible,:where([data-lp-fullscreen]) > .lp-fullscreen-button:focus-visible{opacity:1}
@media(hover:none){:where(.lp-fullscreen-button){opacity:1}}

/* Protection against page styles (identical to the toggle) */
.lp-fullscreen-button.lp-fullscreen-button{padding:0;border:0;border-radius:50%;background:var(--lp-toggle-bg,rgba(33,33,33,.85));color:var(--lp-toggle-color,#fff);font:inherit;font-size:18px;line-height:1;box-shadow:none;transform:none;transition:opacity .15s,right .2s}
.lp-fullscreen-button.lp-fullscreen-button:focus-visible{outline:2px solid var(--lp-accent,#3ea6ff);outline-offset:2px}
`;
	var ICON_ENTER = "<svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" aria-hidden=\"true\"><path d=\"M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5\"/></svg>";
	var ICON_EXIT = "<svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" aria-hidden=\"true\"><path d=\"M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5\"/></svg>";
	/**
	* ROLE: in "host" mode (region.fullscreenMode), a button that puts the region ELEMENT in fullscreen, so what lives
	* next to the iframe (panel, toggle, controls) stays visible. In the other modes it does nothing.
	*
	* - The browser refuses element fullscreen (iPhone...): the element is made "fullscreen" in CSS (position: fixed).
	* - `data-lp-fullscreen` on the element: "native" or "css" while it is fullscreen (styles hook; the iframe fills it).
	* - The button is placed by `view.fullscreenPosition` (default "bottom-right", where the embeds have theirs).
	*/
	var FullscreenBehavior = class {
		#labels;
		#region = null;
		#host = null;
		#button = null;
		#offs = [];
		#restorePosition = null;
		#onKey = (event) => event.key === "Escape" && this.#exit();
		#onChange = () => this.#refresh();
		/** @param {{enter?: string, exit?: string}} [options.labels] Texts of the button (title and aria-label). */
		constructor({ labels = {} } = {}) {
			this.#labels = {
				enter: "Fullscreen",
				exit: "Exit fullscreen",
				...labels
			};
		}
		attach(region) {
			this.#region = region;
			this.#offs.push(region.afterNavigate((ctx) => this.#sync(ctx)));
			document.addEventListener("fullscreenchange", this.#onChange);
			document.addEventListener("webkitfullscreenchange", this.#onChange);
		}
		dispose() {
			this.#offs.forEach((off) => off());
			this.#offs.length = 0;
			document.removeEventListener("fullscreenchange", this.#onChange);
			document.removeEventListener("webkitfullscreenchange", this.#onChange);
			this.#remove();
		}
		#sync({ view, reason }) {
			const host = this.#region.element;
			const unsafeHost = view?.owned === false && (host === document.body || host === document.documentElement);
			if (!(host && view?.root && reason !== "detach" && this.#region.fullscreenMode === "host") || unsafeHost) return this.#remove();
			if (!(host && view?.root && reason !== "detach" && this.#region.fullscreenMode === "host")) return this.#remove();
			if (host !== this.#host) {
				this.#remove();
				this.#host = host;
			}
			this.#ensureButton(view);
		}
		#ensureButton(view) {
			injectStyles(STYLE_ID, CSS$1);
			const host = this.#host;
			if (!this.#button) {
				const button = document.createElement("button");
				button.type = "button";
				button.className = "lp-fullscreen-button";
				button.addEventListener("click", () => this.#toggle());
				this.#button = button;
				if (getComputedStyle(host).position === "static") {
					host.setAttribute("data-lp-positioned", "");
					this.#restorePosition = true;
				}
				host.append(button);
			}
			this.#button.dataset.position = view.fullscreenPosition ?? "bottom-right";
			this.#refresh();
		}
		#active() {
			const host = this.#host;
			return host !== null && (fullscreenElement() === host || host.getAttribute("data-lp-fullscreen") === "css");
		}
		#toggle() {
			if (!this.#host) return;
			if (this.#active()) return this.#exit();
			if (!canFullscreen(this.#host)) return this.#enterCss();
			enterFullscreen(this.#host).catch(() => this.#enterCss());
		}
		#enterCss() {
			this.#host?.setAttribute("data-lp-fullscreen", "css");
			document.addEventListener("keydown", this.#onKey);
			this.#refresh();
		}
		#exit() {
			const host = this.#host;
			if (!host) return;
			if (host.getAttribute("data-lp-fullscreen") === "css") {
				host.removeAttribute("data-lp-fullscreen");
				document.removeEventListener("keydown", this.#onKey);
				this.#refresh();
			} else if (fullscreenElement() === host) leaveFullscreen().catch(() => {});
		}
		/** Follows the real state (Escape, the browser UI...). */
		#refresh() {
			const host = this.#host;
			if (!host) return;
			if (fullscreenElement() === host) host.setAttribute("data-lp-fullscreen", "native");
			else if (host.getAttribute("data-lp-fullscreen") === "native") host.removeAttribute("data-lp-fullscreen");
			if (!this.#button) return;
			const active = this.#active();
			const label = active ? this.#labels.exit : this.#labels.enter;
			this.#button.innerHTML = active ? ICON_EXIT : ICON_ENTER;
			this.#button.title = label;
			this.#button.setAttribute("aria-label", label);
			this.#button.setAttribute("aria-pressed", String(active));
		}
		#remove() {
			const host = this.#host;
			if (host) {
				if (this.#active()) this.#exit();
				host.removeAttribute("data-lp-fullscreen");
				if (this.#restorePosition) host.removeAttribute("data-lp-positioned");
			}
			document.removeEventListener("keydown", this.#onKey);
			this.#button?.remove();
			this.#button = null;
			this.#restorePosition = null;
			this.#host = null;
		}
	};
	// src/providers/ProviderRegistry.js
	var ProviderRegistry = class {
		#providers = /* @__PURE__ */ new Map();
		constructor(providers = []) {
			for (const p of providers) this.register(p);
		}
		get providers() {
			return Object.freeze([...this.#providers.values()]);
		}
		register(provider) {
			if (!provider?.id || !Array.isArray(provider.hosts)) throw new TypeError("register(): a providers needs an id and a hosts array");
			this.#providers.set(provider.id.toLowerCase(), provider);
			return this;
		}
		get(id) {
			const provider = this.#providers.get(id.toLowerCase());
			if (!provider) throw new Error(`Unknown provider: "${id}"`);
			return provider;
		}
		has(id) {
			return this.#providers.has(id.toLowerCase());
		}
		resolve(urlString) {
			let hostname;
			try {
				hostname = new URL(urlString).hostname;
			} catch {
				throw new Error(`Invalid URL: '${urlString}'`);
			}
			for (const provider of this.#providers.values()) if (provider.hosts.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`))) return provider;
			throw new Error(`No provider handles '${hostname}'`);
		}
	};
	// src/providers/MediaProvider.js
	/**
	* ROLE: describe a provider (youtube, okru...): its id, its hosts, how to read an Info from a link / frame /
	* definition (parser), and how to make a view (a view factory). Nothing else: no DOM, no state.
	* Adding a provider = one descriptor + one MediaView subclass + a parser.
	*/
	var MediaProvider = class MediaProvider {
		id = null;
		hosts = [];
		constructor() {
			if (new.target === MediaProvider) throw new Error("MediaProvider is an abstract class.");
		}
		getInfoFromLink(link) {
			throw new Error(`${this.constructor.name} must implement getInfoFromLink().`);
		}
		getInfoFromFrame(frame) {
			throw new Error(`${this.constructor.name} must implement getInfoFromFrame().`);
		}
		getInfoFromDefinition(definition) {
			throw new Error(`${this.constructor.name} must implement getInfoFromDefinition().`);
		}
		createView({ iframe = null, fullscreen = true } = {}) {
			throw new Error(`${this.constructor.name} must implement createView().`);
		}
	};
	// src/providers/InfoParser.js
	var InfoParser = class {
		getUrl(element) {
			if (element.tagName === "A") return element.href;
			if (element.tagName === "IFRAME") return element.src;
			return element.dataset?.url;
		}
		parseJsonAttribute(value, name) {
			if (value === void 0) return void 0;
			let data;
			try {
				data = JSON.parse(value);
			} catch (error) {
				throw new Error(`Invalid JSON in ${name}: ${error.message}`);
			}
			if (!Array.isArray(data)) throw new Error(`${name} must be a JSON array`);
			return data;
		}
		readLinkData(element) {
			const data = element.dataset;
			return {
				autoplay: data.autoplay,
				start: data.start,
				title: data.title,
				description: data.description,
				channel: data.channel,
				channelUrl: data.channelUrl,
				thumbnail: data.thumbnail,
				duration: data.duration,
				videos: this.parseJsonAttribute(data.videos, "data-videos") ?? [],
				index: toNumber(data.index),
				target: data.target ?? (element.tagName === "IFRAME" ? element.parentElement?.id : void 0),
				showOnInit: toBoolean(data.showOnInit),
				key: data.key,
				extra: data.extra,
				format: data.format,
				mute: data.mute
			};
		}
		parseUrl(url) {
			throw new Error("parseUrl() must be implemented");
		}
		parseSrc(src) {
			throw new Error("parseSrc() must be implemented");
		}
		buildUrl(def) {
			throw new Error("buildUrl() must be implemented");
		}
		parseFromLink(link) {
			const url = this.getUrl(link);
			if (!url) throw new Error(`No URL found for element '${link}'`);
			return this.parseDefinition({
				url,
				...this.readLinkData(link)
			}, link);
		}
		parseFromFrame(frame) {
			throw new Error("parseFromFrame() must be implemented");
		}
		parseDefinition(def, element) {
			throw new Error("parseDefinition() must be implemented");
		}
		getValidUrl(url) {
			try {
				return new URL(String(url).trim());
			} catch {
				return null;
			}
		}
	};
	// src/models/UrlInfo.js
	var UrlInfo = class {
		#kind;
		#videoId;
		#videoIds;
		#playlistId;
		#startSeconds;
		#index;
		#labels;
		#format;
		#source;
		constructor({ kind, videoId, videoIds, playlistId, startSeconds, index, labels, format, source }) {
			this.#kind = kind;
			this.#videoId = videoId;
			this.#videoIds = videoIds;
			this.#playlistId = playlistId;
			this.#startSeconds = startSeconds;
			this.#index = index;
			this.#labels = labels;
			this.#format = format;
			this.#source = source;
		}
		get kind() {
			return this.#kind;
		}
		get videoId() {
			return this.#videoId;
		}
		get videoIds() {
			return this.#videoIds;
		}
		get playlistId() {
			return this.#playlistId;
		}
		get startSeconds() {
			return this.#startSeconds;
		}
		get index() {
			return this.#index;
		}
		get labels() {
			return this.#labels;
		}
		get format() {
			return this.#format;
		}
		get source() {
			return this.#source;
		}
	};
	var SrcInfo = class extends UrlInfo {
		#autoplay;
		#mute;
		constructor({ kind, videoId, videoIds, playlistId, startSeconds, index, labels, format, source, autoplay, mute }) {
			super({
				kind,
				videoId,
				videoIds,
				playlistId,
				startSeconds,
				index,
				labels,
				format,
				source
			});
			this.#autoplay = autoplay;
			this.#mute = mute;
		}
		get autoplay() {
			return this.#autoplay;
		}
		get mute() {
			return this.#mute;
		}
	};
	// src/models/VideoListInfo.js
	var VideoListInfo = class {
		#key;
		#provider;
		#target;
		#videoIds;
		#index;
		#showOnInit;
		#autoplay;
		#videos = [];
		#extra;
		#format;
		#mute;
		#source;
		constructor({ provider, target, videoIds, index, showOnInit, autoplay, key, extra, format, mute, source }) {
			ValueChecks.requireNotNullOrEmpty(provider, "provider");
			ValueChecks.requireNotNullOrEmpty(target, "target");
			ValueChecks.requireNotNullOrEmpty(videoIds, "videoIds");
			this.#provider = provider;
			this.#target = target;
			this.#index = index;
			this.#showOnInit = showOnInit;
			this.#autoplay = autoplay;
			this.#videoIds = [...videoIds];
			this.#extra = extra;
			this.#format = toFormat(format) ?? FORMATS.LANDSCAPE;
			this.#mute = toBoolean(mute);
			this.#source = source;
			this.#key = key ?? `${this.#provider}:list:${this.#videoIds.join(",")}`;
		}
		get key() {
			return this.#key;
		}
		get provider() {
			return this.#provider;
		}
		get target() {
			return this.#target;
		}
		get isPlaylist() {
			return true;
		}
		get videoIds() {
			return Object.freeze([...this.#videoIds]);
		}
		get index() {
			return this.#index;
		}
		get showOnInit() {
			return this.#showOnInit;
		}
		get autoplay() {
			return this.#autoplay;
		}
		get videos() {
			return Object.freeze([...this.#videos]);
		}
		get extra() {
			return this.#extra;
		}
		get format() {
			return this.#format;
		}
		get mute() {
			return this.#mute;
		}
		get source() {
			return this.#source;
		}
		addVideo(video) {
			this.#videos.push(video);
		}
		setVideos(videos) {
			this.#videos = [...videos];
		}
	};
	// src/providers/youtube/YouTubeThumbnailUrlBuilder.js
	var YouTubeThumbnailUrlBuilder = class YouTubeThumbnailUrlBuilder {
		static #BASE_URL = "https://i.ytimg.com/vi";
		getThumbnailUrl(videoId) {
			ValueChecks.requireNotNullOrEmpty(videoId, "videoId");
			return `${YouTubeThumbnailUrlBuilder.#BASE_URL}/${videoId}/mqdefault.jpg`;
		}
	};
	// src/providers/youtube/YouTubeInfoParser.js
	var YouTubeInfoParser = class extends InfoParser {
		#thumbnailUrlBuilder;
		constructor({ thumbnailUrlBuilder = null } = {}) {
			super();
			this.#thumbnailUrlBuilder = thumbnailUrlBuilder ?? new YouTubeThumbnailUrlBuilder();
		}
		isValidVideoId(id) {
			return typeof id === "string" && /^[a-zA-Z0-9_-]{11}$/.test(id);
		}
		parseUrl(url) {
			const u = this.getValidUrl(url);
			if (!u) throw new Error("Invalid URL");
			let host = u.hostname.toLowerCase();
			if (host.startsWith("www.")) host = host.slice(4);
			const path = u.pathname.replace(/\/+$/, "") || "/";
			const p = u.searchParams;
			if (host === "youtu.be") {
				const videoId = path.slice(1);
				if (!this.isValidVideoId(videoId)) throw new Error("Invalid video ID");
				const playlistId = p.get("list") || null;
				const startSeconds = timeToSeconds(p.get("t"));
				return new UrlInfo({
					kind: playlistId ? "playlist" : "video",
					videoId,
					playlistId,
					startSeconds,
					source: url
				});
			}
			if (host === "youtube.com" || host.endsWith(".youtube.com")) {
				if (path === "/watch") {
					const videoId = p.get("v");
					const playlistId = p.get("list") || null;
					const index = toInt(p.get("index"));
					const startSeconds = timeToSeconds(p.get("t"));
					if (videoId && !this.isValidVideoId(videoId)) throw new Error("Invalid video ID");
					if (playlistId) return new UrlInfo({
						kind: "playlist",
						videoId: videoId || null,
						playlistId,
						startSeconds,
						index,
						source: url
					});
					if (videoId) return new UrlInfo({
						kind: "video",
						videoId,
						startSeconds,
						source: url
					});
					throw new Error("Missing video ID or playlist");
				}
				if (path === "/watch_videos") {
					const raw = p.get("video_ids");
					if (!raw) throw new Error("Missing video_ids");
					const videoIds = raw.split(",").map((id) => id.trim()).filter((id) => this.isValidVideoId(id));
					if (videoIds.length === 0) throw new Error("No valid video IDs");
					const index = toInt(p.get("index"));
					return new UrlInfo({
						kind: "videoList",
						videoIds,
						videoId: videoIds[0],
						index,
						source: url
					});
				}
				if (path.startsWith("/shorts/")) {
					const videoId = path.split("/")[2];
					if (!this.isValidVideoId(videoId)) throw new Error("Invalid video ID");
					return new UrlInfo({
						kind: "video",
						videoId,
						startSeconds: timeToSeconds(p.get("t")),
						format: FORMATS.PORTRAIT,
						source: url
					});
				}
			}
			throw new Error("Unsupported YouTube URL");
		}
		parseSrc(src) {
			const u = this.getValidUrl(src);
			if (!u) throw new Error("Invalid URL");
			let host = u.hostname.toLowerCase();
			if (host.startsWith("www.")) host = host.slice(4);
			if (host !== "youtube.com" && !host.endsWith(".youtube.com") && host !== "youtube-nocookie.com") throw new Error("Invalid embed host");
			const path = u.pathname.replace(/\/+$/, "");
			if (path !== "/embed" && !path.startsWith("/embed/")) throw new Error("Invalid embed URL");
			const p = u.searchParams;
			const seg = path.split("/").filter(Boolean)[1] || null;
			const videoId = seg && seg !== "videoseries" && this.isValidVideoId(seg) ? seg : null;
			const playlistId = p.get("list") || null;
			const rawPlaylist = p.get("playlist");
			const videoIds = rawPlaylist ? rawPlaylist.split(",").map((id) => id.trim()).filter((id) => this.isValidVideoId(id)) : null;
			const startSeconds = toInt(p.get("start"));
			const index = toInt(p.get("index"));
			const autoplay = toBool01(p.get("autoplay"));
			const mute = toBool01(p.get("mute"));
			let kind = null;
			if (playlistId) kind = "playlist";
			else if (videoIds && videoIds.length) kind = "videoList";
			else if (videoId) kind = "video";
			else throw new Error("Invalid embed URL");
			return new SrcInfo({
				kind,
				videoId,
				videoIds,
				playlistId,
				startSeconds,
				index,
				autoplay,
				mute,
				source: src
			});
		}
		parseFromFrame(frame) {
			if (!frame || frame.tagName !== "IFRAME") throw new Error(`Expected an IFRAME element, but received: ${describe(frame)}`);
			const urlInfos = this.parseSrc(frame.src);
			if (!urlInfos) throw new Error(`Invalid iframe src: "${frame.src || "(empty)"}"`);
			const host = frame.parentElement;
			if (!host) throw new Error(`Iframe has no parent element (src: "${frame.src || "(empty)"}")`);
			const target = host.id ||= `host:${uniqueId()}`;
			const source = {
				url: urlInfos.source,
				element: frame,
				kind: SOURCE_KINDS.FRAME
			};
			switch (urlInfos.kind) {
				case "video": return new VideoInfo({
					provider: "youtube",
					target,
					videoId: urlInfos.videoId,
					autoplay: toAutoplayMode(urlInfos.autoplay),
					startSeconds: urlInfos.startSeconds,
					mute: urlInfos.mute,
					source
				});
				case "videoList": return new VideoListInfo({
					provider: "youtube",
					target,
					videoId: urlInfos.videoId,
					videoIds: urlInfos.videoIds,
					index: urlInfos.index,
					autoplay: toAutoplayMode(urlInfos.autoplay),
					mute: urlInfos.mute,
					source
				});
				case "playlist": return new PlaylistInfo({
					provider: "youtube",
					target,
					playlistId: urlInfos.playlistId,
					videoId: urlInfos.videoId,
					autoplay: toAutoplayMode(urlInfos.autoplay),
					mute: urlInfos.mute,
					source
				});
			}
		}
		parseDefinition(def, element) {
			const urlInfos = this.parseUrl(def.url);
			if (!urlInfos) throw new Error(`Invalid URL: '${def.url}'`);
			const videos = def.videos ?? [];
			if (!Array.isArray(videos)) throw new Error("videos must be an array");
			const source = {
				url: urlInfos.source,
				element,
				kind: element ? SOURCE_KINDS.LINK : SOURCE_KINDS.DEFINITION
			};
			switch (urlInfos.kind) {
				case "video": return new VideoInfo({
					provider: "youtube",
					target: def.target,
					videoId: urlInfos.videoId,
					autoplay: toAutoplayMode(def.autoplay),
					startSeconds: timeToSeconds(def.start) ?? urlInfos.startSeconds,
					title: def.title ?? "",
					description: def.description ?? "",
					channel: def.channel ?? "",
					channelUrl: def.channelUrl ?? "",
					duration: timeToSeconds(def.duration),
					thumbnail: def.thumbnail ?? this.#thumbnailUrlBuilder.getThumbnailUrl(urlInfos.videoId),
					showOnInit: def.showOnInit,
					key: def.key,
					extra: def.extra,
					format: toFormat(def.format) ?? urlInfos.format,
					mute: def.mute,
					source
				});
				case "videoList": {
					const index = urlInfos.index ?? def.index;
					const list = new VideoListInfo({
						provider: "youtube",
						target: def.target,
						videoIds: urlInfos.videoIds,
						index,
						showOnInit: def.showOnInit,
						autoplay: toAutoplayMode(def.autoplay),
						key: def.key,
						extra: def.extra,
						format: toFormat(def.format),
						mute: def.mute,
						source
					});
					urlInfos.videoIds.forEach((videoId, i) => {
						const v = videos[i] ?? {};
						list.addVideo(new VideoInfo({
							provider: "youtube",
							target: def.target,
							videoId,
							autoplay: toAutoplayMode(v.autoplay ?? def.autoplay),
							startSeconds: timeToSeconds(v.start),
							title: v.title ?? "",
							description: v.description ?? "",
							channel: v.channel ?? "",
							channelUrl: v.channelUrl ?? "",
							duration: timeToSeconds(v.duration),
							thumbnail: v.thumbnail ?? this.#thumbnailUrlBuilder.getThumbnailUrl(videoId),
							key: v.key,
							extra: v.extra,
							format: toFormat(v.format ?? def.format)
						}));
					});
					return list;
				}
				case "playlist": {
					const playlistId = urlInfos.playlistId;
					const playlist = new PlaylistInfo({
						provider: "youtube",
						target: def.target,
						playlistId,
						videoId: urlInfos.videoId,
						showOnInit: def.showOnInit,
						autoplay: toAutoplayMode(def.autoplay),
						key: def.key,
						extra: def.extra,
						format: toFormat(def.format),
						mute: def.mute,
						source
					});
					(videos.length ? videos : []).forEach((v, i) => {
						playlist.addVideo(new VideoInfo({
							provider: "youtube",
							target: def.target,
							videoId: v.videoId ?? `${playlistId}#${i}`,
							autoplay: toAutoplayMode(v.autoplay ?? def.autoplay),
							startSeconds: timeToSeconds(v.start),
							title: v.title ?? "",
							description: v.description ?? "",
							channel: v.channel ?? "",
							channelUrl: v.channelUrl ?? "",
							thumbnail: v.thumbnail ?? (v.videoId ? this.#thumbnailUrlBuilder.getThumbnailUrl(v.videoId) : ""),
							duration: timeToSeconds(v.duration),
							key: v.key,
							extra: v.extra,
							format: toFormat(v.format ?? def.format)
						}));
					});
					return playlist;
				}
			}
		}
		buildUrl(def) {
			if (!def) throw new TypeError("buildUrl(): definition is required");
			const q = new URLSearchParams();
			let path = "watch";
			if (def.playlistId) {
				q.set("list", def.playlistId);
				if (def.videoId) q.set("v", def.videoId);
			} else if (def.videoIds?.length) {
				path = "watch_videos";
				q.set("video_ids", def.videoIds.join(","));
				if (def.index != null) q.set("index", def.index);
			} else if (def.videoId) {
				q.set("v", def.videoId);
				if (def.start != null) q.set("t", def.start);
			} else throw new TypeError("buildUrl(): need playlistId, videoIds, or videoId");
			return `https://www.youtube.com/${path}?${q}`;
		}
	};
	// src/providers/youtube/YouTubeEmbedSrcBuilder.js
	var YouTubeEmbedSrcBuilder = class YouTubeEmbedSrcBuilder {
		static #BASE_URL = "https://www.youtube.com/embed";
		#enablejsapi;
		#origin;
		constructor({ enablejsapi = false, origin = globalThis.location?.origin } = {}) {
			this.#enablejsapi = Boolean(enablejsapi);
			this.#origin = origin && origin !== "null" ? origin : null;
		}
		get enablejsapi() {
			return this.#enablejsapi;
		}
		get origin() {
			return this.#origin;
		}
		buildVideoSrc(videoId, { autoplay, startSeconds, mute, fullscreen, controls, related } = {}) {
			if (!videoId) throw new TypeError("buildVideoSrc(): videoId is required");
			const q = this.#params({
				autoplay,
				startSeconds,
				mute,
				fullscreen,
				controls,
				related
			});
			return this.#url(encodeURIComponent(videoId), q);
		}
		buildVideoListSrc(videoIds, { autoplay, index, startSeconds, mute, fullscreen, controls, related } = {}) {
			if (!Array.isArray(videoIds) || !videoIds.length) throw new TypeError("buildVideoListSrc(): a non-empty array is required");
			const q = this.#params({
				autoplay,
				startSeconds,
				mute,
				fullscreen,
				controls,
				related
			});
			q.set("playlist", videoIds.join(","));
			return this.#url(encodeURIComponent(videoIds[0]), q);
		}
		buildPlaylistSrc(playlistId, { autoplay, videoId, mute, fullscreen, controls, related } = {}) {
			if (!playlistId) throw new TypeError("buildPlaylistSrc(): playlistId is required");
			const q = this.#params({
				autoplay,
				mute,
				fullscreen,
				controls,
				related
			});
			q.set("list", playlistId);
			return this.#url(videoId ? encodeURIComponent(videoId) : "videoseries", q);
		}
		/**
		* An iframe already in the page: what its src needs so that commands reach it (enablejsapi, origin)
		* and so that it follows the region (fs, controls). The caller reloads the iframe when `changed`.
		* @returns {{src: string, changed: boolean}}
		*/
		prepareAdopted(src, { fullscreen = true, controls = true, related = true } = {}) {
			let url;
			try {
				url = new URL(src);
			} catch {
				return {
					src,
					changed: false
				};
			}
			let changed = false;
			const set = (name, value) => {
				if (url.searchParams.get(name) === value) return;
				url.searchParams.set(name, value);
				changed = true;
			};
			set("enablejsapi", "1");
			if (this.#origin) set("origin", this.#origin);
			for (const [name, value] of Object.entries(this.#viewParams({
				fullscreen,
				controls,
				related
			}))) set(name, value);
			return {
				src: url.href,
				changed
			};
		}
		/** What a region asks of the embed, as URL parameters (nothing for the defaults). */
		#viewParams({ fullscreen = true, controls = true, related = true } = {}) {
			return {
				...fullscreen ? {} : { fs: "0" },
				...controls ? {} : {
					controls: "0",
					disablekb: "1"
				},
				...related ? {} : { rel: "0" }
			};
		}
		#params({ autoplay, startSeconds, mute, fullscreen, controls, related } = {}) {
			const q = new URLSearchParams();
			if (this.#enablejsapi) {
				q.set("enablejsapi", "1");
				if (this.#origin) q.set("origin", this.#origin);
			}
			if (autoplay) q.set("autoplay", "1");
			if (mute) q.set("mute", "1");
			if (startSeconds > 0) q.set("start", String(Math.floor(startSeconds)));
			for (const [name, value] of Object.entries(this.#viewParams({
				fullscreen,
				controls,
				related
			}))) q.set(name, value);
			return q;
		}
		#url(path, q) {
			const s = q.toString();
			return `${YouTubeEmbedSrcBuilder.#BASE_URL}/${path}${s ? `?${s}` : ""}`;
		}
	};
	// src/views/MediaView.js
	/**
	* ROLE: one media iframe (`root`) and what can be done with it. This is what "player" was.
	*
	* The root IS the iframe (no wrapper). `owned` tells who created it: a view that created its iframe
	* is removed with it, an adopted iframe stays where the page put it.
	*
	* Subclasses (one per provider) implement load() and the commands they support; the others are no-ops.
	* Events given to subscribers (same shape for every provider):
	*   { type: "itemChange", index }   the playing item of a list / playlist changed
	*   { type: "state", state, index? } "playing" | "paused" | "ended"
	*   { type: "error", error }
	*/
	var MediaView = class {
		kind = "media";
		/** Where the panel toggle sits (a presentation hint of the provider's embed). */
		togglePosition = null;
		/** Where the fullscreen button of FullscreenBehavior sits ("bottom-right" | "bottom-left" | "top-right" | "top-left"|"middle-right"|"middle-left"). */
		fullscreenPosition = "middle-right";
		#root = null;
		#owned = false;
		#listeners = /* @__PURE__ */ new Set();
		get root() {
			return this.#root;
		}
		get owned() {
			return this.#owned;
		}
		get canMute() {
			return false;
		}
		/** @protected */
		setRoot(iframe, owned) {
			this.#root = iframe;
			this.#owned = owned;
		}
		/** @protected */
		emit(event) {
			for (const listener of [...this.#listeners]) listener(event);
		}
		subscribe(onEvent) {
			this.#listeners.add(onEvent);
			return () => this.#listeners.delete(onEvent);
		}
		/** Shows `info`: creates the iframe the first time, drives it afterwards. */
		load(info, { autoplay = false, index = 0 } = {}) {
			throw new Error(`${this.constructor.name} must implement load().`);
		}
		play() {}
		pause() {}
		mute() {}
		unmute() {}
		/** @param {number} volume 0..1 */
		setVolume(volume) {}
		next() {}
		previous() {}
		playAt(index) {}
		seekTo(seconds, { play = true } = {}) {}
		/** Another item of the list that is already loaded. */
		selectItem(info, index, { autoplay = true } = {}) {
			if (autoplay) this.playAt(index);
		}
		/** Sends a raw command to the player. Returns false when this view cannot. Provider-specific names: it is an escape hatch. */
		command(name, args = null) {
			return false;
		}
		/** Called when an existing iframe is adopted (load() is never called for it). */
		attachInfo(info) {}
		dispose() {
			this.#listeners.clear();
			this.#root = null;
		}
	};
	// src/providers/youtube/YouTubeIframeBridge.js
	/** Event types sent to subscribers. */
	var YouTubeBridgeEvent = Object.freeze({
		Ready: "ready",
		StateChange: "stateChange",
		VideoPlay: "videoPlay",
		VideoPause: "videoPause",
		VideoBuffering: "videoBuffering",
		VideoEnded: "videoEnded",
		TimeUpdate: "timeUpdate",
		DurationChange: "durationChange",
		PlaylistIndexChange: "playlistIndexChange",
		VideoChange: "videoChange",
		VolumeChange: "volumeChange",
		MuteChange: "muteChange",
		RateChange: "rateChange",
		QualityChange: "qualityChange",
		Error: "error",
		Message: "message"
	});
	/**
	* A video of a playlist that ends does NOT make YouTube send the state 0 (ended): the player goes straight to the
	* next item (state -1 "unstarted", then 3, then 1). So "ended" is inferred: the item changes, or the state falls to
	* -1, while the video was playing within END_NEAR_S seconds of its end. (Time updates come about every second.)
	*/
	var END_NEAR_S$1 = 2;
	var YouTubeIframeBridge = class {
		#iframe;
		#window;
		#listeners = /* @__PURE__ */ new Map();
		#connected = false;
		#ready = false;
		#queue = [];
		#lastIndex = null;
		#known = {};
		/** Clock of the video that is playing, as known BEFORE the delivery being handled. */
		#lastTime = null;
		#lastDuration = null;
		/** An "ended" was already sent for the video that is playing / has just left: never twice. */
		#endSent = false;
		constructor(iframe, { window = globalThis } = {}) {
			this.#iframe = iframe;
			this.#window = window;
		}
		subscribe(onEvent, { types } = {}) {
			const wanted = types ? new Set(types) : null;
			this.#listeners.set(onEvent, wanted?.size ? wanted : null);
			return () => this.#listeners.delete(onEvent);
		}
		connect() {
			if (this.#connected) return;
			this.#connected = true;
			this.#window.addEventListener("message", this.#onMessage);
			this.#iframe.addEventListener("load", this.#onIframeLoaded);
			this.#handshake();
		}
		disconnect() {
			if (!this.#connected) return;
			this.#connected = false;
			this.#window.removeEventListener("message", this.#onMessage);
			this.#iframe.removeEventListener("load", this.#onIframeLoaded);
			this.#queue.length = 0;
			this.#listeners.clear();
		}
		command(func, args = []) {
			const message = {
				event: "command",
				func,
				args
			};
			if (this.#ready) this.send(message);
			else this.#queue.push(message);
		}
		send(message) {
			this.#iframe.contentWindow?.postMessage(JSON.stringify(message), this.#getTargetOrigin());
		}
		resetState() {
			this.#known = {};
			this.#lastIndex = null;
			this.#lastTime = null;
			this.#lastDuration = null;
			this.#endSent = false;
		}
		/** Tells the player to start sending messages to this page. */
		#handshake() {
			this.send({
				event: "listening",
				id: 1,
				channel: "widget"
			});
		}
		/** Arrow function: `this` must stay the bridge when used as an event listener. */
		#onMessage = (e) => {
			if (e.source !== this.#iframe.contentWindow) return;
			const d = this.#parse(e.data);
			if (!d?.event) return;
			this.#emit({
				type: YouTubeBridgeEvent.Message,
				name: d.event,
				info: d.info
			});
			switch (d.event) {
				case "onReady":
					this.#markReady();
					break;
				case "initialDelivery":
					this.#markReady();
					this.#handleDelivery(d.info);
					break;
				case "infoDelivery":
					this.#handleDelivery(d.info);
					break;
				case "onStateChange":
					this.#handleState(d.info);
					break;
				case "onError": this.#emit({
					type: YouTubeBridgeEvent.Error,
					code: d.info
				});
			}
		};
		#onIframeLoaded = () => {
			this.#ready = false;
			this.#handshake();
		};
		#handleState(state) {
			const previous = this.#known.state;
			if (!this.#remember("state", state)) return;
			this.#emit({
				type: YouTubeBridgeEvent.StateChange,
				state
			});
			switch (state) {
				case 1:
					this.#endSent = false;
					this.#emit({ type: YouTubeBridgeEvent.VideoPlay });
					break;
				case 2:
					this.#emit({ type: YouTubeBridgeEvent.VideoPause });
					break;
				case 3:
					this.#emit({ type: YouTubeBridgeEvent.VideoBuffering });
					break;
				case 0:
					this.#endSent = true;
					this.#emit({ type: YouTubeBridgeEvent.VideoEnded });
					break;
				case -1: if (previous === 1) this.#emitEndedIfAtEnd();
			}
		}
		#handleDelivery(info = {}) {
			if (info.playerState != null) this.#handleState(info.playerState);
			const indexChanged = info.playlistIndex != null && info.playlistIndex !== this.#lastIndex;
			if (indexChanged && this.#lastIndex != null && this.#known.state === 1) this.#emitEndedIfAtEnd();
			if (info.currentTime != null) {
				this.#emit({
					type: YouTubeBridgeEvent.TimeUpdate,
					time: info.currentTime,
					duration: info.duration
				});
				this.#lastTime = info.currentTime;
			}
			if (info.duration != null) {
				this.#emit({
					type: YouTubeBridgeEvent.DurationChange,
					duration: info.duration
				});
				this.#lastDuration = info.duration;
			}
			if (indexChanged) {
				this.#lastIndex = info.playlistIndex;
				this.#emit({
					type: YouTubeBridgeEvent.PlaylistIndexChange,
					index: info.playlistIndex
				});
			}
			if (info.videoData?.video_id && this.#remember("videoId", info.videoData.video_id)) this.#emit({
				type: YouTubeBridgeEvent.VideoChange,
				videoId: info.videoData.video_id,
				title: info.videoData.title,
				author: info.videoData.author
			});
			this.#handleSound(info);
			this.#handleRate(info.playbackRate);
			this.#handleQuality(info.playbackQuality);
		}
		/** Sends "ended" once, only when the video that was playing was within END_NEAR_S of its end. */
		#emitEndedIfAtEnd() {
			if (this.#endSent) return;
			const duration = this.#lastDuration;
			if (!(duration > 0) || this.#lastTime == null || this.#lastTime < duration - END_NEAR_S$1) return;
			this.#endSent = true;
			this.#emit({ type: YouTubeBridgeEvent.VideoEnded });
		}
		/** Volume and mute come together in a delivery; each one is notified on its own change. */
		#handleSound({ volume, muted } = {}) {
			const volumeChanged = this.#remember("volume", volume);
			const mutedChanged = this.#remember("muted", muted);
			const sound = {
				volume: this.#known.volume ?? null,
				muted: this.#known.muted ?? null
			};
			if (volumeChanged) this.#emit({
				type: YouTubeBridgeEvent.VolumeChange,
				...sound
			});
			if (mutedChanged) this.#emit({
				type: YouTubeBridgeEvent.MuteChange,
				...sound
			});
		}
		#handleRate(rate) {
			if (this.#remember("rate", rate)) this.#emit({
				type: YouTubeBridgeEvent.RateChange,
				rate
			});
		}
		#handleQuality(quality) {
			if (this.#remember("quality", quality)) this.#emit({
				type: YouTubeBridgeEvent.QualityChange,
				quality
			});
		}
		/** Marks the player as ready, sends the queued commands, then notifies `ready`. */
		#markReady() {
			if (this.#ready) return;
			this.#ready = true;
			this.#queue.splice(0).forEach((m) => this.send(m));
			this.#emit({ type: YouTubeBridgeEvent.Ready });
		}
		#remember(name, value) {
			if (value == null || this.#known[name] === value) return false;
			this.#known[name] = value;
			return true;
		}
		#emit(event) {
			for (const [onEvent, types] of [...this.#listeners]) {
				if (!(types ? types.has(event.type) : event.type !== YouTubeBridgeEvent.Message)) continue;
				try {
					onEvent(event);
				} catch (error) {
					console.error("[YouTubeIframeBridge] subscriber failed", error);
				}
			}
		}
		#parse(data) {
			if (typeof data !== "string") return null;
			try {
				return JSON.parse(data);
			} catch {
				return null;
			}
		}
		#getTargetOrigin() {
			try {
				return new URL(this.#iframe.src).origin;
			} catch {
				return "*";
			}
		}
	};
	// src/providers/youtube/YouTubeView.js
	/**
	* A YouTube iframe + its bridge. The iframe is created once (src), then driven with API commands:
	* loading another video does NOT replace the iframe. An existing iframe can be adopted (`iframe` option).
	*/
	var YouTubeView = class extends MediaView {
		kind = "youtube";
		togglePosition = "bottom-left";
		#builder;
		#createIframe;
		#fullscreen;
		#controls;
		#related;
		#autoAdvance;
		#info = null;
		#index = 0;
		#revert = null;
		#bridge = null;
		constructor({ builder, createIframe = null, iframe = null, fullscreen = true, controls = true, related = true, autoAdvance = true }) {
			super();
			this.#builder = builder;
			this.#createIframe = createIframe;
			this.#fullscreen = fullscreen;
			this.#controls = controls;
			this.#related = related;
			this.#autoAdvance = autoAdvance;
			if (iframe) {
				this.#prepareAdopted(iframe);
				this.#attach(iframe, false);
			}
		}
		get canMute() {
			return true;
		}
		/** Reloaded once for everything that needs it (jsapi, origin, fs, controls, removed permission: it only applies at the next navigation). */
		#prepareAdopted(iframe) {
			const restricted = !this.#fullscreen && restrictIframeFullscreen(iframe);
			const { src, changed } = this.#builder.prepareAdopted(iframe.src, {
				fullscreen: this.#fullscreen,
				controls: this.#controls,
				related: this.#related
			});
			if (changed || restricted) iframe.src = src;
		}
		load(info, { autoplay = false, index = 0 } = {}) {
			this.#info = info;
			this.#index = index;
			this.#revert = null;
			const verb = autoplay ? "load" : "cue";
			if (!this.root) {
				this.#attach(this.#createIframe(this.#src(info, {
					autoplay,
					index
				})), true);
				if (index > 0) {
					if (info instanceof VideoListInfo) this.#bridge.command(`${verb}Playlist`, [
						info.videoIds,
						index,
						0
					]);
					else if (info instanceof PlaylistInfo) this.#bridge.command(`${verb}Playlist`, [{
						list: info.playlistId,
						listType: "playlist",
						index,
						startSeconds: 0
					}]);
				}
				return;
			}
			this.#bridge.resetState();
			if (info instanceof VideoInfo) this.#bridge.command(`${verb}VideoById`, [info.videoId, info.startSeconds ?? 0]);
			else if (info instanceof VideoListInfo) this.#bridge.command(`${verb}Playlist`, [
				info.videoIds,
				index,
				0
			]);
			else if (info instanceof PlaylistInfo) this.#bridge.command(`${verb}Playlist`, [{
				list: info.playlistId,
				listType: "playlist",
				index: index || this.#indexOfStartVideo(info),
				startSeconds: 0
			}]);
			else throw new Error("Invalid operation: VideoInfo, VideoListInfo or PlaylistInfo expected.");
			if (info.mute) this.mute();
		}
		play() {
			this.#revert = null;
			this.#bridge?.command("playVideo");
		}
		pause() {
			this.#bridge?.command("pauseVideo");
		}
		next() {
			this.#revert = null;
			this.#bridge?.command("nextVideo");
		}
		previous() {
			this.#revert = null;
			this.#bridge?.command("previousVideo");
		}
		playAt(index) {
			this.#revert = null;
			this.#bridge?.command("playVideoAt", [index]);
		}
		seekTo(seconds, { play = true } = {}) {
			this.#revert = null;
			this.#bridge?.command("seekTo", [seconds, true]);
			if (play) this.#bridge?.command("playVideo");
		}
		/** One postMessage, the iframe is kept. Without autoplay the item is only cued. */
		selectItem(info, index, { autoplay = true } = {}) {
			this.#revert = null;
			this.#index = index;
			if (autoplay) return this.playAt(index);
			if (info instanceof VideoListInfo) this.#bridge?.command("cuePlaylist", [
				info.videoIds,
				index,
				0
			]);
			else if (info instanceof PlaylistInfo) this.#bridge?.command("cuePlaylist", [{
				list: info.playlistId,
				listType: "playlist",
				index,
				startSeconds: 0
			}]);
		}
		mute() {
			this.#bridge?.command("mute");
		}
		unmute() {
			this.#bridge?.command("unMute");
		}
		setVolume(volume) {
			this.#bridge?.command("setVolume", [Math.round(volume * 100)]);
		}
		command(name, args = null) {
			if (!this.#bridge) return false;
			this.#bridge.command(name, args);
			return true;
		}
		attachInfo(info) {
			this.#info = info;
		}
		dispose() {
			this.#bridge?.disconnect();
			this.#bridge = null;
			super.dispose();
		}
		#attach(iframe, owned) {
			this.setRoot(iframe, owned);
			this.#bridge = new YouTubeIframeBridge(iframe);
			this.#bridge.subscribe((e) => this.#onBridgeEvent(e), { types: [
				YouTubeBridgeEvent.PlaylistIndexChange,
				YouTubeBridgeEvent.VideoEnded,
				YouTubeBridgeEvent.VideoPlay,
				YouTubeBridgeEvent.VideoPause,
				YouTubeBridgeEvent.MuteChange,
				YouTubeBridgeEvent.VolumeChange,
				YouTubeBridgeEvent.TimeUpdate,
				YouTubeBridgeEvent.Error
			] });
			this.#bridge.connect();
		}
		#onBridgeEvent(e) {
			switch (e.type) {
				case YouTubeBridgeEvent.PlaylistIndexChange:
					if (this.#revert !== null) {
						const back = this.#revert;
						this.#revert = null;
						return this.#revertTo(back);
					}
					this.#index = e.index;
					return this.emit({
						type: "itemChange",
						index: e.index
					});
				case YouTubeBridgeEvent.VideoPlay: return this.emit({
					type: "state",
					state: "playing"
				});
				case YouTubeBridgeEvent.VideoPause: return this.emit({
					type: "state",
					state: "paused"
				});
				case YouTubeBridgeEvent.VideoEnded:
					if (!this.#autoAdvance) this.#revert = this.#index;
					return this.emit({
						type: "state",
						state: "ended",
						index: this.#index
					});
				case YouTubeBridgeEvent.VolumeChange:
				case YouTubeBridgeEvent.MuteChange: return this.emit({
					type: "sound",
					muted: e.muted,
					volume: e.volume == null ? null : e.volume / 100
				});
				case YouTubeBridgeEvent.TimeUpdate: return this.emit({
					type: "time",
					time: e.time,
					duration: e.duration
				});
				case YouTubeBridgeEvent.Error: return this.emit({
					type: "error",
					error: /* @__PURE__ */ new Error(`YouTube player error ${e.code}`)
				});
			}
		}
		#revertTo(index) {
			this.#bridge.command("pauseVideo");
			const info = this.#info;
			if (info instanceof VideoListInfo) this.#bridge.command("cuePlaylist", [
				info.videoIds,
				index,
				0
			]);
			else if (info instanceof PlaylistInfo) this.#bridge.command("cuePlaylist", [{
				list: info.playlistId,
				listType: "playlist",
				index,
				startSeconds: 0
			}]);
			else this.#bridge.command("playVideoAt", [index]);
		}
		#src(info, { autoplay, index }) {
			const view = {
				fullscreen: this.#fullscreen,
				controls: this.#controls,
				related: this.#related
			};
			if (info instanceof VideoInfo) return this.#builder.buildVideoSrc(info.videoId, {
				autoplay,
				startSeconds: info.startSeconds,
				mute: info.mute,
				...view
			});
			if (info instanceof VideoListInfo) return this.#builder.buildVideoListSrc(info.videoIds, {
				autoplay,
				index,
				mute: info.mute,
				...view
			});
			if (info instanceof PlaylistInfo) return this.#builder.buildPlaylistSrc(info.playlistId, {
				autoplay,
				videoId: info.videoId,
				mute: info.mute,
				...view
			});
			throw new Error("Invalid operation: VideoInfo, VideoListInfo or PlaylistInfo expected.");
		}
		/** Position of the starting video among the fallback videos (data-videos), 0 when unknown. */
		#indexOfStartVideo(info) {
			return Math.max(0, info.videos.findIndex((v) => v.videoId === info.videoId));
		}
	};
	// src/providers/IframeFactory.js
	/**
	* ROLE: create an iframe with the usual attributes of a provider (shortcuts per provider).
	* It does not know what goes in the iframe, only how it is made. The `src` comes from an EmbedSrcBuilder.
	*/
	var IframeFactory = class IframeFactory {
		#presets = /* @__PURE__ */ new Map();
		constructor(presets = IframeFactory.defaultPresets) {
			for (const [name, preset] of Object.entries(presets)) this.register(name, preset);
		}
		static defaultPresets = Object.freeze({
			youtube: {
				width: "560",
				height: "315",
				title: "YouTube video player",
				allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
				referrerPolicy: "strict-origin-when-cross-origin"
			},
			okru: {
				width: "560",
				height: "315",
				title: "OK.ru video player",
				allow: "autoplay; fullscreen",
				referrerPolicy: "strict-origin-when-cross-origin"
			},
			tiktok: {
				width: "325",
				height: "578",
				title: "TikTok video player",
				allow: "autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-write",
				referrerPolicy: "strict-origin-when-cross-origin"
			}
		});
		register(name, preset) {
			this.#presets.set(name, Object.freeze({ ...preset }));
			return this;
		}
		/** @param {string} name  a preset ("youtube", "okru"...), or any name: then only `overrides` apply. */
		/** @param {boolean} [overrides.fullscreen=true] false: no allowfullscreen, no "fullscreen" in allow. */
		create(name, src, { fullscreen = true, ...overrides } = {}) {
			const options = {
				allowFullscreen: true,
				...this.#presets.get(name),
				...overrides,
				src
			};
			if (!fullscreen) {
				options.allowFullscreen = false;
				if (options.allow) options.allow = stripFullscreenFromAllow(options.allow);
			}
			return makeIframe(options);
		}
	};
	// src/providers/youtube/YouTubeProvider.js
	var YouTubeProvider = class extends MediaProvider {
		id = "youtube";
		hosts = [
			"youtube.com",
			"youtu.be",
			"youtube-nocookie.com"
		];
		#infoParser;
		#embedSrcBuilder;
		#iframes;
		constructor({ infoParser = null, embedSrcBuilder = null, thumbnailUrlBuilder = null, iframeFactory = null } = {}) {
			super();
			this.#infoParser = infoParser ?? new YouTubeInfoParser({ thumbnailUrlBuilder });
			this.#embedSrcBuilder = embedSrcBuilder ?? new YouTubeEmbedSrcBuilder({ enablejsapi: true });
			this.#iframes = iframeFactory ?? new IframeFactory();
		}
		getInfoFromLink(link) {
			return this.#infoParser.parseFromLink(link);
		}
		getInfoFromFrame(frame) {
			return this.#infoParser.parseFromFrame(frame);
		}
		getInfoFromDefinition(definition) {
			if (!definition.url) definition.url = this.#infoParser.buildUrl(definition);
			return this.#infoParser.parseDefinition(definition);
		}
		createView({ iframe = null, fullscreen = true, controls = true, related = true, autoAdvance = true } = {}) {
			return new YouTubeView({
				builder: this.#embedSrcBuilder,
				createIframe: (src) => this.#iframes.create("youtube", src, { fullscreen }),
				iframe,
				fullscreen,
				controls,
				related,
				autoAdvance
			});
		}
	};
	// src/providers/okru/OkruInfoParser.js
	var OkruInfoParser = class extends InfoParser {
		#rawQueryParam(parsedUrl, name) {
			for (const pair of parsedUrl.search.slice(1).split("&")) {
				const separator = pair.indexOf("=");
				if ((separator === -1 ? pair : pair.slice(0, separator)) === name) return separator === -1 ? "" : pair.slice(separator + 1);
			}
			return null;
		}
		#splitIds = (rawValue) => rawValue.split(",").map((s) => this.#decodeText(s).trim()).filter(Boolean);
		#decodeText = (text) => {
			try {
				return decodeURIComponent(text);
			} catch {
				return text;
			}
		};
		/** Split BEFORE decoding: a comma inside a title is %2C, a raw comma separates two titles. An empty label stays in place (positional). */
		#splitLabels = (rawValue) => rawValue ? rawValue.split(",").map((s) => this.#decodeText(s).trim()) : [];
		parseUrl(url) {
			let u;
			try {
				u = new URL(url);
			} catch {
				return null;
			}
			const rawIds = this.#rawQueryParam(u, "video_ids");
			if (rawIds !== null) {
				const videoIds = this.#splitIds(rawIds);
				if (!videoIds.length) return null;
				return new UrlInfo({
					kind: "videoList",
					videoIds,
					index: toInt(u.searchParams.get("index")),
					labels: this.#splitLabels(this.#rawQueryParam(u, "labels")),
					source: url
				});
			}
			const match = /^\/video(?:embed)?\/(\d+)/.exec(u.pathname);
			return match ? new UrlInfo({
				kind: "video",
				videoId: match[1],
				source: url
			}) : null;
		}
		parseSrc(src) {
			const u = this.getValidUrl(src);
			if (!u) throw new Error(`Invalid URL: ${JSON.stringify(src)}`);
			const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
			if (host !== "ok.ru" && host !== "odnoklassniki.ru") throw new Error(`Invalid OK.ru embed host: '${host}'`);
			const m = u.pathname.match(/^\/videoembed\/(\d+)\/?$/);
			if (!m) throw new Error(`Invalid OK.ru embed path: '${u.pathname}'`);
			return new SrcInfo({
				kind: "video",
				videoId: m[1],
				autoplay: toBool01(u.searchParams.get("autoplay")),
				source: src
			});
		}
		parseFromFrame(frame) {
			if (!frame || frame.tagName !== "IFRAME") throw new Error(`Expected an IFRAME element, but received: ${describe(frame)}`);
			const urlInfos = this.parseSrc(frame.src);
			if (!urlInfos) throw new Error(`Invalid iframe src: "${frame.src || "(empty)"}"`);
			const host = frame.parentElement;
			if (!host) throw new Error(`Iframe has no parent element (src: "${frame.src || "(empty)"}")`);
			const target = host.id ||= `host:${uniqueId()}`;
			switch (urlInfos.kind) {
				case "video": return new VideoInfo({
					provider: "okru",
					target,
					videoId: urlInfos.videoId,
					autoplay: toAutoplayMode(urlInfos.autoplay),
					source: {
						url: urlInfos.source,
						element: frame,
						kind: SOURCE_KINDS.FRAME
					}
				});
			}
		}
		buildUrl(def) {
			if (!def) throw new TypeError("buildUrl(): a definition object is required");
			if (def.playlistId) throw new TypeError("buildUrl(): playlists are not supported");
			if (Array.isArray(def.videoIds)) {
				if (def.videoIds.length === 0) throw new TypeError("buildUrl(): videoIds array cannot be empty");
				const videoId = def.videoIds[0];
				if (!videoId) throw new TypeError("buildUrl(): the first videoId in videoIds is invalid");
				if (def.index) return `https://ok.ru/video/${videoId}?video_ids=${def.videoIds.join(",")}&index=${def.index}`;
				return `https://ok.ru/video/${videoId}?video_ids=${def.videoIds.join(",")}`;
			}
			const videoId = def.videoId;
			if (!videoId) throw new TypeError("buildUrl(): either videoId or a non-empty videoIds array is required");
			return `https://ok.ru/video/${videoId}`;
		}
		parseDefinition(def, element) {
			const urlInfos = this.parseUrl(def.url);
			if (!urlInfos) throw new Error(`Invalid URL: '${def.url}'`);
			const videos = def.videos ?? [];
			if (!Array.isArray(videos)) throw new Error("videos must be an array");
			const source = {
				url: urlInfos.source,
				element,
				kind: element ? SOURCE_KINDS.LINK : SOURCE_KINDS.DEFINITION
			};
			switch (urlInfos.kind) {
				case "video": return new VideoInfo({
					provider: "okru",
					target: def.target,
					videoId: urlInfos.videoId,
					autoplay: toAutoplayMode(def.autoplay),
					startSeconds: timeToSeconds(def.start),
					title: def.title ?? "",
					description: def.description ?? "",
					channel: def.channel ?? "",
					channelUrl: def.channelUrl ?? "",
					thumbnail: def.thumbnail ?? "",
					duration: timeToSeconds(def.duration),
					showOnInit: def.showOnInit,
					key: def.key,
					extra: def.extra,
					format: toFormat(def.format),
					mute: def.mute,
					source
				});
				case "videoList": {
					const labels = urlInfos.labels;
					const videoIds = urlInfos.videoIds;
					if (labels.length && labels.length !== videoIds.length) console.warn(`[OkruProvider] ${labels.length} labels for ${videoIds.length} videos (a comma in a title that is not encoded as %2C?)`);
					const index = urlInfos.index ?? def.index;
					const list = new VideoListInfo({
						provider: "okru",
						target: def.target,
						videoIds,
						index,
						showOnInit: def.showOnInit,
						autoplay: toAutoplayMode(def.autoplay),
						key: def.key,
						extra: def.extra,
						format: toFormat(def.format),
						mute: def.mute,
						source
					});
					videoIds.forEach((videoId, i) => {
						const v = videos.length ? videos[i] : { title: labels[i] };
						list.addVideo(new VideoInfo({
							provider: "okru",
							target: def.target,
							videoId,
							autoplay: toAutoplayMode(v?.autoplay ?? def.autoplay),
							startSeconds: timeToSeconds(v?.start),
							title: v?.title ?? "",
							description: v?.description ?? "",
							channel: v?.channel ?? "",
							channelUrl: v?.channelUrl ?? "",
							thumbnail: v?.thumbnail ?? "",
							duration: timeToSeconds(v?.duration),
							key: v?.key,
							extra: v?.extra,
							format: toFormat(v?.format ?? def.format)
						}));
					});
					return list;
				}
			}
		}
	};
	// src/providers/okru/OkruEmbedSrcBuilder.js
	/**
	* Builds the src of an Ok.ru iframe.
	* - direct mode: https://ok.ru/videoembed/ID?autoplay=1&fromTime=90
	* - relay mode (relayBaseUrl given): <relayBaseUrl>?videoId=ID&autoplay=1&startSeconds=90&parentOrigin=...
	*/
	var OkruEmbedSrcBuilder = class OkruEmbedSrcBuilder {
		static #DIRECT_BASE_URL = "https://ok.ru/videoembed";
		#relayBaseUrl;
		#parentOrigin;
		/**
		* @param {{ relayBaseUrl?: string | null, parentOrigin?: string | null }} [options]
		*  parentOrigin defaults to globalThis.location.origin, read at build time.
		*/
		constructor({ relayBaseUrl = null, parentOrigin = null } = {}) {
			this.#relayBaseUrl = relayBaseUrl;
			this.#parentOrigin = parentOrigin;
		}
		get isRelay() {
			return Boolean(this.#relayBaseUrl);
		}
		/**
		* @param {{ videoId: string, autoplay?: boolean, startSeconds?: number }} params
		* @returns {string}
		*/
		build({ videoId, autoplay = false, startSeconds } = {}) {
			if (!videoId) throw new TypeError("videoId is required");
			return this.isRelay ? this.#buildRelay(videoId, autoplay, startSeconds) : this.#buildDirect(videoId, autoplay, startSeconds);
		}
		#buildDirect(videoId, autoplay, startSeconds) {
			const q = new URLSearchParams();
			if (autoplay) q.set("autoplay", "1");
			if (startSeconds > 0) q.set("fromTime", String(Math.floor(startSeconds)));
			const s = q.toString();
			return `${OkruEmbedSrcBuilder.#DIRECT_BASE_URL}/${encodeURIComponent(videoId)}${s ? `?${s}` : ""}`;
		}
		#buildRelay(videoId, autoplay, startSeconds) {
			const url = new URL(this.#relayBaseUrl);
			url.searchParams.set("videoId", videoId);
			if (autoplay) url.searchParams.set("autoplay", "1");
			if (startSeconds > 0) url.searchParams.set("startSeconds", String(Math.floor(startSeconds)));
			const origin = this.#parentOrigin ?? globalThis.location?.origin;
			if (origin) url.searchParams.set("parentOrigin", origin);
			return url.href;
		}
	};
	// src/providers/okru/OkruIframeBridge.js
	/** Event types sent to subscribers. */
	var OkruBridgeEvent = Object.freeze({
		Ready: "ready",
		StateChange: "stateChange",
		VideoPlay: "videoPlay",
		VideoPause: "videoPause",
		VideoEnded: "videoEnded",
		TimeUpdate: "timeUpdate",
		VolumeChange: "volumeChange",
		MuteChange: "muteChange",
		Error: "error",
		Message: "message"
	});
	/**
	* How commands are sent to the iframe.
	*
	*   "embed"  the OK.ru embed itself. Its receiver reads `e.data.action` on an OBJECT (not a JSON string):
	*              { action: "play" | "pause" | "stop" | "mute" | "unmute" }
	*              { action: "volume", value }
	*              { action: "seek", time }
	*   "relay"  our own relay page (okruEmbedBaseUrl): a JSON string `{ method, args }`.
	*/
	var OkruProtocol = Object.freeze({
		Embed: "embed",
		Relay: "relay"
	});
	/**
	* @typedef {(
	*   | { type: "ready" }
	*   | { type: "videoPlay" }
	*   | { type: "videoPause" }
	*   | { type: "videoEnded" }
	*   | { type: "timeUpdate", time: number, duration: number }
	*   | { type: "volumeChange", volume: number, muted: boolean|null }
	*   | { type: "muteChange", muted: boolean, volume: number|null }
	*   | { type: "error", message: string }
	*   | { type: "message", name: string, info: object }
	* )} OkruBridgeEventData
	*
	* - volumeChange: the volume level changed. Ok.ru uses 0 to 1 (YouTube uses 0 to 100).
	* - muteChange: the player was muted or unmuted. `volume` is the last level known, or null.
	*   Both events are notified only when the value changes; the first value known after a load is
	*   notified too, so a custom control can initialise itself.
	* - message: every message of the player, as it was received (`name` is its `event`, `info` the whole message).
	*   Delivered only to subscribers that ask for it in `types`.
	*
	* Seen on a real embed: `{ event: "mute" }`, `{ event: "unmute" }`,
	* `{ event: "volumechange", volume: 0.98, muted: false }`.
	*/
	var OkruIframeBridge = class {
		#iframe;
		#window;
		#protocol;
		#listeners = /* @__PURE__ */ new Map();
		#connected = false;
		#ready = false;
		#loaded;
		#readySrc = null;
		#loading = false;
		#queue = [];
		#known = {};
		/**
		* @param {HTMLIFrameElement} iframe
		* @param {object} [options]
		* @param {Window} [options.window]
		* @param {"embed"|"relay"} [options.protocol] How commands are encoded (default: the OK.ru embed).
		* @param {boolean} [options.loaded] The iframe is already loaded (an adopted iframe: its `load` event is gone).
		*   A new iframe starts unloaded and becomes loaded on its `load` event.
		*/
		constructor(iframe, { window = globalThis, protocol = OkruProtocol.Embed, loaded = false } = {}) {
			if (protocol !== OkruProtocol.Embed && protocol !== OkruProtocol.Relay) throw new TypeError(`Invalid protocol '${protocol}': expected "embed" or "relay".`);
			this.#iframe = iframe;
			this.#window = window;
			this.#protocol = protocol;
			this.#loaded = loaded;
		}
		get protocol() {
			return this.#protocol;
		}
		/**
		* Adds a subscriber. The same function is never added twice: subscribing it again replaces its filter.
		* @param {(event: OkruBridgeEventData) => void} onEvent
		* @param {object} [options]
		* @param {Iterable<string>} [options.types] OkruBridgeEvent values to receive. Omitted or empty:
		*   every typed event except `message`, which must be asked for explicitly.
		* @returns {() => void} Function that removes this subscriber.
		*/
		subscribe(onEvent, { types } = {}) {
			const wanted = types ? new Set(types) : null;
			this.#listeners.set(onEvent, wanted?.size ? wanted : null);
			return () => this.#listeners.delete(onEvent);
		}
		connect() {
			if (this.#connected) return;
			this.#connected = true;
			this.#window.addEventListener("message", this.#onMessage);
			this.#iframe.addEventListener("load", this.#onIframeLoaded);
		}
		disconnect() {
			if (!this.#connected) return;
			this.#connected = false;
			this.#window.removeEventListener("message", this.#onMessage);
			this.#iframe.removeEventListener("load", this.#onIframeLoaded);
			this.#listeners.clear();
		}
		/** The src is about to change: forget what the previous document told us and wait for the new one. */
		resetState() {
			this.#ready = false;
			this.#loaded = false;
			this.#readySrc = null;
			this.#known = {};
			this.#queue.length = 0;
			this.#loading = true;
		}
		#onIframeLoaded = () => {
			this.#loading = false;
			this.#loaded = true;
			if (this.#protocol === OkruProtocol.Embed) this.#flush();
			if (this.#iframe.src === this.#readySrc) return;
			this.#ready = false;
			this.#known = {};
		};
		#onMessage = (e) => {
			if (e.source !== this.#iframe.contentWindow || this.#loading) return;
			const data = this.#parse(e.data);
			if (!data || !data.event) return;
			this.#emit({
				type: OkruBridgeEvent.Message,
				name: data.event,
				info: data
			});
			this.#markReady();
			switch (data.event) {
				case "started":
				case "resumed":
					this.#emit({ type: OkruBridgeEvent.VideoPlay });
					break;
				case "paused":
					this.#emit({ type: OkruBridgeEvent.VideoPause });
					break;
				case "ended":
					this.#emit({ type: OkruBridgeEvent.VideoEnded });
					break;
				case "timeupdate":
					this.#emit({
						type: OkruBridgeEvent.TimeUpdate,
						time: data.time,
						duration: data.duration
					});
					break;
				case "volumechange":
					this.#handleSound(data);
					break;
				case "mute":
					this.#handleSound({ muted: true });
					break;
				case "unmute":
					this.#handleSound({ muted: false });
					break;
				case "error": this.#emit({
					type: OkruBridgeEvent.Error,
					message: data.message
				});
			}
		};
		/**
		* `mute` / `unmute` and `volumechange` describe the same state: each value is notified only when it differs
		* from the last one, so a `mute` followed by `volumechange { muted: true }` gives a single muteChange.
		*/
		#handleSound({ volume, muted }) {
			const volumeChanged = this.#remember("volume", volume);
			const mutedChanged = this.#remember("muted", muted);
			const sound = {
				volume: this.#known.volume ?? null,
				muted: this.#known.muted ?? null
			};
			if (volumeChanged) this.#emit({
				type: OkruBridgeEvent.VolumeChange,
				...sound
			});
			if (mutedChanged) this.#emit({
				type: OkruBridgeEvent.MuteChange,
				...sound
			});
		}
		/** @returns {boolean} true when `value` is present and differs from the last one stored under `name`. */
		#remember(name, value) {
			if (value == null || this.#known[name] === value) return false;
			this.#known[name] = value;
			return true;
		}
		#parse(data) {
			if (!data) return null;
			if (typeof data === "object") return data;
			try {
				return JSON.parse(data);
			} catch {
				return null;
			}
		}
		#markReady() {
			if (this.#ready) return;
			this.#ready = true;
			this.#readySrc = this.#iframe.src;
			this.#flush();
			this.#emit({ type: OkruBridgeEvent.Ready });
		}
		#flush() {
			this.#queue.splice(0).forEach((message) => this.send(message));
		}
		/** Sends an event to the subscribers that want it; a failing subscriber does not break the others. */
		#emit(event) {
			for (const [onEvent, types] of [...this.#listeners]) {
				if (!(types ? types.has(event.type) : event.type !== OkruBridgeEvent.Message)) continue;
				try {
					onEvent(event);
				} catch (error) {
					console.error("[OkruIframeBridge] subscriber failed", error);
				}
			}
		}
		/**
		* Sends a command, or keeps it until the iframe can receive it.
		* `func` is the name of the command, `args` its single argument:
		*   command("play") · command("pause") · command("stop") · command("mute") · command("unmute")
		*   command("volume", 0.5)      volume 0..1
		*   command("seek", 90)         seconds
		*/
		command(func, args = null) {
			const message = this.#encode(func, args);
			if (this.#canSend()) this.send(message);
			else this.#queue.push(message);
		}
		/** The OK.ru embed can receive once its page is loaded; the relay only once it has talked (it is our own page). */
		#canSend() {
			return this.#ready || this.#protocol === OkruProtocol.Embed && this.#loaded;
		}
		#encode(func, args) {
			if (this.#protocol === OkruProtocol.Relay) return {
				method: func,
				args
			};
			switch (func) {
				case "volume": return {
					action: "volume",
					value: args
				};
				case "seek": return {
					action: "seek",
					time: args
				};
				default: return { action: func };
			}
		}
		/**
		* Posts a message as it is. Embed: the OBJECT (the receiver reads `e.data.action`: a JSON string would give
		* `undefined` and be ignored). Relay: a JSON string. A string given by the caller is always sent untouched.
		*/
		send(message) {
			const payload = typeof message === "string" || this.#protocol === OkruProtocol.Embed ? message : JSON.stringify(message);
			this.#iframe.contentWindow?.postMessage(payload, this.#getTargetOrigin());
		}
		#getTargetOrigin() {
			try {
				return new URL(this.#iframe.src).origin;
			} catch {
				return "*";
			}
		}
	};
	// src/providers/okru/OkruView.js
	var CONTROLS_STYLE_ID$1 = "lp-okru-controls-style";
	var CONTROLS_CSS$1 = `iframe[data-lp-controls="off"]{pointer-events:none}`;
	/**
	* An Ok.ru iframe + its bridge. Ok.ru has no "load" command: loading = changing the src.
	* A list of videos is emulated here: the view moves through the ids and goes to the next one on `ended`.
	*/
	var OkruView = class extends MediaView {
		kind = "okru";
		togglePosition = "top-right";
		#createIframe;
		#urlBuilder;
		#bridge = null;
		/** @type {{ id: string, info: object|null }[]} a single video is a list of one */
		#items = [];
		#index = 0;
		#started = false;
		#controls;
		#autoAdvance;
		/**
		* @param {OkruEmbedSrcBuilder} options.urlBuilder
		* @param {(src: string) => HTMLIFrameElement} [options.createIframe] Required unless an iframe is adopted.
		* @param {HTMLIFrameElement} [options.iframe] An existing iframe to adopt.
		* @param {boolean} fullscreen
		* @param {boolean} controls
		*/
		constructor({ urlBuilder, createIframe = null, iframe = null, fullscreen = true, controls = true, autoAdvance = true }) {
			super();
			this.#urlBuilder = urlBuilder;
			this.#createIframe = createIframe;
			this.#controls = controls;
			this.#autoAdvance = autoAdvance;
			if (iframe) {
				const reloaded = !fullscreen && restrictIframeFullscreen(iframe);
				if (reloaded) iframe.src = iframe.src;
				this.#attach(iframe, false, { loaded: !reloaded });
			}
		}
		get canMute() {
			return true;
		}
		load(info, { autoplay = false, index = 0 } = {}) {
			this.#items = info instanceof VideoListInfo ? info.videoIds.map((id, i) => ({
				id,
				info: info.videos[i] ?? null
			})) : [{
				id: info.videoId,
				info
			}];
			this.#show(index, autoplay);
		}
		play() {
			if (!this.#started && this.#items.length) return this.#show(this.#index, true);
			this.#bridge?.command("play");
		}
		pause() {
			this.#bridge?.command("pause");
		}
		next() {
			this.#show(this.#index + 1, true);
		}
		previous() {
			this.#show(this.#index - 1, true);
		}
		playAt(index) {
			this.#show(index, true);
		}
		seekTo(seconds, { play = true } = {}) {
			if (this.#started && this.#bridge) {
				this.#bridge.command("seek", seconds);
				if (play) this.play();
				return;
			}
			const item = this.#items[this.#index];
			if (!item || !this.root) return;
			this.#started = false;
			this.#bridge.resetState();
			this.root.src = this.#urlBuilder.build({
				videoId: item.id,
				autoplay: play,
				startSeconds: seconds
			});
		}
		mute() {
			this.#bridge?.command("mute");
		}
		unmute() {
			this.#bridge?.command("unmute");
		}
		setVolume(volume) {
			this.#bridge?.command("volume", volume);
		}
		command(name, args = null) {
			if (!this.#bridge) return false;
			this.#bridge.command(name, args);
			return true;
		}
		dispose() {
			this.root?.removeAttribute("data-lp-controls");
			this.#bridge?.disconnect();
			this.#bridge = null;
			this.#items = [];
			this.#started = false;
			super.dispose();
		}
		#show(index, autoplay) {
			const item = this.#items[index];
			if (!item) return;
			this.#started = false;
			this.#index = index;
			const src = this.#urlBuilder.build({
				videoId: item.id,
				autoplay,
				startSeconds: item.info?.startSeconds
			});
			if (this.root) {
				this.#bridge.resetState();
				this.root.src = src;
			} else {
				if (!this.#createIframe) throw new Error("OkruView: createIframe is required when no iframe is adopted");
				this.#attach(this.#createIframe(src), true);
			}
			if (this.#items.length > 1) this.emit({
				type: "itemChange",
				index
			});
		}
		#attach(iframe, owned, { loaded = false } = {}) {
			if (!this.#controls) {
				injectStyles(CONTROLS_STYLE_ID$1, CONTROLS_CSS$1);
				iframe.setAttribute("data-lp-controls", "off");
			}
			this.setRoot(iframe, owned);
			this.#bridge = new OkruIframeBridge(iframe, { loaded });
			this.#bridge.subscribe((e) => this.#onBridgeEvent(e), { types: [
				OkruBridgeEvent.VideoPlay,
				OkruBridgeEvent.VideoPause,
				OkruBridgeEvent.VideoEnded,
				OkruBridgeEvent.MuteChange,
				OkruBridgeEvent.VolumeChange,
				OkruBridgeEvent.TimeUpdate,
				OkruBridgeEvent.Error
			] });
			this.#bridge.connect();
		}
		#onBridgeEvent(e) {
			switch (e.type) {
				case OkruBridgeEvent.VideoPlay:
					this.#started = true;
					return this.emit({
						type: "state",
						state: "playing",
						index: this.#index
					});
				case OkruBridgeEvent.VideoPause:
					this.#started = true;
					return this.emit({
						type: "state",
						state: "paused",
						index: this.#index
					});
				case OkruBridgeEvent.VideoEnded:
					this.#started = false;
					this.emit({
						type: "state",
						state: "ended",
						index: this.#index
					});
					if (this.#autoAdvance && this.#index + 1 < this.#items.length) this.next();
					return;
				case OkruBridgeEvent.VolumeChange:
				case OkruBridgeEvent.MuteChange: return this.emit({
					type: "sound",
					muted: e.muted,
					volume: e.volume
				});
				case OkruBridgeEvent.TimeUpdate: return this.emit({
					type: "time",
					time: e.time,
					duration: e.duration
				});
				case OkruBridgeEvent.Error: return this.emit({
					type: "error",
					error: new Error(e.message ?? "Ok.ru player error")
				});
			}
		}
	};
	// src/providers/okru/OkruProvider.js
	var OkruProvider = class extends MediaProvider {
		id = "okru";
		hosts = ["ok.ru", "odnoklassniki.ru"];
		#infoParser;
		#urlBuilder;
		#iframes;
		constructor({ infoParser = null, embedBaseUrl = null, urlBuilder = null, iframeFactory = null } = {}) {
			super();
			this.#infoParser = infoParser ?? new OkruInfoParser();
			this.#urlBuilder = urlBuilder ?? new OkruEmbedSrcBuilder({ relayBaseUrl: embedBaseUrl });
			this.#iframes = iframeFactory ?? new IframeFactory();
		}
		getInfoFromFrame(frame) {
			return this.#infoParser.parseFromFrame(frame);
		}
		getInfoFromLink(link) {
			return this.#infoParser.parseFromLink(link);
		}
		getInfoFromDefinition(definition) {
			if (!definition.url) definition.url = this.#infoParser.buildUrl(definition);
			return this.#infoParser.parseDefinition(definition);
		}
		createView({ iframe = null, fullscreen = true, controls = true, autoAdvance = true } = {}) {
			return new OkruView({
				urlBuilder: this.#urlBuilder,
				createIframe: (src) => this.#iframes.create("okru", src, { fullscreen }),
				iframe,
				fullscreen,
				controls,
				autoAdvance
			});
		}
	};
	// src/providers/youtube/YouTubeDataApi.js
	var YouTubeApiError = class extends Error {
		constructor(status, reason) {
			super(`YouTube API ${status}${reason ? ` (${reason})` : ""}`);
			this.name = "YouTubeApiError";
			this.status = status;
		}
	};
	/** ISO 8601 duration ("PT1H2M3S") to seconds. */
	function parseIsoDuration(iso) {
		if (!iso) return null;
		const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
		return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : null;
	}
	var snippetMeta = (s = {}) => {
		const channelId = s.videoOwnerChannelId ?? s.channelId ?? "";
		return {
			title: s.title ?? "",
			description: s.description ?? "",
			channel: s.videoOwnerChannelTitle ?? s.channelTitle ?? "",
			channelId,
			channelUrl: channelId ? `https://www.youtube.com/channel/${channelId}` : "",
			thumbnail: (s.thumbnails?.medium ?? s.thumbnails?.default)?.url ?? ""
		};
	};
	/** Reasons after which every call would fail too. A private playlist (403) must not disable the API for the other videos. */
	var DISABLING_REASONS = /* @__PURE__ */ new Set([
		"keyInvalid",
		"quotaExceeded",
		"dailyLimitExceeded",
		"rateLimitExceeded",
		"accessNotConfigured",
		"ipRefererBlocked"
	]);
	var YouTubeDataApi = class {
		#key;
		#fetch;
		#timeoutMs;
		#disabled = false;
		constructor({ apiKey, fetch = globalThis.fetch?.bind(globalThis), timeoutMs = 3e3 } = {}) {
			this.#key = apiKey;
			this.#fetch = fetch;
			this.#timeoutMs = timeoutMs;
		}
		/** False without a key, or once the API refused the key or the quota: no more calls are made. */
		get available() {
			return Boolean(this.#key) && !this.#disabled;
		}
		/** @returns {Promise>} video id -> meta. Private or deleted videos are absent. */
		async videos(ids) {
			if (!ids || ids.length === 0) return /* @__PURE__ */ new Map();
			const result = /* @__PURE__ */ new Map();
			for (let i = 0; i < ids.length; i += 50) {
				const data = await this.#get("videos", {
					part: "snippet,contentDetails",
					id: ids.slice(i, i + 50).join(",")
				});
				for (const v of data.items ?? []) result.set(v.id, {
					...snippetMeta(v.snippet),
					duration: parseIsoDuration(v.contentDetails?.duration)
				});
			}
			return result;
		}
		/** @returns {Promise<{ id: string, meta: object }[]>} in playlist order, at most `maxItems`. */
		async playlistItems(playlistId, maxItems = 200) {
			if (!playlistId) return [];
			const entries = [];
			let pageToken;
			do {
				const data = await this.#get("playlistItems", {
					part: "snippet",
					playlistId,
					maxResults: 50,
					pageToken
				});
				for (const it of data.items ?? []) entries.push({
					id: it.snippet.resourceId.videoId,
					meta: snippetMeta(it.snippet)
				});
				pageToken = data.nextPageToken;
			} while (pageToken && entries.length < maxItems);
			return entries.slice(0, maxItems);
		}
		async #get(path, params) {
			if (!this.available) throw new YouTubeApiError(0, "ApiDisabled");
			const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
			for (const [k, v] of Object.entries({
				...params,
				key: this.#key
			})) if (v != null) url.searchParams.set(k, v);
			const res = await this.#fetch(url, { signal: AbortSignal.timeout(this.#timeoutMs) });
			if (!res.ok) {
				const reason = (await res.json().catch(() => null))?.error?.errors?.[0]?.reason;
				if (res.status === 401 || res.status === 429 || DISABLING_REASONS.has(reason)) this.#disabled = true;
				throw new YouTubeApiError(res.status, reason);
			}
			return res.json();
		}
	};
	// src/providers/youtube/YouTubeMetaResolver.js
	var DAY = 864e5;
	/** The fields of an item the API can give (the same names as the VideoInfo getters). */
	var FIELDS = [
		"title",
		"description",
		"channel",
		"channelUrl",
		"thumbnail",
		"duration"
	];
	var fieldsOf = (source = {}) => Object.fromEntries(FIELDS.map((f) => [f, source[f]]));
	var fillMeta = (metaBase, metaFetched = {}) => {
		const result = { ...metaBase };
		for (const f of FIELDS) if (!isEmpty(metaFetched[f])) result[f] = metaFetched[f];
		return result;
	};
	/** "PL123#3": the id given to a playlist item whose id is unknown (see applyItems). */
	var isPlaceholder = (id) => typeof id === "string" && id.includes("#");
	/**
	* Completes the metadata of a YouTube video, list or playlist (panel, page sections...).
	* Order: what is declared (data-videos, code definitions) > YouTube Data API (cached) > fallback title ("Video 1"...).
	*
	* It only works when a REQUIRED field is empty (`required`, the title by default) unless `force` is given:
	* everything declared is then left alone and every other empty field is filled from the API too
	* (description, channel, channelUrl, thumbnail, duration).
	* Without `api` (no key, or refused) a list only gets the fallback title, and a single video gets nothing
	* (a fallback title would hide the real one later). Never rejects.
	*
	* Its result is applied by applyItems() (lists, metaMerge.js) or applyDefinition() (single video).
	*/
	var YouTubeMetaResolver = class {
		#api;
		#cache;
		#videoTtlMs;
		#playlistTtlMs;
		#fallbackTitle;
		#required;
		/**
		* @param {object} [options]
		* @param {YouTubeDataApi|null} [options.api] null: the API is never called.
		* @param {{ get(key): any, set(key, value, ttlMs): void }|null} [options.cache]
		* @param {number} [options.videoTtlMs] Video titles rarely change.
		* @param {number} [options.playlistTtlMs] A playlist content changes more often.
		* @param {(index: number) => string} [options.fallbackTitle] Title of a list item that is still without one.
		* @param {string[]} [options.required] The fields that must not stay empty (names of VideoInfo getters):
		*   when one is empty the API is asked. Add "description", "channel"... to complete a video that already has a title.
		*/
		constructor({ api = null, cache = null, videoTtlMs = 7 * DAY, playlistTtlMs = DAY, fallbackTitle = (i) => `Video ${i + 1}`, required = ["title"] } = {}) {
			this.#api = api;
			this.#cache = cache;
			this.#videoTtlMs = videoTtlMs;
			this.#playlistTtlMs = playlistTtlMs;
			this.#fallbackTitle = fallbackTitle;
			this.#required = required;
		}
		/**
		* @param {VideoInfo|VideoListInfo|PlaylistInfo} info
		* @param {{ force?: boolean }} [options] force: ask even when nothing required is missing. Declared values are
		*   still never overwritten.
		* @returns {Promise<object[]|null>} Items [{ id, title, description, channel, channelUrl, thumbnail, duration }]
		*   (one item for a single video), or null when there is nothing to do (not YouTube, or nothing required is
		*   missing, or the API has nothing).
		*/
		async resolve(info, { force = false } = {}) {
			if (info.provider !== "youtube") return null;
			return info.isPlaylist ? this.#resolveList(info, force) : this.#resolveVideo(info, force);
		}
		async #resolveVideo(info, force) {
			const declared = fieldsOf(info);
			if (!force && this.#isComplete(declared)) return null;
			if (!this.#api?.available) return null;
			let meta;
			try {
				meta = (await this.#videosMeta([info.videoId])).get(info.videoId);
			} catch (error) {
				console.warn("[YouTubeMetaResolver] API failed:", error.message);
				return null;
			}
			return meta ? [{
				id: info.videoId,
				...fillMeta(declared, meta)
			}] : null;
		}
		async #resolveList(info, force) {
			const declared = info.videos.map((v) => ({
				id: v.videoId,
				meta: fieldsOf(v)
			}));
			if (!force && declared.length > 0 && declared.every((d) => this.#isComplete(d.meta))) return null;
			let fetched = [];
			if (this.#api?.available) try {
				fetched = await this.#fetchEntries(info);
			} catch (error) {
				console.warn("[YouTubeMetaResolver] API failed, defaults used:", error.message);
			}
			return this.#merge(this.#base(info, declared, fetched), fetched);
		}
		#isComplete(meta) {
			return this.#required.every((field) => !isEmpty(meta[field]));
		}
		async #fetchEntries(info) {
			if (info.playlistId) return this.#playlistEntries(info.playlistId);
			const meta = await this.#videosMeta(info.videoIds);
			return info.videoIds.filter((id) => meta.has(id)).map((id) => ({
				id,
				meta: meta.get(id)
			}));
		}
		/** Cache per video: two lists (or a list and a single video) sharing videos do not pay twice. */
		async #videosMeta(ids) {
			const result = /* @__PURE__ */ new Map();
			const missing = [];
			for (const id of ids) {
				const hit = this.#cache?.get(`video:v2:${id}`);
				if (hit) result.set(id, hit);
				else missing.push(id);
			}
			if (missing.length) for (const [id, meta] of await this.#api.videos(missing)) {
				result.set(id, meta);
				this.#cache?.set(`video:v2:${id}`, meta, this.#videoTtlMs);
			}
			return result;
		}
		async #playlistEntries(playlistId) {
			const key = `playlist:v2:${playlistId}`;
			const hit = this.#cache?.get(key);
			if (hit) return hit;
			const entries = await this.#api.playlistItems(playlistId);
			if (entries.length) this.#cache?.set(key, entries, this.#playlistTtlMs);
			return entries;
		}
		/** The items to complete, in the order of the panel: declared, else the ids of a list (all of them), else what the API says. */
		#base(info, declared, fetched) {
			if (declared.length) return declared;
			if (info.videoIds?.length) return info.videoIds.map((id) => ({
				id,
				meta: {}
			}));
			return fetched;
		}
		#merge(base, fetched) {
			const byId = new Map(fetched.map((entry) => [entry.id, entry.meta]));
			return base.map(({ id, meta }, index) => {
				const entry = byId.has(id) ? {
					id,
					meta: byId.get(id)
				} : isPlaceholder(id) ? fetched[index] : null;
				const filled = fillMeta(meta, entry?.meta);
				return {
					id: entry?.id ?? id,
					...filled,
					title: filled.title || this.#fallbackTitle(index)
				};
			});
		}
	};
	// src/ui/panel/groupBySeason.js
	var SEASON_RE = /\b(?:saison|season)\s*0*(\d{1,3})\b|\bs0*(\d{1,2})(?:\b|(?=e\d))/i;
	/**
	* Splits the items into seasons: [{ label, start, end }] (end exclusive), or null when grouping is useless.
	* @param {Array} items Items with `item.title`.
	* @param {number[]|null} counts Explicit number of items per season; when absent, "Season 2" / "S02E05" are read from the titles.
	*/
	function groupBySeason(items, counts = null) {
		const n = items.length;
		if (counts?.length) {
			const groups = [];
			let start = 0;
			counts.forEach((count, i) => {
				if (start < n) {
					groups.push({
						label: `Season ${i + 1}`,
						start,
						end: Math.min(start + count, n)
					});
					start += count;
				}
			});
			if (start < n) groups.push({
				label: "Other",
				start,
				end: n
			});
			return groups.length > 1 ? groups : null;
		}
		const seasons = items.map((item) => {
			const match = SEASON_RE.exec(item.title ?? "");
			return match ? +(match[1] || match[2]) : null;
		});
		const first = seasons.find((season) => season !== null);
		if (first === void 0) return null;
		let current = first > 1 ? 1 : null;
		const groups = [];
		seasons.forEach((season, i) => {
			if (season !== null) current = season;
			const last = groups[groups.length - 1];
			if (last && last.key === current) last.end = i + 1;
			else groups.push({
				key: current,
				label: current === null ? "Other" : `Season ${current}`,
				start: i,
				end: i + 1
			});
		});
		return groups.length > 1 ? groups : null;
	}
	// src/ui/panel/GroupRenderer.js
	/** The head of a season: the button that folds / unfolds it. */
	var GroupRenderer = class {
		render({ label, count, collapsed }) {
			const head = document.createElement("button");
			head.type = "button";
			head.className = "lp-group-head";
			head.textContent = `${label} · ${count}`;
			head.dataset.lpAction = "toggle-group";
			head.setAttribute("aria-expanded", String(!collapsed));
			return head;
		}
	};
	// src/ui/panel/HeaderRenderer.js
	/**
	* The panel reacts to `data-lp-action` on any element of its content, so a custom renderer only has to set it:
	*   "close"         hides the panel
	*   "toggle-group"  folds / unfolds the season the element belongs to
	* and to `data-index` on an item (selects it).
	*/
	var HeaderRenderer = class {
		render({ count, canClose }) {
			const head = document.createElement("div");
			head.className = "lp-head";
			const title = document.createElement("span");
			title.className = "lp-head-title";
			title.textContent = `Playlist · ${count}`;
			head.append(title);
			if (canClose) {
				const close = document.createElement("button");
				close.type = "button";
				close.className = "lp-close";
				close.textContent = "»";
				close.title = "Hide playlist";
				close.setAttribute("aria-label", "Hide playlist");
				close.dataset.lpAction = "close";
				head.append(close);
			}
			return head;
		}
	};
	// src/ui/panel/ToggleRenderer.js
	var ToggleRenderer = class {
		/** @param {{ position?: string | object }} options Default position, used when the panel does not give one. */
		constructor({ position = "top-right" } = {}) {
			this.defaultPosition = position;
		}
		render({ position = this.defaultPosition } = {}) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "lp-toggle";
			button.textContent = "☰";
			button.title = "Show playlist";
			button.setAttribute("aria-label", "Show playlist");
			if (typeof position === "string") button.dataset.pos = position;
			else Object.assign(button.style, position);
			return button;
		}
		update(button, open) {
			const label = open ? "Hide playlist" : "Show playlist";
			button.title = label;
			button.setAttribute("aria-label", label);
		}
	};
	// src/ui/ThumbnailService.js
	var ThumbnailService = class {
		#pending = /* @__PURE__ */ new Map();
		/** @param {{ createImage?: () => HTMLImageElement }} options Injectable for tests. */
		constructor({ createImage = () => new Image() } = {}) {
			this.createImage = createImage;
		}
		resolve(url) {
			if (!url) return Promise.resolve(null);
			if (!this.#pending.has(url)) this.#pending.set(url, this.#load(url));
			return this.#pending.get(url);
		}
		#load(url) {
			return new Promise((resolve) => {
				const image = this.createImage();
				image.onload = () => resolve(url);
				image.onerror = () => resolve(null);
				image.src = url;
			});
		}
	};
	// src/ui/panel/ItemRenderer.js
	function safeHttpUrl(value) {
		const raw = String(value ?? "").trim();
		if (!raw) return null;
		try {
			const u = new URL(raw, globalThis.location?.href);
			return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
		} catch {
			return null;
		}
	}
	var ItemRenderer = class {
		constructor(thumbnails = null) {
			this._thumbnails = thumbnails ?? new ThumbnailService();
		}
		render(item, index, isCurrent = false) {
			const title = decodeEntities(item.title) || `Video ${index + 1}`;
			const row = document.createElement("div");
			row.className = "lp-item";
			row.dataset.index = String(index);
			row.title = title;
			row.tabIndex = 0;
			row.setAttribute("role", "button");
			if (isCurrent) {
				row.dataset.current = "";
				row.setAttribute("aria-current", "true");
			}
			const text = document.createElement("div");
			text.className = "lp-info";
			const titleEl = document.createElement("div");
			titleEl.className = "lp-title";
			titleEl.textContent = title;
			text.append(titleEl);
			if (item.channel) {
				const href = safeHttpUrl(item.channelUrl);
				const chan = document.createElement(href ? "a" : "div");
				chan.className = "lp-chan";
				chan.textContent = decodeEntities(item.channel);
				if (href) {
					chan.href = href;
					chan.target = "_blank";
					chan.rel = "noopener noreferrer";
					chan.addEventListener("click", (e) => e.stopPropagation());
				}
				text.append(chan);
			}
			if (item.thumbnail) {
				const thumb = document.createElement("div");
				thumb.className = "lp-thumb";
				thumb.dataset.state = "loading";
				const image = document.createElement("img");
				image.alt = "";
				image.loading = "lazy";
				new Promise((resolve) => resolve(this._thumbnails.resolve(item.thumbnail))).catch(() => null).then((url) => {
					if (url) {
						image.src = url;
						thumb.dataset.state = "loaded";
					} else {
						image.remove();
						thumb.dataset.state = "error";
					}
				});
				const tn = document.createElement("span");
				tn.className = "lp-tn";
				tn.textContent = String(index + 1);
				thumb.append(image, tn);
				row.append(thumb, text);
			} else {
				const num = document.createElement("span");
				num.className = "lp-num";
				num.textContent = String(index + 1).padStart(2, "0");
				row.append(num, text);
			}
			return row;
		}
	};
	// src/ui/panel/PanelRenderer.js
	var PANEL_CSS = `
:where(.lp-panel){
  --_bg:var(--lp-bg,#0f0f0f);--_line:var(--lp-border,rgba(255,255,255,.1));--_hover:var(--lp-hover,rgba(255,255,255,.1));
  --_text:var(--lp-text,#f1f1f1);--_text-on:var(--lp-text-active,#fff);--_muted:var(--lp-muted,#aaa);
  --_accent:var(--lp-accent,#3ea6ff);
  --_head:var(--lp-head-bg,#212121);--_current:var(--lp-current-bg,rgba(255,255,255,.18));--_thumb:var(--lp-thumb-bg,#272727);
  inset:0 0 0 auto;z-index:var(--lp-z,999);width:var(--lp-w,176px);max-width:70%;
  background:var(--_bg);border-left:1px solid var(--_line);box-shadow:-8px 0 24px rgba(0,0,0,.35);color:var(--_text);
  font:12px var(--lp-font,Roboto,Arial,sans-serif);transition:transform .2s}
:where([data-lp-theme=light] .lp-panel){
  --_bg:var(--lp-bg,#fff);--_line:var(--lp-border,rgba(0,0,0,.1));--_hover:var(--lp-hover,rgba(0,0,0,.05));
  --_text:var(--lp-text,#0f0f0f);--_text-on:var(--lp-text-active,#0f0f0f);--_muted:var(--lp-muted,#606060);
  --_accent:var(--lp-accent,#065fd4);
  --_head:var(--lp-head-bg,#f2f2f2);--_current:var(--lp-current-bg,rgba(0,0,0,.1));--_thumb:var(--lp-thumb-bg,#e5e5e5)}
:where(.lp-panel[data-open=false]){transform:translateX(100%);visibility:hidden}
:where(.lp-scroll){position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(128,128,128,.5) transparent}

:where(.lp-handle){position:absolute;top:0;bottom:0;left:-5px;z-index:2;width:10px;cursor:col-resize;touch-action:none}
:where(.lp-handle)::after{content:"";position:absolute;top:0;bottom:0;left:4px;width:2px;background:var(--_accent);opacity:0;transition:opacity .15s}
:where(.lp-handle:hover,.lp-handle:focus-visible,[data-lp-resizing] .lp-handle)::after{opacity:.8}
:where(.lp-thumb[data-state=error])::after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-style:solid;border-width:8px 0 8px 14px;border-color:transparent transparent transparent var(--_muted);opacity:.5}

/* Header */
:where(.lp-head){position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 8px 12px 16px;background:var(--_head);border-bottom:1px solid var(--_line);color:var(--_text-on);font-size:16px}
:where(.lp-head-title){font-weight:700;line-height:1.3}
:where(.lp-close){position:relative;width:36px;height:36px;padding:0;cursor:pointer;border:0;border-radius:50%;background:transparent;color:var(--_text-on);font-size:0}
:where(.lp-close)::before,:where(.lp-close)::after{content:"";position:absolute;left:50%;top:50%;width:16px;height:2px;border-radius:1px;background:currentColor}
:where(.lp-close)::before{transform:translate(-50%,-50%) rotate(45deg)}
:where(.lp-close)::after{transform:translate(-50%,-50%) rotate(-45deg)}

/* Items: room on the left for the number / the "now playing" triangle */
:where(.lp-item){position:relative;display:flex;align-items:center;gap:10px;padding:4px 12px 4px 28px;cursor:pointer;user-select:none}
:where(.lp-item:hover){background:var(--_hover)}
:where(.lp-item[data-current]){background:var(--_current)}
:where(.lp-info){flex:1;min-width:0}
:where(.lp-title){display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-size:14px;font-weight:500;line-height:1.35;color:var(--_text-on)}
:where(.lp-chan,.lp-dur){margin-top:2px;font-size:12px;color:var(--_muted)}

/* Channel link */
:where(a.lp-chan){text-decoration:none;display:inline-block}

/* Number: left of the thumbnail (or of the text when there is no thumbnail) */
:where(.lp-num){min-width:16px;margin:0 -4px 0 -22px;font-size:12px;text-align:center;color:var(--_muted)}
:where(.lp-thumb){position:relative;width:96px;height:54px;flex-shrink:0;border-radius:8px;background:var(--_thumb)}
:where(.lp-thumb img){display:block;width:100%;height:100%;border-radius:8px;object-fit:cover}
:where(.lp-tn){position:absolute;left:-22px;top:50%;width:16px;transform:translateY(-50%);font-size:12px;text-align:center;color:var(--_muted)}

/* The playing item shows a triangle instead of its number */
:where(.lp-item[data-current] .lp-num,.lp-item[data-current] .lp-tn){font-size:0;color:var(--_text-on)}
:where(.lp-item[data-current] .lp-num,.lp-item[data-current] .lp-tn)::before{content:"";display:block;margin:0 auto;border-style:solid;border-width:5px 0 5px 8px;border-color:transparent transparent transparent currentColor}

/* Duration badge (<span class="lp-time"> inside .lp-thumb) */
:where(.lp-time){position:absolute;right:4px;bottom:4px;padding:1px 4px;border-radius:4px;background:rgba(0,0,0,.8);color:#fff;font:500 12px/1.3 var(--lp-font,Roboto,Arial,sans-serif)}

/* Seasons */
:where(.lp-group-head){display:flex;align-items:center;justify-content:space-between;width:100%;padding:12px 16px;border:0;border-bottom:1px solid var(--_line);background:transparent;color:var(--_text-on);font:inherit;font-size:14px;font-weight:700;text-align:left;cursor:pointer;user-select:none}
:where(.lp-group-head:hover){background:var(--_hover)}
:where(.lp-group-head)::after{content:"";width:7px;height:7px;margin-left:12px;border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg);transition:transform .15s}
:where(.lp-group-head[aria-expanded=false])::after{transform:translateY(1px) rotate(-45deg)}
:where(.lp-group[data-collapsed] .lp-group-items){display:none}

/* ── Toggle button (same style as .lp-fullscreen-button) ── */
:where(.lp-toggle){position:absolute;z-index:calc(var(--lp-z,999) + 1);width:36px;height:36px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:var(--lp-toggle-bg,rgba(33,33,33,.85));color:var(--lp-toggle-color,#fff);font-size:18px;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s,right .2s}
:where(.lp-toggle[data-pos=top-right]){top:8px;right:60px}
:where(.lp-toggle[data-pos=bottom-left]){left:140px;bottom:20px}
/* open panel: the right-anchored toggle moves to the left of the panel */
:where(.lp-toggle[data-pos=top-right][data-open=true]){right:calc(var(--lp-w,176px) + 8px)}
:where(.lp-host:hover .lp-toggle,.lp-toggle:focus-visible){opacity:1}
@media(hover:none){:where(.lp-toggle){opacity:1}}

@supports (anchor-name:--a){
  :where(.lp-host[data-lp-anchored] .lp-panel){
    position-anchor:var(--lp-anchor);
    top:anchor(top,0px);bottom:anchor(bottom,0px);right:anchor(right,0px);left:auto;
    max-width:calc(anchor-size(width,100%) * .7);
    position-visibility:anchors-visible}
  :where(.lp-host[data-lp-anchored] .lp-toggle){position-anchor:var(--lp-anchor);position-visibility:anchors-visible}
  :where(.lp-host[data-lp-anchored] .lp-toggle[data-pos=top-right]){top:calc(anchor(top,0px) + 8px);right:calc(anchor(right,0px) + 60px)}
  :where(.lp-host[data-lp-anchored] .lp-toggle[data-pos=top-right][data-open=true]){right:calc(anchor(right,0px) + var(--lp-w,176px) + 8px)}
  :where(.lp-host[data-lp-anchored] .lp-toggle[data-pos=bottom-left]){left:calc(anchor(left,0px) + 140px);bottom:calc(anchor(bottom,0px) + 20px)}
}

/* ── Protection against page styles ── */
.lp-host .lp-panel button.lp-close{padding:0;border:0;border-radius:50%;background:transparent;color:var(--_text-on);font:inherit;font-size:0;line-height:1;box-shadow:none;transform:none;transition:background-color .15s}
.lp-host .lp-panel button.lp-close:hover{background:var(--_hover)}
.lp-host .lp-panel button.lp-group-head{padding:12px 16px;border:0;border-bottom:1px solid var(--_line);border-radius:0;background:transparent;color:var(--_text-on);font:inherit;font-size:14px;font-weight:700;line-height:normal;box-shadow:none;transform:none;transition:none}
.lp-host .lp-panel button.lp-group-head:hover{background:var(--_hover)}
.lp-host .lp-panel a.lp-chan{color:var(--_muted);text-decoration:none}
.lp-host .lp-panel a.lp-chan:hover{color:var(--_text-on);text-decoration:underline}
.lp-host .lp-panel :is(.lp-item,.lp-group-head,.lp-close):focus-visible{outline:2px solid var(--_accent);outline-offset:-2px}
.lp-host .lp-panel .lp-handle:focus-visible{outline:none}

/* Toggle: protection (identical to the fullscreen button) */
.lp-toggle.lp-toggle{padding:0;border:0;border-radius:50%;background:var(--lp-toggle-bg,rgba(33,33,33,.85));color:var(--lp-toggle-color,#fff);font:inherit;font-size:18px;line-height:1;box-shadow:none;transform:none;transition:opacity .15s,right .2s}
.lp-toggle.lp-toggle:focus-visible{outline:2px solid var(--lp-accent,#3ea6ff);outline-offset:2px}
`;
	function ensureRelative(el) {
		if (getComputedStyle(el).position === "static") el.style.position = "relative";
	}
	var CAN_ANCHOR = globalThis.CSS?.supports?.("anchor-name", "--a") ?? false;
	var anchorId = 0;
	var PanelRenderer = class {
		#host = null;
		#iframe = null;
		#panel = null;
		#scroll = null;
		#handle = null;
		#toggle = null;
		#info = null;
		#onSelectItem = null;
		#open = null;
		#current = null;
		#collapsed = null;
		#width = 176;
		#defaultWidth = 176;
		#anchorName = null;
		#itemRenderer = null;
		#headerRenderer = null;
		#toggleRenderer = null;
		#groupRenderer = null;
		#revealRaf = 0;
		#minWidth = 176;
		#options = {
			handleWidth: 10,
			header: true,
			open: true,
			togglePosition: void 0,
			seasons: true
		};
		constructor(options = {}, itemRenderer = null, headerRenderer = null, toggleRenderer = null, groupRenderer = null, thumbnails = null) {
			if (options.handleWidth) this.#options.handleWidth = options.handleWidth;
			if (options.header === false) this.#options.header = false;
			if (options.open !== void 0) this.#options.open = Boolean(options.open);
			if (options.togglePosition !== void 0) this.#options.togglePosition = options.togglePosition;
			if (options.seasons !== void 0) this.#options.seasons = options.seasons;
			this.#itemRenderer = itemRenderer ?? new ItemRenderer(thumbnails);
			this.#headerRenderer = headerRenderer ?? new HeaderRenderer();
			this.#toggleRenderer = toggleRenderer ?? new ToggleRenderer();
			this.#groupRenderer = groupRenderer ?? new GroupRenderer();
		}
		render({ host = null, iframe = null, info, current = null, onSelectItem = null, widths = null, togglePosition = this.#options.togglePosition }) {
			host = host ?? iframe?.parentElement;
			if (!host) throw new Error("[PanelRenderer] host or an attached iframe is required");
			if (this.#host && this.#host !== host) this.clear();
			iframe = iframe ?? this.#iframe;
			this.injectPanelStyles();
			const items = info.videos ?? [info];
			this.#host = host;
			this.#info = info;
			this.#onSelectItem = onSelectItem;
			this.#current = current ?? info.index ?? null;
			const hasThumb = items.some((item) => item.thumbnail);
			this.#minWidth = hasThumb ? 250 : 176;
			this.#defaultWidth = hasThumb ? 280 : 200;
			this.#setupHost(host);
			this.#setupAnchor(iframe);
			const saved = Number(widths?.get());
			this.#setWidth(saved > 0 ? saved : this.#panel ? this.#width : this.#defaultWidth);
			this.#ensurePanel();
			this.#ensureResizeHandle(widths);
			this.#fillPanel(items);
			this.#ensureToggle(togglePosition);
			this.#setOpen(this.#open ?? this.#options.open);
			this.#placeAfterIframe();
		}
		injectPanelStyles() {
			injectStyles("lp-panel-styles", PANEL_CSS);
		}
		/** Marks the item that is playing, without drawing the panel again. */
		setCurrent(index, iframe = this.#iframe) {
			if (this.#host && iframe !== this.#iframe) {
				this.#setupAnchor(iframe);
				this.#placeAfterIframe();
			}
			this.#current = index;
			if (!this.#scroll) return;
			for (const row of this.#scroll.querySelectorAll("[data-index]")) {
				const isCurrent = Number(row.dataset.index) === index;
				row.toggleAttribute("data-current", isCurrent);
				if (isCurrent) {
					row.setAttribute("aria-current", "true");
					const group = row.closest(".lp-group");
					if (group?.hasAttribute("data-collapsed")) this.#setCollapsed(group, false);
					this.#reveal(row);
				} else row.removeAttribute("aria-current");
			}
		}
		clear() {
			cancelAnimationFrame(this.#revealRaf);
			this.#revealRaf = 0;
			this.#releaseAnchor();
			this.#panel?.remove();
			this.#panel = null;
			this.#scroll = null;
			this.#handle = null;
			this.#toggle?.remove();
			this.#toggle = null;
			this.#open = null;
			this.#current = null;
			this.#collapsed = null;
			this.#host?.style.removeProperty("--lp-w");
			this.#host?.style.removeProperty("--lp-panel-w");
			this.#host?.classList.remove("lp-host");
			this.#host = null;
			this.#iframe = null;
		}
		destroy() {
			this.clear();
		}
		#setupHost(host) {
			host.classList.add("lp-host");
			ensureRelative(host);
		}
		#setupAnchor(iframe) {
			if (this.#iframe && this.#iframe !== iframe) this.#iframe.style.removeProperty("anchor-name");
			this.#iframe = iframe;
			if (!iframe || !CAN_ANCHOR) {
				this.#host.style.removeProperty("--lp-anchor");
				delete this.#host.dataset.lpAnchored;
				return;
			}
			const name = this.#anchorName ??= `--lp-a${++anchorId}`;
			iframe.style.setProperty("anchor-name", name);
			this.#host.style.setProperty("--lp-anchor", name);
			this.#host.dataset.lpAnchored = "";
		}
		#releaseAnchor() {
			this.#iframe?.style.removeProperty("anchor-name");
			this.#host?.style.removeProperty("--lp-anchor");
			if (this.#host) delete this.#host.dataset.lpAnchored;
		}
		#setWidth(px) {
			const box = this.#iframe?.offsetWidth || this.#host?.clientWidth || 0;
			const min = this.#minWidth;
			const max = box ? Math.max(min, box * .7) : Infinity;
			const width = Math.max(min, Math.min(max, Math.round(px)));
			this.#host?.style.setProperty("--lp-w", `${width}px`);
			this.#width = width;
			this.#syncOffset();
			return width;
		}
		/** Visible width of the panel (0 when closed), for what has to stay beside it (the fullscreen button). */
		#syncOffset() {
			this.#host?.style.setProperty("--lp-panel-w", this.#open === false ? "0px" : `${this.#width}px`);
		}
		#ensureResizeHandle(widths) {
			if (this.#handle) return;
			const handle = document.createElement("div");
			handle.className = "lp-handle";
			const w = this.#options.handleWidth;
			Object.assign(handle.style, {
				position: "absolute",
				top: "0",
				bottom: "0",
				left: `${-w / 2}px`,
				width: `${w}px`
			});
			handle.tabIndex = 0;
			handle.title = "Drag to resize (double-click to reset)";
			handle.setAttribute("role", "separator");
			handle.setAttribute("aria-orientation", "vertical");
			let drag = null;
			handle.onpointerdown = (e) => {
				if (e.button !== 0) return;
				drag = {
					startX: e.clientX,
					startWidth: this.#width
				};
				handle.setPointerCapture?.(e.pointerId);
				this.#host.dataset.lpResizing = "";
				this.#host.style.userSelect = "none";
				this.#host.style.cursor = "col-resize";
				if (this.#iframe) this.#iframe.style.pointerEvents = "none";
				e.preventDefault();
			};
			handle.onpointermove = (e) => {
				if (!drag) return;
				this.#setWidth(drag.startWidth + (drag.startX - e.clientX));
			};
			const endDrag = () => {
				if (!drag) return;
				drag = null;
				delete this.#host.dataset.lpResizing;
				this.#host.style.userSelect = "";
				this.#host.style.cursor = "";
				if (this.#iframe) this.#iframe.style.pointerEvents = "";
				widths?.set(this.#width);
			};
			handle.onpointerup = endDrag;
			handle.onpointercancel = endDrag;
			handle.ondblclick = () => {
				this.#setWidth(this.#defaultWidth);
				widths?.clear();
			};
			handle.onkeydown = (e) => {
				if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
				e.preventDefault();
				const delta = e.key === "ArrowLeft" ? 16 : -16;
				this.#setWidth(this.#width + delta);
				widths?.set(this.#width);
			};
			this.#handle = handle;
			this.#panel.appendChild(handle);
		}
		#ensurePanel() {
			if (this.#panel) return;
			const panel = document.createElement("div");
			panel.className = "lp-panel";
			panel.style.position = "absolute";
			const scroll = document.createElement("div");
			scroll.className = "lp-scroll";
			panel.appendChild(scroll);
			panel.addEventListener("click", (event) => this.#onClick(event));
			panel.addEventListener("keydown", (event) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				const row = event.target.closest?.("[data-index]");
				if (!row) return;
				event.preventDefault();
				this.#select(Number(row.dataset.index));
			});
			this.#panel = panel;
			this.#scroll = scroll;
			this.#host.appendChild(panel);
		}
		#onClick(event) {
			const action = event.target.closest?.("[data-lp-action]");
			if (action?.dataset.lpAction === "close") {
				this.#setOpen(false);
				this.#toggle?.focus();
				return;
			}
			if (action?.dataset.lpAction === "toggle-group") {
				const group = action.closest(".lp-group");
				if (group) this.#setCollapsed(group, !group.hasAttribute("data-collapsed"));
				return;
			}
			const row = event.target.closest?.("[data-index]");
			if (row) this.#select(Number(row.dataset.index));
		}
		#select(index) {
			this.#onSelectItem?.(index, this.#info);
		}
		#placeAfterIframe() {
			const f = this.#iframe;
			if (!f || !this.#host.contains(f)) return;
			for (const el of [this.#panel, this.#toggle]) if (el && f.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) this.#host.appendChild(el);
		}
		#fillPanel(items) {
			const scroll = this.#scroll;
			scroll.replaceChildren();
			if (this.#options.header) scroll.appendChild(this.#headerRenderer.render({
				count: items.length,
				canClose: true
			}));
			const seasons = this.#options.seasons;
			const groups = seasons === false ? null : groupBySeason(items, Array.isArray(seasons) ? seasons : null);
			if (!groups) for (let index = 0; index < items.length; index++) scroll.appendChild(this.#renderItem(items, index));
			else {
				if (this.#collapsed === null) {
					const at = this.#current ?? 0;
					this.#collapsed = new Set(groups.filter((g) => at < g.start || at >= g.end).map((g) => g.label));
				}
				for (const { label, start, end } of groups) {
					const collapsed = this.#collapsed.has(label);
					const group = document.createElement("div");
					group.className = "lp-group";
					group.dataset.label = label;
					if (collapsed) group.dataset.collapsed = "";
					const body = document.createElement("div");
					body.className = "lp-group-items";
					for (let index = start; index < end; index++) body.appendChild(this.#renderItem(items, index));
					group.append(this.#groupRenderer.render({
						label,
						count: end - start,
						collapsed
					}), body);
					scroll.appendChild(group);
				}
			}
			if (this.#current != null) {
				const row = this.#scroll.querySelector(`[data-index="${this.#current}"]`);
				if (row) {
					const group = row.closest(".lp-group");
					if (group?.hasAttribute("data-collapsed")) this.#setCollapsed(group, false);
					cancelAnimationFrame(this.#revealRaf);
					this.#revealRaf = requestAnimationFrame(() => this.#reveal(row));
				}
			}
		}
		#renderItem(items, index) {
			return this.#itemRenderer.render(items[index], index, index === this.#current);
		}
		#setCollapsed(group, collapsed) {
			group.toggleAttribute("data-collapsed", collapsed);
			group.querySelector("[data-lp-action=toggle-group]")?.setAttribute("aria-expanded", String(!collapsed));
			if (collapsed) this.#collapsed?.add(group.dataset.label);
			else this.#collapsed?.delete(group.dataset.label);
		}
		/**
		* Scrolls the LIST so that the row is visible. Not scrollIntoView(): it also scrolls every scrollable
		* ancestor, the page included, and jumps to the iframe whenever a panel updates (several frames on the page).
		*/
		#reveal(row) {
			const scroll = this.#scroll;
			if (!scroll || !row) return;
			const box = scroll.getBoundingClientRect();
			if (!box.height) return;
			const rect = row.getBoundingClientRect();
			const head = scroll.querySelector(".lp-head")?.offsetHeight ?? 0;
			const top = box.top + head;
			if (rect.top < top) scroll.scrollTop -= top - rect.top;
			else if (rect.bottom > box.bottom) scroll.scrollTop += rect.bottom - box.bottom;
		}
		#ensureToggle(position) {
			if (this.#toggle) {
				if (typeof position === "string") this.#toggle.dataset.pos = position;
				return;
			}
			const toggle = this.#toggleRenderer.render({ position });
			toggle.addEventListener("click", () => this.#setOpen(!this.#open));
			this.#toggle = toggle;
			this.#host.appendChild(toggle);
		}
		#setOpen(open) {
			this.#open = open;
			this.#syncOffset();
			if (this.#panel) this.#panel.dataset.open = String(open);
			const toggle = this.#toggle;
			if (toggle) {
				toggle.dataset.open = String(open);
				toggle.setAttribute("aria-expanded", String(open));
				this.#toggleRenderer.update?.(toggle, open);
			}
		}
	};
	// src/ui/tooltip/TooltipRenderer.js
	/** Default Renderer mis à jour avec le nouveau design */
	var TooltipRenderer = class {
		render() {
			const tip = document.createElement("div");
			tip.className = "lp-tip";
			const loader = document.createElement("div");
			loader.className = "lp-tip-loader";
			const img = document.createElement("img");
			img.alt = "";
			const play = document.createElement("div");
			play.className = "lp-tip-play";
			const span = document.createElement("span");
			span.className = "lp-tip-title";
			tip.append(loader, img, play, span);
			return tip;
		}
		onShow(tip, { title, provider }) {
			const [loader, img] = tip.children;
			tip.dataset.provider = provider.id ?? "";
			tip.dataset.name = provider.name ?? "";
			tip.classList.remove("lp-nothumb");
			tip.lastChild.textContent = title;
			loader.hidden = false;
			img.hidden = true;
			img.removeAttribute("src");
		}
		onLoading(tip) {
			const [loader] = tip.children;
			loader.hidden = false;
		}
		onThumbLoaded(tip, url) {
			const [loader, img] = tip.children;
			loader.hidden = true;
			img.src = url;
			img.hidden = false;
		}
		onFallback(tip) {
			const [loader] = tip.children;
			loader.hidden = true;
			tip.classList.add("lp-nothumb");
		}
	};
	// src/ui/tooltip/Tooltip.js
	var TOOLTIP_CSS = `
@layer lp-tooltip {
    .lp-tip{position:fixed;z-index:99999;display:none;width:280px;height:158px;border-radius:8px;overflow:hidden;pointer-events:none;background:radial-gradient(circle at 50% 30%, #1a1a1a 0%, #0d0d0d 70%);box-shadow:0 8px 24px rgba(0,0,0,.55);opacity:0;transform:translateY(4px);transition:opacity .15s ease,transform .15s ease;font:500 14px var(--lp-font,system-ui,sans-serif);color:#fff}
    .lp-tip.lp-show{opacity:1;transform:none}
    .lp-tip[data-provider=youtube]{background:radial-gradient(circle at 50% 30%, #1c1111 0%, #0d0d0d 70%); --fa:#4d1414; --fb:#141414}
    .lp-tip[data-provider=okru]{background:radial-gradient(circle at 50% 30%, #1c1510 0%, #0d0d0d 70%); --fa:#5a3508; --fb:#181108}
    .lp-tip[data-provider=tiktok]{background:radial-gradient(circle at 50% 30%, #0f1b1d 0%, #0d0d0d 70%); --fa:#0b3a40; --fb:#101010}
    
    .lp-tip img,.lp-tip-loader{display:block;width:100%;height:100%;object-fit:cover}
    .lp-tip img[hidden],.lp-tip-loader[hidden]{display:none}
    
    .lp-tip-loader{background:linear-gradient(90deg,transparent,#2a2a2a 50%,transparent) 0 0/200% 100% #111;animation:lp-shimmer 1.2s infinite}
    @keyframes lp-shimmer{from{background-position:200% 0}to{background-position:-200% 0}}
    
    .lp-tip-play{position:absolute;top:50%;left:50%;width:52px;height:52px;transform:translate(-50%,-50%);border-radius:50%;background:rgba(0,0,0,0.6);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;transition:background 0.2s ease}
    .lp-tip-play::after{content:"";display:block;width:0;height:0;border-style:solid;border-width:8px 0 8px 14px;border-color:transparent transparent transparent #ffffff;margin-left:3px}
    
    .lp-tip-title{position:absolute;bottom:0;left:0;right:0;padding:24px 12px 12px 12px;background:linear-gradient(transparent,rgba(0,0,0,0.8));z-index:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;text-shadow:1px 1px 2px rgba(0,0,0,.5)}
    
    .lp-tip.lp-nothumb{background:linear-gradient(135deg,var(--fa,#2f2f2f),var(--fb,#141414))}
    .lp-tip.lp-nothumb::before{content:attr(data-name);position:absolute;top:10px;left:12px;font:600 10px var(--lp-font,system-ui,sans-serif);letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.55)}
    .lp-tip.lp-nothumb .lp-tip-play{top:42%}
    .lp-tip.lp-nothumb .lp-tip-title{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal;line-height:1.3}
}
.lp-nav-item{display:flex;align-items:center;gap:8px;padding:0;border:2px solid transparent;border-radius:6px;background:none;cursor:pointer;overflow:hidden;font:inherit;color:inherit}
.lp-nav-item img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.lp-nav-item.lp-active{border-color:var(--lp-accent,#f7931e)}
.lp-nav-item:focus-visible{outline:2px solid var(--lp-accent,#f7931e);outline-offset:2px}
`;
	var SHOW_DELAY_MS = 120;
	var HIDE_DELAY_MS = 150;
	var THUMB_TIMEOUT_MS = 3e3;
	var CURSOR_MARGIN = 14;
	var YOUTUBE_MISSING_WIDTH = 120;
	/** Thumbnail tooltip on hover (not on touch devices). One shared element. */
	var Tooltip = class {
		#token = 0;
		#el = null;
		#timer = null;
		#hideTimer = null;
		#last = null;
		#tooltipRenderer;
		#onPointerDown = () => {
			clearTimeout(this.#timer);
			this.#hide();
		};
		constructor(tooltipRenderer = null) {
			this.#tooltipRenderer = tooltipRenderer ?? new TooltipRenderer();
			document.addEventListener("pointerdown", this.#onPointerDown, true);
		}
		attach(target, getThumb, title, provider = {}) {
			const onEnter = (e) => {
				this.#last = e;
				clearTimeout(this.#timer);
				this.#timer = setTimeout(() => this.#show(getThumb, title, provider), SHOW_DELAY_MS);
			};
			const onMove = (e) => {
				this.#last = e;
				this.#move(e);
			};
			const onLeave = () => {
				clearTimeout(this.#timer);
				this.#hide();
			};
			target.addEventListener("mouseenter", onEnter);
			target.addEventListener("mousemove", onMove);
			target.addEventListener("mouseleave", onLeave);
			return () => {
				target.removeEventListener("mouseenter", onEnter);
				target.removeEventListener("mousemove", onMove);
				target.removeEventListener("mouseleave", onLeave);
				clearTimeout(this.#timer);
				this.#hide();
			};
		}
		#build() {
			const tip = this.#tooltipRenderer.render();
			tip.classList.add("lp-tip");
			document.body.append(tip);
			return this.#el = tip;
		}
		async #show(getThumb, titleResolver, provider) {
			injectStyles("lp-tooltip-styles", TOOLTIP_CSS);
			clearTimeout(this.#hideTimer);
			const token = ++this.#token;
			const tip = this.#el ?? this.#build();
			const title = typeof titleResolver === "function" ? titleResolver() : titleResolver;
			this.#tooltipRenderer.onShow(tip, {
				title,
				provider
			});
			tip.style.display = "block";
			this.#move(this.#last);
			requestAnimationFrame(() => {
				if (token === this.#token) tip.classList.add("lp-show");
			});
			const fallback = () => {
				if (token !== this.#token) return;
				this.#tooltipRenderer.onFallback(tip);
			};
			const url = await this.#fetchThumb(getThumb);
			if (token !== this.#token) return;
			if (typeof titleResolver === "function") this.#tooltipRenderer.onTitle?.(tip, titleResolver());
			if (!url) return fallback();
			const probe = new Image();
			probe.onload = () => {
				if (token !== this.#token) return;
				if (provider.id === "youtube" && probe.naturalWidth <= YOUTUBE_MISSING_WIDTH) return fallback();
				this.#tooltipRenderer.onThumbLoaded(tip, url);
			};
			probe.onerror = () => {
				if (token === this.#token) fallback();
			};
			probe.src = url;
		}
		async #fetchThumb(getThumb) {
			let timeoutId;
			const timeout = new Promise((resolve) => {
				timeoutId = setTimeout(() => resolve(null), THUMB_TIMEOUT_MS);
			});
			const thumb = (async () => getThumb())().catch(() => null);
			try {
				return await Promise.race([thumb, timeout]);
			} finally {
				clearTimeout(timeoutId);
			}
		}
		#move(e) {
			if (!this.#el || !e) return;
			const { offsetWidth: w, offsetHeight: h } = this.#el;
			const m = CURSOR_MARGIN;
			this.#el.style.left = `${e.clientX + m + w > innerWidth ? e.clientX - w - m : e.clientX + m}px`;
			this.#el.style.top = `${e.clientY + m + h > innerHeight ? e.clientY - h - m : e.clientY + m}px`;
		}
		#hide() {
			this.#token++;
			if (!this.#el) return;
			this.#el.classList.remove("lp-show");
			clearTimeout(this.#hideTimer);
			this.#hideTimer = setTimeout(() => {
				if (this.#el) this.#el.style.display = "none";
			}, HIDE_DELAY_MS);
		}
		dispose() {
			this.#token++;
			clearTimeout(this.#timer);
			clearTimeout(this.#hideTimer);
			document.removeEventListener("pointerdown", this.#onPointerDown, true);
			this.#el?.remove();
			this.#el = null;
		}
	};
	// src/providers/tiktok/TikTokInfoParser.js
	/** TikTok video ids are numeric (snowflake: 19 digits today). */
	var VIDEO_ID_RE = /^\d{10,25}$/;
	/**
	* Page urls:
	*   /@user/video/ID · /video/ID · /v/ID.html · /embed/ID · /embed/v2/ID · /player/v1/ID
	*/
	var VIDEO_PATH_RE = /^\/(?:@[^/]+\/video|video|v|embed\/v2|embed|player\/v1)\/(\d{10,25})(?:\.html)?\/?$/;
	var SRC_PATH_RE = /^\/(?:player\/v1|embed\/v2|embed)\/(\d{10,25})\/?$/;
	var decodeText = (text) => {
		try {
			return decodeURIComponent(text);
		} catch {
			return text;
		}
	};
	var rawQueryParam = (parsedUrl, name) => {
		for (const pair of parsedUrl.search.slice(1).split("&")) {
			const separator = pair.indexOf("=");
			if ((separator === -1 ? pair : pair.slice(0, separator)) === name) return separator === -1 ? "" : pair.slice(separator + 1);
		}
		return null;
	};
	var splitIds = (raw) => raw.split(",").map((s) => decodeText(s).trim()).filter((id) => VIDEO_ID_RE.test(id));
	/** Split BEFORE decoding: a comma inside a title is %2C, a raw comma separates two titles. */
	var splitLabels = (raw) => raw ? raw.split(",").map((s) => decodeText(s).trim()) : [];
	/**
	* Reads TikTok links, iframes and definitions.
	*
	* TikTok has no playlist: a list of videos is emulated like Okru does, with
	*   https://www.tiktok.com/@user/video/ID1?video_ids=ID1,ID2,ID3&index=1&labels=A,B,C
	*
	* Short links (vm.tiktok.com, vt.tiktok.com, tiktok.com/t/...) are redirects: they cannot be resolved
	* from the browser (CORS), so they are refused with an explicit message.
	*/
	var TikTokInfoParser = class extends InfoParser {
		isValidVideoId(id) {
			return typeof id === "string" && VIDEO_ID_RE.test(id);
		}
		parseUrl(url) {
			const u = this.getValidUrl(url);
			if (!u) throw new Error("Invalid URL");
			const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
			const path = u.pathname;
			if (host === "vm.tiktok.com" || host === "vt.tiktok.com" || host === "tiktok.com" && /^\/t\//.test(path)) throw new Error("TikTok short links cannot be resolved in the browser: use the full url (https://www.tiktok.com/@user/video/ID)");
			if (host !== "tiktok.com") throw new Error("Unsupported TikTok URL");
			const rawIds = rawQueryParam(u, "video_ids");
			if (rawIds !== null) {
				const videoIds = splitIds(rawIds);
				if (!videoIds.length) throw new Error("No valid video IDs");
				return new UrlInfo({
					kind: "videoList",
					videoIds,
					videoId: videoIds[0],
					index: toInt(u.searchParams.get("index")),
					labels: splitLabels(rawQueryParam(u, "labels")),
					format: FORMATS.PORTRAIT,
					source: url
				});
			}
			if (/^\/@[^/]+\/photo\//.test(path)) throw new Error("TikTok photo posts cannot be embedded");
			const match = VIDEO_PATH_RE.exec(path);
			if (!match) throw new Error("Unsupported TikTok URL");
			return new UrlInfo({
				kind: "video",
				videoId: match[1],
				format: FORMATS.PORTRAIT,
				source: url
			});
		}
		parseSrc(src) {
			const u = this.getValidUrl(src);
			if (!u) throw new Error(`Invalid URL: ${JSON.stringify(src)}`);
			const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
			if (host !== "tiktok.com") throw new Error(`Invalid TikTok embed host: '${host}'`);
			const m = SRC_PATH_RE.exec(u.pathname);
			if (!m) throw new Error(`Invalid TikTok embed path: '${u.pathname}'`);
			return new SrcInfo({
				kind: "video",
				videoId: m[1],
				autoplay: toBool01(u.searchParams.get("autoplay")),
				mute: null,
				format: FORMATS.PORTRAIT,
				source: src
			});
		}
		parseFromFrame(frame) {
			if (!frame || frame.tagName !== "IFRAME") throw new Error(`Expected an IFRAME element, but received: ${describe(frame)}`);
			const urlInfos = this.parseSrc(frame.src);
			const host = frame.parentElement;
			if (!host) throw new Error(`Iframe has no parent element (src: "${frame.src || "(empty)"}")`);
			return new VideoInfo({
				provider: "tiktok",
				target: host.id ||= `host:${uniqueId()}`,
				videoId: urlInfos.videoId,
				autoplay: toAutoplayMode(urlInfos.autoplay),
				format: FORMATS.PORTRAIT,
				source: {
					url: urlInfos.source,
					element: frame,
					kind: SOURCE_KINDS.FRAME
				}
			});
		}
		/** @param {{username?: string}} def  `username` only makes the canonical url nicer (the player ignores it). */
		buildUrl(def) {
			if (!def) throw new TypeError("buildUrl(): a definition object is required");
			if (def.playlistId) throw new TypeError("buildUrl(): playlists are not supported");
			const user = def.username ? `@${String(def.username).replace(/^@/, "")}` : "@_";
			if (Array.isArray(def.videoIds)) {
				if (def.videoIds.length === 0) throw new TypeError("buildUrl(): videoIds array cannot be empty");
				const first = def.videoIds[0];
				if (!first) throw new TypeError("buildUrl(): the first videoId in videoIds is invalid");
				const index = def.index ? `&index=${def.index}` : "";
				return `https://www.tiktok.com/${user}/video/${first}?video_ids=${def.videoIds.join(",")}${index}`;
			}
			if (!def.videoId) throw new TypeError("buildUrl(): either videoId or a non-empty videoIds array is required");
			return `https://www.tiktok.com/${user}/video/${def.videoId}`;
		}
		parseDefinition(def, element) {
			const urlInfos = this.parseUrl(def.url);
			const videos = def.videos ?? [];
			if (!Array.isArray(videos)) throw new Error("videos must be an array");
			const source = {
				url: urlInfos.source,
				element,
				kind: element ? SOURCE_KINDS.LINK : SOURCE_KINDS.DEFINITION
			};
			switch (urlInfos.kind) {
				case "video": return new VideoInfo({
					provider: "tiktok",
					target: def.target,
					videoId: urlInfos.videoId,
					autoplay: toAutoplayMode(def.autoplay),
					startSeconds: timeToSeconds(def.start),
					title: def.title ?? "",
					description: def.description ?? "",
					channel: def.channel ?? "",
					channelUrl: def.channelUrl ?? "",
					thumbnail: def.thumbnail ?? "",
					duration: timeToSeconds(def.duration),
					showOnInit: def.showOnInit,
					key: def.key,
					extra: def.extra,
					format: toFormat(def.format) ?? urlInfos.format ?? FORMATS.PORTRAIT,
					mute: def.mute,
					source
				});
				case "videoList": {
					const { labels, videoIds } = urlInfos;
					if (labels.length && labels.length !== videoIds.length) console.warn(`[TikTokProvider] ${labels.length} labels for ${videoIds.length} videos (a comma in a title that is not encoded as %2C?)`);
					const list = new VideoListInfo({
						provider: "tiktok",
						target: def.target,
						videoIds,
						index: urlInfos.index ?? def.index,
						showOnInit: def.showOnInit,
						autoplay: toAutoplayMode(def.autoplay),
						key: def.key,
						extra: def.extra,
						format: toFormat(def.format) ?? FORMATS.PORTRAIT,
						mute: def.mute,
						source
					});
					videoIds.forEach((videoId, i) => {
						const v = videos.length ? videos[i] : { title: labels[i] };
						list.addVideo(new VideoInfo({
							provider: "tiktok",
							target: def.target,
							videoId,
							autoplay: toAutoplayMode(v?.autoplay ?? def.autoplay),
							startSeconds: timeToSeconds(v?.start),
							title: v?.title ?? "",
							description: v?.description ?? "",
							channel: v?.channel ?? "",
							channelUrl: v?.channelUrl ?? "",
							thumbnail: v?.thumbnail ?? "",
							duration: timeToSeconds(v?.duration),
							key: v?.key,
							extra: v?.extra,
							format: toFormat(v?.format ?? def.format) ?? FORMATS.PORTRAIT
						}));
					});
					return list;
				}
			}
		}
	};
	// src/providers/tiktok/TikTokEmbedSrcBuilder.js
	/** Option name -> query parameter of the TikTok Embed Player. */
	var FLAGS = Object.freeze({
		controls: "controls",
		progressBar: "progress_bar",
		playButton: "play_button",
		volumeControl: "volume_control",
		fullscreenButton: "fullscreen_button",
		timestamp: "timestamp",
		musicInfo: "music_info",
		description: "description",
		rel: "rel",
		nativeContextMenu: "native_context_menu",
		closedCaption: "closed_caption"
	});
	var EMBED_PATH = /^\/(?:player\/v1|embed\/v2|embed)\/(\d+)\/?$/;
	/**
	* Builds the src of a TikTok Embed Player iframe: https://www.tiktok.com/player/v1/ID?...
	*
	* @param {object} [options] Booleans, each one maps to a player parameter (see FLAGS):
	*   controls, progressBar, playButton, volumeControl, fullscreenButton, timestamp, musicInfo,
	*   description, rel, nativeContextMenu, closedCaption. Left undefined: the player's own default.
	*   What a region asks (fullscreen: false, controls: false) always wins over these options.
	*/
	var TikTokEmbedSrcBuilder = class TikTokEmbedSrcBuilder {
		static #BASE_URL = "https://www.tiktok.com/player/v1";
		#options;
		constructor(options = {}) {
			this.#options = { ...options };
		}
		/** @param {{ videoId: string, autoplay?: boolean, fullscreen?: boolean, controls?: boolean }} params */
		build({ videoId, autoplay = false, fullscreen = true, controls = true, related = true } = {}) {
			if (!videoId) throw new TypeError("videoId is required");
			const q = new URLSearchParams();
			for (const [option, name] of Object.entries(FLAGS)) if (this.#options[option] !== void 0) q.set(name, this.#options[option] ? "1" : "0");
			if (autoplay) q.set("autoplay", "1");
			for (const [name, value] of Object.entries(this.#viewParams({
				fullscreen,
				controls,
				related
			}))) q.set(name, value);
			const s = q.toString();
			return `${TikTokEmbedSrcBuilder.#BASE_URL}/${encodeURIComponent(videoId)}${s ? `?${s}` : ""}`;
		}
		/**
		* An iframe already in the page: moved to the player URL (an /embed/v2/ iframe does not speak the
		* postMessage protocol) and made to follow the region (fullscreen button, controls).
		* The caller reloads the iframe when `changed`.
		* @returns {{src: string, changed: boolean}}
		*/
		prepareAdopted(src, { fullscreen = true, controls = true, related = true } = {}) {
			let url;
			try {
				url = new URL(src);
			} catch {
				return {
					src,
					changed: false
				};
			}
			const match = EMBED_PATH.exec(url.pathname);
			if (!match) return {
				src,
				changed: false
			};
			let changed = false;
			const path = `/player/v1/${match[1]}`;
			if (url.pathname !== path) {
				url.pathname = path;
				changed = true;
			}
			for (const [name, value] of Object.entries(this.#viewParams({
				fullscreen,
				controls,
				related
			}))) {
				if (url.searchParams.get(name) === value) continue;
				url.searchParams.set(name, value);
				changed = true;
			}
			return {
				src: url.href,
				changed
			};
		}
		/** What a region asks of the embed, as URL parameters (nothing for the defaults). */
		#viewParams({ fullscreen = true, controls = true, related = true } = {}) {
			return {
				...controls ? {} : { controls: "0" },
				...fullscreen ? {} : { fullscreen_button: "0" },
				...related ? {} : { rel: "0" }
			};
		}
	};
	// src/providers/tiktok/TikTokIframeBridge.js
	/** Event types sent to subscribers. */
	var TikTokBridgeEvent = Object.freeze({
		Ready: "ready",
		StateChange: "stateChange",
		VideoPlay: "videoPlay",
		VideoPause: "videoPause",
		VideoBuffering: "videoBuffering",
		VideoEnded: "videoEnded",
		TimeUpdate: "timeUpdate",
		VolumeChange: "volumeChange",
		MuteChange: "muteChange",
		Error: "error",
		Message: "message"
	});
	/** Every message of the TikTok Embed Player (both directions) carries this key set to true. */
	var NAMESPACE = "x-tiktok-player";
	var DEFAULT_ORIGIN = "https://www.tiktok.com";
	/**
	* postMessage bridge to the TikTok Embed Player (https://www.tiktok.com/player/v1/ID).
	*
	* Commands (page -> player):  { "x-tiktok-player": true, type, value }
	*   play · pause · mute · unMute · seekTo (value: seconds)
	*
	* Messages (player -> page), same envelope:
	*   onPlayerReady
	*   onStateChange   value: -1 unstarted | 0 ended | 1 playing | 2 paused | 3 buffering
	*   onCurrentTime   value: { currentTime, duration }
	*   onVolumeChange  value: number (0..100 or 0..1: normalised to 0..1 here)
	*   onMute          value: boolean
	*   onError         value: error info
	*
	* The player has no handshake: it talks first (onPlayerReady). Commands wait in a queue until it has.
	*/
	var TikTokIframeBridge = class {
		#iframe;
		#window;
		#listeners = /* @__PURE__ */ new Map();
		#connected = false;
		#ready = false;
		#readySrc = null;
		#queue = [];
		#known = {};
		constructor(iframe, { window = globalThis } = {}) {
			this.#iframe = iframe;
			this.#window = window;
		}
		/**
		* @param {(event: object) => void} onEvent
		* @param {{types?: Iterable<string>}} [options] Omitted or empty: every typed event except `message`.
		* @returns {() => void}
		*/
		subscribe(onEvent, { types } = {}) {
			const wanted = types ? new Set(types) : null;
			this.#listeners.set(onEvent, wanted?.size ? wanted : null);
			return () => this.#listeners.delete(onEvent);
		}
		connect() {
			if (this.#connected) return;
			this.#connected = true;
			this.#window.addEventListener("message", this.#onMessage);
			this.#iframe.addEventListener("load", this.#onIframeLoaded);
		}
		disconnect() {
			if (!this.#connected) return;
			this.#connected = false;
			this.#window.removeEventListener("message", this.#onMessage);
			this.#iframe.removeEventListener("load", this.#onIframeLoaded);
			this.#queue.length = 0;
			this.#listeners.clear();
		}
		/** The src is about to change: forget the previous document, wait for the new one to say it is ready. */
		resetState() {
			this.#ready = false;
			this.#readySrc = null;
			this.#known = {};
			this.#queue.length = 0;
		}
		/** Sends a command, or keeps it until the player is ready. */
		command(func, args = void 0) {
			const message = {
				[NAMESPACE]: true,
				type: func,
				value: args
			};
			if (this.#ready) this.send(message);
			else this.#queue.push(message);
		}
		/** Posts an object as it is (the player reads `e.data["x-tiktok-player"]` on an OBJECT). */
		send(message) {
			this.#iframe.contentWindow?.postMessage(message, this.#getTargetOrigin());
		}
		#onIframeLoaded = () => {
			if (this.#ready && this.#readySrc === this.#iframe.src) return;
			this.#ready = false;
			this.#known = {};
		};
		#onMessage = (e) => {
			if (e.source !== this.#iframe.contentWindow) return;
			const d = this.#parse(e.data);
			if (!d || d[NAMESPACE] !== true || !d.type) return;
			this.#emit({
				type: TikTokBridgeEvent.Message,
				name: d.type,
				info: d
			});
			this.#markReady();
			switch (d.type) {
				case "onStateChange":
					this.#handleState(d.value);
					break;
				case "onCurrentTime":
					this.#emit({
						type: TikTokBridgeEvent.TimeUpdate,
						time: d.value?.currentTime,
						duration: d.value?.duration
					});
					break;
				case "onVolumeChange": {
					const v = Number(d.value);
					if (Number.isFinite(v)) this.#handleSound({ volume: v > 1 ? v / 100 : v });
					break;
				}
				case "onMute":
					this.#handleSound({ muted: Boolean(d.value) });
					break;
				case "onError": this.#emit({
					type: TikTokBridgeEvent.Error,
					message: d.value?.message ?? String(d.value ?? "")
				});
			}
		};
		#handleState(state) {
			if (!this.#remember("state", state)) return;
			this.#emit({
				type: TikTokBridgeEvent.StateChange,
				state
			});
			switch (state) {
				case 1:
					this.#emit({ type: TikTokBridgeEvent.VideoPlay });
					break;
				case 2:
					this.#emit({ type: TikTokBridgeEvent.VideoPause });
					break;
				case 3:
					this.#emit({ type: TikTokBridgeEvent.VideoBuffering });
					break;
				case 0: this.#emit({ type: TikTokBridgeEvent.VideoEnded });
			}
		}
		/** Volume and mute are notified on their own change only. */
		#handleSound({ volume, muted }) {
			const volumeChanged = this.#remember("volume", volume);
			const mutedChanged = this.#remember("muted", muted);
			const sound = {
				volume: this.#known.volume ?? null,
				muted: this.#known.muted ?? null
			};
			if (volumeChanged) this.#emit({
				type: TikTokBridgeEvent.VolumeChange,
				...sound
			});
			if (mutedChanged) this.#emit({
				type: TikTokBridgeEvent.MuteChange,
				...sound
			});
		}
		#remember(name, value) {
			if (value == null || this.#known[name] === value) return false;
			this.#known[name] = value;
			return true;
		}
		#markReady() {
			if (this.#ready) return;
			this.#ready = true;
			this.#readySrc = this.#iframe.src;
			this.#queue.splice(0).forEach((message) => this.send(message));
			this.#emit({ type: TikTokBridgeEvent.Ready });
		}
		#emit(event) {
			for (const [onEvent, types] of [...this.#listeners]) {
				if (!(types ? types.has(event.type) : event.type !== TikTokBridgeEvent.Message)) continue;
				try {
					onEvent(event);
				} catch (error) {
					console.error("[TikTokIframeBridge] subscriber failed", error);
				}
			}
		}
		#parse(data) {
			if (!data) return null;
			if (typeof data === "object") return data;
			try {
				return JSON.parse(data);
			} catch {
				return null;
			}
		}
		#getTargetOrigin() {
			try {
				return new URL(this.#iframe.src).origin;
			} catch {
				return DEFAULT_ORIGIN;
			}
		}
	};
	// src/providers/tiktok/TikTokView.js
	var CONTROLS_STYLE_ID = "lp-tiktok-controls-style";
	var CONTROLS_CSS = `iframe[data-lp-controls="off"]{pointer-events:none}`;
	/** After the start, the player may still announce a muted state for this long: that is the autoplay fallback. */
	var UNMUTE_WINDOW_MS = 3e3;
	/** The video id of a player url (.../player/v1/ID), or null. */
	function videoIdOf(src) {
		try {
			return /\/(\d{10,25})\/?$/.exec(new URL(src).pathname)?.[1] ?? null;
		} catch {
			return null;
		}
	}
	/**
	* A TikTok iframe + its bridge. The player has no "load" command: loading = changing the src.
	* A list of videos is emulated here (like OkruView): the view walks through the ids and goes to the
	* next one on `ended`. A single video is a list of one.
	*
	* STARTED. Until the user (or an autoplay) has started the video, the player only shows its poster and does
	* not take commands into account. So, while it has not started:
	*  - play()        reloads the item with autoplay (a click of the user on our button counts as the gesture);
	*  - seekTo(...)   reloads at that time with autoplay (or waits for the start when `play` is false);
	*  - mute() / unmute() and the start time of an item wait for the first play / pause event.
	* After the end of a video the player is considered "not started" again (play() replays it from the start).
	*
	*/
	var TikTokView = class extends MediaView {
		kind = "tiktok";
		togglePosition = "top-right";
		fullscreenPosition = "top-left";
		#createIframe;
		#builder;
		#bridge = null;
		/** @type {{ id: string, info: object|null }[]} */
		#items = [];
		#index = 0;
		#fullscreen;
		#controls;
		#related;
		#autoAdvance;
		#muteOnLoad = false;
		#started = false;
		/** Commands that need a started player: [name, args][] */
		#deferred = [];
		/**
		* An autoplay without a gesture inside the iframe may start muted (browser policy). Right after the start,
		* if nobody asked for silence, the view tries ONCE to unmute.
		*/
		#watchAutoMute = false;
		#unmuteDeadline = 0;
		#userMuted = false;
		/**
		* @param {TikTokEmbedSrcBuilder} options.builder
		* @param {(src: string) => HTMLIFrameElement} [options.createIframe] Required unless an iframe is adopted.
		* @param {HTMLIFrameElement} [options.iframe] An existing iframe to adopt.
		*/
		constructor({ builder, createIframe = null, iframe = null, fullscreen = true, controls = true, related = true, autoAdvance = true }) {
			super();
			this.#builder = builder;
			this.#createIframe = createIframe;
			this.#fullscreen = fullscreen;
			this.#controls = controls;
			this.#related = related;
			this.#autoAdvance = autoAdvance;
			if (iframe) {
				const restricted = !fullscreen && restrictIframeFullscreen(iframe);
				const { src, changed } = builder.prepareAdopted(iframe.src, {
					fullscreen,
					controls,
					related
				});
				if (changed || restricted) iframe.src = src;
				const id = videoIdOf(src);
				if (id) this.#items = [{
					id,
					info: null
				}];
				this.#attach(iframe, false);
			}
		}
		get canMute() {
			return true;
		}
		load(info, { autoplay = false, index = 0 } = {}) {
			this.#muteOnLoad = Boolean(info.mute);
			this.#items = info instanceof VideoListInfo ? info.videoIds.map((id, i) => ({
				id,
				info: info.videos[i] ?? null
			})) : [{
				id: info.videoId,
				info
			}];
			this.#show(index, autoplay);
		}
		play() {
			if (!this.#started && this.#items.length) return this.#show(this.#index, true);
			this.#bridge?.command("play");
		}
		/** Always sent: while an autoplay is still loading, it is kept until the player is ready and then pauses it. */
		pause() {
			this.#bridge?.command("pause");
		}
		next() {
			this.#show(this.#index + 1, true);
		}
		previous() {
			this.#show(this.#index - 1, true);
		}
		playAt(index) {
			this.#show(index, true);
		}
		/** Another item of the list: the src changes, with or without autoplay. */
		selectItem(info, index, { autoplay = true } = {}) {
			this.#show(index, autoplay);
		}
		seekTo(seconds, { play = true } = {}) {
			if (this.#started || !this.#items.length) {
				this.#bridge?.command("seekTo", seconds);
				if (play) this.#bridge?.command("play");
				return;
			}
			if (play) return this.#show(this.#index, true, { start: seconds });
			this.#whenStarted("seekTo", seconds);
		}
		mute() {
			this.#userMuted = true;
			this.#watchAutoMute = false;
			this.#whenStarted("mute");
		}
		unmute() {
			this.#userMuted = false;
			this.#whenStarted("unMute");
		}
		setVolume(volume) {
			const v = Math.round(Math.min(1, Math.max(0, volume)) * 100);
			this.#whenStarted("setVolume", v);
		}
		/** Raw command (escape hatch): sent as it is, kept by the bridge until the player talks. */
		command(name, args = null) {
			if (!this.#bridge) return false;
			this.#bridge.command(name, args ?? void 0);
			return true;
		}
		dispose() {
			this.root?.removeAttribute("data-lp-controls");
			this.#bridge?.disconnect();
			this.#bridge = null;
			this.#items = [];
			this.#deferred.length = 0;
			this.#started = false;
			super.dispose();
		}
		/** @param {{start?: number}} [options] start: seconds (default: the start of the item, if it has one) */
		#show(index, autoplay, { start } = {}) {
			const item = this.#items[index];
			if (!item) return;
			this.#index = index;
			this.#started = false;
			this.#deferred.length = 0;
			this.#watchAutoMute = autoplay && !this.#muteOnLoad && !this.#userMuted;
			this.#unmuteDeadline = 0;
			const src = this.#builder.build({
				videoId: item.id,
				autoplay,
				fullscreen: this.#fullscreen,
				controls: this.#controls,
				related: this.#related
			});
			if (this.root) {
				this.#bridge.resetState();
				this.root.src = src;
			} else {
				if (!this.#createIframe) throw new Error("TikTokView: createIframe is required when no iframe is adopted");
				this.#attach(this.#createIframe(src), true);
			}
			if (this.#muteOnLoad || this.#userMuted) this.#whenStarted("mute");
			const from = start ?? item.info?.startSeconds;
			if (from > 0) this.#whenStarted("seekTo", from);
			if (this.#items.length > 1) this.emit({
				type: "itemChange",
				index
			});
		}
		#whenStarted(name, args) {
			if (this.#started) this.#bridge?.command(name, args);
			else this.#deferred.push([name, args]);
		}
		/** The player says "muted" although nobody asked: one attempt to unmute (the browser may refuse). */
		#retryUnmute(e) {
			if (e.muted !== true || !this.#watchAutoMute || this.#userMuted) return;
			if (this.#unmuteDeadline && Date.now() > this.#unmuteDeadline) return;
			this.#watchAutoMute = false;
			this.#bridge?.command("unMute");
		}
		#markStarted() {
			if (this.#started) return;
			this.#started = true;
			if (this.#watchAutoMute) this.#unmuteDeadline = Date.now() + UNMUTE_WINDOW_MS;
			this.#deferred.splice(0).forEach(([name, args]) => this.#bridge?.command(name, args));
		}
		#attach(iframe, owned) {
			if (!this.#controls) {
				injectStyles(CONTROLS_STYLE_ID, CONTROLS_CSS);
				iframe.setAttribute("data-lp-controls", "off");
			}
			this.setRoot(iframe, owned);
			this.#bridge = new TikTokIframeBridge(iframe);
			this.#bridge.subscribe((e) => this.#onBridgeEvent(e), { types: [
				TikTokBridgeEvent.VideoPlay,
				TikTokBridgeEvent.VideoPause,
				TikTokBridgeEvent.VideoEnded,
				TikTokBridgeEvent.MuteChange,
				TikTokBridgeEvent.VolumeChange,
				TikTokBridgeEvent.TimeUpdate,
				TikTokBridgeEvent.Error
			] });
			this.#bridge.connect();
		}
		#onBridgeEvent(e) {
			switch (e.type) {
				case TikTokBridgeEvent.VideoPlay:
					this.#markStarted();
					return this.emit({
						type: "state",
						state: "playing",
						index: this.#index
					});
				case TikTokBridgeEvent.VideoPause:
					this.#markStarted();
					return this.emit({
						type: "state",
						state: "paused",
						index: this.#index
					});
				case TikTokBridgeEvent.VideoEnded:
					this.#started = false;
					this.#deferred.length = 0;
					this.emit({
						type: "state",
						state: "ended",
						index: this.#index
					});
					if (this.#autoAdvance && this.#index + 1 < this.#items.length) this.next();
					return;
				case TikTokBridgeEvent.MuteChange:
					this.emit({
						type: "sound",
						muted: e.muted,
						volume: e.volume
					});
					return this.#retryUnmute(e);
				case TikTokBridgeEvent.VolumeChange: return this.emit({
					type: "sound",
					muted: e.muted,
					volume: e.volume
				});
				case TikTokBridgeEvent.TimeUpdate: return this.emit({
					type: "time",
					time: e.time,
					duration: e.duration
				});
				case TikTokBridgeEvent.Error: return this.emit({
					type: "error",
					error: new Error(e.message || "TikTok player error")
				});
			}
		}
	};
	// src/providers/tiktok/TikTokProvider.js
	/**
	* @param {object} [options]
	* @param {TikTokInfoParser} [options.infoParser]
	* @param {TikTokEmbedSrcBuilder} [options.embedSrcBuilder]
	* @param {object} [options.embedOptions] Forwarded to TikTokEmbedSrcBuilder (musicInfo, description, rel...).
	* @param {IframeFactory} [options.iframeFactory] Must know the "tiktok" preset (see IframeFactory.defaultPresets).
	*/
	var TikTokProvider = class extends MediaProvider {
		id = "tiktok";
		name = "TikTok";
		hosts = ["tiktok.com"];
		#infoParser;
		#embedSrcBuilder;
		#iframes;
		constructor({ infoParser = null, embedSrcBuilder = null, embedOptions = {}, iframeFactory = null } = {}) {
			super();
			this.#infoParser = infoParser ?? new TikTokInfoParser();
			this.#embedSrcBuilder = embedSrcBuilder ?? new TikTokEmbedSrcBuilder(embedOptions);
			this.#iframes = iframeFactory ?? new IframeFactory();
		}
		getInfoFromLink(link) {
			return this.#infoParser.parseFromLink(link);
		}
		getInfoFromFrame(frame) {
			return this.#infoParser.parseFromFrame(frame);
		}
		getInfoFromDefinition(definition) {
			if (!definition.url) definition.url = this.#infoParser.buildUrl(definition);
			return this.#infoParser.parseDefinition(definition);
		}
		createView({ iframe = null, fullscreen = true, controls = true, related = true, autoAdvance = true } = {}) {
			return new TikTokView({
				builder: this.#embedSrcBuilder,
				createIframe: (src) => this.#iframes.create("tiktok", src, { fullscreen }),
				iframe,
				fullscreen,
				controls,
				related,
				autoAdvance
			});
		}
	};
	// src/LinkPlayer.js
	var scopeCounter = 0;
	function scopeLabel(scope, el) {
		if (typeof scope === "string") return scope;
		return el.id || `el${++scopeCounter}`;
	}
	var noop = () => {};
	/**
	* ROLE: composition root + facade. It builds the parts, wires them, and is the ONE place that decides
	* "is this element already handled?" (utils/ownership.js) before turning what RegionHost found into
	* regions, infos and commands. It holds no navigation logic (Region), no DOM discovery (RegionHost),
	* no layout (adapter).
	*/
	var LinkPlayer = class {
		#id;
		#root;
		#isGlobal;
		#scanEmbeds;
		#defaultTarget;
		#definitions;
		#host;
		#catalog;
		#binder = new CommandBinder();
		#registry;
		#store;
		#widthStore;
		#persistence;
		#meta;
		#views;
		#tooltip;
		#thumbnails;
		#regionOptions;
		#panelOptions;
		#activeClass;
		#activeWhenPlaying;
		#events = new Emitter();
		#initialized = /* @__PURE__ */ new WeakSet();
		#detachers = /* @__PURE__ */ new Set();
		constructor({ scope = null, definitions = null, autoScan = true, useStorage = true, tooltip = true, currentBehavior = "toggle", boundaryBehavior = "stop", endBehavior = "items", fullscreen = "native", controls = true, related = true, panel = true, scanEmbeds = true, activeClass = "is-active", activeWhenPlaying = false, youtubeApiKey = null, youtubeMeta = null, youtubeMetaScope = "playlists", youtubeMetaRequired = void 0, fallbackTitle = void 0, okruEmbedBaseUrl = null, tiktokEmbedOptions = {}, store = null, registry = null, regionHost = null, defaultTarget = null, panelOptions = {}, itemRenderer = null, headerRenderer = null, toggleRenderer = null, groupRenderer = null, tooltipRenderer = null, thumbnails = null, onChange = noop, onState = noop, onError = (e) => console.warn("[LinkPlayer]", e.error ?? e) } = {}) {
			this.#root = resolveScope(scope);
			this.#isGlobal = this.#root === null;
			this.#id = this.#isGlobal ? "lp-global" : `lp-${scopeLabel(scope, this.#root)}`;
			this.#scanEmbeds = scanEmbeds;
			this.#defaultTarget = defaultTarget;
			this.#definitions = definitions;
			this.#activeClass = activeClass;
			this.#activeWhenPlaying = activeWhenPlaying;
			this.#widthStore = defaultStore();
			this.#store = store ?? (useStorage ? defaultStore() : new MemoryStore());
			this.#persistence = new PersistenceBehavior({
				store: this.#store,
				enabled: useStorage
			});
			this.#registry = registry ?? new ProviderRegistry([
				new YouTubeProvider(),
				new OkruProvider({ embedBaseUrl: okruEmbedBaseUrl }),
				new TikTokProvider({ embedOptions: tiktokEmbedOptions })
			]);
			this.#views = new ViewFactory(this.#registry);
			this.#host = regionHost ?? new RegionHost();
			this.#catalog = new RegionCatalog({ create: (name) => this.#createRegion(name) });
			this.#thumbnails = thumbnails ?? new ThumbnailService();
			this.#tooltip = tooltip && !isTouch() ? new Tooltip(tooltipRenderer) : null;
			this.#meta = new MetaService({
				scope: youtubeMetaScope,
				youtube: youtubeMeta ?? new YouTubeMetaResolver({
					api: youtubeApiKey ? new YouTubeDataApi({ apiKey: youtubeApiKey }) : null,
					cache: this.#store,
					fallbackTitle,
					required: youtubeMetaRequired
				})
			});
			this.#regionOptions = {
				currentBehavior,
				boundaryBehavior,
				endBehavior,
				fullscreen: toFullscreenMode(fullscreen, "native"),
				controls,
				related,
				panel
			};
			this.#panelOptions = {
				panelOptions,
				itemRenderer,
				headerRenderer,
				toggleRenderer,
				groupRenderer
			};
			this.on("change", onChange);
			this.on("state", onState);
			this.on("error", onError);
			this.#registerDefs(definitions);
			if (autoScan) this.scan();
		}
		get id() {
			return this.#id;
		}
		get isGlobal() {
			return this.#isGlobal;
		}
		get regions() {
			return this.#catalog.regions;
		}
		on(type, handler) {
			return this.#events.on(type, handler);
		}
		off(type, handler) {
			this.#events.off(type, handler);
		}
		getRegion(name) {
			return this.#catalog.get(name);
		}
		navigate(name, key, options) {
			return this.getRegion(name).navigate(key, options);
		}
		nextInfo(name, options) {
			return this.getRegion(name).nextInfo(options);
		}
		previousInfo(name, options) {
			return this.getRegion(name).previousInfo(options);
		}
		/** Asks the metadata of an info again (e.g. after the API key changed). */
		async refreshMeta(name, key = this.getRegion(name).current?.key, { force = true } = {}) {
			const region = this.getRegion(name);
			const info = key ? region.get(key) : null;
			if (!info) return false;
			const changed = await this.#meta.ensure(info, { force });
			if (changed && region.isCurrent(key)) region.notify("meta");
			return changed;
		}
		/**
		* Looks at the page and handles what is not handled yet (links, regions, iframes).
		* No observer: call it again after the page changed. It can be called any number of times.
		*/
		scan() {
			const found = this.#host.discover(this.#root ?? document, {
				defaultTarget: this.#defaultTarget,
				targets: this.#catalog.regions.map((region) => region.name)
			});
			for (const link of found.links) if (!isClaimed(link.element)) this.#guard(() => this.#bindLink(link), link.element);
			for (const { name, element } of found.regions) this.#guard(() => this.#catalog.bind(name, element), element);
			if (this.#scanEmbeds) {
				for (const frame of found.frames) if (!isClaimed(frame)) this.#guard(() => this.#bindFrame(frame), frame);
			}
			this.#catalog.refresh();
			for (const region of this.#catalog.regions) if (!this.#initialized.has(region)) {
				this.#initialized.add(region);
				this.#guard(() => this.#init(region));
			} else region.notify("immediate");
		}
		dispose() {
			for (const detach of this.#detachers) detach();
			this.#detachers.clear();
			this.#binder.dispose();
			this.#catalog.dispose();
			this.#tooltip?.dispose();
			this.#events.clear();
		}
		#createRegion(name) {
			const region = new Region({
				name,
				adapter: new SingleActiveAdapter(),
				views: this.#views,
				...this.#regionOptions
			});
			const { panelOptions, itemRenderer, headerRenderer, toggleRenderer, groupRenderer } = this.#panelOptions;
			region.use(new FormatBehavior()).use(new MetaBehavior({ meta: this.#meta })).use(new MuteBehavior()).use(new FullscreenBehavior()).use(new PanelBehavior({
				panel: new PanelRenderer(panelOptions, itemRenderer, headerRenderer, toggleRenderer, groupRenderer, this.#thumbnails),
				store: this.#widthStore
			})).use(this.#persistence);
			if (this.#activeClass) region.use(new ActiveLinkBehavior({
				binder: this.#binder,
				activeClass: this.#activeClass,
				whenPlaying: this.#activeWhenPlaying
			}));
			region.on("*", (event) => this.#events.emit(event.type, event));
			return region;
		}
		/** An element that cannot be handled must not stop the others: the error is reported and the loop goes on. */
		#guard(fn, element = null) {
			try {
				fn();
			} catch (error) {
				this.#events.emit("error", {
					error,
					element
				});
			}
		}
		#registerDefs(definitions) {
			if (!definitions) return;
			if (!Array.isArray(definitions)) throw new TypeError(`Invalid definitions: expected an Array, but received type '${typeof definitions}' (${JSON.stringify(definitions)}).`);
			definitions.forEach((def, index) => {
				const provider = def.url ? this.#registry.resolve(def.url) : this.#registry.get(def.provider);
				const target = def.target ||= this.#defaultTarget;
				if (!target) throw new Error(`Target is required for definition at index ${index} (definition: ${JSON.stringify(def)}).`);
				this.getRegion(target).add(provider.getInfoFromDefinition(def));
			});
		}
		#bindLink({ element, url, target: linkTarget }) {
			const target = linkTarget ?? this.#defaultTarget;
			if (!target) throw new Error(`Target not provided on ${describe(element)}`);
			const provider = this.#registry.resolve(url);
			const region = this.getRegion(target);
			if (!element.dataset.target) element.dataset.target = target;
			const info = region.add(provider.getInfoFromLink(element));
			const autoplay = info.autoplay === AUTOPLAY_MODES.INIT || info.autoplay === AUTOPLAY_MODES.CLICK;
			if (!this.#binder.bind(element, region, info.key, {
				autoplay,
				index: info.index
			})) return;
			if (this.#tooltip) {
				const current = () => region.get(info.key) ?? info;
				this.#detachers.add(this.#tooltip.attach(element, () => this.#thumbnails.resolve(tooltipData(current()).thumbnail), () => tooltipData(current()).title, {
					id: provider.id,
					name: provider.name ?? provider.id
				}));
			}
		}
		#bindFrame(frame) {
			if (!frame.src) return;
			let provider;
			try {
				provider = this.#registry.resolve(frame.src);
			} catch {
				return;
			}
			const host = frame.parentElement;
			if (!host) throw new Error(`No parent element for ${describe(frame)} (detached from the DOM?)`);
			host.id ||= `host:${uniqueId()}`;
			const name = this.#catalog.nameOf(host) ?? (host.dataset.region ||= host.id);
			this.#catalog.bind(name, host).adopt(frame, provider.getInfoFromFrame(frame));
		}
		#init(region) {
			if (this.#persistence.restore(region) && region.view) return;
			const first = region.infos.find((info) => info.showOnInit);
			if (first && !region.isCurrent(first.key)) region.navigate(first.key, {
				autoplay: first.autoplay === AUTOPLAY_MODES.INIT,
				index: first.index
			});
		}
	};
	/** Values are read when the tooltip opens, so what the API or the definitions filled in later is used. */
	function tooltipData(info) {
		const first = info.isPlaylist ? info.videos[0] : info;
		return {
			title: decodeEntities(first?.title ?? ""),
			thumbnail: first?.thumbnail || null
		};
	}
	// src/behaviors/LoopBehavior.js
	var LoopMode = Object.freeze({
		OFF: "off",
		VIDEO: "video",
		LIST: "list"
	});
	var MODES = new Set(Object.values(LoopMode));
	var CYCLE = [
		LoopMode.OFF,
		LoopMode.VIDEO,
		LoopMode.LIST
	];
	/** Two restarts closer than this are treated as a broken video that "ends" at once: stop looping it. */
	var MIN_RESTART_GAP_MS = 1e3;
	/** An item change this close to the end of the video that was playing is a move by the list. */
	var END_NEAR_S = 2;
	/** After a restart, how long a move by the list is corrected, and how many times. */
	var WATCH_MS = 2500;
	var MAX_RETRIES = 3;
	var LoopBehavior = class LoopBehavior {
		#region = null;
		#mode;
		#events = new Emitter();
		#offs = [];
		#lastRestart = 0;
		#playing = -1;
		#time = null;
		#duration = null;
		/** {index, until, retries} while a restart is being watched. */
		#watch = null;
		/** @param {{mode?: "off"|"video"|"list"}} [options] mode: what is looped from the start (default: "off"). */
		constructor({ mode = LoopMode.OFF } = {}) {
			this.#mode = LoopBehavior.#check(mode);
		}
		static #check(mode) {
			if (!MODES.has(mode)) throw new TypeError(`LoopBehavior: unknown mode ${JSON.stringify(mode)} (expected ${[...MODES].join(", ")})`);
			return mode;
		}
		get mode() {
			return this.#mode;
		}
		/** True when something is looped (mode is not "off"). */
		get enabled() {
			return this.#mode !== LoopMode.OFF;
		}
		/** @returns {"off"|"video"|"list"} the new mode. */
		setMode(mode) {
			const next = LoopBehavior.#check(mode);
			if (next !== this.#mode) {
				this.#mode = next;
				this.#watch = null;
				this.#events.emit("change", {
					mode: next,
					enabled: next !== LoopMode.OFF
				});
			}
			return this.#mode;
		}
		/** off → video → list → off. @returns {string} the new mode. */
		cycle() {
			return this.setMode(CYCLE[(CYCLE.indexOf(this.#mode) + 1) % CYCLE.length]);
		}
		/** `mode` ↔ "off": switches that mode on, or off when it already is the current one. @returns {string} the new mode. */
		toggle(mode = LoopMode.VIDEO) {
			LoopBehavior.#check(mode);
			return this.setMode(this.#mode === mode ? LoopMode.OFF : mode);
		}
		/** `change` → `{mode, enabled}`. @returns {() => void} unsubscribe */
		on(type, handler) {
			return this.#events.on(type, handler);
		}
		attach(region) {
			this.#region = region;
			this.#playing = region.currentIndex ?? -1;
			this.#offs.push(region.on("state", ({ state, index }) => this.#onState(state, index)), region.on("time", ({ time, duration }) => {
				this.#time = time;
				this.#duration = duration ?? this.#duration;
			}), region.on("change", ({ reason, index }) => reason === "item" && this.#onItem(index)));
		}
		dispose() {
			this.#offs.forEach((off) => off());
			this.#offs.length = 0;
			this.#events.clear();
			this.#watch = null;
			this.#region = null;
		}
		#onState(state, index) {
			if (state === "playing") {
				if (!this.#watching()) this.#playing = index ?? this.#region.currentIndex;
			} else if (state === "ended") this.#onEnded(index);
		}
		#onItem(index) {
			const region = this.#region;
			const atEnd = this.#nearEnd();
			this.#time = null;
			if (this.#watching()) return this.#follow(index);
			if (region.playerState !== "playing" || index === this.#playing) return;
			if (this.#mode === LoopMode.VIDEO && atEnd) return this.#onEnded();
			this.#playing = index;
		}
		#onEnded(endedIndex) {
			const region = this.#region;
			if (this.#mode === LoopMode.OFF || !region?.current) return;
			const isList = region.current.isPlaylist;
			if (this.#mode === LoopMode.LIST && isList && this.#hasNext(endedIndex)) return;
			if (Date.now() - this.#lastRestart < MIN_RESTART_GAP_MS) return;
			this.#lastRestart = Date.now();
			if (!isList) return void region.seekTo(0, { play: true });
			if (this.#mode === LoopMode.LIST) return void region.selectItem(0, { autoplay: true });
			const index = this.#playing >= 0 ? this.#playing : region.currentIndex;
			this.#watch = {
				index,
				until: Date.now() + WATCH_MS,
				retries: 0
			};
			this.#replay(index);
		}
		/** Tells whether the item that ended is followed by another one in the list. */
		#hasNext(endedIndex) {
			const total = this.#region.itemCount;
			const index = endedIndex ?? this.#region.currentIndex;
			if (index == null) return false;
			if (!(total > 0)) return true;
			return index < total - 1;
		}
		/** The list went to another item after our restart: ask again, a few times. */
		#follow(index) {
			const watch = this.#watch;
			if (index === watch.index) {
				this.#watch = null;
				return;
			}
			if (watch.retries >= MAX_RETRIES) return;
			watch.retries++;
			this.#replay(watch.index);
		}
		#replay(index) {
			const region = this.#region;
			if (region.view?.kind === "youtube") region.command("playVideoAt", [index]);
			else region.selectItem(index, { autoplay: true });
		}
		#watching() {
			if (!this.#watch) return false;
			if (Date.now() > this.#watch.until) {
				this.#watch = null;
				return false;
			}
			return true;
		}
		#nearEnd() {
			return this.#duration > 0 && this.#time != null && this.#time >= this.#duration - END_NEAR_S;
		}
	};
	// src/behaviors/PlayButtonBehavior.js
	var toList = (value) => value == null ? [] : value instanceof Element ? [value] : [...value];
	/**
	* ROLE: a play / pause button for a region, kept in sync with the player.
	*
	* On each button it sets:
	*   data-state     "idle" (nothing played yet) | "playing" | "paused" | "ended"
	*   class          `playingClass` while playing (default "is-playing"; "" to disable)
	*   aria-label / title   `labels.play` or `labels.pause`
	*   disabled       while the region has no view to drive
	*
	*   region.use(new PlayButtonBehavior(document.querySelector("#play")));
	*
	* One instance per region (it keeps its region), any number of buttons.
	*/
	var PlayButtonBehavior = class {
		#elements;
		#labels;
		#playingClass;
		#region = null;
		#offs = [];
		/** @param {Element|Iterable<Element>} elements  @param {{labels?: {play, pause}, playingClass?: string}} [options] */
		constructor(elements, { labels = {}, playingClass = "is-playing" } = {}) {
			this.#elements = toList(elements);
			this.#labels = {
				play: "Play",
				pause: "Pause",
				...labels
			};
			this.#playingClass = playingClass;
		}
		attach(region) {
			this.#region = region;
			const onClick = () => region.togglePlay();
			for (const el of this.#elements) {
				el.addEventListener("click", onClick);
				this.#offs.push(() => el.removeEventListener("click", onClick));
			}
			this.#offs.push(region.on("state", () => this.#sync()), region.afterNavigate(() => this.#sync(), { immediate: true }));
			this.#sync();
		}
		dispose() {
			this.#offs.forEach((off) => off());
			this.#offs.length = 0;
			for (const el of this.#elements) {
				el.removeAttribute("data-state");
				el.removeAttribute("aria-label");
				el.disabled = false;
				if (this.#playingClass) el.classList.remove(this.#playingClass);
			}
			this.#region = null;
		}
		#sync() {
			const region = this.#region;
			if (!region) return;
			const state = region.playerState ?? "idle";
			const playing = state === "playing";
			const label = playing ? this.#labels.pause : this.#labels.play;
			for (const el of this.#elements) {
				el.dataset.state = state;
				el.disabled = !region.view;
				el.setAttribute("aria-label", label);
				el.title = label;
				if (this.#playingClass) el.classList.toggle(this.#playingClass, playing);
			}
		}
	};
	// src/element/LinkPlayerElement.js
	/** HTMLElement does not exist in Node (SSR / tests): the import must not crash. */
	var Base = globalThis.HTMLElement ?? class {};
	var STYLE = `:where(link-player){display:block}`;
	/** attribute -> LinkPlayer option (strings) */
	var STRING_ATTRS = {
		"current-behavior": "currentBehavior",
		"boundary-behavior": "boundaryBehavior",
		"end-behavior": "endBehavior",
		"fullscreen": "fullscreen",
		"default-target": "defaultTarget",
		"active-class": "activeClass",
		"youtube-api-key": "youtubeApiKey",
		"youtube-meta-scope": "youtubeMetaScope",
		"okru-embed-base-url": "okruEmbedBaseUrl"
	};
	/** attribute -> LinkPlayer option (booleans: present / "" / "true" = true, "false" / "0" / "no" = false) */
	var BOOL_ATTRS = {
		"controls": "controls",
		"related": "related",
		"panel": "panel",
		"tooltip": "tooltip",
		"use-storage": "useStorage",
		"scan-embeds": "scanEmbeds",
		"active-when-playing": "activeWhenPlaying"
	};
	var SELECTOR = "[data-link],[data-region],iframe";
	/** A node the lib itself added (panel, buttons...) or an iframe it already handles is not news. */
	function isRelevant(node) {
		if (node.nodeType !== 1) return false;
		if ([...node.classList].some((c) => c.startsWith("lp-"))) return false;
		if (node.localName === "iframe") return !isClaimed(node);
		return node.matches(SELECTOR) || node.querySelector(SELECTOR) !== null;
	}
	/**
	* <link-player> : a LinkPlayer whose scope is the element itself.
	*
	*   <link-player default-target="main" fullscreen="host">
	*     <a data-link href="https://youtu.be/...">Video</a>
	*     <div data-region="main"></div>
	*   </link-player>
	*
	* Attributes: see STRING_ATTRS / BOOL_ATTRS. Anything else (renderers, definitions, store...) goes through the
	* `options` property, which wins over the attributes: `el.options = { definitions: [...] }`.
	* Events (bubbling CustomEvent, `detail` = the lib event): lp-change, lp-state, lp-error.
	*/
	var LinkPlayerElement = class extends Base {
		static observedAttributes = [...Object.keys(STRING_ATTRS), ...Object.keys(BOOL_ATTRS)];
		#player = null;
		#options = {};
		#observer = null;
		#scanRaf = 0;
		#rebuildQueued = false;
		/** The underlying LinkPlayer (null until the element is connected and the page parsed). */
		get player() {
			return this.#player;
		}
		get options() {
			return this.#options;
		}
		set options(value) {
			this.#options = { ...value };
			this.#queueRebuild();
		}
		connectedCallback() {
			injectStyles("lp-element-style", STYLE);
			if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", this.#start, { once: true });
			else this.#start();
		}
		disconnectedCallback() {
			document.removeEventListener("DOMContentLoaded", this.#start);
			this.#destroy();
		}
		attributeChangedCallback(name, previous, next) {
			if (previous !== next) this.#queueRebuild();
		}
		scan() {
			this.#player?.scan();
		}
		getRegion(name) {
			return this.#player?.getRegion(name) ?? null;
		}
		navigate(name, key, options) {
			return this.#player?.navigate(name, key, options);
		}
		nextInfo(name, options) {
			return this.#player?.nextInfo(name, options) ?? false;
		}
		previousInfo(name, options) {
			return this.#player?.previousInfo(name, options) ?? false;
		}
		#start = () => {
			if (this.isConnected && !this.#player) this.#build();
		};
		#queueRebuild() {
			if (!this.#player || this.#rebuildQueued) return;
			this.#rebuildQueued = true;
			queueMicrotask(() => {
				this.#rebuildQueued = false;
				if (this.isConnected) this.#build();
			});
		}
		#fromAttributes() {
			const options = {};
			for (const [attribute, option] of Object.entries(STRING_ATTRS)) if (this.hasAttribute(attribute)) options[option] = this.getAttribute(attribute);
			for (const [attribute, option] of Object.entries(BOOL_ATTRS)) if (this.hasAttribute(attribute)) options[option] = toBoolean(this.getAttribute(attribute));
			return options;
		}
		#emit(type, event) {
			this.dispatchEvent(new CustomEvent(`lp-${type}`, {
				detail: event,
				bubbles: true
			}));
		}
		#build() {
			this.#destroy();
			try {
				this.#player = new LinkPlayer({
					onChange: (e) => this.#emit("change", e),
					onState: (e) => this.#emit("state", e),
					onError: (e) => this.#emit("error", e),
					...this.#fromAttributes(),
					...this.#options,
					scope: this
				});
			} catch (error) {
				this.#emit("error", {
					error,
					element: this
				});
				return;
			}
			this.#observe();
		}
		/** The lib has no observer: new links / regions / iframes added later are picked up here. */
		#observe() {
			this.#observer = new MutationObserver((records) => {
				if (!records.some((r) => [...r.addedNodes].some(isRelevant) || [...r.removedNodes].some((n) => n.nodeType === 1 && n.localName !== "iframe" && (n.matches("[data-link],[data-region]") || n.querySelector("[data-link],[data-region]")))) || this.#scanRaf) return;
				this.#scanRaf = requestAnimationFrame(() => {
					this.#scanRaf = 0;
					this.#player?.scan();
				});
			});
			this.#observer.observe(this, {
				childList: true,
				subtree: true
			});
		}
		#destroy() {
			this.#observer?.disconnect();
			this.#observer = null;
			cancelAnimationFrame(this.#scanRaf);
			this.#scanRaf = 0;
			this.#player?.dispose();
			this.#player = null;
		}
	};
	/** Registers the element. Safe to call twice. @returns the class registered under that name, or null (no DOM). */
	function defineLinkPlayer(tagName = "link-player", registry = globalThis.customElements) {
		if (!registry) return null;
		const existing = registry.get(tagName);
		if (existing) return existing;
		registry.define(tagName, LinkPlayerElement);
		return LinkPlayerElement;
	}
	return Object.assign(LinkPlayer, /* @__PURE__ */ __exportAll({
		AUTOPLAY_MODES: () => AUTOPLAY_MODES,
		ActiveLinkBehavior: () => ActiveLinkBehavior,
		ContentAdapter: () => ContentAdapter,
		Emitter: () => Emitter,
		FORMATS: () => FORMATS,
		FULLSCREEN_MODES: () => FULLSCREEN_MODES,
		FormatBehavior: () => FormatBehavior,
		FullscreenBehavior: () => FullscreenBehavior,
		GroupRenderer: () => GroupRenderer,
		HeaderRenderer: () => HeaderRenderer,
		IframeFactory: () => IframeFactory,
		InfoParser: () => InfoParser,
		ItemRenderer: () => ItemRenderer,
		JsonStore: () => JsonStore,
		LinkPlayer: () => LinkPlayer,
		LinkPlayerElement: () => LinkPlayerElement,
		LoopBehavior: () => LoopBehavior,
		MediaProvider: () => MediaProvider,
		MediaView: () => MediaView,
		MemoryStore: () => MemoryStore,
		MetaBehavior: () => MetaBehavior,
		MetaService: () => MetaService,
		MuteBehavior: () => MuteBehavior,
		OkruBridgeEvent: () => OkruBridgeEvent,
		OkruIframeBridge: () => OkruIframeBridge,
		OkruProvider: () => OkruProvider,
		PanelBehavior: () => PanelBehavior,
		PanelRenderer: () => PanelRenderer,
		PersistenceBehavior: () => PersistenceBehavior,
		PlayButtonBehavior: () => PlayButtonBehavior,
		PlaylistInfo: () => PlaylistInfo,
		ProviderRegistry: () => ProviderRegistry,
		Region: () => Region,
		RegionHost: () => RegionHost,
		SOURCE_KINDS: () => SOURCE_KINDS,
		SingleActiveAdapter: () => SingleActiveAdapter,
		SrcInfo: () => SrcInfo,
		ThumbnailService: () => ThumbnailService,
		TikTokBridgeEvent: () => TikTokBridgeEvent,
		TikTokEmbedSrcBuilder: () => TikTokEmbedSrcBuilder,
		TikTokIframeBridge: () => TikTokIframeBridge,
		TikTokInfoParser: () => TikTokInfoParser,
		TikTokProvider: () => TikTokProvider,
		TikTokView: () => TikTokView,
		ToggleRenderer: () => ToggleRenderer,
		Tooltip: () => Tooltip,
		TooltipRenderer: () => TooltipRenderer,
		UrlInfo: () => UrlInfo,
		VideoInfo: () => VideoInfo,
		VideoListInfo: () => VideoListInfo,
		YouTubeBridgeEvent: () => YouTubeBridgeEvent,
		YouTubeDataApi: () => YouTubeDataApi,
		YouTubeIframeBridge: () => YouTubeIframeBridge,
		YouTubeMetaResolver: () => YouTubeMetaResolver,
		YouTubeProvider: () => YouTubeProvider,
		applyDefinition: () => applyDefinition,
		applyItems: () => applyItems,
		defaultStore: () => defaultStore,
		defineLinkPlayer: () => defineLinkPlayer,
		groupBySeason: () => groupBySeason,
		toFullscreenMode: () => toFullscreenMode
	}));
});

//# sourceMappingURL=link-player.js.map