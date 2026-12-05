// Tests de ThumbnailService : tout est dans ce fichier (aucun helper externe, pas besoin de jsdom).
// Adapte uniquement ce chemin d'import si besoin (ex. vers la version buildée).
import {describe, expect, it, vi} from "vitest";
import {ThumbnailService} from "../../src/ui/ThumbnailService.js";

const OK = "https://cdn.test/ok.jpg";
const DEAD = "https://cdn.test/dead.jpg";

/**
 * Fabrique d'images factices, injectée via `createImage`.
 *
 * outcome(url) décide de ce qui arrive après l'assignation de `src` :
 *   "load"   -> onload part dans un microtask
 *   "error"  -> onerror part dans un microtask
 *   "manual" -> rien ne part : le test appelle image.load() / image.fail() lui-même
 */
function makeFactory(outcome = (url) => (url.includes("dead") ? "error" : "load")) {
    const images = [];

    const createImage = vi.fn(() => {
        const image = {
            onload: null,
            onerror: null,
            _src: "",
            get src() {
                return this._src;
            },
            set src(value) {
                this._src = value;
                const result = outcome(value);
                if (result === "load") queueMicrotask(() => this.onload?.());
                else if (result === "error") queueMicrotask(() => this.onerror?.());
            },
            load() {
                this.onload?.();
            },
            fail() {
                this.onerror?.();
            }
        };
        images.push(image);
        return image;
    });

    const requests = () => images.map((image) => image.src);
    const requestsFor = (url) => requests().filter((u) => u === url);

    return {createImage, images, requests, requestsFor};
}

const service = (factory) => new ThumbnailService({createImage: factory.createImage});

describe("ThumbnailService : résultat", () => {
    it("renvoie l'URL quand l'image se charge", async () => {
        const svc = service(makeFactory());
        await expect(svc.resolve(OK)).resolves.toBe(OK);
    });

    it("renvoie l'URL telle quelle, sans la modifier", async () => {
        const url = "https://cdn.test/a b.jpg?x=1&y=2#frag";
        const svc = service(makeFactory());
        await expect(svc.resolve(url)).resolves.toBe(url);
    });

    it("renvoie null quand l'image est cassée", async () => {
        const svc = service(makeFactory());
        await expect(svc.resolve(DEAD)).resolves.toBeNull();
    });

    it("ne rejette jamais, même sur une image cassée", async () => {
        const svc = service(makeFactory());
        const [result] = await Promise.allSettled([svc.resolve(DEAD)]);
        expect(result).toEqual({status: "fulfilled", value: null});
    });

    it("ne résout pas avant que l'image ait répondu", async () => {
        const factory = makeFactory(() => "manual");
        const svc = service(factory);
        let settled = false;

        const promise = svc.resolve(OK).then((value) => {
            settled = true;
            return value;
        });
        await Promise.resolve();
        await Promise.resolve();
        expect(settled).toBe(false);

        factory.images[0].load();
        await expect(promise).resolves.toBe(OK);
        expect(settled).toBe(true);
    });

    it("gère une image qui répond de façon synchrone (handlers posés avant src)", async () => {
        const createImage = () => ({
            set src(_value) {
                this.onload(); // si onload n'était pas déjà assigné, ceci lèverait
            }
        });
        const svc = new ThumbnailService({createImage});
        await expect(svc.resolve(OK)).resolves.toBe(OK);
    });

    it("assigne src avec l'URL demandée", async () => {
        const factory = makeFactory();
        await service(factory).resolve(OK);
        expect(factory.requests()).toEqual([OK]);
    });
});

describe("ThumbnailService : entrées vides", () => {
    it.each([[""], [null], [undefined], [0], [false]])(
        "renvoie null sans créer d'image pour %j",
        async (value) => {
            const factory = makeFactory();
            const svc = service(factory);

            await expect(svc.resolve(value)).resolves.toBeNull();

            expect(factory.createImage).not.toHaveBeenCalled();
        }
    );

    it("ne met pas les entrées vides en cache : une vraie URL fonctionne ensuite", async () => {
        const factory = makeFactory();
        const svc = service(factory);

        await svc.resolve("");
        await expect(svc.resolve(OK)).resolves.toBe(OK);
        expect(factory.requestsFor(OK)).toHaveLength(1);
    });
});

describe("ThumbnailService : cache et dédoublonnage", () => {
    it("renvoie la même promesse pour une même URL", () => {
        const svc = service(makeFactory());
        expect(svc.resolve(OK)).toBe(svc.resolve(OK));
    });

    it("ne charge qu'une fois une URL demandée plusieurs fois en parallèle", async () => {
        const factory = makeFactory();
        const svc = service(factory);

        const results = await Promise.all(Array.from({length: 20}, () => svc.resolve(OK)));

        expect(results).toEqual(Array(20).fill(OK));
        expect(factory.requestsFor(OK)).toHaveLength(1);
    });

    it("tous les appelants en attente reçoivent le résultat (succès)", async () => {
        const factory = makeFactory(() => "manual");
        const svc = service(factory);

        const a = svc.resolve(OK);
        const b = svc.resolve(OK);
        expect(factory.createImage).toHaveBeenCalledTimes(1);

        factory.images[0].load();

        await expect(Promise.all([a, b])).resolves.toEqual([OK, OK]);
    });

    it("tous les appelants en attente reçoivent le résultat (échec)", async () => {
        const factory = makeFactory(() => "manual");
        const svc = service(factory);

        const a = svc.resolve(DEAD);
        const b = svc.resolve(DEAD);
        factory.images[0].fail();

        await expect(Promise.all([a, b])).resolves.toEqual([null, null]);
        expect(factory.createImage).toHaveBeenCalledTimes(1);
    });

    it("met en cache un succès : pas de nouvelle image après coup", async () => {
        const factory = makeFactory();
        const svc = service(factory);

        await svc.resolve(OK);
        await svc.resolve(OK);
        await svc.resolve(OK);

        expect(factory.requestsFor(OK)).toHaveLength(1);
    });

    it("met en cache un ÉCHEC : une URL morte n'est demandée qu'une fois", async () => {
        const factory = makeFactory();
        const svc = service(factory);

        await svc.resolve(DEAD);
        await svc.resolve(DEAD);
        await svc.resolve(DEAD);

        expect(factory.requestsFor(DEAD)).toHaveLength(1);
    });

    it("l'échec est définitif pour la durée de vie du service (pas de nouvel essai)", async () => {
        let mode = "error";
        const factory = makeFactory(() => mode);
        const svc = service(factory);

        await expect(svc.resolve(OK)).resolves.toBeNull();

        mode = "load"; // le CDN "revient" : le service ne retente pas
        await expect(svc.resolve(OK)).resolves.toBeNull();
        expect(factory.requestsFor(OK)).toHaveLength(1);
    });

    it("un redessin de panel simulé (N appels successifs) ne génère qu'une requête par URL", async () => {
        const factory = makeFactory();
        const svc = service(factory);
        const urls = [OK, DEAD, "https://cdn.test/other.jpg"];

        for (let render = 0; render < 5; render++) {
            await Promise.all(urls.map((u) => svc.resolve(u)));
        }

        expect(factory.createImage).toHaveBeenCalledTimes(3);
        urls.forEach((u) => expect(factory.requestsFor(u)).toHaveLength(1));
    });
});

describe("ThumbnailService : indépendance", () => {
    it("une URL cassée n'affecte pas les autres", async () => {
        const svc = service(makeFactory());

        const [ok, dead, ok2] = await Promise.all([
            svc.resolve(OK),
            svc.resolve(DEAD),
            svc.resolve("https://cdn.test/ok-2.jpg")
        ]);

        expect(ok).toBe(OK);
        expect(dead).toBeNull();
        expect(ok2).toBe("https://cdn.test/ok-2.jpg");
    });

    it("des URLs différentes créent chacune leur image", async () => {
        const factory = makeFactory();
        const svc = service(factory);

        await svc.resolve("https://cdn.test/a.jpg");
        await svc.resolve("https://cdn.test/b.jpg");

        expect(factory.requests()).toEqual(["https://cdn.test/a.jpg", "https://cdn.test/b.jpg"]);
    });

    it("deux instances ont des caches séparés", async () => {
        const factory = makeFactory();
        const a = service(factory);
        const b = service(factory);

        await a.resolve(OK);
        await b.resolve(OK);

        expect(factory.requestsFor(OK)).toHaveLength(2);
    });

    it("un échec dans une instance n'est pas partagé avec une autre", async () => {
        let mode = "error";
        const factory = makeFactory(() => mode);
        const a = service(factory);
        const b = service(factory);

        await expect(a.resolve(OK)).resolves.toBeNull();
        mode = "load";
        await expect(b.resolve(OK)).resolves.toBe(OK);
    });
});

describe("ThumbnailService : fabrique d'image", () => {
    it("expose createImage (injectable)", () => {
        const createImage = () => ({});
        expect(new ThumbnailService({createImage}).createImage).toBe(createImage);
    });

    it("par défaut, utilise le constructeur global Image", async () => {
        const instances = [];
        class FakeImage {
            set src(value) {
                this._src = value;
                instances.push(this);
                queueMicrotask(() => this.onload?.());
            }

            get src() {
                return this._src;
            }
        }

        vi.stubGlobal("Image", FakeImage);
        try {
            const svc = new ThumbnailService();
            await expect(svc.resolve(OK)).resolves.toBe(OK);
            expect(instances).toHaveLength(1);
            expect(instances[0].src).toBe(OK);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("crée une image par URL distincte via la fabrique injectée", async () => {
        const factory = makeFactory();
        const svc = service(factory);

        await Promise.all([svc.resolve(OK), svc.resolve(DEAD), svc.resolve(OK)]);

        expect(factory.createImage).toHaveBeenCalledTimes(2);
    });
});