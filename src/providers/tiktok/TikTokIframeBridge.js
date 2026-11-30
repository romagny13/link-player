// src/providers/tiktok/TikTokIframeBridge.js

/** Event types sent to subscribers. */
export const TikTokBridgeEvent = Object.freeze({
	Ready: "ready",
	StateChange: "stateChange",
	VideoPlay: "videoPlay",
	VideoPause: "videoPause",
	VideoBuffering: "videoBuffering",
	VideoEnded: "videoEnded",
	TimeUpdate: "timeUpdate",
	VolumeChange: "volumeChange",
	MuteChange: "muteChange",
	Error: "error",
	Message: "message"
});

/** Every message of the TikTok Embed Player (both directions) carries this key set to true. */
const NAMESPACE = "x-tiktok-player";
const DEFAULT_ORIGIN = "https://www.tiktok.com";

/**
 * postMessage bridge to the TikTok Embed Player (https://www.tiktok.com/player/v1/ID).
 *
 * Commands (page -> player):  { "x-tiktok-player": true, type, value }
 *   play · pause · mute · unMute · seekTo (value: seconds)
 *
 * Messages (player -> page), same envelope:
 *   onPlayerReady
 *   onStateChange   value: -1 unstarted | 0 ended | 1 playing | 2 paused | 3 buffering
 *   onCurrentTime   value: { currentTime, duration }
 *   onVolumeChange  value: number (0..100 or 0..1: normalised to 0..1 here)
 *   onMute          value: boolean
 *   onError         value: error info
 *
 * The player has no handshake: it talks first (onPlayerReady). Commands wait in a queue until it has.
 */
export class TikTokIframeBridge {
	#iframe;
	#window;
	#listeners = new Map();
	#connected = false;
	#ready = false;
	#readySrc = null;
	#queue = [];
	#known = {};

	constructor(iframe, { window = globalThis } = {}) {
		this.#iframe = iframe;
		this.#window = window;
	}

	/**
	 * @param {(event: object) => void} onEvent
	 * @param {{types?: Iterable<string>}} [options] Omitted or empty: every typed event except `message`.
	 * @returns {() => void}
	 */
	subscribe(onEvent, { types } = {}) {
		const wanted = types ? new Set(types) : null;
		this.#listeners.set(onEvent, wanted?.size ? wanted : null);
		return () => this.#listeners.delete(onEvent);
	}

	connect() {
		if (this.#connected) return;
		this.#connected = true;
		this.#window.addEventListener("message", this.#onMessage);
		this.#iframe.addEventListener("load", this.#onIframeLoaded);
	}

	disconnect() {
		if (!this.#connected) return;
		this.#connected = false;
		this.#window.removeEventListener("message", this.#onMessage);
		this.#iframe.removeEventListener("load", this.#onIframeLoaded);
		this.#queue.length = 0;
		this.#listeners.clear();
	}

	/** The src is about to change: forget the previous document, wait for the new one to say it is ready. */
	resetState() {
		this.#ready = false;
		this.#readySrc = null;
		this.#known = {};
		this.#queue.length = 0;
	}

	/** Sends a command, or keeps it until the player is ready. */
	command(func, args = undefined) {
		const message = { [NAMESPACE]: true, type: func, value: args };
		if (this.#ready) this.send(message);
		else this.#queue.push(message);
	}

	/** Posts an object as it is (the player reads `e.data["x-tiktok-player"]` on an OBJECT). */
	send(message) {
		this.#iframe.contentWindow?.postMessage(message, this.#getTargetOrigin());
	}

	#onIframeLoaded = () => {
		// The player may already have said "ready" for this very src before `load` fired: keep that.
		if (this.#ready && this.#readySrc === this.#iframe.src) return;
		this.#ready = false;
		this.#known = {};
	};

	#onMessage = (e) => {
		if (e.source !== this.#iframe.contentWindow) return;
		const d = this.#parse(e.data);
		if (!d || d[NAMESPACE] !== true || !d.type) return;
		this.#emit({ type: TikTokBridgeEvent.Message, name: d.type, info: d });
		this.#markReady();
		switch (d.type) {
			case "onStateChange":
				this.#handleState(d.value);
				break;
			case "onCurrentTime":
				this.#emit({
					type: TikTokBridgeEvent.TimeUpdate,
					time: d.value?.currentTime,
					duration: d.value?.duration
				});
				break;
			case "onVolumeChange": {
				const v = Number(d.value);
				if (Number.isFinite(v)) this.#handleSound({ volume: v > 1 ? v / 100 : v });
				break;
			}
			case "onMute":
				this.#handleSound({ muted: Boolean(d.value) });
				break;
			case "onError":
				this.#emit({ type: TikTokBridgeEvent.Error, message: d.value?.message ?? String(d.value ?? "") });
		}
	};

	#handleState(state) {
		if (!this.#remember("state", state)) return;
		this.#emit({ type: TikTokBridgeEvent.StateChange, state });
		switch (state) {
			case 1:
				this.#emit({ type: TikTokBridgeEvent.VideoPlay });
				break;
			case 2:
				this.#emit({ type: TikTokBridgeEvent.VideoPause });
				break;
			case 3:
				this.#emit({ type: TikTokBridgeEvent.VideoBuffering });
				break;
			case 0:
				this.#emit({ type: TikTokBridgeEvent.VideoEnded });
		}
	}

	/** Volume and mute are notified on their own change only. */
	#handleSound({ volume, muted }) {
		const volumeChanged = this.#remember("volume", volume);
		const mutedChanged = this.#remember("muted", muted);
		const sound = { volume: this.#known.volume ?? null, muted: this.#known.muted ?? null };
		if (volumeChanged) this.#emit({ type: TikTokBridgeEvent.VolumeChange, ...sound });
		if (mutedChanged) this.#emit({ type: TikTokBridgeEvent.MuteChange, ...sound });
	}

	#remember(name, value) {
		if (value == null || this.#known[name] === value) return false;
		this.#known[name] = value;
		return true;
	}

	#markReady() {
		if (this.#ready) return;
		this.#ready = true;
		this.#readySrc = this.#iframe.src;
		this.#queue.splice(0).forEach((message) => this.send(message));
		this.#emit({ type: TikTokBridgeEvent.Ready });
	}

	#emit(event) {
		for (const [onEvent, types] of [...this.#listeners]) {
			if (!(types ? types.has(event.type) : event.type !== TikTokBridgeEvent.Message)) continue;
			try {
				onEvent(event);
			} catch (error) {
				console.error("[TikTokIframeBridge] subscriber failed", error);
			}
		}
	}

	#parse(data) {
		if (!data) return null;
		if (typeof data === "object") return data;
		try {
			return JSON.parse(data);
		} catch {
			return null;
		}
	}

	#getTargetOrigin() {
		try {
			return new URL(this.#iframe.src).origin;
		} catch {
			return DEFAULT_ORIGIN;
		}
	}
}
