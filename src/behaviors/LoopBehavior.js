import { Emitter } from "../utils/Emitter.js";

/** Two restarts closer than this are treated as a broken video that "ends" at once: stop looping it. */
const MIN_RESTART_GAP_MS = 1000;
/** After a restart, how long the behavior keeps watching that the list does not move on by itself. */
const GUARD_MS = 2500;
/** How many times the video is asked again when the list moves on anyway. */
const MAX_TRIES = 3;
/** "Near the end" of a video, in seconds (used when the `ended` event is missed). */
const NEAR_END_S = 1.5;

/**
 * ROLE: replay the CURRENT VIDEO when it ends, even inside a list / playlist (ItemLoopBehavior loops the whole list).
 *  - a single video: back to 0:00 and play;
 *  - a video of a list / playlist: the same video starts again, the list does not move on.
 *
 *   const loop = new LoopBehavior();
 *   region.use(loop);
 *   loop.toggle();                       // a button
 *   loop.on("change", ({enabled}) => …); // keep the button in sync
 *
 * Why it is not a single command: a YouTube playlist moves to the next item BY ITSELF right after "ended",
 * and our `playVideoAt` can arrive before that automatic move (which then wins). So after a restart the behavior
 * watches the video for GUARD_MS: if the list lands on another item, it asks for the looped one again.
 * If "ended" itself is missed, an item change right at the end of a video (time >= duration - NEAR_END_S) is
 * treated the same way.
 */
export class LoopBehavior {
    #region = null;
    #enabled;
    #events = new Emitter();
    #offs = [];
    #playing = 0;
    #lastRestart = 0;
    #guard = null;
    #nearEnd = false;

    /** @param {{enabled?: boolean}} [options] enabled: looping is on from the start (default: off). */
    constructor({ enabled = false } = {}) {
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
            if (!next) this.#guard = null;
            this.#events.emit("change", { enabled: next });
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
        this.#playing = region.currentIndex;
        this.#offs.push(
            region.on("state", ({ state }) => {
                if (state === "ended") this.#onEnded();
                else if (state === "playing" && !this.#active()) this.#playing = region.currentIndex;
            }),
            region.on("time", ({ time, duration }) => {
                this.#nearEnd = duration > 0 && time >= duration - NEAR_END_S;
            }),
            region.on("change", ({ reason, index }) => {
                if (reason === "item") this.#onItem(index);
            })
        );
    }

    dispose() {
        this.#offs.forEach((off) => off());
        this.#offs.length = 0;
        this.#events.clear();
        this.#guard = null;
        this.#region = null;
    }

    #active() {
        if (this.#guard && Date.now() > this.#guard.until) this.#guard = null;
        return this.#guard;
    }

    #onEnded() {
        const region = this.#region;
        if (!this.#enabled || !region?.current) return;
        if (Date.now() - this.#lastRestart < MIN_RESTART_GAP_MS) return;
        if (!region.current.isPlaylist) {
            this.#lastRestart = Date.now();
            return void region.seekTo(0, { play: true });
        }
        this.#arm(this.#playing);
    }

    #onItem(index) {
        const region = this.#region;
        const guard = this.#active();
        if (this.#enabled && guard) {
            // the list moved on after our restart: ask again for the looped video
            if (index !== guard.index && guard.tries < MAX_TRIES) {
                guard.tries++;
                this.#play(guard.index);
            }
            return;
        }
        if (this.#enabled && this.#nearEnd && index !== this.#playing && region.current?.isPlaylist) {
            // "ended" was not seen, but the list moved on right at the end of the video
            this.#arm(this.#playing);
            return;
        }
        if (region.playerState === "playing") this.#playing = index;
    }

    #arm(index) {
        this.#lastRestart = Date.now();
        this.#nearEnd = false;
        this.#guard = { index, until: Date.now() + GUARD_MS, tries: 0 };
        this.#play(index);
    }

    #play(index) {
        const region = this.#region;
        if (region.view?.kind === "youtube") region.command("playVideoAt", [index]);
        else region.selectItem(index, { autoplay: true });
    }
}