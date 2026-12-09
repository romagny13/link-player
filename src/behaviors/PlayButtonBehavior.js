// src/behaviors/PlayButtonBehavior.js
const toList = (value) => value == null ? [] : (value instanceof Element ? [value] : [...value]);

/**
 * ROLE: a play / pause button for a region, kept in sync with the player.
 *
 * On each button it sets:
 *   data-state     "idle" (nothing played yet) | "playing" | "paused" | "ended"
 *   class          `playingClass` while playing (default "is-playing"; "" to disable)
 *   aria-label / title   `labels.play` or `labels.pause`
 *   disabled       while the region has no view to drive
 *
 *   region.use(new PlayButtonBehavior(document.querySelector("#play")));
 *
 * One instance per region (it keeps its region), any number of buttons.
 */
export class PlayButtonBehavior {
    #elements;
    #labels;
    #playingClass;
    #region = null;
    #offs = [];

    /** @param {Element|Iterable<Element>} elements  @param {{labels?: {play, pause}, playingClass?: string}} [options] */
    constructor(elements, {labels = {}, playingClass = "is-playing"} = {}) {
        this.#elements = toList(elements);
        this.#labels = {play: "Play", pause: "Pause", ...labels};
        this.#playingClass = playingClass;
    }

    get name() { return "playButton"; }

    attach(region) {
        this.#region = region;
        const onClick = () => region.togglePlay();
        for (const el of this.#elements) {
            el.addEventListener("click", onClick);
            this.#offs.push(() => el.removeEventListener("click", onClick));
        }
        this.#offs.push(
            region.on("state", () => this.#sync()),
            region.afterNavigate(() => this.#sync(), {immediate: true})
        );
        this.#sync();
    }

    dispose() {
        this.#offs.forEach((off) => off());
        this.#offs.length = 0;
        for (const el of this.#elements) {
            el.removeAttribute("data-state");
            el.removeAttribute("aria-label");
            el.disabled = false;
            if (this.#playingClass) el.classList.remove(this.#playingClass);
        }
        this.#region = null;
    }

    #sync() {
        const region = this.#region;
        if (!region) return;
        const state = region.playerState ?? "idle";
        const playing = state === "playing";
        const label = playing ? this.#labels.pause : this.#labels.play;
        for (const el of this.#elements) {
            el.dataset.state = state;
            el.disabled = !region.view;
            el.setAttribute("aria-label", label);
            el.title = label;
            if (this.#playingClass) el.classList.toggle(this.#playingClass, playing);
        }
    }
}