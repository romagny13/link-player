// @vitest-environment jsdom
// Tests d'ItemRenderer : tout est dans ce fichier. Aucun vi.mock : on injecte un faux
// ThumbnailService, et pour le service par défaut on remplace seulement le global `Image`.
import {afterEach, describe, expect, it, vi} from "vitest";
import {ItemRenderer} from "../../src/index.js";

const OK = "https://cdn.test/ok.jpg";
const DEAD = "https://cdn.test/dead.jpg";

/** Faux ThumbnailService : résout l'URL, ou null si elle contient "dead". */
const fakeThumbs = (impl = async (url) => (url.includes("dead") ? null : url)) => ({
    resolve: vi.fn(impl)
});

const render = (item, {index = 0, current = false, thumbnails = fakeThumbs()} = {}) =>
    new ItemRenderer(thumbnails).render(item, index, current);

const thumbOf = (row) => row.querySelector(".lp-thumb");
const settled = (row) => vi.waitFor(() => expect(thumbOf(row).dataset.state).not.toBe("loading"));

function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return {promise, resolve, reject};
}

/** Remplace le global Image (utilisé par le ThumbnailService par défaut). Renvoie les URLs demandées. */
function stubImage(outcome = (url) => (url.includes("dead") ? "error" : "load")) {
    const requested = [];

    class FakeImage {
        set src(value) {
            this._src = value;
            requested.push(value);
            queueMicrotask(() => (outcome(value) === "load" ? this.onload?.() : this.onerror?.()));
        }

        get src() {
            return this._src;
        }
    }

    vi.stubGlobal("Image", FakeImage);
    return requested;
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("ItemRenderer : structure d'une ligne", () => {
    it("rend un item sans miniature avec son numéro", () => {
        const row = render({title: "Ma vidéo", channel: "Chaîne"}, {index: 2});

        expect(row.className).toBe("lp-item");
        expect(row.dataset.index).toBe("2");
        expect(row.querySelector(".lp-title").textContent).toBe("Ma vidéo");
        expect(row.querySelector(".lp-chan").textContent).toBe("Chaîne");
        expect(row.querySelector(".lp-num").textContent).toBe("03");
        expect(row.querySelector(".lp-thumb")).toBeNull();
    });

    it("expose les attributs d'accessibilité et le title", () => {
        const row = render({title: "Ma vidéo"});

        expect(row.getAttribute("role")).toBe("button");
        expect(row.tabIndex).toBe(0);
        expect(row.title).toBe("Ma vidéo");
    });

    it("range le titre puis la chaîne dans .lp-info", () => {
        const row = render({title: "T", channel: "C"});

        const info = row.querySelector(".lp-info");
        expect([...info.children].map((c) => c.className)).toEqual(["lp-title", "lp-chan"]);
    });

    it.each([
        [0, "01"],
        [8, "09"],
        [9, "10"],
        [98, "99"],
        [99, "100"]
    ])("numéro de l'index %i -> %s", (index, expected) => {
        const row = render({title: "t"}, {index});
        expect(row.querySelector(".lp-num").textContent).toBe(expected);
    });

    it("sans chaîne : pas de .lp-chan", () => {
        const row = render({title: "T"});
        expect(row.querySelector(".lp-chan")).toBeNull();
    });

    it("renvoie un <div> détaché du document", () => {
        const row = render({title: "T"});
        expect(row).toBeInstanceOf(HTMLDivElement);
        expect(row.parentNode).toBeNull();
    });

    it("ne modifie pas l'item reçu", () => {
        const item = Object.freeze({title: "T", channel: "C", thumbnail: OK});
        expect(() => render(item)).not.toThrow();
        expect(item).toEqual({title: "T", channel: "C", thumbnail: OK});
    });

    it("deux rendus du même item donnent deux éléments distincts", () => {
        const renderer = new ItemRenderer(fakeThumbs());
        const a = renderer.render({title: "T"}, 0);
        const b = renderer.render({title: "T"}, 0);
        expect(a).not.toBe(b);
        expect(a.outerHTML).toBe(b.outerHTML);
    });

    it("peut être construit sans argument (ThumbnailService par défaut)", () => {
        const row = new ItemRenderer().render({title: "T"}, 0);
        expect(row.querySelector(".lp-title").textContent).toBe("T");
    });
});

describe("ItemRenderer : item courant", () => {
    it("marque l'item courant", () => {
        const row = render({title: "X"}, {current: true});

        expect(row.hasAttribute("data-current")).toBe(true);
        expect(row.getAttribute("aria-current")).toBe("true");
    });

    it("ne marque pas un item non courant", () => {
        const row = render({title: "X"}, {current: false});

        expect(row.hasAttribute("data-current")).toBe(false);
        expect(row.hasAttribute("aria-current")).toBe(false);
    });

    it("n'est pas courant par défaut (3e argument omis)", () => {
        const row = new ItemRenderer(fakeThumbs()).render({title: "X"}, 0);
        expect(row.hasAttribute("data-current")).toBe(false);
    });

    it("un item courant sans miniature garde son .lp-num (support du repère)", () => {
        const row = render({title: "X"}, {index: 4, current: true});
        expect(row.querySelector(".lp-num").textContent).toBe("05");
    });
});

describe("ItemRenderer : titre", () => {
    it.each([[{}], [{title: ""}], [{title: null}], [{title: undefined}]])(
        "titre absent %j -> 'Video N'",
        (item) => {
            const row = render(item, {index: 4});

            expect(row.querySelector(".lp-title").textContent).toBe("Video 5");
            expect(row.title).toBe("Video 5");
        }
    );

    it("décode les entités HTML (textContent et attribut title)", () => {
        const row = render({title: "À la Recherche de l&#8217;Amour Perdu"});

        expect(row.querySelector(".lp-title").textContent).toBe("À la Recherche de l’Amour Perdu");
        expect(row.title).toBe("À la Recherche de l’Amour Perdu");
        expect(row.textContent).not.toContain("&#8217;");
    });

    it("n'interprète jamais le HTML brut d'un titre", () => {
        const row = render({title: "<img src=x onerror=\"window.__xss=1\">"});

        expect(row.querySelector(".lp-title img")).toBeNull();
        expect(row.querySelector(".lp-title").textContent).toBe("<img src=x onerror=\"window.__xss=1\">");
        expect(window.__xss).toBeUndefined();
    });

    it("n'interprète pas non plus du HTML apparu après décodage", () => {
        const row = render({title: "&lt;b&gt;gras&lt;/b&gt;"});

        expect(row.querySelector(".lp-title b")).toBeNull();
        expect(row.querySelector(".lp-title").textContent).toBe("<b>gras</b>");
    });

    it("conserve un titre long sans le tronquer (le CSS s'en charge)", () => {
        const title = "x".repeat(500);
        const row = render({title});
        expect(row.querySelector(".lp-title").textContent).toBe(title);
    });
});

describe("ItemRenderer : chaîne", () => {
    it("décode les entités du nom de chaîne", () => {
        const row = render({title: "t", channel: "Tom &amp; Jerry Clips"});
        expect(row.querySelector(".lp-chan").textContent).toBe("Tom & Jerry Clips");
    });

    // Régression : String(undefined) === "undefined", résolu comme URL relative -> lien vers <page>/undefined.
    it.each([[undefined], [null], [""], ["   "]])(
        "channelUrl %j : simple <div>, jamais un lien",
        (channelUrl) => {
            const row = render({title: "t", channel: "C", channelUrl});

            expect(row.querySelector("a")).toBeNull();
            expect(row.querySelector(".lp-chan").tagName).toBe("DIV");
        }
    );

    it("avec une URL https valide : lien sûr", () => {
        const row = render({title: "t", channel: "C", channelUrl: "https://example.com/c"});

        const link = row.querySelector("a.lp-chan");
        expect(link).not.toBeNull();
        expect(link.href).toBe("https://example.com/c");
        expect(link.target).toBe("_blank");
        expect(link.rel).toBe("noopener noreferrer");
        expect(link.textContent).toBe("C");
    });

    it("accepte aussi http", () => {
        const row = render({title: "t", channel: "C", channelUrl: "http://example.com/c"});
        expect(row.querySelector("a.lp-chan").href).toBe("http://example.com/c");
    });

    it("tolère des espaces autour de l'URL", () => {
        const row = render({title: "t", channel: "C", channelUrl: "  https://example.com/c  "});
        expect(row.querySelector("a.lp-chan").href).toBe("https://example.com/c");
    });

    it("résout une URL relative sur la page courante", () => {
        const row = render({title: "t", channel: "C", channelUrl: "/c/foo"});
        expect(row.querySelector("a.lp-chan").href).toBe(new URL("/c/foo", location.href).href);
    });

    it.each([
        ["javascript:alert(1)"],
        ["JaVaScRiPt:alert(1)"],
        ["data:text/html,<script>alert(1)</script>"],
        ["ftp://example.com/c"],
        ["vbscript:msgbox(1)"]
    ])("refuse %j : pas de lien", (channelUrl) => {
        const row = render({title: "t", channel: "C", channelUrl});

        expect(row.querySelector("a")).toBeNull();
        expect(row.querySelector(".lp-chan").tagName).toBe("DIV");
        expect(row.querySelector(".lp-chan").textContent).toBe("C");
    });

    it("un clic sur le lien ne remonte pas à la ligne", () => {
        const row = render({title: "t", channel: "C", channelUrl: "https://example.com/c"});
        const onRow = vi.fn();
        row.addEventListener("click", onRow);

        row.querySelector("a.lp-chan").click();

        expect(onRow).not.toHaveBeenCalled();
    });

    it("un clic sur une chaîne sans lien remonte à la ligne (sélection de l'item)", () => {
        const row = render({title: "t", channel: "C"});
        const onRow = vi.fn();
        row.addEventListener("click", onRow);

        row.querySelector(".lp-chan").click();

        expect(onRow).toHaveBeenCalledTimes(1);
    });
});

describe("ItemRenderer : miniature", () => {
    it("rend la boîte immédiatement et résout l'URL", async () => {
        const thumbnails = fakeThumbs(async () => "https://cdn.test/t.jpg");
        const row = render({title: "T", thumbnail: "path/t.jpg"}, {thumbnails});

        expect(thumbOf(row)).not.toBeNull();
        expect(thumbOf(row).dataset.state).toBe("loading");
        expect(thumbnails.resolve).toHaveBeenCalledWith("path/t.jpg");

        await vi.waitFor(() =>
            expect(row.querySelector("img").getAttribute("src")).toBe("https://cdn.test/t.jpg")
        );
        expect(thumbOf(row).dataset.state).toBe("loaded");
    });

    it("utilise l'URL renvoyée par le service, pas celle de l'item", async () => {
        const thumbnails = fakeThumbs(async (path) => `resolved:${path}`);
        const row = render({title: "T", thumbnail: "path/t.jpg"}, {thumbnails});

        await settled(row);

        expect(row.querySelector("img").getAttribute("src")).toBe("resolved:path/t.jpg");
    });

    it("n'appelle le service qu'une fois par rendu", async () => {
        const thumbnails = fakeThumbs();
        const row = render({title: "T", thumbnail: OK}, {thumbnails});
        await settled(row);

        expect(thumbnails.resolve).toHaveBeenCalledTimes(1);
    });

    it("configure l'<img> (alt vide, chargement paresseux)", () => {
        const row = render({title: "T", thumbnail: OK});
        const img = row.querySelector("img");

        expect(img.alt).toBe("");
        expect(img.loading).toBe("lazy");
    });

    it("structure : [.lp-thumb, .lp-info], et .lp-thumb = [img, .lp-tn]", () => {
        const row = render({title: "T", channel: "C", thumbnail: OK}, {index: 6});

        expect([...row.children].map((c) => c.className)).toEqual(["lp-thumb", "lp-info"]);
        expect([...thumbOf(row).children].map((c) => c.tagName + "." + c.className)).toEqual([
            "IMG.",
            "SPAN.lp-tn"
        ]);
        expect(row.querySelector(".lp-tn").textContent).toBe("7"); // non paddé, contrairement à .lp-num
        expect(row.querySelector(".lp-num")).toBeNull();
    });

    it.each([[undefined], [null], [""]])(
        "thumbnail %j : pas de miniature et le service n'est pas appelé",
        (thumbnail) => {
            const thumbnails = fakeThumbs();
            const row = render({title: "T", thumbnail}, {thumbnails});

            expect(thumbOf(row)).toBeNull();
            expect(row.querySelector(".lp-num")).not.toBeNull();
            expect(thumbnails.resolve).not.toHaveBeenCalled();
        }
    );

    it("reste 'loading' (sans src) tant que le service n'a pas répondu", async () => {
        const d = deferred();
        const row = render({title: "T", thumbnail: OK}, {thumbnails: {resolve: vi.fn(() => d.promise)}});

        await Promise.resolve();
        await Promise.resolve();
        expect(thumbOf(row).dataset.state).toBe("loading");
        expect(row.querySelector("img").hasAttribute("src")).toBe(false);

        d.resolve(OK);
        await settled(row);
        expect(thumbOf(row).dataset.state).toBe("loaded");
        expect(row.querySelector("img").getAttribute("src")).toBe(OK);
    });

    it("accepte un résolveur synchrone (valeur directe, sans promesse)", async () => {
        const row = render({title: "T", thumbnail: OK}, {thumbnails: {resolve: () => OK}});

        await settled(row);

        expect(thumbOf(row).dataset.state).toBe("loaded");
    });

    it("met à jour la ligne même si elle n'est plus dans le document", async () => {
        const d = deferred();
        const row = render({title: "T", thumbnail: OK}, {thumbnails: {resolve: () => d.promise}});
        document.body.append(row);
        row.remove();

        d.resolve(OK);
        await settled(row);

        expect(thumbOf(row).dataset.state).toBe("loaded");
    });
});

describe("ItemRenderer : miniature en erreur", () => {
    it("miniature morte : on garde .lp-thumb et .lp-tn, on retire seulement l'<img>", async () => {
        const row = render({title: "T", thumbnail: DEAD}, {index: 6});

        await settled(row);

        expect(thumbOf(row)).not.toBeNull();
        expect(thumbOf(row).dataset.state).toBe("error");
        expect(row.querySelector("img")).toBeNull();
        expect(row.querySelector(".lp-tn").textContent).toBe("7");
        expect(row.querySelector(".lp-num")).toBeNull();
    });

    it("miniature morte + item courant : repère de sélection conservé", async () => {
        const row = render({title: "T", thumbnail: DEAD}, {index: 1, current: true});

        await settled(row);

        expect(row.hasAttribute("data-current")).toBe(true);
        expect(row.getAttribute("aria-current")).toBe("true");
        expect(row.querySelector(".lp-tn")).not.toBeNull(); // le CSS dessine le triangle dessus
    });

    it("lignes cohérentes : mêmes enfants que la miniature soit OK ou morte", async () => {
        const renderer = new ItemRenderer(fakeThumbs());
        const ok = renderer.render({title: "a", channel: "c", thumbnail: OK}, 0);
        const dead = renderer.render({title: "b", channel: "c", thumbnail: DEAD}, 1);
        await Promise.all([settled(ok), settled(dead)]);

        const shape = (row) => [...row.children].map((c) => c.className);
        expect(shape(dead)).toEqual(shape(ok));
        expect([...thumbOf(dead).children].map((c) => c.className)).toEqual(["lp-tn"]);
        expect([...thumbOf(ok).children].map((c) => c.tagName)).toEqual(["IMG", "SPAN"]);
    });

    it("le texte de la ligne reste intact quand la miniature échoue", async () => {
        const row = render({title: "Titre", channel: "Chaîne", thumbnail: DEAD});

        await settled(row);

        expect(row.querySelector(".lp-title").textContent).toBe("Titre");
        expect(row.querySelector(".lp-chan").textContent).toBe("Chaîne");
    });

    it("un service qui répond null après coup passe en 'error'", async () => {
        const d = deferred();
        const row = render({title: "T", thumbnail: OK}, {thumbnails: {resolve: () => d.promise}});

        d.resolve(null);
        await settled(row);

        expect(thumbOf(row).dataset.state).toBe("error");
        expect(row.querySelector("img")).toBeNull();
    });

    it("un service qui REJETTE est traité comme une image cassée", async () => {
        // Nécessite : Promise.resolve(resolve(...)).catch(() => null) dans ItemRenderer.
        const thumbnails = {resolve: vi.fn(() => Promise.reject(new Error("boom")))};
        const row = render({title: "T", thumbnail: OK}, {thumbnails});

        await settled(row);

        expect(thumbOf(row).dataset.state).toBe("error");
        expect(row.querySelector("img")).toBeNull();
        expect(row.querySelector(".lp-tn")).not.toBeNull();
    });

    it("n'écrit rien dans la console", async () => {
        const err = vi.spyOn(console, "error").mockImplementation(() => {});
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

        const row = render({title: "T", thumbnail: DEAD});
        await settled(row);

        expect(err).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
    });
});

describe("ItemRenderer : ThumbnailService par défaut (global Image simulé)", () => {
    it("miniature qui se charge : état 'loaded' et <img> renseignée", async () => {
        const requested = stubImage();
        const row = new ItemRenderer().render({title: "T", thumbnail: OK}, 0);

        await settled(row);

        expect(requested).toEqual([OK]);
        expect(thumbOf(row).dataset.state).toBe("loaded");
        expect(row.querySelector("img").getAttribute("src")).toBe(OK);
    });

    it("miniature cassée (CDN supprimé) : état 'error', boîte conservée", async () => {
        stubImage();
        const row = new ItemRenderer().render({title: "T", thumbnail: DEAD}, 3, true);

        await settled(row);

        expect(thumbOf(row).dataset.state).toBe("error");
        expect(row.querySelector("img")).toBeNull();
        expect(row.querySelector(".lp-tn").textContent).toBe("4");
        expect(row.hasAttribute("data-current")).toBe(true);
    });

    it("une même URL cassée n'est demandée qu'une fois sur plusieurs lignes", async () => {
        const requested = stubImage();
        const renderer = new ItemRenderer();

        const rows = [0, 1, 2].map((i) => renderer.render({title: `T${i}`, thumbnail: DEAD}, i));
        await Promise.all(rows.map(settled));
        const again = renderer.render({title: "T", thumbnail: DEAD}, 3); // "redessin"
        await settled(again);

        expect(requested.filter((u) => u === DEAD)).toHaveLength(1);
        rows.concat(again).forEach((r) => expect(thumbOf(r).dataset.state).toBe("error"));
    });

    it("mélange OK / mortes : états indépendants", async () => {
        stubImage();
        const renderer = new ItemRenderer();
        const rows = [OK, DEAD, "https://cdn.test/ok-2.jpg"].map((thumbnail, i) =>
            renderer.render({title: `T${i}`, thumbnail}, i)
        );

        await Promise.all(rows.map(settled));

        expect(rows.map((r) => thumbOf(r).dataset.state)).toEqual(["loaded", "error", "loaded"]);
    });
});