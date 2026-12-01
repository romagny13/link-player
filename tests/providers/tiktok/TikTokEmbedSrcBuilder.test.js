import { describe, it, expect } from "vitest";
import { TikTokEmbedSrcBuilder } from "../../../src/providers/tiktok/TikTokEmbedSrcBuilder.js";

const ID = "7713199994311806241";
const BASE = "https://www.tiktok.com/player/v1";
const params = (src) => Object.fromEntries(new URL(src).searchParams);

describe("TikTokEmbedSrcBuilder.build", () => {
	it("builds the bare player url", () => {
		expect(new TikTokEmbedSrcBuilder().build({ videoId: ID })).toBe(`${BASE}/${ID}`);
	});

	it("throws without a videoId", () => {
		const b = new TikTokEmbedSrcBuilder();
		expect(() => b.build()).toThrow(TypeError);
		expect(() => b.build({})).toThrow(/videoId/);
	});

	it("encodes the videoId", () => {
		expect(new TikTokEmbedSrcBuilder().build({ videoId: "a b" })).toBe(`${BASE}/a%20b`);
	});

	it("adds autoplay=1 only when asked", () => {
		const b = new TikTokEmbedSrcBuilder();
		expect(params(b.build({ videoId: ID, autoplay: true }))).toEqual({ autoplay: "1" });
		expect(b.build({ videoId: ID, autoplay: false })).toBe(`${BASE}/${ID}`);
	});

	it("maps option flags to player parameters (true -> 1, false -> 0)", () => {
		const b = new TikTokEmbedSrcBuilder({ progressBar: true, musicInfo: false, closedCaption: true });
		expect(params(b.build({ videoId: ID }))).toEqual({
			progress_bar: "1",
			music_info: "0",
			closed_caption: "1"
		});
	});

	it("leaves undefined flags out", () => {
		const q = params(new TikTokEmbedSrcBuilder({ timestamp: false }).build({ videoId: ID }));
		expect(Object.keys(q)).toEqual(["timestamp"]);
	});

	it("applies what the region asks: no controls / fullscreen / related", () => {
		const q = params(new TikTokEmbedSrcBuilder().build({
			videoId: ID,
			controls: false,
			fullscreen: false,
			related: false
		}));
		expect(q).toEqual({ controls: "0", fullscreen_button: "0", rel: "0" });
	});

	it("adds nothing for the defaults of the region", () => {
		const src = new TikTokEmbedSrcBuilder().build({ videoId: ID, controls: true, fullscreen: true, related: true });
		expect(src).toBe(`${BASE}/${ID}`);
	});

	it("the region wins over the options", () => {
		const b = new TikTokEmbedSrcBuilder({ controls: true, fullscreenButton: true });
		const q = params(b.build({ videoId: ID, controls: false, fullscreen: false }));
		expect(q.controls).toBe("0");
		expect(q.fullscreen_button).toBe("0");
	});

	it("does not share options with the caller's object", () => {
		const options = { controls: true };
		const b = new TikTokEmbedSrcBuilder(options);
		options.controls = false;
		expect(params(b.build({ videoId: ID })).controls).toBe("1");
	});
});

describe("TikTokEmbedSrcBuilder.prepareAdopted", () => {
	const b = new TikTokEmbedSrcBuilder();

	it("moves /embed/v2/ID to the player url", () => {
		const r = b.prepareAdopted(`https://www.tiktok.com/embed/v2/${ID}`);
		expect(r.changed).toBe(true);
		expect(new URL(r.src).pathname).toBe(`/player/v1/${ID}`);
	});

	it("moves /embed/ID to the player url", () => {
		const r = b.prepareAdopted(`https://www.tiktok.com/embed/${ID}`);
		expect(r.changed).toBe(true);
		expect(new URL(r.src).pathname).toBe(`/player/v1/${ID}`);
	});

	it("keeps an already correct player url untouched", () => {
		const src = `${BASE}/${ID}`;
		expect(b.prepareAdopted(src)).toEqual({ src, changed: false });
	});

	it("adds the region parameters and reports the change", () => {
		const r = b.prepareAdopted(`${BASE}/${ID}`, { controls: false, fullscreen: false, related: false });
		expect(r.changed).toBe(true);
		expect(params(r.src)).toEqual({ controls: "0", fullscreen_button: "0", rel: "0" });
	});

	it("is idempotent", () => {
		const first = b.prepareAdopted(`https://www.tiktok.com/embed/v2/${ID}`, { controls: false });
		const second = b.prepareAdopted(first.src, { controls: false });
		expect(second.changed).toBe(false);
		expect(second.src).toBe(first.src);
	});

	it("keeps unrelated query parameters", () => {
		const r = b.prepareAdopted(`https://www.tiktok.com/embed/v2/${ID}?lang=fr`, { controls: false });
		expect(params(r.src)).toMatchObject({ lang: "fr", controls: "0" });
	});

	it("returns an invalid url as it is", () => {
		expect(b.prepareAdopted("not a url")).toEqual({ src: "not a url", changed: false });
	});

	it("returns an url that is not an embed as it is", () => {
		const src = "https://www.tiktok.com/@user/video/123";
		expect(b.prepareAdopted(src, { controls: false })).toEqual({ src, changed: false });
	});
});
