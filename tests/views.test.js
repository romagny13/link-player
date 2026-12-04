// @vitest-environment jsdom
import {describe, it, expect, vi, beforeEach} from "vitest";

/* ------------------------------------------------------------------ */
/* Fake bridges: no postMessage, we only record commands and push events */
/* ------------------------------------------------------------------ */
const h = vi.hoisted(() => {
    const bridges = {youtube: [], tiktok: [], okru: []};
    const fake = (name) => class FakeBridge {
        constructor(iframe, options = {}) {
            this.iframe = iframe;
            this.options = options;
            this.command = vi.fn();
            this.resetState = vi.fn();
            this.connect = vi.fn();
            this.disconnect = vi.fn();
            this.listener = null;
            this.subscribe = vi.fn((fn) => {
                this.listener = fn;
                return () => {};
            });
            bridges[name].push(this);
        }

        emit(event) {
            this.listener(event);
        }
    };
    return {bridges, fake};
});

vi.mock("../src/providers/youtube/YouTubeIframeBridge.js", async (orig) => ({
    ...(await orig()),
    YouTubeIframeBridge: h.fake("youtube")
}));
vi.mock("../src/providers/tiktok/TikTokIframeBridge.js", async (orig) => ({
    ...(await orig()),
    TikTokIframeBridge: h.fake("tiktok")
}));
vi.mock("../src/providers/okru/OkruIframeBridge.js", async (orig) => ({
    ...(await orig()),
    OkruIframeBridge: h.fake("okru")
}));

import {YouTubeView} from "../src/providers/youtube/YouTubeView.js";
import {TikTokView} from "../src/providers/tiktok/TikTokView.js";
import {OkruView} from "../src/providers/okru/OkruView.js";
import {YouTubeEmbedSrcBuilder} from "../src/providers/youtube/YouTubeEmbedSrcBuilder.js";
import {TikTokEmbedSrcBuilder} from "../src/providers/tiktok/TikTokEmbedSrcBuilder.js";
import {OkruEmbedSrcBuilder} from "../src/providers/okru/OkruEmbedSrcBuilder.js";
import {VideoInfo} from "../src/models/VideoInfo.js";
import {VideoListInfo} from "../src/models/VideoListInfo.js";
import {PlaylistInfo} from "../src/models/PlaylistInfo.js";

const lastBridge = (name) => h.bridges[name].at(-1);
const makeIframe = (src) => {
    const f = document.createElement("iframe");
    f.src = src;
    return f;
};
const collect = (view) => {
    const events = [];
    view.subscribe((e) => events.push(e));
    return events;
};
const commands = (bridge) => bridge.command.mock.calls;

beforeEach(() => {
    for (const list of Object.values(h.bridges)) list.length = 0;
});

/* ================================================================== */
describe("YouTubeView", () => {
    const builder = new YouTubeEmbedSrcBuilder({enablejsapi: true, origin: "https://site.test"});
    let createIframe;
    const make = (opts = {}) => new YouTubeView({builder, createIframe, ...opts});

    const IDS = ["dQw4w9WgXcQ", "z2sv_RsNwM4", "-xiF9YIIUk4"];
    const video = (extra = {}) => new VideoInfo({provider: "youtube", target: "main", videoId: IDS[0], ...extra});
    const videoList = () => new VideoListInfo({provider: "youtube", target: "main", videoIds: IDS});
    const playlist = () => new PlaylistInfo({provider: "youtube", target: "main", playlistId: "PL1"});

    beforeEach(() => {
        createIframe = vi.fn((src) => makeIframe(src));
    });

    describe("load", () => {
        it("creates an owned iframe on the first load and connects the bridge", () => {
            const view = make();
            view.load(video(), {autoplay: true});

            expect(createIframe).toHaveBeenCalledTimes(1);
            const src = createIframe.mock.calls[0][0];
            expect(src).toContain("/embed/dQw4w9WgXcQ");
            expect(src).toContain("autoplay=1");
            expect(src).toContain("enablejsapi=1");
            expect(view.root).toBeInstanceOf(HTMLIFrameElement);
            expect(view.owned).toBe(true);
            expect(lastBridge("youtube").connect).toHaveBeenCalled();
        });

        it("reuses the iframe and drives it with API commands afterwards", () => {
            const view = make();
            view.load(video());
            const bridge = lastBridge("youtube");

            view.load(new VideoInfo({provider: "youtube", target: "main", videoId: IDS[1]}), {autoplay: true});
            expect(createIframe).toHaveBeenCalledTimes(1);
            expect(bridge.resetState).toHaveBeenCalled();
            expect(commands(bridge)).toContainEqual(["loadVideoById", [IDS[1], 0]]);

            view.load(video({startSeconds: 12}), {autoplay: false});
            expect(commands(bridge)).toContainEqual(["cueVideoById", [IDS[0], 12]]);
        });

        it("loads a playlist item with an index after creating the iframe", () => {
            const view = make();
            view.load(playlist(), {autoplay: true, index: 2});
            expect(commands(lastBridge("youtube"))).toContainEqual(
                ["loadPlaylist", [{list: "PL1", listType: "playlist", index: 2, startSeconds: 0}]]);
        });

        it("cues a list of videos at an index on an existing iframe", () => {
            const view = make();
            view.load(video());
            view.load(videoList(), {autoplay: false, index: 1});
            expect(commands(lastBridge("youtube"))).toContainEqual(["cuePlaylist", [IDS, 1, 0]]);
        });

        it("mutes when the info asks for it", () => {
            const view = make();
            view.load(video());
            view.load(video({mute: true}));
            expect(commands(lastBridge("youtube"))).toContainEqual(["mute"]);
        });

        it("throws on something that is not an info", () => {
            expect(() => make().load({})).toThrow(/Invalid operation/);
        });
    });

    describe("commands", () => {
        let view, bridge;
        beforeEach(() => {
            view = make();
            view.load(videoList());
            bridge = lastBridge("youtube");
            bridge.command.mockClear();
        });

        it.each([
            ["play", [], "playVideo", undefined],
            ["pause", [], "pauseVideo", undefined],
            ["next", [], "nextVideo", undefined],
            ["previous", [], "previousVideo", undefined],
            ["mute", [], "mute", undefined],
            ["unmute", [], "unMute", undefined],
            ["playAt", [2], "playVideoAt", [2]],
            ["setVolume", [0.5], "setVolume", [50]]
        ])("%s() sends %s", (method, args, func, payload) => {
            view[method](...args);
            expect(bridge.command).toHaveBeenCalledWith(func, ...(payload === undefined ? [] : [payload]));
        });

        it("seekTo seeks and plays by default", () => {
            view.seekTo(30);
            expect(commands(bridge)).toEqual([
                ["seekTo", [30, true]],
                ["playVideo"],
            ]);
        });

        it("seekTo({play:false}) only seeks", () => {
            view.seekTo(30, {play: false});
            expect(commands(bridge)).toEqual([["seekTo", [30, true]]]);
        });

        it("selectItem plays the item with autoplay", () => {
            view.selectItem(videoList(), 2, {autoplay: true});
            expect(bridge.command).toHaveBeenCalledWith("playVideoAt", [2]);
        });

        it("selectItem only cues without autoplay", () => {
            view.selectItem(videoList(), 2, {autoplay: false});
            expect(bridge.command).toHaveBeenCalledWith("cuePlaylist", [IDS, 2, 0]);
        });

        it("selectItem without autoplay cues a playlist by id", () => {
            view.selectItem(playlist(), 1, {autoplay: false});
            expect(bridge.command).toHaveBeenCalledWith("cuePlaylist",
                [{list: "PL1", listType: "playlist", index: 1, startSeconds: 0}]);
        });

        it("command() forwards a raw command", () => {
            expect(view.command("setPlaybackRate", [2])).toBe(true);
            expect(bridge.command).toHaveBeenCalledWith("setPlaybackRate", [2]);
        });

        it("command() returns false without a bridge", () => {
            expect(make().command("x")).toBe(false);
        });

        it("canMute is true", () => {
            expect(view.canMute).toBe(true);
        });
    });

    describe("bridge events", () => {
        let view, bridge, events;
        beforeEach(() => {
            view = make();
            view.load(videoList(), {autoplay: false, index: 1});
            bridge = lastBridge("youtube");
            events = collect(view);
        });

        it("maps play / pause", () => {
            bridge.emit({type: "videoPlay"});
            bridge.emit({type: "videoPause"});
            expect(events).toEqual([
                {type: "state", state: "playing"},
                {type: "state", state: "paused"}
            ]);
        });

        it("maps ended with the current index", () => {
            bridge.emit({type: "videoEnded"});
            expect(events).toEqual([{type: "state", state: "ended", index: 1}]);
        });

        it("maps a playlist index change to itemChange", () => {
            bridge.emit({type: "playlistIndexChange", index: 2});
            expect(events).toEqual([{type: "itemChange", index: 2}]);
        });

        it("converts the volume from 0..100 to 0..1", () => {
            bridge.emit({type: "volumeChange", muted: false, volume: 80});
            bridge.emit({type: "muteChange", muted: true, volume: null});
            expect(events).toEqual([
                {type: "sound", muted: false, volume: 0.8},
                {type: "sound", muted: true, volume: null}
            ]);
        });

        it("maps time updates", () => {
            bridge.emit({type: "timeUpdate", time: 3, duration: 100});
            expect(events).toEqual([{type: "time", time: 3, duration: 100}]);
        });

        it("maps errors", () => {
            bridge.emit({type: "error", code: 150});
            expect(events[0].type).toBe("error");
            expect(events[0].error.message).toBe("YouTube player error 150");
        });
    });

    describe("autoAdvance: false", () => {
        it("puts the list back on the item that ended", () => {
            const view = make({autoAdvance: false});
            const list = videoList();
            view.load(list, {autoplay: true, index: 1});
            const bridge = lastBridge("youtube");
            const events = collect(view);
            bridge.command.mockClear();

            bridge.emit({type: "videoEnded"});
            bridge.emit({type: "playlistIndexChange", index: 2}); // YouTube moved on by itself

            expect(commands(bridge)).toEqual([
                ["pauseVideo"],
                ["cuePlaylist", [IDS, 1, 0]],
            ]);
            expect(events.filter((e) => e.type === "itemChange")).toEqual([]);

            bridge.emit({type: "playlistIndexChange", index: 0}); // revert is spent: normal again
            expect(events.at(-1)).toEqual({type: "itemChange", index: 0});
        });

        it("a user action cancels the pending revert", () => {
            const view = make({autoAdvance: false});
            view.load(videoList(), {autoplay: true, index: 1});
            const bridge = lastBridge("youtube");
            const events = collect(view);

            bridge.emit({type: "videoEnded"});
            view.next();
            bridge.emit({type: "playlistIndexChange", index: 2});

            expect(events.at(-1)).toEqual({type: "itemChange", index: 2});
        });

        it("reverts a single video with playVideoAt", () => {
            const view = make({autoAdvance: false});
            view.load(video());
            const bridge = lastBridge("youtube");
            bridge.emit({type: "videoEnded"});
            bridge.command.mockClear();
            bridge.emit({type: "playlistIndexChange", index: 1});
            expect(commands(bridge)).toEqual([
                ["pauseVideo"],
                ["playVideoAt", [0]],
            ]);
        });
    });

    describe("adopted iframe", () => {
        it("keeps the iframe (not owned) and adds the JS API parameters", () => {
            const iframe = makeIframe("https://www.youtube.com/embed/dQw4w9WgXcQ");
            const view = make({iframe});
            expect(view.root).toBe(iframe);
            expect(view.owned).toBe(false);
            expect(createIframe).not.toHaveBeenCalled();
            expect(iframe.src).toContain("enablejsapi=1");
            expect(iframe.src).toContain("origin=https%3A%2F%2Fsite.test");
            expect(lastBridge("youtube").iframe).toBe(iframe);
        });

        it("removes the fullscreen permission when fullscreen is off", () => {
            const iframe = makeIframe("https://www.youtube.com/embed/dQw4w9WgXcQ");
            iframe.setAttribute("allowfullscreen", "");
            iframe.setAttribute("allow", "autoplay; fullscreen");
            make({iframe, fullscreen: false});
            expect(iframe.hasAttribute("allowfullscreen")).toBe(false);
            expect(iframe.getAttribute("allow")).toBe("autoplay");
            expect(iframe.src).toContain("fs=0");
        });

        it("asks for no controls in the src when controls are off", () => {
            const iframe = makeIframe("https://www.youtube.com/embed/dQw4w9WgXcQ");
            make({iframe, controls: false});
            expect(iframe.src).toContain("controls=0");
            expect(iframe.src).toContain("disablekb=1");
        });

        it("attachInfo lets the revert logic know the list", () => {
            const iframe = makeIframe("https://www.youtube.com/embed/dQw4w9WgXcQ");
            const view = make({iframe, autoAdvance: false});
            view.attachInfo(videoList());
            const bridge = lastBridge("youtube");
            bridge.emit({type: "videoEnded"});
            bridge.command.mockClear();
            bridge.emit({type: "playlistIndexChange", index: 1});
            expect(commands(bridge)).toContainEqual(["cuePlaylist", [IDS, 0, 0]]);
        });
    });

    it("dispose disconnects the bridge and clears the root", () => {
        const view = make();
        view.load(video());
        const bridge = lastBridge("youtube");
        view.dispose();
        expect(bridge.disconnect).toHaveBeenCalled();
        expect(view.root).toBeNull();
        expect(view.command("x")).toBe(false);
    });
});

/* ================================================================== */
describe("TikTokView", () => {
    const ID1 = "7234567890123456789";
    const ID2 = "7234567890123456790";
    const builder = new TikTokEmbedSrcBuilder();
    let createIframe;
    const make = (opts = {}) => new TikTokView({builder, createIframe, ...opts});
    const video = (extra = {}) => new VideoInfo({provider: "tiktok", target: "main", videoId: ID1, ...extra});
    const list = () => new VideoListInfo({provider: "tiktok", target: "main", videoIds: [ID1, ID2]});

    beforeEach(() => {
        createIframe = vi.fn((src) => makeIframe(src));
    });

    it("has TikTok presentation hints", () => {
        const view = make();
        expect(view.kind).toBe("tiktok");
        expect(view.fullscreenPosition).toBe("top-left");
        expect(view.togglePosition).toBe("top-right");
        expect(view.canMute).toBe(true);
    });

    describe("load", () => {
        it("creates the player iframe", () => {
            const view = make();
            view.load(video(), {autoplay: true});
            const src = createIframe.mock.calls[0][0];
            expect(src).toContain(`/player/v1/${ID1}`);
            expect(src).toContain("autoplay=1");
            expect(view.owned).toBe(true);
        });

        it("does not autoplay by default", () => {
            const view = make();
            view.load(video());
            expect(createIframe.mock.calls[0][0]).not.toContain("autoplay");
        });

        it("passes fullscreen / controls choices to the src", () => {
            const view = make({fullscreen: false, controls: false});
            view.load(video());
            const src = createIframe.mock.calls[0][0];
            expect(src).toContain("fullscreen_button=0");
            expect(src).toContain("controls=0");
            expect(view.root.getAttribute("data-lp-controls")).toBe("off");
        });

        it("does nothing for an index that does not exist", () => {
            const view = make();
            view.load(video(), {index: 5});
            expect(createIframe).not.toHaveBeenCalled();
        });

        it("changing the item changes the src, it does not make a new iframe", () => {
            const view = make();
            view.load(list());
            const bridge = lastBridge("tiktok");
            view.playAt(1);
            expect(createIframe).toHaveBeenCalledTimes(1);
            expect(bridge.resetState).toHaveBeenCalled();
            expect(view.root.src).toContain(ID2);
        });
    });

    describe("started / not started", () => {
        let view, bridge;
        beforeEach(() => {
            view = make();
            view.load(video());
            bridge = lastBridge("tiktok");
        });

        it("play() before the start reloads the player with autoplay", () => {
            view.play();
            expect(view.root.src).toContain("autoplay=1");
            expect(bridge.command).not.toHaveBeenCalledWith("play");
        });

        it("play() once started sends the command", () => {
            bridge.emit({type: "videoPlay"});
            view.play();
            expect(bridge.command).toHaveBeenCalledWith("play");
        });

        it("pause() is always sent", () => {
            view.pause();
            expect(bridge.command).toHaveBeenCalledWith("pause");
        });

        it("mute / setVolume / seekTo wait for the start, then are flushed", () => {
            view.mute();
            view.setVolume(0.5);
            view.seekTo(30, {play: false});
            expect(bridge.command).not.toHaveBeenCalled();

            bridge.emit({type: "videoPause"}); // a pause also means "started"
            expect(commands(bridge)).toEqual([["mute", undefined], ["setVolume", 50], ["seekTo", 30]]);
        });

        it("clamps the volume", () => {
            bridge.emit({type: "videoPlay"});
            view.setVolume(3);
            view.setVolume(-1);
            expect(bridge.command).toHaveBeenCalledWith("setVolume", 100);
            expect(bridge.command).toHaveBeenCalledWith("setVolume", 0);
        });

        it("seekTo({play:true}) before the start reloads at that time", () => {
            view.seekTo(30);
            expect(view.root.src).toContain("autoplay=1");
            bridge.emit({type: "videoPlay"});
            expect(bridge.command).toHaveBeenCalledWith("seekTo", 30);
        });

        it("seekTo once started seeks then plays", () => {
            bridge.emit({type: "videoPlay"});
            bridge.command.mockClear();
            view.seekTo(12);
            expect(commands(bridge)).toEqual([["seekTo", 12], ["play"]]);
        });

        it("after the end the player counts as not started again", () => {
            bridge.emit({type: "videoPlay"});
            bridge.emit({type: "videoEnded"});
            bridge.command.mockClear();
            view.play();
            expect(bridge.command).not.toHaveBeenCalled();
            expect(view.root.src).toContain("autoplay=1");
        });

        it("applies info.mute and info.startSeconds once started", () => {
            const v = make();
            v.load(video({mute: true, startSeconds: 15}));
            const b = lastBridge("tiktok");
            expect(b.command).not.toHaveBeenCalled();
            b.emit({type: "videoPlay"});
            expect(b.command).toHaveBeenCalledWith("mute", undefined);
            expect(b.command).toHaveBeenCalledWith("seekTo", 15);
        });
    });

    describe("autoplay unmute fallback", () => {
        it("tries once to unmute when the player starts muted by itself", () => {
            const view = make();
            view.load(video(), {autoplay: true});
            const bridge = lastBridge("tiktok");
            bridge.emit({type: "videoPlay"});
            bridge.emit({type: "muteChange", muted: true, volume: null});
            bridge.emit({type: "muteChange", muted: true, volume: null});
            expect(bridge.command.mock.calls.filter(([n]) => n === "unMute")).toHaveLength(1);
        });

        it("does not unmute what the user muted", () => {
            const view = make();
            view.load(video(), {autoplay: true});
            view.mute();
            const bridge = lastBridge("tiktok");
            bridge.emit({type: "videoPlay"});
            bridge.emit({type: "muteChange", muted: true, volume: null});
            expect(bridge.command).not.toHaveBeenCalledWith("unMute");
        });

        it("does not touch the sound when there is no autoplay", () => {
            const view = make();
            view.load(video());
            const bridge = lastBridge("tiktok");
            bridge.emit({type: "videoPlay"});
            bridge.emit({type: "muteChange", muted: true, volume: null});
            expect(bridge.command).not.toHaveBeenCalledWith("unMute");
        });
    });

    describe("lists", () => {
        it("emits itemChange when there is more than one item", () => {
            const view = make();
            const events = collect(view);
            view.load(list(), {index: 1});
            expect(events).toContainEqual({type: "itemChange", index: 1});
        });

        it("does not emit itemChange for a single video", () => {
            const view = make();
            const events = collect(view);
            view.load(video());
            expect(events.filter((e) => e.type === "itemChange")).toEqual([]);
        });

        it("goes to the next item when one ends", () => {
            const view = make();
            view.load(list());
            const events = collect(view);
            lastBridge("tiktok").emit({type: "videoEnded"});
            expect(view.root.src).toContain(ID2);
            expect(events).toContainEqual({type: "state", state: "ended", index: 0});
            expect(events).toContainEqual({type: "itemChange", index: 1});
        });

        it("stays on the last item", () => {
            const view = make();
            view.load(list(), {index: 1});
            lastBridge("tiktok").emit({type: "videoEnded"});
            expect(view.root.src).toContain(ID2);
        });

        it("does not advance with autoAdvance: false", () => {
            const view = make({autoAdvance: false});
            view.load(list());
            lastBridge("tiktok").emit({type: "videoEnded"});
            expect(view.root.src).toContain(ID1);
        });

        it("next / previous move through the list", () => {
            const view = make();
            view.load(list());
            view.next();
            expect(view.root.src).toContain(ID2);
            view.previous();
            expect(view.root.src).toContain(ID1);
            view.previous(); // out of range: ignored
            expect(view.root.src).toContain(ID1);
        });

        it("selectItem changes the src (with or without autoplay)", () => {
            const view = make();
            view.load(list());
            view.selectItem(list(), 1, {autoplay: false});
            expect(view.root.src).toContain(ID2);
            expect(view.root.src).not.toContain("autoplay");
        });
    });

    describe("bridge events", () => {
        it("maps state / sound / time / error", () => {
            const view = make();
            view.load(video());
            const bridge = lastBridge("tiktok");
            const events = collect(view);
            bridge.emit({type: "videoPlay"});
            bridge.emit({type: "videoPause"});
            bridge.emit({type: "volumeChange", muted: false, volume: 0.4});
            bridge.emit({type: "timeUpdate", time: 2, duration: 9});
            bridge.emit({type: "error", message: "boom"});
            bridge.emit({type: "error", message: ""});
            expect(events.slice(0, 4)).toEqual([
                {type: "state", state: "playing", index: 0},
                {type: "state", state: "paused", index: 0},
                {type: "sound", muted: false, volume: 0.4},
                {type: "time", time: 2, duration: 9}
            ]);
            expect(events[4].error.message).toBe("boom");
            expect(events[5].error.message).toBe("TikTok player error");
        });
    });

    describe("adopted iframe", () => {
        it("moves an /embed/v2/ iframe to the player url and knows its video", () => {
            const iframe = makeIframe(`https://www.tiktok.com/embed/v2/${ID1}`);
            const view = make({iframe});
            expect(view.owned).toBe(false);
            expect(iframe.src).toContain(`/player/v1/${ID1}`);

            view.play(); // not started: reload with autoplay
            expect(iframe.src).toContain("autoplay=1");
        });
    });

    it("command() forwards a raw command, undefined when no args", () => {
        const view = make();
        view.load(video());
        const bridge = lastBridge("tiktok");
        expect(view.command("foo")).toBe(true);
        expect(bridge.command).toHaveBeenCalledWith("foo", undefined);
        expect(make().command("foo")).toBe(false);
    });

    it("dispose gives pointer events back and disconnects", () => {
        const view = make({controls: false});
        view.load(video());
        const iframe = view.root;
        const bridge = lastBridge("tiktok");
        view.dispose();
        expect(iframe.hasAttribute("data-lp-controls")).toBe(false);
        expect(bridge.disconnect).toHaveBeenCalled();
        expect(view.root).toBeNull();
    });
});

/* ================================================================== */
describe("OkruView", () => {
    const urlBuilder = new OkruEmbedSrcBuilder();
    let createIframe;
    const make = (opts = {}) => new OkruView({urlBuilder, createIframe, ...opts});
    const video = (extra = {}) => new VideoInfo({provider: "okru", target: "main", videoId: "111", ...extra});
    const list = () => new VideoListInfo({provider: "okru", target: "main", videoIds: ["111", "222", "333"]});

    beforeEach(() => {
        createIframe = vi.fn((src) => makeIframe(src));
    });

    describe("load", () => {
        it("creates the iframe from the embed url", () => {
            const view = make();
            view.load(video(), {autoplay: true});
            expect(createIframe.mock.calls[0][0]).toBe("https://ok.ru/videoembed/111?autoplay=1");
            expect(view.owned).toBe(true);
            expect(view.kind).toBe("okru");
        });

        it("loading again changes the src and resets the bridge", () => {
            const view = make();
            view.load(video());
            const bridge = lastBridge("okru");
            view.load(video({videoId: "222"}));
            expect(createIframe).toHaveBeenCalledTimes(1);
            expect(bridge.resetState).toHaveBeenCalled();
            expect(view.root.src).toContain("/videoembed/222");
        });

        it("uses the start time of the item", () => {
            const view = make();
            view.load(video({startSeconds: 45}));
            expect(createIframe.mock.calls[0][0]).toContain("fromTime=45");
        });

        it("ignores an index that does not exist", () => {
            const view = make();
            view.load(video(), {index: 3});
            expect(createIframe).not.toHaveBeenCalled();
        });

        it("hides the controls with a data attribute when controls are off", () => {
            const view = make({controls: false});
            view.load(video());
            expect(view.root.getAttribute("data-lp-controls")).toBe("off");
            view.dispose();
        });
    });

    describe("play / seek", () => {
        let view, bridge;
        beforeEach(() => {
            view = make();
            view.load(video());
            bridge = lastBridge("okru");
        });

        it("play() before the start reloads with autoplay", () => {
            view.play();
            expect(view.root.src).toContain("autoplay=1");
            expect(bridge.command).not.toHaveBeenCalledWith("play");
        });

        it("play() once started sends the command", () => {
            bridge.emit({type: "videoPlay"});
            view.play();
            expect(bridge.command).toHaveBeenCalledWith("play");
        });

        it("seekTo before the start puts the time in the src", () => {
            view.seekTo(90);
            expect(view.root.src).toContain("fromTime=90");
            expect(view.root.src).toContain("autoplay=1");
        });

        it("seekTo({play:false}) before the start does not autoplay", () => {
            view.seekTo(90, {play: false});
            expect(view.root.src).toContain("fromTime=90");
            expect(view.root.src).not.toContain("autoplay");
        });

        it("seekTo once started sends seek then play", () => {
            bridge.emit({type: "videoPlay"});
            bridge.command.mockClear();
            view.seekTo(90);
            expect(commands(bridge)).toEqual([["seek", 90], ["play"]]);
        });

        it.each([
            ["pause", [], "pause", undefined],
            ["mute", [], "mute", undefined],
            ["unmute", [], "unmute", undefined],
            ["setVolume", [0.3], "volume", 0.3]
        ])("%s() sends %s", (method, args, func, payload) => {
            view[method](...args);
            expect(bridge.command).toHaveBeenCalledWith(func, ...(payload === undefined ? [] : [payload]));
        });

        it("command() forwards, and fails without a bridge", () => {
            expect(view.command("play")).toBe(true);
            expect(make().command("play")).toBe(false);
        });
    });

    describe("lists", () => {
        it("emits itemChange for a list, not for a single video", () => {
            const a = make();
            const ea = collect(a);
            a.load(video());
            expect(ea.filter((e) => e.type === "itemChange")).toEqual([]);

            const b = make();
            const eb = collect(b);
            b.load(list(), {index: 1});
            expect(eb).toContainEqual({type: "itemChange", index: 1});
        });

        it("goes to the next item when one ends", () => {
            const view = make();
            view.load(list());
            const events = collect(view);
            lastBridge("okru").emit({type: "videoEnded"});
            expect(view.root.src).toContain("/videoembed/222");
            expect(events).toContainEqual({type: "state", state: "ended", index: 0});
            expect(events).toContainEqual({type: "itemChange", index: 1});
        });

        it("stays on the last item", () => {
            const view = make();
            view.load(list(), {index: 2});
            lastBridge("okru").emit({type: "videoEnded"});
            expect(view.root.src).toContain("/videoembed/333");
        });

        it("does not advance with autoAdvance: false", () => {
            const view = make({autoAdvance: false});
            view.load(list());
            lastBridge("okru").emit({type: "videoEnded"});
            expect(view.root.src).toContain("/videoembed/111");
        });

        it("next / previous / playAt", () => {
            const view = make();
            view.load(list());
            view.next();
            expect(view.root.src).toContain("/222");
            view.playAt(2);
            expect(view.root.src).toContain("/333");
            view.previous();
            expect(view.root.src).toContain("/222");
        });
    });

    describe("bridge events", () => {
        it("maps state / sound / time / error", () => {
            const view = make();
            view.load(video());
            const bridge = lastBridge("okru");
            const events = collect(view);
            bridge.emit({type: "videoPlay"});
            bridge.emit({type: "videoPause"});
            bridge.emit({type: "volumeChange", muted: false, volume: 0.9});
            bridge.emit({type: "muteChange", muted: true, volume: 0.9});
            bridge.emit({type: "timeUpdate", time: 1, duration: 8});
            bridge.emit({type: "error", message: "x"});
            bridge.emit({type: "error"});
            expect(events.slice(0, 5)).toEqual([
                {type: "state", state: "playing", index: 0},
                {type: "state", state: "paused", index: 0},
                {type: "sound", muted: false, volume: 0.9},
                {type: "sound", muted: true, volume: 0.9},
                {type: "time", time: 1, duration: 8}
            ]);
            expect(events[5].error.message).toBe("x");
            expect(events[6].error.message).toBe("Ok.ru player error");
        });
    });

    describe("adopted iframe", () => {
        it("is not owned and the bridge sees it as already loaded", () => {
            const iframe = makeIframe("https://ok.ru/videoembed/111");
            const view = make({iframe});
            expect(view.owned).toBe(false);
            expect(lastBridge("okru").options.loaded).toBe(true);
        });

        it("reloads when its fullscreen permission is removed", () => {
            const iframe = makeIframe("https://ok.ru/videoembed/111");
            iframe.setAttribute("allowfullscreen", "");
            make({iframe, fullscreen: false});
            expect(iframe.hasAttribute("allowfullscreen")).toBe(false);
            expect(lastBridge("okru").options.loaded).toBe(false);
        });
    });

    it("dispose disconnects and gives pointer events back", () => {
        const view = make({controls: false});
        view.load(video());
        const iframe = view.root;
        const bridge = lastBridge("okru");
        view.dispose();
        expect(iframe.hasAttribute("data-lp-controls")).toBe(false);
        expect(bridge.disconnect).toHaveBeenCalled();
        expect(view.root).toBeNull();
    });
});