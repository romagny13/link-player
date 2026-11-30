import {afterEach, describe, expect, it, vi} from "vitest";
import {YouTubeEmbedSrcBuilder} from "../../../src/providers/youtube/YouTubeEmbedSrcBuilder.js";

const ORIGIN = "https://example.com";
const BASE = "https://www.youtube.com/embed";

const params = (src) => new URL(src).searchParams;
const pathOf = (src) => new URL(src).pathname;

/** A builder with the JS API on (what YouTubeProvider uses). */
const withApi = () => new YouTubeEmbedSrcBuilder({enablejsapi: true, origin: ORIGIN});
/** A builder that adds nothing of its own: only what a call asks for ends up in the url. */
const bare = () => new YouTubeEmbedSrcBuilder({origin: null});

afterEach(() => {
    vi.unstubAllGlobals();
});

/* ------------------------------------------------------------------ */
/* Constructor                                                         */
/* ------------------------------------------------------------------ */

describe("constructor", () => {
    it("has the JS API off by default", () => {
        expect(new YouTubeEmbedSrcBuilder({origin: null}).enablejsapi).toBe(false);
    });

    it("coerces enablejsapi to a boolean", () => {
        expect(new YouTubeEmbedSrcBuilder({enablejsapi: 1}).enablejsapi).toBe(true);
        expect(new YouTubeEmbedSrcBuilder({enablejsapi: ""}).enablejsapi).toBe(false);
    });

    it("keeps the origin it is given", () => {
        expect(new YouTubeEmbedSrcBuilder({origin: ORIGIN}).origin).toBe(ORIGIN);
    });

    it("defaults the origin to the one of the page", () => {
        vi.stubGlobal("location", {origin: "https://page.test"});

        expect(new YouTubeEmbedSrcBuilder().origin).toBe("https://page.test");
    });

    it("has no origin outside a page", () => {
        vi.stubGlobal("location", undefined);

        expect(new YouTubeEmbedSrcBuilder().origin).toBeNull();
    });

    it.each([
        ["the string 'null' (file:// pages)", "null"],
        ["an empty string", ""],
        ["null", null]
    ])("treats %s as no origin", (_, origin) => {
        expect(new YouTubeEmbedSrcBuilder({origin}).origin).toBeNull();
    });

    it("works without any argument", () => {
        expect(() => new YouTubeEmbedSrcBuilder()).not.toThrow();
    });
});

/* ------------------------------------------------------------------ */
/* buildVideoSrc                                                       */
/* ------------------------------------------------------------------ */

describe("buildVideoSrc()", () => {
    it("puts the id in the path and nothing else when there is nothing to say", () => {
        expect(bare().buildVideoSrc("abcdefghijk")).toBe(`${BASE}/abcdefghijk`);
    });

    it("adds enablejsapi and origin when the JS API is on", () => {
        expect(withApi().buildVideoSrc("abc"))
            .toBe(`${BASE}/abc?enablejsapi=1&origin=${encodeURIComponent(ORIGIN)}`);
    });

    it("adds enablejsapi without origin when the page has none", () => {
        const builder = new YouTubeEmbedSrcBuilder({enablejsapi: true, origin: null});

        const p = params(builder.buildVideoSrc("abc"));

        expect(p.get("enablejsapi")).toBe("1");
        expect(p.has("origin")).toBe(false);
    });

    it("adds no origin when the JS API is off, even if the page has one", () => {
        const builder = new YouTubeEmbedSrcBuilder({origin: ORIGIN});

        expect(params(builder.buildVideoSrc("abc")).has("origin")).toBe(false);
    });

    it("encodes the id in the path", () => {
        expect(pathOf(bare().buildVideoSrc("a/b c"))).toBe("/embed/a%2Fb%20c");
    });

    it.each([undefined, null, ""])("throws a TypeError for the id %j", (id) => {
        expect(() => bare().buildVideoSrc(id)).toThrow(TypeError);
        expect(() => bare().buildVideoSrc(id)).toThrow(/videoId is required/);
    });

    it("adds autoplay=1 only when asked", () => {
        expect(params(bare().buildVideoSrc("abc", {autoplay: true})).get("autoplay")).toBe("1");
        expect(params(bare().buildVideoSrc("abc", {autoplay: false})).has("autoplay")).toBe(false);
        expect(params(bare().buildVideoSrc("abc")).has("autoplay")).toBe(false);
    });

    it("adds mute=1 only when asked", () => {
        expect(params(bare().buildVideoSrc("abc", {mute: true})).get("mute")).toBe("1");
        expect(params(bare().buildVideoSrc("abc", {mute: false})).has("mute")).toBe(false);
        expect(params(bare().buildVideoSrc("abc")).has("mute")).toBe(false);
    });

    it("adds start in whole seconds", () => {
        expect(params(bare().buildVideoSrc("abc", {startSeconds: 90})).get("start")).toBe("90");
        expect(params(bare().buildVideoSrc("abc", {startSeconds: 90.9})).get("start")).toBe("90");
    });

    it.each([0, -5, undefined, null, NaN])("adds no start for %j", (startSeconds) => {
        expect(params(bare().buildVideoSrc("abc", {startSeconds})).has("start")).toBe(false);
    });

    it("keeps a stable order: api, origin, autoplay, mute, start, then the region's wishes", () => {
        const src = withApi().buildVideoSrc("abc", {
            autoplay: true, mute: true, startSeconds: 30, fullscreen: false, controls: false
        });

        expect([...params(src).keys()])
            .toEqual(["enablejsapi", "origin", "autoplay", "mute", "start", "fs", "controls", "disablekb"]);
    });
});

/* ------------------------------------------------------------------ */
/* buildVideoListSrc                                                   */
/* ------------------------------------------------------------------ */

describe("buildVideoListSrc()", () => {
    const ids = ["id000000001", "id000000002", "id000000003"];

    it("uses the first id as the path and lists them all in `playlist`", () => {
        const src = bare().buildVideoListSrc(ids);

        expect(pathOf(src)).toBe("/embed/id000000001");
        expect(params(src).get("playlist")).toBe(ids.join(","));
    });

    it("lists a single id too", () => {
        const src = bare().buildVideoListSrc(["only0000001"]);

        expect(pathOf(src)).toBe("/embed/only0000001");
        expect(params(src).get("playlist")).toBe("only0000001");
    });

    it("puts `playlist` after the common parameters", () => {
        const src = withApi().buildVideoListSrc(ids, {autoplay: true, startSeconds: 10});

        expect([...params(src).keys()]).toEqual(["enablejsapi", "origin", "autoplay", "start", "playlist"]);
    });

    it("does not put the index in the url (the view moves to it by command)", () => {
        expect(params(bare().buildVideoListSrc(ids, {index: 2})).has("index")).toBe(false);
    });

    it("adds autoplay, mute and start like a single video", () => {
        const p = params(bare().buildVideoListSrc(ids, {autoplay: true, mute: true, startSeconds: 45}));

        expect(p.get("autoplay")).toBe("1");
        expect(p.get("mute")).toBe("1");
        expect(p.get("start")).toBe("45");
    });

    it("encodes the first id in the path", () => {
        expect(pathOf(bare().buildVideoListSrc(["a/b", "c"]))).toBe("/embed/a%2Fb");
    });

    it.each([
        ["undefined", undefined],
        ["null", null],
        ["a string", "abc"],
        ["an empty array", []]
    ])("throws a TypeError for %s", (_, value) => {
        expect(() => bare().buildVideoListSrc(value)).toThrow(TypeError);
        expect(() => bare().buildVideoListSrc(value)).toThrow(/non-empty array/);
    });
});

/* ------------------------------------------------------------------ */
/* buildPlaylistSrc                                                    */
/* ------------------------------------------------------------------ */

describe("buildPlaylistSrc()", () => {
    it("uses `videoseries` in the path without a starting video", () => {
        const src = bare().buildPlaylistSrc("PL123");

        expect(pathOf(src)).toBe("/embed/videoseries");
        expect(params(src).get("list")).toBe("PL123");
    });

    it("uses the starting video as the path", () => {
        const src = bare().buildPlaylistSrc("PL123", {videoId: "start000001"});

        expect(pathOf(src)).toBe("/embed/start000001");
        expect(params(src).get("list")).toBe("PL123");
    });

    it("encodes the playlist id and the video id", () => {
        const src = bare().buildPlaylistSrc("PL 1&2", {videoId: "a/b"});

        expect(pathOf(src)).toBe("/embed/a%2Fb");
        expect(params(src).get("list")).toBe("PL 1&2");
    });

    it("puts `list` after the common parameters", () => {
        const src = withApi().buildPlaylistSrc("PL123", {autoplay: true, mute: true});

        expect([...params(src).keys()]).toEqual(["enablejsapi", "origin", "autoplay", "mute", "list"]);
    });

    it("adds autoplay and mute", () => {
        const p = params(bare().buildPlaylistSrc("PL123", {autoplay: true, mute: true}));

        expect(p.get("autoplay")).toBe("1");
        expect(p.get("mute")).toBe("1");
    });

    it("has no start parameter: a playlist is not started at a time", () => {
        expect(params(bare().buildPlaylistSrc("PL123", {startSeconds: 60})).has("start")).toBe(false);
    });

    it.each([undefined, null, ""])("throws a TypeError for the playlist id %j", (id) => {
        expect(() => bare().buildPlaylistSrc(id)).toThrow(TypeError);
        expect(() => bare().buildPlaylistSrc(id)).toThrow(/playlistId is required/);
    });
});

/* ------------------------------------------------------------------ */
/* What a region asks of the embed: fullscreen and controls            */
/* ------------------------------------------------------------------ */

const builds = [
    ["buildVideoSrc", (options) => withApi().buildVideoSrc("abcdefghijk", options)],
    ["buildVideoListSrc", (options) => withApi().buildVideoListSrc(["abcdefghijk", "lmnopqrstuv"], options)],
    ["buildPlaylistSrc", (options) => withApi().buildPlaylistSrc("PL123", options)]
];

describe.each(builds)("%s: fullscreen and controls", (_, build) => {
    it("adds nothing by default", () => {
        const p = params(build());

        expect(p.has("fs")).toBe(false);
        expect(p.has("controls")).toBe(false);
        expect(p.has("disablekb")).toBe(false);
    });

    it("adds nothing when both are explicitly on", () => {
        const p = params(build({fullscreen: true, controls: true}));

        expect(p.has("fs")).toBe(false);
        expect(p.has("controls")).toBe(false);
        expect(p.has("disablekb")).toBe(false);
    });

    it("fullscreen: false adds fs=0 and nothing about the controls", () => {
        const p = params(build({fullscreen: false}));

        expect(p.get("fs")).toBe("0");
        expect(p.has("controls")).toBe(false);
        expect(p.has("disablekb")).toBe(false);
    });

    it("controls: false adds controls=0 and disablekb=1 and nothing about fullscreen", () => {
        const p = params(build({controls: false}));

        expect(p.get("controls")).toBe("0");
        expect(p.get("disablekb")).toBe("1");
        expect(p.has("fs")).toBe(false);
    });

    it("both off add all three parameters", () => {
        const p = params(build({fullscreen: false, controls: false}));

        expect(p.get("fs")).toBe("0");
        expect(p.get("controls")).toBe("0");
        expect(p.get("disablekb")).toBe("1");
    });

    it("keeps the other parameters", () => {
        const p = params(build({autoplay: true, mute: true, fullscreen: false, controls: false}));

        expect(p.get("autoplay")).toBe("1");
        expect(p.get("mute")).toBe("1");
        expect(p.get("enablejsapi")).toBe("1");
        expect(p.get("origin")).toBe(ORIGIN);
    });
});

describe("one builder, several regions", () => {
    it("a call never leaks its fullscreen / controls into the next one", () => {
        const builder = withApi();

        const hidden = builder.buildVideoSrc("abc", {fullscreen: false, controls: false});
        const normal = builder.buildVideoSrc("abc");

        expect(params(hidden).get("controls")).toBe("0");
        expect(params(normal).has("controls")).toBe(false);
        expect(params(normal).has("fs")).toBe(false);
    });
});

/* ------------------------------------------------------------------ */
/* prepareAdopted                                                      */
/* ------------------------------------------------------------------ */

describe("prepareAdopted()", () => {
    const embed = `${BASE}/abcdefghijk`;
    const ready = `${embed}?enablejsapi=1&origin=${encodeURIComponent(ORIGIN)}`;

    it("adds enablejsapi and origin to a bare embed", () => {
        const {src, changed} = withApi().prepareAdopted(embed);

        expect(changed).toBe(true);
        expect(params(src).get("enablejsapi")).toBe("1");
        expect(params(src).get("origin")).toBe(ORIGIN);
    });

    it("always asks for the JS API, even when the builder was made without it", () => {
        const builder = new YouTubeEmbedSrcBuilder({origin: ORIGIN});

        const {src, changed} = builder.prepareAdopted(embed);

        expect(changed).toBe(true);
        expect(params(src).get("enablejsapi")).toBe("1");
    });

    it("adds no origin when the page has none", () => {
        const {src} = bare().prepareAdopted(embed);

        expect(params(src).get("enablejsapi")).toBe("1");
        expect(params(src).has("origin")).toBe(false);
    });

    it("reports no change when everything is already there", () => {
        const result = withApi().prepareAdopted(ready);

        expect(result.changed).toBe(false);
        expect(params(result.src).get("enablejsapi")).toBe("1");
        expect(params(result.src).get("origin")).toBe(ORIGIN);
    });

    it("reports a change when only the origin is missing", () => {
        expect(withApi().prepareAdopted(`${embed}?enablejsapi=1`).changed).toBe(true);
    });

    it("replaces a wrong origin", () => {
        const {src, changed} = withApi().prepareAdopted(`${ready.split("&origin")[0]}&origin=https%3A%2F%2Fother.test`);

        expect(changed).toBe(true);
        expect(params(src).get("origin")).toBe(ORIGIN);
    });

    it("replaces enablejsapi=0", () => {
        const {src, changed} = withApi().prepareAdopted(`${embed}?enablejsapi=0`);

        expect(changed).toBe(true);
        expect(params(src).get("enablejsapi")).toBe("1");
    });

    it("keeps the other parameters, the path and the hash", () => {
        const {src} = withApi().prepareAdopted(`${BASE}/abcdefghijk?list=PL123&start=30#t`);

        const url = new URL(src);
        expect(url.pathname).toBe("/embed/abcdefghijk");
        expect(url.searchParams.get("list")).toBe("PL123");
        expect(url.searchParams.get("start")).toBe("30");
        expect(url.hash).toBe("#t");
    });

    it("adds fs=0 when fullscreen is off", () => {
        const {src, changed} = withApi().prepareAdopted(ready, {fullscreen: false});

        expect(changed).toBe(true);
        expect(params(src).get("fs")).toBe("0");
        expect(params(src).has("controls")).toBe(false);
    });

    it("adds controls=0 and disablekb=1 when the controls are off", () => {
        const {src, changed} = withApi().prepareAdopted(ready, {controls: false});

        expect(changed).toBe(true);
        expect(params(src).get("controls")).toBe("0");
        expect(params(src).get("disablekb")).toBe("1");
        expect(params(src).has("fs")).toBe(false);
    });

    it("asks for everything in a single change (one reload)", () => {
        const {src, changed} = withApi().prepareAdopted(embed, {fullscreen: false, controls: false});

        const p = params(src);
        expect(changed).toBe(true);
        expect([p.get("enablejsapi"), p.get("origin"), p.get("fs"), p.get("controls"), p.get("disablekb")])
            .toEqual(["1", ORIGIN, "0", "0", "1"]);
    });

    it("does not change anything the second time", () => {
        const options = {fullscreen: false, controls: false};
        const first = withApi().prepareAdopted(embed, options);

        const second = withApi().prepareAdopted(first.src, options);

        expect(second.changed).toBe(false);
        expect(second.src).toBe(first.src);
    });

    it("does not remove fs=0 or controls=0 when the region now allows them", () => {
        const url = `${ready}&fs=0&controls=0&disablekb=1`;

        const {src, changed} = withApi().prepareAdopted(url, {fullscreen: true, controls: true});

        expect(changed).toBe(false);
        expect(params(src).get("fs")).toBe("0");
        expect(params(src).get("controls")).toBe("0");
    });

    it("works on youtube-nocookie.com", () => {
        const {src} = withApi().prepareAdopted("https://www.youtube-nocookie.com/embed/abcdefghijk");

        expect(new URL(src).hostname).toBe("www.youtube-nocookie.com");
        expect(params(src).get("enablejsapi")).toBe("1");
    });

    it.each([
        ["not a url", "not a url"],
        ["a relative url", "/embed/abcdefghijk"],
        ["an empty string", ""]
    ])("leaves %s untouched", (_, value) => {
        expect(withApi().prepareAdopted(value, {fullscreen: false, controls: false}))
            .toEqual({src: value, changed: false});
    });
});