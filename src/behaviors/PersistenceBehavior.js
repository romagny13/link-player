const NOT_SAVED = new Set(["meta", "immediate", "detach", "adopt"]);

/** ROLE: remember where each region was (info key + item) and restore it. */
export class PersistenceBehavior {
    #store;
    #enabled;
    #offs = new Map(); // region -> unsubscribe (one instance serves every region)

    constructor({store, enabled = true}) {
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
        return {key: saved.key, index: Number.isInteger(saved.index) && saved.index >= 0 ? saved.index : 0};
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
}
