import {injectStyles} from "../../utils/dom.js";
import {groupBySeason} from "./groupBySeason.js";
import {GroupRenderer} from "./GroupRenderer.js";
import {HeaderRenderer} from "./HeaderRenderer.js";
import {ToggleRenderer} from "./ToggleRenderer.js";
import {ItemRenderer} from "./ItemRenderer.js";


// Default look of the playlist panel: close to a YouTube playlist panel (dark by default,
// `data-lp-theme="light"` on the container or an ancestor for the light palette).
//
// Layout rules use :where() (specificity 0): the page can restyle everything.
// The few elements that a page reset usually hits (button, a, :focus-visible) are restored at the end
// with a higher specificity.
//
// Public variables: --lp-bg, --lp-border, --lp-hover, --lp-text, --lp-text-active, --lp-muted, --lp-accent,
// --lp-head-bg, --lp-current-bg, --lp-thumb-bg, --lp-w, --lp-z, --lp-font, --lp-toggle-bg, --lp-toggle-color.
export const PANEL_CSS = `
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

:where(.lp-toggle){position:absolute;z-index:calc(var(--lp-z,999) + 1);width:36px;height:36px;padding:0;border:0;border-radius:50%;background:var(--lp-toggle-bg,rgba(33,33,33,.85));color:var(--lp-toggle-color,#fff);font-size:18px;cursor:pointer;opacity:0;transition:opacity .15s,right .2s}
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

/* ── Protection against page styles ──
   The rules above use :where() (specificity 0): the page can restyle everything, and layout / position
   stay easy to override. The few elements that a page reset usually hits (button, a, :focus-visible)
   are restored below at a higher specificity, hover and active states included. */
.lp-host .lp-panel button.lp-close{padding:0;border:0;border-radius:50%;background:transparent;color:var(--_text-on);font:inherit;font-size:0;line-height:1;box-shadow:none;transform:none;transition:background-color .15s}
.lp-host .lp-panel button.lp-close:hover{background:var(--_hover)}
.lp-host .lp-panel button.lp-group-head{padding:12px 16px;border:0;border-bottom:1px solid var(--_line);border-radius:0;background:transparent;color:var(--_text-on);font:inherit;font-size:14px;font-weight:700;line-height:normal;box-shadow:none;transform:none;transition:none}
.lp-host .lp-panel button.lp-group-head:hover{background:var(--_hover)}
.lp-host.lp-host button.lp-toggle{padding:0;border:0;border-radius:50%;background:var(--lp-toggle-bg,rgba(33,33,33,.85));color:var(--lp-toggle-color,#fff);font:inherit;font-size:18px;line-height:1;box-shadow:none;transform:none;transition:opacity .15s,right .2s}
.lp-host .lp-panel a.lp-chan{color:var(--_muted);text-decoration:none}
.lp-host .lp-panel a.lp-chan:hover{color:var(--_text-on);text-decoration:underline}
.lp-host .lp-panel :is(.lp-item,.lp-group-head,.lp-close):focus-visible{outline:2px solid var(--_accent);outline-offset:-2px}
.lp-host .lp-panel .lp-handle:focus-visible{outline:none}
.lp-host.lp-host .lp-toggle:focus-visible{outline:2px solid var(--lp-accent,#3ea6ff);outline-offset:2px}
`;

export function ensureRelative(el) {
    if (getComputedStyle(el).position === "static") {
        el.style.position = "relative";
    }
}

const CAN_ANCHOR = globalThis.CSS?.supports?.("anchor-name", "--a") ?? false;
let anchorId = 0;

export class PanelRenderer {
    #host = null;
    #iframe = null;
    #panel = null;
    #scroll = null;
    #handle = null;
    #toggle = null;
    #info = null;
    #onSelectItem = null;
    #open = null; // null until the first render, then kept from one info to the next
    #current = null;
    #collapsed = null; // labels of the folded seasons; null until the first render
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
        togglePosition: undefined,
        seasons: true // true: read them from the titles, false: none, number[]: items per season
    };

    constructor(
        options = {},
        itemRenderer = null,
        headerRenderer = null,
        toggleRenderer = null,
        groupRenderer = null,
        thumbnails = null
    ) {
        if (options.handleWidth) this.#options.handleWidth = options.handleWidth;
        if (options.header === false) this.#options.header = false;
        if (options.open !== undefined) this.#options.open = Boolean(options.open);
        if (options.togglePosition !== undefined)
            this.#options.togglePosition = options.togglePosition;
        if (options.seasons !== undefined) this.#options.seasons = options.seasons;

        this.#itemRenderer = itemRenderer ?? new ItemRenderer(thumbnails);
        this.#headerRenderer = headerRenderer ?? new HeaderRenderer();
        this.#toggleRenderer = toggleRenderer ?? new ToggleRenderer();
        this.#groupRenderer = groupRenderer ?? new GroupRenderer();
    }

    render({
               host = null,
               iframe = null,
               info,
               current = null,
               onSelectItem = null,
               widths = null,
               togglePosition = this.#options.togglePosition
           }) {
        host = host ?? iframe?.parentElement; // no container to create
        if (!host) {
            throw new Error("[PanelRenderer] host or an attached iframe is required");
        }
        if (this.#host && this.#host !== host) this.clear(); // the host changed: clean the old one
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
        this.#setWidth(saved > 0 ? saved : (this.#panel ? this.#width : this.#defaultWidth));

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
                if (group?.hasAttribute("data-collapsed"))
                    this.#setCollapsed(group, false);
                // row.scrollIntoView?.({block: "nearest"});
                this.#reveal(row);
            } else {
                row.removeAttribute("aria-current");
            }
        }
    }

    clear() {
        cancelAnimationFrame(this.#revealRaf);
        this.#revealRaf = 0;
        this.#releaseAnchor();
        this.#panel?.remove(); // the scroll area and the resize handle go with it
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

    // ─── Host ───

    #setupHost(host) {
        host.classList.add("lp-host"); // the CSS shows the toggle when the host is hovered
        ensureRelative(host); // containing block of the panel; nothing else is changed on the host
    }

    // ─── Anchor ───
    // The panel follows the box of the iframe through CSS anchor positioning:
    // no observer, no measure, no wrapper, and the iframe is left untouched.

    #setupAnchor(iframe) {
        if (this.#iframe && this.#iframe !== iframe) {
            this.#iframe.style.removeProperty("anchor-name"); // the iframe was replaced
        }
        this.#iframe = iframe;

        if (!iframe || !CAN_ANCHOR) {
            // fallback: the panel is fitted to the host
            this.#host.style.removeProperty("--lp-anchor");
            delete this.#host.dataset.lpAnchored;
            return;
        }

        const name = (this.#anchorName ??= `--lp-a${++anchorId}`);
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
        const max = box ? Math.max(min, box * .7) : Infinity; // not measurable yet: the CSS max-width does the capping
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

    // ─── Resize handle ───

    #ensureResizeHandle(widths) {
        if (this.#handle) return;

        const handle = document.createElement("div");
        handle.className = "lp-handle";
        const w = this.#options.handleWidth;

        // Positioning only: the bar is drawn by the CSS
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
            drag = {startX: e.clientX, startWidth: this.#width};
            handle.setPointerCapture?.(e.pointerId);
            this.#host.dataset.lpResizing = "";
            this.#host.style.userSelect = "none";
            this.#host.style.cursor = "col-resize";
            // the iframe would swallow the pointer events during the drag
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

    // ─── Panel ───

    #ensurePanel() {
        if (this.#panel) return;

        const panel = document.createElement("div");
        panel.className = "lp-panel";
        panel.style.position = "absolute"; // everything else (inset, size, look) comes from the CSS

        const scroll = document.createElement("div");
        scroll.className = "lp-scroll";
        panel.appendChild(scroll);

        // One listener for everything the panel contains: the renderers only have to set data-* attributes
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
        this.#host.appendChild(panel); // after the iframe in the DOM, as anchor positioning requires
    }

    #onClick(event) {
        const action = event.target.closest?.("[data-lp-action]");
        if (action?.dataset.lpAction === "close") {
            this.#setOpen(false);
            this.#toggle?.focus(); // the close button is hidden now: keep the keyboard focus somewhere useful
            return;
        }
        if (action?.dataset.lpAction === "toggle-group") {
            const group = action.closest(".lp-group");
            if (group)
                this.#setCollapsed(group, !group.hasAttribute("data-collapsed"));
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
        for (const el of [this.#panel, this.#toggle]) {
            if (el && f.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)
                this.#host.appendChild(el); // l'ancre doit précéder l'élément ancré
        }
    }

    #fillPanel(items) {
        const scroll = this.#scroll;
        scroll.replaceChildren(); // clear panel content

        if (this.#options.header) {
            scroll.appendChild(
                this.#headerRenderer.render({count: items.length, canClose: true})
            );
        }

        const seasons = this.#options.seasons;
        const groups =
            seasons === false
                ? null
                : groupBySeason(items, Array.isArray(seasons) ? seasons : null);

        if (!groups) {
            for (let index = 0; index < items.length; index++)
                scroll.appendChild(this.#renderItem(items, index));
        } else {
            // First draw: only the season that is playing is unfolded. Afterward the choice of the user is kept.
            if (this.#collapsed === null) {
                const at = this.#current ?? 0;
                this.#collapsed = new Set(
                    groups.filter((g) => at < g.start || at >= g.end).map((g) => g.label)
                );
            }

            for (const {label, start, end} of groups) {
                const collapsed = this.#collapsed.has(label);

                const group = document.createElement("div");
                group.className = "lp-group";
                group.dataset.label = label;
                if (collapsed) group.dataset.collapsed = "";

                const body = document.createElement("div");
                body.className = "lp-group-items";
                for (let index = start; index < end; index++)
                    body.appendChild(this.#renderItem(items, index));

                group.append(
                    this.#groupRenderer.render({label, count: end - start, collapsed}),
                    body
                );
                scroll.appendChild(group);
            }
        }

        if (this.#current != null) {
            const row = this.#scroll.querySelector(`[data-index="${this.#current}"]`);
            if (row) {
                const group = row.closest(".lp-group");
                if (group?.hasAttribute("data-collapsed")) {
                    this.#setCollapsed(group, false);
                }
                cancelAnimationFrame(this.#revealRaf);
                this.#revealRaf = requestAnimationFrame(() => this.#reveal(row));
            }
        }
    }

    #renderItem(items, index) {
        return this.#itemRenderer.render(
            items[index],
            index,
            index === this.#current
        );
    }

    #setCollapsed(group, collapsed) {
        group.toggleAttribute("data-collapsed", collapsed);
        group
            .querySelector("[data-lp-action=toggle-group]")
            ?.setAttribute("aria-expanded", String(!collapsed));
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
        if (!box.height) return; // hidden (host hidden, display:none): nothing to measure

        const rect = row.getBoundingClientRect();
        const head = scroll.querySelector(".lp-head")?.offsetHeight ?? 0; // sticky: it covers the top of the list
        const top = box.top + head;

        if (rect.top < top) scroll.scrollTop -= top - rect.top;
        else if (rect.bottom > box.bottom) scroll.scrollTop += rect.bottom - box.bottom;
    }

    // ─── Toggle ───

    #ensureToggle(position) {
        if (this.#toggle) {
            if (typeof position === "string") this.#toggle.dataset.pos = position;
            return;
        }
        const toggle = this.#toggleRenderer.render({position});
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
            this.#toggleRenderer.update?.(toggle, open); // optional: a custom renderer may adapt its labels
        }
    }
}

