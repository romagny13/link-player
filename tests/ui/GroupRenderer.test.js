import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {groupBySeason, GroupRenderer} from "../../src/index.js";

describe("groupBySeason", () => {
    it("doit retourner null s'il n'y a qu'un seul groupe utile", () => {
        const items = [{ title: "Episode 1" }, { title: "Episode 2" }];
        expect(groupBySeason(items)).toBeNull();
    });

    it("doit grouper à partir des titres (Season / Saison / S01)", () => {
        const items = [
            { title: "S01E01 Pilot" },
            { title: "S01E02 Next" },
            { title: "Season 2 Episode 1" },
            { title: "Saison 2 Suite" },
        ];
        const groups = groupBySeason(items);
        expect(groups).toEqual([
            { key: 1, label: "Season 1", start: 0, end: 2 },
            { key: 2, label: "Season 2", start: 2, end: 4 },
        ]);
    });

    it("doit utiliser des counts explicites", () => {
        const items = Array.from({ length: 5 }, (_, i) => ({ title: `V${i}` }));
        const groups = groupBySeason(items, [2, 2]);
        expect(groups).toEqual([
            { label: "Season 1", start: 0, end: 2 },
            { label: "Season 2", start: 2, end: 4 },
            { label: "Other", start: 4, end: 5 },
        ]);
    });

    it("doit retourner null si counts ne produit qu'un seul groupe", () => {
        const items = [{ title: "A" }, { title: "B" }];
        expect(groupBySeason(items, [10])).toBeNull();
    });
});

describe("GroupRenderer", () => {
    it("doit rendre un bouton de groupe avec label, count et aria-expanded", () => {
        const el = new GroupRenderer().render({
            label: "Season 1",
            count: 3,
            collapsed: true,
        });
        expect(el.tagName).toBe("BUTTON");
        expect(el.className).toBe("lp-group-head");
        expect(el.textContent).toBe("Season 1 · 3");
        expect(el.dataset.lpAction).toBe("toggle-group");
        expect(el.getAttribute("aria-expanded")).toBe("false");
    });
});
