import {injectStyles} from "../utils/dom.js";
import {canFullscreen, enterFullscreen, fullscreenElement, leaveFullscreen} from "../utils/fullscreen.js";

const STYLE_ID = "lp-fullscreen-style";
const CSS = `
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

const ICON_ENTER = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICON_EXIT = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';

/**
 * ROLE: in "host" mode (region.fullscreenMode), a button that puts the region ELEMENT in fullscreen, so what lives
 * next to the iframe (panel, toggle, controls) stays visible. In the other modes it does nothing.
 *
 * - The browser refuses element fullscreen (iPhone...): the element is made "fullscreen" in CSS (position: fixed).
 * - `data-lp-fullscreen` on the element: "native" or "css" while it is fullscreen (styles hook; the iframe fills it).
 * - The button is placed by `view.fullscreenPosition` (default "bottom-right", where the embeds have theirs).
 */
export class FullscreenBehavior {
    #labels;
    #region = null;
    #host = null;
    #button = null;
    #offs = [];
    #restorePosition = null;
    #onKey = (event) => event.key === "Escape" && this.#exit();
    #onChange = () => this.#refresh();

    /** @param {{enter?: string, exit?: string}} [options.labels] Texts of the button (title and aria-label). */
    constructor({labels = {}} = {}) {
        this.#labels = {enter: "Fullscreen", exit: "Exit fullscreen", ...labels};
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
        const wanted = host && view?.root && reason !== "detach" && this.#region.fullscreenMode === "host";
        if (!wanted) return this.#remove();
        if (host !== this.#host) {
            this.#remove();
            this.#host = host;
        }
        this.#ensureButton(view);
    }

    #ensureButton(view) {
        injectStyles(STYLE_ID, CSS);
        const host = this.#host;
        if (!this.#button) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "lp-fullscreen-button";
            button.addEventListener("click", () => this.#toggle());
            this.#button = button;
            if (getComputedStyle(host).position === "static") {
                host.setAttribute("data-lp-positioned", ""); // the button is positioned inside the element (a rule, not an inline style: fullscreen "css" must be able to override it)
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
        enterFullscreen(this.#host).catch(() => this.#enterCss()); // refused: the CSS version still works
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
        } else if (fullscreenElement() === host) {
            leaveFullscreen().catch(() => {});
        }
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
}


