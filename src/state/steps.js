import { AUTOPLAY_MODES } from "../utils/helpers.js";

/** Retrieves the target of a saved state: first by key, then by videoId (more reliable than an index). */
function locate(region, { key, videoId, index }) {
    const info = region.get(key);
    if (info) {
        if (!info.isPlaylist) return { key: info.key };
        const byId = videoId ? info.videos.findIndex((v) => v.videoId === videoId) : -1;
        return { key: info.key, index: byId >= 0 ? byId : index };
    }
    if (!videoId) return null;
    for (const candidate of region.infos) {
        if (!candidate.isPlaylist) {
            if (candidate.videoId === videoId) return { key: candidate.key };
            continue;
        }
        const i = candidate.videos.findIndex((v) => v.videoId === videoId);
        if (i >= 0) return { key: candidate.key, index: i };
    }
    return null;
}

export const restoreSavedStep = ({ saved, region }) => {
    const target = saved && locate(region, saved);
    return target ? { mode: "restore", reason: "saved", ...target } : null;
};

export const showOnInitStep = ({ region }) => {
    const info = region.infos.find((i) => i.showOnInit);
    return info ? {
        mode: "navigate", reason: "showOnInit", key: info.key, index: info.index,
        autoplay: info.autoplay === AUTOPLAY_MODES.INIT
    } : null;
};

/**
 * Displays a target only once (new episode...), then passes control to subsequent steps.
 * @param {(region) => {key, index?, token, autoplay?}|null} pick
 * `token` identifies the event: as long as it has already been seen, the step does nothing; a new token reactivates it.
 */
export const showOnceStep = (pick) => ({ region, service }) => {
    const target = pick(region);
    if (!target?.token || service.hasSeen(region, target.token)) return null;
    return {
        mode: "navigate", reason: "showOnce", token: target.token,
        key: target.key, index: target.index, autoplay: Boolean(target.autoplay)
    };
};