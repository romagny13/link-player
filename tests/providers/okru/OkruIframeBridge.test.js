// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest";
import {OkruBridgeEvent, OkruIframeBridge, OkruProtocol} from "../../../src/providers/okru/OkruIframeBridge.js";

const SRC = "https://ok.ru/videoembed/123";

afterEach(() => vi.restoreAllMocks());

/**
 * A bridge on a fake window (an EventTarget), on an iframe whose contentWindow is a spy.
 * `receive(data, source)` plays a message of the player; `load()` plays the load event of the iframe.
 */
function setup({src = SRC, ...options} = {}) {
    const iframe = document.createElement("iframe");
    if (src) iframe.setAttribute("src", src);
    const post = vi.fn();
    const contentWindow = {postMessage: post};
    Object.defineProperty(iframe, "contentWindow", {value: contentWindow, configurable: true});

    const win = new EventTarget();
    const bridge = new OkruIframeBridge(iframe, {window: win, ...options});
    const events = [];
    bridge.subscribe((event) => events.push(event));
    bridge.connect();

    return {
        iframe, bridge, post, events, contentWindow,
        receive: (data, source = contentWindow) => win.dispatchEvent(Object.assign(new Event("message"), {source, data})),
        load: () => iframe.dispatchEvent(new Event("load")),
        types: () => events.map((e) => e.type)
    };
}

/* ------------------------------------------------------------------ */
/* constructor                                                         */
/* ------------------------------------------------------------------ */

describe("constructor", () => {
    it("uses the embed protocol by default", () => {
        expect(setup().bridge.protocol).toBe(OkruProtocol.Embed);
    });

    it("accepts the relay protocol", () => {
        expect(setup({protocol: OkruProtocol.Relay}).bridge.protocol).toBe(OkruProtocol.Relay);
    });

    it("rejects an unknown protocol", () => {
        expect(() => new OkruIframeBridge(document.createElement("iframe"), {protocol: "x"})).toThrow(TypeError);
    });
});

/* ------------------------------------------------------------------ */
/* subscribers                                                         */
/* ------------------------------------------------------------------ */

describe("subscribe", () => {
    it("gives typed events to a subscriber without filter, but not the raw messages", () => {
        const {receive, types} = setup();

        receive({event: "started"});

        expect(types()).toEqual(["ready", "videoPlay"]);
    });

    it("gives the raw messages to a subscriber that asks for them", () => {
        const {bridge, receive} = setup();
        const raw = [];
        bridge.subscribe((e) => raw.push(e), {types: [OkruBridgeEvent.Message]});

        receive({event: "custom", a: 1});

        expect(raw).toEqual([{type: "message", name: "custom", info: {event: "custom", a: 1}}]);
    });

    it("replaces the filter when the same function subscribes again", () => {
        const {bridge, receive} = setup();
        const fn = vi.fn();
        bridge.subscribe(fn, {types: [OkruBridgeEvent.VideoPlay]});
        bridge.subscribe(fn, {types: [OkruBridgeEvent.VideoPause]});

        receive({event: "started"});
        receive({event: "paused"});

        expect(fn).toHaveBeenCalledTimes(1);
        expect(fn.mock.calls[0][0].type).toBe("videoPause");
    });

    it("returns a function that unsubscribes", () => {
        const {bridge, receive} = setup();
        const fn = vi.fn();
        const off = bridge.subscribe(fn);

        off();
        receive({event: "started"});

        expect(fn).not.toHaveBeenCalled();
    });

    it("a failing subscriber does not stop the others", () => {
        const {bridge, receive} = setup();
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const ok = vi.fn();
        bridge.subscribe(() => {
            throw new Error("boom");
        });
        bridge.subscribe(ok);

        receive({event: "started"});

        expect(ok).toHaveBeenCalled();
        expect(error).toHaveBeenCalled();
    });
});

/* ------------------------------------------------------------------ */
/* messages of the player                                              */
/* ------------------------------------------------------------------ */

describe("messages of the player", () => {
    it("ignores a message that does not come from the iframe", () => {
        const {receive, events} = setup();

        receive({event: "started"}, {});

        expect(events).toEqual([]);
    });

    it.each([["not json"], [null], [{}], ['{"x":1}']])("ignores data that is not a player message (%j)", (data) => {
        const {receive, events} = setup();

        receive(data);

        expect(events).toEqual([]);
    });

    it("reads a JSON string as well as an object", () => {
        const {receive, types} = setup();

        receive(JSON.stringify({event: "paused"}));

        expect(types()).toEqual(["ready", "videoPause"]);
    });

    it.each([
        ["started", "videoPlay"],
        ["resumed", "videoPlay"],
        ["paused", "videoPause"],
        ["ended", "videoEnded"]
    ])("%s gives %s", (name, type) => {
        const {receive, events} = setup();

        receive({event: name});

        expect(events.at(-1)).toEqual({type});
    });

    it("timeupdate gives timeUpdate with the clock", () => {
        const {receive, events} = setup();

        receive({event: "timeupdate", time: 12, duration: 100});

        expect(events.at(-1)).toEqual({type: "timeUpdate", time: 12, duration: 100});
    });

    it("error gives error with its message", () => {
        const {receive, events} = setup();

        receive({event: "error", message: "boom"});

        expect(events.at(-1)).toEqual({type: "error", message: "boom"});
    });

    it("any first message makes the bridge ready, once", () => {
        const {receive, types} = setup();

        receive({event: "inited"});
        receive({event: "started"});

        expect(types().filter((t) => t === "ready")).toHaveLength(1);
    });
});

/* ------------------------------------------------------------------ */
/* sound                                                               */
/* ------------------------------------------------------------------ */

describe("sound", () => {
    it("the first volumechange notifies the volume, then the mute state", () => {
        const {receive, events} = setup();

        receive({event: "volumechange", volume: 0.98, muted: false});

        expect(events.slice(1)).toEqual([
            {type: "volumeChange", volume: 0.98, muted: false},
            {type: "muteChange", volume: 0.98, muted: false}
        ]);
    });

    it("notifies a value only when it changes", () => {
        const {receive, types} = setup();

        receive({event: "volumechange", volume: 0.5, muted: false});
        receive({event: "volumechange", volume: 0.5, muted: false});
        receive({event: "volumechange", volume: 0.7, muted: false});

        expect(types().filter((t) => t === "volumeChange")).toHaveLength(2);
        expect(types().filter((t) => t === "muteChange")).toHaveLength(1);
    });

    it("a mute followed by volumechange { muted: true } gives a single muteChange", () => {
        const {receive, events} = setup();

        receive({event: "mute"});
        receive({event: "volumechange", muted: true});

        const changes = events.filter((e) => e.type === "muteChange");
        expect(changes).toEqual([{type: "muteChange", muted: true, volume: null}]);
    });

    it("unmute notifies muted = false", () => {
        const {receive, events} = setup();

        receive({event: "mute"});
        receive({event: "unmute"});

        expect(events.at(-1)).toEqual({type: "muteChange", muted: false, volume: null});
    });
});

/* ------------------------------------------------------------------ */
/* resetState and load                                                 */
/* ------------------------------------------------------------------ */

describe("resetState / load", () => {
    it("ignores the messages between resetState() and the load of the new document", () => {
        const {bridge, receive, load, events, types} = setup();

        bridge.resetState();
        receive({event: "started"});
        expect(events).toEqual([]);

        load();
        receive({event: "started"});
        expect(types()).toEqual(["ready", "videoPlay"]);
    });

    it("forgets the known sound, so the new document notifies it again", () => {
        const {bridge, receive, load, types} = setup();
        receive({event: "volumechange", volume: 0.5, muted: false});

        bridge.resetState();
        load();
        receive({event: "volumechange", volume: 0.5, muted: false});

        expect(types().filter((t) => t === "volumeChange")).toHaveLength(2);
    });

    it("drops the queued commands", () => {
        const {bridge, load, post} = setup();
        bridge.command("play");

        bridge.resetState();
        load();

        expect(post).not.toHaveBeenCalled();
    });
});

/* ------------------------------------------------------------------ */
/* commands: the OK.ru embed (objects, e.data.action)                  */
/* ------------------------------------------------------------------ */

describe("commands, embed protocol", () => {
    it.each([
        ["play", undefined, {action: "play"}],
        ["pause", undefined, {action: "pause"}],
        ["stop", undefined, {action: "stop"}],
        ["mute", undefined, {action: "mute"}],
        ["unmute", undefined, {action: "unmute"}],
        ["volume", 0.5, {action: "volume", value: 0.5}],
        ["seek", 90, {action: "seek", time: 90}]
    ])("%s is sent as an object %j", (func, arg, expected) => {
        const {bridge, post} = setup({loaded: true});

        bridge.command(func, arg);

        expect(post).toHaveBeenCalledTimes(1);
        const [payload, origin] = post.mock.calls[0];
        expect(payload).toEqual(expected);
        expect(typeof payload).toBe("object");           // a JSON string would give e.data.action === undefined
        expect(origin).toBe("https://ok.ru");
    });

    it("sends at once when the iframe is declared loaded", () => {
        const {bridge, post} = setup({loaded: true});

        bridge.command("play");

        expect(post).toHaveBeenCalledTimes(1);
    });

    it("keeps a command until the iframe is loaded or the player talks", () => {
        const {bridge, post} = setup();

        bridge.command("mute");

        expect(post).not.toHaveBeenCalled();
    });

    // Depends on the flush at load (embed protocol). Replace it with the test below if that flush is removed.
    it("sends the queued commands at the load of the iframe", () => {
        const {bridge, load, post} = setup();
        bridge.command("mute");
        bridge.command("volume", 0.3);

        load();

        expect(post.mock.calls.map((c) => c[0])).toEqual([{action: "mute"}, {action: "volume", value: 0.3}]);
    });

    it("sends the queued commands, in order, when the player talks", () => {
        const {bridge, receive, post} = setup();
        bridge.command("mute");
        bridge.command("play");

        receive({event: "inited"});

        expect(post.mock.calls.map((c) => c[0])).toEqual([{action: "mute"}, {action: "play"}]);
    });

    it("sends the commands that come after ready at once", () => {
        const {bridge, receive, post} = setup();
        receive({event: "inited"});

        bridge.command("pause");

        expect(post).toHaveBeenCalledWith({action: "pause"}, "https://ok.ru");
    });
});

/* ------------------------------------------------------------------ */
/* commands: our relay ({method, args} as a JSON string)               */
/* ------------------------------------------------------------------ */

describe("commands, relay protocol", () => {
    it("sends {method, args} as a JSON string, only once the relay talked", () => {
        const {bridge, receive, post} = setup({protocol: OkruProtocol.Relay, loaded: true});

        bridge.command("seek", 15);
        expect(post).not.toHaveBeenCalled();

        receive({event: "inited"});
        expect(post).toHaveBeenCalledWith(JSON.stringify({method: "seek", args: 15}), "https://ok.ru");
    });

    it("keeps the ready state on a load of the same src, forgets it when the src changed", () => {
        const {bridge, iframe, receive, load, post} = setup({protocol: OkruProtocol.Relay});
        receive({event: "inited"});

        load();
        bridge.command("play");
        expect(post).toHaveBeenCalledTimes(1);               // same src: still ready

        iframe.setAttribute("src", "https://ok.ru/videoembed/999");
        load();
        bridge.command("pause");
        expect(post).toHaveBeenCalledTimes(1);               // new document: queued

        receive({event: "inited"});
        expect(post).toHaveBeenCalledTimes(2);
        expect(post.mock.calls[1][0]).toBe(JSON.stringify({method: "pause", args: null}));
    });
});

/* ------------------------------------------------------------------ */
/* send()                                                              */
/* ------------------------------------------------------------------ */

describe("send", () => {
    it("posts a string untouched, in both protocols", () => {
        for (const protocol of [OkruProtocol.Embed, OkruProtocol.Relay]) {
            const {bridge, post} = setup({protocol});

            bridge.send("raw");

            expect(post).toHaveBeenCalledWith("raw", "https://ok.ru");
        }
    });

    it("posts an object as it is on the embed, stringified on the relay", () => {
        const embed = setup();
        const relay = setup({protocol: OkruProtocol.Relay});

        embed.bridge.send({action: "play"});
        relay.bridge.send({method: "play", args: null});

        expect(embed.post.mock.calls[0][0]).toEqual({action: "play"});
        expect(relay.post.mock.calls[0][0]).toBe(JSON.stringify({method: "play", args: null}));
    });

    it("targets any origin when the iframe has no valid src", () => {
        const {bridge, post} = setup({src: "", loaded: true});

        bridge.command("play");

        expect(post).toHaveBeenCalledWith({action: "play"}, "*");
    });

    it("does not throw when the iframe has no window", () => {
        const {bridge, iframe} = setup({loaded: true});
        Object.defineProperty(iframe, "contentWindow", {value: null, configurable: true});

        expect(() => bridge.command("play")).not.toThrow();
    });
});

/* ------------------------------------------------------------------ */
/* connect / disconnect                                                */
/* ------------------------------------------------------------------ */

describe("connect / disconnect", () => {
    it("connect() is idempotent: a message is handled once", () => {
        const {bridge, receive, types} = setup();

        bridge.connect();
        receive({event: "started"});

        expect(types()).toEqual(["ready", "videoPlay"]);
    });

    it("disconnect() stops listening and clears the subscribers", () => {
        const {bridge, receive, events} = setup();

        bridge.disconnect();
        receive({event: "started"});

        expect(events).toEqual([]);
    });

    it("disconnect() on a bridge that is not connected does nothing", () => {
        const bridge = new OkruIframeBridge(document.createElement("iframe"), {window: new EventTarget()});

        expect(() => bridge.disconnect()).not.toThrow();
    });
});