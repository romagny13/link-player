// src/providers/tiktok/TikTokView.js
import {MediaView} from "../../views/MediaView.js";
import {VideoListInfo} from "../../models/VideoListInfo.js";
import {injectStyles} from "../../utils/dom.js";
import {restrictIframeFullscreen} from "../../utils/fullscreen.js";
import {TikTokBridgeEvent, TikTokIframeBridge} from "./TikTokIframeBridge.js";

const CONTROLS_STYLE_ID = "lp-tiktok-controls-style";
const CONTROLS_CSS = `iframe[data-lp-controls="off"]{pointer-events:none}`;

/**
 * A TikTok iframe + its bridge. The player has no "load" command: loading = changing the src.
 * A list of videos is emulated here (like OkruView): the view walks through the ids and goes to the
 * next one on `ended`. A single video is a list of one.
 *
 * Not supported by the TikTok player: volume level (setVolume does nothing), start time in the url
 * (a `start` is applied with a seekTo once the player is ready).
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
    #muteOnLoad = false;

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
                    related = true
                }) {
        super();
        this.#builder = builder;
        this.#createIframe = createIframe;
        this.#fullscreen = fullscreen;
        this.#controls = controls;
        this.#related = related;
        if (iframe) {
            const restricted = !fullscreen && restrictIframeFullscreen(iframe);
            const {src} = builder.prepareAdopted(iframe.src, {fullscreen, controls,related});
            iframe.src = src;  // if (changed || restricted)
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
        this.#bridge?.command("play");
    }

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
        this.#bridge?.command("seekTo", seconds);
        if (play) this.#bridge?.command("play");
    }

    mute() {
        this.#bridge?.command("mute");
    }

    unmute() {
        this.#bridge?.command("unMute");
    }

    /** The TikTok player has no volume command. */
    setVolume(volume) {
    }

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
        super.dispose();
    }

    #show(index, autoplay) {
        const item = this.#items[index];
        if (!item) return;
        this.#index = index;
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
        // A new src is a new player: what it must start with is asked again (queued until it is ready).
        if (this.#muteOnLoad) this.#bridge.command("mute");
        const start = item.info?.startSeconds;
        if (start > 0) this.#bridge.command("seekTo", start);
        if (this.#items.length > 1) this.emit({type: "itemChange", index});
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
                return this.emit({type: "state", state: "playing", index: this.#index});
            case TikTokBridgeEvent.VideoPause:
                return this.emit({type: "state", state: "paused", index: this.#index});
            case TikTokBridgeEvent.VideoEnded:
                this.emit({type: "state", state: "ended", index: this.#index});
                if (this.#index + 1 < this.#items.length) this.next();
                return;
            case TikTokBridgeEvent.VolumeChange:
            case TikTokBridgeEvent.MuteChange:
                return this.emit({type: "sound", muted: e.muted, volume: e.volume});
            case TikTokBridgeEvent.TimeUpdate:
                return this.emit({type: "time", time: e.time, duration: e.duration});
            case TikTokBridgeEvent.Error:
                return this.emit({type: "error", error: new Error(e.message || "TikTok player error")});
        }
    }
}
