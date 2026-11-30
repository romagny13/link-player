// src/providers/tiktok/TikTokInfoParser.js
import { InfoParser } from "../InfoParser.js";
import { SrcInfo, UrlInfo } from "../../models/UrlInfo.js";
import { VideoInfo } from "../../models/VideoInfo.js";
import { VideoListInfo } from "../../models/VideoListInfo.js";
import {
	FORMATS,
	SOURCE_KINDS,
	describe,
	timeToSeconds,
	toAutoplayMode,
	toBool01,
	toFormat,
	toInt,
	uniqueId
} from "../../utils/helpers.js";

/** TikTok video ids are numeric (snowflake: 19 digits today). */
const VIDEO_ID_RE = /^\d{10,25}$/;

/**
 * Page urls:
 *   /@user/video/ID · /video/ID · /v/ID.html · /embed/ID · /embed/v2/ID · /player/v1/ID
 */
const VIDEO_PATH_RE = /^\/(?:@[^/]+\/video|video|v|embed\/v2|embed|player\/v1)\/(\d{10,25})(?:\.html)?\/?$/;
const SRC_PATH_RE = /^\/(?:player\/v1|embed\/v2|embed)\/(\d{10,25})\/?$/;

const decodeText = (text) => {
	try {
		return decodeURIComponent(text);
	} catch {
		return text;
	}
};
const rawQueryParam = (parsedUrl, name) => {
	for (const pair of parsedUrl.search.slice(1).split("&")) {
		const separator = pair.indexOf("=");
		if ((separator === -1 ? pair : pair.slice(0, separator)) === name) {
			return separator === -1 ? "" : pair.slice(separator + 1);
		}
	}
	return null;
};
const splitIds = (raw) => raw.split(",").map((s) => decodeText(s).trim()).filter((id) => VIDEO_ID_RE.test(id));
/** Split BEFORE decoding: a comma inside a title is %2C, a raw comma separates two titles. */
const splitLabels = (raw) => (raw ? raw.split(",").map((s) => decodeText(s).trim()) : []);

/**
 * Reads TikTok links, iframes and definitions.
 *
 * TikTok has no playlist: a list of videos is emulated like Okru does, with
 *   https://www.tiktok.com/@user/video/ID1?video_ids=ID1,ID2,ID3&index=1&labels=A,B,C
 *
 * Short links (vm.tiktok.com, vt.tiktok.com, tiktok.com/t/...) are redirects: they cannot be resolved
 * from the browser (CORS), so they are refused with an explicit message.
 */
export class TikTokInfoParser extends InfoParser {
	isValidVideoId(id) {
		return typeof id === "string" && VIDEO_ID_RE.test(id);
	}

	parseUrl(url) {
		const u = this.getValidUrl(url);
		if (!u) throw new Error("Invalid URL");
		const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
		const path = u.pathname;
		if (host === "vm.tiktok.com" || host === "vt.tiktok.com" || (host === "tiktok.com" && /^\/t\//.test(path))) {
			throw new Error(
				"TikTok short links cannot be resolved in the browser: use the full url (https://www.tiktok.com/@user/video/ID)"
			);
		}
		if (host !== "tiktok.com") throw new Error("Unsupported TikTok URL");

		const rawIds = rawQueryParam(u, "video_ids");
		if (rawIds !== null) {
			const videoIds = splitIds(rawIds);
			if (!videoIds.length) throw new Error("No valid video IDs");
			return new UrlInfo({
				kind: "videoList",
				videoIds,
				videoId: videoIds[0],
				index: toInt(u.searchParams.get("index")),
				labels: splitLabels(rawQueryParam(u, "labels")),
				format: FORMATS.PORTRAIT,
				source: url
			});
		}

		if (/^\/@[^/]+\/photo\//.test(path)) throw new Error("TikTok photo posts cannot be embedded");
		const match = VIDEO_PATH_RE.exec(path);
		if (!match) throw new Error("Unsupported TikTok URL");
		return new UrlInfo({ kind: "video", videoId: match[1], format: FORMATS.PORTRAIT, source: url });
	}

	parseSrc(src) {
		const u = this.getValidUrl(src);
		if (!u) throw new Error(`Invalid URL: ${JSON.stringify(src)}`);
		const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
		if (host !== "tiktok.com") throw new Error(`Invalid TikTok embed host: '${host}'`);
		const m = SRC_PATH_RE.exec(u.pathname);
		if (!m) throw new Error(`Invalid TikTok embed path: '${u.pathname}'`);
		return new SrcInfo({
			kind: "video",
			videoId: m[1],
			autoplay: toBool01(u.searchParams.get("autoplay")),
			mute: null,
			format: FORMATS.PORTRAIT,
			source: src
		});
	}

	parseFromFrame(frame) {
		if (!frame || frame.tagName !== "IFRAME") {
			throw new Error(`Expected an IFRAME element, but received: ${describe(frame)}`);
		}
		const urlInfos = this.parseSrc(frame.src);
		const host = frame.parentElement;
		if (!host) throw new Error(`Iframe has no parent element (src: "${frame.src || "(empty)"}")`);
		const target = (host.id ||= `host:${uniqueId()}`);
		return new VideoInfo({
			provider: "tiktok",
			target,
			videoId: urlInfos.videoId,
			autoplay: toAutoplayMode(urlInfos.autoplay),
			format: FORMATS.PORTRAIT,
			source: { url: urlInfos.source, element: frame, kind: SOURCE_KINDS.FRAME }
		});
	}

	/** @param {{username?: string}} def  `username` only makes the canonical url nicer (the player ignores it). */
	buildUrl(def) {
		if (!def) throw new TypeError("buildUrl(): a definition object is required");
		if (def.playlistId) throw new TypeError("buildUrl(): playlists are not supported");
		const user = def.username ? `@${String(def.username).replace(/^@/, "")}` : "@_";
		if (Array.isArray(def.videoIds)) {
			if (def.videoIds.length === 0) throw new TypeError("buildUrl(): videoIds array cannot be empty");
			const first = def.videoIds[0];
			if (!first) throw new TypeError("buildUrl(): the first videoId in videoIds is invalid");
			const index = def.index ? `&index=${def.index}` : "";
			return `https://www.tiktok.com/${user}/video/${first}?video_ids=${def.videoIds.join(",")}${index}`;
		}
		if (!def.videoId) throw new TypeError("buildUrl(): either videoId or a non-empty videoIds array is required");
		return `https://www.tiktok.com/${user}/video/${def.videoId}`;
	}

	parseDefinition(def, element) {
		const urlInfos = this.parseUrl(def.url);
		const videos = def.videos ?? [];
		if (!Array.isArray(videos)) throw new Error("videos must be an array");
		const source = {
			url: urlInfos.source,
			element,
			kind: element ? SOURCE_KINDS.LINK : SOURCE_KINDS.DEFINITION
		};
		switch (urlInfos.kind) {
			case "video":
				return new VideoInfo({
					provider: "tiktok",
					target: def.target,
					videoId: urlInfos.videoId,
					autoplay: toAutoplayMode(def.autoplay),
					startSeconds: timeToSeconds(def.start),
					title: def.title ?? "",
					description: def.description ?? "",
					channel: def.channel ?? "",
					channelUrl: def.channelUrl ?? "",
					thumbnail: def.thumbnail ?? "",
					duration: timeToSeconds(def.duration),
					showOnInit: def.showOnInit,
					key: def.key,
					extra: def.extra,
					format: toFormat(def.format) ?? urlInfos.format ?? FORMATS.PORTRAIT,
					mute: def.mute,
					source
				});
			case "videoList": {
				const { labels, videoIds } = urlInfos;
				if (labels.length && labels.length !== videoIds.length) {
					console.warn(
						`[TikTokProvider] ${labels.length} labels for ${videoIds.length} videos (a comma in a title that is not encoded as %2C?)`
					);
				}
				const list = new VideoListInfo({
					provider: "tiktok",
					target: def.target,
					videoIds,
					index: urlInfos.index ?? def.index,
					showOnInit: def.showOnInit,
					autoplay: toAutoplayMode(def.autoplay),
					key: def.key,
					extra: def.extra,
					format: toFormat(def.format) ?? FORMATS.PORTRAIT,
					mute: def.mute,
					source
				});
				videoIds.forEach((videoId, i) => {
					const v = videos.length ? videos[i] : { title: labels[i] };
					list.addVideo(
						new VideoInfo({
							provider: "tiktok",
							target: def.target,
							videoId,
							autoplay: toAutoplayMode(v?.autoplay ?? def.autoplay),
							startSeconds: timeToSeconds(v?.start),
							title: v?.title ?? "",
							description: v?.description ?? "",
							channel: v?.channel ?? "",
							channelUrl: v?.channelUrl ?? "",
							thumbnail: v?.thumbnail ?? "",
							duration: timeToSeconds(v?.duration),
							key: v?.key,
							extra: v?.extra,
							format: toFormat(v?.format ?? def.format) ?? FORMATS.PORTRAIT
						})
					);
				});
				return list;
			}
		}
	}
}
