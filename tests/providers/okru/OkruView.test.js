// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from "vitest";
import {OkruView} from "../../../src/providers/okru/OkruView.js";
import {OkruBridgeEvent} from "../../../src/providers/okru/OkruIframeBridge.js";
import {VideoListInfo} from "../../../src/index.js";


/** The fake bridges created by the views, in creation order. */
const created = vi.hoisted(() => []);

// The bridge has its own tests: here it is a spy that keeps its subscriber, so a test can play the player.
vi.mock("../../../src/providers/okru/OkruIframeBridge.js", async (importOriginal) => {
    const actual = await importOriginal();

    class FakeBridge {
        constructor(iframe, options) {
            this.iframe = iframe;
            this.options = options;
            this.command = vi.fn();
            this.resetState = vi.fn();
            this.connect = vi.fn();
            this.disconnect = vi.fn();
            this.subscribe = vi.fn((handler, options) => {
                this.handler = handler;
                this.types = options?.types;
                return () => {};
            });
            created.push(this);
        }
    }

    return {...actual, OkruIframeBridge: FakeBridge};
});

beforeEach(() => {
    created.length = 0;
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const single = (extra = {}) => ({videoId: "111", ...extra});
const list = (ids = ["1", "2", "3"]) => new VideoListInfo({provider: "okru", target: "main", videoIds: ids});

const URL_OF = (videoId, autoplay, from = 0) => `https://ok.ru/videoembed/${videoId}?autoplay=${autoplay ? 1 : 0}&from=${from}`;

function makeView(options = {}) {
    const urlBuilder = {
        build: vi.fn(({videoId, autoplay, startSeconds}) => URL_OF(videoId, autoplay, startSeconds ?? 0))
    };
    const createIframe = vi.fn((src) => {
        const iframe = document.createElement("iframe");
        iframe.setAttribute("src", src);
        return iframe;
    });
    const view = new OkruView({urlBuilder, createIframe, ...options});
    const events = [];
    view.subscribe((event) => events.push(event));
    return {view, urlBuilder, createIframe, events, bridge: () => created.at(-1)};
}

/** Plays an event of the player. */
const fire = (bridge, type, data = {}) => bridge.handler({type, ...data});

const src = (view) => view.root.getAttribute("src");

/** An iframe already in the page, with a spy on its `src` writes (a write = a reload). */
function adoptable(attributes = {}) {
    const url = "https://ok.ru/videoembed/111";
    const iframe = document.createElement("iframe");
    iframe.setAttribute("src", url);
    for (const [name, value] of Object.entries(attributes)) iframe.setAttribute(name, value);
    const write = vi.fn();
    Object.defineProperty(iframe, "src", {get: () => url, set: write, configurable: true});
    return {iframe, write, url};
}

/* ------------------------------------------------------------------ */
/* Basics                                                              */
/* ------------------------------------------------------------------ */

describe("OkruView basics", () => {
    it("is an okru view that can mute, with the toggle at the top right", () => {
        const {view} = makeView();

        expect(view.kind).toBe("okru");
        expect(view.canMute).toBe(true);
        expect(view.togglePosition).toBe("top-right");
    });
});

/* ------------------------------------------------------------------ */
/* load()                                                              */
/* ------------------------------------------------------------------ */

describe("load()", () => {
    it("creates the iframe with the built src, owns it and connects the bridge", () => {
        const {view, urlBuilder, createIframe, bridge} = makeView();

        view.load(single(), {autoplay: true});

        expect(urlBuilder.build).toHaveBeenCalledWith({videoId: "111", autoplay: true, startSeconds: undefined});
        expect(createIframe).toHaveBeenCalledTimes(1);
        expect(src(view)).toBe(URL_OF("111", true));
        expect(view.owned).toBe(true);
        expect(bridge().iframe).toBe(view.root);
        expect(bridge().connect).toHaveBeenCalledTimes(1);
    });

    it("gives the start of a single video to the builder", () => {
        const {view, urlBuilder} = makeView();

        view.load(single({startSeconds: 90}));

        expect(urlBuilder.build).toHaveBeenCalledWith({videoId: "111", autoplay: false, startSeconds: 90});
    });

    it("subscribes to the events the view translates", () => {
        const {view, bridge} = makeView();

        view.load(single());

        expect(bridge().types).toEqual(expect.arrayContaining([
            OkruBridgeEvent.VideoPlay, OkruBridgeEvent.VideoPause, OkruBridgeEvent.VideoEnded,
            OkruBridgeEvent.MuteChange, OkruBridgeEvent.VolumeChange, OkruBridgeEvent.TimeUpdate, OkruBridgeEvent.Error
        ]));
    });

    it("a single video announces no item", () => {
        const {view, events} = makeView();

        view.load(single());

        expect(events).toEqual([]);
    });

    it("a list starts on the asked item and announces it", () => {
        const {view, urlBuilder, events} = makeView();

        view.load(list(), {index: 1});

        expect(urlBuilder.build).toHaveBeenCalledWith(expect.objectContaining({videoId: "2"}));
        expect(events).toEqual([{type: "itemChange", index: 1}]);
    });

    it("gives the start of the item of a list to the builder", () => {
        const {view, urlBuilder} = makeView();
        const info = list();
        info.addVideo({startSeconds: 30});

        view.load(info, {index: 0});

        expect(urlBuilder.build).toHaveBeenCalledWith(expect.objectContaining({videoId: "1", startSeconds: 30}));
    });

    it("an index outside the list creates nothing and does not throw", () => {
        const {view, createIframe} = makeView();

        expect(() => view.load(list(), {index: 9})).not.toThrow();

        expect(createIframe).not.toHaveBeenCalled();
        expect(view.root).toBeNull();
    });

    it("throws when there is no way to create the iframe", () => {
        const view = new OkruView({urlBuilder: {build: () => "https://ok.ru/videoembed/1"}});

        expect(() => view.load(single())).toThrow(/createIframe is required/);
    });
});

/* ------------------------------------------------------------------ */
/* Moving inside a list                                                */
/* ------------------------------------------------------------------ */

describe("next / previous / playAt / selectItem", () => {
    function loaded() {
        const ctx = makeView();
        ctx.view.load(list());
        ctx.events.length = 0;
        return ctx;
    }

    it("next() changes the src of the same iframe, with autoplay, and announces the item", () => {
        const {view, createIframe, bridge, events} = loaded();
        const root = view.root;

        view.next();

        expect(createIframe).toHaveBeenCalledTimes(1);
        expect(view.root).toBe(root);
        expect(src(view)).toBe(URL_OF("2", true));
        expect(bridge().resetState).toHaveBeenCalledTimes(1);
        expect(events).toEqual([{type: "itemChange", index: 1}]);
    });

    it("previous() goes back", () => {
        const {view} = loaded();
        view.playAt(2);

        view.previous();

        expect(src(view)).toBe(URL_OF("2", true));
    });

    it("playAt() goes to the item", () => {
        const {view} = loaded();

        view.playAt(2);

        expect(src(view)).toBe(URL_OF("3", true));
    });

    it("does nothing past the ends", () => {
        const {view, events} = loaded();
        const before = src(view);

        view.previous();                // before the first
        view.playAt(2);
        events.length = 0;
        const last = src(view);
        view.next();                    // after the last

        expect(before).toBe(URL_OF("1", false));
        expect(src(view)).toBe(last);
        expect(events).toEqual([]);
    });

    it("selectItem() plays the item with autoplay, and does nothing without", () => {
        const {view} = loaded();
        const info = list();

        view.selectItem(info, 2, {autoplay: false});
        expect(src(view)).toBe(URL_OF("1", false));

        view.selectItem(info, 2, {autoplay: true});
        expect(src(view)).toBe(URL_OF("3", true));
    });
});

/* ------------------------------------------------------------------ */
/* play / pause                                                        */
/* ------------------------------------------------------------------ */

describe("play() / pause()", () => {
    it("before the player started, play() reloads the item with autoplay (the embed would only click its card)", () => {
        const {view, bridge} = makeView();
        view.load(single());

        view.play();

        expect(src(view)).toBe(URL_OF("111", true));
        expect(bridge().resetState).toHaveBeenCalledTimes(1);
        expect(bridge().command).not.toHaveBeenCalled();
    });

    // "playing" fails until the VideoPlay case sets #started (only VideoPause does today).
    it.each([
        ["playing", OkruBridgeEvent.VideoPlay],
        ["paused", OkruBridgeEvent.VideoPause]
    ])("once the player is %s, play() sends the command and does not reload", (_, type) => {
        const {view, bridge} = makeView();
        view.load(single());
        fire(bridge(), type);

        view.play();

        expect(bridge().command).toHaveBeenCalledWith("play");
        expect(bridge().resetState).not.toHaveBeenCalled();
    });

    it("after the video ended, play() reloads again", () => {
        const {view, bridge} = makeView();
        view.load(single());
        fire(bridge(), OkruBridgeEvent.VideoPause);
        fire(bridge(), OkruBridgeEvent.VideoEnded);

        view.play();

        expect(src(view)).toBe(URL_OF("111", true));
        expect(bridge().resetState).toHaveBeenCalledTimes(1);
    });

    it("pause() sends the command", () => {
        const {view, bridge} = makeView();
        view.load(single());

        view.pause();

        expect(bridge().command).toHaveBeenCalledWith("pause");
    });

    it("an adopted view has no item to reload: play() sends the command", () => {
        const {iframe} = adoptable();
        const {view, bridge} = makeView({iframe});

        view.play();

        expect(bridge().command).toHaveBeenCalledWith("play");
    });
});

/* ------------------------------------------------------------------ */
/* seekTo                                                              */
/* ------------------------------------------------------------------ */

describe("seekTo()", () => {
    it.each([
        ["playing", OkruBridgeEvent.VideoPlay],
        ["paused", OkruBridgeEvent.VideoPause]
    ])("while the player is %s: native seek, then play", (_, type) => {
        const {view, bridge} = makeView();
        view.load(single());
        fire(bridge(), type);

        view.seekTo(90);

        expect(bridge().command.mock.calls).toEqual([["seek", 90], ["play"]]);
        expect(bridge().resetState).not.toHaveBeenCalled();
    });

    it("while the player is started, { play: false } only seeks", () => {
        const {view, bridge} = makeView();
        view.load(single());
        fire(bridge(), OkruBridgeEvent.VideoPause);

        view.seekTo(90, {play: false});

        expect(bridge().command.mock.calls).toEqual([["seek", 90]]);
    });

    it("before the player started, reloads at that time (autoplay follows `play`)", () => {
        const {view, bridge} = makeView();
        view.load(single());

        view.seekTo(90);
        expect(src(view)).toBe(URL_OF("111", true, 90));

        view.seekTo(45, {play: false});
        expect(src(view)).toBe(URL_OF("111", false, 45));

        expect(bridge().resetState).toHaveBeenCalledTimes(2);
        expect(bridge().command).not.toHaveBeenCalled();
    });

    it("does nothing before a load", () => {
        const {view, createIframe} = makeView();

        expect(() => view.seekTo(10)).not.toThrow();

        expect(createIframe).not.toHaveBeenCalled();
    });
});

/* ------------------------------------------------------------------ */
/* Sound and raw commands                                              */
/* ------------------------------------------------------------------ */

describe("sound and commands", () => {
    it("mute(), unmute() and setVolume() send the commands of the embed", () => {
        const {view, bridge} = makeView();
        view.load(single());

        view.mute();
        view.unmute();
        view.setVolume(0.3);

        expect(bridge().command.mock.calls).toEqual([["mute"], ["unmute"], ["volume", 0.3]]);
    });

    it("command() forwards to the bridge and says whether it could", () => {
        const {view, bridge} = makeView();

        expect(view.command("stop")).toBe(false);          // nothing loaded yet

        view.load(single());
        expect(view.command("seek", 5)).toBe(true);
        expect(bridge().command).toHaveBeenCalledWith("seek", 5);
    });

    it("the sound commands do nothing before a load", () => {
        const {view} = makeView();

        expect(() => {
            view.mute();
            view.unmute();
            view.setVolume(1);
            view.pause();
        }).not.toThrow();
    });
});

/* ------------------------------------------------------------------ */
/* Events of the player                                                */
/* ------------------------------------------------------------------ */

describe("events of the player", () => {
    function loaded(info = single()) {
        const ctx = makeView();
        ctx.view.load(info);
        ctx.events.length = 0;
        return ctx;
    }

    it("play and pause become state events with the current index", () => {
        const {bridge, events} = loaded();

        fire(bridge(), OkruBridgeEvent.VideoPlay);
        fire(bridge(), OkruBridgeEvent.VideoPause);

        expect(events).toEqual([
            {type: "state", state: "playing", index: 0},
            {type: "state", state: "paused", index: 0}
        ]);
    });

    it("sound changes become a sound event", () => {
        const {bridge, events} = loaded();

        fire(bridge(), OkruBridgeEvent.MuteChange, {muted: true, volume: 0.5});
        fire(bridge(), OkruBridgeEvent.VolumeChange, {muted: true, volume: 0.2});

        expect(events).toEqual([
            {type: "sound", muted: true, volume: 0.5},
            {type: "sound", muted: true, volume: 0.2}
        ]);
    });

    it("the clock becomes a time event", () => {
        const {bridge, events} = loaded();

        fire(bridge(), OkruBridgeEvent.TimeUpdate, {time: 12, duration: 100});

        expect(events).toEqual([{type: "time", time: 12, duration: 100}]);
    });

    it("an error becomes an error event, with a default message", () => {
        const {bridge, events} = loaded();

        fire(bridge(), OkruBridgeEvent.Error, {message: "boom"});
        fire(bridge(), OkruBridgeEvent.Error, {});

        expect(events.map((e) => e.error.message)).toEqual(["boom", "Ok.ru player error"]);
    });

    it("the end of an item of a list says ended, then moves to the next item with autoplay", () => {
        const {view, bridge, events} = loaded(list());

        fire(bridge(), OkruBridgeEvent.VideoEnded);

        expect(events).toEqual([
            {type: "state", state: "ended", index: 0},
            {type: "itemChange", index: 1}
        ]);
        expect(src(view)).toBe(URL_OF("2", true));
    });

    it("the end of the last item, or of a single video, only says ended", () => {
        const single_ = loaded();
        fire(single_.bridge(), OkruBridgeEvent.VideoEnded);
        expect(single_.events).toEqual([{type: "state", state: "ended", index: 0}]);

        const many = loaded(list(["1", "2"]));
        many.view.playAt(1);
        many.events.length = 0;
        const last = src(many.view);
        fire(many.bridge(), OkruBridgeEvent.VideoEnded);
        expect(many.events).toEqual([{type: "state", state: "ended", index: 1}]);
        expect(src(many.view)).toBe(last);
    });
});

/* ------------------------------------------------------------------ */
/* Adopted iframe                                                      */
/* ------------------------------------------------------------------ */

describe("adopted iframe", () => {
    it("drives the iframe of the page, does not own it and creates nothing", () => {
        const {iframe} = adoptable();
        const {view, createIframe, bridge} = makeView({iframe});

        expect(view.root).toBe(iframe);
        expect(view.owned).toBe(false);
        expect(createIframe).not.toHaveBeenCalled();
        expect(bridge().iframe).toBe(iframe);
        expect(bridge().connect).toHaveBeenCalled();
    });

    it("fullscreen: false removes the permission and reloads the iframe once", () => {
        const {iframe, write, url} = adoptable({allowfullscreen: "", allow: "autoplay; fullscreen"});

        makeView({iframe, fullscreen: false});

        expect(iframe.hasAttribute("allowfullscreen")).toBe(false);
        expect(iframe.getAttribute("allow")).toBe("autoplay");
        expect(write).toHaveBeenCalledTimes(1);
        expect(write).toHaveBeenCalledWith(url);
    });

    it("fullscreen: false on an iframe that already lacks the permission does not reload it", () => {
        const {iframe, write} = adoptable({allow: "autoplay"});

        makeView({iframe, fullscreen: false});

        expect(write).not.toHaveBeenCalled();
    });

    it("fullscreen: true leaves the iframe untouched", () => {
        const {iframe, write} = adoptable({allowfullscreen: "", allow: "autoplay; fullscreen"});

        makeView({iframe, fullscreen: true});

        expect(iframe.hasAttribute("allowfullscreen")).toBe(true);
        expect(iframe.getAttribute("allow")).toBe("autoplay; fullscreen");
        expect(write).not.toHaveBeenCalled();
    });
});

describe("controls", () => {
    it("leaves the iframe interactive by default", () => {
        const {view} = makeView();
        view.load(single());

        expect(view.root.hasAttribute("data-lp-controls")).toBe(false);
    });

    it("controls: false marks a created iframe", () => {
        const {view} = makeView({controls: false});
        view.load(single());

        expect(view.root.getAttribute("data-lp-controls")).toBe("off");
    });

    it("controls: false marks an adopted iframe", () => {
        const {iframe} = adoptable();
        makeView({iframe, controls: false});

        expect(iframe.getAttribute("data-lp-controls")).toBe("off");
    });

    it("injects the rule once", () => {
        makeView({controls: false}).view.load(single());
        makeView({controls: false}).view.load(single());

        expect(document.querySelectorAll("#lp-okru-controls-style")).toHaveLength(1);
    });

    it("dispose() gives an adopted iframe its pointer events back", () => {
        const {iframe} = adoptable();
        const {view} = makeView({iframe, controls: false});

        view.dispose();

        expect(iframe.hasAttribute("data-lp-controls")).toBe(false);
    });

    it("does not touch the iframe when the controls are on", () => {
        const {iframe} = adoptable();
        makeView({iframe, controls: true});

        expect(iframe.hasAttribute("data-lp-controls")).toBe(false);
    });
});

/* ------------------------------------------------------------------ */
/* dispose                                                             */
/* ------------------------------------------------------------------ */

describe("dispose()", () => {
    it("disconnects the bridge and releases the root", () => {
        const {view, bridge} = makeView();
        view.load(single());

        view.dispose();

        expect(bridge().disconnect).toHaveBeenCalledTimes(1);
        expect(view.root).toBeNull();
    });

    it("stops notifying the subscribers", () => {
        const {view, bridge, events} = makeView();
        view.load(single());
        events.length = 0;

        view.dispose();
        fire(bridge(), OkruBridgeEvent.VideoPlay);

        expect(events).toEqual([]);
    });

    it("every command is a harmless no-op afterwards", () => {
        const {view} = makeView();
        view.load(single());

        view.dispose();

        expect(() => {
            view.play();
            view.pause();
            view.mute();
            view.unmute();
            view.setVolume(1);
            view.seekTo(10);
        }).not.toThrow();
        expect(view.command("play")).toBe(false);
    });
});