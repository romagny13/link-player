import { Emitter } from "../utils/Emitter.js";

/** Two restarts closer than this are treated as a broken video that "ends" at once: stop looping it. */
const MIN_RESTART_GAP_MS = 1000;

/**
 * ROLE: replay the CURRENT ITEM of a list / playlist when it ends (LoopBehavior replays the whole list).
 * On a single video it just restarts it. Same API as LoopBehavior: enabled, set, enable, disable, toggle, on("change").
 *
 *   const itemLoop = new ItemLoopBehavior();
 *   region.use(itemLoop);
 *   button.onclick = () => itemLoop.toggle();
 *
 * Why the index is remembered while playing: a YouTube playlist moves to the next item right after "ended",
 * so at that moment the region may already point to the next one.
 */
export class ItemLoopBehavior {
	#region = null;
	#enabled;
	#events = new Emitter();
	#offs = [];
	#playing = 0;
	#lastRestart = 0;

	constructor({ enabled = false } = {}) {
		this.#enabled = Boolean(enabled);
	}

	get enabled() {
		return this.#enabled;
	}

	set(enabled) {
		const next = Boolean(enabled);
		if (next !== this.#enabled) {
			this.#enabled = next;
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

	on(type, handler) {
		return this.#events.on(type, handler);
	}

	attach(region) {
		this.#region = region;
		this.#playing = region.currentIndex;
		this.#offs.push(
			region.on("state", ({ state }) => {
				if (state === "playing") this.#playing = region.currentIndex;
				else if (state === "ended") this.#onEnded();
			}),
			region.on("change", ({ reason, index }) => {
				if (reason === "item" && region.playerState === "playing") this.#playing = index;
			})
		);
	}

	dispose() {
		this.#offs.forEach((off) => off());
		this.#offs.length = 0;
		this.#events.clear();
		this.#region = null;
	}

	#onEnded() {
		const region = this.#region;
		if (!this.#enabled || !region?.current) return;
		if (Date.now() - this.#lastRestart < MIN_RESTART_GAP_MS) return;
		this.#lastRestart = Date.now();

		if (!region.current.isPlaylist) return void region.seekTo(0, { play: true });
		// YouTube already left for the next item: a raw playVideoAt always lands on the right one.
		if (region.view?.kind === "youtube") region.command("playVideoAt", [this.#playing]);
		else region.selectItem(this.#playing, { autoplay: true });
	}
}
