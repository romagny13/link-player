/** Event types sent to subscribers. */
export const YouTubeBridgeEvent = Object.freeze({
    Ready: "ready",
    StateChange: "stateChange",
    VideoPlay: "videoPlay",
    VideoPause: "videoPause",
    VideoBuffering: "videoBuffering",
    VideoEnded: "videoEnded",
    TimeUpdate: "timeUpdate",
    DurationChange: "durationChange",
    PlaylistIndexChange: "playlistIndexChange",
    VideoChange: "videoChange",
    VolumeChange: "volumeChange",
    MuteChange: "muteChange",
    RateChange: "rateChange",
    QualityChange: "qualityChange",
    Error: "error",
    Message: "message"
});

/**
 * A video of a playlist that ends does NOT make YouTube send the state 0 (ended): the player goes straight to the
 * next item (state -1 "unstarted", then 3, then 1). So "ended" is inferred: the item changes, or the state falls to
 * -1, while the video was playing within END_NEAR_S seconds of its end. (Time updates come about every second.)
 */
const END_NEAR_S = 2;

export class YouTubeIframeBridge {
    #iframe;
    #window;
    #listeners = new Map();
    #connected = false;
    #ready = false;
    #queue = [];
    #lastIndex = null;
    #known = {};
    /** Clock of the video that is playing, as known BEFORE the delivery being handled. */
    #lastTime = null;
    #lastDuration = null;
    /** An "ended" was already sent for the video that is playing / has just left: never twice. */
    #endSent = false;

    constructor(iframe, { window = globalThis } = {}) {
        this.#iframe = iframe;
        this.#window = window;
    }

    subscribe(onEvent, { types } = {}) {
        const wanted = types ? new Set(types) : null;
        this.#listeners.set(onEvent, wanted?.size ? wanted : null);
        return () => this.#listeners.delete(onEvent);
    }

    connect() {
        if (this.#connected) return;
        this.#connected = true;
        this.#window.addEventListener("message", this.#onMessage);
        this.#iframe.addEventListener("load", this.#onIframeLoaded);
        this.#handshake();
    }

    disconnect() {
        if (!this.#connected) return;
        this.#connected = false;
        this.#window.removeEventListener("message", this.#onMessage);
        this.#iframe.removeEventListener("load", this.#onIframeLoaded);
        this.#queue.length = 0;
        this.#listeners.clear();
    }

    command(func, args = []) {
        const message = { event: "command", func, args };
        if (this.#ready) this.send(message);
        else this.#queue.push(message);
    }

    send(message) {
        this.#iframe.contentWindow?.postMessage(JSON.stringify(message), this.#getTargetOrigin());
    }

    resetState() {
        this.#known = {};
        this.#lastIndex = null;
        this.#lastTime = null;
        this.#lastDuration = null;
        this.#endSent = false;
    }

    /** Tells the player to start sending messages to this page. */
    #handshake() {
        this.send({ event: "listening", id: 1, channel: "widget" });
    }

    /** Arrow function: `this` must stay the bridge when used as an event listener. */
    #onMessage = (e) => {
        if (e.source !== this.#iframe.contentWindow) return;
        const d = this.#parse(e.data);
        if (!d?.event) return;
        this.#emit({ type: YouTubeBridgeEvent.Message, name: d.event, info: d.info });
        switch (d.event) {
            case "onReady":
                this.#markReady();
                break;
            case "initialDelivery":
                this.#markReady();
                this.#handleDelivery(d.info);
                break;
            case "infoDelivery":
                this.#handleDelivery(d.info);
                break;
            case "onStateChange":
                this.#handleState(d.info);
                break;
            case "onError":
                this.#emit({ type: YouTubeBridgeEvent.Error, code: d.info });
        }
    };

    #onIframeLoaded = () => {
        this.#ready = false;
        this.#handshake();
    };

    #handleState(state) {
        const previous = this.#known.state;
        if (!this.#remember("state", state)) return;
        this.#emit({ type: YouTubeBridgeEvent.StateChange, state });
        switch (state) {
            case 1: // playing
                this.#endSent = false;
                this.#emit({ type: YouTubeBridgeEvent.VideoPlay });
                break;
            case 2: // paused
                this.#emit({ type: YouTubeBridgeEvent.VideoPause });
                break;
            case 3: // buffering
                this.#emit({ type: YouTubeBridgeEvent.VideoBuffering });
                break;
            case 0: // ended (single video, or last item of a list)
                this.#endSent = true;
                this.#emit({ type: YouTubeBridgeEvent.VideoEnded });
                break;
            case -1: // unstarted: the next item of a list, when the video that was playing was at its end
                if (previous === 1) this.#emitEndedIfAtEnd();
                break;
            // 5 (cued) only produces stateChange
        }
    }

    #handleDelivery(info = {}) {
        if (info.playerState != null) this.#handleState(info.playerState);

        // The list moves to another item: if the video was at its end it has ended. This is decided BEFORE the clock
        // of this delivery (the new video: 0:00) replaces the one of the video that has just left.
        const indexChanged = info.playlistIndex != null && info.playlistIndex !== this.#lastIndex;
        if (indexChanged && this.#lastIndex != null && this.#known.state === 1) this.#emitEndedIfAtEnd();

        if (info.currentTime != null) {
            this.#emit({ type: YouTubeBridgeEvent.TimeUpdate, time: info.currentTime, duration: info.duration });
            this.#lastTime = info.currentTime;
        }
        if (info.duration != null) {
            this.#emit({ type: YouTubeBridgeEvent.DurationChange, duration: info.duration });
            this.#lastDuration = info.duration;
        }
        if (indexChanged) {
            this.#lastIndex = info.playlistIndex;
            this.#emit({ type: YouTubeBridgeEvent.PlaylistIndexChange, index: info.playlistIndex });
        }
        if (info.videoData?.video_id && this.#remember("videoId", info.videoData.video_id)) this.#emit({
            type: YouTubeBridgeEvent.VideoChange,
            videoId: info.videoData.video_id,
            title: info.videoData.title,
            author: info.videoData.author
        });
        this.#handleSound(info);
        this.#handleRate(info.playbackRate);
        this.#handleQuality(info.playbackQuality);
    }

    /** Sends "ended" once, only when the video that was playing was within END_NEAR_S of its end. */
    #emitEndedIfAtEnd() {
        if (this.#endSent) return;
        const duration = this.#lastDuration;
        if (!(duration > 0) || this.#lastTime == null || this.#lastTime < duration - END_NEAR_S) return;
        this.#endSent = true;
        this.#emit({ type: YouTubeBridgeEvent.VideoEnded });
    }

    /** Volume and mute come together in a delivery; each one is notified on its own change. */
    #handleSound({ volume, muted } = {}) {
        const volumeChanged = this.#remember("volume", volume);
        const mutedChanged = this.#remember("muted", muted);
        const sound = { volume: this.#known.volume ?? null, muted: this.#known.muted ?? null };
        if (volumeChanged) this.#emit({ type: YouTubeBridgeEvent.VolumeChange, ...sound });
        if (mutedChanged) this.#emit({ type: YouTubeBridgeEvent.MuteChange, ...sound });
    }

    #handleRate(rate) {
        if (this.#remember("rate", rate)) this.#emit({ type: YouTubeBridgeEvent.RateChange, rate });
    }

    #handleQuality(quality) {
        if (this.#remember("quality", quality)) this.#emit({ type: YouTubeBridgeEvent.QualityChange, quality });
    }

    /** Marks the player as ready, sends the queued commands, then notifies `ready`. */
    #markReady() {
        if (this.#ready) return;
        this.#ready = true;
        this.#queue.splice(0).forEach((m) => this.send(m));
        this.#emit({ type: YouTubeBridgeEvent.Ready });
    }

    #remember(name, value) {
        if (value == null || this.#known[name] === value) return false;
        this.#known[name] = value;
        return true;
    }

    #emit(event) {
        for (const [onEvent, types] of [...this.#listeners]) {
            if (!(types ? types.has(event.type) : event.type !== YouTubeBridgeEvent.Message)) continue;
            try {
                onEvent(event);
            } catch (error) {
                console.error("[YouTubeIframeBridge] subscriber failed", error);
            }
        }
    }

    #parse(data) {
        if (typeof data !== "string") return null;
        try {
            return JSON.parse(data);
        } catch {
            return null;
        }
    }

    #getTargetOrigin() {
        try {
            return new URL(this.#iframe.src).origin;
        } catch {
            return "*";
        }
    }
}