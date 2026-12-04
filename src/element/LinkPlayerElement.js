import { LinkPlayer } from "../LinkPlayer.js";
import { toBoolean } from "../utils/helpers.js";
import { injectStyles } from "../utils/dom.js";
import { isClaimed } from "../utils/ownership.js";

/** HTMLElement does not exist in Node (SSR / tests): the import must not crash. */
const Base = globalThis.HTMLElement ?? class {};

const STYLE = `:where(link-player){display:block}`;

/** attribute -> LinkPlayer option (strings) */
const STRING_ATTRS = {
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
const BOOL_ATTRS = {
    "controls": "controls",
    "related": "related",
    "panel": "panel",
    "tooltip": "tooltip",
    "use-storage": "useStorage",
    "scan-embeds": "scanEmbeds",
    "active-when-playing": "activeWhenPlaying"
};

const SELECTOR = "[data-link],[data-region],iframe";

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
export class LinkPlayerElement extends Base {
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

    // ── API (delegates) ──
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
        for (const [attribute, option] of Object.entries(STRING_ATTRS)) {
            if (this.hasAttribute(attribute)) options[option] = this.getAttribute(attribute);
        }
        for (const [attribute, option] of Object.entries(BOOL_ATTRS)) {
            if (this.hasAttribute(attribute)) options[option] = toBoolean(this.getAttribute(attribute));
        }
        return options;
    }

    #emit(type, event) {
        this.dispatchEvent(new CustomEvent(`lp-${type}`, { detail: event, bubbles: true }));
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
            // invalid option (e.g. fullscreen="foo"): reported, never thrown inside a lifecycle callback
            this.#emit("error", { error, element: this });
            return;
        }
        this.#observe();
    }

    /** The lib has no observer: new links / regions / iframes added later are picked up here. */
    #observe() {
        this.#observer = new MutationObserver((records) => {
            const news = records.some((r) =>
                [...r.addedNodes].some(isRelevant) ||
                [...r.removedNodes].some((n) => n.nodeType === 1 && n.localName !== "iframe" && (n.matches("[data-link],[data-region]") || n.querySelector("[data-link],[data-region]")))
            );
            if (!news || this.#scanRaf) return;
            this.#scanRaf = requestAnimationFrame(() => {
                this.#scanRaf = 0;
                this.#player?.scan();
            });
        });
        this.#observer.observe(this, { childList: true, subtree: true });
    }

    #destroy() {
        this.#observer?.disconnect();
        this.#observer = null;
        cancelAnimationFrame(this.#scanRaf);
        this.#scanRaf = 0;
        this.#player?.dispose();
        this.#player = null;
    }
}

/** Registers the element. Safe to call twice. @returns the class registered under that name, or null (no DOM). */
export function defineLinkPlayer(tagName = "link-player", registry = globalThis.customElements) {
    if (!registry) return null;
    const existing = registry.get(tagName);
    if (existing) return existing;
    registry.define(tagName, LinkPlayerElement);
    return LinkPlayerElement;
}