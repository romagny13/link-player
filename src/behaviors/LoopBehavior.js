import { Emitter } from "../utils/Emitter.js";

export const LoopMode = Object.freeze({
    OFF: "off",
    VIDEO: "video",
    LIST: "list"
});

const MODES = new Set(Object.values(LoopMode));
const CYCLE = [LoopMode.OFF, LoopMode.VIDEO, LoopMode.LIST];

/** Two restarts closer than this are treated as a broken video that "ends" at once: stop looping it. */
const MIN_RESTART_GAP_MS = 1000;
/** An item change this close to the end of the video that was playing is a move by the list. */
const END_NEAR_S = 2;
/** After a restart, how long a move by the list is corrected, and how many times. */
const WATCH_MS = 2500;
const MAX_RETRIES = 3;

export class LoopBehavior {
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
    constructor({mode = LoopMode.OFF} = {}) {
        this.#mode = LoopBehavior.#check(mode);
    }

    static #check(mode) {
        if (!MODES.has(mode)) throw new TypeError(`LoopBehavior: unknown mode ${JSON.stringify(mode)} (expected ${[...MODES].join(", ")})`);
        return mode;
    }

    get name() { return "loop"; }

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
            this.#events.emit("change", {mode: next, enabled: next !== LoopMode.OFF});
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
        } else if (state === "ended") this.#onEnded(index);
    }

    #onItem(index) {
        const region = this.#region;
        const atEnd = this.#nearEnd();
        this.#time = null;

        if (this.#watching()) return this.#follow(index);
        if (region.playerState !== "playing" || index === this.#playing) return;

        // the list moved on right at the end of the video, and "ended" never came
        if (this.#mode === LoopMode.VIDEO && atEnd) return this.#onEnded();
        this.#playing = index;
    }

    #onEnded(endedIndex) {
        const region = this.#region;
        if (this.#mode === LoopMode.OFF || !region?.current) return;
        const isList = region.current.isPlaylist;

        // "list": an item that is not the last one is followed by the next one, by the player itself
        if (this.#mode === LoopMode.LIST && isList && this.#hasNext(endedIndex)) return;

        if (Date.now() - this.#lastRestart < MIN_RESTART_GAP_MS) return;
        this.#lastRestart = Date.now();

        if (!isList) return void region.seekTo(0, {play: true});
        if (this.#mode === LoopMode.LIST) return void region.selectItem(0, {autoplay: true});

        const index = this.#playing >= 0 ? this.#playing : region.currentIndex;
        this.#watch = {index, until: Date.now() + WATCH_MS, retries: 0};
        this.#replay(index);
    }

    /** Tells whether the item that ended is followed by another one in the list. */
    #hasNext(endedIndex) {
        const total = this.#region.itemCount;
        const index = endedIndex ?? this.#region.currentIndex;
        if (index == null) return false;

        // Real YouTube playlist: the count arrives asynchronously from the player.
        // Unknown (0/null/undefined) is not "no next": do not restart at 0 on a guess.
        if (!(total > 0)) return true;

        return index < total - 1;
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
