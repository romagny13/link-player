
import { describe, it, expect, vi, beforeEach } from "vitest";
import { StateService } from "../../src/state/StateService.js";
import { restoreSavedStep, showOnInitStep } from "../../src/state/steps.js";

// Mock léger de toIndex
vi.mock("../utils/items.js", () => ({
    toIndex: (i) => (Number.isInteger(i) && i >= 0 ? i : 0),
}));

function createStore(initial = {}) {
    const data = { ...initial };
    return {
        get: vi.fn((k) => data[k]),
        set: vi.fn((k, v) => {
            data[k] = v;
        }),
        remove: vi.fn((k) => {
            delete data[k];
        }),
        _data: data,
    };
}

function createRegion(overrides = {}) {
    return {
        name: "main",
        infos: [],
        get: vi.fn(),
        restore: vi.fn().mockReturnValue(true),
        navigate: vi.fn(),
        isCurrent: vi.fn().mockReturnValue(false),
        currentIndex: 0,
        afterNavigate: vi.fn((cb) => {
            // retourne une fonction d'unsubscribe
            return vi.fn();
        }),
        report: vi.fn(),
        ...overrides,
    };
}

describe("StateService", () => {
    let store;
    let service;

    beforeEach(() => {
        store = createStore();
        service = new StateService({ store });
    });

    describe("constructor", () => {
        it("throw si store manquant", () => {
            expect(() => new StateService({})).toThrow(TypeError);
        });

        it("enabled par défaut à true", () => {
            expect(service.enabled).toBe(true);
        });
    });

    describe("read", () => {
        it("retourne null si disabled", () => {
            service = new StateService({ store, enabled: false });
            store.set("state:main", { key: "v1", index: 0 });
            expect(service.read(createRegion())).toBeNull();
        });

        it("retourne null si rien en store", () => {
            expect(service.read(createRegion())).toBeNull();
        });

        it("normalise videoId et index", () => {
            store.set("state:main", {
                key: "pl1",
                videoId: "PL123#3", // id invalide → null
                index: -1,
            });
            expect(service.read(createRegion())).toEqual({
                key: "pl1",
                videoId: null,
                index: 0,
            });
        });

        it("conserve un videoId valide", () => {
            store.set("state:main", {
                key: "v1",
                videoId: "abc123",
                index: 2,
            });
            expect(service.read(createRegion())).toEqual({
                key: "v1",
                videoId: "abc123",
                index: 2,
            });
        });
    });

    describe("clear", () => {
        it("supprime la clé state:name", () => {
            const region = createRegion({ name: "sidebar" });
            store.set("state:sidebar", { key: "v1" });
            service.clear(region);
            expect(store.remove).toHaveBeenCalledWith("state:sidebar");
        });
    });

    describe("hasSeen / markSeen", () => {
        it("hasSeen retourne false si disabled", () => {
            service = new StateService({ store, enabled: false });
            expect(service.hasSeen(createRegion(), "tok")).toBe(false);
        });

        it("markSeen puis hasSeen", () => {
            const region = createRegion({ name: "main" });
            expect(service.hasSeen(region, "ep-1")).toBe(false);
            service.markSeen(region, "ep-1");
            expect(service.hasSeen(region, "ep-1")).toBe(true);
            expect(store.set).toHaveBeenCalledWith("seen:main", ["ep-1"]);
        });

        it("limite à MAX_SEEN (50) et déduplique", () => {
            const region = createRegion({ name: "main" });
            for (let i = 0; i < 60; i++) {
                service.markSeen(region, `t${i}`);
            }
            const seen = store.get("seen:main");
            expect(seen).toHaveLength(50);
            expect(seen[0]).toBe("t10");
            expect(seen[49]).toBe("t59");
        });
    });

    describe("initialize", () => {
        it("applique le premier step qui retourne une décision", () => {
            const region = createRegion({
                name: "main",
                infos: [{ key: "init", showOnInit: true, index: 0 }],
                get: vi.fn().mockReturnValue({ key: "init", isPlaylist: false }),
            });
            // restoreSavedStep ne trouve rien → showOnInitStep doit gagner
            const decision = service.initialize(region);
            expect(decision).toMatchObject({
                mode: "navigate",
                reason: "showOnInit",
                key: "init",
            });
            expect(region.navigate).toHaveBeenCalled();
        });

        it("marque le token comme vu si présent", () => {
            const markSeenSpy = vi.spyOn(StateService.prototype, "markSeen");
            // ou: const markSeenSpy = vi.spyOn(service, "markSeen") APRÈS création

            const customStep = () => ({
                mode: "navigate",
                reason: "showOnce",
                key: "v1",
                token: "once-1",
            });

            service = new StateService({ store, steps: [customStep] });
            // re-spy après reconstruction si tu spy sur l'instance
            const markSeenSpyOnInstance = vi.spyOn(service, "markSeen");

            const region = createRegion({
                get: vi.fn().mockReturnValue({ key: "v1", isPlaylist: false }),
                isCurrent: vi.fn().mockReturnValue(false),
                navigate: vi.fn(),
            });

            service.initialize(region);

            expect(region.get).toHaveBeenCalledWith("v1");
            expect(region.navigate).toHaveBeenCalled();
            expect(markSeenSpyOnInstance).toHaveBeenCalledWith(region, "once-1");
        });

        it("continue au step suivant si une erreur est levée", () => {
            const badStep = () => {
                throw new Error("boom");
            };
            const goodStep = () => ({
                mode: "navigate",
                reason: "showOnInit",
                key: "v1",
            });
            service = new StateService({ store, steps: [badStep, goodStep] });
            const region = createRegion({
                get: vi.fn().mockReturnValue({ key: "v1", isPlaylist: false }),
                report: vi.fn(),
            });
            const decision = service.initialize(region);
            expect(region.report).toHaveBeenCalled();
            expect(decision.reason).toBe("showOnInit");
        });

        it("retourne null si aucun step ne produit de décision", () => {
            const region = createRegion({ infos: [] });
            expect(service.initialize(region)).toBeNull();
        });
    });

    describe("track / untrack / dispose", () => {
        it("s'abonne via afterNavigate", () => {
            const region = createRegion();
            service.track(region);
            expect(region.afterNavigate).toHaveBeenCalledTimes(1);
            // second track ignoré
            service.track(region);
            expect(region.afterNavigate).toHaveBeenCalledTimes(1);
        });

        it("untrack appelle l'unsubscribe", () => {
            const off = vi.fn();
            const region = createRegion({
                afterNavigate: vi.fn(() => off),
            });
            service.track(region);
            service.untrack(region);
            expect(off).toHaveBeenCalled();
        });

        it("dispose nettoie tous les trackers", () => {
            const off1 = vi.fn();
            const off2 = vi.fn();
            const r1 = createRegion({ name: "a", afterNavigate: () => off1 });
            const r2 = createRegion({ name: "b", afterNavigate: () => off2 });
            service.track(r1);
            service.track(r2);
            service.dispose();
            expect(off1).toHaveBeenCalled();
            expect(off2).toHaveBeenCalled();
        });
    });

    describe("#save (via track)", () => {
        it("n'enregistre pas les reasons NOT_SAVED", () => {
            let saveCb;
            const region = createRegion({
                afterNavigate: (cb) => {
                    saveCb = cb;
                    return vi.fn();
                },
            });
            service.track(region);

            saveCb({
                info: { key: "v1" },
                index: 0,
                item: { videoId: "abc" },
                reason: "meta",
            });
            expect(store.set).not.toHaveBeenCalled();
        });

        it("enregistre un nouvel état", () => {
            let saveCb;
            const region = createRegion({
                name: "main",
                afterNavigate: (cb) => {
                    saveCb = cb;
                    return vi.fn();
                },
            });
            service.track(region);

            saveCb({
                info: { key: "v1", videoIds: ["abc"] },
                index: 0,
                item: { videoId: "abc" },
                reason: "user",
            });
            expect(store.set).toHaveBeenCalledWith("state:main", {
                key: "v1",
                videoId: "abc",
                index: 0,
            });
        });

        it("n'écrit pas si l'état n'a pas changé", () => {
            store.set("state:main", { key: "v1", videoId: "abc", index: 0 });
            let saveCb;
            const region = createRegion({
                name: "main",
                afterNavigate: (cb) => {
                    saveCb = cb;
                    return vi.fn();
                },
            });
            service.track(region);

            store.set.mockClear();
            saveCb({
                info: { key: "v1" },
                index: 0,
                item: { videoId: "abc" },
                reason: "user",
            });
            expect(store.set).not.toHaveBeenCalled();
        });
    });
});
