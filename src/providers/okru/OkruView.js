import {restrictIframeFullscreen} from "../../utils/fullscreen.js";
import {injectStyles} from "../../utils/dom.js";
import {MediaView} from "../../views/MediaView.js";
import {VideoListInfo} from "../../models/VideoListInfo.js";
import {OkruIframeBridge, OkruBridgeEvent} from "./OkruIframeBridge.js";

const CONTROLS_STYLE_ID = "lp-okru-controls-style";
// A rule, not an inline style: the panel writes iframe.style.pointerEvents while it is resized.
const CONTROLS_CSS = `iframe[data-lp-controls="off"]{pointer-events:none}`;

/**
 * An Ok.ru iframe + its bridge. Ok.ru has no "load" command: loading = changing the src.
 * A list of videos is emulated here: the view moves through the ids and goes to the next one on `ended`.
 */
export class OkruView extends MediaView {
    kind = "okru";
    togglePosition = "top-right";

    #createIframe;
    #urlBuilder;
    #bridge = null;
    /** @type {{ id: string, info: object|null }[]} a single video is a list of one */
    #items = [];
    #index = 0;
    #started = false;
    #controls;
    #autoAdvance;

    /**
     * @param {OkruEmbedSrcBuilder} options.urlBuilder
     * @param {(src: string) => HTMLIFrameElement} [options.createIframe] Required unless an iframe is adopted.
     * @param {HTMLIFrameElement} [options.iframe] An existing iframe to adopt.
     * @param {boolean} fullscreen
     * @param {boolean} controls
     */
    constructor({
                    urlBuilder,
                    createIframe = null,
                    iframe = null,
                    fullscreen = true,
                    controls = true,
                    autoAdvance = true
                }) {
        super();
        this.#urlBuilder = urlBuilder;
        this.#createIframe = createIframe;
        this.#controls = controls;
        this.#autoAdvance = autoAdvance;
        if (iframe) {
            const reloaded = !fullscreen && restrictIframeFullscreen(iframe);
            if (reloaded) iframe.src = iframe.src;
            this.#attach(iframe, false, {loaded: !reloaded});
        }
    }

    get canMute() {
        return true;
    }

    load(info, {autoplay = false, index = 0} = {}) {
        this.#items = info instanceof VideoListInfo
            ? info.videoIds.map((id, i) => ({id, info: info.videos[i] ?? null}))
            : [{id: info.videoId, info}];
        this.#show(index, autoplay);
    }

    play() {
        if (!this.#started && this.#items.length) return this.#show(this.#index, true);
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

    seekTo(seconds, {play = true} = {}) {
        if (this.#started && this.#bridge) {
            this.#bridge.command("seek", seconds);
            if (play) this.play();
            return;
        }

        // not started
        const item = this.#items[this.#index];
        if (!item || !this.root) return;
        this.#started = false;
        this.#bridge.resetState();
        this.root.src = this.#urlBuilder.build({
            videoId: item.id,
            autoplay: play,
            startSeconds: seconds
        });
    }

    mute() {
        this.#bridge?.command("mute");
    }

    unmute() {
        this.#bridge?.command("unmute");
    }

    setVolume(volume) {
        this.#bridge?.command("volume", volume);
    }

    command(name, args = null) {
        if (!this.#bridge) return false;
        this.#bridge.command(name, args);
        return true;
    }

    dispose() {
        // an adopted iframe stays in the page: give it back its pointer events
        this.root?.removeAttribute("data-lp-controls");
        this.#bridge?.disconnect();
        this.#bridge = null;
        this.#items = [];
        this.#started = false;
        super.dispose();
    }

    #show(index, autoplay) {
        const item = this.#items[index];
        if (!item) return;
        this.#started = false;
        this.#index = index;
        const src = this.#urlBuilder.build({
            videoId: item.id,
            autoplay,
            startSeconds: item.info?.startSeconds
        });
        if (this.root) {
            this.#bridge.resetState();
            this.root.src = src;
        } else {
            if (!this.#createIframe) throw new Error("OkruView: createIframe is required when no iframe is adopted");
            this.#attach(this.#createIframe(src), true);
        }
        if (this.#items.length > 1) this.emit({type: "itemChange", index});
    }

    #attach(iframe, owned, {loaded = false} = {}) {
        if (!this.#controls) {
            injectStyles(CONTROLS_STYLE_ID, CONTROLS_CSS);
            iframe.setAttribute("data-lp-controls", "off");
        }
        this.setRoot(iframe, owned);
        this.#bridge = new OkruIframeBridge(iframe, {loaded});
        this.#bridge.subscribe((e) => this.#onBridgeEvent(e), {
            types: [OkruBridgeEvent.VideoPlay, OkruBridgeEvent.VideoPause, OkruBridgeEvent.VideoEnded,
                OkruBridgeEvent.MuteChange, OkruBridgeEvent.VolumeChange,
                OkruBridgeEvent.TimeUpdate,
                OkruBridgeEvent.Error]
        });
        this.#bridge.connect();
    }

    #onBridgeEvent(e) {
        switch (e.type) {
            case OkruBridgeEvent.VideoPlay:
                this.#started = true;
                return this.emit({type: "state", state: "playing", index: this.#index});
            case OkruBridgeEvent.VideoPause:
                this.#started = true;
                return this.emit({type: "state", state: "paused", index: this.#index});
            case OkruBridgeEvent.VideoEnded:
                this.#started = false;
                this.emit({type: "state", state: "ended", index: this.#index});
                // end behavior
                if (this.#autoAdvance && this.#index + 1 < this.#items.length) this.next();
                return;
            case OkruBridgeEvent.VolumeChange:
            case OkruBridgeEvent.MuteChange:
                return this.emit({type: "sound", muted: e.muted, volume: e.volume});
            case OkruBridgeEvent.TimeUpdate:
                return this.emit({type: "time", time: e.time, duration: e.duration});
            case OkruBridgeEvent.Error:
                return this.emit({type: "error", error: new Error(e.message ?? "Ok.ru player error")});
        }
    }
}
