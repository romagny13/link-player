/**
 * Fullscreen: the policy (a mode), the permission of an iframe, and the (prefixed) Fullscreen API on an element.
 *
 * Modes (what the region does about fullscreen):
 *   "native"  the embed keeps its own fullscreen button (the iframe alone goes fullscreen: nothing of ours is visible).
 *   "host"    the iframe loses its fullscreen permission (its own button disappears) and FullscreenBehavior adds a
 *             button that puts the region ELEMENT in fullscreen: the panel and the controls stay visible.
 *   "off"     no fullscreen at all (the iframe loses its permission, no button of ours).
 */
export const FULLSCREEN_MODES = Object.freeze({NATIVE: "native", HOST: "host", OFF: "off"});
const VALID = new Set(Object.values(FULLSCREEN_MODES));

/**
 * @param value     "native" | "host" | "off", or a boolean (true = "native", false = "off"); "false" / "0" / "none" = "off".
 * @param fallback  returned when `value` is undefined / null / "".
 * @throws {TypeError} on any other value.
 */
export function toFullscreenMode(value, fallback = undefined) {
    if (value === undefined || value === null || value === "") return fallback;
    if (value === true) return FULLSCREEN_MODES.NATIVE;
    if (value === false) return FULLSCREEN_MODES.OFF;
    const text = String(value).trim().toLowerCase();
    if (text === "true" || text === "1") return FULLSCREEN_MODES.NATIVE;
    if (text === "false" || text === "0" || text === "none") return FULLSCREEN_MODES.OFF;
    if (VALID.has(text)) return text;
    throw new TypeError(`Invalid fullscreen '${value}': expected "native", "host" or "off".`);
}

// ───────── iframe permission ─────────

const splitAllow = (allow) => String(allow ?? "").split(";").map((s) => s.trim()).filter(Boolean);
const isFullscreenToken = (token) => /^fullscreen(\s|$)/.test(token);

/** The `allow` list of an iframe without its "fullscreen" entry. */
export function stripFullscreenFromAllow(allow) {
    return splitAllow(allow).filter((token) => !isFullscreenToken(token)).join("; ");
}

/**
 * Removes the fullscreen permission of an existing iframe (`allowfullscreen` and "fullscreen" in `allow`).
 * A new permission only applies at the next navigation of the iframe: the caller reloads it when this returns true.
 * @returns {boolean} true when something was removed.
 */
export function restrictIframeFullscreen(iframe) {
    let changed = false;
    if (iframe.hasAttribute("allowfullscreen")) {
        iframe.removeAttribute("allowfullscreen");
        changed = true;
    }
    const allow = iframe.getAttribute("allow");
    if (allow !== null) {
        const stripped = stripFullscreenFromAllow(allow);
        if (stripped !== splitAllow(allow).join("; ")) {
            iframe.setAttribute("allow", stripped);
            changed = true;
        }
    }
    return changed;
}

// ───────── Fullscreen API on an element (webkit prefix for Safari) ─────────

export const fullscreenElement = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;

/** false on iPhone Safari (only <video> elements can go fullscreen there) and where the page forbids it. */
export function canFullscreen(element) {
    const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? false;
    return enabled && Boolean(element.requestFullscreen ?? element.webkitRequestFullscreen);
}

/** @returns {Promise<void>} rejects when the browser refuses (no user gesture...). */
export async function enterFullscreen(element) {
    const request = element.requestFullscreen ?? element.webkitRequestFullscreen;
    await request.call(element);
}

export async function leaveFullscreen() {
    const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
    if (exit && fullscreenElement()) await exit.call(document);
}

/** YouTube keeps its fullscreen button even without the iframe permission: fs=0 removes it. */
export function withYouTubeFsOff(src) {
    try {
        const url = new URL(src, location.href);
        url.searchParams.set("fs", "0");
        return url.href;
    } catch {
        return src;
    }
}
