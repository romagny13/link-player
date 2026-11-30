// src/providers/tiktok/TikTokEmbedSrcBuilder.js

/** Option name -> query parameter of the TikTok Embed Player. */
const FLAGS = Object.freeze({
    controls: "controls",
    progressBar: "progress_bar",
    playButton: "play_button",
    volumeControl: "volume_control",
    fullscreenButton: "fullscreen_button",
    timestamp: "timestamp",
    musicInfo: "music_info",
    description: "description",
    rel: "rel",
    nativeContextMenu: "native_context_menu",
    closedCaption: "closed_caption"
});

const EMBED_PATH = /^\/(?:player\/v1|embed\/v2|embed)\/(\d+)\/?$/;

/**
 * Builds the src of a TikTok Embed Player iframe: https://www.tiktok.com/player/v1/ID?...
 *
 * @param {object} [options] Booleans, each one maps to a player parameter (see FLAGS):
 *   controls, progressBar, playButton, volumeControl, fullscreenButton, timestamp, musicInfo,
 *   description, rel, nativeContextMenu, closedCaption. Left undefined: the player's own default.
 *   `rel` is false by default (no related videos at the end).
 *   What a region asks (fullscreen: false, controls: false) always wins over these options.
 */
export class TikTokEmbedSrcBuilder {
    static #BASE_URL = "https://www.tiktok.com/player/v1";
    #options;

    constructor(options = {}) {
        this.#options = { ...options };
    }

    /** @param {{ videoId: string, autoplay?: boolean, fullscreen?: boolean, controls?: boolean }} params */
    build({ videoId, autoplay = false, fullscreen = true, controls = true, related = true } = {}) {
        if (!videoId) throw new TypeError("videoId is required");
        const q = new URLSearchParams();
        for (const [option, name] of Object.entries(FLAGS)) {
            if (this.#options[option] !== undefined) q.set(name, this.#options[option] ? "1" : "0");
        }
        if (autoplay) q.set("autoplay", "1");
        for (const [name, value] of Object.entries(this.#viewParams({ fullscreen, controls, related })))
            q.set(name, value)
        const s = q.toString();
        return `${TikTokEmbedSrcBuilder.#BASE_URL}/${encodeURIComponent(videoId)}${s ? `?${s}` : ""}`;
    }

    /**
     * An iframe already in the page: moved to the player URL (an /embed/v2/ iframe does not speak the
     * postMessage protocol) and made to follow the region (fullscreen button, controls).
     * The caller reloads the iframe when `changed`.
     * @returns {{src: string, changed: boolean}}
     */
    prepareAdopted(src, {fullscreen = true, controls = true, related = true} = {}) {
        let url;
        try {
            url = new URL(src);
        } catch {
            return {src, changed: false};
        }
        const match = EMBED_PATH.exec(url.pathname);
        if (!match) return {src, changed: false};
        let changed = false;
        const path = `/player/v1/${match[1]}`;
        if (url.pathname !== path) {
            url.pathname = path;
            changed = true;
        }
        for (const [name, value] of Object.entries(this.#viewParams({fullscreen, controls,related}))) {
            if (url.searchParams.get(name) === value) continue;
            url.searchParams.set(name, value);
            changed = true;
        }
        return {src: url.href, changed};
    }

    /** What a region asks of the embed, as URL parameters (nothing for the defaults). */
    #viewParams({fullscreen = true, controls = true, related = true} = {}) {
        return {
            ...controls ? {} : { controls: "0" },
            ...fullscreen ? {} : { fullscreen_button: "0" },
            ...related ? {} : { rel: "0" }
        };
    }
}
