import {MediaView} from "../../views/MediaView.js";
import {VideoListInfo} from "../../models/VideoListInfo.js";
import {injectStyles} from "../../utils/dom.js";
import {restrictIframeFullscreen} from "../../utils/fullscreen.js";
import {TikTokBridgeEvent, TikTokIframeBridge} from "./TikTokIframeBridge.js";

const CONTROLS_STYLE_ID = "lp-tiktok-controls-style";
const CONTROLS_CSS = `iframe[data-lp-controls="off"]{pointer-events:none}`;
/** After the start, the player may still announce a muted state for this long: that is the autoplay fallback. */
const UNMUTE_WINDOW_MS = 3000;

/** The video id of a player url (.../player/v1/ID), or null. */
function videoIdOf(src) {
    try {
        return /\/(\d{10,25})\/?$/.exec(new URL(src).pathname)?.[1] ?? null;
    } catch {
        return null;
    }
}

/**
 * A TikTok iframe + its bridge. The player has no "load" command: loading = changing the src.
 * A list of videos is emulated here (like OkruView): the view walks through the ids and goes to the
 * next one on `ended`. A single video is a list of one.
 *
 * STARTED. Until the user (or an autoplay) has started the video, the player only shows its poster and does
 * not take commands into account. So, while it has not started:
 *  - play()        reloads the item with autoplay (a click of the user on our button counts as the gesture);
 *  - seekTo(...)   reloads at that time with autoplay (or waits for the start when `play` is false);
 *  - mute() / unmute() and the start time of an item wait for the first play / pause event.
 * After the end of a video the player is considered "not started" again (play() replays it from the start).
 *
 */
export class TikTokView extends MediaView {
    kind = "tiktok";
    togglePosition = "top-right";
    fullscreenPosition = "top-left";

    #createIframe;
    #builder;
    #bridge = null;
    /** @type {{ id: string, info: object|null }[]} */
    #items = [];
    #index = 0;
    #fullscreen;
    #controls;
    #related;
    #autoAdvance;
    #muteOnLoad = false;
    #started = false;
    /** Commands that need a started player: [name, args][] */
    #deferred = [];
    /**
     * An autoplay without a gesture inside the iframe may start muted (browser policy). Right after the start,
     * if nobody asked for silence, the view tries ONCE to unmute.
     */
    #watchAutoMute = false;
    #unmuteDeadline = 0;
    #userMuted = false;

    /**
     * @param {TikTokEmbedSrcBuilder} options.builder
     * @param {(src: string) => HTMLIFrameElement} [options.createIframe] Required unless an iframe is adopted.
     * @param {HTMLIFrameElement} [options.iframe] An existing iframe to adopt.
     */
    constructor({
                    builder,
                    createIframe = null,
                    iframe = null,
                    fullscreen = true,
                    controls = true,
                    related = true,
                    autoAdvance = true
                }) {
        super();
        this.#builder = builder;
        this.#createIframe = createIframe;
        this.#fullscreen = fullscreen;
        this.#controls = controls;
        this.#related = related;
        this.#autoAdvance = autoAdvance;
        if (iframe) {
            const restricted = !fullscreen && restrictIframeFullscreen(iframe);
            const {src, changed} = builder.prepareAdopted(iframe.src, {fullscreen, controls, related});
            if (changed || restricted) iframe.src = src;       // assigning the same src would reload it for nothing
            // An adopted view never gets load(): keep its video so that play() can reload it.
            const id = videoIdOf(src);
            if (id) this.#items = [{id, info: null}];
            this.#attach(iframe, false);
        }
    }

    get canMute() {
        return true;
    }

    load(info, {autoplay = false, index = 0} = {}) {
        this.#muteOnLoad = Boolean(info.mute);
        this.#items =
            info instanceof VideoListInfo
                ? info.videoIds.map((id, i) => ({id, info: info.videos[i] ?? null}))
                : [{id: info.videoId, info}];
        this.#show(index, autoplay);
    }

    play() {
        // Not started: the command would be ignored, a new player with autoplay is what starts it.
        if (!this.#started && this.#items.length) return this.#show(this.#index, true);
        this.#bridge?.command("play");
    }

    /** Always sent: while an autoplay is still loading, it is kept until the player is ready and then pauses it. */
    pause() {
        this.#bridge?.command("pause");
    }

    next() {
        this.#show(this.#index + 1, true);
    }

    previous() {
        this.#show(this.#index - 1, true);
    }

    playAt(index) {
        this.#show(index, true);
    }

    /** Another item of the list: the src changes, with or without autoplay. */
    selectItem(info, index, {autoplay = true} = {}) {
        this.#show(index, autoplay);
    }

    seekTo(seconds, {play = true} = {}) {
        if (this.#started || !this.#items.length) {
            this.#bridge?.command("seekTo", seconds);
            if (play) this.#bridge?.command("play");
            return;
        }
        if (play) return this.#show(this.#index, true, {start: seconds});   // new player, at that time, playing
        this.#whenStarted("seekTo", seconds);                              // best effort: when the user starts it
    }

    mute() {
        this.#userMuted = true;
        this.#watchAutoMute = false;
        this.#whenStarted("mute");
    }

    unmute() {
        this.#userMuted = false;
        this.#whenStarted("unMute");
    }

    setVolume(volume) {
        const v = Math.round(Math.min(1, Math.max(0, volume)) * 100);
        this.#whenStarted("setVolume", v);
    }

    /** Raw command (escape hatch): sent as it is, kept by the bridge until the player talks. */
    command(name, args = null) {
        if (!this.#bridge) return false;
        this.#bridge.command(name, args ?? undefined);
        return true;
    }

    dispose() {
        this.root?.removeAttribute("data-lp-controls");
        this.#bridge?.disconnect();
        this.#bridge = null;
        this.#items = [];
        this.#deferred.length = 0;
        this.#started = false;
        super.dispose();
    }

    /** @param {{start?: number}} [options] start: seconds (default: the start of the item, if it has one) */
    #show(index, autoplay, {start} = {}) {
        const item = this.#items[index];
        if (!item) return;
        this.#index = index;
        this.#started = false;
        this.#deferred.length = 0;
        this.#watchAutoMute = autoplay && !this.#muteOnLoad && !this.#userMuted;
        this.#unmuteDeadline = 0;
        const src = this.#builder.build({
            videoId: item.id,
            autoplay,
            fullscreen: this.#fullscreen,
            controls: this.#controls,
            related: this.#related
        });
        if (this.root) {
            this.#bridge.resetState();
            this.root.src = src;
        } else {
            if (!this.#createIframe) throw new Error("TikTokView: createIframe is required when no iframe is adopted");
            this.#attach(this.#createIframe(src), true);
        }
        // A new src is a new player: what it must start with is asked again, once it has started.
        if (this.#muteOnLoad || this.#userMuted) this.#whenStarted("mute");
        const from = start ?? item.info?.startSeconds;
        if (from > 0) this.#whenStarted("seekTo", from);
        if (this.#items.length > 1) this.emit({type: "itemChange", index});
    }

    #whenStarted(name, args) {
        if (this.#started) this.#bridge?.command(name, args);
        else this.#deferred.push([name, args]);
    }

    /** The player says "muted" although nobody asked: one attempt to unmute (the browser may refuse). */
    #retryUnmute(e) {
        if (e.muted !== true || !this.#watchAutoMute || this.#userMuted) return;
        if (this.#unmuteDeadline && Date.now() > this.#unmuteDeadline) return;
        this.#watchAutoMute = false;
        this.#bridge?.command("unMute");
    }

    #markStarted() {
        if (this.#started) return;
        this.#started = true;
        if (this.#watchAutoMute) this.#unmuteDeadline = Date.now() + UNMUTE_WINDOW_MS;
        this.#deferred.splice(0).forEach(([name, args]) => this.#bridge?.command(name, args));
    }

    #attach(iframe, owned) {
        if (!this.#controls) {
            injectStyles(CONTROLS_STYLE_ID, CONTROLS_CSS);
            iframe.setAttribute("data-lp-controls", "off");
        }
        this.setRoot(iframe, owned);
        this.#bridge = new TikTokIframeBridge(iframe);
        this.#bridge.subscribe((e) => this.#onBridgeEvent(e), {
            types: [
                TikTokBridgeEvent.VideoPlay,
                TikTokBridgeEvent.VideoPause,
                TikTokBridgeEvent.VideoEnded,
                TikTokBridgeEvent.MuteChange,
                TikTokBridgeEvent.VolumeChange,
                TikTokBridgeEvent.TimeUpdate,
                TikTokBridgeEvent.Error
            ]
        });
        this.#bridge.connect();
    }

    #onBridgeEvent(e) {
        switch (e.type) {
            case TikTokBridgeEvent.VideoPlay:
                this.#markStarted();
                return this.emit({type: "state", state: "playing", index: this.#index});
            case TikTokBridgeEvent.VideoPause:
                this.#markStarted();
                return this.emit({type: "state", state: "paused", index: this.#index});
            case TikTokBridgeEvent.VideoEnded:
                this.#started = false;
                this.#deferred.length = 0;
                this.emit({type: "state", state: "ended", index: this.#index});
                // end behavior
                if (this.#autoAdvance && this.#index + 1 < this.#items.length) this.next();
                return;
            case TikTokBridgeEvent.MuteChange:
                this.emit({type: "sound", muted: e.muted, volume: e.volume});
                return this.#retryUnmute(e);
            case TikTokBridgeEvent.VolumeChange:
                return this.emit({type: "sound", muted: e.muted, volume: e.volume});
            case TikTokBridgeEvent.TimeUpdate:
                return this.emit({type: "time", time: e.time, duration: e.duration});
            case TikTokBridgeEvent.Error:
                return this.emit({type: "error", error: new Error(e.message || "TikTok player error")});
        }
    }
}