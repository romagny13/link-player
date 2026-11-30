import { isEmpty } from "../../utils/helpers.js";

const HOUR = 36e5;
const FIELDS = ["title", "description", "channel", "channelUrl", "thumbnail", "duration"];
const fieldsOf = (source = {}) => Object.fromEntries(FIELDS.map((f) => [f, source[f]]));

/** Thin client of the public oEmbed endpoint (no key needed): https://www.tiktok.com/oembed?url=... */
export class TikTokOEmbed {
	#fetch;
	#timeoutMs;

	/** @param {{ fetch?: typeof fetch, timeoutMs?: number }} [options] `fetch` can be a proxy when CORS blocks the browser. */
	constructor({ fetch = globalThis.fetch?.bind(globalThis), timeoutMs = 3000 } = {}) {
		this.#fetch = fetch;
		this.#timeoutMs = timeoutMs;
	}

	/** @param {string} url canonical video url (https://www.tiktok.com/@user/video/ID) */
	async get(url) {
		const res = await this.#fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, {
			signal: AbortSignal.timeout(this.#timeoutMs)
		});
		if (!res.ok) throw new Error(`TikTok oEmbed ${res.status}`);
		const data = await res.json();
		return {
			title: data.title ?? "",
			description: "",
			channel: data.author_name ?? "",
			channelUrl: data.author_url ?? "",
			thumbnail: data.thumbnail_url ?? ""
		};
	}
}

/** The canonical url oEmbed needs (it requires the @user part): only known when the link declared it. */
function canonicalUrl(info) {
	try {
		const u = new URL(info.source?.url);
		return /^\/@[^/]+\/video\/\d+/.test(u.pathname) ? `https://www.tiktok.com${u.pathname.replace(/\/+$/, "")}` : null;
	} catch {
		return null;
	}
}

/**
 * Completes the metadata of a single TikTok video (title = caption, channel = author, thumbnail).
 * Same contract as YouTubeMetaResolver: `resolve(info, { force })` -> items | null. It never rejects and
 * never overwrites what is declared (applyDefinition only fills empty fields).
 *
 * Lists are not looked up (their items have no known canonical url).
 * oEmbed thumbnail urls are signed and expire: the cache is short (6 h by default).
 */
export class TikTokMetaResolver {
	#oembed;
	#cache;
	#ttlMs;
	#required;

	/**
	 * @param {object} [options]
	 * @param {TikTokOEmbed} [options.oembed]
	 * @param {{ get(key): any, set(key, value, ttlMs): void }|null} [options.cache]
	 * @param {number} [options.ttlMs]
	 * @param {string[]} [options.required] Fields that must not stay empty (the oEmbed call is skipped when all are filled).
	 */
	constructor({ oembed = new TikTokOEmbed(), cache = null, ttlMs = 6 * HOUR, required = ["title", "thumbnail"] } = {}) {
		this.#oembed = oembed;
		this.#cache = cache;
		this.#ttlMs = ttlMs;
		this.#required = required;
	}

	async resolve(info, { force = false } = {}) {
		if (info.provider !== "tiktok" || info.isPlaylist) return null;
		const declared = fieldsOf(info);
		if (!force && this.#required.every((field) => !isEmpty(declared[field]))) return null;
		const url = canonicalUrl(info);
		if (!url) return null;
		const key = `oembed:v1:${info.videoId}`;
		let meta = this.#cache?.get(key);
		if (!meta) {
			try {
				meta = await this.#oembed.get(url);
			} catch (error) {
				console.warn("[TikTokMetaResolver] oEmbed failed:", error.message);
				return null;
			}
			this.#cache?.set(key, meta, this.#ttlMs);
		}
		return [{ id: info.videoId, ...declared, ...Object.fromEntries(FIELDS.filter((f) => !isEmpty(meta[f]) && isEmpty(declared[f])).map((f) => [f, meta[f]])) }];
	}
}
