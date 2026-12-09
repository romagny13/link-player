/**
 * ROLE: draw the playlist panel next to the active view, and keep it on the playing item.
 * Reads the region only through afterNavigate; clicking a row asks the region for that item.
 * One PanelRenderer per region (it is anchored to one host element).
 */
export class PanelBehavior {
    #panel;
    #store;
    #off = null;
    #drawn = null; // { info, root }
    #widths = null;

    /** @param {PanelRenderer} panel  @param {{get,set,remove}} [store] */
    constructor({panel, store = null}) {
        this.#panel = panel;
        this.#store = store;
    }

    get name() { return "panel"; }

    attach(region) {
        if (this.#store) {
            const key = `panel:${region.name}`;
            this.#widths = {
                get: () => this.#store.get(key)?.width ?? null,
                set: (width) => this.#store.set(key, {width}),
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

    #sync({region, info, index, view, reason}) {
        if (region.panelEnabled === false || !view?.root || !info.isPlaylist || !info.videos?.length) return this.#clear();

        const root = view.root;
        if (this.#drawn?.info === info && this.#drawn.root === root) {
            if (reason !== "meta") return this.#panel.setCurrent(index);
            return this.#panel.render({
                host: region.element, iframe: root, info, current: index, widths: this.#widths,
                togglePosition: view.togglePosition ?? undefined, onSelectItem: (i) => region.selectItem(i)
            });
        }

        // the panel is anchored to an iframe: another info / iframe, or new titles, draw it again
        this.#panel.clear();
        this.#drawn = {info, root};
        this.#panel.render({
            host: region.element,
            iframe: root,
            info,
            current: index,
            widths: this.#widths,
            togglePosition: view.togglePosition ?? undefined,
            onSelectItem: (i) => region.selectItem(i)
        });
    }

    #clear() {
        if (!this.#drawn) return;
        this.#panel.clear();
        this.#drawn = null;
    }
}
