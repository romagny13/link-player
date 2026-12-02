export class YouTubeEmbedSrcBuilder {
    static #BASE_URL = "https://www.youtube.com/embed";

    #enablejsapi;
    #origin;

    constructor({enablejsapi = false, origin = globalThis.location?.origin} = {}) {
        this.#enablejsapi = Boolean(enablejsapi);
        this.#origin = origin && origin !== "null" ? origin : null; // "null" = file:// pages
    }

    get enablejsapi() {
        return this.#enablejsapi;
    }

    get origin() {
        return this.#origin;
    }

    buildVideoSrc(videoId, {autoplay, startSeconds, mute, fullscreen, controls, related} = {}) {
        if (!videoId) throw new TypeError("buildVideoSrc(): videoId is required");
        const q = this.#params({autoplay, startSeconds, mute, fullscreen, controls, related});
        return this.#url(encodeURIComponent(videoId), q);
    }

    buildVideoListSrc(videoIds, {autoplay, index, startSeconds, mute, fullscreen, controls, related} = {}) {
        if (!Array.isArray(videoIds) || !videoIds.length)
            throw new TypeError("buildVideoListSrc(): a non-empty array is required");

        const q = this.#params({autoplay, startSeconds, mute, fullscreen, controls, related});
        q.set("playlist", videoIds.join(","));
        return this.#url(encodeURIComponent(videoIds[0]), q);
    }

    buildPlaylistSrc(playlistId, {autoplay, videoId, mute, fullscreen, controls, related} = {}) {
        if (!playlistId) throw new TypeError("buildPlaylistSrc(): playlistId is required");

        const q = this.#params({autoplay, mute, fullscreen, controls, related});
        q.set("list", playlistId);
        return this.#url(videoId ? encodeURIComponent(videoId) : "videoseries", q);
    }

    /**
     * An iframe already in the page: what its src needs so that commands reach it (enablejsapi, origin)
     * and so that it follows the region (fs, controls). The caller reloads the iframe when `changed`.
     * @returns {{src: string, changed: boolean}}
     */
    prepareAdopted(src, {fullscreen = true, controls = true, related = true} = {}) {
        let url;
        try {
            url = new URL(src);
        } catch {
            return {src, changed: false};
        }
        let changed = false;
        const set = (name, value) => {
            if (url.searchParams.get(name) === value) return;
            url.searchParams.set(name, value);
            changed = true;
        };
        set("enablejsapi", "1");
        if (this.#origin) set("origin", this.#origin);
        for (const [name, value] of Object.entries(this.#viewParams({fullscreen, controls, related})))
            set(name, value);
        return {src: url.href, changed};
    }

    /** What a region asks of the embed, as URL parameters (nothing for the defaults). */
    #viewParams({fullscreen = true, controls = true, related = true} = {}) {
        return {
            // YouTube keeps its fullscreen button even without the iframe permission: fs=0 removes it.
            ...(fullscreen ? {} : {fs: "0"}),
            // controls=0 hides the control bar (and its fullscreen button); disablekb=1 turns off its shortcuts.
            ...(controls ? {} : {controls: "0", disablekb: "1"}),
            ...related ? {} : {rel: "0"}
        };
    }

    #params({autoplay, startSeconds, mute, fullscreen, controls, related} = {}) {
        const q = new URLSearchParams();
        if (this.#enablejsapi) {
            q.set("enablejsapi", "1");
            if (this.#origin) q.set("origin", this.#origin);
        }
        if (autoplay) q.set("autoplay", "1");
        if (mute) q.set("mute", "1");
        if (startSeconds > 0) q.set("start", String(Math.floor(startSeconds)));
        for (const [name, value] of Object.entries(this.#viewParams({fullscreen, controls, related})))
            q.set(name, value);
        return q;
    }

    #url(path, q) {
        const s = q.toString();
        return `${YouTubeEmbedSrcBuilder.#BASE_URL}/${path}${s ? `?${s}` : ""}`;
    }
}