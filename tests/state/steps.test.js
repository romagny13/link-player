import { describe, it, expect, vi, beforeEach } from "vitest";
import { AUTOPLAY_MODES } from "../../src/utils/helpers.js";
import { restoreSavedStep, showOnInitStep, showOnceStep } from "../../src/state/steps.js";

// --- Helpers de mock ---
function makeRegion(infos = [], getMap = {}) {
    const infosList = infos.map((info, i) => ({
        key: info.key ?? `key-${i}`,
        isPlaylist: !!info.isPlaylist,
        videoId: info.videoId,
        videos: info.videos ?? [],
        showOnInit: !!info.showOnInit,
        autoplay: info.autoplay,
        index: info.index ?? 0,
        ...info,
    }));

    return {
        infos: infosList,
        get: vi.fn((key) => getMap[key] ?? infosList.find((i) => i.key === key) ?? null),
    };
}

describe("restoreSavedStep", () => {
    it("retourne null si saved est falsy", () => {
        const region = makeRegion();
        expect(restoreSavedStep({ saved: null, region })).toBeNull();
        expect(restoreSavedStep({ saved: undefined, region })).toBeNull();
    });

    it("retrouve par key (vidéo simple)", () => {
        const region = makeRegion(
            [{ key: "v1", videoId: "abc", isPlaylist: false }],
            { v1: { key: "v1", isPlaylist: false, videoId: "abc" } }
        );
        const result = restoreSavedStep({
            saved: { key: "v1", videoId: "abc", index: 0 },
            region,
        });
        expect(result).toEqual({ mode: "restore", reason: "saved", key: "v1" });
    });

    it("retrouve une playlist par key + videoId", () => {
        const region = makeRegion(
            [
                {
                    key: "pl1",
                    isPlaylist: true,
                    videos: [{ videoId: "a" }, { videoId: "b" }, { videoId: "c" }],
                },
            ],
            {
                pl1: {
                    key: "pl1",
                    isPlaylist: true,
                    videos: [{ videoId: "a" }, { videoId: "b" }, { videoId: "c" }],
                },
            }
        );
        const result = restoreSavedStep({
            saved: { key: "pl1", videoId: "b", index: 0 },
            region,
        });
        expect(result).toEqual({
            mode: "restore",
            reason: "saved",
            key: "pl1",
            index: 1,
        });
    });

    it("fallback sur index si videoId introuvable dans la playlist", () => {
        const region = makeRegion(
            [
                {
                    key: "pl1",
                    isPlaylist: true,
                    videos: [{ videoId: "a" }, { videoId: "b" }],
                },
            ],
            {
                pl1: {
                    key: "pl1",
                    isPlaylist: true,
                    videos: [{ videoId: "a" }, { videoId: "b" }],
                },
            }
        );
        const result = restoreSavedStep({
            saved: { key: "pl1", videoId: "zzz", index: 1 },
            region,
        });
        expect(result).toEqual({
            mode: "restore",
            reason: "saved",
            key: "pl1",
            index: 1,
        });
    });

    it("cherche par videoId dans toute la région si key inconnue", () => {
        const region = makeRegion([
            { key: "v1", videoId: "abc", isPlaylist: false },
            {
                key: "pl1",
                isPlaylist: true,
                videos: [{ videoId: "x" }, { videoId: "y" }],
            },
        ]);
        const result = restoreSavedStep({
            saved: { key: "inconnu", videoId: "y", index: 0 },
            region,
        });
        expect(result).toEqual({
            mode: "restore",
            reason: "saved",
            key: "pl1",
            index: 1,
        });
    });

    it("retourne null si rien n'est trouvé", () => {
        const region = makeRegion([{ key: "v1", videoId: "abc" }]);
        expect(
            restoreSavedStep({
                saved: { key: "zzz", videoId: "unknown" },
                region,
            })
        ).toBeNull();
    });
});

describe("showOnInitStep", () => {
    it("retourne null si aucun item n'a showOnInit", () => {
        const region = makeRegion([{ key: "v1", showOnInit: false }]);
        expect(showOnInitStep({ region })).toBeNull();
    });

    it("retourne une décision navigate pour l'item showOnInit", () => {
        const region = makeRegion([
            { key: "v1", showOnInit: false },
            {
                key: "v2",
                showOnInit: true,
                index: 2,
                autoplay: AUTOPLAY_MODES.INIT,
            },
        ]);
        expect(showOnInitStep({ region })).toEqual({
            mode: "navigate",
            reason: "showOnInit",
            key: "v2",
            index: 2,
            autoplay: true,
        });
    });

    it("autoplay est false si ce n'est pas AUTOPLAY_MODES.INIT", () => {
        const region = makeRegion([
            {
                key: "v1",
                showOnInit: true,
                index: 0,
                autoplay: "never",
            },
        ]);
        expect(showOnInitStep({ region }).autoplay).toBe(false);
    });
});

describe("showOnceStep", () => {
    const service = {
        hasSeen: vi.fn(),
    };

    beforeEach(() => {
        service.hasSeen.mockReset();
    });

    it("retourne null si pick ne trouve rien", () => {
        const step = showOnceStep(() => null);
        expect(step({ region: {}, service })).toBeNull();
    });

    it("retourne null si pas de token", () => {
        const step = showOnceStep(() => ({ key: "v1" }));
        expect(step({ region: {}, service })).toBeNull();
    });

    it("retourne null si le token a déjà été vu", () => {
        service.hasSeen.mockReturnValue(true);
        const step = showOnceStep(() => ({
            key: "v1",
            token: "ep-42",
            index: 0,
        }));
        expect(step({ region: { name: "r1" }, service })).toBeNull();
        expect(service.hasSeen).toHaveBeenCalledWith({ name: "r1" }, "ep-42");
    });

    it("retourne une décision navigate si le token est nouveau", () => {
        service.hasSeen.mockReturnValue(false);
        const step = showOnceStep(() => ({
            key: "v1",
            token: "ep-42",
            index: 3,
            autoplay: true,
        }));
        expect(step({ region: { name: "r1" }, service })).toEqual({
            mode: "navigate",
            reason: "showOnce",
            token: "ep-42",
            key: "v1",
            index: 3,
            autoplay: true,
        });
    });

    it("autoplay est Boolean(target.autoplay)", () => {
        service.hasSeen.mockReturnValue(false);
        const step = showOnceStep(() => ({
            key: "v1",
            token: "t1",
            autoplay: 1,
        }));
        expect(step({ region: {}, service }).autoplay).toBe(true);
    });
});

