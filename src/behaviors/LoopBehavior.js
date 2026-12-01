import {Emitter} from "../utils/Emitter.js";

/** Two restarts closer than this are treated as a broken video that "ends" at once: stop looping it. */
const MIN_RESTART_GAP_MS = 1000;
/** An item change this close to the end of the video that was playing is a move by the list. */
const END_NEAR_S = 2;
/** After a restart, how long a move by the list is corrected, and how many times. */
const WATCH_MS = 2500;
const MAX_RETRIES = 3;

/**
 * ROLE: replay the CURRENT VIDEO when it ends (ItemLoopBehavior loops the whole list), and let the page
 * switch it on and off.
 *
 *   const loop = new LoopBehavior();
 *   region.use(loop);
 *   loop.toggle();
 *   loop.on("change", ({enabled}) => …);
 *
 * Why the index is remembered while playing: when "ended" arrives, a playlist may already point to the next
 * item. And after the restart, the player may still move on by itself: for a short time, a move to another
 * item is answered by asking for the looped video again.
 */
export class LoopBehavior {
    #region = null;
    #enabled;
    #events = new Emitter();
    #offs = [];
    #lastRestart = 0;
    #playing = -1;
    #time = null;
    #duration = null;
    /** {index, until, retries} while a restart is being watched. */
    #watch = null;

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
            if (!next) this.#watch = null;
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
        this.#playing = region.currentIndex ?? -1;
        this.#offs.push(
            region.on("state", ({state, index}) => this.#onState(state, index)),
            region.on("time", ({time, duration}) => {
                this.#time = time;
                this.#duration = duration ?? this.#duration;
            }),
            region.on("change", ({reason, index}) => reason === "item" && this.#onItem(index))
        );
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
            // while a restart is watched, the video that plays may be the wrong one: do not believe it
            if (!this.#watching()) this.#playing = index ?? this.#region.currentIndex;
        } else if (state === "ended") this.#onEnded();
    }

    #onItem(index) {
        const region = this.#region;
        const atEnd = this.#nearEnd();
        this.#time = null;

        if (this.#watching()) return this.#follow(index);
        if (region.playerState !== "playing" || index === this.#playing) return;

        // the list moved on right at the end of the video, and "ended" never came
        if (this.#enabled && atEnd) return this.#onEnded();
        this.#playing = index;
    }

    #onEnded() {
        const region = this.#region;
        if (!this.#enabled || !region?.current) return;
        if (Date.now() - this.#lastRestart < MIN_RESTART_GAP_MS) return;
        this.#lastRestart = Date.now();

        if (!region.current.isPlaylist) return void region.seekTo(0, {play: true});

        const index = this.#playing >= 0 ? this.#playing : region.currentIndex;
        this.#watch = {index, until: Date.now() + WATCH_MS, retries: 0};
        this.#replay(index);
    }

    /** The list went to another item after our restart: ask again, a few times. */
    #follow(index) {
        const watch = this.#watch;
        if (index === watch.index) {
            this.#watch = null;                        // the restart landed
            return;
        }
        if (watch.retries >= MAX_RETRIES) return;
        watch.retries++;
        this.#replay(watch.index);
    }

    #replay(index) {
        const region = this.#region;
        if (region.view?.kind === "youtube") region.command("playVideoAt", [index]);
        else region.selectItem(index, {autoplay: true});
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
}