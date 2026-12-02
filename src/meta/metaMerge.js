import {VideoInfo} from "../models/VideoInfo.js";
import {isEmpty, toAutoplayMode, toFormat} from "../utils/helpers.js";
import {PlaylistInfo} from "../models/PlaylistInfo.js";

const text = (declared, fallback) => (isEmpty(declared) ? fallback ?? "" : declared);
const fill = (declared, fallback) => (isEmpty(declared) && !isEmpty(fallback) ? fallback : declared);

export function applyItems(info, items) {
    const current = info.videos;
    const videos = items
        .map((item, i) => {
            // the id of the item, else the one the list / the existing video already has; a playlist whose ids
            // are unknown gets a placeholder id: playback goes by index, not by id
            const id = [item.id, info.videoIds?.[i], current[i]?.videoId].find((v) => !isEmpty(v))
                ?? (info.playlistId ? `${info.playlistId}#${i}` : null);
            if (isEmpty(id)) return null;

            const old = current[i]?.videoId === id ? current[i] : current.find((v) => v.videoId === id);
            return new VideoInfo({
                provider: info.provider,
                target: info.target,
                videoId: id,
                autoplay: old ? old.autoplay : toAutoplayMode(item.autoplay),
                startSeconds: fill(old?.startSeconds, item.startSeconds),
                title: text(old?.title, item.title),
                description: text(old?.description, item.description),
                channel: text(old?.channel, item.channel),
                channelUrl: text(old?.channelUrl, item.channelUrl),
                thumbnail: text(old?.thumbnail, item.thumbnail),
                duration: fill(old?.duration, item.duration),
                showOnInit: fill(old?.showOnInit, item.showOnInit),
                key: fill(old?.key, item.key),
                extra: fill(old?.extra, item.extra) ?? null,
                format: old ? old.format : (toFormat(item.format) ?? info.format)
            });
        })
        .filter(Boolean);
    info.setVideos(videos);
}

export function applyDefinition(info, definition) {
    if (!definition) return false;
    if (!info.isPlaylist) return info.fillMissing(definition);
    const items = definition.videos;
    if (!items?.length) return false;
    applyItems(info, items);
    return true;
}

export function resolveDefinition(definitions, info) {
    if (typeof definitions === "function") return definitions(info) ?? null;
    return definitions?.[info.key] ?? null;
}