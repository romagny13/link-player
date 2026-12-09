import { toIndex } from "../utils/items.js";
import { restoreSavedStep, showOnInitStep } from "./steps.js";

const NOT_SAVED = new Set(["meta", "immediate", "detach", "adopt"]);
const MAX_SEEN = 50;
const realId = (id) => (typeof id === "string" && id !== "" && !id.includes("#") ? id : null); // "PL123#3" = id unknwon

export class StateService {
    #store;
    #enabled;
    #steps;
    #tracked = new Map(); // region -> unsubscribe

    constructor({ store, enabled = true, steps = [restoreSavedStep, showOnInitStep] }) {
        if (!store) throw new TypeError("StateService: a store is required");
        this.#store = store;
        this.#enabled = enabled;
        this.#steps = [...steps];
    }

    get enabled() { return this.#enabled; }

    initialize(region) {
        const ctx = { region, saved: this.read(region), service: this };
        for (const step of this.#steps) {
            let decision;
            try {
                decision = step(ctx);
            } catch (error) {
                region.report(error);
                continue;
            }
            if (!decision || !this.#apply(region, decision)) continue;
            if (decision.token != null) this.markSeen(region, decision.token);
            return decision;
        }
        return null;
    }

    track(region) {
        if (!this.#enabled || this.#tracked.has(region)) return;
        this.#tracked.set(region, region.afterNavigate((ctx) => this.#save(region, ctx)));
    }

    untrack(region) {
        this.#tracked.get(region)?.();
        this.#tracked.delete(region);
    }

    /** @returns {{key: string, videoId: string|null, index: number}|null} */
    read(region) {
        if (!this.#enabled) return null;
        const saved = this.#store.get(this.#key(region));
        if (!saved || typeof saved.key !== "string" || !saved.key) return null;
        return {
            key: saved.key,
            videoId: realId(saved.videoId),
            index: Number.isInteger(saved.index) && saved.index >= 0 ? saved.index : 0
        };
    }

    clear(region) {
        this.#store.remove(this.#key(region));
    }

    hasSeen(region, token) {
        return this.#enabled && this.#seen(region).includes(String(token));
    }

    markSeen(region, token) {
        if (!this.#enabled) return;
        const seen = this.#seen(region).filter((t) => t !== String(token));
        seen.push(String(token));
        this.#store.set(`seen:${region.name}`, seen.slice(-MAX_SEEN));
    }

    dispose() {
        for (const off of this.#tracked.values()) off();
        this.#tracked.clear();
    }

    #save(region, { info, index, item, reason }) {
        if (NOT_SAVED.has(reason) || !info) return;
        const record = { key: info.key, videoId: realId(item?.videoId ?? info.videoIds?.[index]), index };
        const previous = this.#store.get(this.#key(region));
        if (previous && previous.key === record.key && previous.index === record.index
            && (previous.videoId ?? null) === record.videoId) return; // rien n'a changé
        this.#store.set(this.#key(region), record);
    }

    #apply(region, { mode, key, index, autoplay }) {
        try {
            if (mode === "restore") return region.restore(key, { index });
            const info = region.get(key);
            if (!info) return false;
            const already = region.isCurrent(key) && (!info.isPlaylist || toIndex(index) === region.currentIndex);
            if (!already) region.navigate(key, { index, autoplay });
            return true;
        } catch (error) {
            region.report(error);
            return false;
        }
    }

    #seen(region) {
        const list = this.#store.get(`seen:${region.name}`);
        return Array.isArray(list) ? list : [];
    }

    #key(region) { return `state:${region.name}`; }
}