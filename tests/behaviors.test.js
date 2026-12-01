// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {canFullscreen, enterFullscreen, fullscreenElement, leaveFullscreen} from "../src/utils/fullscreen.js";

import {FormatBehavior} from "../src/behaviors/FormatBehavior.js";
import {MuteBehavior} from "../src/behaviors/MuteBehavior.js";
import {MetaBehavior} from "../src/behaviors/MetaBehavior.js";
import {PanelBehavior} from "../src/behaviors/PanelBehavior.js";
import {PersistenceBehavior} from "../src/behaviors/PersistenceBehavior.js";
import {ActiveLinkBehavior} from "../src/behaviors/ActiveLinkBehavior.js";
import {MemoryStore} from "../src/utils/storage.js";
import {FullscreenBehavior} from "../src/behaviors/FullscreenBehavior.js";
import {LoopBehavior} from "../src/behaviors/LoopBehavior.js";
import {Emitter} from "../src/utils/Emitter.js";
import {PlayButtonBehavior} from "../src/behaviors/PlayButtonBehavior.js";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** A region reduced to what the behavior uses. */
function makeRegionP({view = {}, playerState = null} = {}) {
    const events = new Emitter();
    const hooks = new Set();

    const region = {
        view,
        playerState,
        togglePlay: vi.fn(),
        on: vi.fn((type, handler) => events.on(type, handler)),
        afterNavigate: vi.fn((hook, {immediate = false} = {}) => {
            hooks.add(hook);
            if (immediate) hook();
            return () => hooks.delete(hook);
        }),

        /** The player says its state. */
        say(state) {
            region.playerState = state;
            events.emit("state", {state});
        },
        /** A navigation / detach happened: the hooks run with the current state of the region. */
        navigate({view: nextView = region.view, playerState: nextState = region.playerState} = {}) {
            region.view = nextView;
            region.playerState = nextState;
            [...hooks].forEach((hook) => hook());
        },
        hookCount: () => hooks.size
    };
    return region;
}

function makeButton(tag = "button") {
    const button = document.createElement(tag);
    document.body.append(button);
    return button;
}

/** A region reduced to what the behavior uses. */
function makeRegion({current = {isPlaylist: false}, canGoNextItem = false} = {}) {
    const events = new Emitter();
    return {
        current,
        canGoNextItem,
        on: vi.fn((type, handler) => events.on(type, handler)),
        seekTo: vi.fn(),
        selectItem: vi.fn(),
        say: (state) => events.emit("state", {state}),
        listeners: () => events
    };
}

function setup({enabled = true, region = makeRegion()} = {}) {
    const loop = new LoopBehavior({enabled});
    loop.attach(region);
    return {loop, region};
}

vi.mock("../src/utils/fullscreen.js", () => ({
    canFullscreen: vi.fn(),
    enterFullscreen: vi.fn(),
    leaveFullscreen: vi.fn(),
    fullscreenElement: vi.fn(),
}));

afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Lets pending promise callbacks run. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * A minimal region: only the public API the behaviors use.
 * `run(ctx)` calls the registered afterNavigate hooks, `emit(type, event)` the registered event handlers.
 */
function fakeRegion(extra = {}) {
    const hooks = new Set();
    const handlers = new Map();
    const region = {
        name: "main",
        element: document.createElement("div"),
        playerState: null,
        afterNavigate: vi.fn((hook) => {
            hooks.add(hook);
            return () => hooks.delete(hook);
        }),
        on: vi.fn((type, handler) => {
            if (!handlers.has(type)) handlers.set(type, new Set());
            handlers.get(type).add(handler);
            return () => handlers.get(type).delete(handler);
        }),
        report: vi.fn(),
        notify: vi.fn(),
        isCurrent: vi.fn(() => true),
        selectItem: vi.fn(),
        restore: vi.fn(() => true),
        context: vi.fn(() => null),
        ...extra
    };
    region.run = (ctx, from = null) => [...hooks].forEach((hook) => hook(ctx, from));
    region.emit = (type, event = {}) => handlers.get(type)?.forEach((handler) => handler({type, ...event}));
    region.hookCount = () => hooks.size;
    region.handlerCount = (type) => handlers.get(type)?.size ?? 0;
    return region;
}

/* ------------------------------------------------------------------ */
/* FormatBehavior                                                      */
/* ------------------------------------------------------------------ */

describe("FormatBehavior", () => {
    it("registers one hook", () => {
        const region = fakeRegion();

        new FormatBehavior().attach(region);

        expect(region.hookCount()).toBe(1);
    });

    it("puts the format of the item on the container", () => {
        const region = fakeRegion();
        new FormatBehavior().attach(region);

        region.run({info: {format: "landscape"}, item: {format: "portrait"}});

        expect(region.element.getAttribute("data-lp-format")).toBe("portrait");
    });

    it("falls back to the format of the info while the item is unknown", () => {
        const region = fakeRegion();
        new FormatBehavior().attach(region);

        region.run({info: {format: "square"}, item: null});

        expect(region.element.getAttribute("data-lp-format")).toBe("square");
    });

    it("follows the item inside a playlist", () => {
        const region = fakeRegion();
        new FormatBehavior().attach(region);

        region.run({info: {format: "landscape"}, item: {format: "landscape"}});
        region.run({info: {format: "landscape"}, item: {format: "portrait"}});

        expect(region.element.getAttribute("data-lp-format")).toBe("portrait");
    });

    it("moves the attribute when the region gets another element", () => {
        const region = fakeRegion();
        new FormatBehavior().attach(region);
        const first = region.element;
        region.run({info: {format: "portrait"}, item: {format: "portrait"}});

        const second = document.createElement("div");
        region.element = second;
        region.run({info: {format: "portrait"}, item: {format: "portrait"}});

        expect(first.hasAttribute("data-lp-format")).toBe(false);
        expect(second.getAttribute("data-lp-format")).toBe("portrait");
    });

    it("does not throw when the region has no element", () => {
        const region = fakeRegion({element: null});
        new FormatBehavior().attach(region);

        expect(() => region.run({info: {format: "portrait"}, item: null})).not.toThrow();
    });

    it("dispose() unsubscribes and removes the attribute", () => {
        const region = fakeRegion();
        const behavior = new FormatBehavior();
        behavior.attach(region);
        region.run({info: {format: "portrait"}, item: {format: "portrait"}});

        behavior.dispose();

        expect(region.element.hasAttribute("data-lp-format")).toBe(false);
        expect(region.hookCount()).toBe(0);
    });
});

/* ------------------------------------------------------------------ */
/* MuteBehavior                                                        */
/* ------------------------------------------------------------------ */

describe("MuteBehavior", () => {
    const makeView = (canMute = true) => ({canMute, mute: vi.fn()});
    const mutedInfo = (provider = "youtube") => ({mute: true, provider, key: `${provider}:x`});

    it("mutes the view of a muted info", () => {
        const region = fakeRegion();
        new MuteBehavior().attach(region);
        const view = makeView();

        region.run({info: mutedInfo(), view, reason: "navigate"});

        expect(view.mute).toHaveBeenCalledTimes(1);
    });

    it("applies it once per view", () => {
        const region = fakeRegion();
        new MuteBehavior().attach(region);
        const view = makeView();

        region.run({info: mutedInfo(), view, reason: "navigate"});
        region.run({info: mutedInfo(), view, reason: "item"});
        region.run({info: mutedInfo(), view, reason: "meta"});

        expect(view.mute).toHaveBeenCalledTimes(1);
    });

    it("mutes again for a new view (another info)", () => {
        const region = fakeRegion();
        new MuteBehavior().attach(region);
        const first = makeView();
        const second = makeView();

        region.run({info: mutedInfo(), view: first, reason: "navigate"});
        region.run({info: mutedInfo(), view: second, reason: "navigate"});

        expect(first.mute).toHaveBeenCalledTimes(1);
        expect(second.mute).toHaveBeenCalledTimes(1);
    });

    it("does nothing for an info that is not muted", () => {
        const region = fakeRegion();
        new MuteBehavior().attach(region);
        const view = makeView();

        region.run({info: {mute: false, provider: "youtube"}, view, reason: "navigate"});

        expect(view.mute).not.toHaveBeenCalled();
    });

    it("does nothing without a view or on detach", () => {
        const region = fakeRegion();
        new MuteBehavior().attach(region);
        const view = makeView();

        region.run({info: mutedInfo(), view: null, reason: "navigate"});
        region.run({info: mutedInfo(), view, reason: "detach"});

        expect(view.mute).not.toHaveBeenCalled();
        expect(region.report).not.toHaveBeenCalled();
    });

    it("reports an error when the view cannot be muted (and does not try)", () => {
        const region = fakeRegion();
        new MuteBehavior().attach(region);
        const view = makeView(false);
        const info = mutedInfo("okru");

        region.run({info, view, reason: "navigate"});

        expect(view.mute).not.toHaveBeenCalled();
        expect(region.report).toHaveBeenCalledTimes(1);
        const [error, context] = region.report.mock.calls[0];
        expect(error.message).toBe("mute is not supported by 'okru'");
        expect(context).toEqual({info});
    });

    it("reports the unsupported mute only once per view", () => {
        const region = fakeRegion();
        new MuteBehavior().attach(region);
        const view = makeView(false);

        region.run({info: mutedInfo("okru"), view, reason: "navigate"});
        region.run({info: mutedInfo("okru"), view, reason: "meta"});

        expect(region.report).toHaveBeenCalledTimes(1);
    });

    it("dispose() unsubscribes", () => {
        const region = fakeRegion();
        const behavior = new MuteBehavior();
        behavior.attach(region);

        behavior.dispose();

        expect(region.hookCount()).toBe(0);
    });
});

/* ------------------------------------------------------------------ */
/* MetaBehavior                                                        */
/* ------------------------------------------------------------------ */

describe("MetaBehavior", () => {
    const info = {key: "youtube:x"};

    function setup(ensure) {
        const meta = {ensure: vi.fn(ensure)};
        const region = fakeRegion();
        new MetaBehavior({meta}).attach(region);
        return {meta, region};
    }

    it("asks the meta service to complete the info that is shown", async () => {
        const {meta, region} = setup(async () => false);

        region.run({info, reason: "navigate"});
        await flush();

        expect(meta.ensure).toHaveBeenCalledWith(info);
    });

    it("notifies the region (reason meta) when the info changed and is still the current one", async () => {
        const {region} = setup(async () => true);

        region.run({info, reason: "navigate"});
        await flush();

        expect(region.isCurrent).toHaveBeenCalledWith(info.key);
        expect(region.notify).toHaveBeenCalledWith("meta");
    });

    it("does not notify when nothing changed", async () => {
        const {region} = setup(async () => false);

        region.run({info, reason: "navigate"});
        await flush();

        expect(region.notify).not.toHaveBeenCalled();
    });

    it("does not notify when the user already moved on to another info", async () => {
        const {region} = setup(async () => true);
        region.isCurrent.mockReturnValue(false);

        region.run({info, reason: "navigate"});
        await flush();

        expect(region.notify).not.toHaveBeenCalled();
    });

    it("ignores its own notification (meta) and detach, to avoid a loop", async () => {
        const {meta, region} = setup(async () => true);

        region.run({info, reason: "meta"});
        region.run({info, reason: "detach"});
        await flush();

        expect(meta.ensure).not.toHaveBeenCalled();
    });

    it("reports a failure of the service through the region", async () => {
        const failure = new Error("api down");
        const {region} = setup(async () => {
            throw failure;
        });

        region.run({info, reason: "navigate"});
        await flush();

        expect(region.report).toHaveBeenCalledWith(failure, {info});
        expect(region.notify).not.toHaveBeenCalled();
    });

    it("dispose() unsubscribes", () => {
        const region = fakeRegion();
        const behavior = new MetaBehavior({meta: {ensure: vi.fn()}});
        behavior.attach(region);

        behavior.dispose();

        expect(region.hookCount()).toBe(0);
    });
});

/* ------------------------------------------------------------------ */
/* ActiveLinkBehavior                                                  */
/* ------------------------------------------------------------------ */

describe("ActiveLinkBehavior", () => {
    const link = () => document.createElement("a");

    /** A binder whose triggers are given: key -> elements. */
    function binderOf(map) {
        const triggers = new Map(Object.entries(map).map(([key, elements]) => [key, new Set(elements)]));
        return {triggers: vi.fn(() => triggers)};
    }

    it("marks the links of the current info, and only those", () => {
        const [a1, a2, b] = [link(), link(), link()];
        const region = fakeRegion();
        new ActiveLinkBehavior({binder: binderOf({a: [a1, a2], b: [b]}), activeClass: "is-active"}).attach(region);

        region.run({info: {key: "a"}});

        expect(a1.classList.contains("is-active")).toBe(true);
        expect(a2.classList.contains("is-active")).toBe(true);
        expect(b.classList.contains("is-active")).toBe(false);
    });

    it("moves the mark when the current info changes", () => {
        const [a, b] = [link(), link()];
        const region = fakeRegion();
        new ActiveLinkBehavior({binder: binderOf({a: [a], b: [b]}), activeClass: "on"}).attach(region);

        region.run({info: {key: "a"}});
        region.run({info: {key: "b"}});

        expect(a.classList.contains("on")).toBe(false);
        expect(b.classList.contains("on")).toBe(true);
    });

    it("accepts several classes (array or space-separated string)", () => {
        const [a, b] = [link(), link()];
        const regionA = fakeRegion();
        const regionB = fakeRegion();
        new ActiveLinkBehavior({binder: binderOf({a: [a]}), activeClass: ["x", "y"]}).attach(regionA);
        new ActiveLinkBehavior({binder: binderOf({b: [b]}), activeClass: "m  n"}).attach(regionB);

        regionA.run({info: {key: "a"}});
        regionB.run({info: {key: "b"}});

        expect([...a.classList]).toEqual(["x", "y"]);
        expect([...b.classList]).toEqual(["m", "n"]);
    });

    it("uses the class `active` by default", () => {
        const a = link();
        const region = fakeRegion();
        new ActiveLinkBehavior({binder: binderOf({a: [a]})}).attach(region);

        region.run({info: {key: "a"}});

        expect(a.classList.contains("active")).toBe(true);
    });

    it("does nothing at all when the class is empty or null", () => {
        const regionEmpty = fakeRegion();
        const regionNull = fakeRegion();

        new ActiveLinkBehavior({binder: binderOf({}), activeClass: ""}).attach(regionEmpty);
        new ActiveLinkBehavior({binder: binderOf({}), activeClass: null}).attach(regionNull);

        expect(regionEmpty.hookCount()).toBe(0);
        expect(regionNull.hookCount()).toBe(0);
        expect(regionEmpty.handlerCount("state")).toBe(0);
    });

    it("clears every mark when there is no current state", () => {
        const a = link();
        const region = fakeRegion();
        new ActiveLinkBehavior({binder: binderOf({a: [a]}), activeClass: "on"}).attach(region);
        region.run({info: {key: "a"}});

        region.run(null);

        expect(a.classList.contains("on")).toBe(false);
    });

    describe("whenPlaying", () => {
        it("marks only while the player plays", () => {
            const a = link();
            const ctx = {info: {key: "a"}};
            const region = fakeRegion({context: vi.fn(() => ctx)});
            new ActiveLinkBehavior({
                binder: binderOf({a: [a]}), activeClass: "playing", whenPlaying: true
            }).attach(region);

            region.run(ctx);
            expect(a.classList.contains("playing")).toBe(false);      // shown, not playing

            region.playerState = "playing";
            region.emit("state", {state: "playing"});
            expect(a.classList.contains("playing")).toBe(true);

            region.playerState = "paused";
            region.emit("state", {state: "paused"});
            expect(a.classList.contains("playing")).toBe(false);
        });

        it("without whenPlaying, a state event keeps the mark while the info is shown", () => {
            const a = link();
            const ctx = {info: {key: "a"}};
            const region = fakeRegion({context: vi.fn(() => ctx)});
            new ActiveLinkBehavior({binder: binderOf({a: [a]}), activeClass: "on"}).attach(region);

            region.run(ctx);
            region.playerState = "paused";
            region.emit("state", {state: "paused"});

            expect(a.classList.contains("on")).toBe(true);
        });
    });

    it("dispose() removes the marks and unsubscribes", () => {
        const a = link();
        const region = fakeRegion();
        const behavior = new ActiveLinkBehavior({binder: binderOf({a: [a]}), activeClass: "on"});
        behavior.attach(region);
        region.run({info: {key: "a"}});

        behavior.dispose();

        expect(a.classList.contains("on")).toBe(false);
        expect(region.hookCount()).toBe(0);
        expect(region.handlerCount("state")).toBe(0);
    });
});

/* ------------------------------------------------------------------ */
/* PersistenceBehavior                                                 */
/* ------------------------------------------------------------------ */

describe("PersistenceBehavior", () => {
    it("saves {key, index} at each navigation, under the name of the region", () => {
        const store = new MemoryStore();
        const region = fakeRegion({name: "side"});
        new PersistenceBehavior({store}).attach(region);

        region.run({info: {key: "youtube:x"}, index: 3, reason: "navigate"});

        expect(store.get("state:side")).toEqual({key: "youtube:x", index: 3});
    });

    it("keeps the last state only", () => {
        const store = new MemoryStore();
        const region = fakeRegion();
        new PersistenceBehavior({store}).attach(region);

        region.run({info: {key: "a"}, index: 0, reason: "navigate"});
        region.run({info: {key: "b"}, index: 2, reason: "item"});

        expect(store.get("state:main")).toEqual({key: "b", index: 2});
    });

    it.each(["meta", "immediate", "detach"])("does not save for the reason '%s'", (reason) => {
        const store = new MemoryStore();
        const region = fakeRegion();
        new PersistenceBehavior({store}).attach(region);

        region.run({info: {key: "a"}, index: 1, reason});

        expect(store.get("state:main")).toBeNull();
    });

    it("keeps each region apart", () => {
        const store = new MemoryStore();
        const behavior = new PersistenceBehavior({store});
        const main = fakeRegion({name: "main"});
        const side = fakeRegion({name: "side"});
        behavior.attach(main);
        behavior.attach(side);

        main.run({info: {key: "a"}, index: 0, reason: "navigate"});
        side.run({info: {key: "b"}, index: 1, reason: "navigate"});

        expect(store.get("state:main")).toEqual({key: "a", index: 0});
        expect(store.get("state:side")).toEqual({key: "b", index: 1});
    });

    describe("read() / restore()", () => {
        it("reads nothing when nothing was saved", () => {
            const behavior = new PersistenceBehavior({store: new MemoryStore()});

            expect(behavior.read(fakeRegion())).toBeNull();
        });

        it("reads the saved state", () => {
            const store = new MemoryStore();
            store.set("state:main", {key: "a", index: 4});

            expect(new PersistenceBehavior({store}).read(fakeRegion())).toEqual({key: "a", index: 4});
        });

        it.each([[-1], [1.5], ["2"], [undefined], [null]])("sanitizes the saved index %j to 0", (index) => {
            const store = new MemoryStore();
            store.set("state:main", {key: "a", index});

            expect(new PersistenceBehavior({store}).read(fakeRegion()).index).toBe(0);
        });

        it("ignores a saved state without a key", () => {
            const store = new MemoryStore();
            store.set("state:main", {index: 2});

            expect(new PersistenceBehavior({store}).read(fakeRegion())).toBeNull();
        });

        it("restore() gives the saved state to the region and returns its answer", () => {
            const store = new MemoryStore();
            store.set("state:main", {key: "a", index: 2});
            const region = fakeRegion();
            const behavior = new PersistenceBehavior({store});

            expect(behavior.restore(region)).toBe(true);
            expect(region.restore).toHaveBeenCalledWith("a", {index: 2});

            region.restore.mockReturnValue(false);       // the key does not exist anymore
            expect(behavior.restore(region)).toBe(false);
        });

        it("restore() is false and does not call the region when nothing was saved", () => {
            const region = fakeRegion();

            expect(new PersistenceBehavior({store: new MemoryStore()}).restore(region)).toBe(false);
            expect(region.restore).not.toHaveBeenCalled();
        });
    });

    describe("disabled", () => {
        it("registers no hook, saves nothing, restores nothing", () => {
            const store = new MemoryStore();
            store.set("state:main", {key: "a", index: 1});
            const region = fakeRegion();
            const behavior = new PersistenceBehavior({store, enabled: false});

            behavior.attach(region);
            region.run({info: {key: "b"}, index: 0, reason: "navigate"});

            expect(region.hookCount()).toBe(0);
            expect(store.get("state:main")).toEqual({key: "a", index: 1});
            expect(behavior.read(region)).toBeNull();
            expect(behavior.restore(region)).toBe(false);
        });
    });

    it("dispose(region) stops saving for that region only", () => {
        const store = new MemoryStore();
        const behavior = new PersistenceBehavior({store});
        const main = fakeRegion({name: "main"});
        const side = fakeRegion({name: "side"});
        behavior.attach(main);
        behavior.attach(side);

        behavior.dispose(main);
        main.run({info: {key: "a"}, index: 0, reason: "navigate"});
        side.run({info: {key: "b"}, index: 0, reason: "navigate"});

        expect(store.get("state:main")).toBeNull();
        expect(store.get("state:side")).toEqual({key: "b", index: 0});
    });
});

/* ------------------------------------------------------------------ */
/* PanelBehavior                                                       */
/* ------------------------------------------------------------------ */

describe("PanelBehavior", () => {
    const makePanel = () => ({render: vi.fn(), setCurrent: vi.fn(), clear: vi.fn(), destroy: vi.fn()});
    const playlist = () => ({
        key: "youtube:list:a,b",
        isPlaylist: true,
        videos: [{title: "A"}, {title: "B"}]
    });
    const single = () => ({key: "youtube:a", isPlaylist: false});

    function setup() {
        const panel = makePanel();
        const region = fakeRegion();
        const behavior = new PanelBehavior({panel});
        behavior.attach(region);
        const ctx = (o = {}) => ({
            region,
            info: playlist(),
            index: 0,
            view: {root: document.createElement("iframe"), togglePosition: "bottom-left"},
            reason: "navigate",
            ...o
        });
        return {panel, region, behavior, ctx};
    }

    it("draws the panel of a playlist next to the view", () => {
        const {panel, region, ctx} = setup();
        const c = ctx({index: 2});

        region.run(c);

        expect(panel.clear).toHaveBeenCalledTimes(1);
        expect(panel.render).toHaveBeenCalledTimes(1);
        const options = panel.render.mock.calls[0][0];
        expect(options.host).toBe(region.element);
        expect(options.iframe).toBe(c.view.root);
        expect(options.info).toBe(c.info);
        expect(options.current).toBe(2);
        expect(options.togglePosition).toBe("bottom-left");
    });

    it("lets the panel choose the toggle position when the view has none", () => {
        const {panel, region, ctx} = setup();

        region.run(ctx({view: {root: document.createElement("iframe")}}));

        expect(panel.render.mock.calls[0][0].togglePosition).toBeUndefined();
    });

    it("selecting a row asks the region for that item", () => {
        const {panel, region, ctx} = setup();
        region.run(ctx());

        panel.render.mock.calls[0][0].onSelectItem(3);

        expect(region.selectItem).toHaveBeenCalledWith(3);
    });

    it("only moves the current item when the same info and view are shown again", () => {
        const {panel, region, ctx} = setup();
        const first = ctx();

        region.run(first);
        region.run({...first, index: 1, reason: "item"});

        expect(panel.render).toHaveBeenCalledTimes(1);
        expect(panel.setCurrent).toHaveBeenCalledWith(1);
    });

    it("draws again when the metadata changed (reason meta)", () => {
        const {panel, region, ctx} = setup();
        const first = ctx();

        region.run(first);
        region.run({...first, reason: "meta"});

        expect(panel.render).toHaveBeenCalledTimes(2);
        expect(panel.setCurrent).not.toHaveBeenCalled();
    });

    it("draws again for another view or another info", () => {
        const {panel, region, ctx} = setup();
        const first = ctx();

        region.run(first);
        region.run({...first, view: {root: document.createElement("iframe")}});
        region.run({...first, info: playlist()});

        expect(panel.render).toHaveBeenCalledTimes(3);
    });

    it("clears the panel when a single video replaces a playlist", () => {
        const {panel, region, ctx} = setup();
        region.run(ctx());
        panel.clear.mockClear();

        region.run(ctx({info: single()}));

        expect(panel.clear).toHaveBeenCalledTimes(1);
    });

    it("clears the panel when there is no view", () => {
        const {panel, region, ctx} = setup();
        region.run(ctx());
        panel.clear.mockClear();

        region.run(ctx({view: null}));

        expect(panel.clear).toHaveBeenCalledTimes(1);
    });

    it("does not touch the panel for a single video when nothing is drawn", () => {
        const {panel, region, ctx} = setup();

        region.run(ctx({info: single()}));
        region.run(ctx({view: null}));

        expect(panel.clear).not.toHaveBeenCalled();
        expect(panel.render).not.toHaveBeenCalled();
    });

    it("dispose() unsubscribes and destroys the panel", () => {
        const {panel, region, behavior} = setup();

        behavior.dispose();

        expect(panel.destroy).toHaveBeenCalledTimes(1);
        expect(region.hookCount()).toBe(0);
    });

    it("does not draw a playlist whose items are not known yet", () => {
        const {panel, region, ctx} = setup();

        region.run(ctx({info: {...playlist(), videos: []}}));

        expect(panel.render).not.toHaveBeenCalled();
        expect(panel.clear).not.toHaveBeenCalled();
    });

    it("draws the panel once the metadata of the playlist has arrived", () => {
        const {panel, region, ctx} = setup();
        const info = {...playlist(), videos: []};

        region.run(ctx({info}));
        expect(panel.render).not.toHaveBeenCalled();

        info.videos = [{title: "A"}, {title: "B"}];
        region.run(ctx({info, reason: "meta"}));

        expect(panel.render).toHaveBeenCalledTimes(1);
    });

    it("clears the panel when the playlist ends up without items", () => {
        const {panel, region, ctx} = setup();
        const first = ctx();
        region.run(first);
        panel.clear.mockClear();

        region.run({...first, info: {...first.info, videos: []}});

        expect(panel.clear).toHaveBeenCalledTimes(1);
    });

    it("does not draw the panel when the region disables it", () => {
        const {panel, region, ctx} = setup();
        region.panelEnabled = false;

        region.run(ctx());

        expect(panel.render).not.toHaveBeenCalled();
    });

    it("clears a drawn panel when the region disables it afterwards", () => {
        const {panel, region, ctx} = setup();
        region.run(ctx());
        panel.clear.mockClear();

        region.panelEnabled = false;
        region.run(ctx({reason: "item"}));

        expect(panel.clear).toHaveBeenCalledTimes(1);
    });

    it("draws the panel again once the region enables it", () => {
        const {panel, region, ctx} = setup();
        region.panelEnabled = false;
        region.run(ctx());

        region.panelEnabled = true;
        region.run(ctx());

        expect(panel.render).toHaveBeenCalledTimes(1);
    });
});

/* ------------------------------------------------------------------ */
/* FullscreenBehavior                                                 */
/* ------------------------------------------------------------------ */

describe('FullscreenBehavior',()=>{
    const flush = () => new Promise((resolve) => setTimeout(resolve));

    /** Région factice : seulement ce que le behavior lit (element, fullscreenMode, afterNavigate). */
    function setup({mode = "host", fullscreenPosition, labels} = {}) {
        const host = document.createElement("div");
        const iframe = document.createElement("iframe");
        host.append(iframe);
        document.body.append(host);

        let hook = null;
        const region = {
            element: host,
            fullscreenMode: mode,
            afterNavigate: vi.fn((fn) => {
                hook = fn;
                return () => { hook = null; };
            }),
        };
        const behavior = new FullscreenBehavior({labels});
        behavior.attach(region);

        const fire = (ctx = {}) => hook?.({view: {root: iframe, fullscreenPosition}, reason: "navigate", ...ctx});
        const button = () => host.querySelector(".lp-fullscreen-button");
        return {host, region, behavior, fire, button};
    }

    beforeEach(() => {
        document.body.innerHTML = "";
        fullscreenElement.mockReset().mockReturnValue(null);
        canFullscreen.mockReset().mockReturnValue(true);
        enterFullscreen.mockReset().mockResolvedValue(undefined);
        leaveFullscreen.mockReset().mockResolvedValue(undefined);
    });

    afterEach(() => vi.restoreAllMocks());

    describe("présence du bouton", () => {
        it("ajoute un bouton accessible en mode host", () => {
            const {fire, button} = setup();
            fire();
            const b = button();
            expect(b).not.toBeNull();
            expect(b.type).toBe("button");
            expect(b.getAttribute("aria-label")).toBe("Fullscreen");
            expect(b.title).toBe("Fullscreen");
            expect(b.getAttribute("aria-pressed")).toBe("false");
        });

        it.each(["native", "off"])("n'ajoute rien en mode %s", (mode) => {
            const {fire, button} = setup({mode});
            fire();
            expect(button()).toBeNull();
        });

        it("n'ajoute rien sans view.root", () => {
            const {fire, button} = setup();
            fire({view: null});
            expect(button()).toBeNull();
        });

        it("ne duplique pas le bouton aux navigations suivantes", () => {
            const {host, fire} = setup();
            fire();
            fire();
            expect(host.querySelectorAll(".lp-fullscreen-button")).toHaveLength(1);
        });

        it("retire le bouton sur la raison detach", () => {
            const {fire, button} = setup();
            fire();
            fire({reason: "detach"});
            expect(button()).toBeNull();
        });

        it("retire le bouton quand le mode passe à off", () => {
            const {region, fire, button} = setup();
            fire();
            region.fullscreenMode = "off";
            fire();
            expect(button()).toBeNull();
        });

        it("suit un changement d'élément de la région", () => {
            const {region, fire, host} = setup();
            fire();
            const other = document.createElement("div");
            document.body.append(other);
            region.element = other;
            fire();
            expect(host.querySelector(".lp-fullscreen-button")).toBeNull();
            expect(other.querySelector(".lp-fullscreen-button")).not.toBeNull();
        });
    });

    describe("position et libellés", () => {
        it("bottom-right par défaut, sinon la position de la view", () => {
            const a = setup();
            a.fire();
            expect(a.button().dataset.position).toBe("bottom-right");

            document.body.innerHTML = "";
            const b = setup({fullscreenPosition: "middle-right"});
            b.fire();
            expect(b.button().dataset.position).toBe("middle-right");
        });

        it("accepte des libellés personnalisés", () => {
            const {fire, button} = setup({labels: {enter: "Plein écran", exit: "Quitter"}});
            fire();
            expect(button().title).toBe("Plein écran");
            button().click();
            expect(button().title).toBe("Plein écran"); // fullscreen natif demandé, pas encore actif
        });

        it("pose data-lp-positioned si l'hôte est static, et le retire à dispose", () => {
            const {host, behavior, fire} = setup();
            vi.spyOn(window, "getComputedStyle").mockReturnValue({position: "static"});
            fire();
            expect(host.hasAttribute("data-lp-positioned")).toBe(true);
            behavior.dispose();
            expect(host.hasAttribute("data-lp-positioned")).toBe(false);
        });

        it("ne touche pas à un hôte déjà positionné", () => {
            const {host, fire} = setup();
            vi.spyOn(window, "getComputedStyle").mockReturnValue({position: "relative"});
            fire();
            expect(host.hasAttribute("data-lp-positioned")).toBe(false);
        });
    });

    describe("plein écran natif", () => {
        it("un clic demande le plein écran de l'élément de la région", () => {
            const {host, fire, button} = setup();
            fire();
            button().click();
            expect(enterFullscreen).toHaveBeenCalledWith(host);
            expect(host.hasAttribute("data-lp-fullscreen")).toBe(false); // attend fullscreenchange
        });

        it("fullscreenchange pose data-lp-fullscreen=native et met le bouton à jour", () => {
            const {host, fire, button} = setup();
            fire();
            fullscreenElement.mockReturnValue(host);
            document.dispatchEvent(new Event("fullscreenchange"));
            expect(host.getAttribute("data-lp-fullscreen")).toBe("native");
            expect(button().getAttribute("aria-pressed")).toBe("true");
            expect(button().title).toBe("Exit fullscreen");
        });

        it("le préfixe webkit est écouté aussi", () => {
            const {host, fire} = setup();
            fire();
            fullscreenElement.mockReturnValue(host);
            document.dispatchEvent(new Event("webkitfullscreenchange"));
            expect(host.getAttribute("data-lp-fullscreen")).toBe("native");
        });

        it("sortie du navigateur (Escape...) : l'attribut disparaît", () => {
            const {host, fire, button} = setup();
            fire();
            fullscreenElement.mockReturnValue(host);
            document.dispatchEvent(new Event("fullscreenchange"));
            fullscreenElement.mockReturnValue(null);
            document.dispatchEvent(new Event("fullscreenchange"));
            expect(host.hasAttribute("data-lp-fullscreen")).toBe(false);
            expect(button().getAttribute("aria-pressed")).toBe("false");
        });

        it("un clic en plein écran natif le quitte", () => {
            const {host, fire, button} = setup();
            fire();
            fullscreenElement.mockReturnValue(host);
            document.dispatchEvent(new Event("fullscreenchange"));
            button().click();
            expect(leaveFullscreen).toHaveBeenCalledTimes(1);
            expect(enterFullscreen).not.toHaveBeenCalled();
        });
    });

    describe("repli CSS", () => {
        it("canFullscreen=false : plein écran CSS directement", () => {
            canFullscreen.mockReturnValue(false);
            const {host, fire, button} = setup();
            fire();
            button().click();
            expect(enterFullscreen).not.toHaveBeenCalled();
            expect(host.getAttribute("data-lp-fullscreen")).toBe("css");
            expect(button().getAttribute("aria-pressed")).toBe("true");
            expect(button().title).toBe("Exit fullscreen");
        });

        it("le navigateur refuse (promesse rejetée) : repli CSS", async () => {
            enterFullscreen.mockRejectedValue(new Error("refused"));
            const {host, fire, button} = setup();
            fire();
            button().click();
            await flush();
            expect(host.getAttribute("data-lp-fullscreen")).toBe("css");
        });

        it("un second clic quitte le mode CSS", () => {
            canFullscreen.mockReturnValue(false);
            const {host, fire, button} = setup();
            fire();
            button().click();
            button().click();
            expect(host.hasAttribute("data-lp-fullscreen")).toBe(false);
            expect(button().getAttribute("aria-pressed")).toBe("false");
        });

        it("Escape quitte le mode CSS, puis n'est plus écouté", () => {
            canFullscreen.mockReturnValue(false);
            const {host, fire, button} = setup();
            fire();
            button().click();
            document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape"}));
            expect(host.hasAttribute("data-lp-fullscreen")).toBe(false);

            const remove = vi.spyOn(host, "removeAttribute");
            document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape"}));
            expect(remove).not.toHaveBeenCalled();
        });

        it("une autre touche ne quitte pas le mode CSS", () => {
            canFullscreen.mockReturnValue(false);
            const {host, fire, button} = setup();
            fire();
            button().click();
            document.dispatchEvent(new KeyboardEvent("keydown", {key: "a"}));
            expect(host.getAttribute("data-lp-fullscreen")).toBe("css");
        });
    });

    describe("dispose et nettoyage", () => {
        it("dispose retire le bouton, l'attribut et se désabonne", () => {
            canFullscreen.mockReturnValue(false);
            const {host, behavior, fire, button} = setup();
            fire();
            button().click(); // mode CSS actif
            behavior.dispose();
            expect(button()).toBeNull();
            expect(host.hasAttribute("data-lp-fullscreen")).toBe(false);

            // plus aucun écouteur : ces événements ne doivent rien faire
            fullscreenElement.mockReturnValue(host);
            document.dispatchEvent(new Event("fullscreenchange"));
            expect(host.hasAttribute("data-lp-fullscreen")).toBe(false);
        });

        it("dispose se désabonne du hook de navigation", () => {
            const {behavior, fire, button} = setup();
            fire();
            behavior.dispose();
            fire(); // le hook est retiré (fire n'a plus de cible)
            expect(button()).toBeNull();
        });

        it("quitter l'hôte en fullscreen natif appelle leaveFullscreen au retrait", () => {
            const {host, fire, region} = setup();
            fire();
            fullscreenElement.mockReturnValue(host);
            document.dispatchEvent(new Event("fullscreenchange"));
            region.fullscreenMode = "off";
            fire();
            expect(leaveFullscreen).toHaveBeenCalledTimes(1);
            expect(host.hasAttribute("data-lp-fullscreen")).toBe(false);
        });
    });
})



/* ------------------------------------------------------------------ */
/* LoopBehavior                                                 */
/* ------------------------------------------------------------------ */

describe('LoopBehavior',()=>{

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("state", () => {
        it("is off by default", () => {
            expect(new LoopBehavior().enabled).toBe(false);
        });

        it("can start on", () => {
            expect(new LoopBehavior({enabled: true}).enabled).toBe(true);
        });

        it("coerces the option to a boolean", () => {
            expect(new LoopBehavior({enabled: 1}).enabled).toBe(true);
            expect(new LoopBehavior({enabled: ""}).enabled).toBe(false);
        });

        it("set() returns the new state", () => {
            const loop = new LoopBehavior();

            expect(loop.set(true)).toBe(true);
            expect(loop.set(false)).toBe(false);
        });

        it("enable(), disable() and toggle() change the state", () => {
            const loop = new LoopBehavior();

            expect(loop.enable()).toBe(true);
            expect(loop.disable()).toBe(false);
            expect(loop.toggle()).toBe(true);
            expect(loop.toggle()).toBe(false);
        });
    });

    describe("change event", () => {
        it("notifies { enabled } when the state changes", () => {
            const loop = new LoopBehavior();
            const seen = [];
            loop.on("change", (e) => seen.push(e.enabled));

            loop.enable();
            loop.disable();

            expect(seen).toEqual([true, false]);
        });

        it("does not notify when the state is already the asked one", () => {
            const loop = new LoopBehavior({enabled: true});
            const handler = vi.fn();
            loop.on("change", handler);

            loop.set(true);
            loop.enable();

            expect(handler).not.toHaveBeenCalled();
        });

        it("on() returns a function that unsubscribes", () => {
            const loop = new LoopBehavior();
            const handler = vi.fn();
            const off = loop.on("change", handler);

            off();
            loop.enable();

            expect(handler).not.toHaveBeenCalled();
        });
    });

    describe("a single video", () => {
        it("restarts at 0:00 and plays when it ends", () => {
            const {region} = setup();

            region.say("ended");

            expect(region.seekTo).toHaveBeenCalledTimes(1);
            expect(region.seekTo).toHaveBeenCalledWith(0, {play: true});
            expect(region.selectItem).not.toHaveBeenCalled();
        });

        it("does nothing while disabled", () => {
            const {region} = setup({enabled: false});

            region.say("ended");

            expect(region.seekTo).not.toHaveBeenCalled();
        });

        it("follows the switch at any time", () => {
            const {loop, region} = setup({enabled: false});

            loop.enable();
            region.say("ended");
            expect(region.seekTo).toHaveBeenCalledTimes(1);

            loop.disable();
            vi.advanceTimersByTime(5000);
            region.say("ended");
            expect(region.seekTo).toHaveBeenCalledTimes(1);
        });

        it("ignores the other states", () => {
            const {region} = setup();

            region.say("playing");
            region.say("paused");

            expect(region.seekTo).not.toHaveBeenCalled();
        });

        it("does nothing when the region shows nothing", () => {
            const {region} = setup({region: makeRegion({current: null})});

            region.say("ended");

            expect(region.seekTo).not.toHaveBeenCalled();
            expect(region.selectItem).not.toHaveBeenCalled();
        });
    });

    describe("a list / playlist", () => {
        it("lets the player go on while there is a next item", () => {
            const {region} = setup({region: makeRegion({current: {isPlaylist: true}, canGoNextItem: true})});

            region.say("ended");

            expect(region.selectItem).not.toHaveBeenCalled();
            expect(region.seekTo).not.toHaveBeenCalled();
        });

        it("starts again at the first item when the last one ends", () => {
            const {region} = setup({region: makeRegion({current: {isPlaylist: true}, canGoNextItem: false})});

            region.say("ended");

            expect(region.selectItem).toHaveBeenCalledTimes(1);
            expect(region.selectItem).toHaveBeenCalledWith(0, {autoplay: true});
            expect(region.seekTo).not.toHaveBeenCalled();
        });

        it("reads canGoNextItem when the video ends, not when it is attached", () => {
            const region = makeRegion({current: {isPlaylist: true}, canGoNextItem: true});
            setup({region});

            region.say("ended");
            expect(region.selectItem).not.toHaveBeenCalled();

            region.canGoNextItem = false;
            vi.advanceTimersByTime(1000);
            region.say("ended");
            expect(region.selectItem).toHaveBeenCalledTimes(1);
        });
    });

    describe("protection against a broken video", () => {
        it("restarts only once for two endings closer than 1 second", () => {
            const {region} = setup();

            region.say("ended");
            vi.advanceTimersByTime(999);
            region.say("ended");

            expect(region.seekTo).toHaveBeenCalledTimes(1);
        });

        it("restarts again once the gap has passed", () => {
            const {region} = setup();

            region.say("ended");
            vi.advanceTimersByTime(1000);
            region.say("ended");

            expect(region.seekTo).toHaveBeenCalledTimes(2);
        });

        it("an ending ignored because disabled does not start the gap", () => {
            const {loop, region} = setup({enabled: false});

            region.say("ended");
            loop.enable();
            region.say("ended");

            expect(region.seekTo).toHaveBeenCalledTimes(1);
        });
    });

    describe("attach() / dispose()", () => {
        it("listens to the state event of the region", () => {
            const {region} = setup();

            expect(region.on).toHaveBeenCalledWith("state", expect.any(Function));
        });

        it("dispose() stops listening to the region", () => {
            const {loop, region} = setup();

            loop.dispose();
            region.say("ended");

            expect(region.seekTo).not.toHaveBeenCalled();
        });

        it("dispose() removes the change subscribers", () => {
            const {loop} = setup({enabled: false});
            const handler = vi.fn();
            loop.on("change", handler);

            loop.dispose();
            loop.enable();

            expect(handler).not.toHaveBeenCalled();
        });

        it("dispose() twice does not throw", () => {
            const {loop} = setup();

            loop.dispose();

            expect(() => loop.dispose()).not.toThrow();
        });
    });
});

/* ------------------------------------------------------------------ */
/* PlayButtonBehavior                                                */
/* ------------------------------------------------------------------ */

describe('PlayButtonBehavior',()=>{

    function setup({region = makeRegionP(), buttons = makeButton(), options} = {}) {
        const behavior = new PlayButtonBehavior(buttons, options);
        behavior.attach(region);
        return {behavior, region, buttons};
    }

    beforeEach(() => {
        document.body.innerHTML = "";
    });

    /* ------------------------------------------------------------------ */
    /* Constructor                                                         */
    /* ------------------------------------------------------------------ */

    describe("constructor", () => {
        it("accepts a single element", () => {
            const button = makeButton();

            setup({buttons: button});
            button.click();

            expect(button.dataset.state).toBe("idle");
        });

        it("accepts an array of elements", () => {
            const a = makeButton();
            const b = makeButton();

            setup({buttons: [a, b]});

            expect(a.dataset.state).toBe("idle");
            expect(b.dataset.state).toBe("idle");
        });

        it("accepts a NodeList", () => {
            const a = makeButton();
            const b = makeButton();

            setup({buttons: document.querySelectorAll("button")});

            expect(a.dataset.state).toBe("idle");
            expect(b.dataset.state).toBe("idle");
        });

        it.each([null, undefined])("accepts %s: there is simply no button", (value) => {
            const region = makeRegionP();

            expect(() => setup({region, buttons: value})).not.toThrow();
            expect(() => region.say("playing")).not.toThrow();
        });

        it("accepts an empty collection", () => {
            expect(() => setup({buttons: []})).not.toThrow();
        });
    });

    /* ------------------------------------------------------------------ */
    /* Click                                                               */
    /* ------------------------------------------------------------------ */

    describe("click", () => {
        it("asks the region to toggle, once per click", () => {
            const {region, buttons} = setup();

            buttons.click();
            expect(region.togglePlay).toHaveBeenCalledTimes(1);

            buttons.click();
            expect(region.togglePlay).toHaveBeenCalledTimes(2);
        });

        it("every button of the list toggles the region", () => {
            const a = makeButton();
            const b = makeButton();
            const {region} = setup({buttons: [a, b]});

            a.click();
            b.click();

            expect(region.togglePlay).toHaveBeenCalledTimes(2);
        });

        it("does not change the state by itself: the region does, and tells it", () => {
            const {buttons} = setup();

            buttons.click();

            expect(buttons.dataset.state).toBe("idle");
        });

        it("a disabled button (no view) does not toggle", () => {
            const {region, buttons} = setup({region: makeRegionP({view: null})});

            buttons.click();

            expect(region.togglePlay).not.toHaveBeenCalled();
        });
    });

    /* ------------------------------------------------------------------ */
    /* State of the buttons                                                */
    /* ------------------------------------------------------------------ */

    describe("initial state", () => {
        it("is idle, labelled Play, not playing, when nothing was played yet", () => {
            const {buttons} = setup();

            expect(buttons.dataset.state).toBe("idle");
            expect(buttons.getAttribute("aria-label")).toBe("Play");
            expect(buttons.title).toBe("Play");
            expect(buttons.classList.contains("is-playing")).toBe(false);
            expect(buttons.disabled).toBe(false);
        });

        it("reflects a player that is already playing when the behavior is attached", () => {
            const {buttons} = setup({region: makeRegionP({playerState: "playing"})});

            expect(buttons.dataset.state).toBe("playing");
            expect(buttons.getAttribute("aria-label")).toBe("Pause");
            expect(buttons.classList.contains("is-playing")).toBe(true);
        });

        it("is disabled while the region has no view", () => {
            const {buttons} = setup({region: makeRegionP({view: null})});

            expect(buttons.disabled).toBe(true);
        });
    });

    describe("following the player", () => {
        it("playing: data-state, class, label and title", () => {
            const {region, buttons} = setup();

            region.say("playing");

            expect(buttons.dataset.state).toBe("playing");
            expect(buttons.classList.contains("is-playing")).toBe(true);
            expect(buttons.getAttribute("aria-label")).toBe("Pause");
            expect(buttons.title).toBe("Pause");
        });

        it.each(["paused", "ended"])("%s: back to the Play label, class removed", (state) => {
            const {region, buttons} = setup();
            region.say("playing");

            region.say(state);

            expect(buttons.dataset.state).toBe(state);
            expect(buttons.classList.contains("is-playing")).toBe(false);
            expect(buttons.getAttribute("aria-label")).toBe("Play");
            expect(buttons.title).toBe("Play");
        });

        it("follows a whole sequence", () => {
            const {region, buttons} = setup();
            const seen = [];

            for (const state of ["playing", "paused", "playing", "ended"]) {
                region.say(state);
                seen.push(buttons.dataset.state);
            }

            expect(seen).toEqual(["playing", "paused", "playing", "ended"]);
        });

        it("every button gets the same state", () => {
            const a = makeButton();
            const b = makeButton();
            const {region} = setup({buttons: [a, b]});

            region.say("playing");

            for (const button of [a, b]) {
                expect(button.dataset.state).toBe("playing");
                expect(button.classList.contains("is-playing")).toBe(true);
                expect(button.getAttribute("aria-label")).toBe("Pause");
            }
        });

        it("works on any element, not only <button>", () => {
            const div = makeButton("div");
            const {region} = setup({buttons: div});

            region.say("playing");

            expect(div.dataset.state).toBe("playing");
        });
    });

    describe("following the navigation", () => {
        it("goes back to idle when the view changes and the state is reset", () => {
            const {region, buttons} = setup();
            region.say("playing");

            region.navigate({view: {}, playerState: null});

            expect(buttons.dataset.state).toBe("idle");
            expect(buttons.getAttribute("aria-label")).toBe("Play");
            expect(buttons.classList.contains("is-playing")).toBe(false);
        });

        it("becomes disabled when the view goes away (detach)", () => {
            const {region, buttons} = setup();
            region.say("playing");

            region.navigate({view: null, playerState: null});

            expect(buttons.disabled).toBe(true);
            expect(buttons.dataset.state).toBe("idle");
        });

        it("becomes enabled again when a view arrives", () => {
            const {region, buttons} = setup({region: makeRegionP({view: null})});
            expect(buttons.disabled).toBe(true);

            region.navigate({view: {}});

            expect(buttons.disabled).toBe(false);
        });

        it("hooks into the navigation with `immediate`, so a region that already has a view is drawn at once", () => {
            const {region} = setup();

            expect(region.afterNavigate).toHaveBeenCalledWith(expect.any(Function), {immediate: true});
        });

        it("listens to the state event of the region", () => {
            const {region} = setup();

            expect(region.on).toHaveBeenCalledWith("state", expect.any(Function));
        });
    });

    /* ------------------------------------------------------------------ */
    /* Options                                                             */
    /* ------------------------------------------------------------------ */

    describe("labels", () => {
        it("uses the labels it is given", () => {
            const {region, buttons} = setup({options: {labels: {play: "Lire", pause: "Mettre en pause"}}});

            expect(buttons.getAttribute("aria-label")).toBe("Lire");

            region.say("playing");

            expect(buttons.getAttribute("aria-label")).toBe("Mettre en pause");
            expect(buttons.title).toBe("Mettre en pause");
        });

        it("keeps the default for the label it is not given", () => {
            const {region, buttons} = setup({options: {labels: {play: "Lire"}}});

            expect(buttons.getAttribute("aria-label")).toBe("Lire");

            region.say("playing");

            expect(buttons.getAttribute("aria-label")).toBe("Pause");
        });
    });

    describe("playingClass", () => {
        it("uses the class it is given instead of is-playing", () => {
            const {region, buttons} = setup({options: {playingClass: "on"}});

            region.say("playing");

            expect(buttons.classList.contains("on")).toBe(true);
            expect(buttons.classList.contains("is-playing")).toBe(false);

            region.say("paused");

            expect(buttons.classList.contains("on")).toBe(false);
        });

        it("an empty class disables it: data-state still follows", () => {
            const {region, buttons} = setup({options: {playingClass: ""}});

            region.say("playing");

            expect(buttons.className).toBe("");
            expect(buttons.dataset.state).toBe("playing");
        });

        it("does not touch the other classes of the button", () => {
            const button = makeButton();
            button.className = "btn big";
            const {region} = setup({buttons: button});

            region.say("playing");
            region.say("paused");

            expect(button.className).toBe("btn big");
        });
    });

    /* ------------------------------------------------------------------ */
    /* dispose                                                             */
    /* ------------------------------------------------------------------ */

    describe("dispose()", () => {
        it("stops toggling the region on click", () => {
            const {behavior, region, buttons} = setup();

            behavior.dispose();
            buttons.click();

            expect(region.togglePlay).not.toHaveBeenCalled();
        });

        it("stops following the state of the player", () => {
            const {behavior, region, buttons} = setup();
            behavior.dispose();

            region.say("playing");

            expect(buttons.hasAttribute("data-state")).toBe(false);
        });

        it("stops following the navigation", () => {
            const {behavior, region} = setup();

            behavior.dispose();

            expect(region.hookCount()).toBe(0);
        });

        it("cleans the buttons: state, label, class, disabled", () => {
            const {behavior, region, buttons} = setup();
            region.say("playing");

            behavior.dispose();

            expect(buttons.hasAttribute("data-state")).toBe(false);
            expect(buttons.hasAttribute("aria-label")).toBe(false);
            expect(buttons.classList.contains("is-playing")).toBe(false);
            expect(buttons.disabled).toBe(false);
        });

        it("gives back a button that was disabled for lack of a view", () => {
            const {behavior, buttons} = setup({region: makeRegionP({view: null})});
            expect(buttons.disabled).toBe(true);

            behavior.dispose();

            expect(buttons.disabled).toBe(false);
        });

        it("removes a custom playing class", () => {
            const {behavior, region, buttons} = setup({options: {playingClass: "on"}});
            region.say("playing");

            behavior.dispose();

            expect(buttons.classList.contains("on")).toBe(false);
        });

        it("cleans every button of the list", () => {
            const a = makeButton();
            const b = makeButton();
            const {behavior, region} = setup({buttons: [a, b]});
            region.say("playing");

            behavior.dispose();

            for (const button of [a, b]) {
                expect(button.hasAttribute("data-state")).toBe(false);
                expect(button.classList.contains("is-playing")).toBe(false);
            }
        });

        it("twice does not throw", () => {
            const {behavior} = setup();

            behavior.dispose();

            expect(() => behavior.dispose()).not.toThrow();
        });

        it("before attach() does not throw", () => {
            const behavior = new PlayButtonBehavior(makeButton());

            expect(() => behavior.dispose()).not.toThrow();
        });
    });
});