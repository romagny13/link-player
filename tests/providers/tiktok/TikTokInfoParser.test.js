import { describe, it, expect, vi, afterEach } from "vitest";
import { TikTokInfoParser } from "../../../src/providers/tiktok/TikTokInfoParser.js";

const ID = "7713199994311806241";
const ID2 = "7713199994311806242";
const ID3 = "7713199994311806243";
const PAGE = `https://www.tiktok.com/@beepbeep_tv/video/${ID}`;

const parser = new TikTokInfoParser();

afterEach(() => vi.restoreAllMocks());

describe("isValidVideoId", () => {
	it("accepts 10 to 25 digits", () => {
		expect(parser.isValidVideoId(ID)).toBe(true);
		expect(parser.isValidVideoId("1234567890")).toBe(true);
		expect(parser.isValidVideoId("1".repeat(25))).toBe(true);
	});
	it("refuses anything else", () => {
		expect(parser.isValidVideoId("123456789")).toBe(false);
		expect(parser.isValidVideoId("1".repeat(26))).toBe(false);
		expect(parser.isValidVideoId("abc1234567890")).toBe(false);
		expect(parser.isValidVideoId(null)).toBe(false);
		expect(parser.isValidVideoId(Number(ID))).toBe(false);
	});
});

describe("parseUrl: single video", () => {
	it.each([
		["canonical", PAGE],
		["mobile host", `https://m.tiktok.com/@u/video/${ID}`],
		["no host prefix", `https://tiktok.com/@u/video/${ID}`],
		["/video/ID", `https://www.tiktok.com/video/${ID}`],
		["/v/ID.html", `https://www.tiktok.com/v/${ID}.html`],
		["/embed/ID", `https://www.tiktok.com/embed/${ID}`],
		["/embed/v2/ID", `https://www.tiktok.com/embed/v2/${ID}`],
		["/player/v1/ID", `https://www.tiktok.com/player/v1/${ID}`],
		["trailing slash", `${PAGE}/`],
		["query string", `${PAGE}?is_from_webapp=1&sender_device=pc`]
	])("reads %s", (_, url) => {
		const info = parser.parseUrl(url);
		expect(info.kind).toBe("video");
		expect(info.videoId).toBe(ID);
		expect(info.format).toBe("portrait");
		expect(info.source).toBe(url);
	});

	it("throws on an invalid url", () => {
		expect(() => parser.parseUrl("nope")).toThrow("Invalid URL");
	});

	it("throws on another host", () => {
		expect(() => parser.parseUrl(`https://example.com/@u/video/${ID}`)).toThrow("Unsupported TikTok URL");
	});

	it("throws on an unknown path", () => {
		expect(() => parser.parseUrl("https://www.tiktok.com/@user")).toThrow("Unsupported TikTok URL");
		expect(() => parser.parseUrl("https://www.tiktok.com/@u/video/123")).toThrow("Unsupported TikTok URL");
	});

	it.each([
		"https://vm.tiktok.com/ZMabc123/",
		"https://vt.tiktok.com/ZSabc123/",
		"https://www.tiktok.com/t/ZTabc123/"
	])("refuses the short link %s", (url) => {
		expect(() => parser.parseUrl(url)).toThrow(/short links/);
	});

	it("refuses photo posts", () => {
		expect(() => parser.parseUrl(`https://www.tiktok.com/@u/photo/${ID}`)).toThrow(/photo posts/);
	});
});

describe("parseUrl: list of videos", () => {
	it("reads ids, index and labels", () => {
		const url = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2},${ID3}&index=1&labels=A,B,C`;
		const info = parser.parseUrl(url);
		expect(info.kind).toBe("videoList");
		expect(info.videoIds).toEqual([ID, ID2, ID3]);
		expect(info.videoId).toBe(ID);
		expect(info.index).toBe(1);
		expect(info.labels).toEqual(["A", "B", "C"]);
		expect(info.format).toBe("portrait");
	});

	it("splits labels before decoding (%2C is a comma inside a title)", () => {
		const url = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2}&labels=Hello%2C%20world,Second`;
		expect(parser.parseUrl(url).labels).toEqual(["Hello, world", "Second"]);
	});

	it("keeps an empty label in place", () => {
		const url = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2},${ID3}&labels=A,,C`;
		expect(parser.parseUrl(url).labels).toEqual(["A", "", "C"]);
	});

	it("has no labels when none are given", () => {
		const url = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2}`;
		expect(parser.parseUrl(url).labels).toEqual([]);
	});

	it("drops invalid ids", () => {
		const url = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},abc,${ID2}`;
		expect(parser.parseUrl(url).videoIds).toEqual([ID, ID2]);
	});

	it("throws when no id is valid", () => {
		expect(() => parser.parseUrl("https://www.tiktok.com/@u/video/1?video_ids=abc,def")).toThrow("No valid video IDs");
	});
});

describe("parseSrc", () => {
	it("reads a player src", () => {
		const info = parser.parseSrc(`https://www.tiktok.com/player/v1/${ID}?autoplay=1`);
		expect(info.kind).toBe("video");
		expect(info.videoId).toBe(ID);
		expect(info.autoplay).toBe(true);
		expect(info.mute).toBeNull();
		expect(info.format).toBe("portrait");
	});

	it("reads an /embed/v2 src", () => {
		expect(parser.parseSrc(`https://www.tiktok.com/embed/v2/${ID}`).videoId).toBe(ID);
	});

	it("autoplay is null when absent and false for 0", () => {
		expect(parser.parseSrc(`https://www.tiktok.com/player/v1/${ID}`).autoplay).toBeNull();
		expect(parser.parseSrc(`https://www.tiktok.com/player/v1/${ID}?autoplay=0`).autoplay).toBe(false);
	});

	it("throws on a bad host, path or url", () => {
		expect(() => parser.parseSrc(`https://youtube.com/player/v1/${ID}`)).toThrow(/Invalid TikTok embed host/);
		expect(() => parser.parseSrc("https://www.tiktok.com/@u/video/1")).toThrow(/Invalid TikTok embed path/);
		expect(() => parser.parseSrc("nope")).toThrow(/Invalid URL/);
	});
});

describe("parseFromFrame", () => {
	const frame = (src, parentElement = { id: "box" }) => ({ tagName: "IFRAME", src, parentElement });

	it("builds a VideoInfo targeting the parent", () => {
		const f = frame(`https://www.tiktok.com/embed/v2/${ID}?autoplay=1`);
		const info = parser.parseFromFrame(f);
		expect(info.provider).toBe("tiktok");
		expect(info.target).toBe("box");
		expect(info.videoId).toBe(ID);
		expect(info.autoplay).toBe("init");
		expect(info.format).toBe("portrait");
		expect(info.source.kind).toBe("frame");
		expect(info.source.element).toBe(f);
	});

	it("gives an id to a parent that has none", () => {
		const host = {};
		const info = parser.parseFromFrame(frame(`https://www.tiktok.com/embed/v2/${ID}`, host));
		expect(host.id).toMatch(/^host:/);
		expect(info.target).toBe(host.id);
	});

	it("throws when it is not an iframe", () => {
		expect(() => parser.parseFromFrame({ tagName: "DIV" })).toThrow(/Expected an IFRAME/);
		expect(() => parser.parseFromFrame(null)).toThrow(/Expected an IFRAME/);
	});

	it("throws without a parent", () => {
		expect(() => parser.parseFromFrame(frame(`https://www.tiktok.com/embed/v2/${ID}`, null))).toThrow(/no parent element/);
	});
});

describe("buildUrl", () => {
	it("builds a single video url", () => {
		expect(parser.buildUrl({ videoId: ID })).toBe(`https://www.tiktok.com/@_/video/${ID}`);
	});

	it("uses the username, with or without @", () => {
		expect(parser.buildUrl({ videoId: ID, username: "bob" })).toBe(`https://www.tiktok.com/@bob/video/${ID}`);
		expect(parser.buildUrl({ videoId: ID, username: "@bob" })).toBe(`https://www.tiktok.com/@bob/video/${ID}`);
	});

	it("builds a list url, with the index when given", () => {
		expect(parser.buildUrl({ videoIds: [ID, ID2] })).toBe(`https://www.tiktok.com/@_/video/${ID}?video_ids=${ID},${ID2}`);
		expect(parser.buildUrl({ videoIds: [ID, ID2], index: 1 })).toBe(`https://www.tiktok.com/@_/video/${ID}?video_ids=${ID},${ID2}&index=1`);
	});

	it("round-trips through parseUrl", () => {
		const info = parser.parseUrl(parser.buildUrl({ videoIds: [ID, ID2], index: 1 }));
		expect(info.videoIds).toEqual([ID, ID2]);
		expect(info.index).toBe(1);
	});

	it("throws on bad definitions", () => {
		expect(() => parser.buildUrl()).toThrow(TypeError);
		expect(() => parser.buildUrl({ playlistId: "PL1" })).toThrow(/playlists are not supported/);
		expect(() => parser.buildUrl({ videoIds: [] })).toThrow(/cannot be empty/);
		expect(() => parser.buildUrl({ videoIds: [""] })).toThrow(/first videoId/);
		expect(() => parser.buildUrl({})).toThrow(/videoId or a non-empty videoIds/);
	});
});

describe("parseDefinition: single video", () => {
	it("copies the declared fields", () => {
		const info = parser.parseDefinition({
			url: PAGE,
			target: "t",
			title: "My video",
			channel: "Bob",
			start: "1m",
			duration: "30",
			key: "k1"
		});
		expect(info.provider).toBe("tiktok");
		expect(info.target).toBe("t");
		expect(info.videoId).toBe(ID);
		expect(info.title).toBe("My video");
		expect(info.channel).toBe("Bob");
		expect(info.startSeconds).toBe(60);
		expect(info.duration).toBe(30);
		expect(info.key).toBe("k1");
		expect(info.format).toBe("portrait");
		expect(info.source.kind).toBe("definition");
	});

	it("has no thumbnail by default (nothing is fetched)", () => {
		expect(parser.parseDefinition({ url: PAGE, target: "t" }).thumbnail).toBe("");
	});

	it("builds the default key from provider and id", () => {
		expect(parser.parseDefinition({ url: PAGE, target: "t" }).key).toBe(`tiktok:${ID}`);
	});

	it("the format of the definition wins", () => {
		expect(parser.parseDefinition({ url: PAGE, target: "t", format: "landscape" }).format).toBe("landscape");
	});

	it("marks the source as a link when an element is given", () => {
		const el = { tagName: "A" };
		const info = parser.parseDefinition({ url: PAGE, target: "t" }, el);
		expect(info.source.kind).toBe("link");
		expect(info.source.element).toBe(el);
	});
});

describe("parseDefinition: list of videos", () => {
	const listUrl = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2}&index=1&labels=First,Second`;

	it("takes the titles from the labels", () => {
		const list = parser.parseDefinition({ url: listUrl, target: "t" });
		expect(list.isPlaylist).toBe(true);
		expect(list.videoIds).toEqual([ID, ID2]);
		expect(list.index).toBe(1);
		expect(list.format).toBe("portrait");
		expect(list.videos.map((v) => v.title)).toEqual(["First", "Second"]);
		expect(list.key).toBe(`tiktok:list:${ID},${ID2}`);
	});

	it("data-videos win over the labels", () => {
		const list = parser.parseDefinition({
			url: listUrl,
			target: "t",
			videos: [{ title: "One", thumbnail: "http://x/1.jpg" }, { title: "Two", duration: "1m" }]
		});
		expect(list.videos.map((v) => v.title)).toEqual(["One", "Two"]);
		expect(list.videos[0].thumbnail).toBe("http://x/1.jpg");
		expect(list.videos[1].duration).toBe(60);
	});

	it("the index of the url wins over the definition", () => {
		expect(parser.parseDefinition({ url: listUrl, target: "t", index: 0 }).index).toBe(1);
		const noIndex = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2}`;
		expect(parser.parseDefinition({ url: noIndex, target: "t", index: 1 }).index).toBe(1);
	});

	it("works without labels", () => {
		const url = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2}`;
		const list = parser.parseDefinition({ url, target: "t" });
		expect(list.videos.map((v) => v.title)).toEqual(["", ""]);
	});

	it("warns when labels and ids do not match", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const url = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2}&labels=OnlyOne`;
		parser.parseDefinition({ url, target: "t" });
		expect(warn).toHaveBeenCalledOnce();
	});

	it("throws when videos is not an array", () => {
		expect(() => parser.parseDefinition({ url: PAGE, target: "t", videos: {} })).toThrow(/videos must be an array/);
	});
});

describe("parseFromLink", () => {
	const link = (over = {}) => ({ tagName: "A", href: PAGE, dataset: {}, ...over });

	it("reads the url and the data-* attributes", () => {
		const el = link({ dataset: { target: "t", title: "Hello", duration: "45", autoplay: "click" } });
		const info = parser.parseFromLink(el);
		expect(info.videoId).toBe(ID);
		expect(info.target).toBe("t");
		expect(info.title).toBe("Hello");
		expect(info.duration).toBe(45);
		expect(info.autoplay).toBe("click");
		expect(info.source.kind).toBe("link");
		expect(info.source.element).toBe(el);
	});

	it("reads data-videos for a list", () => {
		const url = `https://www.tiktok.com/@u/video/${ID}?video_ids=${ID},${ID2}`;
		const el = link({ href: url, dataset: { target: "t", videos: JSON.stringify([{ title: "A" }, { title: "B" }]) } });
		expect(parser.parseFromLink(el).videos.map((v) => v.title)).toEqual(["A", "B"]);
	});

	it("uses data-url on a non-anchor element", () => {
		const el = { tagName: "BUTTON", dataset: { url: PAGE, target: "t" } };
		expect(parser.parseFromLink(el).videoId).toBe(ID);
	});

	it("throws without url", () => {
		expect(() => parser.parseFromLink({ tagName: "DIV", dataset: {} })).toThrow(/No URL found/);
	});

	it("throws on invalid data-videos JSON or shape", () => {
		expect(() => parser.parseFromLink(link({ dataset: { target: "t", videos: "{oops" } }))).toThrow(/Invalid JSON in data-videos/);
		expect(() => parser.parseFromLink(link({ dataset: { target: "t", videos: "{}" } }))).toThrow(/must be a JSON array/);
	});
});
