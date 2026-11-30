// src/behaviors/LoopBehavior.js
import {Emitter} from "../utils/Emitter.js";

/** Two restarts closer than this are treated as a broken video that "ends" at once: stop looping it. */
const MIN_RESTART_GAP_MS = 1000;

/**
 * ROLE: replay when the video ends, and let the page switch it on and off.
 *
 * What "replay" means:
 *  - a single video: back to 0:00 and play;
 *  - a list / playlist: nothing while there is a next item (the player goes on by itself); when the LAST item
 *    ends, the list starts again at its first item. (A list whose length is unknown never loops: the last item
 *    cannot be told.)
 *
 * The behavior owns its state and its API, the region stays untouched:
 *   const loop = new LoopBehavior();
 *   region.use(loop);
 *   loop.toggle();                       // a button
 *   loop.on("change", ({enabled}) => …); // keep the button in sync
 *
 * It only uses the public API of the region (the `state` event, seekTo, selectItem, canGoNextItem).
 */
export class LoopBehavior {
    #region = null;
    #enabled;
    #events = new Emitter();
    #off = [];
    #lastRestart = 0;

    /** @param {{enabled?: boolean}} [options] enabled: looping is on from the start (default: off). */
    constructor({enabled = false} = {}) {
        this.#enabled = Boolean(enabled);
    }

    get enabled() {
        return this.#enabled;
    }

    /** @returns {boolean} the new state. */
    set(enabled) {
        const next = Boolean(enabled);
        if (next !== this.#enabled) {
            this.#enabled = next;
            this.#events.emit("change", {enabled: next});
        }
        return this.#enabled;
    }

    enable() {
        return this.set(true);
    }

    disable() {
        return this.set(false);
    }

    toggle() {
        return this.set(!this.#enabled);
    }

    /** `change` → `{enabled}`. @returns {() => void} unsubscribe */
    on(type, handler) {
        return this.#events.on(type, handler);
    }

    attach(region) {
        this.#region = region;
        this.#off.push(region.on("state", ({state}) => state === "ended" && this.#onEnded()));
    }

    dispose() {
        this.#off.forEach((off) => off());
        this.#off.length = 0;
        this.#events.clear();
        this.#region = null;
    }

    #onEnded() {
        const region = this.#region;
        if (!this.#enabled || !region?.current) return;
        if (region.canGoNextItem) return;                         // middle of a list: let the player go on
        if (Date.now() - this.#lastRestart < MIN_RESTART_GAP_MS) return;
        this.#lastRestart = Date.now();

        if (region.current.isPlaylist) region.selectItem(0, {autoplay: true});
        else region.seekTo(0, {play: true});
    }
}