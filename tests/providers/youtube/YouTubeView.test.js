// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest";

import {YouTubeView} from "../../../src/providers/youtube/YouTubeView.js";
import {YouTubeEmbedSrcBuilder} from "../../../src/providers/youtube/YouTubeEmbedSrcBuilder.js";
import {OkruView} from "../../../src/providers/okru/OkruView.js";
import {OkruEmbedSrcBuilder} from "../../../src/providers/okru/OkruEmbedSrcBuilder.js";
import {VideoInfo} from "../../../src/models/VideoInfo.js";
import {VideoListInfo} from "../../../src/models/VideoListInfo.js";
import {PlaylistInfo} from "../../../src/models/PlaylistInfo.js";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const ORIGIN = "http://localhost:3000";
const YT_A = "AAAAAAAAAAA";
const YT_B = "BBBBBBBBBBB";
const YT_C = "CCCCCCCCCCC";

/** Lets jsdom fire the `load` event of an iframe that was just appended. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

/** Simulates a message posted by the player inside `iframe`. */
const fromPlayer = (iframe, payload) =>
    window.dispatchEvent(new MessageEvent("message", {
        data: JSON.stringify(payload),
        source: iframe.contentWindow
    }));

const makeIframe = (src) => {
    const iframe = document.createElement("iframe");
    iframe.src = src;
    return iframe;
};

const created = [];   // views to dispose after each test

afterEach(() => {
    created.splice(0).forEach((view) => view.dispose());
    document.body.innerHTML = "";
    vi.restoreAllMocks();
});

/* ------------------------------------------------------------------ */
/* YouTubeView                                                         */
/* ------------------------------------------------------------------ */

describe("YouTubeView", () => {
    const video = (o = {}) => new VideoInfo({provider: "youtube", target: "t", videoId: YT_A, ...o});
    const list = (o = {}) => new VideoListInfo({provider: "youtube", target: "t", videoIds: [YT_A, YT_B, YT_C], ...o});
    const playlist = (o = {}) => new PlaylistInfo({provider: "youtube", target: "t", playlistId: "PL1", ...o});

    const builder = () => new YouTubeEmbedSrcBuilder({enablejsapi: true, origin: ORIGIN});

    /** Creates the view, loads `info`, mounts the iframe and spies on what is sent to the player. */
    async function setup({info = video(), autoplay = false, index = 0} = {}) {
        const createIframe = vi.fn(makeIframe);
        const view = new YouTubeView({builder: builder(), createIframe});
        created.push(view);
        const events = [];
        view.subscribe((e) => events.push(e));

        view.load(info, {autoplay, index});
        document.body.append(view.root);
        await settle();

        const post = vi.spyOn(view.root.contentWindow, "postMessage");
        const iframe = view.root;
        const commands = () => post.mock.calls
            .map(([message]) => JSON.parse(message))
            .filter((m) => m.event === "command")
            .map(({func, args}) => ({func, args}));
        const ready = () => fromPlayer(iframe, {event: "onReady"});

        return {view, createIframe, events, iframe, commands, ready};
    }

    describe("first load", () => {
        it("creates one owned iframe with the JS API enabled", async () => {
            const {view, createIframe, iframe} = await setup();

            expect(createIframe).toHaveBeenCalledTimes(1);
            expect(view.owned).toBe(true);
            expect(view.kind).toBe("youtube");
            expect(view.canMute).toBe(true);

            const url = new URL(iframe.src);
            expect(url.pathname).toBe(`/embed/${YT_A}`);
            expect(url.searchParams.get("enablejsapi")).toBe("1");
            expect(url.searchParams.get("origin")).toBe(ORIGIN);
            expect(url.searchParams.has("autoplay")).toBe(false);
        });

        it("puts autoplay, mute and start in the src", async () => {
            const {iframe} = await setup({
                info: video({mute: true, startSeconds: 42}),
                autoplay: true
            });

            const url = new URL(iframe.src);
            expect(url.searchParams.get("autoplay")).toBe("1");
            expect(url.searchParams.get("mute")).toBe("1");
            expect(url.searchParams.get("start")).toBe("42");
        });

        it("builds a video list src with `playlist`", async () => {
            const {iframe} = await setup({info: list()});

            const url = new URL(iframe.src);
            expect(url.pathname).toBe(`/embed/${YT_A}`);
            expect(url.searchParams.get("playlist")).toBe(`${YT_A},${YT_B},${YT_C}`);
        });

        it("builds a playlist src with `list` (videoseries without a start video)", async () => {
            const {iframe} = await setup({info: playlist()});

            const url = new URL(iframe.src);
            expect(url.pathname).toBe("/embed/videoseries");
            expect(url.searchParams.get("list")).toBe("PL1");
        });

        it("queues a playlist command when starting above index 0 (list)", async () => {
            const {commands, ready} = await setup({info: list(), index: 2});
            expect(commands()).toEqual([]);              // not ready yet: queued

            ready();
            expect(commands()).toEqual([
                {func: "cuePlaylist", args: [[YT_A, YT_B, YT_C], 2, 0]}
            ]);
        });

        it("uses loadPlaylist instead of cuePlaylist with autoplay (playlist)", async () => {
            const {commands, ready} = await setup({info: playlist(), index: 3, autoplay: true});

            ready();
            expect(commands()).toEqual([
                {func: "loadPlaylist", args: [{list: "PL1", listType: "playlist", index: 3, startSeconds: 0}]}
            ]);
        });

        it("rejects something that is not a VideoInfo / VideoListInfo / PlaylistInfo on a loaded view", async () => {
            const {view} = await setup();
            expect(() => view.load({})).toThrow(/VideoInfo, VideoListInfo or PlaylistInfo expected/);
        });
    });

    describe("loading another info in the same view", () => {
        it("keeps the iframe and sends cueVideoById / loadVideoById", async () => {
            const {view, createIframe, iframe, commands, ready} = await setup();
            ready();

            view.load(video({videoId: YT_B, startSeconds: 10}));
            view.load(video({videoId: YT_C}), {autoplay: true});

            expect(createIframe).toHaveBeenCalledTimes(1);
            expect(view.root).toBe(iframe);
            expect(commands()).toEqual([
                {func: "cueVideoById", args: [YT_B, 10]},
                {func: "loadVideoById", args: [YT_C, 0]}
            ]);
        });

        it("loads a list or a playlist with a command", async () => {
            const {view, commands, ready} = await setup();
            ready();

            view.load(list(), {autoplay: true, index: 1});
            view.load(playlist({videoId: YT_B}), {autoplay: false});

            expect(commands()).toEqual([
                {func: "loadPlaylist", args: [[YT_A, YT_B, YT_C], 1, 0]},
                {func: "cuePlaylist", args: [{list: "PL1", listType: "playlist", index: 0, startSeconds: 0}]}
            ]);
        });

        it("mutes the player when the new info is muted", async () => {
            const {view, commands, ready} = await setup();
            ready();

            view.load(video({videoId: YT_B, mute: true}));

            expect(commands().map((c) => c.func)).toEqual(["cueVideoById", "mute"]);
        });
    });

    describe("commands", () => {
        it("queues commands until the player is ready, then flushes them in order", async () => {
            const {view, commands, ready} = await setup();

            view.play();
            view.pause();
            expect(commands()).toEqual([]);

            ready();
            expect(commands()).toEqual([
                {func: "playVideo", args: []},
                {func: "pauseVideo", args: []}
            ]);
        });

        it("sends the playback commands", async () => {
            const {view, commands, ready} = await setup({info: list()});
            ready();

            view.play();
            view.pause();
            view.next();
            view.previous();
            view.playAt(2);

            expect(commands()).toEqual([
                {func: "playVideo", args: []},
                {func: "pauseVideo", args: []},
                {func: "nextVideo", args: []},
                {func: "previousVideo", args: []},
                {func: "playVideoAt", args: [2]}
            ]);
        });

        it("seekTo seeks, and plays unless told otherwise", async () => {
            const {view, commands, ready} = await setup();
            ready();

            view.seekTo(30);
            view.seekTo(60, {play: false});

            expect(commands()).toEqual([
                {func: "seekTo", args: [30, true]},
                {func: "playVideo", args: []},
                {func: "seekTo", args: [60, true]}
            ]);
        });

        it("controls the sound (volume 0..1 becomes 0..100)", async () => {
            const {view, commands, ready} = await setup();
            ready();

            view.mute();
            view.unmute();
            view.setVolume(0.35);

            expect(commands()).toEqual([
                {func: "mute", args: []},
                {func: "unMute", args: []},
                {func: "setVolume", args: [35]}
            ]);
        });

        it("selectItem plays the item when autoplay is on", async () => {
            const {view, commands, ready} = await setup({info: list()});
            ready();

            view.selectItem(list(), 1, {autoplay: true});

            expect(commands()).toEqual([{func: "playVideoAt", args: [1]}]);
        });

        it("selectItem only cues the item without autoplay", async () => {
            const {view, commands, ready} = await setup();
            ready();

            const l = list();
            const p = playlist();
            view.selectItem(l, 2, {autoplay: false});
            view.selectItem(p, 4, {autoplay: false});

            expect(commands()).toEqual([
                {func: "cuePlaylist", args: [[YT_A, YT_B, YT_C], 2, 0]},
                {func: "cuePlaylist", args: [{list: "PL1", listType: "playlist", index: 4, startSeconds: 0}]}
            ]);
        });
    });

    describe("events", () => {
        it("emits itemChange when the player moves to another item", async () => {
            const {events, iframe} = await setup({info: list()});

            fromPlayer(iframe, {event: "infoDelivery", info: {playlistIndex: 2}});
            fromPlayer(iframe, {event: "infoDelivery", info: {playlistIndex: 2}});   // same index: ignored

            expect(events.filter((e) => e.type === "itemChange")).toEqual([{type: "itemChange", index: 2}]);
        });

        it("emits playing / paused / ended", async () => {
            const {events, iframe} = await setup();

            fromPlayer(iframe, {event: "onStateChange", info: 1});
            fromPlayer(iframe, {event: "onStateChange", info: 2});
            fromPlayer(iframe, {event: "onStateChange", info: 0});

            expect(events.filter((e) => e.type === "state").map((e) => e.state))
                .toEqual(["playing", "paused", "ended"]);
        });

        it("does not repeat the same state", async () => {
            const {events, iframe} = await setup();

            fromPlayer(iframe, {event: "onStateChange", info: 1});
            fromPlayer(iframe, {event: "onStateChange", info: 1});

            expect(events.filter((e) => e.type === "state")).toHaveLength(1);
        });

        it("emits sound with muted and a 0..1 volume", async () => {
            const {events, iframe} = await setup();

            fromPlayer(iframe, {event: "infoDelivery", info: {volume: 50, muted: true}});

            expect(events.filter((e) => e.type === "sound"))
                .toContainEqual({type: "sound", muted: true, volume: 0.5});
        });

        it("emits an error with the player error code", async () => {
            const {events, iframe} = await setup();

            fromPlayer(iframe, {event: "onError", info: 150});

            const error = events.find((e) => e.type === "error");
            expect(error.error).toBeInstanceOf(Error);
            expect(error.error.message).toBe("YouTube player error 150");
        });

        it("ignores messages that do not come from its iframe", async () => {
            const {events} = await setup();
            const other = document.createElement("iframe");
            document.body.append(other);

            fromPlayer(other, {event: "onStateChange", info: 1});

            expect(events).toEqual([]);
        });

        it("subscribe returns an unsubscribe function", async () => {
            const {view, iframe} = await setup();
            const listener = vi.fn();
            const off = view.subscribe(listener);

            off();
            fromPlayer(iframe, {event: "onStateChange", info: 1});

            expect(listener).not.toHaveBeenCalled();
        });
    });

    describe("adopting an existing iframe", () => {
        it("does not own the iframe and reloads it once with enablejsapi and origin", () => {
            const iframe = makeIframe(`https://www.youtube.com/embed/${YT_A}`);
            document.body.append(iframe);

            const view = new YouTubeView({builder: builder(), iframe});
            created.push(view);

            expect(view.root).toBe(iframe);
            expect(view.owned).toBe(false);
            const url = new URL(iframe.src);
            expect(url.searchParams.get("enablejsapi")).toBe("1");
            expect(url.searchParams.get("origin")).toBe(ORIGIN);
        });

        it("leaves the src alone when it already has enablejsapi and origin", () => {
            const src = `https://www.youtube.com/embed/${YT_A}?enablejsapi=1&origin=${encodeURIComponent(ORIGIN)}`;
            const iframe = makeIframe(src);
            document.body.append(iframe);

            created.push(new YouTubeView({builder: builder(), iframe}));

            expect(iframe.src).toBe(src);
        });

        it("keeps the other parameters of the adopted src (mute=1...)", () => {
            const iframe = makeIframe(`https://www.youtube.com/embed/${YT_A}?mute=1`);
            document.body.append(iframe);

            created.push(new YouTubeView({builder: builder(), iframe}));

            expect(new URL(iframe.src).searchParams.get("mute")).toBe("1");
        });

        it("drives the adopted iframe with commands, never creating another one", async () => {
            const iframe = makeIframe(`https://www.youtube.com/embed/${YT_A}`);
            document.body.append(iframe);
            const createIframe = vi.fn(makeIframe);
            const view = new YouTubeView({builder: builder(), createIframe, iframe});
            created.push(view);
            await settle();
            const post = vi.spyOn(iframe.contentWindow, "postMessage");

            fromPlayer(iframe, {event: "onReady"});
            view.load(video({videoId: YT_B}), {autoplay: true});

            expect(createIframe).not.toHaveBeenCalled();
            const sent = post.mock.calls.map(([m]) => JSON.parse(m)).filter((m) => m.event === "command");
            expect(sent).toEqual([{event: "command", func: "loadVideoById", args: [YT_B, 0]}]);
        });
    });

    describe("dispose", () => {
        it("releases the root, stops listening and turns the commands into no-ops", async () => {
            const {view, events, iframe, commands, ready} = await setup();
            ready();

            view.dispose();

            expect(view.root).toBeNull();
            expect(() => view.play()).not.toThrow();
            expect(commands()).toEqual([]);

            fromPlayer(iframe, {event: "onStateChange", info: 1});
            expect(events).toEqual([]);
        });
    });
});

