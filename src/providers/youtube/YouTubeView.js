import {MediaView} from "../../views/MediaView.js";
import {VideoInfo} from "../../models/VideoInfo.js";
import {VideoListInfo} from "../../models/VideoListInfo.js";
import {PlaylistInfo} from "../../models/PlaylistInfo.js";
import {YouTubeIframeBridge, YouTubeBridgeEvent} from "./YouTubeIframeBridge.js";
import {restrictIframeFullscreen} from "../../utils/fullscreen.js";


/**
 * A YouTube iframe + its bridge. The iframe is created once (src), then driven with API commands:
 * loading another video does NOT replace the iframe. An existing iframe can be adopted (`iframe` option).
 */
export class YouTubeView extends MediaView {
    kind = "youtube";
    togglePosition = "bottom-left";

    #builder;
    #createIframe;
    #fullscreen;
    #controls;
    #related;
    #autoAdvance;
    #info = null;
    #index = 0;
    #revert = null;
    #bridge = null;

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
            this.#prepareAdopted(iframe);
            this.#attach(iframe, false);
        }
    }

    get canMute() {
        return true;
    }

    /** Reloaded once for everything that needs it (jsapi, origin, fs, controls, removed permission: it only applies at the next navigation). */
    #prepareAdopted(iframe) {
        const restricted = !this.#fullscreen && restrictIframeFullscreen(iframe);
        const { src, changed } = this.#builder.prepareAdopted(iframe.src, {
            fullscreen: this.#fullscreen, controls: this.#controls, related: this.#related
        });
        if (changed || restricted) iframe.src = src;
    }

    load(info, {autoplay = false, index = 0} = {}) {
        this.#info = info;
        this.#index = index;
        this.#revert = null;

        const verb = autoplay ? "load" : "cue";
        if (!this.root) {
            this.#attach(this.#createIframe(this.#src(info, {autoplay, index})), true);
            if (index > 0) {
                if (info instanceof VideoListInfo) this.#bridge.command(`${verb}Playlist`, [info.videoIds, index, 0]);
                else if (info instanceof PlaylistInfo)
                    this.#bridge.command(`${verb}Playlist`, [{
                        list: info.playlistId,
                        listType: "playlist",
                        index,
                        startSeconds: 0
                    }]);
            }
            return;
        }
        this.#bridge.resetState();
        if (info instanceof VideoInfo) this.#bridge.command(`${verb}VideoById`, [info.videoId, info.startSeconds ?? 0]);
        else if (info instanceof VideoListInfo) this.#bridge.command(`${verb}Playlist`, [info.videoIds, index, 0]);
        else if (info instanceof PlaylistInfo)
            this.#bridge.command(`${verb}Playlist`, [{
                list: info.playlistId, listType: "playlist",
                index: index || this.#indexOfStartVideo(info), startSeconds: 0
            }]);
        else throw new Error("Invalid operation: VideoInfo, VideoListInfo or PlaylistInfo expected.");
        if (info.mute) this.mute();
    }

    play() {
        this.#revert = null;
        this.#bridge?.command("playVideo");
    }

    pause() {
        this.#bridge?.command("pauseVideo");
    }

    next() {
        this.#revert = null;
        this.#bridge?.command("nextVideo");
    }

    previous() {
        this.#revert = null;
        this.#bridge?.command("previousVideo");
    }

    playAt(index) {
        this.#revert = null;
        this.#bridge?.command("playVideoAt", [index]);
    }

    seekTo(seconds, {play = true} = {}) {
        this.#revert = null;
        this.#bridge?.command("seekTo", [seconds, true]);
        if (play) this.#bridge?.command("playVideo");
    }

    /** One postMessage, the iframe is kept. Without autoplay the item is only cued. */
    selectItem(info, index, {autoplay = true} = {}) {
        this.#revert = null;
        this.#index = index;
        if (autoplay) return this.playAt(index);
        if (info instanceof VideoListInfo) this.#bridge?.command("cuePlaylist", [info.videoIds, index, 0]);
        else if (info instanceof PlaylistInfo)
            this.#bridge?.command("cuePlaylist", [{
                list: info.playlistId,
                listType: "playlist",
                index,
                startSeconds: 0
            }]);
    }

    mute() {
        this.#bridge?.command("mute");
    }

    unmute() {
        this.#bridge?.command("unMute");
    }

    setVolume(volume) {
        this.#bridge?.command("setVolume", [Math.round(volume * 100)]);
    }

    command(name, args = null) {
        if (!this.#bridge) return false;
        this.#bridge.command(name, args);
        return true;
    }

    attachInfo(info) {
        this.#info = info;
    }

    dispose() {
        this.#bridge?.disconnect();
        this.#bridge = null;
        super.dispose();
    }

    #attach(iframe, owned) {
        this.setRoot(iframe, owned);
        this.#bridge = new YouTubeIframeBridge(iframe);
        this.#bridge.subscribe((e) => this.#onBridgeEvent(e), {
            types: [
                YouTubeBridgeEvent.PlaylistIndexChange, YouTubeBridgeEvent.VideoEnded, YouTubeBridgeEvent.VideoPlay, YouTubeBridgeEvent.VideoPause,
                YouTubeBridgeEvent.MuteChange, YouTubeBridgeEvent.VolumeChange,
                YouTubeBridgeEvent.TimeUpdate,
                YouTubeBridgeEvent.Error
            ]
        });
        this.#bridge.connect();
    }

    #onBridgeEvent(e) {
        switch (e.type) {
            case YouTubeBridgeEvent.PlaylistIndexChange:
                if (this.#revert !== null) {
                    const back = this.#revert;
                    this.#revert = null;
                    return this.#revertTo(back);
                }
                this.#index = e.index;
                return this.emit({ type: "itemChange", index: e.index });
            case YouTubeBridgeEvent.VideoPlay:
                return this.emit({type: "state", state: "playing"});
            case YouTubeBridgeEvent.VideoPause:
                return this.emit({type: "state", state: "paused"});
            case YouTubeBridgeEvent.VideoEnded:
                if (!this.#autoAdvance) this.#revert = this.#index;
                return this.emit({ type: "state", state: "ended", index: this.#index });
            case YouTubeBridgeEvent.VolumeChange:
            case YouTubeBridgeEvent.MuteChange:
                return this.emit({
                    type: "sound",
                    muted: e.muted,
                    volume: e.volume == null ? null : e.volume / 100
                });
            case YouTubeBridgeEvent.TimeUpdate:
                return this.emit({type: "time", time: e.time, duration: e.duration});
            case YouTubeBridgeEvent.Error:
                return this.emit({type: "error", error: new Error(`YouTube player error ${e.code}`)});
        }
    }

    #revertTo(index) {
        this.#bridge.command("pauseVideo");
        const info = this.#info;
        if (info instanceof VideoListInfo) this.#bridge.command("cuePlaylist", [info.videoIds, index, 0]);
        else if (info instanceof PlaylistInfo) this.#bridge.command("cuePlaylist", [{ list: info.playlistId, listType: "playlist", index, startSeconds: 0 }]);
        else this.#bridge.command("playVideoAt", [index]);
    }

    #src(info, {autoplay, index}) {
        const view = { fullscreen: this.#fullscreen, controls: this.#controls, related: this.#related };
        if (info instanceof VideoInfo)
            return this.#builder.buildVideoSrc(info.videoId, {
                autoplay,
                startSeconds: info.startSeconds,
                mute: info.mute, ...view
            });
        if (info instanceof VideoListInfo)
            return this.#builder.buildVideoListSrc(info.videoIds, {autoplay, index, mute: info.mute, ...view});
        if (info instanceof PlaylistInfo)
            return this.#builder.buildPlaylistSrc(info.playlistId, {
                autoplay,
                videoId: info.videoId,
                mute: info.mute, ...view
            });
        throw new Error("Invalid operation: VideoInfo, VideoListInfo or PlaylistInfo expected.");
    }

    /** Position of the starting video among the fallback videos (data-videos), 0 when unknown. */
    #indexOfStartVideo(info) {
        return Math.max(0, info.videos.findIndex((v) => v.videoId === info.videoId));
    }
}
