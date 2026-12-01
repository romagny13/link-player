import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TikTokIframeBridge, TikTokBridgeEvent } from "../../../src/providers/tiktok/TikTokIframeBridge.js";

const SRC = "https://www.tiktok.com/player/v1/7713199994311806241";
const NS = "x-tiktok-player";

function setup(src = SRC) {
	const iframe = new EventTarget();
	iframe.src = src;
	iframe.contentWindow = { postMessage: vi.fn() };
	const win = new EventTarget();
	const bridge = new TikTokIframeBridge(iframe, { window: win });

	const player = (type, value, source = iframe.contentWindow) => {
		const e = new Event("message");
		e.data = { [NS]: true, type, value };
		e.source = source;
		win.dispatchEvent(e);
	};
	const raw = (data, source = iframe.contentWindow) => {
		const e = new Event("message");
		e.data = data;
		e.source = source;
		win.dispatchEvent(e);
	};
	const load = () => iframe.dispatchEvent(new Event("load"));
	const events = [];
	return { iframe, win, bridge, player, raw, load, events, sent: iframe.contentWindow.postMessage };
}

const collect = (bridge, events, opts) => bridge.subscribe((e) => events.push(e), opts);
const types = (events) => events.map((e) => e.type);

let t;
beforeEach(() => {
	t = setup();
});
afterEach(() => vi.restoreAllMocks());

describe("commands and readiness", () => {
	it("queues commands until the player says it is ready", () => {
		t.bridge.connect();
		t.bridge.command("play");
		t.bridge.command("seekTo", 12);
		expect(t.sent).not.toHaveBeenCalled();

		t.player("onPlayerReady");
		expect(t.sent).toHaveBeenCalledTimes(2);
		expect(t.sent).toHaveBeenNthCalledWith(1, { [NS]: true, type: "play", value: undefined }, "https://www.tiktok.com");
		expect(t.sent).toHaveBeenNthCalledWith(2, { [NS]: true, type: "seekTo", value: 12 }, "https://www.tiktok.com");
	});

	it("sends at once when already ready", () => {
		t.bridge.connect();
		t.player("onPlayerReady");
		t.bridge.command("pause");
		expect(t.sent).toHaveBeenCalledWith({ [NS]: true, type: "pause", value: undefined }, "https://www.tiktok.com");
	});

	it("any namespaced message makes it ready, not only onPlayerReady", () => {
		t.bridge.connect();
		t.bridge.command("mute");
		t.player("onStateChange", 1);
		expect(t.sent).toHaveBeenCalledTimes(1);
	});

	it("emits ready once", () => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.player("onPlayerReady");
		t.player("onPlayerReady");
		expect(types(t.events).filter((x) => x === TikTokBridgeEvent.Ready)).toHaveLength(1);
	});

	it("flushes the queue before emitting ready", () => {
		t.bridge.connect();
		t.bridge.command("play");
		t.bridge.subscribe((e) => {
			if (e.type === TikTokBridgeEvent.Ready) expect(t.sent).toHaveBeenCalledTimes(1);
		});
		t.player("onPlayerReady");
	});

	it("targets the origin of the iframe src, with TikTok as the fallback", () => {
		t.bridge.connect();
		t.player("onPlayerReady");
		t.iframe.src = "https://example.test/x";
		t.bridge.command("play");
		expect(t.sent).toHaveBeenLastCalledWith(expect.anything(), "https://example.test");

		const empty = setup("");
		empty.bridge.connect();
		empty.player("onPlayerReady");
		empty.bridge.command("play");
		expect(empty.sent).toHaveBeenLastCalledWith(expect.anything(), "https://www.tiktok.com");
	});
});

describe("incoming messages: filtering", () => {
	it("ignores messages from another window", () => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.player("onStateChange", 1, {});
		expect(t.events).toEqual([]);
	});

	it("ignores messages without the namespace", () => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.raw({ type: "onStateChange", value: 1 });
		t.raw({ [NS]: false, type: "onStateChange", value: 1 });
		t.raw({ [NS]: true });
		t.raw(null);
		t.raw("not json");
		expect(t.events).toEqual([]);
	});

	it("accepts a JSON string payload", () => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.raw(JSON.stringify({ [NS]: true, type: "onStateChange", value: 2 }));
		expect(types(t.events)).toContain(TikTokBridgeEvent.VideoPause);
	});

	it("ignores everything before connect() and after disconnect()", () => {
		collect(t.bridge, t.events);
		t.player("onStateChange", 1);
		t.bridge.connect();
		t.bridge.disconnect();
		t.player("onStateChange", 1);
		expect(t.events).toEqual([]);
	});

	it("connect() twice listens once", () => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.bridge.connect();
		t.player("onPlayerReady");
		expect(types(t.events)).toEqual([TikTokBridgeEvent.Ready]);
	});
});

describe("incoming messages: events", () => {
	beforeEach(() => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.player("onPlayerReady");
		t.events.length = 0;
	});

	it.each([
		[1, TikTokBridgeEvent.VideoPlay],
		[2, TikTokBridgeEvent.VideoPause],
		[3, TikTokBridgeEvent.VideoBuffering],
		[0, TikTokBridgeEvent.VideoEnded]
	])("state %i emits stateChange then %s", (state, specific) => {
		t.player("onStateChange", state);
		expect(types(t.events)).toEqual([TikTokBridgeEvent.StateChange, specific]);
		expect(t.events[0].state).toBe(state);
	});

	it("an unstarted state (-1) only emits stateChange", () => {
		t.player("onStateChange", -1);
		expect(types(t.events)).toEqual([TikTokBridgeEvent.StateChange]);
	});

	it("does not repeat the same state", () => {
		t.player("onStateChange", 1);
		t.player("onStateChange", 1);
		expect(types(t.events).filter((x) => x === TikTokBridgeEvent.VideoPlay)).toHaveLength(1);
	});

	it("emits timeUpdate with time and duration", () => {
		t.player("onCurrentTime", { currentTime: 3.5, duration: 20 });
		expect(t.events).toEqual([{ type: TikTokBridgeEvent.TimeUpdate, time: 3.5, duration: 20 }]);
	});

	it("emits timeUpdate even when the value is malformed", () => {
		t.player("onCurrentTime", undefined);
		expect(t.events[0]).toMatchObject({ type: TikTokBridgeEvent.TimeUpdate, time: undefined });
	});

	it.each([
		[50, 0.5],
		[100, 1],
		[0.5, 0.5],
		[1, 1],
		[0, 0]
	])("normalises volume %s to %s", (value, expected) => {
		t.player("onVolumeChange", value);
		expect(t.events).toEqual([{ type: TikTokBridgeEvent.VolumeChange, volume: expected, muted: null }]);
	});

	it("ignores a non numeric volume", () => {
		t.player("onVolumeChange", "loud");
		t.player("onVolumeChange", undefined);
		expect(t.events).toEqual([]);
	});

	it("does not repeat the same volume", () => {
		t.player("onVolumeChange", 50);
		t.player("onVolumeChange", 0.5);
		expect(t.events).toHaveLength(1);
	});

	it("emits muteChange only on change, with the last known volume", () => {
		t.player("onVolumeChange", 80);
		t.events.length = 0;
		t.player("onMute", true);
		t.player("onMute", true);
		t.player("onMute", false);
		expect(t.events).toEqual([
			{ type: TikTokBridgeEvent.MuteChange, volume: 0.8, muted: true },
			{ type: TikTokBridgeEvent.MuteChange, volume: 0.8, muted: false }
		]);
	});

	it("emits error with the message", () => {
		t.player("onError", { message: "boom" });
		t.player("onError", "plain");
		t.player("onError", undefined);
		expect(t.events.map((e) => e.message)).toEqual(["boom", "plain", ""]);
	});
});

describe("subscribe", () => {
	it("filters by types", () => {
		const seen = [];
		t.bridge.subscribe((e) => seen.push(e.type), { types: [TikTokBridgeEvent.VideoPlay] });
		t.bridge.connect();
		t.player("onStateChange", 1);
		expect(seen).toEqual([TikTokBridgeEvent.VideoPlay]);
	});

	it("does not receive `message` unless it asks for it", () => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.player("onStateChange", 1);
		expect(types(t.events)).not.toContain(TikTokBridgeEvent.Message);
	});

	it("receives raw messages when it asks for `message`", () => {
		const seen = [];
		t.bridge.subscribe((e) => seen.push(e), { types: [TikTokBridgeEvent.Message] });
		t.bridge.connect();
		t.player("onCurrentTime", { currentTime: 1, duration: 2 });
		expect(seen).toHaveLength(1);
		expect(seen[0]).toMatchObject({ type: "message", name: "onCurrentTime" });
		expect(seen[0].info[NS]).toBe(true);
	});

	it("an empty types list means every typed event", () => {
		collect(t.bridge, t.events, { types: [] });
		t.bridge.connect();
		t.player("onPlayerReady");
		expect(types(t.events)).toEqual([TikTokBridgeEvent.Ready]);
	});

	it("returns an unsubscribe function", () => {
		const off = collect(t.bridge, t.events);
		t.bridge.connect();
		off();
		t.player("onPlayerReady");
		expect(t.events).toEqual([]);
	});

	it("a failing subscriber does not break the others", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const ok = vi.fn();
		t.bridge.subscribe(() => {
			throw new Error("bad");
		});
		t.bridge.subscribe(ok);
		t.bridge.connect();
		t.player("onPlayerReady");
		expect(ok).toHaveBeenCalledOnce();
		expect(error).toHaveBeenCalled();
	});
});

describe("resetState and iframe load", () => {
	it("resetState makes the bridge wait for the new document, and forgets known values", () => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.player("onStateChange", 1);
		t.bridge.resetState();
		t.events.length = 0;

		t.bridge.command("play");
		expect(t.sent).not.toHaveBeenCalled();

		t.player("onStateChange", 1);
		expect(types(t.events)).toContain(TikTokBridgeEvent.VideoPlay);
		expect(t.sent).toHaveBeenCalledTimes(1);
	});

	it("resetState drops queued commands", () => {
		t.bridge.connect();
		t.bridge.command("play");
		t.bridge.resetState();
		t.player("onPlayerReady");
		expect(t.sent).not.toHaveBeenCalled();
	});

	it("a load of the same src keeps the ready state", () => {
		t.bridge.connect();
		t.player("onPlayerReady");
		t.load();
		t.bridge.command("play");
		expect(t.sent).toHaveBeenCalledTimes(1);
	});

	it("a load of another src makes it wait again", () => {
		t.bridge.connect();
		t.player("onPlayerReady");
		t.iframe.src = "https://www.tiktok.com/player/v1/7713199994311806242";
		t.load();
		t.bridge.command("play");
		expect(t.sent).not.toHaveBeenCalled();
		t.player("onPlayerReady");
		expect(t.sent).toHaveBeenCalledTimes(1);
	});
});

describe("disconnect", () => {
	it("clears the queue and the subscribers", () => {
		collect(t.bridge, t.events);
		t.bridge.connect();
		t.bridge.command("play");
		t.bridge.disconnect();
		t.bridge.connect();
		t.player("onPlayerReady");
		expect(t.sent).not.toHaveBeenCalled();
		expect(t.events).toEqual([]);
	});

	it("can be called twice", () => {
		t.bridge.connect();
		t.bridge.disconnect();
		expect(() => t.bridge.disconnect()).not.toThrow();
	});
});
